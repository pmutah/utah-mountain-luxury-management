import { useMemo, useState } from 'react';
import { ExternalLink, MapPin, Mountain, Navigation, Snowflake, Waves } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import { usePublicConditions } from '../lib/public-conditions';
import {
  SAFETY_CATEGORIES,
  canyonSafetyBrief,
  linksFor,
  unreadableRiver,
  type CanyonSafetyBrief,
  type SafetyCategoryId,
  type SafetyLink,
} from '../lib/canyon-safety';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Tabs: Elevation & Comfort, River & Trails, Winter Canyon, Medical & Pharmacy.
 * Motion stays off when the guest asks for less of it.
 */
const GUIDE_CSS = `
[data-bot="canyon-safety-guide"] {
  color: var(--uml-ink);
  background: var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
html[data-theme="snow"] [data-bot="canyon-safety-guide"] {
  background:
    linear-gradient(180deg, rgba(196, 146, 58, 0.1), transparent 148px),
    var(--uml-card);
}
:root:not([data-theme="snow"]) [data-bot="canyon-safety-guide"] {
  background:
    linear-gradient(180deg, rgba(212, 181, 106, 0.12), transparent 148px),
    var(--uml-card);
}
[data-bot="canyon-safety-guide"] .canyon-safety-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="canyon-safety-guide"] .canyon-safety-emergency {
  border: 1px solid var(--uml-danger);
  background: var(--uml-surface-2);
}
[data-bot="canyon-safety-guide"] .canyon-safety-river {
  border-color: var(--uml-glacier);
}
[data-bot="canyon-safety-guide"] .canyon-safety-live {
  background: var(--uml-success);
}
[data-bot="canyon-safety-guide"] [role="tab"][aria-selected="true"] {
  background: var(--uml-gold);
  color: var(--uml-gold-ink);
  border-color: var(--uml-gold);
}
[data-bot="canyon-safety-guide"] a:focus-visible,
[data-bot="canyon-safety-guide"] button:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="canyon-safety-guide"] .canyon-safety-live {
    animation: canyon-safety-pulse 2.4s ease-out infinite;
  }
  [data-bot="canyon-safety-guide"] a,
  [data-bot="canyon-safety-guide"] button {
    transition: border-color 160ms ease, background-color 160ms ease, color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="canyon-safety-guide"] .canyon-safety-live,
  [data-bot="canyon-safety-guide"] a,
  [data-bot="canyon-safety-guide"] button {
    animation: none !important;
    transition: none !important;
  }
}
@keyframes canyon-safety-pulse {
  0% { transform: scale(1); opacity: 0.9; }
  70% { transform: scale(1.7); opacity: 0; }
  100% { opacity: 0; }
}
`;

const TAB_ICON: Record<SafetyCategoryId, typeof Mountain> = {
  elevation: Mountain,
  river: Waves,
  winter: Snowflake,
  medical: MapPin,
};

function DirectionList({ links }: { links: SafetyLink[] }) {
  if (links.length === 0) return null;
  return (
    <div className="mt-5 grid gap-3 sm:grid-cols-2" data-bot="canyon-safety-directions">
      {links.map((link) => {
        const maps = link.kind === 'maps';
        return (
          <article
            key={link.id}
            className="canyon-safety-well flex flex-col rounded-2xl p-4"
            data-bot={`canyon-safety-place-${link.id}`}
          >
            <p className="uml-kicker">{maps ? 'Planning directions' : 'Official page'}</p>
            <h3 className="mt-2 text-base font-semibold text-[var(--uml-ink)]">{link.label}</h3>
            <p className="mt-1 text-xs text-[var(--uml-muted)]">{link.area}</p>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--uml-muted)]">{link.note}</p>
            <a
              href={link.href}
              target="_blank"
              rel="noreferrer"
              data-bot={maps ? `canyon-safety-map-${link.id}` : `canyon-safety-${link.kind}`}
              aria-label={maps ? `Google Maps directions to ${link.label}` : link.label}
              className={
                maps
                  ? 'uml-gold-btn mt-4 inline-flex w-fit items-center gap-1.5 rounded-full px-4 py-2 text-xs uppercase tracking-[0.14em]'
                  : 'mt-4 inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--uml-line)] px-4 py-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]'
              }
            >
              {maps ? <Navigation className="h-3.5 w-3.5" aria-hidden="true" /> : <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
              {maps ? 'Google Maps' : link.kind === 'udot' ? 'UDOT traffic conditions' : link.kind === 'seasonal' ? 'Seasonal roads' : 'USGS gauge'}
            </a>
          </article>
        );
      })}
    </div>
  );
}

function PanelContent({ brief, category }: { brief: CanyonSafetyBrief; category: SafetyCategoryId }) {
  const links = linksFor(brief, category);
  if (category === 'elevation') {
    return (
      <>
        <p className="text-sm leading-relaxed text-[var(--uml-ink)]">{brief.elevation.headline}</p>
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{brief.elevation.comparison}</p>
        <ul className="canyon-safety-well mt-4 divide-y divide-[var(--uml-line)] rounded-2xl px-4" data-bot="canyon-safety-benches">
          {brief.elevation.benches.map((bench) => (
            <li key={bench.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3" data-bot={`canyon-safety-bench-${bench.id}`}>
              <span>
                <span className="text-sm font-medium text-[var(--uml-ink)]">{bench.name}</span>
                {bench.youAreHere ? <span className="ml-2 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">You are here</span> : null}
                <span className="mt-0.5 block text-xs text-[var(--uml-muted)]">{bench.corridor}</span>
              </span>
              <span className="uml-num text-sm text-[var(--uml-ink)]">{bench.feetLabel}</span>
            </li>
          ))}
        </ul>
        <h3 className="mt-5 text-sm font-semibold text-[var(--uml-ink)]">Hydration</h3>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--uml-muted)]">
          {brief.elevation.hydration.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <h3 className="mt-5 text-sm font-semibold text-[var(--uml-ink)]">First night</h3>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--uml-muted)]">
          {brief.elevation.firstNight.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <DirectionList links={links} />
      </>
    );
  }
  if (category === 'river') {
    return (
      <>
        <p className="text-sm leading-relaxed text-[var(--uml-ink)]">{brief.river.headline}</p>
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{brief.river.detail}</p>
        <p className="canyon-safety-river mt-4 rounded-2xl border bg-[var(--uml-surface-2)] px-4 py-3 text-sm leading-relaxed text-[var(--uml-ink)]">
          {brief.river.coldWater}
        </p>
        <ul className="mt-4 space-y-3" data-bot="canyon-safety-trails">
          {brief.river.trails.map((trail) => (
            <li key={trail.id} className="text-sm leading-relaxed text-[var(--uml-muted)]">
              <span className="font-medium text-[var(--uml-ink)]">{trail.name}</span>
              <span className="uml-num"> · {trail.feetLabel}</span>
              <span className="mt-1 block">{trail.note}</span>
            </li>
          ))}
        </ul>
        <DirectionList links={links} />
      </>
    );
  }
  if (category === 'winter') {
    return (
      <>
        <p className="text-sm font-medium leading-relaxed text-[var(--uml-ink)]">{brief.winter.headline}</p>
        <p className="canyon-safety-well mt-3 rounded-2xl px-4 py-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="canyon-safety-honesty">
          {brief.winter.honesty}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{brief.winter.traction}</p>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--uml-muted)]">
          {brief.winter.published.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <DirectionList links={links} />
      </>
    );
  }
  return (
    <>
      <p className="text-sm leading-relaxed text-[var(--uml-ink)]">{brief.medical.guestGuideLine}</p>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{brief.medical.planning}</p>
      <DirectionList links={links} />
    </>
  );
}

export function CanyonSafetyGuide({ house }: { house: HouseId }) {
  const conditions = usePublicConditions();
  const loading = conditions.kind === 'loading';
  const [tab, setTab] = useState<SafetyCategoryId>('elevation');
  const river = useMemo(() => {
    if (conditions.kind === 'loading') return null;
    if (conditions.kind === 'off') return unreadableRiver(conditions.reason);
    return conditions.data.river;
  }, [conditions]);
  const brief = useMemo(() => canyonSafetyBrief(house, river, { loading }), [house, river, loading]);

  return (
    <section
      className="uml-panel rounded-[28px] p-5 text-[var(--uml-ink)] sm:p-7"
      data-bot="canyon-safety-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={house}
      data-river={brief.river.status}
      aria-label={`Canyon safety and comfort for ${brief.houseName}`}
    >
      <style>{GUIDE_CSS}</style>
      <p className="uml-kicker">Mountain readiness</p>
      <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Canyon safety and comfort</h2>
      <p className="mt-1 text-sm text-[var(--uml-gold)]">{brief.houseName}</p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">{brief.disclaimer}</p>
      <p className="uml-kicker mt-4">From the listing, not live traffic</p>
      <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">{brief.place}</p>

      <p className="canyon-safety-emergency mt-4 rounded-2xl px-4 py-3 text-sm leading-relaxed" data-bot="canyon-safety-emergency">
        {brief.medical.emergency}
      </p>

      <p
        className="canyon-safety-river mt-3 inline-flex max-w-3xl items-center gap-2 rounded-full border px-3 py-1.5 text-xs text-[var(--uml-ink)]"
        role="status"
        aria-live="polite"
        data-bot="canyon-safety-river-status"
        data-river={brief.river.status}
      >
        {brief.river.status === 'live' ? <span className="canyon-safety-live inline-block h-2 w-2 shrink-0 rounded-full" aria-hidden="true" /> : null}
        <span>{brief.river.headline}</span>
      </p>

      <div className="mt-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Safety topics">
        {SAFETY_CATEGORIES.map((category) => {
          const selected = tab === category.id;
          const Icon = TAB_ICON[category.id];
          return (
            <button
              key={category.id}
              type="button"
              role="tab"
              id={`canyon-safety-tab-${category.id}`}
              aria-selected={selected}
              aria-controls={`canyon-safety-panel-${category.id}`}
              data-bot={`canyon-safety-tab-${category.id}`}
              onClick={() => setTab(category.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs text-[var(--uml-muted)]"
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {category.label}
            </button>
          );
        })}
      </div>

      {SAFETY_CATEGORIES.map((category) => (
        <div
          key={category.id}
          role="tabpanel"
          id={`canyon-safety-panel-${category.id}`}
          aria-labelledby={`canyon-safety-tab-${category.id}`}
          hidden={tab !== category.id}
          data-bot={`canyon-safety-panel-${category.id}`}
          tabIndex={0}
          className="mt-5 max-w-3xl"
        >
          <PanelContent brief={brief} category={category.id} />
        </div>
      ))}
    </section>
  );
}
