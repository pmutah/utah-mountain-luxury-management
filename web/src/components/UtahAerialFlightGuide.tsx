import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  AERIAL_COPY_LABEL,
  AERIAL_GUIDE_DECK,
  AERIAL_GUIDE_HEADING,
  AERIAL_GUIDE_KICKER,
  AERIAL_HOUSE_LABEL,
  AERIAL_NOTE_LIMIT,
  AERIAL_RESET_LABEL,
  AERIAL_SAFETY_NOTICE,
  AERIAL_SAFETY_TITLE,
  AERIAL_SHEET_TITLE,
  AERIAL_STYLE_FILTERS,
  AERIAL_WINDOWS,
  SPECTATOR_DETAIL,
  SPECTATOR_LABEL,
  STYLE_DETAIL,
  STYLE_LABEL,
  WINDOW_COPY,
  aerialSeasonHonesty,
  aerialStorageKey,
  buildAerialPlan,
  defaultAerialState,
  formatAerialSheet,
  isCloseAerialSite,
  loadAerialPlan,
  orderedAerialSpots,
  prepareAerialState,
  resetAerialPlan,
  resolveAerialHouse,
  saveAerialPlan,
  toggleAerialSpot,
  type AerialFlightState,
  type AerialHouseScope,
  type AerialStorage,
  type AerialStyleFilter,
  type AerialWindow,
} from '../lib/utah-aerial-flight';

export type { AerialHouseScope };

export type UtahAerialFlightGuideProps = { house?: AerialHouseScope; month?: number };

function browserStorage(): AerialStorage | null {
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
 * Paragliding, balloon, glider, and flight-park spectator planner for a guest stay.
 * The first paint follows the month. Saved plans load after that, one house at a time.
 */
export function UtahAerialFlightGuide({ house = 'together', month }: UtahAerialFlightGuideProps) {
  const scope = resolveAerialHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [stored, setStored] = React.useState<AerialFlightState>(() => defaultAerialState(scope, month));
  const [status, setStatus] = React.useState('');
  const state = stored.house === scope ? stored : defaultAerialState(scope, month);

  React.useEffect(() => {
    const loaded = loadAerialPlan(browserStorage(), scope, month);
    setStored(loaded.state);
    setStatus('');
  }, [scope, month]);

  const plan = buildAerialPlan(state.house, state.groupSize, state.window, month);
  const sites = orderedAerialSpots(state.house, state.style, state.spectatorOnly, state.window);
  const sheet = formatAerialSheet(state, month);
  const nearCount = sites.filter((site) => isCloseAerialSite(scope, site.id)).length;
  const honesty = aerialSeasonHonesty(state.window, month);

  function commit(next: AerialFlightState) {
    const clean = prepareAerialState({ ...next, house: scope }, month);
    setStored(clean);
    saveAerialPlan(browserStorage(), clean, month);
    setStatus('');
  }

  function chooseWindow(windowId: AerialWindow) {
    commit({ ...state, window: windowId });
  }

  function chooseStyle(style: AerialStyleFilter) {
    commit({ ...state, style });
  }

  function resetPlan() {
    setStored(resetAerialPlan(browserStorage(), scope, month));
    setStatus('Aerial flight plan reset for this house.');
  }

  function copySheet() {
    const text = formatAerialSheet(state, month);
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setStatus('Clipboard unavailable. The aerial flight day sheet is selected in the box.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setStatus('Aerial flight day sheet copied.'),
      () => {
        node?.focus();
        node?.select();
        setStatus('Clipboard unavailable. The aerial flight day sheet is selected in the box.');
      },
    );
  }

  return (
    <section
      data-bot="utah-aerial-flight-guide"
      data-house={scope}
      data-window={state.window}
      data-style={state.style}
      data-spectator={state.spectatorOnly ? 'yes' : 'no'}
      data-group={state.groupSize}
      data-month={month ?? ''}
      data-storage-key={aerialStorageKey(scope)}
      data-max={plan.maxGroup}
      data-vehicles={plan.vehicles}
      data-visible={sites.length}
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-3xl rounded-3xl border border-stone-300 bg-[#eef3f4] text-stone-800 shadow-md"
    >
      <div className="border-b border-stone-200 px-5 py-6 sm:px-8 sm:py-8">
        <p
          data-bot="utah-aerial-flight-house-badge"
          className="inline-flex items-center rounded-full border border-stone-300 bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600"
        >
          {AERIAL_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-widest text-stone-500">{AERIAL_GUIDE_KICKER}</p>
        <h2 id={titleId} className="font-display mt-2 text-4xl leading-tight text-stone-900 sm:text-5xl">
          {AERIAL_GUIDE_HEADING}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">{AERIAL_GUIDE_DECK}</p>
        <div
          data-bot="utah-aerial-flight-safety-notice"
          role="note"
          className="mt-6 rounded-2xl bg-stone-800 px-4 py-4 text-stone-50"
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-stone-300">
            <Shield className="h-3.5 w-3.5" aria-hidden />
            {AERIAL_SAFETY_TITLE}
          </p>
          <p className="mt-2 text-sm leading-relaxed">{AERIAL_SAFETY_NOTICE}</p>
        </div>
      </div>

      <div className="grid gap-8 px-5 py-6 sm:px-8">
        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Flying window</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Flying window" data-bot="utah-aerial-flight-window">
            {AERIAL_WINDOWS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.window === id}
                data-bot={'utah-aerial-flight-window-' + id}
                className={pillClass(state.window === id)}
                onClick={() => chooseWindow(id)}
              >
                {WINDOW_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-aerial-flight-window-detail" className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
            {plan.windowDetail}
          </p>
          {honesty ? (
            <p data-bot="utah-aerial-flight-season-honesty" className="mt-3 text-sm leading-relaxed text-stone-800">
              {honesty}
            </p>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Flight style</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Flight style" data-bot="utah-aerial-flight-style">
            {AERIAL_STYLE_FILTERS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.style === id}
                data-bot={'utah-aerial-flight-style-' + id}
                className={pillClass(state.style === id)}
                onClick={() => chooseStyle(id)}
              >
                {STYLE_LABEL[id]}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm leading-relaxed text-stone-600">{STYLE_DETAIL[state.style]}</p>
        </fieldset>

        <div data-bot="utah-aerial-flight-spectator">
          <button
            type="button"
            aria-pressed={state.spectatorOnly}
            data-bot="utah-aerial-flight-spectator-toggle"
            className={pillClass(state.spectatorOnly)}
            onClick={() => commit({ ...state, spectatorOnly: !state.spectatorOnly })}
          >
            {SPECTATOR_LABEL}
          </button>
          <p data-bot="utah-aerial-flight-spectator-detail" className="mt-3 text-sm leading-relaxed text-stone-600">
            {SPECTATOR_DETAIL}
          </p>
        </div>

        <div data-bot="utah-aerial-flight-group" data-group={state.groupSize} data-max={plan.maxGroup}>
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
          <dl data-bot="utah-aerial-flight-pack" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {plan.gear.map((line) => (
              <div key={line.id} className="rounded-xl bg-white/80 px-3 py-2" data-gear={line.id}>
                <dt className="text-[10px] uppercase tracking-widest text-stone-500">{line.label}</dt>
                <dd className="mt-1 text-lg text-stone-900">{line.count}</dd>
              </div>
            ))}
            <div className="rounded-xl bg-white/80 px-3 py-2" data-gear="vehicles">
              <dt className="text-[10px] uppercase tracking-widest text-stone-500">Cars for the dawn run</dt>
              <dd className="mt-1 text-lg text-stone-900">{plan.vehicles}</dd>
            </div>
          </dl>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl text-stone-900">Flight parks</h3>
            <p className="text-xs uppercase tracking-widest text-stone-500">
              {state.spotIds.length} saved
              {nearCount > 0 ? ' · ' + String(nearCount) + ' close' : ''}
            </p>
          </div>
          <div className="mt-4 grid gap-3">
            {sites.length === 0 ? <p className="text-sm text-stone-600">No flight parks match this filter.</p> : null}
            {sites.map((site) => {
              const saved = state.spotIds.includes(site.id);
              const near = isCloseAerialSite(scope, site.id);
              return (
                <article
                  key={site.id}
                  data-bot={'utah-aerial-flight-spot-' + site.id}
                  data-saved={saved ? 'yes' : 'no'}
                  data-spectator={site.spectator ? 'yes' : 'no'}
                  className="rounded-2xl border border-stone-200 bg-white/80 p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">{site.area}</p>
                      <h4 className="font-display mt-1 text-2xl text-stone-900">{site.name}</h4>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <p className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600">
                        {site.tag}
                      </p>
                      {near ? (
                        <p className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600">
                          Close to this stay
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone-700">{site.cue}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={saved}
                      data-bot={'utah-aerial-flight-save-' + site.id}
                      aria-label={saved ? 'Remove ' + site.name + ' from the aerial flight day sheet' : 'Save ' + site.name + ' for the aerial flight day sheet'}
                      className={pillClass(saved)}
                      onClick={() => commit(toggleAerialSpot(state, site.id))}
                    >
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <a
                      href={site.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot={'utah-aerial-flight-map-' + site.id}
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

        <article data-bot="utah-aerial-flight-rules" className="rounded-2xl border border-stone-200 bg-white/70 p-4">
          <h3 className="font-display text-2xl text-stone-900">Return home</h3>
          <p data-bot="utah-aerial-flight-staging" className="mt-2 text-sm leading-relaxed text-stone-700">
            {plan.staging}
          </p>
          <p data-bot="utah-aerial-flight-rhythm" className="mt-3 text-sm leading-relaxed text-stone-700">
            {plan.rhythm}
          </p>
        </article>

        <label htmlFor={noteId} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Group note</span>
          <textarea
            id={noteId}
            data-bot="utah-aerial-flight-note"
            value={state.note}
            maxLength={AERIAL_NOTE_LIMIT}
            rows={4}
            placeholder="Dawn plans for the group. This note stays on this device."
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-800"
            onChange={(event) => commit({ ...state, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-aerial-flight-copy"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
            onClick={copySheet}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {AERIAL_COPY_LABEL}
          </button>
          <button
            type="button"
            data-bot="utah-aerial-flight-reset"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
            onClick={resetPlan}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {AERIAL_RESET_LABEL}
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-stone-600">
          {status}
        </p>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">{AERIAL_SHEET_TITLE}</span>
          <textarea
            ref={sheetRef}
            readOnly
            value={sheet}
            rows={12}
            data-bot="utah-aerial-flight-sheet"
            aria-label={AERIAL_SHEET_TITLE}
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-700"
          />
        </label>
      </div>
    </section>
  );
}
