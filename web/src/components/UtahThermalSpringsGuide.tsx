import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  STYLE_COPY,
  THERMAL_COPY_LABEL,
  THERMAL_EASY_LABEL,
  THERMAL_GUIDE_DECK,
  THERMAL_GUIDE_HEADING,
  THERMAL_GUIDE_KICKER,
  THERMAL_HOUSE_LABEL,
  THERMAL_NOTE_LIMIT,
  THERMAL_RESET_LABEL,
  THERMAL_SAFETY_NOTICE,
  THERMAL_SAFETY_TITLE,
  THERMAL_SHEET_TITLE,
  THERMAL_STYLES,
  THERMAL_WINDOWS,
  WINDOW_COPY,
  buildThermalPlan,
  defaultThermalState,
  fifthWaterGateHonesty,
  formatThermalSheet,
  isNearThermalSpring,
  loadThermalPlan,
  orderedThermalSprings,
  prepareThermalState,
  resetThermalPlan,
  resolveThermalHouse,
  saveThermalPlan,
  thermalEmptySpringNote,
  thermalStorageKey,
  toggleThermalPack,
  toggleThermalSpring,
} from '../lib/utah-thermal-springs';
import type { ThermalState, ThermalStorage, ThermalStyle, ThermalWindow } from '../lib/utah-thermal-springs';

export type ThermalHouseScope = HouseId | 'together';
export type UtahThermalSpringsGuideProps = { house?: ThermalHouseScope; month?: number };

function browserStorage(): ThermalStorage | null {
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
 * Safety-first geothermal crater and natural hot-springs planner for a guest stay.
 * The first paint follows the month. Saved plans load after that, one house at a time.
 */
export function UtahThermalSpringsGuide({ house = 'together', month }: UtahThermalSpringsGuideProps) {
  const scope = resolveThermalHouse(house);
  const titleId = React.useId();
  const noteId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [stored, setStored] = React.useState<ThermalState>(() => defaultThermalState(scope, month));
  const [status, setStatus] = React.useState('');
  const state = stored.house === scope ? stored : defaultThermalState(scope, month);

  React.useEffect(() => {
    const loaded = loadThermalPlan(browserStorage(), scope, month);
    setStored(loaded.state);
    setStatus('');
  }, [scope, month]);

  const plan = buildThermalPlan(state.house, state.group, state.window, state.style, state.easyAccess, month);
  const springs = orderedThermalSprings(state.house, state.style, state.easyAccess);
  const sheet = formatThermalSheet(state, month);
  const nearCount = springs.filter((spring) => isNearThermalSpring(scope, spring.id)).length;
  const gateNote = fifthWaterGateHonesty(state.window, month);
  const showGate = gateNote.length > 0;

  function commit(next: ThermalState) {
    const clean = prepareThermalState({ ...next, house: scope }, month);
    setStored(clean);
    saveThermalPlan(browserStorage(), clean, month);
    setStatus('');
  }

  function chooseWindow(windowId: ThermalWindow) {
    commit({ ...state, window: windowId });
  }

  function chooseStyle(style: ThermalStyle) {
    commit({ ...state, style });
  }

  function resetPlan() {
    setStored(resetThermalPlan(browserStorage(), scope, month));
    setStatus('Thermal plan reset for this house.');
  }

  function copySheet() {
    const text = formatThermalSheet(state, month);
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
      data-bot="utah-thermal-springs-guide"
      data-house={scope}
      data-window={state.window}
      data-style={state.style}
      data-group={state.group}
      data-easy={state.easyAccess ? 'yes' : 'no'}
      data-month={month ?? ''}
      data-storage-key={thermalStorageKey(scope)}
      data-max={plan.maxGroup}
      data-gate={showGate ? 'yes' : 'no'}
      aria-labelledby={titleId}
      className="mx-auto w-full max-w-3xl rounded-3xl border border-stone-300 bg-[#f6f1e7] text-stone-800 shadow-md"
    >
      <div className="border-b border-stone-200 px-5 py-6 sm:px-8 sm:py-8">
        <p
          data-bot="utah-thermal-springs-house-badge"
          className="inline-flex items-center rounded-full border border-stone-300 bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600"
        >
          {THERMAL_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-widest text-stone-500">{THERMAL_GUIDE_KICKER}</p>
        <h2 id={titleId} className="font-display mt-2 text-4xl leading-tight text-stone-900 sm:text-5xl">
          {THERMAL_GUIDE_HEADING}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">{THERMAL_GUIDE_DECK}</p>
        <div
          data-bot="utah-thermal-safety-notice"
          role="note"
          className="mt-6 rounded-2xl bg-stone-800 px-4 py-4 text-stone-50"
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-stone-300">
            <Shield className="h-3.5 w-3.5" aria-hidden />
            {THERMAL_SAFETY_TITLE}
          </p>
          <p className="mt-2 text-sm leading-relaxed">{THERMAL_SAFETY_NOTICE}</p>
        </div>
      </div>

      <div className="grid gap-8 px-5 py-6 sm:px-8">
        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Soaking window</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Soaking window" data-bot="utah-thermal-window">
            {THERMAL_WINDOWS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.window === id}
                data-bot={`utah-thermal-window-${id}`}
                className={pillClass(state.window === id)}
                onClick={() => chooseWindow(id)}
              >
                {WINDOW_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-thermal-window-detail" className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
            {plan.windowDetail}
          </p>
          {showGate ? (
            <div data-bot="utah-thermal-gate-notice" role="note" className="mt-4 rounded-2xl bg-stone-100 px-4 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Diamond Fork road gate</p>
              <p className="mt-2 text-sm leading-relaxed text-stone-800">{gateNote}</p>
            </div>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Spring style</legend>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Spring style" data-bot="utah-thermal-style">
            {THERMAL_STYLES.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={state.style === id}
                data-bot={`utah-thermal-style-${id}`}
                className={pillClass(state.style === id)}
                onClick={() => chooseStyle(id)}
              >
                {STYLE_COPY[id].label}
              </button>
            ))}
          </div>
          <p data-bot="utah-thermal-style-detail" className="mt-3 text-sm leading-relaxed text-stone-600">
            {plan.styleDetail}
          </p>
          <button
            type="button"
            aria-pressed={state.easyAccess}
            data-bot="utah-thermal-easy-access"
            className={`mt-3 ${pillClass(state.easyAccess)}`}
            onClick={() => commit({ ...state, easyAccess: !state.easyAccess })}
          >
            {THERMAL_EASY_LABEL}
          </button>
        </fieldset>

        <div data-bot="utah-thermal-group" data-group={state.group} data-max={plan.maxGroup}>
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

        <fieldset data-bot="utah-thermal-pack">
          <legend className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Packing checklist</legend>
          <div className="mt-3 grid gap-2">
            {plan.gear.map((line) => {
              const on = state.packs[line.id];
              return (
                <button
                  key={line.id}
                  type="button"
                  aria-pressed={on}
                  data-bot={`utah-thermal-pack-${line.id}`}
                  data-on={on ? 'yes' : 'no'}
                  data-count={line.count}
                  className="flex min-h-11 items-center gap-3 rounded-2xl border border-stone-200 bg-white/80 px-3 py-2 text-left text-sm text-stone-800"
                  onClick={() => commit(toggleThermalPack(state, line.id))}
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
            <h3 className="font-display text-2xl text-stone-900">Springs</h3>
            <p className="text-xs uppercase tracking-widest text-stone-500">
              {state.springIds.length} saved
              {nearCount > 0 ? ` · ${nearCount} close` : ''}
            </p>
          </div>
          <div className="mt-4 grid gap-3">
            {springs.length === 0 ? (
              <p data-bot="utah-thermal-empty-springs" className="text-sm leading-relaxed text-stone-600">
                {thermalEmptySpringNote(state.style, state.easyAccess)}
              </p>
            ) : null}
            {springs.map((spring) => {
              const saved = state.springIds.includes(spring.id);
              const near = isNearThermalSpring(scope, spring.id);
              return (
                <article
                  key={spring.id}
                  data-bot={`utah-thermal-spring-${spring.id}`}
                  data-saved={saved ? 'yes' : 'no'}
                  data-easy={spring.easyAccess ? 'yes' : 'no'}
                  className="rounded-2xl border border-stone-200 bg-white/80 p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">{spring.area}</p>
                      <h4 className="font-display mt-1 text-2xl text-stone-900">{spring.name}</h4>
                    </div>
                    {near ? (
                      <p className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-stone-600">
                        Close to this stay
                      </p>
                    ) : null}
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone-700">{spring.summary}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={saved}
                      data-bot={`utah-thermal-save-${spring.id}`}
                      aria-label={saved ? `Remove ${spring.name} from the day sheet` : `Save ${spring.name} for the day sheet`}
                      className={pillClass(saved)}
                      onClick={() => commit(toggleThermalSpring(state, spring.id))}
                    >
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <a
                      href={spring.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot={`utah-thermal-map-${spring.id}`}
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

        <article data-bot="utah-thermal-rules" className="rounded-2xl border border-stone-200 bg-stone-100/80 p-4">
          <h3 className="font-display text-2xl text-stone-900">House staging</h3>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">{plan.staging}</p>
          <p data-bot="utah-thermal-stay-rhythm" className="mt-3 text-sm leading-relaxed text-stone-700">
            {plan.rhythm}
          </p>
        </article>

        <label htmlFor={noteId} className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">Group note</span>
          <textarea
            id={noteId}
            data-bot="utah-thermal-note"
            value={state.note}
            maxLength={THERMAL_NOTE_LIMIT}
            rows={4}
            placeholder="Plans for the group. This note stays on this device."
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-800"
            onChange={(event) => commit({ ...state, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="utah-thermal-copy"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-stone-800 px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-50"
            onClick={copySheet}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden />
            {THERMAL_COPY_LABEL}
          </button>
          <button
            type="button"
            data-bot="utah-thermal-reset"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[11px] font-semibold uppercase tracking-widest text-stone-700"
            onClick={resetPlan}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {THERMAL_RESET_LABEL}
          </button>
        </div>
        <p aria-live="polite" className="min-h-5 text-sm text-stone-600">
          {status}
        </p>

        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-stone-500">{THERMAL_SHEET_TITLE}</span>
          <textarea
            ref={sheetRef}
            readOnly
            value={sheet}
            rows={14}
            data-bot="utah-thermal-sheet"
            aria-label={THERMAL_SHEET_TITLE}
            className="mt-2 w-full rounded-2xl border border-stone-300 bg-white px-3 py-3 text-sm leading-relaxed text-stone-700"
          />
        </label>
      </div>
    </section>
  );
}
