import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  BOATING_CALM_LABEL,
  BOATING_COPY_LABEL,
  BOATING_GUIDE_DECK,
  BOATING_GUIDE_HEADING,
  BOATING_GUIDE_KICKER,
  BOATING_HOUSE_LABEL,
  BOATING_NOTE_LIMIT,
  BOATING_RESET_LABEL,
  BOATING_SAFETY_NOTICE,
  BOATING_SAFETY_TITLE,
  BOATING_SHEET_TITLE,
  BOATING_STYLE_COPY,
  BOATING_STYLES,
  BOATING_WINDOW_COPY,
  BOATING_WINDOWS,
  boatingEmptyMarinaNote,
  boatingStorageKey,
  buildBoatingPlan,
  defaultBoatingState,
  formatBoatingSheet,
  isNearBoatingMarina,
  loadBoatingPlan,
  orderedBoatingMarinas,
  prepareBoatingState,
  resetBoatingPlan,
  resolveBoatingHouse,
  saveBoatingPlan,
  toggleBoatingMarina,
  toggleBoatingPack,
} from '../lib/utah-boating-marinas';
import type { BoatingState, BoatingStorage, BoatingStyle, BoatingWindow } from '../lib/utah-boating-marinas';

export type BoatingHouseScope = HouseId | 'together';
export type UtahBoatingMarinasGuideProps = { house?: BoatingHouseScope; month?: number };

function browserStorage(): BoatingStorage | null {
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
 * Pontoon, wake, sailing, and marina-day planner for a guest stay.
 * The first paint follows the month. Saved plans load after that, one house at a time.
 */
export function UtahBoatingMarinasGuide({ house = 'together', month }: UtahBoatingMarinasGuideProps) {
  const scope = resolveBoatingHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [stored, setStored] = React.useState<BoatingState>(() => defaultBoatingState(scope, month));
  const [status, setStatus] = React.useState('');
  const state = stored.house === scope ? stored : defaultBoatingState(scope, month);

  React.useEffect(() => {
    const loaded = loadBoatingPlan(browserStorage(), scope, month);
    setStored(loaded.state);
    setStatus('');
  }, [scope, month]);

  const plan = buildBoatingPlan(state.house, state.group, state.window, state.style, state.calmMorning, month);
  const marinas = orderedBoatingMarinas(state.house, state.style, state.calmMorning);
  const sheet = formatBoatingSheet(state, month);
  const nearCount = marinas.filter((marina) => isNearBoatingMarina(scope, marina.id)).length;
  const showRamp = plan.rampNote.length > 0;
  const showCold = plan.coldNote.length > 0;

  function commit(next: BoatingState) {
    const clean = prepareBoatingState({ ...next, house: scope }, month);
    setStored(clean);
    saveBoatingPlan(browserStorage(), clean, month);
    setStatus('');
  }

  function chooseWindow(windowId: BoatingWindow) {
    commit({ ...state, window: windowId });
  }

  function chooseStyle(style: BoatingStyle) {
    commit({ ...state, style });
  }

  function resetPlan() {
    setStored(resetBoatingPlan(browserStorage(), scope, month));
    setStatus('Boating plan reset for this house.');
  }

  function copySheet() {
    const text = formatBoatingSheet(state, month);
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
      data-bot="utah-boating-marinas-guide"
      data-house={scope}
      data-window={state.window}
      data-style={state.style}
      data-group={state.group}
      data-calm={state.calmMorning ? 'yes' : 'no'}
      data-month={month ?? ''}
      data-storage-key={boatingStorageKey(scope)}
      data-max={plan.maxGroup}
      data-ramp={showRamp ? 'yes' : 'no'}
      data-cold={showCold ? 'yes' : 'no'}
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-3xl rounded-3xl border border-stone-300 bg-[#f6f1e7] text-stone-800 shadow-md"
    >
      <div className="border-b border-stone-200 px-5 py-6 sm:px-8 sm:py-8">
        <p
          data-bot="utah-boating-house-badge"
          className="inline-flex items-center rounded-full border border-stone-300 bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600"
        >
          {BOATING_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-widest text-stone-500">{BOATING_GUIDE_KICKER}</p>
        <h2 id={titleId} className="font-display mt-2 text-4xl leading-tight text-stone-900 sm:text-5xl">
          {BOATING_GUIDE_HEADING}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">{BOATING_GUIDE_DECK}</p>
        <div
          data-bot="utah-boating-safety-notice"
          role="note"
          className="mt-6 rounded-2xl bg-stone-800 px-4 py-4 text-stone-50"
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-stone-300">
            <Shield className="h-3.5 w-3.5" aria-hidden />
            {BOATING_SAFETY_TITLE}
          </p>
          <p className="mt-2 text-sm leading-relaxed">{BOATING_SAFETY_NOTICE}</p>
        </div>
      </div>

      <div className="grid gap-8 px-5 py-6 sm:px-8">
        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Boating window</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Boating window" data-bot="utah-boating-window">
            {BOATING_WINDOWS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.window === id}
                data-bot={`utah-boating-window-${id}`}
                className={pillClass(state.window === id)}
                onClick={() => chooseWindow(id)}
              >
                {BOATING_WINDOW_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-boating-window-detail" className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
            {plan.windowDetail}
          </p>
          {showRamp ? (
            <div data-bot="utah-boating-ramp-notice" role="note" className="mt-4 rounded-2xl bg-stone-100 px-4 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Winter ice and closed ramps</p>
              <p className="mt-2 text-sm leading-relaxed text-stone-800">{plan.rampNote}</p>
            </div>
          ) : null}
          {showCold ? (
            <div data-bot="utah-boating-cold-notice" role="note" className="mt-4 rounded-2xl bg-stone-100 px-4 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Spring cold-water watch</p>
              <p className="mt-2 text-sm leading-relaxed text-stone-800">{plan.coldNote}</p>
            </div>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Water style</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Water style" data-bot="utah-boating-style">
            {BOATING_STYLES.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.style === id}
                data-bot={`utah-boating-style-${id}`}
                className={pillClass(state.style === id)}
                onClick={() => chooseStyle(id)}
              >
                {BOATING_STYLE_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-boating-style-detail" className="mt-3 text-sm leading-relaxed text-stone-600">
            {plan.styleDetail}
          </p>
          <button
            type="button"
            aria-pressed={state.calmMorning}
            data-bot="utah-boating-calm"
            className={`mt-3 ${pillClass(state.calmMorning)}`}
            onClick={() => commit({ ...state, calmMorning: !state.calmMorning })}
          >
            {BOATING_CALM_LABEL}
          </button>
        </fieldset>

        <div data-bot="utah-boating-group" data-group={state.group} data-max={plan.maxGroup}>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Group size</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-label="Fewer people"
              disabled={state.group <= 1}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...state, group: state.group - 1 })}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <p className="min-w-28 text-center">
              <span className="font-display text-4xl text-stone-900">{state.group}</span>
              <span className="mt-1 block text-xs uppercase tracking-widest text-stone-500">people</span>
            </p>
            <button
              type="button"
              aria-label="More people"
              disabled={state.group >= plan.maxGroup}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 disabled:opacity-40"
              onClick={() => commit({ ...state, group: state.group + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <p className="mt-2 text-sm text-stone-600">Up to {plan.maxGroup} people for this stay.</p>
        </div>

        <fieldset data-bot="utah-boating-pack">
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Marina day pack</legend>
          <div className="mt-3 grid gap-2">
            {plan.gear.map((line) => {
              const on = state.packs[line.id];
              return (
                <button
                  key={line.id}
                  type="button"
                  aria-pressed={on}
                  data-bot={`utah-boating-pack-${line.id}`}
                  data-on={on ? 'yes' : 'no'}
                  data-count={line.count}
                  className="flex min-h-11 items-center gap-3 rounded-2xl border border-stone-200 bg-white/80 px-3 py-2 text-left text-sm text-stone-800"
                  onClick={() => commit(toggleBoatingPack(state, line.id))}
                >
                  <span
                    aria-hidden
                    className={
                      on
                        ? 'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-stone-800 text-[10px] text-stone-50'
                        : 'inline-flex h-5 w-5 shrink-0 rounded-full border border-stone-300'
                    }
                  >
                    {on ? '✓' : ''}
                  </span>
                  <span className="flex-1">{line.label}</span>
                  <span className="text-xs uppercase tracking-widest text-stone-500">{line.count}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl text-stone-900">Marinas</h3>
            <p className="text-xs uppercase tracking-widest text-stone-500">
              {state.marinaIds.length} saved
              {nearCount > 0 ? ` · ${nearCount} close` : ''}
            </p>
          </div>
          <div className="mt-4 grid gap-3">
            {marinas.length === 0 ? (
              <p data-bot="utah-boating-empty" className="text-sm leading-relaxed text-stone-600">
                {boatingEmptyMarinaNote(state.style, state.calmMorning)}
              </p>
            ) : null}
            {marinas.map((marina) => {
              const saved = state.marinaIds.includes(marina.id);
              const near = isNearBoatingMarina(scope, marina.id);
              return (
                <article
                  key={marina.id}
                  data-bot={`utah-boating-marina-${marina.id}`}
                  data-saved={saved ? 'yes' : 'no'}
                  data-calm={marina.calmMorning ? 'yes' : 'no'}
                  className="rounded-2xl border border-stone-200 bg-white/80 p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">{marina.area}</p>
                      <h4 className="font-display mt-1 text-2xl text-stone-900">{marina.name}</h4>
                    </div>
                    {near ? (
                      <p className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600">
                        Close to this stay
                      </p>
                    ) : null}
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone-700">{marina.summary}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={saved}
                      data-bot={`utah-boating-save-${marina.id}`}
                      aria-label={saved ? `Remove ${marina.name} from the day sheet` : `Save ${marina.name} for the day sheet`}
                      className={pillClass(saved)}
                      onClick={() => commit(toggleBoatingMarina(state, marina.id))}
                    >
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <a
                      href={marina.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot={`utah-boating-map-${marina.id}`}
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

        <article data-bot="utah-boating-rules" className="rounded-2xl border border-stone-200 bg-stone-100/80 p-4">
          <h3 className="font-display text-2xl text-stone-900">House staging</h3>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">{plan.staging}</p>
          <p data-bot="utah-boating-stay-rhythm" className="mt-3 text-sm leading-relaxed text-stone-700">
            {plan.rhythm}
          </p>
        </article>

        <label htmlFor={noteId} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Group note</span>
          <textarea
            id={noteId}
            data-bot="utah-boating-note"
            value={state.note}
            maxLength={BOATING_NOTE_LIMIT}
            rows={4}
            placeholder="Plans for the group. This note stays on this device."
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-800"
            onChange={(event) => commit({ ...state, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-boating-copy"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
            onClick={copySheet}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {BOATING_COPY_LABEL}
          </button>
          <button
            type="button"
            data-bot="utah-boating-reset"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
            onClick={resetPlan}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {BOATING_RESET_LABEL}
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-stone-600">
          {status}
        </p>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">{BOATING_SHEET_TITLE}</span>
          <textarea
            ref={sheetRef}
            readOnly
            value={sheet}
            rows={14}
            data-bot="utah-boating-sheet"
            aria-label={BOATING_SHEET_TITLE}
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-700"
          />
        </label>
      </div>
    </section>
  );
}
