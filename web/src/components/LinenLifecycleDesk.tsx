/**
 * Side 1 owner desk for linen, bedding, and spa-towel rotation.
 *
 * Alpine Pine is the dark theme on :root. Fresh Snow is the light theme on
 * html[data-theme="snow"]. Both read the same --uml-* tokens.
 * A session with hideLindon never sees Lindon batches. Saving in that mode
 * leaves Lindon rows already in Storage on disk. Counts stay blank until logged.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardCopy, Download } from 'lucide-react';
import { denverToday } from '../lib/market/dates';
import {
  CATEGORY_LABEL,
  CONDITION_LABEL,
  FILTER_LABEL,
  HOUSE_LABEL,
  HOUSE_PILL,
  LINEN_CATEGORIES,
  LINEN_CONDITIONS,
  LINEN_STATUSES,
  STATUS_FILTERS,
  STATUS_LABEL,
  addHouseStarters,
  categoryApplies,
  emptyLedger,
  exportLinenCsv,
  exportLinenJson,
  isIsoDate,
  linenBrief,
  linenCounts,
  linenDeskLead,
  linenRefusalMessage,
  linenRows,
  loadLedger,
  logCountAudit,
  retireOneSet,
  saveLedger,
  setBatchNotes,
  setCondition,
  visibleLinenHouses,
  type LinenCategory,
  type LinenHouseId,
  type LinenLedger,
  type LinenResult,
  type LinenRow,
  type LinenStatusFilter,
} from '../lib/linen-lifecycle';

export type LinenLifecycleDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="linen-lifecycle-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="linen-lifecycle-desk"] button {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
[data-bot="linen-lifecycle-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="linen-lifecycle-desk"] *,
  [data-bot="linen-lifecycle-desk"] *::before,
  [data-bot="linen-lifecycle-desk"] *::after {
    transition: none !important;
    animation: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)] outline-none';

function readInitial(hideLindon: boolean): LinenLedger {
  if (typeof window === 'undefined') return emptyLedger();
  return loadLedger(window.localStorage, { hideLindon });
}

function statusClass(status: LinenRow['status']): string {
  if (status === 'retire_action') return 'border-[var(--uml-danger)] text-[var(--uml-danger)]';
  if (status === 'below_par' || status === 'audit_due') return 'border-[var(--uml-gold)] text-[var(--uml-gold)]';
  if (status === 'ready') return 'border-[var(--uml-glacier)] text-[var(--uml-glacier)]';
  return 'border-[var(--uml-line)] text-[var(--uml-muted)]';
}

function countClass(kind: LinenRow['status'] | 'retired'): string {
  if (kind === 'retire_action') return 'text-[var(--uml-danger)]';
  if (kind === 'below_par' || kind === 'audit_due') return 'text-[var(--uml-gold)]';
  if (kind === 'ready') return 'text-[var(--uml-glacier)]';
  return 'text-[var(--uml-muted)]';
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

function countedLabel(row: LinenRow): string {
  if (row.activeGoodSets == null) return 'Uncounted';
  return String(row.activeGoodSets);
}

export function LinenLifecycleDesk({ hideLindon = false, todayIso }: LinenLifecycleDeskProps) {
  const today = todayIso && isIsoDate(todayIso) ? todayIso : denverToday();
  const [ledger, setLedger] = useState<LinenLedger>(() => readInitial(hideLindon));
  const [houseFilter, setHouseFilter] = useState<LinenHouseId | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<LinenCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<LinenStatusFilter>('all');
  const [notice, setNotice] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const hideRef = useRef(hideLindon);
  const briefRef = useRef<HTMLTextAreaElement | null>(null);
  const activeHouse: LinenHouseId | 'all' = hideLindon && houseFilter === 'lindon' ? 'all' : houseFilter;
  const houses = visibleLinenHouses(hideLindon);
  const categoryChoices = LINEN_CATEGORIES.filter((category) => {
    const scope = activeHouse === 'all' ? houses : [activeHouse];
    return scope.some((house) => categoryApplies(house, category));
  });
  const activeCategory: LinenCategory | 'all' =
    categoryFilter !== 'all' && !categoryChoices.includes(categoryFilter) ? 'all' : categoryFilter;
  const query = useMemo(
    () => ({ hideLindon, house: activeHouse, category: activeCategory, status: statusFilter, todayIso: today }),
    [hideLindon, activeHouse, activeCategory, statusFilter, today],
  );
  const rows = useMemo(() => linenRows(ledger, query), [ledger, query]);
  const counts = useMemo(() => linenCounts(rows), [rows]);
  const brief = useMemo(() => linenBrief(ledger, query), [ledger, query]);
  const panels = activeHouse === 'all' ? houses : [activeHouse];

  useEffect(() => {
    if (hideLindon && houseFilter === 'lindon') setHouseFilter('all');
  }, [hideLindon, houseFilter]);

  useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    setLedger(readInitial(hideLindon));
  }, [hideLindon]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    saveLedger(window.localStorage, ledger, { hideLindon });
  }, [ledger, hideLindon]);

  function apply(result: LinenResult, success: string) {
    if (!result.ok) {
      setNotice(linenRefusalMessage(result.reason));
      return;
    }
    setNotice(success);
    setLedger(result.ledger);
  }

  function addStarter(house: LinenHouseId) {
    const result = addHouseStarters(ledger, house, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(linenRefusalMessage(result.reason));
      return;
    }
    setLedger(result.ledger);
    setNotice(
      result.added === 0
        ? `${HOUSE_LABEL[house]} starter batches are already on the desk.`
        : `Added ${result.added} ${HOUSE_LABEL[house]} starter batches. Counts stay blank until you log them.`,
    );
  }

  function commitCount(row: LinenRow) {
    const draft = drafts[row.id];
    const raw = (draft !== undefined ? draft : row.activeGoodSets == null ? '' : String(row.activeGoodSets)).trim();
    if (!raw) {
      setNotice('Enter the good-set count.');
      return;
    }
    const parsed = Number(raw);
    const result = logCountAudit(ledger, row.id, parsed, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(linenRefusalMessage(result.reason));
      return;
    }
    setDrafts((current) => {
      const next = { ...current };
      delete next[row.id];
      return next;
    });
    setNotice('Logged the count and stamped today.');
    setLedger(result.ledger);
  }

  function onCondition(row: LinenRow, value: string) {
    const condition = LINEN_CONDITIONS.find((item) => item === value);
    if (!condition) return;
    apply(setCondition(ledger, row.id, condition, { hideLindon }), 'Updated the condition.');
  }

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setNotice('Copied the housekeeping brief.');
    } catch {
      const node = briefRef.current;
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The brief is selected in the box.');
    }
  }

  function exportCsv() {
    download('uml-linen-lifecycle.csv', 'text/csv', exportLinenCsv(ledger, query));
    setNotice('Exported the linen CSV for this view.');
  }

  function exportJson() {
    download('uml-linen-lifecycle.json', 'application/json', exportLinenJson(ledger, query));
    setNotice('Exported the linen JSON for this view.');
  }

  return (
    <section
      data-bot="linen-lifecycle-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-empty={ledger.batches.length === 0 ? 'yes' : 'no'}
      data-themes="alpine-pine fresh-snow"
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Linen, bedding, and spa-towel desk"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">Linen vault</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">{linenDeskLead(hideLindon)}</p>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {LINEN_STATUSES.map((status) => (
          <div
            key={status}
            data-bot={`linen-kpi-${status}`}
            data-count={counts[status]}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3"
          >
            <p className={`font-display text-3xl ${countClass(status)}`}>{counts[status]}</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{STATUS_LABEL[status]}</p>
            {status === 'below_par' && counts.setsShort > 0 ? (
              <p className="mt-1 text-xs text-[var(--uml-muted)]">{counts.setsShort} sets short</p>
            ) : null}
          </div>
        ))}
        <div
          data-bot="linen-kpi-retired"
          data-count={counts.retiredSets}
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3"
        >
          <p className={`font-display text-3xl ${countClass('retired')}`}>{counts.retiredSets}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Retired sets</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        <button
          type="button"
          data-bot="linen-house-all"
          aria-pressed={activeHouse === 'all'}
          className={activeHouse === 'all' ? chipOn : chipIdle}
          onClick={() => setHouseFilter('all')}
        >
          All
        </button>
        {houses.map((house) => (
          <button
            key={house}
            type="button"
            data-bot={`linen-house-${house}`}
            aria-pressed={activeHouse === house}
            className={activeHouse === house ? chipOn : chipIdle}
            onClick={() => setHouseFilter(house)}
          >
            {HOUSE_PILL[house]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Category">
        <button
          type="button"
          data-bot="linen-category-all"
          aria-pressed={activeCategory === 'all'}
          className={activeCategory === 'all' ? chipOn : chipIdle}
          onClick={() => setCategoryFilter('all')}
        >
          All categories
        </button>
        {categoryChoices.map((category) => (
          <button
            key={category}
            type="button"
            data-bot={`linen-category-${category}`}
            aria-pressed={activeCategory === category}
            className={activeCategory === category ? chipOn : chipIdle}
            onClick={() => setCategoryFilter(category)}
          >
            {CATEGORY_LABEL[category]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Readiness">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            data-bot={`linen-status-${status}`}
            aria-pressed={statusFilter === status}
            className={statusFilter === status ? chipOn : chipIdle}
            onClick={() => setStatusFilter(status)}
          >
            {FILTER_LABEL[status]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {houses.map((house) => (
          <button
            key={house}
            type="button"
            data-bot={`linen-starter-${house}`}
            className={ledger.batches.length === 0 ? chipOn : chipIdle}
            onClick={() => addStarter(house)}
          >
            Add {HOUSE_PILL[house]} starter batches
          </button>
        ))}
        <button type="button" data-bot="linen-copy-brief" onClick={() => void copyBrief()} className={`${chipOn} inline-flex items-center gap-2`}>
          <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy audit brief
        </button>
        <button type="button" data-bot="linen-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          CSV
        </button>
        <button type="button" data-bot="linen-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          JSON
        </button>
      </div>

      {notice ? (
        <p data-bot="linen-notice" className="mt-4 text-sm text-[var(--uml-glacier)]" role="status">
          {notice}
        </p>
      ) : null}

      <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="linen-brief">
        Housekeeping linen audit and replacement brief
        <textarea
          id="linen-brief"
          ref={briefRef}
          data-bot="linen-brief"
          readOnly
          value={brief}
          rows={Math.min(16, Math.max(8, brief.split('\n').length))}
          className="mt-2 max-h-72 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4 font-mono text-xs leading-5 text-[var(--uml-ink)]"
        />
      </label>

      {rows.length === 0 ? (
        <p data-bot="linen-empty" className="mt-6 text-sm text-[var(--uml-muted)]">
          {ledger.batches.length === 0
            ? 'The vault is empty. Add a starter batch for a house when you are ready to count.'
            : 'Nothing in this view.'}
        </p>
      ) : (
        <div className="mt-6 space-y-8">
          {panels.map((house) => {
            const houseRows = rows.filter((row) => row.house === house);
            if (houseRows.length === 0) return null;
            return (
              <section key={house} data-bot={`linen-panel-${house}`} aria-label={HOUSE_LABEL[house]}>
                <h3 className="font-display text-2xl text-[var(--uml-ink)]">{HOUSE_LABEL[house]}</h3>
                <div className="mt-4 grid gap-3">
                  {houseRows.map((row) => {
                    const draft = drafts[row.id];
                    const shown = draft !== undefined ? draft : row.activeGoodSets == null ? '' : String(row.activeGoodSets);
                    return (
                      <article
                        key={row.id}
                        data-bot={`linen-row-${row.id}`}
                        data-house={row.house}
                        data-category={row.category}
                        data-status={row.status}
                        data-par={row.parTargetSets}
                        data-active={row.activeGoodSets ?? ''}
                        className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--uml-gold)]">{row.categoryLabel}</p>
                            <h4 className="mt-1 font-display text-2xl text-[var(--uml-ink)]">{row.label}</h4>
                            <p className="mt-1 text-sm text-[var(--uml-muted)]">{row.grounds}</p>
                          </div>
                          <span className={`rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.14em] ${statusClass(row.status)}`}>
                            {row.statusLabel}
                          </span>
                        </div>
                        <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot={`linen-guidance-${row.id}`}>
                          {row.guidance}
                        </p>
                        <p className="mt-2 text-xs text-[var(--uml-muted)]">
                          Par {row.parTargetSets} sets. Good sets {countedLabel(row)}. Retired {row.retiredSets}. Last inspection{' '}
                          {row.lastInspectedIso ?? 'not on file'}.
                        </p>
                        <div className="mt-3 flex flex-wrap items-end gap-3">
                          <label className="block text-xs text-[var(--uml-muted)]" htmlFor={`linen-count-${row.id}`}>
                            Good sets
                            <input
                              id={`linen-count-${row.id}`}
                              data-bot={`linen-count-${row.id}`}
                              inputMode="numeric"
                              value={shown}
                              placeholder="Uncounted"
                              autoComplete="off"
                              onChange={(event) => setDrafts((current) => ({ ...current, [row.id]: event.target.value }))}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  commitCount(row);
                                }
                              }}
                              className={field}
                            />
                          </label>
                          <button type="button" data-bot={`linen-audit-${row.id}`} className={chipOn} onClick={() => commitCount(row)}>
                            Log count / audit today
                          </button>
                          <button
                            type="button"
                            data-bot={`linen-retire-${row.id}`}
                            className={chipIdle}
                            onClick={() => apply(retireOneSet(ledger, row.id, { hideLindon, todayIso: today }), 'Retired 1 set.')}
                          >
                            Retire 1 set
                          </button>
                          <label className="block text-xs text-[var(--uml-muted)]" htmlFor={`linen-condition-${row.id}`}>
                            Condition
                            <select
                              id={`linen-condition-${row.id}`}
                              data-bot={`linen-condition-${row.id}`}
                              value={row.condition}
                              onChange={(event) => onCondition(row, event.target.value)}
                              className={field}
                            >
                              {LINEN_CONDITIONS.map((condition) => (
                                <option key={condition} value={condition}>
                                  {CONDITION_LABEL[condition]}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <label className="mt-3 block text-xs text-[var(--uml-muted)]" htmlFor={`linen-note-${row.id}`}>
                          Note
                          <input
                            id={`linen-note-${row.id}`}
                            data-bot={`linen-note-${row.id}`}
                            type="text"
                            maxLength={280}
                            value={row.notes}
                            autoComplete="off"
                            placeholder="Inspection note. Secrets are removed."
                            onChange={(event) =>
                              apply(setBatchNotes(ledger, row.id, event.target.value, { hideLindon }), '')
                            }
                            className={field}
                          />
                        </label>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
