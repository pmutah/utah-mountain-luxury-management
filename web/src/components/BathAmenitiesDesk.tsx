/**
 * Side 1 owner desk for bathroom dispensers, tissue par, hair-dryer GFCI,
 * soak-station hooks, and fragrance-free backups.
 *
 * Checkpoints stay unverified until an owner logs a ready check or a restock.
 * A partner session passes `hideLindon` and never sees that house.
 * Persists through saveBathAmenitiesDesk at uml-bath-amenities-v1.
 */
import * as React from 'react';
import { Copy, Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  BATH_AREA_LIMIT,
  BATH_CATEGORIES,
  BATH_DUE_SOON_DAYS,
  BATH_GFCI_NOTICE,
  BATH_INSPECTOR_LIMIT,
  BATH_LABEL_LIMIT,
  BATH_MARKS,
  BATH_NOTE_LIMIT,
  BATH_STORAGE_KEY,
  CATEGORY_LABEL,
  HOUSE_CHIP,
  HOUSE_LABEL,
  MARK_LABEL,
  addBathCheckpoint,
  bathDeskLead,
  bathRefusalMessage,
  categoriesForHouse,
  deleteBathCheckpoint,
  deleteBathLog,
  exportBathCsv,
  exportBathJson,
  formatBathBrief,
  listBathAlerts,
  listBathCheckpoints,
  listBathLogs,
  loadBathAmenitiesDesk,
  recordBathCheck,
  resetVisibleBath,
  resolveBathToday,
  saveBathAmenitiesDesk,
  starterBathState,
  summarizeBath,
  visibleBathHouses,
  type BathCategory,
  type BathCheckDraft,
  type BathHouseId,
  type BathItemDraft,
  type BathMark,
  type BathState,
  type ListedBathCheckpoint,
  type ListedBathLog,
} from '../lib/bath-amenities-desk';

export type BathAmenitiesDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="bath-amenities-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="bath-amenities-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="bath-amenities-desk"] button,
[data-bot="bath-amenities-desk"] input,
[data-bot="bath-amenities-desk"] select,
[data-bot="bath-amenities-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="bath-amenities-desk"] *,
  [data-bot="bath-amenities-desk"] *::before,
  [data-bot="bath-amenities-desk"] *::after {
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

type HouseFilter = BathHouseId | 'all';
type CategoryFilter = BathCategory | 'all';

function readInitial(hideLindon: boolean): BathState {
  if (typeof window === 'undefined') return starterBathState({ hideLindon });
  try {
    return loadBathAmenitiesDesk(window.localStorage, { hideLindon });
  } catch {
    return starterBathState({ hideLindon });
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

function statusTone(status: ListedBathCheckpoint['status']): string {
  if (status === 'overdue' || status === 'needs_restock') return 'var(--uml-gold)';
  if (status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'ready') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedBathCheckpoint): string {
  if (row.status === 'needs_restock') return 'Needs restock';
  if (row.status === 'unverified' || row.nextDueIso == null) return 'No check recorded';
  if (row.status === 'overdue') return `Overdue since ${row.nextDueIso}`;
  if (row.daysRemaining === 0) return `Due ${row.nextDueIso}`;
  return `Next due ${row.nextDueIso}`;
}

function CheckpointCard({
  row,
  today,
  onCheck,
  onDelete,
}: {
  row: ListedBathCheckpoint;
  today: string;
  onCheck: (draft: BathCheckDraft) => void;
  onDelete: (id: string) => void;
}) {
  const [mark, setMark] = React.useState<BathMark>('ready');
  const [date, setDate] = React.useState(today);
  const [inspector, setInspector] = React.useState('');
  const [notes, setNotes] = React.useState('');

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onCheck({
      checkpointId: row.id,
      result: mark,
      checkedIso: date,
      inspector,
      notes,
    });
  }

  return (
    <article
      className={`rounded-2xl border bg-[var(--uml-bg)] p-4 ${row.status === 'ready' ? 'border-[var(--uml-line)]' : 'border-[var(--uml-gold)]'}`}
      data-bot={`bath-amenities-checkpoint-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-status={row.status}
      data-custom={row.custom ? 'yes' : 'no'}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{HOUSE_LABEL[row.house]}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.area}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(row.status) }}>
          {row.statusLabel}
        </p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{row.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {row.cadenceDays} days · {timingLine(row)}
      </p>
      {row.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{row.notes}</p> : null}
      <form className="mt-4" data-bot={`bath-amenities-check-${row.id}`} onSubmit={onSubmit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Check date
            <input
              type="date"
              className={field}
              data-bot={`bath-amenities-date-${row.id}`}
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Result
            <select
              className={field}
              data-bot={`bath-amenities-result-${row.id}`}
              value={mark}
              onChange={(event) => setMark(event.target.value as BathMark)}
            >
              {BATH_MARKS.map((id) => (
                <option key={id} value={id}>
                  {MARK_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Inspector
            <input
              className={field}
              maxLength={BATH_INSPECTOR_LIMIT}
              data-bot={`bath-amenities-inspector-${row.id}`}
              value={inspector}
              autoComplete="off"
              onChange={(event) => setInspector(event.target.value)}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
            Notes
            <textarea
              className={field}
              rows={2}
              maxLength={BATH_NOTE_LIMIT}
              data-bot={`bath-amenities-notes-${row.id}`}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
        </div>
        <button type="submit" className={`${chipOn} mt-3`} data-bot={`bath-amenities-save-${row.id}`}>
          Save check
        </button>
      </form>
      {row.custom ? (
        <button
          type="button"
          className={`${chipIdle} mt-3 inline-flex items-center gap-2`}
          data-bot={`bath-amenities-delete-item-${row.id}`}
          onClick={() => onDelete(row.id)}
        >
          <Trash2 size={14} aria-hidden />
          Delete item
        </button>
      ) : null}
    </article>
  );
}

function LogRow({ entry, onDelete }: { entry: ListedBathLog; onDelete: (id: string) => void }) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`bath-amenities-log-${entry.id}`}
      data-house={entry.house}
      data-result={entry.result}
    >
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {entry.houseLabel} · {entry.resultLabel} · {entry.categoryLabel} · {entry.checkedIso}
      </p>
      {entry.inspector ? <p className="mt-2 text-sm text-[var(--uml-muted)]">Inspector: {entry.inspector}</p> : null}
      {entry.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{entry.notes}</p> : null}
      <button
        type="button"
        data-bot={`bath-amenities-delete-log-${entry.id}`}
        className={`${chipIdle} mt-3 inline-flex items-center gap-2`}
        onClick={() => onDelete(entry.id)}
      >
        <Trash2 size={14} aria-hidden />
        Delete log
      </button>
    </article>
  );
}

export function BathAmenitiesDesk({ hideLindon = false, todayIso }: BathAmenitiesDeskProps) {
  const today = React.useMemo(() => resolveBathToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<BathState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const [addHouse, setAddHouse] = React.useState<BathHouseId>('river');
  const [addCategory, setAddCategory] = React.useState<BathCategory>('bulk_dispensers_soap');
  const [addArea, setAddArea] = React.useState('');
  const [addLabel, setAddLabel] = React.useState('');
  const [addCadence, setAddCadence] = React.useState('');
  const [addNotes, setAddNotes] = React.useState('');
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleBathHouses(hideLindon);
  const addHouses = houses;
  const addCategories = categoriesForHouse(addHouse);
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
  const summary = React.useMemo(() => summarizeBath(state, auditQuery), [state, auditQuery]);
  const alerts = React.useMemo(() => listBathAlerts(state, auditQuery), [state, auditQuery]);
  const checkpoints = React.useMemo(() => listBathCheckpoints(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listBathLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatBathBrief(state, auditQuery), [state, auditQuery]);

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
    setCategory('all');
    setAddHouse('river');
    setAddCategory('bulk_dispensers_soap');
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveBathAmenitiesDesk(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onCheck(draft: BathCheckDraft) {
    const result = recordBathCheck(state, draft, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(bathRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Check recorded.');
  }

  function onDeleteItem(id: string) {
    const result = deleteBathCheckpoint(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(bathRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Custom item removed.');
  }

  function onDeleteLog(id: string) {
    const result = deleteBathLog(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(bathRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Sanitize log removed.');
  }

  function onReset() {
    setState(resetVisibleBath(state, { hideLindon, todayIso: today }));
    setNotice('Visible checkpoints reset.');
  }

  function onAddHouse(next: BathHouseId) {
    setAddHouse(next);
    const allowed = categoriesForHouse(next);
    if (!allowed.includes(addCategory)) setAddCategory(allowed[0] ?? 'bulk_dispensers_soap');
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft: BathItemDraft = {
      house: addHouse,
      category: addCategory,
      area: addArea,
      label: addLabel,
      notes: addNotes,
      cadenceDays: addCadence.trim() === '' ? null : addCadence,
    };
    const result = addBathCheckpoint(state, draft, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(bathRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setAddArea('');
    setAddLabel('');
    setAddCadence('');
    setAddNotes('');
    setNotice('Custom item added.');
  }

  function exportCsv() {
    download(`uml-bath-amenities-${today}.csv`, 'text/csv;charset=utf-8', exportBathCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-bath-amenities-${today}.json`, 'application/json;charset=utf-8', exportBathJson(state, auditQuery));
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Audit brief copied.');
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
      setNotice(fallback ? 'Audit brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="bath-amenities-desk"
      data-storage-key={BATH_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="Bath amenities desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Bathroom amenities and dispenser audit</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{bathDeskLead(hideLindon)}</p>
      </header>
      <p
        className="mt-4 rounded-2xl border border-[var(--uml-gold)] bg-[var(--uml-bg)] px-4 py-3 text-sm leading-6"
        data-bot="bath-amenities-gfci"
      >
        {BATH_GFCI_NOTICE}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3" data-bot="bath-amenities-kpis" aria-label="Bath amenities summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="bath-amenities-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="bath-amenities-kpi-ready" data-count={summary.ready}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Ready</p>
          <p className="uml-num mt-1 text-3xl">{summary.ready}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="bath-amenities-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="bath-amenities-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="bath-amenities-kpi-unverified" data-count={summary.unverified}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unverified</p>
          <p className="uml-num mt-1 text-3xl">{summary.unverified}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="bath-amenities-kpi-needs-restock" data-count={summary.needsRestock}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Needs restock</p>
          <p className="uml-num mt-1 text-3xl">{summary.needsRestock}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {BATH_DUE_SOON_DAYS} days or fewer remain. Overdue means the last ready check is older than the cadence. Unverified means no check has been recorded. Needs restock stays open until a later ready check.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="bath-amenities-house-filters">
        <button
          type="button"
          data-bot="bath-amenities-house-all"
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
            data-bot={`bath-amenities-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="bath-amenities-category-filters">
        <button
          type="button"
          data-bot="bath-amenities-category-all"
          aria-pressed={category === 'all'}
          className={category === 'all' ? chipOn : chipIdle}
          onClick={() => setCategory('all')}
        >
          All categories
        </button>
        {BATH_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`bath-amenities-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="bath-amenities-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy brief'}
        </button>
        <button type="button" data-bot="bath-amenities-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="bath-amenities-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="bath-amenities-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="bath-amenities-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="bath-amenities-brief"
        aria-label="Bath amenities and dispenser audit brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="bath-amenities-alerts">
        <h3 className="font-display text-2xl">Open dispenser and safety alerts</h3>
        {alerts.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No overdue, due-soon, or restock alerts.</p> : null}
        {alerts.map((alert) => (
          <p key={alert.id} className="text-sm text-[var(--uml-muted)]" data-bot={`bath-amenities-alert-${alert.id}`} data-status={alert.status}>
            {alert.houseLabel} · {alert.categoryLabel} · {alert.statusLabel}
            {alert.nextDueIso ? ` · due ${alert.nextDueIso}` : ''}
          </p>
        ))}
      </section>

      <section className="mt-8 space-y-3" data-bot="bath-amenities-checkpoints">
        <h3 className="font-display text-2xl">Checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointCard key={row.id} row={row} today={today} onCheck={onCheck} onDelete={onDeleteItem} />
        ))}
      </section>

      <section className="mt-8" data-bot="bath-amenities-add">
        <h3 className="font-display text-2xl">Add a bath checkpoint</h3>
        <form className="mt-4" data-bot="bath-amenities-add-form" onSubmit={onAdd}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select
                className={field}
                data-bot="bath-amenities-add-house"
                value={addHouse}
                onChange={(event) => onAddHouse(event.target.value as BathHouseId)}
              >
                {addHouses.map((id) => (
                  <option key={id} value={id}>
                    {HOUSE_CHIP[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Category
              <select
                className={field}
                data-bot="bath-amenities-add-category"
                value={addCategory}
                onChange={(event) => setAddCategory(event.target.value as BathCategory)}
              >
                {addCategories.map((id) => (
                  <option key={id} value={id}>
                    {CATEGORY_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Area
              <input
                className={field}
                maxLength={BATH_AREA_LIMIT}
                data-bot="bath-amenities-add-area"
                value={addArea}
                autoComplete="off"
                onChange={(event) => setAddArea(event.target.value)}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Label
              <input
                className={field}
                maxLength={BATH_LABEL_LIMIT}
                data-bot="bath-amenities-add-label"
                value={addLabel}
                autoComplete="off"
                onChange={(event) => setAddLabel(event.target.value)}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Cadence days
              <input
                className={field}
                inputMode="numeric"
                data-bot="bath-amenities-add-cadence"
                value={addCadence}
                autoComplete="off"
                onChange={(event) => setAddCadence(event.target.value)}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Notes
              <textarea
                className={field}
                rows={2}
                maxLength={BATH_NOTE_LIMIT}
                data-bot="bath-amenities-add-notes"
                value={addNotes}
                onChange={(event) => setAddNotes(event.target.value)}
              />
            </label>
          </div>
          <button type="submit" className={`${chipOn} mt-3 inline-flex items-center gap-2`} data-bot="bath-amenities-add-save">
            <Plus size={14} aria-hidden />
            Add item
          </button>
        </form>
      </section>

      <section className="mt-8" data-bot="bath-amenities-logs">
        <h3 className="font-display text-2xl">Sanitize and refill log</h3>
        <div className="mt-3 space-y-3">
          {logs.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">Sanitize and refill log is empty.</p> : null}
          {logs.map((entry) => (
            <LogRow key={entry.id} entry={entry} onDelete={onDeleteLog} />
          ))}
        </div>
      </section>
    </section>
  );
}
