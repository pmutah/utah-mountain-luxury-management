import * as React from 'react';
import { Copy, Flame, Moon, Sparkles, Users } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  EVENING_MOODS,
  EVENING_SEASONS,
  RIVER_EVENING_WINGS,
  buildEveningPlan,
  defaultEveningSeason,
  formatEveningClock,
  type EveningMood,
  type EveningSeason,
  type RiverEveningWing,
} from '../lib/evening-rituals';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const GUIDE_CSS = `
[data-bot="evening-ritual-guide"] {
  color: var(--uml-ink);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 18%, transparent), transparent 168px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="evening-ritual-guide"] .evening-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="evening-ritual-guide"] .evening-segment[data-place="outdoor"] {
  background: var(--uml-glacier);
}
[data-bot="evening-ritual-guide"] .evening-segment[data-place="indoor"] {
  background: var(--uml-gold);
}
[data-bot="evening-ritual-guide"] .evening-lead {
  border-color: var(--uml-gold);
  box-shadow: inset 0 0 0 1px var(--uml-gold);
}
[data-bot="evening-ritual-guide"] button:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="evening-ritual-guide"] button {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="evening-ritual-guide"] button {
    transition: none !important;
  }
}
`;

const MOOD_ICON = {
  'cozy-hearth': Flame,
  'spa-recovery': Sparkles,
  'family-game-night': Users,
  'apres-ski': Moon,
} as const;

function pillStyle(on: boolean): { background: string; color: string; borderColor: string } {
  if (on) return { background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' };
  return { background: 'transparent', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' };
}

export function EveningRitualGuide({
  house,
  initialSeason,
}: {
  house: HouseId;
  initialSeason?: EveningSeason;
}) {
  const [season, setSeason] = React.useState<EveningSeason>(initialSeason ?? defaultEveningSeason());
  const [mood, setMood] = React.useState<EveningMood>('cozy-hearth');
  const [wing, setWing] = React.useState<RiverEveningWing>('whole');
  const [copyNote, setCopyNote] = React.useState('');
  const [seenHouse, setSeenHouse] = React.useState(house);
  const [seenSeason, setSeenSeason] = React.useState(initialSeason);

  if (house !== seenHouse) {
    setSeenHouse(house);
    setWing('whole');
    setCopyNote('');
  }
  if (initialSeason && initialSeason !== seenSeason) {
    setSeenSeason(initialSeason);
    setSeason(initialSeason);
  }

  const plan = React.useMemo(
    () => buildEveningPlan({ house, season, mood, wing: house === 'river' ? wing : null }),
    [house, mood, season, wing],
  );

  React.useEffect(() => {
    if (!copyNote) return;
    const id = window.setTimeout(() => setCopyNote(''), 2200);
    return () => window.clearTimeout(id);
  }, [copyNote]);

  function chooseSeason(next: EveningSeason) {
    setSeason(next);
    setCopyNote('');
  }

  function chooseMood(next: EveningMood) {
    setMood(next);
    setCopyNote('');
  }

  function chooseWing(next: RiverEveningWing) {
    setWing(next);
    setCopyNote('');
  }

  function copyCard() {
    const clipboard = navigator.clipboard;
    if (!clipboard?.writeText) {
      setCopyNote('Copy is unavailable in this browser. The evening card is open below.');
      return;
    }
    void clipboard.writeText(plan.card).then(
      () => setCopyNote('Copied'),
      () => setCopyNote('Copy failed. Select the evening card below.'),
    );
  }

  const quietLabel = formatEveningClock(plan.quietStartMinutes);

  return (
    <section
      className="rounded-3xl p-5 sm:p-7"
      data-bot="evening-ritual-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={house}
      data-season={season}
      data-mood={mood}
      data-wing={house === 'river' ? wing : 'none'}
      aria-label="Evening ritual guide"
    >
      <style>{GUIDE_CSS}</style>
      <p className="uml-kicker">Evening ritual</p>
      <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Evening at {plan.houseName}</h2>
      {plan.wingName ? (
        <p className="mt-1 text-sm text-[var(--uml-gold)]" data-bot="evening-ritual-wing-label">
          {plan.wingName}
          {plan.wingWhere ? ` · ${plan.wingWhere}` : ''}
        </p>
      ) : null}
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">{plan.seasonNote}</p>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--uml-ink)]">{plan.moodNote}</p>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Season">
        {EVENING_SEASONS.map((item) => (
          <button
            key={item.id}
            type="button"
            data-bot={`evening-season-${item.id}`}
            aria-pressed={season === item.id}
            onClick={() => chooseSeason(item.id)}
            className="rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em]"
            style={pillStyle(season === item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="Mood">
        {EVENING_MOODS.map((item) => {
          const Icon = MOOD_ICON[item.id];
          const on = mood === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-bot={`evening-mood-${item.id}`}
              aria-pressed={on}
              onClick={() => chooseMood(item.id)}
              className="rounded-2xl border p-3 text-left"
              style={pillStyle(on)}
            >
              <span className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em]">
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </span>
              <span className="mt-1 block text-sm leading-relaxed" style={{ color: on ? 'inherit' : 'var(--uml-muted)' }}>
                {item.detail}
              </span>
            </button>
          );
        })}
      </div>

      {house === 'river' ? (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="River wing">
          {RIVER_EVENING_WINGS.map((item) => (
            <button
              key={item.id}
              type="button"
              data-bot={`evening-wing-${item.id}`}
              aria-pressed={wing === item.id}
              onClick={() => chooseWing(item.id)}
              className="rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em]"
              style={pillStyle(wing === item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}

      <p
        className="evening-well mt-5 rounded-2xl px-4 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
        data-bot="evening-ritual-quiet"
      >
        {plan.quietHours} Outdoor blocks end at {quietLabel}. Indoor blocks start then.
      </p>
      <div className="mt-3 flex h-2 overflow-hidden rounded-full" data-bot="evening-ritual-timeline" aria-hidden="true">
        {plan.blocks.map((block) => (
          <span
            key={block.id}
            className="evening-segment"
            data-place={block.place}
            style={{ flex: `${block.endMinutes - block.startMinutes} 1 0` }}
          />
        ))}
      </div>

      <ol className="mt-5 grid gap-3" data-bot="evening-ritual-deck">
        {plan.blocks.map((block) => (
          <li key={block.id}>
            <article
              className={`rounded-2xl border p-4 ${block.lead ? 'evening-lead' : 'border-[var(--uml-line)]'}`}
              style={{ background: 'var(--uml-surface-2)' }}
              data-bot={`evening-block-${block.id}`}
              data-place={block.place}
              data-lead={block.lead ? 'true' : 'false'}
            >
              <p className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                <span className="uml-num text-[var(--uml-ink)]">
                  {block.startLabel} to {block.endLabel}
                </span>
                <span>{block.place === 'outdoor' ? 'Before quiet hours' : 'After quiet hours'}</span>
                {block.lead ? <span className="text-[var(--uml-gold)]">Leads the evening</span> : null}
              </p>
              <h3 className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{block.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{block.detail}</p>
              <p className="mt-3 text-xs leading-relaxed text-[var(--uml-ink)]">From the listing: {block.source}</p>
            </article>
          </li>
        ))}
      </ol>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-bot="evening-ritual-copy"
          onClick={copyCard}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs uppercase tracking-[0.14em]"
          style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)' }}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy evening card
        </button>
        <p className="text-sm text-[var(--uml-muted)]" data-bot="evening-ritual-copy-note" aria-live="polite">
          {copyNote}
        </p>
      </div>
      <pre
        className="evening-well mt-4 overflow-x-auto rounded-2xl p-4 text-sm leading-relaxed text-[var(--uml-ink)]"
        data-bot="evening-plan-card"
        style={{ whiteSpace: 'pre-wrap' }}
      >
        {plan.card}
      </pre>
    </section>
  );
}
