/**
 * Side 1 owner desk for laundry machines, dryer-vent fire prevention,
 * braided supply hoses, and detergent stations.
 *
 * Service dates stay blank until an owner records a check, hose swap, or duct
 * cleanout. A partner session passes `hideLindon` and never sees that house.
 * Persists through saveLaundryDesk at uml-laundry-systems-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABEL,
  HOUSE_CHIP,
  HOUSE_LABEL,
  KIND_LABEL,
  LAUNDRY_CATEGORIES,
  LAUNDRY_DUE_SOON_DAYS,
  LAUNDRY_KINDS,
  LAUNDRY_STORAGE_KEY,
  deleteLaundryEntry,
  exportLaundryCsv,
  exportLaundryJson,
  formatLaundryBrief,
  laundryDeskLead,
  laundryRefusalMessage,
  listLaundryAlerts,
  listLaundryCheckpoints,
  listLaundryEntries,
  loadLaundryDesk,
  logLaundryService,
  resetVisibleLaundry,
  resolveLaundryToday,
  saveLaundryDesk,
  starterLaundryState,
  summarizeLaundry,
  visibleLaundryHouses,
  type LaundryCategory,
  type LaundryHouseId,
  type LaundryKind,
  type LaundryLogDraft,
  type LaundryState,
  type ListedLaundryCheckpoint,
  type ListedLaundryEntry,
} from '../lib/laundry-systems';

export type LaundrySystemsDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="laundry-systems-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="laundry-systems-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="laundry-systems-desk"] button,
[data-bot="laundry-systems-desk"] input,
[data-bot="laundry-systems-desk"] select,
[data-bot="laundry-systems-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="laundry-systems-desk"] *,
  [data-bot="laundry-systems-desk"] *::before,
  [data-bot="laundry-systems-desk"] *::after {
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

type HouseFilter = LaundryHouseId | 'all';
type CategoryFilter = LaundryCategory | 'all';

function readInitial(hideLindon: boolean): LaundryState {
  if (typeof window === 'undefined') return starterLaundryState({ hideLindon });
  try {
    return loadLaundryDesk(window.localStorage, { hideLindon });
  } catch {
    return starterLaundryState({ hideLindon });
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

function statusTone(status: ListedLaundryCheckpoint['status']): string {
  if (status === 'overdue') return 'var(--uml-gold)';
  if (status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'current') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedLaundryCheckpoint): string {
  if (row.status === 'unlogged' || row.nextDueIso == null) return 'No service date recorded';
  if (row.status === 'overdue') return `Overdue since ${row.nextDueIso}`;
  if (row.daysRemaining === 0) return `Due ${row.nextDueIso}`;
  return `Next due ${row.nextDueIso}`;
}

function CheckpointCard({
  row,
  today,
  onLog,
}: {
  row: ListedLaundryCheckpoint;
  today: string;
  onLog: (draft: LaundryLogDraft) => void;
}) {
  const [kind, setKind] = React.useState<LaundryKind>('check');
  const [date, setDate] = React.useState(today);
  const [technician, setTechnician] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [cost, setCost] = React.useState('');

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onLog({
      checkpointId: row.id,
      kind,
      servicedIso: date,
      technician,
      notes,
      costUsd: cost.trim() === '' ? null : cost,
    });
  }

  return (
    <article
      className={`rounded-2xl border bg-[var(--uml-bg)] p-4 ${row.safety && row.status !== 'current' ? 'border-[var(--uml-gold)]' : 'border-[var(--uml-line)]'}`}
      data-bot={`laundry-checkpoint-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-status={row.status}
      data-safety={row.safety ? 'yes' : 'no'}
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
      <form className="mt-4" data-bot={`laundry-log-form-${row.id}`} onSubmit={onSubmit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Service date
            <input
              type="date"
              className={field}
              data-bot={`laundry-date-${row.id}`}
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Kind
            <select
              className={field}
              data-bot={`laundry-kind-${row.id}`}
              value={kind}
              onChange={(event) => setKind(event.target.value as LaundryKind)}
            >
              {LAUNDRY_KINDS.map((id) => (
                <option key={id} value={id}>
                  {KIND_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Technician
            <input
              type="text"
              className={field}
              autoComplete="off"
              data-bot={`laundry-tech-${row.id}`}
              value={technician}
              placeholder="Optional"
              onChange={(event) => setTechnician(event.target.value)}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Cost USD
            <input
              type="text"
              inputMode="decimal"
              className={field}
              autoComplete="off"
              data-bot={`laundry-cost-${row.id}`}
              value={cost}
              placeholder="Optional"
              onChange={(event) => setCost(event.target.value)}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
            Notes
            <input
              type="text"
              className={field}
              autoComplete="off"
              data-bot={`laundry-notes-${row.id}`}
              value={notes}
              placeholder="What was checked, swapped, or cleaned"
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
        </div>
        <button type="submit" data-bot={`laundry-log-${row.id}`} className={`${chipOn} mt-4`}>
          Log service
        </button>
      </form>
    </article>
  );
}

function LogRow({ entry, onDelete }: { entry: ListedLaundryEntry; onDelete: (id: string) => void }) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] p-4"
      data-bot={`laundry-entry-${entry.id}`}
      data-house={entry.house}
      data-kind={entry.kind}
    >
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {entry.houseLabel} · {entry.kindLabel} · {entry.categoryLabel} · {entry.servicedIso}
      </p>
      <h3 className="mt-2 text-lg">{entry.label}</h3>
      {entry.technician ? <p className="mt-2 text-sm text-[var(--uml-muted)]">Technician: {entry.technician}</p> : null}
      {entry.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{entry.notes}</p> : null}
      {entry.costUsd != null ? <p className="mt-2 text-sm text-[var(--uml-muted)]">Cost USD: {entry.costUsd}</p> : null}
      <button
        type="button"
        data-bot={`laundry-entry-delete-${entry.id}`}
        className={`${chipIdle} mt-3`}
        onClick={() => onDelete(entry.id)}
      >
        Delete log
      </button>
    </article>
  );
}

export function LaundrySystemsDesk({ hideLindon = false, todayIso }: LaundrySystemsDeskProps) {
  const today = React.useMemo(() => resolveLaundryToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<LaundryState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleLaundryHouses(hideLindon);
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
  const summary = React.useMemo(() => summarizeLaundry(state, auditQuery), [state, auditQuery]);
  const alerts = React.useMemo(() => listLaundryAlerts(state, auditQuery), [state, auditQuery]);
  const checkpoints = React.useMemo(() => listLaundryCheckpoints(state, screenQuery), [state, screenQuery]);
  const entries = React.useMemo(() => listLaundryEntries(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatLaundryBrief(state, auditQuery), [state, auditQuery]);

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
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveLaundryDesk(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onLog(draft: LaundryLogDraft) {
    const result = logLaundryService(state, draft, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(laundryRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Service logged.');
  }

  function onDelete(id: string) {
    const result = deleteLaundryEntry(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(laundryRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Service log removed.');
  }

  function onReset() {
    setState(resetVisibleLaundry(state, { hideLindon, todayIso: today }));
    setNotice('Visible checkpoints reset.');
  }

  function exportCsv() {
    download(`uml-laundry-systems-${today}.csv`, 'text/csv;charset=utf-8', exportLaundryCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-laundry-systems-${today}.json`, 'application/json;charset=utf-8', exportLaundryJson(state, auditQuery));
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Laundry brief copied.');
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
      setNotice(fallback ? 'Laundry brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="laundry-systems-desk"
      data-storage-key={LAUNDRY_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="Laundry systems desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Laundry, dryer vents, and supply hoses</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{laundryDeskLead(hideLindon)}</p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3" data-bot="laundry-kpis" aria-label="Laundry summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="laundry-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="laundry-kpi-current" data-count={summary.current}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Current</p>
          <p className="uml-num mt-1 text-3xl">{summary.current}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="laundry-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due Soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="laundry-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="laundry-kpi-unlogged" data-count={summary.unlogged}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unlogged</p>
          <p className="uml-num mt-1 text-3xl">{summary.unlogged}</p>
        </div>
        <div
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          data-bot="laundry-kpi-safety"
          data-count={summary.safetyAlerts}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Fire and flood alerts</p>
          <p className="uml-num mt-1 text-3xl">{summary.safetyAlerts}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {LAUNDRY_DUE_SOON_DAYS} days or fewer remain. Overdue means the last service is older than the cadence. Unlogged means no service date has been recorded. Dryer-vent and supply-hose items stay on the fire and flood list until they are current.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="laundry-house-filters">
        <button
          type="button"
          data-bot="laundry-house-all"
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
            data-bot={`laundry-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="laundry-category-filters">
        <button
          type="button"
          data-bot="laundry-category-all"
          aria-pressed={category === 'all'}
          className={category === 'all' ? chipOn : chipIdle}
          onClick={() => setCategory('all')}
        >
          All categories
        </button>
        {LAUNDRY_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`laundry-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="laundry-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy brief'}
        </button>
        <button type="button" data-bot="laundry-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="laundry-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="laundry-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="laundry-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="laundry-brief"
        aria-label="Laundry safety and service brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="laundry-alerts">
        <h3 className="font-display text-2xl">Fire and flood alerts</h3>
        {alerts.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No open fire or flood alerts.</p> : null}
        {alerts.map((alert) => (
          <p key={alert.id} className="text-sm text-[var(--uml-muted)]" data-bot={`laundry-alert-${alert.id}`} data-status={alert.status}>
            {alert.houseLabel} · {alert.categoryLabel} · {alert.statusLabel}
            {alert.nextDueIso ? ` · due ${alert.nextDueIso}` : ''}
          </p>
        ))}
      </section>

      <section className="mt-8 space-y-3" data-bot="laundry-checkpoints">
        <h3 className="font-display text-2xl">Checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointCard key={row.id} row={row} today={today} onLog={onLog} />
        ))}
      </section>

      <section className="mt-8" data-bot="laundry-logs">
        <h3 className="font-display text-2xl">Service history</h3>
        <div className="mt-3 space-y-3">
          {entries.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No service logs yet.</p> : null}
          {entries.map((entry) => (
            <LogRow key={entry.id} entry={entry} onDelete={onDelete} />
          ))}
        </div>
      </section>
    </section>
  );
}
