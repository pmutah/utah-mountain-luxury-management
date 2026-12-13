import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  RIDE_CALENDAR,
  RIDE_NOTE_LIMIT,
  RIDE_OUTING_LABEL,
  RIDE_OUTING_OPTIONS,
  buildRideReadinessPlan,
  clampRideRiders,
  corridorSeasonNote,
  corridorsForOuting,
  createRideDraft,
  formatTrailRideSheet,
  loadRideDraft,
  normalizeRideHouse,
  resetRideDraft,
  saveRideDraft,
  scrubRideNote,
  toggleRideCorridor,
  type RideCorridor,
  type RideDraft,
  type RideHouseScope,
  type RideSeason,
} from '../lib/utah-trail-rides';

const GUIDE_CSS = `
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-trail-rides-guide"] *,
  [data-bot="utah-trail-rides-guide"] *::before,
  [data-bot="utah-trail-rides-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn =
  'min-h-11 rounded-full border border-stone-800 bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-50';
const chipIdle =
  'min-h-11 rounded-full border border-stone-300 bg-stone-50 px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-600';
const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-900';

export type UtahTrailRidesGuideProps = { house?: RideHouseScope; month?: number };

function browserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function UtahTrailRidesGuide({ house = 'together', month }: UtahTrailRidesGuideProps) {
  const scope = normalizeRideHouse(house);
  const [draft, setDraft] = React.useState<RideDraft>(() => createRideDraft({ house: scope, month }));
  const [ready, setReady] = React.useState<RideHouseScope | null>(null);
  const [feedback, setFeedback] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const loaded = loadRideDraft(browserStorage(), scope, month);
    setDraft(loaded.draft);
    setReady(scope);
  }, [scope, month]);

  React.useEffect(() => {
    if (ready !== scope || draft.house !== scope) return;
    saveRideDraft(browserStorage(), draft);
  }, [draft, ready, scope]);

  const active = draft.house === scope ? draft : createRideDraft({ house: scope, month });
  const plan = buildRideReadinessPlan(active.house, active.riders, active.season, active.hasYoungKids);
  const visible = corridorsForOuting(active.outing);
  const sheet = formatTrailRideSheet(active);

  function commit(next: RideDraft) {
    setDraft(createRideDraft({ ...next, house: scope }));
    setFeedback('');
  }

  async function copySheet() {
    const text = formatTrailRideSheet(active);
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setFeedback('Copied the ride plan.');
    } catch {
      node?.focus();
      node?.select();
      setFeedback('Clipboard was blocked. The ride plan is selected below.');
    }
  }

  function resetHouse() {
    setDraft(resetRideDraft(browserStorage(), scope, month));
    setReady(scope);
    setFeedback('Ride plan reset for this house.');
  }

  return (
    <section
      data-bot="utah-trail-rides-guide"
      data-house={plan.house}
      data-season={plan.season}
      data-riders={plan.riders}
      data-sleep-cap={plan.sleepCap}
      data-boots={plan.closedToeBoots}
      data-young-kids={plan.hasYoungKids ? 'true' : 'false'}
      data-outing={active.outing}
      data-month={month ?? ''}
      className="rounded-[28px] border border-stone-200 bg-gradient-to-b from-amber-50 via-stone-50 to-stone-100 p-5 text-stone-900 shadow-xl sm:p-7"
      aria-labelledby="utah-trail-rides-title"
    >
      <style>{GUIDE_CSS}</style>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-amber-900">Utah mountain west</p>
      <h2 id="utah-trail-rides-title" className="mt-3 font-display text-4xl text-stone-900">
        Horseback rides, sleigh rides, and western outings
      </h2>
      <p
        className="mt-3 inline-flex rounded-full border border-stone-300 bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-950"
        data-bot="trail-ride-house-badge"
      >
        {plan.houseLabel}
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
        Guided mountain trail rides, horse-drawn winter sleighs, and summer western evenings, a canyon or valley drive from your stay.
      </p>
      <p className="mt-2 text-sm text-stone-800" data-bot="trail-ride-sleep-cap">
        Published beds for this stay: {plan.sleepCap}
      </p>

      <p
        className="mt-5 rounded-2xl border border-amber-200 border-l-4 border-l-amber-900 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-stone-800"
        data-bot="trail-ride-outfitter-notice"
        role="note"
      >
        {plan.notice}
      </p>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-900">Season</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Ride season">
          {RIDE_CALENDAR.map((season) => (
            <button
              key={season.id}
              type="button"
              aria-pressed={active.season === season.id}
              data-bot={`trail-ride-season-${season.id}`}
              onClick={() => commit({ ...active, season: season.id })}
              className={`${active.season === season.id ? chipOn : chipIdle} ${focusRing}`}
            >
              {season.label}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700" data-bot="trail-ride-season-summary">
        {plan.summary}
      </p>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-900">Outing</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Outing type">
          {RIDE_OUTING_OPTIONS.map((outing) => (
            <button
              key={outing}
              type="button"
              aria-pressed={active.outing === outing}
              data-bot={`trail-ride-outing-${outing}`}
              onClick={() => commit({ ...active, outing })}
              className={`${active.outing === outing ? chipOn : chipIdle} ${focusRing}`}
            >
              {RIDE_OUTING_LABEL[outing]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 flex flex-wrap items-center gap-3" role="group" aria-label="Rider count">
        <button
          type="button"
          className={`${chipIdle} inline-flex h-11 w-11 items-center justify-center rounded-full px-0 ${focusRing}`}
          data-bot="trail-ride-riders-less"
          aria-label="Fewer riders"
          disabled={active.riders <= 1}
          onClick={() => commit({ ...active, riders: clampRideRiders(scope, active.riders - 1) })}
        >
          <Minus aria-hidden="true" size={16} />
        </button>
        <p className="min-w-24 text-center text-sm text-stone-900" data-bot="trail-ride-rider-count">
          <span className="font-display text-3xl">{active.riders}</span>
          <span className="mt-1 block text-[11px] uppercase tracking-[0.14em] text-stone-500">Riders</span>
        </p>
        <button
          type="button"
          className={`${chipIdle} inline-flex h-11 w-11 items-center justify-center rounded-full px-0 ${focusRing}`}
          data-bot="trail-ride-riders-more"
          aria-label="More riders"
          disabled={active.riders >= plan.sleepCap}
          onClick={() => commit({ ...active, riders: clampRideRiders(scope, active.riders + 1) })}
        >
          <Plus aria-hidden="true" size={16} />
        </button>
        <button
          type="button"
          aria-pressed={active.hasYoungKids}
          data-bot="trail-ride-young-kids"
          onClick={() => commit({ ...active, hasYoungKids: !active.hasYoungKids })}
          className={`${active.hasYoungKids ? chipOn : chipIdle} ${focusRing}`}
        >
          {active.hasYoungKids ? 'Young children included' : 'Young children not included'}
        </button>
      </div>
      <p className="mt-2 text-sm text-stone-600">Rider count stays inside the published beds for this stay.</p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-bot="trail-ride-readiness">
        {plan.checklist.map((line) => (
          <ReadinessCard key={line} line={line} />
        ))}
      </div>
      <p className="mt-3 text-sm leading-relaxed text-stone-700" data-bot="trail-ride-layering">
        {plan.layeringNote}
      </p>

      <section className="mt-8" aria-labelledby="trail-ride-corridors-title">
        <h3 id="trail-ride-corridors-title" className="font-display text-2xl text-stone-900">
          Ride corridors
        </h3>
        <div className="mt-3 grid gap-3">
          {visible.map((corridor) => (
            <CorridorCard
              key={corridor.id}
              corridor={corridor}
              season={active.season}
              saved={active.corridorIds.includes(corridor.id)}
              onToggle={() => commit(toggleRideCorridor(active, corridor.id))}
            />
          ))}
        </div>
      </section>

      <section
        className="mt-8 rounded-[24px] border border-stone-200 bg-white/80 p-5 shadow-sm"
        data-bot="trail-ride-staging"
        aria-labelledby="trail-ride-staging-title"
      >
        <h3 id="trail-ride-staging-title" className="font-display text-2xl text-stone-900">
          {plan.staging.title}
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-stone-700">{plan.staging.intro}</p>
        <ul className="mt-3 grid gap-2">
          {plan.staging.cues.map((cue) => (
            <li key={cue} className="text-sm leading-relaxed text-stone-800">
              {cue}
            </li>
          ))}
        </ul>
      </section>

      <label className="mt-8 block" htmlFor="trail-ride-group-note">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-900">Group ride note</span>
        <textarea
          id="trail-ride-group-note"
          data-bot="trail-ride-note"
          className={`mt-2 w-full resize-y rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm leading-relaxed text-stone-800 ${focusRing}`}
          rows={4}
          maxLength={RIDE_NOTE_LIMIT}
          value={active.note}
          placeholder="A note for the riding group. It is cleaned before it is saved."
          onChange={(event) => commit({ ...active, note: scrubRideNote(event.target.value, scope) })}
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="trail-ride-copy"
          className={`${chipOn} inline-flex items-center gap-2 ${focusRing}`}
          onClick={() => void copySheet()}
        >
          <Copy aria-hidden="true" size={16} />
          Copy ride plan
        </button>
        <button
          type="button"
          data-bot="trail-ride-reset"
          className={`${chipIdle} inline-flex items-center gap-2 ${focusRing}`}
          onClick={resetHouse}
        >
          <RotateCcw aria-hidden="true" size={16} />
          Reset this house
        </button>
      </div>
      <p className="mt-3 min-h-5 text-sm text-stone-800" data-bot="trail-ride-feedback" aria-live="polite">
        {feedback}
      </p>

      <label className="mt-4 block" htmlFor="trail-ride-sheet">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-900">Plain-text ride plan</span>
        <textarea
          id="trail-ride-sheet"
          ref={sheetRef}
          data-bot="trail-ride-sheet"
          className={`mt-2 w-full resize-y rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm leading-relaxed text-stone-800 ${focusRing}`}
          rows={12}
          readOnly
          value={sheet}
          aria-label="Trail ride plan"
        />
      </label>
    </section>
  );
}

function ReadinessCard({ line }: { line: string }) {
  const match = /^(.*):\s(\d+)$/.exec(line);
  const label = match?.[1];
  const value = match?.[2];
  if (!label || !value) {
    return (
      <article className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:col-span-2 lg:col-span-3" data-bot="trail-ride-kid-note">
        <p className="text-sm leading-relaxed text-stone-800">{line}</p>
      </article>
    );
  }
  return (
    <article className="rounded-2xl border border-stone-200 bg-white/80 p-4 shadow-sm" data-bot="trail-ride-check">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-900">{label}</p>
      <p className="mt-2 font-display text-3xl text-stone-900">{value}</p>
    </article>
  );
}

function CorridorCard({
  corridor,
  season,
  saved,
  onToggle,
}: {
  corridor: RideCorridor;
  season: RideSeason;
  saved: boolean;
  onToggle: () => void;
}) {
  const inSeason = corridor.seasons.includes(season);
  const note = corridorSeasonNote(corridor, season);
  return (
    <article className="rounded-[24px] border border-stone-200 bg-white/80 p-4 shadow-sm" data-bot={`trail-ride-stop-${corridor.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-900">
            {RIDE_OUTING_LABEL[corridor.kind]}
            <span className="ml-2 font-medium normal-case tracking-normal text-stone-500">
              {inSeason ? 'In this season' : 'Outside the usual window'}
            </span>
          </p>
          <h4 className="mt-1 text-lg text-stone-900">{corridor.name}</h4>
          <p className="mt-1 inline-flex items-center gap-1 text-sm text-stone-600">
            <MapPin aria-hidden="true" size={14} />
            {corridor.area}
          </p>
        </div>
        <button
          type="button"
          aria-pressed={saved}
          data-bot={`trail-ride-save-${corridor.id}`}
          onClick={onToggle}
          className={`${saved ? chipOn : chipIdle} ${focusRing}`}
        >
          {saved ? 'Saved for the group' : 'Save for the group'}
        </button>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-stone-800">{corridor.drive}</p>
      {note ? <p className="mt-2 text-sm leading-relaxed text-stone-600">{note}</p> : null}
      <a
        className={`mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-amber-950 underline-offset-4 hover:underline ${focusRing}`}
        href={corridor.mapUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-bot={`trail-ride-map-${corridor.id}`}
      >
        Map search
      </a>
    </article>
  );
}
