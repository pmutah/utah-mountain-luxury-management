import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  HARVEST_CALENDAR,
  HARVEST_CORRIDORS,
  HARVEST_HOURS_NOTICE,
  HARVEST_HOUSE_LABEL,
  HARVEST_NOTE_LIMIT,
  buildHarvestHaulPlan,
  clampHarvestGuests,
  createHarvestDraft,
  formatHarvestRunSheet,
  goodsForSeason,
  loadHarvestDraft,
  normalizeHarvestHouse,
  resetHarvestDraft,
  saveHarvestDraft,
  scrubHarvestNote,
  toggleHarvestGood,
  toggleHarvestStop,
  type HarvestCorridor,
  type HarvestDraft,
  type HarvestHouseScope,
  type HarvestSeason,
} from '../lib/utah-harvest';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens. The gold wash is the warm stone and cream layer.
 */
const GUIDE_CSS = `
[data-bot="utah-harvest-guide"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 42% at 100% 0%, color-mix(in srgb, var(--uml-gold) 22%, transparent), transparent 46%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 12%, transparent), transparent 280px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="utah-harvest-guide"] .harvest-well,
[data-bot="utah-harvest-guide"] textarea {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
  color: var(--uml-ink);
}
[data-bot="utah-harvest-guide"] .harvest-notice {
  background: color-mix(in srgb, var(--uml-gold) 16%, var(--uml-bg));
  border: 1px solid var(--uml-line);
  border-left: 3px solid var(--uml-gold);
}
[data-bot="utah-harvest-guide"] .harvest-choice {
  min-height: 44px;
  background: var(--uml-bg);
  color: var(--uml-ink);
  border: 1px solid var(--uml-line);
}
[data-bot="utah-harvest-guide"] .harvest-choice.is-on {
  background: var(--uml-gold);
  color: var(--uml-ink);
  border-color: var(--uml-gold);
}
[data-bot="utah-harvest-guide"] button:focus-visible,
[data-bot="utah-harvest-guide"] a:focus-visible,
[data-bot="utah-harvest-guide"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-harvest-guide"] :is(a, button, textarea) {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-harvest-guide"] *,
  [data-bot="utah-harvest-guide"] *::before,
  [data-bot="utah-harvest-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn =
  'harvest-choice is-on rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';
const chipIdle =
  'harvest-choice rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]';

export type UtahHarvestGuideProps = { house?: HarvestHouseScope; month?: number };

function browserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function UtahHarvestGuide({ house = 'together', month }: UtahHarvestGuideProps) {
  const scope = normalizeHarvestHouse(house);
  const [draft, setDraft] = React.useState<HarvestDraft>(() => createHarvestDraft({ house: scope, month }));
  const [ready, setReady] = React.useState<HarvestHouseScope | null>(null);
  const [feedback, setFeedback] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const loaded = loadHarvestDraft(browserStorage(), scope, month);
    setDraft(loaded.draft);
    setReady(scope);
  }, [scope, month]);

  React.useEffect(() => {
    if (ready !== scope || draft.house !== scope) return;
    saveHarvestDraft(browserStorage(), draft);
  }, [draft, ready, scope]);

  const active = draft.house === scope ? draft : createHarvestDraft({ house: scope, month });
  const plan = buildHarvestHaulPlan(active.house, active.guests, active.season);
  const goods = goodsForSeason(active.season);
  const sheet = formatHarvestRunSheet(active);

  function commit(next: HarvestDraft) {
    setDraft(createHarvestDraft({ ...next, house: scope }));
    setFeedback('');
  }

  async function copySheet() {
    const text = formatHarvestRunSheet(active);
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setFeedback('Copied the harvest run sheet.');
    } catch {
      node?.focus();
      node?.select();
      setFeedback('Clipboard was blocked. The run sheet is selected below.');
    }
  }

  function resetHouse() {
    setDraft(resetHarvestDraft(browserStorage(), scope, month));
    setReady(scope);
    setFeedback('Harvest plan reset for this house.');
  }

  return (
    <section
      data-bot="utah-harvest-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={plan.house}
      data-season={plan.season}
      data-guests={plan.guests}
      data-sleep-cap={plan.sleepCap}
      data-month={month ?? ''}
      className="rounded-[28px] p-5 sm:p-7"
      aria-labelledby="utah-harvest-title"
    >
      <style>{GUIDE_CSS}</style>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">Utah fruit belt</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <h2 id="utah-harvest-title" className="font-display text-4xl text-[var(--uml-ink)]">
          Farmers markets, orchards, and u-pick
        </h2>
      </div>
      <p
        className="mt-3 inline-flex rounded-full border border-[var(--uml-line)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]"
        data-bot="harvest-house-badge"
      >
        {HARVEST_HOUSE_LABEL[plan.house]}
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">{plan.staging.intro}</p>
      <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="harvest-sleep-cap">
        Published beds for this stay: {plan.sleepCap}
      </p>

      <p className="harvest-notice mt-5 rounded-2xl px-4 py-3 text-sm leading-relaxed" data-bot="harvest-hours-notice" role="note">
        {HARVEST_HOURS_NOTICE}
      </p>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">Season</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Harvest season">
          {HARVEST_CALENDAR.map((season) => (
            <button
              key={season.id}
              type="button"
              aria-pressed={active.season === season.id}
              data-bot={`harvest-season-${season.id}`}
              onClick={() => commit({ ...active, season: season.id })}
              className={active.season === season.id ? chipOn : chipIdle}
            >
              {season.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {HARVEST_CALENDAR.map((season) => (
          <article
            key={season.id}
            className={
              season.id === active.season
                ? 'harvest-well rounded-2xl p-4 ring-1 ring-[var(--uml-gold)]'
                : 'harvest-well rounded-2xl p-4'
            }
            data-bot={`harvest-calendar-${season.id}`}
            aria-current={season.id === active.season ? 'true' : undefined}
          >
            <h3 className="text-sm font-semibold text-[var(--uml-ink)]">
              {season.label}
              <span className="ml-2 font-normal text-[var(--uml-muted)]">{season.span}</span>
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{season.summary}</p>
          </article>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3" role="group" aria-label="Guest headcount">
        <button
          type="button"
          className="harvest-choice inline-flex h-11 w-11 items-center justify-center rounded-full"
          data-bot="harvest-guests-less"
          aria-label="Fewer guests"
          disabled={active.guests <= 1}
          onClick={() => commit({ ...active, guests: clampHarvestGuests(scope, active.guests - 1) })}
        >
          <Minus aria-hidden="true" size={16} />
        </button>
        <p className="min-w-24 text-center text-sm text-[var(--uml-ink)]" data-bot="harvest-guest-count">
          <span className="font-display text-3xl">{active.guests}</span>
          <span className="mt-1 block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">Guests</span>
        </p>
        <button
          type="button"
          className="harvest-choice inline-flex h-11 w-11 items-center justify-center rounded-full"
          data-bot="harvest-guests-more"
          aria-label="More guests"
          disabled={active.guests >= plan.sleepCap}
          onClick={() => commit({ ...active, guests: clampHarvestGuests(scope, active.guests + 1) })}
        >
          <Plus aria-hidden="true" size={16} />
        </button>
        <p className="text-sm text-[var(--uml-muted)]">Headcount stays inside the published beds for this stay.</p>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-4" data-bot="harvest-haul">
        <HaulCard bot="harvest-haul-baskets" label={plan.basketLabel} value={plan.baskets} />
        <HaulCard bot="harvest-haul-coolers" label="Coolers" value={plan.coolers} />
        <HaulCard bot="harvest-haul-ice" label="Ice packs" value={plan.icePacks} />
        <HaulCard bot="harvest-haul-boxes" label="Collapsible boxes" value={plan.boxes} />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="harvest-prep">
        {plan.prep}
      </p>

      <section className="mt-8" aria-labelledby="harvest-goods-title">
        <h3 id="harvest-goods-title" className="font-display text-2xl text-[var(--uml-ink)]">
          In season now
        </h3>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {goods.map((good) => {
            const checked = active.checkedIds.includes(good.id);
            return (
              <li key={good.id}>
                <button
                  type="button"
                  aria-pressed={checked}
                  data-bot={`harvest-good-${good.id}`}
                  onClick={() => commit(toggleHarvestGood(active, good.id))}
                  className={
                    checked
                      ? 'harvest-choice is-on w-full rounded-2xl px-4 py-3 text-left'
                      : 'harvest-choice w-full rounded-2xl px-4 py-3 text-left'
                  }
                >
                  <span className="block text-sm font-semibold">{good.label}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-[var(--uml-muted)]">{good.detail}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-8" aria-labelledby="harvest-stops-title">
        <h3 id="harvest-stops-title" className="font-display text-2xl text-[var(--uml-ink)]">
          Harvest corridors
        </h3>
        <div className="mt-3 grid gap-3">
          {HARVEST_CORRIDORS.map((stop) => (
            <CorridorCard
              key={stop.id}
              stop={stop}
              season={active.season}
              saved={active.stopIds.includes(stop.id)}
              onToggle={() => commit(toggleHarvestStop(active, stop.id))}
            />
          ))}
        </div>
      </section>

      <section className="harvest-well mt-8 rounded-[24px] p-5" data-bot="harvest-staging" aria-labelledby="harvest-staging-title">
        <h3 id="harvest-staging-title" className="font-display text-2xl text-[var(--uml-ink)]">
          {plan.staging.title}
        </h3>
        <ul className="mt-3 grid gap-2">
          {plan.staging.cues.map((cue) => (
            <li key={cue} className="text-sm leading-relaxed text-[var(--uml-ink)]">
              {cue}
            </li>
          ))}
        </ul>
      </section>

      <label className="mt-8 block" htmlFor="harvest-group-note">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">Group harvest note</span>
        <textarea
          id="harvest-group-note"
          data-bot="harvest-note"
          className="mt-2 w-full resize-y rounded-2xl px-4 py-3 text-sm leading-relaxed"
          rows={4}
          maxLength={HARVEST_NOTE_LIMIT}
          value={active.note}
          placeholder="A note for the group haul. It is cleaned before it is saved."
          onChange={(event) => commit({ ...active, note: scrubHarvestNote(event.target.value, scope) })}
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="harvest-copy"
          className="harvest-choice is-on inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={() => void copySheet()}
        >
          <Copy aria-hidden="true" size={16} />
          Copy run sheet
        </button>
        <button
          type="button"
          data-bot="harvest-reset"
          className="harvest-choice inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={resetHouse}
        >
          <RotateCcw aria-hidden="true" size={16} />
          Reset this house
        </button>
      </div>
      <p className="mt-3 min-h-5 text-sm text-[var(--uml-ink)]" data-bot="harvest-feedback" aria-live="polite">
        {feedback}
      </p>

      <label className="mt-4 block" htmlFor="harvest-run-sheet">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">Plain-text run sheet</span>
        <textarea
          id="harvest-run-sheet"
          ref={sheetRef}
          data-bot="harvest-run-sheet"
          className="mt-2 w-full resize-y rounded-2xl px-4 py-3 text-sm leading-relaxed"
          rows={12}
          readOnly
          value={sheet}
          aria-label="Harvest run sheet"
        />
      </label>
    </section>
  );
}

function HaulCard({ bot, label, value }: { bot: string; label: string; value: number }) {
  return (
    <article className="harvest-well rounded-2xl p-4" data-bot={bot}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold)]">{label}</p>
      <p className="mt-2 font-display text-3xl text-[var(--uml-ink)]">{value}</p>
    </article>
  );
}

function CorridorCard({
  stop,
  season,
  saved,
  onToggle,
}: {
  stop: HarvestCorridor;
  season: HarvestSeason;
  saved: boolean;
  onToggle: () => void;
}) {
  const inSeason = stop.seasons.includes(season);
  return (
    <article className="harvest-well rounded-[24px] p-4" data-bot={`harvest-stop-${stop.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold)]">
            {stop.kind === 'u-pick' ? 'U-pick corridor' : 'Market corridor'}
            <span className="ml-2 text-[var(--uml-muted)]">{inSeason ? 'In this season' : 'Outside the usual window'}</span>
          </p>
          <h4 className="mt-1 text-lg text-[var(--uml-ink)]">{stop.name}</h4>
          <p className="mt-1 inline-flex items-center gap-1 text-sm text-[var(--uml-muted)]">
            <MapPin aria-hidden="true" size={14} />
            {stop.area}
          </p>
        </div>
        <button
          type="button"
          aria-pressed={saved}
          data-bot={`harvest-save-${stop.id}`}
          onClick={onToggle}
          className={saved ? 'harvest-choice is-on rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]' : 'harvest-choice rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]'}
        >
          {saved ? 'Saved in the loop' : 'Save for the loop'}
        </button>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]">{stop.drive}</p>
      {season === 'winter' ? <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{stop.winterNote}</p> : null}
      <a
        className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--uml-gold)] underline-offset-4 hover:underline"
        href={stop.mapUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-bot={`harvest-map-${stop.id}`}
      >
        Map search
      </a>
    </article>
  );
}
