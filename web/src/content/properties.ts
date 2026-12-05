import { houseGallery, photoSrcSet } from '../lib/house-photos';
import type { HouseId } from '../lib/market/types';

/**
 * One entry in `PROPERTY_PAGES` is one shareable page.
 *
 * The address is `/properties/<slug>/` (for example `/properties/ranch/`).
 * Copy a block, fill it in, and put photo files in `web/public`. An empty
 * `photos` list shows placeholder frames until the files are added.
 *
 * `booking.house` is `river`, `ranch`, or `lindon` when the request should
 * land on that house's calendar. `booking.href` is a `mailto:` or `https:`
 * link for a property that is not on the calendar yet. One of the two is
 * required. The page itself always has the calendar and the request form.
 *
 * {
 *   slug: 'new-cabin',
 *   name: 'The New Cabin',
 *   description: 'Two or three sentences a guest can read in one breath.',
 *   photos: [{ src: '/houses/new-cabin/exterior-01.jpg', alt: 'Front of the cabin' }],
 *   booking: { house: 'ranch' },
 * }
 */

export type PropertyPhoto = {
  src: string;
  alt: string;
};

export type PropertyBooking = {
  house?: HouseId;
  href?: string;
};

export type PropertyPage = {
  slug: string;
  name: string;
  /** A few sentences. This is the only description on the page. */
  description: string;
  photos: PropertyPhoto[];
  /** Other slugs that open this same page. The address bar keeps `slug`. */
  aliases?: string[];
  booking: PropertyBooking;
};

export type GalleryFrame =
  | { kind: 'photo'; src: string; alt: string }
  | { kind: 'slot'; key: string };

/** Placeholder frames when a property has no photos yet. */
export const EMPTY_GALLERY_SLOTS = 8;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function galleryPhotos(house: HouseId): PropertyPhoto[] {
  return houseGallery(house).map((photo) => ({ src: photo.src, alt: photo.caption }));
}

export const PROPERTY_PAGES: PropertyPage[] = [
  {
    slug: 'river',
    name: 'The River House',
    description:
      'The River House is a lodge on the Provo River at Vivian Park, where the paved canyon trail ends. King beds and bunks sleep a full group, with a great room, two kitchens, a hot tub, and a barrel sauna. Sundance is a short drive up the canyon. Drawings in the gallery are labeled as drawings.',
    photos: galleryPhotos('river'),
    aliases: ['provo-riverhouse', 'riverhouse'],
    booking: { house: 'river' },
  },
  {
    slug: 'ranch',
    name: 'The Ranch House',
    description:
      'The Ranch House is a group house in Lindon, with a game room, a big yard, and a hot tub under the pergola. Six bedrooms have king beds, and the lower level holds a pool table, theater seating, and a bar. It sits a short drive from BYU.',
    photos: galleryPhotos('ranch'),
    aliases: ['ranch-house'],
    booking: { house: 'ranch' },
  },
  {
    slug: 'lindon',
    name: 'The Lindon House',
    description:
      'The Lindon House is a remodeled family home across the street from the Lindon Aquatics Center. A stone fireplace and a mountain view sit with four bedrooms and a downstairs suite. BYU and the mouth of Provo Canyon are a short drive away.',
    photos: galleryPhotos('lindon'),
    aliases: ['lindon-house'],
    booking: { house: 'lindon' },
  },
];

export function propertyPages(): PropertyPage[] {
  return PROPERTY_PAGES;
}

/** The canonical path, with the trailing slash the host serves. */
export function propertyPagePath(slug: string): string {
  return `/properties/${slug}/`;
}

export function propertyBySlug(slug: string): PropertyPage | null {
  const key = slug.trim().toLowerCase();
  return PROPERTY_PAGES.find((page) => page.slug === key || page.aliases?.includes(key)) ?? null;
}

/**
 * The host that actually serves the gallery. utahmountainluxury.com still points at the old site,
 * so a link copied from there would 404.
 */
export const PROPERTY_SHARE_ORIGIN = 'https://wilhite-portfolio.pages.dev';

/** The address to send for one property. An alias resolves to the canonical page. An unknown slug is null. */
export function propertyShareUrl(slug: string): string | null {
  const page = propertyBySlug(slug);
  if (!page) return null;
  return `${PROPERTY_SHARE_ORIGIN}${propertyPagePath(page.slug)}`;
}

export function propertyShareCatalog(): Array<{ slug: string; name: string; url: string }> {
  return propertyPages().flatMap((page) => {
    const url = propertyShareUrl(page.slug);
    return url ? [{ slug: page.slug, name: page.name, url }] : [];
  });
}

/** What Muse, Amanda, and the co-host are told when Brandon asks for a link to send. */
export function propertyShareInstructions(): string {
  const lines = propertyShareCatalog().map((page) => `${page.name}: ${page.url}`);
  return [
    'Gallery share links. When Brandon asks for a property link, or asks you to send one to someone, use one of these exact URLs. Do not invent a path.',
    ...lines,
    'These also open the same page: /properties/riverhouse/, /properties/provo-riverhouse/, /properties/ranch-house/, and /properties/lindon-house/. /properties/river-house/ is not a page.',
    'utahmountainluxury.com does not serve these pages. Do not send that host.',
    'To email a link, call gmail_service with action draft_reply. Put the recipient he named in to, and put this exact URL in the body. Tell him the draft is ready.',
  ].join('\n');
}

/** Real photos, or placeholder frames when the list is still empty. */
export function galleryFrames(photos: readonly PropertyPhoto[]): GalleryFrame[] {
  if (photos.length > 0) {
    return photos.map((photo) => ({ kind: 'photo', src: photo.src, alt: photo.alt }));
  }
  return Array.from({ length: EMPTY_GALLERY_SLOTS }, (_, index) => ({ kind: 'slot', key: `slot-${index + 1}` }));
}

/**
 * Responsive sources for the curated house JPEGs.
 * Any other file is left as a plain `src`, so a new photo works before variants exist.
 */
export function propertyImageAttrs(src: string): { srcSet?: string; sizes?: string } {
  if (!/^\/houses\/(river|ranch|lindon)\/[a-z0-9-]+\.jpe?g$/i.test(src)) return {};
  return photoSrcSet(src, '(max-width: 700px) 100vw, 33vw');
}

/** Content mistakes that would publish a broken or unsafe page. Empty means the registry is usable. */
export function propertyPageProblems(): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const page of PROPERTY_PAGES) {
    if (!SLUG.test(page.slug)) problems.push(`${page.slug} is not a url slug`);
    if (seen.has(page.slug)) problems.push(`duplicate slug ${page.slug}`);
    seen.add(page.slug);
    for (const alias of page.aliases ?? []) {
      if (!SLUG.test(alias) || alias === page.slug || seen.has(alias)) problems.push(`bad alias ${alias}`);
      seen.add(alias);
    }
    if (page.name.trim().length < 3) problems.push(`${page.slug} needs a name`);
    const sentences = page.description.split(/[.!?]+/).filter((part) => part.trim().length > 0);
    if (sentences.length < 2 || sentences.length > 5) problems.push(`${page.slug} description should be a few sentences`);
    if (page.description.length > 600) problems.push(`${page.slug} description is too long`);
    if (/\$|door\s*code|wi-?fi|password/i.test(`${page.name} ${page.description}`)) {
      problems.push(`${page.slug} description is not guest-safe`);
    }
    for (const photo of page.photos) {
      if (!photo.src.startsWith('/') || photo.src.includes('..') || !photo.alt.trim()) {
        problems.push(`${page.slug} has a photo without a public path or a caption`);
      }
    }
    const href = page.booking.href?.trim() ?? '';
    if (href && !/^(https:\/\/|mailto:)/i.test(href)) problems.push(`${page.slug} booking link must be https or mailto`);
    if (!page.booking.house && !href) problems.push(`${page.slug} needs a booking house or a booking link`);
  }
  return problems;
}
