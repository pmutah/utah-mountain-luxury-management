import { useMemo, useState } from 'react';
import type { HouseId } from '../lib/market/types';
import {
  DRIVE_HONESTY,
  SKI_DAYS_DEFAULT,
  SKI_DAYS_MAX,
  SKI_DAYS_MIN,
  SKIER_PROFILES,
  clampSkiDays,
  planSkiWeek,
  type SkierProfile,
} from '../lib/ski-concierge';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Drive times stay planning figures. The controls never ask for a card.
 */
const STUDIO_CSS = `
[data-bot="ski-trip-concierge"] {
  color: var(--uml-ink);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
html[data-theme="snow"] [data-bot="ski-trip-concierge"] {
  background:
    linear-gradient(180deg, var(--uml-bg-glow), transparent 168px),
    var(--uml-card);
}
:root:not([data-theme="snow"]) [data-bot="ski-trip-concierge"] {
  background:
    linear-gradient(180deg, var(--uml-bg-glow), transparent 168px),
    var(--uml-card);
}
[data-bot="ski-trip-concierge"] button {
  transition: background-color 160ms ease, color 160ms ease;
}
[data-bot="ski-trip-concierge"] button:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="ski-trip-concierge"] button {
    transition: none;
  }
}
`;

export function SkiTripConcierge({ house }: { house: HouseId }) {
  const [profile, setProfile] = useState<SkierProfile>('families_beginners');
  const [days, setDays] = useState(SKI_DAYS_DEFAULT);
  const [status, setStatus] = useState<string | null>(null);
  const plan = useMemo(() => planSkiWeek({ house, profile, days }), [house, profile, days]);
  const active = SKIER_PROFILES.find((item) => item.id === profile) ?? SKIER_PROFILES[0];

  function chooseProfile(next: SkierProfile) {
    setStatus(null);
    setProfile(next);
  }

  function changeDays(next: number) {
    setStatus(null);
    setDays(clampSkiDays(next));
  }

  async function copySchedule() {
    if (plan.violations.length > 0) {
      setStatus('This schedule is held back because it failed the copy check.');
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(plan.briefing);
      setStatus('Copied the crew schedule.');
    } catch {
      setStatus('Copy did not run. Select the crew schedule below and copy it from there.');
    }
  }

  return (
    <section
      id="ski-trip-concierge"
      data-bot="ski-trip-concierge"
      data-house={house}
      data-profile={profile}
      data-days={plan.days}
      data-closest={plan.closestResortId}
      data-themes="alpine-pine fresh-snow"
      className="rounded-[28px] p-5 sm:p-7"
      aria-labelledby="ski-trip-title"
    >
      <style>{STUDIO_CSS}</style>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">Wasatch ski week</p>
      <h2 id="ski-trip-title" className="mt-2 text-2xl text-[var(--uml-ink)]">
        Ski-week planner
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="ski-honesty">
        {DRIVE_HONESTY}
      </p>
      <p className="mt-3 text-sm text-[var(--uml-ink)]">
        {plan.houseName}. {plan.profileLabel}. {plan.days} days on snow.
      </p>

      <div className="mt-5" role="radiogroup" aria-label="Skill level" data-bot="ski-profiles">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">Skill level</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {SKIER_PROFILES.map((item) => {
            const on = profile === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={on}
                data-bot="ski-profile"
                data-profile={item.id}
                className={`min-h-[44px] rounded-full px-4 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)] ${
                  on ? 'bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : 'border border-[var(--uml-line)] text-[var(--uml-muted)]'
                }`}
                onClick={() => chooseProfile(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="ski-profile-detail">
          {active.detail}
        </p>
      </div>

      <div className="mt-5" data-bot="ski-days-control" aria-label="Days on snow">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">Days on snow</p>
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            data-bot="ski-days-dec"
            className="min-h-[44px] min-w-[44px] rounded-full border border-[var(--uml-line)] px-3 text-sm text-[var(--uml-ink)] disabled:opacity-40"
            aria-label="Fewer days on snow"
            disabled={plan.days <= SKI_DAYS_MIN}
            onClick={() => changeDays(plan.days - 1)}
          >
            −
          </button>
          <span className="min-w-8 text-center text-lg text-[var(--uml-ink)]" data-bot="ski-days">
            {plan.days}
          </span>
          <button
            type="button"
            data-bot="ski-days-inc"
            className="min-h-[44px] min-w-[44px] rounded-full border border-[var(--uml-line)] px-3 text-sm text-[var(--uml-ink)] disabled:opacity-40"
            aria-label="More days on snow"
            disabled={plan.days >= SKI_DAYS_MAX}
            onClick={() => changeDays(plan.days + 1)}
          >
            +
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-3" data-bot="ski-resort-comparison">
        <h3 className="text-lg text-[var(--uml-ink)]">Resort comparison</h3>
        {plan.resorts.map((row) => (
          <article
            key={row.id}
            data-bot="ski-resort-row"
            data-resort={row.id}
            data-rank={row.rank}
            data-closest={row.id === plan.closestResortId ? 'true' : 'false'}
            data-selected={row.selected ? 'true' : 'false'}
            className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
              {row.rank}. {row.drive.headline}
              {row.id === plan.closestResortId ? ' · Closest planning drive' : ''}
              {row.selected ? ' · On this week' : ''}
            </p>
            <h4 className="mt-1 text-base text-[var(--uml-ink)]">{row.name}</h4>
            <p className="mt-1 text-sm text-[var(--uml-muted)]">{row.corridor}</p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="ski-drive">
              {row.drive.label}
            </p>
            {row.drive.alsoPublished.length > 0 ? (
              <ul className="mt-2 grid gap-1 text-sm text-[var(--uml-muted)]">
                {row.drive.alsoPublished.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : null}
            <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{row.guide}</p>
            <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="ski-fit">
              {row.fit}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-6 grid gap-3">
        <h3 className="text-lg text-[var(--uml-ink)]">Days on snow</h3>
        {plan.daysOnSnow.map((day) => (
          <article
            key={day.day}
            data-bot="ski-day"
            data-day={day.day}
            data-resort={day.resortId}
            className="rounded-3xl border border-[var(--uml-line)] p-4"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
              Day {day.day} of {plan.days}
            </p>
            <h4 className="mt-1 text-base text-[var(--uml-ink)]">{day.resortName}</h4>
            <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{day.why}</p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{day.morning}</p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{day.driveLabel}</p>
            <p className="mt-2 text-sm text-[var(--uml-ink)]">{day.afternoon}</p>
          </article>
        ))}
      </div>

      <article className="mt-6 rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4" data-bot="ski-apres">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">Après-ski</p>
        <h3 className="mt-1 text-lg text-[var(--uml-ink)]">{plan.apres.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{plan.apres.intro}</p>
        <ul className="mt-3 grid gap-2 text-sm leading-relaxed text-[var(--uml-ink)]">
          {plan.apres.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ul>
      </article>

      <ul className="mt-4 grid gap-2 text-sm leading-relaxed text-[var(--uml-muted)]">
        {plan.seasonNotes.map((note) => (
          <li key={note} data-bot="ski-season-note">
            {note}
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="ski-copy-briefing"
          className="min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-sm font-medium text-[var(--uml-gold-ink)]"
          onClick={() => void copySchedule()}
        >
          Copy crew schedule
        </button>
      </div>
      {status ? (
        <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="ski-copy-status" role="status">
          {status}
        </p>
      ) : null}
      <pre
        data-bot="ski-briefing"
        className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] p-4 font-sans text-sm leading-relaxed text-[var(--uml-ink)]"
      >
        {plan.briefing}
      </pre>
    </section>
  );
}
