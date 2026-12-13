/**
 * Side 1 owner desk for pre-arrival guest requests and special-occasion fulfillment.
 *
 * The ledger starts empty. A partner session passes `hideLindon` and never sees
 * that house. Persists through saveGuestRequests at uml-guest-requests-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  CATEGORY_HINT,
  CATEGORY_LABEL,
  GUEST_REQUEST_STATUSES,
  GUEST_REQUESTS_BRIEF_TITLE,
  GUEST_REQUESTS_STORAGE_KEY,
  HOUSE_CHIP,
  HOUSE_LABEL,
  STATUS_LABEL,
  addGuestRequest,
  categoriesForHouse,
  deleteGuestRequest,
  emptyGuestRequests,
  exportGuestRequestsCsv,
  exportGuestRequestsJson,
  formatGuestRequestsBrief,
  guestRequestRefusalMessage,
  guestRequestsDeskLead,
  listGuestRequests,
  listTurnoverAlerts,
  listVisibleReservations,
  loadGuestRequests,
  requestCategoryAllowed,
  resetVisibleGuestRequests,
  resolveGuestRequestToday,
  saveGuestRequests,
  summarizeGuestRequests,
  updateGuestRequestNote,
  updateGuestRequestStatus,
  visibleGuestRequestHouses,
  type GuestRequestCategory,
  type GuestRequestHouseId,
  type GuestRequestReservation,
  type GuestRequestState,
  type GuestRequestStatus,
  type ListedGuestRequest,
} from '../lib/guest-requests-desk';

export type GuestRequestsDeskProps = {
  reservations?: ReadonlyArray<GuestRequestReservation>;
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="guest-requests-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="guest-requests-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="guest-requests-desk"] button,
[data-bot="guest-requests-desk"] input,
[data-bot="guest-requests-desk"] select,
[data-bot="guest-requests-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="guest-requests-desk"] *,
  [data-bot="guest-requests-desk"] *::before,
  [data-bot="guest-requests-desk"] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]';

type HouseFilter = GuestRequestHouseId | 'all';
type StatusFilter = GuestRequestStatus | 'all';
type CategoryFilter = GuestRequestCategory | 'all';

function readInitial(hideLindon: boolean): GuestRequestState {
  if (typeof window === 'undefined' || !window.localStorage) return emptyGuestRequests();
  try {
    return loadGuestRequests(window.localStorage, { hideLindon });
  } catch {
    return emptyGuestRequests();
  }
}

function download(filename: string, mime: string, body: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function RequestCard({
  row,
  onStatus,
  onNote,
  onDelete,
}: {
  row: ListedGuestRequest;
  onStatus: (id: string, status: GuestRequestStatus) => void;
  onNote: (id: string, note: string) => void;
  onDelete: (id: string) => void;
}) {
  const [note, setNote] = React.useState(row.fulfillmentNote);
  const conflict =
    row.turnoverConflict && row.collisionDate
      ? row.category === 'early_checkin'
        ? `Same-day turnover: another stay checks out on ${row.collisionDate}.`
        : `Same-day turnover: another stay checks in on ${row.collisionDate}.`
      : '';

  return (
    <article
      className={`rounded-2xl border bg-[var(--uml-bg)] p-4 ${row.turnoverConflict ? 'border-[var(--uml-gold)]' : 'border-[var(--uml-line)]'}`}
      data-bot={`guest-request-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-status={row.status}
      data-turnover-conflict={row.turnoverConflict ? 'yes' : 'no'}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.houseLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">{row.statusLabel}</p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">
        {row.guestLabel || (row.reservationId ? `Linked stay ${row.reservationId}` : 'Manual stay dates')}
      </h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        {row.checkIn} to {row.checkOut}
      </p>
      {conflict ? (
        <p className="mt-2 text-sm text-[var(--uml-gold)]" data-bot={`guest-request-conflict-${row.id}`}>
          {conflict}
        </p>
      ) : null}
      {row.fulfillmentNote ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{row.fulfillmentNote}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={`Status for ${row.categoryLabel}`}>
        {GUEST_REQUEST_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            data-bot={`guest-request-status-${row.id}-${status}`}
            aria-pressed={row.status === status}
            className={row.status === status ? chipOn : chipIdle}
            onClick={() => onStatus(row.id, status)}
          >
            {STATUS_LABEL[status]}
          </button>
        ))}
      </div>
      <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Fulfillment note
        <input
          type="text"
          className={field}
          autoComplete="off"
          data-bot={`guest-request-note-${row.id}`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={chipOn} data-bot={`guest-request-save-note-${row.id}`} onClick={() => onNote(row.id, note)}>
          Save note
        </button>
        <button type="button" className={chipIdle} data-bot={`guest-request-delete-${row.id}`} onClick={() => onDelete(row.id)}>
          Delete
        </button>
      </div>
    </article>
  );
}

export function GuestRequestsDesk({ reservations = [], hideLindon = false, todayIso }: GuestRequestsDeskProps) {
  const today = React.useMemo(() => resolveGuestRequestToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<GuestRequestState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<CategoryFilter>('all');
  const [draftHouse, setDraftHouse] = React.useState<GuestRequestHouseId>('river');
  const [category, setCategory] = React.useState<GuestRequestCategory>('early_checkin');
  const [reservationId, setReservationId] = React.useState('');
  const [checkIn, setCheckIn] = React.useState('');
  const [checkOut, setCheckOut] = React.useState('');
  const [guestLabel, setGuestLabel] = React.useState('');
  const [note, setNote] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const formHouse: GuestRequestHouseId = hideLindon && draftHouse === 'lindon' ? 'river' : draftHouse;
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleGuestRequestHouses(hideLindon);
  const formCategories = categoriesForHouse(formHouse);
  const auditQuery = React.useMemo(
    () => ({ hideLindon, todayIso: today, reservations }),
    [hideLindon, today, reservations],
  );
  const screenQuery = React.useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      reservations,
      house: activeHouse,
      status: statusFilter,
      category: categoryFilter,
    }),
    [hideLindon, today, reservations, activeHouse, statusFilter, categoryFilter],
  );
  const summary = React.useMemo(() => summarizeGuestRequests(state, auditQuery), [state, auditQuery]);
  const alerts = React.useMemo(() => listTurnoverAlerts(state, auditQuery), [state, auditQuery]);
  const stays = React.useMemo(() => listVisibleReservations(reservations, { hideLindon }), [reservations, hideLindon]);
  const rows = React.useMemo(() => listGuestRequests(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatGuestRequestsBrief(state, auditQuery), [state, auditQuery]);

  React.useEffect(() => {
    setCopied(false);
  }, [brief]);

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
    setStatusFilter('all');
    setCategoryFilter('all');
    setDraftHouse('river');
    setCategory('early_checkin');
    setReservationId('');
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveGuestRequests(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onHouse(next: GuestRequestHouseId) {
    setDraftHouse(next);
    if (!requestCategoryAllowed(next, category)) setCategory('early_checkin');
    if (!reservationId) return;
    const stay = stays.find((row) => row.id === reservationId);
    if (stay && stay.house !== next) setReservationId('');
  }

  function onReservation(id: string) {
    setReservationId(id);
    if (!id) return;
    const stay = stays.find((row) => row.id === id);
    if (!stay) return;
    setDraftHouse(stay.house);
    setCheckIn(stay.checkIn);
    setCheckOut(stay.checkOut);
    if (!requestCategoryAllowed(stay.house, category)) setCategory('early_checkin');
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addGuestRequest(
      state,
      {
        house: formHouse,
        category,
        reservationId: reservationId.trim() ? reservationId : null,
        guestLabel,
        checkIn,
        checkOut,
        fulfillmentNote: note,
      },
      { hideLindon, todayIso: today, reservations },
    );
    if (!result.ok) {
      setNotice(guestRequestRefusalMessage(result.reason, category));
      return;
    }
    setState(result.state);
    setGuestLabel('');
    setNote('');
    setNotice('Request added.');
  }

  function onStatus(id: string, next: GuestRequestStatus) {
    const result = updateGuestRequestStatus(state, id, next, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(guestRequestRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Status updated.');
  }

  function onNote(id: string, next: string) {
    const result = updateGuestRequestNote(state, id, next, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(guestRequestRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Fulfillment note saved.');
  }

  function onDelete(id: string) {
    const result = deleteGuestRequest(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(guestRequestRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Request removed.');
  }

  function onReset() {
    setState(resetVisibleGuestRequests(state, { hideLindon, todayIso: today }));
    setNotice('Visible requests cleared.');
  }

  function exportCsv() {
    download(`uml-guest-requests-${today}.csv`, 'text/csv;charset=utf-8', exportGuestRequestsCsv(state, auditQuery));
    setNotice('CSV exported.');
  }

  function exportJson() {
    download(`uml-guest-requests-${today}.json`, 'application/json;charset=utf-8', exportGuestRequestsJson(state, auditQuery));
    setNotice('JSON exported.');
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Pre-arrival brief copied.');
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
      setNotice(fallback ? 'Pre-arrival brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="guest-requests-desk"
      data-storage-key={GUEST_REQUESTS_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-houses={houses.join(',')}
      data-request-count={summary.total}
      data-turnover-count={summary.turnoverConflicts}
      aria-label="Guest requests desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Pre-arrival requests</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{guestRequestsDeskLead(hideLindon)}</p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="guest-requests-brief-title">
          {GUEST_REQUESTS_BRIEF_TITLE}
        </p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3" data-bot="guest-requests-kpis" aria-label="Request summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="guest-requests-kpi-open" data-count={summary.open}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Open</p>
          <p className="uml-num mt-1 text-3xl">{summary.open}</p>
        </div>
        <div
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          data-bot="guest-requests-kpi-approved"
          data-count={summary.ownerApproved}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Approved</p>
          <p className="uml-num mt-1 text-3xl">{summary.ownerApproved}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="guest-requests-kpi-staged" data-count={summary.staged}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Staged</p>
          <p className="uml-num mt-1 text-3xl">{summary.staged}</p>
        </div>
        <div
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          data-bot="guest-requests-kpi-turnover"
          data-count={summary.turnoverConflicts}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Turnover</p>
          <p className="uml-num mt-1 text-3xl">{summary.turnoverConflicts}</p>
        </div>
        <div
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          data-bot="guest-requests-kpi-completed"
          data-count={summary.completed}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Completed</p>
          <p className="uml-num mt-1 text-3xl">{summary.completed}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="guest-requests-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Total</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
      </div>

      <section className="mt-6" data-bot="guest-requests-turnover-alerts" data-count={alerts.length} aria-label="Same-day turnover">
        <h3 className="font-display text-2xl">Same-day turnover</h3>
        {alerts.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--uml-muted)]">No same-day turnover collisions.</p>
        ) : (
          <div className="mt-3 grid gap-2">
            {alerts.map((row) => (
              <p key={row.id} className="text-sm text-[var(--uml-gold)]" data-bot={`guest-request-alert-${row.id}`} data-house={row.house}>
                {row.houseLabel} · {row.categoryLabel} · {row.checkIn} to {row.checkOut}
              </p>
            ))}
          </div>
        )}
      </section>

      <section className="mt-6" data-bot="guest-requests-stays" data-count={stays.length} aria-label="Booked stays">
        <h3 className="font-display text-2xl">Booked stays</h3>
        {stays.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--uml-muted)]">No booked stays in view.</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {stays.map((stay) => (
              <article
                key={stay.id}
                className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
                data-bot={`guest-request-stay-${stay.id}`}
                data-house={stay.house}
              >
                <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{stay.houseLabel}</p>
                <p className="mt-2 text-lg">{stay.guestLabel}</p>
                <p className="mt-1 text-sm text-[var(--uml-muted)]">
                  {stay.checkIn} to {stay.checkOut}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="guest-requests-house-filters">
        <button
          type="button"
          data-bot="guest-requests-house-all"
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
            data-bot={`guest-requests-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="guest-requests-status-filters">
        <button
          type="button"
          data-bot="guest-requests-status-all"
          aria-pressed={statusFilter === 'all'}
          className={statusFilter === 'all' ? chipOn : chipIdle}
          onClick={() => setStatusFilter('all')}
        >
          All statuses
        </button>
        {GUEST_REQUEST_STATUSES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`guest-requests-status-${id}`}
            aria-pressed={statusFilter === id}
            className={statusFilter === id ? chipOn : chipIdle}
            onClick={() => setStatusFilter(id)}
          >
            {STATUS_LABEL[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="guest-requests-category-filters">
        <button
          type="button"
          data-bot="guest-requests-category-all"
          aria-pressed={categoryFilter === 'all'}
          className={categoryFilter === 'all' ? chipOn : chipIdle}
          onClick={() => setCategoryFilter('all')}
        >
          All categories
        </button>
        {categoriesForHouse('river').map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`guest-requests-category-${id}`}
            aria-pressed={categoryFilter === id}
            className={categoryFilter === id ? chipOn : chipIdle}
            onClick={() => setCategoryFilter(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <form className="mt-6 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4" data-bot="guest-request-form" onSubmit={onSubmit}>
        <h3 className="font-display text-2xl">Add a request</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              className={field}
              data-bot="guest-request-house"
              value={formHouse}
              onChange={(event) => onHouse(event.target.value as GuestRequestHouseId)}
            >
              {houses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Category
            <select
              className={field}
              data-bot="guest-request-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as GuestRequestCategory)}
            >
              {formCategories.map((id) => (
                <option key={id} value={id}>
                  {CATEGORY_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
            Booked stay
            <select className={field} data-bot="guest-request-reservation" value={reservationId} onChange={(event) => onReservation(event.target.value)}>
              <option value="">Manual stay dates</option>
              {stays.map((stay) => (
                <option key={stay.id} value={stay.id}>
                  {`${stay.houseLabel} · ${stay.checkIn} to ${stay.checkOut} · ${stay.guestLabel}`}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Arrival
            <input
              type="date"
              className={field}
              data-bot="guest-request-check-in"
              value={checkIn}
              onChange={(event) => setCheckIn(event.target.value)}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Departure
            <input
              type="date"
              className={field}
              data-bot="guest-request-check-out"
              value={checkOut}
              onChange={(event) => setCheckOut(event.target.value)}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Label
            <input
              type="text"
              className={field}
              autoComplete="off"
              data-bot="guest-request-guest-label"
              value={guestLabel}
              placeholder="Optional"
              onChange={(event) => setGuestLabel(event.target.value)}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Fulfillment note
            <input
              type="text"
              className={field}
              autoComplete="off"
              data-bot="guest-request-note"
              value={note}
              placeholder="What to stage or tell the guest"
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
        </div>
        <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="guest-requests-category-hint">
          {CATEGORY_HINT[category]}
        </p>
        <button type="submit" className={`${chipOn} mt-4`} data-bot="guest-request-add">
          Add request
        </button>
      </form>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="guest-requests-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy brief'}
        </button>
        <button type="button" data-bot="guest-requests-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="guest-requests-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="guest-requests-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="guest-requests-notice" role="status">
          {notice}
        </p>
      ) : null}

      <div className="mt-6 grid gap-3">
        {rows.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]" data-bot="guest-requests-empty">
            No pre-arrival requests yet.
          </p>
        ) : (
          rows.map((row) => <RequestCard key={row.id} row={row} onStatus={onStatus} onNote={onNote} onDelete={onDelete} />)
        )}
      </div>

      <label className="mt-6 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Pre-arrival brief
        <textarea ref={briefRef} readOnly className={field} rows={10} data-bot="guest-requests-brief" value={brief} />
      </label>
    </section>
  );
}
