import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { cardAmenities, houseProfile } from './house-catalog';
import { housePageHref, type PublicShare } from './house-page';
import { houseGallery, photoSrcSet } from './house-photos';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export const EXPERIENCE_SLUGS = [
  'sundance-ski-lodging',
  'provo-canyon-family-reunions',
  'utah-wedding-group-stays',
  'provo-river-fly-fishing',
] as const;

export type ExperienceSlug = (typeof EXPERIENCE_SLUGS)[number];

export type ExperiencePhoto = {
  src: string;
  caption: string;
  srcSet?: string;
  sizes?: string;
};

export type ExperienceDistance = {
  place: string;
  from: string;
  house: HouseId;
  minutes: number;
  miles: number | null;
  detail: string;
};

export type ExperienceHouseCard = {
  id: HouseId;
  name: string;
  href: string;
  tagline: string;
  scale: string;
  amenities: string[];
  sleeps: number;
  photo: ExperiencePhoto;
  points: string[];
};

export type ExperienceFaq = { question: string; answer: string };

export type ExperienceHub = {
  slug: ExperienceSlug;
  path: string;
  kicker: string;
  headline: string;
  seoTitle: string;
  description: string;
  hero: ExperiencePhoto;
  lede: string;
  essay: { heading: string; paragraphs: string[] }[];
  distances: ExperienceDistance[];
  houses: ExperienceHouseCard[];
  faq: ExperienceFaq[];
  touristType: string[];
  primaryHouse: HouseId;
  region: string;
};

const NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const HERO_SIZES = '100vw';
const CARD_SIZES = '(min-width: 1024px) 32vw, (min-width: 640px) 50vw, 100vw';

function pickPhoto(house: HouseId, prefer: RegExp, sizes: string): ExperiencePhoto {
  const gallery = houseGallery(house);
  const shot = gallery.find((item) => prefer.test(item.caption)) ?? gallery[0];
  if (!shot) return { src: '', caption: '' };
  return { src: shot.src, caption: shot.caption, ...photoSrcSet(shot.src, sizes) };
}

function houseHref(house: HouseId): string {
  const href = housePageHref(house);
  if (href.includes('?')) return href;
  return href.endsWith('/') ? href : `${href}/`;
}

function highlight(house: HouseId, title: string): { title: string; detail: string } | null {
  return houseProfile(house).highlights.find((item) => item.title === title) ?? null;
}

function amenityLine(house: HouseId, group: string, pattern: RegExp): string {
  const items = houseProfile(house).amenityGroups.find((row) => row.title === group)?.items ?? [];
  return items.find((item) => pattern.test(item)) ?? '';
}

function casitaSentence(): string {
  const room = houseProfile('ranch').rooms.find((item) => item.name === 'Casita');
  if (!room) return '';
  const note = room.note ?? '';
  return `The casita is ${leadIn(room.where)}, with ${room.beds}.${note ? ` ${note}` : ''}`;
}

function houseCard(house: HouseId, prefer: RegExp): ExperienceHouseCard {
  const profile = houseProfile(house);
  return {
    id: house,
    name: NAME[house],
    href: houseHref(house),
    tagline: profile.tagline,
    scale: profile.scale,
    amenities: cardAmenities(house),
    sleeps: houseStay(house).sleeps,
    photo: pickPhoto(house, prefer, CARD_SIZES),
    points: profile.highlights.slice(0, 3).map((item) => `${item.title}. ${item.detail}`),
  };
}

function fromPin(id: string, house: HouseId): ExperienceDistance {
  const pin = CANYON_PINS.find((item) => item.id === id);
  if (!pin) throw new Error(`Missing canyon pin ${id}`);
  const sameDrive = TRAVEL_ORIGINS.find(
    (item) => item.label === pin.name && item.minutesTo[house] === pin.minutes[house],
  );
  return {
    place: pin.name,
    from: NAME[house],
    house,
    minutes: pin.minutes[house],
    miles: sameDrive ? sameDrive.milesTo[house] : null,
    detail: `${pin.corridor}. ${pin.note}`,
  };
}

function fromOrigin(id: string, house: HouseId): ExperienceDistance {
  const origin = TRAVEL_ORIGINS.find((item) => item.id === id);
  if (!origin) throw new Error(`Missing travel origin ${id}`);
  return {
    place: origin.label,
    from: NAME[house],
    house,
    minutes: origin.minutesTo[house],
    miles: origin.milesTo[house],
    detail: `${origin.routeTo[house]}. ${origin.winterNote}`,
  };
}

function titleFor(headline: string): string {
  return `${headline} · Utah Mountain Luxury`;
}

/** Fold a published fact into a sentence without shouting the first word. */
function leadIn(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

function buildHubs(): ExperienceHub[] {
  const sundanceRiver = fromPin('sundance', 'river');
  const sundanceRanch = fromPin('sundance', 'ranch');
  const slcRiver = fromOrigin('slc', 'river');
  const parkCityRiver = fromOrigin('parkcity', 'river');
  const gameGarage = highlight('river', 'A heated game garage');
  const riverTub = highlight('river', 'Hot tub and barrel sauna');
  const riverFrontage = highlight('river', 'On the Provo River');
  const evChargers = amenityLine('river', 'Outside', /EV charger/);
  const twoKitchens = highlight('river', 'Two kitchens');
  const ranchTub = highlight('ranch', 'Hot tub and fire pit');
  const ranchKings = highlight('ranch', 'Six king beds');
  const ranchVenues = highlight('ranch', 'Minutes from the venues');
  const casita = casitaSentence();
  const pergola = amenityLine('ranch', 'Outdoors', /pergola/);
  const bridal = fromPin('bridal', 'river');
  const deerCreek = fromPin('deercreek', 'river');
  const aquaticsFromRiver = fromPin('lindon', 'river');
  const aquaticsFromLindon = fromPin('lindon', 'lindon');
  const vivianFromRanch = fromPin('vivian', 'ranch');
  const byuRanch = fromOrigin('byu', 'ranch');
  const byuRiver = fromOrigin('byu', 'river');
  const slcRanch = fromOrigin('slc', 'ranch');

  const ski: ExperienceHub = {
    slug: 'sundance-ski-lodging',
    path: '/experiences/sundance-ski-lodging/',
    kicker: 'Sundance · Winter canyon',
    headline: 'Luxury Group Ski Lodging Near Sundance Mountain Resort',
    seoTitle: titleFor('Luxury Group Ski Lodging Near Sundance Mountain Resort'),
    description: `Group ski lodging ${sundanceRiver.minutes} minutes from Sundance Mountain Resort. The River House at Vivian Park has a heated game garage, a barrel sauna, a hot tub, and EV chargers.`,
    hero: pickPhoto('river', /game room/i, HERO_SIZES),
    lede: `The River House is at Vivian Park, ${sundanceRiver.minutes} minutes from Sundance Mountain Resort. That is a planning drive, not live traffic. The house sleeps ${SLEEPS.river}, with ${gameGarage ? `a heated game garage — ${leadIn(gameGarage.detail)}` : 'a heated game garage.'} ${riverTub ? `The ${leadIn(riverTub.title)} are ${leadIn(riverTub.detail)}` : ''} ${evChargers ? `${evChargers} are in the parking area.` : ''}`,
    essay: [
      {
        heading: 'The mountain, measured from the house',
        paragraphs: [
          `${sundanceRiver.place}. ${sundanceRiver.detail} Plan ${sundanceRiver.minutes} minutes from the River House and ${sundanceRanch.minutes} minutes from the Ranch House in Lindon.`,
          `Salt Lake City International is ${slcRiver.minutes} minutes and ${slcRiver.miles} miles from the River House. ${slcRiver.detail}`,
          `Park City is ${parkCityRiver.minutes} minutes and ${parkCityRiver.miles} miles from the River House. ${parkCityRiver.detail}`,
        ],
      },
      {
        heading: 'What the property is for a ski group',
        paragraphs: [
          `After the lifts, the heated game garage is the indoor room for the group${gameGarage ? ` — ${leadIn(gameGarage.detail)}` : '.'} ${riverTub ? `The ${leadIn(riverTub.title)} are ${leadIn(riverTub.detail)}` : ''} ${evChargers ? `${evChargers} cover the cars in the parking area.` : ''}`,
          `The Ranch House is the valley alternative, ${sundanceRanch.minutes} minutes from Sundance. ${ranchTub ? `${ranchTub.title}. ${ranchTub.detail}` : 'Hot tub under the pergola.'} It sleeps ${SLEEPS.ranch}.`,
        ],
      },
    ],
    distances: [sundanceRiver, sundanceRanch, slcRiver, parkCityRiver],
    houses: [houseCard('river', /game room/i), houseCard('ranch', /pergola/i)],
    faq: [
      {
        question: 'How far is Sundance Mountain Resort from the River House?',
        answer: `About ${sundanceRiver.minutes} minutes by car. ${sundanceRiver.detail} This is a typical planning time, not a live traffic estimate.`,
      },
      {
        question: 'What is at the house after a ski day?',
        answer: `${gameGarage ? `${gameGarage.title}: ${gameGarage.detail} ` : ''}${riverTub ? `${riverTub.title}: ${riverTub.detail} ` : ''}${evChargers}. The River House sleeps ${SLEEPS.river}.`,
      },
      {
        question: 'How long from Salt Lake City International Airport?',
        answer: `About ${slcRiver.minutes} minutes and ${slcRiver.miles} miles to the River House. ${slcRiver.detail}`,
      },
      {
        question: 'Can a larger ski party use a second house?',
        answer: `The Ranch House sleeps ${SLEEPS.ranch} and is ${sundanceRanch.minutes} minutes from Sundance. Requesting the River House and the Ranch House together covers ${SLEEPS_TOGETHER}. They are separate houses, ${vivianFromRanch.minutes} minutes apart.`,
      },
    ],
    touristType: ['Ski groups', 'Families'],
    primaryHouse: 'river',
    region: 'Provo Canyon',
  };

  const reunions: ExperienceHub = {
    slug: 'provo-canyon-family-reunions',
    path: '/experiences/provo-canyon-family-reunions/',
    kicker: 'Reunions · Canyon and valley',
    headline: 'Large-Group Provo Canyon & Utah Valley Family Reunions',
    seoTitle: titleFor('Large-Group Provo Canyon & Utah Valley Family Reunions'),
    description: `Family reunions for up to ${SLEEPS.river} at the River House, ${SLEEPS.ranch} at the Ranch House, or ${SLEEPS_TOGETHER} when both houses are requested together.`,
    hero: pickPhoto('ranch', /brick fireplace/i, HERO_SIZES),
    lede: `One house or two. The River House at Vivian Park sleeps ${SLEEPS.river}. The Ranch House in Lindon sleeps ${SLEEPS.ranch}. Requested together they cover ${SLEEPS_TOGETHER}. The Lindon House, across from the Lindon Aquatics Center, sleeps ${SLEEPS.lindon} when a smaller party wants a place of its own.`,
    essay: [
      {
        heading: 'Two houses, not one lot',
        paragraphs: [
          `${vivianFromRanch.place} is ${vivianFromRanch.minutes} minutes from the Ranch House. ${vivianFromRanch.detail}`,
          `${NAME.river} ${riverFrontage ? `is ${leadIn(riverFrontage.title)}. ${riverFrontage.detail}` : 'has Provo River frontage at Vivian Park.'} ${twoKitchens ? `${twoKitchens.title}: ${leadIn(twoKitchens.detail)}` : ''}`,
          `${ranchKings ? `${NAME.ranch} has ${leadIn(ranchKings.title)}. ${ranchKings.detail}` : ''} ${ranchTub ? `${ranchTub.title}. ${ranchTub.detail}` : ''} ${casita}`,
        ],
      },
      {
        heading: 'Getting the family here',
        paragraphs: [
          `BYU is ${byuRanch.minutes} minutes and ${byuRanch.miles} miles from the Ranch House, and ${byuRiver.minutes} minutes and ${byuRiver.miles} miles from the River House.`,
          `Salt Lake City International is ${slcRanch.minutes} minutes and ${slcRanch.miles} miles from the Ranch House. ${slcRanch.detail}`,
          `A reunion that needs both big houses is ${SLEEPS_TOGETHER} guests across the River House (${SLEEPS.river}) and the Ranch House (${SLEEPS.ranch}). Nothing on this page holds a date.`,
        ],
      },
    ],
    distances: [vivianFromRanch, byuRanch, byuRiver, slcRanch, fromPin('riverwoods', 'ranch')],
    houses: [
      houseCard('river', /Listing photo/),
      houseCard('ranch', /brick fireplace/i),
      houseCard('lindon', /Aquatics Center/i),
    ],
    faq: [
      {
        question: 'How many guests can a reunion bring?',
        answer: `The River House sleeps ${SLEEPS.river}. The Ranch House sleeps ${SLEEPS.ranch}. Both houses together cover ${SLEEPS_TOGETHER}. The Lindon House sleeps ${SLEEPS.lindon}.`,
      },
      {
        question: 'Are the River House and the Ranch House on the same property?',
        answer: `No. The River House is at Vivian Park in Provo Canyon. The Ranch House is in Lindon, ${vivianFromRanch.minutes} minutes away. ${vivianFromRanch.detail}`,
      },
      {
        question: 'Where does a group eat?',
        answer: `${twoKitchens ? `${NAME.river}: ${twoKitchens.title}. ${twoKitchens.detail}` : ''} ${NAME.ranch} has a full kitchen and a dining table for the house.`,
      },
      {
        question: 'How far is BYU?',
        answer: `${byuRanch.minutes} minutes from the Ranch House and ${byuRiver.minutes} minutes from the River House. ${byuRanch.detail}`,
      },
    ],
    touristType: ['Families', 'Reunions'],
    primaryHouse: 'river',
    region: 'Provo Canyon and Utah Valley',
  };

  const weddings: ExperienceHub = {
    slug: 'utah-wedding-group-stays',
    path: '/experiences/utah-wedding-group-stays/',
    kicker: 'Weddings · Valley and canyon',
    headline: 'Wedding Weekend Estates Near Walker Farms, Wadley Farms & Sundance',
    seoTitle: titleFor('Wedding Weekend Estates Near Walker Farms, Wadley Farms & Sundance'),
    description:
      'King suites, a pergola hot tub, and a detached casita at the Ranch House in Lindon, with a second kitchen for catering at the River House near Sundance.',
    hero: pickPhoto('ranch', /pergola at night/i, HERO_SIZES),
    lede: `The Ranch House is the Lindon estate for a wedding weekend. It sleeps ${SLEEPS.ranch}. ${ranchKings ? `${ranchKings.detail}` : ''} ${pergola}. ${casita} When the weekend needs a catering kitchen, the River House sleeps ${SLEEPS.river} and has ${twoKitchens ? leadIn(twoKitchens.detail) : 'a second kitchen in the recreation wing.'}`,
    essay: [
      {
        heading: 'The valley house, then the canyon house',
        paragraphs: [
          `${ranchVenues ? `${ranchVenues.title}. ${ranchVenues.detail}` : 'Walker Farms and Wadley Farms are a short drive from Lindon.'} We do not publish a minute count for those venues, because they are not on the canyon drive table.`,
          `${ranchTub ? `${ranchTub.title}. ${ranchTub.detail}` : pergola} ${casita}`,
          `Sundance Mountain Resort is ${sundanceRanch.minutes} minutes from the Ranch House and ${sundanceRiver.minutes} minutes from the River House. ${sundanceRiver.detail}`,
        ],
      },
      {
        heading: 'Kitchens, kings, and a separate casita',
        paragraphs: [
          `${ranchKings ? `${ranchKings.title}. ${ranchKings.detail}` : ''} The Ranch House is ${houseProfile('ranch').scale}.`,
          `${twoKitchens ? `${NAME.river}: ${twoKitchens.title}. ${twoKitchens.detail}` : ''} ${riverTub ? `${riverTub.title}. ${riverTub.detail}` : ''} Together the two houses cover ${SLEEPS_TOGETHER}.`,
        ],
      },
    ],
    distances: [sundanceRanch, sundanceRiver, byuRanch, fromOrigin('pvu', 'ranch')],
    houses: [houseCard('ranch', /pergola at night/i), houseCard('river', /game room/i)],
    faq: [
      {
        question: 'Which house fits a wedding party?',
        answer: `The Ranch House sleeps ${SLEEPS.ranch}, with king bedrooms, ${pergola || 'a pergola hot tub'}, and a detached casita. ${casita} The River House sleeps ${SLEEPS.river} and has a second kitchen for catering.`,
      },
      {
        question: 'How close are Walker Farms and Wadley Farms?',
        answer: `${ranchVenues ? ranchVenues.detail : 'A short drive from the Ranch House in Lindon.'} This page does not invent a drive time for either venue.`,
      },
      {
        question: 'Can portraits happen at Sundance?',
        answer: `Sundance Mountain Resort is ${sundanceRanch.minutes} minutes from the Ranch House and ${sundanceRiver.minutes} minutes from the River House. ${sundanceRanch.detail}`,
      },
      {
        question: 'Is there a catering kitchen?',
        answer: `${twoKitchens ? `${twoKitchens.title} at the River House. ${twoKitchens.detail}` : 'The River House has two kitchens.'} The Ranch House kitchen is in the main house, and the casita has a kitchenette.`,
      },
    ],
    touristType: ['Wedding parties', 'Families'],
    primaryHouse: 'ranch',
    region: 'Utah Valley and Provo Canyon',
  };

  const fishing: ExperienceHub = {
    slug: 'provo-river-fly-fishing',
    path: '/experiences/provo-river-fly-fishing/',
    kicker: 'The river · Summer canyon',
    headline: 'Blue-Ribbon Provo River Frontage & Summer Canyon Escapes at Vivian Park',
    seoTitle: titleFor('Blue-Ribbon Provo River Frontage & Summer Canyon Escapes at Vivian Park'),
    description: `Provo River frontage at Vivian Park, the paved Provo River Parkway, Bridal Veil Falls ${bridal.minutes} minutes down the canyon, and Deer Creek Reservoir ${deerCreek.minutes} minutes upstream.`,
    hero: pickPhoto('river', /^Listing photo$/, HERO_SIZES),
    lede: `${NAME.river} has ${riverFrontage ? leadIn(riverFrontage.detail) : 'river frontage at Vivian Park.'} The Provo through this canyon is blue-ribbon trout water. Bridal Veil Falls is ${bridal.minutes} minutes down US-189, and Deer Creek Reservoir is ${deerCreek.minutes} minutes upstream. The house sleeps ${SLEEPS.river}.`,
    essay: [
      {
        heading: 'On the water at Vivian Park',
        paragraphs: [
          `${fromPin('vivian', 'river').detail} The paved Provo River Parkway is the trail at the door of that park.`,
          `${bridal.place} is ${bridal.minutes} minutes from the River House. ${bridal.detail}`,
          `${deerCreek.place} is ${deerCreek.minutes} minutes from the River House. ${deerCreek.detail}`,
        ],
      },
      {
        heading: 'A valley day, then back to the canyon',
        paragraphs: [
          `The Lindon Aquatics Center is across the street from the Lindon House, which sleeps ${SLEEPS.lindon}. ${aquaticsFromLindon.detail} The drive from the River House is ${aquaticsFromRiver.minutes} minutes.`,
          `${riverTub ? `The ${leadIn(riverTub.title)} are ${leadIn(riverTub.detail)}` : ''} ${evChargers}. Sundance, for a summer lift ride, is ${sundanceRiver.minutes} minutes from the River House. ${sundanceRiver.detail}`,
        ],
      },
    ],
    distances: [bridal, deerCreek, aquaticsFromRiver, aquaticsFromLindon, sundanceRiver],
    houses: [houseCard('river', /^Listing photo$/), houseCard('lindon', /Aquatics Center/i)],
    faq: [
      {
        question: 'Is the house on the Provo River?',
        answer: `${riverFrontage ? `${riverFrontage.title}. ${riverFrontage.detail}` : 'Yes. River frontage at Vivian Park.'} The paved Provo River Parkway meets the canyon there.`,
      },
      {
        question: 'How far is Bridal Veil Falls?',
        answer: `${bridal.minutes} minutes from the River House. ${bridal.detail}`,
      },
      {
        question: 'How far is Deer Creek Reservoir?',
        answer: `${deerCreek.minutes} minutes from the River House. ${deerCreek.detail}`,
      },
      {
        question: 'Where is the Lindon Aquatics Center?',
        answer: `Across the street from the Lindon House, which sleeps ${SLEEPS.lindon}. ${aquaticsFromLindon.detail} The drive from the River House is ${aquaticsFromRiver.minutes} minutes.`,
      },
    ],
    touristType: ['Anglers', 'Families'],
    primaryHouse: 'river',
    region: 'Provo Canyon',
  };

  return [ski, reunions, weddings, fishing];
}

let cached: ExperienceHub[] | null = null;

/** The four editorial destinations, in sitemap order. */
export function experienceHubs(): ExperienceHub[] {
  cached ??= buildHubs();
  return cached;
}

export function experienceHub(slug: string): ExperienceHub | null {
  return experienceHubs().find((hub) => hub.slug === slug) ?? null;
}

/** Index plus each hub, with the trailing slash the public site serves. */
export function experiencePaths(): string[] {
  return ['/experiences/', ...EXPERIENCE_SLUGS.map((slug) => `/experiences/${slug}/`)];
}

const SLUG_SET = new Set<string>(EXPERIENCE_SLUGS);

/**
 * `/experiences/` is the index. `/experiences/:slug/` is one hub.
 * Case and a missing trailing slash still match. Anything else is null.
 */
export function parseExperiencePath(pathname: string): ExperienceSlug | 'index' | null {
  const bare = pathname.split('?')[0]?.split('#')[0] ?? '/';
  const slashed = bare.startsWith('/') ? bare : `/${bare}`;
  const path = slashed.replace(/\/+$/, '').toLowerCase() || '/';
  if (path === '/experiences') return 'index';
  const match = /^\/experiences\/([a-z0-9-]+)$/.exec(path);
  const slug = match?.[1] ?? '';
  return SLUG_SET.has(slug) ? (slug as ExperienceSlug) : null;
}

function originBase(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

function absolutePhoto(origin: string, src: string): string | null {
  if (!src) return null;
  if (/^https?:\/\//i.test(src)) return src;
  return `${originBase(origin)}${src.startsWith('/') ? src : `/${src}`}`;
}

/** Tab and share tags for the index or one hub. The canonical URL drops any query. */
export function experienceShare(page: ExperienceSlug | 'index', origin: string): PublicShare {
  const base = originBase(origin);
  if (page === 'index') {
    const lead = experienceHubs()[0];
    const image = lead ? absolutePhoto(base, lead.hero.src) : null;
    return {
      title: 'Canyon experiences · Utah Mountain Luxury',
      description:
        'Ski lodging near Sundance, family reunions in Provo Canyon and Utah Valley, wedding weekends, and Provo River frontage at Vivian Park.',
      url: `${base}/experiences/`,
      canonical: `${base}/experiences/`,
      ...(image ? { image } : {}),
    };
  }
  const hub = experienceHub(page);
  if (!hub) {
    return {
      title: 'Canyon experiences · Utah Mountain Luxury',
      description: 'Editorial destinations for Utah Mountain Luxury houses.',
      url: `${base}/experiences/`,
      canonical: `${base}/experiences/`,
    };
  }
  const image = absolutePhoto(base, hub.hero.src);
  return {
    title: hub.seoTitle,
    description: hub.description,
    url: `${base}${hub.path}`,
    canonical: `${base}${hub.path}`,
    ...(image ? { image } : {}),
  };
}

/**
 * BreadcrumbList, FAQPage, and TouristDestination for one hub.
 * Built only from the copy and places already on the page.
 */
export function experienceHubSchema(slug: string, origin: string): Record<string, unknown>[] {
  const hub = experienceHub(slug);
  if (!hub) return [];
  const base = originBase(origin);
  const url = `${base}${hub.path}`;
  const image = absolutePhoto(base, hub.hero.src);
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Houses', item: `${base}/houses/` },
        { '@type': 'ListItem', position: 2, name: 'Experiences', item: `${base}/experiences/` },
        { '@type': 'ListItem', position: 3, name: hub.headline, item: url },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: hub.faq.map((row) => ({
        '@type': 'Question',
        name: row.question,
        acceptedAnswer: { '@type': 'Answer', text: row.answer },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'TouristDestination',
      name: hub.headline,
      description: hub.description,
      url,
      ...(image ? { image: [image] } : {}),
      touristType: hub.touristType,
      containedInPlace: { '@type': 'Place', name: hub.region },
      includesAttraction: hub.distances.map((stop) => ({
        '@type': 'TouristAttraction',
        name: stop.place,
        description: stop.detail,
      })),
    },
  ];
}

/** Breadcrumb plus the four hubs as an ItemList. */
export function experienceIndexSchema(origin: string): Record<string, unknown>[] {
  const base = originBase(origin);
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Houses', item: `${base}/houses/` },
        { '@type': 'ListItem', position: 2, name: 'Experiences', item: `${base}/experiences/` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Utah Mountain Luxury canyon experiences',
      itemListElement: experienceHubs().map((hub, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: hub.headline,
        url: `${base}${hub.path}`,
      })),
    },
  ];
}

/** Quote path for the primary house. Dates stay off until a guest chooses them. */
export function experienceQuotePath(house: HouseId): string {
  return `/book/?house=${house}`;
}
