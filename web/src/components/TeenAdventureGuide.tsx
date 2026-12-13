import * as React from 'react';
import type { HouseId } from '../lib/market/types';
import {
  COPY_CREW_PLAN_LABEL,
  MAX_CREW_NOTE,
  MAX_CREW_VOTES,
  RESET_CREW_VOTES_LABEL,
  TEEN_SEASON_LABEL,
  TEEN_SEASONS,
  TEEN_VIBE_FILTERS,
  TEEN_VIBE_LABEL,
  buildTeenGuide,
  emptyCrewLog,
  loadCrewLog,
  resetCrewLog,
  resolveTeenHouse,
  saveCrewLog,
  seasonFromMonth,
  setCrewNote,
  teenVoteLabel,
  toggleMustDo,
  upvotePick,
  type TeenGuideModel,
  type VibeMixSegment,
} from '../lib/teen-adventure-guide';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const GUIDE_CSS = `
[data-bot="teen-adventure-guide"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 42% at 100% 0%, color-mix(in srgb, var(--uml-glacier) 28%, transparent), transparent 46%),
    linear-gradient(155deg, color-mix(in srgb, var(--uml-gold) 22%, transparent), transparent 38%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  border-radius: 28px;
  box-shadow: var(--uml-shadow);
  padding: 1.35rem 1.2rem 1.4rem;
}
[data-bot="teen-adventure-guide"] * {
  box-sizing: border-box;
}
[data-bot="teen-adventure-guide"] .teen-kicker {
  margin: 0;
  color: var(--uml-gold);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}
[data-bot="teen-adventure-guide"] .teen-title {
  margin: 0.35rem 0 0;
  color: var(--uml-ink);
  font-family: var(--font-display), Georgia, serif;
  font-size: clamp(2rem, 4vw, 3.1rem);
  font-weight: 560;
  letter-spacing: -0.03em;
  line-height: 0.95;
}
[data-bot="teen-adventure-guide"] .teen-lead,
[data-bot="teen-adventure-guide"] .teen-copy,
[data-bot="teen-adventure-guide"] .teen-safe,
[data-bot="teen-adventure-guide"] .teen-note-label,
[data-bot="teen-adventure-guide"] .teen-plan-label {
  color: var(--uml-muted);
  line-height: 1.5;
}
[data-bot="teen-adventure-guide"] .teen-lead {
  margin: 0.7rem 0 0;
  max-width: 42rem;
}
[data-bot="teen-adventure-guide"] .teen-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-top: 0.85rem;
}
[data-bot="teen-adventure-guide"] button,
[data-bot="teen-adventure-guide"] a {
  font: inherit;
}
[data-bot="teen-adventure-guide"] button {
  min-height: 44px;
  border: 1px solid var(--uml-line);
  border-radius: 999px;
  background: transparent;
  color: var(--uml-ink);
  cursor: pointer;
  padding: 0.4rem 0.9rem;
}
[data-bot="teen-adventure-guide"] button[aria-pressed="true"] {
  background: var(--uml-gold);
  border-color: var(--uml-gold);
  color: var(--uml-gold-ink);
}
[data-bot="teen-adventure-guide"] button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
[data-bot="teen-adventure-guide"] .teen-reset {
  border-color: color-mix(in srgb, var(--uml-glacier) 65%, var(--uml-line));
  color: var(--uml-glacier);
}
[data-bot="teen-adventure-guide"] .teen-banner,
[data-bot="teen-adventure-guide"] .teen-card,
[data-bot="teen-adventure-guide"] .teen-plan,
[data-bot="teen-adventure-guide"] textarea {
  border: 1px solid var(--uml-line);
  border-radius: 18px;
  background: var(--uml-surface-2);
}
[data-bot="teen-adventure-guide"] .teen-banner {
  margin-top: 1rem;
  padding: 1rem 1rem 0.95rem;
}
[data-bot="teen-adventure-guide"] .teen-banner h3,
[data-bot="teen-adventure-guide"] .teen-card h3 {
  margin: 0;
  color: var(--uml-ink);
  font-size: 1.15rem;
}
[data-bot="teen-adventure-guide"] .teen-sleep {
  margin: 0.35rem 0 0;
  color: var(--uml-gold);
  font-weight: 700;
}
[data-bot="teen-adventure-guide"] .teen-zone,
[data-bot="teen-adventure-guide"] .teen-safe,
[data-bot="teen-adventure-guide"] .teen-quiet,
[data-bot="teen-adventure-guide"] .teen-sunday {
  margin: 0.55rem 0 0;
  color: var(--uml-ink);
}
[data-bot="teen-adventure-guide"] .teen-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0.85rem 0 0;
  padding: 0;
}
[data-bot="teen-adventure-guide"] .teen-stats div {
  min-width: 7rem;
  border: 1px solid var(--uml-line);
  border-radius: 14px;
  background: var(--uml-card);
  padding: 0.45rem 0.7rem;
}
[data-bot="teen-adventure-guide"] .teen-stats dt {
  color: var(--uml-muted);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
[data-bot="teen-adventure-guide"] .teen-stats dd {
  margin: 0.15rem 0 0;
  color: var(--uml-ink);
  font-weight: 700;
}
[data-bot="teen-adventure-guide"] .teen-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 0.75rem;
  margin-top: 0.9rem;
}
[data-bot="teen-adventure-guide"] .teen-card {
  padding: 0.9rem 0.95rem 1rem;
}
[data-bot="teen-adventure-guide"] .teen-card[data-in-house="true"] {
  box-shadow: inset 3px 0 0 var(--uml-gold);
}
[data-bot="teen-adventure-guide"] .teen-card[data-in-house="false"] {
  box-shadow: inset 3px 0 0 var(--uml-glacier);
}
[data-bot="teen-adventure-guide"] .teen-badges,
[data-bot="teen-adventure-guide"] .teen-actions,
[data-bot="teen-adventure-guide"] .teen-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
[data-bot="teen-adventure-guide"] .teen-badges {
  margin-top: 0.45rem;
}
[data-bot="teen-adventure-guide"] .teen-badge {
  border: 1px solid var(--uml-line);
  border-radius: 999px;
  padding: 0.15rem 0.55rem;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
[data-bot="teen-adventure-guide"] .teen-badge-vibe {
  border-color: color-mix(in srgb, var(--uml-gold) 70%, var(--uml-line));
  color: var(--uml-gold);
}
[data-bot="teen-adventure-guide"] .teen-badge-season {
  border-color: color-mix(in srgb, var(--uml-glacier) 70%, var(--uml-line));
  color: var(--uml-glacier);
}
[data-bot="teen-adventure-guide"] .teen-blurb,
[data-bot="teen-adventure-guide"] .teen-empty {
  margin: 0.65rem 0 0;
  color: var(--uml-ink);
}
[data-bot="teen-adventure-guide"] .teen-actions {
  align-items: center;
  margin-top: 0.75rem;
}
[data-bot="teen-adventure-guide"] .teen-actions a {
  color: var(--uml-glacier);
  font-weight: 700;
}
[data-bot="teen-adventure-guide"] .teen-mix {
  margin-top: 0.9rem;
}
[data-bot="teen-adventure-guide"] .teen-mix figcaption {
  color: var(--uml-muted);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
[data-bot="teen-adventure-guide"] .teen-mix svg {
  display: block;
  width: 100%;
  height: 28px;
  margin-top: 0.4rem;
}
[data-bot="teen-adventure-guide"] .teen-legend {
  margin: 0.45rem 0 0;
  padding: 0;
  color: var(--uml-muted);
  list-style: none;
}
[data-bot="teen-adventure-guide"] .teen-legend li {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}
[data-bot="teen-adventure-guide"] .teen-swatch {
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 999px;
}
[data-bot="teen-adventure-guide"] .teen-swatch[data-tone="gold"] {
  background: var(--uml-gold);
}
[data-bot="teen-adventure-guide"] .teen-swatch[data-tone="glacier"] {
  background: var(--uml-glacier);
}
[data-bot="teen-adventure-guide"] .teen-note,
[data-bot="teen-adventure-guide"] .teen-plan {
  margin-top: 1rem;
}
[data-bot="teen-adventure-guide"] textarea {
  width: 100%;
  margin-top: 0.4rem;
  background: var(--uml-surface-input);
  color: var(--uml-ink);
  padding: 0.75rem 0.8rem;
  resize: vertical;
}
[data-bot="teen-adventure-guide"] .teen-copy-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  margin-top: 0.55rem;
}
[data-bot="teen-adventure-guide"] .teen-copy-btn {
  background: var(--uml-gold);
  border-color: var(--uml-gold);
  color: var(--uml-gold-ink);
  font-weight: 700;
}
[data-bot="teen-adventure-guide"] .teen-status {
  min-height: 1.2rem;
  margin: 0;
  color: var(--uml-glacier);
}
[data-bot="teen-adventure-guide"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="teen-adventure-guide"] button,
  [data-bot="teen-adventure-guide"] a {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="teen-adventure-guide"] *,
  [data-bot="teen-adventure-guide"] *::before,
  [data-bot="teen-adventure-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

export type TeenAdventureGuideProps = {
  house?: HouseId | 'together';
  month?: number;
};

function VibeMixChart({ segments, title }: { segments: readonly VibeMixSegment[]; title: string }) {
  const titleId = React.useId().replace(/:/g, '');
  let cursor = 0;
  const bars = segments
    .filter((segment) => segment.width > 0)
    .map((segment) => {
      const barWidth = (segment.width / 100) * 400;
      const bar = { ...segment, x: cursor, barWidth };
      cursor += barWidth;
      return bar;
    });

  return (
    <figure className="teen-mix" data-bot="teen-vibe-mix-figure">
      <figcaption>Crew vibe breakdown</figcaption>
      <svg role="img" aria-labelledby={titleId} viewBox="0 0 400 28" data-bot="teen-vibe-mix">
        <title id={titleId}>{title}</title>
        <rect width="400" height="28" rx="14" fill="var(--uml-glacier)" opacity="0.28" />
        {bars.length === 0 ? (
          <rect width="200" height="28" fill="var(--uml-gold)" />
        ) : (
          bars.map((bar) => (
            <rect
              key={bar.vibe}
              x={bar.x}
              y="0"
              width={bar.barWidth}
              height="28"
              fill={bar.tone === 'gold' ? 'var(--uml-gold)' : 'var(--uml-glacier)'}
            />
          ))
        )}
      </svg>
      <ul className="teen-legend">
        {segments.map((segment) => (
          <li key={segment.vibe}>
            <span className="teen-swatch" data-tone={segment.tone} aria-hidden="true" />
            {segment.label}: {segment.count} picks, {segment.votes} votes
          </li>
        ))}
      </ul>
    </figure>
  );
}

export function TeenAdventureGuide({ house, month }: TeenAdventureGuideProps) {
  const active = resolveTeenHouse(house);
  const [season, setSeason] = React.useState(() => seasonFromMonth(month));
  const [vibe, setVibe] = React.useState<(typeof TEEN_VIBE_FILTERS)[number]>('all');
  const [log, setLog] = React.useState(() => emptyCrewLog(active));
  const [hydratedHouse, setHydratedHouse] = React.useState<typeof active | null>(null);
  const [copied, setCopied] = React.useState(false);
  const planRef = React.useRef<HTMLTextAreaElement>(null);
  const noteId = React.useId();
  const planId = React.useId();
  const ready = hydratedHouse === active;

  React.useEffect(() => {
    setSeason(seasonFromMonth(month));
  }, [month]);

  React.useEffect(() => {
    setCopied(false);
    setLog(loadCrewLog(window.localStorage, active));
    setHydratedHouse(active);
  }, [active]);

  React.useEffect(() => {
    if (hydratedHouse !== active) return;
    saveCrewLog(window.localStorage, log);
  }, [active, hydratedHouse, log]);

  const model = React.useMemo<TeenGuideModel>(() => {
    const current = ready ? log : emptyCrewLog(active);
    return buildTeenGuide({ house: active, season, vibe, log: current });
  }, [active, season, vibe, log, ready]);

  async function onCopy() {
    const text = planRef.current?.value ?? model.plan;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        return;
      }
    } catch {
      // Clipboard blocked. Select the plan text instead.
    }
    const node = planRef.current;
    if (!node) return;
    node.focus();
    node.select();
    try {
      document.execCommand('copy');
    } catch {
      // The selection stays in the box for a manual copy.
    }
    setCopied(true);
  }

  return (
    <section
      data-bot="teen-adventure-guide"
      data-house={model.house}
      data-season={model.season}
      data-vibe={model.vibe}
      data-sleeps={model.sleeps}
      aria-label="Teen and young-adult adventure guide"
    >
      <style>{GUIDE_CSS}</style>
      <p className="teen-kicker">Utah Mountain Luxury</p>
      <h2 className="teen-title">Teen & Young-Adult Hangout</h2>
      <p className="teen-lead">
        Thrill-seeker and canyon crew planner for {model.houseLabel}. Vote the day, mark a Must-Do, and copy the plan.
        Nothing here reserves a spot.
      </p>

      <div className="teen-pills" role="group" aria-label="Season">
        {TEEN_SEASONS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot="teen-season"
            data-season={id}
            data-pressed={season === id ? 'true' : 'false'}
            aria-pressed={season === id}
            onClick={() => setSeason(id)}
          >
            {TEEN_SEASON_LABEL[id]}
          </button>
        ))}
      </div>
      <div className="teen-pills" role="group" aria-label="Crew vibe">
        {TEEN_VIBE_FILTERS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot="teen-vibe"
            data-vibe={id}
            data-pressed={vibe === id ? 'true' : 'false'}
            aria-pressed={vibe === id}
            onClick={() => setVibe(id)}
          >
            {TEEN_VIBE_LABEL[id]}
          </button>
        ))}
        <button
          type="button"
          className="teen-reset"
          data-bot="teen-reset"
          disabled={!ready}
          onClick={() => {
            setLog(resetCrewLog(window.localStorage, active));
            setCopied(false);
          }}
        >
          {RESET_CREW_VOTES_LABEL}
        </button>
      </div>

      <div className="teen-banner" data-bot="teen-banner">
        <h3>House-true teen hangout basecamp</h3>
        <p className="teen-sleep">{model.sleepLine}</p>
        <p className="teen-zone">{model.hangoutZone}</p>
        {model.safeUse ? <p className="teen-safe">{model.safeUse}</p> : null}
        <p className="teen-quiet">{model.quietReminder}</p>
        <p className="teen-sunday">{model.sundayNotice}</p>
        <p className="teen-copy">{model.confirmLine}</p>
      </div>

      <dl className="teen-stats">
        <div>
          <dt>Picks</dt>
          <dd>{model.summary.shown}</dd>
        </div>
        <div>
          <dt>Crew votes</dt>
          <dd>{model.summary.voteTotal}</dd>
        </div>
        <div>
          <dt>Must-dos</dt>
          <dd>{model.summary.mustDoCount}</dd>
        </div>
      </dl>
      {model.summary.topTitle ? <p className="teen-lead">Top vote: {model.summary.topTitle}</p> : null}

      <VibeMixChart segments={model.mix} title={model.mixTitle} />

      {model.picks.length === 0 ? (
        <p className="teen-empty" data-bot="teen-empty">
          No picks in this season and vibe. The hangout zone is still the crew base.
        </p>
      ) : (
        <div className="teen-cards">
          {model.picks.map((pick) => (
            <article
              key={pick.id}
              className="teen-card"
              data-pick={pick.id}
              data-vibe={pick.vibe}
              data-in-house={pick.inHouse ? 'true' : 'false'}
              data-votes={pick.votes}
              data-must={pick.mustDo ? 'true' : 'false'}
            >
              <h3>{pick.title}</h3>
              <p className="teen-badges">
                <span className="teen-badge teen-badge-vibe">{pick.vibeLabel}</span>
                <span className="teen-badge teen-badge-season">{pick.seasonLabel}</span>
              </p>
              <p className="teen-blurb">{pick.blurb}</p>
              <div className="teen-actions">
                <button
                  type="button"
                  data-bot="teen-vote"
                  data-pick={pick.id}
                  disabled={!ready || pick.votes >= MAX_CREW_VOTES}
                  aria-label={`Add a vote for ${pick.title}. ${teenVoteLabel(pick.votes)} of ${MAX_CREW_VOTES}.`}
                  onClick={() => setLog((current) => upvotePick(current, pick.id))}
                >
                  +1 Vote
                </button>
                <button
                  type="button"
                  data-bot="teen-must"
                  data-pick={pick.id}
                  disabled={!ready}
                  aria-pressed={pick.mustDo}
                  onClick={() => setLog((current) => toggleMustDo(current, pick.id))}
                >
                  Must-Do
                </button>
                <a href={pick.mapsUrl} target="_blank" rel="noopener noreferrer" aria-label={`Map search for ${pick.title}`}>
                  Map search
                </a>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="teen-note">
        <label className="teen-note-label" htmlFor={noteId}>
          Crew note
        </label>
        <textarea
          id={noteId}
          data-bot="teen-note"
          value={model.note}
          maxLength={MAX_CREW_NOTE}
          rows={3}
          disabled={!ready}
          onChange={(event) => setLog((current) => setCrewNote(current, event.target.value))}
        />
      </div>

      <div className="teen-plan">
        <label className="teen-plan-label" htmlFor={planId}>
          {COPY_CREW_PLAN_LABEL}
        </label>
        <textarea id={planId} ref={planRef} data-bot="teen-crew-plan" readOnly rows={8} value={model.plan} />
        <div className="teen-copy-row">
          <button type="button" className="teen-copy-btn" data-bot="teen-copy" onClick={() => void onCopy()}>
            {COPY_CREW_PLAN_LABEL}
          </button>
          <p className="teen-status" role="status" data-bot="teen-copy-status">
            {copied ? 'Crew plan copied.' : ''}
          </p>
        </div>
      </div>
    </section>
  );
}
