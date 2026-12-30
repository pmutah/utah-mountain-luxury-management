import { useCallback, useEffect, useState } from 'react';
import { api, formatCurrency } from '../lib/api';
import { riverPropertyLine, type RiverPropertyRow } from '../lib/river-combos';

type Snapshot = {
  asOf?: string;
  upcomingReservations?: Array<{
    id: string;
    guestName: string;
    propertyName: string;
    checkIn: string;
    checkOut: string;
    expectedPayout: number;
    payoutState: string;
  }>;
  riverProperties?: RiverPropertyRow[];
  billsDue?: Array<{ id: string; payee: string; amount: number; dueDate: string; autopay?: boolean }>;
  billsOverdue?: Array<{ id: string; payee: string; amount: number; dueDate: string; autopay?: boolean }>;
  cash?: Array<{ bank: string; accountName: string; mask: string; current: number; available: number; asOf: string }>;
  outgoingQueue?: Array<{ kind: string; payee: string; amount: number; dueDate: string; status: string }>;
  cleaningQueueComplete?: boolean;
  cleaningQueueNote?: string;
  brandonTakeMonthToDate?: { total: number; byProperty: Record<string, number>; label: string };
  payments?: Array<{ id: string; payeeName: string; amount: number; dueDate: string; status: string }>;
};

export function PortfolioSnapshot({ refreshAt }: { refreshAt?: number }) {
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setData((await api.getSnapshot()) as Snapshot);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The snapshot could not be read.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshAt]);

  if (error) {
    return (
      <section className="uml-panel mb-6 rounded-3xl p-5" data-bot="portfolio-snapshot">
        <p className="text-sm text-[var(--uml-danger)]">{error}</p>
      </section>
    );
  }
  if (!data) {
    return (
      <section className="uml-panel mb-6 rounded-3xl p-5" data-bot="portfolio-snapshot">
        <p className="text-sm text-[var(--uml-muted)]">Reading the snapshot…</p>
      </section>
    );
  }

  return <PortfolioSnapshotView data={data} />;
}

export function PortfolioSnapshotView({ data }: { data: Snapshot }) {
  const riverProperties = data.riverProperties ?? [];
  return (
    <section className="uml-panel mb-6 rounded-3xl p-5 sm:p-8" data-bot="portfolio-snapshot" aria-label="Portfolio snapshot">
      <p className="uml-kicker">Always-on snapshot</p>
      <h2 className="font-display mt-1 text-3xl text-[var(--uml-ink)]">What is coming, what is due, where cash sits</h2>
      <p className="mt-2 text-xs text-[var(--uml-muted)]" data-bot="snapshot-as-of">
        Computed live as of {data.asOf ?? 'unknown'}. Cash figures carry their own as-of stamp and are display only.
      </p>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div data-bot="snapshot-reservations">
          <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Upcoming reservations, next 90 days</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {(data.upcomingReservations ?? []).slice(0, 12).map((stay) => (
              <li key={stay.id} className="flex justify-between gap-3 border-b border-[var(--uml-line)] pb-2">
                <span>
                  {stay.guestName} · {stay.propertyName}
                  <span className="block text-xs text-[var(--uml-muted)]">
                    {stay.checkIn} → {stay.checkOut}
                  </span>
                </span>
                <span className="uml-num text-right">
                  {formatCurrency(stay.expectedPayout)}
                  <span className="block text-[10px] uppercase tracking-[0.12em] text-[var(--uml-muted)]">{stay.payoutState}</span>
                </span>
              </li>
            ))}
            {(data.upcomingReservations ?? []).length === 0 ? <li className="text-[var(--uml-muted)]">No upcoming stays in the next 90 days.</li> : null}
          </ul>
        </div>

        <div data-bot="snapshot-bills">
          <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Bills due in 30 days, plus overdue</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {[...(data.billsOverdue ?? []), ...(data.billsDue ?? [])].map((bill) => (
              <li key={bill.id} className="flex justify-between gap-3 border-b border-[var(--uml-line)] pb-2">
                <span>
                  {bill.payee}
                  <span className="block text-xs text-[var(--uml-muted)]">Due {bill.dueDate}{bill.autopay ? ' · autopay' : ''}</span>
                </span>
                <span className="uml-num">{formatCurrency(bill.amount)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div data-bot="snapshot-cash">
          <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Cash</h3>
          {(data.cash ?? []).length === 0 ? (
            <p className="mt-2 text-sm text-[var(--uml-muted)]">No cash snapshot has been written yet. Torque’s Plaid sync is the writer.</p>
          ) : (
            <ul className="mt-2 space-y-2 text-sm">
              {(data.cash ?? []).map((account) => (
                <li key={`${account.mask}-${account.accountName}`} className="border-b border-[var(--uml-line)] pb-2">
                  <p>
                    {account.bank} {account.accountName} …{account.mask}
                  </p>
                  <p className="uml-num">{formatCurrency(account.current)} current · {formatCurrency(account.available)} available</p>
                  <p className="text-xs text-[var(--uml-muted)]">As of {account.asOf}. Last-reported by the bank; not real-time.</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div data-bot="snapshot-outgoing">
          <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Outgoing queue</h3>
          {data.cleaningQueueComplete === false ? (
            <p className="mt-2 text-sm text-[var(--uml-gold)]" data-bot="snapshot-cleaning-incomplete">
              {data.cleaningQueueNote ?? 'The cleaning queue is incomplete.'}
            </p>
          ) : null}
          <ul className="mt-2 space-y-2 text-sm">
            {(data.outgoingQueue ?? []).slice(0, 12).map((row) => (
              <li key={`${row.kind}-${row.payee}-${row.dueDate}`} className="flex justify-between gap-3 border-b border-[var(--uml-line)] pb-2">
                <span>
                  {row.payee}
                  <span className="block text-xs text-[var(--uml-muted)]">
                    {row.kind} · {row.dueDate} · {row.status}
                  </span>
                </span>
                <span className="uml-num">{formatCurrency(row.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {riverProperties.length > 0 ? (
        <div className="mt-5" data-bot="snapshot-river-properties">
          <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">River properties</h3>
          <ul className="mt-2 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {riverProperties.map((row) => (
              <li
                key={row.propertyId}
                className="border-b border-[var(--uml-line)] pb-2"
                data-bot="snapshot-river-property"
                data-property={row.propertyId}
              >
                {row.name}
                <span className="block text-xs text-[var(--uml-muted)]">{riverPropertyLine(row)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {data.brandonTakeMonthToDate ? (
        <p className="mt-5 text-sm" data-bot="snapshot-brandon-take">
          {data.brandonTakeMonthToDate.label}: {formatCurrency(data.brandonTakeMonthToDate.total)} month to date.
        </p>
      ) : null}
    </section>
  );
}
