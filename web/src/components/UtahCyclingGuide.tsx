import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  CYCLING_HOUSE_LABEL,
  CYCLING_NOTE_LIMIT,
  CYCLING_SAFETY_NOTICE,
  CYCLING_SEASON_GUIDE,
  CYCLING_SEASONS,
  CYCLING_STAGING,
  CYCLING_SURFACE_LABEL,
  CYCLING_SURFACES,
  buildCyclingKit,
  corridorsForSurface,
  createCyclingDraft,
  cyclingCorridorPosture,
  formatCyclingRideSheet,
  loadCyclingPlan,
  normalizeCyclingHouse,
  resetCyclingPlan,
  rideTypeForSurface,
  saveCyclingPlan,
  toggleCyclingRoute,
  type CyclingCorridor,
  type CyclingDraft,
  type CyclingHouseScope,
  type CyclingSeason,
  type CyclingSurfaceFilter,
} from '../lib/utah-cycling-guide';

/**
 * Stone and cream ride card. Alpine Pine and Fresh Snow stay readable because
 * the card sets its own ink and paper instead of inheriting a dark page wash.
 * Motion stays off when the guest asks for less of it.
 */
const GUIDE_CSS = `
[data-bot="utah-cycling-guide"] {
  color: #1c1917;
  background:
    radial-gradient(90% 42% at 100% 0%, rgba(138, 106, 59, 0.16), transparent 48%),
    linear-gradient(180deg, #fbf7f1 0%, #f3eadc 100%);
  border: 1px solid #e4d9c8;
  box-shadow: 0 18px 40px rgba(60, 42, 20, 0.08);
}
[data-bot="utah-cycling-guide"] .cycling-well,
[data-bot="utah-cycling-guide"] textarea {
  background: rgba(255, 252, 247, 0.78);
  border: 1px solid #e4d9c8;
  color: #1c1917;
}
[data-bot="utah-cycling-guide"] .cycling-notice {
  background: #efe4d2;
  border: 1px solid #e0d2bc;
  border-left: 3px solid #8a6a3b;
}
[data-bot="utah-cycling-guide"] .cycling-choice {
  min-height: 44px;
  background: transparent;
  color: #57534e;
  border: 1px solid #d6cbb8;
}
[data-bot="utah-cycling-guide"] .cycling-choice.is-on {
  background: #3f3428;
  color: #faf6f0;
  border-color: #3f3428;
}
[data-bot="utah-cycling-guide"] button:focus-visible,
[data-bot="utah-cycling-guide"] a:focus-visible,
[data-bot="utah-cycling-guide"] textarea:focus-visible {
  outline: 2px solid #8a6a3b;
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-cycling-guide"] :is(a, button, textarea) {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-cycling-guide"] *,
  [data-bot="utah-cycling-guide"] *::before,
  [data-bot="utah-cycling-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn = 'cycling-choice is-on rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';
const chipIdle = 'cycling-choice rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';

export type UtahCyclingGuideProps = { house?: CyclingHouseScope; month?: number };

function browserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function UtahCyclingGuide({ house = 'together', month }: UtahCyclingGuideProps) {
  const scope = normalizeCyclingHouse(house);
  const [draft, setDraft] = React.useState<CyclingDraft>(() => createCyclingDraft({ house: scope, month }));
  const [ready, setReady] = React.useState<CyclingHouseScope | null>(null);
  const [feedback, setFeedback] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const loaded = loadCyclingPlan(browserStorage(), scope, month);
    setDraft(loaded.draft);
    setReady(scope);
  }, [scope, month]);

  React.useEffect(() => {
    if (ready !== scope || draft.house !== scope) return;
    saveCyclingPlan(browserStorage(), draft);
  }, [draft, ready, scope]);

  const active = draft.house === scope ? draft : createCyclingDraft({ house: scope, month });
  const guide = CYCLING_SEASON_GUIDE[active.season];
  const staging = CYCLING_STAGING[active.house];
  const kit = buildCyclingKit(active.house, active.riders, rideTypeForSurface(active.surface));
  const corridors = corridorsForSurface(active.surface);
  const sheet = formatCyclingRideSheet(active);

  function commit(next: CyclingDraft) {
    setDraft(createCyclingDraft({ ...next, house: scope }));
    setFeedback('');
  }

  function setSeason(season: CyclingSeason) {
    commit({ ...active, season });
  }

  function setSurface(surface: CyclingSurfaceFilter) {
    commit({ ...active, surface });
  }

  async function copySheet() {
    const text = formatCyclingRideSheet(active);
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setFeedback('Copied the ride sheet.');
    } catch {
      node?.focus();
      node?.select();
      setFeedback('Clipboard was blocked. The ride sheet is selected below.');
    }
  }

  function resetHouse() {
    setDraft(resetCyclingPlan(browserStorage(), scope, month));
    setReady(scope);
    setFeedback('Ride plan reset for this house.');
  }

  return (
    <section
      data-bot="utah-cycling-guide"
      data-house={active.house}
      data-season={active.season}
      data-surface={active.surface}
      data-riders={active.riders}
      data-sleep-cap={kit.sleepCap}
      data-month={month ?? ''}
      className="rounded-[28px] bg-[#f7f1e6] p-5 text-stone-900 sm:p-7"
      aria-labelledby="utah-cycling-title"
    >
      <style>{GUIDE_CSS}</style>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6a3b]">Utah Valley riding</p>
      <h2 id="utah-cycling-title" className="mt-3 font-display text-4xl text-stone-900">
        Mountain cycling, parkway, and e-bike corridors
      </h2>
      <p
        className="mt-3 inline-flex rounded-full border border-[#e4d9c8] bg-white/50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6f5430]"
        data-bot="cycling-house-badge"
      >
        {CYCLING_HOUSE_LABEL[active.house]}
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
        Paved Provo River Parkway miles, the Murdock Canal bench, and foothill singletrack from this stay. Save a
        route, size the kit, and copy a group sheet.
      </p>

      <p className="cycling-notice mt-5 rounded-2xl px-4 py-3 text-sm leading-relaxed" data-bot="cycling-safety-notice" role="note">
        {CYCLING_SAFETY_NOTICE}
      </p>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6a3b]">Season</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Cycling season">
          {CYCLING_SEASONS.map((season) => (
            <button
              key={season}
              type="button"
              aria-pressed={active.season === season}
              data-bot={`cycling-season-${season}`}
              onClick={() => setSeason(season)}
              className={active.season === season ? chipOn : chipIdle}
            >
              {CYCLING_SEASON_GUIDE[season].label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-stone-700">
          {guide.label} ({guide.span}). {guide.summary}
        </p>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6a3b]">Surface</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Ride surface">
          {CYCLING_SURFACES.map((surface) => (
            <button
              key={surface}
              type="button"
              aria-pressed={active.surface === surface}
              data-bot={`cycling-surface-${surface}`}
              onClick={() => setSurface(surface)}
              className={active.surface === surface ? chipOn : chipIdle}
            >
              {CYCLING_SURFACE_LABEL[surface]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="cycling-well mt-6 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6a3b]">Riders</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="cycling-choice inline-flex h-11 w-11 items-center justify-center rounded-full"
              aria-label="Fewer riders"
              data-bot="cycling-riders-fewer"
              disabled={active.riders <= 1}
              onClick={() => commit({ ...active, riders: active.riders - 1 })}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-10 text-center text-lg font-semibold tabular-nums" data-bot="cycling-riders" aria-live="polite">
              {active.riders}
            </span>
            <button
              type="button"
              className="cycling-choice inline-flex h-11 w-11 items-center justify-center rounded-full"
              aria-label="More riders"
              data-bot="cycling-riders-more"
              disabled={active.riders >= kit.sleepCap}
              onClick={() => commit({ ...active, riders: active.riders + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="mt-2 text-sm text-stone-700">
          Published beds for this stay: {kit.sleepCap}. Kit for a {kit.rideLabel.toLowerCase()}.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-stone-800" data-bot="cycling-kit">
          Helmets {kit.helmets}. Hydration bottles {kit.bottles}. Spare tube and mini-pump kits {kit.tubePumpKits}. Front
          lights {kit.frontLights}. Rear lights {kit.rearLights}. Bike racks {kit.bikeRacks}. Shuttle cars {kit.shuttleCars}.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          {kit.bottleNote} {kit.lightNote} {kit.rackNote}
        </p>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {corridors.map((item) => (
          <CorridorCard
            key={item.id}
            corridorItem={item}
            season={active.season}
            saved={active.routeIds.includes(item.id)}
            onToggle={() => commit(toggleCyclingRoute(active, item.id))}
          />
        ))}
      </div>

      <article className="cycling-well mt-6 rounded-2xl p-4" data-bot="cycling-staging">
        <h3 className="font-display text-2xl text-stone-900">{staging.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-stone-700">{staging.intro}</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-stone-700">
          {staging.cues.map((cue) => (
            <li key={cue}>{cue}</li>
          ))}
        </ul>
      </article>

      <label className="mt-6 block" htmlFor="utah-cycling-note">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6a3b]">Group ride note</span>
        <textarea
          id="utah-cycling-note"
          data-bot="cycling-note"
          className="mt-3 min-h-28 w-full rounded-2xl px-4 py-3 text-sm leading-relaxed"
          maxLength={CYCLING_NOTE_LIMIT}
          value={active.note}
          placeholder="A note for the group on this ride."
          onChange={(event) => commit({ ...active, note: event.target.value })}
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="cycling-copy"
          className="cycling-choice is-on inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={() => void copySheet()}
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copy ride sheet
        </button>
        <button
          type="button"
          data-bot="cycling-reset"
          className="cycling-choice inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={resetHouse}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset
        </button>
      </div>
      {feedback ? (
        <p className="mt-3 text-sm text-stone-700" role="status" data-bot="cycling-feedback">
          {feedback}
        </p>
      ) : null}

      <label className="mt-6 block" htmlFor="utah-cycling-sheet">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6a3b]">Group ride sheet</span>
        <textarea
          id="utah-cycling-sheet"
          ref={sheetRef}
          data-bot="cycling-sheet"
          className="mt-3 max-h-64 min-h-40 w-full overflow-auto rounded-2xl px-4 py-3 text-sm leading-relaxed"
          readOnly
          value={sheet}
        />
      </label>
    </section>
  );
}

function CorridorCard({
  corridorItem,
  season,
  saved,
  onToggle,
}: {
  corridorItem: CyclingCorridor;
  season: CyclingSeason;
  saved: boolean;
  onToggle: () => void;
}) {
  const posture = cyclingCorridorPosture(corridorItem, season);
  return (
    <article className="cycling-well rounded-2xl p-4" data-corridor={corridorItem.id} data-posture={posture.id}>
      <h3 className="font-display text-2xl leading-tight text-stone-900">{corridorItem.name}</h3>
      <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a6a3b]">{corridorItem.surfaceLabel}</p>
      <p className="mt-2 text-sm leading-relaxed text-stone-700">{corridorItem.summary}</p>
      <p className="mt-2 text-sm leading-relaxed text-stone-600">{corridorItem.corridorNote}</p>
      {corridorItem.seasonalNote ? (
        <p className="mt-2 text-sm font-medium leading-relaxed text-stone-800">{corridorItem.seasonalNote}</p>
      ) : null}
      <p className="mt-2 text-sm leading-relaxed text-stone-800">{posture.label}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={saved}
          data-bot={`cycling-save-${corridorItem.id}`}
          className={saved ? chipOn : chipIdle}
          onClick={onToggle}
        >
          {saved ? 'Saved' : 'Save route'}
        </button>
        <a
          href={corridorItem.mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="cycling-choice inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
        >
          <MapPin className="h-4 w-4" aria-hidden="true" />
          Map search
        </a>
      </div>
    </article>
  );
}
