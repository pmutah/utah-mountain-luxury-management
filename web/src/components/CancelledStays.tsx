import { useEffect, useState } from 'react';
import { api, PROPERTIES, formatCurrency, type Reservation } from '../lib/api';
import { useViewer } from '../lib/platform/viewer';

function houseName(propertyId: string): string {
  return PROPERTIES[propertyId]?.name ?? propertyId;
}

export function CancelledStays() {
  const viewer = useViewer();
  const hideLindon = viewer.known && viewer.houses !== null && !viewer.houses.includes('lindon');
  const [rows, setRows] = useState<Reservation[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    void api
      .getReservations({ status: 'cancelled' })
      .then((data) => {
        if (cancel) return;
        const next = (data.reservations ?? []).filter((stay) => !(hideLindon && stay.propertyId === 'lindon'));
        setRows(next);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancel) return;
        setRows([]);
        setError(err instanceof Error ? err.message : 'Cancelled stays could not be read.');
      });
    return () => {
      cancel = true;
    };
  }, [hideLindon]);

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-3xl p-5" data-bot="cancelled-stays">
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#d4b56a]">Cancelled stays</p>
      <p className="mt-2 text-sm text-slate-400">
        Read-only record of stays that left the calendar. Payout is what the booking would have paid.
        Cancellation income is money the channel still kept.
      </p>
      {error ? (
        <p className="mt-3 text-sm text-amber-300" data-bot="cancelled-stays-error">
          {error}
        </p>
      ) : null}
      {rows === null ? (
        <p className="mt-3 text-sm text-slate-500">Loading cancelled stays…</p>
      ) : rows.length === 0 && !error ? (
        <p className="mt-3 text-sm text-slate-500" data-bot="cancelled-stays-empty">
          No cancelled stays on the books.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((stay) => (
            <li
              key={stay.id}
              className="rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-slate-300"
              data-bot="cancelled-stay"
              data-id={stay.id}
              data-code={stay.confirmationCode ?? ''}
            >
              <p className="font-semibold text-slate-100">{stay.guestName}</p>
              <p className="mt-1 text-xs uppercase tracking-widest text-slate-500">
                {houseName(stay.propertyId)} · {stay.checkIn} → {stay.checkOut} · {stay.source}
                {stay.confirmationCode ? ` · ${stay.confirmationCode}` : ''}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Would have paid {formatCurrency(stay.payout)}
                {typeof stay.cancellationIncome === 'number' && stay.cancellationIncome > 0
                  ? ` · cancellation income ${formatCurrency(stay.cancellationIncome)}`
                  : ' · no cancellation income'}
              </p>
              {stay.note ? <p className="mt-1 text-xs text-slate-500">{stay.note}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
