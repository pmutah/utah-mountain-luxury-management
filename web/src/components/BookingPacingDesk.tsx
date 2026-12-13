import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Reservation } from '../lib/api';
import {
  analyzeBookingPacing,
  formatPaceNights,
  formatPaceShare,
  PACING_EMPTY,
  PACE_HOUSE_LABEL,
  PACE_HOUSE_PILL,
  visiblePacingHouses,
  type BookingPacingReport,
  type PaceCountRow,
  type PaceHouseFilter,
  type PaceHouseId,
  type PaceWeekdayRow,
  type PaceYearFilter,
} from '../lib/booking-pacing';

/**
 * Owner desk for length of stay, booking lead time, and arrival weekday.
 * Alpine Pine and Fresh Snow both read from `--uml-*` tokens.
 * Lindon is omitted from pills, charts, tables, the brief, and the CSV when `hideLindon` is set.
 */

export type BookingPacingDeskProps = {
  reservations: Reservation[];
  hideLindon?: boolean;
};

const DESK_CSS = `
[data-bot="booking-pacing-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="booking-pacing-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="booking-pacing-desk"] button,
[data-bot="booking-pacing-desk"] select,
[data-bot="booking-pacing-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="booking-pacing-desk"] *,
  [data-bot="booking-pacing-desk"] *::before,
  [data-bot="booking-pacing-desk"] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

type Bar = {
  id: string;
  short: string;
  primary: number;
  secondary?: number;
  primaryTitle: string;
  secondaryTitle?: string;
};

const CHART_W = 720;
const CHART_H = 220;
const PAD_X = 16;
const PAD_TOP = 12;
const PAD_BOTTOM = 36;

function Stat({ label, value, detail, bot }: { label: string; value: string; detail: string; bot: string }) {
  return (
    <article
      className="rounded-2xl border px-4 py-3"
      style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-surface-2)' }}
      data-bot={bot}
    >
      <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--uml-muted)' }}>
        {label}
      </p>
      <p className="uml-num mt-2 text-2xl">{value}</p>
      <p className="mt-1 text-xs" style={{ color: 'var(--uml-muted)' }}>
        {detail}
      </p>
    </article>
  );
}

function BarChart({ label, bot, bars }: { label: string; bot: string; bars: readonly Bar[] }) {
  const max = Math.max(1, ...bars.flatMap((bar) => [bar.primary, bar.secondary ?? 0]));
  const plotW = CHART_W - PAD_X * 2;
  const plotH = CHART_H - PAD_TOP - PAD_BOTTOM;
  const groupW = plotW / Math.max(1, bars.length);
  const paired = bars.some((bar) => bar.secondary != null);
  const barW = Math.min(18, groupW * (paired ? 0.28 : 0.42));
  const baseline = PAD_TOP + plotH;

  return (
    <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="mt-4 w-full" role="img" data-bot={bot} aria-label={label}>
      <title>{label}</title>
      <line x1={PAD_X} y1={baseline} x2={CHART_W - PAD_X} y2={baseline} stroke="var(--uml-line)" />
      {bars.map((bar, index) => {
        const groupX = PAD_X + index * groupW;
        const primaryH = (bar.primary / max) * plotH;
        const secondaryH = ((bar.secondary ?? 0) / max) * plotH;
        const primaryX = paired ? groupX + groupW / 2 - barW - 2 : groupX + (groupW - barW) / 2;
        const secondaryX = groupX + groupW / 2 + 2;
        return (
          <g key={bar.id} data-bot={`${bot}-bar`} data-id={bar.id} data-primary={bar.primary} data-secondary={bar.secondary ?? ''}>
            <rect x={primaryX} y={baseline - primaryH} width={barW} height={primaryH} rx={3} fill="var(--uml-gold)">
              <title>{bar.primaryTitle}</title>
            </rect>
            {paired ? (
              <rect x={secondaryX} y={baseline - secondaryH} width={barW} height={secondaryH} rx={3} fill="var(--uml-glacier)">
                <title>{bar.secondaryTitle}</title>
              </rect>
            ) : null}
            <text x={groupX + groupW / 2} y={CHART_H - 12} textAnchor="middle" fontSize="11" fill="var(--uml-muted)">
              {bar.short}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function CountTable({ caption, bot, rows }: { caption: string; bot: string; rows: readonly PaceCountRow[] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[520px] text-left text-sm" data-bot={bot}>
        <caption className="mb-3 text-left text-sm" style={{ color: 'var(--uml-muted)' }}>
          {caption}
        </caption>
        <thead>
          <tr className="text-[10px] uppercase tracking-[0.14em]" style={{ color: 'var(--uml-muted)' }}>
            <th className="py-2 pr-3 font-medium">Bucket</th>
            <th className="py-2 pr-3 font-medium">Stays</th>
            <th className="py-2 pr-3 font-medium">Nights</th>
            <th className="py-2 font-medium">Share</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              data-bot={`${bot}-row`}
              data-id={row.id}
              data-stays={row.stays}
              data-nights={row.nights}
              data-share-bps={row.shareBps ?? ''}
              className="border-t"
              style={{ borderColor: 'var(--uml-line)' }}
            >
              <th scope="row" className="py-2 pr-3 font-medium">
                {row.label}
              </th>
              <td className="uml-num py-2 pr-3">{row.stays}</td>
              <td className="uml-num py-2 pr-3">{row.nights}</td>
              <td className="uml-num py-2">{formatPaceShare(row.shareBps)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WeekdayTable({ rows }: { rows: readonly PaceWeekdayRow[] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[480px] text-left text-sm" data-bot="booking-pacing-weekday-table">
        <caption className="mb-3 text-left text-sm" style={{ color: 'var(--uml-muted)' }}>
          Check-in and check-out use the UTC calendar date on the stay.
        </caption>
        <thead>
          <tr className="text-[10px] uppercase tracking-[0.14em]" style={{ color: 'var(--uml-muted)' }}>
            <th className="py-2 pr-3 font-medium">Weekday</th>
            <th className="py-2 pr-3 font-medium">Arrivals</th>
            <th className="py-2 font-medium">Departures</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              data-bot="booking-pacing-weekday-row"
              data-id={row.id}
              data-arrivals={row.arrivals}
              data-departures={row.departures}
              className="border-t"
              style={{ borderColor: 'var(--uml-line)' }}
            >
              <th scope="row" className="py-2 pr-3 font-medium">
                {row.label}
              </th>
              <td className="uml-num py-2 pr-3">{row.arrivals}</td>
              <td className="uml-num py-2">{row.departures}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function losBars(rows: readonly PaceCountRow[]): Bar[] {
  return rows.map((row) => ({
    id: row.id,
    short: row.shortLabel,
    primary: row.stays,
    primaryTitle: `${row.label}: ${row.stays} stays, ${row.nights} nights`,
  }));
}

function leadBars(rows: readonly PaceCountRow[]): Bar[] {
  return rows.map((row) => ({
    id: row.id,
    short: row.shortLabel,
    primary: row.stays,
    primaryTitle: `${row.label}: ${row.stays} stays`,
  }));
}

function weekdayBars(rows: readonly PaceWeekdayRow[]): Bar[] {
  return rows.map((row) => ({
    id: row.id,
    short: row.shortLabel,
    primary: row.arrivals,
    secondary: row.departures,
    primaryTitle: `${row.label}: ${row.arrivals} arrivals`,
    secondaryTitle: `${row.label}: ${row.departures} departures`,
  }));
}

function channelBars(rows: readonly PaceCountRow[]): Bar[] {
  return rows.map((row) => ({
    id: row.id,
    short: row.shortLabel,
    primary: row.stays,
    primaryTitle: `${row.label}: ${row.stays} stays, ${row.nights} nights`,
  }));
}

function isListedYear(year: PaceYearFilter, years: readonly number[]): year is number {
  return typeof year === 'number' && years.includes(year);
}

export function BookingPacingDesk({ reservations, hideLindon = false }: BookingPacingDeskProps) {
  const [house, setHouse] = useState<PaceHouseFilter>('all');
  const [year, setYear] = useState<PaceYearFilter>('all');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const briefRef = useRef<HTMLTextAreaElement>(null);
  const yearId = useId();
  const activeHouse: PaceHouseFilter = hideLindon && house === 'lindon' ? 'all' : house;

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('all');
  }, [hideLindon, house]);

  useEffect(() => {
    if (copyState !== 'copied' || typeof window === 'undefined') return;
    const id = window.setTimeout(() => setCopyState('idle'), 1600);
    return () => window.clearTimeout(id);
  }, [copyState]);

  const scoped = useMemo(
    () => analyzeBookingPacing({ reservations, hideLindon, house: activeHouse, year: 'all' }),
    [reservations, hideLindon, activeHouse],
  );
  const activeYear: PaceYearFilter = year === 'all' || isListedYear(year, scoped.years) ? year : 'all';
  const report: BookingPacingReport = useMemo(
    () => analyzeBookingPacing({ reservations, hideLindon, house: activeHouse, year: activeYear }),
    [reservations, hideLindon, activeHouse, activeYear],
  );

  useEffect(() => {
    if (year !== 'all' && !isListedYear(year, scoped.years)) setYear('all');
  }, [year, scoped.years]);

  const pills: Array<{ id: PaceHouseFilter; label: string }> = [
    { id: 'all', label: 'All' },
    ...visiblePacingHouses(hideLindon).map((id) => ({ id, label: PACE_HOUSE_PILL[id] })),
  ];

  async function copyBrief() {
    const node = briefRef.current;
    const text = node?.value ?? report.brief;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyState('copied');
    } catch {
      node?.focus();
      node?.select();
      setCopyState('failed');
    }
  }

  function exportCsv() {
    const blob = new Blob([report.csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `booking-pacing-${report.year}-${report.house}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const scopeNames = report.houses.map((id: PaceHouseId) => PACE_HOUSE_LABEL[id]).join(', ');

  return (
    <section
      className="w-full rounded-3xl p-5 text-[var(--uml-ink)] sm:p-8"
      data-bot="booking-pacing-desk"
      data-themes="alpine-pine fresh-snow"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-year={report.year}
      data-house={report.house}
      data-empty={report.empty ? 'yes' : 'no'}
      data-stays={report.stays}
      data-nights={report.nights}
      data-mean={report.meanNights ?? ''}
      data-median={report.medianNights ?? ''}
      data-direct-share-bps={report.directShareBps ?? ''}
      aria-label="Booking pacing desk"
    >
      <style>{DESK_CSS}</style>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="uml-kicker">Owner operations</p>
          <h2 className="font-display mt-2 text-4xl">Booking pace</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6" style={{ color: 'var(--uml-muted)' }}>
            Length of stay, how far ahead the stay was booked, and which weekdays guests arrive and leave. Counts use
            confirmed stays only. A missing booking date stays unrecorded.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="booking-pacing-copy"
            data-copied={copyState === 'copied' ? 'yes' : 'no'}
            onClick={() => void copyBrief()}
            className="rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' }}
          >
            {copyState === 'copied' ? 'Copied' : 'Copy pacing brief'}
          </button>
          <button
            type="button"
            data-bot="booking-pacing-csv"
            onClick={exportCsv}
            className="rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)', background: 'transparent' }}
          >
            Export CSV
          </button>
        </div>
      </div>

      {copyState === 'idle' ? null : (
        <p role="status" className="mt-3 text-sm" data-bot="booking-pacing-copy-state" style={{ color: 'var(--uml-muted)' }}>
          {copyState === 'copied' ? 'Pacing brief copied.' : 'Clipboard was blocked. The pacing brief is selected below.'}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-end gap-4">
        <label className="block text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--uml-muted)' }} htmlFor={yearId}>
          Arrival year
          <select
            id={yearId}
            data-bot="booking-pacing-year"
            value={activeYear === 'all' ? 'all' : String(activeYear)}
            onChange={(event) => {
              const next = event.target.value;
              if (next === 'all') {
                setYear('all');
                return;
              }
              const parsed = Number(next);
              if (Number.isInteger(parsed)) setYear(parsed);
            }}
            className="mt-2 block rounded-full border px-4 py-2 text-sm normal-case tracking-normal"
            style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-surface-input)', color: 'var(--uml-ink)' }}
          >
            <option value="all">All years</option>
            {scoped.years.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" data-bot="booking-pacing-houses" role="group" aria-label="House filter">
        {pills.map((pill) => {
          const pressed = activeHouse === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              data-bot={`booking-pacing-house-${pill.id}`}
              aria-pressed={pressed}
              onClick={() => setHouse(pill.id)}
              className="rounded-full border px-4 py-2 text-xs uppercase tracking-[0.16em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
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

      <p className="mt-4 text-sm" data-bot="booking-pacing-scope" style={{ color: 'var(--uml-muted)' }}>
        In view: {scopeNames}. Arrival year {activeYear === 'all' ? 'is every year on the book' : `is ${activeYear}`}.
      </p>

      {report.empty ? (
        <p className="font-display mt-8 text-3xl" data-bot="booking-pacing-empty">
          {PACING_EMPTY}
        </p>
      ) : null}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-bot="booking-pacing-kpis">
        <Stat bot="booking-pacing-stays" label="Confirmed stays" value={String(report.stays)} detail="Cancelled, blocked, and open requests are out" />
        <Stat bot="booking-pacing-nights" label="Booked nights" value={String(report.nights)} detail="Check-in through the night before checkout" />
        <Stat
          bot="booking-pacing-median"
          label="Median length of stay"
          value={formatPaceNights(report.medianNights)}
          detail={report.meanNights == null ? 'Mean is not available' : `Mean ${formatPaceNights(report.meanNights)} nights`}
        />
        <Stat
          bot="booking-pacing-direct"
          label="Direct share"
          value={formatPaceShare(report.directShareBps)}
          detail={report.directShareBps == null ? 'No confirmed stays' : 'Share of confirmed stays'}
        />
      </div>

      <section className="mt-8" data-bot="booking-pacing-los">
        <h3 className="font-display text-2xl">Length of stay</h3>
        <p className="mt-2 text-sm" style={{ color: 'var(--uml-muted)' }}>
          Gold bars are confirmed stays. A bar at the baseline is a measured zero, not a sample booking.
        </p>
        <BarChart label="Length of stay by confirmed stays" bot="booking-pacing-los-chart" bars={losBars(report.los)} />
        <CountTable caption="Share is the portion of confirmed stays." bot="booking-pacing-los-table" rows={report.los} />
      </section>

      <section className="mt-8" data-bot="booking-pacing-lead">
        <h3 className="font-display text-2xl">Booking lead time</h3>
        <p className="mt-2 text-sm" style={{ color: 'var(--uml-muted)' }}>
          Days from a recorded booking date to check-in, on the UTC calendar. Stays with no usable date stay in
          Unrecorded.
        </p>
        <BarChart label="Booking lead time by confirmed stays" bot="booking-pacing-lead-chart" bars={leadBars(report.lead)} />
        <CountTable caption="Unrecorded means the stay had no usable booking date." bot="booking-pacing-lead-table" rows={report.lead} />
      </section>

      <section className="mt-8" data-bot="booking-pacing-weekdays">
        <h3 className="font-display text-2xl">Arrival and departure days</h3>
        <p className="mt-2 text-sm" style={{ color: 'var(--uml-muted)' }}>
          Gold is check-in. Glacier is check-out. The taller gold bar is the peak arrival day.
        </p>
        <BarChart
          label="Check-ins and check-outs by weekday"
          bot="booking-pacing-weekday-chart"
          bars={weekdayBars(report.weekdays)}
        />
        <div className="mt-2 flex flex-wrap gap-4 text-xs" style={{ color: 'var(--uml-muted)' }}>
          <span>
            <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: 'var(--uml-gold)' }} />
            Check-in
          </span>
          <span>
            <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: 'var(--uml-glacier)' }} />
            Check-out
          </span>
        </div>
        {report.peakArrivalLine ? (
          <p className="mt-3 text-sm" data-bot="booking-pacing-peak-arrival">
            {report.peakArrivalLine}
          </p>
        ) : null}
        {report.peakDepartureLine ? (
          <p className="mt-1 text-sm" data-bot="booking-pacing-peak-departure">
            {report.peakDepartureLine}
          </p>
        ) : null}
        <WeekdayTable rows={report.weekdays} />
      </section>

      <section className="mt-8" data-bot="booking-pacing-channels">
        <h3 className="font-display text-2xl">Channel share</h3>
        <p className="mt-2 text-sm" style={{ color: 'var(--uml-muted)' }}>
          Direct, Airbnb, and VRBO are read from the stay source. Blank and unrecognized sources stay in Other.
        </p>
        <BarChart label="Channel share by confirmed stays" bot="booking-pacing-channel-chart" bars={channelBars(report.channels)} />
        <CountTable caption="Share is stays, not revenue." bot="booking-pacing-channel-table" rows={report.channels} />
      </section>

      <section className="mt-8" data-bot="booking-pacing-brief-panel">
        <h3 className="font-display text-2xl">Pacing brief</h3>
        <textarea
          ref={briefRef}
          readOnly
          spellCheck={false}
          value={report.brief}
          data-bot="booking-pacing-brief"
          aria-label="Pacing brief"
          className="mt-4 h-72 w-full resize-y rounded-2xl border p-4 font-mono text-xs leading-5"
          style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-surface-input)', color: 'var(--uml-ink)' }}
        />
      </section>
    </section>
  );
}
