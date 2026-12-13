import * as React from 'react';
import { CloudRain, Compass, Copy, House, RotateCcw, Users } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  AGE_LABEL,
  AGE_LEAD,
  AGE_TIERS,
  COPY_SHEET_LABEL,
  HOUSE_LABEL,
  MODE_LABEL,
  RESET_CARD_LABEL,
  SCAVENGER_MODES,
  TEAM_NAME_LIMIT,
  WILDLIFE_RIVER_SAFETY,
  bingoCountLabel,
  buildGrid,
  commitTeamName,
  completedLineTileIds,
  formatScavengerSheet,
  houseLabel,
  loadScavenger,
  normalizeScavengerHouse,
  progressFor,
  quietHoursReminder,
  resetCard,
  saveScavenger,
  scavengerStorageKey,
  setScavengerAge,
  setScavengerMode,
  setTeamName,
  studioLead,
  toggleTile,
} from '../lib/canyon-scavenger';
import type { AgeTier, ScavengerMode, ScavengerStore } from '../lib/canyon-scavenger';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const STUDIO_CSS = `
[data-bot="canyon-scavenger-studio"] {
  color: var(--uml-ink);
  background:
    radial-gradient(120% 80% at 100% 0%, color-mix(in srgb, var(--uml-glacier) 22%, transparent), transparent 46%),
    linear-gradient(165deg, color-mix(in srgb, var(--uml-gold) 14%, transparent), transparent 220px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
:root:not([data-theme="snow"]) [data-bot="canyon-scavenger-studio"] {
  color-scheme: dark;
}
html[data-theme="snow"] [data-bot="canyon-scavenger-studio"] {
  color-scheme: light;
}
[data-bot="canyon-scavenger-studio"] .cs-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="canyon-scavenger-studio"] .cs-field,
[data-bot="canyon-scavenger-studio"] .cs-sheet {
  width: 100%;
  border: 1px solid var(--uml-line);
  background: var(--uml-surface-input);
  color: var(--uml-ink);
  border-radius: 0.9rem;
  padding: 0.7rem 0.85rem;
}
[data-bot="canyon-scavenger-studio"] .cs-pick,
[data-bot="canyon-scavenger-studio"] .cs-tile,
[data-bot="canyon-scavenger-studio"] .cs-action {
  border: 1px solid var(--uml-line);
  background: transparent;
  color: var(--uml-ink);
}
[data-bot="canyon-scavenger-studio"] .cs-pick[aria-pressed="true"] {
  background: var(--uml-gold);
  color: var(--uml-gold-ink);
  border-color: var(--uml-gold);
}
[data-bot="canyon-scavenger-studio"] .cs-tile {
  min-height: 4.75rem;
  text-align: left;
  border-radius: 0.9rem;
  padding: 0.55rem 0.5rem;
}
[data-bot="canyon-scavenger-studio"] .cs-tile[aria-pressed="true"] {
  background: color-mix(in srgb, var(--uml-gold) 18%, var(--uml-bg));
  border-color: var(--uml-gold);
}
[data-bot="canyon-scavenger-studio"] .cs-tile[data-line="yes"] {
  box-shadow: inset 0 0 0 2px var(--uml-gold);
}
[data-bot="canyon-scavenger-studio"][data-blackout="yes"] .cs-banner {
  border-color: var(--uml-gold);
  box-shadow: inset 0 0 0 1px var(--uml-gold);
}
[data-bot="canyon-scavenger-studio"] .cs-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.45rem;
}
[data-bot="canyon-scavenger-studio"] .cs-meter {
  width: 4.5rem;
  height: 4.5rem;
  flex: none;
}
[data-bot="canyon-scavenger-studio"] button:focus-visible,
[data-bot="canyon-scavenger-studio"] input:focus-visible,
[data-bot="canyon-scavenger-studio"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (max-width: 720px) {
  [data-bot="canyon-scavenger-studio"] .cs-grid {
    gap: 0.35rem;
  }
  [data-bot="canyon-scavenger-studio"] .cs-tile {
    min-height: 5.25rem;
    font-size: 0.72rem;
    line-height: 1.25;
  }
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="canyon-scavenger-studio"] button,
  [data-bot="canyon-scavenger-studio"] input,
  [data-bot="canyon-scavenger-studio"] textarea {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="canyon-scavenger-studio"] *,
  [data-bot="canyon-scavenger-studio"] *::before,
  [data-bot="canyon-scavenger-studio"] *::after {
    transition: none !important;
    animation: none !important;
  }
}
`;

const MODE_ICON: Record<ScavengerMode, typeof House> = {
  around_the_house: House,
  provo_canyon_explorer: Compass,
  rainy_snowy_indoors: CloudRain,
};

export type CanyonScavengerStudioProps = {
  house?: HouseId | 'together';
};

function browserStore(): ScavengerStore | null {
  if (typeof window === 'undefined') return null;
  try {
    const store = window.localStorage;
    store.getItem(scavengerStorageKey('river'));
    return store;
  } catch {
    return null;
  }
}

function ProgressMeter({ found, checked }: { found: number; checked: readonly boolean[] }) {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const dash = circumference * (found / 16);
  const title = `${found} of 16 clues found`;
  return (
    <svg className="cs-meter" viewBox="0 0 72 72" role="img" aria-label={title} data-bot="canyon-scavenger-meter">
      <title>{title}</title>
      <circle cx="36" cy="36" r={radius} fill="none" stroke="var(--uml-glacier)" strokeWidth="4" />
      <circle
        cx="36"
        cy="36"
        r={radius}
        fill="none"
        stroke="var(--uml-gold)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${circumference - dash}`}
        transform="rotate(-90 36 36)"
      />
      {checked.map((on, index) => {
        const column = index % 4;
        const row = Math.floor(index / 4);
        return (
          <rect
            key={`cell-${row}-${column}`}
            x={23 + column * 8}
            y={23 + row * 8}
            width="5.5"
            height="5.5"
            rx="1"
            fill={on ? 'var(--uml-gold)' : 'var(--uml-glacier)'}
            opacity={on ? 1 : 0.4}
          />
        );
      })}
    </svg>
  );
}

export function CanyonScavengerStudio({ house = 'river' }: CanyonScavengerStudioProps) {
  const scope = normalizeScavengerHouse(house);
  const teamId = React.useId();
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);
  const [copyNote, setCopyNote] = React.useState('');
  const [state, setState] = React.useState(() => loadScavenger(browserStore(), scope));
  const [seen, setSeen] = React.useState(scope);

  if (seen !== scope) {
    setSeen(scope);
    setState(loadScavenger(browserStore(), scope));
  }

  const grid = React.useMemo(
    () => buildGrid(state.house, state.mode, state.ageTier),
    [state.house, state.mode, state.ageTier],
  );
  const progress = React.useMemo(() => progressFor(state.checkedIds, grid), [state.checkedIds, grid]);
  const lineIds = React.useMemo(() => new Set(completedLineTileIds(state.checkedIds, grid)), [state.checkedIds, grid]);
  const sheet = React.useMemo(() => formatScavengerSheet(state), [state]);
  const quiet = React.useMemo(() => quietHoursReminder(state.house), [state.house]);
  const lead = React.useMemo(() => studioLead(state.house), [state.house]);
  const checkedFlags = grid.tiles.map((tile) => state.checkedIds.includes(tile.id));

  React.useEffect(() => {
    if (state.house !== scope) return;
    saveScavenger(browserStore(), state);
  }, [state, scope]);

  React.useEffect(() => {
    if (!copyNote) return;
    const id = window.setTimeout(() => setCopyNote(''), 2400);
    return () => window.clearTimeout(id);
  }, [copyNote]);

  function chooseMode(mode: ScavengerMode) {
    setState((current) => setScavengerMode(current, mode));
    setCopyNote('');
  }

  function chooseAge(age: AgeTier) {
    setState((current) => setScavengerAge(current, age));
    setCopyNote('');
  }

  async function copySheet() {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(sheet);
      setCopyNote('Copied');
    } catch {
      const node = sheetRef.current;
      if (!node) {
        setCopyNote('Clipboard was blocked. The sheet is in the box below.');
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
      setCopyNote(ok ? 'Copied' : 'Clipboard was blocked. The sheet is selected in the box.');
    }
  }

  function clearCard() {
    setState((current) => resetCard(current));
    setCopyNote('');
  }

  return (
    <section
      className="rounded-3xl p-5 sm:p-7"
      data-bot="canyon-scavenger-studio"
      data-themes="alpine-pine fresh-snow"
      data-house={state.house}
      data-mode={state.mode}
      data-age={state.ageTier}
      data-blackout={progress.blackout ? 'yes' : 'no'}
      data-bingos={progress.bingos}
      aria-label="Family scavenger hunt and bingo card"
    >
      <style>{STUDIO_CSS}</style>
      <p className="uml-kicker flex items-center gap-2">
        <Users className="h-3.5 w-3.5" aria-hidden="true" />
        Family & kids
      </p>
      <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">Family scavenger hunt</h2>
      <p className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{houseLabel(state.house)}</p>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">{lead}</p>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Scavenger mode">
        {SCAVENGER_MODES.map((mode) => {
          const Icon = MODE_ICON[mode];
          const on = state.mode === mode;
          return (
            <button
              key={mode}
              type="button"
              className="cs-pick inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm"
              aria-pressed={on}
              data-bot={`canyon-scavenger-mode-${mode}`}
              onClick={() => chooseMode(mode)}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {MODE_LABEL[mode]}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Age tier">
        {AGE_TIERS.map((age) => {
          const on = state.ageTier === age;
          return (
            <button
              key={age}
              type="button"
              className="cs-pick rounded-full px-3 py-2 text-sm"
              aria-pressed={on}
              data-bot={`canyon-scavenger-age-${age}`}
              title={AGE_LEAD[age]}
              onClick={() => chooseAge(age)}
            >
              {AGE_LABEL[age]}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">{AGE_LEAD[state.ageTier]}</p>

      <label className="mt-5 block text-sm text-[var(--uml-ink)]" htmlFor={teamId}>
        Team name
      </label>
      <input
        id={teamId}
        className="cs-field mt-2"
        data-bot="canyon-scavenger-team"
        value={state.teamName}
        maxLength={TEAM_NAME_LIMIT}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => {
          const next = event.target.value;
          setState((current) => setTeamName(current, next));
        }}
        onBlur={() => setState((current) => commitTeamName(current))}
      />

      <div className="cs-banner cs-well mt-5 flex items-center gap-4 rounded-2xl px-4 py-3" data-bot="canyon-scavenger-progress">
        <ProgressMeter found={progress.found} checked={checkedFlags} />
        <div>
          <p className="font-display text-2xl text-[var(--uml-ink)]">
            {progress.found} of 16
            <span className="text-[var(--uml-muted)]"> · </span>
            {bingoCountLabel(progress.bingos)}
          </p>
          <p className="mt-1 text-sm text-[var(--uml-muted)]">{HOUSE_LABEL[state.house]}</p>
          {progress.blackout ? (
            <p className="mt-1 text-sm text-[var(--uml-ink)]" data-bot="canyon-scavenger-blackout">
              Blackout. Every clue on this card is found.
            </p>
          ) : (
            <p className="mt-1 text-sm text-[var(--uml-muted)]">Mark a full row, column, or diagonal.</p>
          )}
        </div>
      </div>

      <div className="cs-grid mt-5" role="group" aria-label="Bingo card" data-bot="canyon-scavenger-grid">
        {grid.tiles.map((tile, index) => {
          const on = state.checkedIds.includes(tile.id);
          const onLine = lineIds.has(tile.id);
          return (
            <button
              key={tile.id}
              type="button"
              className="cs-tile"
              aria-pressed={on}
              aria-label={`${on ? 'Found' : 'Not found'}: ${tile.clue}`}
              data-bot="canyon-scavenger-tile"
              data-tile={tile.id}
              data-house={tile.house}
              data-outdoor={tile.outdoor ? 'yes' : 'no'}
              data-line={onLine ? 'yes' : 'no'}
              onClick={() => {
                setState((current) => toggleTile(current, tile.id));
                setCopyNote('');
              }}
            >
              <span className="block text-[10px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">
                {index + 1}
                {tile.outdoor ? ' · Outdoor' : ' · Indoors'}
              </span>
              <span className="mt-1 block leading-snug">{tile.clue}</span>
            </button>
          );
        })}
      </div>

      <footer className="cs-well mt-5 rounded-2xl px-4 py-3" data-bot="canyon-scavenger-safety">
        <p className="text-sm leading-relaxed text-[var(--uml-ink)]">{quiet}</p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{WILDLIFE_RIVER_SAFETY}</p>
      </footer>

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className="cs-action inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm" data-bot="canyon-scavenger-copy" onClick={() => void copySheet()}>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          {COPY_SHEET_LABEL}
        </button>
        <button type="button" className="cs-action inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm" data-bot="canyon-scavenger-reset" onClick={clearCard}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {RESET_CARD_LABEL}
        </button>
      </div>
      <p className="mt-2 min-h-5 text-sm text-[var(--uml-muted)]" role="status" aria-live="polite">
        {copyNote}
      </p>
      <label className="mt-2 block text-sm text-[var(--uml-ink)]" htmlFor={`${teamId}-sheet`}>
        Family Scavenger Hunt & Bingo Sheet
      </label>
      <textarea
        id={`${teamId}-sheet`}
        ref={sheetRef}
        className="cs-sheet mt-2"
        data-bot="canyon-scavenger-sheet"
        readOnly
        rows={20}
        value={sheet}
        aria-label="Family Scavenger Hunt & Bingo Sheet"
      />
    </section>
  );
}
