import { useCallback, useEffect, useState } from 'react';
import { api, formatCurrency, type Reservation } from '../lib/api';
import {
  formatHostCents,
  ownerRentHouseDetail,
  type HospitableMoneyHouse,
  type HospitablePayoutSnapshot,
  type OwnerRentExpense,
  type OwnerRentGuestHint,
  type OwnerRentHouseDetail,
} from '../lib/hospitable-financials';
import { MANAGEMENT_FEE_LABEL } from '../lib/owner-fee';
import { houseMonthMath, houseOwnerShare } from '../lib/month-math';

export function HouseRentBreakdown({
  house,
  month,
  expenses = [],
  reservations = [],
  extraCleaningFees = {},
}: {
  house: HospitableMoneyHouse;
  month: string;
  expenses?: readonly OwnerRentExpense[];
  reservations?: readonly (OwnerRentGuestHint & Partial<Reservation>)[];
  extraCleaningFees?: Readonly<Record<string, number>>;
}) {
  const [snapshot, setSnapshot] = useState<HospitablePayoutSnapshot | null>(null);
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
  }, [load]);

  const pulled = Boolean(snapshot?.syncedAt);
  const math = houseMonthMath(house, month, expenses, reservations as Reservation[], extraCleaningFees);
  const share = houseOwnerShare(house, math);
  const dollarsToCents = (value: number) => Math.round((value + Number.EPSILON) * 100);
  const detail: OwnerRentHouseDetail = ownerRentHouseDetail(
    snapshot?.stays ?? [],
    house,
    month,
    expenses,
    reservations,
    extraCleaningFees,
  );

  return (
    <section className="uml-panel rounded-3xl p-6 sm:p-8" data-bot="house-rent-breakdown" data-house={house} aria-label="This month's rent">
      <p className="uml-kicker">This month's rent</p>
      <h3 className="font-display mt-1 text-3xl text-[var(--uml-ink)]">{month}</h3>
      <p className="mt-2 max-w-3xl text-sm text-[var(--uml-muted)]">
        House profit is recognized rent minus cleaning, the mortgage on the books, and every other logged expense — the same figure as the overview tile and the metrics endpoint.
        {house === 'lindon'
          ? ' Lindon stays with Brandon. There is no management fee.'
          : ` Partner shares take the ${MANAGEMENT_FEE_LABEL} management fee first, then split 50/50.`}
      </p>
      <p className="mt-3 font-display uml-num text-3xl text-[var(--uml-gold)]" data-bot="house-rent-profit">
        {formatCurrency(math.profit)}
      </p>
      {error ? (
        <p className="mt-3 text-sm text-[var(--uml-danger)]" data-bot="house-rent-error">
          {error}
        </p>
      ) : null}
      {!pulled && !error ? (
        <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="house-rent-empty">
          No 2026 Hospitable financials are stored yet. Recognized booking payouts still count toward house profit.
        </p>
      ) : null}

      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-3" data-bot="house-rent-settlement">
        <Money label="Gross rent" cents={dollarsToCents(math.revenue)} />
        <Money label="Management fee" cents={dollarsToCents(share.mgtFee ?? 0)} bot="house-rent-fee" />
        <Money label="Mortgage" cents={dollarsToCents(math.mortgage)} bot="house-rent-mortgage" />
        <Money label="Cleaning" cents={dollarsToCents(math.cleaning)} bot="house-rent-cleaning" />
        <Money label="Other" cents={dollarsToCents(math.operating)} bot="house-rent-other" />
        <Money label="House profit" cents={dollarsToCents(math.profit)} bot="house-rent-net" emphasize />
      </dl>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="house-rent-shares">
        {house === 'lindon' || share.todd == null
          ? `Brandon ${formatCurrency(share.brandon)}.`
          : `Brandon ${formatCurrency(share.brandon)}, Todd ${formatCurrency(share.todd)}.`}
      </p>
      <p className="mt-2 max-w-3xl text-xs text-[var(--uml-muted)]">
        Mortgage is the logged mortgage bill when one is stored, otherwise the standing monthly mortgage. Cleaning and other costs are the bills stored for {month}.
      </p>

      {detail.stays.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--uml-muted)]" data-bot="house-rent-stays-empty">
          No reservations for this house checked in during {month}.
        </p>
      ) : null}
      {detail.stays.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {detail.stays.map((stay) => (
            <li key={stay.id} className="rounded-xl border border-[var(--uml-line)] px-3 py-3" data-bot="house-rent-stay">
              <p className="text-sm text-[var(--uml-ink)]">
                {stay.checkIn} to {stay.checkOut}
                <span className="text-[var(--uml-muted)]"> · {stay.nights} night{stay.nights === 1 ? '' : 's'}</span>
              </p>
              <p className="mt-1 text-sm text-[var(--uml-ink)]" data-bot="house-rent-guest">
                {stay.guestName ?? 'Guest name was not on this payout'}
              </p>
              <p className="uml-num mt-1 text-sm text-[var(--uml-ink)]">
                Gross {stay.grossCents == null ? 'was not on the Hospitable financials' : formatHostCents(stay.grossCents)}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function Money({
  label,
  cents,
  bot,
  emphasize = false,
}: {
  label: string;
  cents: number;
  bot?: string;
  emphasize?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">{label}</dt>
      <dd className={`uml-num mt-1 ${emphasize ? 'font-display text-2xl text-[var(--uml-gold)]' : 'text-[var(--uml-ink)]'}`} data-bot={bot}>
        {formatHostCents(cents)}
      </dd>
    </div>
  );
}
