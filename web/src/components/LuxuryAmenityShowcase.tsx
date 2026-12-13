import { useState } from 'react';
import {
  AMENITY_TABS,
  DRIVE_RINGS,
  DRIVE_TIME_DISCLAIMER,
  amenityShowcase,
  radarPoint,
  type AmenityChapter,
  type AmenityFilter,
  type AmenityShowcase,
  type RadarBlip,
} from '../lib/amenity-showcase';
import { photoSrcSet } from '../lib/house-photos';
import type { HouseId } from '../lib/market/types';

/**
 * Magazine chapters for the amenities a house already publishes, plus a radar of typical drive times.
 * Colors come from the Alpine Pine / Fresh Snow tokens, so both themes read without a second palette.
 */

const RADAR_CX = 220;
const RADAR_CY = 220;
const RADAR_MAX_R = 168;

export function LuxuryAmenityShowcase({ house }: { house: HouseId }) {
  const showcase = amenityShowcase(house);
  const [filter, setFilter] = useState<AmenityFilter>('all');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [seenHouse, setSeenHouse] = useState(house);
  if (seenHouse !== house) {
    setSeenHouse(house);
    setFilter('all');
    setActiveId(null);
  }

  const visible = filter === 'all' ? showcase.chapters : showcase.chapters.filter((chapter) => chapter.id === filter);
  const leadId = visible.find((chapter) => chapter.photos.length > 0)?.id;
  const amenityCount = showcase.checklist.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <section
      className="uml-panel rounded-[2rem] p-5 sm:p-8"
      data-bot="luxury-amenity-showcase"
      data-house={house}
      data-amenity-filter={filter}
      aria-labelledby={`amenity-showcase-title-${house}`}
    >
      <header className="max-w-3xl">
        <p className="uml-kicker">Amenity & wellness</p>
        <h2 id={`amenity-showcase-title-${house}`} className="font-display mt-2 text-4xl leading-tight sm:text-5xl">
          {showcase.houseName}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">
          Sleeps {showcase.sleeps}. {showcase.setting}
        </p>
      </header>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Amenity chapters">
        {AMENITY_TABS.map((tab) => {
          const selected = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              data-bot={`amenity-tab-${tab.id}`}
              onClick={() => setFilter(tab.id)}
              className={`min-h-10 shrink-0 rounded-full border px-3 text-[11px] tracking-[0.14em] uppercase ${
                selected
                  ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]'
                  : 'border-[var(--uml-line)] text-[var(--uml-muted)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" className="mt-5" data-bot="amenity-chapters" data-filter={filter}>
        <ul className="grid gap-4 md:grid-cols-2">
          {visible.map((chapter, index) => (
            <ChapterCard
              key={chapter.id}
              chapter={chapter}
              index={index}
              span={visible.length === 1 || chapter.id === leadId}
            />
          ))}
        </ul>
      </div>

      <DriveTimeRadar showcase={showcase} activeId={activeId} onSelect={setActiveId} />

      <details open className="group mt-10 border-t border-[var(--uml-line)] pt-6" data-bot="amenity-checklist">
        <summary
          className="flex cursor-pointer list-none items-end justify-between gap-4 [&::-webkit-details-marker]:hidden"
          data-bot="amenity-checklist-toggle"
        >
          <span>
            <span className="uml-kicker">The listing</span>
            <span className="font-display mt-1 block text-3xl">Every published amenity</span>
          </span>
          <span className="text-right">
            <span className="uml-kicker block">{amenityCount} items</span>
            <span className="mt-1 block text-xs text-[var(--uml-gold)] group-open:hidden">Show the list</span>
            <span className="mt-1 hidden text-xs text-[var(--uml-gold)] group-open:block">Hide the list</span>
          </span>
        </summary>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {showcase.checklist.map((group) => (
            <div key={group.title} data-bot="amenity-checklist-group">
              <p className="uml-kicker">{group.title}</p>
              <ul className="mt-2 space-y-1.5 text-sm">
                {group.items.map((item) => (
                  <li key={`${group.title}-${item}`} className="flex items-start gap-2" data-bot="amenity-checklist-item">
                    <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--uml-gold)]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}

function ChapterCard({ chapter, index, span }: { chapter: AmenityChapter; index: number; span: boolean }) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const photo = chapter.photos[photoIndex] ?? null;
  const number = String(index + 1).padStart(2, '0');

  return (
    <li className={span ? 'md:col-span-2' : undefined}>
      <article
        className="uml-panel h-full overflow-hidden rounded-[1.75rem]"
        data-bot="amenity-chapter"
        data-chapter={chapter.id}
      >
        <div className={span ? 'md:grid md:grid-cols-2' : undefined}>
          {photo ? (
            <figure className="relative min-h-56 sm:min-h-72">
              <img
                src={photo.src}
                alt={photo.caption}
                {...photoSrcSet(photo.src, span ? '(min-width: 768px) 36rem, 100vw' : '(min-width: 768px) 24rem, 100vw')}
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-5 pt-16 pb-4 text-sm text-white">
                {photo.caption}
              </figcaption>
            </figure>
          ) : (
            <div
              className="flex min-h-40 items-end bg-[var(--uml-surface-2)] px-6 py-8"
              data-bot="amenity-chapter-plate"
            >
              <p className="max-w-xs font-display text-3xl leading-tight">
                The listing publishes this in words. A matching photograph is not in the gallery.
              </p>
            </div>
          )}

          <div className="flex flex-col p-5 sm:p-6">
            <p className="uml-kicker">
              {number} · {chapter.tab}
            </p>
            <h3 className="font-display mt-2 text-3xl leading-tight sm:text-4xl">{chapter.title}</h3>
            {chapter.publishedLine ? (
              <blockquote className="mt-4 border-l-2 border-[var(--uml-gold)] pl-4 text-sm leading-relaxed text-[var(--uml-ink)]">
                {chapter.publishedLine}
              </blockquote>
            ) : null}
            <ul className="mt-4 space-y-2" data-bot="amenity-chapter-items">
              {chapter.items.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm" data-bot="amenity-chapter-item">
                  <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--uml-gold)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            {chapter.photos.length > 1 ? (
              <div className="mt-4 flex flex-wrap gap-2" data-bot="amenity-chapter-thumbs">
                {chapter.photos.map((thumb, thumbIndex) => (
                  <button
                    key={thumb.src}
                    type="button"
                    aria-label={thumb.caption}
                    aria-pressed={thumbIndex === photoIndex}
                    onClick={() => setPhotoIndex(thumbIndex)}
                    className={`h-14 w-20 overflow-hidden rounded-xl border ${
                      thumbIndex === photoIndex ? 'border-[var(--uml-gold)]' : 'border-[var(--uml-line)]'
                    }`}
                  >
                    <img
                      src={thumb.src}
                      alt=""
                      {...photoSrcSet(thumb.src, '5rem')}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </article>
    </li>
  );
}

function DriveTimeRadar({
  showcase,
  activeId,
  onSelect,
}: {
  showcase: AmenityShowcase;
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  const blips = showcase.radar.blips;
  const selected = blips.find((blip) => blip.id === activeId) ?? blips[0] ?? null;

  return (
    <section className="mt-10 border-t border-[var(--uml-line)] pt-6" aria-labelledby={`amenity-radar-title-${showcase.house}`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="uml-kicker">From {showcase.houseName}</p>
          <h3 id={`amenity-radar-title-${showcase.house}`} className="font-display mt-1 text-3xl sm:text-4xl">
            Proximity & drive-time radar
          </h3>
        </div>
        <ul className="flex flex-wrap gap-2" data-bot="amenity-drive-rings">
          {DRIVE_RINGS.map((ring) => (
            <li
              key={ring.id}
              className="rounded-full border border-[var(--uml-line)] px-3 py-1 text-[11px] tracking-[0.12em] text-[var(--uml-muted)] uppercase"
            >
              {ring.label}
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 max-w-2xl text-sm text-[var(--uml-muted)]" data-bot="amenity-drive-disclaimer">
        {DRIVE_TIME_DISCLAIMER}
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_20rem]">
        <svg
          viewBox="0 0 440 440"
          className="h-auto w-full"
          role="group"
          aria-label={`${showcase.houseName} proximity radar. ${DRIVE_TIME_DISCLAIMER}`}
          data-bot="amenity-radar"
        >
          {DRIVE_RINGS.map((ring, index) => {
            const outer = (ring.maxMinutes / 60) * RADAR_MAX_R;
            const inner = (ring.minMinutes / 60) * RADAR_MAX_R;
            return (
              <g key={ring.id}>
                <circle
                  cx={RADAR_CX}
                  cy={RADAR_CY}
                  r={(outer + inner) / 2}
                  fill="none"
                  stroke={index % 2 === 0 ? 'var(--uml-gold)' : 'var(--uml-glacier)'}
                  strokeOpacity={0.28}
                  strokeWidth={outer - inner}
                />
                <circle cx={RADAR_CX} cy={RADAR_CY} r={outer} fill="none" stroke="var(--uml-line)" strokeWidth={1} />
                <text
                  x={RADAR_CX}
                  y={RADAR_CY - outer - 6}
                  textAnchor="middle"
                  fill="var(--uml-muted)"
                  fontSize="10"
                >
                  {ring.maxMinutes}
                </text>
              </g>
            );
          })}
          <line
            x1={RADAR_CX - RADAR_MAX_R}
            y1={RADAR_CY}
            x2={RADAR_CX + RADAR_MAX_R}
            y2={RADAR_CY}
            stroke="var(--uml-line)"
          />
          <line
            x1={RADAR_CX}
            y1={RADAR_CY - RADAR_MAX_R}
            x2={RADAR_CX}
            y2={RADAR_CY + RADAR_MAX_R}
            stroke="var(--uml-line)"
          />
          <circle cx={RADAR_CX} cy={RADAR_CY} r={4} fill="var(--uml-gold)" />
          {blips.map((blip) => {
            const point = radarPoint(blip.angleDeg, blip.radius, RADAR_CX, RADAR_CY, RADAR_MAX_R);
            const on = selected?.id === blip.id;
            return (
              <g
                key={blip.id}
                data-bot="amenity-radar-dot"
                data-blip={blip.id}
                role="button"
                tabIndex={0}
                aria-label={`${blip.name}, ${blip.minutes} minutes, typical planning drive`}
                aria-pressed={on}
                className="cursor-pointer"
                onClick={() => onSelect(blip.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(blip.id);
                  }
                }}
              >
                <title>{`${blip.name}. ${blip.minutes} minutes, typical planning drive.`}</title>
                <circle cx={point.x} cy={point.y} r={16} fill="transparent" />
                {on ? (
                  <circle cx={point.x} cy={point.y} r={14} fill="none" stroke="var(--uml-gold)" strokeWidth={1.5} />
                ) : null}
                <circle cx={point.x} cy={point.y} r={on ? 6.5 : 4.5} fill={on ? 'var(--uml-gold)' : 'var(--uml-glacier)'} />
              </g>
            );
          })}
        </svg>

        <div>
          {selected ? <RadarReadout blip={selected} houseName={showcase.houseName} /> : null}
          <ul className="mt-4 max-h-80 space-y-2 overflow-auto pr-1" data-bot="amenity-radar-list">
            {blips.map((blip) => {
              const on = selected?.id === blip.id;
              return (
                <li key={blip.id}>
                  <button
                    type="button"
                    data-bot="amenity-radar-blip"
                    data-blip={blip.id}
                    aria-pressed={on}
                    onClick={() => onSelect(blip.id)}
                    className={`flex w-full items-baseline justify-between gap-3 rounded-2xl border px-3 py-2 text-left ${
                      on ? 'border-[var(--uml-gold)] bg-[var(--uml-surface-2)]' : 'border-[var(--uml-line)]'
                    }`}
                  >
                    <span className="text-sm">{blip.name}</span>
                    <span className="uml-num shrink-0 text-sm text-[var(--uml-gold)]">{blip.minutes} min</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

function RadarReadout({ blip, houseName }: { blip: RadarBlip; houseName: string }) {
  const ringCopy = blip.ringLabel
    ? `Inside the ${blip.ringLabel} planning ring.`
    : `Between the labeled rings (${DRIVE_RINGS.map((ring) => ring.label).join(', ')}).`;

  return (
    <article
      className="rounded-[1.5rem] border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-5"
      data-bot="amenity-radar-readout"
      data-blip={blip.id}
      data-minutes={blip.minutes}
      data-elevation={blip.elevationFt ?? ''}
      data-ring={blip.ringId ?? 'between'}
    >
      <p className="uml-kicker">Typical drive from {houseName}</p>
      <h4 className="font-display mt-2 text-3xl leading-tight">{blip.name}</h4>
      <p className="uml-num mt-3 text-5xl text-[var(--uml-ink)]">{blip.minutes}</p>
      <p className="uml-kicker mt-1">minutes · typical planning</p>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">{ringCopy}</p>
      <dl className="mt-4 space-y-3 text-sm">
        <div>
          <dt className="uml-kicker">Elevation</dt>
          <dd className="mt-1">
            {blip.elevationFt != null
              ? `${blip.elevationFt.toLocaleString('en-US')} ft`
              : 'No elevation is published for this origin.'}
          </dd>
        </div>
        <div>
          <dt className="uml-kicker">Corridor</dt>
          <dd className="mt-1 leading-relaxed">{blip.corridor}</dd>
        </div>
        {blip.miles != null ? (
          <div>
            <dt className="uml-kicker">Distance</dt>
            <dd className="mt-1">{blip.miles} miles, typical planning route</dd>
          </div>
        ) : null}
        <div>
          <dt className="uml-kicker">Note</dt>
          <dd className="mt-1 leading-relaxed">{blip.note}</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs text-[var(--uml-muted)]">{DRIVE_TIME_DISCLAIMER}</p>
    </article>
  );
}
