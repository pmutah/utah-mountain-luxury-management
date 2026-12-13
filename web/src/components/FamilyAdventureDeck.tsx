import * as React from 'react';
import { Compass, Copy } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  AGE_GROUPS,
  AGE_LABEL,
  buildFamilySchedule,
  defaultFamilySeason,
  EXERTION_LABEL,
  FAMILY_SEASONS,
  formatFamilyGroupChat,
  listFamilyAdventures,
  SEASON_LABEL,
  type AgeGroup,
  type FamilySeason,
} from '../lib/family-adventures';

function pillStyle(on: boolean): { background: string; color: string; borderColor: string } {
  if (on) return { background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' };
  return { background: 'transparent', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' };
}

export function FamilyAdventureDeck({
  house,
  initialSeason,
}: {
  house: HouseId;
  initialSeason?: FamilySeason;
}) {
  const [season, setSeason] = React.useState<FamilySeason>(initialSeason ?? defaultFamilySeason());
  const [ages, setAges] = React.useState<AgeGroup[]>([...AGE_GROUPS]);
  const [copied, setCopied] = React.useState(false);

  const adventures = React.useMemo(() => listFamilyAdventures({ house, season, ages }), [house, season, ages]);
  const schedule = React.useMemo(() => buildFamilySchedule({ house, season, ages }), [house, season, ages]);
  const chat = React.useMemo(() => formatFamilyGroupChat(schedule), [schedule]);

  function toggleAge(age: AgeGroup) {
    setAges((current) => {
      const next = current.includes(age) ? current.filter((item) => item !== age) : [...current, age];
      if (next.length === 0) return current;
      return AGE_GROUPS.filter((item) => next.includes(item));
    });
    setCopied(false);
  }

  function chooseSeason(next: FamilySeason) {
    setSeason(next);
    setCopied(false);
  }

  function buildPlan() {
    document.querySelector('[data-bot="family-plan"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function copySchedule() {
    try {
      await navigator.clipboard.writeText(chat);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6"
      data-bot="family-adventure-deck"
      data-house={house}
      data-season={season}
      data-ages={ages.join(',')}
      aria-label="Family adventure deck"
    >
      <p className="uml-kicker">Multi-gen canyon days</p>
      <h2 className="font-display mt-1 text-3xl">Family adventures at {schedule.houseName}</h2>
      <p className="mt-2 max-w-2xl text-sm" style={{ color: 'var(--uml-muted)' }}>
        Pick who is coming and the season. The three days give every age a favorite outing, and the evenings stay on
        the amenities this house publishes.
      </p>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Ages coming">
        {AGE_GROUPS.map((age) => {
          const on = ages.includes(age);
          return (
            <button
              key={age}
              type="button"
              className="rounded-full border px-3 py-2 text-sm"
              style={pillStyle(on)}
              aria-pressed={on}
              data-bot={`family-age-${age}`}
              onClick={() => toggleAge(age)}
            >
              {AGE_LABEL[age]}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Season">
        {FAMILY_SEASONS.map((item) => {
          const on = item === season;
          return (
            <button
              key={item}
              type="button"
              className="rounded-full border px-3 py-2 text-sm"
              style={pillStyle(on)}
              aria-pressed={on}
              data-bot={`family-season-${item}`}
              onClick={() => chooseSeason(item)}
            >
              {SEASON_LABEL[item]}
            </button>
          );
        })}
      </div>

      <p className="mt-4 flex items-center gap-2 text-xs" style={{ color: 'var(--uml-muted)' }}>
        <Compass className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--uml-gold)' }} aria-hidden="true" />
        <span>
          {adventures.length} {adventures.length === 1 ? 'activity' : 'activities'} for {SEASON_LABEL[season].toLowerCase()}
        </span>
      </p>

      <ul className="mt-4 grid gap-3 sm:grid-cols-2" data-bot="family-activity-list">
        {adventures.map((adventure) => (
          <li
            key={adventure.id}
            className="rounded-2xl border p-4"
            style={{ borderColor: 'var(--uml-line)', background: 'color-mix(in srgb, var(--uml-surface-2) 88%, transparent)' }}
            data-bot={`family-activity-${adventure.id}`}
            data-kind={adventure.kind}
            data-exertion={adventure.exertion}
            data-drive-minutes={adventure.driveMinutes}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider"
                style={{ color: 'var(--uml-gold)', borderColor: 'var(--uml-line)' }}
              >
                {EXERTION_LABEL[adventure.exertion]}
              </span>
              <span className="uml-num text-xs" style={{ color: 'var(--uml-muted)' }}>
                {adventure.driveLabel}
              </span>
            </div>
            <h3 className="font-display mt-2 text-xl">{adventure.title}</h3>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--uml-muted)' }}>
              {adventure.summary}
            </p>
            <p className="mt-2 text-xs" style={{ color: 'var(--uml-ink)' }}>
              Good for {adventure.ages.map((age) => AGE_LABEL[age]).join(', ')}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full border px-4 py-2 text-sm font-semibold"
          style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' }}
          data-bot="family-build-plan"
          onClick={buildPlan}
        >
          Build 3-day plan
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm"
          style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)' }}
          data-bot="family-copy-schedule"
          onClick={() => void copySchedule()}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          {copied ? 'Copied' : 'Copy group chat'}
        </button>
      </div>

      <div className="mt-5 space-y-4" data-bot="family-plan">
        {schedule.days.map((day) => (
          <article
            key={day.day}
            className="rounded-2xl border p-4"
            style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-surface-2)' }}
            data-bot={`family-day-${day.day}`}
          >
            <h3 className="font-display text-2xl">{day.heading}</h3>
            <ol className="mt-3 grid gap-3 sm:grid-cols-2">
              {day.blocks.map((block) => (
                <li key={`${day.day}-${block.slot}-${block.id}`} className="text-sm leading-relaxed">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider"
                      style={{ color: 'var(--uml-gold)', borderColor: 'var(--uml-line)' }}
                    >
                      {block.slot}
                    </span>
                    <span className="uml-num text-xs" style={{ color: 'var(--uml-muted)' }}>
                      {block.driveLabel}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--uml-muted)' }}>
                      {EXERTION_LABEL[block.exertion]}
                    </span>
                  </div>
                  <p className="mt-1 font-semibold" style={{ color: 'var(--uml-ink)' }}>
                    {block.title}
                  </p>
                  <p className="mt-0.5" style={{ color: 'var(--uml-muted)' }}>
                    {block.summary}
                  </p>
                </li>
              ))}
            </ol>
          </article>
        ))}
      </div>

      <ul className="mt-4 grid gap-1 text-sm" data-bot="family-favorites">
        {schedule.ages.map((age) => (
          <li key={age}>
            <span style={{ color: 'var(--uml-gold)' }}>{AGE_LABEL[age]}</span>
            <span style={{ color: 'var(--uml-muted)' }}> · {schedule.favoriteOuting[age]}</span>
          </li>
        ))}
      </ul>

      <pre
        className="mt-4 overflow-x-auto whitespace-pre-wrap rounded-2xl border p-4 text-xs leading-relaxed"
        style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)', background: 'var(--uml-surface-input)' }}
        data-bot="family-group-chat"
      >
        {chat}
      </pre>
    </section>
  );
}
