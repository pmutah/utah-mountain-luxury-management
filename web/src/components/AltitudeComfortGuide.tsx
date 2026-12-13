import * as React from 'react';
import { Copy, Droplets, Mountain, RotateCcw, Sun } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  ACTIVITY_OPTIONS,
  ALTITUDE_NOTE_LIMIT,
  COMFORT_SHEET_TITLE,
  DRY_AIR_CHECKLIST_TITLE,
  GROUP_FLAG_OPTIONS,
  ORIGIN_OPTIONS,
  SEASON_OPTIONS,
  buildAltitudeComfort,
  defaultAltitudeState,
  loadAltitudeComfort,
  normalizeAltitudeHouse,
  prepareAltitudeState,
  resetAltitudeComfort,
  saveAltitudeComfort,
  toggleAltitudeCheck,
  type ActivityPeak,
  type AltitudeComfortState,
  type AltitudeSeason,
  type OriginElevation,
} from '../lib/altitude-comfort';

/**
 * Alpine Pine reads the tokens on :root.
 * Fresh Snow reads the same tokens on html[data-theme="snow"].
 * Motion stays off when the guest asks for less of it.
 */
const GUIDE_CSS = `
[data-bot="altitude-comfort-guide"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 46% at 100% 0%, var(--uml-bg-glow), transparent 48%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
html[data-theme="snow"] [data-bot="altitude-comfort-guide"] {
  color: var(--uml-ink);
  background: var(--uml-card);
  border-color: var(--uml-line);
  box-shadow: var(--uml-shadow);
}
:root:not([data-theme="snow"]) [data-bot="altitude-comfort-guide"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 46% at 100% 0%, var(--uml-bg-glow), transparent 48%),
    var(--uml-card);
}
[data-bot="altitude-comfort-guide"] .altitude-well,
[data-bot="altitude-comfort-guide"] textarea {
  background: var(--uml-surface-2);
  border: 1px solid var(--uml-line);
  color: var(--uml-ink);
}
[data-bot="altitude-comfort-guide"] .altitude-evening {
  border-left: 3px solid var(--uml-glacier);
}
[data-bot="altitude-comfort-guide"] fieldset {
  border: 0;
  margin: 0;
  padding: 0;
  min-inline-size: 0;
}
[data-bot="altitude-comfort-guide"] legend {
  color: var(--uml-gold);
  font-size: 0.72rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  padding: 0;
}
[data-bot="altitude-comfort-guide"] .altitude-choice {
  min-height: 44px;
  background: var(--uml-surface-2);
  color: var(--uml-ink);
  border: 1px solid var(--uml-line);
  text-align: left;
}
[data-bot="altitude-comfort-guide"] .altitude-choice.is-on {
  background: var(--uml-gold);
  color: var(--uml-ink);
  border-color: var(--uml-gold);
}
[data-bot="altitude-comfort-guide"] .altitude-choice-detail {
  color: var(--uml-muted);
}
[data-bot="altitude-comfort-guide"] .altitude-choice.is-on .altitude-choice-detail {
  color: var(--uml-ink);
}
[data-bot="altitude-comfort-guide"] .altitude-meter {
  height: 4px;
  background: var(--uml-surface-2);
  border-radius: 999px;
  overflow: hidden;
}
[data-bot="altitude-comfort-guide"] .altitude-meter > span {
  display: block;
  height: 100%;
  background: var(--uml-gold);
}
[data-bot="altitude-comfort-guide"] button:focus-visible,
[data-bot="altitude-comfort-guide"] input:focus-visible,
[data-bot="altitude-comfort-guide"] textarea:focus-visible,
[data-bot="altitude-comfort-guide"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="altitude-comfort-guide"] .altitude-meter > span,
  [data-bot="altitude-comfort-guide"] button {
    transition: width 160ms ease, background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="altitude-comfort-guide"],
  [data-bot="altitude-comfort-guide"] *,
  [data-bot="altitude-comfort-guide"] *::before,
  [data-bot="altitude-comfort-guide"] *::after {
    animation: none !important;
    transition: none !important;
  }
}
`;

export type AltitudeComfortGuideProps = {
  house?: HouseId | 'together';
  month?: number;
};

function ElevationStepProfile({ title, steps }: { title: string; steps: readonly { id: string; label: string; chartFt: number; chartLabel: string }[] }) {
  const width = 360;
  const height = 176;
  const baseline = 132;
  const top = 24;
  const max = Math.max(...steps.map((step) => step.chartFt), 1);
  const slot = width / Math.max(steps.length, 1);
  const points = steps.map((step, index) => {
    const barHeight = Math.max(10, Math.round((step.chartFt / max) * (baseline - top)));
    const x = slot * index + slot / 2;
    return { step, x, y: baseline - barHeight, barHeight };
  });
  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  return (
    <svg role="img" viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" data-bot="altitude-elevation-profile">
      <title>{title}</title>
      <line x1="16" y1={baseline} x2={width - 16} y2={baseline} stroke="var(--uml-glacier)" strokeWidth="2" />
      <polyline points={line} fill="none" stroke="var(--uml-gold)" strokeWidth="2" />
      {points.map((point) => (
        <g key={point.step.id}>
          <rect
            x={point.x - 18}
            y={point.y}
            width="36"
            height={point.barHeight}
            rx="6"
            fill={point.step.id === 'house' ? 'var(--uml-gold)' : 'var(--uml-glacier)'}
          />
          <text x={point.x} y={baseline + 18} textAnchor="middle" fill="var(--uml-ink)" fontSize="11">
            {point.step.label}
          </text>
          <text x={point.x} y={baseline + 34} textAnchor="middle" fill="var(--uml-muted)" fontSize="10">
            {point.step.chartLabel}
          </text>
        </g>
      ))}
    </svg>
  );
}

/**
 * In-stay and listing comfort planner.
 * House and month set the opening pace. Guests can change home elevation, season,
 * outing, and group flags. The checklist persists per house.
 */
export function AltitudeComfortGuide({ house, month }: AltitudeComfortGuideProps) {
  const houseId = normalizeAltitudeHouse(house);
  const titleId = React.useId();
  const [state, setState] = React.useState<AltitudeComfortState>(() => defaultAltitudeState(houseId, month));
  const [notice, setNotice] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  if (state.house !== houseId) {
    setState(defaultAltitudeState(houseId, month));
  }

  React.useEffect(() => {
    try {
      const loaded = loadAltitudeComfort(window.localStorage, houseId);
      setState(loaded.saved ? loaded.state : defaultAltitudeState(houseId, month));
    } catch {
      setState(defaultAltitudeState(houseId, month));
    }
    setNotice('');
  }, [houseId, month]);

  const profile = React.useMemo(() => buildAltitudeComfort(state), [state]);
  const readyPct = profile.progress.total === 0 ? 0 : Math.round((profile.progress.checked / profile.progress.total) * 100);

  function commit(next: AltitudeComfortState) {
    const clean = prepareAltitudeState(next);
    setState(clean);
    setNotice('');
    saveAltitudeComfort(window.localStorage, clean);
  }

  function chooseOrigin(originElevation: OriginElevation) {
    commit({ ...state, originElevation });
  }

  function chooseSeason(season: AltitudeSeason) {
    commit({ ...state, season });
  }

  function chooseActivity(activityPeak: ActivityPeak) {
    commit({ ...state, activityPeak });
  }

  function toggleFlag(id: (typeof GROUP_FLAG_OPTIONS)[number]['id']) {
    commit({ ...state, groupFlags: { ...state.groupFlags, [id]: !state.groupFlags[id] } });
  }

  function toggleItem(id: string) {
    commit(toggleAltitudeCheck(state, id));
  }

  function resetPlan() {
    setState(resetAltitudeComfort(window.localStorage, houseId, month));
    setNotice('Checklist reset for this house.');
  }

  function copySheet() {
    const text = profile.sheet;
    const node = sheetRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setNotice('Clipboard unavailable. The comfort sheet is selected in the box.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setNotice('Comfort sheet copied.'),
      () => {
        node?.focus();
        node?.select();
        setNotice('Clipboard unavailable. The comfort sheet is selected in the box.');
      },
    );
  }

  return (
    <section
      data-bot="altitude-comfort-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={profile.house}
      data-month={month ?? ''}
      data-season={profile.season}
      data-origin={profile.originElevation}
      data-activity={profile.activityPeak}
      data-intensity={profile.intensity}
      data-gain={profile.gainFt}
      data-checked={profile.progress.checked}
      className="overflow-hidden rounded-[28px] text-[var(--uml-ink)] motion-reduce:transition-none"
      aria-labelledby={titleId}
    >
      <style>{GUIDE_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">
          <Mountain className="h-3.5 w-3.5" aria-hidden />
          Utah Mountain comfort
        </div>
        <h2 id={titleId} className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl">
          Altitude, sleep, and dry-air comfort
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="altitude-place">
          {profile.place}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="altitude-comfort-notice">
          {profile.notice}
        </p>
      </div>

      <div className="grid gap-6 px-5 py-6 sm:px-8">
        <div className="grid gap-4 lg:grid-cols-2">
          <fieldset data-bot="altitude-origin">
            <legend>Home elevation</legend>
            <div className="mt-2 grid gap-2" role="group" aria-label="Home elevation">
              {ORIGIN_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  data-bot={`altitude-origin-${option.id}`}
                  aria-pressed={profile.originElevation === option.id}
                  className={profile.originElevation === option.id ? 'altitude-choice is-on rounded-2xl px-3 py-2' : 'altitude-choice rounded-2xl px-3 py-2'}
                  onClick={() => chooseOrigin(option.id)}
                >
                  <span className="block text-sm font-semibold">{option.label}</span>
                  <span className="altitude-choice-detail mt-1 block text-xs leading-relaxed">{option.detail}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset data-bot="altitude-season">
            <legend className="flex items-center gap-2">
              <Sun className="h-3.5 w-3.5" aria-hidden />
              Season
            </legend>
            <div className="mt-2 grid gap-2" role="group" aria-label="Season">
              {SEASON_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  data-bot={`altitude-season-${option.id}`}
                  aria-pressed={profile.season === option.id}
                  className={profile.season === option.id ? 'altitude-choice is-on rounded-2xl px-3 py-2' : 'altitude-choice rounded-2xl px-3 py-2'}
                  onClick={() => chooseSeason(option.id)}
                >
                  <span className="block text-sm font-semibold">{option.label}</span>
                  <span className="altitude-choice-detail mt-1 block text-xs leading-relaxed">{option.detail}</span>
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <fieldset data-bot="altitude-activity">
          <legend>Planned mountain elevation</legend>
          <div className="mt-2 grid gap-2 md:grid-cols-3" role="group" aria-label="Planned mountain elevation">
            {ACTIVITY_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                data-bot={`altitude-activity-${option.id}`}
                aria-pressed={profile.activityPeak === option.id}
                className={profile.activityPeak === option.id ? 'altitude-choice is-on rounded-2xl px-3 py-2' : 'altitude-choice rounded-2xl px-3 py-2'}
                onClick={() => chooseActivity(option.id)}
              >
                <span className="block text-sm font-semibold">{option.label}</span>
                <span className="altitude-choice-detail mt-1 block text-xs leading-relaxed">{option.detail}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset data-bot="altitude-flags">
          <legend>Group</legend>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Group">
            {GROUP_FLAG_OPTIONS.map((option) => {
              const on = profile.groupFlags[option.id];
              return (
                <button
                  key={option.id}
                  type="button"
                  data-bot={`altitude-flag-${option.id}`}
                  aria-pressed={on}
                  className={on ? 'altitude-choice is-on rounded-full px-4 py-2' : 'altitude-choice rounded-full px-4 py-2'}
                  onClick={() => toggleFlag(option.id)}
                >
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em]">{option.label}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <figure className="altitude-well rounded-3xl px-4 py-4" data-bot="altitude-chart">
          <ElevationStepProfile title={profile.chartTitle} steps={profile.steps} />
          <figcaption className="mt-3">
            <p className="text-sm font-semibold text-[var(--uml-ink)]" data-bot="altitude-intensity">
              {profile.intensityLabel}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{profile.intensityExplanation}</p>
            <ol className="mt-3 grid gap-2 sm:grid-cols-3" data-bot="altitude-step-list">
              {profile.steps.map((step) => (
                <li key={step.id} data-bot={`altitude-step-${step.id}`} data-chart-ft={step.chartFt} className="text-xs leading-relaxed text-[var(--uml-ink)]">
                  <span className="block font-semibold">{step.label}</span>
                  <span className="block text-[var(--uml-muted)]">{step.bandLabel}</span>
                  <span className="mt-1 block">{step.detail}</span>
                </li>
              ))}
            </ol>
          </figcaption>
        </figure>

        <div className="grid gap-3 lg:grid-cols-3" data-bot="altitude-days">
          {profile.days.map((day) => (
            <article key={day.id} className="altitude-well rounded-3xl px-4 py-4" data-bot={`altitude-day-${day.id}`}>
              <h3 className="font-display text-2xl text-[var(--uml-ink)]">{day.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{day.body}</p>
            </article>
          ))}
        </div>

        <article className="altitude-well altitude-evening rounded-3xl px-4 py-4" data-bot="altitude-evening">
          <h3 className="font-display text-2xl text-[var(--uml-ink)]">{profile.evening.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="altitude-quiet-hours">
            {profile.evening.body}
          </p>
        </article>

        <section aria-label={DRY_AIR_CHECKLIST_TITLE} data-bot="altitude-checklist">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
            <Droplets className="h-3.5 w-3.5" aria-hidden />
            {DRY_AIR_CHECKLIST_TITLE}
          </div>
          <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="altitude-comfort-progress" role="status">
            {profile.progress.checked} of {profile.progress.total} ready
          </p>
          <div className="altitude-meter mt-2" data-bot="altitude-comfort-meter" aria-hidden="true">
            <span style={{ width: `${readyPct}%` }} />
          </div>
          <ul className="mt-3 grid gap-2">
            {profile.checklist.map((item) => (
              <li key={item.id}>
                <label className="altitude-well flex gap-3 rounded-2xl px-3 py-3 text-sm text-[var(--uml-ink)]">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={item.checked}
                    data-bot={`altitude-check-${item.id}`}
                    onChange={() => toggleItem(item.id)}
                  />
                  <span>
                    <span className="block font-semibold">{item.label}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-[var(--uml-muted)]">{item.detail}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <label className="block text-sm text-[var(--uml-ink)]" data-bot="altitude-note-label">
          Group note
          <textarea
            className="mt-2 w-full rounded-2xl px-3 py-3 text-sm"
            rows={3}
            maxLength={ALTITUDE_NOTE_LIMIT}
            value={state.note}
            autoComplete="off"
            spellCheck
            data-bot="altitude-comfort-note"
            aria-label="Group note"
            onChange={(event) => commit({ ...state, note: event.target.value })}
          />
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" data-bot="altitude-comfort-copy" className="altitude-choice is-on rounded-full px-4 py-2" onClick={copySheet}>
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]">
              <Copy className="h-3.5 w-3.5" aria-hidden />
              Copy comfort sheet
            </span>
          </button>
          <button type="button" data-bot="altitude-comfort-reset" className="altitude-choice rounded-full px-4 py-2" onClick={resetPlan}>
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              Reset
            </span>
          </button>
          <p className="text-sm text-[var(--uml-muted)]" data-bot="altitude-copy-notice" aria-live="polite">
            {notice}
          </p>
        </div>

        <textarea
          ref={sheetRef}
          readOnly
          rows={10}
          className="w-full rounded-2xl px-3 py-3 text-xs leading-relaxed"
          value={profile.sheet}
          aria-label={COMFORT_SHEET_TITLE}
          data-bot="altitude-comfort-sheet"
        />
      </div>
    </section>
  );
}
