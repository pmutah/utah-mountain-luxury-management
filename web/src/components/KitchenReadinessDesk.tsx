/**
 * Side 1 owner desk for kitchen appliances, cookware, small electrics, and outdoor grills.
 *
 * River, Ranch, and Lindon each keep their own kitchen checkpoints. Check dates
 * stay blank until an owner records one. A partner session passes `hideLindon`
 * and never sees Lindon checkpoints, logs, or exports. Persists through
 * saveKitchenReadiness at uml-kitchen-readiness-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABEL,
  CONDITION_LABEL,
  HOUSE_CHIP,
  HOUSE_LABEL,
  KIND_LABEL,
  KITCHEN_CATEGORIES,
  KITCHEN_CONDITIONS,
  KITCHEN_DUE_SOON_DAYS,
  KITCHEN_LOG_KINDS,
  KITCHEN_STORAGE_KEY,
  deleteKitchenLog,
  exportKitchenCsv,
  exportKitchenJson,
  formatKitchenBriefText,
  kitchenDeskLead,
  kitchenRefusalMessage,
  listKitchenCheckpoints,
  listKitchenLogs,
  loadKitchenReadiness,
  recordKitchenService,
  resetVisibleKitchen,
  resolveKitchenToday,
  saveKitchenReadiness,
  starterKitchenState,
  summarizeKitchen,
  updateKitchenCheckpoint,
  visibleKitchenHouses,
  type KitchenCategory,
  type KitchenCondition,
  type KitchenHouseId,
  type KitchenLogDraft,
  type KitchenLogKind,
  type KitchenState,
  type KitchenStatus,
  type ListedKitchenCheckpoint,
  type ListedKitchenLog,
} from '../lib/kitchen-readiness';

export type KitchenReadinessDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="kitchen-readiness-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="kitchen-readiness-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="kitchen-readiness-desk"] button,
[data-bot="kitchen-readiness-desk"] input,
[data-bot="kitchen-readiness-desk"] select,
[data-bot="kitchen-readiness-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="kitchen-readiness-desk"] *,
  [data-bot="kitchen-readiness-desk"] *::before,
  [data-bot="kitchen-readiness-desk"] *::after {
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

type HouseFilter = KitchenHouseId | 'all';
type CategoryFilter = KitchenCategory | 'all';

type Draft = {
  house: KitchenHouseId;
  category: KitchenCategory;
  kind: KitchenLogKind;
  condition: KitchenCondition;
  checkpointId: string;
  label: string;
  notes: string;
  loggedIso: string;
};

function blankDraft(hideLindon: boolean, today: string): Draft {
  return {
    house: visibleKitchenHouses(hideLindon)[0] ?? 'river',
    category: 'major_appliance',
    kind: 'check',
    condition: 'ready',
    checkpointId: '',
    label: '',
    notes: '',
    loggedIso: today,
  };
}

function readInitial(hideLindon: boolean): KitchenState {
  if (typeof window === 'undefined') return starterKitchenState({ hideLindon });
  try {
    return loadKitchenReadiness(window.localStorage, { hideLindon });
  } catch {
    return starterKitchenState({ hideLindon });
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

function statusTone(status: KitchenStatus): string {
  if (status === 'overdue' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'current') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedKitchenCheckpoint): string {
  if (row.status === 'unlogged' || row.daysRemaining == null) return 'No check date recorded';
  if (row.status === 'overdue') return `Overdue by ${Math.abs(row.daysRemaining)} days`;
  if (row.daysRemaining === 0) return 'Due today';
  return `${row.daysRemaining} days left in the cadence`;
}

function CheckpointRow({
  row,
  onCheck,
  onDate,
  onCondition,
  onNotes,
}: {
  row: ListedKitchenCheckpoint;
  onCheck: (row: ListedKitchenCheckpoint) => void;
  onDate: (id: string, value: string) => void;
  onCondition: (id: string, value: string) => void;
  onNotes: (id: string, value: string) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`kitchen-checkpoint-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-status={row.status}
      data-condition={row.condition}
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
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Last checked
          <input
            type="date"
            className={field}
            data-bot={`kitchen-date-${row.id}`}
            value={row.lastCheckedIso ?? ''}
            onChange={(event) => onDate(row.id, event.target.value)}
          />
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Condition
          <select
            className={field}
            data-bot={`kitchen-condition-${row.id}`}
            value={row.condition}
            onChange={(event) => onCondition(row.id, event.target.value)}
          >
            {KITCHEN_CONDITIONS.map((id) => (
              <option key={id} value={id}>
                {CONDITION_LABEL[id]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Notes
          <input
            type="text"
            className={field}
            data-bot={`kitchen-notes-${row.id}`}
            value={row.notes}
            placeholder="What was found"
            onChange={(event) => onNotes(row.id, event.target.value)}
          />
        </label>
      </div>
      <div className="mt-4">
        <button type="button" data-bot={`kitchen-check-${row.id}`} className={chipOn} onClick={() => onCheck(row)}>
          Log check today
        </button>
      </div>
    </article>
  );
}

function LogRow({ log, onDelete }: { log: ListedKitchenLog; onDelete: (id: string) => void }) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] p-4"
      data-bot={`kitchen-log-${log.id}`}
      data-house={log.house}
      data-kind={log.kind}
      data-condition={log.condition}
    >
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.kindLabel} · {log.conditionLabel} · {log.loggedIso ?? 'date not recorded'}
      </p>
      <h3 className="mt-2 text-lg">{log.label}</h3>
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
      <button type="button" data-bot={`kitchen-log-delete-${log.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(log.id)}>
        Delete log
      </button>
    </article>
  );
}

export function KitchenReadinessDesk({ hideLindon = false, todayIso }: KitchenReadinessDeskProps) {
  const today = React.useMemo(() => resolveKitchenToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<KitchenState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon, today));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleKitchenHouses(hideLindon);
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
  const summary = React.useMemo(() => summarizeKitchen(state, screenQuery), [state, screenQuery]);
  const checkpoints = React.useMemo(() => listKitchenCheckpoints(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listKitchenLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatKitchenBriefText(state, auditQuery), [state, auditQuery]);
  const linkChoices = checkpoints.filter((row) => row.house === draft.house && row.category === draft.category);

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
    const nextToday = resolveKitchenToday(todayIso);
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
    saveKitchenReadiness(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onCheck(row: ListedKitchenCheckpoint) {
    const result = recordKitchenService(
      state,
      {
        house: row.house,
        category: row.category,
        kind: 'check',
        checkpointId: row.id,
        label: `Checked: ${row.label}`,
        loggedIso: today,
        condition: row.condition === 'needs_action' ? 'needs_action' : 'ready',
        notes: '',
      },
      { hideLindon, todayIso: today },
    );
    if (!result.ok) {
      setNotice(kitchenRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Check logged today.');
  }

  function onDate(id: string, value: string) {
    const result = updateKitchenCheckpoint(state, id, { lastCheckedIso: value }, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(kitchenRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
  }

  function onCondition(id: string, value: string) {
    const result = updateKitchenCheckpoint(state, id, { condition: value }, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(kitchenRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
  }

  function onNotes(id: string, value: string) {
    const result = updateKitchenCheckpoint(state, id, { notes: value }, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(kitchenRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
  }

  function onDelete(id: string) {
    const result = deleteKitchenLog(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(kitchenRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Service log removed.');
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: KitchenLogDraft = {
      house: draft.house,
      category: draft.category,
      kind: draft.kind,
      condition: draft.condition,
      checkpointId: draft.checkpointId || null,
      label: draft.label,
      notes: draft.notes,
      loggedIso: draft.loggedIso,
    };
    const result = recordKitchenService(state, payload, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(kitchenRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setDraft({ ...blankDraft(hideLindon, today), house: draft.house, category: draft.category, kind: draft.kind, condition: draft.condition });
    setNotice('Service log added.');
  }

  function onReset() {
    setState(resetVisibleKitchen(state, { hideLindon, todayIso: today }));
    setNotice('Visible checkpoints reset.');
  }

  function exportCsv() {
    download(`uml-kitchen-readiness-${today}.csv`, 'text/csv;charset=utf-8', exportKitchenCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-kitchen-readiness-${today}.json`, 'application/json;charset=utf-8', exportKitchenJson(state, auditQuery));
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Kitchen brief copied.');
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
      setNotice(fallback ? 'Kitchen brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="kitchen-readiness-desk"
      data-storage-key={KITCHEN_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="Kitchen readiness desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Kitchen appliances, cookware, and small electrics</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{kitchenDeskLead(hideLindon)}</p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5" data-bot="kitchen-kpis" aria-label="Kitchen summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="kitchen-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Total Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="kitchen-kpi-current" data-count={summary.current}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Current</p>
          <p className="uml-num mt-1 text-3xl">{summary.current}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="kitchen-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due Soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="kitchen-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="kitchen-kpi-unlogged" data-count={summary.unlogged}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unlogged</p>
          <p className="uml-num mt-1 text-3xl">{summary.unlogged}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {KITCHEN_DUE_SOON_DAYS} days or fewer remain. Overdue means the last check is older than the cadence. Unlogged means no check date has been recorded. Needs action: {summary.needsAction}. Watch: {summary.watch}. Ready: {summary.ready}.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="kitchen-house-filters">
        <button type="button" data-bot="kitchen-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`kitchen-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="kitchen-category-filters">
        <button type="button" data-bot="kitchen-category-all" aria-pressed={category === 'all'} className={category === 'all' ? chipOn : chipIdle} onClick={() => setCategory('all')}>
          All categories
        </button>
        {KITCHEN_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`kitchen-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="kitchen-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy Brief'}
        </button>
        <button type="button" data-bot="kitchen-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="kitchen-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="kitchen-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset Visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="kitchen-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="kitchen-brief"
        aria-label="Kitchen turnover brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="kitchen-checkpoints">
        <h3 className="font-display text-2xl">Kitchen checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointRow key={row.id} row={row} onCheck={onCheck} onDate={onDate} onCondition={onCondition} onNotes={onNotes} />
        ))}
      </section>

      <section className="mt-8" data-bot="kitchen-logs">
        <h3 className="font-display text-2xl">Service and replacement log</h3>
        <div className="mt-3 space-y-3">
          {logs.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No service logs yet.</p> : null}
          {logs.map((log) => (
            <LogRow key={log.id} log={log} onDelete={onDelete} />
          ))}
        </div>
        <form className="mt-4 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="kitchen-add-log" onSubmit={onAdd}>
          <h3 className="font-display text-2xl">Add Service Log</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select
                className={field}
                data-bot="kitchen-log-house"
                value={draft.house}
                onChange={(event) => setDraft({ ...draft, house: event.target.value as KitchenHouseId, checkpointId: '' })}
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
                data-bot="kitchen-log-category"
                value={draft.category}
                onChange={(event) => setDraft({ ...draft, category: event.target.value as KitchenCategory, checkpointId: '' })}
              >
                {KITCHEN_CATEGORIES.map((id) => (
                  <option key={id} value={id}>
                    {CATEGORY_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Kind
              <select
                className={field}
                data-bot="kitchen-log-kind"
                value={draft.kind}
                onChange={(event) => setDraft({ ...draft, kind: event.target.value as KitchenLogKind })}
              >
                {KITCHEN_LOG_KINDS.map((id) => (
                  <option key={id} value={id}>
                    {KIND_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Condition
              <select
                className={field}
                data-bot="kitchen-log-condition"
                value={draft.condition}
                onChange={(event) => setDraft({ ...draft, condition: event.target.value as KitchenCondition })}
              >
                {KITCHEN_CONDITIONS.map((id) => (
                  <option key={id} value={id}>
                    {CONDITION_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Checkpoint
              <select
                className={field}
                data-bot="kitchen-log-checkpoint"
                value={linkChoices.some((row) => row.id === draft.checkpointId) ? draft.checkpointId : ''}
                onChange={(event) => setDraft({ ...draft, checkpointId: event.target.value })}
              >
                <option value="">Not tied to a checkpoint</option>
                {linkChoices.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Date
              <input
                type="date"
                className={field}
                data-bot="kitchen-log-date"
                value={draft.loggedIso}
                onChange={(event) => setDraft({ ...draft, loggedIso: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              What was done
              <input
                type="text"
                required
                className={field}
                data-bot="kitchen-log-label"
                value={draft.label}
                onChange={(event) => setDraft({ ...draft, label: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Notes
              <input
                type="text"
                className={field}
                data-bot="kitchen-log-notes"
                value={draft.notes}
                onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
              />
            </label>
          </div>
          <button type="submit" data-bot="kitchen-log-save" className={`${chipOn} mt-4`}>
            Add log
          </button>
        </form>
      </section>
    </section>
  );
}
