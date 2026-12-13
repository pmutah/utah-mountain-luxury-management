import * as React from 'react';
import { Copy, MapPin, Shield } from 'lucide-react';
import {
  PARK_COPY_LABEL,
  PARK_DECK,
  PARK_FORMAT_FILTERS,
  PARK_FORMAT_LABEL,
  PARK_FORMAT_NOTE,
  PARK_GUIDE_HEADING,
  PARK_GUIDE_KICKER,
  PARK_HOUSE_LABEL,
  PARK_MAP_LABEL,
  PARK_NOTE_LABEL,
  PARK_NOTE_LIMIT,
  PARK_NOTE_PLACEHOLDER,
  PARK_RANGE_LINE,
  PARK_RESET_LABEL,
  PARK_SAFETY_NOTICE,
  PARK_SEASON_LABEL,
  PARK_SEASON_NOTE,
  PARK_SEASONS,
  PARK_SHEET_LABEL,
  PARK_TIMING_LABEL,
  PARK_TIMING_NOTE,
  PARK_TIMINGS,
  buildParkReadiness,
  createParkState,
  formatParkExtensionSheet,
  loadParkState,
  parkHouseIntro,
  parkSeasonCue,
  parkSleepsLine,
  parkStaging,
  parkStorageKey,
  parksForFormat,
  resetParkState,
  resolveParksHouse,
  saveParkState,
  savedParkStops,
  toggleParkCheck,
  toggleParkId,
  type ParkExtensionState,
  type ParkFormatFilter,
  type ParkSeason,
  type ParkStorage,
  type ParkTiming,
  type ParksHouseScope,
} from '../lib/utah-park-extensions';

export type { ParksHouseScope } from '../lib/utah-park-extensions';

export type UtahParkExtensionsGuideProps = { house?: ParksHouseScope; month?: number };

const GUIDE_CSS = `
[data-bot="utah-park-extensions-guide"] {
  color: var(--uml-ink);
  background:
    linear-gradient(165deg, color-mix(in srgb, var(--uml-glacier) 18%, transparent), transparent 42%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 12%, transparent), transparent 280px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="utah-park-extensions-guide"] .utah-park-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="utah-park-extensions-guide"] button:focus-visible,
[data-bot="utah-park-extensions-guide"] a:focus-visible,
[data-bot="utah-park-extensions-guide"] textarea:focus-visible,
[data-bot="utah-park-extensions-guide"] input:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-park-extensions-guide"] button,
  [data-bot="utah-park-extensions-guide"] a {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-park-extensions-guide"] *,
  [data-bot="utah-park-extensions-guide"] *::before,
  [data-bot="utah-park-extensions-guide"] *::after {
    animation: none !important;
    transition: none !important;
  }
}
`;

const chipOn =
  'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const chipIdle =
  'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]';

function browserStorage(): ParkStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * Distance-honest park planner for a Utah Valley stay and a Mighty 5 extension.
 * The first paint follows the month. Saved plans load after that, one house at a time.
 */
export function UtahParkExtensionsGuide({ house = 'together', month }: UtahParkExtensionsGuideProps) {
  const scope = resolveParksHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [stored, setStored] = React.useState<ParkExtensionState>(() => createParkState({ house: scope, month }));
  const [status, setStatus] = React.useState('');
  const state = stored.house === scope ? stored : createParkState({ house: scope, month });

  React.useEffect(() => {
    setStored(loadParkState(browserStorage(), scope, month));
    setStatus('');
  }, [scope, month]);

  const plan = buildParkReadiness(state.house, state.travelers);
  const staging = parkStaging(state.house);
  const stops = parksForFormat(state.format);
  const saved = savedParkStops(state.parkIds);
  const sheet = formatParkExtensionSheet(state);
  const formatNote = state.format === 'all' ? PARK_RANGE_LINE : PARK_FORMAT_NOTE[state.format];

  function commit(next: ParkExtensionState) {
    const clean = createParkState({ ...next, house: scope, month });
    setStored(clean);
    saveParkState(browserStorage(), clean);
    setStatus('');
  }

  function chooseSeason(season: ParkSeason) {
    commit({ ...state, season });
  }

  function chooseFormat(format: ParkFormatFilter) {
    commit({ ...state, format });
  }

  function chooseTiming(timing: ParkTiming) {
    commit({ ...state, timing });
  }

  function copySheet() {
    const text = formatParkExtensionSheet(state);
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setStatus('Clipboard unavailable. The park extension sheet is selected in the box.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setStatus('Park extension sheet copied.'),
      () => {
        node?.focus();
        node?.select();
        setStatus('Clipboard unavailable. The park extension sheet is selected in the box.');
      },
    );
  }

  function resetSheet() {
    setStored(resetParkState(browserStorage(), scope, month));
    setStatus('Park extension sheet reset for this house.');
  }

  return (
    <section
      id="utah-park-extensions-guide"
      data-bot="utah-park-extensions-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={scope}
      data-season={state.season}
      data-format={state.format}
      data-timing={state.timing}
      data-travelers={plan.travelers}
      data-max={plan.maxTravelers}
      data-vehicles={plan.vehicles}
      data-bottles={plan.waterBottles}
      data-ev={plan.evOvernight ? 'yes' : 'no'}
      data-month={month ?? ''}
      data-storage-key={parkStorageKey(scope)}
      aria-labelledby={titleId}
      className="overflow-hidden rounded-[28px] text-[var(--uml-ink)]"
    >
      <style>{GUIDE_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">{PARK_GUIDE_KICKER}</p>
        <h2 id={titleId} className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl">
          {PARK_GUIDE_HEADING}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">{PARK_DECK}</p>
        <p
          className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]"
          data-bot="utah-park-house"
        >
          {PARK_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-park-intro">
          {parkHouseIntro(scope)}
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-park-sleeps">
          {parkSleepsLine(scope)}
        </p>
        <div className="utah-park-well mt-5 rounded-[24px] border-l-4 border-[var(--uml-gold)] px-4 py-4" data-bot="utah-park-safety-notice" role="note">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            Permits, seasons, and road reality
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{PARK_SAFETY_NOTICE}</p>
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-park-range">
          {PARK_RANGE_LINE}
        </p>
      </div>

      <div className="space-y-5 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Season">
          {PARK_SEASONS.map((id) => (
            <button
              key={id}
              type="button"
              className={state.season === id ? chipOn : chipIdle}
              data-bot="utah-park-season"
              data-season={id}
              aria-pressed={state.season === id}
              onClick={() => chooseSeason(id)}
            >
              {PARK_SEASON_LABEL[id]}
            </button>
          ))}
        </div>
        <p className="utah-park-well rounded-[24px] px-4 py-4 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-park-season-note">
          {PARK_SEASON_NOTE[state.season]}
        </p>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Trip format">
          {PARK_FORMAT_FILTERS.map((id) => (
            <button
              key={id}
              type="button"
              className={state.format === id ? chipOn : chipIdle}
              data-bot="utah-park-format"
              data-format={id}
              aria-pressed={state.format === id}
              onClick={() => chooseFormat(id)}
            >
              {PARK_FORMAT_LABEL[id]}
            </button>
          ))}
        </div>
        <p className="text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-park-format-note">
          {formatNote}
        </p>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Trip timing">
          {PARK_TIMINGS.map((id) => (
            <button
              key={id}
              type="button"
              className={state.timing === id ? chipOn : chipIdle}
              data-bot="utah-park-timing"
              data-timing={id}
              aria-pressed={state.timing === id}
              onClick={() => chooseTiming(id)}
            >
              {PARK_TIMING_LABEL[id]}
            </button>
          ))}
        </div>
        <p className="text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-park-timing-note">
          {PARK_TIMING_NOTE[state.timing]}
        </p>

        <div className="utah-park-well rounded-[24px] px-4 py-4" data-bot="utah-park-party">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">Travelers</p>
          <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Traveler count">
            <button
              type="button"
              className={chipIdle}
              data-bot="utah-park-travelers-fewer"
              onClick={() => commit({ ...state, travelers: state.travelers - 1 })}
              disabled={plan.travelers <= 1}
            >
              Fewer
            </button>
            <p className="min-w-28 text-center text-sm font-semibold text-[var(--uml-ink)]" data-bot="utah-park-traveler-count">
              {countLabel(plan.travelers, 'traveler', 'travelers')}
            </p>
            <button
              type="button"
              className={chipIdle}
              data-bot="utah-park-travelers-more"
              onClick={() => commit({ ...state, travelers: state.travelers + 1 })}
              disabled={plan.travelers >= plan.maxTravelers}
            >
              More
            </button>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-park-vehicles">
            {countLabel(plan.vehicles, 'vehicle', 'vehicles')}. {countLabel(plan.waterBottles, 'water bottle', 'water bottles')}.
          </p>
        </div>

        <ul className="utah-park-well space-y-3 rounded-[24px] px-4 py-4" data-bot="utah-park-checks">
          {plan.checks.map((check) => {
            const checked = state.checkIds.includes(check.id);
            const ev = check.id === 'ev-overnight';
            return (
              <li key={check.id} data-bot={ev ? 'utah-park-ev-check' : 'utah-park-check'} data-check={check.id}>
                <label className="flex min-h-[44px] items-start gap-3 text-sm leading-relaxed text-[var(--uml-ink)]">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4"
                    checked={checked}
                    data-bot="utah-park-check-input"
                    onChange={() => commit({ ...state, checkIds: toggleParkCheck(state.checkIds, check.id, scope, state.travelers) })}
                  />
                  <span>{check.label}</span>
                </label>
              </li>
            );
          })}
        </ul>

        <p className="text-sm text-[var(--uml-muted)]" data-bot="utah-park-saved">
          {saved.length === 0 ? 'No stops on the sheet yet.' : `${countLabel(saved.length, 'stop', 'stops')} on the sheet.`}
        </p>
        {saved.length > 0 ? (
          <ul className="flex flex-wrap gap-2" data-bot="utah-park-saved-list">
            {saved.map((park) => (
              <li key={park.id}>
                <button
                  type="button"
                  className={chipIdle}
                  data-bot="utah-park-remove"
                  data-spot={park.id}
                  onClick={() => commit({ ...state, parkIds: toggleParkId(state.parkIds, park.id) })}
                >
                  Remove {park.name}
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <ul className="space-y-4">
          {stops.map((park) => {
            const selected = state.parkIds.includes(park.id);
            return (
              <li
                key={park.id}
                className="utah-park-well rounded-[24px] px-4 py-4 sm:px-5"
                data-bot="utah-park-card"
                data-spot={park.id}
                data-format={park.format}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">{PARK_FORMAT_LABEL[park.format]}</p>
                <h3 className="font-display mt-1 text-2xl leading-tight text-[var(--uml-ink)]">{park.name}</h3>
                <p className="mt-1 text-sm text-[var(--uml-muted)]">{park.area}</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{park.detail}</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{park.caution}</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-park-spot-note">
                  {parkSeasonCue(park, state.season)}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <a
                    href={park.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-bot="utah-park-map"
                    className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[var(--uml-ink)] underline decoration-[var(--uml-gold)] underline-offset-4"
                  >
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    {PARK_MAP_LABEL}
                  </a>
                  <button
                    type="button"
                    className={selected ? chipOn : chipIdle}
                    data-bot="utah-park-save"
                    data-spot={park.id}
                    data-saved={selected ? 'yes' : 'no'}
                    aria-pressed={selected}
                    onClick={() => commit({ ...state, parkIds: toggleParkId(state.parkIds, park.id) })}
                  >
                    {selected ? 'On the sheet' : 'Add stop'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <section className="utah-park-well rounded-[24px] px-4 py-4 sm:px-5" data-bot="utah-park-staging">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">House staging</p>
          <h3 className="font-display mt-1 text-2xl leading-tight text-[var(--uml-ink)]">{staging.title}</h3>
          {staging.lines.map((line) => (
            <p key={line} className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">
              {line}
            </p>
          ))}
        </section>

        <div className="utah-park-well rounded-[24px] px-4 py-4 sm:px-5">
          <label htmlFor={noteId} className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">
            {PARK_NOTE_LABEL}
          </label>
          <textarea
            id={noteId}
            rows={4}
            maxLength={PARK_NOTE_LIMIT}
            value={state.note}
            placeholder={PARK_NOTE_PLACEHOLDER}
            data-bot="utah-park-note"
            autoComplete="off"
            onChange={(event) => commit({ ...state, note: event.target.value })}
            onBlur={() => {
              if (state.note === state.note.trim()) return;
              commit({ ...state, note: state.note.trim() });
            }}
            className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className={chipOn} data-bot="utah-park-copy" onClick={copySheet}>
              <Copy className="mr-2 inline h-3.5 w-3.5" aria-hidden="true" />
              {PARK_COPY_LABEL}
            </button>
            <button type="button" className={chipIdle} data-bot="utah-park-reset" onClick={resetSheet}>
              {PARK_RESET_LABEL}
            </button>
          </div>
          {status ? (
            <p className="mt-3 text-sm text-[var(--uml-gold)]" aria-live="polite" data-bot="utah-park-notice">
              {status}
            </p>
          ) : null}
          <label htmlFor={sheetId} className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">
            {PARK_SHEET_LABEL}
          </label>
          <textarea
            id={sheetId}
            ref={sheetRef}
            readOnly
            spellCheck={false}
            rows={14}
            value={sheet}
            data-bot="utah-park-sheet"
            aria-label="Park extension sheet"
            onFocus={(focusEvent) => focusEvent.currentTarget.select()}
            className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          />
        </div>
      </div>
    </section>
  );
}
