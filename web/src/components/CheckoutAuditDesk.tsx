/**
 * Side 1 owner desk for guest check-out inspection, utility reset, and clean-departure sign-off.
 *
 * River, Ranch, and Lindon each keep their own departure walkthrough. The
 * inspection log starts empty. A partner session passes `hideLindon` and never
 * sees Lindon House. Persists through saveCheckoutDesk at uml-checkout-audit-v1.
 */
import * as React from 'react';
import type { FormEvent } from 'react';
import { Copy, Download, RotateCcw, Trash2 } from 'lucide-react';
import type { Reservation } from '../lib/api';
import {
  CHECKOUT_FUTURE_DAYS,
  CHECKOUT_PAST_DAYS,
  CHECKOUT_PRIVACY_LINE,
  CHECKOUT_STORAGE_KEY,
  CHECKOUT_URGENT_DAYS,
  DISPOSITION_LABEL,
  DISPOSITIONS,
  HOUSE_CHIP,
  buildCheckoutView,
  checkoutDeskLead,
  checkoutRefusalMessage,
  deleteCheckoutRecord,
  emptyCheckoutState,
  exportCheckoutCsv,
  exportCheckoutJson,
  loadCheckoutDesk,
  logManualWalkoff,
  resetVisibleCheckout,
  resolveCheckoutToday,
  saveCheckoutDesk,
  setCheckoutDisposition,
  setCheckoutNote,
  startCheckoutAudit,
  toggleCheckoutItem,
  visibleCheckoutHouses,
  type CheckoutDisposition,
  type CheckoutHouseId,
  type CheckoutState,
} from '../lib/checkout-audit-desk';

export type CheckoutAuditDeskProps = {
  reservations?: Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="checkout-audit-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="checkout-audit-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="checkout-audit-desk"] button,
[data-bot="checkout-audit-desk"] input,
[data-bot="checkout-audit-desk"] select,
[data-bot="checkout-audit-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="checkout-audit-desk"] *,
  [data-bot="checkout-audit-desk"] *::before,
  [data-bot="checkout-audit-desk"] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-xs text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]';

type HouseFilter = CheckoutHouseId | 'all';

type ManualDraft = {
  house: CheckoutHouseId;
  checkOut: string;
  note: string;
};

function blankManual(today: string): ManualDraft {
  return { house: 'river', checkOut: today, note: '' };
}

function readInitial(hideLindon: boolean): CheckoutState {
  if (typeof window === 'undefined') return emptyCheckoutState();
  try {
    return loadCheckoutDesk(window.localStorage, { hideLindon });
  } catch {
    return emptyCheckoutState();
  }
}

function download(filename: string, mime: string, body: string) {
  if (typeof document === 'undefined') return;
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function pickHouse(houses: readonly CheckoutHouseId[], house: CheckoutHouseId): CheckoutHouseId {
  return houses.includes(house) ? house : (houses[0] ?? 'river');
}

export function CheckoutAuditDesk({
  reservations = [],
  hideLindon = false,
  todayIso,
}: CheckoutAuditDeskProps) {
  const today = React.useMemo(() => resolveCheckoutToday(todayIso), [todayIso]);
  const houses = React.useMemo(() => visibleCheckoutHouses(hideLindon), [hideLindon]);
  const [state, setState] = React.useState<CheckoutState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [manual, setManual] = React.useState<ManualDraft>(() => blankManual(resolveCheckoutToday(todayIso)));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const manualHouse = pickHouse(houses, manual.house);
  const writeOpts = React.useMemo(
    () => ({ hideLindon, todayIso: today, reservations }),
    [hideLindon, today, reservations],
  );
  const query = React.useMemo(
    () => ({
      reservations,
      hideLindon,
      todayIso: today,
      house: activeHouse,
    }),
    [reservations, hideLindon, today, activeHouse],
  );
  const view = React.useMemo(() => buildCheckoutView(state, query), [state, query]);

  React.useEffect(() => {
    setCopied(false);
  }, [view.brief]);

  React.useEffect(() => {
    if (!copied || typeof window === 'undefined') return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  React.useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    skipSave.current = true;
    setState(readInitial(hideLindon));
    setHouse('all');
    setManual(blankManual(today));
    setNotice('');
  }, [hideLindon, today]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveCheckoutDesk(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onStart(reservationId: string) {
    const result = startCheckoutAudit(state, { reservationId }, writeOpts);
    if (!result.ok) {
      setNotice(checkoutRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Checkout audit started.');
  }

  function onManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = logManualWalkoff(
      state,
      { house: manualHouse, checkOut: manual.checkOut, note: manual.note },
      writeOpts,
    );
    if (!result.ok) {
      setNotice(checkoutRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setManual((current) => ({ ...current, note: '' }));
    setNotice('Manual walk-off logged.');
  }

  function onToggle(id: string, itemId: string) {
    const result = toggleCheckoutItem(state, id, itemId, writeOpts);
    if (!result.ok) {
      setNotice(checkoutRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Checklist updated.');
  }

  function onDisposition(id: string, disposition: CheckoutDisposition) {
    const result = setCheckoutDisposition(state, id, disposition, writeOpts);
    if (!result.ok) {
      setNotice(checkoutRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Disposition saved.');
  }

  function onNote(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const note = String(new FormData(event.currentTarget).get('note') ?? '');
    const result = setCheckoutNote(state, id, note, writeOpts);
    if (!result.ok) {
      setNotice(checkoutRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Note saved.');
  }

  function onDelete(id: string) {
    const result = deleteCheckoutRecord(state, id, writeOpts);
    if (!result.ok) {
      setNotice(checkoutRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Inspection removed.');
  }

  function onReset() {
    setState(resetVisibleCheckout(state, { hideLindon, todayIso: today }));
    setManual(blankManual(today));
    setNotice('Visible inspection log cleared.');
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(view.brief);
      setCopied(true);
      setNotice('Sign-off brief copied.');
    } catch {
      const node = briefRef.current;
      node?.focus();
      node?.select();
      let fallback = false;
      try {
        fallback = document.execCommand('copy');
      } catch {
        fallback = false;
      }
      setCopied(fallback);
      setNotice(fallback ? 'Sign-off brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="checkout-audit-desk"
      data-storage-key={CHECKOUT_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="Guest check-out inspection and clean-departure sign-off desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Check-out inspection and clean-departure sign-off</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]" data-bot="checkout-lead">
          {checkoutDeskLead(hideLindon)}
        </p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3" data-bot="checkout-summary" aria-label="Check-out inspection summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="checkout-kpi-departures" data-count={view.summary.departures}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Departures</p>
          <p className="uml-num mt-1 text-3xl">{view.summary.departures}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="checkout-kpi-urgent" data-count={view.summary.urgent}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Claim window urgent</p>
          <p className="uml-num mt-1 text-3xl">{view.summary.urgent}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="checkout-kpi-inspections" data-count={view.summary.inspections}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Inspections</p>
          <p className="uml-num mt-1 text-3xl">{view.summary.inspections}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="checkout-kpi-signoffs" data-count={view.summary.signoffs}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Clean sign-offs</p>
          <p className="uml-num mt-1 text-3xl">{view.summary.signoffs}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="checkout-kpi-holds" data-count={view.summary.holds}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Evidence holds</p>
          <p className="uml-num mt-1 text-3xl">{view.summary.holds}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="checkout-kpi-items" data-count={view.summary.items}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checklist items</p>
          <p className="uml-num mt-1 text-3xl">{view.summary.items}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Departures in the last {CHECKOUT_PAST_DAYS} days and the next {CHECKOUT_FUTURE_DAYS} days stay on this desk. A checkout from today through {CHECKOUT_URGENT_DAYS} days ago without a clean sign-off is claim window urgent. Days are counted in UTC.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="checkout-house-filters">
        <button
          type="button"
          data-bot="checkout-house-all"
          aria-pressed={activeHouse === 'all'}
          className={activeHouse === 'all' ? chipOn : chipIdle}
          onClick={() => setHouse('all')}
        >
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`checkout-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>

      <section className="mt-8" data-bot="checkout-departures" data-count={view.summary.departures}>
        <h3 className="font-display text-2xl">Departure queue</h3>
        {view.departures.length === 0 ? <p className="mt-2 text-sm text-[var(--uml-muted)]">No departures in this window.</p> : null}
        <div className="mt-3 space-y-3">
          {view.departures.map((departure) => (
            <article
              key={departure.id}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
              data-bot={`checkout-departure-${departure.token}`}
              data-house={departure.house}
              data-days={departure.daysSince}
              data-urgent={departure.claimWindowUrgent ? 'yes' : 'no'}
              data-signed-off={departure.signedOff ? 'yes' : 'no'}
            >
              <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                {departure.houseLabel} · {departure.setting}
              </p>
              <h3 className="font-display mt-2 text-2xl">{departure.guestLabel}</h3>
              <p className="mt-2 text-sm text-[var(--uml-muted)]">
                {departure.checkIn} through {departure.checkOut} · {departure.dayLabel}
              </p>
              {departure.source ? <p className="mt-1 text-sm text-[var(--uml-muted)]">{departure.source}</p> : null}
              {departure.claimWindowUrgent ? (
                <p className="mt-2 text-sm text-[var(--uml-glacier)]" data-bot={`checkout-urgent-${departure.token}`}>
                  Claim window urgent
                </p>
              ) : null}
              {departure.signedOff ? <p className="mt-2 text-sm text-[var(--uml-muted)]">Clean sign-off recorded</p> : null}
              <button
                type="button"
                data-bot={`checkout-start-${departure.token}`}
                className={`${chipOn} mt-3`}
                onClick={() => onStart(departure.id)}
              >
                Start checkout audit
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8 space-y-3" data-bot="checkout-walkthroughs">
        <h3 className="font-display text-2xl">Departure walkthrough</h3>
        {view.walkthroughs.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No houses are on this desk.</p> : null}
        {view.walkthroughs.map((walk) => (
          <article
            key={walk.house}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
            data-bot={`checkout-house-panel-${walk.token}`}
            data-house={walk.house}
          >
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{walk.setting}</p>
            <h3 className="font-display mt-2 text-2xl">{walk.label}</h3>
            <ul className="mt-3 space-y-2">
              {walk.items.map((entry) => (
                <li key={entry.id} className="text-sm leading-6 text-[var(--uml-ink)]" data-bot={`checkout-step-${entry.token}`}>
                  <span className="block">{entry.label}</span>
                  <span className="block text-[var(--uml-muted)]">{entry.detail}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <form className="mt-8 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="checkout-manual-form" onSubmit={onManual}>
        <h3 className="font-display text-2xl">Log a manual walk-off</h3>
        <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          House
          <select
            className={field}
            data-bot="checkout-manual-house"
            value={manualHouse}
            onChange={(event) => setManual((current) => ({ ...current, house: event.target.value as CheckoutHouseId }))}
          >
            {houses.map((id) => (
              <option key={id} value={id}>
                {HOUSE_CHIP[id]}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Checkout date
          <input
            type="date"
            className={field}
            data-bot="checkout-manual-date"
            value={manual.checkOut}
            onChange={(event) => setManual((current) => ({ ...current, checkOut: event.target.value }))}
          />
        </label>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Note
          <textarea
            className={field}
            data-bot="checkout-manual-note"
            rows={3}
            autoComplete="off"
            value={manual.note}
            onChange={(event) => setManual((current) => ({ ...current, note: event.target.value }))}
          />
        </label>
        <button type="submit" data-bot="checkout-manual-save" className={`${chipOn} mt-4`}>
          Log manual walk-off
        </button>
      </form>

      <section className="mt-8" data-bot="checkout-inspections">
        <h3 className="font-display text-2xl">Inspection log</h3>
        {view.inspections.length === 0 ? <p className="mt-2 text-sm text-[var(--uml-muted)]">No checkout inspections logged.</p> : null}
        <div className="mt-3 space-y-3">
          {view.inspections.map((entry) => (
            <article
              key={entry.id}
              className="rounded-2xl border border-[var(--uml-line)] p-4"
              data-bot={`checkout-inspection-${entry.token}`}
              data-house={entry.house}
              data-disposition={entry.disposition}
            >
              <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                {entry.houseLabel} · {entry.setting} · {entry.checkOut}
              </p>
              <h3 className="mt-2 text-lg">{entry.guestLabel}</h3>
              <p className="mt-2 text-sm text-[var(--uml-muted)]">
                {entry.dispositionLabel} · {entry.doneCount}/{entry.itemCount} checked · Logged {entry.recordedOn}
              </p>
              <ul className="mt-3 space-y-2">
                {entry.checks.map((check) => (
                  <li key={check.id}>
                    <label className="flex items-start gap-2 text-sm leading-6 text-[var(--uml-ink)]">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={check.done}
                        data-bot={`checkout-check-${entry.token}-${check.token}`}
                        onChange={() => onToggle(entry.id, check.id)}
                      />
                      {check.label}
                    </label>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                {DISPOSITIONS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    data-bot={`checkout-disposition-${entry.token}-${id}`}
                    aria-pressed={entry.disposition === id}
                    className={entry.disposition === id ? chipOn : chipIdle}
                    onClick={() => onDisposition(entry.id, id)}
                  >
                    {DISPOSITION_LABEL[id]}
                  </button>
                ))}
              </div>
              <form key={`${entry.id}-${entry.note}`} className="mt-3" onSubmit={(event) => onNote(event, entry.id)}>
                <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                  Note
                  <textarea
                    name="note"
                    className={field}
                    rows={2}
                    autoComplete="off"
                    defaultValue={entry.note}
                    data-bot={`checkout-note-${entry.token}`}
                  />
                </label>
                <button type="submit" data-bot={`checkout-note-save-${entry.token}`} className={`${chipIdle} mt-3`}>
                  Save note
                </button>
              </form>
              <button
                type="button"
                data-bot={`checkout-inspection-remove-${entry.token}`}
                className={`${chipIdle} mt-3 inline-flex items-center gap-2`}
                onClick={() => onDelete(entry.id)}
              >
                <Trash2 size={14} aria-hidden />
                Remove
              </button>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-8 flex flex-wrap gap-2">
        <button type="button" data-bot="checkout-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy sign-off brief'}
        </button>
        <button
          type="button"
          data-bot="checkout-export-csv"
          onClick={() => download(`checkout-audit-${today}.csv`, 'text/csv;charset=utf-8', exportCheckoutCsv(state, query))}
          className={`${chipIdle} inline-flex items-center gap-2`}
        >
          <Download size={14} aria-hidden />
          Download CSV
        </button>
        <button
          type="button"
          data-bot="checkout-export-json"
          onClick={() => download(`checkout-audit-${today}.json`, 'application/json', exportCheckoutJson(state, query))}
          className={`${chipIdle} inline-flex items-center gap-2`}
        >
          <Download size={14} aria-hidden />
          Download JSON
        </button>
        <button type="button" data-bot="checkout-reset" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="checkout-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={view.brief}
        rows={12}
        data-bot="checkout-brief"
        aria-label="Post-checkout sign-off brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />
      <p className="mt-3 text-sm text-[var(--uml-muted)]">{CHECKOUT_PRIVACY_LINE}</p>
    </section>
  );
}
