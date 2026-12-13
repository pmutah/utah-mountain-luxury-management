/**
 * Side 1 owner desk for printed guest signs, QR cards, and house-binder refresh.
 *
 * Starter rows stay unverified and the reprint log starts empty. A partner session
 * passes `hideLindon` and never sees that house. Persists through saveSignageDesk
 * at uml-inroom-signage-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABEL,
  HOUSE_AREA,
  HOUSE_LABEL,
  HOUSE_PILL,
  MARK_LABEL,
  SIGNAGE_BRIEF_TITLE,
  SIGNAGE_CATEGORIES,
  SIGNAGE_HONESTY_NOTICE,
  SIGNAGE_MARKS,
  SIGNAGE_STORAGE_KEY,
  addSignage,
  addSignageLog,
  categoriesForHouse,
  exportSignageCsv,
  exportSignageJson,
  formatSignageBriefText,
  listSignage,
  listSignageLogs,
  loadSignageDesk,
  markSignage,
  publishedSignageClock,
  removeSignage,
  removeSignageLog,
  resetVisibleSignage,
  resolveSignageToday,
  saveSignageDesk,
  setSignageNote,
  setSignageQr,
  signageDeskLead,
  signageKpis,
  signageRefusalMessage,
  signageScanTarget,
  starterSignageState,
  visibleSignageHouses,
  type ListedSignage,
  type ListedSignageLog,
  type SignageCategory,
  type SignageHouseId,
  type SignageMark,
  type SignageQr,
  type SignageState,
  type SignageStatus,
} from '../lib/inroom-signage-desk';

export type InRoomSignageDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="inroom-signage-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="inroom-signage-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="inroom-signage-desk"] button,
[data-bot="inroom-signage-desk"] input,
[data-bot="inroom-signage-desk"] select,
[data-bot="inroom-signage-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="inroom-signage-desk"] *,
  [data-bot="inroom-signage-desk"] *::before,
  [data-bot="inroom-signage-desk"] *::after {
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

type HouseFilter = SignageHouseId | 'all';
type CategoryFilter = SignageCategory | 'all';

type ItemDraft = {
  house: SignageHouseId;
  category: SignageCategory;
  placement: string;
  label: string;
  cadence: string;
  notes: string;
};

type LogDraft = {
  house: SignageHouseId;
  category: SignageCategory;
  result: SignageMark;
  label: string;
  notes: string;
  loggedIso: string;
};

function firstCategory(house: SignageHouseId): SignageCategory {
  return categoriesForHouse(house)[0] ?? 'welcome_qr_card';
}

function blankItemDraft(hideLindon: boolean): ItemDraft {
  const house = visibleSignageHouses(hideLindon)[0] ?? 'river';
  return { house, category: firstCategory(house), placement: '', label: '', cadence: '', notes: '' };
}

function blankLogDraft(hideLindon: boolean, today: string): LogDraft {
  const house = visibleSignageHouses(hideLindon)[0] ?? 'river';
  return { house, category: firstCategory(house), result: 'clean_verified', label: '', notes: '', loggedIso: today };
}

function readInitial(hideLindon: boolean): SignageState {
  if (typeof window === 'undefined') return starterSignageState({ hideLindon });
  try {
    return loadSignageDesk(window.localStorage, { hideLindon });
  } catch {
    return starterSignageState({ hideLindon });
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

function statusTone(status: SignageStatus): string {
  if (status === 'overdue' || status === 'needs_reprint' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'current') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(item: ListedSignage): string {
  if (item.status === 'unverified' || item.lastAuditedIso == null) return 'No audit date recorded';
  if (item.status === 'needs_reprint') return `Reprint needed since ${item.lastAuditedIso}`;
  if (item.status === 'overdue') return `Overdue since ${item.nextDueIso ?? 'the cadence date'}`;
  if (item.status === 'due_soon') return `Due ${item.nextDueIso ?? 'soon'}`;
  return `Current. Next due ${item.nextDueIso ?? 'unscheduled'}`;
}

function SignRow({
  item,
  onMark,
  onQr,
  onNotes,
  onRemove,
}: {
  item: ListedSignage;
  onMark: (id: string, result: SignageMark) => void;
  onQr: (id: string, result: SignageQr) => void;
  onNotes: (id: string, value: string) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`inroom-sign-${item.id}`}
      data-house={item.house}
      data-category={item.category}
      data-status={item.status}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{item.houseLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{item.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{item.placement}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(item.status) }}>
          {item.statusLabel}
        </p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{item.label}</h3>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Every {item.cadenceDays} days · {timingLine(item)} · {item.qrLabel}
      </p>
      {item.publishedClock ? (
        <p className="mt-2 text-sm leading-6 text-[var(--uml-ink)]" data-bot={`inroom-sign-clock-${item.id}`}>
          Published clock: {item.publishedClock}
        </p>
      ) : null}
      {item.scanTarget ? (
        <p className="mt-2 text-sm leading-6 text-[var(--uml-ink)]" data-bot={`inroom-sign-url-${item.id}`}>
          Live URL: {item.scanTarget}
        </p>
      ) : null}
      <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Notes
        <input
          type="text"
          className={field}
          data-bot={`inroom-sign-notes-${item.id}`}
          value={item.notes}
          placeholder="Placement, scan result, or reprint note"
          onChange={(event) => onNotes(item.id, event.target.value)}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot={`inroom-sign-clean-${item.id}`} className={chipOn} onClick={() => onMark(item.id, 'clean_verified')}>
          Clean verified
        </button>
        <button type="button" data-bot={`inroom-sign-reprint-${item.id}`} className={chipIdle} onClick={() => onMark(item.id, 'needs_reprint')}>
          Needs reprint
        </button>
        <button type="button" data-bot={`inroom-sign-reprinted-${item.id}`} className={chipIdle} onClick={() => onMark(item.id, 'reprinted')}>
          Reprinted
        </button>
        <button type="button" data-bot={`inroom-sign-qr-live-${item.id}`} className={chipIdle} onClick={() => onQr(item.id, 'scans_live')}>
          Scans live
        </button>
        <button type="button" data-bot={`inroom-sign-qr-stale-${item.id}`} className={chipIdle} onClick={() => onQr(item.id, 'stale_target')}>
          Stale URL
        </button>
        {item.custom ? (
          <button type="button" data-bot={`inroom-sign-remove-${item.id}`} className={chipIdle} onClick={() => onRemove(item.id)}>
            Remove Custom Sign
          </button>
        ) : null}
      </div>
    </article>
  );
}

function LogRow({ log, onDelete }: { log: ListedSignageLog; onDelete: (id: string) => void }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] p-4" data-bot={`inroom-sign-log-${log.id}`} data-house={log.house}>
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.categoryLabel} · {log.kindLabel} · {log.resultLabel} · {log.loggedIso ?? 'date not recorded'}
      </p>
      <h3 className="mt-2 text-lg">{log.label}</h3>
      {log.notes ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.notes}</p> : null}
      <button type="button" data-bot={`inroom-sign-log-delete-${log.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(log.id)}>
        Delete log
      </button>
    </article>
  );
}

export function InRoomSignageDesk({ hideLindon = false, todayIso }: InRoomSignageDeskProps) {
  const today = React.useMemo(() => resolveSignageToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<SignageState>(() => readInitial(hideLindon));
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
  const houses = visibleSignageHouses(hideLindon);
  const screenQuery = React.useMemo(
    () => ({ hideLindon, todayIso: today, house: activeHouse, category }),
    [hideLindon, today, activeHouse, category],
  );
  const auditQuery = React.useMemo(() => ({ hideLindon, todayIso: today }), [hideLindon, today]);
  const kpis = React.useMemo(() => signageKpis(state, screenQuery), [state, screenQuery]);
  const items = React.useMemo(() => listSignage(state, screenQuery), [state, screenQuery]);
  const logs = React.useMemo(() => listSignageLogs(state, screenQuery), [state, screenQuery]);
  const brief = React.useMemo(() => formatSignageBriefText(state, auditQuery), [state, auditQuery]);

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
    const nextToday = resolveSignageToday(todayIso);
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
    saveSignageDesk(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function onMark(id: string, result: SignageMark) {
    const next = markSignage(state, id, result, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(signageRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setNotice('Sign audit saved.');
  }

  function onQr(id: string, result: SignageQr) {
    const next = setSignageQr(state, id, result, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(signageRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setNotice('QR scan test saved.');
  }

  function onNotes(id: string, value: string) {
    const next = setSignageNote(state, id, value, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(signageRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
  }

  function onRemove(id: string) {
    const next = removeSignage(state, id, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(signageRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setNotice('Custom sign removed.');
  }

  function onDeleteLog(id: string) {
    const next = removeSignageLog(state, id, { hideLindon, todayIso: today });
    if (!next.ok) {
      setNotice(signageRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setNotice('Log row removed.');
  }

  function onAddItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = addSignage(
      state,
      {
        house: itemDraft.house,
        category: itemDraft.category,
        placement: itemDraft.placement,
        label: itemDraft.label,
        notes: itemDraft.notes,
        cadenceDays: itemDraft.cadence.trim() === '' ? null : itemDraft.cadence,
      },
      { hideLindon, todayIso: today },
    );
    if (!next.ok) {
      setNotice(signageRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setItemDraft({ ...blankItemDraft(hideLindon), house: itemDraft.house, category: itemDraft.category });
    setNotice('Custom sign added.');
  }

  function onAddLog(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = addSignageLog(
      state,
      {
        house: logDraft.house,
        category: logDraft.category,
        result: logDraft.result,
        label: logDraft.label,
        notes: logDraft.notes,
        loggedIso: logDraft.loggedIso.trim() === '' ? null : logDraft.loggedIso,
      },
      { hideLindon, todayIso: today },
    );
    if (!next.ok) {
      setNotice(signageRefusalMessage(next.reason));
      return;
    }
    setState(next.state);
    setLogDraft({ ...blankLogDraft(hideLindon, today), house: logDraft.house, category: logDraft.category, result: logDraft.result });
    setNotice('Audit note saved.');
  }

  function onReset() {
    setState(resetVisibleSignage(state, { hideLindon }));
    setNotice('Visible signs reset.');
  }

  function exportCsv() {
    download(`uml-inroom-signage-${today}.csv`, 'text/csv;charset=utf-8', exportSignageCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-inroom-signage-${today}.json`, 'application/json;charset=utf-8', exportSignageJson(state, auditQuery));
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Print refresh brief copied.');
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
      setNotice(fallback ? 'Print refresh brief copied.' : 'Clipboard was blocked. The brief is selected in the box.');
    }
  }

  function changeItemHouse(nextHouse: SignageHouseId) {
    const allowed = categoriesForHouse(nextHouse);
    const nextCategory = allowed.includes(itemDraft.category) ? itemDraft.category : firstCategory(nextHouse);
    setItemDraft({ ...itemDraft, house: nextHouse, category: nextCategory });
  }

  function changeLogHouse(nextHouse: SignageHouseId) {
    const allowed = categoriesForHouse(nextHouse);
    const nextCategory = allowed.includes(logDraft.category) ? logDraft.category : firstCategory(nextHouse);
    setLogDraft({ ...logDraft, house: nextHouse, category: nextCategory });
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="inroom-signage-desk"
      data-storage-key={SIGNAGE_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="In-room signage desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">{SIGNAGE_BRIEF_TITLE}</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{signageDeskLead(hideLindon)}</p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{SIGNAGE_HONESTY_NOTICE}</p>
      </header>

      <div className="mt-4 space-y-2">
        {houses.map((id) => {
          const url = signageScanTarget(id, { hideLindon });
          return (
            <div key={id} data-bot={`inroom-signage-area-${id}`}>
              <p className="text-sm leading-6 text-[var(--uml-muted)]">
                {HOUSE_LABEL[id]}. {HOUSE_AREA[id]}
              </p>
              <p className="text-sm leading-6 text-[var(--uml-ink)]" data-bot={`inroom-signage-clock-${id}`}>
                {publishedSignageClock(id)}
                {url ? ` Live QR ${url}` : ''}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-6" data-bot="inroom-signage-kpis" aria-label="In-room signage summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="inroom-signage-kpi-total" data-count={kpis.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Signs</p>
          <p className="uml-num mt-1 text-3xl">{kpis.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="inroom-signage-kpi-unverified" data-count={kpis.unverified}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unverified</p>
          <p className="uml-num mt-1 text-3xl">{kpis.unverified}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="inroom-signage-kpi-current" data-count={kpis.current}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Current</p>
          <p className="uml-num mt-1 text-3xl">{kpis.current}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="inroom-signage-kpi-due" data-count={kpis.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due Soon</p>
          <p className="uml-num mt-1 text-3xl">{kpis.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="inroom-signage-kpi-overdue" data-count={kpis.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{kpis.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="inroom-signage-kpi-reprint" data-count={kpis.needsReprint}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Needs Reprint</p>
          <p className="uml-num mt-1 text-3xl">{kpis.needsReprint}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="inroom-signage-house-filters">
        <button type="button" data-bot="inroom-signage-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`inroom-signage-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_PILL[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="inroom-signage-category-filters">
        <button type="button" data-bot="inroom-signage-category-all" aria-pressed={category === 'all'} className={category === 'all' ? chipOn : chipIdle} onClick={() => setCategory('all')}>
          All categories
        </button>
        {SIGNAGE_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`inroom-signage-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="inroom-signage-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy Brief'}
        </button>
        <button type="button" data-bot="inroom-signage-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="inroom-signage-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="inroom-signage-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset Visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="inroom-signage-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="inroom-signage-brief"
        aria-label="In-room signage and print refresh brief"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="inroom-signage-items">
        <h3 className="font-display text-2xl">Sign rows</h3>
        {items.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No signs for this filter.</p> : null}
        {items.map((item) => (
          <SignRow key={item.id} item={item} onMark={onMark} onQr={onQr} onNotes={onNotes} onRemove={onRemove} />
        ))}
      </section>

      <section className="mt-8" data-bot="inroom-signage-add-item">
        <form className="rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={onAddItem}>
          <h3 className="font-display text-2xl">Add a physical sign</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select className={field} data-bot="inroom-signage-item-house" value={itemDraft.house} onChange={(event) => changeItemHouse(event.target.value as SignageHouseId)}>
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
                data-bot="inroom-signage-item-category"
                value={itemDraft.category}
                onChange={(event) => setItemDraft({ ...itemDraft, category: event.target.value as SignageCategory })}
              >
                {categoriesForHouse(itemDraft.house).map((id) => (
                  <option key={id} value={id}>
                    {CATEGORY_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Placement
              <input type="text" required className={field} data-bot="inroom-signage-item-placement" value={itemDraft.placement} onChange={(event) => setItemDraft({ ...itemDraft, placement: event.target.value })} />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Cadence days
              <input
                type="text"
                inputMode="numeric"
                className={field}
                data-bot="inroom-signage-item-cadence"
                value={itemDraft.cadence}
                placeholder="Blank uses the category cadence"
                onChange={(event) => setItemDraft({ ...itemDraft, cadence: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Sign name
              <input type="text" required className={field} data-bot="inroom-signage-item-label" value={itemDraft.label} onChange={(event) => setItemDraft({ ...itemDraft, label: event.target.value })} />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Notes
              <input type="text" className={field} data-bot="inroom-signage-item-notes" value={itemDraft.notes} onChange={(event) => setItemDraft({ ...itemDraft, notes: event.target.value })} />
            </label>
          </div>
          <button type="submit" data-bot="inroom-signage-item-save" className={`${chipOn} mt-4`}>
            Add Sign
          </button>
        </form>
      </section>

      <section className="mt-8" data-bot="inroom-signage-logs">
        <h3 className="font-display text-2xl">Reprint and audit log</h3>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">{logs.length === 0 ? 'No reprint or audit logs yet.' : `${logs.length} log rows in this view.`}</p>
        <div className="mt-3 space-y-3">
          {logs.map((log) => (
            <LogRow key={log.id} log={log} onDelete={onDeleteLog} />
          ))}
        </div>
        <form className="mt-4 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="inroom-signage-add-log" onSubmit={onAddLog}>
          <h3 className="font-display text-2xl">Add an audit note</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select className={field} data-bot="inroom-signage-log-house" value={logDraft.house} onChange={(event) => changeLogHouse(event.target.value as SignageHouseId)}>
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
                data-bot="inroom-signage-log-category"
                value={logDraft.category}
                onChange={(event) => setLogDraft({ ...logDraft, category: event.target.value as SignageCategory })}
              >
                {categoriesForHouse(logDraft.house).map((id) => (
                  <option key={id} value={id}>
                    {CATEGORY_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Result
              <select className={field} data-bot="inroom-signage-log-result" value={logDraft.result} onChange={(event) => setLogDraft({ ...logDraft, result: event.target.value as SignageMark })}>
                {SIGNAGE_MARKS.map((id) => (
                  <option key={id} value={id}>
                    {MARK_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Date
              <input type="date" className={field} data-bot="inroom-signage-log-date" value={logDraft.loggedIso} onChange={(event) => setLogDraft({ ...logDraft, loggedIso: event.target.value })} />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              What was checked or reprinted
              <input type="text" required className={field} data-bot="inroom-signage-log-label" value={logDraft.label} onChange={(event) => setLogDraft({ ...logDraft, label: event.target.value })} />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Notes
              <input type="text" className={field} data-bot="inroom-signage-log-notes" value={logDraft.notes} onChange={(event) => setLogDraft({ ...logDraft, notes: event.target.value })} />
            </label>
          </div>
          <button type="submit" data-bot="inroom-signage-log-save" className={`${chipOn} mt-4`}>
            Add Audit Note
          </button>
        </form>
      </section>
    </section>
  );
}
