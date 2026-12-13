/**
 * Side 1 owner desk for lost-and-found, the 30-day courtesy hold, and guest returns.
 *
 * Alpine Pine and Fresh Snow both read `--uml-*` tokens. The log starts empty.
 * A partner session passes `hideLindon` and never sees Lindon items.
 */
import * as React from 'react';
import { Copy, Download, Trash2 } from 'lucide-react';
import {
  CATEGORY_LABEL,
  HOUSE_NAME,
  HOUSE_PILL,
  LOST_FOUND_CATEGORIES,
  LOST_FOUND_STATUSES,
  STATUS_CHART_LABEL,
  STATUS_LABEL,
  addLostFoundItem,
  emptyLostFoundLog,
  exportLostFoundCsv,
  isLostFoundStatus,
  listLostFoundItems,
  loadLostFound,
  lostFoundBrief,
  lostFoundDeskLead,
  lostFoundRefusalMessage,
  removeLostFoundItem,
  resolveLostFoundToday,
  saveLostFound,
  summarizeLostFound,
  updateLostFoundNote,
  updateLostFoundStatus,
  visibleLostFoundHouses,
  zonesForHouse,
  type ListedFoundItem,
  type LostFoundCategory,
  type LostFoundHouseId,
  type LostFoundLog,
  type LostFoundStatus,
  type LostFoundSummary,
} from '../lib/lost-found';

export type LostFoundDeskProps = { hideLindon?: boolean; todayIso?: string };

type HouseFilter = LostFoundHouseId | 'all';
type StatusFilter = LostFoundStatus | 'all';
type CategoryFilter = LostFoundCategory | 'all';
type SelectKind = 'brief' | 'outreach';

type Draft = {
  house: LostFoundHouseId;
  zone: string;
  category: LostFoundCategory;
  label: string;
  foundIso: string;
  guestLabel: string;
  note: string;
};

const DESK_CSS = `
[data-bot="lost-found-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="lost-found-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
[data-bot="lost-found-desk"] button,
[data-bot="lost-found-desk"] input,
[data-bot="lost-found-desk"] select,
[data-bot="lost-found-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="lost-found-desk"] *,
  [data-bot="lost-found-desk"] *::before,
  [data-bot="lost-found-desk"] *::after {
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

function blankDraft(hideLindon: boolean, today: string): Draft {
  const house = visibleLostFoundHouses(hideLindon)[0] ?? 'river';
  const zone = zonesForHouse(house, { hideLindon })[0]?.id ?? '';
  return {
    house,
    zone,
    category: 'other',
    label: '',
    foundIso: today,
    guestLabel: '',
    note: '',
  };
}

function readInitial(hideLindon: boolean): LostFoundLog {
  if (typeof window === 'undefined') return emptyLostFoundLog();
  return loadLostFound(window.localStorage, { hideLindon });
}

function download(filename: string, mime: string, body: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function StatusChart({ summary }: { summary: LostFoundSummary }) {
  const width = 720;
  const height = 196;
  const max = Math.max(1, ...LOST_FOUND_STATUSES.map((status) => summary.byStatus[status]));
  const label = `Lost-and-found status counts. ${LOST_FOUND_STATUSES.map((status) => `${STATUS_LABEL[status]} ${summary.byStatus[status]}`).join(', ')}.`;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className="mt-4 w-full"
      data-bot="lost-found-chart"
    >
      <title>Lost-and-found status counts</title>
      <line x1="16" y1="148" x2="704" y2="148" stroke="var(--uml-glacier)" strokeWidth="1" />
      {LOST_FOUND_STATUSES.map((status, index) => {
        const count = summary.byStatus[status];
        const barHeight = count === 0 ? 0 : Math.max(4, Math.round((count / max) * 112));
        const x = 28 + index * 114;
        const y = 148 - barHeight;
        const closed = status === 'shipped' || status === 'picked_up' || status === 'donated_after_hold';
        return (
          <g key={status} data-status={status} data-count={count}>
            <title>{`${STATUS_LABEL[status]}: ${count}`}</title>
            <rect x={x} y={y} width="76" height={barHeight} rx="8" fill={closed ? 'var(--uml-glacier)' : 'var(--uml-gold)'} />
            <text x={x + 38} y={y - 8} textAnchor="middle" fill="var(--uml-glacier)" fontSize="12">
              {count}
            </text>
            <text x={x + 38} y="170" textAnchor="middle" fill="var(--uml-ink)" fontSize="11">
              {STATUS_CHART_LABEL[status]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Kpi({ label, value, bot }: { label: string; value: number; bot: string }) {
  return (
    <div data-bot={bot} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3">
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{label}</p>
      <p className="font-display mt-1 text-3xl text-[var(--uml-gold)]">{value}</p>
    </div>
  );
}

function ItemCard({
  item,
  onStatus,
  onNote,
  onCopy,
  onRemove,
}: {
  item: ListedFoundItem;
  onStatus: (id: string, status: string) => void;
  onNote: (id: string, note: string) => void;
  onCopy: (text: string) => void;
  onRemove: (id: string) => void;
}) {
  const [noteDraft, setNoteDraft] = React.useState(item.note);
  React.useEffect(() => {
    setNoteDraft(item.note);
  }, [item.note]);

  return (
    <article
      data-bot="lost-found-item"
      data-id={item.id}
      data-house={item.house}
      data-status={item.status}
      data-hold={item.hold}
      data-days={item.daysHeld ?? ''}
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            {item.houseName} · {item.zoneLabel}
          </p>
          <h3 className="font-display mt-1 text-2xl">{item.label}</h3>
        </div>
        <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-glacier)]" data-bot="lost-found-hold">
          {item.holdBadge}
        </p>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        {item.categoryLabel}
        {item.guestLabel ? ` · ${item.guestLabel}` : ''}
      </p>
      {item.note ? <p className="mt-3 text-sm leading-6">{item.note}</p> : null}
      <label className="mt-4 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        Status
        <select
          aria-label={`Status for ${item.label}`}
          className={field}
          data-bot={`lost-found-set-status-${item.id}`}
          value={item.status}
          onChange={(event) => onStatus(item.id, event.target.value)}
        >
          {LOST_FOUND_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABEL[status]}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-3 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        Return note
        <textarea
          className={field}
          rows={2}
          value={noteDraft}
          data-bot={`lost-found-return-note-${item.id}`}
          onChange={(event) => setNoteDraft(event.target.value)}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={chipOn} data-bot={`lost-found-save-note-${item.id}`} onClick={() => onNote(item.id, noteDraft)}>
          Save return note
        </button>
        <button type="button" className={chipIdle} data-bot={`lost-found-copy-${item.id}`} onClick={() => onCopy(item.outreach)}>
          <Copy aria-hidden size={14} /> Copy guest outreach draft
        </button>
        <button type="button" className={chipIdle} data-bot={`lost-found-remove-${item.id}`} onClick={() => onRemove(item.id)}>
          <Trash2 aria-hidden size={14} /> Remove
        </button>
      </div>
    </article>
  );
}

export function LostFoundDesk({ hideLindon = false, todayIso }: LostFoundDeskProps) {
  const today = React.useMemo(() => resolveLostFoundToday(todayIso), [todayIso]);
  const [log, setLog] = React.useState<LostFoundLog>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<CategoryFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon, today));
  const [notice, setNotice] = React.useState('');
  const [outreachText, setOutreachText] = React.useState('');
  const [selectNonce, setSelectNonce] = React.useState(0);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const outreachRef = React.useRef<HTMLTextAreaElement | null>(null);
  const selectKind = React.useRef<SelectKind>('brief');
  const hideRef = React.useRef(hideLindon);

  const formHouses = visibleLostFoundHouses(hideLindon);
  const houseFilter: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const draftHouse = formHouses.includes(draft.house) ? draft.house : (formHouses[0] ?? 'river');
  const draftZones = zonesForHouse(draftHouse, { hideLindon });
  const draftZone = draftZones.some((zone) => zone.id === draft.zone) ? draft.zone : (draftZones[0]?.id ?? '');

  const query = React.useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      house: houseFilter,
      status: statusFilter,
      category: categoryFilter,
    }),
    [hideLindon, today, houseFilter, statusFilter, categoryFilter],
  );
  const summary = React.useMemo(() => summarizeLostFound(log, query), [log, query]);
  const items = React.useMemo(() => listLostFoundItems(log, query), [log, query]);
  const brief = React.useMemo(() => lostFoundBrief(log, query), [log, query]);
  const lead = React.useMemo(() => lostFoundDeskLead(hideLindon), [hideLindon]);

  React.useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    setLog(readInitial(hideLindon));
    setHouse('all');
    setStatusFilter('all');
    setCategoryFilter('all');
    setDraft(blankDraft(hideLindon, today));
    setNotice('');
  }, [hideLindon, today]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    saveLostFound(window.localStorage, log, { hideLindon });
  }, [log, hideLindon]);

  React.useEffect(() => {
    if (selectNonce === 0) return;
    const node = selectKind.current === 'brief' ? briefRef.current : outreachRef.current;
    node?.focus();
    node?.select();
  }, [selectNonce]);

  function armSelect(kind: SelectKind) {
    selectKind.current = kind;
    setSelectNonce((nonce) => nonce + 1);
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addLostFoundItem(
      log,
      {
        house: draftHouse,
        zone: draftZone,
        category: draft.category,
        label: draft.label,
        foundIso: draft.foundIso,
        guestLabel: draft.guestLabel,
        note: draft.note,
      },
      { hideLindon, todayIso: today },
    );
    if (!result.ok) {
      setNotice(lostFoundRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    setDraft((current) => ({ ...current, house: draftHouse, zone: draftZone, label: '', guestLabel: '', note: '' }));
    setNotice('Found item logged.');
  }

  function onStatus(id: string, value: string) {
    if (!isLostFoundStatus(value)) return;
    const result = updateLostFoundStatus(log, id, value, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(lostFoundRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    setNotice('');
  }

  function onNote(id: string, note: string) {
    const result = updateLostFoundNote(log, id, note, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(lostFoundRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    setNotice('Return note saved.');
  }

  function onRemove(id: string) {
    const result = removeLostFoundItem(log, id, { hideLindon });
    if (!result.ok) {
      setNotice(lostFoundRefusalMessage(result.reason));
      return;
    }
    setLog(result.log);
    setNotice('Found item removed.');
  }

  async function copyOutreach(text: string) {
    setOutreachText(text);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('Guest outreach draft copied.');
    } catch {
      armSelect('outreach');
      setNotice('Clipboard was blocked. The guest draft is selected in the box.');
    }
  }

  async function copyBrief() {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setNotice('Summary brief copied.');
    } catch {
      armSelect('brief');
      setNotice('Clipboard was blocked. The summary is selected in the box.');
    }
  }

  return (
    <section
      data-bot="lost-found-desk"
      data-hide-lindon={hideLindon ? 'true' : 'false'}
      data-today={today}
      className="rounded-3xl p-5 sm:p-7"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
        <h2 className="font-display mt-2 text-4xl">Lost and found</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]" data-bot="lost-found-lead">
          {lead}
        </p>
      </header>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div role="group" aria-label="House" className="flex flex-wrap gap-2">
          <button
            type="button"
            className={houseFilter === 'all' ? chipOn : chipIdle}
            aria-pressed={houseFilter === 'all'}
            data-bot="lost-found-house-all"
            onClick={() => setHouse('all')}
          >
            All
          </button>
          {formHouses.map((id) => (
            <button
              key={id}
              type="button"
              className={houseFilter === id ? chipOn : chipIdle}
              aria-pressed={houseFilter === id}
              data-bot={`lost-found-house-${id}`}
              onClick={() => setHouse(id)}
            >
              {HOUSE_PILL[id]}
            </button>
          ))}
        </div>
        <label className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
          Status
          <select
            className={field}
            aria-label="Status filter"
            data-bot="lost-found-status-filter"
            value={statusFilter}
            onChange={(event) => {
              const value = event.target.value;
              if (value === 'all' || isLostFoundStatus(value)) setStatusFilter(value);
            }}
          >
            <option value="all">All statuses</option>
            {LOST_FOUND_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABEL[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
          Category
          <select
            className={field}
            aria-label="Category filter"
            data-bot="lost-found-category-filter"
            value={categoryFilter}
            onChange={(event) => {
              const value = event.target.value;
              if (value === 'all' || (LOST_FOUND_CATEGORIES as readonly string[]).includes(value)) {
                setCategoryFilter(value as CategoryFilter);
              }
            }}
          >
            <option value="all">All categories</option>
            {LOST_FOUND_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABEL[category]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-bot="lost-found-kpis">
        <Kpi label="Open / In Hold" value={summary.openInHold} bot="lost-found-kpi-open" />
        <Kpi label="Past 30-Day Hold" value={summary.pastHold} bot="lost-found-kpi-past" />
        <Kpi label="Awaiting Label" value={summary.awaitingLabel} bot="lost-found-kpi-awaiting" />
        <Kpi label="Returned / Closed" value={summary.returnedClosed} bot="lost-found-kpi-closed" />
      </div>
      <StatusChart summary={summary} />

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className={chipOn}
          data-bot="lost-found-download-csv"
          onClick={() => download('uml-lost-found.csv', 'text/csv;charset=utf-8', exportLostFoundCsv(log, query))}
        >
          <Download aria-hidden size={14} /> Download CSV
        </button>
        <button type="button" className={chipIdle} data-bot="lost-found-copy-brief" onClick={() => void copyBrief()}>
          <Copy aria-hidden size={14} /> Copy summary brief
        </button>
      </div>

      <form onSubmit={onAdd} data-bot="lost-found-form" className="mt-8 grid gap-3 md:grid-cols-2">
        <h3 className="font-display text-2xl md:col-span-2">Add found item</h3>
        <label className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
          House
          <select
            className={field}
            aria-label="House for the found item"
            data-bot="lost-found-form-house"
            value={draftHouse}
            onChange={(event) => {
              const next = event.target.value;
              if (!formHouses.includes(next as LostFoundHouseId)) return;
              const houseId = next as LostFoundHouseId;
              const zones = zonesForHouse(houseId, { hideLindon });
              setDraft((current) => ({
                ...current,
                house: houseId,
                zone: zones[0]?.id ?? '',
              }));
            }}
          >
            {formHouses.map((id) => (
              <option key={id} value={id}>
                {HOUSE_NAME[id]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
          Room zone
          <select
            className={field}
            aria-label="Room zone"
            data-bot="lost-found-zone"
            value={draftZone}
            onChange={(event) => setDraft((current) => ({ ...current, house: draftHouse, zone: event.target.value }))}
          >
            {draftZones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
          Category
          <select
            className={field}
            aria-label="Item category"
            data-bot="lost-found-form-category"
            value={draft.category}
            onChange={(event) => {
              const value = event.target.value;
              if (!(LOST_FOUND_CATEGORIES as readonly string[]).includes(value)) return;
              setDraft((current) => ({ ...current, category: value as LostFoundCategory }));
            }}
          >
            {LOST_FOUND_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABEL[category]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
          Found date
          <input
            className={field}
            type="date"
            required
            aria-label="Found date"
            data-bot="lost-found-found-date"
            value={draft.foundIso}
            onChange={(event) => setDraft((current) => ({ ...current, foundIso: event.target.value }))}
          />
        </label>
        <label className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)] md:col-span-2">
          Item label
          <input
            className={field}
            required
            autoComplete="off"
            aria-label="Item label"
            data-bot="lost-found-label"
            value={draft.label}
            onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))}
          />
        </label>
        <label className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
          Guest or stay label
          <input
            className={field}
            autoComplete="off"
            aria-label="Guest or stay label"
            data-bot="lost-found-guest"
            value={draft.guestLabel}
            onChange={(event) => setDraft((current) => ({ ...current, guestLabel: event.target.value }))}
          />
        </label>
        <label className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
          Optional note
          <textarea
            className={field}
            rows={2}
            autoComplete="off"
            aria-label="Optional note"
            data-bot="lost-found-note"
            value={draft.note}
            onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
          />
        </label>
        <div className="md:col-span-2">
          <button type="submit" className={chipOn} data-bot="lost-found-add">
            Log found item
          </button>
        </div>
      </form>

      <div className="mt-8 grid gap-3">
        {items.length === 0 ? (
          <p data-bot="lost-found-empty" className="text-sm text-[var(--uml-muted)]">
            Nothing is logged yet. The desk starts empty.
          </p>
        ) : (
          items.map((item) => (
            <ItemCard key={item.id} item={item} onStatus={onStatus} onNote={onNote} onCopy={(text) => void copyOutreach(text)} onRemove={onRemove} />
          ))
        )}
      </div>

      <label className="mt-8 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        Summary brief
        <textarea ref={briefRef} readOnly rows={8} className={field} data-bot="lost-found-brief" value={brief} />
      </label>
      <label className="mt-4 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        Guest outreach draft
        <textarea
          ref={outreachRef}
          readOnly
          rows={8}
          className={field}
          data-bot="lost-found-outreach"
          value={outreachText}
          placeholder="Copy a guest draft from an item card."
        />
      </label>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="lost-found-notice">
          {notice}
        </p>
      ) : null}
    </section>
  );
}
