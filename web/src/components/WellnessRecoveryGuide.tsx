import * as React from 'react';
import { BookOpen, Copy, MapPin, Mountain, Snowflake, Waves } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  WELLNESS_DISCLAIMER,
  WELLNESS_GOALS,
  WELLNESS_INTENSITIES,
  buildWellnessSession,
  type WellnessGoal,
  type WellnessIntensity,
} from '../lib/wellness-recovery';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const GUIDE_CSS = `
[data-bot="wellness-recovery-guide"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 42% at 100% 0%, var(--uml-bg-glow), transparent 52%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 16%, transparent), transparent 180px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="wellness-recovery-guide"] .wellness-well,
[data-bot="wellness-recovery-guide"] textarea {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
  color: var(--uml-ink);
}
[data-bot="wellness-recovery-guide"] .wellness-step[data-setting="outdoor"] {
  background: color-mix(in srgb, var(--uml-glacier) 16%, var(--uml-surface-2));
}
[data-bot="wellness-recovery-guide"] .wellness-step[data-setting="indoor"],
[data-bot="wellness-recovery-guide"] .wellness-step[data-setting="mixed"] {
  background: var(--uml-surface-2);
}
[data-bot="wellness-recovery-guide"] a {
  color: var(--uml-gold);
}
[data-bot="wellness-recovery-guide"] button:focus-visible,
[data-bot="wellness-recovery-guide"] a:focus-visible,
[data-bot="wellness-recovery-guide"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (min-width: 800px) {
  [data-bot="wellness-recovery-guide"] .wellness-steps {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="wellness-recovery-guide"] button {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="wellness-recovery-guide"] button {
    transition: none !important;
  }
}
`;

const GOAL_ICON = {
  altitude_arrival: Mountain,
  ski_legs: Snowflake,
  trail_river_reset: Waves,
  quiet_retreat: BookOpen,
} as const;

function pillStyle(on: boolean): { background: string; color: string; borderColor: string } {
  if (on) return { background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' };
  return { background: 'transparent', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' };
}

export function WellnessRecoveryGuide({ house = 'together' }: { house?: HouseId | 'together' }) {
  const [goal, setGoal] = React.useState<WellnessGoal>('altitude_arrival');
  const [intensity, setIntensity] = React.useState<WellnessIntensity>('gentle');
  const [copyNote, setCopyNote] = React.useState('');
  const [seenHouse, setSeenHouse] = React.useState(house);
  const planRef = React.useRef<HTMLTextAreaElement>(null);

  if (house !== seenHouse) {
    setSeenHouse(house);
    setCopyNote('');
  }

  const session = React.useMemo(() => buildWellnessSession({ house, goal, intensity }), [goal, house, intensity]);
  const heat = session.saunaHouses.length > 0 ? 'barrel' : session.hotTubHouses.length > 0 ? 'tub' : 'hearth';

  React.useEffect(() => {
    if (!copyNote) return;
    const id = window.setTimeout(() => setCopyNote(''), 2400);
    return () => window.clearTimeout(id);
  }, [copyNote]);

  function chooseGoal(next: WellnessGoal) {
    setGoal(next);
    setCopyNote('');
  }

  function chooseIntensity(next: WellnessIntensity) {
    setIntensity(next);
    setCopyNote('');
  }

  function copyPlan() {
    const text = session.planText;
    const node = planRef.current;
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      node?.focus();
      node?.select();
      setCopyNote('Select the plan in the box, then copy it.');
      return;
    }
    void clipboard.writeText(text).then(
      () => setCopyNote('Copied'),
      () => {
        node?.focus();
        node?.select();
        setCopyNote('Select the plan in the box, then copy it.');
      },
    );
  }

  return (
    <section
      className="rounded-3xl p-5 sm:p-7"
      data-bot="wellness-recovery-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={house}
      data-goal={goal}
      data-intensity={intensity}
      data-heat={heat}
      aria-labelledby="wellness-recovery-title"
    >
      <style>{GUIDE_CSS}</style>
      <p className="uml-kicker">Mountain wellness</p>
      <h2 id="wellness-recovery-title" className="mt-1 font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">
        Altitude, ski legs, and thermal recovery
      </h2>
      <p className="mt-2 text-sm text-[var(--uml-gold)]" data-bot="wellness-place">
        {session.placeLabel}
      </p>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="wellness-disclaimer">
        {WELLNESS_DISCLAIMER}
      </p>

      <div className="mt-5 grid gap-2 sm:grid-cols-2" role="group" aria-label="Recovery goal">
        {WELLNESS_GOALS.map((item) => {
          const Icon = GOAL_ICON[item.id];
          const on = goal === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-bot={`wellness-goal-${item.id}`}
              aria-pressed={on}
              onClick={() => chooseGoal(item.id)}
              className="rounded-2xl border p-3 text-left"
              style={pillStyle(on)}
            >
              <span className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em]">
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </span>
              <span className="mt-1 block text-sm leading-relaxed normal-case tracking-normal" style={{ color: on ? 'inherit' : 'var(--uml-muted)' }}>
                {item.detail}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Session intensity">
        {WELLNESS_INTENSITIES.map((item) => (
          <button
            key={item.id}
            type="button"
            data-bot={`wellness-intensity-${item.id}`}
            aria-pressed={intensity === item.id}
            onClick={() => chooseIntensity(item.id)}
            className="min-h-11 rounded-full border px-4 py-2 text-xs uppercase tracking-[0.14em]"
            style={pillStyle(intensity === item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <p className="wellness-well mt-5 rounded-2xl px-4 py-3 text-sm leading-relaxed" data-bot="wellness-thermal-truth">
        {session.thermalTruth}
      </p>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="wellness-quiet">
        {session.quietHours} Check-in is {session.checkIn}. Checkout is {session.checkOut}.
      </p>

      <ol className="wellness-steps mt-5 grid gap-3" data-bot="wellness-steps">
        {session.steps.map((step, index) => (
          <li key={step.id}>
            <article
              className="wellness-step h-full rounded-2xl border border-[var(--uml-line)] p-4"
              data-bot={`wellness-step-${step.id}`}
              data-setting={step.setting}
            >
              <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                <span className="uml-num text-[var(--uml-gold)]">0{index + 1}</span>
                <span className="ml-2">{step.minutes} min</span>
              </p>
              <h3 className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{step.guidance}</p>
            </article>
          </li>
        ))}
      </ol>

      <ul className="mt-5 grid gap-2" data-bot="wellness-house-care">
        {session.houseCare.map((line) => (
          <li key={line} className="text-sm leading-relaxed text-[var(--uml-ink)]">
            {line}
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a
          href={session.mapsUrl}
          target="_blank"
          rel="noreferrer"
          data-bot="wellness-maps-link"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-2 text-xs uppercase tracking-[0.14em]"
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          {session.mapsLinkLabel}
        </a>
        <p className="max-w-xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="wellness-maps-note">
          {session.mapsNote}
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-bot="wellness-recovery-copy"
          onClick={copyPlan}
          className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-xs uppercase tracking-[0.14em]"
          style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)' }}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy Wellness & Recovery Plan
        </button>
        <p className="text-sm text-[var(--uml-muted)]" data-bot="wellness-recovery-copy-note" aria-live="polite">
          {copyNote}
        </p>
      </div>
      <label className="mt-4 block text-sm text-[var(--uml-muted)]" htmlFor="wellness-recovery-plan">
        Wellness and recovery plan
        <textarea
          ref={planRef}
          id="wellness-recovery-plan"
          className="mt-2 w-full rounded-2xl p-4 text-sm leading-relaxed"
          data-bot="wellness-recovery-plan"
          readOnly
          rows={12}
          spellCheck={false}
          value={session.planText}
          aria-label="Wellness and recovery plan"
          onFocus={(event) => event.currentTarget.select()}
        />
      </label>
    </section>
  );
}
