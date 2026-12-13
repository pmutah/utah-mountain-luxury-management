/**
 * Side 1 owner desk for game-room, outdoor recreation, and guest amenity gear.
 *
 * River, Ranch, and Lindon each keep the gear that is actually on that house.
 * Starter rows stay unverified and the audit log starts empty. A partner session
 * passes `hideLindon` and never sees that house. Persists through
 * saveRecreationGear at uml-recreation-gear-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABEL,
  HOUSE_AREA,
  HOUSE_LABEL,
  HOUSE_PILL,
  LOG_KIND_LABEL,
  RECREATION_CATEGORIES,
  RECREATION_GEAR_STORAGE_KEY,
  RECREATION_HONESTY_NOTICE,
  RECREATION_LOG_KINDS,
  addRecreationItem,
  addRecreationLog,
  auditRecreationItem,
  categoriesForHouse,
  exportRecreationCsv,
  exportRecreationJson,
  formatRecreationBriefText,
  listRecreationItems,
  listRecreationLogs,
  loadRecreationGear,
  recreationDeskLead,
  recreationKpis,
  recreationRefusalMessage,
  removeRecreationItem,
  removeRecreationLog,
  resetVisibleRecreation,
  resolveRecreationToday,
  saveRecreationGear,
  setRecreationNote,
  starterRecreationState,
  visibleRecreationHouses,
  type RecreationAuditResult,
  type RecreationCategory,
  type RecreationGearStatus,
  type RecreationHouseId,
  type RecreationLogKind,
  type RecreationState,
  type ListedRecreationItem,
  type ListedRecreationLog,
} from '../lib/recreation-gear-desk';

export type RecreationGearDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="recreation-gear-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="recreation-gear-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="recreation-gear-desk"] button,
[data-bot="recreation-gear-desk"] input,
[data-bot="recreation-gear-desk"] select,
[data-bot="recreation-gear-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="recreation-gear-desk"] *,
  [data-bot="recreation-gear-desk"] *::before,
  [data-bot="recreation-gear-desk"] *::after {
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

type HouseFilter = RecreationHouseId | 'all';
type CategoryFilter = RecreationCategory | 'all';

type ItemDraft = {
  house: RecreationHouseId;
  category: RecreationCategory;
  zone: string;
  label: string;
  cadence: string;
  notes: string;
};

type LogDraft = {
  house: RecreationHouseId;
  category: RecreationCategory;
  kind: RecreationLogKind;
  label: string;
  notes: string;
  cost: string;
  loggedIso: string;
};

function firstCategory(house: RecreationHouseId): RecreationCategory {
  return categoriesForHouse(house)[0] ?? 'board_games';
}

function blankItemDraft(hideLindon: boolean): ItemDraft {
  const house = visibleRecreationHouses(hideLindon)[0] ?? 'river';
  return { house, category: firstCategory(house), zone: '', label: '', cadence: '', notes: '' };
}

function blankLogDraft(hideLindon: boolean, today: string): LogDraft {
  const house = visibleRecreationHouses(hideLindon)[0] ?? 'river';
  return { house, category: firstCategory(house), kind: 'missing_pieces', label: '', notes: '', cost: '', loggedIso: today };
}

function readInitial(hideLindon: boolean): RecreationState {
  if (typeof window === 'undefined') return starterRecreationState({ hideLindon });
  try {
    return loadRecreationGear(window.localStorage, { hideLindon });
  } catch {
    return starterRecreationState({ hideLindon });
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

function statusTone(status: RecreationGearStatus): string {
  if (status === 'overdue' || status === 'needs_replacement') return 'var(--uml-gold)';
  if (status === 'missing_parts') return 'var(--uml-gold)';
  if (status === 'ready') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(item: ListedRecreationItem): string {
  if (item.status === 'unverified' || item.lastAuditedIso == null) return 'No audit date recorded';
  if (item.status === 'overdue') return `Overdue since ${item.nextDueIso ?? 'the cadence date'}`;
  if (item.status === 'missing_parts') return `Missing parts recorded ${item.lastAuditedIso}. Next due ${item.nextDueIso ?? 'unscheduled'}`;
  if (item.status === 'needs_replacement') {
    return `Replacement needed since ${item.lastAuditedIso}. Next due ${item.nextDueIso ?? 'unscheduled'}`;
  }
  return `Ready. Next due ${item.nextDueIso ?? 'unscheduled'}`;
}

function GearRow({
  item,
  onAudit,
  onNotes,
  onRemove,
}: {
  item: ListedRecreationItem;
  onAudit: (id: string, result: RecreationAuditResult) => void;
  onNotes: (id: string, value: string) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`recreation-item-${item.id}`}
      data-house={item.house}
      data-category={item.category}
      data-status={item.status}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{item.houseLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{item.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{item.zone}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(item.status) }}>
          {item.statusLabel}
        </p>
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
          data-bot={`recreation-notes-${item.id}`}
          value={item.notes}
          placeholder="What the audit found"
          onChange={(event) => onNotes(item.id, event.target.value)}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot={`recreation-audit-ready-${item.id}`} className={chipOn} onClick={() => onAudit(item.id, 'ready')}>
          Mark Ready
        </button>
        <button
          type="button"
          data-bot={`recreation-audit-missing-${item.id}`}
          className={chipIdle}
          onClick={() => onAudit(item.id, 'missing_parts')}
        >
          Missing Parts
        </button>
        <button
          type="button"
          data-bot={`recreation-audit-replace-${item.id}`}
          className={chipIdle}
          onClick={() => onAudit(item.id, 'needs_replacement')}
        >
          Needs Replacement
        </button>
        {item.custom ? (
          <button type="button" data-bot={`recreation-remove-${item.id}`} className={chipIdle} onClick={() => onRemove(item.id)}>
            Remove Custom Item
          </button>
        ) : null}
      </div>
    </article>
  );
}

function LogRow({ log, onDelete }: { log: ListedRecreationLog; onDelete: (id: string) => void }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`recreation-log-${log.id}`} data-house={log.house}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.categoryLabel} · {log.kindLabel} · {log.loggedIso ?? 'date not recorded'}
        {log.costUsd == null ? '' : ` · cost USD ${log.costUsd.toFixed(2)}`}
      </p>
      <h3 className="mt-2 text-lg">{log.label}</h3>
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
      <button type="button" data-bot={`recreation-log-delete-${log.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(log.id)}>
        Delete log
      </button>
    </article>
  );
}

export function RecreationGearDesk({ hideLindon = false, todayIso }: RecreationGearDeskProps) {
  const today = React.useMemo(() => resolveRecreationToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<RecreationState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [itemDraft, setItemDraft] = React.useState<ItemDraft>(() => blankItemDraft(hideLindon));
  const [logDraft, setLogDraft] = React.useState<LogDraft>(() => blankLogDraft(hideLindon, today));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleRecreationHouses(hideLindon);
  const screenQuery = React.useMemo(
    () => ({ hideLindon, todayIso: today, house: activeHouse, category }),
    [hideLindon, today, activeHouse, category],
  );
  const auditQuery = React.useMemo(() => ({ hideLindon, todayIso: today }), [hideLindon, today]);
  const kpis = React.useMemo(() => recreationKpis(state, screenQuery), [state, screenQuery]);
  const items = React.useMemo(() => listRecreationItems(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listRecreationLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatRecreationBriefText(state, auditQuery), [state, auditQuery]);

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
    const nextToday = resolveRecreationToday(todayIso);
    setState(readInitial(hideLindon));
    setHouse('all');
    setCategory('all');
    setItemDraft(blankItemDraft(hideLindon));
    setLogDraft(blankLogDraft(hideLindon, nextToday));
    setNotice('');
  }, [hideLindon, todayIso]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveRecreationGear(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function onAudit(id: string, result: RecreationAuditResult) {
    const next = auditRecreationItem(state, id, result, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(recreationRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setNotice('Audit saved.');
  }

  function onNotes(id: string, value: string) {
    const next = setRecreationNote(state, id, value, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(recreationRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
  }

  function onRemove(id: string) {
    const next = removeRecreationItem(state, id, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(recreationRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setNotice('Custom gear removed.');
  }

  function onDeleteLog(id: string) {
    const next = removeRecreationLog(state, id, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(recreationRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setNotice('Log row removed.');
  }

  function onAddItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = addRecreationItem(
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
      setNotice(recreationRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setItemDraft({ ...blankItemDraft(hideLindon), house: itemDraft.house, category: itemDraft.category });
    setNotice('Custom gear added.');
  }

  function onAddLog(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = addRecreationLog(
      state,
      {
        house: logDraft.house,
        category: logDraft.category,
        kind: logDraft.kind,
        label: logDraft.label,
        notes: logDraft.notes,
        costUsd: logDraft.cost.trim() === '' ? null : logDraft.cost,
        loggedIso: logDraft.loggedIso.trim() === '' ? null : logDraft.loggedIso,
      },
      { hideLindon, todayIso: today },
    );
    if (!next.ok) {
      setNotice(recreationRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setLogDraft({ ...blankLogDraft(hideLindon, today), house: logDraft.house, category: logDraft.category, kind: logDraft.kind });
    setNotice('Audit log saved.');
  }

  function onReset() {
    setState(resetVisibleRecreation(state, { hideLindon }));
    setNotice('Visible gear rows reset.');
  }

  function exportCsv() {
    download(`uml-recreation-gear-${today}.csv`, 'text/csv;charset=utf-8', exportRecreationCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-recreation-gear-${today}.json`, 'application/json;charset=utf-8', exportRecreationJson(state, auditQuery));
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

  function changeItemHouse(nextHouse: RecreationHouseId) {
    const allowed = categoriesForHouse(nextHouse);
    const nextCategory = allowed.includes(itemDraft.category) ? itemDraft.category : firstCategory(nextHouse);
    setItemDraft({ ...itemDraft, house: nextHouse, category: nextCategory });
  }

  function changeLogHouse(nextHouse: RecreationHouseId) {
    const allowed = categoriesForHouse(nextHouse);
    const nextCategory = allowed.includes(logDraft.category) ? logDraft.category : firstCategory(nextHouse);
    setLogDraft({ ...logDraft, house: nextHouse, category: nextCategory });
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="recreation-gear-desk"
      data-storage-key={RECREATION_GEAR_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="Recreation gear desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Game room, outdoor recreation, and guest gear</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{recreationDeskLead(hideLindon)}</p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{RECREATION_HONESTY_NOTICE}</p>
      </header>

      <div className="mt-4 space-y-2">
        {houses.map((id) => (
          <p key={id} className="text-sm leading-6 text-[var(--uml-muted)]" data-bot={`recreation-area-${id}`}>
            {HOUSE_LABEL[id]}. {HOUSE_AREA[id]}
          </p>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-6" data-bot="recreation-kpis" aria-label="Recreation gear summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="recreation-kpi-total" data-count={kpis.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Gear Rows</p>
          <p className="uml-num mt-1 text-3xl">{kpis.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="recreation-kpi-unverified" data-count={kpis.unverified}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unverified</p>
          <p className="uml-num mt-1 text-3xl">{kpis.unverified}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="recreation-kpi-ready" data-count={kpis.ready}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Ready</p>
          <p className="uml-num mt-1 text-3xl">{kpis.ready}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="recreation-kpi-missing" data-count={kpis.missingParts}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Missing Parts</p>
          <p className="uml-num mt-1 text-3xl">{kpis.missingParts}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="recreation-kpi-replacement" data-count={kpis.needsReplacement}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Needs Replacement</p>
          <p className="uml-num mt-1 text-3xl">{kpis.needsReplacement}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="recreation-kpi-overdue" data-count={kpis.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{kpis.overdue}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="recreation-house-filters">
        <button type="button" data-bot="recreation-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`recreation-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_PILL[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="recreation-category-filters">
        <button type="button" data-bot="recreation-category-all" aria-pressed={category === 'all'} className={category === 'all' ? chipOn : chipIdle} onClick={() => setCategory('all')}>
          All categories
        </button>
        {RECREATION_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`recreation-category-${id}`}
            aria-pressed={category === id}
            className={category === 'all' || category === id ? (category === id ? chipOn : chipIdle) : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="recreation-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy Brief'}
        </button>
        <button type="button" data-bot="recreation-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="recreation-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="recreation-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset Visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="recreation-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="recreation-brief"
        aria-label="Recreation gear turnover brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="recreation-items">
        <h3 className="font-display text-2xl">Gear rows</h3>
        {items.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No gear rows for this filter.</p> : null}
        {items.map((item) => (
          <GearRow key={item.id} item={item} onAudit={onAudit} onNotes={onNotes} onRemove={onRemove} />
        ))}
      </section>

      <section className="mt-8" data-bot="recreation-add-item">
        <form className="rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={onAddItem}>
          <h3 className="font-display text-2xl">Add Custom Gear</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select className={field} data-bot="recreation-item-house" value={itemDraft.house} onChange={(event) => changeItemHouse(event.target.value as RecreationHouseId)}>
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
                data-bot="recreation-item-category"
                value={itemDraft.category}
                onChange={(event) => setItemDraft({ ...itemDraft, category: event.target.value as RecreationCategory })}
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
              <input type="text" required className={field} data-bot="recreation-item-zone" value={itemDraft.zone} onChange={(event) => setItemDraft({ ...itemDraft, zone: event.target.value })} />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Cadence days
              <input
                type="text"
                inputMode="numeric"
                className={field}
                data-bot="recreation-item-cadence"
                value={itemDraft.cadence}
                placeholder="Blank uses the category cadence"
                onChange={(event) => setItemDraft({ ...itemDraft, cadence: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Gear name
              <input type="text" required className={field} data-bot="recreation-item-label" value={itemDraft.label} onChange={(event) => setItemDraft({ ...itemDraft, label: event.target.value })} />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Notes
              <input type="text" className={field} data-bot="recreation-item-notes" value={itemDraft.notes} onChange={(event) => setItemDraft({ ...itemDraft, notes: event.target.value })} />
            </label>
          </div>
          <button type="submit" data-bot="recreation-item-save" className={`${chipOn} mt-4`}>
            Add Gear Item
          </button>
        </form>
      </section>

      <section className="mt-8" data-bot="recreation-logs">
        <h3 className="font-display text-2xl">Audit and replacement log</h3>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">{logs.length === 0 ? 'No missing-piece or replacement logs yet.' : `${logs.length} log rows in this view.`}</p>
        <div className="mt-3 space-y-3">
          {logs.map((log) => (
            <LogRow key={log.id} log={log} onDelete={onDeleteLog} />
          ))}
        </div>
        <form className="mt-4 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="recreation-add-log" onSubmit={onAddLog}>
          <h3 className="font-display text-2xl">Log missing pieces or a replacement</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select className={field} data-bot="recreation-log-house" value={logDraft.house} onChange={(event) => changeLogHouse(event.target.value as RecreationHouseId)}>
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
                data-bot="recreation-log-category"
                value={logDraft.category}
                onChange={(event) => setLogDraft({ ...logDraft, category: event.target.value as RecreationCategory })}
              >
                {categoriesForHouse(logDraft.house).map((id) => (
                  <option key={id} value={id}>
                    {CATEGORY_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Kind
              <select className={field} data-bot="recreation-log-kind" value={logDraft.kind} onChange={(event) => setLogDraft({ ...logDraft, kind: event.target.value as RecreationLogKind })}>
                {RECREATION_LOG_KINDS.map((id) => (
                  <option key={id} value={id}>
                    {LOG_KIND_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Date
              <input type="date" className={field} data-bot="recreation-log-date" value={logDraft.loggedIso} onChange={(event) => setLogDraft({ ...logDraft, loggedIso: event.target.value })} />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              What is missing or replaced
              <input type="text" required className={field} data-bot="recreation-log-label" value={logDraft.label} onChange={(event) => setLogDraft({ ...logDraft, label: event.target.value })} />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Optional cost USD
              <input
                type="text"
                inputMode="decimal"
                className={field}
                data-bot="recreation-log-cost"
                value={logDraft.cost}
                placeholder="Leave blank when unknown"
                onChange={(event) => setLogDraft({ ...logDraft, cost: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Notes
              <input type="text" className={field} data-bot="recreation-log-notes" value={logDraft.notes} onChange={(event) => setLogDraft({ ...logDraft, notes: event.target.value })} />
            </label>
          </div>
          <button type="submit" data-bot="recreation-log-save" className={`${chipOn} mt-4`}>
            Add Log
          </button>
        </form>
      </section>
    </section>
  );
}
