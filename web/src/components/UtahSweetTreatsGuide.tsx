import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  TREAT_CATEGORIES,
  TREAT_CATEGORY_LABEL,
  TREAT_DIETARY,
  TREAT_DIETARY_COPY,
  TREAT_DIETARY_LABEL,
  TREAT_STOPS,
  TREATS_CALENDAR,
  TREATS_NOTE_LIMIT,
  TREATS_SHEET_TITLE,
  buildTreatsPlan,
  clampTreatsGuests,
  createTreatsDraft,
  formatTreatsSheet,
  loadTreatsDraft,
  normalizeTreatsHouse,
  resetTreatsDraft,
  saveTreatsDraft,
  scrubTreatsNote,
  toggleTreatCategory,
  toggleTreatDietary,
  toggleTreatStop,
  type TreatSeason,
  type TreatStop,
  type TreatsDraft,
  type TreatsHouseScope,
} from '../lib/utah-sweet-treats';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const GUIDE_CSS = `
[data-bot="utah-sweet-treats-guide"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 42% at 100% 0%, color-mix(in srgb, var(--uml-gold) 22%, transparent), transparent 46%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 14%, transparent), transparent 280px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="utah-sweet-treats-guide"] .treats-well,
[data-bot="utah-sweet-treats-guide"] textarea {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
  color: var(--uml-ink);
}
[data-bot="utah-sweet-treats-guide"] .treats-notice {
  background: color-mix(in srgb, var(--uml-gold) 16%, var(--uml-bg));
  border: 1px solid var(--uml-line);
  border-left: 3px solid var(--uml-gold);
}
[data-bot="utah-sweet-treats-guide"] .treats-choice {
  min-height: 44px;
  background: var(--uml-bg);
  color: var(--uml-ink);
  border: 1px solid var(--uml-line);
}
[data-bot="utah-sweet-treats-guide"] .treats-choice.is-on {
  background: var(--uml-gold);
  color: var(--uml-ink);
  border-color: var(--uml-gold);
}
[data-bot="utah-sweet-treats-guide"] button:focus-visible,
[data-bot="utah-sweet-treats-guide"] a:focus-visible,
[data-bot="utah-sweet-treats-guide"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-sweet-treats-guide"] :is(a, button, textarea) {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-sweet-treats-guide"] *,
  [data-bot="utah-sweet-treats-guide"] *::before,
  [data-bot="utah-sweet-treats-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn = 'treats-choice is-on rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';
const chipIdle = 'treats-choice rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]';

export type { TreatsHouseScope };
export type UtahSweetTreatsGuideProps = { house?: TreatsHouseScope; month?: number };

function browserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function UtahSweetTreatsGuide({ house = 'together', month }: UtahSweetTreatsGuideProps) {
  const scope = normalizeTreatsHouse(house);
  const [draft, setDraft] = React.useState<TreatsDraft>(() => createTreatsDraft({ house: scope, month }));
  const [ready, setReady] = React.useState<TreatsHouseScope | null>(null);
  const [feedback, setFeedback] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const loaded = loadTreatsDraft(browserStorage(), scope, month);
    setDraft(loaded.draft);
    setReady(scope);
  }, [scope, month]);

  React.useEffect(() => {
    if (ready !== scope || draft.house !== scope) return;
    saveTreatsDraft(browserStorage(), draft);
  }, [draft, ready, scope]);

  const active = draft.house === scope ? draft : createTreatsDraft({ house: scope, month });
  const plan = buildTreatsPlan(active.house, active.guests, active.season, active.dietary);
  const visibleStops = TREAT_STOPS.filter((stop) => active.categories.includes(stop.category));
  const sheet = formatTreatsSheet(active);

  function commit(next: TreatsDraft) {
    setDraft(createTreatsDraft({ ...next, house: scope }));
    setFeedback('');
  }

  async function copySheet() {
    const text = formatTreatsSheet(active);
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setFeedback('Copied the sweet treats trail sheet.');
    } catch {
      node?.focus();
      node?.select();
      setFeedback('Clipboard was blocked. The trail sheet is selected below.');
    }
  }

  function resetHouse() {
    setDraft(resetTreatsDraft(browserStorage(), scope, month));
    setReady(scope);
    setFeedback('Sweet treats plan reset for this house.');
  }

  return (
    <section
      data-bot="utah-sweet-treats-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={plan.house}
      data-season={plan.season}
      data-guests={plan.guests}
      data-sleep-cap={plan.sleepCap}
      data-month={month ?? ''}
      className="rounded-[28px] p-5 sm:p-7"
      aria-labelledby="utah-sweet-treats-title"
    >
      <style>{GUIDE_CSS}</style>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">Sweet treats trail</p>
      <h2 id="utah-sweet-treats-title" className="mt-3 font-display text-4xl text-[var(--uml-ink)]">
        Hot chocolate, bakeries, ice cream, and sweet treats
      </h2>
      <p
        className="mt-3 inline-flex rounded-full border border-[var(--uml-line)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]"
        data-bot="sweet-treats-house-badge"
      >
        {plan.houseLabel}
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">{plan.staging.intro}</p>
      <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="sweet-treats-sleep-cap">
        Published beds for this stay: {plan.sleepCap}
      </p>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="sweet-treats-clocks">
        Check-in {plan.clocks.checkIn}. Check-out {plan.clocks.checkOut}. {plan.clocks.quietHours} Published checkout: {plan.departureLine}
      </p>

      <p className="treats-notice mt-5 rounded-2xl px-4 py-3 text-sm leading-relaxed" data-bot="sweet-treats-sunday-notice" role="note">
        {plan.sundayNotice}
      </p>
      <p className="treats-notice mt-3 rounded-2xl px-4 py-3 text-sm leading-relaxed" data-bot="sweet-treats-allergy-notice" role="note">
        {plan.allergyNotice}
      </p>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">Season</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Treat season">
          {TREATS_CALENDAR.map((season) => (
            <button
              key={season.id}
              type="button"
              aria-pressed={active.season === season.id}
              data-bot={`sweet-treats-season-${season.id}`}
              onClick={() => commit({ ...active, season: season.id })}
              className={active.season === season.id ? chipOn : chipIdle}
            >
              {season.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {TREATS_CALENDAR.map((season) => (
          <article
            key={season.id}
            className={season.id === active.season ? 'treats-well rounded-2xl p-4 ring-1 ring-[var(--uml-gold)]' : 'treats-well rounded-2xl p-4'}
            data-bot={`sweet-treats-calendar-${season.id}`}
            aria-current={season.id === active.season ? 'true' : undefined}
          >
            <h3 className="text-sm font-semibold text-[var(--uml-ink)]">
              {season.label}
              <span className="ml-2 font-normal text-[var(--uml-muted)]">{season.span}</span>
            </h3>
          </article>
        ))}
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="sweet-treats-season-summary">
        {plan.seasonSummary}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3" role="group" aria-label="Guest headcount">
        <button
          type="button"
          className="treats-choice inline-flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-40"
          data-bot="sweet-treats-guests-less"
          aria-label="Fewer guests"
          disabled={active.guests <= 1}
          onClick={() => commit({ ...active, guests: clampTreatsGuests(scope, active.guests - 1) })}
        >
          <Minus aria-hidden="true" size={16} />
        </button>
        <p className="min-w-24 text-center text-sm text-[var(--uml-ink)]" data-bot="sweet-treats-guest-count">
          <span className="font-display text-3xl">{active.guests}</span>
          <span className="mt-1 block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">Guests</span>
        </p>
        <button
          type="button"
          className="treats-choice inline-flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-40"
          data-bot="sweet-treats-guests-more"
          aria-label="More guests"
          disabled={active.guests >= plan.sleepCap}
          onClick={() => commit({ ...active, guests: clampTreatsGuests(scope, active.guests + 1) })}
        >
          <Plus aria-hidden="true" size={16} />
        </button>
        <p className="text-sm text-[var(--uml-muted)]">Headcount stays inside the published beds for this stay, including children.</p>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3" data-bot="sweet-treats-servings">
        <CountCard bot="sweet-treats-dozens" label="Pastry or cookie dozens" value={plan.dozens} />
        <CountCard bot="sweet-treats-boxes" label="Share boxes" value={plan.boxes} />
        <CountCard bot="sweet-treats-mugs" label="Cocoa mugs" value={plan.mugs} />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="sweet-treats-serving">
        {plan.servingLine}
      </p>

      <fieldset className="mt-8">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">Dietary reminders</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Dietary reminders">
          {TREAT_DIETARY.map((id) => {
            const on = active.dietary.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                data-bot={`sweet-treats-diet-${id}`}
                onClick={() => commit(toggleTreatDietary(active, id))}
                className={on ? chipOn : chipIdle}
              >
                {TREAT_DIETARY_LABEL[id]}
              </button>
            );
          })}
        </div>
      </fieldset>
      {active.dietary.length > 0 ? (
        <ul className="mt-3 grid gap-2" data-bot="sweet-treats-diet-notes">
          {active.dietary.map((id) => (
            <li key={id} className="text-sm leading-relaxed text-[var(--uml-ink)]" data-bot={`sweet-treats-diet-note-${id}`}>
              {TREAT_DIETARY_COPY[id]}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="sweet-treats-diet-notes">
          No extra dietary flags selected. The allergy notice above still applies.
        </p>
      )}

      <fieldset className="mt-8">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">Treat categories</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Treat categories">
          {TREAT_CATEGORIES.map((id) => {
            const on = active.categories.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                data-bot={`sweet-treats-category-${id}`}
                onClick={() => commit(toggleTreatCategory(active, id))}
                className={on ? chipOn : chipIdle}
              >
                {TREAT_CATEGORY_LABEL[id]}
              </button>
            );
          })}
        </div>
      </fieldset>

      <section className="mt-8" aria-labelledby="sweet-treats-stops-title">
        <h3 id="sweet-treats-stops-title" className="font-display text-2xl text-[var(--uml-ink)]">
          Corridor searches
        </h3>
        <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="sweet-treats-shortlist">
          {active.stopIds.length} {active.stopIds.length === 1 ? 'stop' : 'stops'} on the trail sheet
        </p>
        {visibleStops.length === 0 ? (
          <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="sweet-treats-stops-empty">
            Choose a treat category to see corridor searches. Saved stops stay on the trail sheet.
          </p>
        ) : (
          <div className="mt-3 grid gap-3">
            {visibleStops.map((stop) => (
              <StopCard
                key={stop.id}
                stop={stop}
                season={active.season}
                saved={active.stopIds.includes(stop.id)}
                onToggle={() => commit(toggleTreatStop(active, stop.id))}
              />
            ))}
          </div>
        )}
      </section>

      <section className="treats-well mt-8 rounded-[24px] p-5" data-bot="sweet-treats-staging" aria-labelledby="sweet-treats-staging-title">
        <h3 id="sweet-treats-staging-title" className="font-display text-2xl text-[var(--uml-ink)]">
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

      <label className="mt-8 block" htmlFor="sweet-treats-note">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">Trip note</span>
        <textarea
          id="sweet-treats-note"
          data-bot="sweet-treats-note"
          className="mt-2 w-full resize-y rounded-2xl px-4 py-3 text-sm leading-relaxed"
          rows={4}
          maxLength={TREATS_NOTE_LIMIT}
          value={active.note}
          placeholder="A note for the sweet-treats trail. It is cleaned before it is saved."
          onChange={(event) => commit({ ...active, note: scrubTreatsNote(event.target.value, scope) })}
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="sweet-treats-copy"
          className="treats-choice is-on inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={() => void copySheet()}
        >
          <Copy aria-hidden="true" size={16} />
          Copy trail sheet
        </button>
        <button
          type="button"
          data-bot="sweet-treats-reset"
          className="treats-choice inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={resetHouse}
        >
          <RotateCcw aria-hidden="true" size={16} />
          Reset this house
        </button>
      </div>
      <p className="mt-3 min-h-5 text-sm text-[var(--uml-ink)]" data-bot="sweet-treats-feedback" aria-live="polite">
        {feedback}
      </p>

      <label className="mt-4 block" htmlFor="sweet-treats-sheet">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">{TREATS_SHEET_TITLE}</span>
        <textarea
          id="sweet-treats-sheet"
          ref={sheetRef}
          data-bot="sweet-treats-sheet"
          className="mt-2 w-full resize-y whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed"
          rows={14}
          readOnly
          value={sheet}
          aria-label="Sweet Treats Trail Sheet"
        />
      </label>
    </section>
  );
}

function CountCard({ bot, label, value }: { bot: string; label: string; value: number }) {
  return (
    <article className="treats-well rounded-2xl p-4" data-bot={bot} data-count={value}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold)]">{label}</p>
      <p className="mt-2 font-display text-3xl text-[var(--uml-ink)]">{value}</p>
    </article>
  );
}

function StopCard({
  stop,
  season,
  saved,
  onToggle,
}: {
  stop: TreatStop;
  season: TreatSeason;
  saved: boolean;
  onToggle: () => void;
}) {
  const inSeason = stop.bestSeasons.includes(season);
  const showOff = !inSeason && stop.offSeasonNote.length > 0;
  return (
    <article className="treats-well rounded-[24px] p-4" data-bot={`sweet-treats-stop-${stop.id}`} data-category={stop.category}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold)]">
            {stop.categoryLabel}
            <span className="ml-2 text-[var(--uml-muted)]">{inSeason ? 'Fits this season' : 'Still a fair search'}</span>
          </p>
          <h4 className="mt-1 text-lg text-[var(--uml-ink)]">{stop.name}</h4>
          <p className="mt-1 inline-flex items-center gap-1 text-sm text-[var(--uml-muted)]">
            <MapPin aria-hidden="true" size={14} />
            {stop.corridorLabel}
          </p>
        </div>
        <button
          type="button"
          aria-pressed={saved}
          data-bot={`sweet-treats-save-${stop.id}`}
          onClick={onToggle}
          className={saved ? chipOn : chipIdle}
        >
          {saved ? 'Saved on the trail' : 'Save for the trail'}
        </button>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]">{stop.blurb}</p>
      {showOff ? <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{stop.offSeasonNote}</p> : null}
      <a
        className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--uml-gold)] underline-offset-4 hover:underline"
        href={stop.mapUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-bot={`sweet-treats-map-${stop.id}`}
      >
        Map search
      </a>
    </article>
  );
}
