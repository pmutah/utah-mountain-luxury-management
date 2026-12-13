import { useEffect, useMemo, useState } from 'react';
import { Copy, ExternalLink, MapPin, Sun } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  ALPINE_LOOP_SEASONAL_WARNING,
  alpineLoopClosureCaution,
  defaultScenicSeason,
  driveStartFor,
  formatScenicDayBrief,
  goldenHourFor,
  goldenHourPlanNote,
  googleMapsSearchUrl,
  loopClosureCaution,
  loopSeasonLabel,
  loopWaypointUrl,
  NO_PRICE_NOTE,
  parkCityRoute,
  ROAD_STATUS_HONESTY,
  SCENIC_HOUSE_LABEL,
  SCENIC_LOOPS,
  SCENIC_SEASONS,
  SCENIC_START_LABEL,
  SCENIC_STARTS,
  SEASON_LABEL,
  startSetting,
  stopClosestLine,
  stopDriveLine,
  sundanceApproachNote,
  type ScenicLoop,
  type ScenicSeason,
  type ScenicStart,
} from '../lib/scenic-drives';

function chipClass(active: boolean): string {
  return active
    ? 'rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--uml-gold-ink)]'
    : 'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

/**
 * Luxury editorial scenic-drive guide. Minutes are canyon-map planning figures.
 * Winter and spring highlight the Alpine Loop closure caution.
 */
export function ScenicDrivesStudio({
  house,
  initialSeason,
}: {
  house?: HouseId;
  initialSeason?: ScenicSeason;
}) {
  const [start, setStart] = useState<ScenicStart>(house ?? 'together');
  const [season, setSeason] = useState<ScenicSeason>(initialSeason ?? defaultScenicSeason());
  const [copyState, setCopyState] = useState<string | null>(null);

  useEffect(() => {
    setStart(house ?? 'together');
    setCopyState(null);
  }, [house]);

  useEffect(() => {
    if (!initialSeason) return;
    setSeason(initialSeason);
    setCopyState(null);
  }, [initialSeason]);

  const caution = alpineLoopClosureCaution(season);
  const light = useMemo(() => goldenHourFor(season, start), [season, start]);
  const planNote = useMemo(() => goldenHourPlanNote(season), [season]);
  const brief = useMemo(() => formatScenicDayBrief({ start, season }), [start, season]);
  const setting = startSetting(start);

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(brief);
      setCopyState('Copied. Paste it into the group text.');
    } catch {
      setCopyState('Copy did not run. Select the brief below and copy it from there.');
    }
  }

  return (
    <section
      data-bot="scenic-drives-studio"
      data-house={house ?? 'unset'}
      data-start={start}
      data-season={season}
      data-alpine-caution={caution ? 'on' : 'off'}
      className="rounded-[28px] border border-[var(--uml-line)] bg-[var(--uml-card)] p-5 text-[var(--uml-ink)] shadow-[var(--uml-shadow)] sm:p-7"
      aria-labelledby="scenic-drives-title"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">
        Scenic drives
      </p>
      <h2 id="scenic-drives-title" className="mt-2 font-display text-3xl text-[var(--uml-ink)]">
        Alpine Loop, Provo Canyon, and the Wasatch Back
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Five loops from the River House, the Ranch House, and the Lindon House. Minutes are planning
        figures from the canyon map. Winter and spring highlight a seasonal-closure caution on the upper
        Alpine Loop.
      </p>
      {setting ? (
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="scenic-setting">
          {setting}
        </p>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="scenic-setting">
          Together uses the closest house for each loop.
        </p>
      )}
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="scenic-honesty">
        {ROAD_STATUS_HONESTY}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="scenic-prices">
        {NO_PRICE_NOTE}
      </p>

      <div className="mt-5 flex flex-wrap gap-1.5" role="group" aria-label="Season">
        {SCENIC_SEASONS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={season === id}
            data-bot={`scenic-season-${id}`}
            data-caution={alpineLoopClosureCaution(id) ? 'on' : 'off'}
            onClick={() => {
              setSeason(id);
              setCopyState(null);
            }}
            className={chipClass(season === id)}
          >
            {SEASON_LABEL[id]}
            {alpineLoopClosureCaution(id) ? ' · Alpine caution' : ''}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Starting house">
        {SCENIC_STARTS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={start === id}
            data-bot={`scenic-start-${id}`}
            onClick={() => {
              setStart(id);
              setCopyState(null);
            }}
            className={chipClass(start === id)}
          >
            {SCENIC_START_LABEL[id]}
          </button>
        ))}
      </div>

      <div
        className="mt-5 rounded-2xl border border-[var(--uml-gold)] bg-[var(--uml-surface-2)] p-4"
        data-bot="scenic-golden-hour"
      >
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
          <Sun className="h-3.5 w-3.5" aria-hidden />
          Golden hour
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{light.line}</p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="scenic-golden-note">
          {planNote}
        </p>
      </div>

      {caution ? (
        <aside
          data-bot="scenic-alpine-caution"
          data-caution="on"
          className="mt-4 rounded-2xl border border-[var(--uml-danger)] bg-[var(--uml-surface-2)] p-4"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-danger)]">
            Seasonal-closure caution
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{ALPINE_LOOP_SEASONAL_WARNING}</p>
        </aside>
      ) : null}

      <div className="mt-5 grid gap-4">
        {SCENIC_LOOPS.map((loop) => (
          <LoopCard key={loop.id} loop={loop} season={season} start={start} />
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-bot="scenic-copy"
          onClick={() => void copyBrief()}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)]"
        >
          <Copy className="h-4 w-4" aria-hidden />
          Copy scenic day-drive brief
        </button>
        <span className="text-xs text-[var(--uml-muted)]">Paste this into the group text.</span>
      </div>
      {copyState ? (
        <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="scenic-copy-status" aria-live="polite">
          {copyState}
        </p>
      ) : null}
      <pre
        data-bot="scenic-brief"
        className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-xs leading-relaxed text-[var(--uml-ink)]"
      >
        {brief}
      </pre>
    </section>
  );
}

function LoopCard({
  loop,
  season,
  start,
}: {
  loop: ScenicLoop;
  season: ScenicSeason;
  start: ScenicStart;
}) {
  const drive = driveStartFor(loop, start);
  const caution = loopClosureCaution(loop, season);
  const frame = caution
    ? 'rounded-2xl border border-[var(--uml-danger)] bg-[var(--uml-surface-2)] p-4'
    : 'rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4';
  const labelClass = caution
    ? 'mt-3 text-sm leading-relaxed text-[var(--uml-danger)]'
    : loop.seasonalRoad
      ? 'mt-3 text-sm leading-relaxed text-[var(--uml-gold)]'
      : 'mt-3 text-sm leading-relaxed text-[var(--uml-muted)]';

  return (
    <article
      data-bot="scenic-loop"
      data-loop={loop.id}
      data-seasonal={loop.seasonalRoad ? 'true' : 'false'}
      data-caution={caution ? 'on' : 'off'}
      data-closest={drive.closestHouse}
      className={frame}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
        {loop.kicker}
      </p>
      <h3 className="mt-1 font-display text-2xl text-[var(--uml-ink)]">{loop.title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{loop.summary}</p>
      <p
        data-bot={loop.seasonalRoad ? 'scenic-alpine-warning' : 'scenic-route-note'}
        data-caution={caution ? 'on' : 'off'}
        className={labelClass}
      >
        {loopSeasonLabel(loop, season)}
      </p>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="scenic-drive-start">
        {drive.sentence}
      </p>
      <p
        data-bot="scenic-closest"
        className="mt-3 inline-flex items-start gap-2 rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-1.5 text-xs text-[var(--uml-ink)]"
      >
        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--uml-gold)]" aria-hidden />
        <span>
          Closest house: {SCENIC_HOUSE_LABEL[drive.closestHouse]} · {drive.closestMinutes} min planning
          drive
        </span>
      </p>
      {loop.seasonalRoad ? (
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="scenic-sundance-winter">
          {sundanceApproachNote()}
        </p>
      ) : null}
      {loop.id === 'heber-park-city' ? (
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="scenic-park-city-route">
          Published route from Park City toward {SCENIC_HOUSE_LABEL[drive.houseUsed]}:{' '}
          {parkCityRoute(drive.houseUsed)}
        </p>
      ) : null}

      <ol className="mt-4 grid gap-3">
        {loop.stops.map((stop) => {
          const closestLine = stopClosestLine(stop, drive.houseUsed);
          return (
            <li
              key={stop.id}
              data-bot="scenic-stop"
              data-stop={stop.id}
              className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-3"
            >
              <p className="text-sm font-semibold text-[var(--uml-ink)]">{stop.name}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--uml-muted)]">
                {stopDriveLine(stop, drive.houseUsed)}
              </p>
              {closestLine ? (
                <p className="mt-1 text-xs leading-relaxed text-[var(--uml-gold)]" data-bot="scenic-stop-closest">
                  {closestLine}
                </p>
              ) : null}
              <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{stop.note}</p>
              {stop.photoNote ? (
                <p className="mt-2 text-xs leading-relaxed text-[var(--uml-gold)]" data-bot="scenic-photo-note">
                  {stop.photoNote}
                </p>
              ) : null}
              <a
                href={googleMapsSearchUrl(stop.mapsQuery)}
                target="_blank"
                rel="noreferrer"
                data-bot="scenic-maps"
                data-stop={stop.id}
                className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--uml-gold)] underline"
              >
                Google Maps search
                <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            </li>
          );
        })}
      </ol>

      <a
        href={loopWaypointUrl(loop, start)}
        target="_blank"
        rel="noreferrer"
        data-bot="scenic-waypoints"
        data-loop={loop.id}
        className="mt-3 inline-flex items-center gap-1 text-xs text-[var(--uml-gold)] underline"
      >
        Google Maps route
        <ExternalLink className="h-3 w-3" aria-hidden />
      </a>
    </article>
  );
}
