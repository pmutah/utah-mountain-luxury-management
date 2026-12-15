import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import {
  HOSPITABLE_MONEY_FIELD,
  HOSPITABLE_RESERVATIONS_URL,
  RANCH_HOSPITABLE_NOTE,
  formatHostCents,
  ownerRentMonth,
  type HospitablePayoutSnapshot,
} from '../lib/hospitable-financials';

export type OwnerRentDeskProps = {
  month: string;
  hideLindon?: boolean;
  onSynced?: () => void;
};

export function OwnerRentDesk({ month, hideLindon = false, onSynced }: OwnerRentDeskProps) {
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
  }, [load]);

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
  const monthRent = ownerRentMonth(stays, month, hideLindon);
  const yearRent = ownerRentMonth(stays, String(snapshot?.year ?? 2026), hideLindon);
  const pulled = Boolean(snapshot?.syncedAt);

  return (
    <section className="uml-panel mb-6 rounded-3xl p-5 sm:p-8" data-bot="owner-rent-desk" aria-label="Owner rent">
      <p className="uml-kicker">Owner opening</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">This month's rent</h2>
        <button type="button" className="uml-gold-btn rounded-full px-4 py-2 text-xs tracking-[0.14em] uppercase" data-bot="owner-rent-sync" disabled={busy} onClick={() => void syncYear()}>
          {busy ? 'Reading 2026' : 'Pull 2026 payouts'}
        </button>
      </div>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="owner-rent-source">
        Bookings on the calendar come from the iCal feed, which has the guest and the dates and writes rent as zero.
        The dollars are {HOSPITABLE_MONEY_FIELD} on {HOSPITABLE_RESERVATIONS_URL} when the request includes financials
        for all of 2026, not the next two weeks.
      </p>
      <p className="mt-2 max-w-3xl text-sm text-[var(--uml-ink)]">{monthRent.label}</p>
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
        {monthRent.houses.map((house) => (
          <article key={house.house} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-4 py-3" data-bot={`owner-rent-${house.house}`}>
            <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">{house.name}</p>
            <p className="font-display uml-num mt-1 text-3xl text-[var(--uml-gold)]">{formatHostCents(house.grossCents)}</p>
            <p className="mt-1 text-xs text-[var(--uml-muted)]">
              {house.house === 'lindon'
                ? `Full amount ${formatHostCents(house.brandonCents)}. No split.`
                : `After the fee and 50/50: Brandon ${formatHostCents(house.brandonCents)}, Todd ${formatHostCents(house.toddCents)}.`}
            </p>
            {house.house === 'ranch' && snapshot?.ranchInHospitable === false ? (
              <p className="mt-2 text-xs text-[var(--uml-muted)]">{snapshot.ranchNote || RANCH_HOSPITABLE_NOTE}</p>
            ) : null}
          </article>
        ))}
      </div>

      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-3" data-bot="owner-rent-year">
        <div>
          <dt className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">2026 gross</dt>
          <dd className="uml-num mt-1 text-[var(--uml-ink)]">{formatHostCents(yearRent.grossCents)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Brandon</dt>
          <dd className="uml-num mt-1 text-[var(--uml-ink)]">{formatHostCents(yearRent.brandonCents)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Todd</dt>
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
