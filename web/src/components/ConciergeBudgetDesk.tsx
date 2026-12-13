/**
 * Host desk for Nora's concierge credit.
 *
 * Caps, merchant switches, and the live ledger. Colors come from the Alpine (noir) and
 * Fresh Snow theme tokens, so the panel follows whichever theme the dashboard is in.
 */

import { useEffect, useState } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useReadOnly, useViewer } from '../lib/platform/viewer';
import {
  CONCIERGE_MERCHANTS,
  CONCIERGE_PROPERTIES,
  MERCHANT_LABELS,
  ORDER_STATUSES,
  PROPERTY_BUDGET_LABELS,
  centsToDollarInput,
  formatCents,
  parseDollarsToCents,
  type CardRailStatus,
  type ConciergeMerchant,
  type ConciergeOrderRecord,
  type OrderStatus,
  type PropertyBudgetPolicy,
  type PropertyId,
  type SpendSummary,
  type StayBudgetOverride,
} from '../lib/concierge-budget-types';

type DeskPayload = {
  policies: PropertyBudgetPolicy[];
  overrides: StayBudgetOverride[];
  cardRail: CardRailStatus;
  ledger: ConciergeOrderRecord[];
  summary: SpendSummary;
};

type Draft = { stay: string; order: string; merchants: Record<ConciergeMerchant, boolean> };

const STATUS_LABEL: Record<OrderStatus, string> = {
  proposed: 'Proposed',
  confirmed: 'Confirmed',
  submitted: 'Submitted',
  fulfilled: 'Fulfilled',
  declined: 'Declined',
  refunded: 'Voided',
};

async function readJson(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const body = (await res.json()) as unknown;
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function isDesk(value: Record<string, unknown> | null): value is DeskPayload & Record<string, unknown> {
  return Boolean(value && Array.isArray(value.policies) && Array.isArray(value.ledger) && value.cardRail && value.summary);
}

function draftFrom(policy: PropertyBudgetPolicy): Draft {
  return {
    stay: centsToDollarInput(policy.stayCapCents),
    order: centsToDollarInput(policy.perOrderCapCents),
    merchants: { ...policy.merchants },
  };
}

export function ConciergeBudgetDesk() {
  const readOnly = useReadOnly();
  const viewer = useViewer();
  const [desk, setDesk] = useState<DeskPayload | null>(null);
  const [drafts, setDrafts] = useState<Partial<Record<PropertyId, Draft>>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [houseFilter, setHouseFilter] = useState<PropertyId | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [stayKey, setStayKey] = useState('');
  const [stayHouse, setStayHouse] = useState<PropertyId>('river');
  const [stayCap, setStayCap] = useState('');
  const [stayOrderCap, setStayOrderCap] = useState('');
  const [stayNote, setStayNote] = useState('');

  const visibleHouses = CONCIERGE_PROPERTIES.filter((id) => viewer.houses === null || viewer.houses.includes(id));

  async function load() {
    const res = await fetch('/api/concierge/budgets', { credentials: 'include' });
    const body = await readJson(res);
    if (!res.ok || !isDesk(body)) {
      setNotice(typeof body?.error === 'string' ? body.error : 'Nora’s purchasing desk could not be read.');
      return;
    }
    setDesk(body);
    setDrafts((current) => {
      const next = { ...current };
      for (const policy of body.policies) {
        if (!next[policy.propertyId]) next[policy.propertyId] = draftFrom(policy);
      }
      return next;
    });
  }

  useEffect(() => {
    let cancel = false;
    void (async () => {
      const res = await fetch('/api/concierge/budgets', { credentials: 'include' });
      const body = await readJson(res);
      if (cancel) return;
      if (!res.ok || !isDesk(body)) {
        setNotice(typeof body?.error === 'string' ? body.error : 'Nora’s purchasing desk could not be read.');
        return;
      }
      setDesk(body);
      const seeded: Partial<Record<PropertyId, Draft>> = {};
      for (const policy of body.policies) seeded[policy.propertyId] = draftFrom(policy);
      setDrafts(seeded);
    })();
    return () => {
      cancel = true;
    };
  }, []);

  async function send(path: { method: 'PUT' | 'POST'; body: unknown }) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/concierge/budgets', {
        method: path.method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(path.body),
      });
      const body = await readJson(res);
      if (!res.ok || !isDesk(body)) {
        setNotice(typeof body?.error === 'string' ? body.error : 'That change was not saved.');
        return;
      }
      setDesk(body);
      setNotice('Saved. Nora will use these limits on the next proposal.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'That change was not saved.');
    } finally {
      setBusy(false);
    }
  }

  function updateDraft(propertyId: PropertyId, patch: Partial<Draft>) {
    setDrafts((current) => {
      const policy = desk?.policies.find((row) => row.propertyId === propertyId);
      const base = current[propertyId] ?? (policy ? draftFrom(policy) : undefined);
      if (!base) return current;
      return { ...current, [propertyId]: { ...base, ...patch } };
    });
  }

  async function saveHouse(propertyId: PropertyId) {
    const draft = drafts[propertyId];
    if (!draft) return;
    const stayCapCents = parseDollarsToCents(draft.stay);
    const perOrderCapCents = parseDollarsToCents(draft.order);
    if (stayCapCents === null || perOrderCapCents === null) {
      setNotice('Enter caps in dollars, like 150.00 and 75.00.');
      return;
    }
    if (perOrderCapCents > stayCapCents) {
      setNotice('The per-order limit cannot be higher than the stay limit.');
      return;
    }
    await send({
      method: 'PUT',
      body: { propertyId, stayCapCents, perOrderCapCents, merchants: draft.merchants },
    });
  }

  async function saveStayOverride() {
    const body: Record<string, unknown> = { action: 'stay-override', stayKey: stayKey.trim(), propertyId: stayHouse, note: stayNote };
    if (stayCap.trim()) {
      const stayCapCents = parseDollarsToCents(stayCap);
      if (stayCapCents === null) {
        setNotice('Enter the stay override in dollars.');
        return;
      }
      body.stayCapCents = stayCapCents;
    }
    if (stayOrderCap.trim()) {
      const perOrderCapCents = parseDollarsToCents(stayOrderCap);
      if (perOrderCapCents === null) {
        setNotice('Enter the per-order override in dollars.');
        return;
      }
      body.perOrderCapCents = perOrderCapCents;
    }
    await send({ method: 'POST', body });
  }

  const ledger = (desk?.ledger ?? []).filter((order) => {
    if (houseFilter !== 'all' && order.propertyId !== houseFilter) return false;
    if (statusFilter !== 'all' && order.status !== statusFilter) return false;
    return visibleHouses.includes(order.propertyId);
  });

  return (
    <section className="uml-panel rounded-3xl p-5 sm:p-6" data-bot="concierge-budget-desk">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-[var(--uml-muted)]">Nora · purchasing</p>
          <h2 className="font-display mt-1 text-3xl text-[var(--uml-ink)]">Concierge credit</h2>
          <p className="mt-2 max-w-xl text-sm text-[var(--uml-muted)]">
            A guest never gets charged until they tap Confirm & Place Order. The house default is $150 a stay and $75 an order.
          </p>
        </div>
        {desk && (
          <p
            className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs text-[var(--uml-ink)]"
            data-bot="concierge-card-rail"
            data-ready={desk.cardRail.ready ? 'yes' : 'no'}
          >
            <ShieldCheck size={14} aria-hidden="true" />
            {desk.cardRail.label}
          </p>
        )}
      </div>

      {notice && <p className="mt-4 text-sm text-[var(--uml-ink)]">{notice}</p>}

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {(desk?.policies ?? [])
          .filter((policy) => visibleHouses.includes(policy.propertyId))
          .map((policy) => {
            const draft = drafts[policy.propertyId] ?? draftFrom(policy);
            return (
              <article key={policy.propertyId} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4" data-bot={`concierge-policy-${policy.propertyId}`}>
                <h3 className="font-display text-2xl">{PROPERTY_BUDGET_LABELS[policy.propertyId]}</h3>
                <label className="mt-3 block text-xs uppercase tracking-widest text-[var(--uml-muted)]">
                  Stay cap
                  <input
                    className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
                    inputMode="decimal"
                    value={draft.stay}
                    disabled={readOnly || busy}
                    aria-label={`${PROPERTY_BUDGET_LABELS[policy.propertyId]} stay cap`}
                    onChange={(event) => updateDraft(policy.propertyId, { stay: event.target.value })}
                  />
                </label>
                <label className="mt-3 block text-xs uppercase tracking-widest text-[var(--uml-muted)]">
                  Per order
                  <input
                    className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
                    inputMode="decimal"
                    value={draft.order}
                    disabled={readOnly || busy}
                    aria-label={`${PROPERTY_BUDGET_LABELS[policy.propertyId]} per-order cap`}
                    onChange={(event) => updateDraft(policy.propertyId, { order: event.target.value })}
                  />
                </label>
                <div className="mt-3 flex flex-wrap gap-2">
                  {CONCIERGE_MERCHANTS.map((merchant) => {
                    const on = draft.merchants[merchant];
                    return (
                      <button
                        key={merchant}
                        type="button"
                        aria-pressed={on}
                        disabled={readOnly || busy}
                        data-bot={`concierge-merchant-${policy.propertyId}-${merchant}`}
                        className="rounded-full border px-3 py-1 text-xs"
                        style={{
                          borderColor: 'var(--uml-line)',
                          background: on ? 'var(--uml-gold)' : 'transparent',
                          color: on ? 'var(--uml-gold-ink)' : 'var(--uml-ink)',
                        }}
                        onClick={() => updateDraft(policy.propertyId, { merchants: { ...draft.merchants, [merchant]: !on } })}
                      >
                        {MERCHANT_LABELS[merchant]}
                      </button>
                    );
                  })}
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    className="mt-4 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm text-[var(--uml-gold-ink)] disabled:opacity-50"
                    disabled={busy}
                    onClick={() => void saveHouse(policy.propertyId)}
                  >
                    Save {PROPERTY_BUDGET_LABELS[policy.propertyId]}
                  </button>
                )}
              </article>
            );
          })}
      </div>

      {!readOnly && (
        <form
          className="mt-5 rounded-2xl border border-[var(--uml-line)] p-4"
          data-bot="concierge-stay-override"
          onSubmit={(event) => {
            event.preventDefault();
            void saveStayOverride();
          }}
        >
          <h3 className="font-display text-2xl">One stay</h3>
          <p className="mt-1 text-sm text-[var(--uml-muted)]">Raise or tighten the credit for a single stay without changing the house default.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" placeholder="Stay key" value={stayKey} onChange={(event) => setStayKey(event.target.value)} aria-label="Stay key" />
            <select className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" value={stayHouse} onChange={(event) => setStayHouse(event.target.value as PropertyId)} aria-label="Override house">
              {visibleHouses.map((id) => (
                <option key={id} value={id}>{PROPERTY_BUDGET_LABELS[id]}</option>
              ))}
            </select>
            <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" placeholder="Stay cap $" inputMode="decimal" value={stayCap} onChange={(event) => setStayCap(event.target.value)} aria-label="Stay override dollars" />
            <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" placeholder="Per order $" inputMode="decimal" value={stayOrderCap} onChange={(event) => setStayOrderCap(event.target.value)} aria-label="Per-order override dollars" />
          </div>
          <input className="mt-3 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" placeholder="Note for the ledger" value={stayNote} onChange={(event) => setStayNote(event.target.value)} aria-label="Override note" />
          <button type="submit" className="mt-3 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm text-[var(--uml-gold-ink)] disabled:opacity-50" disabled={busy || stayKey.trim().length < 3}>
            Save stay override
          </button>
        </form>
      )}

      {desk && (
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <figure className="rounded-2xl border border-[var(--uml-line)] p-3">
            <figcaption className="text-xs uppercase tracking-widest text-[var(--uml-muted)]">Committed</figcaption>
            <p className="uml-num mt-1 text-2xl">{formatCents(desk.summary.committedCents)}</p>
          </figure>
          <figure className="rounded-2xl border border-[var(--uml-line)] p-3">
            <figcaption className="text-xs uppercase tracking-widest text-[var(--uml-muted)]">Still proposed</figcaption>
            <p className="uml-num mt-1 text-2xl">{formatCents(desk.summary.proposedCents)}</p>
          </figure>
          <figure className="rounded-2xl border border-[var(--uml-line)] p-3">
            <figcaption className="text-xs uppercase tracking-widest text-[var(--uml-muted)]">Voided</figcaption>
            <p className="uml-num mt-1 text-2xl">{formatCents(desk.summary.refundedCents)}</p>
          </figure>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2" data-bot="concierge-ledger-filters">
        <h3 className="font-display mr-2 text-2xl">Transaction ledger</h3>
        <select className="rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1 text-xs" value={houseFilter} onChange={(event) => setHouseFilter(event.target.value as PropertyId | 'all')} aria-label="Filter by house">
          <option value="all">All houses</option>
          {visibleHouses.map((id) => (
            <option key={id} value={id}>{PROPERTY_BUDGET_LABELS[id]}</option>
          ))}
        </select>
        <select className="rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1 text-xs" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as OrderStatus | 'all')} aria-label="Filter by status">
          <option value="all">Every status</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>{STATUS_LABEL[status]}</option>
          ))}
        </select>
        <button type="button" className="text-xs text-[var(--uml-muted)] underline" onClick={() => void load()}>
          Refresh
        </button>
      </div>

      <ul className="mt-3 space-y-2">
        {ledger.length === 0 && <li className="text-sm text-[var(--uml-muted)]">No orders in this view.</li>}
        {ledger.map((order) => (
          <li key={order.id} className="rounded-2xl border border-[var(--uml-line)] p-3 text-sm" data-bot="concierge-ledger-row" data-status={order.status} data-charged={order.charged ? 'yes' : 'no'}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[var(--uml-ink)]">
                {order.guestName} · {PROPERTY_BUDGET_LABELS[order.propertyId]} · {MERCHANT_LABELS[order.merchant]}
              </p>
              <p className="uml-num">{formatCents(order.totalCents)}</p>
            </div>
            <p className="mt-1 text-[var(--uml-muted)]">
              {STATUS_LABEL[order.status]}
              {order.charged ? ' · Charged' : ' · Not charged'}
              {order.sandbox || order.executionMode === 'sandbox' || order.executionMode === 'queued_for_card_rail' ? ' · Card rail queued' : ''}
            </p>
            <p className="mt-1 text-[var(--uml-ink)]">{order.items.map((item) => `${item.quantity} × ${item.name}`).join(', ')}</p>
            {!readOnly && (order.status === 'submitted' || order.status === 'confirmed' || order.status === 'fulfilled') && (
              <button
                type="button"
                className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--uml-ink)] underline"
                disabled={busy}
                onClick={() => void send({ method: 'POST', body: { action: 'refund', orderId: order.id, note: 'Host void' } })}
              >
                <CheckCircle2 size={12} aria-hidden="true" />
                Void on the ledger
              </button>
            )}
          </li>
        ))}
      </ul>

      {(desk?.overrides.length ?? 0) > 0 && (
        <ul className="mt-4 space-y-1 text-xs text-[var(--uml-muted)]">
          {desk?.overrides
            .filter((override) => visibleHouses.includes(override.propertyId))
            .map((override) => (
              <li key={override.stayKey}>
                Stay {override.stayKey} · {PROPERTY_BUDGET_LABELS[override.propertyId]}
                {typeof override.stayCapCents === 'number' ? ` · stay ${formatCents(override.stayCapCents)}` : ''}
                {typeof override.perOrderCapCents === 'number' ? ` · order ${formatCents(override.perOrderCapCents)}` : ''}
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}
