import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  FILTER_COPY,
  GEOLOGY_CHECK_IDS,
  GEOLOGY_CHECK_LABEL,
  GEOLOGY_COPY_LABEL,
  GEOLOGY_ETHICS_NOTICE,
  GEOLOGY_ETHICS_TITLE,
  GEOLOGY_FILTERS,
  GEOLOGY_GUIDE_DECK,
  GEOLOGY_GUIDE_HEADING,
  GEOLOGY_GUIDE_KICKER,
  GEOLOGY_HOUSE_LABEL,
  GEOLOGY_NOTE_LIMIT,
  GEOLOGY_RECREATION_URL,
  GEOLOGY_RESET_LABEL,
  GEOLOGY_WINDOWS,
  WINDOW_COPY,
  buildGeologyPlan,
  defaultGeologyState,
  formatGeologySheet,
  geologyCaveHonesty,
  geologyEmptySiteNote,
  geologyStorageKey,
  isNearGeologySite,
  loadGeologyPlan,
  orderedGeologySites,
  prepareGeologyState,
  resetGeologyPlan,
  resolveGeologyHouse,
  saveGeologyPlan,
  toggleGeologyCheck,
  toggleGeologySite,
} from '../lib/utah-geology-caves';
import type {
  GeologyFilter,
  GeologyHouseScope,
  GeologyState,
  GeologyStorage,
  GeologyWindow,
} from '../lib/utah-geology-caves';

export type UtahGeologyCavesGuideProps = { house?: GeologyHouseScope; month?: number };

function browserStorage(): GeologyStorage | null {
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

function closureTitle(honesty: string): string {
  if (honesty === WINDOW_COPY.winter_indoor_fossils_and_canyon_strata.detail) return 'Timpanogos Cave winter closure';
  if (honesty === WINDOW_COPY.shoulder_snow_check.detail) return 'Shoulder snow check';
  return 'Season check';
}

/**
 * Geology, cavern, and fossil planner for a guest stay.
 * The first paint follows the month. Saved plans load after that, one house at a time.
 */
export function UtahGeologyCavesGuide({ house = 'together', month }: UtahGeologyCavesGuideProps) {
  const scope = resolveGeologyHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [stored, setStored] = React.useState<GeologyState>(() => defaultGeologyState(scope, month));
  const [status, setStatus] = React.useState('');
  const state = stored.house === scope ? stored : defaultGeologyState(scope, month);

  React.useEffect(() => {
    const loaded = loadGeologyPlan(browserStorage(), scope, month);
    setStored(loaded.state);
    setStatus('');
  }, [scope, month]);

  const plan = buildGeologyPlan(state.house, state.groupSize, state.window, state.category, state.familyOnly, month);
  const sites = orderedGeologySites(state.house, state.category, state.window, state.familyOnly);
  const sheet = formatGeologySheet(state, month);
  const nearCount = sites.filter((site) => isNearGeologySite(scope, site.id)).length;
  const honesty = geologyCaveHonesty(state.window, month);
  const showClosure = honesty.length > 0;
  const boots = plan.gear.find((line) => line.id === 'boots')?.count ?? 0;

  function commit(next: GeologyState) {
    const clean = prepareGeologyState({ ...next, house: scope }, month);
    setStored(clean);
    saveGeologyPlan(browserStorage(), clean, month);
    setStatus('');
  }

  function chooseWindow(nextWindow: GeologyWindow) {
    commit({ ...state, window: nextWindow });
  }

  function chooseFilter(nextFilter: GeologyFilter) {
    commit({ ...state, category: nextFilter });
  }

  function resetPlan() {
    setStored(resetGeologyPlan(browserStorage(), scope, month));
    setStatus('Geology plan reset for this house.');
  }

  function copySheet() {
    const text = formatGeologySheet(state, month);
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setStatus('Clipboard unavailable. The day sheet is selected in the box.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setStatus('Day sheet copied.'),
      () => {
        node?.focus();
        node?.select();
        setStatus('Clipboard unavailable. The day sheet is selected in the box.');
      },
    );
  }

  return (
    <section
      data-bot="utah-geology-caves-guide"
      data-house={scope}
      data-window={state.window}
      data-category={state.category}
      data-family={state.familyOnly ? 'yes' : 'no'}
      data-group={state.groupSize}
      data-month={month ?? ''}
      data-storage-key={geologyStorageKey(scope)}
      data-max={plan.maxGroup}
      data-boots={boots}
      data-cave-closure={showClosure ? 'yes' : 'no'}
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-3xl rounded-3xl border border-stone-300 bg-[#f6f1e7] text-stone-800 shadow-md"
    >
      <div className="border-b border-stone-200 px-5 py-6 sm:px-8 sm:py-8">
        <p
          data-bot="utah-geology-caves-house-badge"
          className="inline-flex items-center rounded-full border border-stone-300 bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600"
        >
          {GEOLOGY_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-widest text-stone-500">{GEOLOGY_GUIDE_KICKER}</p>
        <h2 id={titleId} className="font-display mt-2 text-4xl leading-tight text-stone-900 sm:text-5xl">
          {GEOLOGY_GUIDE_HEADING}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">{GEOLOGY_GUIDE_DECK}</p>
        <div data-bot="utah-geology-caves-ethics" role="note" className="mt-6 rounded-2xl bg-stone-800 px-4 py-4 text-stone-50">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-stone-300">
            <Shield className="h-3.5 w-3.5" aria-hidden />
            {GEOLOGY_ETHICS_TITLE}
          </p>
          <p className="mt-2 text-sm leading-relaxed">{GEOLOGY_ETHICS_NOTICE}</p>
          <a
            href={GEOLOGY_RECREATION_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-bot="utah-geology-caves-recreation"
            className="mt-3 inline-flex min-h-11 items-center rounded-full bg-stone-700 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
          >
            Recreation.gov
          </a>
        </div>
      </div>

      <div className="grid gap-8 px-5 py-6 sm:px-8">
        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Season window</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Season window" data-bot="utah-geology-caves-window">
            {GEOLOGY_WINDOWS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.window === id}
                data-bot={`utah-geology-caves-window-${id}`}
                className={pillClass(state.window === id)}
                onClick={() => chooseWindow(id)}
              >
                {WINDOW_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-geology-caves-window-detail" className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
            {plan.windowDetail}
          </p>
          {showClosure ? (
            <div data-bot="utah-geology-cave-closure" role="note" className="mt-4 rounded-2xl bg-stone-100 px-4 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">{closureTitle(honesty)}</p>
              <p className="mt-2 text-sm leading-relaxed text-stone-800">{honesty}</p>
            </div>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Stop filter</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Stop filter" data-bot="utah-geology-caves-category">
            {GEOLOGY_FILTERS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.category === id}
                data-bot={`utah-geology-caves-category-${id}`}
                className={pillClass(state.category === id)}
                onClick={() => chooseFilter(id)}
              >
                {FILTER_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-geology-caves-category-detail" className="mt-3 text-sm leading-relaxed text-stone-600">
            {plan.categoryDetail}
          </p>
          <button
            type="button"
            aria-pressed={state.familyOnly}
            data-bot="utah-geology-caves-family"
            className={`mt-3 ${pillClass(state.familyOnly)}`}
            onClick={() => commit({ ...state, familyOnly: !state.familyOnly })}
          >
            Kid and family stops
          </button>
        </fieldset>

        <div data-bot="utah-geology-caves-group" data-group={state.groupSize} data-max={plan.maxGroup}>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Group size</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-label="Smaller group"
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
              aria-label="Larger group"
              disabled={state.groupSize >= plan.maxGroup}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...state, groupSize: state.groupSize + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <p className="mt-2 text-sm text-stone-600">Up to {plan.maxGroup} people for this stay.</p>
          <dl
            data-bot="utah-geology-caves-gear"
            data-boots={boots}
            className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {plan.gear.map((line) => (
              <div key={line.id} className="rounded-xl bg-stone-100 px-3 py-2" data-gear={line.id}>
                <dt className="text-[10px] uppercase tracking-widest text-stone-500">{line.label}</dt>
                <dd className="mt-1 text-lg text-stone-900">{line.count}</dd>
              </div>
            ))}
          </dl>
        </div>

        <fieldset data-bot="utah-geology-caves-checks">
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Gear and field checks</legend>
          <div className="mt-3 grid gap-2">
            {GEOLOGY_CHECK_IDS.map((id) => {
              const on = state.checks[id];
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  data-bot={`utah-geology-caves-check-${id}`}
                  data-on={on ? 'yes' : 'no'}
                  className="flex min-h-11 items-center gap-3 rounded-2xl border border-stone-200 bg-white/80 px-3 py-2 text-left text-sm text-stone-800"
                  onClick={() => commit(toggleGeologyCheck(state, id))}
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
                  {GEOLOGY_CHECK_LABEL[id]}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl text-stone-900">Caves, fossils, and geology stops</h3>
            <p className="text-xs uppercase tracking-widest text-stone-500">
              {state.siteIds.length} saved
              {nearCount > 0 ? ` · ${nearCount} close` : ''}
            </p>
          </div>
          <div className="mt-4 grid gap-3">
            {sites.length === 0 ? (
              <p data-bot="utah-geology-caves-empty" className="text-sm leading-relaxed text-stone-600">
                {geologyEmptySiteNote(state.category, state.window, state.familyOnly)}
              </p>
            ) : null}
            {sites.map((site) => {
              const saved = state.siteIds.includes(site.id);
              const near = isNearGeologySite(scope, site.id);
              return (
                <article
                  key={site.id}
                  data-bot={`utah-geology-caves-site-${site.id}`}
                  data-saved={saved ? 'yes' : 'no'}
                  data-category={site.category}
                  data-family={site.familyAccessible ? 'yes' : 'no'}
                  className="rounded-2xl border border-stone-200 bg-white/80 p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">
                        {site.area}
                        {' · '}
                        {FILTER_COPY[site.category].label}
                      </p>
                      <h4 className="font-display mt-1 text-2xl text-stone-900">{site.name}</h4>
                    </div>
                    {near ? (
                      <p className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600">
                        Close to this stay
                      </p>
                    ) : null}
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone-700">{site.summary}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={saved}
                      data-bot={`utah-geology-caves-save-${site.id}`}
                      aria-label={saved ? `Remove ${site.name} from the day sheet` : `Save ${site.name} for the day sheet`}
                      className={pillClass(saved)}
                      onClick={() => commit(toggleGeologySite(state, site.id))}
                    >
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <a
                      href={site.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot={`utah-geology-caves-map-${site.id}`}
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

        <article data-bot="utah-geology-caves-rules" className="rounded-2xl border border-stone-200 bg-stone-100/80 p-4">
          <h3 className="font-display text-2xl text-stone-900">Staging and cleanup</h3>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">{plan.staging}</p>
          <p data-bot="utah-geology-caves-stay-rhythm" className="mt-3 text-sm leading-relaxed text-stone-700">
            {plan.rhythm}
          </p>
        </article>

        <label htmlFor={noteId} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Group note</span>
          <textarea
            id={noteId}
            data-bot="utah-geology-caves-note"
            value={state.note}
            maxLength={GEOLOGY_NOTE_LIMIT}
            rows={4}
            placeholder="Plans for the group. This note stays on this device."
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-800"
            onChange={(event) => commit({ ...state, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-geology-caves-copy"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
            onClick={copySheet}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {GEOLOGY_COPY_LABEL}
          </button>
          <button
            type="button"
            data-bot="utah-geology-caves-reset"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
            onClick={resetPlan}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {GEOLOGY_RESET_LABEL}
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-stone-600">
          {status}
        </p>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">
            Caves, Fossils & Geology Day Sheet
          </span>
          <textarea
            ref={sheetRef}
            readOnly
            value={sheet}
            rows={14}
            data-bot="utah-geology-caves-sheet"
            aria-label="Caves, Fossils and Geology Day Sheet"
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-700"
          />
        </label>
      </div>
    </section>
  );
}
