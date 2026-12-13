import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  SPECTACLE_EFFORTS,
  SPECTACLE_EFFORT_LABEL,
  SPECTACLE_HOUSE_LABEL,
  SPECTACLE_LNT_NOTICE,
  SPECTACLE_NOTE_LIMIT,
  SPECTACLE_PHASES,
  SPECTACLE_PHASE_GUIDE,
  buildSpectaclePackPlan,
  clampSpectacleHikers,
  createSpectacleDraft,
  formatSpectacleSheet,
  loadSpectacleDraft,
  normalizeSpectacleHouse,
  resetSpectacleDraft,
  saveSpectacleDraft,
  scrubSpectacleNote,
  spotsForEffort,
  spectacleAccessNote,
  spectacleIsNear,
  spectacleIsPeak,
  toggleSpectacleSpot,
  type SpectacleDraft,
  type SpectacleHouseScope,
  type SpectaclePhase,
  type SpectacleSpot,
} from '../lib/utah-blooms-falls';

const GUIDE_CSS = `
[data-bot="utah-blooms-falls-guide"] button:focus-visible,
[data-bot="utah-blooms-falls-guide"] a:focus-visible,
[data-bot="utah-blooms-falls-guide"] textarea:focus-visible {
  outline: 2px solid #7a5b2e;
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-blooms-falls-guide"] *,
  [data-bot="utah-blooms-falls-guide"] *::before,
  [data-bot="utah-blooms-falls-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn =
  'min-h-11 rounded-full bg-[#7a5b2e] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f4efe6]';
const chipIdle =
  'min-h-11 rounded-full border border-stone-300 bg-[#fffaf3] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-700';

export type UtahBloomsFallsGuideProps = { house?: SpectacleHouseScope; month?: number };

function browserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function UtahBloomsFallsGuide({ house = 'together', month }: UtahBloomsFallsGuideProps) {
  const scope = normalizeSpectacleHouse(house);
  const [draft, setDraft] = React.useState<SpectacleDraft>(() => createSpectacleDraft({ house: scope, month }));
  const [ready, setReady] = React.useState<SpectacleHouseScope | null>(null);
  const [feedback, setFeedback] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const loaded = loadSpectacleDraft(browserStorage(), scope, month);
    setDraft(loaded.draft);
    setReady(scope);
  }, [scope, month]);

  React.useEffect(() => {
    if (ready !== scope || draft.house !== scope) return;
    saveSpectacleDraft(browserStorage(), draft);
  }, [draft, ready, scope]);

  const active = draft.house === scope ? draft : createSpectacleDraft({ house: scope, month });
  const plan = buildSpectaclePackPlan(active.house, active.hikers, active.phase);
  const visible = spotsForEffort(active.effort);
  const sheet = formatSpectacleSheet(active);

  function commit(next: SpectacleDraft) {
    setDraft(createSpectacleDraft({ ...next, house: scope }));
    setFeedback('');
  }

  async function copySheet() {
    const text = formatSpectacleSheet(active);
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setFeedback('Copied the scenic sheet.');
    } catch {
      node?.focus();
      node?.select();
      setFeedback('Clipboard was blocked. The scenic sheet is selected below.');
    }
  }

  function resetHouse() {
    setDraft(resetSpectacleDraft(browserStorage(), scope, month));
    setReady(scope);
    setFeedback('Scenic plan reset for this house.');
  }

  return (
    <section
      data-bot="utah-blooms-falls-guide"
      data-house={plan.house}
      data-phase={plan.phase}
      data-hikers={plan.hikers}
      data-sleep-cap={plan.sleepCap}
      data-effort={active.effort}
      data-month={month ?? ''}
      className="rounded-[28px] border border-stone-300 bg-[#f4efe6] p-5 text-stone-900 shadow-sm sm:p-8"
      aria-labelledby="utah-blooms-falls-title"
    >
      <style>{GUIDE_CSS}</style>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#7a5b2e]">Wasatch seasonal spectacle</p>
      <h2 id="utah-blooms-falls-title" className="mt-3 font-serif text-3xl text-stone-900 sm:text-4xl">
        Waterfalls, wildflowers, and autumn foliage
      </h2>
      <p
        className="mt-3 inline-flex rounded-full border border-[#e4d3b0] bg-[#fffaf3] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7a5b2e]"
        data-bot="spectacle-house-badge"
      >
        {SPECTACLE_HOUSE_LABEL[plan.house]}
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
        Snowmelt falls, alpine meadows, crimson maple, and frozen ice curtains. The Wasatch puts on a different show every season.
      </p>
      <p className="mt-2 text-sm text-stone-800" data-bot="spectacle-sleep-cap">
        Published beds for this stay: {plan.sleepCap}
      </p>

      <p
        className="mt-5 rounded-2xl border border-[#e4d3b0] bg-[#f3e6cf] px-4 py-3 text-sm leading-relaxed text-stone-800"
        data-bot="spectacle-lnt-notice"
        role="note"
      >
        {SPECTACLE_LNT_NOTICE}
      </p>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7a5b2e]">Seasonal phase</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Seasonal phase">
          {SPECTACLE_PHASES.map((phase) => (
            <button
              key={phase}
              type="button"
              aria-pressed={active.phase === phase}
              data-bot={`spectacle-phase-${phase}`}
              onClick={() => commit({ ...active, phase })}
              className={active.phase === phase ? chipOn : chipIdle}
            >
              {SPECTACLE_PHASE_GUIDE[phase].label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {SPECTACLE_PHASES.map((phase) => {
          const guide = SPECTACLE_PHASE_GUIDE[phase];
          const on = phase === active.phase;
          return (
            <article
              key={phase}
              className={
                on
                  ? 'rounded-3xl border border-[#7a5b2e] bg-[#fffaf3] p-4'
                  : 'rounded-3xl border border-stone-200 bg-[#fffaf3] p-4'
              }
              data-bot={`spectacle-phase-card-${phase}`}
              aria-current={on ? 'true' : undefined}
            >
              <h3 className="text-sm font-semibold text-stone-900">
                {guide.label}
                <span className="ml-2 font-normal text-stone-600">{guide.span}</span>
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-700">{guide.summary}</p>
            </article>
          );
        })}
      </div>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7a5b2e]">Effort</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Effort filter">
          {SPECTACLE_EFFORTS.map((effort) => (
            <button
              key={effort}
              type="button"
              aria-pressed={active.effort === effort}
              data-bot={`spectacle-effort-${effort}`}
              onClick={() => commit({ ...active, effort })}
              className={active.effort === effort ? chipOn : chipIdle}
            >
              {SPECTACLE_EFFORT_LABEL[effort]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 flex flex-wrap items-center gap-3" role="group" aria-label="Hiker count">
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-stone-300 bg-[#fffaf3] text-stone-800"
          data-bot="spectacle-hikers-less"
          aria-label="Fewer hikers"
          disabled={active.hikers <= 1}
          onClick={() => commit({ ...active, hikers: clampSpectacleHikers(scope, active.hikers - 1) })}
        >
          <Minus aria-hidden="true" size={16} />
        </button>
        <p className="min-w-24 text-center text-sm text-stone-900" data-bot="spectacle-hiker-count">
          <span className="font-serif text-3xl">{active.hikers}</span>
          <span className="mt-1 block text-[11px] uppercase tracking-[0.14em] text-stone-600">Hikers</span>
        </p>
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-stone-300 bg-[#fffaf3] text-stone-800"
          data-bot="spectacle-hikers-more"
          aria-label="More hikers"
          disabled={active.hikers >= plan.sleepCap}
          onClick={() => commit({ ...active, hikers: clampSpectacleHikers(scope, active.hikers + 1) })}
        >
          <Plus aria-hidden="true" size={16} />
        </button>
        <p className="text-sm text-stone-600">Headcount stays inside the published beds for this stay.</p>
      </div>

      <div className="mt-5 rounded-3xl border border-stone-200 bg-[#fffaf3] p-4" data-bot="spectacle-pack">
        <h3 className="font-serif text-2xl text-stone-900">Pack and light window</h3>
        <p className="mt-2 text-sm text-stone-800" data-bot="spectacle-caution">
          {plan.caution}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <p className="text-sm text-stone-900" data-bot="spectacle-bottles">
            Water bottles: {plan.waterBottles}
          </p>
          <p className="text-sm text-stone-900" data-bot="spectacle-cars">
            Carpool cars: {plan.cars}
          </p>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-stone-800" data-bot="spectacle-traction">
          {plan.traction}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-stone-800" data-bot="spectacle-layers">
          {plan.layers}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-stone-800" data-bot="spectacle-light">
          {plan.lightWindow}
        </p>
      </div>

      <section className="mt-8" aria-labelledby="spectacle-spots-title">
        <h3 id="spectacle-spots-title" className="font-serif text-2xl text-stone-900">
          Canyon spots
        </h3>
        {visible.length === 0 ? <p className="mt-3 text-sm text-stone-700">No spots match this effort.</p> : null}
        <div className="mt-3 grid gap-3">
          {visible.map((spot) => (
            <SpotCard
              key={spot.id}
              spot={spot}
              phase={active.phase}
              house={plan.house}
              saved={active.spotIds.includes(spot.id)}
              onToggle={() => commit(toggleSpectacleSpot(active, spot.id))}
            />
          ))}
        </div>
      </section>

      <section
        className="mt-8 rounded-3xl border border-stone-200 bg-[#fffaf3] p-5"
        data-bot="spectacle-launch"
        aria-labelledby="spectacle-launch-title"
      >
        <h3 id="spectacle-launch-title" className="font-serif text-2xl text-stone-900">
          {plan.launch.title}
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-stone-800">{plan.launch.intro}</p>
        <ul className="mt-3 grid gap-2">
          {plan.launch.cues.map((cue) => (
            <li key={cue} className="text-sm leading-relaxed text-stone-900">
              {cue}
            </li>
          ))}
        </ul>
      </section>

      <label className="mt-8 block" htmlFor="spectacle-group-note">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7a5b2e]">Group note</span>
        <textarea
          id="spectacle-group-note"
          data-bot="spectacle-note"
          className="mt-2 w-full resize-y rounded-2xl border border-stone-300 bg-[#fffaf3] px-4 py-3 text-sm leading-relaxed text-stone-900"
          rows={4}
          maxLength={SPECTACLE_NOTE_LIMIT}
          value={active.note}
          placeholder="A note for the group. It is cleaned before it is saved."
          onChange={(event) => commit({ ...active, note: scrubSpectacleNote(event.target.value, scope) })}
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="spectacle-copy"
          className={`${chipOn} inline-flex items-center gap-2`}
          onClick={() => void copySheet()}
        >
          <Copy aria-hidden="true" size={16} />
          Copy Scenic Sheet
        </button>
        <button
          type="button"
          data-bot="spectacle-reset"
          className={`${chipIdle} inline-flex items-center gap-2`}
          onClick={resetHouse}
        >
          <RotateCcw aria-hidden="true" size={16} />
          Reset
        </button>
      </div>
      <p className="mt-3 min-h-5 text-sm text-stone-900" data-bot="spectacle-feedback" aria-live="polite">
        {feedback}
      </p>

      <label className="mt-4 block" htmlFor="spectacle-sheet">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7a5b2e]">Scenic sheet</span>
        <textarea
          id="spectacle-sheet"
          ref={sheetRef}
          data-bot="spectacle-sheet"
          className="mt-2 w-full resize-y rounded-2xl border border-stone-300 bg-[#fffaf3] px-4 py-3 text-sm leading-relaxed text-stone-900"
          rows={12}
          readOnly
          value={sheet}
          aria-label="Scenic sheet"
        />
      </label>
    </section>
  );
}

function SpotCard({
  spot,
  phase,
  house,
  saved,
  onToggle,
}: {
  spot: SpectacleSpot;
  phase: SpectaclePhase;
  house: SpectacleHouseScope;
  saved: boolean;
  onToggle: () => void;
}) {
  const peak = spectacleIsPeak(spot, phase);
  const near = spectacleIsNear(house, spot.id);
  return (
    <article
      className="rounded-3xl border border-stone-200 bg-[#fffaf3] p-4"
      data-bot={`spectacle-spot-${spot.id}`}
      data-peak={peak ? 'true' : 'false'}
      data-effort={spot.effort}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7a5b2e]">
            {SPECTACLE_EFFORT_LABEL[spot.effort]}
            {peak ? (
              <span className="ml-2 rounded-full bg-[#f3e6cf] px-2 py-1 text-stone-800" data-bot={`spectacle-peak-${spot.id}`}>
                Peak this season
              </span>
            ) : (
              <span className="ml-2 text-stone-500">Shoulder window</span>
            )}
            {near ? (
              <span className="ml-2 text-stone-600" data-bot={`spectacle-near-${spot.id}`}>
                Close to this stay
              </span>
            ) : null}
          </p>
          <h4 className="mt-1 text-lg text-stone-900">{spot.name}</h4>
          <p className="mt-1 inline-flex items-center gap-1 text-sm text-stone-600">
            <MapPin aria-hidden="true" size={14} />
            {spot.corridor}
          </p>
        </div>
        <button
          type="button"
          aria-pressed={saved}
          data-bot={`spectacle-save-${spot.id}`}
          onClick={onToggle}
          className={saved ? chipOn : chipIdle}
        >
          {saved ? 'Saved' : 'Save spot'}
        </button>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-stone-900">{spot.summary}</p>
      <p className="mt-2 text-sm leading-relaxed text-stone-700" data-bot={`spectacle-access-${spot.id}`}>
        {spectacleAccessNote(spot, phase)}
      </p>
      <a
        className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#7a5b2e] underline-offset-4 hover:underline"
        href={spot.mapUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-bot={`spectacle-map-${spot.id}`}
      >
        Google Maps search
      </a>
    </article>
  );
}
