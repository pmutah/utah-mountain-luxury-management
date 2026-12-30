import { useCallback, useEffect, useState } from 'react';
import { api, formatCurrency, type Reservation } from '../lib/api';
import {
  HOSPITABLE_MONEY_FIELD,
  HOSPITABLE_RESERVATIONS_URL,
  RANCH_HOSPITABLE_NOTE,
  formatHostCents,
  ownerRentMonth,
  type HospitableMoneyHouse,
  type HospitablePayoutSnapshot,
  type OwnerRentExpense,
} from '../lib/hospitable-financials';
import { houseMonthMath, houseOwnerShare } from '../lib/month-math';

export type OwnerRentDeskProps = {
  month: string;
  hideLindon?: boolean;
  expenses?: readonly OwnerRentExpense[];
  reservations?: readonly Reservation[];
  extraCleaningFees?: Readonly<Record<string, number>>;
  onOpenHouse?: (house: HospitableMoneyHouse) => void;
  onSynced?: () => void;
  onMonthChange?: (month: string) => void;
  /** Bumps when the dashboard reloads, so this month's rent does not stay on first-paint figures. */
  refreshAt?: number;
};

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const date = new Date(Date.UTC(y!, m! - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function OwnerRentDesk({
  month,
  hideLindon = false,
  expenses = [],
  reservations = [],
  extraCleaningFees = {},
  onOpenHouse,
  onSynced,
  onMonthChange,
  refreshAt,
}: OwnerRentDeskProps) {
  const [rentMonth, setRentMonth] = useState(month);
  const [snapshotMonth, setSnapshotMonth] = useState<Record<string, unknown> | null>(null);
  const [snapshot, setSnapshot] = useState<HospitablePayoutSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setSnapshot(await api.getHospitablePayouts());
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The 2026 payout pull could not be read.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshAt]);

  useEffect(() => {
    setRentMonth(month);
  }, [month]);

  useEffect(() => {
    void api.getSnapshot(rentMonth).then(setSnapshotMonth).catch(() => setSnapshotMonth(null));
  }, [rentMonth, refreshAt]);

  async function syncYear() {
    setBusy(true);
    setError('');
    try {
      const next = await api.syncHospitablePayouts();
      setSnapshot(next);
      if (!next.ok && next.error) setError(next.error);
      else onSynced?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hospitable financials could not be read.');
    } finally {
      setBusy(false);
    }
  }

  const stays = snapshot?.stays ?? [];
  const monthRent = ownerRentMonth(stays, rentMonth, hideLindon, expenses);
  const rentView = (snapshotMonth?.rent ?? null) as {
    kind?: string;
    brandonTakeTotal?: number;
    houseProfitTotal?: number;
    byProperty?: Record<string, { brandonTake?: number; houseProfit?: number; label?: string }>;
  } | null;
  const yearRent = ownerRentMonth(stays, String(snapshot?.year ?? 2026), hideLindon, expenses);
  const pulled = Boolean(snapshot?.syncedAt);

  return (
    <section className="uml-panel mb-6 rounded-3xl p-5 sm:p-8" data-bot="owner-rent-desk" aria-label="Owner rent">
      <p className="uml-kicker">Owner opening</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">This month's rent</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="uml-nav"
            data-bot="rent-month-prev"
            onClick={() => {
              const next = shiftMonth(rentMonth, -1);
              setRentMonth(next);
              onMonthChange?.(next);
            }}
          >
            Previous month
          </button>
          <span className="text-sm text-[var(--uml-ink)]" data-bot="rent-month-label">
            {rentMonth}
            {rentView?.kind === 'projection' ? ' · projection' : rentView?.kind === 'month_to_date' ? ' · month to date' : ' · actuals'}
          </span>
          <button
            type="button"
            className="uml-nav"
            data-bot="rent-month-next"
            onClick={() => {
              const next = shiftMonth(rentMonth, 1);
              setRentMonth(next);
              onMonthChange?.(next);
            }}
          >
            Next month
          </button>
          <button type="button" className="uml-gold-btn rounded-full px-4 py-2 text-xs tracking-[0.14em] uppercase" data-bot="owner-rent-sync" disabled={busy} onClick={() => void syncYear()}>
            {busy ? 'Reading 2026' : 'Pull 2026 payouts'}
          </button>
        </div>
      </div>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="owner-rent-source">
        Bookings on the calendar come from the iCal feed, which has the guest and the dates and writes rent as zero.
        The dollars are {HOSPITABLE_MONEY_FIELD} on {HOSPITABLE_RESERVATIONS_URL} when the request includes financials
        for all of 2026, not the next two weeks.
      </p>
      <p className="mt-2 max-w-3xl text-sm text-[var(--uml-ink)]">
        House profit is recognized rent minus cleaning, the mortgage on the books, and every other logged expense.
        That is the same figure as the metrics endpoint and the profit summary. Partner shares still take the 20% fee first.
      </p>
      {error ? (
        <p className="mt-3 text-sm text-[var(--uml-danger)]" data-bot="owner-rent-error">
          {error}
        </p>
      ) : null}
      {!pulled ? (
        <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="owner-rent-empty">
          No 2026 Hospitable financials are stored yet. The guests you see are real bookings. Their rent has not been read.
        </p>
      ) : null}

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {monthRent.houses.map((house) => {
          const math = houseMonthMath(house.house, rentMonth, expenses, reservations, extraCleaningFees);
          const share = houseOwnerShare(house.house, math);
          const projected = rentView?.byProperty?.[house.house];
          const brandonTake = projected?.brandonTake ?? share.brandon;
          const houseProfit = projected?.houseProfit ?? math.profit;
          return (
          <a
            key={house.house}
            href={`#/${house.house}`}
            className="block rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-4 py-3 text-left"
            data-bot={`owner-rent-${house.house}`}
            aria-label={`Open ${house.name} rent breakdown`}
            onClick={(event) => {
              if (!onOpenHouse) return;
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              onOpenHouse(house.house);
            }}
          >
            <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">{house.name}</p>
            <p className="mt-2 text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">Brandon's take</p>
            <p className="font-display uml-num mt-1 text-3xl text-[var(--uml-gold)]" data-bot={`owner-rent-${house.house}-net`}>
              {formatCurrency(brandonTake)}
            </p>
            <p className="mt-1 text-xs text-[var(--uml-muted)]">
              House profit {formatCurrency(houseProfit)}. {tileNote(house.house, math, share)}
            </p>
            {house.house === 'ranch' && snapshot?.ranchInHospitable === false ? (
              <p className="mt-2 text-xs text-[var(--uml-muted)]">{snapshot.ranchNote || RANCH_HOSPITABLE_NOTE}</p>
            ) : null}
            <p className="mt-2 text-[10px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">Open house</p>
          </a>
          );
        })}
      </div>

      {rentView ? (
        <p className="mt-4 text-sm" data-bot="owner-rent-brandon-total">
          Brandon's take for {rentMonth}: {formatCurrency(rentView.brandonTakeTotal ?? 0)}. House profit {formatCurrency(rentView.houseProfitTotal ?? 0)} is labeled separately.
          {rentView.kind === 'projection' ? ' Future months are a booked-based projection, not actuals.' : ''}
        </p>
      ) : null}

      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-3" data-bot="owner-rent-year">
        <div>
          <dt className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">2026 gross</dt>
          <dd className="uml-num mt-1 text-[var(--uml-ink)]">{formatHostCents(yearRent.grossCents)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Brandon after costs</dt>
          <dd className="uml-num mt-1 text-[var(--uml-ink)]">{formatHostCents(yearRent.brandonCents)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Todd after costs</dt>
          <dd className="uml-num mt-1 text-[var(--uml-ink)]">{formatHostCents(yearRent.toddCents)}</dd>
        </div>
      </dl>
      {pulled ? (
        <p className="mt-3 text-xs text-[var(--uml-muted)]" data-bot="owner-rent-count">
          {snapshot?.withMoney ?? 0} reservations carried host revenue. {snapshot?.withoutMoney ?? 0} came back without that field.
          {snapshot?.matchedBookings ?? 0} matched a booking already on the calendar. This does not mark a bank deposit received.
        </p>
      ) : null}
    </section>
  );
}

function tileNote(
  house: string,
  math: { revenue: number; mortgage: number; cleaning: number; operating: number },
  share: { brandon: number; todd: number | null },
): string {
  const costs = `Revenue ${formatCurrency(math.revenue)}. Mortgage ${formatCurrency(math.mortgage)}. Cleaning ${formatCurrency(math.cleaning)}. Other ${formatCurrency(math.operating)}.`;
  if (house === 'lindon' || share.todd == null) {
    return `${costs} Brandon ${formatCurrency(share.brandon)}.`;
  }
  return `${costs} After the management fee: Brandon ${formatCurrency(share.brandon)}, Todd ${formatCurrency(share.todd)}.`;
}
