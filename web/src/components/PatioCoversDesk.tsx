/**
 * Side 1 owner desk for patio furniture, outdoor cushions, umbrellas,
 * and weather-cover readiness.
 *
 * Inspection dates stay blank until an owner records them. A partner session
 * passes `hideLindon` and never sees Lindon checkpoints, logs, briefs, or
 * exports. Persists through savePatioCoversDesk at uml-patio-covers-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABEL,
  HOUSE_CHIP,
  PATIO_CATEGORIES,
  PATIO_COVERS_STORAGE_KEY,
  PATIO_DUE_SOON_DAYS,
  PATIO_STATUSES,
  PATIO_WEATHER_NOTICE,
  SEASON_DETAIL,
  SEASON_LABEL,
  STATUS_LABEL,
  addPatioCheckpoint,
  categoriesForPatio,
  deletePatioCheckpoint,
  deletePatioLog,
  exportPatioCsv,
  exportPatioJson,
  formatPatioBriefText,
  listPatioCheckpoints,
  listPatioLogs,
  loadPatioCoversDesk,
  logPatioInspection,
  patioCategoryAllowed,
  patioDeskLead,
  patioHouseBlurb,
  patioRefusalMessage,
  patioSeasonPosture,
  resetVisiblePatio,
  resolvePatioToday,
  savePatioCoversDesk,
  starterPatioState,
  summarizePatio,
  visiblePatioHouses,
  type ListedPatioCheckpoint,
  type ListedPatioLog,
  type PatioCategory,
  type PatioHouseId,
  type PatioInspectionResult,
  type PatioState,
  type PatioStatus,
} from '../lib/patio-covers-desk';

export type PatioCoversDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="patio-covers-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="patio-covers-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="patio-covers-desk"] button,
[data-bot="patio-covers-desk"] input,
[data-bot="patio-covers-desk"] select,
[data-bot="patio-covers-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="patio-covers-desk"] *,
  [data-bot="patio-covers-desk"] *::before,
  [data-bot="patio-covers-desk"] *::after {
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

type HouseFilter = PatioHouseId | 'all';
type CategoryFilter = PatioCategory | 'all';
type StatusFilter = PatioStatus | 'all';

type LogDraft = {
  loggedIso: string;
  notes: string;
};

function blankLogDraft(today: string): LogDraft {
  return { loggedIso: today, notes: '' };
}

function readInitial(hideLindon: boolean): PatioState {
  if (typeof window === 'undefined') return starterPatioState({ hideLindon });
  try {
    return loadPatioCoversDesk(window.localStorage, { hideLindon });
  } catch {
    return starterPatioState({ hideLindon });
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

function statusTone(status: ListedPatioCheckpoint['status']): string {
  if (status === 'overdue' || status === 'needs_cover_repair' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'ready') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedPatioCheckpoint): string {
  if (row.status === 'unverified' || row.nextDueIso == null) return 'No inspection date recorded';
  if (row.status === 'needs_cover_repair') {
    return `Needs cover repair · inspected ${row.lastInspectedIso ?? 'not recorded'} · next due ${row.nextDueIso ?? 'not scheduled'}`;
  }
  if (row.status === 'overdue') return `Overdue · next due was ${row.nextDueIso}`;
  if (row.daysRemaining === 0) return `Due today · ${row.nextDueIso}`;
  if (row.daysRemaining == null) return `Next due ${row.nextDueIso}`;
  return `Next due ${row.nextDueIso} · ${row.daysRemaining} days left`;
}

function CheckpointCard({
  row,
  draft,
  onDraft,
  onMark,
  onRemove,
}: {
  row: ListedPatioCheckpoint;
  draft: LogDraft;
  onDraft: (id: string, patch: Partial<LogDraft>) => void;
  onMark: (id: string, result: PatioInspectionResult) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`patio-checkpoint-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-status={row.status}
      data-recorded={row.recordedStatus}
      data-custom={row.custom ? 'yes' : 'no'}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.houseLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.zone}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(row.status) }} data-bot={`patio-status-${row.id}`}>
          {row.statusLabel}
        </p>
        {row.custom ? <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Custom</p> : null}
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{row.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {row.cadenceDays} days · {timingLine(row)}
      </p>
      <p className="mt-1 text-sm text-[var(--uml-muted)]">
        Last inspected {row.lastInspectedIso ?? 'not recorded'} · Next due {row.nextDueIso ?? 'not scheduled'}
      </p>
      {row.recordedStatus !== 'unverified' && row.recordedStatus !== row.status ? (
        <p className="mt-1 text-sm text-[var(--uml-muted)]">Recorded as {row.recordedLabel}</p>
      ) : null}
      {row.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{row.notes}</p> : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Inspection date
          <input
            type="date"
            className={field}
            data-bot={`patio-date-${row.id}`}
            value={draft.loggedIso}
            onChange={(event) => onDraft(row.id, { loggedIso: event.target.value })}
          />
        </label>
      </div>
      <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Note
        <textarea
          className={field}
          data-bot={`patio-note-${row.id}`}
          value={draft.notes}
          rows={2}
          maxLength={400}
          placeholder="Optional note"
          onChange={(event) => onDraft(row.id, { notes: event.target.value })}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot={`patio-mark-ready-${row.id}`} className={chipOn} onClick={() => onMark(row.id, 'ready')}>
          Log ready
        </button>
        <button
          type="button"
          data-bot={`patio-mark-stored-${row.id}`}
          className={chipIdle}
          onClick={() => onMark(row.id, 'stored_covered')}
        >
          Stored and covered
        </button>
        <button
          type="button"
          data-bot={`patio-mark-repair-${row.id}`}
          className={chipIdle}
          onClick={() => onMark(row.id, 'needs_cover_repair')}
        >
          Needs cover repair
        </button>
        {row.custom ? (
          <button type="button" data-bot={`patio-remove-${row.id}`} className={chipIdle} onClick={() => onRemove(row.id)}>
            Remove checkpoint
          </button>
        ) : null}
      </div>
    </article>
  );
}

function HistoryRow({ log, onDelete }: { log: ListedPatioLog; onDelete: (id: string) => void }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`patio-log-${log.id}`} data-house={log.house}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.resultLabel} · {log.loggedIso}
      </p>
      <h3 className="mt-2 text-lg">{log.checkpointLabel}</h3>
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
      <button type="button" data-bot={`patio-log-delete-${log.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(log.id)}>
        Delete log
      </button>
    </article>
  );
}

export function PatioCoversDesk({ hideLindon = false, todayIso }: PatioCoversDeskProps) {
  const today = React.useMemo(() => resolvePatioToday(todayIso), [todayIso]);
  const season = React.useMemo(() => patioSeasonPosture(Number(today.slice(5, 7))), [today]);
  const [state, setState] = React.useState<PatioState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [status, setStatus] = React.useState<StatusFilter>('all');
  const [search, setSearch] = React.useState('');
  const [drafts, setDrafts] = React.useState<Record<string, LogDraft>>({});
  const [addHouse, setAddHouse] = React.useState<PatioHouseId>('river');
  const [addCategory, setAddCategory] = React.useState<PatioCategory>('seating_tables');
  const [addZone, setAddZone] = React.useState('');
  const [addLabel, setAddLabel] = React.useState('');
  const [addNotes, setAddNotes] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const houses = visiblePatioHouses(hideLindon);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const safeAddHouse: PatioHouseId = houses.includes(addHouse) ? addHouse : (houses[0] ?? 'river');
  const addCategories = categoriesForPatio(safeAddHouse);
  const safeAddCategory = addCategories.includes(addCategory) ? addCategory : (addCategories[0] ?? 'seating_tables');
  const categoryChoices = PATIO_CATEGORIES.filter((id) => houses.some((idHouse) => patioCategoryAllowed(idHouse, id)));
  const screenQuery = React.useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      house: activeHouse,
      category,
      status,
      search,
    }),
    [hideLindon, today, activeHouse, category, status, search],
  );
  const summary = React.useMemo(() => summarizePatio(state, screenQuery), [state, screenQuery]);
  const checkpoints = React.useMemo(() => listPatioCheckpoints(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listPatioLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatPatioBriefText(state, screenQuery), [state, screenQuery]);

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
    setStatus('all');
    setSearch('');
    setDrafts({});
    setAddHouse('river');
    setAddCategory('seating_tables');
    setAddZone('');
    setAddLabel('');
    setAddNotes('');
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    savePatioCoversDesk(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onDraft(id: string, patch: Partial<LogDraft>) {
    setDrafts((current) => {
      const prev = current[id] ?? blankLogDraft(today);
      return { ...current, [id]: { ...prev, ...patch } };
    });
  }

  function onMark(checkpointId: string, result: PatioInspectionResult) {
    const draft = draftFor(checkpointId);
    const written = logPatioInspection(
      state,
      {
        checkpointId,
        result,
        loggedIso: draft.loggedIso,
        notes: draft.notes,
      },
      { hideLindon, todayIso: today },
    );
    if (!written.ok) {
      setNotice(patioRefusalMessage(written.reason));
      return;
    }
    setState(written.state);
    setDrafts((current) => ({ ...current, [checkpointId]: blankLogDraft(today) }));
    setNotice(result === 'needs_cover_repair' ? 'Cover repair recorded.' : 'Inspection logged.');
  }

  function onRemove(id: string) {
    const written = deletePatioCheckpoint(state, id, { hideLindon, todayIso: today });
    if (!written.ok) {
      setNotice(patioRefusalMessage(written.reason));
      return;
    }
    setState(written.state);
    setNotice('Custom checkpoint removed.');
  }

  function onDelete(id: string) {
    const written = deletePatioLog(state, id, { hideLindon, todayIso: today });
    if (!written.ok) {
      setNotice(patioRefusalMessage(written.reason));
      return;
    }
    setState(written.state);
    setNotice('Log removed.');
  }

  function onAdd() {
    const written = addPatioCheckpoint(
      state,
      {
        house: safeAddHouse,
        category: safeAddCategory,
        zone: addZone,
        label: addLabel,
        notes: addNotes,
      },
      { hideLindon, todayIso: today },
    );
    if (!written.ok) {
      setNotice(patioRefusalMessage(written.reason));
      return;
    }
    setState(written.state);
    setAddZone('');
    setAddLabel('');
    setAddNotes('');
    setNotice('Custom checkpoint added.');
  }

  function onReset() {
    setState(resetVisiblePatio(state, screenQuery));
    setDrafts({});
    setNotice('Visible rows reset.');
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
    download(`uml-patio-covers-${today}.csv`, 'text/csv;charset=utf-8', exportPatioCsv(state, screenQuery));
  }

  function exportJson() {
    download(`uml-patio-covers-${today}.json`, 'application/json;charset=utf-8', exportPatioJson(state, screenQuery));
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="patio-covers-desk"
      data-storage-key={PATIO_COVERS_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-season={season}
      aria-label="Owner patio furniture, cushions, umbrellas, and weather-cover desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Patio furniture, cushions, and weather covers</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{patioDeskLead(hideLindon)}</p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="patio-season" data-season={season}>
          {SEASON_LABEL[season]}. {SEASON_DETAIL[season]}
        </p>
      </header>

      <aside
        className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3 text-sm leading-6 text-[var(--uml-ink)]"
        data-bot="patio-weather-notice"
      >
        {PATIO_WEATHER_NOTICE}
      </aside>

      <ul className="mt-4 space-y-2" data-bot="patio-house-blurbs">
        {houses.map((id) => (
          <li key={id} className="text-sm leading-6 text-[var(--uml-muted)]" data-bot={`patio-blurb-${id}`}>
            {patioHouseBlurb(id, hideLindon)}
          </li>
        ))}
      </ul>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" data-bot="patio-kpis" aria-label="Patio cover summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="patio-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          data-bot="patio-kpi-unverified"
          data-count={summary.unverified}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unverified</p>
          <p className="uml-num mt-1 text-3xl">{summary.unverified}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="patio-kpi-ready" data-count={summary.ready}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Ready</p>
          <p className="uml-num mt-1 text-3xl">{summary.ready}</p>
        </div>
        <div
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          data-bot="patio-kpi-due-soon"
          data-count={summary.dueSoon}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          data-bot="patio-kpi-overdue"
          data-count={summary.overdue}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          data-bot="patio-kpi-repair"
          data-count={summary.needsCoverRepair}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Needs repair</p>
          <p className="uml-num mt-1 text-3xl">{summary.needsCoverRepair}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {PATIO_DUE_SOON_DAYS} days or fewer remain before the next inspection. Overdue means that date has passed. Unverified
        means no inspection date has been recorded. Needs cover repair stays until a later ready or stored-and-covered check. Counts follow
        the house, category, status, and search filters.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="patio-house-filters">
        <button
          type="button"
          data-bot="patio-house-all"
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
            data-bot={`patio-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="patio-category-filters">
        <button
          type="button"
          data-bot="patio-category-all"
          aria-pressed={category === 'all'}
          className={category === 'all' ? chipOn : chipIdle}
          onClick={() => setCategory('all')}
        >
          All categories
        </button>
        {categoryChoices.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`patio-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="patio-status-filters">
        <button
          type="button"
          data-bot="patio-status-all"
          aria-pressed={status === 'all'}
          className={status === 'all' ? chipOn : chipIdle}
          onClick={() => setStatus('all')}
        >
          All statuses
        </button>
        {PATIO_STATUSES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`patio-status-${id}`}
            aria-pressed={status === id}
            className={status === id ? chipOn : chipIdle}
            onClick={() => setStatus(id)}
          >
            {STATUS_LABEL[id]}
          </button>
        ))}
      </div>
      <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Search
        <input
          type="search"
          className={field}
          data-bot="patio-search"
          value={search}
          placeholder="Search zones, labels, and notes"
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="patio-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy turnover brief'}
        </button>
        <button type="button" data-bot="patio-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="patio-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="patio-reset" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="patio-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="patio-brief"
        aria-label="Owner patio turnover brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8" data-bot="patio-add">
        <h3 className="font-display text-2xl">Add a checkpoint</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              className={field}
              data-bot="patio-add-house"
              value={safeAddHouse}
              onChange={(event) => setAddHouse(event.target.value as PatioHouseId)}
            >
              {houses.map((id) => (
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
              data-bot="patio-add-category"
              value={safeAddCategory}
              onChange={(event) => setAddCategory(event.target.value as PatioCategory)}
            >
              {addCategories.map((id) => (
                <option key={id} value={id}>
                  {CATEGORY_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Zone
            <input
              className={field}
              data-bot="patio-add-zone"
              value={addZone}
              maxLength={80}
              onChange={(event) => setAddZone(event.target.value)}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Label
            <input
              className={field}
              data-bot="patio-add-label"
              value={addLabel}
              maxLength={180}
              onChange={(event) => setAddLabel(event.target.value)}
            />
          </label>
        </div>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Note
          <textarea
            className={field}
            data-bot="patio-add-note"
            value={addNotes}
            rows={2}
            maxLength={400}
            onChange={(event) => setAddNotes(event.target.value)}
          />
        </label>
        <button type="button" data-bot="patio-add-checkpoint" className={`${chipOn} mt-3`} onClick={onAdd}>
          Add checkpoint
        </button>
      </section>

      <section className="mt-8 space-y-3" data-bot="patio-checkpoints">
        <h3 className="font-display text-2xl">Patio checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointCard key={row.id} row={row} draft={draftFor(row.id)} onDraft={onDraft} onMark={onMark} onRemove={onRemove} />
        ))}
      </section>

      <section className="mt-8" data-bot="patio-history">
        <h3 className="font-display text-2xl">Cover inspection log</h3>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">
          Delete log rolls the checkpoint back to the previous inspection. Starter checkpoints stay on the desk until Reset visible.
        </p>
        <div className="mt-3 space-y-3">
          {logs.length === 0 ? (
            <p className="text-sm text-[var(--uml-muted)]" data-bot="patio-log-empty">
              No cover inspections recorded yet.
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
