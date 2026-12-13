import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  AGE_DETAIL,
  AGE_LABEL,
  CATEGORY_DETAIL,
  CATEGORY_LABEL,
  PEAKS_ICE_ID,
  SNOW_PLAY_AGES,
  SNOW_PLAY_AVALANCHE_URL,
  SNOW_PLAY_CATEGORY_FILTERS,
  SNOW_PLAY_COPY_LABEL,
  SNOW_PLAY_GUIDE_DECK,
  SNOW_PLAY_GUIDE_HEADING,
  SNOW_PLAY_GUIDE_KICKER,
  SNOW_PLAY_HOUSE_LABEL,
  SNOW_PLAY_NOTE_LIMIT,
  SNOW_PLAY_RESET_LABEL,
  SNOW_PLAY_SAFETY_NOTICE,
  SNOW_PLAY_SAFETY_TITLE,
  SNOW_PLAY_UDOT_URL,
  SNOW_PLAY_WINDOWS,
  WINDOW_COPY,
  buildSnowPlayPlan,
  defaultSnowPlayState,
  formatSnowPlaySheet,
  isNearSnowPlaySpot,
  loadSnowPlayPlan,
  orderedSnowPlaySpots,
  prepareSnowPlayState,
  resetSnowPlayPlan,
  resolveSnowPlayHouse,
  saveSnowPlayPlan,
  snowPlaySeasonHonesty,
  snowPlaySpot,
  snowPlayStorageKey,
  toggleSnowPlaySpot,
  type SnowPlayAge,
  type SnowPlayCategoryFilter,
  type SnowPlayHouseScope,
  type SnowPlayState,
  type SnowPlayStorage,
  type SnowPlayWindow,
} from '../lib/utah-snow-play';

export type UtahSnowPlayGuideProps = { house?: SnowPlayHouseScope; month?: number };

function browserStorage(): SnowPlayStorage | null {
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
 * Safety-first snow-play planner for a guest stay.
 * The first paint follows the month. Saved plans load after that, one house at a time.
 */
export function UtahSnowPlayGuide({ house = 'together', month }: UtahSnowPlayGuideProps) {
  const scope = resolveSnowPlayHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [stored, setStored] = React.useState<SnowPlayState>(() => defaultSnowPlayState(scope, month));
  const [status, setStatus] = React.useState('');
  const state = stored.house === scope ? stored : defaultSnowPlayState(scope, month);

  React.useEffect(() => {
    const loaded = loadSnowPlayPlan(browserStorage(), scope, month);
    setStored(loaded.state);
    setStatus('');
  }, [scope, month]);

  const plan = buildSnowPlayPlan(state.house, state.groupSize, state.window, month);
  const spots = orderedSnowPlaySpots(state.house, state.category, state.age, state.window);
  const sheet = formatSnowPlaySheet(state, month);
  const nearCount = spots.filter((spot) => isNearSnowPlaySpot(scope, spot.id)).length;
  const honesty = snowPlaySeasonHonesty(state.window, month);
  const showOffSeason = honesty.length > 0;
  const peaks = snowPlaySpot(PEAKS_ICE_ID);

  function commit(next: SnowPlayState) {
    const clean = prepareSnowPlayState({ ...next, house: scope }, month);
    setStored(clean);
    saveSnowPlayPlan(browserStorage(), clean, month);
    setStatus('');
  }

  function chooseWindow(windowId: SnowPlayWindow) {
    commit({ ...state, window: windowId });
  }

  function chooseCategory(category: SnowPlayCategoryFilter) {
    commit({ ...state, category });
  }

  function chooseAge(age: SnowPlayAge) {
    commit({ ...state, age });
  }

  function resetPlan() {
    setStored(resetSnowPlayPlan(browserStorage(), scope, month));
    setStatus('Snow-play plan reset for this house.');
  }

  function copySheet() {
    const text = formatSnowPlaySheet(state, month);
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setStatus('Clipboard unavailable. The snow-play day sheet is selected in the box.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setStatus('Snow-play day sheet copied.'),
      () => {
        node?.focus();
        node?.select();
        setStatus('Clipboard unavailable. The snow-play day sheet is selected in the box.');
      },
    );
  }

  return (
    <section
      data-bot="utah-snow-play-guide"
      data-house={scope}
      data-window={state.window}
      data-category={state.category}
      data-age={state.age}
      data-group={state.groupSize}
      data-month={month ?? ''}
      data-storage-key={snowPlayStorageKey(scope)}
      data-max={plan.maxGroup}
      data-vehicles={plan.vehicles}
      data-off-season={showOffSeason ? 'yes' : 'no'}
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-3xl rounded-3xl border border-stone-300 bg-[#f6f1e7] text-stone-800 shadow-md"
    >
      <div className="border-b border-stone-200 px-5 py-6 sm:px-8 sm:py-8">
        <p
          data-bot="utah-snow-play-house-badge"
          className="inline-flex items-center rounded-full border border-stone-300 bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600"
        >
          {SNOW_PLAY_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-widest text-stone-500">{SNOW_PLAY_GUIDE_KICKER}</p>
        <h2 id={titleId} className="font-display mt-2 text-4xl leading-tight text-stone-900 sm:text-5xl">
          {SNOW_PLAY_GUIDE_HEADING}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">{SNOW_PLAY_GUIDE_DECK}</p>
        <div
          data-bot="utah-snow-play-safety-notice"
          role="note"
          className="mt-6 rounded-2xl bg-stone-800 px-4 py-4 text-stone-50"
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-stone-300">
            <Shield className="h-3.5 w-3.5" aria-hidden />
            {SNOW_PLAY_SAFETY_TITLE}
          </p>
          <p className="mt-2 text-sm leading-relaxed">{SNOW_PLAY_SAFETY_NOTICE}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={SNOW_PLAY_AVALANCHE_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-bot="utah-snow-play-avalanche"
              className="inline-flex min-h-11 items-center rounded-full bg-stone-700 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
            >
              Utah Avalanche Center
            </a>
            <a
              href={SNOW_PLAY_UDOT_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-bot="utah-snow-play-udot"
              className="inline-flex min-h-11 items-center rounded-full bg-stone-700 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
            >
              UDOT winter traction
            </a>
          </div>
        </div>
      </div>

      <div className="grid gap-8 px-5 py-6 sm:px-8">
        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Snow window</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Snow window" data-bot="utah-snow-play-window">
            {SNOW_PLAY_WINDOWS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.window === id}
                data-bot={`utah-snow-play-window-${id}`}
                className={pillClass(state.window === id)}
                onClick={() => chooseWindow(id)}
              >
                {WINDOW_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-snow-play-window-detail" className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
            {plan.windowDetail}
          </p>
          {showOffSeason ? (
            <div data-bot="utah-snow-play-off-season" role="note" className="mt-4 rounded-2xl bg-stone-100 px-4 py-4">
              {state.window === 'off_season_planning' ? null : (
                <p className="text-sm leading-relaxed text-stone-800">{honesty}</p>
              )}
              <p className="text-sm leading-relaxed text-stone-800">
                Year-round indoor skating stays on the plan while outdoor tubing and snowshoeing wait for winter.
              </p>
              {peaks ? (
                <a
                  href={peaks.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-bot="utah-snow-play-indoor-highlight"
                  className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden />
                  Peaks Ice Arena map search
                </a>
              ) : null}
            </div>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Category</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Category" data-bot="utah-snow-play-category">
            {SNOW_PLAY_CATEGORY_FILTERS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.category === id}
                data-bot={`utah-snow-play-category-${id}`}
                className={pillClass(state.category === id)}
                onClick={() => chooseCategory(id)}
              >
                {CATEGORY_LABEL[id]}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm leading-relaxed text-stone-600">{CATEGORY_DETAIL[state.category]}</p>
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Age and mobility</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Age and mobility" data-bot="utah-snow-play-age">
            {SNOW_PLAY_AGES.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.age === id}
                data-bot={`utah-snow-play-age-${id}`}
                className={pillClass(state.age === id)}
                onClick={() => chooseAge(id)}
              >
                {AGE_LABEL[id]}
              </button>
            ))}
          </div>
          <p data-bot="utah-snow-play-age-detail" className="mt-3 text-sm leading-relaxed text-stone-600">
            {AGE_DETAIL[state.age]}
          </p>
        </fieldset>

        <div data-bot="utah-snow-play-group" data-group={state.groupSize} data-max={plan.maxGroup}>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Group size</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-label="Fewer people"
              disabled={state.groupSize <= 1}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...state, groupSize: state.groupSize - 1 })}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <p className="min-w-28 text-center">
              <span className="font-display text-4xl text-stone-900">{state.groupSize}</span>
              <span className="mt-1 block text-xs uppercase tracking-widest text-stone-500">people</span>
            </p>
            <button
              type="button"
              aria-label="More people"
              disabled={state.groupSize >= plan.maxGroup}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...state, groupSize: state.groupSize + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <p className="mt-2 text-sm text-stone-600">Up to {plan.maxGroup} people for this stay.</p>
          <dl
            data-bot="utah-snow-play-gear"
            data-helmets={plan.gear.find((line) => line.id === 'helmets')?.count ?? 0}
            data-vehicles={plan.vehicles}
            className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {plan.gear.map((line) => (
              <div key={line.id} className="rounded-xl bg-stone-100 px-3 py-2" data-gear={line.id}>
                <dt className="text-[10px] uppercase tracking-widest text-stone-500">{line.label}</dt>
                <dd className="mt-1 text-lg text-stone-900">{line.count}</dd>
              </div>
            ))}
            <div className="rounded-xl bg-stone-100 px-3 py-2" data-gear="vehicles">
              <dt className="text-[10px] uppercase tracking-widest text-stone-500">Cars for winter roads</dt>
              <dd className="mt-1 text-lg text-stone-900">{plan.vehicles}</dd>
            </div>
          </dl>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl text-stone-900">Snow-play spots</h3>
            <p className="text-xs uppercase tracking-widest text-stone-500">
              {state.spotIds.length} saved
              {nearCount > 0 ? ` · ${nearCount} close` : ''}
            </p>
          </div>
          <div className="mt-4 grid gap-3">
            {spots.length === 0 ? <p className="text-sm text-stone-600">No spots match this filter.</p> : null}
            {spots.map((spot) => {
              const saved = state.spotIds.includes(spot.id);
              const near = isNearSnowPlaySpot(scope, spot.id);
              return (
                <article
                  key={spot.id}
                  data-bot={`utah-snow-play-spot-${spot.id}`}
                  data-saved={saved ? 'yes' : 'no'}
                  data-category={spot.category}
                  data-year-round={spot.yearRound ? 'yes' : 'no'}
                  className="rounded-2xl border border-stone-200 bg-white/80 p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">{spot.area}</p>
                      <h4 className="font-display mt-1 text-2xl text-stone-900">{spot.name}</h4>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <p className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600">
                        {spot.tag}
                      </p>
                      {near ? (
                        <p className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600">
                          Close to this stay
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone-700">{spot.cue}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={saved}
                      data-bot={`utah-snow-play-save-${spot.id}`}
                      aria-label={saved ? `Remove ${spot.name} from the snow-play day sheet` : `Save ${spot.name} for the snow-play day sheet`}
                      className={pillClass(saved)}
                      onClick={() => commit(toggleSnowPlaySpot(state, spot.id))}
                    >
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <a
                      href={spot.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot={`utah-snow-play-map-${spot.id}`}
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

        <article data-bot="utah-snow-play-rules" className="rounded-2xl border border-stone-200 bg-stone-100/80 p-4">
          <h3 className="font-display text-2xl text-stone-900">Gear drying and warm-up</h3>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">{plan.drying}</p>
          <p data-bot="utah-snow-play-stay-rhythm" className="mt-3 text-sm leading-relaxed text-stone-700">
            {plan.rhythm}
          </p>
        </article>

        <label htmlFor={noteId} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Group note</span>
          <textarea
            id={noteId}
            data-bot="utah-snow-play-note"
            value={state.note}
            maxLength={SNOW_PLAY_NOTE_LIMIT}
            rows={4}
            placeholder="Plans for the group. This note stays on this device."
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-800"
            onChange={(event) => commit({ ...state, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-snow-play-copy"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
            onClick={copySheet}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {SNOW_PLAY_COPY_LABEL}
          </button>
          <button
            type="button"
            data-bot="utah-snow-play-reset"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
            onClick={resetPlan}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {SNOW_PLAY_RESET_LABEL}
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-stone-600">
          {status}
        </p>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Snow-Play Day Sheet</span>
          <textarea
            ref={sheetRef}
            readOnly
            value={sheet}
            rows={12}
            data-bot="utah-snow-play-sheet"
            aria-label="Snow-Play Day Sheet"
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-700"
          />
        </label>
      </div>
    </section>
  );
}
