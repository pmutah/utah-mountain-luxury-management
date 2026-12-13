/**
 * Side 1 owner desk for canyon and foothill good-neighbor stewardship.
 *
 * River, Ranch, and Lindon each keep their own courtesy checkpoints.
 * Check dates stay blank until an owner records one. A partner session
 * passes `hideLindon` and never sees Lindon checkpoints, advisories, or exports.
 * Persists through saveNeighborRelations at uml-neighbor-relations-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  ADVISORY_STATUS_LABEL,
  CATEGORY_LABEL,
  FOCUS_DETAIL,
  FOCUS_LABEL,
  HOUSE_CHIP,
  HOUSE_LABEL,
  NEIGHBOR_ADVISORY_STATUSES,
  NEIGHBOR_CATEGORIES,
  NEIGHBOR_DUE_SOON_DAYS,
  NEIGHBOR_STORAGE_KEY,
  STATUS_LABEL,
  checkNeighborCheckpoint,
  deleteNeighborAdvisory,
  exportNeighborCsv,
  exportNeighborJson,
  formatNeighborBriefText,
  listNeighborAdvisories,
  listNeighborCheckpoints,
  loadNeighborRelations,
  logNeighborAdvisory,
  neighborDeskLead,
  neighborRefusalMessage,
  neighborhoodFocus,
  resetVisibleNeighbor,
  resolveNeighborToday,
  saveNeighborRelations,
  starterNeighborState,
  summarizeNeighbor,
  visibleNeighborHouses,
  type ListedNeighborAdvisory,
  type ListedNeighborCheckpoint,
  type NeighborAdvisoryDraft,
  type NeighborAdvisoryStatus,
  type NeighborCategory,
  type NeighborHouseId,
  type NeighborState,
} from '../lib/neighbor-relations-desk';

export type NeighborRelationsDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="neighbor-relations-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="neighbor-relations-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="neighbor-relations-desk"] button,
[data-bot="neighbor-relations-desk"] input,
[data-bot="neighbor-relations-desk"] select,
[data-bot="neighbor-relations-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="neighbor-relations-desk"] *,
  [data-bot="neighbor-relations-desk"] *::before,
  [data-bot="neighbor-relations-desk"] *::after {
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

type HouseFilter = NeighborHouseId | 'all';
type CategoryFilter = NeighborCategory | 'all';

type Draft = {
  house: NeighborHouseId;
  category: NeighborCategory;
  status: NeighborAdvisoryStatus;
  loggedIso: string;
  summary: string;
};

function blankDraft(hideLindon: boolean, today: string): Draft {
  return {
    house: visibleNeighborHouses(hideLindon)[0] ?? 'river',
    category: 'parking_driveway_courtesy',
    status: 'open_followup',
    loggedIso: today,
    summary: '',
  };
}

function readInitial(hideLindon: boolean): NeighborState {
  if (typeof window === 'undefined') return starterNeighborState({ hideLindon });
  try {
    return loadNeighborRelations(window.localStorage, { hideLindon });
  } catch {
    return starterNeighborState({ hideLindon });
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

function statusTone(status: ListedNeighborCheckpoint['status']): string {
  if (status === 'overdue' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'current') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedNeighborCheckpoint): string {
  if (row.status === 'unverified' || row.nextDueIso == null) return 'No check recorded';
  if (row.status === 'overdue') return `Overdue · next due was ${row.nextDueIso}`;
  if (row.daysRemaining === 0) return `Due today · ${row.nextDueIso}`;
  if (row.daysRemaining == null) return `Next due ${row.nextDueIso}`;
  return `Next due ${row.nextDueIso} · ${row.daysRemaining} days left`;
}

function CheckpointCard({ row, onCheck }: { row: ListedNeighborCheckpoint; onCheck: (id: string) => void }) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`neighbor-checkpoint-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-status={row.status}
      data-result={row.result}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.houseLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.zone}</p>
        <p
          className="text-[10px] uppercase tracking-[0.16em]"
          style={{ color: statusTone(row.status) }}
          data-bot={`neighbor-status-${row.id}`}
        >
          {row.statusLabel}
        </p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{row.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {row.cadenceDays} days · {timingLine(row)}
      </p>
      {row.status === 'due_soon' || row.status === 'overdue' ? (
        <p className="mt-2 text-sm text-[var(--uml-muted)]">Last check: {STATUS_LABEL[row.result]}</p>
      ) : null}
      {row.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{row.notes}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot={`neighbor-check-${row.id}`} className={chipOn} onClick={() => onCheck(row.id)}>
          Check off
        </button>
      </div>
    </article>
  );
}

function AdvisoryRow({ row, onDelete }: { row: ListedNeighborAdvisory; onDelete: (id: string) => void }) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] p-4"
      data-bot={`neighbor-advisory-${row.id}`}
      data-house={row.house}
      data-status={row.status}
    >
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {row.houseLabel} · {row.categoryLabel} · {row.statusLabel} · {row.loggedIso}
      </p>
      {row.summary ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{row.summary}</p> : null}
      <button
        type="button"
        data-bot={`neighbor-advisory-delete-${row.id}`}
        className={`${chipIdle} mt-3`}
        onClick={() => onDelete(row.id)}
      >
        Delete advisory
      </button>
    </article>
  );
}

export function NeighborRelationsDesk({ hideLindon = false, todayIso }: NeighborRelationsDeskProps) {
  const today = React.useMemo(() => resolveNeighborToday(todayIso), [todayIso]);
  const focus = React.useMemo(() => neighborhoodFocus(today), [today]);
  const [state, setState] = React.useState<NeighborState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon, today));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleNeighborHouses(hideLindon);
  const draftHouse = houses.includes(draft.house) ? draft.house : (houses[0] ?? 'river');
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
  const summary = React.useMemo(() => summarizeNeighbor(state, screenQuery), [state, screenQuery]);
  const checkpoints = React.useMemo(() => listNeighborCheckpoints(state, screenQuery), [state, screenQuery]);
  const advisories = React.useMemo(() => listNeighborAdvisories(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatNeighborBriefText(state, auditQuery), [state, auditQuery]);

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
    const nextToday = resolveNeighborToday(todayIso);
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
    saveNeighborRelations(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onCheck(id: string) {
    const result = checkNeighborCheckpoint(state, id, { checkedIso: today }, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(neighborRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Stewardship item checked off.');
  }

  function onDelete(id: string) {
    const result = deleteNeighborAdvisory(state, id, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(neighborRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Advisory removed.');
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: NeighborAdvisoryDraft = {
      house: draftHouse,
      category: draft.category,
      status: draft.status,
      loggedIso: draft.loggedIso,
      summary: draft.summary,
    };
    const result = logNeighborAdvisory(state, payload, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(neighborRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setDraft({ ...blankDraft(hideLindon, today), house: draftHouse, category: draft.category, status: draft.status });
    setNotice(draft.status === 'courtesy_sent' ? 'Courtesy follow-up logged.' : 'Neighborhood advisory logged.');
  }

  function onReset() {
    setState(resetVisibleNeighbor(state, { hideLindon, todayIso: today }));
    setNotice('Visible checkpoints reset.');
  }

  function exportCsv() {
    download(`uml-neighbor-relations-${today}.csv`, 'text/csv;charset=utf-8', exportNeighborCsv(state, auditQuery));
  }

  function exportJson() {
    download(
      `uml-neighbor-relations-${today}.json`,
      'application/json;charset=utf-8',
      exportNeighborJson(state, auditQuery),
    );
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Stewardship brief copied.');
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
      setNotice(fallback ? 'Stewardship brief copied.' : 'Clipboard was blocked. The stewardship brief is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="neighbor-relations-desk"
      data-storage-key={NEIGHBOR_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-focus={focus}
      aria-label="Good-neighbor stewardship"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Good-neighbor stewardship</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{neighborDeskLead(hideLindon)}</p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="neighbor-focus" data-focus={focus}>
          {FOCUS_LABEL[focus]}. {FOCUS_DETAIL[focus]}
        </p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" data-bot="neighbor-kpis" aria-label="Stewardship summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="neighbor-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          data-bot="neighbor-kpi-unverified"
          data-count={summary.unverified}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unverified</p>
          <p className="uml-num mt-1 text-3xl">{summary.unverified}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="neighbor-kpi-current" data-count={summary.current}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Current</p>
          <p className="uml-num mt-1 text-3xl">{summary.current}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="neighbor-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due Soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="neighbor-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
      </div>
      <p
        className="mt-3 text-sm text-[var(--uml-muted)]"
        data-bot="neighbor-kpi-advisories"
        data-open={summary.openFollowup}
        data-sent={summary.courtesySent}
        data-resolved={summary.resolved}
      >
        Due soon means {NEIGHBOR_DUE_SOON_DAYS} days or fewer remain in the cadence. Overdue means the last check is older than the cadence. Unverified means no check date has been recorded. {summary.openFollowup} open follow-ups · {summary.courtesySent} courtesy notes sent · {summary.resolved} resolved.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="neighbor-house-filters">
        <button type="button" data-bot="neighbor-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`neighbor-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="neighbor-category-filters">
        <button type="button" data-bot="neighbor-category-all" aria-pressed={category === 'all'} className={category === 'all' ? chipOn : chipIdle} onClick={() => setCategory('all')}>
          All categories
        </button>
        {NEIGHBOR_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`neighbor-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="neighbor-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy stewardship brief'}
        </button>
        <button type="button" data-bot="neighbor-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="neighbor-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="neighbor-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="neighbor-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="neighbor-brief"
        aria-label="Good-neighbor stewardship brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="neighbor-checkpoints">
        <h3 className="font-display text-2xl">Stewardship checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointCard key={row.id} row={row} onCheck={onCheck} />
        ))}
      </section>

      <section className="mt-8" data-bot="neighbor-advisories" data-count={advisories.length}>
        <h3 className="font-display text-2xl">Neighborhood advisory log</h3>
        <div className="mt-3 space-y-3">
          {advisories.length === 0 ? (
            <p className="text-sm text-[var(--uml-muted)]">No neighborhood advisories recorded yet.</p>
          ) : null}
          {advisories.map((row) => (
            <AdvisoryRow key={row.id} row={row} onDelete={onDelete} />
          ))}
        </div>
        <form className="mt-4 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="neighbor-add-advisory" onSubmit={onAdd}>
          <h3 className="font-display text-2xl">Log a neighborhood advisory</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select
                className={field}
                data-bot="neighbor-advisory-house"
                value={draftHouse}
                onChange={(event) => setDraft({ ...draft, house: event.target.value as NeighborHouseId })}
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
                data-bot="neighbor-advisory-category"
                value={draft.category}
                onChange={(event) => setDraft({ ...draft, category: event.target.value as NeighborCategory })}
              >
                {NEIGHBOR_CATEGORIES.map((id) => (
                  <option key={id} value={id}>
                    {CATEGORY_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Status
              <select
                className={field}
                data-bot="neighbor-advisory-status"
                value={draft.status}
                onChange={(event) => setDraft({ ...draft, status: event.target.value as NeighborAdvisoryStatus })}
              >
                {NEIGHBOR_ADVISORY_STATUSES.map((id) => (
                  <option key={id} value={id}>
                    {ADVISORY_STATUS_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Date
              <input
                type="date"
                className={field}
                data-bot="neighbor-advisory-date"
                value={draft.loggedIso}
                onChange={(event) => setDraft({ ...draft, loggedIso: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Summary
              <input
                type="text"
                className={field}
                data-bot="neighbor-advisory-summary"
                value={draft.summary}
                placeholder="What the courtesy follow-up was, with phones and prices left off"
                onChange={(event) => setDraft({ ...draft, summary: event.target.value })}
              />
            </label>
          </div>
          <button type="submit" data-bot="neighbor-advisory-save" className={`${chipOn} mt-4`}>
            Add advisory
          </button>
        </form>
      </section>
    </section>
  );
}
