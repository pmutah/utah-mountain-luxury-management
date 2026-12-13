import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  ACTIVITY_DETAIL,
  ACTIVITY_LABEL,
  LAKE_ACTIVITIES,
  LAKE_CHECKS,
  LAKE_COPY_LABEL,
  LAKE_GUIDE_HEADING,
  LAKE_GUIDE_KICKER,
  LAKE_HOUSE_LABEL,
  LAKE_NOTE_LIMIT,
  LAKE_RESET_LABEL,
  MORNING_GLASS_CUE,
  SEASON_COPY,
  WATER_SAFETY_NOTICE,
  WATER_SEASONS,
  buildLakeDayKit,
  defaultLakeState,
  formatLakeDaySheet,
  houseLakeIntro,
  houseRinseCue,
  isNearSpot,
  lakeStorageKey,
  loadLakePlan,
  orderedSpots,
  prepareLakeState,
  resetLakePlan,
  resolveWaterHouse,
  saveLakePlan,
  toggleLakeCheck,
  toggleLakeSpot,
  type LakeActivity,
  type LakePaddleState,
  type LakeStorage,
  type WaterHouseScope,
  type WaterSeason,
} from '../lib/utah-lake-paddle';

export type UtahLakePaddleGuideProps = { house?: WaterHouseScope; month?: number };

function browserStorage(): LakeStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function pillClass(active: boolean): string {
  return active
    ? 'min-h-11 rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50'
    : 'min-h-11 rounded-full border border-stone-300 bg-white/80 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-600';
}

/**
 * Calm lake-day planner for a guest stay.
 * The first paint follows the month. Saved plans load after that, one house at a time.
 */
export function UtahLakePaddleGuide({ house = 'together', month }: UtahLakePaddleGuideProps) {
  const scope = resolveWaterHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [stored, setStored] = React.useState<LakePaddleState>(() => defaultLakeState(scope, month));
  const [status, setStatus] = React.useState('');
  const state = stored.house === scope ? stored : defaultLakeState(scope, month);

  React.useEffect(() => {
    const loaded = loadLakePlan(browserStorage(), scope, month);
    setStored(loaded.state);
    setStatus('');
  }, [scope, month]);

  const kit = buildLakeDayKit(state.house, state.paddlers, state.season);
  const spots = orderedSpots(state.house, state.activity);
  const sheet = formatLakeDaySheet(state);
  const nearCount = spots.filter((spot) => isNearSpot(scope, spot.id)).length;

  function commit(next: LakePaddleState) {
    const clean = prepareLakeState({ ...next, house: scope }, month);
    setStored(clean);
    saveLakePlan(browserStorage(), clean);
    setStatus('');
  }

  function chooseSeason(season: WaterSeason) {
    commit({ ...state, season });
  }

  function chooseActivity(activity: LakeActivity) {
    commit({ ...state, activity });
  }

  function resetPlan() {
    setStored(resetLakePlan(browserStorage(), scope, month));
    setStatus('Lake day reset for this house.');
  }

  function copySheet() {
    const text = formatLakeDaySheet(state);
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setStatus('Clipboard unavailable. The lake-day sheet is selected in the box.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setStatus('Lake-day sheet copied.'),
      () => {
        node?.focus();
        node?.select();
        setStatus('Clipboard unavailable. The lake-day sheet is selected in the box.');
      },
    );
  }

  return (
    <section
      data-bot="utah-lake-paddle-guide"
      data-house={scope}
      data-season={state.season}
      data-activity={state.activity}
      data-paddlers={state.paddlers}
      data-month={month ?? ''}
      data-storage-key={lakeStorageKey(scope)}
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-3xl rounded-3xl border border-stone-300 bg-[#f6f1e7] text-stone-800 shadow-md"
    >
      <div className="border-b border-stone-200 px-5 py-6 sm:px-8 sm:py-8">
        <p
          data-bot="utah-lake-house-badge"
          className="inline-flex items-center rounded-full border border-stone-300 bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600"
        >
          {LAKE_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-widest text-stone-500">{LAKE_GUIDE_KICKER}</p>
        <h2 id={titleId} className="font-display mt-2 text-4xl leading-tight text-stone-900 sm:text-5xl">
          {LAKE_GUIDE_HEADING}
        </h2>
        <p data-bot="utah-lake-intro" className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
          {houseLakeIntro(scope)}
        </p>
        <div
          data-bot="utah-lake-safety-notice"
          role="note"
          className="mt-6 rounded-2xl bg-stone-800 px-4 py-4 text-stone-50"
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-stone-300">
            <Shield className="h-3.5 w-3.5" aria-hidden />
            Water, wind, PFD, and DEQ
          </p>
          <p className="mt-2 text-sm leading-relaxed">{WATER_SAFETY_NOTICE}</p>
        </div>
        <p data-bot="utah-lake-morning-glass" className="mt-4 text-sm leading-relaxed text-stone-700">
          {MORNING_GLASS_CUE}
        </p>
      </div>

      <div className="grid gap-8 px-5 py-6 sm:px-8">
        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Season</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Season" data-bot="utah-lake-season">
            {WATER_SEASONS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.season === id}
                data-bot={`utah-lake-season-${id}`}
                className={pillClass(state.season === id)}
                onClick={() => chooseSeason(id)}
              >
                {SEASON_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-lake-season-detail" className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
            {SEASON_COPY[state.season].detail}
          </p>
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Activity</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Activity" data-bot="utah-lake-activity">
            {LAKE_ACTIVITIES.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.activity === id}
                data-bot={`utah-lake-activity-${id}`}
                className={pillClass(state.activity === id)}
                onClick={() => chooseActivity(id)}
              >
                {ACTIVITY_LABEL[id]}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm leading-relaxed text-stone-600">{ACTIVITY_DETAIL[state.activity]}</p>
        </fieldset>

        <div data-bot="utah-lake-paddlers" data-paddlers={state.paddlers} data-max={kit.maxPaddlers}>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Paddlers</p>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              aria-label="Fewer paddlers"
              disabled={state.paddlers <= 1}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...state, paddlers: state.paddlers - 1 })}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <p className="min-w-28 text-center">
              <span className="font-display text-4xl text-stone-900">{state.paddlers}</span>
              <span className="mt-1 block text-xs uppercase tracking-widest text-stone-500">paddlers</span>
            </p>
            <button
              type="button"
              aria-label="More paddlers"
              disabled={state.paddlers >= kit.maxPaddlers}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...state, paddlers: state.paddlers + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <p className="mt-2 text-sm text-stone-600">Up to {kit.maxPaddlers} paddlers for this stay.</p>
          <dl
            data-bot="utah-lake-kit"
            data-pfds={kit.pfds}
            data-boards={kit.boards}
            data-kayaks={kit.kayaks}
            data-dry-bags={kit.dryBags}
            data-shades={kit.sunShades}
            data-towels={kit.towels}
            data-gallons={kit.waterGallons}
            data-coolers={kit.coolers}
            className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            <KitStat label="PFDs" value={kit.pfds} />
            <KitStat label="Boards" value={kit.boards} />
            <KitStat label="Kayaks" value={kit.kayaks} />
            <KitStat label="Dry bags" value={kit.dryBags} />
            <KitStat label="Sun shades" value={kit.sunShades} />
            <KitStat label="Towels" value={kit.towels} />
            <KitStat label="Water gallons" value={kit.waterGallons} />
            <KitStat label="Coolers" value={kit.coolers} />
          </dl>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl text-stone-900">Reservoirs</h3>
            <p className="text-xs uppercase tracking-widest text-stone-500">
              {state.spotIds.length} saved
              {nearCount > 0 ? ` · ${nearCount} close` : ''}
            </p>
          </div>
          <div className="mt-4 grid gap-3">
            {spots.length === 0 ? <p className="text-sm text-stone-600">No reservoirs match this activity.</p> : null}
            {spots.map((spot) => {
              const saved = state.spotIds.includes(spot.id);
              const near = isNearSpot(scope, spot.id);
              return (
                <article
                  key={spot.id}
                  data-bot={`utah-lake-spot-${spot.id}`}
                  data-saved={saved ? 'yes' : 'no'}
                  className="rounded-2xl border border-stone-200 bg-white/80 p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">{spot.area}</p>
                      <h4 className="font-display mt-1 text-2xl text-stone-900">{spot.name}</h4>
                    </div>
                    {near ? (
                      <p className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600">
                        Close to this stay
                      </p>
                    ) : null}
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone-700">{spot.summary}</p>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600">{spot.windCue}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={saved}
                      data-bot={`utah-lake-save-${spot.id}`}
                      aria-label={saved ? `Remove ${spot.name} from the lake day` : `Save ${spot.name} for the lake day`}
                      className={pillClass(saved)}
                      onClick={() => commit(toggleLakeSpot(state, spot.id))}
                    >
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <a
                      href={spot.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot={`utah-lake-map-${spot.id}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden />
                      Google Maps search
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <fieldset data-bot="utah-lake-checklist">
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Pre-launch checklist</legend>
          <div className="mt-3 grid gap-2">
            {LAKE_CHECKS.map((item) => (
              <label
                key={item.id}
                className="flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border border-stone-200 bg-white/80 px-3 py-3"
              >
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-stone-800"
                  checked={state.checklist[item.id]}
                  data-bot={`utah-lake-check-${item.id}`}
                  onChange={() => commit(toggleLakeCheck(state, item.id))}
                />
                <span>
                  <span className="block text-sm font-semibold text-stone-900">{item.label}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-stone-600">{item.detail}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <article data-bot="utah-lake-rinse" className="rounded-2xl border border-stone-200 bg-stone-100/80 p-4">
          <h3 className="font-display text-2xl text-stone-900">Rinse, dry, and staging</h3>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">{houseRinseCue(scope)}</p>
        </article>

        <label htmlFor={noteId} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Group lake note</span>
          <textarea
            id={noteId}
            data-bot="utah-lake-note"
            value={state.note}
            maxLength={LAKE_NOTE_LIMIT}
            rows={4}
            placeholder="Plans for the group. This note stays on this device."
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-800"
            onChange={(event) => commit({ ...state, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-lake-copy"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
            onClick={copySheet}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {LAKE_COPY_LABEL}
          </button>
          <button
            type="button"
            data-bot="utah-lake-reset"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
            onClick={resetPlan}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {LAKE_RESET_LABEL}
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-stone-600">
          {status}
        </p>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Lake-day sheet</span>
          <textarea
            ref={sheetRef}
            readOnly
            value={sheet}
            rows={12}
            data-bot="utah-lake-sheet"
            aria-label="Lake-day sheet"
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-700"
          />
        </label>
      </div>
    </section>
  );
}

function KitStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-stone-100 px-3 py-2">
      <dt className="text-[10px] uppercase tracking-widest text-stone-500">{label}</dt>
      <dd className="mt-1 text-lg text-stone-900">{value}</dd>
    </div>
  );
}
