/**
 * Side 1 owner desk for interior window treatments, blackout shades, screens, and sliders.
 *
 * River, Ranch, and Lindon each keep the glazing that is actually on that house.
 * Starter rows stay unverified and the inspection log starts empty. The cordless
 * child-safety notice stays on every view. A partner session passes `hideLindon`
 * and never sees that house. Persists through saveWindowShades at uml-window-shades-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABEL,
  CORDLESS_CHILD_SAFETY_NOTICE,
  HOUSE_AREA,
  HOUSE_LABEL,
  HOUSE_PILL,
  WINDOW_SHADES_BRIEF_TITLE,
  WINDOW_SHADES_HONESTY_NOTICE,
  WINDOW_SHADES_STORAGE_KEY,
  addWindowCheckpoint,
  categoriesForHouse,
  categoriesOnDesk,
  deleteWindowLog,
  exportWindowCsv,
  exportWindowJson,
  formatWindowBriefText,
  listWindowCheckpoints,
  listWindowLogs,
  loadWindowShades,
  recordWindowAudit,
  removeWindowCheckpoint,
  resetVisibleWindows,
  resolveWindowToday,
  saveWindowShades,
  setWindowNote,
  starterWindowState,
  visibleWindowHouses,
  windowKpis,
  windowRefusalMessage,
  windowShadesDeskLead,
  type ListedWindowCheckpoint,
  type ListedWindowLog,
  type WindowAuditResult,
  type WindowCadenceStatus,
  type WindowCategory,
  type WindowCondition,
  type WindowHouseId,
  type WindowState,
} from '../lib/window-shades-desk';

export type WindowShadesDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="window-shades-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="window-shades-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="window-shades-desk"] button,
[data-bot="window-shades-desk"] input,
[data-bot="window-shades-desk"] select,
[data-bot="window-shades-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="window-shades-desk"] *,
  [data-bot="window-shades-desk"] *::before,
  [data-bot="window-shades-desk"] *::after {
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

type HouseFilter = WindowHouseId | 'all';
type CategoryFilter = WindowCategory | 'all';

type ItemDraft = {
  house: WindowHouseId;
  category: WindowCategory;
  zone: string;
  label: string;
  cadence: string;
  notes: string;
};

function firstCategory(house: WindowHouseId): WindowCategory {
  return categoriesForHouse(house)[0] ?? 'bedroom_blackout_shades';
}

function asHouse(value: string, hideLindon: boolean): WindowHouseId {
  const houses = visibleWindowHouses(hideLindon);
  return houses.find((house) => house === value) ?? houses[0] ?? 'river';
}

function asCategory(house: WindowHouseId, value: string): WindowCategory {
  const allowed = categoriesForHouse(house);
  return allowed.find((category) => category === value) ?? allowed[0] ?? 'bedroom_blackout_shades';
}

function blankItemDraft(hideLindon: boolean): ItemDraft {
  const house = visibleWindowHouses(hideLindon)[0] ?? 'river';
  return { house, category: firstCategory(house), zone: '', label: '', cadence: '', notes: '' };
}

function readInitial(hideLindon: boolean): WindowState {
  if (typeof window === 'undefined') return starterWindowState({ hideLindon });
  try {
    return loadWindowShades(window.localStorage, { hideLindon });
  } catch {
    return starterWindowState({ hideLindon });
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

function statusTone(status: WindowCadenceStatus, condition: WindowCondition): string {
  if (status === 'overdue' || status === 'needs_repair' || status === 'due_soon' || condition === 'watch') return 'var(--uml-gold)';
  if (status === 'current') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(item: ListedWindowCheckpoint): string {
  if (item.status === 'unverified' || item.lastCheckedIso == null) return 'No audit date recorded';
  if (item.status === 'needs_repair') {
    return `Repair needed since ${item.lastCheckedIso}. Next due ${item.nextDueIso ?? 'unscheduled'}`;
  }
  if (item.status === 'overdue') return `Overdue since ${item.nextDueIso ?? 'the cadence date'}`;
  if (item.status === 'due_soon') return `Due ${item.nextDueIso ?? 'soon'}`;
  const watch = item.condition === 'watch' ? 'On watch. ' : '';
  return `${watch}Current. Next due ${item.nextDueIso ?? 'unscheduled'}`;
}

function CheckpointCard({
  item,
  onAudit,
  onNotes,
  onRemove,
}: {
  item: ListedWindowCheckpoint;
  onAudit: (id: string, result: WindowAuditResult) => void;
  onNotes: (id: string, value: string) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`window-checkpoint-${item.id}`}
      data-house={item.house}
      data-category={item.category}
      data-status={item.status}
      data-condition={item.condition}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{item.houseLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{item.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{item.zone}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(item.status, item.condition) }}>
          {item.statusLabel}
        </p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{item.conditionLabel}</p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{item.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {item.cadenceDays} days · {timingLine(item)}
      </p>
      <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Notes
        <input
          type="text"
          className={field}
          autoComplete="off"
          data-bot={`window-notes-${item.id}`}
          value={item.notes}
          placeholder="What the audit found"
          onChange={(event) => onNotes(item.id, event.target.value)}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot={`window-audit-pass-${item.id}`} className={chipOn} onClick={() => onAudit(item.id, 'pass')}>
          Pass
        </button>
        <button type="button" data-bot={`window-audit-watch-${item.id}`} className={chipIdle} onClick={() => onAudit(item.id, 'watch')}>
          Watch
        </button>
        <button
          type="button"
          data-bot={`window-audit-repair-${item.id}`}
          className={chipIdle}
          onClick={() => onAudit(item.id, 'needs_repair')}
        >
          Needs Repair
        </button>
        {item.custom ? (
          <button type="button" data-bot={`window-remove-${item.id}`} className={chipIdle} onClick={() => onRemove(item.id)}>
            Remove Custom Checkpoint
          </button>
        ) : null}
      </div>
    </article>
  );
}

function LogCard({ log, onDelete }: { log: ListedWindowLog; onDelete: (id: string) => void }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`window-log-${log.id}`} data-house={log.house}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.categoryLabel} · {log.resultLabel} · {log.loggedIso ?? 'date not recorded'}
      </p>
      <h3 className="mt-2 text-lg">{log.label}</h3>
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
      <button type="button" data-bot={`window-log-delete-${log.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(log.id)}>
        Delete log
      </button>
    </article>
  );
}

export function WindowShadesDesk({ hideLindon = false, todayIso }: WindowShadesDeskProps) {
  const today = React.useMemo(() => resolveWindowToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<WindowState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [itemDraft, setItemDraft] = React.useState<ItemDraft>(() => blankItemDraft(hideLindon));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleWindowHouses(hideLindon);
  const categories = categoriesOnDesk(hideLindon);
  const activeCategory: CategoryFilter = categories.includes(category as WindowCategory) || category === 'all' ? category : 'all';
  const screenQuery = React.useMemo(
    () => ({ hideLindon, todayIso: today, house: activeHouse, category: activeCategory }),
    [hideLindon, today, activeHouse, activeCategory],
  );
  const auditQuery = React.useMemo(() => ({ hideLindon, todayIso: today }), [hideLindon, today]);
  const kpis = React.useMemo(() => windowKpis(state, screenQuery), [state, screenQuery]);
  const items = React.useMemo(() => listWindowCheckpoints(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listWindowLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatWindowBriefText(state, auditQuery), [state, auditQuery]);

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
    setItemDraft(blankItemDraft(hideLindon));
    setNotice('');
  }, [hideLindon, todayIso]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveWindowShades(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function onAudit(id: string, result: WindowAuditResult) {
    const next = recordWindowAudit(state, id, result, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(windowRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setNotice('Audit saved.');
  }

  function onNotes(id: string, value: string) {
    const next = setWindowNote(state, id, value, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(windowRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
  }

  function onRemove(id: string) {
    const next = removeWindowCheckpoint(state, id, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(windowRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setNotice('Custom checkpoint removed.');
  }

  function onDeleteLog(id: string) {
    const next = deleteWindowLog(state, id, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(windowRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setNotice('Log row removed.');
  }

  function onAddItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = addWindowCheckpoint(
      state,
      {
        house: itemDraft.house,
        category: itemDraft.category,
        zone: itemDraft.zone,
        label: itemDraft.label,
        notes: itemDraft.notes,
        cadenceDays: itemDraft.cadence.trim() === '' ? null : itemDraft.cadence,
      },
      { hideLindon, todayIso: today },
    );
    if (!next.ok) {
      setNotice(windowRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setItemDraft({ ...blankItemDraft(hideLindon), house: itemDraft.house, category: itemDraft.category });
    setNotice('Custom checkpoint added.');
  }

  function onReset() {
    setState(resetVisibleWindows(state, { hideLindon }));
    setNotice('Visible window rows reset.');
  }

  function exportCsv() {
    download(`uml-window-shades-${today}.csv`, 'text/csv;charset=utf-8', exportWindowCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-window-shades-${today}.json`, 'application/json;charset=utf-8', exportWindowJson(state, auditQuery));
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Audit brief copied.');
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
      setNotice(fallback ? 'Audit brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  function changeItemHouse(nextHouse: WindowHouseId) {
    const allowed = categoriesForHouse(nextHouse);
    const nextCategory = allowed.includes(itemDraft.category) ? itemDraft.category : firstCategory(nextHouse);
    setItemDraft({ ...itemDraft, house: nextHouse, category: nextCategory });
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="window-shades-desk"
      data-storage-key={WINDOW_SHADES_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="Window treatments and glazing desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">{WINDOW_SHADES_BRIEF_TITLE}</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{windowShadesDeskLead(hideLindon)}</p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{WINDOW_SHADES_HONESTY_NOTICE}</p>
      </header>

      <aside
        role="note"
        data-bot="window-shades-cpsc-notice"
        className="mt-4 rounded-2xl border border-[var(--uml-gold)] bg-[var(--uml-bg)] p-4"
      >
        <p className="text-sm leading-6">{CORDLESS_CHILD_SAFETY_NOTICE}</p>
      </aside>

      <div className="mt-4 space-y-2">
        {houses.map((id) => (
          <p key={id} className="text-sm leading-6 text-[var(--uml-muted)]" data-bot={`window-area-${id}`}>
            {HOUSE_LABEL[id]}. {HOUSE_AREA[id]}
          </p>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4" data-bot="window-kpis" aria-label="Window treatment summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="window-kpi-total" data-count={kpis.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Checkpoints</p>
          <p className="uml-num mt-1 text-3xl">{kpis.total}</p>
        </div>
        <div
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
          data-bot="window-kpi-unverified"
          data-count={kpis.unverified}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unverified</p>
          <p className="uml-num mt-1 text-3xl">{kpis.unverified}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="window-kpi-current" data-count={kpis.current}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Current</p>
          <p className="uml-num mt-1 text-3xl">{kpis.current}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="window-kpi-due-soon" data-count={kpis.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due Soon</p>
          <p className="uml-num mt-1 text-3xl">{kpis.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="window-kpi-overdue" data-count={kpis.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{kpis.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="window-kpi-repair" data-count={kpis.needsRepair}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Needs Repair</p>
          <p className="uml-num mt-1 text-3xl">{kpis.needsRepair}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="window-kpi-watch" data-count={kpis.watch}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">On Watch</p>
          <p className="uml-num mt-1 text-3xl">{kpis.watch}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="window-house-filters">
        <button
          type="button"
          data-bot="window-house-all"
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
            data-bot={`window-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_PILL[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="window-category-filters">
        <button
          type="button"
          data-bot="window-category-all"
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
            data-bot={`window-category-${id}`}
            aria-pressed={activeCategory === id}
            className={activeCategory === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="window-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy Brief'}
        </button>
        <button type="button" data-bot="window-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="window-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="window-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset Visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="window-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="window-shades-brief"
        aria-label="Window treatments and glazing audit brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="window-checkpoints">
        <h3 className="font-display text-2xl">Window checkpoints</h3>
        {items.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No checkpoints for this filter.</p> : null}
        {items.map((item) => (
          <CheckpointCard key={item.id} item={item} onAudit={onAudit} onNotes={onNotes} onRemove={onRemove} />
        ))}
      </section>

      <section className="mt-8" data-bot="window-add-checkpoint">
        <form className="rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={onAddItem}>
          <h3 className="font-display text-2xl">Add a custom room or window</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select
                className={field}
                data-bot="window-checkpoint-house"
                value={itemDraft.house}
                onChange={(event) => changeItemHouse(asHouse(event.target.value, hideLindon))}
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
                data-bot="window-checkpoint-category"
                value={itemDraft.category}
                onChange={(event) => setItemDraft({ ...itemDraft, category: asCategory(itemDraft.house, event.target.value) })}
              >
                {categoriesForHouse(itemDraft.house).map((id) => (
                  <option key={id} value={id}>
                    {CATEGORY_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Zone
              <input
                type="text"
                required
                autoComplete="off"
                className={field}
                data-bot="window-checkpoint-zone"
                value={itemDraft.zone}
                onChange={(event) => setItemDraft({ ...itemDraft, zone: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Cadence days
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className={field}
                data-bot="window-checkpoint-cadence"
                value={itemDraft.cadence}
                placeholder="Blank uses the category cadence"
                onChange={(event) => setItemDraft({ ...itemDraft, cadence: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Checkpoint name
              <input
                type="text"
                required
                autoComplete="off"
                className={field}
                data-bot="window-checkpoint-label"
                value={itemDraft.label}
                onChange={(event) => setItemDraft({ ...itemDraft, label: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Notes
              <input
                type="text"
                autoComplete="off"
                className={field}
                data-bot="window-checkpoint-notes"
                value={itemDraft.notes}
                onChange={(event) => setItemDraft({ ...itemDraft, notes: event.target.value })}
              />
            </label>
          </div>
          <button type="submit" data-bot="window-checkpoint-save" className={`${chipOn} mt-4`}>
            Add Checkpoint
          </button>
        </form>
      </section>

      <section className="mt-8" data-bot="window-logs">
        <h3 className="font-display text-2xl">Inspection and repair log</h3>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">
          {logs.length === 0 ? 'No window treatment or glazing audit logs yet.' : `${logs.length} inspection log rows in this view.`}
        </p>
        <div className="mt-3 space-y-3">
          {logs.map((log) => (
            <LogCard key={log.id} log={log} onDelete={onDeleteLog} />
          ))}
        </div>
      </section>
    </section>
  );
}
