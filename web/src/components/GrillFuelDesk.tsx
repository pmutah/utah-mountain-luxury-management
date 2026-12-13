/**
 * Side 1 owner desk for outdoor grill propane, deep scrubs, leak checks,
 * and Utah fire-restriction readiness.
 *
 * Service dates and receipt costs stay blank until an owner records them.
 * A partner session passes `hideLindon` and never sees Lindon checkpoints,
 * logs, briefs, or exports. Persists through saveGrillFuelDesk at
 * uml-grill-fuel-desk-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABEL,
  FIRE_WATCH_DETAIL,
  FIRE_WATCH_LABEL,
  GRILL_CATEGORIES,
  GRILL_DUE_SOON_DAYS,
  GRILL_FUEL_STORAGE_KEY,
  HOUSE_CHIP,
  PROPANE_FIRE_SAFETY_NOTICE,
  deleteGrillLog,
  exportGrillCsv,
  exportGrillJson,
  formatGrillBriefText,
  grillDeskLead,
  grillFireWatch,
  grillHouseBlurb,
  grillRefusalMessage,
  listGrillCheckpoints,
  listGrillLogs,
  loadGrillFuelDesk,
  logGrillFuel,
  resetVisibleGrill,
  resolveGrillToday,
  saveGrillFuelDesk,
  starterGrillState,
  summarizeGrill,
  visibleGrillHouses,
  type GrillCategory,
  type GrillHouseId,
  type GrillMark,
  type GrillState,
  type ListedGrillCheckpoint,
  type ListedGrillLog,
} from '../lib/grill-fuel-desk';

export type GrillFuelDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="grill-fuel-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="grill-fuel-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="grill-fuel-desk"] button,
[data-bot="grill-fuel-desk"] input,
[data-bot="grill-fuel-desk"] select,
[data-bot="grill-fuel-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="grill-fuel-desk"] *,
  [data-bot="grill-fuel-desk"] *::before,
  [data-bot="grill-fuel-desk"] *::after {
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

type HouseFilter = GrillHouseId | 'all';
type CategoryFilter = GrillCategory | 'all';

type LogDraft = {
  loggedIso: string;
  costUsd: string;
  notes: string;
};

function blankLogDraft(today: string): LogDraft {
  return { loggedIso: today, costUsd: '', notes: '' };
}

function readInitial(hideLindon: boolean): GrillState {
  if (typeof window === 'undefined') return starterGrillState({ hideLindon });
  try {
    return loadGrillFuelDesk(window.localStorage, { hideLindon });
  } catch {
    return starterGrillState({ hideLindon });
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

function statusTone(status: ListedGrillCheckpoint['status']): string {
  if (status === 'overdue' || status === 'needs_swap' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'ready') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedGrillCheckpoint): string {
  if (row.status === 'unverified' || row.nextDueIso == null) return 'No service date recorded';
  if (row.status === 'needs_swap') return `Needs swap · checked ${row.lastServicedIso ?? 'not recorded'} · next due ${row.nextDueIso}`;
  if (row.status === 'overdue') return `Overdue · next due was ${row.nextDueIso}`;
  if (row.daysRemaining === 0) return `Due today · ${row.nextDueIso}`;
  if (row.daysRemaining == null) return `Next due ${row.nextDueIso}`;
  return `Next due ${row.nextDueIso} · ${row.daysRemaining} days left`;
}

function costLine(cost: number | null): string | null {
  if (cost == null) return null;
  return `${cost.toFixed(2)} USD`;
}

function CheckpointCard({
  row,
  draft,
  onDraft,
  onMark,
}: {
  row: ListedGrillCheckpoint;
  draft: LogDraft;
  onDraft: (id: string, patch: Partial<LogDraft>) => void;
  onMark: (id: string, result: GrillMark) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`grill-checkpoint-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-status={row.status}
      data-recorded={row.recordedStatus}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.houseLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.zone}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(row.status) }} data-bot={`grill-status-${row.id}`}>
          {row.statusLabel}
        </p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{row.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {row.cadenceDays} days · {timingLine(row)}
      </p>
      <p className="mt-1 text-sm text-[var(--uml-muted)]">
        Last serviced {row.lastServicedIso ?? 'not recorded'} · Next due {row.nextDueIso ?? 'not scheduled'}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Check date
          <input
            type="date"
            className={field}
            data-bot={`grill-date-${row.id}`}
            value={draft.loggedIso}
            onChange={(event) => onDraft(row.id, { loggedIso: event.target.value })}
          />
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Receipt cost
          <input
            type="text"
            inputMode="decimal"
            className={field}
            data-bot={`grill-cost-${row.id}`}
            value={draft.costUsd}
            maxLength={12}
            autoComplete="off"
            placeholder="Optional receipt"
            onChange={(event) => onDraft(row.id, { costUsd: event.target.value })}
          />
        </label>
      </div>
      <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Note
        <textarea
          className={field}
          data-bot={`grill-note-${row.id}`}
          value={draft.notes}
          rows={2}
          maxLength={400}
          placeholder="Optional note"
          onChange={(event) => onDraft(row.id, { notes: event.target.value })}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot={`grill-mark-ready-${row.id}`} className={chipOn} onClick={() => onMark(row.id, 'ready')}>
          Log ready
        </button>
        <button type="button" data-bot={`grill-mark-swap-${row.id}`} className={chipIdle} onClick={() => onMark(row.id, 'needs_swap')}>
          Needs swap
        </button>
      </div>
    </article>
  );
}

function HistoryRow({ log, onDelete }: { log: ListedGrillLog; onDelete: (id: string) => void }) {
  const cost = costLine(log.costUsd);
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`grill-log-${log.id}`} data-house={log.house} data-kind={log.kind}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.kindLabel} · {log.loggedIso}
      </p>
      <h3 className="mt-2 text-lg">{log.checkpointLabel}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">{log.result === 'needs_swap' ? 'Needs swap' : 'Ready'}</p>
      {cost ? <p className="mt-1 text-sm text-[var(--uml-muted)]">Receipt cost {cost}</p> : null}
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
      <button type="button" data-bot={`grill-log-delete-${log.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(log.id)}>
        Delete log
      </button>
    </article>
  );
}

export function GrillFuelDesk({ hideLindon = false, todayIso }: GrillFuelDeskProps) {
  const today = React.useMemo(() => resolveGrillToday(todayIso), [todayIso]);
  const fireWatch = React.useMemo(() => grillFireWatch(today), [today]);
  const [state, setState] = React.useState<GrillState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [drafts, setDrafts] = React.useState<Record<string, LogDraft>>({});
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleGrillHouses(hideLindon);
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
  const summary = React.useMemo(() => summarizeGrill(state, screenQuery), [state, screenQuery]);
  const checkpoints = React.useMemo(() => listGrillCheckpoints(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listGrillLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatGrillBriefText(state, briefQuery), [state, briefQuery]);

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
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveGrillFuelDesk(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onDraft(id: string, patch: Partial<LogDraft>) {
    setDrafts((current) => {
      const prev = current[id] ?? blankLogDraft(today);
      return { ...current, [id]: { ...prev, ...patch } };
    });
  }

  function onMark(checkpointId: string, result: GrillMark) {
    const draft = draftFor(checkpointId);
    const written = logGrillFuel(
      state,
      {
        checkpointId,
        result,
        loggedIso: draft.loggedIso,
        costUsd: draft.costUsd,
        notes: draft.notes,
      },
      { hideLindon, todayIso: today },
    );
    if (!written.ok) {
      setNotice(grillRefusalMessage(written.reason));
      return;
    }
    setState(written.state);
    setDrafts((current) => ({ ...current, [checkpointId]: blankLogDraft(today) }));
    setNotice(result === 'needs_swap' ? 'Needs swap recorded.' : 'Check logged.');
  }

  function onDelete(id: string) {
    const written = deleteGrillLog(state, id, { hideLindon, todayIso: today });
    if (!written.ok) {
      setNotice(grillRefusalMessage(written.reason));
      return;
    }
    setState(written.state);
    setNotice('Log removed.');
  }

  function onReset() {
    setState(resetVisibleGrill(state, { hideLindon, todayIso: today }));
    setDrafts({});
    setNotice('Visible checkpoints reset.');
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

  function exportCsv() {
    download(`uml-grill-fuel-desk-${today}.csv`, 'text/csv;charset=utf-8', exportGrillCsv(state, briefQuery));
  }

  function exportJson() {
    download(`uml-grill-fuel-desk-${today}.json`, 'application/json;charset=utf-8', exportGrillJson(state, briefQuery));
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="grill-fuel-desk"
      data-storage-key={GRILL_FUEL_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-fire-watch={fireWatch}
      aria-label="Outdoor grill, propane tank, and fire-restriction desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Grill, propane, and fire restrictions</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{grillDeskLead(hideLindon)}</p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="grill-fire-watch" data-watch={fireWatch}>
          {FIRE_WATCH_LABEL[fireWatch]}. {FIRE_WATCH_DETAIL[fireWatch]}
        </p>
      </header>

      <aside
        className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3 text-sm leading-6 text-[var(--uml-ink)]"
        data-bot="grill-safety-notice"
      >
        {PROPANE_FIRE_SAFETY_NOTICE}
      </aside>

      <ul className="mt-4 space-y-2" data-bot="grill-house-blurbs">
        {houses.map((id) => (
          <li key={id} className="text-sm leading-6 text-[var(--uml-muted)]" data-bot={`grill-blurb-${id}`}>
            {grillHouseBlurb(id, hideLindon)}
          </li>
        ))}
      </ul>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" data-bot="grill-kpis" aria-label="Grill and propane summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="grill-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="grill-kpi-unverified" data-count={summary.unverified}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unverified</p>
          <p className="uml-num mt-1 text-3xl">{summary.unverified}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="grill-kpi-ready" data-count={summary.ready}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Ready</p>
          <p className="uml-num mt-1 text-3xl">{summary.ready}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="grill-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="grill-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="grill-kpi-needs-swap" data-count={summary.needsSwap}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Needs swap</p>
          <p className="uml-num mt-1 text-3xl">{summary.needsSwap}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {GRILL_DUE_SOON_DAYS} days or fewer remain before the next check. Overdue means that date has passed. Unverified means no check date has been recorded. Needs swap stays until a later ready check. Counts follow the house and category filters.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="grill-house-filters">
        <button
          type="button"
          data-bot="grill-house-all"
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
            data-bot={`grill-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="grill-category-filters">
        <button
          type="button"
          data-bot="grill-category-all"
          aria-pressed={category === 'all'}
          className={category === 'all' ? chipOn : chipIdle}
          onClick={() => setCategory('all')}
        >
          All categories
        </button>
        {GRILL_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`grill-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="grill-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy turnover brief'}
        </button>
        <button type="button" data-bot="grill-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="grill-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="grill-reset" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="grill-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="grill-brief"
        aria-label="Grill and propane turnover brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="grill-checkpoints">
        <h3 className="font-display text-2xl">Grill checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointCard key={row.id} row={row} draft={draftFor(row.id)} onDraft={onDraft} onMark={onMark} />
        ))}
      </section>

      <section className="mt-8" data-bot="grill-history">
        <h3 className="font-display text-2xl">Tank-swap and scrub log</h3>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">
          Delete log removes that custom entry. Starter checkpoints stay on the desk until Reset visible.
        </p>
        <div className="mt-3 space-y-3">
          {logs.length === 0 ? (
            <p className="text-sm text-[var(--uml-muted)]" data-bot="grill-log-empty">
              No tank swaps, scrubs, leak checks, or fire-ban checks recorded yet.
            </p>
          ) : null}
          {logs.map((log) => (
            <HistoryRow key={log.id} log={log} onDelete={onDelete} />
          ))}
        </div>
      </section>
    </section>
  );
}
