/**
 * Side 1 owner desk for yard, irrigation, snow-melt, and grounds care.
 *
 * River, Ranch, and Lindon each keep their own outdoor zones. Completion dates
 * stay blank until an owner records one. A partner session passes `hideLindon`
 * and never sees Lindon checkpoints, logs, or exports. Persists through
 * saveGroundsCare at uml-grounds-care-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  GROUNDS_DUE_SOON_DAYS,
  GROUNDS_SEASONS,
  GROUNDS_STORAGE_KEY,
  HOUSE_CHIP,
  HOUSE_LABEL,
  SEASON_LABEL,
  addGroundsLog,
  deleteGroundsLog,
  exportGroundsCsv,
  exportGroundsJson,
  formatGroundsBriefText,
  groundsDeskLead,
  groundsRefusalMessage,
  isoToGroundsSeason,
  listGroundsLogs,
  listGroundsTasks,
  loadGroundsCare,
  markGroundsTaskDone,
  resetVisibleGrounds,
  resolveGroundsToday,
  saveGroundsCare,
  starterGroundsState,
  summarizeGrounds,
  updateGroundsTask,
  visibleGroundsHouses,
  type GroundsDueState,
  type GroundsHouseId,
  type GroundsLogDraft,
  type GroundsSeason,
  type GroundsState,
  type ListedGroundsLog,
  type ListedGroundsTask,
} from '../lib/grounds-care';

export type GroundsCareDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="grounds-care-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="grounds-care-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="grounds-care-desk"] button,
[data-bot="grounds-care-desk"] input,
[data-bot="grounds-care-desk"] select,
[data-bot="grounds-care-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="grounds-care-desk"] *,
  [data-bot="grounds-care-desk"] *::before,
  [data-bot="grounds-care-desk"] *::after {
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

type HouseFilter = GroundsHouseId | 'all';
type SeasonFilter = GroundsSeason | 'all';

type Draft = {
  house: GroundsHouseId;
  season: GroundsSeason;
  label: string;
  notes: string;
  completedIso: string;
};

function blankDraft(hideLindon: boolean, today: string): Draft {
  return {
    house: visibleGroundsHouses(hideLindon)[0] ?? 'river',
    season: isoToGroundsSeason(today),
    label: '',
    notes: '',
    completedIso: today,
  };
}

function readInitial(hideLindon: boolean): GroundsState {
  if (typeof window === 'undefined') return starterGroundsState({ hideLindon });
  try {
    return loadGroundsCare(window.localStorage, { hideLindon });
  } catch {
    return starterGroundsState({ hideLindon });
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

function statusTone(status: GroundsDueState): string {
  if (status === 'overdue' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'current') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(task: ListedGroundsTask): string {
  if (task.status === 'unlogged' || task.daysRemaining == null) return 'No completion date recorded';
  if (task.status === 'overdue') return `Overdue by ${Math.abs(task.daysRemaining)} days`;
  if (task.daysRemaining === 0) return 'Due today';
  return `${task.daysRemaining} days left in the cadence`;
}

function CheckpointRow({
  task,
  onMark,
  onDate,
  onNotes,
}: {
  task: ListedGroundsTask;
  onMark: (id: string) => void;
  onDate: (id: string, value: string) => void;
  onNotes: (id: string, value: string) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`grounds-task-${task.id}`}
      data-house={task.house}
      data-season={task.season}
      data-status={task.status}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{HOUSE_LABEL[task.house]}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{task.seasonLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{task.zone}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(task.status) }}>
          {task.statusLabel}
        </p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{task.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {task.cadenceDays} days · {timingLine(task)}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[12rem_1fr]">
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Completed
          <input
            type="date"
            className={field}
            data-bot={`grounds-date-${task.id}`}
            value={task.lastCompletedIso ?? ''}
            onChange={(event) => onDate(task.id, event.target.value)}
          />
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Notes
          <input
            type="text"
            className={field}
            data-bot={`grounds-notes-${task.id}`}
            value={task.notes}
            placeholder="What was done"
            onChange={(event) => onNotes(task.id, event.target.value)}
          />
        </label>
      </div>
      <div className="mt-4">
        <button type="button" data-bot={`grounds-mark-${task.id}`} className={chipOn} onClick={() => onMark(task.id)}>
          Mark Done Today
        </button>
      </div>
    </article>
  );
}

function LogRow({ log, onDelete }: { log: ListedGroundsLog; onDelete: (id: string) => void }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`grounds-log-${log.id}`} data-house={log.house}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.seasonLabel} · {log.completedIso ?? 'date not recorded'}
      </p>
      <h3 className="mt-2 text-lg">{log.label}</h3>
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
      <button type="button" data-bot={`grounds-log-delete-${log.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(log.id)}>
        Delete log
      </button>
    </article>
  );
}

export function GroundsCareDesk({ hideLindon = false, todayIso }: GroundsCareDeskProps) {
  const today = React.useMemo(() => resolveGroundsToday(todayIso), [todayIso]);
  const detected = React.useMemo(() => isoToGroundsSeason(today), [today]);
  const [state, setState] = React.useState<GroundsState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [season, setSeason] = React.useState<SeasonFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon, today));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleGroundsHouses(hideLindon);
  const screenQuery = React.useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      house: activeHouse,
      season,
    }),
    [hideLindon, today, activeHouse, season],
  );
  const auditQuery = React.useMemo(() => ({ hideLindon, todayIso: today }), [hideLindon, today]);
  const summary = React.useMemo(() => summarizeGrounds(state, screenQuery), [state, screenQuery]);
  const tasks = React.useMemo(() => listGroundsTasks(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listGroundsLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatGroundsBriefText(state, auditQuery), [state, auditQuery]);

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
    const nextToday = resolveGroundsToday(todayIso);
    setState(readInitial(hideLindon));
    setHouse('all');
    setSeason('all');
    setDraft(blankDraft(hideLindon, nextToday));
    setNotice('');
  }, [hideLindon, todayIso]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveGroundsCare(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onMark(id: string) {
    const result = markGroundsTaskDone(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(groundsRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Marked done today.');
  }

  function onDate(id: string, value: string) {
    const result = updateGroundsTask(state, id, { lastCompletedIso: value }, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(groundsRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
  }

  function onNotes(id: string, value: string) {
    const result = updateGroundsTask(state, id, { notes: value }, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(groundsRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
  }

  function onDelete(id: string) {
    const result = deleteGroundsLog(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(groundsRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Service log removed.');
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: GroundsLogDraft = {
      house: draft.house,
      season: draft.season,
      label: draft.label,
      notes: draft.notes,
      completedIso: draft.completedIso,
    };
    const result = addGroundsLog(state, payload, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(groundsRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setDraft({ ...blankDraft(hideLindon, today), house: draft.house, season: draft.season });
    setNotice('Grounds log added.');
  }

  function onReset() {
    setState(resetVisibleGrounds(state, { hideLindon, todayIso: today }));
    setNotice('Visible checkpoints reset.');
  }

  function exportCsv() {
    download(`uml-grounds-care-${today}.csv`, 'text/csv;charset=utf-8', exportGroundsCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-grounds-care-${today}.json`, 'application/json;charset=utf-8', exportGroundsJson(state, auditQuery));
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Grounds brief copied.');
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
      setNotice(fallback ? 'Grounds brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="grounds-care-desk"
      data-storage-key={GROUNDS_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-season={detected}
      aria-label="Grounds care desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Yard, irrigation, snow-melt, and grounds</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{groundsDeskLead(hideLindon)}</p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">Detected season: {SEASON_LABEL[detected]}</p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5" data-bot="grounds-kpis" aria-label="Grounds summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="grounds-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Total Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="grounds-kpi-current" data-count={summary.current}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Current</p>
          <p className="uml-num mt-1 text-3xl">{summary.current}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="grounds-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due Soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="grounds-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="grounds-kpi-unlogged" data-count={summary.unlogged}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unlogged</p>
          <p className="uml-num mt-1 text-3xl">{summary.unlogged}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {GROUNDS_DUE_SOON_DAYS} days or fewer remain. Overdue means the last completion is older than the cadence. Unlogged means no completion date has been recorded.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="grounds-house-filters">
        <button type="button" data-bot="grounds-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`grounds-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="grounds-season-filters">
        <button type="button" data-bot="grounds-season-all" aria-pressed={season === 'all'} className={season === 'all' ? chipOn : chipIdle} onClick={() => setSeason('all')}>
          All seasons
        </button>
        {GROUNDS_SEASONS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`grounds-season-${id}`}
            aria-pressed={season === id}
            className={season === id ? chipOn : chipIdle}
            onClick={() => setSeason(id)}
          >
            {SEASON_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="grounds-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy Brief'}
        </button>
        <button type="button" data-bot="grounds-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="grounds-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="grounds-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset Visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="grounds-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="grounds-brief"
        aria-label="Grounds and snow-watch brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="grounds-checkpoints">
        <h3 className="font-display text-2xl">Seasonal checkpoints</h3>
        {tasks.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {tasks.map((task) => (
          <CheckpointRow key={task.id} task={task} onMark={onMark} onDate={onDate} onNotes={onNotes} />
        ))}
      </section>

      <section className="mt-8" data-bot="grounds-logs">
        <h3 className="font-display text-2xl">Service history</h3>
        <div className="mt-3 space-y-3">
          {logs.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No service logs yet.</p> : null}
          {logs.map((log) => (
            <LogRow key={log.id} log={log} onDelete={onDelete} />
          ))}
        </div>
        <form className="mt-4 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="grounds-add-log" onSubmit={onAdd}>
          <h3 className="font-display text-2xl">Add Custom Grounds Log</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select
                className={field}
                data-bot="grounds-log-house"
                value={draft.house}
                onChange={(event) => setDraft({ ...draft, house: event.target.value as GroundsHouseId })}
              >
                {houses.map((id) => (
                  <option key={id} value={id}>
                    {HOUSE_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Season
              <select
                className={field}
                data-bot="grounds-log-season"
                value={draft.season}
                onChange={(event) => setDraft({ ...draft, season: event.target.value as GroundsSeason })}
              >
                {GROUNDS_SEASONS.map((id) => (
                  <option key={id} value={id}>
                    {SEASON_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Date
              <input
                type="date"
                className={field}
                data-bot="grounds-log-date"
                value={draft.completedIso}
                onChange={(event) => setDraft({ ...draft, completedIso: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              What was done
              <input
                type="text"
                required
                className={field}
                data-bot="grounds-log-label"
                value={draft.label}
                onChange={(event) => setDraft({ ...draft, label: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Notes
              <input
                type="text"
                className={field}
                data-bot="grounds-log-notes"
                value={draft.notes}
                onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
              />
            </label>
          </div>
          <button type="submit" data-bot="grounds-log-save" className={`${chipOn} mt-4`}>
            Add log
          </button>
        </form>
      </section>
    </section>
  );
}
