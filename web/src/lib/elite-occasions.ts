import { houseProfile } from './house-catalog';
import { TRIP_ARCHETYPES } from './house-compare';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

/**
 * Occasion pages.
 *
 * Every sentence is a published fact: a house story, a highlight, or a trip archetype already on the compare page.
 * A page that would need a date we do not publish — a graduation weekend, a festival — is not here.
 */

export type Occasion = {
  slug: string;
  title: string;
  summary: string;
  houses: HouseId[];
};

function archetype(id: string): string {
  return TRIP_ARCHETYPES.find((row) => row.id === id)?.summary ?? '';
}

function buildOccasions(): Occasion[] {
  const ranch = houseProfile('ranch');
  const lindon = houseProfile('lindon');
  const river = houseProfile('river');
  const wedding = ranch.story.find((paragraph) => /wedding/i.test(paragraph)) ?? ranch.story[0] ?? '';
  const venues = ranch.highlights.find((row) => /Walker Farms/i.test(row.detail))?.detail ?? '';
  const pool = lindon.highlights.find((row) => /aquatics|pool/i.test(row.detail))?.detail ?? '';
  const byu = lindon.highlights.find((row) => /BYU/i.test(row.detail))?.detail ?? '';
  const riverfront = river.highlights.find((row) => /Provo River|Vivian/i.test(row.detail))?.detail ?? river.tagline;
  return [
    {
      slug: 'sundance-ski',
      title: 'Sundance and the canyon',
      summary: archetype('ski'),
      houses: ['river'],
    },
    {
      slug: 'family-reunion',
      title: 'Family reunions',
      summary: archetype('reunion'),
      houses: ['river', 'ranch'],
    },
    {
      slug: 'wedding-weekend',
      title: 'Wedding weekends',
      summary: [wedding, venues].filter(Boolean).join(' '),
      houses: ['ranch', 'river'],
    },
    {
      slug: 'byu-and-uvu',
      title: 'BYU and UVU',
      summary: [byu, pool, archetype('family-swim')].filter(Boolean).join(' '),
      houses: ['lindon', 'ranch'],
    },
    {
      slug: 'work-retreat',
      title: 'Work retreats',
      summary: archetype('retreat'),
      houses: ['river', 'ranch'],
    },
    {
      slug: 'provo-river',
      title: 'On the Provo River',
      summary: `${river.tagline} ${riverfront}`.trim(),
      houses: ['river'],
    },
  ];
}

export const OCCASIONS: readonly Occasion[] = buildOccasions();

export function occasionBySlug(slug: string): Occasion | null {
  return OCCASIONS.find((row) => row.slug === slug) ?? null;
}

export function occasionHref(slug: string): string {
  return `/stays/${slug}/`;
}

/** Sleep line for a card on an occasion page. Counts come from `SLEEPS`, not from the page. */
export function occasionSleepLine(houses: readonly HouseId[]): string {
  if (houses.includes('river') && houses.includes('ranch')) {
    return `The River House sleeps ${SLEEPS.river}. The Ranch House sleeps ${SLEEPS.ranch}. Together they sleep ${SLEEPS_TOGETHER}.`;
  }
  return houses
    .map((house) => {
      const name = house === 'river' ? 'The River House' : house === 'ranch' ? 'The Ranch House' : 'The Lindon House';
      return `${name} sleeps ${SLEEPS[house]}.`;
    })
    .join(' ');
}
