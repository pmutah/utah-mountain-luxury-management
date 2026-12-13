import * as React from 'react';
import { Bookmark, Copy, MapPin } from 'lucide-react';
import {
  GOLF_COPY_LABEL,
  GOLF_GUIDE_EYEBROW,
  GOLF_GUIDE_LEDE,
  GOLF_GUIDE_TITLE,
  GOLF_HONESTY,
  GOLF_HONESTY_TITLE,
  GOLF_HOUSE_LABEL,
  GOLF_MAP_LABEL,
  GOLF_NOTE_LABEL,
  GOLF_NOTE_LIMIT,
  GOLF_NOTE_PLACEHOLDER,
  GOLF_RESET_LABEL,
  GOLF_SEASON_LABEL,
  GOLF_SEASON_NOTE,
  GOLF_SEASONS,
  GOLF_SHEET_LABEL,
  GOLF_SPORT_FILTERS,
  GOLF_SPORT_LABEL,
  buildFoursomePlan,
  createGolfDraft,
  formatGolfDaySheet,
  golfHouseIntro,
  golfSleepsLine,
  golfSpotsFor,
  golfStaging,
  isGolfHouse,
  loadGolfDraft,
  resetGolfDraft,
  saveGolfDraft,
  spotSeasonNote,
  toggleGolfSpot,
  type GolfDraft,
  type GolfHouseScope,
  type GolfStorage,
} from '../lib/utah-golf-guide';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const GUIDE_CSS = `
[data-bot="utah-golf-guide"] {
  color: var(--uml-ink);
  background:
    linear-gradient(165deg, color-mix(in srgb, var(--uml-glacier) 18%, transparent), transparent 42%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 12%, transparent), transparent 280px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="utah-golf-guide"] .utah-golf-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="utah-golf-guide"] button:focus-visible,
[data-bot="utah-golf-guide"] a:focus-visible,
[data-bot="utah-golf-guide"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-golf-guide"] button,
  [data-bot="utah-golf-guide"] a {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-golf-guide"] *,
  [data-bot="utah-golf-guide"] *::before,
  [data-bot="utah-golf-guide"] *::after {
    animation: none !important;
    transition: none !important;
  }
}
`;

const chipOn =
  'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';
const chipIdle =
  'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)] disabled:cursor-not-allowed disabled:opacity-40';

export type UtahGolfGuideProps = { house?: GolfHouseScope; month?: number };

function playerLabel(players: number): string {
  return players === 1 ? '1 player' : `${players} players`;
}

function safeStorage(): GolfStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Calm tee-day planner for Heber Valley golf, Utah Valley courses, and canyon disc golf.
 * The house prop picks River, Ranch, Lindon, or River + Ranch together.
 */
export function UtahGolfGuide({ house = 'together', month }: UtahGolfGuideProps) {
  const scope: GolfHouseScope = isGolfHouse(house) ? house : 'together';
  const [draft, setDraft] = React.useState<GolfDraft>(() => createGolfDraft({ house: scope, month, players: 4 }));
  const [ready, setReady] = React.useState<GolfHouseScope | null>(null);
  const [notice, setNotice] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setDraft(loadGolfDraft(safeStorage(), scope, month));
    setReady(scope);
    setNotice('');
  }, [scope, month]);

  React.useEffect(() => {
    if (ready !== scope || draft.house !== scope) return;
    saveGolfDraft(safeStorage(), draft);
  }, [ready, draft, scope]);

  const active = draft.house === scope ? draft : createGolfDraft({ house: scope, month, players: 4 });
  const plan = buildFoursomePlan(active.house, active.players);
  const spots = golfSpotsFor(active.sport);
  const staging = golfStaging(active.house);
  const sheet = formatGolfDaySheet(active);

  function update(next: Partial<GolfDraft>) {
    setDraft(createGolfDraft({ ...active, ...next, house: scope }));
    setNotice('');
  }

  async function copySheet() {
    const text = formatGolfDaySheet(active);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('Copied the tee-day sheet.');
    } catch {
      const node = sheetRef.current;
      if (!node) {
        setNotice('Copy did not run. Select the tee-day sheet below.');
        return;
      }
      node.focus();
      node.select();
      setNotice('Copy did not run. The tee-day sheet is selected so you can copy it.');
    }
  }

  function resetSheet() {
    setDraft(resetGolfDraft(safeStorage(), scope, month));
    setNotice('Tee-day sheet reset for this house.');
  }

  return (
    <section
      id="utah-golf-guide"
      data-bot="utah-golf-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={scope}
      data-season={active.season}
      data-sport={active.sport}
      data-players={active.players}
      data-sleeps={plan.maxPlayers}
      data-split={plan.splitLabel}
      data-carts={plan.cartPairs}
      data-bottles={plan.hydrationBottles}
      className="overflow-hidden rounded-[28px] text-[var(--uml-ink)]"
      aria-labelledby="utah-golf-title"
    >
      <style>{GUIDE_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">{GOLF_GUIDE_EYEBROW}</p>
        <h2 id="utah-golf-title" className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl">
          {GOLF_GUIDE_TITLE}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">{GOLF_GUIDE_LEDE}</p>
        <p
          className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]"
          data-bot="utah-golf-house"
        >
          {GOLF_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-golf-intro">
          {golfHouseIntro(scope)}
        </p>
        <div className="utah-golf-well mt-5 rounded-[24px] border-l-4 border-[var(--uml-gold)] px-4 py-4" data-bot="utah-golf-honesty">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">{GOLF_HONESTY_TITLE}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{GOLF_HONESTY}</p>
        </div>
      </div>

      <div className="space-y-5 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Season">
          {GOLF_SEASONS.map((id) => (
            <button
              key={id}
              type="button"
              className={active.season === id ? chipOn : chipIdle}
              data-bot="utah-golf-season"
              data-season={id}
              aria-pressed={active.season === id}
              onClick={() => update({ season: id })}
            >
              {GOLF_SEASON_LABEL[id]}
            </button>
          ))}
        </div>

        <p className="utah-golf-well rounded-[24px] px-4 py-4 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-golf-season-note" data-season={active.season}>
          {GOLF_SEASON_NOTE[active.season]}
        </p>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Sport">
          {GOLF_SPORT_FILTERS.map((id) => (
            <button
              key={id}
              type="button"
              className={active.sport === id ? chipOn : chipIdle}
              data-bot="utah-golf-sport"
              data-sport={id}
              aria-pressed={active.sport === id}
              onClick={() => update({ sport: id })}
            >
              {GOLF_SPORT_LABEL[id]}
            </button>
          ))}
        </div>

        <div className="utah-golf-well rounded-[24px] px-4 py-4" data-bot="utah-golf-party">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">Players</p>
          <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="utah-golf-sleeps">
            {golfSleepsLine(scope)}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Player count">
            <button
              type="button"
              className={chipIdle}
              data-bot="utah-golf-players-fewer"
              onClick={() => update({ players: active.players - 1 })}
              disabled={plan.players <= 1}
            >
              Fewer
            </button>
            <p className="min-w-24 text-center text-sm font-semibold text-[var(--uml-ink)]" data-bot="utah-golf-player-count">
              {playerLabel(plan.players)}
            </p>
            <button
              type="button"
              className={chipIdle}
              data-bot="utah-golf-players-more"
              onClick={() => update({ players: active.players + 1 })}
              disabled={plan.players >= plan.maxPlayers}
            >
              More
            </button>
          </div>
          <p
            className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]"
            data-bot="utah-golf-split"
            data-split={plan.splitLabel}
            data-carts={plan.cartPairs}
            data-bottles={plan.hydrationBottles}
            aria-live="polite"
          >
            {playerLabel(plan.players)}. Foursome split: {plan.splitLabel}. {plan.cartLabel}. {plan.bottleLabel}.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{plan.cartNote}</p>
          <ul className="mt-3 space-y-1" data-bot="utah-golf-altitude">
            {plan.altitudeNotes.map((note) => (
              <li key={note} className="text-sm leading-relaxed text-[var(--uml-ink)]">
                {note}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-[var(--uml-muted)]" data-bot="utah-golf-saved">
          {active.spotIds.length} saved for {GOLF_HOUSE_LABEL[scope]}.
        </p>

        {spots.length === 0 ? (
          <p className="utah-golf-well rounded-[24px] px-4 py-4 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-golf-empty">
            Nothing in this filter is on the guide.
          </p>
        ) : (
          <ul className="space-y-4">
            {spots.map((item) => {
              const saved = active.spotIds.includes(item.id);
              return (
                <li
                  key={item.id}
                  className="utah-golf-well rounded-[24px] px-4 py-4 sm:px-5"
                  data-bot="utah-golf-card"
                  data-spot={item.id}
                  data-sport={item.sport}
                  data-exposure={item.exposure}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">{item.band}</p>
                  <h3 className="font-display mt-1 text-2xl leading-tight text-[var(--uml-ink)]">{item.name}</h3>
                  <p className="mt-1 text-sm text-[var(--uml-muted)]">{item.area}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{item.detail}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-golf-spot-note">
                    {spotSeasonNote(item, active.season)}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-golf-corridor">
                    {item.corridors[scope]}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot="utah-golf-map"
                      className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[var(--uml-ink)] underline decoration-[var(--uml-gold)] underline-offset-4"
                    >
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      {GOLF_MAP_LABEL}
                    </a>
                    <button
                      type="button"
                      className={saved ? chipOn : chipIdle}
                      data-bot="utah-golf-save"
                      data-spot={item.id}
                      data-saved={saved ? 'yes' : 'no'}
                      aria-pressed={saved}
                      aria-label={saved ? `Remove ${item.name} from the tee-day sheet` : `Save ${item.name} to the tee-day sheet`}
                      onClick={() => update({ spotIds: toggleGolfSpot(active.spotIds, item.id) })}
                    >
                      <Bookmark
                        className={saved ? 'mr-2 inline h-3.5 w-3.5 fill-[var(--uml-gold-ink)]' : 'mr-2 inline h-3.5 w-3.5'}
                        aria-hidden="true"
                      />
                      {saved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <section className="utah-golf-well rounded-[24px] px-4 py-4 sm:px-5" data-bot="utah-golf-staging">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">House staging</p>
          <h3 className="font-display mt-1 text-2xl leading-tight text-[var(--uml-ink)]">{staging.title}</h3>
          {staging.lines.map((line) => (
            <p key={line} className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">
              {line}
            </p>
          ))}
        </section>

        <div className="utah-golf-well rounded-[24px] px-4 py-4 sm:px-5">
          <label htmlFor="utah-golf-note" className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">
            {GOLF_NOTE_LABEL}
          </label>
          <textarea
            id="utah-golf-note"
            rows={4}
            maxLength={GOLF_NOTE_LIMIT}
            value={active.note}
            placeholder={GOLF_NOTE_PLACEHOLDER}
            data-bot="utah-golf-note"
            autoComplete="off"
            onChange={(event) => update({ note: event.target.value })}
            onBlur={() => {
              if (active.note === active.note.trim()) return;
              update({ note: active.note.trim() });
            }}
            className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className={chipOn} data-bot="utah-golf-copy" onClick={() => void copySheet()}>
              <Copy className="mr-2 inline h-3.5 w-3.5" aria-hidden="true" />
              {GOLF_COPY_LABEL}
            </button>
            <button type="button" className={chipIdle} data-bot="utah-golf-reset" onClick={resetSheet}>
              {GOLF_RESET_LABEL}
            </button>
          </div>
          {notice ? (
            <p className="mt-3 text-sm text-[var(--uml-gold)]" aria-live="polite" data-bot="utah-golf-notice">
              {notice}
            </p>
          ) : null}
          <label htmlFor="utah-golf-sheet" className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">
            {GOLF_SHEET_LABEL}
          </label>
          <textarea
            id="utah-golf-sheet"
            ref={sheetRef}
            readOnly
            spellCheck={false}
            rows={12}
            value={sheet}
            data-bot="utah-golf-sheet"
            aria-label="Tee-day sheet"
            onFocus={(focusEvent) => focusEvent.currentTarget.select()}
            className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          />
        </div>
      </div>
    </section>
  );
}
