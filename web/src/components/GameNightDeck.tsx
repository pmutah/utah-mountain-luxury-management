import * as React from 'react';
import type { CSSProperties } from 'react';
import { Copy, RotateCcw, Trophy } from 'lucide-react';
import {
  CHAMPION_LABEL,
  COPY_SCOREBOARD_LABEL,
  CROWDS,
  CROWD_LABEL,
  EVENT_NAME_LIMIT,
  GEAR_LABEL,
  RESET_BRACKET_LABEL,
  TEAM_NAME_LIMIT,
  bracketPathLabel,
  commitEventName,
  commitTeamName,
  formatTournamentScoreboard,
  gameNightStorageKey,
  gatheringBoundary,
  gearHonesty,
  houseLabel,
  listGroupGames,
  loadGameNight,
  normalizeGameNightHouse,
  outdoorQuietLine,
  projectBracket,
  publishedPlayZones,
  publishedTableGear,
  renameEvent,
  renameTeam,
  resetGameNight,
  resizeBracket,
  saveGameNight,
  scopeLead,
  setCrowd,
  setMatchWinner,
  type GameNightHouse,
  type GameNightStore,
  type ResolvedMatch,
} from '../lib/game-night';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const DECK_CSS = `
[data-bot="game-night-deck"] {
  color: var(--uml-ink);
  background:
    linear-gradient(165deg, color-mix(in srgb, var(--uml-glacier) 18%, transparent), transparent 42%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 12%, transparent), transparent 240px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
:root:not([data-theme="snow"]) [data-bot="game-night-deck"] {
  color-scheme: dark;
}
html[data-theme="snow"] [data-bot="game-night-deck"] {
  color-scheme: light;
}
[data-bot="game-night-deck"] .gn-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="game-night-deck"] .gn-field {
  width: 100%;
  border: 1px solid var(--uml-line);
  background: var(--uml-surface-input);
  color: var(--uml-ink);
  border-radius: 0.9rem;
  padding: 0.7rem 0.85rem;
}
[data-bot="game-night-deck"] .gn-pick[aria-pressed="true"] {
  background: var(--uml-gold);
  color: var(--uml-gold-ink);
  border-color: var(--uml-gold);
}
[data-bot="game-night-deck"] .gn-champion {
  border-color: var(--uml-gold);
  box-shadow: inset 0 0 0 1px var(--uml-gold);
}
[data-bot="game-night-deck"] button:focus-visible,
[data-bot="game-night-deck"] input:focus-visible,
[data-bot="game-night-deck"] textarea:focus-visible,
[data-bot="game-night-deck"] summary:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
[data-bot="game-night-deck"] .gn-bracket {
  display: grid;
  gap: 0.85rem;
}
@media (min-width: 900px) {
  [data-bot="game-night-deck"] .gn-bracket {
    grid-template-columns: repeat(var(--gn-rounds, 2), minmax(0, 1fr));
    align-items: start;
  }
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="game-night-deck"] button {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="game-night-deck"] button,
  [data-bot="game-night-deck"] textarea,
  [data-bot="game-night-deck"] input {
    transition: none !important;
  }
}
`;

export type GameNightDeckProps = {
  house?: GameNightHouse;
};

function browserStore(): GameNightStore | null {
  if (typeof window === 'undefined') return null;
  try {
    const store = window.localStorage;
    store.getItem(gameNightStorageKey('river'));
    return store;
  } catch {
    return null;
  }
}

function pillStyle(on: boolean): CSSProperties {
  if (on) return { background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' };
  return { background: 'transparent', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' };
}

export function GameNightDeck({ house = 'river' }: GameNightDeckProps) {
  const scope = normalizeGameNightHouse(house);
  const eventId = React.useId();
  const boardRef = React.useRef<HTMLTextAreaElement>(null);
  const [copyNote, setCopyNote] = React.useState('');
  const [state, setState] = React.useState(() => loadGameNight(browserStore(), scope));
  const [seen, setSeen] = React.useState(scope);

  if (seen !== scope) {
    setSeen(scope);
    setState(loadGameNight(browserStore(), scope));
  }

  const view = React.useMemo(() => projectBracket(state), [state]);
  const zones = React.useMemo(() => publishedPlayZones(state.house), [state.house]);
  const games = React.useMemo(() => listGroupGames(state.crowd), [state.crowd]);
  const gear = React.useMemo(() => publishedTableGear(state.house), [state.house]);
  const board = React.useMemo(() => formatTournamentScoreboard(state), [state]);
  const quiet = React.useMemo(() => outdoorQuietLine(state.house), [state.house]);
  const boundary = React.useMemo(() => gatheringBoundary(state.house), [state.house]);
  const lead = React.useMemo(() => scopeLead(state.house), [state.house]);
  const honesty = React.useMemo(() => gearHonesty(state.house), [state.house]);
  const bracketStyle = { '--gn-rounds': String(view.rounds.length) } as CSSProperties;

  React.useEffect(() => {
    if (state.house !== scope) return;
    saveGameNight(browserStore(), state);
  }, [state, scope]);

  React.useEffect(() => {
    if (!copyNote) return;
    const id = window.setTimeout(() => setCopyNote(''), 2400);
    return () => window.clearTimeout(id);
  }, [copyNote]);

  function pick(match: ResolvedMatch, teamId: string | null) {
    if (!teamId) return;
    setState((current) => setMatchWinner(current, match.id, match.winnerId === teamId ? null : teamId));
    setCopyNote('');
  }

  async function copyBoard() {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(board);
      setCopyNote('Copied');
    } catch {
      const node = boardRef.current;
      if (!node) {
        setCopyNote('Clipboard was blocked. The scoreboard is in the box below.');
        return;
      }
      node.focus();
      node.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      setCopyNote(ok ? 'Copied' : 'Clipboard was blocked. The scoreboard is selected in the box.');
    }
  }

  function resetBracket() {
    setState(resetGameNight(browserStore(), scope));
    setCopyNote('');
  }

  return (
    <section
      className="rounded-3xl p-5 sm:p-7"
      data-bot="game-night-deck"
      data-themes="alpine-pine fresh-snow"
      data-house={state.house}
      data-size={state.size}
      data-crowd={state.crowd}
      data-crowned={view.champion ? 'yes' : 'no'}
      aria-label="Game night tournament and gathering deck"
    >
      <style>{DECK_CSS}</style>
      <p className="uml-kicker flex items-center gap-2">
        <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
        Indoor gathering
      </p>
      <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">Game-night tournament</h2>
      <p className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{houseLabel(state.house)}</p>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">{lead}</p>

      <div className="gn-well mt-5 rounded-2xl px-4 py-3" data-bot="game-night-quiet">
        <p className="text-sm leading-relaxed text-[var(--uml-ink)]">{quiet}</p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{boundary}</p>
      </div>

      <ul className="mt-5 grid gap-3 sm:grid-cols-2" data-bot="game-night-zones">
        {zones.map((zone) => (
          <li
            key={zone.id}
            className="gn-well rounded-2xl px-4 py-3"
            data-bot={`game-night-zone-${zone.id}`}
            data-house={zone.house}
            data-kind={zone.kind}
            data-quiet={zone.quietOutdoor ? 'true' : 'false'}
            data-role={zone.role}
          >
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">
              {zone.houseLabel}
              {zone.kind === 'outdoor' ? ' · Outdoor' : ' · Indoor'}
            </p>
            <h3 className="mt-1 font-display text-2xl text-[var(--uml-ink)]">{zone.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{zone.detail}</p>
          </li>
        ))}
      </ul>

      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="game-night-gear">
        {honesty}
      </p>
      {gear.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2" data-bot="game-night-gear-list">
          {gear.map((item) => (
            <li
              key={item}
              className="rounded-full border px-3 py-1 text-xs"
              style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)' }}
              data-bot={`game-night-gear-${item.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
            >
              {item}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-8">
        <h3 className="font-display text-3xl text-[var(--uml-ink)]">The bracket</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">{bracketPathLabel(state.size)}</p>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Bracket size">
          {([4, 8] as const).map((size) => (
            <button
              key={size}
              type="button"
              className="rounded-full border px-3 py-2 text-sm"
              style={pillStyle(state.size === size)}
              aria-pressed={state.size === size}
              data-bot={`game-night-size-${size}`}
              onClick={() => {
                setState((current) => resizeBracket(current, size));
                setCopyNote('');
              }}
            >
              {size} teams
            </button>
          ))}
        </div>

        <label className="mt-4 block text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor={eventId}>
          Game or event
        </label>
        <input
          id={eventId}
          className="gn-field mt-2"
          data-bot="game-night-event"
          value={state.eventName}
          maxLength={EVENT_NAME_LIMIT}
          onChange={(event) => setState((current) => renameEvent(current, event.target.value))}
          onBlur={() => setState((current) => commitEventName(current))}
        />

        <div className="mt-4 grid gap-3 sm:grid-cols-2" data-bot="game-night-teams">
          {state.teams.map((team, index) => (
            <label key={team.id} className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
              Team {index + 1}
              <input
                className="gn-field mt-2 normal-case tracking-normal"
                data-bot={`game-night-team-${team.id}`}
                aria-label={`Team ${index + 1} name`}
                value={team.name}
                maxLength={TEAM_NAME_LIMIT}
                onChange={(event) => setState((current) => renameTeam(current, team.id, event.target.value))}
                onBlur={() => setState((current) => commitTeamName(current, team.id))}
              />
            </label>
          ))}
        </div>

        <div className="gn-bracket mt-5" data-bot="game-night-bracket" style={bracketStyle}>
          {view.rounds.map((round) => (
            <div key={round.id} data-bot={`game-night-round-${round.id}`}>
              <h4 className="font-display text-2xl text-[var(--uml-ink)]">{round.label}</h4>
              <div className="mt-2 grid gap-2">
                {round.matches.map((match) => (
                  <article
                    key={match.id}
                    className="gn-well rounded-2xl px-3 py-3"
                    data-bot={`game-night-match-${match.id}`}
                    data-round={match.round}
                    data-winner={match.winnerId ?? ''}
                  >
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">{match.label}</p>
                    <div className="mt-2 grid gap-2">
                      <PickButton match={match} side="home" onPick={pick} />
                      <PickButton match={match} side="away" onPick={pick} />
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div
          className="gn-champion gn-well mt-5 rounded-2xl px-4 py-4"
          data-bot="game-night-champion"
          data-team={view.champion?.teamId ?? ''}
        >
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">{CHAMPION_LABEL}</p>
          <p className="mt-1 font-display text-3xl text-[var(--uml-ink)]">
            {view.champion ? view.champion.name : 'Not yet crowned'}
          </p>
        </div>

        <button
          type="button"
          className="mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm"
          style={pillStyle(false)}
          data-bot="game-night-reset"
          onClick={resetBracket}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {RESET_BRACKET_LABEL}
        </button>
      </div>

      <div className="mt-8">
        <h3 className="font-display text-3xl text-[var(--uml-ink)]">Zero-gear and classic games</h3>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">
          These rounds work for a reunion without house equipment. Bring a deck when a card game asks for one.
        </p>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Crowd">
          {CROWDS.map((crowd) => (
            <button
              key={crowd.id}
              type="button"
              className="rounded-full border px-3 py-2 text-sm"
              style={pillStyle(state.crowd === crowd.id)}
              aria-pressed={state.crowd === crowd.id}
              data-bot={`game-night-crowd-${crowd.id}`}
              onClick={() => {
                setState((current) => setCrowd(current, crowd.id));
                setCopyNote('');
              }}
            >
              {CROWD_LABEL[crowd.id]}
            </button>
          ))}
        </div>
        <ul className="mt-4 grid gap-3" data-bot="game-night-games">
          {games.map((game) => (
            <li
              key={game.id}
              className="gn-well rounded-2xl px-4 py-3"
              data-bot={`game-night-game-${game.id}`}
              data-gear={game.gear}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="font-display text-2xl text-[var(--uml-ink)]">{game.title}</h4>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">{GEAR_LABEL[game.gear]}</p>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{game.summary}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">{game.players}</p>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-[var(--uml-ink)]">How to play</summary>
                <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{game.how}</p>
              </details>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-8">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm"
            style={pillStyle(true)}
            data-bot="game-night-copy"
            onClick={() => void copyBoard()}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            {COPY_SCOREBOARD_LABEL}
          </button>
          <p className="text-sm text-[var(--uml-muted)]" data-bot="game-night-copy-note" aria-live="polite">
            {copyNote}
          </p>
        </div>
        <textarea
          ref={boardRef}
          className="gn-field mt-3 min-h-48 font-sans text-sm leading-relaxed"
          readOnly
          value={board}
          rows={Math.min(28, Math.max(12, board.split('\n').length + 1))}
          data-bot="game-night-scoreboard"
          aria-label="Tournament bracket and scoreboard"
          onFocus={(event) => event.currentTarget.select()}
        />
      </div>
    </section>
  );
}

function PickButton({
  match,
  side,
  onPick,
}: {
  match: ResolvedMatch;
  side: 'home' | 'away';
  onPick: (match: ResolvedMatch, teamId: string | null) => void;
}) {
  const teamId = side === 'home' ? match.homeId : match.awayId;
  const name = side === 'home' ? match.homeName : match.awayName;
  const pressed = Boolean(teamId) && match.winnerId === teamId;
  return (
    <button
      type="button"
      className="gn-pick rounded-xl border px-3 py-2 text-left text-sm"
      style={pillStyle(pressed)}
      disabled={!teamId}
      aria-pressed={pressed}
      data-bot={`game-night-pick-${match.id}-${side}`}
      data-team={teamId ?? ''}
      onClick={() => onPick(match, teamId)}
    >
      {name}
    </button>
  );
}
