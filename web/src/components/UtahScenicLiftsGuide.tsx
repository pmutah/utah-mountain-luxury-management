import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  PACE_DETAIL,
  PACE_LABEL,
  SCENIC_LIFTS_COPY_LABEL,
  SCENIC_LIFTS_GUIDE_DECK,
  SCENIC_LIFTS_GUIDE_HEADING,
  SCENIC_LIFTS_GUIDE_KICKER,
  SCENIC_HOUSE_LABEL,
  SCENIC_LIFTS_NOTE_LIMIT,
  SCENIC_LIFTS_RESET_LABEL,
  SCENIC_PACES,
  SCENIC_SAFETY_NOTICE,
  SCENIC_SAFETY_TITLE,
  SCENIC_STYLE_FILTERS,
  SCENIC_UDOT_URL,
  SCENIC_WINDOWS,
  SNOWBIRD_TRAM_ID,
  STYLE_DETAIL,
  STYLE_LABEL,
  WINDOW_COPY,
  buildScenicPlan,
  defaultScenicState,
  formatScenicSheet,
  isCloseScenicSpot,
  loadScenicPlan,
  orderedScenicSpots,
  prepareScenicState,
  resetScenicPlan,
  resolveScenicHouse,
  saveScenicPlan,
  scenicPassRulesActive,
  scenicSeasonHonesty,
  scenicShoulderActive,
  scenicSpot,
  scenicStorageKey,
  toggleScenicSpot,
  type ScenicLiftsHouseScope,
  type ScenicLiftsState,
  type ScenicLiftWindow,
  type ScenicPace,
  type ScenicRideStyleFilter,
  type ScenicStorage,
} from '../lib/utah-scenic-lifts';

export type UtahScenicLiftsGuideProps = { house?: ScenicLiftsHouseScope; month?: number };

function browserStorage(): ScenicStorage | null {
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
 * Scenic chairlift, tram, and mountain-coaster planner for a guest stay.
 * The first paint follows the month. Saved plans load after that, one house at a time.
 */
export function UtahScenicLiftsGuide({ house = 'together', month }: UtahScenicLiftsGuideProps) {
  const scope = resolveScenicHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [stored, setStored] = React.useState<ScenicLiftsState>(() => defaultScenicState(scope, month));
  const [status, setStatus] = React.useState('');
  const state = stored.house === scope ? stored : defaultScenicState(scope, month);

  React.useEffect(() => {
    const loaded = loadScenicPlan(browserStorage(), scope, month);
    setStored(loaded.state);
    setStatus('');
  }, [scope, month]);

  const plan = buildScenicPlan(state.house, state.groupSize, state.window, month);
  const spots = orderedScenicSpots(state.house, state.style, state.pace, state.window);
  const sheet = formatScenicSheet(state, month);
  const nearCount = spots.filter((spot) => isCloseScenicSpot(scope, spot.id)).length;
  const honesty = scenicSeasonHonesty(state.window, month);
  const shoulder = scenicShoulderActive(state.window, month);
  const passRules = scenicPassRulesActive(state.window, month);
  const showExtra = honesty.length > 0 && honesty !== plan.windowDetail;
  const tram = scenicSpot(SNOWBIRD_TRAM_ID);

  function commit(next: ScenicLiftsState) {
    const clean = prepareScenicState({ ...next, house: scope }, month);
    setStored(clean);
    saveScenicPlan(browserStorage(), clean, month);
    setStatus('');
  }

  function chooseWindow(windowId: ScenicLiftWindow) {
    commit({ ...state, window: windowId });
  }

  function chooseStyle(style: ScenicRideStyleFilter) {
    commit({ ...state, style });
  }

  function choosePace(pace: ScenicPace) {
    commit({ ...state, pace });
  }

  function resetPlan() {
    setStored(resetScenicPlan(browserStorage(), scope, month));
    setStatus('Scenic lifts plan reset for this house.');
  }

  function copySheet() {
    const text = formatScenicSheet(state, month);
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setStatus('Clipboard unavailable. The scenic lifts day sheet is selected in the box.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setStatus('Scenic lifts day sheet copied.'),
      () => {
        node?.focus();
        node?.select();
        setStatus('Clipboard unavailable. The scenic lifts day sheet is selected in the box.');
      },
    );
  }

  return (
    <section
      data-bot="utah-scenic-lifts-guide"
      data-house={scope}
      data-window={state.window}
      data-style={state.style}
      data-pace={state.pace}
      data-group={state.groupSize}
      data-month={month ?? ''}
      data-storage-key={scenicStorageKey(scope)}
      data-max={plan.maxGroup}
      data-vehicles={plan.vehicles}
      data-shoulder={shoulder ? 'yes' : 'no'}
      data-pass-rules={passRules ? 'yes' : 'no'}
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-3xl rounded-3xl border border-stone-300 bg-[#f6f1e7] text-stone-800 shadow-md"
    >
      <div className="border-b border-stone-200 px-5 py-6 sm:px-8 sm:py-8">
        <p
          data-bot="utah-scenic-lifts-house-badge"
          className="inline-flex items-center rounded-full border border-stone-300 bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600"
        >
          {SCENIC_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-widest text-stone-500">{SCENIC_LIFTS_GUIDE_KICKER}</p>
        <h2 id={titleId} className="font-display mt-2 text-4xl leading-tight text-stone-900 sm:text-5xl">
          {SCENIC_LIFTS_GUIDE_HEADING}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">{SCENIC_LIFTS_GUIDE_DECK}</p>
        <div
          data-bot="utah-scenic-lifts-safety-notice"
          role="note"
          className="mt-6 rounded-2xl bg-stone-800 px-4 py-4 text-stone-50"
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-stone-300">
            <Shield className="h-3.5 w-3.5" aria-hidden />
            {SCENIC_SAFETY_TITLE}
          </p>
          <p className="mt-2 text-sm leading-relaxed">{SCENIC_SAFETY_NOTICE}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={SCENIC_UDOT_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-bot="utah-scenic-lifts-udot"
              className="inline-flex min-h-11 items-center rounded-full bg-stone-700 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
            >
              UDOT canyon roads
            </a>
          </div>
        </div>
      </div>

      <div className="grid gap-8 px-5 py-6 sm:px-8">
        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Scenic window</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Scenic window" data-bot="utah-scenic-lifts-window">
            {SCENIC_WINDOWS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.window === id}
                data-bot={`utah-scenic-lifts-window-${id}`}
                className={pillClass(state.window === id)}
                onClick={() => chooseWindow(id)}
              >
                {WINDOW_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-scenic-lifts-window-detail" className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
            {plan.windowDetail}
          </p>
          {showExtra ? (
            <p data-bot="utah-scenic-lifts-season-honesty" className="mt-3 text-sm leading-relaxed text-stone-800">
              {honesty}
            </p>
          ) : null}
          {shoulder ? (
            <p data-bot="utah-scenic-lifts-shoulder" role="note" className="mt-3 text-sm leading-relaxed text-stone-800">
              Shoulder season: confirm maintenance closures before you drive. Scenic summer rides are often not running.
            </p>
          ) : null}
          {passRules ? (
            <div data-bot="utah-scenic-lifts-pass-rules" role="note" className="mt-4 rounded-2xl bg-stone-100 px-4 py-4">
              <p className="text-sm leading-relaxed text-stone-800">
                Winter lift-pass rules: many chairlifts require a lift pass, and a foot passenger may not ride. Confirm
                sightseeing without skis with the resort.
              </p>
              {tram ? (
                <a
                  href={tram.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-bot="utah-scenic-lifts-tram-highlight"
                  className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden />
                  Snowbird Aerial Tram map search
                </a>
              ) : null}
            </div>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Ride style</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Ride style" data-bot="utah-scenic-lifts-style">
            {SCENIC_STYLE_FILTERS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.style === id}
                data-bot={`utah-scenic-lifts-style-${id}`}
                className={pillClass(state.style === id)}
                onClick={() => chooseStyle(id)}
              >
                {STYLE_LABEL[id]}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm leading-relaxed text-stone-600">{STYLE_DETAIL[state.style]}</p>
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Who is riding</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Who is riding" data-bot="utah-scenic-lifts-pace">
            {SCENIC_PACES.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.pace === id}
                data-bot={`utah-scenic-lifts-pace-${id}`}
                className={pillClass(state.pace === id)}
                onClick={() => choosePace(id)}
              >
                {PACE_LABEL[id]}
              </button>
            ))}
          </div>
          <p data-bot="utah-scenic-lifts-pace-detail" className="mt-3 text-sm leading-relaxed text-stone-600">
            {PACE_DETAIL[state.pace]}
          </p>
        </fieldset>

        <div data-bot="utah-scenic-lifts-group" data-group={state.groupSize} data-max={plan.maxGroup}>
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
            data-bot="utah-scenic-lifts-gear"
            data-layers={plan.gear.find((line) => line.id === 'layers')?.count ?? 0}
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
              <dt className="text-[10px] uppercase tracking-widest text-stone-500">Cars for the canyon</dt>
              <dd className="mt-1 text-lg text-stone-900">{plan.vehicles}</dd>
            </div>
          </dl>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl text-stone-900">Scenic rides</h3>
            <p className="text-xs uppercase tracking-widest text-stone-500">
              {state.spotIds.length} saved
              {nearCount > 0 ? ` · ${nearCount} close` : ''}
            </p>
          </div>
          <div className="mt-4 grid gap-3">
            {spots.length === 0 ? <p className="text-sm text-stone-600">No rides match this filter.</p> : null}
            {spots.map((spot) => {
              const saved = state.spotIds.includes(spot.id);
              const near = isCloseScenicSpot(scope, spot.id);
              return (
                <article
                  key={spot.id}
                  data-bot={`utah-scenic-lifts-spot-${spot.id}`}
                  data-saved={saved ? 'yes' : 'no'}
                  data-style={spot.style}
                  data-easy={spot.easy ? 'yes' : 'no'}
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
                      data-bot={`utah-scenic-lifts-save-${spot.id}`}
                      aria-label={saved ? `Remove ${spot.name} from the scenic lifts day sheet` : `Save ${spot.name} for the scenic lifts day sheet`}
                      className={pillClass(saved)}
                      onClick={() => commit(toggleScenicSpot(state, spot.id))}
                    >
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <a
                      href={spot.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot={`utah-scenic-lifts-map-${spot.id}`}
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

        <article data-bot="utah-scenic-lifts-rules" className="rounded-2xl border border-stone-200 bg-stone-100/80 p-4">
          <h3 className="font-display text-2xl text-stone-900">Return home</h3>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">{plan.staging}</p>
          <p data-bot="utah-scenic-lifts-stay-rhythm" className="mt-3 text-sm leading-relaxed text-stone-700">
            {plan.rhythm}
          </p>
        </article>

        <label htmlFor={noteId} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Group note</span>
          <textarea
            id={noteId}
            data-bot="utah-scenic-lifts-note"
            value={state.note}
            maxLength={SCENIC_LIFTS_NOTE_LIMIT}
            rows={4}
            placeholder="Plans for the group. This note stays on this device."
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-800"
            onChange={(event) => commit({ ...state, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-scenic-lifts-copy"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
            onClick={copySheet}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {SCENIC_LIFTS_COPY_LABEL}
          </button>
          <button
            type="button"
            data-bot="utah-scenic-lifts-reset"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
            onClick={resetPlan}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {SCENIC_LIFTS_RESET_LABEL}
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-stone-600">
          {status}
        </p>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Scenic Lifts and Coasters Day Sheet</span>
          <textarea
            ref={sheetRef}
            readOnly
            value={sheet}
            rows={12}
            data-bot="utah-scenic-lifts-sheet"
            aria-label="Scenic Lifts and Coasters Day Sheet"
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-700"
          />
        </label>
      </div>
    </section>
  );
}
