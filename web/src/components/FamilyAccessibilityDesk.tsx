/**
 * Side 1 owner desk for guest accessibility, mobility aids, and family baby gear.
 *
 * Checkpoints stay uninspected until an owner records a pass or removes gear
 * from service. A partner session passes `hideLindon` and never sees that house.
 * Persists through saveFamilyDesk at uml-family-accessibility-v1.
 */
import * as React from 'react';
import { Copy, Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  CATEGORY_LABEL,
  FAMILY_CATEGORIES,
  FAMILY_CPSC_NOTICE,
  FAMILY_DUE_SOON_DAYS,
  FAMILY_INSPECTOR_LIMIT,
  FAMILY_LABEL_LIMIT,
  FAMILY_NOTE_LIMIT,
  FAMILY_RESULTS,
  FAMILY_STORAGE_KEY,
  HOUSE_CHIP,
  HOUSE_LABEL,
  RESULT_LABEL,
  addFamilyCheckpoint,
  categoriesForHouse,
  deleteFamilyCheckpoint,
  deleteFamilyLog,
  exportFamilyCsv,
  exportFamilyJson,
  familyDeskLead,
  familyRefusalMessage,
  formatFamilyBrief,
  listFamilyAlerts,
  listFamilyCheckpoints,
  listFamilyLogs,
  loadFamilyDesk,
  recordFamilyInspection,
  resetVisibleFamily,
  resolveFamilyToday,
  saveFamilyDesk,
  starterFamilyState,
  summarizeFamily,
  visibleFamilyHouses,
  type FamilyCategory,
  type FamilyHouseId,
  type FamilyInspectionDraft,
  type FamilyInspectionResult,
  type FamilyItemDraft,
  type FamilyState,
  type ListedFamilyCheckpoint,
  type ListedFamilyLog,
} from '../lib/family-accessibility-desk';

export type FamilyAccessibilityDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="family-accessibility-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="family-accessibility-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="family-accessibility-desk"] button,
[data-bot="family-accessibility-desk"] input,
[data-bot="family-accessibility-desk"] select,
[data-bot="family-accessibility-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="family-accessibility-desk"] *,
  [data-bot="family-accessibility-desk"] *::before,
  [data-bot="family-accessibility-desk"] *::after {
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

type HouseFilter = FamilyHouseId | 'all';
type CategoryFilter = FamilyCategory | 'all';

function readInitial(hideLindon: boolean): FamilyState {
  if (typeof window === 'undefined') return starterFamilyState({ hideLindon });
  try {
    return loadFamilyDesk(window.localStorage, { hideLindon });
  } catch {
    return starterFamilyState({ hideLindon });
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

function statusTone(status: ListedFamilyCheckpoint['status']): string {
  if (status === 'overdue' || status === 'removed_from_service') return 'var(--uml-gold)';
  if (status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'pass') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedFamilyCheckpoint): string {
  if (row.status === 'removed_from_service') return 'Removed from service';
  if (row.status === 'uninspected' || row.nextDueIso == null) return 'No inspection recorded';
  if (row.status === 'overdue') return `Overdue since ${row.nextDueIso}`;
  if (row.daysRemaining === 0) return `Due ${row.nextDueIso}`;
  return `Next due ${row.nextDueIso}`;
}

function CheckpointCard({
  row,
  today,
  onInspect,
  onDelete,
}: {
  row: ListedFamilyCheckpoint;
  today: string;
  onInspect: (draft: FamilyInspectionDraft) => void;
  onDelete: (id: string) => void;
}) {
  const [result, setResult] = React.useState<FamilyInspectionResult>('pass');
  const [date, setDate] = React.useState(today);
  const [inspector, setInspector] = React.useState('');
  const [notes, setNotes] = React.useState('');

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onInspect({
      checkpointId: row.id,
      result,
      checkedIso: date,
      inspector,
      notes,
    });
  }

  return (
    <article
      className={`rounded-2xl border bg-[var(--uml-bg)] p-4 ${row.status === 'pass' ? 'border-[var(--uml-line)]' : 'border-[var(--uml-gold)]'}`}
      data-bot={`family-accessibility-checkpoint-${row.id}`}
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
      <form className="mt-4" data-bot={`family-accessibility-inspect-${row.id}`} onSubmit={onSubmit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Inspection date
            <input
              type="date"
              className={field}
              data-bot={`family-accessibility-date-${row.id}`}
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Result
            <select
              className={field}
              data-bot={`family-accessibility-result-${row.id}`}
              value={result}
              onChange={(event) => setResult(event.target.value as FamilyInspectionResult)}
            >
              {FAMILY_RESULTS.map((id) => (
                <option key={id} value={id}>
                  {RESULT_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Inspector
            <input
              className={field}
              maxLength={FAMILY_INSPECTOR_LIMIT}
              data-bot={`family-accessibility-inspector-${row.id}`}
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
              maxLength={FAMILY_NOTE_LIMIT}
              data-bot={`family-accessibility-notes-${row.id}`}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
        </div>
        <button type="submit" className={`${chipOn} mt-3`} data-bot={`family-accessibility-save-${row.id}`}>
          Save inspection
        </button>
      </form>
      {row.custom ? (
        <button
          type="button"
          className={`${chipIdle} mt-3 inline-flex items-center gap-2`}
          data-bot={`family-accessibility-delete-item-${row.id}`}
          onClick={() => onDelete(row.id)}
        >
          <Trash2 size={14} aria-hidden />
          Delete item
        </button>
      ) : null}
    </article>
  );
}

function LogRow({ entry, onDelete }: { entry: ListedFamilyLog; onDelete: (id: string) => void }) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`family-accessibility-log-${entry.id}`}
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
        data-bot={`family-accessibility-delete-log-${entry.id}`}
        className={`${chipIdle} mt-3 inline-flex items-center gap-2`}
        onClick={() => onDelete(entry.id)}
      >
        <Trash2 size={14} aria-hidden />
        Delete log
      </button>
    </article>
  );
}

export function FamilyAccessibilityDesk({ hideLindon = false, todayIso }: FamilyAccessibilityDeskProps) {
  const today = React.useMemo(() => resolveFamilyToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<FamilyState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const [addHouse, setAddHouse] = React.useState<FamilyHouseId>('river');
  const [addCategory, setAddCategory] = React.useState<FamilyCategory>('baby_sleep_gear');
  const [addArea, setAddArea] = React.useState('');
  const [addLabel, setAddLabel] = React.useState('');
  const [addCadence, setAddCadence] = React.useState('');
  const [addNotes, setAddNotes] = React.useState('');
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleFamilyHouses(hideLindon);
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
  const summary = React.useMemo(() => summarizeFamily(state, auditQuery), [state, auditQuery]);
  const alerts = React.useMemo(() => listFamilyAlerts(state, auditQuery), [state, auditQuery]);
  const checkpoints = React.useMemo(() => listFamilyCheckpoints(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listFamilyLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatFamilyBrief(state, auditQuery), [state, auditQuery]);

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
    setAddCategory('baby_sleep_gear');
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveFamilyDesk(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onInspect(draft: FamilyInspectionDraft) {
    const result = recordFamilyInspection(state, draft, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(familyRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Inspection recorded.');
  }

  function onDeleteItem(id: string) {
    const result = deleteFamilyCheckpoint(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(familyRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Custom item removed.');
  }

  function onDeleteLog(id: string) {
    const result = deleteFamilyLog(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(familyRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Inspection log removed.');
  }

  function onReset() {
    setState(resetVisibleFamily(state, { hideLindon, todayIso: today }));
    setNotice('Visible checkpoints reset.');
  }

  function onAddHouse(next: FamilyHouseId) {
    setAddHouse(next);
    const allowed = categoriesForHouse(next);
    if (!allowed.includes(addCategory)) setAddCategory(allowed[0] ?? 'baby_sleep_gear');
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft: FamilyItemDraft = {
      house: addHouse,
      category: addCategory,
      area: addArea,
      label: addLabel,
      notes: addNotes,
      cadenceDays: addCadence.trim() === '' ? null : addCadence,
    };
    const result = addFamilyCheckpoint(state, draft, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(familyRefusalMessage(result.reason));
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
    download(
      `uml-family-accessibility-${today}.csv`,
      'text/csv;charset=utf-8',
      exportFamilyCsv(state, auditQuery),
    );
  }

  function exportJson() {
    download(
      `uml-family-accessibility-${today}.json`,
      'application/json;charset=utf-8',
      exportFamilyJson(state, auditQuery),
    );
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Turnover brief copied.');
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
      setNotice(fallback ? 'Turnover brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="family-accessibility-desk"
      data-storage-key={FAMILY_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="Family accessibility desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Accessibility, mobility aids, and baby gear</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{familyDeskLead(hideLindon)}</p>
      </header>
      <p
        className="mt-4 rounded-2xl border border-[var(--uml-gold)] bg-[var(--uml-bg)] px-4 py-3 text-sm leading-6"
        data-bot="family-accessibility-cpsc"
      >
        {FAMILY_CPSC_NOTICE}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3" data-bot="family-accessibility-kpis" aria-label="Accessibility summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="family-accessibility-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="family-accessibility-kpi-pass" data-count={summary.pass}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Pass</p>
          <p className="uml-num mt-1 text-3xl">{summary.pass}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="family-accessibility-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="family-accessibility-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="family-accessibility-kpi-uninspected" data-count={summary.uninspected}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Uninspected</p>
          <p className="uml-num mt-1 text-3xl">{summary.uninspected}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="family-accessibility-kpi-removed" data-count={summary.removed}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Removed</p>
          <p className="uml-num mt-1 text-3xl">{summary.removed}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {FAMILY_DUE_SOON_DAYS} days or fewer remain. Overdue means the last pass is older than the cadence. Uninspected means no pass has been recorded. Removed gear stays out of service until a later pass.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="family-accessibility-house-filters">
        <button
          type="button"
          data-bot="family-accessibility-house-all"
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
            data-bot={`family-accessibility-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="family-accessibility-category-filters">
        <button
          type="button"
          data-bot="family-accessibility-category-all"
          aria-pressed={category === 'all'}
          className={category === 'all' ? chipOn : chipIdle}
          onClick={() => setCategory('all')}
        >
          All categories
        </button>
        {FAMILY_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`family-accessibility-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="family-accessibility-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy brief'}
        </button>
        <button type="button" data-bot="family-accessibility-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="family-accessibility-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="family-accessibility-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="family-accessibility-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="family-accessibility-brief"
        aria-label="Turnover safety and family-gear brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="family-accessibility-alerts">
        <h3 className="font-display text-2xl">Open safety alerts</h3>
        {alerts.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No overdue, due-soon, or removed gear.</p> : null}
        {alerts.map((alert) => (
          <p key={alert.id} className="text-sm text-[var(--uml-muted)]" data-bot={`family-accessibility-alert-${alert.id}`} data-status={alert.status}>
            {alert.houseLabel} · {alert.categoryLabel} · {alert.statusLabel}
            {alert.nextDueIso ? ` · due ${alert.nextDueIso}` : ''}
          </p>
        ))}
      </section>

      <section className="mt-8 space-y-3" data-bot="family-accessibility-checkpoints">
        <h3 className="font-display text-2xl">Checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointCard key={row.id} row={row} today={today} onInspect={onInspect} onDelete={onDeleteItem} />
        ))}
      </section>

      <section className="mt-8" data-bot="family-accessibility-add">
        <h3 className="font-display text-2xl">Add a baby or mobility item</h3>
        <form className="mt-4" data-bot="family-accessibility-add-form" onSubmit={onAdd}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select
                className={field}
                data-bot="family-accessibility-add-house"
                value={addHouse}
                onChange={(event) => onAddHouse(event.target.value as FamilyHouseId)}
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
                data-bot="family-accessibility-add-category"
                value={addCategory}
                onChange={(event) => setAddCategory(event.target.value as FamilyCategory)}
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
                maxLength={120}
                data-bot="family-accessibility-add-area"
                value={addArea}
                autoComplete="off"
                onChange={(event) => setAddArea(event.target.value)}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Label
              <input
                className={field}
                maxLength={FAMILY_LABEL_LIMIT}
                data-bot="family-accessibility-add-label"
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
                data-bot="family-accessibility-add-cadence"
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
                maxLength={FAMILY_NOTE_LIMIT}
                data-bot="family-accessibility-add-notes"
                value={addNotes}
                onChange={(event) => setAddNotes(event.target.value)}
              />
            </label>
          </div>
          <button type="submit" className={`${chipOn} mt-3 inline-flex items-center gap-2`} data-bot="family-accessibility-add-save">
            <Plus size={14} aria-hidden />
            Add item
          </button>
        </form>
      </section>

      <section className="mt-8" data-bot="family-accessibility-logs">
        <h3 className="font-display text-2xl">Inspection log</h3>
        <div className="mt-3 space-y-3">
          {logs.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">Inspection log is empty.</p> : null}
          {logs.map((entry) => (
            <LogRow key={entry.id} entry={entry} onDelete={onDeleteLog} />
          ))}
        </div>
      </section>
    </section>
  );
}
