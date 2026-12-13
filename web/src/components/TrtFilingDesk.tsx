/**
 * Side 1 owner desk for Utah TRT remittance, TAP filings, and license renewals.
 *
 * River, Ranch, and the residential house each keep their own obligations.
 * Dates, rates, and confirmation numbers stay blank until an owner records them.
 * A partner session passes `hideLindon` and never sees the residential house,
 * its remittances, or its exports. Persists through saveTrtDesk at
 * uml-trt-filing-desk-v1.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import type { Reservation } from '../lib/api';
import {
  CADENCE_LABEL,
  CATEGORY_LABEL,
  HOUSE_AREA,
  HOUSE_CHIP,
  HOUSE_LABEL,
  LANE_LABEL,
  TRT_CADENCES,
  TRT_CATEGORIES,
  TRT_CPA_NOTICE,
  TRT_DUE_SOON_DAYS,
  TRT_LANE_NOTE,
  TRT_STORAGE_KEY,
  addTrtRemittance,
  categoriesOnHouse,
  deleteTrtRemittance,
  exportTrtCsv,
  exportTrtJson,
  formatTrtBriefText,
  listTrtObligations,
  listTrtRemittances,
  loadTrtDesk,
  resetVisibleTrt,
  resolveTrtToday,
  saveTrtDesk,
  starterTrtState,
  summarizeTrt,
  summarizeTrtStays,
  trtDeskLead,
  trtRefusalMessage,
  updateTrtObligation,
  visibleTrtHouses,
  type ListedTrtObligation,
  type ListedTrtRemittance,
  type TrtCadence,
  type TrtCategory,
  type TrtDueStatus,
  type TrtFilingDraft,
  type TrtHouseId,
  type TrtState,
} from '../lib/trt-filing-desk';

export type TrtFilingDeskProps = {
  reservations?: Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="trt-filing-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="trt-filing-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="trt-filing-desk"] button,
[data-bot="trt-filing-desk"] input,
[data-bot="trt-filing-desk"] select,
[data-bot="trt-filing-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="trt-filing-desk"] *,
  [data-bot="trt-filing-desk"] *::before,
  [data-bot="trt-filing-desk"] *::after {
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

type HouseFilter = TrtHouseId | 'all';
type CategoryFilter = TrtCategory | 'all';

type Draft = {
  house: TrtHouseId;
  category: TrtCategory;
  obligationId: string;
  periodLabel: string;
  filedIso: string;
  directReconciled: boolean;
  otaReconciled: boolean;
  remittedUsd: string;
  confirmationNote: string;
  advanceDue: boolean;
};

function blankDraft(hideLindon: boolean, today: string): Draft {
  const house = visibleTrtHouses(hideLindon)[0] ?? 'river';
  const category = categoriesOnHouse(house)[0] ?? 'utah_tap_trt';
  return {
    house,
    category,
    obligationId: '',
    periodLabel: '',
    filedIso: today,
    directReconciled: false,
    otaReconciled: false,
    remittedUsd: '',
    confirmationNote: '',
    advanceDue: false,
  };
}

function readInitial(hideLindon: boolean): TrtState {
  if (typeof window === 'undefined') return starterTrtState({ hideLindon });
  try {
    return loadTrtDesk(window.localStorage, { hideLindon });
  } catch {
    return starterTrtState({ hideLindon });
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

function statusTone(status: TrtDueStatus): string {
  if (status === 'overdue' || status === 'due_soon') return 'var(--uml-gold)';
  if (status === 'current') return 'var(--uml-glacier)';
  return 'var(--uml-muted)';
}

function timingLine(row: ListedTrtObligation): string {
  if (row.status === 'unscheduled' || row.daysRemaining == null) return 'Pending owner entry. No next due date.';
  if (row.status === 'overdue') return `Overdue by ${Math.abs(row.daysRemaining)} days. Next due ${row.nextDueIso}.`;
  if (row.daysRemaining === 0) return `Due today. Next due ${row.nextDueIso}.`;
  return `${row.daysRemaining} days left. Next due ${row.nextDueIso}.`;
}

function ObligationRow({
  row,
  onCadence,
  onDue,
  onRef,
}: {
  row: ListedTrtObligation;
  onCadence: (id: string, value: string) => void;
  onDue: (id: string, value: string) => void;
  onRef: (id: string, value: string) => void;
}) {
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
      data-bot={`trt-obligation-${row.id}`}
      data-house={row.house}
      data-category={row.category}
      data-status={row.status}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.houseLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.categoryLabel}</p>
        <p className="text-[10px] uppercase tracking-[0.16em]" style={{ color: statusTone(row.status) }}>
          {row.statusLabel}
        </p>
      </div>
      <h3 className="font-display mt-2 text-2xl leading-tight">{row.label}</h3>
      <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{row.detail}</p>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        {timingLine(row)} Last filed: {row.lastFiledIso ?? 'not recorded'}.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Cadence
          <select
            className={field}
            data-bot={`trt-cadence-${row.id}`}
            value={row.cadence ?? ''}
            onChange={(event) => onCadence(row.id, event.target.value)}
          >
            <option value="">Not set</option>
            {TRT_CADENCES.map((cadence) => (
              <option key={cadence} value={cadence}>
                {CADENCE_LABEL[cadence]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Next due
          <input
            type="date"
            className={field}
            data-bot={`trt-due-${row.id}`}
            value={row.nextDueIso}
            onChange={(event) => onDue(row.id, event.target.value)}
          />
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Confirmation ref
          <input
            type="text"
            className={field}
            data-bot={`trt-ref-${row.id}`}
            value={row.confirmationRef}
            placeholder="Optional, from your filing"
            onChange={(event) => onRef(row.id, event.target.value)}
          />
        </label>
      </div>
    </article>
  );
}

function RemittanceRow({ log, onDelete }: { log: ListedTrtRemittance; onDelete: (id: string) => void }) {
  const amount = log.remittedUsd == null ? 'Amount not entered' : `${log.remittedUsd.toFixed(2)} USD entered by owner`;
  return (
    <article
      className="rounded-2xl border border-[var(--uml-line)] p-4"
      data-bot={`trt-remittance-${log.id}`}
      data-house={log.house}
      data-category={log.category}
    >
      <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
        {log.houseLabel} · {log.categoryLabel} · {log.filedIso ?? 'date not recorded'}
      </p>
      <h3 className="mt-2 text-lg">{log.periodLabel}</h3>
      {log.obligationLabel ? <p className="mt-1 text-sm text-[var(--uml-muted)]">{log.obligationLabel}</p> : null}
      <p className="mt-2 text-sm text-[var(--uml-muted)]">
        Direct reconciled: {log.directReconciled ? 'yes' : 'no'} · OTA reconciled: {log.otaReconciled ? 'yes' : 'no'} · {amount}
      </p>
      {log.confirmationNote ? <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{log.confirmationNote}</p> : null}
      <button type="button" data-bot={`trt-remittance-delete-${log.id}`} className={`${chipIdle} mt-3`} onClick={() => onDelete(log.id)}>
        Delete log
      </button>
    </article>
  );
}

export function TrtFilingDesk({
  reservations = [],
  hideLindon = false,
  todayIso,
}: TrtFilingDeskProps) {
  const today = React.useMemo(() => resolveTrtToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<TrtState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [category, setCategory] = React.useState<CategoryFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon, today));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const houses = visibleTrtHouses(hideLindon);
  const draftCategories = categoriesOnHouse(draft.house);
  const screenQuery = React.useMemo(
    () => ({
      hideLindon,
      todayIso: today,
      house: activeHouse,
      category,
    }),
    [hideLindon, today, activeHouse, category],
  );
  const auditQuery = React.useMemo(
    () => ({ hideLindon, todayIso: today, reservations }),
    [hideLindon, today, reservations],
  );
  const summary = React.useMemo(() => summarizeTrt(state, screenQuery), [state, screenQuery]);
  const stays = React.useMemo(
    () => summarizeTrtStays(reservations, { hideLindon, todayIso: today, house: activeHouse }),
    [reservations, hideLindon, today, activeHouse],
  );
  const obligations = React.useMemo(() => listTrtObligations(state, screenQuery), [state, screenQuery]);
  const remittances = React.useMemo(() => listTrtRemittances(state, screenQuery), [state, screenQuery]);
  const obligationChoices = React.useMemo(
    () => listTrtObligations(state, { hideLindon, todayIso: today, house: draft.house, category: draft.category }),
    [state, hideLindon, today, draft.house, draft.category],
  );
  const obligationId = obligationChoices.some((row) => row.id === draft.obligationId)
    ? draft.obligationId
    : (obligationChoices[0]?.id ?? '');
  const brief = React.useMemo(() => formatTrtBriefText(state, auditQuery), [state, auditQuery]);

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
    const nextToday = resolveTrtToday(todayIso);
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
    saveTrtDesk(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function apply(result: ReturnType<typeof updateTrtObligation>, okMessage: string) {
    if (!result.ok) {
      setNotice(trtRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    if (okMessage) setNotice(okMessage);
  }

  function onCadence(id: string, value: string) {
    const cadence: TrtCadence | null = value === '' ? null : (TRT_CADENCES.find((item) => item === value) ?? null);
    if (value !== '' && cadence == null) return;
    apply(updateTrtObligation(state, id, { cadence }, { hideLindon, todayIso: today }), '');
  }

  function onDue(id: string, value: string) {
    apply(updateTrtObligation(state, id, { nextDueIso: value }, { hideLindon, todayIso: today }), '');
  }

  function onRef(id: string, value: string) {
    apply(updateTrtObligation(state, id, { confirmationRef: value }, { hideLindon, todayIso: today }), '');
  }

  function onDelete(id: string) {
    apply(deleteTrtRemittance(state, id, { hideLindon, todayIso: today }), 'Remittance log removed.');
  }

  function onHouseChange(value: string) {
    const next = houses.find((id) => id === value);
    if (!next) return;
    const allowed = categoriesOnHouse(next);
    const nextCategory = allowed.includes(draft.category) ? draft.category : (allowed[0] ?? 'utah_tap_trt');
    setDraft({ ...draft, house: next, category: nextCategory, obligationId: '' });
  }

  function onCategoryChange(value: string) {
    const next = draftCategories.find((id) => id === value);
    if (!next) return;
    setDraft({ ...draft, category: next, obligationId: '' });
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: TrtFilingDraft = {
      house: draft.house,
      category: draft.category,
      obligationId,
      periodLabel: draft.periodLabel,
      filedIso: draft.filedIso,
      directReconciled: draft.directReconciled,
      otaReconciled: draft.otaReconciled,
      remittedUsd: draft.remittedUsd,
      confirmationNote: draft.confirmationNote,
      advanceDue: draft.advanceDue,
    };
    const result = addTrtRemittance(state, payload, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(trtRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setDraft({ ...blankDraft(hideLindon, today), house: draft.house, category: draft.category });
    setNotice('Filing logged.');
  }

  function onReset() {
    setState(resetVisibleTrt(state, { hideLindon, todayIso: today }));
    setNotice('Visible obligations reset.');
  }

  function exportCsv() {
    download(`uml-trt-filing-desk-${today}.csv`, 'text/csv;charset=utf-8', exportTrtCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-trt-filing-desk-${today}.json`, 'application/json;charset=utf-8', exportTrtJson(state, auditQuery));
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Filing checklist copied.');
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
      setNotice(fallback ? 'Filing checklist copied.' : 'Clipboard was blocked. The checklist is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="trt-filing-desk"
      data-storage-key={TRT_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      aria-label="Owner local tax remittance, TRT filing, and license renewal calendar"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">TRT filing and license renewal calendar</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">{trtDeskLead(hideLindon)}</p>
      </header>
      <aside className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4" data-bot="trt-cpa-notice" role="note">
        <p className="text-sm leading-6">{TRT_CPA_NOTICE}</p>
      </aside>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3" data-bot="trt-kpis" aria-label="Filing summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="trt-kpi-unscheduled" data-count={summary.unscheduled}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Unlogged</p>
          <p className="uml-num mt-1 text-3xl">{summary.unscheduled}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="trt-kpi-current" data-count={summary.current}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Current</p>
          <p className="uml-num mt-1 text-3xl">{summary.current}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="trt-kpi-due-soon" data-count={summary.dueSoon}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Due Soon</p>
          <p className="uml-num mt-1 text-3xl">{summary.dueSoon}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="trt-kpi-overdue" data-count={summary.overdue}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Overdue</p>
          <p className="uml-num mt-1 text-3xl">{summary.overdue}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="trt-kpi-direct" data-count={stays.directStays}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{LANE_LABEL.direct} stays</p>
          <p className="uml-num mt-1 text-3xl">{stays.directStays}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="trt-kpi-marketplace" data-count={stays.marketplaceStays}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{LANE_LABEL.marketplace}</p>
          <p className="uml-num mt-1 text-3xl">{stays.marketplaceStays}</p>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3" data-bot="trt-house-kpis">
        {summary.houses.map((row) => (
          <div
            key={row.house}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3"
            data-bot={`trt-house-kpi-${row.house}`}
            data-house={row.house}
            data-count={row.total}
            data-unscheduled={row.unscheduled}
            data-overdue={row.overdue}
            data-current={row.current}
            data-due-soon={row.dueSoon}
          >
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{row.houseLabel}</p>
            <p className="mt-1 text-sm text-[var(--uml-ink)]">
              {row.unscheduled} unlogged · {row.overdue} overdue · {row.dueSoon} due soon · {row.current} current
            </p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">
        Due soon means a next due date within {TRT_DUE_SOON_DAYS} days, including the due date. Overdue means today is after that date. Unlogged means no next due date has been entered.
      </p>

      <section
        className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4"
        data-bot="trt-stay-split"
        data-direct={stays.directStays}
        data-marketplace={stays.marketplaceStays}
        data-other={stays.otherStays}
        data-cancelled={stays.cancelledSkipped}
      >
        <h3 className="font-display text-2xl">Direct stays and marketplace stays</h3>
        <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{TRT_LANE_NOTE}</p>
        <p className="mt-3 text-sm text-[var(--uml-ink)]">
          {LANE_LABEL.direct} {stays.directStays} · {LANE_LABEL.marketplace} {stays.marketplaceStays} · {LANE_LABEL.other}{' '}
          {stays.otherStays} · Cancelled excluded {stays.cancelledSkipped}
        </p>
        {stays.rows.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--uml-muted)]">No counted stays are in this reservation list.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {stays.rows.map((row) => (
              <p
                key={`${row.house}-${row.year}`}
                className="text-sm text-[var(--uml-muted)]"
                data-bot={`trt-stay-${row.house}-${row.year}`}
                data-house={row.house}
                data-year={row.year}
                data-direct={row.directStays}
                data-marketplace={row.marketplaceStays}
              >
                {row.year} {row.houseLabel}: {LANE_LABEL.direct} {row.directStays} ({row.directNights} nights) ·{' '}
                {LANE_LABEL.marketplace} {row.marketplaceStays} ({row.marketplaceNights} nights) · {LANE_LABEL.other}{' '}
                {row.otherStays}
              </p>
            ))}
          </div>
        )}
      </section>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="trt-house-filters">
        <button type="button" data-bot="trt-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`trt-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {HOUSE_CHIP[id]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" data-bot="trt-category-filters">
        <button type="button" data-bot="trt-category-all" aria-pressed={category === 'all'} className={category === 'all' ? chipOn : chipIdle} onClick={() => setCategory('all')}>
          All categories
        </button>
        {TRT_CATEGORIES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`trt-category-${id}`}
            aria-pressed={category === id}
            className={category === id ? chipOn : chipIdle}
            onClick={() => setCategory(id)}
          >
            {CATEGORY_LABEL[id]}
          </button>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        {houses.map((id) => (
          <p key={id} className="text-sm text-[var(--uml-muted)]" data-bot={`trt-area-${id}`}>
            {HOUSE_AREA[id]}
          </p>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" data-bot="trt-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <Copy size={14} aria-hidden />
          {copied ? 'Copied' : 'Copy checklist'}
        </button>
        <button type="button" data-bot="trt-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export CSV
        </button>
        <button type="button" data-bot="trt-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download size={14} aria-hidden />
          Export JSON
        </button>
        <button type="button" data-bot="trt-reset-visible" onClick={onReset} className={`${chipIdle} inline-flex items-center gap-2`}>
          <RotateCcw size={14} aria-hidden />
          Reset visible
        </button>
      </div>
      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="trt-notice">
          {notice}
        </p>
      ) : null}
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        rows={8}
        data-bot="trt-brief"
        aria-label="CPA and Utah TAP filing checklist"
        className={`${field} mt-4 font-mono text-xs leading-5`}
      />

      <section className="mt-8 space-y-3" data-bot="trt-obligations">
        <h3 className="font-display text-2xl">Filing and renewal obligations</h3>
        {obligations.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">No obligations for this filter.</p> : null}
        {obligations.map((row) => (
          <ObligationRow key={row.id} row={row} onCadence={onCadence} onDue={onDue} onRef={onRef} />
        ))}
      </section>

      <section className="mt-8" data-bot="trt-remittances">
        <h3 className="font-display text-2xl">Remittance log</h3>
        <div className="mt-3 space-y-3">
          {remittances.length === 0 ? (
            <p className="text-sm text-[var(--uml-muted)]">No remittances logged. Amounts stay blank until you enter a real filing.</p>
          ) : null}
          {remittances.map((log) => (
            <RemittanceRow key={log.id} log={log} onDelete={onDelete} />
          ))}
        </div>
        <form className="mt-4 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="trt-add-remittance" onSubmit={onAdd}>
          <h3 className="font-display text-2xl">Log a completed filing</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              House
              <select className={field} data-bot="trt-log-house" value={draft.house} onChange={(event) => onHouseChange(event.target.value)}>
                {houses.map((id) => (
                  <option key={id} value={id}>
                    {HOUSE_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Category
              <select className={field} data-bot="trt-log-category" value={draft.category} onChange={(event) => onCategoryChange(event.target.value)}>
                {draftCategories.map((id) => (
                  <option key={id} value={id}>
                    {CATEGORY_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Obligation
              <select
                className={field}
                data-bot="trt-log-obligation"
                value={obligationId}
                onChange={(event) => setDraft({ ...draft, obligationId: event.target.value })}
              >
                {obligationChoices.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Period
              <input
                type="text"
                className={field}
                data-bot="trt-log-period"
                value={draft.periodLabel}
                placeholder="Period label from the return"
                onChange={(event) => setDraft({ ...draft, periodLabel: event.target.value })}
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Filing date
              <input
                type="date"
                className={field}
                data-bot="trt-log-date"
                value={draft.filedIso}
                onChange={(event) => setDraft({ ...draft, filedIso: event.target.value })}
              />
            </label>
            <label className="flex items-end gap-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              <input
                type="checkbox"
                className="mb-2"
                data-bot="trt-log-direct"
                checked={draft.directReconciled}
                onChange={(event) => setDraft({ ...draft, directReconciled: event.target.checked })}
              />
              Direct reconciled
            </label>
            <label className="flex items-end gap-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              <input
                type="checkbox"
                className="mb-2"
                data-bot="trt-log-ota"
                checked={draft.otaReconciled}
                onChange={(event) => setDraft({ ...draft, otaReconciled: event.target.checked })}
              />
              OTA reconciled
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Remitted USD
              <input
                type="text"
                inputMode="decimal"
                className={field}
                data-bot="trt-log-amount"
                value={draft.remittedUsd}
                placeholder="Optional, entered by you"
                onChange={(event) => setDraft({ ...draft, remittedUsd: event.target.value })}
              />
            </label>
            <label className="flex items-end gap-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              <input
                type="checkbox"
                className="mb-2"
                data-bot="trt-log-advance"
                checked={draft.advanceDue}
                onChange={(event) => setDraft({ ...draft, advanceDue: event.target.checked })}
              />
              Advance next due by cadence
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2">
              Confirmation note
              <input
                type="text"
                className={field}
                data-bot="trt-log-note"
                value={draft.confirmationNote}
                placeholder="Optional"
                onChange={(event) => setDraft({ ...draft, confirmationNote: event.target.value })}
              />
            </label>
          </div>
          <button type="submit" data-bot="trt-log-save" className={`${chipOn} mt-4`}>
            Log filing
          </button>
        </form>
      </section>
    </section>
  );
}
