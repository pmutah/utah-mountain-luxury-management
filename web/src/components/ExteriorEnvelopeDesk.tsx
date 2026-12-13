/**
 * Side 1 owner desk for roof, gutter, deck, fence, and exterior-envelope inspections.
 *
 * River, Ranch, and Lindon each keep their own weather-envelope checkpoints.
 * Inspection dates stay blank until an owner records one. A partner session
 * passes `hideLindon` and never sees Lindon checkpoints, logs, or exports.
 * Persists through saveExteriorEnvelope at uml-exterior-envelope-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABEL,
  CONDITION_LABEL,
  ENVELOPE_CATEGORIES,
  ENVELOPE_CONDITIONS,
  ENVELOPE_DUE_SOON_DAYS,
  ENVELOPE_SEASONS,
  ENVELOPE_STORAGE_KEY,
  HOUSE_CHIP,
  HOUSE_LABEL,
  SEASON_LABEL,
  categoriesForHouse,
  deleteEnvelopeLog,
  envelopeDeskLead,
  envelopeRefusalMessage,
  exportEnvelopeCsv,
  exportEnvelopeJson,
  formatEnvelopeBriefText,
  isoToEnvelopeSeason,
  listEnvelopeCheckpoints,
  listEnvelopeLogs,
  loadExteriorEnvelope,
  logEnvelopeInspection,
  resetVisibleEnvelope,
  resolveEnvelopeToday,
  saveExteriorEnvelope,
  starterEnvelopeState,
  summarizeEnvelope,
  visibleEnvelopeHouses,
  type EnvelopeCategory,
  type EnvelopeCondition,
  type EnvelopeHouseId,
  type EnvelopeLogDraft,
  type EnvelopeSeason,
  type EnvelopeState,
  type ListedEnvelopeCheckpoint,
  type ListedEnvelopeLog,
} from '../lib/exterior-envelope';

export type ExteriorEnvelopeDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="exterior-envelope-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="exterior-envelope-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="exterior-envelope-desk"] button,
[data-bot="exterior-envelope-desk"] input,
[data-bot="exterior-envelope-desk"] select,
[data-bot="exterior-envelope-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="exterior-envelope-desk"] *,
  [data-bot="exterior-envelope-desk"] *::before,
  [data-bot="exterior-envelope-desk"] *::after {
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

const QUICK: readonly { id: EnvelopeCondition; bot: string; text: string }[] = [
  { id: 'pass', bot: 'pass', text: 'Log pass' },
  { id: 'watch', bot: 'watch', text: 'Log watch' },
  { id: 'needs_repair', bot: 'repair', text: 'Log repair' },
];

type HouseFilter = EnvelopeHouseId | 'all';
type CategoryFilter = EnvelopeCategory | 'all';
type SeasonFilter = EnvelopeSeason | 'all';

type Draft = {
  house: EnvelopeHouseId;
  category: EnvelopeCategory;
  season: EnvelopeSeason;
  checkpointId: string;
  condition: EnvelopeCondition;
  contractor: string;
  notes: string;
  inspectedIso: string;
  cost: string;
};

function blankDraft(hideLindon: boolean, today: string): Draft {
  const house = visibleEnvelopeHouses(hideLindon)[0] ?? 'river';
  return {
    house,
    category: categoriesForHouse(house)[0] ?? 'roof_flashing',
    season: isoToEnvelopeSeason(today),
    checkpointId: '',
    condition: 'pass',
    contractor: '',
    notes: '',
    inspectedIso: today,
    cost: '',
  };
}

function readInitial(hideLindon: boolean): EnvelopeState {
  if (typeof window === 'undefined') return starterEnvelopeState({ hideLindon });
  try {
    return loadExteriorEnvelope(window.localStorage, { hideLindon });
  } catch {
    return starterEnvelopeState({ hideLindon });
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

function statusTone(status: ListedEnvelopeCheckpoint['status']): string {
  if (status === 'overdue' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'current') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function conditionTone(condition: EnvelopeCondition | null): string {
  if (condition === 'needs_repair' || condition === 'watch') return 'var(--uml-gold)';
  if (condition === 'pass') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedEnvelopeCheckpoint): string {
  if (row.status === 'unlogged' || row.nextDueIso == null) return 'No inspection date recorded';
  if (row.status === 'overdue') return `Overdue · next due was ${row.nextDueIso}`;
  if (row.daysRemaining === 0) return `Due today · ${row.nextDueIso}`;
  if (row.daysRemaining == null) return `Next due ${row.nextDueIso}`;
  return `Next due ${row.nextDueIso} · ${row.daysRemaining} days left`;
}

function CheckpointCard({
  row,
  onQuick,
}: {
  row: ListedEnvelopeCheckpoint;
  onQuick: (id: string, condition: EnvelopeCondition) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`envelope-checkpoint-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-season={row.season}
      data-status={row.status}
      data-condition={row.condition ?? 'ungraded'}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.houseLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.seasonLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.zone}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(row.status) }} data-bot={`envelope-status-${row.id}`}>
          {row.statusLabel}
        </p>
        <p
          className="text-[10px] uppercase tracking-[0.16em]"
          style={{ color: conditionTone(row.condition) }}
          data-bot={`envelope-condition-${row.id}`}
        >
          {row.conditionLabel}
        </p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{row.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {row.cadenceDays} days · {timingLine(row)}
      </p>
      {row.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{row.notes}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {QUICK.map((action) => (
          <button
            key={action.id}
            type="button"
            data-bot={`envelope-quick-${action.bot}-${row.id}`}
            className={action.id === 'needs_repair' ? chipIdle : chipOn}
            onClick={() => onQuick(row.id, action.id)}
          >
            {action.text}
          </button>
        ))}
      </div>
    </article>
  );
}

function LogRow({ log, onDelete }: { log: ListedEnvelopeLog; onDelete: (id: string) => void }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`envelope-log-${log.id}`} data-house={log.house} data-condition={log.condition}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.seasonLabel} · {log.categoryLabel} · {log.inspectedIso ?? 'date not recorded'}
      </p>
      <h3 className="mt-2 text-lg">{log.conditionLabel}</h3>
      {log.contractor ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.contractor}</p> : null}
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
      {log.costUsd != null ? <p className="mt-2 text-sm text-[var(--uml-muted)]">USD {log.costUsd.toFixed(2)}</p> : null}
      <button type="button" data-bot={`envelope-log-delete-${log.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(log.id)}>
        Delete log
      </button>
    </article>
  );
}

export function ExteriorEnvelopeDesk({ hideLindon = false, todayIso }: ExteriorEnvelopeDeskProps) {
  const today = React.useMemo(() => resolveEnvelopeToday(todayIso), [todayIso]);
  const detected = React.useMemo(() => isoToEnvelopeSeason(today), [today]);
  const [state, setState] = React.useState<EnvelopeState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [season, setSeason] = React.useState<SeasonFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon, today));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleEnvelopeHouses(hideLindon);
  const draftCategories = categoriesForHouse(draft.house);
  const screenQuery = React.useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      house: activeHouse,
      category,
      season,
    }),
    [hideLindon, today, activeHouse, category, season],
  );
  const auditQuery = React.useMemo(() => ({ hideLindon, todayIso: today }), [hideLindon, today]);
  const summary = React.useMemo(() => summarizeEnvelope(state, screenQuery), [state, screenQuery]);
  const checkpoints = React.useMemo(() => listEnvelopeCheckpoints(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listEnvelopeLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatEnvelopeBriefText(state, auditQuery), [state, auditQuery]);
  const draftCheckpoints = React.useMemo(
    () =>
      listEnvelopeCheckpoints(state, {
        hideLindon,
        todayIso: today,
        house: draft.house,
        category: draft.category,
        season: draft.season,
      }),
    [state, hideLindon, today, draft.house, draft.category, draft.season],
  );
  const selectedCheckpoint = draftCheckpoints.some((row) => row.id === draft.checkpointId) ? draft.checkpointId : '';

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
    const nextToday = resolveEnvelopeToday(todayIso);
    setState(readInitial(hideLindon));
    setHouse('all');
    setCategory('all');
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
    saveExteriorEnvelope(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onQuick(id: string, condition: EnvelopeCondition) {
    const row = state.checkpoints.find((item) => item.id === id);
    if (!row) {
      setNotice(envelopeRefusalMessage('not_found'));
      return;
    }
    const result = logEnvelopeInspection(
      state,
      {
        checkpointId: id,
        house: row.house,
        category: row.category,
        season: row.season,
        condition,
        inspectedIso: today,
      },
      { hideLindon, todayIso: today },
    );
    if (!result.ok) {
      setNotice(envelopeRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Inspection logged.');
  }

  function onDelete(id: string) {
    const result = deleteEnvelopeLog(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(envelopeRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Inspection log removed.');
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: EnvelopeLogDraft = {
      checkpointId: selectedCheckpoint || null,
      house: draft.house,
      category: draft.category,
      season: draft.season,
      condition: draft.condition,
      contractor: draft.contractor,
      notes: draft.notes,
      inspectedIso: draft.inspectedIso,
      costUsd: draft.cost,
    };
    const result = logEnvelopeInspection(state, payload, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(envelopeRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setDraft({ ...blankDraft(hideLindon, today), house: draft.house, category: draft.category, season: draft.season });
    setNotice('Inspection logged.');
  }

  function onReset() {
    setState(resetVisibleEnvelope(state, { hideLindon, todayIso: today }));
    setNotice('Visible checkpoints reset.');
  }

  function exportCsv() {
    download(`uml-exterior-envelope-${today}.csv`, 'text/csv;charset=utf-8', exportEnvelopeCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-exterior-envelope-${today}.json`, 'application/json;charset=utf-8', exportEnvelopeJson(state, auditQuery));
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Walk-list copied.');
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
      setNotice(fallback ? 'Walk-list copied.' : 'Clipboard was blocked. The walk-list is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="exterior-envelope-desk"
      data-storage-key={ENVELOPE_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-season={detected}
      aria-label="Exterior envelope inspection desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Roof, gutters, decking, and exterior envelope</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{envelopeDeskLead(hideLindon)}</p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">Season focus: {SEASON_LABEL[detected]}</p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" data-bot="envelope-kpis" aria-label="Envelope summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="envelope-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Total Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="envelope-kpi-current" data-count={summary.current}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Current</p>
          <p className="uml-num mt-1 text-3xl">{summary.current}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="envelope-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due Soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="envelope-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="envelope-kpi-unlogged" data-count={summary.unlogged}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unlogged</p>
          <p className="uml-num mt-1 text-3xl">{summary.unlogged}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="envelope-kpi-needs-repair" data-count={summary.needsRepair}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Needs Repair</p>
          <p className="uml-num mt-1 text-3xl">{summary.needsRepair}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {ENVELOPE_DUE_SOON_DAYS} days or fewer remain in the cadence. Overdue means the last inspection is older than the cadence. Unlogged means no inspection date has been recorded.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="envelope-house-filters">
        <button type="button" data-bot="envelope-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`envelope-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="envelope-category-filters">
        <button type="button" data-bot="envelope-category-all" aria-pressed={category === 'all'} className={category === 'all' ? chipOn : chipIdle} onClick={() => setCategory('all')}>
          All categories
        </button>
        {ENVELOPE_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`envelope-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="envelope-season-filters">
        <button type="button" data-bot="envelope-season-all" aria-pressed={season === 'all'} className={season === 'all' ? chipOn : chipIdle} onClick={() => setSeason('all')}>
          All seasons
        </button>
        {ENVELOPE_SEASONS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`envelope-season-${id}`}
            aria-pressed={season === id}
            className={season === id ? chipOn : chipIdle}
            onClick={() => setSeason(id)}
          >
            {SEASON_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="envelope-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy Walk-List'}
        </button>
        <button type="button" data-bot="envelope-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="envelope-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="envelope-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset Visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="envelope-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="envelope-brief"
        aria-label="Exterior envelope walk-list"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="envelope-checkpoints">
        <h3 className="font-display text-2xl">Inspection checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointCard key={row.id} row={row} onQuick={onQuick} />
        ))}
      </section>

      <section className="mt-8" data-bot="envelope-logs">
        <h3 className="font-display text-2xl">Inspection and repair log</h3>
        <div className="mt-3 space-y-3">
          {logs.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No inspections recorded yet.</p> : null}
          {logs.map((log) => (
            <LogRow key={log.id} log={log} onDelete={onDelete} />
          ))}
        </div>
        <form className="mt-4 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="envelope-add-log" onSubmit={onAdd}>
          <h3 className="font-display text-2xl">Log inspection or repair</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select
                className={field}
                data-bot="envelope-log-house"
                value={draft.house}
                onChange={(event) => {
                  const nextHouse = event.target.value as EnvelopeHouseId;
                  const nextCategories = categoriesForHouse(nextHouse);
                  const nextCategory = nextCategories.includes(draft.category) ? draft.category : (nextCategories[0] ?? 'roof_flashing');
                  setDraft({ ...draft, house: nextHouse, category: nextCategory, checkpointId: '' });
                }}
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
                data-bot="envelope-log-category"
                value={draft.category}
                onChange={(event) => setDraft({ ...draft, category: event.target.value as EnvelopeCategory, checkpointId: '' })}
              >
                {draftCategories.map((id) => (
                  <option key={id} value={id}>
                    {CATEGORY_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Season
              <select
                className={field}
                data-bot="envelope-log-season"
                value={draft.season}
                onChange={(event) => setDraft({ ...draft, season: event.target.value as EnvelopeSeason, checkpointId: '' })}
              >
                {ENVELOPE_SEASONS.map((id) => (
                  <option key={id} value={id}>
                    {SEASON_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Condition
              <select
                className={field}
                data-bot="envelope-log-condition"
                value={draft.condition}
                onChange={(event) => setDraft({ ...draft, condition: event.target.value as EnvelopeCondition })}
              >
                {ENVELOPE_CONDITIONS.map((id) => (
                  <option key={id} value={id}>
                    {CONDITION_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Checkpoint
              <select
                className={field}
                data-bot="envelope-log-checkpoint"
                value={selectedCheckpoint}
                onChange={(event) => setDraft({ ...draft, checkpointId: event.target.value })}
              >
                <option value="">This inspection only</option>
                {draftCheckpoints.map((row) => (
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
                data-bot="envelope-log-date"
                value={draft.inspectedIso}
                onChange={(event) => setDraft({ ...draft, inspectedIso: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Cost USD
              <input
                type="text"
                inputMode="decimal"
                className={field}
                data-bot="envelope-log-cost"
                value={draft.cost}
                placeholder="Optional"
                onChange={(event) => setDraft({ ...draft, cost: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Contractor
              <input
                type="text"
                className={field}
                data-bot="envelope-log-contractor"
                value={draft.contractor}
                placeholder="Optional"
                onChange={(event) => setDraft({ ...draft, contractor: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Notes
              <input
                type="text"
                className={field}
                data-bot="envelope-log-notes"
                value={draft.notes}
                placeholder="What was inspected or repaired"
                onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
              />
            </label>
          </div>
          <button type="submit" data-bot="envelope-log-save" className={`${chipOn} mt-4`}>
            Add inspection
          </button>
        </form>
      </section>
    </section>
  );
}
