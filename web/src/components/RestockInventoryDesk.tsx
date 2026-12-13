/**
 * Side 1 owner desk for house par stock and the supply run.
 *
 * Alpine Pine is the dark theme on :root. Fresh Snow is the light theme on
 * html[data-theme="snow"]. Both read the same --uml-* tokens.
 * A partner session passes hideLindon and never sees Lindon rows. On hand stays
 * blank until someone counts it. Notes drop door codes, Wi-Fi passwords, SSNs,
 * and 801- or 435- phone numbers.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ClipboardCopy, Download, Minus, Plus } from 'lucide-react';
import {
  CATEGORY_LABEL,
  FILTER_LABEL,
  HOUSE_LABEL,
  HOUSE_PILL,
  RESTOCK_CATEGORIES,
  STATUS_FILTERS,
  STATUS_LABEL,
  addCustomItem,
  adjustOnHand,
  categoryApplies,
  emptyInventory,
  exportRestockCsv,
  exportRestockJson,
  loadInventory,
  projectInventory,
  removeCustomItem,
  restockCounts,
  restockRows,
  restockToPar,
  saveInventory,
  setItemNote,
  setOnHand,
  setParQty,
  supplyRunList,
  visibleHouses,
  type CustomItemInput,
  type RestockCategory,
  type RestockHouseId,
  type RestockRefusal,
  type RestockResult,
  type RestockRow,
  type RestockState,
  type StatusFilter,
} from '../lib/restock-inventory';

export type RestockInventoryDeskProps = {
  hideLindon?: boolean;
};

const DESK_CSS = `
[data-bot="restock-inventory-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="restock-inventory-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="restock-inventory-desk"] *,
  [data-bot="restock-inventory-desk"] *::before,
  [data-bot="restock-inventory-desk"] *::after {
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

function readInitial(hideLindon: boolean): RestockState {
  if (typeof window === 'undefined') return projectInventory(emptyInventory(), { hideLindon });
  return loadInventory(window.localStorage, { hideLindon });
}

function refusalCopy(reason: RestockRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'not_applicable') return 'That supply does not belong on this house.';
  if (reason === 'not_custom') return 'Catalog supplies stay on the list. Remove only a custom item.';
  if (reason === 'missing') return 'That supply is not on this list.';
  return 'Check the name and the quantity.';
}

function statusClass(status: RestockRow['status']): string {
  if (status === 'out') return 'border-[var(--uml-danger)] text-[var(--uml-danger)]';
  if (status === 'low') return 'border-[var(--uml-gold)] text-[var(--uml-gold)]';
  if (status === 'stocked') return 'border-[var(--uml-glacier)] text-[var(--uml-glacier)]';
  return 'border-[var(--uml-line)] text-[var(--uml-muted)]';
}

function countClass(kind: 'out' | 'low' | 'uncounted' | 'stocked' | 'needed'): string {
  if (kind === 'out') return 'text-[var(--uml-danger)]';
  if (kind === 'low' || kind === 'needed') return 'text-[var(--uml-gold)]';
  if (kind === 'stocked') return 'text-[var(--uml-glacier)]';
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

function onHandLabel(row: RestockRow): string {
  if (row.onHand == null) return 'Uncounted';
  return String(row.onHand);
}

function neededLabel(row: RestockRow): string {
  if (row.needed == null) return 'Count it before adding it to the run.';
  if (row.needed === 0) return 'At par.';
  const unit = row.unit.trim() || 'each';
  if (unit.toLowerCase() === 'each') return `Buy ${row.needed} each.`;
  if (row.needed === 1) return `Buy ${row.needed} ${unit}.`;
  if (/(?:s|x|z|ch|sh)$/i.test(unit)) return `Buy ${row.needed} ${unit}es.`;
  return `Buy ${row.needed} ${unit}s.`;
}

export function RestockInventoryDesk({ hideLindon = false }: RestockInventoryDeskProps) {
  const [state, setState] = useState<RestockState>(() => readInitial(hideLindon));
  const [houseFilter, setHouseFilter] = useState<RestockHouseId | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<RestockCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [notice, setNotice] = useState('');
  const [draftHouse, setDraftHouse] = useState<RestockHouseId>('river');
  const [draftCategory, setDraftCategory] = useState<RestockCategory>('kitchen_coffee');
  const [draftName, setDraftName] = useState('');
  const [draftUnit, setDraftUnit] = useState('each');
  const [draftPar, setDraftPar] = useState('1');
  const [draftNote, setDraftNote] = useState('');
  const hideRef = useRef(hideLindon);
  const listRef = useRef<HTMLTextAreaElement | null>(null);
  const activeHouse: RestockHouseId | 'all' = hideLindon && houseFilter === 'lindon' ? 'all' : houseFilter;
  const houses = visibleHouses(hideLindon);
  const draftHouses = houses.includes(draftHouse) ? draftHouse : 'river';
  const categoryChoices = RESTOCK_CATEGORIES.filter((category) => {
    const scope = activeHouse === 'all' ? houses : [activeHouse];
    return scope.some((house) => categoryApplies(house, category));
  });
  const activeCategory: RestockCategory | 'all' =
    categoryFilter !== 'all' && !categoryChoices.includes(categoryFilter) ? 'all' : categoryFilter;
  const draftCategories = RESTOCK_CATEGORIES.filter((category) => categoryApplies(draftHouses, category));
  const activeDraftCategory = draftCategories.includes(draftCategory) ? draftCategory : 'kitchen_coffee';
  const query = useMemo(
    () => ({ hideLindon, house: activeHouse, category: activeCategory, status: statusFilter }),
    [hideLindon, activeHouse, activeCategory, statusFilter],
  );
  const rows = useMemo(() => restockRows(state, query), [state, query]);
  const counts = useMemo(() => restockCounts(rows), [rows]);
  const runList = useMemo(
    () => supplyRunList(state, { hideLindon, house: activeHouse, category: activeCategory }),
    [state, hideLindon, activeHouse, activeCategory],
  );
  const panels = activeHouse === 'all' ? houses : [activeHouse];

  useEffect(() => {
    if (hideLindon && houseFilter === 'lindon') setHouseFilter('all');
  }, [hideLindon, houseFilter]);

  useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    setState(readInitial(hideLindon));
  }, [hideLindon]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    saveInventory(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function apply(result: RestockResult) {
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    setNotice('');
    setState(result.state);
  }

  function writeOnHand(row: RestockRow, raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) {
      apply(setOnHand(state, row.id, null, { hideLindon }));
      return;
    }
    const parsed = Number(trimmed);
    apply(setOnHand(state, row.id, parsed, { hideLindon }));
  }

  function writePar(row: RestockRow, raw: string) {
    const parsed = Number(raw);
    apply(setParQty(state, row.id, parsed, { hideLindon }));
  }

  async function copyRunList() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(runList);
      setNotice('Copied the supply run list.');
    } catch {
      const node = listRef.current;
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The supply run list is selected in the box.');
    }
  }

  function exportCsv() {
    download('uml-restock-inventory.csv', 'text/csv', exportRestockCsv(state, query));
    setNotice('Exported the restock CSV for this view.');
  }

  function exportJson() {
    download('uml-restock-inventory.json', 'application/json', exportRestockJson(state, query));
    setNotice('Exported the restock JSON for this view.');
  }

  function addCustom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parQty = Number(draftPar);
    const input: CustomItemInput = {
      house: draftHouses,
      category: activeDraftCategory,
      name: draftName,
      unit: draftUnit,
      parQty,
      note: draftNote,
    };
    const result = addCustomItem(state, input, { hideLindon });
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    setState(result.state);
    setDraftName('');
    setDraftNote('');
    setNotice('Added the custom supply. It stays uncounted until you count it.');
  }

  return (
    <section
      data-bot="restock-inventory-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-themes="alpine-pine fresh-snow"
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Par stock and restock desk"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner house</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">Par stock and restock</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            {houses.map((house) => HOUSE_PILL[house]).join(', ')} consumables. Par is the refill level. On hand stays
            uncounted until you count the shelf.
          </p>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div data-bot="restock-count-out" data-count={counts.out} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3">
          <p className={`font-display text-3xl ${countClass('out')}`}>{counts.out}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Out</p>
        </div>
        <div data-bot="restock-count-low" data-count={counts.low} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3">
          <p className={`font-display text-3xl ${countClass('low')}`}>{counts.low}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Low</p>
        </div>
        <div
          data-bot="restock-count-uncounted"
          data-count={counts.uncounted}
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3"
        >
          <p className={`font-display text-3xl ${countClass('uncounted')}`}>{counts.uncounted}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Uncounted</p>
        </div>
        <div
          data-bot="restock-count-stocked"
          data-count={counts.stocked}
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3"
        >
          <p className={`font-display text-3xl ${countClass('stocked')}`}>{counts.stocked}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Stocked</p>
        </div>
        <div
          data-bot="restock-count-needed"
          data-count={counts.unitsNeeded}
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3"
        >
          <p className={`font-display text-3xl ${countClass('needed')}`}>{counts.unitsNeeded}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Units to buy</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        <button
          type="button"
          data-bot="restock-house-all"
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
            data-bot={`restock-house-${house}`}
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
          data-bot="restock-category-all"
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
            data-bot={`restock-category-${category}`}
            aria-pressed={activeCategory === category}
            className={activeCategory === category ? chipOn : chipIdle}
            onClick={() => setCategoryFilter(category)}
          >
            {CATEGORY_LABEL[category]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Status">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            data-bot={`restock-status-${status}`}
            aria-pressed={statusFilter === status}
            className={statusFilter === status ? chipOn : chipIdle}
            onClick={() => setStatusFilter(status)}
          >
            {FILTER_LABEL[status]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot="restock-copy-run" onClick={() => void copyRunList()} className={`${chipOn} inline-flex items-center gap-2`}>
          <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy Supply Run List
        </button>
        <button type="button" data-bot="restock-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          CSV
        </button>
        <button type="button" data-bot="restock-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          JSON
        </button>
      </div>

      {notice ? (
        <p data-bot="restock-notice" className="mt-4 text-sm text-[var(--uml-glacier)]" role="status">
          {notice}
        </p>
      ) : null}

      <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="restock-run-list">
        Supply run list
        <textarea
          id="restock-run-list"
          ref={listRef}
          data-bot="restock-run-list"
          readOnly
          value={runList}
          rows={Math.min(18, Math.max(8, runList.split('\n').length))}
          className="mt-2 max-h-72 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4 font-mono text-xs leading-5 text-[var(--uml-ink)]"
        />
      </label>

      <div className="mt-6 space-y-8">
        {panels.map((house) => {
          const houseRows = rows.filter((row) => row.house === house);
          if (houseRows.length === 0) {
            return (
              <section key={house} data-bot={`restock-panel-${house}`} aria-label={HOUSE_LABEL[house]}>
                <h3 className="font-display text-2xl text-[var(--uml-ink)]">{HOUSE_LABEL[house]}</h3>
                <p className="mt-2 text-sm text-[var(--uml-muted)]">Nothing in this view.</p>
              </section>
            );
          }
          return (
            <section key={house} data-bot={`restock-panel-${house}`} aria-label={HOUSE_LABEL[house]}>
              <h3 className="font-display text-2xl text-[var(--uml-ink)]">{HOUSE_LABEL[house]}</h3>
              <div className="mt-4 space-y-5">
                {RESTOCK_CATEGORIES.map((category) => {
                  const group = houseRows.filter((row) => row.category === category);
                  if (group.length === 0) return null;
                  return (
                    <div key={category}>
                      <h4 className="text-[11px] uppercase tracking-[0.18em] text-[var(--uml-gold)]">{CATEGORY_LABEL[category]}</h4>
                      <div className="mt-2 grid gap-3">
                        {group.map((row) => (
                          <article
                            key={row.id}
                            data-bot={`restock-row-${row.id}`}
                            data-house={row.house}
                            data-status={row.status}
                            data-custom={row.custom ? 'yes' : 'no'}
                            data-needed={row.needed ?? ''}
                            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <h5 className="text-base text-[var(--uml-ink)]">{row.name}</h5>
                                <p className="mt-1 text-sm text-[var(--uml-muted)]">{row.grounds}</p>
                              </div>
                              <span className={`rounded-full border px-2 py-1 text-[10px] uppercase tracking-[0.14em] ${statusClass(row.status)}`}>
                                {STATUS_LABEL[row.status]}
                              </span>
                            </div>
                            <p className="mt-2 text-xs text-[var(--uml-muted)]" data-bot={`restock-needed-${row.id}`}>
                              {neededLabel(row)}
                            </p>
                            <div className="mt-3 flex flex-wrap items-end gap-3">
                              <div>
                                <p className="text-xs text-[var(--uml-muted)]">On hand</p>
                                <div className="mt-1 flex items-center gap-2">
                                  <button
                                    type="button"
                                    data-bot={`restock-dec-${row.id}`}
                                    className={chipIdle}
                                    aria-label={`Count down ${row.name}`}
                                    onClick={() => apply(adjustOnHand(state, row.id, -1, { hideLindon }))}
                                  >
                                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                  <input
                                    data-bot={`restock-onhand-${row.id}`}
                                    aria-label={`On hand ${row.name}`}
                                    inputMode="numeric"
                                    value={row.onHand ?? ''}
                                    placeholder={onHandLabel(row)}
                                    autoComplete="off"
                                    onChange={(event) => writeOnHand(row, event.target.value)}
                                    className="w-20 rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)] outline-none"
                                  />
                                  <button
                                    type="button"
                                    data-bot={`restock-inc-${row.id}`}
                                    className={chipIdle}
                                    aria-label={`Count up ${row.name}`}
                                    onClick={() => apply(adjustOnHand(state, row.id, 1, { hideLindon }))}
                                  >
                                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                              <label className="block text-xs text-[var(--uml-muted)]" htmlFor={`restock-par-${row.id}`}>
                                Par
                                <input
                                  id={`restock-par-${row.id}`}
                                  data-bot={`restock-par-${row.id}`}
                                  inputMode="numeric"
                                  value={String(row.parQty)}
                                  autoComplete="off"
                                  onChange={(event) => writePar(row, event.target.value)}
                                  className={field}
                                />
                              </label>
                              <button
                                type="button"
                                data-bot={`restock-to-par-${row.id}`}
                                className={chipOn}
                                onClick={() => apply(restockToPar(state, row.id, { hideLindon }))}
                              >
                                Restock to par
                              </button>
                              {row.custom ? (
                                <button
                                  type="button"
                                  data-bot={`restock-remove-${row.id}`}
                                  className={chipIdle}
                                  onClick={() => apply(removeCustomItem(state, row.id, { hideLindon }))}
                                >
                                  Remove
                                </button>
                              ) : null}
                            </div>
                            <label className="mt-3 block text-xs text-[var(--uml-muted)]" htmlFor={`restock-note-${row.id}`}>
                              Note
                              <input
                                id={`restock-note-${row.id}`}
                                data-bot={`restock-note-${row.id}`}
                                type="text"
                                maxLength={280}
                                value={row.note}
                                autoComplete="off"
                                placeholder="Shelf note. Secrets are removed."
                                onChange={(event) => apply(setItemNote(state, row.id, event.target.value, { hideLindon }))}
                                className={field}
                              />
                            </label>
                          </article>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <form data-bot="restock-add-form" className="mt-8 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4" onSubmit={addCustom}>
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Add a custom supply</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">It starts uncounted. Par is a refill level, not a price.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="restock-add-house">
            House
            <select
              id="restock-add-house"
              data-bot="restock-add-house"
              value={draftHouses}
              onChange={(event) => setDraftHouse(event.target.value as RestockHouseId)}
              className={field}
            >
              {houses.map((house) => (
                <option key={house} value={house}>
                  {HOUSE_PILL[house]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="restock-add-category">
            Category
            <select
              id="restock-add-category"
              data-bot="restock-add-category"
              value={activeDraftCategory}
              onChange={(event) => setDraftCategory(event.target.value as RestockCategory)}
              className={field}
            >
              {draftCategories.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABEL[category]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="restock-add-name">
            Name
            <input
              id="restock-add-name"
              data-bot="restock-add-name"
              value={draftName}
              maxLength={80}
              autoComplete="off"
              onChange={(event) => setDraftName(event.target.value)}
              className={field}
            />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="restock-add-unit">
            Unit
            <input
              id="restock-add-unit"
              data-bot="restock-add-unit"
              value={draftUnit}
              maxLength={24}
              autoComplete="off"
              onChange={(event) => setDraftUnit(event.target.value)}
              className={field}
            />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="restock-add-par">
            Par
            <input
              id="restock-add-par"
              data-bot="restock-add-par"
              inputMode="numeric"
              value={draftPar}
              autoComplete="off"
              onChange={(event) => setDraftPar(event.target.value)}
              className={field}
            />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" htmlFor="restock-add-note">
            Note
            <input
              id="restock-add-note"
              data-bot="restock-add-note"
              value={draftNote}
              maxLength={280}
              autoComplete="off"
              onChange={(event) => setDraftNote(event.target.value)}
              className={field}
            />
          </label>
        </div>
        <button type="submit" data-bot="restock-add-submit" className={`${chipOn} mt-4`}>
          Add supply
        </button>
      </form>
    </section>
  );
}
