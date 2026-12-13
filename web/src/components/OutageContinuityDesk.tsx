/**
 * Side 1 owner desk for emergency power, freeze-pipe guard, and canyon outage restart.
 *
 * River, Ranch, and Lindon each keep their own continuity checkpoints.
 * Test dates stay blank until an owner records one. A partner session
 * passes `hideLindon` and never sees Lindon checkpoints, logs, or exports.
 * Persists through saveOutageContinuity at uml-outage-continuity-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  ALERT_DETAIL,
  ALERT_LABEL,
  CATEGORY_LABEL,
  HOUSE_CHIP,
  HOUSE_LABEL,
  KIND_LABEL,
  OUTAGE_CATEGORIES,
  OUTAGE_DUE_SOON_DAYS,
  OUTAGE_KINDS,
  OUTAGE_STORAGE_KEY,
  STATUS_LABEL,
  deleteOutageLog,
  exportOutageCsv,
  exportOutageJson,
  formatOutageBriefText,
  formatOutageDuration,
  isoToStormAlert,
  listOutageCheckpoints,
  listOutageLogs,
  loadOutageContinuity,
  logOutageEvent,
  markOutageCheckpoint,
  outageDeskLead,
  outageRefusalMessage,
  resetVisibleOutage,
  resolveOutageToday,
  saveOutageContinuity,
  starterOutageState,
  summarizeOutage,
  visibleOutageHouses,
  type ListedOutageCheckpoint,
  type ListedOutageLog,
  type OutageCategory,
  type OutageHouseId,
  type OutageKind,
  type OutageLogDraft,
  type OutageMark,
  type OutageState,
} from '../lib/outage-continuity';

export type OutageContinuityDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="outage-continuity-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="outage-continuity-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="outage-continuity-desk"] button,
[data-bot="outage-continuity-desk"] input,
[data-bot="outage-continuity-desk"] select,
[data-bot="outage-continuity-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="outage-continuity-desk"] *,
  [data-bot="outage-continuity-desk"] *::before,
  [data-bot="outage-continuity-desk"] *::after {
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

const MARKS: readonly { id: OutageMark; bot: string; text: string }[] = [
  { id: 'ready', bot: 'ready', text: 'Mark ready' },
  { id: 'needs_attention', bot: 'attention', text: 'Needs attention' },
];

type HouseFilter = OutageHouseId | 'all';
type CategoryFilter = OutageCategory | 'all';

type Draft = {
  house: OutageHouseId;
  kind: OutageKind;
  occurredIso: string;
  duration: string;
  restartVerified: boolean;
  notes: string;
};

function blankDraft(hideLindon: boolean, today: string): Draft {
  return {
    house: visibleOutageHouses(hideLindon)[0] ?? 'river',
    kind: 'outage',
    occurredIso: today,
    duration: '',
    restartVerified: false,
    notes: '',
  };
}

function readInitial(hideLindon: boolean): OutageState {
  if (typeof window === 'undefined') return starterOutageState({ hideLindon });
  try {
    return loadOutageContinuity(window.localStorage, { hideLindon });
  } catch {
    return starterOutageState({ hideLindon });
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

function statusTone(status: ListedOutageCheckpoint['status']): string {
  if (status === 'overdue' || status === 'needs_attention' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'ready') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedOutageCheckpoint): string {
  if (row.status === 'unverified' || row.nextDueIso == null) return 'No test date recorded';
  if (row.status === 'needs_attention') return `Needs attention · tested ${row.lastTestedIso ?? 'not recorded'} · next due ${row.nextDueIso}`;
  if (row.status === 'overdue') return `Overdue · next due was ${row.nextDueIso}`;
  if (row.daysRemaining === 0) return `Due today · ${row.nextDueIso}`;
  if (row.daysRemaining == null) return `Next due ${row.nextDueIso}`;
  return `Next due ${row.nextDueIso} · ${row.daysRemaining} days left`;
}

function CheckpointCard({
  row,
  onMark,
}: {
  row: ListedOutageCheckpoint;
  onMark: (id: string, mark: OutageMark) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`outage-checkpoint-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-status={row.status}
      data-result={row.result}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.houseLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.zone}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(row.status) }} data-bot={`outage-status-${row.id}`}>
          {row.statusLabel}
        </p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{row.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {row.cadenceDays} days · {timingLine(row)}
      </p>
      {row.status === 'due_soon' || row.status === 'overdue' ? (
        <p className="mt-2 text-sm text-[var(--uml-muted)]">Last result: {STATUS_LABEL[row.result]}</p>
      ) : null}
      {row.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{row.notes}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {MARKS.map((action) => (
          <button
            key={action.id}
            type="button"
            data-bot={`outage-mark-${action.bot}-${row.id}`}
            className={action.id === 'needs_attention' ? chipIdle : chipOn}
            onClick={() => onMark(row.id, action.id)}
          >
            {action.text}
          </button>
        ))}
      </div>
    </article>
  );
}

function LogRow({ log, onDelete }: { log: ListedOutageLog; onDelete: (id: string) => void }) {
  const duration = formatOutageDuration(log.durationHours);
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`outage-log-${log.id}`} data-house={log.house} data-kind={log.kind}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.kindLabel} · {log.occurredIso}
      </p>
      <h3 className="mt-2 text-lg">{log.restartVerified ? 'Restart verified' : 'Restart not verified'}</h3>
      {duration ? <p className="mt-2 text-sm text-[var(--uml-muted)]">{duration}</p> : null}
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
      <button type="button" data-bot={`outage-log-delete-${log.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(log.id)}>
        Delete log
      </button>
    </article>
  );
}

export function OutageContinuityDesk({ hideLindon = false, todayIso }: OutageContinuityDeskProps) {
  const today = React.useMemo(() => resolveOutageToday(todayIso), [todayIso]);
  const alert = React.useMemo(() => isoToStormAlert(today), [today]);
  const [state, setState] = React.useState<OutageState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon, today));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleOutageHouses(hideLindon);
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
  const summary = React.useMemo(() => summarizeOutage(state, screenQuery), [state, screenQuery]);
  const checkpoints = React.useMemo(() => listOutageCheckpoints(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listOutageLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatOutageBriefText(state, auditQuery), [state, auditQuery]);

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
    const nextToday = resolveOutageToday(todayIso);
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
    saveOutageContinuity(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onMark(id: string, mark: OutageMark) {
    const result = markOutageCheckpoint(state, id, { result: mark, testedIso: today }, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(outageRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice(mark === 'ready' ? 'Checkpoint marked ready.' : 'Checkpoint marked as needing attention.');
  }

  function onDelete(id: string) {
    const result = deleteOutageLog(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(outageRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Outage log removed.');
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: OutageLogDraft = {
      house: draft.house,
      kind: draft.kind,
      occurredIso: draft.occurredIso,
      durationHours: draft.duration,
      restartVerified: draft.restartVerified,
      notes: draft.notes,
    };
    const result = logOutageEvent(state, payload, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(outageRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setDraft({ ...blankDraft(hideLindon, today), house: draft.house, kind: draft.kind });
    setNotice(draft.kind === 'drill' ? 'Readiness drill logged.' : 'Outage logged.');
  }

  function onReset() {
    setState(resetVisibleOutage(state, { hideLindon, todayIso: today }));
    setNotice('Visible checkpoints reset.');
  }

  function exportCsv() {
    download(`uml-outage-continuity-${today}.csv`, 'text/csv;charset=utf-8', exportOutageCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-outage-continuity-${today}.json`, 'application/json;charset=utf-8', exportOutageJson(state, auditQuery));
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Storm brief copied.');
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
      setNotice(fallback ? 'Storm brief copied.' : 'Clipboard was blocked. The storm brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="outage-continuity-desk"
      data-storage-key={OUTAGE_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-alert={alert}
      aria-label="Storm readiness and post-outage restart"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Storm readiness and post-outage restart</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{outageDeskLead(hideLindon)}</p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="outage-alert" data-alert={alert}>
          {ALERT_LABEL[alert]}. {ALERT_DETAIL[alert]}
        </p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" data-bot="outage-kpis" aria-label="Outage continuity summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="outage-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="outage-kpi-unverified" data-count={summary.unverified}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unverified</p>
          <p className="uml-num mt-1 text-3xl">{summary.unverified}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="outage-kpi-ready" data-count={summary.ready}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Ready</p>
          <p className="uml-num mt-1 text-3xl">{summary.ready}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="outage-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due Soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="outage-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="outage-kpi-needs-attention" data-count={summary.needsAttention}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Needs Attention</p>
          <p className="uml-num mt-1 text-3xl">{summary.needsAttention}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="outage-kpi-events" data-outages={summary.outages} data-drills={summary.drills}>
        Due soon means {OUTAGE_DUE_SOON_DAYS} days or fewer remain in the cadence. Overdue means the last ready test is older than the cadence. Unverified means no test date has been recorded. Needs attention stays until a later ready test clears it. {summary.outages} outages · {summary.drills} drills on the log.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="outage-house-filters">
        <button type="button" data-bot="outage-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`outage-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="outage-category-filters">
        <button type="button" data-bot="outage-category-all" aria-pressed={category === 'all'} className={category === 'all' ? chipOn : chipIdle} onClick={() => setCategory('all')}>
          All categories
        </button>
        {OUTAGE_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`outage-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="outage-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy storm brief'}
        </button>
        <button type="button" data-bot="outage-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="outage-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="outage-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="outage-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="outage-brief"
        aria-label="Storm readiness and post-outage restart brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="outage-checkpoints">
        <h3 className="font-display text-2xl">Continuity checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointCard key={row.id} row={row} onMark={onMark} />
        ))}
      </section>

      <section className="mt-8" data-bot="outage-logs">
        <h3 className="font-display text-2xl">Outage and drill log</h3>
        <div className="mt-3 space-y-3">
          {logs.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No outages or drills recorded yet.</p> : null}
          {logs.map((log) => (
            <LogRow key={log.id} log={log} onDelete={onDelete} />
          ))}
        </div>
        <form className="mt-4 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="outage-add-log" onSubmit={onAdd}>
          <h3 className="font-display text-2xl">Log an outage or readiness drill</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select
                className={field}
                data-bot="outage-log-house"
                value={draft.house}
                onChange={(event) => setDraft({ ...draft, house: event.target.value as OutageHouseId })}
              >
                {houses.map((id) => (
                  <option key={id} value={id}>
                    {HOUSE_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Kind
              <select
                className={field}
                data-bot="outage-log-kind"
                value={draft.kind}
                onChange={(event) => setDraft({ ...draft, kind: event.target.value as OutageKind })}
              >
                {OUTAGE_KINDS.map((id) => (
                  <option key={id} value={id}>
                    {KIND_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Date
              <input
                type="date"
                className={field}
                data-bot="outage-log-date"
                value={draft.occurredIso}
                onChange={(event) => setDraft({ ...draft, occurredIso: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Duration hours
              <input
                type="text"
                inputMode="decimal"
                className={field}
                data-bot="outage-log-duration"
                value={draft.duration}
                placeholder="Optional"
                onChange={(event) => setDraft({ ...draft, duration: event.target.value })}
              />
            </label>
            <label className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              <input
                type="checkbox"
                data-bot="outage-log-restart"
                checked={draft.restartVerified}
                onChange={(event) => setDraft({ ...draft, restartVerified: event.target.checked })}
              />
              Restart verified
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Notes
              <input
                type="text"
                className={field}
                data-bot="outage-log-notes"
                value={draft.notes}
                placeholder="What happened, with door codes and passwords left off"
                onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
              />
            </label>
          </div>
          <button type="submit" data-bot="outage-log-save" className={`${chipOn} mt-4`}>
            Add outage or drill
          </button>
        </form>
      </section>
    </section>
  );
}
