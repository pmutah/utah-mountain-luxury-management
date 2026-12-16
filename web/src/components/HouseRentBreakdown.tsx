import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import {
  formatHostCents,
  ownerRentCarryCosts,
  ownerRentHouseDetail,
  type HospitableMoneyHouse,
  type HospitablePayoutSnapshot,
  type OwnerRentExpense,
  type OwnerRentGuestHint,
  type OwnerRentHouseDetail,
} from '../lib/hospitable-financials';
import { MANAGEMENT_FEE_LABEL } from '../lib/owner-fee';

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
  reservations?: readonly OwnerRentGuestHint[];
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
  const carry = ownerRentCarryCosts(house, month, expenses);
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
        {house === 'lindon'
          ? 'Lindon stays with Brandon. There is no management fee. Mortgage, utilities, and maintenance come off the gross.'
          : `The ${MANAGEMENT_FEE_LABEL} management fee comes off first. Mortgage, utilities, and maintenance come off after that fee, and the net splits 50/50.`}
      </p>
      {error ? (
        <p className="mt-3 text-sm text-[var(--uml-danger)]" data-bot="house-rent-error">
          {error}
        </p>
      ) : null}
      {!pulled && !error ? (
        <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="house-rent-empty">
          No 2026 Hospitable financials are stored yet. Gross rent is $0.00 until that pull, and the net below is the costs only.
        </p>
      ) : null}

      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-3" data-bot="house-rent-settlement">
        <Money label="Gross rent" cents={detail.grossCents} />
        <Money label="Management fee" cents={detail.feeCents} bot="house-rent-fee" />
        <Money label="Mortgage" cents={detail.mortgageCents} bot="house-rent-mortgage" />
        <Money label="Utilities" cents={detail.utilitiesCents} bot="house-rent-utilities" />
        <Money label="Maintenance" cents={detail.maintenanceCents} bot="house-rent-maintenance" />
        <Money label="Net after costs" cents={detail.netCents} bot="house-rent-net" emphasize />
      </dl>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="house-rent-shares">
        {house === 'lindon'
          ? `Brandon ${formatHostCents(detail.brandonCents)}.`
          : `Brandon ${formatHostCents(detail.brandonCents)}, Todd ${formatHostCents(detail.toddCents)}.`}
      </p>
      <p className="mt-2 max-w-3xl text-xs text-[var(--uml-muted)]">
        Mortgage is the monthly mortgage on the house. Utilities and maintenance are the bills stored for {month}.
        {house === 'river'
          ? ' River also counts internet $65.00 and Rocky Mountain Power $300.00 when those bills are not already entered.'
          : ''}
        {carry.maintenanceCents === 0 ? ' No maintenance bill is stored for this month.' : ''}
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
