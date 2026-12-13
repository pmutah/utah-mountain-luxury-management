import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, ExternalLink, MapPin } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  BRIEF_TITLE,
  EFFORT_DETAIL,
  EFFORT_FILTER_LABEL,
  EMPTY_OUTINGS_LINE,
  GUIDE_HEADING,
  NO_PRICE_NOTE,
  SKI_CONCIERGE_NAME,
  SPORT_FILTER_LABEL,
  TRAIL_BASECAMPS,
  TRAIL_BASECAMP_LABEL,
  TRAIL_EFFORT_FILTERS,
  TRAIL_EFFORT_LABEL,
  TRAIL_HONESTY,
  TRAIL_HOUSE_LABEL,
  TRAIL_SEASONS,
  TRAIL_SEASON_LABEL,
  TRAIL_SPORT_FILTERS,
  TRAIL_SPORT_LABEL,
  WINTER_PLAN_LINE,
  WINTER_POSTURE_LABEL,
  basecampHouses,
  cautionActive,
  closestPublishedHouse,
  defaultTrailSeason,
  formatTrailheadGearBrief,
  googleMapsSearchUrl,
  housePublishedMinutes,
  seasonalCautionOutings,
  snowClosedActive,
  snowClosedOutingList,
  snowClosedPlanLine,
  trailCorridorNotes,
  trailDirectionsUrl,
  trailDriveLines,
  visibleOutings,
  type TrailBasecamp,
  type TrailEffortFilter,
  type TrailSeason,
  type TrailSportFilter,
} from '../lib/warm-season-trails';

/**
 * Alpine Pine is :root (dark). Fresh Snow is html[data-theme="snow"] (light).
 * Both themes read the same --uml-* tokens. Motion stays off when the guest asks for less of it.
 */
const GUIDE_CSS = `
[data-bot="warm-season-trails-guide"] {
  color: var(--uml-ink);
  background:
    radial-gradient(80% 50% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
html[data-theme="snow"] [data-bot="warm-season-trails-guide"] {
  color: var(--uml-ink);
  background:
    radial-gradient(80% 50% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
}
:root:not([data-theme="snow"]) [data-bot="warm-season-trails-guide"] {
  color: var(--uml-ink);
  background:
    radial-gradient(80% 50% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
}
[data-bot="warm-season-trails-guide"] .warm-trail-well {
  background: var(--uml-surface-2);
  border: 1px solid var(--uml-line);
}
[data-bot="warm-season-trails-guide"] a:focus-visible,
[data-bot="warm-season-trails-guide"] button:focus-visible,
[data-bot="warm-season-trails-guide"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="warm-season-trails-guide"] article {
    transition: border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="warm-season-trails-guide"] a,
  [data-bot="warm-season-trails-guide"] button,
  [data-bot="warm-season-trails-guide"] article {
    transition: none;
    animation: none;
  }
}
`;

function chipClass(active: boolean): string {
  return active
    ? 'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]'
    : 'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';
}

/**
 * Editorial Wasatch Back trails, bikes, Deer Creek paddle, and golf.
 * Winter flags snow-closed plans and points to the paved parkway or the ski concierge.
 */
export function WarmSeasonTrailsGuide({
  house,
  initialSeason,
}: {
  house?: HouseId | 'together';
  initialSeason?: 'spring' | 'summer' | 'fall' | 'winter';
}) {
  const [season, setSeason] = useState<TrailSeason>(initialSeason ?? defaultTrailSeason());
  const [sport, setSport] = useState<TrailSportFilter>('all');
  const [effort, setEffort] = useState<TrailEffortFilter>('all');
  const [basecamp, setBasecamp] = useState<TrailBasecamp>(house ?? 'together');
  const [copyState, setCopyState] = useState<string | null>(null);
  const briefRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setBasecamp(house ?? 'together');
    setCopyState(null);
  }, [house]);

  useEffect(() => {
    if (!initialSeason) return;
    setSeason(initialSeason);
    setCopyState(null);
  }, [initialSeason]);

  useEffect(() => {
    setCopyState(null);
  }, [season, sport, effort, basecamp]);

  const rows = useMemo(
    () => visibleOutings({ house: basecamp, season, sport, effort }),
    [basecamp, season, sport, effort],
  );
  const closed = useMemo(() => snowClosedOutingList(season, rows), [season, rows]);
  const cautions = useMemo(() => seasonalCautionOutings(season, rows), [season, rows]);
  const brief = useMemo(
    () => formatTrailheadGearBrief({ house: basecamp, season, sport, effort }),
    [basecamp, season, sport, effort],
  );
  const houses = basecampHouses(basecamp);

  async function copyBrief() {
    const text = briefRef.current?.value ?? brief;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyState('Copied. Paste the Trailhead & Gear Brief into a note for the group.');
    } catch {
      briefRef.current?.focus();
      briefRef.current?.select();
      setCopyState('Copy did not run. The Trailhead & Gear Brief is selected in the box.');
    }
  }

  return (
    <section
      id="warm-season-trails-guide"
      data-bot="warm-season-trails-guide"
      data-house={house ?? 'unset'}
      data-basecamp={basecamp}
      data-season={season}
      data-sport={sport}
      data-effort={effort}
      data-winter={season === 'winter' ? 'on' : 'off'}
      data-snow-closed={closed.length > 0 ? 'on' : 'off'}
      data-themes="alpine-pine fresh-snow"
      className="overflow-hidden rounded-[28px] text-[var(--uml-ink)]"
      aria-labelledby="warm-season-trails-title"
    >
      <style>{GUIDE_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">
          Warm-season guide
        </p>
        <h2
          id="warm-season-trails-title"
          className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl"
        >
          {GUIDE_HEADING}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
          Hiking, biking, Deer Creek paddle, and public golf from the River House, the Ranch House, and
          the Lindon House. Published canyon-map minutes stay on the drive lines. Every other approach is
          an approximate planning estimate.
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="warm-season-trails-honesty">
          {TRAIL_HONESTY}
        </p>
        <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="warm-season-trails-prices">
          {NO_PRICE_NOTE}
        </p>
      </div>

      <div className="space-y-6 px-5 py-6 sm:px-8">
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Season">
          {TRAIL_SEASONS.map((id) => {
            const active = season === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                data-bot="warm-season-trails-season"
                data-season={id}
                className={chipClass(active)}
                onClick={() => setSeason(id)}
              >
                {TRAIL_SEASON_LABEL[id]}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Sport">
          {TRAIL_SPORT_FILTERS.map((id) => {
            const active = sport === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                data-bot="warm-season-trails-sport"
                data-sport={id}
                className={chipClass(active)}
                onClick={() => setSport(id)}
              >
                {SPORT_FILTER_LABEL[id]}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Effort">
          {TRAIL_EFFORT_FILTERS.map((id) => {
            const active = effort === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                data-bot="warm-season-trails-effort"
                data-effort={id}
                className={chipClass(active)}
                onClick={() => setEffort(id)}
              >
                {EFFORT_FILTER_LABEL[id]}
              </button>
            );
          })}
        </div>
        <p className="text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="warm-season-trails-effort-detail">
          {EFFORT_DETAIL[effort]}
        </p>

        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="House">
          {TRAIL_BASECAMPS.map((id) => {
            const active = basecamp === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                data-bot="warm-season-trails-house"
                data-house={id}
                className={chipClass(active)}
                onClick={() => setBasecamp(id)}
              >
                {TRAIL_BASECAMP_LABEL[id]}
              </button>
            );
          })}
        </div>

        <div
          data-bot="warm-season-trails-winter"
          data-active={season === 'winter' ? 'on' : 'off'}
          className="warm-trail-well rounded-2xl px-4 py-4"
        >
          {season === 'winter' ? (
            <p className="text-sm leading-relaxed text-[var(--uml-ink)]">{WINTER_PLAN_LINE}</p>
          ) : (
            <p className="text-sm leading-relaxed text-[var(--uml-muted)]">
              Winter is the season that flags snow-closed trails, lift-served biking, and the Alpine Loop,
              then points guests to a paved lower-canyon walk and the {SKI_CONCIERGE_NAME}.
            </p>
          )}
        </div>

        <div data-bot="warm-season-trails-snow-list" data-count={closed.length} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-4">
          {closed.length > 0 ? (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
                Snow-closed plan for {TRAIL_SEASON_LABEL[season]}
              </p>
              <ul className="mt-3 space-y-3">
                {closed.map((row) => (
                  <li key={row.id} data-bot="warm-season-trails-snow-flag" data-outing={row.id}>
                    <p className="font-display text-xl text-[var(--uml-ink)]">{row.name}</p>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{snowClosedPlanLine(season)}</p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm leading-relaxed text-[var(--uml-muted)]">Snow-closed this season: none.</p>
          )}
        </div>

        <div
          data-bot="warm-season-trails-season-caution"
          data-active={cautions.length > 0 ? 'on' : 'off'}
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-4"
        >
          {cautions.length > 0 ? (
            <>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
                Seasonal caution for {TRAIL_SEASON_LABEL[season]}
              </p>
              <ul className="mt-3 space-y-3">
                {cautions.map((row) => (
                  <li key={row.id} data-bot="warm-season-trails-caution" data-outing={row.id}>
                    <p className="font-display text-xl text-[var(--uml-ink)]">{row.name}</p>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{row.cautionLabel}</p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm leading-relaxed text-[var(--uml-muted)]">Seasonal cautions this season: none.</p>
          )}
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]" data-bot="warm-season-trails-empty">
            {EMPTY_OUTINGS_LINE}
          </p>
        ) : (
          <div className="space-y-4">
            {rows.map((row) => {
              const caution = cautionActive(row, season);
              const snowed = snowClosedActive(row, season);
              const closest = closestPublishedHouse(row);
              const corridor = trailCorridorNotes(row);
              const selectedMinutes = basecamp === 'together' ? null : housePublishedMinutes(row, basecamp);
              const sportClass = row.sport === 'paddle' ? 'text-[var(--uml-glacier)]' : 'text-[var(--uml-gold)]';
              return (
                <article
                  key={row.id}
                  data-bot="warm-season-trails-card"
                  data-outing={row.id}
                  data-sport={row.sport}
                  data-effort={row.effort}
                  data-winter-posture={row.winterPosture}
                  data-caution={caution ? 'on' : 'off'}
                  data-snow-closed={snowed ? 'on' : 'off'}
                  className="warm-trail-well rounded-2xl p-4 sm:p-5"
                >
                  <p className={`text-[10px] font-semibold uppercase tracking-[0.18em] ${sportClass}`}>
                    {TRAIL_SPORT_LABEL[row.sport]} · {TRAIL_EFFORT_LABEL[row.effort]} · {WINTER_POSTURE_LABEL[row.winterPosture]}
                    {snowed ? ' · Snow-closed plan' : caution ? ' · Seasonal caution' : ''}
                  </p>
                  <h3 className="font-display mt-2 text-2xl text-[var(--uml-ink)] sm:text-3xl">{row.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{row.summary}</p>
                  <p
                    className={`mt-3 text-sm leading-relaxed ${caution || snowed ? 'text-[var(--uml-gold)]' : 'text-[var(--uml-muted)]'}`}
                    data-bot="warm-season-trails-season-note"
                  >
                    {row.seasonNote}
                  </p>
                  {snowed ? (
                    <p className="mt-3 border-l-2 border-[var(--uml-gold)] pl-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="warm-season-trails-snow-line">
                      {snowClosedPlanLine(season)}
                    </p>
                  ) : null}
                  {houses.map((id) => {
                    const lines = trailDriveLines(row, id);
                    if (lines.length === 0) return null;
                    return (
                      <div key={id} className="mt-3" data-bot="warm-season-trails-drive" data-house={id}>
                        {lines.map((line, index) => (
                          <p key={`${id}-${index}`} className="text-sm leading-relaxed text-[var(--uml-ink)]">
                            {line}
                          </p>
                        ))}
                      </div>
                    );
                  })}
                  {corridor.map((note) => (
                    <p key={note} className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
                      {note}
                    </p>
                  ))}
                  {row.approximateNote ? (
                    <p
                      className="mt-3 border-l-2 border-[var(--uml-gold)] pl-3 text-sm leading-relaxed text-[var(--uml-muted)]"
                      data-bot="warm-season-trails-estimate"
                    >
                      {row.approximateNote}
                    </p>
                  ) : null}
                  {closest ? (
                    <p
                      className="uml-num mt-3 text-sm text-[var(--uml-ink)]"
                      data-bot="warm-season-trails-closest"
                      data-house={closest.house}
                      data-minutes={closest.minutes}
                    >
                      Closest published drive: {TRAIL_HOUSE_LABEL[closest.house]}, {closest.minutes} published
                      planning minutes to {closest.what}.
                    </p>
                  ) : (
                    <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="warm-season-trails-closest" data-house="none">
                      No published canyon-map minute. This outing stays an approximate planning estimate.
                    </p>
                  )}
                  {basecamp !== 'together' ? (
                    <p className="uml-num mt-2 text-sm text-[var(--uml-ink)]" data-bot="warm-season-trails-selected" data-house={basecamp}>
                      {selectedMinutes == null
                        ? `${TRAIL_HOUSE_LABEL[basecamp]} has no published minute on this outing.`
                        : `${TRAIL_HOUSE_LABEL[basecamp]}: shortest published drive on this outing is ${selectedMinutes} published planning minutes.`}
                    </p>
                  ) : null}
                  <p className="mt-4 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="warm-season-trails-parking">
                    {row.parkingNote}
                  </p>
                  <ul className="mt-3 space-y-1" data-bot="warm-season-trails-gear">
                    {row.gear.map((item) => (
                      <li key={item} className="text-sm leading-relaxed text-[var(--uml-ink)]">
                        {item}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
                    {row.maps.map((map) => (
                      <a
                        key={map.query}
                        href={googleMapsSearchUrl(map.query)}
                        target="_blank"
                        rel="noreferrer"
                        data-bot="warm-season-trails-maps"
                        data-outing={row.id}
                        className="inline-flex min-h-[44px] items-center gap-1 text-sm text-[var(--uml-gold)] underline decoration-[var(--uml-line)] underline-offset-4"
                      >
                        <MapPin aria-hidden="true" className="size-3.5" />
                        Google Maps search · {map.label}
                        <ExternalLink aria-hidden="true" className="size-3.5" />
                      </a>
                    ))}
                    {houses.map((id) => (
                      <a
                        key={id}
                        href={trailDirectionsUrl(row, id)}
                        target="_blank"
                        rel="noreferrer"
                        data-bot="warm-season-trails-directions"
                        data-outing={row.id}
                        data-house={id}
                        className="inline-flex min-h-[44px] items-center gap-1 text-sm text-[var(--uml-gold)] underline decoration-[var(--uml-line)] underline-offset-4"
                      >
                        Directions from {TRAIL_HOUSE_LABEL[id]}
                        <ExternalLink aria-hidden="true" className="size-3.5" />
                      </a>
                    ))}
                    {row.links.map((link) => (
                      <a
                        key={link.href}
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        data-bot="warm-season-trails-link"
                        className="inline-flex min-h-[44px] items-center gap-1 text-sm text-[var(--uml-muted)] underline decoration-[var(--uml-line)] underline-offset-4 hover:text-[var(--uml-ink)]"
                      >
                        {link.label}
                        <ExternalLink aria-hidden="true" className="size-3.5" />
                      </a>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="border-t border-[var(--uml-line)] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-2xl text-[var(--uml-ink)]">{BRIEF_TITLE}</h3>
            <button type="button" data-bot="warm-season-trails-copy" className={chipClass(true)} onClick={() => void copyBrief()}>
              <span className="inline-flex items-center gap-2">
                <Copy aria-hidden="true" className="size-3.5" />
                Copy brief
              </span>
            </button>
          </div>
          {copyState ? (
            <p className="mt-3 text-sm text-[var(--uml-gold)]" aria-live="polite" data-bot="warm-season-trails-copy-state">
              {copyState}
            </p>
          ) : null}
          <textarea
            ref={briefRef}
            readOnly
            value={brief}
            rows={14}
            spellCheck={false}
            data-bot="warm-season-trails-brief"
            aria-label={BRIEF_TITLE}
            className="mt-4 min-h-48 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 font-sans text-xs leading-relaxed text-[var(--uml-muted)]"
          />
        </div>
      </div>
    </section>
  );
}
