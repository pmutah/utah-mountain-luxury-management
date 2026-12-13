import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  RUNNING_EFFORT_LABEL,
  RUNNING_EFFORT_NOTE,
  RUNNING_EFFORTS,
  RUNNING_ELEVATION_NOTICE,
  RUNNING_HOUSE_LABEL,
  RUNNING_LAUNCH,
  RUNNING_NOTE_LIMIT,
  RUNNING_SEASON_GUIDE,
  RUNNING_SEASONS,
  RUNNING_SURFACE_LABEL,
  RUNNING_SURFACE_NOTICE,
  RUNNING_SURFACES,
  buildRunnerKit,
  createRunningDraft,
  formatMorningRunSheet,
  loadRunningPlan,
  normalizeRunningHouse,
  resetRunningPlan,
  routeSeasonNote,
  routesForSurface,
  runningStayLine,
  saveRunningPlan,
  toggleRunningRoute,
  type FitnessHouseScope,
  type RunningDraft,
  type RunningEffort,
  type RunningRoute,
  type RunningSeason,
  type RunningSurface,
} from '../lib/utah-running-fitness';

/**
 * Dawn paper and pine ink stay readable on both the dark lodge theme and the
 * light snow theme because the card sets its own colors. Motion stays off when
 * the guest asks for less of it.
 */
const GUIDE_CSS = `
[data-bot="utah-running-fitness-guide"] {
  color: #14241c;
  background:
    radial-gradient(90% 42% at 100% 0%, rgba(30, 77, 58, 0.14), transparent 48%),
    linear-gradient(180deg, #f7fbf8 0%, #e7f0ea 100%);
  border: 1px solid #d5e0d8;
  box-shadow: 0 18px 40px rgba(20, 36, 28, 0.08);
}
[data-bot="utah-running-fitness-guide"] .run-well,
[data-bot="utah-running-fitness-guide"] textarea {
  background: rgba(255, 252, 247, 0.82);
  border: 1px solid #d5e0d8;
  color: #14241c;
}
[data-bot="utah-running-fitness-guide"] .run-notice {
  background: #e5f0e8;
  border: 1px solid #c9ddd0;
  border-left: 3px solid #1e4d3a;
}
[data-bot="utah-running-fitness-guide"] .run-choice {
  min-height: 44px;
  background: transparent;
  color: #3d4f45;
  border: 1px solid #c5d5cb;
}
[data-bot="utah-running-fitness-guide"] .run-choice.is-on {
  background: #1e4d3a;
  color: #f4faf6;
  border-color: #1e4d3a;
}
[data-bot="utah-running-fitness-guide"] button:focus-visible,
[data-bot="utah-running-fitness-guide"] a:focus-visible,
[data-bot="utah-running-fitness-guide"] textarea:focus-visible {
  outline: 2px solid #1e4d3a;
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-running-fitness-guide"] :is(a, button, textarea) {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-running-fitness-guide"] *,
  [data-bot="utah-running-fitness-guide"] *::before,
  [data-bot="utah-running-fitness-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn = 'run-choice is-on rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';
const chipIdle = 'run-choice rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';

export type { FitnessHouseScope };
export type UtahRunningFitnessGuideProps = { house?: FitnessHouseScope; month?: number };

function browserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function UtahRunningFitnessGuide({ house = 'together', month }: UtahRunningFitnessGuideProps) {
  const scope = normalizeRunningHouse(house);
  const [draft, setDraft] = React.useState<RunningDraft>(() => createRunningDraft({ house: scope, month }));
  const [ready, setReady] = React.useState<FitnessHouseScope | null>(null);
  const [feedback, setFeedback] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const loaded = loadRunningPlan(browserStorage(), scope, month);
    setDraft(loaded.draft);
    setReady(scope);
  }, [scope, month]);

  React.useEffect(() => {
    if (ready !== scope || draft.house !== scope) return;
    saveRunningPlan(browserStorage(), draft);
  }, [draft, ready, scope]);

  const active = draft.house === scope ? draft : createRunningDraft({ house: scope, month });
  const seasonGuide = RUNNING_SEASON_GUIDE[active.season];
  const launch = RUNNING_LAUNCH[active.house];
  const stayLine = runningStayLine(active.house);
  const kit = buildRunnerKit(active.house, active.runners, active.effort, active.routeIds, active.surface);
  const routes = routesForSurface(active.surface);
  const sheet = formatMorningRunSheet(active);

  function commit(next: RunningDraft) {
    setDraft(createRunningDraft({ ...next, house: scope, month }));
    setFeedback('');
  }

  function setSeason(season: RunningSeason) {
    commit({ ...active, season });
  }

  function setSurface(surface: RunningSurface) {
    commit({ ...active, surface });
  }

  function setEffort(effort: RunningEffort) {
    commit({ ...active, effort });
  }

  async function copySheet() {
    const text = formatMorningRunSheet(active);
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setFeedback('Copied the morning run sheet.');
    } catch {
      node?.focus();
      node?.select();
      setFeedback('Clipboard was blocked. The morning run sheet is selected below.');
    }
  }

  function resetHouse() {
    setDraft(resetRunningPlan(browserStorage(), scope, month));
    setReady(scope);
    setFeedback('Morning run plan reset for this house.');
  }

  return (
    <section
      data-bot="utah-running-fitness-guide"
      data-house={active.house}
      data-season={active.season}
      data-surface={active.surface}
      data-effort={active.effort}
      data-runners={active.runners}
      data-sleep-cap={kit.sleepCap}
      data-month={month ?? ''}
      className="rounded-[28px] p-5 sm:p-7"
      aria-labelledby="utah-running-fitness-title"
    >
      <style>{GUIDE_CSS}</style>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#1e4d3a]">Morning miles</p>
      <h2 id="utah-running-fitness-title" className="mt-3 font-display text-4xl text-[#14241c]">
        Utah mountain scenic running and trail jogging
      </h2>
      <p
        className="mt-3 inline-flex rounded-full border border-[#d5e0d8] bg-white/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d3a]"
        data-bot="running-house-badge"
      >
        {RUNNING_HOUSE_LABEL[active.house]}
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#24382e]">
        Paved parkway miles, foothill singletrack, higher valley loops, and an indoor track, gym, or lap-pool backup
        from this stay. Map searches only. Confirm the surface, and confirm rec-center drop-in rules, before you go.
      </p>

      <div className="run-notice mt-5 rounded-2xl px-4 py-3" data-bot="running-safety-notice" role="note">
        <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d3a]">
          <Shield className="h-4 w-4" aria-hidden="true" />
          Altitude, trail etiquette, and weather
        </h3>
        <p className="mt-2 text-sm leading-relaxed">{RUNNING_ELEVATION_NOTICE}</p>
        <p className="mt-2 text-sm leading-relaxed">{RUNNING_SURFACE_NOTICE}</p>
      </div>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d3a]">Season</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Running season">
          {RUNNING_SEASONS.map((season) => (
            <button
              key={season}
              type="button"
              aria-pressed={active.season === season}
              data-bot={`running-season-${season}`}
              onClick={() => setSeason(season)}
              className={active.season === season ? chipOn : chipIdle}
            >
              {RUNNING_SEASON_GUIDE[season].label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#24382e]">
          {seasonGuide.label} ({seasonGuide.span}). {seasonGuide.summary}
        </p>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d3a]">Surface</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Run surface">
          {RUNNING_SURFACES.map((surface) => (
            <button
              key={surface}
              type="button"
              aria-pressed={active.surface === surface}
              data-bot={`running-surface-${surface}`}
              onClick={() => setSurface(surface)}
              className={active.surface === surface ? chipOn : chipIdle}
            >
              {RUNNING_SURFACE_LABEL[surface]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d3a]">Effort</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Target effort">
          {RUNNING_EFFORTS.map((effort) => (
            <button
              key={effort}
              type="button"
              aria-pressed={active.effort === effort}
              data-bot={`running-effort-${effort}`}
              onClick={() => setEffort(effort)}
              className={active.effort === effort ? chipOn : chipIdle}
            >
              {RUNNING_EFFORT_LABEL[effort]}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#24382e]">{RUNNING_EFFORT_NOTE[active.effort]}</p>
      </fieldset>

      <div className="run-well mt-6 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d3a]">Runners</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="run-choice inline-flex h-11 w-11 items-center justify-center rounded-full"
              aria-label="Fewer runners"
              data-bot="running-runners-fewer"
              disabled={active.runners <= 1}
              onClick={() => commit({ ...active, runners: active.runners - 1 })}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-10 text-center text-lg font-semibold tabular-nums" data-bot="running-runners" aria-live="polite">
              {active.runners}
            </span>
            <button
              type="button"
              className="run-choice inline-flex h-11 w-11 items-center justify-center rounded-full"
              aria-label="More runners"
              data-bot="running-runners-more"
              disabled={active.runners >= kit.sleepCap}
              onClick={() => commit({ ...active, runners: active.runners + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="mt-2 text-sm text-[#24382e]">
          Up to {kit.sleepCap} runners, the published overnight count for this stay.
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#14241c]" data-bot="running-kit">
          {kit.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {routes.map((item) => (
          <RouteCard
            key={item.id}
            routeItem={item}
            season={active.season}
            saved={active.routeIds.includes(item.id)}
            onToggle={() => commit(toggleRunningRoute(active, item.id))}
          />
        ))}
      </div>

      <article className="run-well mt-6 rounded-2xl p-4" data-bot="running-launch">
        <h3 className="font-display text-2xl text-[#14241c]">{launch.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-[#24382e]">{launch.intro}</p>
        <p className="mt-3 text-sm leading-relaxed text-[#14241c]" data-bot="running-stay-line">
          {stayLine}
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#24382e]">
          {launch.cues.map((cue) => (
            <li key={cue}>{cue}</li>
          ))}
        </ul>
      </article>

      <label className="mt-6 block" htmlFor="utah-running-note">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d3a]">Run note</span>
        <textarea
          id="utah-running-note"
          data-bot="running-note"
          className="mt-3 min-h-28 w-full rounded-2xl px-4 py-3 text-sm leading-relaxed"
          maxLength={RUNNING_NOTE_LIMIT}
          value={active.note}
          placeholder="A note for this morning run."
          onChange={(event) => commit({ ...active, note: event.target.value })}
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="running-copy"
          className="run-choice is-on inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={() => void copySheet()}
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copy morning run sheet
        </button>
        <button
          type="button"
          data-bot="running-reset"
          className="run-choice inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={resetHouse}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset
        </button>
      </div>
      {feedback ? (
        <p className="mt-3 text-sm text-[#24382e]" role="status" data-bot="running-feedback">
          {feedback}
        </p>
      ) : null}

      <label className="mt-6 block" htmlFor="utah-running-sheet">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1e4d3a]">Morning run sheet</span>
        <textarea
          id="utah-running-sheet"
          ref={sheetRef}
          data-bot="running-sheet"
          className="mt-3 max-h-64 min-h-40 w-full overflow-auto rounded-2xl px-4 py-3 text-sm leading-relaxed"
          readOnly
          value={sheet}
        />
      </label>
    </section>
  );
}

function RouteCard({
  routeItem,
  season,
  saved,
  onToggle,
}: {
  routeItem: RunningRoute;
  season: RunningSeason;
  saved: boolean;
  onToggle: () => void;
}) {
  const seasonNote = routeSeasonNote(routeItem, season);
  return (
    <article className="run-well rounded-2xl p-4" data-route={routeItem.id} data-surface={routeItem.surface}>
      <h3 className="font-display text-2xl leading-tight text-[#14241c]">{routeItem.name}</h3>
      <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1e4d3a]">{routeItem.surfaceLabel}</p>
      <p className="mt-2 text-sm leading-relaxed text-[#24382e]">{routeItem.summary}</p>
      <p className="mt-2 text-sm leading-relaxed text-[#3d4f45]">{routeItem.note}</p>
      <p className="mt-2 text-sm leading-relaxed text-[#14241c]">{seasonNote}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={saved}
          data-bot={`running-save-${routeItem.id}`}
          className={saved ? chipOn : chipIdle}
          onClick={onToggle}
        >
          {saved ? 'Saved' : 'Save route'}
        </button>
        <a
          href={routeItem.mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="run-choice inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
        >
          <MapPin className="h-4 w-4" aria-hidden="true" />
          Map search
        </a>
      </div>
    </article>
  );
}
