import { useEffect, useMemo, useRef, useState } from 'react';
import type { Reservation } from '../lib/api';
import {
  DEMAND_HOUSE_PILL,
  analyzeDemandCalendar,
  viewDemandCalendar,
  visibleDemandHouses,
  type DemandHouseFilter,
} from '../lib/demand-calendar';

/**
 * Owner desk for seasonal demand, orphan gaps, and open peak weekends.
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * Lindon is omitted entirely when `hideLindon` is set.
 */

export type DemandCalendarDeskProps = {
  reservations: Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
};

const FIRST_ACTIONS = 6;

function kindLabel(kind: 'orphan-gap' | 'open-peak-weekend'): string {
  return kind === 'orphan-gap' ? 'Orphan gap' : 'Peak weekend';
}

function nightLabel(count: number): string {
  return count === 1 ? '1 night' : `${count} nights`;
}

export function DemandCalendarDesk({ reservations, hideLindon = false, todayIso }: DemandCalendarDeskProps) {
  const [house, setHouse] = useState<DemandHouseFilter>('all');
  const [copied, setCopied] = useState(false);
  const [copyNote, setCopyNote] = useState('');
  const briefRef = useRef<HTMLTextAreaElement | null>(null);
  const active: DemandHouseFilter = hideLindon && house === 'lindon' ? 'all' : house;

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('all');
  }, [hideLindon, house]);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  const report = useMemo(
    () => analyzeDemandCalendar({ reservations, hideLindon, todayIso }),
    [reservations, hideLindon, todayIso],
  );
  const view = useMemo(() => viewDemandCalendar(report, active), [report, active]);
  const pills: Array<{ id: DemandHouseFilter; label: string }> = [
    { id: 'all', label: 'All' },
    ...visibleDemandHouses(hideLindon).map((id) => ({ id, label: DEMAND_HOUSE_PILL[id] })),
  ];

  async function copyBrief() {
    const text = briefRef.current?.value ?? view.brief;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyNote('');
      setCopied(true);
    } catch {
      briefRef.current?.focus();
      briefRef.current?.select();
      setCopied(false);
      setCopyNote('Clipboard was blocked. The brief is selected in the box.');
    }
  }

  return (
    <section
      className="uml-panel w-full rounded-3xl p-6 text-[var(--uml-ink)] sm:p-8"
      data-bot="demand-calendar-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={report.today}
      data-horizon={report.horizonDays}
      data-house={active}
      data-orphans={view.orphanGaps.length}
      data-weekends={view.openPeakWeekends.length}
      aria-label="Apex demand calendar"
    >
      <p className="uml-kicker">Utah seasonal demand</p>
      <h2 className="mt-2 font-display text-4xl">Apex demand desk</h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">
        Open dates in the next {report.horizonDays} nights, set against Utah&apos;s recurring canyon seasons.
        Orphan gaps are 1-3 open nights between confirmed stays. Peak weekends are an open Friday and Saturday
        inside one of those seasons. Apex and Muse get the dates. This desk does not set a price.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="demand-calendar-houses">
        {pills.map((pill) => {
          const pressed = active === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              data-bot={`demand-calendar-house-${pill.id}`}
              aria-pressed={pressed}
              onClick={() => setHouse(pill.id)}
              className="rounded-full border px-4 py-2 text-xs uppercase tracking-[0.16em]"
              style={{
                borderColor: pressed ? 'var(--uml-gold)' : 'var(--uml-line)',
                background: pressed ? 'var(--uml-gold)' : 'transparent',
                color: pressed ? 'var(--uml-gold-ink)' : 'var(--uml-ink)',
              }}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      <div
        className={view.occupancy.length > 2 ? 'mt-6 grid gap-3 sm:grid-cols-3' : 'mt-6 grid gap-3 sm:grid-cols-2'}
        data-bot="demand-calendar-summary"
      >
        {view.occupancy.map((row) => (
          <article
            key={row.house}
            className="rounded-2xl border border-[var(--uml-line)] px-4 py-3"
            data-bot="demand-calendar-occupancy"
            data-house={row.house}
          >
            <p className="text-sm">{row.houseName}</p>
            <p className="uml-num mt-2 text-2xl">{row.peakOpenNights}</p>
            <p className="text-xs text-[var(--uml-muted)]">
              peak nights open · {row.bookedNights} booked · {row.openNights} open
            </p>
          </article>
        ))}
      </div>

      <section className="mt-8" data-bot="demand-calendar-actions" data-count={view.opportunities.length}>
        <h3 className="font-display text-2xl">First actions</h3>
        {view.opportunities.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--uml-muted)]">No open peak nights to promote in this horizon.</p>
        ) : (
          <ol className="mt-4 space-y-3">
            {view.opportunities.slice(0, FIRST_ACTIONS).map((item, index) => (
              <li
                key={item.id}
                className="rounded-2xl border border-[var(--uml-line)] px-4 py-3"
                data-bot="demand-calendar-opportunity"
                data-house={item.house}
                data-kind={item.kind}
                data-check-in={item.checkIn}
                data-nights={item.nights}
              >
                <p className="text-sm">
                  <span className="uml-num text-[var(--uml-gold)]">{index + 1}</span>
                  <span className="mx-2 text-[var(--uml-muted)]">·</span>
                  {kindLabel(item.kind)}
                  <span className="mx-2 text-[var(--uml-muted)]">·</span>
                  {item.houseName}
                  <span className="mx-2 text-[var(--uml-muted)]">·</span>
                  {nightLabel(item.nights)}
                </p>
                <p className="mt-1 text-sm">
                  {item.checkIn} to {item.checkOut}
                  {item.windowName ? ` · ${item.windowName}` : ' · Outside the recurring peaks'}
                </p>
                <p className="mt-1 text-sm leading-6 text-[var(--uml-muted)]">{item.action}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="mt-8" data-bot="demand-calendar-windows">
        <h3 className="font-display text-2xl">Demand windows</h3>
        <div className="mt-4 grid gap-3">
          {view.windows.map((season) => (
            <article
              key={season.id}
              className="rounded-2xl border border-[var(--uml-line)] px-4 py-3"
              data-bot="demand-calendar-window"
              data-window={season.id}
              data-nights={season.nights}
            >
              <p className="text-sm">
                {season.name}
                <span className="ml-2 text-[var(--uml-muted)]">{season.monthsLabel}</span>
              </p>
              {season.nights === 0 ? (
                <p className="mt-1 text-sm text-[var(--uml-muted)]">Outside this horizon.</p>
              ) : (
                <ul className="mt-2 space-y-1">
                  {season.houses.map((row) => (
                    <li key={row.house} className="text-sm text-[var(--uml-muted)]" data-house={row.house}>
                      {row.houseName}: {row.bookedNights} booked, {row.openNights} open
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8" data-bot="demand-calendar-orphans" data-count={view.orphanGaps.length}>
        <h3 className="font-display text-2xl">Orphan gap nights</h3>
        {view.orphanGaps.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="demand-calendar-orphan-empty">
            No orphan gaps in this horizon.
          </p>
        ) : (
          <ul className="mt-4 max-h-80 space-y-3 overflow-y-auto">
            {view.orphanGaps.map((gap) => (
              <li
                key={gap.id}
                className="rounded-2xl border px-4 py-3"
                style={{ borderColor: 'var(--uml-gold)' }}
                data-bot="demand-calendar-orphan"
                data-house={gap.house}
                data-check-in={gap.checkIn}
                data-check-out={gap.checkOut}
                data-nights={gap.nights}
              >
                <p className="text-sm">
                  {gap.houseName}
                  <span className="mx-2 text-[var(--uml-muted)]">·</span>
                  {nightLabel(gap.nights)}
                  <span className="mx-2 text-[var(--uml-muted)]">·</span>
                  {gap.checkIn} to {gap.checkOut}
                </p>
                <p className="mt-1 text-sm leading-6 text-[var(--uml-muted)]">{gap.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8" data-bot="demand-calendar-weekends" data-count={view.openPeakWeekends.length}>
        <h3 className="font-display text-2xl">Open peak weekends</h3>
        {view.openPeakWeekends.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="demand-calendar-weekend-empty">
            No open peak weekends in this horizon.
          </p>
        ) : (
          <ul className="mt-4 max-h-80 space-y-3 overflow-y-auto">
            {view.openPeakWeekends.map((weekend) => (
              <li
                key={weekend.id}
                className="rounded-2xl border border-[var(--uml-line)] px-4 py-3"
                data-bot="demand-calendar-weekend"
                data-house={weekend.house}
                data-check-in={weekend.checkIn}
                data-check-out={weekend.checkOut}
                data-nights={weekend.nights}
              >
                <p className="text-sm">
                  {weekend.houseName}
                  <span className="mx-2 text-[var(--uml-muted)]">·</span>
                  {weekend.checkIn} to {weekend.checkOut}
                  <span className="mx-2 text-[var(--uml-muted)]">·</span>
                  {weekend.windowName}
                </p>
                <p className="mt-1 text-sm leading-6 text-[var(--uml-muted)]">
                  {weekend.coveredByOrphan ? 'This weekend sits inside an orphan gap.' : weekend.reason}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8" data-bot="demand-calendar-brief-panel">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl">Apex demand brief</h3>
          <button
            type="button"
            data-bot="demand-calendar-copy"
            data-copied={copied ? 'yes' : 'no'}
            onClick={() => void copyBrief()}
            className="rounded-full border px-4 py-2 text-xs uppercase tracking-[0.16em]"
            style={{
              borderColor: 'var(--uml-gold)',
              background: 'var(--uml-gold)',
              color: 'var(--uml-gold-ink)',
            }}
          >
            {copied ? 'Copied' : 'Copy Apex brief'}
          </button>
        </div>
        <textarea
          ref={briefRef}
          readOnly
          spellCheck={false}
          value={view.brief}
          data-bot="demand-calendar-brief"
          aria-label="Apex demand brief"
          className="mt-4 h-64 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] p-4 font-mono text-xs leading-5 text-[var(--uml-ink)]"
        />
        {copyNote ? (
          <p className="mt-2 text-sm text-[var(--uml-muted)]" role="status">
            {copyNote}
          </p>
        ) : null}
      </section>
    </section>
  );
}
