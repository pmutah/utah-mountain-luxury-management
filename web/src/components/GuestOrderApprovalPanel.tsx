/**
 * Guest review for a concierge proposal.
 *
 * Confirm is the only way an order leaves "proposed". The badge stays honest when the
 * virtual card is still sandbox or queued: a tap is not a charge.
 */

import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  CONCIERGE_MERCHANTS,
  MERCHANT_LABELS,
  formatCents,
  parseDollarsToCents,
  type ConciergeMerchant,
  type ConciergeOrderRecord,
  type OrderLineItem,
  type StayBudgetStatus,
} from '../lib/concierge-budget-types';

type GuestOrder = Pick<
  ConciergeOrderRecord,
  | 'id'
  | 'merchant'
  | 'status'
  | 'items'
  | 'deliveryEstimateCents'
  | 'tipCents'
  | 'totalCents'
  | 'deliveryWindow'
  | 'guestNote'
  | 'charged'
> & {
  executionMode: ConciergeOrderRecord['executionMode'] | null;
  sandbox: boolean;
  adapterDetail: string;
};

type StayOrders = {
  propertyName: string;
  guestName: string;
  budget: StayBudgetStatus;
  orders: GuestOrder[];
  confirmationRequired: true;
  chargesWithoutConfirmation: false;
};

type Draft = {
  merchant: ConciergeMerchant;
  name: string;
  price: string;
  delivery: string;
  tip: string;
  window: string;
  note: string;
};

const EMPTY_DRAFT: Draft = {
  merchant: 'grocery_delivery',
  name: '',
  price: '',
  delivery: '',
  tip: '',
  window: '',
  note: '',
};

function badge(order: GuestOrder): string {
  if (order.status === 'declined') return 'Declined';
  if (order.status === 'refunded') return 'Set aside';
  if (order.status === 'proposed') return 'Waiting for you';
  if (order.charged) return 'Charged';
  if (order.sandbox || order.executionMode === 'sandbox' || order.executionMode === 'queued_for_card_rail' || order.executionMode === 'cart_handoff') {
    return 'Confirmed · not charged';
  }
  if (order.status === 'fulfilled') return 'Fulfilled';
  return 'Confirmed · not charged';
}

async function readJson(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const body = (await res.json()) as unknown;
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function isPayload(value: Record<string, unknown> | null): value is StayOrders & Record<string, unknown> {
  return Boolean(value && value.budget && Array.isArray(value.orders) && value.chargesWithoutConfirmation === false);
}

export function GuestOrderApprovalPanel({ token }: { token: string }) {
  const [stay, setStay] = useState<StayOrders | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);

  useEffect(() => {
    let cancel = false;
    void (async () => {
      const res = await fetch(`/api/stay-guide/${encodeURIComponent(token)}/orders`);
      const body = await readJson(res);
      if (cancel) return;
      if (!res.ok || !isPayload(body)) {
        setNotice(typeof body?.error === 'string' ? body.error : 'Nora could not open the concierge card just now.');
        return;
      }
      setStay(body);
    })();
    return () => {
      cancel = true;
    };
  }, [token]);

  async function post(body: unknown): Promise<boolean> {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/stay-guide/${encodeURIComponent(token)}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = await readJson(res);
      if (!res.ok || !isPayload(payload)) {
        setNotice(typeof payload?.error === 'string' ? payload.error : 'Nora could not update that.');
        return false;
      }
      setStay(payload);
      return true;
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Nora could not update that.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function propose() {
    const unitPriceCents = parseDollarsToCents(draft.price);
    const deliveryEstimateCents = draft.delivery.trim() ? parseDollarsToCents(draft.delivery) : 0;
    const tipCents = draft.tip.trim() ? parseDollarsToCents(draft.tip) : 0;
    if (!draft.name.trim() || unitPriceCents === null || deliveryEstimateCents === null || tipCents === null) {
      setNotice('Add an item and prices in dollars. Nora will not guess.');
      return;
    }
    const items: OrderLineItem[] = [{ name: draft.name.trim(), quantity: 1, unitPriceCents }];
    const saved = await post({
      action: 'propose',
      merchant: draft.merchant,
      items,
      deliveryEstimateCents,
      tipCents,
      deliveryWindow: draft.window,
      note: draft.note,
    });
    if (saved) setDraft(EMPTY_DRAFT);
  }

  const budget = stay?.budget;
  const spent = budget?.spentCents ?? 0;
  const cap = budget?.capCents ?? 0;
  const width = cap > 0 ? Math.min(100, Math.round((spent / cap) * 100)) : 0;
  const proposals = (stay?.orders ?? []).filter((order) => order.status === 'proposed');
  const history = (stay?.orders ?? []).filter((order) => order.status !== 'proposed');

  return (
    <section className="uml-panel rounded-3xl p-5 sm:p-6" data-bot="guest-order-approval">
      <p className="text-xs uppercase tracking-widest text-[var(--uml-muted)]">Nora</p>
      <h2 className="font-display mt-1 text-3xl text-[var(--uml-ink)]">Anything I can arrange</h2>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--uml-muted)]">
        {stay ? `${stay.guestName.split(' ')[0]}, I’ll itemize anything before it moves.` : 'I’ll itemize anything before it moves.'} Nothing is placed until you tap Confirm & Place Order.
      </p>

      {budget && (
        <div className="mt-4" data-bot="guest-budget-meter">
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-[var(--uml-muted)]">Concierge credit left</span>
            <span className="uml-num text-[var(--uml-ink)]">{formatCents(budget.remainingCents)}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--uml-line)]">
            <div className="h-full rounded-full bg-[var(--uml-gold)]" style={{ width: `${width}%` }} />
          </div>
          <p className="mt-2 text-xs text-[var(--uml-muted)]">
            {formatCents(budget.spentCents)} used of {formatCents(budget.capCents)} · {formatCents(budget.perOrderCapCents)} on a single order
            {budget.cardRail.ready ? '' : ' · the card rail is not live, so a confirmation is queued, not billed'}
          </p>
        </div>
      )}

      {notice && <p className="mt-4 text-sm text-[var(--uml-ink)]">{notice}</p>}

      <ul className="mt-5 space-y-3">
        {proposals.length === 0 && <li className="text-sm text-[var(--uml-muted)]">Nothing is waiting on you.</li>}
        {proposals.map((order) => (
          <li key={order.id} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4" data-bot="guest-order-proposal" data-status="proposed">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-widest text-[var(--uml-muted)]">{MERCHANT_LABELS[order.merchant]}</p>
                <p className="mt-1 text-sm text-[var(--uml-ink)]">{badge(order)}</p>
              </div>
              <p className="uml-num text-xl">{formatCents(order.totalCents)}</p>
            </div>
            <ul className="mt-3 space-y-1 text-sm">
              {order.items.map((item) => (
                <li key={`${order.id}-${item.name}`} className="flex justify-between gap-3">
                  <span>{item.quantity} × {item.name}</span>
                  <span className="uml-num">{formatCents(item.quantity * item.unitPriceCents)}</span>
                </li>
              ))}
              {order.deliveryEstimateCents > 0 && (
                <li className="flex justify-between gap-3 text-[var(--uml-muted)]">
                  <span>Delivery</span>
                  <span className="uml-num">{formatCents(order.deliveryEstimateCents)}</span>
                </li>
              )}
              {order.tipCents > 0 && (
                <li className="flex justify-between gap-3 text-[var(--uml-muted)]">
                  <span>Tip</span>
                  <span className="uml-num">{formatCents(order.tipCents)}</span>
                </li>
              )}
            </ul>
            {order.deliveryWindow && <p className="mt-2 text-sm text-[var(--uml-muted)]">{order.deliveryWindow}</p>}
            {order.guestNote && <p className="mt-2 text-sm text-[var(--uml-ink)]">{order.guestNote}</p>}
            <p className="mt-3 text-xs text-[var(--uml-muted)]">
              {budget
                ? `${formatCents(order.totalCents)} now, with ${formatCents(budget.remainingCents)} still open. Confirming queues it. A card that is not live is not charged.`
                : 'Confirming does not charge a card that is not set up.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm text-[var(--uml-gold-ink)] disabled:opacity-50"
                disabled={busy}
                data-bot="guest-order-confirm"
                onClick={() => void post({ action: 'confirm', orderId: order.id })}
              >
                <Check size={16} aria-hidden="true" />
                Confirm & Place Order
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)] disabled:opacity-50"
                disabled={busy}
                data-bot="guest-order-decline"
                onClick={() => void post({ action: 'decline', orderId: order.id })}
              >
                <X size={16} aria-hidden="true" />
                Decline
              </button>
            </div>
          </li>
        ))}
      </ul>

      {history.length > 0 && (
        <ul className="mt-4 space-y-2">
          {history.map((order) => (
            <li key={order.id} className="rounded-2xl border border-[var(--uml-line)] px-4 py-3 text-sm" data-bot="guest-order-history" data-status={order.status} data-charged={order.charged ? 'yes' : 'no'}>
              <div className="flex justify-between gap-3">
                <span>{MERCHANT_LABELS[order.merchant]}</span>
                <span className="uml-num">{formatCents(order.totalCents)}</span>
              </div>
              <p className="mt-1 text-[var(--uml-muted)]">{badge(order)}</p>
              {!order.charged && <p className="mt-1 text-xs text-[var(--uml-muted)]">No card was charged.</p>}
            </li>
          ))}
        </ul>
      )}

      <form
        className="mt-6 border-t border-[var(--uml-line)] pt-4"
        data-bot="guest-order-request"
        onSubmit={(event) => {
          event.preventDefault();
          void propose();
        }}
      >
        <h3 className="font-display text-2xl">Ask Nora to prepare something</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <select
            className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm"
            value={draft.merchant}
            aria-label="Merchant"
            onChange={(event) => setDraft({ ...draft, merchant: event.target.value as ConciergeMerchant })}
          >
            {CONCIERGE_MERCHANTS.map((merchant) => (
              <option key={merchant} value={merchant}>{MERCHANT_LABELS[merchant]}</option>
            ))}
          </select>
          <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" placeholder="What would you like?" value={draft.name} aria-label="Item" onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
          <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" placeholder="Price $" inputMode="decimal" value={draft.price} aria-label="Item price" onChange={(event) => setDraft({ ...draft, price: event.target.value })} />
          <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" placeholder="Delivery $" inputMode="decimal" value={draft.delivery} aria-label="Delivery estimate" onChange={(event) => setDraft({ ...draft, delivery: event.target.value })} />
          <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" placeholder="Tip $" inputMode="decimal" value={draft.tip} aria-label="Tip" onChange={(event) => setDraft({ ...draft, tip: event.target.value })} />
          <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" placeholder="When it should arrive" value={draft.window} aria-label="Delivery window" onChange={(event) => setDraft({ ...draft, window: event.target.value })} />
        </div>
        <button type="submit" className="mt-3 rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)] disabled:opacity-50" disabled={busy}>
          Prepare a proposal
        </button>
      </form>
    </section>
  );
}
