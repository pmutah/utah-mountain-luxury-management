/**
 * Side 1 owner desk for EV chargers, garage doors, and parking pads.
 *
 * River, Ranch, and the residential house each keep their own checkpoints.
 * Check dates stay blank until an owner records one. A partner session passes
 * `hideLindon` and never sees the residential house, its logs, or its exports.
 * Persists through saveEvParking at uml-ev-parking-desk-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABEL,
  EV_CATEGORIES,
  EV_DUE_SOON_DAYS,
  EV_LOG_KINDS,
  EV_PARKING_STORAGE_KEY,
  HOUSE_AREA,
  HOUSE_CHIP,
  HOUSE_LABEL,
  KIND_LABEL,
  addEvLog,
  categoryAllowedOnHouse,
  deleteEvLog,
  evDeskLead,
  evRefusalMessage,
  exportEvCsv,
  exportEvJson,
  formatEvBriefText,
  listEvCheckpoints,
  listEvLogs,
  loadEvParking,
  markEvChecked,
  resetVisibleEv,
  resolveEvToday,
  saveEvParking,
  starterEvState,
  summarizeEv,
  updateEvCheckpoint,
  visibleEvHouses,
  type EvCategory,
  type EvHouseId,
  type EvLogDraft,
  type EvLogKind,
  type EvState,
  type EvStatus,
  type ListedEvCheckpoint,
  type ListedEvLog,
} from '../lib/ev-parking-desk';

export type EvParkingDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="ev-parking-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="ev-parking-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="ev-parking-desk"] button,
[data-bot="ev-parking-desk"] input,
[data-bot="ev-parking-desk"] select,
[data-bot="ev-parking-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="ev-parking-desk"] *,
  [data-bot="ev-parking-desk"] *::before,
  [data-bot="ev-parking-desk"] *::after {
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

type HouseFilter = EvHouseId | 'all';
type CategoryFilter = EvCategory | 'all';

type Draft = {
  house: EvHouseId;
  category: EvCategory;
  kind: EvLogKind;
  checkpointId: string;
  checkedIso: string;
  notes: string;
  vendor: string;
  updateCheckpoint: boolean;
};

function categoriesFor(house: EvHouseId): EvCategory[] {
  return EV_CATEGORIES.filter((category) => categoryAllowedOnHouse(house, category));
}

function blankDraft(hideLindon: boolean, today: string): Draft {
  const house = visibleEvHouses(hideLindon)[0] ?? 'river';
  return {
    house,
    category: house === 'river' ? 'ev_charger' : 'garage_door',
    kind: 'inspection',
    checkpointId: '',
    checkedIso: today,
    notes: '',
    vendor: '',
    updateCheckpoint: true,
  };
}

function readInitial(hideLindon: boolean): EvState {
  if (typeof window === 'undefined') return starterEvState({ hideLindon });
  try {
    return loadEvParking(window.localStorage, { hideLindon });
  } catch {
    return starterEvState({ hideLindon });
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

function statusTone(status: EvStatus): string {
  if (status === 'overdue' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'current') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedEvCheckpoint): string {
  if (row.status === 'unlogged' || row.nextDueIso == null) return 'No check date recorded';
  if (row.status === 'overdue') return `Overdue by ${Math.abs(row.daysRemaining ?? 0)} days · next due ${row.nextDueIso}`;
  if (row.daysRemaining === 0) return `Due today · next due ${row.nextDueIso}`;
  return `${row.daysRemaining} days left · next due ${row.nextDueIso}`;
}

function CheckpointRow({ row, onMark, onDate }: { row: ListedEvCheckpoint; onMark: (id: string) => void; onDate: (id: string, value: string) => void }) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`ev-checkpoint-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-status={row.status}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.houseLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.zone}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(row.status) }}>
          {row.statusLabel}
        </p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{row.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {row.cadenceDays} days · {timingLine(row)}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[12rem_auto] sm:items-end">
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Last checked
          <input
            type="date"
            className={field}
            data-bot={`ev-date-${row.id}`}
            value={row.lastCheckedIso ?? ''}
            onChange={(event) => onDate(row.id, event.target.value)}
          />
        </label>
        <button type="button" data-bot={`ev-mark-${row.id}`} className={chipOn} onClick={() => onMark(row.id)}>
          Mark checked
        </button>
      </div>
    </article>
  );
}

function LogRow({ log, onDelete }: { log: ListedEvLog; onDelete: (id: string) => void }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`ev-log-${log.id}`} data-house={log.house} data-category={log.category}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.categoryLabel} · {log.kindLabel} · {log.checkedIso ?? 'date not recorded'}
      </p>
      {log.checkpointLabel ? <h3 className="mt-2 text-lg">{log.checkpointLabel}</h3> : null}
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
      {log.vendor ? <p className="mt-2 text-sm text-[var(--uml-muted)]">Vendor: {log.vendor}</p> : null}
      <button type="button" data-bot={`ev-log-delete-${log.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(log.id)}>
        Delete log
      </button>
    </article>
  );
}

export function EvParkingDesk({ hideLindon = false, todayIso }: EvParkingDeskProps) {
  const today = React.useMemo(() => resolveEvToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<EvState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon, today));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleEvHouses(hideLindon);
  const draftCategories = categoriesFor(draft.house);
  const screenQuery = React.useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      house: activeHouse,
      category,
    }),
    [hideLindon, today, activeHouse, category],
  );
  const auditQuery = React.useMemo(() => ({ hideLindon, todayIso: today }), [hideLindon, today]);
  const summary = React.useMemo(() => summarizeEv(state, screenQuery), [state, screenQuery]);
  const checkpoints = React.useMemo(() => listEvCheckpoints(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listEvLogs(state, screenQuery), [state, screenQuery]);
  const choices = React.useMemo(
    () => listEvCheckpoints(state, { hideLindon, todayIso: today, house: draft.house, category: draft.category }),
    [state, hideLindon, today, draft.house, draft.category],
  );
  const checkpointId = choices.some((row) => row.id === draft.checkpointId) ? draft.checkpointId : '';
  const brief = React.useMemo(() => formatEvBriefText(state, auditQuery), [state, auditQuery]);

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
    const nextToday = resolveEvToday(todayIso);
    setState(readInitial(hideLindon));
    setHouse('all');
    setCategory('all');
    setDraft(blankDraft(hideLindon, nextToday));
    setNotice('');
  }, [hideLindon, todayIso]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveEvParking(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onMark(id: string) {
    const result = markEvChecked(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(evRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Marked checked.');
  }

  function onDate(id: string, value: string) {
    const result = updateEvCheckpoint(state, id, { lastCheckedIso: value }, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(evRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
  }

  function onDelete(id: string) {
    const result = deleteEvLog(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(evRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Inspection log removed.');
  }

  function onHouseChange(value: string) {
    const next = houses.find((id) => id === value);
    if (!next) return;
    const nextCategory = categoryAllowedOnHouse(next, draft.category) ? draft.category : 'garage_door';
    setDraft({ ...draft, house: next, category: nextCategory, checkpointId: '' });
  }

  function onCategoryChange(value: string) {
    const next = draftCategories.find((id) => id === value);
    if (!next) return;
    setDraft({ ...draft, category: next, checkpointId: '' });
  }

  function onKindChange(value: string) {
    const next = EV_LOG_KINDS.find((id) => id === value);
    if (!next) return;
    setDraft({ ...draft, kind: next });
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: EvLogDraft = {
      house: draft.house,
      category: draft.category,
      kind: draft.kind,
      checkpointId: checkpointId || null,
      checkedIso: draft.checkedIso,
      notes: draft.notes,
      vendor: draft.vendor,
      updateCheckpoint: draft.updateCheckpoint,
    };
    const result = addEvLog(state, payload, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(evRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setDraft({ ...blankDraft(hideLindon, today), house: draft.house, category: draft.category, kind: draft.kind });
    setNotice('Inspection log added.');
  }

  function onReset() {
    setState(resetVisibleEv(state, { hideLindon, todayIso: today }));
    setNotice('Visible checkpoints reset.');
  }

  function exportCsv() {
    download(`uml-ev-parking-desk-${today}.csv`, 'text/csv;charset=utf-8', exportEvCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-ev-parking-desk-${today}.json`, 'application/json;charset=utf-8', exportEvJson(state, auditQuery));
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Readiness brief copied.');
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
      setNotice(fallback ? 'Readiness brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="ev-parking-desk"
      data-storage-key={EV_PARKING_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="EV charger, garage door, and parking readiness"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">EV charger, garage door, and parking readiness</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{evDeskLead(hideLindon)}</p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">
          Photo-eye checks confirm the door reverses when the sensor beam is broken. If the door does not reverse, leave it open and schedule a garage technician.
        </p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5" data-bot="ev-kpis" aria-label="Readiness summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="ev-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Total Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="ev-kpi-current" data-count={summary.current}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Current</p>
          <p className="uml-num mt-1 text-3xl">{summary.current}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="ev-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due Soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="ev-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="ev-kpi-unlogged" data-count={summary.unlogged}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unlogged</p>
          <p className="uml-num mt-1 text-3xl">{summary.unlogged}</p>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3" data-bot="ev-house-kpis">
        {summary.houses.map((row) => (
          <div
            key={row.house}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
            data-bot={`ev-house-kpi-${row.house}`}
            data-house={row.house}
            data-count={row.total}
            data-unlogged={row.unlogged}
            data-overdue={row.overdue}
            data-current={row.current}
            data-due-soon={row.dueSoon}
          >
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.houseLabel}</p>
            <p className="mt-1 text-sm text-[var(--uml-ink)]">
              {row.unlogged} unlogged · {row.overdue} overdue · {row.dueSoon} due soon · {row.current} current
            </p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {EV_DUE_SOON_DAYS} days or fewer remain. Overdue means the last check is older than the cadence. Unlogged means no check date has been recorded.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="ev-house-filters">
        <button type="button" data-bot="ev-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`ev-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="ev-category-filters">
        <button type="button" data-bot="ev-category-all" aria-pressed={category === 'all'} className={category === 'all' ? chipOn : chipIdle} onClick={() => setCategory('all')}>
          All categories
        </button>
        {EV_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`ev-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        {houses.map((id) => (
          <p key={id} className="text-sm text-[var(--uml-muted)]" data-bot={`ev-area-${id}`}>
            {HOUSE_AREA[id]}
          </p>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="ev-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy brief'}
        </button>
        <button type="button" data-bot="ev-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="ev-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="ev-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="ev-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="ev-brief"
        aria-label="EV charger, garage door, and parking readiness brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="ev-checkpoints">
        <h3 className="font-display text-2xl">Readiness checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointRow key={row.id} row={row} onMark={onMark} onDate={onDate} />
        ))}
      </section>

      <section className="mt-8" data-bot="ev-logs">
        <h3 className="font-display text-2xl">Inspection and service log</h3>
        <div className="mt-3 space-y-3">
          {logs.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No inspection logs yet.</p> : null}
          {logs.map((log) => (
            <LogRow key={log.id} log={log} onDelete={onDelete} />
          ))}
        </div>
        <form className="mt-4 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="ev-add-log" onSubmit={onAdd}>
          <h3 className="font-display text-2xl">Add inspection or repair</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select className={field} data-bot="ev-log-house" value={draft.house} onChange={(event) => onHouseChange(event.target.value)}>
                {houses.map((id) => (
                  <option key={id} value={id}>
                    {HOUSE_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Category
              <select className={field} data-bot="ev-log-category" value={draft.category} onChange={(event) => onCategoryChange(event.target.value)}>
                {draftCategories.map((id) => (
                  <option key={id} value={id}>
                    {CATEGORY_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Kind
              <select className={field} data-bot="ev-log-kind" value={draft.kind} onChange={(event) => onKindChange(event.target.value)}>
                {EV_LOG_KINDS.map((id) => (
                  <option key={id} value={id}>
                    {KIND_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Checkpoint
              <select
                className={field}
                data-bot="ev-log-checkpoint"
                value={checkpointId}
                onChange={(event) => setDraft({ ...draft, checkpointId: event.target.value })}
              >
                <option value="">None</option>
                {choices.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.zone}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Date
              <input
                type="date"
                className={field}
                data-bot="ev-log-date"
                value={draft.checkedIso}
                onChange={(event) => setDraft({ ...draft, checkedIso: event.target.value })}
              />
            </label>
            <label className="flex items-end gap-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              <input
                type="checkbox"
                className="mb-2"
                data-bot="ev-log-update-checkpoint"
                checked={draft.updateCheckpoint}
                onChange={(event) => setDraft({ ...draft, updateCheckpoint: event.target.checked })}
              />
              Update checkpoint date
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Notes
              <input
                type="text"
                className={field}
                data-bot="ev-log-notes"
                value={draft.notes}
                placeholder="Optional"
                onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Vendor
              <input
                type="text"
                className={field}
                data-bot="ev-log-vendor"
                value={draft.vendor}
                placeholder="Optional"
                onChange={(event) => setDraft({ ...draft, vendor: event.target.value })}
              />
            </label>
          </div>
          <button type="submit" data-bot="ev-log-save" className={`${chipOn} mt-4`}>
            Add log
          </button>
        </form>
      </section>
    </section>
  );
}
