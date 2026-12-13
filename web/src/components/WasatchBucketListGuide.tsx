import * as React from 'react';
import {
  BUCKET_EFFORT_FILTERS,
  BUCKET_EFFORT_LABEL,
  BUCKET_SAFETY_NOTICE,
  BUCKET_SEASON_BLURB,
  BUCKET_SEASON_LABEL,
  BUCKET_SEASONS,
  MAX_BUCKET_NOTE,
  bucketHouseLabel,
  clampBucketGuests,
  emptyBucketState,
  experienceGateBadge,
  experiencesForEffort,
  formatBucketListSheet,
  loadBucketState,
  monthToBucketSeason,
  normalizeBucketHouse,
  resetBucketState,
  saveBucketState,
  scrubBucketNote,
  summarizeBucketPlan,
  toggleBucketId,
  type BucketHouseScope,
  type BucketListState,
  type BucketStorage,
} from '../lib/wasatch-bucket-list';

export type WasatchBucketListGuideProps = {
  house?: BucketHouseScope;
  month?: number;
};

function browserStore(): BucketStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function pillClass(active: boolean): string {
  return active
    ? 'min-h-[44px] rounded-full bg-stone-900 px-4 text-sm font-semibold text-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800'
    : 'min-h-[44px] rounded-full border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800';
}

/**
 * Stone-and-cream Wasatch bucket list for a Utah Mountain Luxury stay.
 * Season starts from the stay month. Saved plans stay on one house key.
 */
export function WasatchBucketListGuide({ house = 'together', month }: WasatchBucketListGuideProps) {
  const scope = normalizeBucketHouse(house);
  const [state, setState] = React.useState<BucketListState>(() => emptyBucketState(scope, month));
  const [hydrated, setHydrated] = React.useState(false);
  const [trackedHouse, setTrackedHouse] = React.useState(scope);
  const [trackedMonth, setTrackedMonth] = React.useState(month);
  const [copyLabel, setCopyLabel] = React.useState('Copy Bucket-List Sheet');

  if (trackedHouse !== scope || trackedMonth !== month) {
    setTrackedHouse(scope);
    setTrackedMonth(month);
    setHydrated(false);
    setState(emptyBucketState(scope, month));
    setCopyLabel('Copy Bucket-List Sheet');
  }

  React.useEffect(() => {
    const loaded = loadBucketState(browserStore(), scope);
    const next =
      month === undefined ? { ...loaded, house: scope } : { ...loaded, house: scope, season: monthToBucketSeason(month) };
    setState(next);
    setHydrated(true);
  }, [scope, month]);

  React.useEffect(() => {
    if (!hydrated || state.house !== scope) return;
    saveBucketState(browserStore(), state);
  }, [hydrated, state, scope]);

  const visible = React.useMemo(() => experiencesForEffort(state.effort), [state.effort]);
  const summary = React.useMemo(
    () => summarizeBucketPlan(scope, state.savedIds, state.guests, state.season),
    [scope, state.savedIds, state.guests, state.season],
  );

  async function onCopy() {
    const text = formatBucketListSheet(state);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setCopyLabel('Copied');
        return;
      }
    } catch {
      setCopyLabel('Copy unavailable');
      return;
    }
    setCopyLabel('Copy unavailable');
  }

  function onReset() {
    resetBucketState(browserStore(), scope);
    setState(emptyBucketState(scope, month));
    setCopyLabel('Copy Bucket-List Sheet');
  }

  return (
    <section
      aria-label="Wasatch bucket list"
      data-bot="wasatch-bucket-list-guide"
      data-house={scope}
      data-season={state.season}
      data-guests={state.guests}
      data-effort={state.effort}
      className="mx-auto max-w-3xl rounded-[28px] border border-stone-200 bg-gradient-to-br from-stone-50 via-amber-50/70 to-stone-100 px-5 py-6 text-stone-900 shadow-[0_24px_60px_-36px_rgba(68,54,39,0.55)] sm:px-8"
    >
      <p className="inline-flex rounded-full border border-stone-300 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-600">
        {bucketHouseLabel(scope)}
      </p>
      <h2 className="mt-3 font-serif text-3xl font-medium tracking-tight text-stone-950 sm:text-4xl">
        Hot springs, scenic trains, and the Wasatch bucket list
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-stone-700">
        A scenic drive from the house reaches a canyon train, a geothermal limestone dome, a double waterfall, and high
        Wasatch trails. Keep one anchor excursion per day so the group still enjoys the house.
      </p>

      <div className="mt-5 rounded-2xl border-2 border-amber-900/40 bg-amber-50 px-4 py-4 text-amber-950">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-amber-900">
          Seasonal road-gate and natural-water safety
        </p>
        <p className="mt-2 text-sm leading-6" data-safety-notice="true">
          {BUCKET_SAFETY_NOTICE}
        </p>
      </div>

      <div className="mt-5" role="group" aria-label="Season">
        <div className="flex flex-wrap gap-2">
          {BUCKET_SEASONS.map((season) => (
            <button
              key={season}
              type="button"
              className={pillClass(state.season === season)}
              aria-pressed={state.season === season}
              data-season-choice={season}
              onClick={() => setState((current) => ({ ...current, season }))}
            >
              {BUCKET_SEASON_LABEL[season]}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm leading-6 text-stone-700">{BUCKET_SEASON_BLURB[state.season]}</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Effort">
        {BUCKET_EFFORT_FILTERS.map((effort) => (
          <button
            key={effort}
            type="button"
            className={pillClass(state.effort === effort)}
            aria-pressed={state.effort === effort}
            data-effort-choice={effort}
            onClick={() => setState((current) => ({ ...current, effort }))}
          >
            {BUCKET_EFFORT_LABEL[effort]}
          </button>
        ))}
      </div>

      <div className="mt-5 rounded-2xl border border-stone-200 bg-white/80 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="min-h-[44px] rounded-full border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 disabled:opacity-40"
            aria-label="Fewer guests"
            disabled={state.guests <= 1}
            onClick={() =>
              setState((current) => ({ ...current, guests: clampBucketGuests(scope, current.guests - 1) }))
            }
          >
            Fewer
          </button>
          <p className="text-sm font-semibold text-stone-900">
            {summary.guests} guests · sleep cap {summary.sleepCap}
          </p>
          <button
            type="button"
            className="min-h-[44px] rounded-full border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 disabled:opacity-40"
            aria-label="More guests"
            disabled={state.guests >= summary.sleepCap}
            onClick={() =>
              setState((current) => ({ ...current, guests: clampBucketGuests(scope, current.guests + 1) }))
            }
          >
            More
          </button>
        </div>
        <p className="mt-3 text-sm leading-6 text-stone-700" data-day-pace="true">
          {summary.dayPace}
        </p>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          {summary.gateCautions.length === 0
            ? 'No saved experiences are flagged for a seasonal road-gate.'
            : `${summary.gateCautions.length} saved experiences carry a seasonal road-gate caution.`}
        </p>
        {summary.gateCautions.length > 0 ? (
          <ul className="mt-2 list-disc pl-5 text-sm text-stone-700">
            {summary.gateCautions.map((item) => (
              <li key={item.id}>{item.title}</li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="mt-5 grid gap-3">
        {visible.map((experience) => {
          const saved = state.savedIds.includes(experience.id);
          const done = state.completedIds.includes(experience.id);
          const badge = experienceGateBadge(experience, state.season);
          return (
            <article
              key={experience.id}
              data-experience={experience.id}
              data-gate={badge ? 'caution' : 'clear'}
              className="rounded-2xl border border-stone-200 bg-white/90 p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">
                    {experience.area} · {BUCKET_EFFORT_LABEL[experience.effort]}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-stone-950">{experience.title}</h3>
                </div>
                {badge ? (
                  <span className="rounded-full bg-amber-900 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-50">
                    {badge}
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-sm leading-6 text-stone-700">{experience.summary}</p>
              <p className="mt-2 text-sm leading-6 text-stone-600">{experience.planningNote}</p>
              {badge ? <p className="mt-2 text-sm leading-6 text-amber-950">{experience.gateNote}</p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className={pillClass(saved)}
                  aria-pressed={saved}
                  onClick={() =>
                    setState((current) => ({ ...current, savedIds: toggleBucketId(current.savedIds, experience.id) }))
                  }
                >
                  Must-Do
                </button>
                <button
                  type="button"
                  className={pillClass(done)}
                  aria-pressed={done}
                  onClick={() =>
                    setState((current) => ({
                      ...current,
                      completedIds: toggleBucketId(current.completedIds, experience.id),
                    }))
                  }
                >
                  Done
                </button>
                <a
                  className="inline-flex min-h-[44px] items-center text-sm font-semibold text-stone-800 underline decoration-stone-400 underline-offset-4"
                  href={experience.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Google Maps search
                </a>
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-5 rounded-2xl border border-stone-200 bg-white/80 p-4" data-launch-recovery="true">
        <h3 className="text-lg font-semibold text-stone-950">Launch and recovery</h3>
        <p className="mt-2 text-sm leading-6 text-stone-700" data-launch-cue="true">
          {summary.launch}
        </p>
        <p className="mt-2 text-sm leading-6 text-stone-700" data-recovery-cue="true">
          {summary.recovery}
        </p>
      </div>

      <label className="mt-5 block text-sm font-semibold text-stone-800" htmlFor={`wasatch-wish-${scope}`}>
        Trip wish
      </label>
      <textarea
        id={`wasatch-wish-${scope}`}
        className="mt-2 min-h-28 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-6 text-stone-900"
        maxLength={MAX_BUCKET_NOTE}
        aria-label="Trip wish note"
        value={state.note}
        placeholder="A short wish for the group."
        onChange={(event) => {
          const note = scrubBucketNote(event.target.value, scope);
          setState((current) => ({ ...current, note }));
        }}
      />

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="min-h-[44px] rounded-full bg-stone-900 px-4 text-sm font-semibold text-stone-50"
          onClick={() => {
            void onCopy();
          }}
        >
          {copyLabel}
        </button>
        <button
          type="button"
          className="min-h-[44px] rounded-full border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800"
          onClick={onReset}
        >
          Reset
        </button>
      </div>
    </section>
  );
}
