/**
 * Side 1 owner desk for entry mats, boot dryers, coat hooks, and snow-track staging.
 *
 * Inspection dates stay blank until an owner records them.
 * A partner session passes `hideLindon` and never sees Lindon checkpoints,
 * logs, briefs, or exports. Persists through saveMudroomEntryDesk at
 * uml-mudroom-entry-v1.
 */
import * as React from 'react';
import { Copy, Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  CATEGORY_LABEL,
  HOUSE_CHIP,
  MUDROOM_CADENCE_STATUSES,
  MUDROOM_CATEGORIES,
  MUDROOM_DUE_SOON_DAYS,
  MUDROOM_ENTRY_STORAGE_KEY,
  MUDROOM_LABEL_LIMIT,
  MUDROOM_NOTE_LIMIT,
  MUDROOM_READINESS_NOTICE,
  MUDROOM_ZONE_LIMIT,
  STATUS_LABEL,
  addMudroomCheckpoint,
  categoriesForHouse,
  exportMudroomCsv,
  exportMudroomJson,
  formatMudroomBriefText,
  listMudroomCheckpoints,
  listMudroomLogs,
  loadMudroomEntryDesk,
  mudroomCategoryAllowed,
  mudroomDeskLead,
  mudroomHouseBlurb,
  mudroomRefusalMessage,
  recordMudroomInspection,
  removeMudroomCheckpoint,
  resetMudroomLedger,
  resolveMudroomToday,
  saveMudroomEntryDesk,
  starterMudroomState,
  summarizeMudroom,
  visibleMudroomHouses,
  type ListedMudroomCheckpoint,
  type ListedMudroomLog,
  type MudroomCadenceStatus,
  type MudroomCategory,
  type MudroomHouseId,
  type MudroomInspectionResult,
  type MudroomState,
} from '../lib/mudroom-entry-desk';

export type MudroomEntryDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="mudroom-entry-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="mudroom-entry-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="mudroom-entry-desk"] button,
[data-bot="mudroom-entry-desk"] input,
[data-bot="mudroom-entry-desk"] select,
[data-bot="mudroom-entry-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="mudroom-entry-desk"] *,
  [data-bot="mudroom-entry-desk"] *::before,
  [data-bot="mudroom-entry-desk"] *::after {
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

type HouseFilter = MudroomHouseId | 'all';
type CategoryFilter = MudroomCategory | 'all';
type StatusFilter = MudroomCadenceStatus | 'all';

type NoteDraft = { loggedIso: string; notes: string };

type AddDraft = {
  house: MudroomHouseId;
  category: MudroomCategory;
  zone: string;
  label: string;
  notes: string;
  cadenceDays: string;
};

function blankNote(today: string): NoteDraft {
  return { loggedIso: today, notes: '' };
}

function blankAdd(house: MudroomHouseId): AddDraft {
  const allowed = categoriesForHouse(house);
  return {
    house,
    category: allowed[0] ?? 'entry_mats_runners',
    zone: '',
    label: '',
    notes: '',
    cadenceDays: '',
  };
}

function readInitial(hideLindon: boolean): MudroomState {
  if (typeof window === 'undefined') return starterMudroomState({ hideLindon });
  try {
    return loadMudroomEntryDesk(window.localStorage, { hideLindon });
  } catch {
    return starterMudroomState({ hideLindon });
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

function statusTone(status: ListedMudroomCheckpoint['status']): string {
  if (status === 'overdue' || status === 'needs_attention' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'ready') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedMudroomCheckpoint): string {
  if (row.status === 'unverified' || row.nextDueIso == null) return 'No inspection recorded';
  if (row.status === 'needs_attention') return `Needs attention · checked ${row.lastCheckedIso ?? 'not recorded'}`;
  if (row.status === 'overdue') return `Overdue · next due was ${row.nextDueIso}`;
  if (row.daysRemaining === 0) return `Due today · ${row.nextDueIso}`;
  if (row.status === 'due_soon' && row.daysRemaining != null) {
    return `Due soon · next due ${row.nextDueIso} · ${row.daysRemaining} days left`;
  }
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
  row: ListedMudroomCheckpoint;
  draft: NoteDraft;
  onDraft: (id: string, patch: Partial<NoteDraft>) => void;
  onMark: (id: string, result: MudroomInspectionResult) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`mudroom-checkpoint-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-status={row.status}
      data-condition={row.condition}
      data-custom={row.custom ? 'yes' : 'no'}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.houseLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.zone}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(row.status) }} data-bot={`mudroom-status-${row.id}`}>
          {row.statusLabel}
        </p>
        {row.custom ? <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Custom</p> : null}
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{row.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {row.cadenceDays} days · {timingLine(row)}
      </p>
      <p className="mt-1 text-sm text-[var(--uml-muted)]">
        Recorded {row.conditionLabel} · Last checked {row.lastCheckedIso ?? 'not recorded'} · Next due {row.nextDueIso ?? 'not scheduled'}
      </p>
      {row.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{row.notes}</p> : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Inspection date
          <input
            type="date"
            className={field}
            data-bot={`mudroom-date-${row.id}`}
            value={draft.loggedIso}
            onChange={(event) => onDraft(row.id, { loggedIso: event.target.value })}
          />
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Note
          <input
            type="text"
            className={field}
            data-bot={`mudroom-note-${row.id}`}
            value={draft.notes}
            maxLength={MUDROOM_NOTE_LIMIT}
            autoComplete="off"
            placeholder="Optional note"
            onChange={(event) => onDraft(row.id, { notes: event.target.value })}
          />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot={`mudroom-mark-ready-${row.id}`} className={chipOn} onClick={() => onMark(row.id, 'ready')}>
          Ready
        </button>
        <button
          type="button"
          data-bot={`mudroom-mark-attention-${row.id}`}
          className={chipIdle}
          onClick={() => onMark(row.id, 'needs_attention')}
        >
          Needs attention
        </button>
        <button
          type="button"
          data-bot={`mudroom-mark-refreshed-${row.id}`}
          className={chipIdle}
          onClick={() => onMark(row.id, 'replaced_refreshed')}
        >
          Replaced or refreshed
        </button>
        {row.custom ? (
          <button type="button" data-bot={`mudroom-remove-${row.id}`} className={`${chipIdle} inline-flex items-center gap-2`} onClick={() => onRemove(row.id)}>
            <Trash2 size={14} aria-hidden />
            Remove
          </button>
        ) : null}
      </div>
    </article>
  );
}

function LogRow({ log }: { log: ListedMudroomLog }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`mudroom-log-${log.id}`} data-house={log.house} data-result={log.result}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.resultLabel} · {log.loggedIso}
      </p>
      <h3 className="mt-2 text-lg">{log.checkpointLabel}</h3>
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
    </article>
  );
}

export function MudroomEntryDesk({ hideLindon = false, todayIso }: MudroomEntryDeskProps) {
  const today = React.useMemo(() => resolveMudroomToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<MudroomState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [status, setStatus] = React.useState<StatusFilter>('all');
  const [search, setSearch] = React.useState('');
  const [drafts, setDrafts] = React.useState<Record<string, NoteDraft>>({});
  const [addDraft, setAddDraft] = React.useState<AddDraft>(() => blankAdd('river'));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const houses = visibleMudroomHouses(hideLindon);
  const categories = MUDROOM_CATEGORIES.filter((id) => houses.some((houseId) => mudroomCategoryAllowed(houseId, id)));
  const activeHouse: HouseFilter = house !== 'all' && houses.includes(house) ? house : 'all';
  const activeCategory: CategoryFilter = category !== 'all' && categories.includes(category) ? category : 'all';
  const screenQuery = React.useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      house: activeHouse,
      category: activeCategory,
      status,
      search,
    }),
    [hideLindon, today, activeHouse, activeCategory, status, search],
  );
  const summary = React.useMemo(() => summarizeMudroom(state, screenQuery), [state, screenQuery]);
  const checkpoints = React.useMemo(() => listMudroomCheckpoints(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listMudroomLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatMudroomBriefText(state, screenQuery), [state, screenQuery]);
  const addCategories = categoriesForHouse(addDraft.house);

  function draftFor(id: string): NoteDraft {
    return drafts[id] ?? blankNote(today);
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
    setAddDraft(blankAdd('river'));
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveMudroomEntryDesk(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onDraft(id: string, patch: Partial<NoteDraft>) {
    setDrafts((current) => {
      const prev = current[id] ?? blankNote(today);
      return { ...current, [id]: { ...prev, ...patch } };
    });
  }

  function onMark(checkpointId: string, result: MudroomInspectionResult) {
    const draft = draftFor(checkpointId);
    const written = recordMudroomInspection(
      state,
      { checkpointId, result, loggedIso: draft.loggedIso, notes: draft.notes },
      { hideLindon, todayIso: today },
    );
    if (!written.ok) {
      setNotice(mudroomRefusalMessage(written.reason));
      return;
    }
    setState(written.state);
    setDrafts((current) => ({ ...current, [checkpointId]: blankNote(today) }));
    setNotice(result === 'needs_attention' ? 'Needs attention recorded.' : result === 'replaced_refreshed' ? 'Replacement recorded.' : 'Inspection recorded.');
  }

  function onRemove(id: string) {
    const written = removeMudroomCheckpoint(state, id, { hideLindon, todayIso: today });
    if (!written.ok) {
      setNotice(mudroomRefusalMessage(written.reason));
      return;
    }
    setState(written.state);
    setNotice('Custom checkpoint removed.');
  }

  function onAddHouse(next: MudroomHouseId) {
    setAddDraft((current) => {
      const allowed = categoriesForHouse(next);
      const nextCategory = allowed.includes(current.category) ? current.category : (allowed[0] ?? 'entry_mats_runners');
      return { ...current, house: next, category: nextCategory };
    });
  }

  function onAdd() {
    const written = addMudroomCheckpoint(
      state,
      {
        house: addDraft.house,
        category: addDraft.category,
        zone: addDraft.zone,
        label: addDraft.label,
        notes: addDraft.notes,
        cadenceDays: addDraft.cadenceDays.trim() ? addDraft.cadenceDays.trim() : null,
      },
      { hideLindon, todayIso: today },
    );
    if (!written.ok) {
      setNotice(mudroomRefusalMessage(written.reason));
      return;
    }
    setState(written.state);
    setAddDraft(blankAdd(addDraft.house));
    setNotice('Checkpoint added.');
  }

  function onReset() {
    setState(resetMudroomLedger(state, { hideLindon, todayIso: today }));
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
    download(`uml-mudroom-entry-${today}.csv`, 'text/csv;charset=utf-8', exportMudroomCsv(state, screenQuery));
  }

  function exportJson() {
    download(`uml-mudroom-entry-${today}.json`, 'application/json;charset=utf-8', exportMudroomJson(state, screenQuery));
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="mudroom-entry-desk"
      data-storage-key={MUDROOM_ENTRY_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="Owner entryway, mudroom, and snow-track desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Entryway, mudroom, and snow track</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{mudroomDeskLead(hideLindon)}</p>
      </header>

      <aside
        className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3 text-sm leading-6 text-[var(--uml-ink)]"
        data-bot="mudroom-readiness-notice"
      >
        {MUDROOM_READINESS_NOTICE}
      </aside>

      <ul className="mt-4 space-y-2" data-bot="mudroom-house-blurbs">
        {houses.map((id) => (
          <li key={id} className="text-sm leading-6 text-[var(--uml-muted)]" data-bot={`mudroom-blurb-${id}`}>
            {mudroomHouseBlurb(id, hideLindon)}
          </li>
        ))}
      </ul>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" data-bot="mudroom-kpis" aria-label="Entryway readiness summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="mudroom-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="mudroom-kpi-unverified" data-count={summary.unverified}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unverified</p>
          <p className="uml-num mt-1 text-3xl">{summary.unverified}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="mudroom-kpi-ready" data-count={summary.ready}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Ready</p>
          <p className="uml-num mt-1 text-3xl">{summary.ready}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="mudroom-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="mudroom-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="mudroom-kpi-needs-attention" data-count={summary.needsAttention}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Needs attention</p>
          <p className="uml-num mt-1 text-3xl">{summary.needsAttention}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means {MUDROOM_DUE_SOON_DAYS} days or fewer remain, including the due date. Overdue means that date has passed. Unverified means no inspection date has been recorded. Needs attention stays until a later ready or replaced check. Counts follow the house, category, status, and search filters.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="mudroom-house-filters">
        <button type="button" data-bot="mudroom-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All visible ({summary.total})
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`mudroom-house-${id}`}
            data-count={summary.houseCounts[id]}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]} ({summary.houseCounts[id]})
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="mudroom-category-filters">
        <button
          type="button"
          data-bot="mudroom-category-all"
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
            data-bot={`mudroom-category-${id}`}
            data-count={summary.categoryCounts[id]}
            aria-pressed={activeCategory === id}
            className={activeCategory === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]} ({summary.categoryCounts[id]})
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="mudroom-status-filters">
        <button type="button" data-bot="mudroom-status-all" aria-pressed={status === 'all'} className={status === 'all' ? chipOn : chipIdle} onClick={() => setStatus('all')}>
          All statuses
        </button>
        {MUDROOM_CADENCE_STATUSES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`mudroom-status-filter-${id}`}
            data-count={summary.statusCounts[id]}
            aria-pressed={status === id}
            className={status === id ? chipOn : chipIdle}
            onClick={() => setStatus(id)}
          >
            {STATUS_LABEL[id]} ({summary.statusCounts[id]})
          </button>
        ))}
      </div>
      <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Search
        <input
          type="search"
          className={field}
          data-bot="mudroom-search"
          value={search}
          maxLength={80}
          placeholder="Mats, boots, hooks, zones"
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="mudroom-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy turnover brief'}
        </button>
        <button type="button" data-bot="mudroom-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="mudroom-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="mudroom-reset" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="mudroom-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="mudroom-brief"
        aria-label="Entryway and mudroom turnover brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="mudroom-checkpoints">
        <h3 className="font-display text-2xl">Entry checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointCard key={row.id} row={row} draft={draftFor(row.id)} onDraft={onDraft} onMark={onMark} onRemove={onRemove} />
        ))}
      </section>

      <section className="mt-8" data-bot="mudroom-history">
        <h3 className="font-display text-2xl">Inspection log</h3>
        <div className="mt-3 space-y-3">
          {logs.length === 0 ? (
            <p className="text-sm text-[var(--uml-muted)]" data-bot="mudroom-log-empty">
              No inspections recorded yet.
            </p>
          ) : null}
          {logs.map((log) => (
            <LogRow key={log.id} log={log} />
          ))}
        </div>
      </section>

      <form
        className="mt-8 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
        data-bot="mudroom-add-form"
        onSubmit={(event) => {
          event.preventDefault();
          onAdd();
        }}
      >
        <h3 className="font-display text-2xl">Add a checkpoint</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select className={field} data-bot="mudroom-add-house" value={addDraft.house} onChange={(event) => onAddHouse(event.target.value as MudroomHouseId)}>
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
              data-bot="mudroom-add-category"
              value={addDraft.category}
              onChange={(event) => setAddDraft((current) => ({ ...current, category: event.target.value as MudroomCategory }))}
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
              data-bot="mudroom-add-zone"
              value={addDraft.zone}
              maxLength={MUDROOM_ZONE_LIMIT}
              onChange={(event) => setAddDraft((current) => ({ ...current, zone: event.target.value }))}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Label
            <input
              className={field}
              data-bot="mudroom-add-label"
              value={addDraft.label}
              maxLength={MUDROOM_LABEL_LIMIT}
              onChange={(event) => setAddDraft((current) => ({ ...current, label: event.target.value }))}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Cadence days
            <input
              className={field}
              data-bot="mudroom-add-cadence"
              inputMode="numeric"
              value={addDraft.cadenceDays}
              maxLength={4}
              placeholder="Default for the category"
              onChange={(event) => setAddDraft((current) => ({ ...current, cadenceDays: event.target.value }))}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Note
            <input
              className={field}
              data-bot="mudroom-add-note"
              value={addDraft.notes}
              maxLength={MUDROOM_NOTE_LIMIT}
              onChange={(event) => setAddDraft((current) => ({ ...current, notes: event.target.value }))}
            />
          </label>
        </div>
        <button type="submit" data-bot="mudroom-add-save" className={`${chipOn} mt-4 inline-flex items-center gap-2`}>
          <Plus size={14} aria-hidden />
          Add checkpoint
        </button>
      </form>
    </section>
  );
}
