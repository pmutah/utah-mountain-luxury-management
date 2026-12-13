import * as React from 'react';
import { Copy } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  ARRIVAL_CORRIDORS,
  ARRIVAL_DAYS,
  ARRIVAL_HOUSES,
  ARRIVAL_SEASONS,
  CAR_LABEL_LIMIT,
  CORRIDOR_LABEL,
  DAY_LABEL,
  ERRAND_CATEGORY_LABEL,
  SEASON_LABEL,
  SHEET_HEADING,
  arrivalHouseLabel,
  describeArrivalErrands,
  isArrivalHouse,
  loadArrivalErrands,
  resetArrivalErrands,
  saveArrivalErrands,
  setArrivalCorridor,
  setArrivalDay,
  setArrivalSeason,
  setCarLabel,
  setStopChecked,
} from '../lib/arrival-errands';
import type { ArrivalErrandPlan, ArrivalErrandStop, ArrivalHouse, StopAssignment } from '../lib/arrival-errands';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const PLANNER_CSS = `
[data-bot="arrival-errands-planner"] {
  color: var(--uml-ink);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 16%, transparent), transparent 180px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="arrival-errands-planner"] .arrival-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="arrival-errands-planner"] .arrival-banner {
  background: var(--uml-surface-2);
  border: 1px solid var(--uml-gold);
}
[data-bot="arrival-errands-planner"] .arrival-sheet {
  background: var(--uml-surface-2);
  border: 1px solid var(--uml-line);
  color: var(--uml-ink);
}
[data-bot="arrival-errands-planner"] :is(button, input, textarea, a):focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="arrival-errands-planner"] button,
  [data-bot="arrival-errands-planner"] input,
  [data-bot="arrival-errands-planner"] a {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="arrival-errands-planner"] *,
  [data-bot="arrival-errands-planner"] *::before,
  [data-bot="arrival-errands-planner"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

export type ArrivalErrandsPlannerProps = {
  house?: HouseId | 'together';
};

function chipClass(on: boolean): string {
  if (on) {
    return `rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--uml-gold-ink)] ${FOCUS}`;
  }
  return `rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] ${FOCUS}`;
}

const fieldClass = `mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`;

function assignmentFor(plan: ArrivalErrandPlan, stopId: string): StopAssignment {
  return plan.assignments.find((row) => row.stopId === stopId) ?? { stopId, checked: false, carLabel: '' };
}

export function ArrivalErrandsPlanner({ house }: ArrivalErrandsPlannerProps) {
  const controlled = isArrivalHouse(house);
  const [picked, setPicked] = React.useState<ArrivalHouse>(controlled ? house : 'river');
  const active: ArrivalHouse = controlled ? house : picked;
  const [plan, setPlan] = React.useState<ArrivalErrandPlan>(() => describeArrivalErrands({ house: active }).plan);
  const [readyHouse, setReadyHouse] = React.useState<ArrivalHouse | null>(null);
  const [notice, setNotice] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setPlan(loadArrivalErrands(window.localStorage, active));
    setReadyHouse(active);
    setNotice('');
  }, [active]);

  React.useEffect(() => {
    if (readyHouse !== active || plan.house !== active) return;
    saveArrivalErrands(window.localStorage, plan);
  }, [active, plan, readyHouse]);

  const shown = plan.house === active ? plan : describeArrivalErrands({ house: active }).plan;
  const brief = describeArrivalErrands(shown);
  const checked = shown.assignments.filter((row) => row.checked).length;

  function commit(next: ArrivalErrandPlan, rejection = false) {
    setPlan(next);
    setNotice(rejection ? 'Use a short car or driver name.' : '');
  }

  function chooseHouse(next: ArrivalHouse) {
    if (controlled) return;
    setPicked(next);
  }

  function labelCar(stopId: string, value: string) {
    const next = setCarLabel(shown, stopId, value);
    const cleaned = next.assignments.find((row) => row.stopId === stopId)?.carLabel ?? '';
    const rejected = value.trim().length > 0 && cleaned.length === 0;
    commit(next, rejected);
  }

  async function copyPlan() {
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief.sheet);
      setNotice('Copied. Paste the Arrival Errand Plan into the group chat.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The plan is selected in the box.');
    }
  }

  function resetPlan() {
    setPlan(resetArrivalErrands(window.localStorage, active));
    setReadyHouse(active);
    setNotice('Errand plan reset.');
  }

  return (
    <section
      data-bot="arrival-errands-planner"
      data-themes="alpine-pine fresh-snow"
      data-house={shown.house}
      data-controlled={controlled ? 'yes' : 'no'}
      data-corridor={shown.corridor}
      data-day={shown.day}
      data-season={shown.season}
      data-sunday={brief.sundayHours ? 'yes' : 'no'}
      className="rounded-[28px] p-5 text-[var(--uml-ink)] sm:p-7"
      aria-labelledby="arrival-errands-title"
    >
      <style>{PLANNER_CSS}</style>
      <p className="uml-kicker">Arrival day</p>
      <h2 id="arrival-errands-title" className="mt-2 font-display text-4xl text-[var(--uml-ink)]">
        Stop before the canyon
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Grocery, pharmacy, gear, and the errand run in Orem, Lindon, and Provo, before US-189. Check a stop
        and name the car that will make it. The group shops.
      </p>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="arrival-errands-house">
        {arrivalHouseLabel(shown.house)}
      </p>
      {brief.setting ? (
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="arrival-errands-setting">
          {brief.setting}
        </p>
      ) : null}

      {controlled ? null : (
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
          {ARRIVAL_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              data-bot={`arrival-errands-house-${id}`}
              aria-pressed={active === id}
              onClick={() => chooseHouse(id)}
              className={chipClass(active === id)}
            >
              {arrivalHouseLabel(id)}
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Arrival corridor">
        {ARRIVAL_CORRIDORS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`arrival-errands-corridor-${id}`}
            aria-pressed={shown.corridor === id}
            onClick={() => commit(setArrivalCorridor(shown, id))}
            className={chipClass(shown.corridor === id)}
          >
            {CORRIDOR_LABEL[id]}
          </button>
        ))}
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="arrival-errands-route">
        {brief.corridorLine}
      </p>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Arrival day">
        {ARRIVAL_DAYS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`arrival-errands-day-${id}`}
            aria-pressed={shown.day === id}
            onClick={() => commit(setArrivalDay(shown, id))}
            className={chipClass(shown.day === id)}
          >
            {DAY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Season">
        {ARRIVAL_SEASONS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`arrival-errands-season-${id}`}
            aria-pressed={shown.season === id}
            onClick={() => commit(setArrivalSeason(shown, id))}
            className={chipClass(shown.season === id)}
          >
            {SEASON_LABEL[id]}
          </button>
        ))}
      </div>

      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="arrival-errands-geography">
        {brief.geography}
      </p>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="arrival-errands-ev">
        {brief.evNote}
      </p>

      {brief.sundayHours ? (
        <div className="arrival-banner mt-4 rounded-2xl p-4" data-bot="arrival-errands-sunday" role="note">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">Sunday arrival</p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{brief.sundayHours}</p>
          {brief.dabsAlert ? (
            <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="arrival-errands-dabs">
              {brief.dabsAlert}
            </p>
          ) : null}
        </div>
      ) : null}

      <ul className="mt-5 grid gap-3">
        {brief.stops.map((stop) => (
          <StopCard
            key={stop.id}
            stop={stop}
            assignment={assignmentFor(shown, stop.id)}
            sundayWine={shown.day === 'sunday_arrival' && stop.category === 'wine_spirits'}
            onChecked={(checked) => commit(setStopChecked(shown, stop.id, checked))}
            onLabel={(value) => labelCar(stop.id, value)}
          />
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-bot="arrival-errands-copy"
          onClick={() => void copyPlan()}
          className={`inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)] ${FOCUS}`}
        >
          <Copy className="h-4 w-4" aria-hidden />
          Copy Arrival Errand Plan
        </button>
        <button
          type="button"
          data-bot="arrival-errands-reset"
          onClick={resetPlan}
          className={`rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
        >
          Reset
        </button>
        <span className="text-xs text-[var(--uml-muted)]" data-bot="arrival-errands-progress">
          {checked} of {brief.stops.length} stops checked.
        </span>
      </div>
      {notice ? (
        <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="arrival-errands-notice" aria-live="polite">
          {notice}
        </p>
      ) : null}

      <h3 className="mt-6 font-display text-2xl text-[var(--uml-ink)]">{SHEET_HEADING}</h3>
      <textarea
        ref={sheetRef}
        readOnly
        rows={16}
        value={brief.sheet}
        aria-label={SHEET_HEADING}
        data-bot="arrival-errands-sheet"
        className={`arrival-sheet mt-3 w-full resize-y rounded-2xl p-4 text-xs leading-relaxed ${FOCUS}`}
      />
    </section>
  );
}

function StopCard({
  stop,
  assignment,
  sundayWine,
  onChecked,
  onLabel,
}: {
  stop: ArrivalErrandStop;
  assignment: StopAssignment;
  sundayWine: boolean;
  onChecked: (checked: boolean) => void;
  onLabel: (value: string) => void;
}) {
  const checkId = `arrival-errands-check-${stop.id}`;
  const carId = `arrival-errands-car-${stop.id}`;
  const tone = sundayWine ? 'border-[var(--uml-gold)]' : 'border-[var(--uml-line)]';
  return (
    <li
      className={`arrival-well rounded-[24px] border p-4 ${tone}`}
      data-bot={`arrival-errands-stop-${stop.id}`}
      data-category={stop.category}
      data-anchor={stop.anchor}
      data-checked={assignment.checked ? 'yes' : 'no'}
    >
      <label className="flex items-start gap-3" htmlFor={checkId}>
        <input
          id={checkId}
          type="checkbox"
          className={`mt-1 h-4 w-4 accent-[var(--uml-gold)] ${FOCUS}`}
          checked={assignment.checked}
          data-bot={`arrival-errands-check-${stop.id}`}
          onChange={(event) => onChecked(event.target.checked)}
        />
        <span>
          <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
            {ERRAND_CATEGORY_LABEL[stop.category]}
          </span>
          <span className="mt-1 block font-display text-2xl text-[var(--uml-ink)]">{stop.title}</span>
        </span>
      </label>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]">{stop.detail}</p>
      <p className="mt-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        {stop.anchor} · before US-189
      </p>
      <a
        href={stop.mapsUrl}
        target="_blank"
        rel="noreferrer noopener"
        data-bot={`arrival-errands-map-${stop.id}`}
        className={`mt-3 inline-flex text-sm font-semibold text-[var(--uml-gold)] underline-offset-4 hover:underline ${FOCUS}`}
      >
        Google Maps
      </a>
      <label className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor={carId}>
        Car or driver
        <input
          id={carId}
          value={assignment.carLabel}
          maxLength={CAR_LABEL_LIMIT}
          placeholder="Car 1"
          autoComplete="off"
          aria-label={`Car or driver for ${stop.title}`}
          data-bot={`arrival-errands-car-${stop.id}`}
          onChange={(event) => onLabel(event.target.value)}
          className={fieldClass}
        />
      </label>
      <p className="mt-1 text-xs text-[var(--uml-muted)]">A short name such as Car 1 or Sarah&apos;s SUV.</p>
    </li>
  );
}
