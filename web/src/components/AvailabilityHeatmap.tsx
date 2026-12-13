import { useMemo, useState } from 'react';
import { CalendarSearch } from 'lucide-react';
import { SLEEPS_TOGETHER } from '../lib/house-stay';
import { formatWhole } from '../lib/luxury';
import { guestPromoMark } from '../lib/quote';
import {
  HEATMAP_FOOTER,
  buildAvailabilityHeatmap,
  cellMatchesFilter,
  heatmapLongDate,
  heatmapTone,
  type HeatCell,
  type HeatmapFilter,
  type HeatmapFocus,
  type HeatmapHorizon,
} from '../lib/availability-heatmap';
import type { YearPace } from '../lib/market/fill';
import type { QuotedSheetNight } from '../lib/market/rate-sheet';
import type { HouseId } from '../lib/market/types';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const HORIZONS: { months: HeatmapHorizon; bot: string; label: string }[] = [
  { months: 6, bot: 'heatmap-horizon-6', label: '6 Months' },
  { months: 12, bot: 'heatmap-horizon-12', label: '12 Months' },
];

const FILTERS: { id: HeatmapFilter; bot: string; label: string }[] = [
  { id: 'all', bot: 'heatmap-filter-all', label: 'All open' },
  { id: 'value', bot: 'heatmap-filter-value', label: 'Best value / 20% off' },
  { id: 'weekends', bot: 'heatmap-filter-weekends', label: 'Open weekends' },
  { id: 'events', bot: 'heatmap-filter-events', label: 'Named events' },
  { id: 'compound', bot: 'heatmap-filter-compound', label: 'River + Ranch together' },
];

const HOUSES: { id: HeatmapFocus; bot: string; label: string }[] = [
  { id: 'river', bot: 'heatmap-house-river', label: 'River' },
  { id: 'ranch', bot: 'heatmap-house-ranch', label: 'Ranch' },
  { id: 'lindon', bot: 'heatmap-house-lindon', label: 'Lindon' },
  { id: 'compound', bot: 'heatmap-house-compound', label: 'River + Ranch' },
];

const TONE_CLASS = {
  quiet: 'border-[var(--uml-line)] text-[var(--uml-muted)]',
  value: 'border-[var(--uml-success)]/70 bg-[var(--uml-success)]/15 text-[var(--uml-ink)]',
  open: 'border-[var(--uml-glacier)]/70 bg-[var(--uml-glacier)]/15 text-[var(--uml-ink)]',
  peak: 'border-[var(--uml-gold)]/70 bg-[var(--uml-gold)]/18 text-[var(--uml-ink)]',
  event: 'border-[var(--uml-gold)] bg-[var(--uml-glacier)]/25 text-[var(--uml-ink)]',
} as const;

const STATUS_LABEL: Record<HeatCell['status'], string> = {
  unread: 'Calendar not loaded',
  past: 'Past',
  closed: 'Closed',
  booked: 'Booked',
  held: 'Held',
  'too-short': 'Too short to start',
  value: 'Value',
  open: 'Open',
  peak: 'Peak',
  event: 'Event',
};

function pillClass(active: boolean): string {
  return `rounded-full border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] transition ${
    active
      ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]'
      : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]'
  }`;
}

function seasonTag(cell: HeatCell): string {
  if (cell.season) return cell.season;
  if (cell.weekday === 5 || cell.weekday === 6) return 'Weekend';
  return 'Midweek';
}

function cellMark(cell: HeatCell): string {
  if (!cell.inMonth || cell.status === 'past' || cell.status === 'unread') return '';
  if (cell.status === 'booked') return 'Booked';
  if (cell.status === 'held') return 'Held';
  if (cell.status === 'closed') return 'Closed';
  if (cell.status === 'too-short') return 'Short';
  if (cell.direct != null) return formatWhole(cell.direct);
  if (cell.status === 'event') return 'Event';
  if (cell.status === 'value') return 'Value';
  if (cell.status === 'peak') return 'Peak';
  return '';
}

function cellLabel(cell: HeatCell, together: boolean): string {
  const parts = [heatmapLongDate(cell.iso), STATUS_LABEL[cell.status], seasonTag(cell)];
  if (cell.eventName) parts.push(cell.eventName);
  if (cell.startNights != null && cell.startNights > 1) parts.push(`Minimum ${cell.startNights} nights`);
  if (cell.direct != null) parts.push(`${formatWhole(cell.direct)}${together ? ' together' : ''} a night`);
  if (cell.promo) parts.push(guestPromoMark());
  return parts.join(', ');
}

function InspectionBar({
  cell,
  together,
  onFill,
}: {
  cell: HeatCell;
  together: boolean;
  onFill: (checkOut: string) => void;
}) {
  const checkout = cell.pickCheckOut;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="font-display text-2xl leading-none">{heatmapLongDate(cell.iso)}</p>
        <p className="mt-1 text-xs text-[var(--uml-muted)]">
          {cell.weekdayName} · {seasonTag(cell)} · {STATUS_LABEL[cell.status]}
          {cell.eventName ? ` · ${cell.eventName}` : ''}
          {cell.startNights != null && cell.startNights > 1 ? ` · Minimum ${cell.startNights} nights` : ''}
        </p>
        <p className="mt-1 text-sm">
          {cell.direct != null ? (
            <span className="uml-num">
              {formatWhole(cell.direct)}
              {together ? ' together' : ''} a night
            </span>
          ) : (
            <span className="text-[var(--uml-muted)]">Nightly rate stays off this view.</span>
          )}
          {cell.promo ? (
            <span className="ml-2 rounded-full border border-[var(--uml-success)] px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[var(--uml-success)]">
              {guestPromoMark()}
            </span>
          ) : null}
          {cell.approved ? (
            <span className="ml-2 text-[10px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">Host rate</span>
          ) : null}
        </p>
      </div>
      {cell.pickable && checkout ? (
        <button
          type="button"
          data-bot="heatmap-fill"
          onClick={() => onFill(checkout)}
          className="rounded-full border border-[var(--uml-gold)] px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-[var(--uml-gold)] transition hover:bg-[var(--uml-gold)] hover:text-[var(--uml-gold-ink)]"
        >
          Fill dates
        </button>
      ) : (
        <p className="text-xs text-[var(--uml-muted)]">This night cannot start a stay.</p>
      )}
    </div>
  );
}

/**
 * Six or twelve months of real nights.
 * A click fills the reserve card. It does not hold the dates.
 */
export function AvailabilityHeatmap({
  house,
  calendar,
  taken,
  closed,
  held,
  approved,
  pace,
  asOf,
  selectedCheckIn,
  selectedCheckOut,
  showPrices = true,
  onPickStay,
}: {
  house: HouseId | 'all';
  calendar: 'loading' | 'live' | 'off';
  taken: Record<HouseId, readonly string[]>;
  closed: Record<HouseId, readonly string[]>;
  held?: Record<HouseId, readonly string[]>;
  approved?: Record<HouseId, readonly QuotedSheetNight[]>;
  pace?: Record<HouseId, YearPace>;
  asOf?: string;
  selectedCheckIn?: string;
  selectedCheckOut?: string;
  showPrices?: boolean;
  onPickStay?: (pick: { house: HouseId; checkIn: string; checkOut: string }) => void;
}) {
  const [horizon, setHorizon] = useState<HeatmapHorizon>(6);
  const [filter, setFilter] = useState<HeatmapFilter>('all');
  const [portfolioFocus, setPortfolioFocus] = useState<HeatmapFocus>('river');
  const [inspected, setInspected] = useState<string | null>(null);

  const model = useMemo(
    () =>
      buildAvailabilityHeatmap({
        house,
        focus: house === 'all' ? portfolioFocus : undefined,
        mode: filter === 'compound' || (house === 'all' && portfolioFocus === 'compound') ? 'compound' : 'house',
        filter,
        calendar,
        taken,
        closed,
        held,
        approved,
        pace,
        asOf,
        horizon,
        showPrices,
      }),
    [house, portfolioFocus, filter, calendar, taken, closed, held, approved, pace, asOf, horizon, showPrices],
  );

  const together = model.focus === 'compound';
  const inspectedCell = useMemo(() => {
    if (!inspected) return null;
    return (
      model.nights.find((night) => night.iso === inspected) ??
      model.months.flatMap((month) => month.cells).find((cell) => cell.inMonth && cell.iso === inspected) ??
      null
    );
  }, [inspected, model]);

  function stayHouse(): HouseId {
    return model.focus === 'compound' ? 'river' : model.focus;
  }

  function fillStay(checkIn: string, checkOut: string) {
    onPickStay?.({ house: stayHouse(), checkIn, checkOut });
  }

  function chooseCell(cell: HeatCell) {
    setInspected(cell.iso);
    if (!model.live || !cell.pickable || !cell.pickCheckOut) return;
    fillStay(cell.iso, cell.pickCheckOut);
  }

  function inStay(iso: string): boolean {
    if (!selectedCheckIn) return false;
    if (!selectedCheckOut) return iso === selectedCheckIn;
    return iso >= selectedCheckIn && iso < selectedCheckOut;
  }

  function choosePortfolio(next: HeatmapFocus) {
    setPortfolioFocus(next);
    if (next === 'compound') setFilter('compound');
    else if (filter === 'compound') setFilter('all');
  }

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6"
      data-bot="availability-heatmap"
      data-calendar={calendar}
      data-live={model.live ? 'yes' : 'no'}
      data-focus={model.focus}
      data-horizon={model.horizon}
      data-prices={model.showPrices ? 'yes' : 'no'}
      data-sleeps={SLEEPS_TOGETHER}
      aria-busy={calendar === 'loading'}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="uml-kicker flex items-center gap-1.5">
            <CalendarSearch className="h-3.5 w-3.5" aria-hidden />
            Seasonal value
          </p>
          <h2 className="font-display text-4xl leading-none">Availability</h2>
        </div>
        <div className="flex gap-1.5" role="group" aria-label="Horizon">
          {HORIZONS.map((choice) => (
            <button
              key={choice.months}
              type="button"
              data-bot={choice.bot}
              aria-pressed={horizon === choice.months}
              onClick={() => setHorizon(choice.months)}
              className={pillClass(horizon === choice.months)}
            >
              {choice.label}
            </button>
          ))}
        </div>
      </div>

      {house === 'all' ? (
        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="House">
          {HOUSES.map((choice) => (
            <button
              key={choice.id}
              type="button"
              data-bot={choice.bot}
              aria-pressed={model.focus === choice.id}
              onClick={() => choosePortfolio(choice.id)}
              className={pillClass(model.focus === choice.id)}
            >
              {choice.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Night filter">
        {FILTERS.map((choice) => (
          <button
            key={choice.id}
            type="button"
            data-bot={choice.bot}
            aria-pressed={filter === choice.id}
            onClick={() => setFilter(choice.id)}
            className={pillClass(filter === choice.id)}
            title={choice.id === 'compound' ? `River and Ranch together sleep ${SLEEPS_TOGETHER}` : undefined}
          >
            {choice.label}
          </button>
        ))}
      </div>

      {model.unreadNote ? (
        <p className="mt-4 text-sm text-[var(--uml-muted)]" data-bot="heatmap-unread">
          {model.unreadNote}
        </p>
      ) : together ? (
        <p className="mt-4 text-sm text-[var(--uml-muted)]">
          River and Ranch together sleep {SLEEPS_TOGETHER}. A night is marked only when both houses are free that night.
        </p>
      ) : (
        <p className="mt-4 text-sm text-[var(--uml-muted)]">
          {model.counts.pickable} nights can start a stay in the next {model.horizon} months.
        </p>
      )}

      <div
        className="mt-4 min-h-[5.5rem] rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-4 py-3"
        data-bot="heatmap-inspection"
        aria-live="polite"
      >
        {model.unreadNote ? (
          <p className="text-sm text-[var(--uml-muted)]">{model.unreadNote}</p>
        ) : inspectedCell ? (
          <InspectionBar
            cell={inspectedCell}
            together={together}
            onFill={(checkOut) => fillStay(inspectedCell.iso, checkOut)}
          />
        ) : (
          <p className="text-sm text-[var(--uml-muted)]">
            Hover a night for the date, the season, and the shortest stay.
          </p>
        )}
      </div>

      {model.live ? (
        <div className="mt-4">
          <p className="uml-kicker">Featured windows</p>
          {model.highlights.length > 0 ? (
            <ul className="mt-2 flex gap-3 overflow-x-auto pb-1">
              {model.highlights.map((window) => {
                const active = window.checkIn === selectedCheckIn && window.checkOut === selectedCheckOut;
                return (
                  <li key={`${window.house}-${window.kind}-${window.checkIn}`} className="min-w-[220px] flex-1">
                    <button
                      type="button"
                      data-bot="heatmap-quick-window"
                      data-kind={window.kind}
                      data-house={window.house}
                      data-check-in={window.checkIn}
                      data-check-out={window.checkOut}
                      data-compound={window.house === 'compound' ? 'yes' : 'no'}
                      aria-current={active ? 'true' : undefined}
                      onClick={() => onPickStay?.({ house: window.pickHouse, checkIn: window.checkIn, checkOut: window.checkOut })}
                      className={`h-full w-full rounded-2xl border px-3 py-3 text-left transition ${
                        active
                          ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)]/15'
                          : 'border-[var(--uml-line)] hover:border-[var(--uml-gold)]'
                      }`}
                    >
                      <span className="uml-kicker block">{window.title}</span>
                      <span className="mt-1 block font-display text-xl leading-tight">{window.label}</span>
                      <span className="mt-1 block text-xs text-[var(--uml-muted)]">
                        {window.nights} {window.nights === 1 ? 'night' : 'nights'}
                        {window.promo ? ` · ${guestPromoMark()}` : ''}
                        {window.lodging != null ? ` · ${formatWhole(window.lodging)} lodging` : ''}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-[var(--uml-muted)]" data-bot="heatmap-none">
              No stay in this horizon matches the filter. Booked, held, and closed nights stay marked.
            </p>
          )}
        </div>
      ) : null}

      <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {model.months.map((month) => (
          <article key={month.yearMonth} data-bot="heatmap-month" data-month={month.yearMonth}>
            <h3 className="font-display text-2xl">{month.label}</h3>
            <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              {WEEKDAYS.map((day) => (
                <div key={day}>{day}</div>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1" role="grid" aria-label={month.label}>
              {month.cells.map((cell) => {
                const tone = heatmapTone(cell.status);
                const chosen = cell.inMonth && inStay(cell.iso);
                const dim = cell.inMonth && model.live && !cellMatchesFilter(cell, filter) && tone !== 'quiet';
                const mark = cellMark(cell);
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    role="gridcell"
                    data-bot="heatmap-cell"
                    data-date={cell.iso}
                    data-status={cell.status}
                    data-pickable={cell.pickable ? 'yes' : 'no'}
                    data-promo={cell.promo ? 'yes' : 'no'}
                    data-event={cell.eventName ?? ''}
                    data-in-month={cell.inMonth ? 'yes' : 'no'}
                    data-stay={chosen ? 'yes' : 'no'}
                    data-tone={tone}
                    disabled={!cell.inMonth}
                    aria-hidden={!cell.inMonth}
                    aria-pressed={chosen}
                    aria-label={cell.inMonth ? cellLabel(cell, together) : undefined}
                    tabIndex={cell.inMonth ? 0 : -1}
                    onMouseEnter={() => cell.inMonth && setInspected(cell.iso)}
                    onFocus={() => cell.inMonth && setInspected(cell.iso)}
                    onClick={() => cell.inMonth && chooseCell(cell)}
                    className={`min-h-12 rounded-lg border px-0.5 py-1 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--uml-gold)] ${
                      cell.inMonth ? '' : 'invisible'
                    } ${chosen ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : TONE_CLASS[tone]} ${
                      dim ? 'opacity-35' : ''
                    } ${cell.status === 'past' && cell.inMonth ? 'opacity-40' : ''}`}
                  >
                    <span className="block text-[11px] tabular-nums">{Number(cell.iso.slice(8))}</span>
                    {mark ? <span className="block truncate text-[8px] uppercase tracking-wide">{mark}</span> : null}
                  </button>
                );
              })}
            </div>
          </article>
        ))}
      </div>

      {model.live ? (
        <ul className="mt-4 flex flex-wrap gap-3 text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--uml-success)]/70" aria-hidden /> Value
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--uml-glacier)]/70" aria-hidden /> Open
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--uml-gold)]/70" aria-hidden /> Peak
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-[var(--uml-gold)] bg-[var(--uml-glacier)]/40" aria-hidden /> Event
          </li>
          <li>Booked, held, and closed stay unmarked as open</li>
        </ul>
      ) : null}

      <p className="mt-4 text-xs text-[var(--uml-muted)]" data-bot="heatmap-footer">
        {HEATMAP_FOOTER}
      </p>
    </section>
  );
}
