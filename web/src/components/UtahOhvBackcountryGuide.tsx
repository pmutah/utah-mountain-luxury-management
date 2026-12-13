import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  MODE_COPY,
  OHV_AVALANCHE_URL,
  OHV_CHECK_IDS,
  OHV_CHECK_LABEL,
  OHV_COPY_LABEL,
  OHV_EDUCATION_NOTICE,
  OHV_EDUCATION_TITLE,
  OHV_EDUCATION_URL,
  OHV_GUIDE_DECK,
  OHV_GUIDE_HEADING,
  OHV_GUIDE_KICKER,
  OHV_HOUSE_LABEL,
  OHV_MODES,
  OHV_NOTE_LIMIT,
  OHV_RESET_LABEL,
  OHV_TREAD_NOTICE,
  OHV_TREAD_TITLE,
  OHV_WINDOWS,
  WINDOW_COPY,
  buildOhvPlan,
  defaultOhvState,
  formatOhvSheet,
  isNearOhvCorridor,
  loadOhvPlan,
  ohvEmptyCorridorNote,
  ohvHighPassHonesty,
  ohvStorageKey,
  orderedOhvCorridors,
  prepareOhvState,
  resetOhvPlan,
  resolveOhvHouse,
  saveOhvPlan,
  toggleOhvCheck,
  toggleOhvCorridor,
} from '../lib/utah-ohv-backcountry';
import type { OhvHouseScope, OhvMode, OhvState, OhvStorage, OhvWindow } from '../lib/utah-ohv-backcountry';

export type UtahOhvBackcountryGuideProps = { house?: OhvHouseScope; month?: number };

function browserStorage(): OhvStorage | null {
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
 * Safety-first OHV, side-by-side, and snowmobile planner for a guest stay.
 * The first paint follows the month. Saved plans load after that, one house at a time.
 */
export function UtahOhvBackcountryGuide({ house = 'together', month }: UtahOhvBackcountryGuideProps) {
  const scope = resolveOhvHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [stored, setStored] = React.useState<OhvState>(() => defaultOhvState(scope, month));
  const [status, setStatus] = React.useState('');
  const state = stored.house === scope ? stored : defaultOhvState(scope, month);

  React.useEffect(() => {
    const loaded = loadOhvPlan(browserStorage(), scope, month);
    setStored(loaded.state);
    setStatus('');
  }, [scope, month]);

  const plan = buildOhvPlan(state.house, state.riders, state.window, state.mode, month);
  const corridors = orderedOhvCorridors(state.house, state.mode, state.window);
  const sheet = formatOhvSheet(state, month);
  const nearCount = corridors.filter((corridor) => isNearOhvCorridor(scope, corridor.id)).length;
  const honesty = ohvHighPassHonesty(state.window, month);
  const showSnowClosure = honesty.length > 0;

  function commit(next: OhvState) {
    const clean = prepareOhvState({ ...next, house: scope }, month);
    setStored(clean);
    saveOhvPlan(browserStorage(), clean, month);
    setStatus('');
  }

  function chooseWindow(windowId: OhvWindow) {
    commit({ ...state, window: windowId });
  }

  function chooseMode(mode: OhvMode) {
    commit({ ...state, mode });
  }

  function resetPlan() {
    setStored(resetOhvPlan(browserStorage(), scope, month));
    setStatus('OHV plan reset for this house.');
  }

  function copySheet() {
    const text = formatOhvSheet(state, month);
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setStatus('Clipboard unavailable. The trail sheet is selected in the box.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setStatus('Trail sheet copied.'),
      () => {
        node?.focus();
        node?.select();
        setStatus('Clipboard unavailable. The trail sheet is selected in the box.');
      },
    );
  }

  return (
    <section
      data-bot="utah-ohv-backcountry-guide"
      data-house={scope}
      data-window={state.window}
      data-mode={state.mode}
      data-riders={state.riders}
      data-month={month ?? ''}
      data-storage-key={ohvStorageKey(scope)}
      data-max={plan.maxRiders}
      data-tow={plan.towVehicles}
      data-snow-closure={showSnowClosure ? 'yes' : 'no'}
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-3xl rounded-3xl border border-stone-300 bg-[#f6f1e7] text-stone-800 shadow-md"
    >
      <div className="border-b border-stone-200 px-5 py-6 sm:px-8 sm:py-8">
        <p
          data-bot="utah-ohv-backcountry-house-badge"
          className="inline-flex items-center rounded-full border border-stone-300 bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600"
        >
          {OHV_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-widest text-stone-500">{OHV_GUIDE_KICKER}</p>
        <h2 id={titleId} className="font-display mt-2 text-4xl leading-tight text-stone-900 sm:text-5xl">
          {OHV_GUIDE_HEADING}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">{OHV_GUIDE_DECK}</p>
        <div
          data-bot="utah-ohv-education-notice"
          role="note"
          className="mt-6 rounded-2xl bg-stone-800 px-4 py-4 text-stone-50"
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-stone-300">
            <Shield className="h-3.5 w-3.5" aria-hidden />
            {OHV_EDUCATION_TITLE}
          </p>
          <p className="mt-2 text-sm leading-relaxed">{OHV_EDUCATION_NOTICE}</p>
          <a
            href={OHV_EDUCATION_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-bot="utah-ohv-backcountry-education"
            className="mt-3 inline-flex min-h-11 items-center rounded-full bg-stone-700 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
          >
            Utah OHV education
          </a>
        </div>
        <div
          data-bot="utah-ohv-tread-notice"
          role="note"
          className="mt-4 rounded-2xl border border-stone-300 bg-white/80 px-4 py-4 text-stone-800"
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-stone-500">
            <Shield className="h-3.5 w-3.5" aria-hidden />
            {OHV_TREAD_TITLE}
          </p>
          <p className="mt-2 text-sm leading-relaxed">{OHV_TREAD_NOTICE}</p>
          <a
            href={OHV_AVALANCHE_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-bot="utah-ohv-backcountry-avalanche"
            className="mt-3 inline-flex min-h-11 items-center rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
          >
            Utah Avalanche Center
          </a>
        </div>
      </div>

      <div className="grid gap-8 px-5 py-6 sm:px-8">
        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Season window</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Season window" data-bot="utah-ohv-backcountry-window">
            {OHV_WINDOWS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.window === id}
                data-bot={`utah-ohv-backcountry-window-${id}`}
                className={pillClass(state.window === id)}
                onClick={() => chooseWindow(id)}
              >
                {WINDOW_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-ohv-backcountry-window-detail" className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
            {plan.windowDetail}
          </p>
          {showSnowClosure ? (
            <div data-bot="utah-ohv-high-pass-snow" role="note" className="mt-4 rounded-2xl bg-stone-100 px-4 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">High-pass snow closure</p>
              <p className="mt-2 text-sm leading-relaxed text-stone-800">{honesty}</p>
            </div>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Experience</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Experience" data-bot="utah-ohv-backcountry-mode">
            {OHV_MODES.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.mode === id}
                data-bot={`utah-ohv-backcountry-mode-${id}`}
                className={pillClass(state.mode === id)}
                onClick={() => chooseMode(id)}
              >
                {MODE_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-ohv-backcountry-mode-detail" className="mt-3 text-sm leading-relaxed text-stone-600">
            {plan.modeDetail}
          </p>
        </fieldset>

        <div data-bot="utah-ohv-backcountry-riders" data-riders={state.riders} data-max={plan.maxRiders}>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Riders</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-label="Fewer riders"
              disabled={state.riders <= 1}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...state, riders: state.riders - 1 })}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <p className="min-w-28 text-center">
              <span className="font-display text-4xl text-stone-900">{state.riders}</span>
              <span className="mt-1 block text-xs uppercase tracking-widest text-stone-500">riders</span>
            </p>
            <button
              type="button"
              aria-label="More riders"
              disabled={state.riders >= plan.maxRiders}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...state, riders: state.riders + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <p className="mt-2 text-sm text-stone-600">Up to {plan.maxRiders} people for this stay.</p>
          <dl
            data-bot="utah-ohv-backcountry-gear"
            data-helmets={plan.gear.find((line) => line.id === 'helmets')?.count ?? 0}
            data-tow={plan.towVehicles}
            className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {plan.gear.map((line) => (
              <div key={line.id} className="rounded-xl bg-stone-100 px-3 py-2" data-gear={line.id}>
                <dt className="text-[10px] uppercase tracking-widest text-stone-500">{line.label}</dt>
                <dd className="mt-1 text-lg text-stone-900">{line.count}</dd>
              </div>
            ))}
            <div className="rounded-xl bg-stone-100 px-3 py-2" data-gear="tow">
              <dt className="text-[10px] uppercase tracking-widest text-stone-500">Tow vehicles</dt>
              <dd className="mt-1 text-lg text-stone-900">{plan.towVehicles}</dd>
            </div>
          </dl>
        </div>

        <fieldset data-bot="utah-ohv-backcountry-checks">
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Safety checks</legend>
          <div className="mt-3 grid gap-2">
            {OHV_CHECK_IDS.map((id) => {
              const on = state.checks[id];
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  data-bot={`utah-ohv-backcountry-check-${id}`}
                  data-on={on ? 'yes' : 'no'}
                  className="flex min-h-11 items-center gap-3 rounded-2xl border border-stone-200 bg-white/80 px-3 py-2 text-left text-sm text-stone-800"
                  onClick={() => commit(toggleOhvCheck(state, id))}
                >
                  <span
                    aria-hidden
                    className={
                      on
                        ? 'inline-flex h-5 w-5 items-center justify-center rounded-full bg-stone-800 text-[10px] text-stone-50'
                        : 'inline-flex h-5 w-5 rounded-full border border-stone-300'
                    }
                  >
                    {on ? '✓' : ''}
                  </span>
                  {OHV_CHECK_LABEL[id]}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl text-stone-900">Trail corridors</h3>
            <p className="text-xs uppercase tracking-widest text-stone-500">
              {state.corridorIds.length} saved
              {nearCount > 0 ? ` · ${nearCount} close` : ''}
            </p>
          </div>
          <div className="mt-4 grid gap-3">
            {corridors.length === 0 ? (
              <p data-bot="utah-ohv-empty-corridors" className="text-sm leading-relaxed text-stone-600">
                {ohvEmptyCorridorNote(state.mode, state.window)}
              </p>
            ) : null}
            {corridors.map((corridor) => {
              const saved = state.corridorIds.includes(corridor.id);
              const near = isNearOhvCorridor(scope, corridor.id);
              return (
                <article
                  key={corridor.id}
                  data-bot={`utah-ohv-backcountry-corridor-${corridor.id}`}
                  data-saved={saved ? 'yes' : 'no'}
                  className="rounded-2xl border border-stone-200 bg-white/80 p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">{corridor.area}</p>
                      <h4 className="font-display mt-1 text-2xl text-stone-900">{corridor.name}</h4>
                    </div>
                    {near ? (
                      <p className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600">
                        Close to this stay
                      </p>
                    ) : null}
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone-700">{corridor.summary}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={saved}
                      data-bot={`utah-ohv-backcountry-save-${corridor.id}`}
                      aria-label={
                        saved ? `Remove ${corridor.name} from the trail sheet` : `Save ${corridor.name} for the trail sheet`
                      }
                      className={pillClass(saved)}
                      onClick={() => commit(toggleOhvCorridor(state, corridor.id))}
                    >
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <a
                      href={corridor.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot={`utah-ohv-backcountry-map-${corridor.id}`}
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

        <article data-bot="utah-ohv-backcountry-rules" className="rounded-2xl border border-stone-200 bg-stone-100/80 p-4">
          <h3 className="font-display text-2xl text-stone-900">Staging, trailer, and neighborhood</h3>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">{plan.staging}</p>
          <p data-bot="utah-ohv-backcountry-stay-rhythm" className="mt-3 text-sm leading-relaxed text-stone-700">
            {plan.rhythm}
          </p>
        </article>

        <label htmlFor={noteId} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Rider note</span>
          <textarea
            id={noteId}
            data-bot="utah-ohv-backcountry-note"
            value={state.note}
            maxLength={OHV_NOTE_LIMIT}
            rows={4}
            placeholder="Plans for the group. This note stays on this device."
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-800"
            onChange={(event) => commit({ ...state, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-ohv-backcountry-copy"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
            onClick={copySheet}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {OHV_COPY_LABEL}
          </button>
          <button
            type="button"
            data-bot="utah-ohv-backcountry-reset"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
            onClick={resetPlan}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {OHV_RESET_LABEL}
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-stone-600">
          {status}
        </p>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">OHV and Backcountry Trail Sheet</span>
          <textarea
            ref={sheetRef}
            readOnly
            value={sheet}
            rows={14}
            data-bot="utah-ohv-backcountry-sheet"
            aria-label="OHV and Backcountry Trail Sheet"
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-700"
          />
        </label>
      </div>
    </section>
  );
}
