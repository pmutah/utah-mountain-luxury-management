/**
 * Side 1 owner desk for the coffee bar, beverage station, ice maker,
 * and fridge water-filtration par.
 *
 * Service dates stay blank until an owner records them. A partner session
 * passes `hideLindon` and never sees Lindon checkpoints, logs, briefs, or
 * exports. Persists through saveCoffeeWaterDesk at uml-coffee-water-v1.
 */
import * as React from 'react';
import { Copy, Download, Plus, RotateCcw } from 'lucide-react';
import {
  ACTION_LABEL,
  BEVERAGE_DUE_SOON_DAYS,
  BEVERAGE_STATUSES,
  CATEGORY_LABEL,
  COFFEE_WATER_STORAGE_KEY,
  HOUSE_CHIP,
  RIVER_SEPTIC_NOTICE,
  STATUS_LABEL,
  addBeverageCheckpoint,
  beverageDeskLead,
  beverageHouseBlurb,
  beverageRefusalMessage,
  categoriesForHouse,
  exportBeverageCsv,
  exportBeverageJson,
  formatBeverageBriefText,
  listBeverageCheckpoints,
  listBeverageLogs,
  loadCoffeeWaterDesk,
  logBeverageService,
  removeBeverageCheckpoint,
  resetBeverageLedger,
  resolveBeverageToday,
  saveCoffeeWaterDesk,
  starterBeverageState,
  summarizeBeverage,
  visibleBeverageCategories,
  visibleBeverageHouses,
  type BeverageAction,
  type BeverageCategory,
  type BeverageHouseId,
  type BeverageState,
  type BeverageStatus,
  type ListedBeverageCheckpoint,
  type ListedBeverageLog,
} from '../lib/coffee-water-desk';

export type CoffeeWaterDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="coffee-water-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="coffee-water-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="coffee-water-desk"] button,
[data-bot="coffee-water-desk"] input,
[data-bot="coffee-water-desk"] select,
[data-bot="coffee-water-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="coffee-water-desk"] *,
  [data-bot="coffee-water-desk"] *::before,
  [data-bot="coffee-water-desk"] *::after {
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

type HouseFilter = BeverageHouseId | 'all';
type CategoryFilter = BeverageCategory | 'all';
type StatusFilter = BeverageStatus | 'all';

type LogDraft = {
  loggedIso: string;
  notes: string;
};

function blankLogDraft(today: string): LogDraft {
  return { loggedIso: today, notes: '' };
}

function readInitial(hideLindon: boolean): BeverageState {
  if (typeof window === 'undefined') return starterBeverageState({ hideLindon });
  try {
    return loadCoffeeWaterDesk(window.localStorage, { hideLindon });
  } catch {
    return starterBeverageState({ hideLindon });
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

function statusTone(status: ListedBeverageCheckpoint['status']): string {
  if (status === 'overdue' || status === 'needs_service' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'current') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedBeverageCheckpoint): string {
  if (row.status === 'needs_service') return `Needs service · last checked ${row.lastServicedIso ?? 'not recorded'}`;
  if (row.status === 'unverified' || row.nextDueIso == null) return 'No service date recorded';
  if (row.status === 'overdue') return `Overdue · next due was ${row.nextDueIso}`;
  if (row.daysRemaining === 0) return `Due today · ${row.nextDueIso}`;
  if (row.daysRemaining == null) return `Next due ${row.nextDueIso}`;
  return `Next due ${row.nextDueIso} · ${row.daysRemaining} days left`;
}

function CheckpointCard({
  row,
  draft,
  onDraft,
  onAction,
  onRemove,
}: {
  row: ListedBeverageCheckpoint;
  draft: LogDraft;
  onDraft: (id: string, patch: Partial<LogDraft>) => void;
  onAction: (id: string, action: BeverageAction) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`coffee-water-checkpoint-${row.id}`}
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
        <p
          className="text-[10px] uppercase tracking-[0.16em]"
          style={{ color: statusTone(row.status) }}
          data-bot={`coffee-water-status-${row.id}`}
        >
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
      {row.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{row.notes}</p> : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Service date
          <input
            type="date"
            className={field}
            data-bot={`coffee-water-date-${row.id}`}
            value={draft.loggedIso}
            onChange={(event) => onDraft(row.id, { loggedIso: event.target.value })}
          />
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Note
          <textarea
            className={field}
            data-bot={`coffee-water-note-${row.id}`}
            value={draft.notes}
            rows={2}
            maxLength={400}
            placeholder="Optional note"
            onChange={(event) => onDraft(row.id, { notes: event.target.value })}
          />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot={`coffee-water-serviced-${row.id}`} className={chipOn} onClick={() => onAction(row.id, 'serviced_verified')}>
          {ACTION_LABEL.serviced_verified}
        </button>
        <button type="button" data-bot={`coffee-water-filter-${row.id}`} className={chipIdle} onClick={() => onAction(row.id, 'filter_replaced')}>
          {ACTION_LABEL.filter_replaced}
        </button>
        <button type="button" data-bot={`coffee-water-descale-${row.id}`} className={chipIdle} onClick={() => onAction(row.id, 'descaled')}>
          {ACTION_LABEL.descaled}
        </button>
        <button type="button" data-bot={`coffee-water-needs-${row.id}`} className={chipIdle} onClick={() => onAction(row.id, 'needs_service')}>
          {ACTION_LABEL.needs_service}
        </button>
        {row.custom ? (
          <button type="button" data-bot={`coffee-water-remove-${row.id}`} className={chipIdle} onClick={() => onRemove(row.id)}>
            Remove checkpoint
          </button>
        ) : null}
      </div>
    </article>
  );
}

function HistoryRow({ log }: { log: ListedBeverageLog }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`coffee-water-log-${log.id}`} data-house={log.house} data-action={log.action}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.actionLabel} · {log.loggedIso}
      </p>
      <h3 className="mt-2 text-lg">{log.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">{log.categoryLabel}</p>
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
    </article>
  );
}

export function CoffeeWaterDesk({ hideLindon = false, todayIso }: CoffeeWaterDeskProps) {
  const today = React.useMemo(() => resolveBeverageToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<BeverageState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [status, setStatus] = React.useState<StatusFilter>('all');
  const [search, setSearch] = React.useState('');
  const [drafts, setDrafts] = React.useState<Record<string, LogDraft>>({});
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const [addHouse, setAddHouse] = React.useState<BeverageHouseId>('river');
  const [addCategory, setAddCategory] = React.useState<BeverageCategory>('main_coffee_station');
  const [addZone, setAddZone] = React.useState('');
  const [addLabel, setAddLabel] = React.useState('');
  const [addNote, setAddNote] = React.useState('');
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleBeverageHouses(hideLindon);
  const categories = visibleBeverageCategories(hideLindon);
  const addCategories = categoriesForHouse(addHouse);
  const addCategorySafe = addCategories.includes(addCategory) ? addCategory : (addCategories[0] ?? 'main_coffee_station');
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
  const summary = React.useMemo(() => summarizeBeverage(state, screenQuery), [state, screenQuery]);
  const checkpoints = React.useMemo(() => listBeverageCheckpoints(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listBeverageLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatBeverageBriefText(state, screenQuery), [state, screenQuery]);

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
    setNotice('');
    setAddHouse('river');
    setAddCategory('main_coffee_station');
    setAddZone('');
    setAddLabel('');
    setAddNote('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveCoffeeWaterDesk(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function onDraft(id: string, patch: Partial<LogDraft>) {
    setDrafts((current) => {
      const prev = current[id] ?? blankLogDraft(today);
      return { ...current, [id]: { ...prev, ...patch } };
    });
  }

  function onAction(checkpointId: string, action: BeverageAction) {
    const draft = draftFor(checkpointId);
    const written = logBeverageService(
      state,
      { checkpointId, action, loggedIso: draft.loggedIso, notes: draft.notes },
      { hideLindon, todayIso: today },
    );
    if (!written.ok) {
      setNotice(beverageRefusalMessage(written.reason));
      return;
    }
    setState(written.state);
    setDrafts((current) => ({ ...current, [checkpointId]: blankLogDraft(today) }));
    setNotice(action === 'needs_service' ? 'Needs service recorded.' : 'Service logged.');
  }

  function onRemove(id: string) {
    const written = removeBeverageCheckpoint(state, id, { hideLindon, todayIso: today });
    if (!written.ok) {
      setNotice(beverageRefusalMessage(written.reason));
      return;
    }
    setState(written.state);
    setNotice('Custom checkpoint removed.');
  }

  function onAdd() {
    const written = addBeverageCheckpoint(
      state,
      { house: addHouse, category: addCategorySafe, zone: addZone, label: addLabel, notes: addNote },
      { hideLindon, todayIso: today },
    );
    if (!written.ok) {
      setNotice(beverageRefusalMessage(written.reason));
      return;
    }
    setState(written.state);
    setAddZone('');
    setAddLabel('');
    setAddNote('');
    setNotice('Checkpoint added.');
  }

  function onReset() {
    setState(resetBeverageLedger(state, { hideLindon, todayIso: today }));
    setDrafts({});
    setNotice('Visible beverage ledger reset.');
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Beverage brief copied.');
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
      setNotice(fallback ? 'Beverage brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  function exportCsv() {
    download(`uml-coffee-water-${today}.csv`, 'text/csv;charset=utf-8', exportBeverageCsv(state, screenQuery));
  }

  function exportJson() {
    download(`uml-coffee-water-${today}.json`, 'application/json;charset=utf-8', exportBeverageJson(state, screenQuery));
  }

  function onAddHouse(next: BeverageHouseId) {
    setAddHouse(next);
    const allowed = categoriesForHouse(next);
    setAddCategory((current) => (allowed.includes(current) ? current : (allowed[0] ?? 'main_coffee_station')));
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="coffee-water-desk"
      data-storage-key={COFFEE_WATER_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="Owner coffee bar, beverage station, ice maker, and water filtration desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Coffee, ice, and water filtration</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{beverageDeskLead(hideLindon)}</p>
      </header>

      <aside
        className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3 text-sm leading-6 text-[var(--uml-ink)]"
        data-bot="coffee-water-septic-notice"
      >
        {RIVER_SEPTIC_NOTICE}
      </aside>

      <ul className="mt-4 space-y-2" data-bot="coffee-water-house-blurbs">
        {houses.map((id) => (
          <li key={id} className="text-sm leading-6 text-[var(--uml-muted)]" data-bot={`coffee-water-blurb-${id}`}>
            {beverageHouseBlurb(id, hideLindon)}
          </li>
        ))}
      </ul>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" data-bot="coffee-water-kpis" aria-label="Beverage and filter summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="coffee-water-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="coffee-water-kpi-unverified" data-count={summary.unverified}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unverified</p>
          <p className="uml-num mt-1 text-3xl">{summary.unverified}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="coffee-water-kpi-current" data-count={summary.current}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Current</p>
          <p className="uml-num mt-1 text-3xl">{summary.current}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="coffee-water-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="coffee-water-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="coffee-water-kpi-needs-service" data-count={summary.needsService}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Needs service</p>
          <p className="uml-num mt-1 text-3xl">{summary.needsService}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="coffee-water-log-count" data-count={summary.logCount}>
        Due soon means {BEVERAGE_DUE_SOON_DAYS} days or fewer remain, including the due day. Overdue starts the next UTC day. Unverified means no service date has been recorded. Needs service stays until a later service, filter swap, or descale. Counts follow the house, category, status, and search filters. {summary.logCount} service log rows.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="coffee-water-house-filters">
        <button type="button" data-bot="coffee-water-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All visible
        </button>
        {houses.map((id) => (
          <button key={id} type="button" data-bot={`coffee-water-house-${id}`} aria-pressed={activeHouse === id} className={activeHouse === id ? chipOn : chipIdle} onClick={() => setHouse(id)}>
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="coffee-water-category-filters">
        <button type="button" data-bot="coffee-water-category-all" aria-pressed={category === 'all'} className={category === 'all' ? chipOn : chipIdle} onClick={() => setCategory('all')}>
          All categories
        </button>
        {categories.map((id) => (
          <button key={id} type="button" data-bot={`coffee-water-category-${id}`} aria-pressed={category === id} className={category === id ? chipOn : chipIdle} onClick={() => setCategory(id)}>
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="coffee-water-status-filters">
        <button type="button" data-bot="coffee-water-status-all" aria-pressed={status === 'all'} className={status === 'all' ? chipOn : chipIdle} onClick={() => setStatus('all')}>
          All statuses
        </button>
        {BEVERAGE_STATUSES.map((id) => (
          <button key={id} type="button" data-bot={`coffee-water-status-${id}`} aria-pressed={status === id} className={status === id ? chipOn : chipIdle} onClick={() => setStatus(id)}>
            {STATUS_LABEL[id]}
          </button>
        ))}
      </div>
      <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Search
        <input
          type="search"
          className={field}
          data-bot="coffee-water-search"
          value={search}
          maxLength={80}
          placeholder="Search zone, label, or note"
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="coffee-water-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy beverage brief'}
        </button>
        <button type="button" data-bot="coffee-water-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="coffee-water-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="coffee-water-reset" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset ledger
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="coffee-water-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="coffee-water-brief"
        aria-label="Owner beverage and filter brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="coffee-water-checkpoints">
        <h3 className="font-display text-2xl">Beverage checkpoints</h3>
        {checkpoints.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {checkpoints.map((row) => (
          <CheckpointCard key={row.id} row={row} draft={draftFor(row.id)} onDraft={onDraft} onAction={onAction} onRemove={onRemove} />
        ))}
      </section>

      <form
        className="mt-8 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
        data-bot="coffee-water-add"
        onSubmit={(event) => {
          event.preventDefault();
          onAdd();
        }}
      >
        <h3 className="font-display text-2xl">Add a checkpoint</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select className={field} data-bot="coffee-water-add-house" value={addHouse} onChange={(event) => onAddHouse(event.target.value as BeverageHouseId)}>
              {houses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_CHIP[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Category
            <select className={field} data-bot="coffee-water-add-category" value={addCategorySafe} onChange={(event) => setAddCategory(event.target.value as BeverageCategory)}>
              {addCategories.map((id) => (
                <option key={id} value={id}>
                  {CATEGORY_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Zone
            <input className={field} data-bot="coffee-water-add-zone" value={addZone} maxLength={80} onChange={(event) => setAddZone(event.target.value)} />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Label
            <input className={field} data-bot="coffee-water-add-label" value={addLabel} maxLength={180} onChange={(event) => setAddLabel(event.target.value)} />
          </label>
        </div>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Note
          <textarea className={field} data-bot="coffee-water-add-note" value={addNote} rows={2} maxLength={400} onChange={(event) => setAddNote(event.target.value)} />
        </label>
        <button type="submit" data-bot="coffee-water-add-save" className={`${chipOn} mt-4 inline-flex items-center gap-2`}>
          <Plus size={14} aria-hidden />
          Add checkpoint
        </button>
      </form>

      <section className="mt-8" data-bot="coffee-water-history">
        <h3 className="font-display text-2xl">Service and filter log</h3>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">Starter checkpoints stay on the desk. Reset ledger clears the visible houses and keeps a hidden house untouched.</p>
        <div className="mt-3 space-y-3">
          {logs.length === 0 ? (
            <p className="text-sm text-[var(--uml-muted)]" data-bot="coffee-water-log-empty">
              No service or filter swaps recorded yet.
            </p>
          ) : null}
          {logs.map((log) => (
            <HistoryRow key={log.id} log={log} />
          ))}
        </div>
      </section>
    </section>
  );
}
