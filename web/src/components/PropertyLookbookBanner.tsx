import { useState } from 'react';
import { Droplets, Leaf, Snowflake, Sun } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import { houseGallery, photoSrcSet } from '../lib/house-photos';
import { HOLD_CTA, HOLD_REASSURANCE } from '../lib/luxury-ux-flow';
import {
  LOOKBOOK_SEASONS,
  PLANNING_DISCLAIMER,
  houseExploreHref,
  lookbookChips,
  lookbookHero,
  lookbookIntro,
  lookbookRenderingNote,
  lookbookSeasonForMonth,
  lookbookSeasonLine,
  lookbookStats,
  type LookbookSeason,
} from '../lib/venue-matrix';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * The photograph keeps its own grade. The stats card follows the theme tokens.
 */
const BANNER_CSS = `
/* Alpine Pine: dark tokens on :root. Fresh Snow: light tokens on html[data-theme="snow"]. */
[data-bot="property-lookbook-banner"] .lookbook-card {
  color: var(--uml-ink);
  background: var(--uml-card);
}
html[data-theme="snow"] [data-bot="property-lookbook-banner"] .lookbook-card {
  background: var(--uml-card);
  color: var(--uml-ink);
  box-shadow: 0 16px 40px rgba(28, 43, 39, 0.12);
}
:root:not([data-theme="snow"]) [data-bot="property-lookbook-banner"] .lookbook-card {
  background: var(--uml-card);
  color: var(--uml-ink);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35);
}
[data-bot="property-lookbook-banner"] .lookbook-card,
[data-bot="property-lookbook-banner"] img {
  transition: opacity 180ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="property-lookbook-banner"] .lookbook-card,
  [data-bot="property-lookbook-banner"] img,
  [data-bot="property-lookbook-banner"] .lookbook-chip {
    transition: none !important;
    animation: none !important;
  }
}
`;

const SEASON_ICON: Record<LookbookSeason, typeof Sun> = {
  winter: Snowflake,
  spring: Droplets,
  summer: Sun,
  fall: Leaf,
};

const SEASON_LABEL: Record<LookbookSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
};

export function PropertyLookbookBanner({
  house,
  holdHref = '#book',
}: {
  house: HouseId;
  /** Direct-hold anchor. Property pages use the request form on this page. */
  holdHref?: string;
}) {
  const [season, setSeason] = useState<LookbookSeason>(() => lookbookSeasonForMonth(new Date().getMonth() + 1));
  const gallery = houseGallery(house);
  const hero = lookbookHero(house);
  const intro = lookbookIntro(house);
  const stats = lookbookStats(house);
  const chips = lookbookChips(house);
  const seasonLine = lookbookSeasonLine(house, season);
  const renderingNote = lookbookRenderingNote(house);
  const sources = photoSrcSet(hero.src, '(min-width: 1024px) 60vw, 100vw');
  const shown = gallery.some((photo) => photo.src === hero.src);

  return (
    <section
      className="relative isolate min-h-[32rem] w-full overflow-hidden"
      data-bot="property-lookbook-banner"
      data-themes="alpine-pine fresh-snow"
      aria-labelledby="lookbook-title"
    >
      <style>{BANNER_CSS}</style>
      {hero.src && (
        <img
          src={hero.src}
          alt={hero.caption}
          className="absolute inset-0 h-full w-full object-cover motion-reduce:transition-none"
          {...sources}
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07110f]/90 via-[#07110f]/62 to-[#07110f]/25" />
      <div className="relative grid min-h-[32rem] gap-6 p-5 sm:p-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
        <div className="max-w-xl text-[#f6f3ec]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#d4b56a]">Property lookbook</p>
          <h2 id="lookbook-title" className="mt-3 font-display text-4xl sm:text-5xl">
            {intro.name}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#f6f3ec]/90">{intro.tagline}</p>
          {hero.caption && (
            <p className="mt-4 text-xs uppercase tracking-[0.16em] text-[#f6f3ec]/75" data-bot="lookbook-caption">
              {hero.caption}
              {shown ? ` · ${gallery.length} photos` : ''}
            </p>
          )}
          {renderingNote && (
            <p
              className="mt-4 max-w-md border border-[#d4b56a]/50 bg-[#07110f]/55 px-4 py-3 text-sm leading-relaxed"
              data-bot="lookbook-rendering"
            >
              {renderingNote}
            </p>
          )}
        </div>

        <div className="lookbook-card rounded-3xl border border-[var(--uml-line)] p-5 motion-reduce:transition-none sm:p-6">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Season highlight">
            {LOOKBOOK_SEASONS.map((item) => {
              const Icon = SEASON_ICON[item];
              const active = season === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-bot={`lookbook-season-${item}`}
                  onClick={() => setSeason(item)}
                  className={`lookbook-chip inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs motion-reduce:transition-none ${
                    active
                      ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
                      : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {SEASON_LABEL[item]}
                </button>
              );
            })}
          </div>
          <h3 className="mt-4 font-display text-2xl" data-bot="lookbook-season-title">
            {seasonLine.title}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="lookbook-season-body">
            {seasonLine.body}
          </p>
          <dl className="mt-5 grid grid-cols-2 gap-3">
            {stats.map((stat) => (
              <div key={stat.label}>
                <dt className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{stat.label}</dt>
                <dd className="mt-1 text-sm leading-snug">{stat.value}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <li
                key={chip}
                className="rounded-full border border-[var(--uml-line)] px-2.5 py-1 text-[11px] text-[var(--uml-muted)]"
              >
                {chip}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href={holdHref}
              data-bot="lookbook-hold"
              className="inline-flex rounded-full bg-[var(--uml-gold)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]"
            >
              {HOLD_CTA}
            </a>
            <a
              href={houseExploreHref(house)}
              data-bot="lookbook-explore"
              className="text-xs uppercase tracking-[0.14em] text-[var(--uml-gold)] hover:underline"
            >
              Explore this house
            </a>
          </div>
          <p className="mt-3 text-xs text-[var(--uml-muted)]">{HOLD_REASSURANCE}</p>
          <p className="mt-2 text-[11px] text-[var(--uml-muted)]">{PLANNING_DISCLAIMER}</p>
        </div>
      </div>
    </section>
  );
}
