import { housePageHref } from '../lib/house-page';
import { houseProfile } from '../lib/house-catalog';
import { occasionBySlug, occasionHref, occasionSleepLine, OCCASIONS } from '../lib/elite-occasions';
import { hostDeskHref } from '../lib/elite-front';

const NAMES = { river: 'The River House', ranch: 'The Ranch House', lindon: 'The Lindon House' } as const;

export function OccasionSite({ slug }: { slug: string | null }) {
  if (!slug) {
    return (
      <main className="min-h-screen bg-[var(--uml-bg)] px-5 py-12 text-[var(--uml-ink)]" data-bot="occasion-index">
        <p className="uml-kicker">Utah Mountain Luxury</p>
        <h1 className="mt-2 font-display text-5xl">Stays</h1>
        <ul className="mt-8 space-y-4">
          {OCCASIONS.map((page) => (
            <li key={page.slug}>
              <a href={occasionHref(page.slug)} className="font-display text-3xl underline">{page.title}</a>
              <p className="mt-1 max-w-2xl text-sm text-[var(--uml-muted)]">{page.summary}</p>
            </li>
          ))}
        </ul>
        <a href="/houses/" className="mt-8 inline-block text-sm underline">The houses</a>
      </main>
    );
  }
  const page = occasionBySlug(slug);
  if (!page) {
    return (
      <main className="min-h-screen px-5 py-12" data-bot="occasion-missing">
        <p>That stay is not listed.</p>
        <a href="/stays/" className="mt-4 inline-block underline">All stays</a>
      </main>
    );
  }
  return (
    <main className="min-h-screen bg-[var(--uml-bg)] px-5 py-12 text-[var(--uml-ink)]" data-bot="occasion-page" data-slug={page.slug}>
      <a href="/stays/" className="text-sm underline">All stays</a>
      <h1 className="mt-4 font-display text-5xl">{page.title}</h1>
      <p className="mt-4 max-w-2xl text-[var(--uml-muted)]">{page.summary}</p>
      <p className="mt-4 max-w-2xl text-sm" data-bot="occasion-sleeps">{occasionSleepLine(page.houses)}</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {page.houses.map((house) => (
          <li key={house} className="uml-panel rounded-3xl p-5">
            <p className="font-display text-3xl">{NAMES[house]}</p>
            <p className="mt-2 text-sm text-[var(--uml-muted)]">{houseProfile(house).tagline}</p>
            <a href={housePageHref(house)} className="uml-gold-btn mt-4 inline-block rounded-full px-4 py-2 text-xs uppercase tracking-[0.16em]">
              See dates
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-xs text-[var(--uml-muted)]">
        Dates and the price are on the house page. This page does not hold a night.
      </p>
      <a href={hostDeskHref()} className="mt-6 inline-block text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]">Host desk</a>
    </main>
  );
}
