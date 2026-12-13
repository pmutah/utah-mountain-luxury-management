import * as React from 'react';
import { Copy, MapPin, Minus, Plus, RotateCcw, Shield } from 'lucide-react';
import {
  COURT_LAUNCH,
  COURT_SEASON_GUIDE,
  COURT_SEASONS,
  COURT_SPORT_LABEL,
  COURT_SPORT_NOTE,
  COURT_SPORTS,
  COURTS_ETIQUETTE_NOTICE,
  COURTS_HOUSE_LABEL,
  COURTS_NOTE_LIMIT,
  COURTS_SHEET_TITLE,
  buildCourtKit,
  courtClosed,
  courtsStayLine,
  createCourtsDraft,
  doublesPlan,
  formatCourtsSheet,
  loadCourtsPlan,
  normalizeCourtsHouse,
  resetCourtsPlan,
  saveCourtsPlan,
  toggleCourtVenue,
  venueSeasonNote,
  venuesForSport,
  type CourtSeason,
  type CourtSport,
  type CourtVenue,
  type CourtsDraft,
  type CourtsHouseScope,
} from '../lib/utah-courts-discgolf';

/**
 * Court green and ball gold stay readable on both the dark lodge theme and a
 * light page because the card sets its own colors. Motion stays off when the
 * guest asks for less of it.
 */
const GUIDE_CSS = `
[data-bot="utah-courts-discgolf-guide"] {
  color: #1c2430;
  background:
    radial-gradient(90% 46% at 100% 0%, rgba(166, 132, 45, 0.16), transparent 46%),
    linear-gradient(165deg, #f8f6ef 0%, #e7f3ec 100%);
  border: 1px solid #d5e0d4;
  box-shadow: 0 18px 40px rgba(28, 36, 48, 0.08);
}
[data-bot="utah-courts-discgolf-guide"] .court-well,
[data-bot="utah-courts-discgolf-guide"] textarea {
  background: rgba(255, 252, 247, 0.88);
  border: 1px solid #d5e0d4;
  color: #1c2430;
}
[data-bot="utah-courts-discgolf-guide"] .court-notice {
  background: #e7f5ee;
  border: 1px solid #c5dfd0;
  border-left: 3px solid #0e6b45;
}
[data-bot="utah-courts-discgolf-guide"] .court-choice {
  min-height: 44px;
  background: transparent;
  color: #3d4a44;
  border: 1px solid #c5d5cb;
}
[data-bot="utah-courts-discgolf-guide"] .court-choice.is-on {
  background: #0e6b45;
  color: #f4faf6;
  border-color: #0e6b45;
}
[data-bot="utah-courts-discgolf-guide"] button:focus-visible,
[data-bot="utah-courts-discgolf-guide"] a:focus-visible,
[data-bot="utah-courts-discgolf-guide"] textarea:focus-visible {
  outline: 2px solid #0e6b45;
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-courts-discgolf-guide"] :is(a, button, textarea) {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-courts-discgolf-guide"] *,
  [data-bot="utah-courts-discgolf-guide"] *::before,
  [data-bot="utah-courts-discgolf-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn = 'court-choice is-on rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';
const chipIdle = 'court-choice rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]';

export type { CourtsHouseScope };
export type UtahCourtsDiscgolfGuideProps = { house?: CourtsHouseScope; month?: number };

function browserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function UtahCourtsDiscgolfGuide({ house = 'together', month }: UtahCourtsDiscgolfGuideProps) {
  const scope = normalizeCourtsHouse(house);
  const [draft, setDraft] = React.useState<CourtsDraft>(() => createCourtsDraft({ house: scope, month }));
  const [ready, setReady] = React.useState<CourtsHouseScope | null>(null);
  const [feedback, setFeedback] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const loaded = loadCourtsPlan(browserStorage(), scope, month);
    setDraft(loaded.draft);
    setReady(scope);
  }, [scope, month]);

  React.useEffect(() => {
    if (ready !== scope || draft.house !== scope) return;
    saveCourtsPlan(browserStorage(), draft);
  }, [draft, ready, scope]);

  const active = draft.house === scope ? draft : createCourtsDraft({ house: scope, month });
  const seasonGuide = COURT_SEASON_GUIDE[active.season];
  const launch = COURT_LAUNCH[active.house];
  const stayLine = courtsStayLine(active.house);
  const kit = buildCourtKit(active.house, active.players, active.sport, active.season);
  const rotation = doublesPlan(active.house, active.players, active.sport);
  const venues = venuesForSport(active.sport, active.weatherProof);
  const sheet = formatCourtsSheet(active);

  function commit(next: CourtsDraft) {
    setDraft(createCourtsDraft({ ...next, house: scope, month }));
    setFeedback('');
  }

  function setSeason(season: CourtSeason) {
    commit({ ...active, season });
  }

  function setSport(sport: CourtSport) {
    commit({ ...active, sport });
  }

  async function copySheet() {
    const text = formatCourtsSheet(active);
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setFeedback('Copied the pickleball, courts, and disc golf sheet.');
    } catch {
      node?.focus();
      node?.select();
      setFeedback('Clipboard was blocked. The sheet is selected below.');
    }
  }

  function resetHouse() {
    setDraft(resetCourtsPlan(browserStorage(), scope, month));
    setReady(scope);
    setFeedback('Court and disc-golf plan reset for this house.');
  }

  return (
    <section
      data-bot="utah-courts-discgolf-guide"
      data-house={active.house}
      data-season={active.season}
      data-sport={active.sport}
      data-weather-proof={active.weatherProof ? 'yes' : 'no'}
      data-players={active.players}
      data-sleep-cap={kit.sleepCap}
      data-month={month ?? ''}
      className="rounded-[28px] p-5 sm:p-7"
      aria-labelledby="utah-courts-discgolf-title"
    >
      <style>{GUIDE_CSS}</style>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#0e6b45]">Courts and disc golf</p>
      <h2 id="utah-courts-discgolf-title" className="mt-3 font-display text-4xl text-[#1c2430]">
        Utah Valley and Wasatch Back pickleball, tennis, and mountain disc golf
      </h2>
      <p
        className="mt-3 inline-flex rounded-full border border-[#d5e0d4] bg-white/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0e6b45]"
        data-bot="courts-house-badge"
      >
        {COURTS_HOUSE_LABEL[active.house]}
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#24362c]">
        A lively plan for a mixed-age group that wants an easy pickleball match, a tennis rally, or a scenic disc-golf
        round around Lindon, Orem, Provo, and the Wasatch Back. Map searches only. Verify live course and indoor-club
        hours, and verify operator court booking and guest rules, before you drive.
      </p>

      <div className="court-notice mt-5 rounded-2xl px-4 py-3" data-bot="courts-etiquette-notice" role="note">
        <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0e6b45]">
          <Shield className="h-4 w-4" aria-hidden="true" />
          Court etiquette, altitude sun, and seasonal play
        </h3>
        <p className="mt-2 text-sm leading-relaxed">{COURTS_ETIQUETTE_NOTICE}</p>
      </div>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0e6b45]">Season</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Court and disc season">
          {COURT_SEASONS.map((season) => (
            <button
              key={season}
              type="button"
              aria-pressed={active.season === season}
              data-bot={`courts-season-${season}`}
              onClick={() => setSeason(season)}
              className={active.season === season ? chipOn : chipIdle}
            >
              {COURT_SEASON_GUIDE[season].label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#24362c]" data-bot="courts-season-summary">
          {seasonGuide.label} ({seasonGuide.span}). {seasonGuide.summary}
        </p>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0e6b45]">Sport</legend>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Sport">
          {COURT_SPORTS.map((sport) => (
            <button
              key={sport}
              type="button"
              aria-pressed={active.sport === sport}
              data-bot={`courts-sport-${sport}`}
              onClick={() => setSport(sport)}
              className={active.sport === sport ? chipOn : chipIdle}
            >
              {COURT_SPORT_LABEL[sport]}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#24362c]">{COURT_SPORT_NOTE[active.sport]}</p>
      </fieldset>

      <div className="mt-6">
        <button
          type="button"
          aria-pressed={active.weatherProof}
          data-bot="courts-weather-proof"
          onClick={() => commit({ ...active, weatherProof: !active.weatherProof })}
          className={active.weatherProof ? chipOn : chipIdle}
        >
          {active.weatherProof ? 'Weather-proof only' : 'Indoor and outdoor'}
        </button>
      </div>

      <div className="court-well mt-6 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0e6b45]">Players</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="court-choice inline-flex h-11 w-11 items-center justify-center rounded-full"
              aria-label="Fewer players"
              data-bot="courts-players-fewer"
              disabled={active.players <= 1}
              onClick={() => commit({ ...active, players: active.players - 1 })}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-10 text-center text-lg font-semibold tabular-nums" data-bot="courts-players" aria-live="polite">
              {active.players}
            </span>
            <button
              type="button"
              className="court-choice inline-flex h-11 w-11 items-center justify-center rounded-full"
              aria-label="More players"
              data-bot="courts-players-more"
              disabled={active.players >= kit.sleepCap}
              onClick={() => commit({ ...active, players: active.players + 1 })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="mt-2 text-sm text-[#24362c]">Up to {kit.sleepCap} players, the published overnight count for this stay.</p>
        <p className="mt-3 text-sm leading-relaxed text-[#1c2430]" data-bot="courts-doubles">
          {rotation.summary}
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#1c2430]" data-bot="courts-kit">
          {kit.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      {venues.length === 0 ? (
        <p className="court-well mt-6 rounded-2xl p-4 text-sm leading-relaxed" data-bot="courts-empty">
          No weather-proof spot on this list for the sport you picked. Park courts and mountain disc golf are outdoors.
          Indoor pickleball in Orem is the weather backup. Verify operator court booking and guest rules directly.
        </p>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {venues.map((item) => (
            <VenueCard
              key={item.id}
              venueItem={item}
              season={active.season}
              saved={active.venueIds.includes(item.id)}
              onToggle={() => commit(toggleCourtVenue(active, item.id))}
            />
          ))}
        </div>
      )}

      <article className="court-well mt-6 rounded-2xl p-4" data-bot="courts-launch">
        <h3 className="font-display text-2xl text-[#1c2430]">{launch.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-[#24362c]">{launch.intro}</p>
        <p className="mt-3 text-sm leading-relaxed text-[#1c2430]" data-bot="courts-stay-line">
          {stayLine}
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#24362c]">
          {launch.cues.map((cue) => (
            <li key={cue}>{cue}</li>
          ))}
        </ul>
      </article>

      <label className="mt-6 block" htmlFor="utah-courts-note">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0e6b45]">Outing note</span>
        <textarea
          id="utah-courts-note"
          data-bot="courts-note"
          className="mt-3 min-h-28 w-full rounded-2xl px-4 py-3 text-sm leading-relaxed"
          maxLength={COURTS_NOTE_LIMIT}
          value={active.note}
          placeholder="A note for this court or disc outing."
          onChange={(event) => commit({ ...active, note: event.target.value })}
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="courts-copy"
          className="court-choice is-on inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={() => void copySheet()}
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copy courts and disc golf sheet
        </button>
        <button
          type="button"
          data-bot="courts-reset"
          className="court-choice inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
          onClick={resetHouse}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset
        </button>
      </div>
      {feedback ? (
        <p className="mt-3 text-sm text-[#24362c]" role="status" data-bot="courts-feedback">
          {feedback}
        </p>
      ) : null}

      <label className="mt-6 block" htmlFor="utah-courts-sheet">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0e6b45]">{COURTS_SHEET_TITLE}</span>
        <textarea
          id="utah-courts-sheet"
          ref={sheetRef}
          data-bot="courts-sheet"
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
  venueItem: CourtVenue;
  season: CourtSeason;
  saved: boolean;
  onToggle: () => void;
}) {
  const seasonNote = venueSeasonNote(venueItem, season);
  const closed = courtClosed(venueItem, season);
  return (
    <article
      className="court-well rounded-2xl p-4"
      data-venue={venueItem.id}
      data-weather-proof={venueItem.weatherProof ? 'yes' : 'no'}
      data-closed={closed ? 'yes' : 'no'}
    >
      <h3 className="font-display text-2xl leading-tight text-[#1c2430]">{venueItem.name}</h3>
      <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0e6b45]">
        {venueItem.sports.map((sport) => COURT_SPORT_LABEL[sport]).join(' · ')}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-[#24362c]">{venueItem.summary}</p>
      <p className="mt-2 text-sm leading-relaxed text-[#3d4a44]">{venueItem.note}</p>
      <p className="mt-2 text-sm leading-relaxed text-[#1c2430]">{seasonNote}</p>
      {closed ? (
        <p className="mt-2 text-sm font-semibold text-[#0e6b45]" data-bot="courts-closed">
          Closed for this season until a live check says otherwise.
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={saved}
          data-bot={`courts-save-${venueItem.id}`}
          className={saved ? chipOn : chipIdle}
          onClick={onToggle}
        >
          {saved ? 'On the shortlist' : 'Add to shortlist'}
        </button>
        <a
          href={venueItem.mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="court-choice inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em]"
        >
          <MapPin className="h-4 w-4" aria-hidden="true" />
          Map search
        </a>
      </div>
    </article>
  );
}
