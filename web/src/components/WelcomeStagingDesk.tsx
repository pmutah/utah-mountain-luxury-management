/**
 * Side 1 owner desk for guest welcome gifts, local baskets, and arrival staging.
 *
 * River, Ranch, and Lindon each keep their own arrival checklist. The staging
 * log starts empty. A partner session passes `hideLindon` and never sees Lindon
 * House. Persists through saveWelcomeDesk at uml-welcome-staging-v1.
 */
import * as React from 'react';
import type { FormEvent } from 'react';
import { Copy, Download, RotateCcw, Trash2 } from 'lucide-react';
import type { Reservation } from '../lib/api';
import {
  HOUSE_CHIP,
  SEASON_LABEL,
  TIER_PRESETS,
  WELCOME_PRIVACY_LINE,
  WELCOME_SOON_DAYS,
  WELCOME_STORAGE_KEY,
  addBasketItem,
  buildWelcomeView,
  deleteBasketItem,
  deleteStagingLog,
  emptyWelcomeState,
  exportWelcomeCsv,
  exportWelcomeJson,
  loadWelcomeDesk,
  logWelcomeStaging,
  resetVisibleWelcome,
  resolveWelcomeToday,
  saveWelcomeDesk,
  visibleWelcomeHouses,
  welcomeDeskLead,
  welcomeRefusalMessage,
  type StayTier,
  type WelcomeHouseId,
  type WelcomeState,
} from '../lib/welcome-staging';

export type WelcomeStagingDeskProps = {
  reservations?: Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="welcome-staging-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="welcome-staging-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="welcome-staging-desk"] button,
[data-bot="welcome-staging-desk"] input,
[data-bot="welcome-staging-desk"] select,
[data-bot="welcome-staging-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="welcome-staging-desk"] *,
  [data-bot="welcome-staging-desk"] *::before,
  [data-bot="welcome-staging-desk"] *::after {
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

type HouseFilter = WelcomeHouseId | 'all';

type LogDraft = {
  house: WelcomeHouseId;
  tier: StayTier;
  checkIn: string;
  note: string;
  costUsd: string;
};

type ItemDraft = {
  house: WelcomeHouseId;
  label: string;
  note: string;
};

function blankLog(today: string): LogDraft {
  return { house: 'river', tier: 'standard_stay', checkIn: today, note: '', costUsd: '' };
}

function blankItem(): ItemDraft {
  return { house: 'river', label: '', note: '' };
}

function readInitial(hideLindon: boolean): WelcomeState {
  if (typeof window === 'undefined') return emptyWelcomeState();
  try {
    return loadWelcomeDesk(window.localStorage, { hideLindon });
  } catch {
    return emptyWelcomeState();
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

function pickHouse(houses: readonly WelcomeHouseId[], house: WelcomeHouseId): WelcomeHouseId {
  return houses.includes(house) ? house : (houses[0] ?? 'river');
}

export function WelcomeStagingDesk({
  reservations = [],
  hideLindon = false,
  todayIso,
}: WelcomeStagingDeskProps) {
  const today = React.useMemo(() => resolveWelcomeToday(todayIso), [todayIso]);
  const houses = React.useMemo(() => visibleWelcomeHouses(hideLindon), [hideLindon]);
  const [state, setState] = React.useState<WelcomeState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [logDraft, setLogDraft] = React.useState<LogDraft>(() => blankLog(resolveWelcomeToday(todayIso)));
  const [itemDraft, setItemDraft] = React.useState<ItemDraft>(() => blankItem());
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const logHouse = pickHouse(houses, logDraft.house);
  const itemHouse = pickHouse(houses, itemDraft.house);
  const query = React.useMemo(
    () => ({
      reservations,
      hideLindon,
      todayIso: today,
      house: activeHouse,
    }),
    [reservations, hideLindon, today, activeHouse],
  );
  const view = React.useMemo(() => buildWelcomeView(state, query), [state, query]);

  React.useEffect(() => {
    setCopied(false);
  }, [view.sheet]);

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
    setLogDraft(blankLog(today));
    setItemDraft(blankItem());
    setNotice('');
  }, [hideLindon, today]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveWelcomeDesk(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onLog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = logWelcomeStaging(
      state,
      {
        house: logHouse,
        tier: logDraft.tier,
        checkIn: logDraft.checkIn,
        note: logDraft.note,
        costUsd: logDraft.costUsd,
      },
      { hideLindon, todayIso: today },
    );
    if (!result.ok) {
      setNotice(welcomeRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setLogDraft((current) => ({ ...current, note: '', costUsd: '' }));
    setNotice('Arrival staging logged.');
  }

  function onItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addBasketItem(
      state,
      { house: itemHouse, label: itemDraft.label, note: itemDraft.note },
      { hideLindon, todayIso: today },
    );
    if (!result.ok) {
      setNotice(welcomeRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setItemDraft((current) => ({ ...current, label: '', note: '' }));
    setNotice('Welcome-basket item added.');
  }

  function onDeleteLog(id: string) {
    const result = deleteStagingLog(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(welcomeRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Staging log removed.');
  }

  function onDeleteItem(id: string) {
    const result = deleteBasketItem(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(welcomeRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Basket item removed.');
  }

  function onReset() {
    setState(resetVisibleWelcome(state, { hideLindon, todayIso: today }));
    setLogDraft(blankLog(today));
    setItemDraft(blankItem());
    setNotice('Visible staging log cleared.');
  }

  async function copySheet() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(view.sheet);
      setCopied(true);
      setNotice('Caretaker sheet copied.');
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
      setNotice(fallback ? 'Caretaker sheet copied.' : 'Clipboard was blocked. The sheet is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="welcome-staging-desk"
      data-storage-key={WELCOME_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-season={view.season}
      aria-label="Welcome gift, local basket, and arrival staging desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Welcome gifts, local baskets, and arrival staging</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]" data-bot="welcome-lead">
          {welcomeDeskLead(hideLindon)}
        </p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="welcome-season">
          Seasonal focus: {SEASON_LABEL[view.season]}. Stage only the amenities this house actually has.
        </p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5" data-bot="welcome-summary" aria-label="Arrival staging summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="welcome-kpi-arrivals" data-count={view.summary.arrivals}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Upcoming arrivals</p>
          <p className="uml-num mt-1 text-3xl">{view.summary.arrivals}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="welcome-kpi-soon" data-count={view.summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Within {WELCOME_SOON_DAYS} days</p>
          <p className="uml-num mt-1 text-3xl">{view.summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="welcome-kpi-steps" data-count={view.summary.steps}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checklist steps</p>
          <p className="uml-num mt-1 text-3xl">{view.summary.steps}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="welcome-kpi-logs" data-count={view.summary.logs}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Staging logs</p>
          <p className="uml-num mt-1 text-3xl">{view.summary.logs}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="welcome-kpi-items" data-count={view.summary.items}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Basket items</p>
          <p className="uml-num mt-1 text-3xl">{view.summary.items}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Upcoming means a confirmed check-in today or later. Cancelled stays stay off this queue. Days are counted in UTC.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="welcome-house-filters">
        <button
          type="button"
          data-bot="welcome-house-all"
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
            data-bot={`welcome-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>

      <section className="mt-8" data-bot="welcome-arrivals" data-count={view.summary.arrivals}>
        <h3 className="font-display text-2xl">Upcoming arrivals</h3>
        {view.arrivals.length === 0 ? <p className="mt-2 text-sm text-[var(--uml-muted)]">No upcoming arrivals.</p> : null}
        <div className="mt-3 space-y-3">
          {view.arrivals.map((arrival) => (
            <article
              key={`${arrival.id}-${arrival.checkIn}`}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
              data-bot={`welcome-arrival-${arrival.token}`}
              data-house={arrival.house}
              data-days={arrival.daysUntil}
            >
              <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                {arrival.houseLabel} · {arrival.setting}
              </p>
              <h3 className="font-display mt-2 text-2xl">{arrival.guestLabel}</h3>
              <p className="mt-2 text-sm text-[var(--uml-muted)]">
                {arrival.checkIn} through {arrival.checkOut} · {arrival.dayLabel}
              </p>
              {arrival.source ? <p className="mt-1 text-sm text-[var(--uml-muted)]">{arrival.source}</p> : null}
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8 space-y-3" data-bot="welcome-checklists">
        <h3 className="font-display text-2xl">Arrival signatures</h3>
        {view.signatures.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No houses are on this desk.</p> : null}
        {view.signatures.map((signature) => (
          <article
            key={signature.house}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
            data-bot={`welcome-house-panel-${signature.token}`}
            data-house={signature.house}
          >
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{signature.setting}</p>
            <h3 className="font-display mt-2 text-2xl">{signature.label}</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]" data-bot={`welcome-season-${signature.token}`}>
              {SEASON_LABEL[view.season]}: {signature.seasonNote}
            </p>
            <ul className="mt-3 space-y-2">
              {signature.steps.map((item) => (
                <li key={item.id} className="text-sm leading-6 text-[var(--uml-ink)]" data-bot={`welcome-step-${item.token}`}>
                  {item.label}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section className="mt-8" data-bot="welcome-tiers">
        <h3 className="font-display text-2xl">Hospitality tiers</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {view.tiers.map((tier) => (
            <article key={tier.id} className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`welcome-tier-${tier.id}`}>
              <h3 className="text-lg">{tier.label}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{tier.emphasis}</p>
              <p className="mt-2 text-sm text-[var(--uml-ink)]">{tier.basket.join(', ')}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <form className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot="welcome-log-form" onSubmit={onLog}>
          <h3 className="font-display text-2xl">Log a completed staging</h3>
          <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              className={field}
              data-bot="welcome-log-house"
              value={logHouse}
              onChange={(event) => setLogDraft((current) => ({ ...current, house: event.target.value as WelcomeHouseId }))}
            >
              {houses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_CHIP[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Stay tier
            <select
              className={field}
              data-bot="welcome-log-tier"
              value={logDraft.tier}
              onChange={(event) => setLogDraft((current) => ({ ...current, tier: event.target.value as StayTier }))}
            >
              {TIER_PRESETS.map((tier) => (
                <option key={tier.id} value={tier.id}>
                  {tier.label}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Check-in date
            <input
              type="date"
              className={field}
              data-bot="welcome-log-date"
              value={logDraft.checkIn}
              onChange={(event) => setLogDraft((current) => ({ ...current, checkIn: event.target.value }))}
            />
          </label>
          <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Note
            <textarea
              className={field}
              data-bot="welcome-log-note"
              rows={3}
              autoComplete="off"
              value={logDraft.note}
              onChange={(event) => setLogDraft((current) => ({ ...current, note: event.target.value }))}
            />
          </label>
          <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Cost USD
            <input
              type="text"
              inputMode="decimal"
              className={field}
              data-bot="welcome-log-cost"
              autoComplete="off"
              placeholder="Optional"
              value={logDraft.costUsd}
              onChange={(event) => setLogDraft((current) => ({ ...current, costUsd: event.target.value }))}
            />
          </label>
          <button type="submit" data-bot="welcome-log-save" className={`${chipOn} mt-4`}>
            Log arrival staging
          </button>
        </form>

        <form className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot="welcome-item-form" onSubmit={onItem}>
          <h3 className="font-display text-2xl">Custom welcome-basket item</h3>
          <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              className={field}
              data-bot="welcome-item-house"
              value={itemHouse}
              onChange={(event) => setItemDraft((current) => ({ ...current, house: event.target.value as WelcomeHouseId }))}
            >
              {houses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_CHIP[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Item
            <input
              type="text"
              className={field}
              data-bot="welcome-item-label"
              autoComplete="off"
              value={itemDraft.label}
              onChange={(event) => setItemDraft((current) => ({ ...current, label: event.target.value }))}
            />
          </label>
          <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Note
            <textarea
              className={field}
              data-bot="welcome-item-note"
              rows={3}
              autoComplete="off"
              value={itemDraft.note}
              onChange={(event) => setItemDraft((current) => ({ ...current, note: event.target.value }))}
            />
          </label>
          <button type="submit" data-bot="welcome-item-save" className={`${chipOn} mt-4`}>
            Add basket item
          </button>
        </form>
      </div>

      <section className="mt-8" data-bot="welcome-log">
        <h3 className="font-display text-2xl">Staging log</h3>
        {view.logs.length === 0 ? <p className="mt-2 text-sm text-[var(--uml-muted)]">No arrival staging logged.</p> : null}
        <div className="mt-3 space-y-3">
          {view.logs.map((entry) => (
            <article
              key={entry.id}
              className="rounded-2xl border border-[var(--uml-line)] p-4"
              data-bot={`welcome-log-${entry.token}`}
              data-house={entry.house}
            >
              <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                {entry.houseLabel} · {entry.tierLabel} · {entry.checkIn}
              </p>
              <p className="mt-2 text-sm text-[var(--uml-muted)]">Logged {entry.recordedOn}</p>
              {entry.note ? <p className="mt-2 text-sm leading-6 text-[var(--uml-ink)]">{entry.note}</p> : null}
              {entry.costUsd != null ? <p className="mt-1 text-sm text-[var(--uml-muted)]">Cost {entry.costUsd.toFixed(2)} USD</p> : null}
              <button type="button" data-bot={`welcome-log-remove-${entry.token}`} className={`${chipIdle} mt-3 inline-flex items-center gap-2`} onClick={() => onDeleteLog(entry.id)}>
                <Trash2 size={14} aria-hidden />
                Remove
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8" data-bot="welcome-items">
        <h3 className="font-display text-2xl">Custom basket items</h3>
        {view.items.length === 0 ? <p className="mt-2 text-sm text-[var(--uml-muted)]">No custom welcome-basket items yet.</p> : null}
        <div className="mt-3 space-y-3">
          {view.items.map((entry) => (
            <article
              key={entry.id}
              className="rounded-2xl border border-[var(--uml-line)] p-4"
              data-bot={`welcome-item-${entry.token}`}
              data-house={entry.house}
            >
              <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{entry.houseLabel}</p>
              <h3 className="mt-2 text-lg">{entry.label}</h3>
              {entry.note ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{entry.note}</p> : null}
              <button type="button" data-bot={`welcome-item-remove-${entry.token}`} className={`${chipIdle} mt-3 inline-flex items-center gap-2`} onClick={() => onDeleteItem(entry.id)}>
                <Trash2 size={14} aria-hidden />
                Remove
              </button>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-8 flex flex-wrap gap-2">
        <button type="button" data-bot="welcome-copy-sheet" onClick={() => void copySheet()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy caretaker sheet'}
        </button>
        <button
          type="button"
          data-bot="welcome-export-csv"
          onClick={() => download(`welcome-staging-${today}.csv`, 'text/csv;charset=utf-8', exportWelcomeCsv(state, query))}
          className={`${chipIdle} inline-flex items-center gap-2`}
        >
          <Download size={14} aria-hidden />
          Download CSV
        </button>
        <button
          type="button"
          data-bot="welcome-export-json"
          onClick={() => download(`welcome-staging-${today}.json`, 'application/json', exportWelcomeJson(state, query))}
          className={`${chipIdle} inline-flex items-center gap-2`}
        >
          <Download size={14} aria-hidden />
          Download JSON
        </button>
        <button type="button" data-bot="welcome-reset" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="welcome-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={view.sheet}
        rows={12}
        data-bot="welcome-brief"
        aria-label="Caretaker arrival staging sheet"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />
      <p className="mt-3 text-sm text-[var(--uml-muted)]">{WELCOME_PRIVACY_LINE}</p>
    </section>
  );
}
