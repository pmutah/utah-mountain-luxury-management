import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Reservation } from '../lib/api';
import {
  analyzeYoyPace,
  formatOccupancyBps,
  formatSignedCents,
  formatSignedCount,
  formatSignedOccupancyBps,
  formatYoyCents,
  resolveYoyYears,
  visibleYoyHouses,
  YOY_HOUSE_PILL,
  yoyCountLabel,
  yoyYearChoices,
  type YoyHouseFilter,
  type YoyMonthRow,
  type YoyPaceReport,
} from '../lib/yoy-pace';

/**
 * Owner desk for year-over-year nights, occupancy, and verified payout.
 * Alpine Pine and Fresh Snow both read from `--uml-*` tokens.
 * Lindon is omitted from pills, bars, rows, and exports when `hideLindon` is set.
 */

export type YearOverYearPaceDeskProps = {
  reservations: Reservation[];
  hideLindon?: boolean;
  baseYear?: number;
  compareYear?: number;
};

const CHART_W = 720;
const CHART_H = 248;
const PAD_X = 12;
const PAD_TOP = 16;
const PAD_BOTTOM = 32;

function deltaColor(value: number | null): string {
  if (value == null || value === 0) return 'var(--uml-muted)';
  return value > 0 ? 'var(--uml-success)' : 'var(--uml-danger)';
}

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

function DualBarChart({ report }: { report: YoyPaceReport }) {
  const max = Math.max(1, ...report.months.map((row) => Math.max(row.base.nights, row.compare.nights)));
  const plotW = CHART_W - PAD_X * 2;
  const plotH = CHART_H - PAD_TOP - PAD_BOTTOM;
  const groupW = plotW / 12;
  const barW = Math.min(16, groupW * 0.28);
  const baseline = PAD_TOP + plotH;

  return (
    <svg
      viewBox={`0 0 ${CHART_W} ${CHART_H}`}
      className="mt-4 w-full"
      role="img"
      data-bot="yoy-pace-chart"
      aria-label={`Booked nights by month, ${report.baseYear} and ${report.compareYear}`}
    >
      <title>{`Booked nights by month, ${report.baseYear} and ${report.compareYear}`}</title>
      <line x1={PAD_X} y1={baseline} x2={CHART_W - PAD_X} y2={baseline} stroke="var(--uml-line)" />
      {report.months.map((row, index) => {
        const groupX = PAD_X + index * groupW;
        const baseH = (row.base.nights / max) * plotH;
        const compareH = (row.compare.nights / max) * plotH;
        const baseX = groupX + groupW / 2 - barW - 2;
        const compareX = groupX + groupW / 2 + 2;
        return (
          <g key={row.month} data-bot="yoy-pace-bar" data-month={row.month}>
            <rect
              x={baseX}
              y={baseline - baseH}
              width={barW}
              height={baseH}
              rx={3}
              fill="var(--uml-gold)"
              data-year={report.baseYear}
              data-nights={row.base.nights}
            >
              <title>{`${row.label} ${report.baseYear}: ${row.base.nights} booked nights`}</title>
            </rect>
            <rect
              x={compareX}
              y={baseline - compareH}
              width={barW}
              height={compareH}
              rx={3}
              fill="var(--uml-glacier)"
              data-year={report.compareYear}
              data-nights={row.compare.nights}
            >
              <title>{`${row.label} ${report.compareYear}: ${row.compare.nights} booked nights`}</title>
            </rect>
            <text
              x={groupX + groupW / 2}
              y={CHART_H - 10}
              textAnchor="middle"
              fontSize="11"
              fill="var(--uml-muted)"
            >
              {row.shortLabel}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function MonthCells({ row }: { row: YoyMonthRow }) {
  return (
    <>
      <td className="uml-num py-2 pr-3">{row.base.nights}</td>
      <td className="uml-num py-2 pr-3">{row.compare.nights}</td>
      <td className="uml-num py-2 pr-3" style={{ color: deltaColor(row.nightDelta) }}>
        {formatSignedCount(row.nightDelta)}
      </td>
      <td className="uml-num py-2 pr-3">{formatOccupancyBps(row.base.occupancyBps)}</td>
      <td className="uml-num py-2 pr-3">{formatOccupancyBps(row.compare.occupancyBps)}</td>
      <td className="uml-num py-2 pr-3" style={{ color: deltaColor(row.occupancyDeltaBps) }}>
        {formatSignedOccupancyBps(row.occupancyDeltaBps)}
      </td>
      <td className="uml-num py-2 pr-3">{formatYoyCents(row.base.verifiedPayoutCents)}</td>
      <td className="uml-num py-2 pr-3">{formatYoyCents(row.compare.verifiedPayoutCents)}</td>
      <td className="uml-num py-2" style={{ color: deltaColor(row.verifiedPayoutDeltaCents) }}>
        {formatSignedCents(row.verifiedPayoutDeltaCents)}
      </td>
    </>
  );
}

export function YearOverYearPaceDesk({
  reservations,
  hideLindon = false,
  baseYear: baseYearProp,
  compareYear: compareYearProp,
}: YearOverYearPaceDeskProps) {
  const initialYears = resolveYoyYears(baseYearProp, compareYearProp);
  const [baseYear, setBaseYear] = useState(initialYears.baseYear);
  const [compareYear, setCompareYear] = useState(initialYears.compareYear);
  const [house, setHouse] = useState<YoyHouseFilter>('all');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const summaryRef = useRef<HTMLTextAreaElement>(null);
  const baseId = useId();
  const compareId = useId();
  const active: YoyHouseFilter = hideLindon && house === 'lindon' ? 'all' : house;

  useEffect(() => {
    if (baseYearProp == null && compareYearProp == null) return;
    const next = resolveYoyYears(baseYearProp, compareYearProp);
    setBaseYear(next.baseYear);
    setCompareYear(next.compareYear);
  }, [baseYearProp, compareYearProp]);

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('all');
  }, [hideLindon, house]);

  useEffect(() => {
    if (copyState !== 'copied' || typeof window === 'undefined') return;
    const id = window.setTimeout(() => setCopyState('idle'), 1600);
    return () => window.clearTimeout(id);
  }, [copyState]);

  const report = useMemo(
    () => analyzeYoyPace({ reservations, hideLindon, baseYear, compareYear, house: active }),
    [reservations, hideLindon, baseYear, compareYear, active],
  );
  const years = useMemo(
    () => yoyYearChoices(reservations, baseYear, compareYear),
    [reservations, baseYear, compareYear],
  );
  const pills: Array<{ id: YoyHouseFilter; label: string }> = [
    { id: 'all', label: 'All' },
    ...visibleYoyHouses(hideLindon).map((id) => ({ id, label: YOY_HOUSE_PILL[id] })),
  ];
  const yearDelta = deltasOf(report);

  async function copySummary() {
    const text = summaryRef.current?.value ?? report.summary;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyState('copied');
    } catch {
      summaryRef.current?.focus();
      summaryRef.current?.select();
      setCopyState('failed');
    }
  }

  function exportCsv() {
    const blob = new Blob([report.csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `yoy-pace-${report.baseYear}-${report.compareYear}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section
      className="uml-panel w-full rounded-3xl p-5 text-[var(--uml-ink)] sm:p-8"
      style={{ boxShadow: 'var(--uml-shadow)' }}
      data-bot="yoy-pace-desk"
      data-themes="alpine-pine fresh-snow"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-base-year={report.baseYear}
      data-compare-year={report.compareYear}
      data-house={active}
      data-empty={report.empty ? 'yes' : 'no'}
      aria-label="Year-over-year pace desk"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="uml-kicker">Occupancy and verified payout</p>
          <h2 className="font-display mt-2 text-4xl">Year-over-year pace</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6" style={{ color: 'var(--uml-muted)' }}>
            Alpine Pine and Fresh Snow. Booked nights and received payout for two calendar years, split night by night
            when a stay crosses a month. Pending channel holds stay on their own line.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="yoy-pace-copy"
            data-copied={copyState === 'copied' ? 'yes' : 'no'}
            onClick={() => void copySummary()}
            className="rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' }}
          >
            {copyState === 'copied' ? 'Copied' : 'Copy summary'}
          </button>
          <button
            type="button"
            data-bot="yoy-pace-csv"
            onClick={exportCsv}
            className="rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)', background: 'transparent' }}
          >
            Export CSV
          </button>
        </div>
      </div>

      {copyState === 'idle' ? null : (
        <p role="status" className="mt-3 text-sm" data-bot="yoy-pace-copy-state" style={{ color: 'var(--uml-muted)' }}>
          {copyState === 'copied' ? 'Summary copied.' : 'Clipboard was blocked. The summary is selected below.'}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-end gap-4" data-bot="yoy-pace-years">
        <label className="block text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--uml-muted)' }} htmlFor={baseId}>
          Base year
          <select
            id={baseId}
            data-bot="yoy-pace-base-year"
            value={baseYear}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (Number.isInteger(next)) setBaseYear(next);
            }}
            className="mt-2 block rounded-full border px-4 py-2 text-sm normal-case tracking-normal"
            style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-surface-input)', color: 'var(--uml-ink)' }}
          >
            {years.map((year) => (
              <option key={`base-${year}`} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
        <label
          className="block text-[10px] uppercase tracking-[0.16em]"
          style={{ color: 'var(--uml-muted)' }}
          htmlFor={compareId}
        >
          Compare year
          <select
            id={compareId}
            data-bot="yoy-pace-compare-year"
            value={compareYear}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (Number.isInteger(next)) setCompareYear(next);
            }}
            className="mt-2 block rounded-full border px-4 py-2 text-sm normal-case tracking-normal"
            style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-surface-input)', color: 'var(--uml-ink)' }}
          >
            {years.map((year) => (
              <option key={`compare-${year}`} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
      </div>

      {baseYear === compareYear ? (
        <p className="mt-3 text-sm" data-bot="yoy-pace-same-year" style={{ color: 'var(--uml-muted)' }}>
          Both columns are {baseYear}, so every delta is that year compared with itself.
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2" data-bot="yoy-pace-houses">
        {pills.map((pill) => {
          const pressed = active === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              data-bot={`yoy-pace-house-${pill.id}`}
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

      {report.empty ? (
        <p className="font-display mt-8 text-3xl" data-bot="yoy-pace-empty">
          No confirmed stays in either year.
        </p>
      ) : null}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-bot="yoy-pace-stats">
        <Stat
          bot="yoy-pace-night-delta"
          label="Night delta"
          value={formatSignedCount(report.nightDelta)}
          detail={`${yoyCountLabel(report.base.nights, 'booked night', 'booked nights')} to ${yoyCountLabel(report.compare.nights, 'booked night', 'booked nights')}`}
        />
        <Stat
          bot="yoy-pace-occupancy-delta"
          label="Occupancy delta"
          value={formatSignedOccupancyBps(report.occupancyDeltaBps)}
          detail={`${formatOccupancyBps(report.base.occupancyBps)} to ${formatOccupancyBps(report.compare.occupancyBps)}`}
        />
        <Stat
          bot="yoy-pace-payout-delta"
          label="Verified payout delta"
          value={formatSignedCents(report.verifiedPayoutDeltaCents)}
          detail={`${formatYoyCents(report.base.verifiedPayoutCents)} to ${formatYoyCents(report.compare.verifiedPayoutCents)}`}
        />
        <Stat
          bot="yoy-pace-pending-total"
          label="Pending holds"
          value={formatYoyCents(report.base.pendingQuotedCents + report.compare.pendingQuotedCents)}
          detail={`${yoyCountLabel(report.base.pendingNights + report.compare.pendingNights, 'booked night', 'booked nights')} still on hold`}
        />
      </div>

      <section className="mt-8" data-bot="yoy-pace-chart-panel">
        <h3 className="font-display text-2xl">Monthly booked nights</h3>
        <p className="mt-2 text-sm" style={{ color: 'var(--uml-muted)' }}>
          Gold is {report.baseYear}. Glacier is {report.compareYear}. Bar height is booked nights after the calendar split.
        </p>
        <DualBarChart report={report} />
        <div className="mt-2 flex flex-wrap gap-4 text-xs" style={{ color: 'var(--uml-muted)' }}>
          <span>
            <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: 'var(--uml-gold)' }} />
            {report.baseYear} base
          </span>
          <span>
            <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: 'var(--uml-glacier)' }} />
            {report.compareYear} compare
          </span>
        </div>
      </section>

      <div className="mt-8 overflow-x-auto" data-bot="yoy-pace-table">
        <table className="w-full min-w-[880px] text-left text-sm">
          <caption className="mb-3 text-left text-sm" style={{ color: 'var(--uml-muted)' }}>
            Nights are booked nights. Occupancy counts a house night once. Payout is verified cash.
          </caption>
          <thead>
            <tr className="text-[10px] uppercase tracking-[0.14em]" style={{ color: 'var(--uml-muted)' }}>
              <th className="py-2 pr-3 font-medium">Month</th>
              <th className="py-2 pr-3 font-medium">{report.baseYear} nights</th>
              <th className="py-2 pr-3 font-medium">{report.compareYear} nights</th>
              <th className="py-2 pr-3 font-medium">Night delta</th>
              <th className="py-2 pr-3 font-medium">{report.baseYear} occ.</th>
              <th className="py-2 pr-3 font-medium">{report.compareYear} occ.</th>
              <th className="py-2 pr-3 font-medium">Occ. delta</th>
              <th className="py-2 pr-3 font-medium">{report.baseYear} payout</th>
              <th className="py-2 pr-3 font-medium">{report.compareYear} payout</th>
              <th className="py-2 font-medium">Payout delta</th>
            </tr>
          </thead>
          <tbody>
            {report.months.map((row) => (
              <tr
                key={row.month}
                data-bot="yoy-pace-month"
                data-month={row.month}
                data-base-nights={row.base.nights}
                data-compare-nights={row.compare.nights}
                data-night-delta={row.nightDelta}
                data-base-payout-cents={row.base.verifiedPayoutCents}
                data-compare-payout-cents={row.compare.verifiedPayoutCents}
                data-payout-delta-cents={row.verifiedPayoutDeltaCents}
                data-base-occ-bps={row.base.occupancyBps ?? ''}
                data-compare-occ-bps={row.compare.occupancyBps ?? ''}
                className="border-t"
                style={{ borderColor: 'var(--uml-line)' }}
              >
                <th scope="row" className="py-2 pr-3 font-medium">
                  {row.shortLabel}
                </th>
                <MonthCells row={row} />
              </tr>
            ))}
            <tr
              data-bot="yoy-pace-year"
              data-base-nights={report.base.nights}
              data-compare-nights={report.compare.nights}
              data-night-delta={yearDelta.nightDelta}
              data-payout-delta-cents={yearDelta.verifiedPayoutDeltaCents}
              className="border-t"
              style={{ borderColor: 'var(--uml-line)' }}
            >
              <th scope="row" className="py-2 pr-3 font-medium">
                Year
              </th>
              <td className="uml-num py-2 pr-3">{report.base.nights}</td>
              <td className="uml-num py-2 pr-3">{report.compare.nights}</td>
              <td className="uml-num py-2 pr-3" style={{ color: deltaColor(yearDelta.nightDelta) }}>
                {formatSignedCount(yearDelta.nightDelta)}
              </td>
              <td className="uml-num py-2 pr-3">{formatOccupancyBps(report.base.occupancyBps)}</td>
              <td className="uml-num py-2 pr-3">{formatOccupancyBps(report.compare.occupancyBps)}</td>
              <td className="uml-num py-2 pr-3" style={{ color: deltaColor(yearDelta.occupancyDeltaBps) }}>
                {formatSignedOccupancyBps(yearDelta.occupancyDeltaBps)}
              </td>
              <td className="uml-num py-2 pr-3">{formatYoyCents(report.base.verifiedPayoutCents)}</td>
              <td className="uml-num py-2 pr-3">{formatYoyCents(report.compare.verifiedPayoutCents)}</td>
              <td className="uml-num py-2" style={{ color: deltaColor(yearDelta.verifiedPayoutDeltaCents) }}>
                {formatSignedCents(yearDelta.verifiedPayoutDeltaCents)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p
        className="mt-6 text-sm leading-6"
        data-bot="yoy-pace-pending"
        data-base-pending-cents={report.base.pendingQuotedCents}
        data-compare-pending-cents={report.compare.pendingQuotedCents}
        data-base-unpriced={report.base.unpricedStays}
        data-compare-unpriced={report.compare.unpricedStays}
        style={{ color: 'var(--uml-muted)' }}
      >
        Pending channel holds are listed apart from received payout. Base{' '}
        {formatYoyCents(report.base.pendingQuotedCents)} across{' '}
        {yoyCountLabel(report.base.pendingNights, 'night', 'nights')}. Compare{' '}
        {formatYoyCents(report.compare.pendingQuotedCents)} across{' '}
        {yoyCountLabel(report.compare.pendingNights, 'night', 'nights')}. Confirmed stays with no payout on file: base{' '}
        {report.base.unpricedStays}, compare {report.compare.unpricedStays}. No rate is invented.
      </p>

      <section className="mt-8" data-bot="yoy-pace-summary-panel">
        <h3 className="font-display text-2xl">YoY Pace Summary</h3>
        <textarea
          ref={summaryRef}
          readOnly
          spellCheck={false}
          value={report.summary}
          data-bot="yoy-pace-summary"
          aria-label="YoY Pace Summary"
          className="mt-4 h-56 w-full resize-y rounded-2xl border p-4 font-mono text-xs leading-5"
          style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-surface-input)', color: 'var(--uml-ink)' }}
        />
      </section>
    </section>
  );
}

function deltasOf(report: YoyPaceReport) {
  return {
    nightDelta: report.nightDelta,
    occupancyDeltaBps: report.occupancyDeltaBps,
    verifiedPayoutDeltaCents: report.verifiedPayoutDeltaCents,
  };
}
