import { SLEEPS } from '../../src/lib/house-stay';
import { firstPaintInner } from '../../src/lib/elite-paint';
import { occasionBySlug } from '../../src/lib/elite-occasions';
import { propertyBySlug, propertyPagePath, propertyPages } from '../../src/content/properties';
import type { HouseId } from '../../src/lib/market/types';

export type EdgeSeoMeta = {
  title: string;
  description: string;
  canonical: string;
  image: string;
  imageAlt: string;
  jsonLd: Record<string, unknown>[];
};

const HOUSE_SEO: Record<
  HouseId,
  {
    name: string;
    title: string;
    description: string;
    imagePath: string;
    imageAlt: string;
    streetAddress: string;
    locality: string;
    postalCode: string;
    bedrooms: number;
  }
> = {
  river: {
    name: 'The River House',
    title: `The River House · Provo Canyon Luxury Lodge (Sleeps ${SLEEPS.river}) | Utah Mountain Luxury`,
    description: `Direct-booking riverfront lodge at Vivian Park in Provo Canyon, Utah — 10 minutes below Sundance Mountain Resort. Sleeps ${SLEEPS.river} across 9 bedrooms and 7 baths with Provo River frontage, hot tub, barrel sauna, two kitchens, and heated game garage. No platform fee.`,
    imagePath: '/houses/river/exterior-01.jpg',
    imageAlt: 'The River House luxury lodge on the Provo River at Vivian Park in Provo Canyon, Utah',
    streetAddress: 'Vivian Park, Provo Canyon',
    locality: 'Provo',
    postalCode: '84604',
    bedrooms: 9,
  },
  ranch: {
    name: 'The Ranch House',
    title: `The Ranch House · Utah Valley Group Estate (Sleeps ${SLEEPS.ranch}) | Utah Mountain Luxury`,
    description: `Spacious group retreat in Lindon, Utah — 15 minutes from Provo Canyon and BYU. Sleeps ${SLEEPS.ranch} across 8 bedrooms with private hot tub, theater and arcade game room, fire pit, and fenced yard. Book direct with zero platform fee.`,
    imagePath: '/houses/ranch/outdoors-01.jpg',
    imageAlt: 'The Ranch House outdoor pergola hot tub and patio at night in Lindon, Utah',
    streetAddress: '270 East Center Street',
    locality: 'Lindon',
    postalCode: '84042',
    bedrooms: 8,
  },
  lindon: {
    name: 'The Lindon House',
    title: `The Lindon House · Family Vacation Home (Sleeps ${SLEEPS.lindon}) | Utah Mountain Luxury`,
    description: `Bright family vacation home across from the Lindon Aquatics Center in Utah Valley, minutes from Provo Canyon and Utah Lake. Sleeps ${SLEEPS.lindon} across 4 bedrooms. Book direct with no platform service fee.`,
    imagePath: '/houses/lindon/living-01.jpg',
    imageAlt: 'The Lindon House living room with floor-to-ceiling stone fireplace in Lindon, Utah',
    streetAddress: '143 Harcliff Circle',
    locality: 'Lindon',
    postalCode: '84042',
    bedrooms: 4,
  },
};

/**
 * Resolve server-side SEO metadata for public HTML routes so Googlebot, Meta/Google Ads crawlers,
 * iMessage, and AI search see accurate house-specific titles, OpenGraph cards, canonicals, and
 * VacationRental JSON-LD on the initial HTML response before client JS runs.
 */
export function resolveEdgeSeo(pathname: string, search: string, origin: string): EdgeSeoMeta | null {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  let houseId: HouseId | null = null;
  const houseMatch = /^\/houses\/(river|ranch|lindon)$/.exec(clean);
  if (houseMatch) {
    houseId = houseMatch[1] as HouseId;
  } else if (clean === '/book') {
    const q = params.get('house');
    if (q === 'river' || q === 'ranch' || q === 'lindon') houseId = q;
  }

  if (houseId) {
    const h = HOUSE_SEO[houseId];
    const canonical = `${origin}/houses/${houseId}/`;
    const image = `${origin}${h.imagePath}`;
    return {
      title: h.title,
      description: h.description,
      canonical,
      image,
      imageAlt: h.imageAlt,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'VacationRental',
          identifier: `uml-${houseId}`,
          name: h.name,
          description: h.description,
          url: canonical,
          image: [image, `${origin}/houses/${houseId}.jpg`],
          brand: { '@type': 'Brand', name: 'Utah Mountain Luxury' },
          address: {
            '@type': 'PostalAddress',
            streetAddress: h.streetAddress,
            addressLocality: h.locality,
            addressRegion: 'UT',
            postalCode: h.postalCode,
            addressCountry: 'US',
          },
          containsPlace: {
            '@type': 'Accommodation',
            occupancy: { '@type': 'QuantitativeValue', value: SLEEPS[houseId] },
            numberOfBedrooms: h.bedrooms,
          },
          checkinTime: '16:00',
          checkoutTime: '11:00',
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Houses', item: `${origin}/houses/` },
            { '@type': 'ListItem', position: 2, name: h.name, item: canonical },
          ],
        },
      ],
    };
  }

  if (clean === '/houses' || clean === '/book') {
    const canonical = `${origin}/houses/`;
    const image = `${origin}/houses/river/exterior-01.jpg`;
    return {
      title: `Provo Canyon & Sundance Group Vacation Rentals (Sleeps up to ${SLEEPS.river}) | Utah Mountain Luxury`,
      description: `Book direct with Utah Mountain Luxury — The River House in Provo Canyon (sleeps ${SLEEPS.river}, 10 min from Sundance), The Ranch House (sleeps ${SLEEPS.ranch}), and The Lindon House (sleeps ${SLEEPS.lindon}). Zero platform fees.`,
      canonical,
      image,
      imageAlt: 'The River House in Provo Canyon, Utah',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'Utah Mountain Luxury Vacation Homes',
          itemListElement: (['river', 'ranch', 'lindon'] as const).map((id, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: HOUSE_SEO[id].name,
            url: `${origin}/houses/${id}/`,
          })),
        },
      ],
    };
  }

  if (clean === '/' || clean === '/stays' || clean.startsWith('/stays/')) {
    const slug = clean.startsWith('/stays/') ? clean.slice('/stays/'.length) : '';
    const page = slug ? occasionBySlug(slug) : null;
    if (slug && !page) return null;
    const canonical = page ? `${origin}/stays/${page.slug}/` : clean === '/stays' ? `${origin}/stays/` : `${origin}/`;
    const title = page ? `${page.title} | Utah Mountain Luxury` : 'Utah Mountain Luxury · Provo Canyon & Sundance Vacation Rentals';
    const description = page
      ? page.summary
      : `Book direct with Utah Mountain Luxury — The River House in Provo Canyon (sleeps ${SLEEPS.river}), The Ranch House (sleeps ${SLEEPS.ranch}), and The Lindon House (sleeps ${SLEEPS.lindon}).`;
    return {
      title,
      description,
      canonical,
      image: `${origin}/houses/river/exterior-01.jpg`,
      imageAlt: 'The River House in Provo Canyon, Utah',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': page ? 'WebPage' : 'WebSite',
          name: title,
          description,
          url: canonical,
        },
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          itemListElement: (page ? page.houses : (['river', 'ranch', 'lindon'] as const)).map((id, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: id === 'river' ? 'The River House' : id === 'ranch' ? 'The Ranch House' : 'The Lindon House',
            url: `${origin}/houses/${id}/`,
          })),
        },
      ],
    };
  }

  const propertySlug = /^\/properties\/([a-z0-9-]+)$/.exec(clean)?.[1];
  if (propertySlug) {
    const property = propertyBySlug(propertySlug);
    if (!property) return null;
    const imagePath = property.photos[0]?.src ?? '/houses/river/exterior-01.jpg';
    const canonical = `${origin}${propertyPagePath(property.slug)}`;
    return {
      title: `${property.name} | Utah Mountain Luxury`,
      description: property.description,
      canonical,
      image: `${origin}${imagePath}`,
      imageAlt: property.photos[0]?.alt ?? property.name,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: property.name,
          description: property.description,
          url: canonical,
        },
      ],
    };
  }

  if (clean === '/properties') {
    const canonical = `${origin}/properties/`;
    return {
      title: 'Properties | Utah Mountain Luxury',
      description: 'A gallery page for each Utah Mountain Luxury house.',
      canonical,
      image: `${origin}/houses/river/exterior-01.jpg`,
      imageAlt: 'The River House in Provo Canyon, Utah',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'Utah Mountain Luxury properties',
          itemListElement: propertyPages().map((property, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: property.name,
            url: `${origin}${propertyPagePath(property.slug)}`,
          })),
        },
      ],
    };
  }

  return null;
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

type RewriterElement = {
  setAttribute: (name: string, val: string) => void;
  setInnerContent: (val: string, opts?: { html?: boolean }) => void;
  append: (html: string, opts?: { html?: boolean }) => void;
};

interface EdgeRewriter {
  on(selector: string, handler: { element?: (el: RewriterElement) => void }): EdgeRewriter;
  transform(res: Response): Response;
}

/**
 * Rewrite HTML responses for `/houses/*` and `/book/*` using Cloudflare's streaming `HTMLRewriter`
 * when available in the runtime, falling back cleanly if `HTMLRewriter` is absent in Node unit tests.
 */
export function rewritePublicPageSeo(response: Response, url: URL): Response {
  const contentType = response.headers.get('content-type') ?? '';
  if (response.status !== 200 || !contentType.includes('text/html')) return response;

  const seo = resolveEdgeSeo(url.pathname, url.search, url.origin);
  if (!seo) return response;

  const Rewriter = (globalThis as unknown as { HTMLRewriter?: new () => EdgeRewriter }).HTMLRewriter;
  if (!Rewriter) return response;

  const ldScripts = seo.jsonLd
    .map((block) => `<script type="application/ld+json" data-edge-seo="1">${JSON.stringify(block)}</script>`)
    .join('');

  return new Rewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(seo.title);
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute('content', seo.description);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', seo.title);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute('content', seo.description);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', seo.canonical);
      },
    })
    .on('meta[property="og:image"]', {
      element(el) {
        el.setAttribute('content', seo.image);
      },
    })
    .on('meta[property="og:image:alt"]', {
      element(el) {
        el.setAttribute('content', seo.imageAlt);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute('content', seo.title);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute('content', seo.description);
      },
    })
    .on('meta[name="twitter:image"]', {
      element(el) {
        el.setAttribute('content', seo.image);
      },
    })
    .on('head', {
      element(el) {
        el.append(`<link rel="canonical" href="${escapeAttr(seo.canonical)}" />${ldScripts}`, { html: true });
      },
    })
    .on('#root', {
      element(el) {
        el.setInnerContent(firstPaintInner(url.pathname), { html: true });
      },
    })
    .transform(response);
}
