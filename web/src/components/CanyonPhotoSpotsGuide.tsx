import { useEffect, useMemo, useState } from 'react';
import { Camera, Copy, ExternalLink, MapPin } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  GROUP_LABEL,
  GROUP_LINE,
  GROUP_TYPES,
  LIGHT_LABEL,
  LIGHT_WINDOWS,
  PHOTO_HOUSE_LABEL,
  PHOTO_SEASONS,
  PLANNING_DRIVE_NOTE,
  SEASON_LABEL,
  buildReunionShotList,
  driveBadge,
  filterPhotoSpots,
  googleMapsSearchUrl,
  suggestedPhotoSeason,
  type GroupType,
  type LightWindow,
  type PhotoSeason,
  type PhotoSpot,
} from '../lib/canyon-photo-spots';

/**
 * Alpine Pine reads the tokens on :root.
 * Fresh Snow reads the same tokens on html[data-theme="snow"].
 * Motion stays off when the guest asks for less of it.
 */
const GUIDE_CSS = `
[data-bot="canyon-photo-spots-guide"] {
  color: var(--uml-ink);
  background: var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
html[data-theme="snow"] [data-bot="canyon-photo-spots-guide"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
:root:not([data-theme="snow"]) [data-bot="canyon-photo-spots-guide"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
[data-bot="canyon-photo-spots-guide"] .canyon-photo-well {
  background: var(--uml-surface-2);
  border: 1px solid var(--uml-line);
}
[data-bot="canyon-photo-spots-guide"] a:focus-visible,
[data-bot="canyon-photo-spots-guide"] button:focus-visible,
[data-bot="canyon-photo-spots-guide"] input:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="canyon-photo-spots-guide"] a,
  [data-bot="canyon-photo-spots-guide"] button {
    transition: none;
  }
}
`;

function chipClass(active: boolean): string {
  return active
    ? 'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]'
    : 'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]';
}

/**
 * Editorial Provo Canyon shot list for one house, or for all three when no house is chosen.
 * Drive badges are planning figures from the canyon map. The copy block is for the family photographer.
 */
export function CanyonPhotoSpotsGuide({
  house,
  initialSeason,
}: {
  house?: HouseId;
  initialSeason?: 'winter' | 'spring' | 'summer' | 'fall';
}) {
  const [season, setSeason] = useState<PhotoSeason>(initialSeason ?? suggestedPhotoSeason());
  const [light, setLight] = useState<LightWindow>('golden-hour');
  const [group, setGroup] = useState<GroupType>('reunion');
  const [checked, setChecked] = useState<string[]>([]);
  const [copyState, setCopyState] = useState<string | null>(null);

  useEffect(() => {
    if (initialSeason) setSeason(initialSeason);
  }, [initialSeason]);

  useEffect(() => {
    setChecked([]);
    setCopyState(null);
  }, [house, season, light, group]);

  const spots = useMemo(
    () => filterPhotoSpots({ house, season, lightWindow: light, groupType: group }),
    [house, season, light, group],
  );
  const list = useMemo(
    () =>
      buildReunionShotList({
        house,
        season,
        lightWindow: light,
        groupType: group,
        checkedIds: checked.length > 0 ? checked : undefined,
      }),
    [house, season, light, group, checked],
  );

  function toggle(id: string) {
    setCopyState(null);
    setChecked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function copyList() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(list.text);
      setCopyState('Copied. Paste the shot list into a note for the photographer or the group chat.');
    } catch {
      setCopyState('Copy did not run. Select the shot list below and copy it from there.');
    }
  }

  const sortLine = house
    ? `Sorted by the planning drive from ${PHOTO_HOUSE_LABEL[house].name}.`
    : 'On-property frames stay on their own house. Canyon minutes use the closest house.';

  return (
    <section
      id="canyon-photo-spots-guide"
      data-bot="canyon-photo-spots-guide"
      data-house={house ?? 'all'}
      data-season={season}
      data-light={light}
      data-group={group}
      data-count={spots.length}
      className="overflow-hidden rounded-[28px] text-[var(--uml-ink)]"
      aria-labelledby="canyon-photo-spots-title"
    >
      <style>{GUIDE_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">
          <Camera className="h-3.5 w-3.5" aria-hidden />
          Provo Canyon golden hour
        </div>
        <h2
          id="canyon-photo-spots-title"
          className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl"
        >
          Reunion Photo Shot-List
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
          Scenic frames at Vivian Park, Bridal Veil Falls, Sundance, Deer Creek, and the Alpine Loop, plus portraits
          on the house. Check the frames you want, then copy one list for the photographer.
        </p>
        {list.setting ? (
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="canyon-photo-spots-setting">
            {list.setting}
          </p>
        ) : null}
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="canyon-photo-spots-planning">
          {PLANNING_DRIVE_NOTE}
        </p>
        {list.caution ? (
          <p
            className="canyon-photo-well mt-3 max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
            data-bot="canyon-photo-spots-caution"
          >
            {list.caution}
          </p>
        ) : null}
        <p className="mt-3 text-xs text-[var(--uml-muted)]" data-bot="canyon-photo-spots-sort">
          {sortLine} Minutes are planning figures, not live traffic.
        </p>
      </div>

      <div className="px-5 py-6 sm:px-8">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Season">
          {PHOTO_SEASONS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={season === id}
              data-bot="canyon-photo-spots-season"
              data-season={id}
              className={chipClass(season === id)}
              onClick={() => setSeason(id)}
            >
              {SEASON_LABEL[id]}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Light window">
          {LIGHT_WINDOWS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={light === id}
              data-bot="canyon-photo-spots-light"
              data-light={id}
              className={chipClass(light === id)}
              onClick={() => setLight(id)}
            >
              {LIGHT_LABEL[id]}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Group">
          {GROUP_TYPES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={group === id}
              data-bot="canyon-photo-spots-group"
              data-group={id}
              className={chipClass(group === id)}
              onClick={() => setGroup(id)}
            >
              {GROUP_LABEL[id]}
            </button>
          ))}
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="canyon-photo-spots-directive">
          {GROUP_LINE[group]}
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2" data-bot="canyon-photo-spots-deck">
          {spots.map((spot, index) => (
            <ShotCard
              key={spot.id}
              spot={spot}
              house={house}
              index={index}
              picked={checked.includes(spot.id)}
              onToggle={toggle}
            />
          ))}
        </div>
        {spots.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--uml-muted)]" data-bot="canyon-photo-spots-empty">
            Nothing in this filter. Choose another light or season.
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-bot="canyon-photo-spots-copy"
            onClick={() => void copyList()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)]"
          >
            <Copy className="h-4 w-4" aria-hidden />
            Copy Shot List
          </button>
          <span className="text-xs text-[var(--uml-muted)]">
            {checked.length > 0
              ? `${checked.length} checked for the shot list.`
              : 'Nothing checked, so the copy includes every frame in this filter.'}
          </span>
        </div>
        {copyState ? (
          <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="canyon-photo-spots-copy-status" aria-live="polite">
            {copyState}
          </p>
        ) : null}

        <pre
          data-bot="canyon-photo-spots-list"
          className="canyon-photo-well mt-4 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl p-4 text-xs leading-relaxed text-[var(--uml-ink)]"
        >
          {list.text}
        </pre>
      </div>
    </section>
  );
}

function ShotCard({
  spot,
  house,
  index,
  picked,
  onToggle,
}: {
  spot: PhotoSpot;
  house?: HouseId;
  index: number;
  picked: boolean;
  onToggle: (id: string) => void;
}) {
  const badge = driveBadge(spot, house);
  const inputId = `canyon-photo-shot-${spot.id}`;
  const closestName = PHOTO_HOUSE_LABEL[badge.closest].name;

  return (
    <article
      data-bot="canyon-photo-spots-card"
      data-spot={spot.id}
      data-kind={spot.kind}
      data-house={spot.house ?? 'canyon'}
      className={
        picked
          ? 'flex h-full flex-col rounded-3xl border border-[var(--uml-gold)] bg-[var(--uml-card)] p-4'
          : 'canyon-photo-well flex h-full flex-col rounded-3xl p-4'
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">
            {String(index + 1).padStart(2, '0')}
            {' · '}
            {spot.kind === 'on-property' ? 'On the property' : 'Canyon frame'}
          </p>
          <h3 className="mt-1 text-lg text-[var(--uml-ink)]">{spot.name}</h3>
        </div>
        <label htmlFor={inputId} className="inline-flex items-center gap-2 text-xs text-[var(--uml-ink)]">
          <input
            id={inputId}
            type="checkbox"
            checked={picked}
            onChange={() => onToggle(spot.id)}
            data-bot={`canyon-photo-spots-check-${spot.id}`}
            className="accent-[var(--uml-gold)]"
          />
          On the shot list
        </label>
      </div>

      <p
        data-bot="canyon-photo-spots-drive"
        data-spot={spot.id}
        data-minutes={badge.minutes}
        className="mt-3 inline-flex items-start gap-2 self-start rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-1.5 text-xs text-[var(--uml-ink)]"
      >
        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--uml-gold)]" aria-hidden />
        <span>
          {badge.label}
          {spot.kind === 'canyon'
            ? house && house !== badge.closest
              ? ` · Closest house: ${closestName} · ${badge.closestMinutes} min planning drive`
              : ` · Closest house: ${closestName}`
            : ''}
        </span>
      </p>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]">{spot.frame}</p>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--uml-muted)]">{spot.note}</p>
      {spot.seasonalCaution ? (
        <p className="mt-3 text-xs leading-relaxed text-[var(--uml-gold)]" data-bot="canyon-photo-spots-seasonal">
          {spot.seasonalCaution}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-4 text-xs">
        <a
          href={googleMapsSearchUrl(spot.mapsQuery)}
          target="_blank"
          rel="noreferrer"
          data-bot="canyon-photo-spots-maps"
          data-spot={spot.id}
          className="inline-flex items-center gap-1 text-[var(--uml-gold)] underline"
        >
          Google Maps search
          <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
        {spot.officialUrl ? (
          <a
            href={spot.officialUrl}
            target="_blank"
            rel="noreferrer"
            data-bot="canyon-photo-spots-seasonal-link"
            data-spot={spot.id}
            className="inline-flex items-center gap-1 text-[var(--uml-gold)] underline"
          >
            UDOT seasonal roads
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        ) : null}
      </div>
    </article>
  );
}
