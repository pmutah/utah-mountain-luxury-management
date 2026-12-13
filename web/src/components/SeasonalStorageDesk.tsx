/**
 * Side 1 owner desk for off-season patio covers, winter tools, holiday decor, and family gear.
 *
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * Starter slots stay unverified until an owner records a real bin location.
 * A partner session passes `hideLindon` and never sees that house.
 * Saving in that mode leaves those rows already in storage on disk.
 */
import * as React from 'react';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  BIN_STATE_LABEL,
  BIN_STATES,
  CATEGORY_LABEL,
  HOUSE_AREA,
  HOUSE_LABEL,
  HOUSE_PILL,
  SEASONAL_CATEGORIES,
  SEASONAL_HONESTY_NOTICE,
  SEASONAL_LABEL_LIMIT,
  SEASONAL_LOCATION_LIMIT,
  SEASONAL_ZONE_LIMIT,
  SWAP_LABEL,
  SWAP_SEASONS,
  addSeasonalTote,
  currentSeasonalSnapshot,
  exportSeasonalCsv,
  exportSeasonalJson,
  formatSeasonalBriefText,
  isSeasonalCategory,
  isSeasonalHouse,
  isSwapSeason,
  listSeasonalSlots,
  loadSeasonalState,
  removeSeasonalTote,
  resetVisibleSeasonal,
  resolveSeasonalToday,
  saveSeasonalState,
  seasonalDeskLead,
  seasonalRefusalMessage,
  setSeasonalBinState,
  setSeasonalLocation,
  starterSeasonalState,
  visibleSeasonalHouses,
  type BinState,
  type SeasonalCategory,
  type SeasonalHouseId,
  type SeasonalListedSlot,
  type SeasonalQuery,
  type SeasonalStorageState,
  type SwapSeason,
} from '../lib/seasonal-storage';

export type SeasonalStorageDeskProps = { hideLindon?: boolean; todayIso?: string };

const DESK_CSS = `
[data-bot="seasonal-storage-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="seasonal-storage-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="seasonal-storage-desk"] button,
[data-bot="seasonal-storage-desk"] input,
[data-bot="seasonal-storage-desk"] select,
[data-bot="seasonal-storage-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="seasonal-storage-desk"] *,
  [data-bot="seasonal-storage-desk"] *::before,
  [data-bot="seasonal-storage-desk"] *::after {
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

type HouseFilter = SeasonalHouseId | 'all';
type CategoryFilter = SeasonalCategory | 'all';

type Draft = {
  house: SeasonalHouseId;
  category: SeasonalCategory;
  swapSeason: SwapSeason;
  zone: string;
  label: string;
  location: string;
};

function blankDraft(hideLindon: boolean): Draft {
  return {
    house: visibleSeasonalHouses(hideLindon)[0] ?? 'river',
    category: 'patio_covers',
    swapSeason: 'autumn_store',
    zone: '',
    label: '',
    location: '',
  };
}

function readInitial(hideLindon: boolean): SeasonalStorageState {
  if (typeof window === 'undefined') return starterSeasonalState({ hideLindon });
  try {
    return loadSeasonalState(window.localStorage, { hideLindon });
  } catch {
    return starterSeasonalState({ hideLindon });
  }
}

function download(filename: string, mime: string, body: string) {
  if (typeof document === 'undefined') return;
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function stateTone(binState: BinState): string {
  if (binState === 'needs_replacement') return 'text-[var(--uml-danger)]';
  if (binState === 'staged_for_guests') return 'text-[var(--uml-glacier)]';
  if (binState === 'in_storage') return 'text-[var(--uml-ink)]';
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
 * Owner bin-location and seasonal changeover desk for River, Ranch, and Lindon.
 * Lindon drops out of the desk, the counts, and the exports when `hideLindon` is set.
 */
export function SeasonalStorageDesk({ hideLindon = false, todayIso }: SeasonalStorageDeskProps) {
  const today = resolveSeasonalToday(todayIso);
  const [houseFilter, setHouseFilter] = React.useState<HouseFilter>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<CategoryFilter>('all');
  const [vault, setVault] = React.useState<SeasonalStorageState>(() => readInitial(hideLindon));
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon));
  const [locationDrafts, setLocationDrafts] = React.useState<Record<string, string>>({});
  const [message, setMessage] = React.useState('');

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    setVault(loadSeasonalState(window.localStorage, { hideLindon }));
  }, [hideLindon]);

  React.useEffect(() => {
    if (hideLindon && houseFilter === 'lindon') setHouseFilter('all');
  }, [hideLindon, houseFilter]);

  React.useEffect(() => {
    const houses = visibleSeasonalHouses(hideLindon);
    setDraft((current) => (houses.includes(current.house) ? current : { ...current, house: houses[0] ?? 'river' }));
  }, [hideLindon]);

  const visibleHouses = visibleSeasonalHouses(hideLindon);
  const activeHouse: HouseFilter = houseFilter !== 'all' && visibleHouses.includes(houseFilter) ? houseFilter : 'all';
  const query: SeasonalQuery = {
    hideLindon,
    todayIso: today,
    house: activeHouse,
    category: categoryFilter,
  };
  const snap = currentSeasonalSnapshot(vault, query);
  const rows = listSeasonalSlots(vault, query);
  const cueRows = rows.filter((row) => row.inCue);
  const houseFilters: HouseFilter[] = ['all', ...visibleHouses];
  const panels = visibleHouses.filter((house) => activeHouse === 'all' || house === activeHouse);

  function persist(next: SeasonalStorageState) {
    setVault(next);
    if (typeof window === 'undefined') return;
    saveSeasonalState(window.localStorage, next, { hideLindon });
  }

  function apply(
    result: { ok: true; state: SeasonalStorageState } | { ok: false; reason: Parameters<typeof seasonalRefusalMessage>[0] },
    success: string,
  ) {
    if (!result.ok) {
      setMessage(seasonalRefusalMessage(result.reason));
      return false;
    }
    persist(result.state);
    setMessage(success);
    return true;
  }

  function commitLocation(row: SeasonalListedSlot, value: string) {
    if (value === row.locationLabel) {
      setLocationDrafts((current) => {
        if (!(row.id in current)) return current;
        const next = { ...current };
        delete next[row.id];
        return next;
      });
      return;
    }
    const result = setSeasonalLocation(vault, row.id, value, { hideLindon, todayIso: today });
    if (!apply(result, 'Location saved.')) return;
    setLocationDrafts((current) => {
      if (!(row.id in current)) return current;
      const next = { ...current };
      delete next[row.id];
      return next;
    });
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addSeasonalTote(
      vault,
      {
        house: draft.house,
        category: draft.category,
        swapSeason: draft.swapSeason,
        zone: draft.zone,
        label: draft.label,
        locationLabel: draft.location,
      },
      { hideLindon, todayIso: today },
    );
    if (!apply(result, 'Seasonal tote added.')) return;
    setDraft((current) => ({ ...current, zone: '', label: '', location: '' }));
  }

  async function onCopy() {
    const text = formatSeasonalBriefText(vault, query);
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
    <section data-bot="seasonal-storage-desk" className="rounded-3xl p-4 sm:p-6">
      <style>{DESK_CSS}</style>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--uml-muted)]">Owner desk</p>
          <h2 className="mt-1 text-2xl text-[var(--uml-ink)]">Seasonal storage and off-season gear</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">{seasonalDeskLead(hideLindon)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={chipIdle} data-bot="seasonal-copy-brief" onClick={() => void onCopy()}>
            <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Copy Brief
          </button>
          <button
            type="button"
            className={chipIdle}
            data-bot="seasonal-export-csv"
            onClick={() => download('uml-seasonal-storage.csv', 'text/csv;charset=utf-8', exportSeasonalCsv(vault, query))}
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            className={chipIdle}
            data-bot="seasonal-export-json"
            onClick={() => download('uml-seasonal-storage.json', 'application/json', exportSeasonalJson(vault, query))}
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Export JSON
          </button>
          <button
            type="button"
            className={chipIdle}
            data-bot="seasonal-reset"
            onClick={() => {
              persist(resetVisibleSeasonal(vault, { hideLindon }));
              setLocationDrafts({});
              setMessage('Visible slots reset.');
            }}
          >
            <RotateCcw className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Reset Visible
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-[var(--uml-line)] px-3 py-3" data-bot="seasonal-cue" data-cue={snap.cue}>
        <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Seasonal changeover</p>
        <p className="mt-1 text-lg text-[var(--uml-ink)]">{snap.cueLabel}</p>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">{snap.detail}</p>
        <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Focus {snap.focusLabel}</p>
      </div>

      <p data-bot="seasonal-honesty" className="mt-4 text-sm text-[var(--uml-muted)]">
        {SEASONAL_HONESTY_NOTICE} As of {today}.
      </p>
      <p className="mt-1 text-xs text-[var(--uml-muted)]">
        {hideLindon ? 'Clears River and Ranch on this desk. Hidden records stay in storage.' : 'Clears River, Ranch, and Lindon on this desk.'}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" data-bot="seasonal-kpis">
        <Kpi label="Total slots" value={snap.kpis.total} bot="seasonal-kpi-total" />
        <Kpi
          label="Unverified"
          value={snap.kpis.unverified}
          bot="seasonal-kpi-unverified"
          detail={`${snap.kpis.blankLocation} blank locations`}
        />
        <Kpi label="In storage" value={snap.kpis.inStorage} bot="seasonal-kpi-storage" />
        <Kpi label="Staged for guests" value={snap.kpis.stagedForGuests} bot="seasonal-kpi-staged" />
        <Kpi label="Needs replacement" value={snap.kpis.needsReplacement} bot="seasonal-kpi-replace" />
        <Kpi label="This changeover" value={snap.kpis.onThisChangeover} bot="seasonal-kpi-cue" />
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="House" data-bot="seasonal-house-filter">
        {houseFilters.map((id) => (
          <button
            key={id}
            type="button"
            className={activeHouse === id ? chipOn : chipIdle}
            aria-pressed={activeHouse === id}
            data-bot={`seasonal-house-${id}`}
            onClick={() => setHouseFilter(id)}
          >
            {id === 'all' ? 'All' : HOUSE_PILL[id]}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Category" data-bot="seasonal-category-filter">
        <button
          type="button"
          className={categoryFilter === 'all' ? chipOn : chipIdle}
          aria-pressed={categoryFilter === 'all'}
          data-bot="seasonal-category-all"
          onClick={() => setCategoryFilter('all')}
        >
          All
        </button>
        {SEASONAL_CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            className={categoryFilter === category ? chipOn : chipIdle}
            aria-pressed={categoryFilter === category}
            data-bot={`seasonal-category-${category}`}
            onClick={() => setCategoryFilter(category)}
          >
            {CATEGORY_LABEL[category]}
          </button>
        ))}
      </div>

      {message ? (
        <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="seasonal-message" aria-live="polite">
          {message}
        </p>
      ) : null}

      <section className="mt-5 rounded-2xl border border-[var(--uml-line)] p-3" data-bot="seasonal-changeover">
        <h3 className="text-lg text-[var(--uml-ink)]">On this changeover</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">
          {snap.cueLabel} · {cueRows.length} totes
        </p>
        {cueRows.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--uml-muted)]">No totes are on this changeover.</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {cueRows.map((row) => (
              <li key={row.id} data-bot={`seasonal-cue-${row.id}`} className="rounded-xl border border-[var(--uml-line)] px-3 py-2">
                <p className="text-sm text-[var(--uml-ink)]">{row.label}</p>
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                  {row.houseLabel} · {row.zone} · {row.stateLabel} · {row.locationLabel || 'Location not recorded'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form data-bot="seasonal-add-form" className="mt-5 rounded-2xl border border-[var(--uml-line)] p-3" onSubmit={onSubmit}>
        <h3 className="text-lg text-[var(--uml-ink)]">Add Seasonal Tote</h3>
        <p className="mt-1 text-xs text-[var(--uml-muted)]">
          Leave door codes, lockbox PINs, prices, and phone numbers off this note.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              className={field}
              data-bot="seasonal-form-house"
              value={draft.house}
              onChange={(event) => {
                if (!isSeasonalHouse(event.target.value) || !visibleHouses.includes(event.target.value)) return;
                const house = event.target.value;
                setDraft((current) => ({ ...current, house }));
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
              data-bot="seasonal-form-category"
              value={draft.category}
              onChange={(event) => {
                if (!isSeasonalCategory(event.target.value)) return;
                const category = event.target.value;
                setDraft((current) => ({ ...current, category }));
              }}
            >
              {SEASONAL_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABEL[category]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Season
            <select
              className={field}
              data-bot="seasonal-form-season"
              value={draft.swapSeason}
              onChange={(event) => {
                if (!isSwapSeason(event.target.value)) return;
                const swapSeason = event.target.value;
                setDraft((current) => ({ ...current, swapSeason }));
              }}
            >
              {SWAP_SEASONS.map((season) => (
                <option key={season} value={season}>
                  {SWAP_LABEL[season]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Zone
          <input
            className={field}
            data-bot="seasonal-form-zone"
            value={draft.zone}
            autoComplete="off"
            maxLength={SEASONAL_ZONE_LIMIT}
            placeholder="Garage bay, closet, or casita shelf"
            onChange={(event) => setDraft((current) => ({ ...current, zone: event.target.value }))}
          />
        </label>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Tote
          <input
            className={field}
            data-bot="seasonal-form-label"
            value={draft.label}
            autoComplete="off"
            maxLength={SEASONAL_LABEL_LIMIT}
            placeholder="What is stored in this tote?"
            onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))}
          />
        </label>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Location
          <input
            className={field}
            data-bot="seasonal-form-location"
            value={draft.location}
            autoComplete="off"
            maxLength={SEASONAL_LOCATION_LIMIT}
            placeholder="Shelf, bay, or closet corner"
            onChange={(event) => setDraft((current) => ({ ...current, location: event.target.value }))}
          />
        </label>
        <button type="submit" className={`${chipOn} mt-3`} data-bot="seasonal-form-save">
          Add tote
        </button>
      </form>

      <div className="mt-5 space-y-4">
        <h3 className="text-lg text-[var(--uml-ink)]">Vault slots</h3>
        {panels.map((house) => {
          const houseRows = rows.filter((row) => row.house === house);
          return (
            <section key={house} data-bot={`seasonal-panel-${house}`} className="rounded-2xl border border-[var(--uml-line)] p-3">
              <h3 className="text-lg text-[var(--uml-ink)]">{HOUSE_LABEL[house]}</h3>
              <p className="mt-1 text-sm text-[var(--uml-muted)]">{HOUSE_AREA[house]}</p>
              {houseRows.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--uml-muted)]">No totes in this filter.</p>
              ) : (
                <ul className="mt-3 grid gap-3">
                  {houseRows.map((row) => (
                    <li key={row.id} data-bot={`seasonal-row-${row.id}`} className="rounded-xl border border-[var(--uml-line)] px-3 py-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm text-[var(--uml-ink)]">{row.label}</p>
                          <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                            {row.zone} · {row.categoryLabel} · {row.swapLabel}
                            {row.inCue ? ' · On this changeover' : ''}
                          </p>
                        </div>
                        <p className={`text-xs uppercase tracking-[0.14em] ${stateTone(row.state)}`} data-bot={`seasonal-status-${row.id}`}>
                          {row.stateLabel}
                          {row.daysSinceVerify === null ? ' · Not verified' : ` · ${row.daysSinceVerify}d since verify`}
                        </p>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {BIN_STATES.map((binState) => (
                          <button
                            key={binState}
                            type="button"
                            className={row.state === binState ? chipOn : chipIdle}
                            aria-pressed={row.state === binState}
                            data-bot={`seasonal-state-${row.id}-${binState}`}
                            onClick={() =>
                              apply(
                                setSeasonalBinState(vault, row.id, binState, { hideLindon, todayIso: today }),
                                'Bin state saved.',
                              )
                            }
                          >
                            {BIN_STATE_LABEL[binState]}
                          </button>
                        ))}
                        {row.custom ? (
                          <button
                            type="button"
                            className={chipIdle}
                            data-bot={`seasonal-remove-${row.id}`}
                            onClick={() =>
                              apply(removeSeasonalTote(vault, row.id, { hideLindon, todayIso: today }), 'Custom tote removed.')
                            }
                          >
                            Remove
                          </button>
                        ) : null}
                      </div>
                      <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                        Location
                        <input
                          className={field}
                          data-bot={`seasonal-location-${row.id}`}
                          value={locationDrafts[row.id] ?? row.locationLabel}
                          autoComplete="off"
                          maxLength={SEASONAL_LOCATION_LIMIT}
                          placeholder="Shelf, bay, or closet corner"
                          onChange={(event) => setLocationDrafts((current) => ({ ...current, [row.id]: event.target.value }))}
                          onBlur={(event) => commitLocation(row, event.target.value)}
                        />
                      </label>
                      {row.notes ? <p className="mt-2 text-sm text-[var(--uml-muted)]">{row.notes}</p> : null}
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
