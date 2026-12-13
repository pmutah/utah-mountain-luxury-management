/**
 * Side 1 owner desk for seasonal HVAC, freeze-guard, and pre-arrival comfort.
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * A partner session passes `hideLindon` and never sees that house.
 * The desk only advises. Copying the brief does not change a thermostat.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Droplets, Leaf, Snowflake, Sun, ThermometerSun } from 'lucide-react';
import type { Reservation } from '../lib/api';
import {
  ENERGY_SEASONS,
  MODE_LABEL,
  SEASON_LABEL,
  buildEnergySchedule,
  inferEnergySeason,
  visibleEnergyHouses,
  type ComfortMode,
  type EnergyHouseFilter,
  type EnergyHouseId,
  type EnergySeason,
} from '../lib/energy-schedules';

export type EnergyScheduleDeskProps = {
  reservations: Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
};

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';
const CHIP_IDLE = `rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] motion-reduce:transition-none ${FOCUS}`;
const CHIP_ON = `rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] motion-reduce:transition-none ${FOCUS}`;

const PILL: Record<EnergyHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

const SEASON_ICON = {
  winter: Snowflake,
  spring: Droplets,
  summer: Sun,
  fall: Leaf,
} as const;

function modeTone(mode: ComfortMode): string {
  if (mode === 'guest_occupied') return 'text-[var(--uml-ink)]';
  if (mode === 'pre_arrival_prep') return 'text-[var(--uml-gold)]';
  if (mode === 'vacant_eco_window') return 'text-[var(--uml-success)]';
  return 'text-[var(--uml-glacier)]';
}

export function EnergyScheduleDesk({ reservations, hideLindon = false, todayIso }: EnergyScheduleDeskProps) {
  const [season, setSeason] = useState<EnergySeason>(() => inferEnergySeason(todayIso));
  const [house, setHouse] = useState<EnergyHouseFilter>('all');
  const [notice, setNotice] = useState('');
  const briefRef = useRef<HTMLTextAreaElement>(null);
  const active: EnergyHouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleEnergyHouses(hideLindon);

  const schedule = useMemo(
    () => buildEnergySchedule(reservations, { todayIso, season, hideLindon, house: active }),
    [reservations, todayIso, season, hideLindon, active],
  );

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('all');
  }, [hideLindon, house]);

  async function copyBrief() {
    const text = schedule.brief;
    const node = briefRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('14-day brief copied.');
    } catch {
      if (node) {
        node.focus();
        node.select();
      }
      setNotice('Clipboard unavailable. The brief is selected in the box.');
    }
  }

  return (
    <section
      data-bot="energy-schedule-desk"
      data-themes="alpine-pine fresh-snow"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-season={schedule.season}
      data-today={schedule.todayIso}
      data-through={schedule.through}
      data-house={schedule.house}
      data-read-only="yes"
      data-changes-thermostats="no"
      data-quotes-savings="no"
      data-freeze-floor={schedule.season === 'winter' ? String(schedule.freezeFloorF) : ''}
      className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-[var(--uml-ink)] motion-reduce:transition-none sm:p-6"
      aria-label="Seasonal HVAC and pre-arrival comfort"
    >
      <style>{`@media (prefers-reduced-motion: reduce) { [data-bot="energy-schedule-desk"] * { animation: none; transition: none; } }`}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Alpine Pine · Fresh Snow</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Comfort schedule</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            Seasonal HVAC, freeze-guard, and pre-arrival comfort for {schedule.lookaheadDays} days, {schedule.todayIso}{' '}
            through {schedule.through}.
          </p>
        </div>
        <button
          type="button"
          data-bot="energy-copy-brief"
          className={`${CHIP_ON} inline-flex items-center gap-2`}
          onClick={() => void copyBrief()}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy 14-day brief
        </button>
      </header>

      <p className="mt-4 max-w-3xl text-sm text-[var(--uml-muted)]" data-bot="energy-read-only">
        <ThermometerSun className="mr-1.5 inline h-3.5 w-3.5 text-[var(--uml-gold)]" aria-hidden="true" />
        {schedule.readOnlyNote}
      </p>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        <button
          type="button"
          data-bot="energy-house-all"
          aria-pressed={active === 'all'}
          className={active === 'all' ? CHIP_ON : CHIP_IDLE}
          onClick={() => setHouse('all')}
        >
          All
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`energy-house-${id}`}
            aria-pressed={active === id}
            className={active === id ? CHIP_ON : CHIP_IDLE}
            onClick={() => setHouse(id)}
          >
            {PILL[id]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Season">
        {ENERGY_SEASONS.map((id) => {
          const Icon = SEASON_ICON[id];
          return (
            <button
              key={id}
              type="button"
              data-bot={`energy-season-${id}`}
              aria-pressed={season === id}
              className={`${season === id ? CHIP_ON : CHIP_IDLE} inline-flex items-center gap-1.5`}
              onClick={() => setSeason(id)}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {SEASON_LABEL[id]}
            </button>
          );
        })}
      </div>

      {schedule.freezeBanner ? (
        <p
          className="mt-5 rounded-2xl border border-[var(--uml-gold)] bg-[color-mix(in_srgb,var(--uml-gold)_12%,transparent)] px-4 py-3 text-sm text-[var(--uml-ink)]"
          data-bot="energy-freeze-banner"
          role="status"
        >
          <Snowflake className="mr-2 inline h-4 w-4 text-[var(--uml-gold)]" aria-hidden="true" />
          {schedule.freezeBanner}
        </p>
      ) : null}

      <p
        className="mt-4 text-sm text-[var(--uml-ink)]"
        data-bot="energy-counts"
        data-days={schedule.counts.days}
        data-guest={schedule.counts.guestOccupied}
        data-prep={schedule.counts.preArrival}
        data-eco={schedule.counts.ecoWindows}
        data-turnover={schedule.counts.turnovers}
      >
        Guest comfort {schedule.counts.guestOccupied} · Pre-arrival {schedule.counts.preArrival} · Eco windows{' '}
        {schedule.counts.ecoWindows} · Turnovers {schedule.counts.turnovers}
      </p>

      {notice ? (
        <p className="mt-3 text-sm text-[var(--uml-glacier)]" role="status" data-bot="energy-notice">
          {notice}
        </p>
      ) : null}

      {schedule.alerts.length > 0 ? (
        <div className="mt-4 space-y-2" data-bot="energy-alerts">
          {schedule.alerts.map((alert) => (
            <p
              key={alert.id}
              data-bot="energy-alert"
              data-tone={alert.tone}
              data-house={alert.house}
              data-date={alert.date}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3 text-sm text-[var(--uml-ink)]"
              role="status"
            >
              {alert.text}
            </p>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-[var(--uml-muted)]" data-bot="energy-alerts-empty">
          No freeze, prep, or partial-wing alerts in this window.
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-3 text-[11px] uppercase tracking-[0.14em]" data-bot="energy-mode-legend">
        {(['guest_occupied', 'pre_arrival_prep', 'vacant_eco_window', 'turnover_day'] as const).map((mode) => (
          <span key={mode} className={modeTone(mode)} data-mode={mode}>
            {MODE_LABEL[mode]}
          </span>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3" data-bot="energy-house-cards">
        {schedule.cards.map((card) => {
          const days = schedule.days.filter((day) => day.house === card.house);
          return (
            <article
              key={card.house}
              data-bot="energy-house-card"
              data-house={card.house}
              data-mode={card.todayMode}
              data-freeze={card.freezeGuard ? 'yes' : 'no'}
              data-shutdown={card.fullHouseShutdown ? 'yes' : 'no'}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4"
            >
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">{card.place}</p>
              <h3 className="mt-1 font-display text-2xl text-[var(--uml-ink)]">{card.label}</h3>
              <p className={`mt-2 text-xs uppercase tracking-[0.14em] ${modeTone(card.todayMode)}`}>
                {MODE_LABEL[card.todayMode]}
              </p>
              <p className="mt-2 text-sm text-[var(--uml-ink)]">{card.todayHeadline}</p>
              {card.wings.length > 0 ? (
                <ul className="mt-3 space-y-1 text-sm text-[var(--uml-muted)]" data-bot="energy-wings">
                  {card.wings.map((wing) => (
                    <li key={wing.wing} data-wing={wing.wing} data-mode={wing.mode}>
                      {wing.label}: {MODE_LABEL[wing.mode]}
                    </li>
                  ))}
                </ul>
              ) : null}
              <ul className="mt-3 space-y-1 text-sm text-[var(--uml-ink)]">
                {card.actions.map((action) => (
                  <li key={action.id} data-bot={`energy-action-${action.id}`}>
                    {action.label}
                  </li>
                ))}
              </ul>
              <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-7 lg:grid-cols-2 xl:grid-cols-7" data-bot="energy-day-plan">
                {days.map((day) => (
                  <li
                    key={day.id}
                    data-date={day.date}
                    data-mode={day.mode}
                    data-freeze={day.freezeGuard ? 'yes' : 'no'}
                    data-shutdown={day.fullHouseShutdown ? 'yes' : 'no'}
                    className="rounded-xl border border-[var(--uml-line)] px-2 py-1.5"
                  >
                    <span className="block text-[10px] uppercase tracking-[0.12em] text-[var(--uml-muted)]">
                      {day.date.slice(5)}
                    </span>
                    <span className={`block text-xs ${modeTone(day.mode)}`}>{MODE_LABEL[day.mode]}</span>
                  </li>
                ))}
              </ol>
            </article>
          );
        })}
      </div>

      <div className="mt-6">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">14-Day Eco & Pre-Arrival Readiness Brief</h3>
        <textarea
          ref={briefRef}
          readOnly
          value={schedule.brief}
          data-bot="energy-brief"
          aria-label="14-Day Eco and Pre-Arrival Readiness Brief"
          className={`mt-3 h-56 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] p-3 font-mono text-xs leading-5 text-[var(--uml-ink)] ${FOCUS}`}
        />
      </div>
    </section>
  );
}
