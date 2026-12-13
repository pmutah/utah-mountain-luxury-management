import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  GAMEDAY_HOUSE_LABEL,
  GAMEDAY_NOTE_LIMIT,
  GAMEDAY_SEASON_GUIDE,
  GAMEDAY_SEASONS,
  GAMEDAY_SHEET_TITLE,
  GAMEDAY_TRAFFIC_BODY,
  GAMEDAY_TRAFFIC_TITLE,
  GAMEDAY_VENUE_LABEL,
  GAMEDAY_VENUE_TYPES,
  buildGamedayKit,
  createGamedayDraft,
  formatGamedaySheet,
  gamedayStaging,
  gamedayStayLine,
  loadGamedayPlan,
  normalizeGamedayHouse,
  resetGamedayPlan,
  saveGamedayPlan,
  toggleGamedayVenue,
  venueSeasonNote,
  venuesForPlan,
  type GamedayDraft,
  type GamedayHouseScope,
  type GamedaySeason,
  type GamedayVenue,
  type GamedayVenueType,
} from '../lib/utah-gameday-tournaments';

/**
 * Navy ink and field turf stay readable on both the dark lodge theme and a
 * light page because the card sets its own colors. Motion stays off when the
 * guest asks for less of it.
 */
const GUIDE_CSS = `
[data-bot="utah-gameday-tournaments-guide"] {
  color: #142033;
  background:
    radial-gradient(90% 42% at 100% 0%, rgba(29, 78, 137, 0.12), transparent 48%),
    linear-gradient(180deg, #f5f8fc 0%, #e7eef6 100%);
  border: 1px solid #d5deea;
  box-shadow: 0 18px 40px rgba(20, 32, 51, 0.08);
}
[data-bot="utah-gameday-tournaments-guide"] .gd-well,
[data-bot="utah-gameday-tournaments-guide"] textarea {
  background: rgba(255, 252, 247, 0.88);
  border: 1px solid #d5deea;
  color: #142033;
}
[data-bot="utah-gameday-tournaments-guide"] .gd-notice {
  background: #e7eef8;
  border: 1px solid #c9d7ea;
  border-left: 3px solid #1d4e89;
}
[data-bot="utah-gameday-tournaments-guide"] .gd-choice {
  min-height: 44px;
  background: transparent;
  color: #3d4a5c;
  border: 1px solid #c5d0de;
}
[data-bot="utah-gameday-tournaments-guide"] .gd-choice.is-on {
  background: #1d4e89;
  color: #f4f7fb;
  border-color: #1d4e89;
}
[data-bot="utah-gameday-tournaments-guide"] button:focus-visible,
[data-bot="utah-gameday-tournaments-guide"] a:focus-visible,
[data-bot="utah-gameday-tournaments-guide"] textarea:focus-visible {
  outline: 2px solid #1d4e89;
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-gameday-tournaments-guide"] :is(a, button, textarea) {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-gameday-tournaments-guide"] *,
  [data-bot="utah-gameday-tournaments-guide"] *::before,
  [data-bot="utah-gameday-tournaments-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn = 'gd-choice is-on rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';
const chipIdle = 'gd-choice rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';

export type UtahGamedayTournamentsGuideProps = { house?: GamedayHouseScope; month?: number };

function browserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function UtahGamedayTournamentsGuide({ house = 'together', month }: UtahGamedayTournamentsGuideProps) {
  const scope = normalizeGamedayHouse(house);
  const [draft, setDraft] = React.useState<GamedayDraft>(() => createGamedayDraft({ house: scope, month }));
  const [ready, setReady] = React.useState<GamedayHouseScope | null>(null);
  const [feedback, setFeedback] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const loaded = loadGamedayPlan(browserStorage(), scope, month);
    setDraft(loaded.draft);
    setReady(scope);
  }, [scope, month]);

  React.useEffect(() => {
    if (ready !== scope || draft.house !== scope) return;
    saveGamedayPlan(browserStorage(), draft);
  }, [draft, ready, scope]);

  const active = draft.house === scope ? draft : createGamedayDraft({ house: scope, month });
  const seasonGuide = GAMEDAY_SEASON_GUIDE[active.season];
  const staging = gamedayStaging(active.house);
  const stayLine = gamedayStayLine(active.house);
  const kit = buildGamedayKit(active.house, active.groupSize, {
    earlyMorning: active.earlyMorning,
    indoorOnly: active.indoorOnly,
  });
  const venues = venuesForPlan(active.venueType, active.earlyMorning, active.indoorOnly);
  const sheet = formatGamedaySheet(active);

  function commit(next: GamedayDraft) {
    setDraft(createGamedayDraft({ ...next, house: scope, month }));
    setFeedback('');
  }

  function setSeason(season: GamedaySeason) {
    commit({ ...active, season });
  }

  function setVenueType(venueType: GamedayVenueType) {
    commit({ ...active, venueType });
  }

  async function copySheet() {
    const text = formatGamedaySheet(active);
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setFeedback('Copied the game-day and tournament logistics sheet.');
    } catch {
      node?.focus();
      node?.select();
      setFeedback('Clipboard was blocked. The logistics sheet is selected below.');
    }
  }

  function resetHouse() {
    setDraft(resetGamedayPlan(browserStorage(), scope, month));
    setReady(scope);
    setFeedback('Game-day plan reset for this house.');
  }

  return (
    <section
      data-bot="utah-gameday-tournaments-guide"
      data-house={active.house}
      data-season={active.season}
      data-venue-type={active.venueType}
      data-early={String(active.earlyMorning)}
      data-indoor={String(active.indoorOnly)}
      data-group={active.groupSize}
      data-sleep-cap={kit.sleepCap}
      data-month={month ?? ''}
      className="rounded-[28px] p-5 sm:p-7"
      aria-labelledby="utah-gameday-tournaments-title"
    >
      <style>{GUIDE_CSS}</style>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#1d4e89]">Game day</p>
      <h2 id="utah-gameday-tournaments-title" className="mt-3 font-display text-4xl text-[#142033]">
        Utah Valley and Provo Canyon youth sports
      </h2>
      <p
        className="mt-3 inline-flex rounded-full border border-[#d5deea] bg-white/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1d4e89]"
        data-bot="gameday-house-badge"
      >
        {GAMEDAY_HOUSE_LABEL[active.house]}
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#243044]">
        Tournament weekends, BYU game day, and valley sports hubs for families, visiting squads, alumni, and large
        groups at this stay. Map searches only.
      </p>

      <div className="gd-notice mt-5 rounded-2xl px-4 py-3" data-bot="gameday-traffic-notice" role="note">
        <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1d4e89]">
          <Shield className="h-4 w-4" aria-hidden="true" />
          {GAMEDAY_TRAFFIC_TITLE}
        </h3>
        <p className="mt-2 text-sm leading-relaxed">{GAMEDAY_TRAFFIC_BODY}</p>
      </div>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1d4e89]">Season</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Sports season">
          {GAMEDAY_SEASONS.map((season) => (
            <button
              key={season}
              type="button"
              aria-pressed={active.season === season}
              data-bot={`gameday-season-${season}`}
              onClick={() => setSeason(season)}
              className={active.season === season ? chipOn : chipIdle}
            >
              {GAMEDAY_SEASON_GUIDE[season].label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#243044]">
          {seasonGuide.label} ({seasonGuide.span}). {seasonGuide.summary}
        </p>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1d4e89]">Venue type</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Venue type">
          {GAMEDAY_VENUE_TYPES.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={active.venueType === kind}
              data-bot={`gameday-venue-${kind}`}
              onClick={() => setVenueType(kind)}
              className={active.venueType === kind ? chipOn : chipIdle}
            >
              {GAMEDAY_VENUE_LABEL[kind]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Logistics filters">
        <button
          type="button"
          aria-pressed={active.earlyMorning}
          data-bot="gameday-early-morning"
          className={active.earlyMorning ? chipOn : chipIdle}
          onClick={() => commit({ ...active, earlyMorning: !active.earlyMorning })}
        >
          Early-morning team logistics
        </button>
        <button
          type="button"
          aria-pressed={active.indoorOnly}
          data-bot="gameday-indoor-only"
          className={active.indoorOnly ? chipOn : chipIdle}
          onClick={() => commit({ ...active, indoorOnly: !active.indoorOnly })}
        >
          Indoor only
        </button>
      </div>

      <article className="gd-well mt-6 rounded-2xl p-4" data-bot="gameday-staging">
        <h3 className="font-display text-2xl text-[#142033]">{staging.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-[#243044]">{staging.intro}</p>
        <p className="mt-3 text-sm leading-relaxed text-[#142033]" data-bot="gameday-stay-line">
          {stayLine}
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#243044]">
          {staging.cues.map((cue) => (
            <li key={cue}>{cue}</li>
          ))}
        </ul>
      </article>

      <div className="gd-well mt-6 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1d4e89]">Group size</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="gd-choice inline-flex h-11 w-11 items-center justify-center rounded-full"
              aria-label="Fewer people"
              data-bot="gameday-group-fewer"
              disabled={active.groupSize <= 1}
              onClick={() => commit({ ...active, groupSize: active.groupSize - 1 })}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-10 text-center text-lg font-semibold tabular-nums" data-bot="gameday-group" aria-live="polite">
              {active.groupSize}
            </span>
            <button
              type="button"
              className="gd-choice inline-flex h-11 w-11 items-center justify-center rounded-full"
              aria-label="More people"
              data-bot="gameday-group-more"
              disabled={active.groupSize >= kit.sleepCap}
              onClick={() => commit({ ...active, groupSize: active.groupSize + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="mt-2 text-sm text-[#243044]">Up to {kit.sleepCap} people, the published overnight count for this stay.</p>
        <h3 className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1d4e89]">Packing checklist</h3>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#142033]" data-bot="gameday-checklist">
          {kit.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <p className="mt-6 text-sm text-[#243044]" data-bot="gameday-shortlist-count">
        {active.venueIds.length} on the shortlist.
      </p>
      {venues.length === 0 ? (
        <p className="mt-3 text-sm leading-relaxed text-[#243044]" data-bot="gameday-empty">
          No venues match this filter. Switch the venue type, or turn off early-morning or indoor-only.
        </p>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {venues.map((item) => (
            <VenueCard
              key={item.id}
              venueItem={item}
              season={active.season}
              saved={active.venueIds.includes(item.id)}
              onToggle={() => commit(toggleGamedayVenue(active, item.id))}
            />
          ))}
        </div>
      )}

      <label className="mt-6 block" htmlFor="utah-gameday-note">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1d4e89]">Squad note</span>
        <textarea
          id="utah-gameday-note"
          data-bot="gameday-note"
          className="mt-3 min-h-28 w-full rounded-2xl px-4 py-3 text-sm leading-relaxed"
          maxLength={GAMEDAY_NOTE_LIMIT}
          value={active.note}
          placeholder="A note for this tournament weekend."
          onChange={(event) => commit({ ...active, note: event.target.value })}
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="gameday-copy"
          className="gd-choice is-on inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={() => void copySheet()}
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copy logistics sheet
        </button>
        <button
          type="button"
          data-bot="gameday-reset"
          className="gd-choice inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={resetHouse}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset
        </button>
      </div>
      {feedback ? (
        <p className="mt-3 text-sm text-[#243044]" role="status" data-bot="gameday-feedback">
          {feedback}
        </p>
      ) : null}

      <label className="mt-6 block" htmlFor="utah-gameday-sheet">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1d4e89]">{GAMEDAY_SHEET_TITLE}</span>
        <textarea
          id="utah-gameday-sheet"
          ref={sheetRef}
          data-bot="gameday-sheet"
          className="mt-3 max-h-64 min-h-40 w-full overflow-auto rounded-2xl px-4 py-3 text-sm leading-relaxed"
          readOnly
          value={sheet}
        />
      </label>
    </section>
  );
}

function VenueCard({
  venueItem,
  season,
  saved,
  onToggle,
}: {
  venueItem: GamedayVenue;
  season: GamedaySeason;
  saved: boolean;
  onToggle: () => void;
}) {
  const seasonNote = venueSeasonNote(venueItem, season);
  return (
    <article className="gd-well rounded-2xl p-4" data-venue={venueItem.id} data-kind={venueItem.kind} data-indoor={String(venueItem.indoor)}>
      <h3 className="font-display text-2xl leading-tight text-[#142033]">{venueItem.name}</h3>
      <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1d4e89]">
        {venueItem.area} · {venueItem.kindLabel}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-[#243044]">{venueItem.summary}</p>
      <p className="mt-2 text-sm leading-relaxed text-[#3d4a5c]">{venueItem.note}</p>
      <p className="mt-2 text-sm leading-relaxed text-[#142033]">{seasonNote}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={saved}
          data-bot={`gameday-save-${venueItem.id}`}
          className={saved ? chipOn : chipIdle}
          onClick={onToggle}
        >
          {saved ? 'Saved' : 'Save venue'}
        </button>
        <a
          href={venueItem.mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Map search for ${venueItem.name}`}
          data-bot={`gameday-map-${venueItem.id}`}
          className="gd-choice inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
        >
          <MapPin className="h-4 w-4" aria-hidden="true" />
          Map search
        </a>
      </div>
    </article>
  );
}
