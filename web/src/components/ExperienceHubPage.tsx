import { lazy, Suspense, useEffect } from 'react';
import { BrandMark } from './BrandMark';

const WeddingBlockStudio = lazy(() =>
  import('./WeddingBlockStudio').then((m) => ({ default: m.WeddingBlockStudio })),
);
const FamilyAdventureDeck = lazy(() =>
  import('./FamilyAdventureDeck').then((m) => ({ default: m.FamilyAdventureDeck })),
);
const SkiTripConcierge = lazy(() =>
  import('./SkiTripConcierge').then((m) => ({ default: m.SkiTripConcierge })),
);
const ProvoRiverGuideStudio = lazy(() =>
  import('./ProvoRiverGuideStudio').then((m) => ({ default: m.ProvoRiverGuideStudio })),
);
import { GuestThemeToggle } from './GuestThemeToggle';
import { canonicalOriginFor } from '../lib/domain-cutover';
import { isFeatureLive, useSiteControl } from '../lib/site-control-client';
import {
  experienceHub,
  experienceHubSchema,
  experienceHubs,
  experienceIndexSchema,
  experienceQuotePath,
  experienceShare,
  parseExperiencePath,
  type ExperienceHub,
  type ExperiencePhoto,
} from '../lib/experience-hubs';
import { applyPublicShare } from '../lib/house-page';

function readOrigin(): string {
  if (typeof window === 'undefined') return canonicalOriginFor('');
  return canonicalOriginFor(window.location.hostname);
}

function Photo({
  photo,
  className,
  priority = false,
}: {
  photo: ExperiencePhoto;
  className: string;
  priority?: boolean;
}) {
  if (!photo.src) return null;
  return (
    <img
      src={photo.src}
      srcSet={photo.srcSet}
      sizes={photo.sizes}
      alt={photo.caption}
      className={className}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding={priority ? 'sync' : 'async'}
    />
  );
}

function JsonLd({ blocks }: { blocks: Record<string, unknown>[] }) {
  return (
    <>
      {blocks.map((schema) => (
        <script
          key={String(schema['@type'])}
          type="application/ld+json"
          data-bot={`experience-schema-${String(schema['@type']).toLowerCase()}`}
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
    </>
  );
}

function HubHeader({ current }: { current: 'index' | string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--uml-line)] bg-[color-mix(in_srgb,var(--uml-bg)_92%,transparent)] text-[var(--uml-ink)] backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <a href="/houses/" className="flex min-w-0 items-center gap-2 text-sm" data-bot="experience-back">
          <BrandMark />
          <span className="truncate font-display text-lg tracking-wide">Utah Mountain Luxury</span>
        </a>
        <nav className="flex items-center gap-2" aria-label="Experience pages">
          <a
            href="/experiences/"
            aria-current={current === 'index' ? 'page' : undefined}
            className="uml-kicker hidden sm:inline"
            data-bot="experience-nav-index"
          >
            Experiences
          </a>
          <a href="/houses/" className="uml-kicker hidden sm:inline" data-bot="experience-nav-houses">
            Houses
          </a>
          <GuestThemeToggle />
        </nav>
      </div>
    </header>
  );
}

function DistanceList({ hub }: { hub: ExperienceHub }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6" data-bot="experience-distances">
      <p className="uml-kicker">Planning drives</p>
      <h2 className="mt-2 font-display text-4xl text-[var(--uml-ink)]">Distances we actually publish</h2>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Minutes are typical planning figures from the canyon map. They are not live traffic.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {hub.distances.map((stop) => (
          <li key={`${stop.place}-${stop.house}`} className="uml-panel rounded-3xl p-5" data-bot="experience-distance">
            <p className="uml-kicker">{stop.from}</p>
            <p className="mt-2 font-display text-3xl text-[var(--uml-ink)]">
              {stop.minutes === 0 ? (
                <span>At the house</span>
              ) : (
                <>
                  <span className="uml-num">{stop.minutes}</span>
                  <span className="ml-2 text-lg text-[var(--uml-muted)]">min</span>
                </>
              )}
              {stop.miles != null ? (
                <span className="ml-3 text-lg text-[var(--uml-muted)]">
                  <span className="uml-num">{stop.miles}</span> mi
                </span>
              ) : null}
            </p>
            <h3 className="mt-2 text-base text-[var(--uml-ink)]">{stop.place}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{stop.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HouseCards({ hub }: { hub: ExperienceHub }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-4 sm:px-6" data-bot="experience-houses">
      <p className="uml-kicker">Stay in</p>
      <h2 className="mt-2 font-display text-4xl text-[var(--uml-ink)]">The houses for this trip</h2>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {hub.houses.map((house) => (
          <article key={house.id} className="uml-panel overflow-hidden rounded-3xl" data-bot={`experience-house-${house.id}`}>
            <a href={house.href} className="block">
              <Photo photo={house.photo} className="h-64 w-full object-cover sm:h-80" />
            </a>
            <div className="p-5 sm:p-6">
              <h3 className="font-display text-3xl text-[var(--uml-ink)]">
                <a href={house.href}>{house.name}</a>
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{house.tagline}</p>
              <p className="mt-3 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">{house.scale}</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {house.amenities.map((item) => (
                  <li key={item} className="rounded-full border border-[var(--uml-line)] px-3 py-1 text-xs text-[var(--uml-ink)]">
                    {item}
                  </li>
                ))}
              </ul>
              <ul className="mt-4 space-y-2 text-sm leading-relaxed text-[var(--uml-muted)]">
                {house.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <a href={house.href} className="mt-5 inline-block text-sm text-[var(--uml-gold)] underline" data-bot="experience-house-link">
                View {house.name}
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function FaqList({ hub }: { hub: ExperienceHub }) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6" data-bot="experience-faq">
      <p className="uml-kicker">Questions</p>
      <h2 className="mt-2 font-display text-4xl text-[var(--uml-ink)]">Before you choose dates</h2>
      <div className="mt-6 divide-y divide-[var(--uml-line)] border-y border-[var(--uml-line)]">
        {hub.faq.map((item) => (
          <details key={item.question} className="group py-4">
            <summary className="cursor-pointer list-none font-display text-2xl text-[var(--uml-ink)] [&::-webkit-details-marker]:hidden">
              <span className="mr-3 text-[var(--uml-gold)] group-open:hidden" aria-hidden="true">
                +
              </span>
              <span className="mr-3 hidden text-[var(--uml-gold)] group-open:inline" aria-hidden="true">
                –
              </span>
              {item.question}
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function StayCta({ hub }: { hub: ExperienceHub }) {
  const primary = hub.houses.find((house) => house.id === hub.primaryHouse) ?? hub.houses[0];
  return (
    <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6" data-bot="experience-cta">
      <div className="uml-panel rounded-3xl px-6 py-8 sm:px-10">
        <p className="uml-kicker">Dates</p>
        <h2 className="mt-2 max-w-xl font-display text-4xl text-[var(--uml-ink)]">Explore dates, then request the stay</h2>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--uml-muted)]">
          A quote does not charge a card. A request holds the dates for 30 minutes while we reply.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href={experienceQuotePath(hub.primaryHouse)} className="uml-gold-btn rounded-full px-5 py-2.5 text-[11px] uppercase tracking-[0.14em]" data-bot="experience-explore-dates">
            Explore dates
          </a>
          {primary ? (
            <a href={primary.href} className="rounded-full border border-[var(--uml-line)] px-5 py-2.5 text-[11px] uppercase tracking-[0.14em] text-[var(--uml-ink)]" data-bot="experience-request-stay">
              Request a stay
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function Related({ current }: { current: string }) {
  const others = experienceHubs().filter((hub) => hub.slug !== current);
  return (
    <nav className="mx-auto max-w-6xl px-4 pb-20 sm:px-6" aria-label="More experiences" data-bot="experience-related">
      <p className="uml-kicker">Also in the canyon</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-3">
        {others.map((hub) => (
          <li key={hub.slug}>
            <a href={hub.path} className="uml-panel block rounded-2xl p-4 text-sm text-[var(--uml-ink)]" data-bot={`experience-related-${hub.slug}`}>
              <span className="uml-kicker">{hub.kicker}</span>
              <span className="mt-2 block font-display text-2xl leading-tight">{hub.headline}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ExperienceArticle({ hub }: { hub: ExperienceHub }) {
  const origin = readOrigin();
  return (
    <div className="min-h-screen bg-[var(--uml-bg)] text-[var(--uml-ink)]" data-bot="experience-hub" data-experience={hub.slug}>
      <p className="sr-only" data-bot="page-share">
        {hub.seoTitle}
      </p>
      <JsonLd blocks={experienceHubSchema(hub.slug, origin)} />
      <HubHeader current={hub.slug} />
      <section className="relative min-h-[78vh] bg-[#07110f] text-[#f4f1ea]" data-bot="experience-hero">
        <Photo photo={hub.hero} priority className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07110f] via-[#07110f]/72 to-[#07110f]/30" />
        <div className="relative mx-auto flex min-h-[78vh] max-w-6xl flex-col justify-end px-4 pb-12 pt-28 sm:px-6">
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#d4b56a]">{hub.kicker}</p>
          <h1 className="mt-3 max-w-4xl font-display text-5xl leading-[0.95] sm:text-7xl">{hub.headline}</h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#f4f1ea]/88 sm:text-lg">{hub.lede}</p>
        </div>
      </section>
      <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6" data-bot="experience-essay">
        {hub.essay.map((section) => (
          <section key={section.heading} className="mt-12 first:mt-0">
            <h2 className="font-display text-4xl text-[var(--uml-ink)]">{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 48)} className="mt-4 text-base leading-relaxed text-[var(--uml-muted)]">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </article>
      <DistanceList hub={hub} />
      <HouseCards hub={hub} />
      {hub.slug === 'utah-wedding-group-stays' ? (
        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6" data-bot="experience-interactive-studio">
          <Suspense fallback={null}>
            <WeddingBlockStudio house="compound" />
          </Suspense>
        </section>
      ) : hub.slug === 'provo-canyon-family-reunions' ? (
        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6" data-bot="experience-interactive-studio">
          <Suspense fallback={null}>
            <FamilyAdventureDeck house="ranch" />
          </Suspense>
        </section>
      ) : hub.slug === 'sundance-ski-lodging' ? (
        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6" data-bot="experience-interactive-studio">
          <Suspense fallback={null}>
            <SkiTripConcierge house="river" />
          </Suspense>
        </section>
      ) : hub.slug === 'provo-river-fly-fishing' ? (
        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6" data-bot="experience-interactive-studio">
          <Suspense fallback={null}>
            <ProvoRiverGuideStudio house="river" />
          </Suspense>
        </section>
      ) : null}
      <FaqList hub={hub} />
      <StayCta hub={hub} />
      <Related current={hub.slug} />
    </div>
  );
}

function ExperienceIndex() {
  const origin = readOrigin();
  const hubs = experienceHubs();
  const share = experienceShare('index', origin);
  return (
    <div className="min-h-screen bg-[var(--uml-bg)] text-[var(--uml-ink)]" data-bot="experience-hub" data-experience="index">
      <p className="sr-only" data-bot="page-share">
        {share.title}
      </p>
      <JsonLd blocks={experienceIndexSchema(origin)} />
      <HubHeader current="index" />
      <section className="mx-auto max-w-6xl px-4 pb-8 pt-14 sm:px-6 sm:pt-20" data-bot="experience-index">
        <p className="uml-kicker">Editorial destinations</p>
        <h1 className="mt-3 max-w-3xl font-display text-5xl leading-[0.95] sm:text-7xl">Four ways into the canyon</h1>
        <p className="mt-6 max-w-2xl text-base leading-relaxed text-[var(--uml-muted)] sm:text-lg">{share.description}</p>
      </section>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-20 sm:px-6">
        {hubs.map((hub, index) => (
          <article key={hub.slug} className="uml-panel overflow-hidden rounded-3xl lg:grid lg:grid-cols-2" data-bot={`experience-card-${hub.slug}`}>
            <a href={hub.path} className={index % 2 === 1 ? 'lg:order-2' : undefined}>
              <Photo photo={hub.hero} className="h-72 w-full object-cover lg:h-full lg:min-h-[22rem]" priority={index === 0} />
            </a>
            <div className="flex flex-col justify-center p-6 sm:p-8">
              <p className="uml-kicker">{hub.kicker}</p>
              <h2 className="mt-3 font-display text-4xl leading-tight text-[var(--uml-ink)]">
                <a href={hub.path}>{hub.headline}</a>
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[var(--uml-muted)]">{hub.description}</p>
              <a href={hub.path} className="mt-6 text-sm text-[var(--uml-gold)] underline" data-bot="experience-card-link">
                Read the collection
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/**
 * `/experiences/` index, or one `/experiences/:slug/` editorial landing page.
 * Pass `pathname` when the router already has it; otherwise the browser location is used.
 */
export function ExperienceHubPage({ pathname }: { pathname?: string }) {
  const enabled = isFeatureLive(useSiteControl(), 'destination-seo-hubs-cutover');
  const path = pathname ?? (typeof window === 'undefined' ? '/experiences/' : window.location.pathname);
  const parsed = parseExperiencePath(path);

  useEffect(() => {
    if (!enabled || parsed == null || typeof window === 'undefined') return undefined;
    const origin = canonicalOriginFor(window.location.hostname);
    return applyPublicShare(experienceShare(parsed, origin));
  }, [parsed, enabled]);

  if (parsed == null) return null;
  if (!enabled) return (
    <main className="mx-auto max-w-xl px-6 py-20 text-[var(--uml-ink)]">
      <BrandMark />
      <h1 className="mt-6 font-display text-4xl">Explore Utah Mountain Luxury</h1>
      <a className="uml-nav mt-6 inline-block" href="/houses/#group-consensus">Browse houses and plan your trip</a>
    </main>
  );
  if (parsed === 'index') return <ExperienceIndex />;
  const hub = experienceHub(parsed);
  if (!hub) return null;
  return <ExperienceArticle hub={hub} />;
}
