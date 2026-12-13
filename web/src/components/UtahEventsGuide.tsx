import * as React from 'react';
import { Bookmark, Copy, MapPin } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  COPY_BUTTON_LABEL,
  EVENTS_HOUSES,
  EVENTS_HOUSE_LABEL,
  EVENTS_HONESTY,
  EVENTS_INTEREST_FILTERS,
  EVENTS_INTEREST_LABEL,
  EVENTS_SEASON_FILTERS,
  EVENTS_SEASON_LABEL,
  EVENTS_STORAGE_VERSION,
  bestFitLabel,
  eventsFor,
  eventsHouseIntro,
  formatGroupShortlist,
  loadEventBookmarks,
  resetEventBookmarks,
  saveEventBookmarks,
  toggleEventBookmark,
  type EventsHouse,
  type EventsInterestFilter,
  type EventsSeason,
  type EventsSeasonFilter,
  type EventsStorage,
} from '../lib/utah-events-guide';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const GUIDE_CSS = `
[data-bot="utah-events-guide"] {
  color: var(--uml-ink);
  background:
    linear-gradient(165deg, color-mix(in srgb, var(--uml-glacier) 18%, transparent), transparent 42%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 12%, transparent), transparent 280px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="utah-events-guide"] .utah-events-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="utah-events-guide"] button:focus-visible,
[data-bot="utah-events-guide"] a:focus-visible,
[data-bot="utah-events-guide"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-events-guide"] button,
  [data-bot="utah-events-guide"] a {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-events-guide"] *,
  [data-bot="utah-events-guide"] *::before,
  [data-bot="utah-events-guide"] *::after {
    animation: none !important;
    transition: none !important;
  }
}
`;

const chipOn =
  'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';
const chipIdle =
  'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

export type UtahEventsGuideProps = {
  house?: HouseId | 'together';
  initialSeason?: EventsSeason;
};

function browserStorage(): EventsStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function readSaved(house: EventsHouse): string[] {
  return [...loadEventBookmarks(browserStorage(), house).eventIds];
}

/**
 * Twelve-month signature events almanac for Provo Canyon, Sundance, Heber, and Utah Valley.
 * Guests save a house shortlist and copy it for the group.
 */
export function UtahEventsGuide({ house: houseProp, initialSeason }: UtahEventsGuideProps) {
  const [house, setHouse] = React.useState<EventsHouse>(houseProp ?? 'together');
  const [season, setSeason] = React.useState<EventsSeasonFilter>(initialSeason ?? 'all');
  const [interest, setInterest] = React.useState<EventsInterestFilter>('all');
  const [saved, setSaved] = React.useState<string[]>(() => readSaved(houseProp ?? 'together'));
  const [copyState, setCopyState] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setHouse(houseProp ?? 'together');
  }, [houseProp]);

  React.useEffect(() => {
    if (!initialSeason) return;
    setSeason(initialSeason);
  }, [initialSeason]);

  React.useEffect(() => {
    setSaved(readSaved(house));
    setCopyState('');
  }, [house]);

  React.useEffect(() => {
    setCopyState('');
  }, [season, interest, saved]);

  const rows = React.useMemo(() => eventsFor({ season, interest }), [season, interest]);
  const shortlist = React.useMemo(
    () => formatGroupShortlist({ house, season, interest, savedIds: saved }),
    [house, season, interest, saved],
  );

  function toggle(id: string) {
    const next = toggleEventBookmark({ v: EVENTS_STORAGE_VERSION, house, eventIds: saved }, id);
    setSaved([...next.eventIds]);
    saveEventBookmarks(browserStorage(), next);
  }

  function resetSaved() {
    const fresh = resetEventBookmarks(browserStorage(), house);
    setSaved([...fresh.eventIds]);
  }

  async function copyShortlist() {
    const text = shortlist.text;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyState('Copied. Paste the group events shortlist into a note for the house.');
    } catch {
      const node = sheetRef.current;
      if (!node) {
        setCopyState('Copy did not run. Select the shortlist below and copy it from there.');
        return;
      }
      node.focus();
      node.select();
      setCopyState('Copy did not run. The shortlist is selected so you can copy it.');
    }
  }

  return (
    <section
      id="utah-events-guide"
      data-bot="utah-events-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={house}
      data-season={season}
      data-interest={interest}
      data-saved-count={saved.length}
      className="overflow-hidden rounded-[28px] text-[var(--uml-ink)]"
      aria-labelledby="utah-events-title"
    >
      <style>{GUIDE_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">12-month signature events</p>
        <h2 id="utah-events-title" className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl">
          Utah Mountain, Sundance, Heber & Valley
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
          Provo Canyon, Sundance, Heber Valley, Midway, and Utah Valley. A month window is a habit of the season, not a date on a future calendar.
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="utah-events-honesty">
          {EVENTS_HONESTY}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-events-intro">
          {eventsHouseIntro(house)}
        </p>
      </div>

      <div className="space-y-5 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap gap-2" role="group" aria-label="House">
          {EVENTS_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              className={house === id ? chipOn : chipIdle}
              data-bot="utah-events-house"
              data-house={id}
              aria-pressed={house === id}
              onClick={() => setHouse(id)}
            >
              {EVENTS_HOUSE_LABEL[id]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Season">
          {EVENTS_SEASON_FILTERS.map((id) => (
            <button
              key={id}
              type="button"
              className={season === id ? chipOn : chipIdle}
              data-bot="utah-events-season"
              data-season={id}
              aria-pressed={season === id}
              onClick={() => setSeason(id)}
            >
              {EVENTS_SEASON_LABEL[id]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Interest">
          {EVENTS_INTEREST_FILTERS.map((id) => (
            <button
              key={id}
              type="button"
              className={interest === id ? chipOn : chipIdle}
              data-bot="utah-events-interest"
              data-interest={id}
              aria-pressed={interest === id}
              onClick={() => setInterest(id)}
            >
              {EVENTS_INTEREST_LABEL[id]}
            </button>
          ))}
        </div>

        <p className="text-sm text-[var(--uml-muted)]" data-bot="utah-events-saved-count">
          {saved.length} saved for {EVENTS_HOUSE_LABEL[house]}. The note never names a price.
        </p>

        {rows.length === 0 ? (
          <p className="utah-events-well rounded-2xl px-4 py-4 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-events-empty">
            Nothing in this season and interest is on the almanac. The venues still publish their own calendars.
          </p>
        ) : (
          <ul className="space-y-4">
            {rows.map((event) => {
              const on = saved.includes(event.id);
              const fit = bestFitLabel(event, house);
              return (
                <li
                  key={event.id}
                  className="utah-events-well rounded-[24px] px-4 py-4 sm:px-5"
                  data-bot="utah-events-card"
                  data-event={event.id}
                  data-season={event.season}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
                    {EVENTS_SEASON_LABEL[event.season]}
                  </p>
                  <h3 className="font-display mt-1 text-2xl leading-tight text-[var(--uml-ink)]">{event.title}</h3>
                  <p className="mt-2 text-sm font-medium text-[var(--uml-ink)]" data-bot="utah-events-window">
                    {event.window}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{event.detail}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-events-crowd">
                    {event.crowd}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-events-cue">
                    {event.cues[house]}
                  </p>
                  {fit ? (
                    <p className="mt-2 text-sm text-[var(--uml-gold)]" data-bot="utah-events-fit">
                      {fit}
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <a
                      href={event.mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      data-bot="utah-events-map"
                      className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[var(--uml-ink)] underline decoration-[var(--uml-gold)] underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]"
                    >
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      Map
                    </a>
                    {event.links.map((link) => (
                      <a
                        key={link.href}
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        data-bot="utah-events-link"
                        className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[var(--uml-ink)] underline decoration-[var(--uml-line)] underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]"
                      >
                        {link.label}
                      </a>
                    ))}
                    <button
                      type="button"
                      className={on ? chipOn : chipIdle}
                      data-bot="utah-events-bookmark"
                      data-event={event.id}
                      data-saved={on ? 'yes' : 'no'}
                      aria-pressed={on}
                      aria-label={
                        on
                          ? 'Remove ' + event.title + ' from the group shortlist'
                          : 'Save ' + event.title + ' to the group shortlist'
                      }
                      onClick={() => toggle(event.id)}
                    >
                      <Bookmark
                        className={on ? 'mr-2 inline h-3.5 w-3.5 fill-[var(--uml-gold-ink)]' : 'mr-2 inline h-3.5 w-3.5'}
                        aria-hidden="true"
                      />
                      {on ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="utah-events-well rounded-[24px] px-4 py-4 sm:px-5">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className={chipOn}
              data-bot="utah-events-copy"
              onClick={() => void copyShortlist()}
            >
              <Copy className="mr-2 inline h-3.5 w-3.5" aria-hidden="true" />
              {COPY_BUTTON_LABEL}
            </button>
            <button type="button" className={chipIdle} data-bot="utah-events-reset" onClick={resetSaved}>
              Reset bookmarks
            </button>
          </div>
          {copyState ? (
            <p className="mt-3 text-sm text-[var(--uml-gold)]" aria-live="polite" data-bot="utah-events-copy-state">
              {copyState}
            </p>
          ) : null}
          <label htmlFor="utah-events-shortlist" className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">
            Group note
          </label>
          <textarea
            id="utah-events-shortlist"
            ref={sheetRef}
            readOnly
            spellCheck={false}
            rows={10}
            value={shortlist.text}
            data-bot="utah-events-shortlist"
            aria-label="Group events shortlist"
            onFocus={(focusEvent) => focusEvent.currentTarget.select()}
            className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]"
          />
        </div>
      </div>
    </section>
  );
}
