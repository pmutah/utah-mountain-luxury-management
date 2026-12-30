import { useCallback, useEffect, useState } from 'react';
import { api, formatCurrency } from '../lib/api';

type PaymentRow = {
  id: string;
  payeeName: string;
  purpose: string;
  amount: number;
  dueDate: string;
  status: string;
  autopay?: boolean;
};

export function PaymentsDesk({ refreshAt }: { refreshAt?: number }) {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const body = (await api.getPayments()) as { payments?: PaymentRow[] };
      setPayments(body.payments ?? []);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The payment queue could not be read.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshAt]);

  async function approve(ids: string[]) {
    setBusy(true);
    try {
      await api.approvePayments(ids);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The approval could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  const waiting = payments.filter((row) => row.status === 'needs_approval' || row.status === 'queued');

  return (
    <section className="uml-panel mb-6 rounded-3xl p-5 sm:p-8" data-bot="payments-desk" aria-label="Payment queue">
      <p className="uml-kicker">Outgoing payments</p>
      <h2 className="font-display mt-1 text-3xl text-[var(--uml-ink)]">Approve a batch, then Melio sends ACH</h2>
      <p className="mt-2 max-w-3xl text-sm text-[var(--uml-muted)]">
        Bank details stay with Melio. UML queues mortgages, completed cleanings, and Todd’s share. Auto-debit mortgages are tracked as auto-paid and never sent twice.
      </p>
      {error ? <p className="mt-3 text-sm text-[var(--uml-danger)]">{error}</p> : null}
      {waiting.length > 0 ? (
        <button
          type="button"
          className="uml-gold-btn mt-4 rounded-full px-4 py-2 text-xs tracking-[0.14em] uppercase"
          data-bot="payments-approve-batch"
          disabled={busy}
          onClick={() => void approve(waiting.map((row) => row.id))}
        >
          Approve {waiting.length} waiting
        </button>
      ) : null}
      <ul className="mt-4 space-y-2 text-sm">
        {payments.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--uml-line)] pb-2">
            <span>
              {row.payeeName}
              <span className="block text-xs text-[var(--uml-muted)]">
                {row.purpose} · {row.dueDate} · {row.status}
                {row.autopay ? ' · auto-paid' : ''}
              </span>
            </span>
            <span className="flex items-center gap-3">
              <span className="uml-num">{formatCurrency(row.amount)}</span>
              {row.status === 'needs_approval' || row.status === 'queued' ? (
                <button
                  type="button"
                  className="uml-nav"
                  data-bot={`payments-approve-${row.id}`}
                  disabled={busy}
                  onClick={() => void approve([row.id])}
                >
                  Approve
                </button>
              ) : null}
            </span>
          </li>
        ))}
        {payments.length === 0 ? <li className="text-[var(--uml-muted)]">Nothing is waiting in the payment queue.</li> : null}
      </ul>
    </section>
  );
}
