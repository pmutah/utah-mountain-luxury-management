/**
 * Side 1 owner desk for mattress rotation, furniture stability, and interior hardware.
 *
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * Starter checkpoints stay uninspected until an owner records a check.
 * A partner session passes `hideLindon` and never sees the Lindon House.
 * Saving in that mode leaves Lindon rows already in storage on disk.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  CATEGORY_LABEL,
  HOUSE_AREA,
  HOUSE_LABEL,
  HOUSE_PILL,
  INTERIOR_CATEGORIES,
  INTERIOR_HONESTY_NOTICE,
  addInteriorItem,
  exportInteriorCsv,
  exportInteriorJson,
  formatInteriorBriefText,
  interiorDeskLead,
  interiorKpis,
  interiorRefusalMessage,
  listInteriorItems,
  loadInteriorState,
  markInteriorChecked,
  removeInteriorItem,
  resetVisibleInterior,
  resolveInteriorToday,
  saveInteriorState,
  setInteriorCondition,
  setInteriorNote,
  starterInteriorState,
  visibleInteriorHouses,
  type InteriorCategory,
  type InteriorCondition,
  type InteriorHouseId,
  type InteriorListedItem,
  type InteriorQuery,
  type InteriorState,
  type InteriorStatus,
} from '../lib/interior-assets';

export type InteriorAssetsDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="interior-assets-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="interior-assets-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="interior-assets-desk"] button,
[data-bot="interior-assets-desk"] input,
[data-bot="interior-assets-desk"] select,
[data-bot="interior-assets-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="interior-assets-desk"] *,
  [data-bot="interior-assets-desk"] *::before,
  [data-bot="interior-assets-desk"] *::after {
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

type HouseFilter = InteriorHouseId | 'all';
type CategoryFilter = InteriorCategory | 'all';

type Draft = {
  house: InteriorHouseId;
  category: InteriorCategory;
  zone: string;
  label: string;
  cadence: string;
  notes: string;
};

function blankDraft(hideLindon: boolean): Draft {
  return {
    house: visibleInteriorHouses(hideLindon)[0] ?? 'river',
    category: 'mattress_rotation',
    zone: '',
    label: '',
    cadence: '',
    notes: '',
  };
}

function readInitial(hideLindon: boolean): InteriorState {
  if (typeof window === 'undefined') return starterInteriorState({ hideLindon });
  try {
    return loadInteriorState(window.localStorage, { hideLindon });
  } catch {
    return starterInteriorState({ hideLindon });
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

function statusTone(status: InteriorStatus): string {
  if (status === 'needs_repair' || status === 'overdue') return 'text-[var(--uml-danger)]';
  if (status === 'due_soon') return 'text-[var(--uml-gold)]';
  if (status === 'good') return 'text-[var(--uml-glacier)]';
  return 'text-[var(--uml-muted)]';
}

function Kpi({ label, value, bot, detail }: { label: string; value: number; bot: string; detail?: string }) {
  return (
    <div className="rounded-2xl border border-[var(--uml-line)] px-3 py-3" data-bot={bot}>
      <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">{label}</p>
      <p className="mt-1 text-2xl text-[var(--uml-ink)]">{value}</p>
      {detail ? <p className="mt-1 text-xs text-[var(--uml-muted)]">{detail}</p> : null}
    </div>
  );
}

/**
 * Owner mattress, furniture, and interior hardware desk for River, Ranch, and Lindon.
 * Lindon drops out of the desk, the counts, and the exports when `hideLindon` is set.
 */
export function InteriorAssetsDesk({ hideLindon = false, todayIso }: InteriorAssetsDeskProps) {
  const today = resolveInteriorToday(todayIso);
  const [houseFilter, setHouseFilter] = React.useState<HouseFilter>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<CategoryFilter>('all');
  const [state, setState] = React.useState<InteriorState>(() => readInitial(hideLindon));
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon));
  const [noteDrafts, setNoteDrafts] = React.useState<Record<string, string>>({});
  const [message, setMessage] = React.useState('');

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    setState(loadInteriorState(window.localStorage, { hideLindon }));
  }, [hideLindon]);

  React.useEffect(() => {
    if (hideLindon && houseFilter === 'lindon') setHouseFilter('all');
  }, [hideLindon, houseFilter]);

  React.useEffect(() => {
    const houses = visibleInteriorHouses(hideLindon);
    setDraft((current) => (houses.includes(current.house) ? current : { ...current, house: houses[0] ?? 'river' }));
  }, [hideLindon]);

  const visibleHouses = visibleInteriorHouses(hideLindon);
  const activeHouse: HouseFilter = houseFilter !== 'all' && visibleHouses.includes(houseFilter) ? houseFilter : 'all';
  const query: InteriorQuery = {
    hideLindon,
    todayIso: today,
    house: activeHouse,
    category: categoryFilter,
  };
  const rows = listInteriorItems(state, query);
  const kpis = interiorKpis(state, query);
  const houseFilters: HouseFilter[] = ['all', ...visibleHouses];
  const panels = visibleHouses.filter((house) => activeHouse === 'all' || house === activeHouse);

  function persist(next: InteriorState) {
    setState(next);
    if (typeof window === 'undefined') return;
    saveInteriorState(window.localStorage, next, { hideLindon });
  }

  function apply(result: { ok: true; state: InteriorState } | { ok: false; reason: Parameters<typeof interiorRefusalMessage>[0] }, success: string) {
    if (!result.ok) {
      setMessage(interiorRefusalMessage(result.reason));
      return false;
    }
    persist(result.state);
    setMessage(success);
    return true;
  }

  function flagCondition(id: string, condition: InteriorCondition) {
    apply(setInteriorCondition(state, id, condition, { hideLindon, todayIso: today }), 'Condition saved.');
  }

  function commitNote(row: InteriorListedItem, value: string) {
    if (value === row.notes) {
      setNoteDrafts((current) => {
        if (!(row.id in current)) return current;
        const next = { ...current };
        delete next[row.id];
        return next;
      });
      return;
    }
    const result = setInteriorNote(state, row.id, value, { hideLindon, todayIso: today });
    if (!apply(result, 'Note saved.')) return;
    setNoteDrafts((current) => {
      if (!(row.id in current)) return current;
      const next = { ...current };
      delete next[row.id];
      return next;
    });
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cadenceText = draft.cadence.trim();
    const result = addInteriorItem(
      state,
      {
        house: draft.house,
        category: draft.category,
        zone: draft.zone,
        label: draft.label,
        notes: draft.notes,
        cadenceDays: cadenceText === '' ? undefined : cadenceText,
      },
      { hideLindon, todayIso: today },
    );
    if (!apply(result, 'Interior item added.')) return;
    setDraft((current) => ({ ...current, zone: '', label: '', cadence: '', notes: '' }));
  }

  async function onCopy() {
    const text = formatInteriorBriefText(state, query);
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      setMessage('Copy is unavailable. Export the brief instead.');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Brief copied.');
    } catch {
      setMessage('Copy did not finish. Export the brief instead.');
    }
  }

  return (
    <section data-bot="interior-assets-desk" className="rounded-3xl p-4 sm:p-6">
      <style>{DESK_CSS}</style>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--uml-muted)]">Owner desk</p>
          <h2 className="mt-1 text-2xl text-[var(--uml-ink)]">Mattress, furniture, and hardware</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">{interiorDeskLead(hideLindon)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={chipIdle} data-bot="interior-copy-brief" onClick={() => void onCopy()}>
            <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Copy Brief
          </button>
          <button
            type="button"
            className={chipIdle}
            data-bot="interior-export-csv"
            onClick={() => download('uml-interior-assets.csv', 'text/csv;charset=utf-8', exportInteriorCsv(state, query))}
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            className={chipIdle}
            data-bot="interior-export-json"
            onClick={() => download('uml-interior-assets.json', 'application/json', exportInteriorJson(state, query))}
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Export JSON
          </button>
          <button
            type="button"
            className={chipIdle}
            data-bot="interior-reset"
            onClick={() => {
              persist(resetVisibleInterior(state, { hideLindon }));
              setNoteDrafts({});
              setMessage('Visible checkpoints reset.');
            }}
          >
            <RotateCcw className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Reset Visible
          </button>
        </div>
      </div>

      <p data-bot="interior-honesty" className="mt-4 text-sm text-[var(--uml-muted)]">
        {INTERIOR_HONESTY_NOTICE} As of {today}.
      </p>
      <p className="mt-1 text-xs text-[var(--uml-muted)]">
        {hideLindon
          ? 'Clears River and Ranch on this desk. Hidden records stay in storage.'
          : 'Clears every house on this desk.'}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5" data-bot="interior-kpis">
        <Kpi label="Total Checkpoints" value={kpis.total} bot="interior-kpi-total" />
        <Kpi label="Good" value={kpis.good} bot="interior-kpi-good" />
        <Kpi label="Needs Repair" value={kpis.needsRepair} bot="interior-kpi-repair" />
        <Kpi
          label="Due/Overdue"
          value={kpis.dueOrOverdue}
          bot="interior-kpi-due"
          detail={`${kpis.dueSoon} due soon, ${kpis.overdue} overdue`}
        />
        <Kpi label="Uninspected" value={kpis.uninspected} bot="interior-kpi-uninspected" />
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="House" data-bot="interior-house-filter">
        {houseFilters.map((id) => (
          <button
            key={id}
            type="button"
            className={activeHouse === id ? chipOn : chipIdle}
            aria-pressed={activeHouse === id}
            data-bot={`interior-house-${id}`}
            onClick={() => setHouseFilter(id)}
          >
            {id === 'all' ? 'All' : HOUSE_PILL[id]}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Category" data-bot="interior-category-filter">
        <button
          type="button"
          className={categoryFilter === 'all' ? chipOn : chipIdle}
          aria-pressed={categoryFilter === 'all'}
          data-bot="interior-category-all"
          onClick={() => setCategoryFilter('all')}
        >
          All
        </button>
        {INTERIOR_CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            className={categoryFilter === category ? chipOn : chipIdle}
            aria-pressed={categoryFilter === category}
            data-bot={`interior-category-${category}`}
            onClick={() => setCategoryFilter(category)}
          >
            {CATEGORY_LABEL[category]}
          </button>
        ))}
      </div>

      {message ? (
        <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="interior-message" aria-live="polite">
          {message}
        </p>
      ) : null}

      <form data-bot="interior-add-form" className="mt-5 rounded-2xl border border-[var(--uml-line)] p-3" onSubmit={onSubmit}>
        <h3 className="text-lg text-[var(--uml-ink)]">Add Interior Item</h3>
        <p className="mt-1 text-xs text-[var(--uml-muted)]">
          Pool-table and arcade notes belong on the Ranch game room only. Leave phones, prices, and door codes off this note.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              className={field}
              data-bot="interior-form-house"
              value={draft.house}
              onChange={(event) => {
                const house = event.target.value as InteriorHouseId;
                if (visibleHouses.includes(house)) setDraft((current) => ({ ...current, house }));
              }}
            >
              {visibleHouses.map((house) => (
                <option key={house} value={house}>
                  {HOUSE_PILL[house]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Category
            <select
              className={field}
              data-bot="interior-form-category"
              value={draft.category}
              onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value as InteriorCategory }))}
            >
              {INTERIOR_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABEL[category]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Zone
          <input
            className={field}
            data-bot="interior-form-zone"
            value={draft.zone}
            autoComplete="off"
            maxLength={120}
            placeholder="Sleeping, dining, kitchen, or game zone"
            onChange={(event) => setDraft((current) => ({ ...current, zone: event.target.value }))}
          />
        </label>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Checkpoint
          <input
            className={field}
            data-bot="interior-form-label"
            value={draft.label}
            autoComplete="off"
            maxLength={140}
            placeholder="What should the next inspection cover?"
            onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))}
          />
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Cadence days
            <input
              className={field}
              data-bot="interior-form-cadence"
              value={draft.cadence}
              inputMode="numeric"
              autoComplete="off"
              placeholder="Blank uses 180 or 90"
              onChange={(event) => setDraft((current) => ({ ...current, cadence: event.target.value }))}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Note
            <input
              className={field}
              data-bot="interior-form-note"
              value={draft.notes}
              autoComplete="off"
              maxLength={400}
              onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
            />
          </label>
        </div>
        <button type="submit" className={`${chipOn} mt-3`} data-bot="interior-form-save">
          Add checkpoint
        </button>
      </form>

      <div className="mt-5 space-y-4">
        {panels.map((house) => {
          const houseRows = rows.filter((row) => row.house === house);
          return (
            <section key={house} data-bot={`interior-panel-${house}`} className="rounded-2xl border border-[var(--uml-line)] p-3">
              <h3 className="text-lg text-[var(--uml-ink)]">{HOUSE_LABEL[house]}</h3>
              <p className="mt-1 text-sm text-[var(--uml-muted)]">{HOUSE_AREA[house]}</p>
              {houseRows.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--uml-muted)]">No checkpoints in this filter.</p>
              ) : (
                <ul className="mt-3 grid gap-3">
                  {houseRows.map((row) => (
                    <li key={row.id} data-bot={`interior-row-${row.id}`} className="rounded-xl border border-[var(--uml-line)] px-3 py-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm text-[var(--uml-ink)]">{row.label}</p>
                          <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                            {row.zone} · {row.categoryLabel} · {row.cadenceDays}d
                          </p>
                        </div>
                        <p className={`text-xs uppercase tracking-[0.14em] ${statusTone(row.status)}`} data-bot={`interior-status-${row.id}`}>
                          {row.statusLabel}
                          {row.daysSince === null ? ' · Not checked' : ` · ${row.daysSince}d since check`}
                        </p>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={chipOn}
                          data-bot={`interior-mark-${row.id}`}
                          onClick={() => apply(markInteriorChecked(state, row.id, { hideLindon, todayIso: today }), 'Checked today.')}
                        >
                          Mark Checked Today
                        </button>
                        <button
                          type="button"
                          className={row.condition === 'good' ? chipOn : chipIdle}
                          aria-pressed={row.condition === 'good'}
                          data-bot={`interior-good-${row.id}`}
                          onClick={() => flagCondition(row.id, 'good')}
                        >
                          Good
                        </button>
                        <button
                          type="button"
                          className={row.condition === 'needs_repair' ? chipOn : chipIdle}
                          aria-pressed={row.condition === 'needs_repair'}
                          data-bot={`interior-repair-${row.id}`}
                          onClick={() => flagCondition(row.id, 'needs_repair')}
                        >
                          Needs repair
                        </button>
                        {row.custom ? (
                          <button
                            type="button"
                            className={chipIdle}
                            data-bot={`interior-remove-${row.id}`}
                            onClick={() => apply(removeInteriorItem(state, row.id, { hideLindon, todayIso: today }), 'Custom item removed.')}
                          >
                            Remove
                          </button>
                        ) : null}
                      </div>
                      <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                        Note
                        <input
                          className={field}
                          data-bot={`interior-note-${row.id}`}
                          value={noteDrafts[row.id] ?? row.notes}
                          autoComplete="off"
                          maxLength={400}
                          onChange={(event) => setNoteDrafts((current) => ({ ...current, [row.id]: event.target.value }))}
                          onBlur={(event) => commitNote(row, event.target.value)}
                        />
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
