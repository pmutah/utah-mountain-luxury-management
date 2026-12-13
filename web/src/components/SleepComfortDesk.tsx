/**
 * Side 1 owner desk for bedding, mattresses, pillows, and sleep-quality turnover.
 *
 * River, Ranch, and Lindon each keep the sleep zones that are actually in that
 * house. Starter checkpoints stay uninspected and the audit log starts empty.
 * A partner session passes `hideLindon` and never sees that house. Persists
 * through saveSleepComfort at uml-sleep-comfort-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABEL,
  HOUSE_AREA,
  HOUSE_LABEL,
  HOUSE_PILL,
  RESULT_LABEL,
  SLEEP_COMFORT_STORAGE_KEY,
  SLEEP_HONESTY_NOTICE,
  addSleepCheckpoint,
  categoriesForHouse,
  categoriesOnDesk,
  deleteSleepLog,
  exportSleepCsv,
  exportSleepJson,
  formatSleepBriefText,
  listSleepCheckpoints,
  listSleepLogs,
  loadSleepComfort,
  recordSleepAudit,
  removeSleepCheckpoint,
  resetVisibleSleep,
  resolveSleepToday,
  saveSleepComfort,
  setSleepNote,
  sleepCapacityLine,
  sleepComfortDeskLead,
  sleepKpis,
  sleepRefusalMessage,
  starterSleepState,
  visibleSleepHouses,
  type ListedSleepCheckpoint,
  type ListedSleepLog,
  type SleepAuditResult,
  type SleepCadenceStatus,
  type SleepCategory,
  type SleepHouseId,
  type SleepState,
  type SleepWriteResult,
} from '../lib/sleep-comfort-desk';

export type SleepComfortDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="sleep-comfort-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="sleep-comfort-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="sleep-comfort-desk"] button,
[data-bot="sleep-comfort-desk"] input,
[data-bot="sleep-comfort-desk"] select,
[data-bot="sleep-comfort-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="sleep-comfort-desk"] *,
  [data-bot="sleep-comfort-desk"] *::before,
  [data-bot="sleep-comfort-desk"] *::after {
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

type HouseFilter = SleepHouseId | 'all';
type CategoryFilter = SleepCategory | 'all';

type CheckpointDraft = {
  house: SleepHouseId;
  category: SleepCategory;
  zone: string;
  label: string;
  cadence: string;
  notes: string;
};

const AUDIT_BUTTONS: readonly { result: SleepAuditResult; bot: string }[] = [
  { result: 'comfort_pass', bot: 'pass' },
  { result: 'replace_soon', bot: 'replace-soon' },
  { result: 'replaced', bot: 'replaced' },
];

function firstCategory(house: SleepHouseId): SleepCategory {
  return categoriesForHouse(house)[0] ?? 'mattress_rotation';
}

function blankDraft(hideLindon: boolean): CheckpointDraft {
  const house = visibleSleepHouses(hideLindon)[0] ?? 'river';
  return { house, category: firstCategory(house), zone: '', label: '', cadence: '', notes: '' };
}

function readInitial(hideLindon: boolean): SleepState {
  if (typeof window === 'undefined') return starterSleepState({ hideLindon });
  try {
    return loadSleepComfort(window.localStorage, { hideLindon });
  } catch {
    return starterSleepState({ hideLindon });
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

function statusTone(status: SleepCadenceStatus): string {
  if (status === 'overdue' || status === 'replace_planned') return 'var(--uml-gold)';
  if (status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'current') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedSleepCheckpoint): string {
  if (row.status === 'uninspected' || row.lastCheckedIso == null) return 'No inspection date recorded';
  if (row.status === 'replace_planned') {
    return `Replacement planned since ${row.lastCheckedIso}. Next due ${row.nextDueIso ?? 'unscheduled'}`;
  }
  if (row.status === 'overdue') return `Overdue since ${row.nextDueIso ?? 'the cadence date'}`;
  if (row.status === 'due_soon') return `Due soon. Next due ${row.nextDueIso ?? 'unscheduled'}`;
  return `Current. Next due ${row.nextDueIso ?? 'unscheduled'}`;
}

function CheckpointRow({
  row,
  onAudit,
  onNotes,
  onRemove,
}: {
  row: ListedSleepCheckpoint;
  onAudit: (id: string, result: SleepAuditResult) => void;
  onNotes: (id: string, value: string) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`sleep-checkpoint-${row.id}`}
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
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.conditionLabel}</p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{row.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {row.cadenceDays} days · {timingLine(row)}
      </p>
      <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Notes
        <input
          type="text"
          className={field}
          autoComplete="off"
          data-bot={`sleep-notes-${row.id}`}
          value={row.notes}
          placeholder="Rotated, or a swapped waterproof encasement"
          onChange={(event) => onNotes(row.id, event.target.value)}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        {AUDIT_BUTTONS.map((button) => (
          <button
            key={button.result}
            type="button"
            data-bot={`sleep-audit-${button.bot}-${row.id}`}
            className={button.result === 'comfort_pass' ? chipOn : chipIdle}
            onClick={() => onAudit(row.id, button.result)}
          >
            {RESULT_LABEL[button.result]}
          </button>
        ))}
        {row.custom ? (
          <button type="button" data-bot={`sleep-remove-${row.id}`} className={chipIdle} onClick={() => onRemove(row.id)}>
            Remove custom checkpoint
          </button>
        ) : null}
      </div>
    </article>
  );
}

function LogRow({ log, onDelete }: { log: ListedSleepLog; onDelete: (id: string) => void }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`sleep-log-${log.id}`} data-house={log.house}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.categoryLabel} · {log.resultLabel} · {log.loggedIso ?? 'date not recorded'}
      </p>
      <h3 className="mt-2 text-lg">{log.label}</h3>
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
      <button type="button" data-bot={`sleep-log-delete-${log.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(log.id)}>
        Delete log
      </button>
    </article>
  );
}

function Kpi({ bot, label, count }: { bot: string; label: string; count: number }) {
  return (
    <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot={bot} data-count={count}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{label}</p>
      <p className="uml-num mt-1 text-3xl">{count}</p>
    </div>
  );
}

export function SleepComfortDesk({ hideLindon = false, todayIso }: SleepComfortDeskProps) {
  const today = React.useMemo(() => resolveSleepToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<SleepState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [draft, setDraft] = React.useState<CheckpointDraft>(() => blankDraft(hideLindon));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleSleepHouses(hideLindon);
  const categories = categoriesOnDesk(hideLindon);
  const activeCategory: CategoryFilter = categories.includes(category as SleepCategory) || category === 'all' ? category : 'all';
  const screenQuery = React.useMemo(
    () => ({ hideLindon, todayIso: today, house: activeHouse, category: activeCategory }),
    [hideLindon, today, activeHouse, activeCategory],
  );
  const auditQuery = React.useMemo(() => ({ hideLindon, todayIso: today }), [hideLindon, today]);
  const kpis = React.useMemo(() => sleepKpis(state, screenQuery), [state, screenQuery]);
  const checkpoints = React.useMemo(() => listSleepCheckpoints(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listSleepLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatSleepBriefText(state, auditQuery), [state, auditQuery]);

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
    setDraft(blankDraft(hideLindon));
    setNotice('');
  }, [hideLindon, todayIso]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveSleepComfort(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function apply(next: SleepWriteResult, success: string) {
    if (!next.ok) {
      setNotice(sleepRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setNotice(success);
  }

  function onAudit(id: string, result: SleepAuditResult) {
    apply(recordSleepAudit(state, id, result, { hideLindon, todayIso: today }), 'Sleep-comfort audit saved.');
  }

  function onNotes(id: string, value: string) {
    const next = setSleepNote(state, id, value, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(sleepRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
  }

  function onRemove(id: string) {
    apply(removeSleepCheckpoint(state, id, { hideLindon, todayIso: today }), 'Custom checkpoint removed.');
  }

  function onDeleteLog(id: string) {
    apply(deleteSleepLog(state, id, { hideLindon, todayIso: today }), 'Audit log row removed.');
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = addSleepCheckpoint(
      state,
      {
        house: draft.house,
        category: draft.category,
        zone: draft.zone,
        label: draft.label,
        notes: draft.notes,
        cadenceDays: draft.cadence.trim() === '' ? null : draft.cadence,
      },
      { hideLindon, todayIso: today },
    );
    if (!next.ok) {
      setNotice(sleepRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setDraft({ ...blankDraft(hideLindon), house: draft.house, category: draft.category });
    setNotice('Custom sleep checkpoint added.');
  }

  function onReset() {
    setState(resetVisibleSleep(state, { hideLindon }));
    setNotice('Visible sleep checkpoints reset.');
  }

  function exportCsv() {
    download(`uml-sleep-comfort-${today}.csv`, 'text/csv;charset=utf-8', exportSleepCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-sleep-comfort-${today}.json`, 'application/json;charset=utf-8', exportSleepJson(state, auditQuery));
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Sleep-surface brief copied.');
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
      setNotice(fallback ? 'Sleep-surface brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  function changeHouse(nextHouse: SleepHouseId) {
    const allowed = categoriesForHouse(nextHouse);
    const nextCategory = allowed.includes(draft.category) ? draft.category : firstCategory(nextHouse);
    setDraft({ ...draft, house: nextHouse, category: nextCategory });
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="sleep-comfort-desk"
      data-storage-key={SLEEP_COMFORT_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="Sleep comfort desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Bedding, mattresses, pillows, and sleep quality</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{sleepComfortDeskLead(hideLindon)}</p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{SLEEP_HONESTY_NOTICE}</p>
      </header>

      <div className="mt-4 space-y-2">
        {houses.map((id) => (
          <p key={id} className="text-sm leading-6 text-[var(--uml-muted)]" data-bot={`sleep-area-${id}`}>
            {HOUSE_LABEL[id]}. {sleepCapacityLine(id)} {HOUSE_AREA[id]}
          </p>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-6" data-bot="sleep-kpis" aria-label="Sleep comfort summary">
        <Kpi bot="sleep-kpi-total" label="Checkpoints" count={kpis.total} />
        <Kpi bot="sleep-kpi-uninspected" label="Uninspected" count={kpis.uninspected} />
        <Kpi bot="sleep-kpi-current" label="Current" count={kpis.current} />
        <Kpi bot="sleep-kpi-due-soon" label="Due soon" count={kpis.dueSoon} />
        <Kpi bot="sleep-kpi-overdue" label="Overdue" count={kpis.overdue} />
        <Kpi bot="sleep-kpi-replace" label="Replace planned" count={kpis.replacePlanned} />
      </div>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="sleep-house-filters">
        <button type="button" data-bot="sleep-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`sleep-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_PILL[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="sleep-category-filters">
        <button
          type="button"
          data-bot="sleep-category-all"
          aria-pressed={activeCategory === 'all'}
          className={activeCategory === 'all' ? chipOn : chipIdle}
          onClick={() => setCategory('all')}
        >
          All categories
        </button>
        {categories.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`sleep-category-${id}`}
            aria-pressed={activeCategory === id}
            className={activeCategory === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="sleep-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy Brief'}
        </button>
        <button type="button" data-bot="sleep-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="sleep-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="sleep-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset Visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="sleep-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="sleep-brief"
        aria-label="Sleep-surface and protector audit brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="sleep-checkpoints">
        <h3 className="font-display text-2xl">Sleep-surface checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No sleep checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointRow key={row.id} row={row} onAudit={onAudit} onNotes={onNotes} onRemove={onRemove} />
        ))}
      </section>

      <section className="mt-8" data-bot="sleep-add-checkpoint">
        <form className="rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={onAdd}>
          <h3 className="font-display text-2xl">Add a room or zone</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select className={field} data-bot="sleep-draft-house" value={draft.house} onChange={(event) => changeHouse(event.target.value as SleepHouseId)}>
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
                data-bot="sleep-draft-category"
                value={draft.category}
                onChange={(event) => setDraft({ ...draft, category: event.target.value as SleepCategory })}
              >
                {categoriesForHouse(draft.house).map((id) => (
                  <option key={id} value={id}>
                    {CATEGORY_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Zone
              <input type="text" required className={field} data-bot="sleep-draft-zone" value={draft.zone} onChange={(event) => setDraft({ ...draft, zone: event.target.value })} />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Cadence days
              <input
                type="text"
                inputMode="numeric"
                className={field}
                data-bot="sleep-draft-cadence"
                value={draft.cadence}
                placeholder="Blank uses the category cadence"
                onChange={(event) => setDraft({ ...draft, cadence: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Checkpoint
              <input type="text" required className={field} data-bot="sleep-draft-label" value={draft.label} onChange={(event) => setDraft({ ...draft, label: event.target.value })} />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Notes
              <input type="text" className={field} data-bot="sleep-draft-notes" value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
            </label>
          </div>
          <button type="submit" data-bot="sleep-draft-save" className={`${chipOn} mt-4`}>
            Add checkpoint
          </button>
        </form>
      </section>

      <section className="mt-8" data-bot="sleep-logs">
        <h3 className="font-display text-2xl">Sleep-comfort audit log</h3>
        <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="sleep-log-count">
          {logs.length === 0 ? 'No sleep-comfort audit logs yet.' : `${logs.length} audit log rows in this view.`}
        </p>
        <div className="mt-3 space-y-3">
          {logs.map((log) => (
            <LogRow key={log.id} log={log} onDelete={onDeleteLog} />
          ))}
        </div>
      </section>
    </section>
  );
}
