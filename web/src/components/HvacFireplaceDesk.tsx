/**
 * Side 1 owner desk for HVAC filters, heating and cooling start-up, and
 * fireplace and chimney inspections.
 *
 * Service dates, filter sizes, and MERV ratings stay blank until an owner
 * records them. A partner session passes `hideLindon` and never sees Lindon
 * checkpoints, logs, or the dispatch brief. Persists through saveHvacDesk
 * at uml-hvac-fireplace-v1.
 */
import * as React from 'react';
import { Copy, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABEL,
  FOCUS_BLURB,
  FOCUS_LABEL,
  HVAC_CATEGORIES,
  HVAC_DUE_SOON_DAYS,
  HVAC_STORAGE_KEY,
  HOUSE_CHIP,
  HOUSE_LABEL,
  deleteHvacEntry,
  formatHvacDispatchBrief,
  hvacDeskLead,
  hvacRefusalMessage,
  listHvacCheckpoints,
  listHvacEntries,
  loadHvacDesk,
  logHvacService,
  resetVisibleHvac,
  resolveHvacToday,
  saveHvacDesk,
  seasonalHvacFocus,
  starterHvacState,
  summarizeHvac,
  updateHvacCheckpoint,
  visibleHvacHouses,
  type HvacCategory,
  type HvacHouseId,
  type HvacState,
  type HvacStatus,
  type ListedHvacCheckpoint,
  type ListedHvacEntry,
} from '../lib/hvac-fireplace-desk';

export type HvacFireplaceDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="hvac-fireplace-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="hvac-fireplace-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="hvac-fireplace-desk"] button,
[data-bot="hvac-fireplace-desk"] input,
[data-bot="hvac-fireplace-desk"] select,
[data-bot="hvac-fireplace-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="hvac-fireplace-desk"] *,
  [data-bot="hvac-fireplace-desk"] *::before,
  [data-bot="hvac-fireplace-desk"] *::after {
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

type HouseFilter = HvacHouseId | 'all';
type CategoryFilter = HvacCategory | 'all';

type LogDraft = {
  servicedIso: string;
  technician: string;
  costUsd: string;
  notes: string;
};

function blankLogDraft(today: string): LogDraft {
  return { servicedIso: today, technician: '', costUsd: '', notes: '' };
}

function readInitial(hideLindon: boolean): HvacState {
  if (typeof window === 'undefined') return starterHvacState({ hideLindon });
  try {
    return loadHvacDesk(window.localStorage, { hideLindon });
  } catch {
    return starterHvacState({ hideLindon });
  }
}

function statusTone(status: HvacStatus): string {
  if (status === 'overdue' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'current') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(task: ListedHvacCheckpoint): string {
  if (task.status === 'unlogged' || task.nextDueIso == null) return 'No service date recorded';
  if (task.status === 'overdue') return `Overdue by ${Math.abs(task.daysRemaining ?? 0)} days`;
  if (task.daysRemaining === 0) return 'Due today';
  return `${task.daysRemaining} days until the next service`;
}

function costLine(cost: number | null): string | null {
  if (cost == null) return null;
  return `${cost.toFixed(2)} USD`;
}

function CheckpointCard({
  task,
  draft,
  onFilter,
  onMerv,
  onDraft,
  onLog,
}: {
  task: ListedHvacCheckpoint;
  draft: LogDraft;
  onFilter: (id: string, value: string) => void;
  onMerv: (id: string, value: string) => void;
  onDraft: (id: string, patch: Partial<LogDraft>) => void;
  onLog: (event: React.FormEvent<HTMLFormElement>, id: string) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`hvac-checkpoint-${task.id}`}
      data-house={task.house}
      data-category={task.category}
      data-status={task.status}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{HOUSE_LABEL[task.house]}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{task.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{task.area}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(task.status) }}>
          {task.statusLabel}
        </p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{task.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {task.cadenceDays} days · {timingLine(task)}
      </p>
      <p className="mt-1 text-sm text-[var(--uml-muted)]">
        Last serviced {task.lastServicedIso ?? 'not recorded'} · Next due {task.nextDueIso ?? 'not scheduled'}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Filter size
          <input
            type="text"
            className={field}
            data-bot={`hvac-filter-${task.id}`}
            value={task.filterSize}
            maxLength={40}
            autoComplete="off"
            placeholder="Not recorded"
            onChange={(event) => onFilter(task.id, event.target.value)}
          />
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          MERV
          <input
            type="text"
            className={field}
            data-bot={`hvac-merv-${task.id}`}
            value={task.mervRating}
            maxLength={24}
            autoComplete="off"
            placeholder="Not recorded"
            onChange={(event) => onMerv(task.id, event.target.value)}
          />
        </label>
      </div>
      <form className="mt-4" data-bot={`hvac-log-form-${task.id}`} onSubmit={(event) => onLog(event, task.id)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Service date
            <input
              type="date"
              required
              className={field}
              data-bot={`hvac-date-${task.id}`}
              value={draft.servicedIso}
              onChange={(event) => onDraft(task.id, { servicedIso: event.target.value })}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Technician or company
            <input
              type="text"
              className={field}
              data-bot={`hvac-tech-${task.id}`}
              value={draft.technician}
              maxLength={80}
              autoComplete="off"
              placeholder="Optional"
              onChange={(event) => onDraft(task.id, { technician: event.target.value })}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Cost USD
            <input
              type="text"
              inputMode="decimal"
              className={field}
              data-bot={`hvac-cost-${task.id}`}
              value={draft.costUsd}
              maxLength={12}
              autoComplete="off"
              placeholder="Optional"
              onChange={(event) => onDraft(task.id, { costUsd: event.target.value })}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Notes
            <input
              type="text"
              className={field}
              data-bot={`hvac-notes-${task.id}`}
              value={draft.notes}
              maxLength={400}
              autoComplete="off"
              placeholder="What was serviced"
              onChange={(event) => onDraft(task.id, { notes: event.target.value })}
            />
          </label>
        </div>
        <button type="submit" data-bot={`hvac-log-${task.id}`} className={`${chipOn} mt-4`}>
          Log service
        </button>
      </form>
    </article>
  );
}

function HistoryRow({ entry, onDelete }: { entry: ListedHvacEntry; onDelete: (id: string) => void }) {
  const cost = costLine(entry.costUsd);
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] p-4"
      data-bot={`hvac-entry-${entry.id}`}
      data-house={entry.house}
    >
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {entry.houseLabel} · {entry.categoryLabel} · {entry.servicedIso}
      </p>
      <h3 className="mt-2 text-lg">{entry.label}</h3>
      {entry.technician ? <p className="mt-2 text-sm text-[var(--uml-muted)]">Technician: {entry.technician}</p> : null}
      {cost ? <p className="mt-1 text-sm text-[var(--uml-muted)]">Cost {cost}</p> : null}
      {entry.filterSize ? <p className="mt-1 text-sm text-[var(--uml-muted)]">Filter size {entry.filterSize}</p> : null}
      {entry.mervRating ? <p className="mt-1 text-sm text-[var(--uml-muted)]">MERV {entry.mervRating}</p> : null}
      {entry.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{entry.notes}</p> : null}
      <button type="button" data-bot={`hvac-entry-delete-${entry.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(entry.id)}>
        Delete log
      </button>
    </article>
  );
}

export function HvacFireplaceDesk({ hideLindon = false, todayIso }: HvacFireplaceDeskProps) {
  const today = React.useMemo(() => resolveHvacToday(todayIso), [todayIso]);
  const focus = React.useMemo(() => seasonalHvacFocus(today), [today]);
  const [state, setState] = React.useState<HvacState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [drafts, setDrafts] = React.useState<Record<string, LogDraft>>({});
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleHvacHouses(hideLindon);
  const screenQuery = React.useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      house: activeHouse,
      category,
    }),
    [hideLindon, today, activeHouse, category],
  );
  const briefQuery = React.useMemo(
    () => ({ hideLindon, todayIso: today, house: activeHouse }),
    [hideLindon, today, activeHouse],
  );
  const summary = React.useMemo(() => summarizeHvac(state, screenQuery), [state, screenQuery]);
  const checkpoints = React.useMemo(() => listHvacCheckpoints(state, screenQuery), [state, screenQuery]);
  const entries = React.useMemo(() => listHvacEntries(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatHvacDispatchBrief(state, briefQuery), [state, briefQuery]);

  function draftFor(id: string): LogDraft {
    return drafts[id] ?? blankLogDraft(today);
  }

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
    setDrafts({});
    setNotice('');
  }, [hideLindon, todayIso]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveHvacDesk(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onFilter(id: string, value: string) {
    const result = updateHvacCheckpoint(state, id, { filterSize: value }, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(hvacRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
  }

  function onMerv(id: string, value: string) {
    const result = updateHvacCheckpoint(state, id, { mervRating: value }, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(hvacRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
  }

  function onDraft(id: string, patch: Partial<LogDraft>) {
    setDrafts((current) => {
      const prev = current[id] ?? blankLogDraft(today);
      return { ...current, [id]: { ...prev, ...patch } };
    });
  }

  function onLog(event: React.FormEvent<HTMLFormElement>, checkpointId: string) {
    event.preventDefault();
    const draft = draftFor(checkpointId);
    const task = checkpoints.find((row) => row.id === checkpointId);
    const result = logHvacService(
      state,
      {
        checkpointId,
        servicedIso: draft.servicedIso,
        technician: draft.technician,
        costUsd: draft.costUsd,
        notes: draft.notes,
        filterSize: task?.filterSize ?? null,
        mervRating: task?.mervRating ?? null,
      },
      { hideLindon, todayIso: today },
    );
    if (!result.ok) {
      setNotice(hvacRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setDrafts((current) => ({ ...current, [checkpointId]: blankLogDraft(today) }));
    setNotice('Service logged.');
  }

  function onDelete(id: string) {
    const result = deleteHvacEntry(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(hvacRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Service log removed.');
  }

  function onReset() {
    setState(resetVisibleHvac(state, { hideLindon, todayIso: today }));
    setDrafts({});
    setNotice('Visible checkpoints reset.');
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Dispatch brief copied.');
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
      setNotice(fallback ? 'Dispatch brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="hvac-fireplace-desk"
      data-storage-key={HVAC_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-focus={focus}
      aria-label="HVAC, fireplace, chimney, and air-filter desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">HVAC, fireplace, chimney, and air filters</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{hvacDeskLead(hideLindon)}</p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="hvac-focus">
          Seasonal focus: {FOCUS_LABEL[focus]}. {FOCUS_BLURB[focus]}
        </p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5" data-bot="hvac-summary" aria-label="HVAC summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="hvac-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="hvac-kpi-current" data-count={summary.current}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Current</p>
          <p className="uml-num mt-1 text-3xl">{summary.current}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="hvac-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="hvac-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="hvac-kpi-unlogged" data-count={summary.unlogged}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unlogged</p>
          <p className="uml-num mt-1 text-3xl">{summary.unlogged}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {HVAC_DUE_SOON_DAYS} days or fewer remain before the next service date. Overdue means that date has passed. Unlogged means no service date has been recorded. Counts follow the house and category filters.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="hvac-house-filters">
        <button
          type="button"
          data-bot="hvac-house-all"
          aria-pressed={activeHouse === 'all'}
          className={activeHouse === 'all' ? chipOn : chipIdle}
          onClick={() => setHouse('all')}
        >
          All visible
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`hvac-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="hvac-category-filters">
        <button
          type="button"
          data-bot="hvac-category-all"
          aria-pressed={category === 'all'}
          className={category === 'all' ? chipOn : chipIdle}
          onClick={() => setCategory('all')}
        >
          All categories
        </button>
        {HVAC_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`hvac-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="hvac-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy dispatch brief'}
        </button>
        <button type="button" data-bot="hvac-reset" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="hvac-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="hvac-brief"
        aria-label="HVAC fireplace and chimney dispatch brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="hvac-checkpoints">
        <h3 className="font-display text-2xl">Equipment checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((task) => (
          <CheckpointCard
            key={task.id}
            task={task}
            draft={draftFor(task.id)}
            onFilter={onFilter}
            onMerv={onMerv}
            onDraft={onDraft}
            onLog={onLog}
          />
        ))}
      </section>

      <section className="mt-8" data-bot="hvac-history">
        <h3 className="font-display text-2xl">Service history</h3>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">
          Delete log removes that history row. The checkpoint date stays until Reset visible.
        </p>
        <div className="mt-3 space-y-3">
          {entries.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No service logs yet.</p> : null}
          {entries.map((entry) => (
            <HistoryRow key={entry.id} entry={entry} onDelete={onDelete} />
          ))}
        </div>
      </section>
    </section>
  );
}
