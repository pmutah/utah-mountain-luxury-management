import * as React from 'react';
import { Car, Copy, RotateCcw, Snowflake, Users, Zap } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  CARPOOL_HOUSES,
  CARPOOL_SEASONS,
  DRIVETRAINS,
  DRIVETRAIN_LABEL,
  DRIVER_LIMIT,
  EMPTY_ROSTER_LINE,
  HOUSE_CHIP,
  MAX_SEATS,
  MIN_SEATS,
  NOTE_LIMIT,
  SEASON_LABEL,
  UDOT_TRACTION_HREF,
  VEHICLE_LIMIT,
  addCarpoolVehicle,
  assessCarpool,
  emptyCarpool,
  isCarpoolHouse,
  loadCarpool,
  removeCarpoolVehicle,
  resetCarpool,
  saveCarpool,
  withPartySize,
  withSeason,
  type CarpoolDraft,
  type CarpoolHouse,
  type CarpoolReadiness,
  type Drivetrain,
} from '../lib/carpool-coordinator';

/**
 * Alpine Pine reads the tokens on :root.
 * Fresh Snow reads the same tokens on html[data-theme="snow"].
 * Motion stays off when the guest asks for less of it.
 */
const STUDIO_CSS = `
[data-bot="carpool-coordinator-studio"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 42% at 100% 0%, var(--uml-bg-glow), transparent 48%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
html[data-theme="snow"] [data-bot="carpool-coordinator-studio"] {
  color: var(--uml-ink);
  background:
    linear-gradient(180deg, rgba(46, 122, 118, 0.08), transparent 180px),
    var(--uml-card);
}
:root:not([data-theme="snow"]) [data-bot="carpool-coordinator-studio"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 42% at 100% 0%, var(--uml-bg-glow), transparent 48%),
    var(--uml-card);
}
[data-bot="carpool-coordinator-studio"] .carpool-well {
  background: var(--uml-surface-2);
  border: 1px solid var(--uml-line);
}
[data-bot="carpool-coordinator-studio"] a:focus-visible,
[data-bot="carpool-coordinator-studio"] button:focus-visible,
[data-bot="carpool-coordinator-studio"] input:focus-visible,
[data-bot="carpool-coordinator-studio"] select:focus-visible,
[data-bot="carpool-coordinator-studio"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="carpool-coordinator-studio"],
  [data-bot="carpool-coordinator-studio"] *,
  [data-bot="carpool-coordinator-studio"] *::before,
  [data-bot="carpool-coordinator-studio"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn =
  'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const chipIdle =
  'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';

const fieldClass =
  'mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-2 text-sm text-[var(--uml-ink)]';

type VehicleForm = {
  driverLabel: string;
  vehicleLabel: string;
  seats: number;
  drivetrain: Drivetrain;
  passengerNote: string;
};

function blankForm(): VehicleForm {
  return {
    driverLabel: '',
    vehicleLabel: '',
    seats: 4,
    drivetrain: 'awd_4wd',
    passengerNote: '',
  };
}

function openHouse(house: HouseId | 'together' | undefined): CarpoolHouse {
  return isCarpoolHouse(house) ? house : 'river';
}

/**
 * Ski-day carpool studio.
 * The roster starts empty. Guests add the cars they are actually bringing.
 * Winter flags an AWD shortfall. Chargers stay on the house that published them.
 */
export function CarpoolCoordinatorStudio({ house: houseProp }: { house?: HouseId | 'together' }) {
  const [house, setHouse] = React.useState<CarpoolHouse>(openHouse(houseProp));
  const [draft, setDraft] = React.useState<CarpoolDraft>(() => emptyCarpool(openHouse(houseProp)));
  const [hydrated, setHydrated] = React.useState(false);
  const [form, setForm] = React.useState<VehicleForm>(blankForm);
  const [notice, setNotice] = React.useState<string | null>(null);
  const planRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setHouse(openHouse(houseProp));
  }, [houseProp]);

  React.useEffect(() => {
    setHydrated(false);
    try {
      setDraft(loadCarpool(window.localStorage, house));
    } catch {
      setDraft(emptyCarpool(house));
    }
    setNotice(null);
    setHydrated(true);
  }, [house]);

  React.useEffect(() => {
    if (!hydrated || draft.house !== house) return;
    saveCarpool(window.localStorage, draft);
  }, [draft, hydrated, house]);

  const readiness: CarpoolReadiness = React.useMemo(() => assessCarpool(draft), [draft]);

  function addVehicle() {
    const result = addCarpoolVehicle(draft, form);
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    setDraft(result.draft);
    setForm((current) => ({ ...blankForm(), seats: current.seats, drivetrain: current.drivetrain }));
    setNotice('Vehicle added to this house roster.');
  }

  function resetRoster() {
    setDraft(resetCarpool(window.localStorage, house));
    setForm(blankForm());
    setNotice('Roster cleared for this house.');
  }

  async function copyPlan() {
    const text = readiness.text;
    const node = planRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('Copied. Paste the Group Carpool & AWD Plan into the family chat.');
    } catch {
      if (node) {
        node.focus();
        node.select();
      }
      setNotice('Clipboard unavailable. The plan is selected in the box.');
    }
  }

  const seatTone = readiness.seatsShortfall > 0 ? 'text-[var(--uml-danger)]' : 'text-[var(--uml-ink)]';
  const awdTone = readiness.winterAwdFlag ? 'text-[var(--uml-danger)]' : 'text-[var(--uml-ink)]';

  return (
    <section
      id="carpool-coordinator-studio"
      data-bot="carpool-coordinator-studio"
      data-themes="alpine-pine fresh-snow"
      data-house={readiness.house}
      data-season={readiness.season}
      data-party={readiness.partySize}
      data-sleeps={readiness.maxSleeps}
      data-vehicles={readiness.vehicleCount}
      data-seats={readiness.totalSeats}
      data-shortfall={readiness.seatsShortfall}
      data-surplus={readiness.seatSurplus}
      data-awd-seats={readiness.awdSeats}
      data-awd-flag={readiness.winterAwdFlag ? 'yes' : 'no'}
      data-ev-count={readiness.evCount}
      data-chargers={readiness.onSiteChargers}
      className="overflow-hidden rounded-[28px] text-[var(--uml-ink)] motion-reduce:transition-none"
      aria-labelledby="carpool-coordinator-title"
    >
      <style>{STUDIO_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">
          <Car className="h-3.5 w-3.5" aria-hidden />
          Ski-day carpool
        </div>
        <h2 id="carpool-coordinator-title" className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl">
          Cars for the canyon
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
          A seating plan for the cars your group is actually bringing. Winter asks who can take the canyon.
          Chargers stay on the house that published them.
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="carpool-house-line">
          {readiness.houseLabel}
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="carpool-honesty">
          {EMPTY_ROSTER_LINE} {readiness.stallHonesty}
        </p>

        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
          {CARPOOL_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={house === id}
              data-bot={`carpool-house-${id}`}
              onClick={() => setHouse(id)}
              className={house === id ? chipOn : chipIdle}
            >
              {HOUSE_CHIP[id]}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Season">
          {CARPOOL_SEASONS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={draft.season === id}
              data-bot={`carpool-season-${id}`}
              onClick={() => {
                setNotice(null);
                setDraft((current) => withSeason(current, id));
              }}
              className={draft.season === id ? chipOn : chipIdle}
            >
              {id === 'winter' ? <Snowflake className="mr-1 inline h-3.5 w-3.5" aria-hidden /> : null}
              {SEASON_LABEL[id]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 px-5 py-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="carpool-well rounded-3xl p-4 sm:p-5" data-bot="carpool-party-panel">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
            <Users className="h-3.5 w-3.5" aria-hidden />
            Overnight party
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
            Overnight cap {readiness.maxSleeps}. The roster does not add beds.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-bot="carpool-party-dec"
              aria-label="Fewer guests"
              onClick={() => setDraft((current) => withPartySize(current, current.partySize - 1))}
              className={chipIdle}
            >
              Fewer
            </button>
            <label className="text-sm text-[var(--uml-muted)]" htmlFor="carpool-party">
              Guests
            </label>
            <input
              id="carpool-party"
              data-bot="carpool-party"
              type="number"
              inputMode="numeric"
              min={1}
              max={readiness.maxSleeps}
              value={readiness.partySize}
              onChange={(event) => {
                const raw = event.target.value.trim();
                setDraft((current) => withPartySize(current, raw === '' ? 1 : Number(raw)));
              }}
              className="w-20 rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-2 text-center text-sm text-[var(--uml-ink)]"
            />
            <button
              type="button"
              data-bot="carpool-party-inc"
              aria-label="More guests"
              onClick={() => setDraft((current) => withPartySize(current, current.partySize + 1))}
              className={chipIdle}
            >
              More
            </button>
          </div>
        </div>

        <div className="carpool-well rounded-3xl p-4 sm:p-5" data-bot="carpool-metrics">
          <dl className="grid grid-cols-2 gap-3">
            <Metric label="Seats" value={readiness.totalSeats} tone="text-[var(--uml-ink)]" />
            <Metric
              label={readiness.seatsShortfall > 0 ? 'Shortfall' : 'Surplus'}
              value={readiness.seatsShortfall > 0 ? readiness.seatsShortfall : readiness.seatSurplus}
              tone={seatTone}
            />
            <Metric label="AWD seats" value={readiness.awdSeats} tone={awdTone} />
            <Metric label="EV vehicles" value={readiness.evCount} tone="text-[var(--uml-ink)]" />
          </dl>
        </div>
      </div>

      <div className="px-5 sm:px-8">
        <div
          className="carpool-well rounded-3xl p-4 sm:p-5"
          data-bot="carpool-awd"
          data-flag={readiness.winterAwdFlag ? 'yes' : 'no'}
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
            <Snowflake className="h-3.5 w-3.5" aria-hidden />
            AWD readiness
          </p>
          <p className={`mt-2 text-sm leading-relaxed ${awdTone}`} data-bot="carpool-awd-message">
            {readiness.awdMessage}
          </p>
        </div>

        <div className="carpool-well mt-4 rounded-3xl p-4 sm:p-5" data-bot="carpool-ev">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
            <Zap className="h-3.5 w-3.5" aria-hidden />
            Charging
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{readiness.evReminder}</p>
        </div>
      </div>

      <form
        className="px-5 py-6 sm:px-8"
        data-bot="carpool-add-form"
        onSubmit={(event) => {
          event.preventDefault();
          addVehicle();
        }}
      >
        <h3 className="font-display text-3xl text-[var(--uml-ink)]">Add a vehicle</h3>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
          Nickname the car. Leave plates, phones, and private details off this list.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="carpool-driver">
            Driver
            <input
              id="carpool-driver"
              data-bot="carpool-driver"
              value={form.driverLabel}
              maxLength={DRIVER_LIMIT}
              placeholder="Alex"
              onChange={(event) => setForm((current) => ({ ...current, driverLabel: event.target.value }))}
              className={fieldClass}
            />
          </label>
          <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="carpool-vehicle">
            Vehicle nickname
            <input
              id="carpool-vehicle"
              data-bot="carpool-vehicle"
              value={form.vehicleLabel}
              maxLength={VEHICLE_LIMIT}
              placeholder="Outback"
              onChange={(event) => setForm((current) => ({ ...current, vehicleLabel: event.target.value }))}
              className={fieldClass}
            />
          </label>
          <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="carpool-seats">
            Seats
            <input
              id="carpool-seats"
              data-bot="carpool-seats"
              type="number"
              inputMode="numeric"
              min={MIN_SEATS}
              max={MAX_SEATS}
              value={form.seats}
              onChange={(event) => setForm((current) => ({ ...current, seats: Number(event.target.value) }))}
              className={fieldClass}
            />
          </label>
          <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="carpool-drivetrain">
            Drivetrain
            <select
              id="carpool-drivetrain"
              data-bot="carpool-drivetrain"
              value={form.drivetrain}
              onChange={(event) => setForm((current) => ({ ...current, drivetrain: event.target.value as Drivetrain }))}
              className={fieldClass}
            >
              {DRIVETRAINS.map((id) => (
                <option key={id} value={id}>
                  {DRIVETRAIN_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="mt-3 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="carpool-note">
          Who rides along
          <textarea
            id="carpool-note"
            data-bot="carpool-note"
            value={form.passengerNote}
            maxLength={NOTE_LIMIT}
            rows={2}
            placeholder="Skis with this car"
            onChange={(event) => setForm((current) => ({ ...current, passengerNote: event.target.value }))}
            className={fieldClass}
          />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" data-bot="carpool-add" className={chipOn}>
            Add vehicle
          </button>
          <button type="button" data-bot="carpool-reset" onClick={resetRoster} className={chipIdle}>
            <RotateCcw className="mr-1 inline h-3.5 w-3.5" aria-hidden />
            Reset
          </button>
        </div>
      </form>

      <div className="px-5 pb-6 sm:px-8" data-bot="carpool-roster">
        <h3 className="font-display text-3xl text-[var(--uml-ink)]">Roster</h3>
        {readiness.vehicleCount === 0 ? (
          <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="carpool-empty">
            {EMPTY_ROSTER_LINE}
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {readiness.vehicles.map((vehicle) => (
              <li key={vehicle.id} className="carpool-well rounded-3xl p-4" data-bot={`carpool-vehicle-${vehicle.id}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--uml-ink)]">
                      {[vehicle.driverLabel, vehicle.vehicleLabel].filter((part) => part.length > 0).join(' · ')}
                    </p>
                    <p className="mt-1 text-sm text-[var(--uml-muted)]">
                      {vehicle.seats} {vehicle.seats === 1 ? 'seat' : 'seats'} · {DRIVETRAIN_LABEL[vehicle.drivetrain]}
                    </p>
                    {vehicle.passengerNote ? (
                      <p className="mt-1 text-sm text-[var(--uml-ink)]">{vehicle.passengerNote}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    data-bot={`carpool-remove-${vehicle.id}`}
                    onClick={() => setDraft((current) => removeCarpoolVehicle(current, vehicle.id))}
                    className={chipIdle}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-[var(--uml-line)] px-5 py-6 sm:px-8">
        <h3 className="font-display text-3xl text-[var(--uml-ink)]">Parking and quiet hours</h3>
        <ul className="mt-3 space-y-2" data-bot="carpool-parking">
          {readiness.parkingLines.map((line) => (
            <li key={line} className="text-sm leading-relaxed text-[var(--uml-ink)]">
              {line}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{readiness.stallHonesty}</p>
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="carpool-hint">
          {readiness.carpoolHint}
        </p>
        <div className="mt-4" data-bot="carpool-traction">
          <p className="text-sm leading-relaxed text-[var(--uml-ink)]">{readiness.tractionNote}</p>
          <a
            href={UDOT_TRACTION_HREF}
            data-bot="carpool-udot"
            className="mt-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-[var(--uml-gold)] underline-offset-4 hover:underline"
            rel="noreferrer"
            target="_blank"
          >
            UDOT traction law
          </a>
        </div>
        <ul className="mt-4 space-y-2" data-bot="carpool-sundance">
          {readiness.sundanceLines.map((line) => (
            <li key={line} className="text-sm leading-relaxed text-[var(--uml-muted)]">
              {line}
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-bot="carpool-copy"
            onClick={() => void copyPlan()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 text-sm font-semibold text-[var(--uml-gold-ink)]"
          >
            <Copy className="h-4 w-4" aria-hidden />
            Copy Group Carpool & AWD Plan
          </button>
        </div>
        {notice ? (
          <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="carpool-notice" aria-live="polite">
            {notice}
          </p>
        ) : null}
        <h3 className="font-display mt-6 text-2xl text-[var(--uml-ink)]">Group Carpool & AWD Plan</h3>
        <textarea
          ref={planRef}
          readOnly
          data-bot="carpool-plan"
          aria-label="Group Carpool and AWD Plan"
          value={readiness.text}
          rows={16}
          className="mt-3 w-full whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-xs leading-relaxed text-[var(--uml-ink)]"
        />
      </div>
    </section>
  );
}

function Metric({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]">{label}</dt>
      <dd className={`font-display uml-num mt-1 text-4xl ${tone}`}>{value}</dd>
    </div>
  );
}
