/**
 * Utah Valley and Wasatch Back artisan workshops, pottery, glass, and maker studios.
 *
 * Overnight caps come from `SLEEPS` and `SLEEPS_TOGETHER`. Together is the River
 * House plus the Ranch House. The Lindon House is a separate stay.
 * Check-in and check-out are the published `houseStay` clocks. Quiet hours are
 * the published `quietHoursSentence`.
 *
 * Studio cards are Google Maps searches. This module does not invent a street
 * address, a class price, a phone number, a star rating, or hours of operation.
 * Glass and kiln work needs a reservation and a pickup plan. Guests confirm the
 * live schedule at the studio.
 *
 * Notes and shortlists go through a Storage-shaped adapter under
 * `uml-utah-maker-studios-v1:<house>`. Corrupt JSON falls back to a clean draft.
 * Reset clears one house key.
 */

import type { HouseId } from './market/types';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import { quietHoursSentence } from './house-rules';

export type MakerStudiosHouseScope = HouseId | 'together';

export const MAKER_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export const MAKER_WINDOWS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type MakerWindow = (typeof MAKER_WINDOWS)[number];

export const MAKER_MEDIA = ['glass_metal', 'pottery_ceramics', 'painting_print', 'candle_fiber_craft', 'culinary_garden'] as const;
export type MakerMedium = (typeof MAKER_MEDIA)[number];
export const MAKER_MEDIUM_FILTERS = ['all', ...MAKER_MEDIA] as const;
export type MakerMediumFilter = (typeof MAKER_MEDIUM_FILTERS)[number];

export const MAKER_AUDIENCES = ['all_ages', 'kids_friendly', 'couples_adults', 'group_reunion'] as const;
export type MakerAudience = (typeof MAKER_AUDIENCES)[number];
export const MAKER_AUDIENCE_FILTERS = ['all', ...MAKER_AUDIENCES] as const;
export type MakerAudienceFilter = (typeof MAKER_AUDIENCE_FILTERS)[number];

export const MAKER_ZONES = ['provo_canyon', 'utah_valley', 'heber_midway', 'park_city'] as const;
export type MakerZone = (typeof MAKER_ZONES)[number];
export const MAKER_ZONE_FILTERS = ['all', ...MAKER_ZONES] as const;
export type MakerZoneFilter = (typeof MAKER_ZONE_FILTERS)[number];

export const MAKER_STORAGE_KEY = 'uml-utah-maker-studios-v1';
export const MAKER_STORAGE_VERSION = 1;
export const MAKER_STORAGE_LIMIT = 20000;
export const MAKER_NOTE_LIMIT = 400;
export const MAKER_DEFAULT_GROUP = 4;

export const MAKER_GUIDE_EYEBROW = 'Hands-on studios';
export const MAKER_GUIDE_TITLE = 'Utah Valley and Wasatch Back artisan workshops, pottery, glassblowing, and maker studios';
export const MAKER_GUIDE_LEDE =
  'Glass, clay, print, fiber, and garden-craft studios from Provo Canyon to Park City. Map searches only. Class lists, kiln pickup, and reservations live on each studio schedule.';

export const MAKER_KILN_TITLE = 'Reservation and kiln pickup';
export const MAKER_KILN_NOTICE =
  'Glassblowing and fired ceramics often require advance class reservations and either next-day pickup or studio shipping after kiln cooling. Check the current schedule at each studio directly before heading out.';

export const MAKER_SAFETY_TITLE = 'Studio safety';
export const MAKER_SAFETY_NOTICE =
  'For glass, metal, and kiln studios, wear closed-toe shoes and natural-fiber clothing, and tie hair back.';

export const MAKER_COPY_LABEL = 'Copy day sheet';
export const MAKER_PRINT_LABEL = 'Print';
export const MAKER_RESET_LABEL = 'Reset';
export const MAKER_MAP_LABEL = 'Map search';
export const MAKER_NOTE_LABEL = 'Creative day note';
export const MAKER_SHEET_LABEL = 'Creative Day Sheet';
export const MAKER_SHEET_HEADING = 'Creative Day Sheet';
export const MAKER_NOTE_PLACEHOLDER = 'A short note for the studio day.';
export const MAKER_EMPTY_LABEL = 'Nothing in this filter is on the guide.';

export const MAKER_WINDOW_LABEL: Record<MakerWindow, string> = {
  winter: 'Winter cozy indoor studio season',
  spring: 'Spring canyon-thaw creative getaway',
  summer: 'Summer resort-studio peak and advance booking window',
  autumn: 'Autumn foliage-drive and studio pairing',
};

export const MAKER_WINDOW_NOTE: Record<MakerWindow, string> = {
  winter:
    'Winter is the cozy indoor studio season. Glass, clay, print, candle, and fiber rooms stay indoors while the canyon is snowy. Confirm the live schedule before you leave.',
  spring:
    'Spring is the canyon-thaw creative getaway. Provo Canyon opens back up toward the Sundance studios, with valley classrooms as the easy backup. Confirm the live schedule before you leave.',
  summer:
    'Summer is the resort-studio peak and advance booking window. Sundance and Park City workshops fill early, so reserve a class ahead and plan kiln pickup or studio shipping after the firing cools.',
  autumn:
    'Autumn is the foliage-drive and studio pairing. Pair a Provo Canyon or Wasatch Back drive with a studio stop in Midway, Heber, or Park City. Confirm the live schedule before you leave.',
};

export const MAKER_MEDIUM_LABEL: Record<MakerMediumFilter, string> = {
  all: 'All media',
  glass_metal: 'Glass and metal',
  pottery_ceramics: 'Pottery and ceramics',
  painting_print: 'Painting and print',
  candle_fiber_craft: 'Candle, fiber, and craft',
  culinary_garden: 'Culinary and garden',
};

export const MAKER_AUDIENCE_LABEL: Record<MakerAudienceFilter, string> = {
  all: 'All groups',
  all_ages: 'All ages',
  kids_friendly: 'Kids welcome',
  couples_adults: 'Couples and adults',
  group_reunion: 'Groups and reunions',
};

export const MAKER_ZONE_LABEL: Record<MakerZoneFilter, string> = {
  all: 'All zones',
  provo_canyon: 'Provo Canyon',
  utah_valley: 'Utah Valley',
  heber_midway: 'Heber and Midway',
  park_city: 'Park City',
};

export const MAKER_HOUSE_LABEL: Record<MakerStudiosHouseScope, string> = {
  river: 'River House, Provo Canyon',
  ranch: 'Ranch House, Lindon foothills',
  lindon: 'Lindon House, Lindon',
  together: 'River House and Ranch House',
};

export type MakerStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type MakerStaging = {
  title: string;
  lines: readonly string[];
};

export type MakerClocks = {
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type MakerStudio = {
  id: string;
  name: string;
  area: string;
  detail: string;
  media: readonly MakerMedium[];
  audiences: readonly MakerAudience[];
  zone: MakerZone;
  corridors: Readonly<Record<MakerStudiosHouseScope, string>>;
  query: string;
  url: string;
};

export type MakerDraftInput = {
  house?: unknown;
  month?: unknown;
  window?: unknown;
  medium?: unknown;
  audience?: unknown;
  zone?: unknown;
  group?: unknown;
  studioIds?: unknown;
  note?: unknown;
};

export type MakerDraft = {
  house: MakerStudiosHouseScope;
  window: MakerWindow;
  medium: MakerMediumFilter;
  audience: MakerAudienceFilter;
  zone: MakerZoneFilter;
  group: number;
  studioIds: readonly string[];
  note: string;
};

const HOUSE_INTRO: Record<MakerStudiosHouseScope, string> = {
  river:
    'The River House is the canyon start. Sundance studios sit right up Provo Canyon. Valley studios are down the canyon. Midway, Heber, and Park City continue along the Wasatch Back.',
  ranch:
    'The Ranch House is the valley start for downtown Provo, Orem, and Lehi studios, with a canyon climb toward Midway, Heber, and Park City.',
  lindon:
    'The Lindon House is a short valley hop to Orem, Provo, and Lehi studios, with a canyon climb toward Sundance, Midway, Heber, and Park City.',
  together:
    'This stay is the River House and the Ranch House only. Canyon and Wasatch Back studios leave from the River House. Utah Valley studios leave from the Ranch.',
};

const STAGING: Record<MakerStudiosHouseScope, MakerStaging> = {
  river: {
    title: 'River House after the workshop',
    lines: [
      'Dry and pack wrapped keepsakes on the Main Lodge and Rec Wing tables.',
      'Unload workshop gear and the car in the heated game garage.',
      'The hot tub, the barrel sauna, and the 3 EV chargers are ready when you get back.',
      'The house is on septic. Only toilet paper goes in the toilets. No wipes, even flushable ones.',
    ],
  },
  ranch: {
    title: 'Ranch House after the workshop',
    lines: [
      'Sort keepsakes on the main kitchen and dining tables, and use the detached casita desk when you need a quieter surface.',
      'Kids can land in the game room with the pool table and arcade.',
      'The pergola hot tub is the post-workshop soak.',
      'Gather by the brick fireplace when the studio day was cold.',
      'Brush clay dust off in the fenced yard before you come inside.',
    ],
  },
  lindon: {
    title: 'Lindon House after the workshop',
    lines: [
      'Lay finished crafts on the kitchen and coffee station and the dining table.',
      'Pause on the covered porch before you bring wrapped pieces inside.',
      'Settle by the stone fireplace after the studio day.',
      'Brush studio dust off in the fenced yard before you come inside.',
    ],
  },
  together: {
    title: 'River and Ranch after the workshop',
    lines: [
      'This workshop day pairs the River House and the Ranch House only.',
      'Split the group or run a shuttle between the houses. Canyon, Heber, and Park City studios leave from the River House. Utah Valley studios leave from the Ranch.',
      'Back at the River House, dry and pack wrapped keepsakes on the Main Lodge and Rec Wing tables, unload in the heated game garage, and use the hot tub, the barrel sauna, and the 3 EV chargers.',
      'The River House is on septic. Only toilet paper goes in the toilets. No wipes, even flushable ones.',
      'Back at the Ranch House, sort keepsakes on the main kitchen and dining tables and the detached casita desk. Kids can use the game room with the pool table and arcade. The pergola hot tub, the brick fireplace, and the fenced yard are there too.',
    ],
  },
};

const AMENITY_SOURCE: Record<MakerStudiosHouseScope, string> = {
  river:
    '\\bfenced\\s+yards?\\b|\\bpool\\s+tables?\\b|\\barcades?\\b|\\bcasitas?\\b|\\bpergolas?\\b|\\bbrick\\s+fireplaces?\\b|\\bstone\\s+fireplaces?\\b|\\bcovered\\s+porches?\\b|\\bcoffee\\s+stations?\\b|\\blindon\\s+house\\b',
  ranch:
    '\\bbarrel\\s+saunas?\\b|\\bsaunas?\\b|\\bseptics?\\b|(?:\\d+\\s+)?ev\\s+chargers?\\b|\\briverfronts?\\b|\\briver\\s+frontage\\b|\\bheated\\s+game\\s+garages?\\b|\\bgame\\s+garages?\\b|\\bmain\\s+lodge\\b|\\brec\\s+wing\\b|\\bstone\\s+fireplaces?\\b|\\bcovered\\s+porches?\\b|\\bcoffee\\s+stations?\\b|\\blindon\\s+house\\b',
  lindon:
    '\\bhot\\s+tubs?\\b|\\bbarrel\\s+saunas?\\b|\\bsaunas?\\b|(?:\\d+\\s+)?ev\\s+chargers?\\b|\\bgame\\s+rooms?\\b|\\bpool\\s+tables?\\b|\\barcades?\\b|\\bseptics?\\b|\\bcasitas?\\b|\\bpergolas?\\b|\\bheated\\s+game\\s+garages?\\b|\\bgame\\s+garages?\\b|\\bmain\\s+lodge\\b|\\brec\\s+wing\\b|\\bbrick\\s+fireplaces?\\b|\\briverfronts?\\b|\\briver\\s+frontage\\b|\\bswimwear\\b|\\bswimsuits?\\b|\\bbathing\\s+suits?\\b',
  together:
    '\\blindon\\s+house\\b|\\bstone\\s+fireplaces?\\b|\\bcovered\\s+porches?\\b|\\bcoffee\\s+stations?\\b|\\bswimwear\\b|\\bswimsuits?\\b|\\bbathing\\s+suits?\\b',
};

export const UTAH_MAKER_STUDIOS: readonly MakerStudio[] = [
  studio({
    id: 'sundance-art-studio',
    name: 'Sundance Art Studio',
    area: 'Provo Canyon',
    detail:
      'Glassblowing, a pottery wheel, jewelry and silversmithing, watercolor, and studio classes in Provo Canyon, right up the canyon from the River House.',
    media: ['glass_metal', 'pottery_ceramics', 'painting_print'],
    audiences: ['all_ages', 'couples_adults', 'group_reunion'],
    zone: 'provo_canyon',
    corridors: ways(
      'Right up Provo Canyon from the River House.',
      'Climb Provo Canyon from the Lindon foothills to the Sundance studios.',
      'Climb Provo Canyon from Lindon to the Sundance studios.',
      'Send this canyon studio car up from the River House.',
    ),
    query: 'Sundance Art Studio Provo Canyon Utah',
  }),
  studio({
    id: 'downtown-provo-studios',
    name: 'Downtown Provo and Center Street ceramics, candle-pouring, and printmaking studios',
    area: 'Downtown Provo',
    detail: 'Ceramics, candle-pouring, and printmaking studios around downtown Provo and Center Street. An easy valley outing.',
    media: ['pottery_ceramics', 'painting_print', 'candle_fiber_craft'],
    audiences: ['all_ages', 'kids_friendly', 'couples_adults', 'group_reunion'],
    zone: 'utah_valley',
    corridors: ways(
      'Down Provo Canyon into downtown Provo and Center Street.',
      'An easy valley outing from the Ranch into downtown Provo.',
      'An easy valley outing from Lindon into downtown Provo.',
      'Valley studios leave from the Ranch. The River House group comes down the canyon.',
    ),
    query: 'Downtown Provo Center Street ceramics studios Utah',
  }),
  studio({
    id: 'midway-heber-craft',
    name: 'Midway and Heber Valley artisan woodcraft, fiber arts, and Swiss-heritage craft workshops',
    area: 'Midway and Heber Valley',
    detail: 'Artisan woodcraft, fiber arts, and Swiss-heritage craft workshops in Midway and Heber Valley.',
    media: ['candle_fiber_craft'],
    audiences: ['all_ages', 'couples_adults', 'group_reunion'],
    zone: 'heber_midway',
    corridors: ways(
      'A scenic Provo Canyon drive from the River House into Midway and Heber Valley.',
      'Cross Utah Valley and climb to Midway and Heber Valley.',
      'Cross Utah Valley and climb to Midway and Heber Valley.',
      'Send the Heber and Midway car up Provo Canyon from the River House.',
    ),
    query: 'Midway Heber Valley artisan workshops Utah',
  }),
  studio({
    id: 'orem-lindon-pottery',
    name: 'Orem and Lindon Valley paint-your-own pottery, mosaic, and family craft studios',
    area: 'Orem and Lindon',
    detail:
      'Paint-your-own pottery, mosaic, and family craft studios in the Orem and Lindon valley. A close rainy-day stop for a multi-generation group.',
    media: ['pottery_ceramics', 'painting_print', 'candle_fiber_craft'],
    audiences: ['all_ages', 'kids_friendly', 'group_reunion'],
    zone: 'utah_valley',
    corridors: ways(
      'Down Provo Canyon into the Orem and Lindon valley for a rainy-day studio.',
      'A close rainy-day stop in the Orem and Lindon valley, near the Ranch.',
      'A close rainy-day and multi-generation stop in the Orem and Lindon valley.',
      'A valley studio day that leaves from the Ranch.',
    ),
    query: 'Orem Lindon paint your own pottery Utah',
  }),
  studio({
    id: 'thanksgiving-point-classes',
    name: 'Thanksgiving Point culinary, floral, and garden-craft classes',
    area: 'Lehi',
    detail: 'Culinary, floral, and garden-craft classes at Thanksgiving Point in Lehi. Hands-on classes for mixed ages.',
    media: ['culinary_garden'],
    audiences: ['all_ages', 'kids_friendly', 'couples_adults', 'group_reunion'],
    zone: 'utah_valley',
    corridors: ways(
      'Down Provo Canyon and across Utah Valley to Lehi.',
      'A valley drive to Lehi for hands-on classes.',
      'A valley drive to Lehi for hands-on classes.',
      'Send the Lehi class car from the Ranch.',
    ),
    query: 'Thanksgiving Point Lehi Utah',
  }),
  studio({
    id: 'park-city-main-street',
    name: 'Park City Main Street glass, metal-smithing, and gallery-workshop sessions',
    area: 'Park City',
    detail:
      'Glass, metal-smithing, and gallery-workshop sessions along Park City Main Street. A half-day mountain excursion through Heber and the Wasatch Back.',
    media: ['glass_metal'],
    audiences: ['couples_adults', 'group_reunion'],
    zone: 'park_city',
    corridors: ways(
      'A half-day drive up Provo Canyon through Heber and the Wasatch Back to Park City.',
      'A half-day drive through Heber and the Wasatch Back to Park City.',
      'A half-day drive through Heber and the Wasatch Back to Park City.',
      'Send the Park City car from the River House through Heber and the Wasatch Back. Plan a half-day.',
    ),
    query: 'Park City Main Street glass studio Utah',
  }),
];

export function isMakerHouse(value: unknown): value is MakerStudiosHouseScope {
  return value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together';
}

export function isMakerWindow(value: unknown): value is MakerWindow {
  return typeof value === 'string' && (MAKER_WINDOWS as readonly string[]).includes(value);
}

export function isMakerMediumFilter(value: unknown): value is MakerMediumFilter {
  return typeof value === 'string' && (MAKER_MEDIUM_FILTERS as readonly string[]).includes(value);
}

export function isMakerAudienceFilter(value: unknown): value is MakerAudienceFilter {
  return typeof value === 'string' && (MAKER_AUDIENCE_FILTERS as readonly string[]).includes(value);
}

export function isMakerZoneFilter(value: unknown): value is MakerZoneFilter {
  return typeof value === 'string' && (MAKER_ZONE_FILTERS as readonly string[]).includes(value);
}

/**
 * Calendar month 1–12.
 * Winter is November through March. Spring is April and May.
 * Summer is June through August. Autumn is September and October.
 * A missing or out-of-range month falls back to the summer peak window.
 */
export function monthToMakerWindow(month?: number): MakerWindow {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return 'summer';
  if (month === 11 || month === 12 || month <= 3) return 'winter';
  if (month === 4 || month === 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  return 'autumn';
}

export function makerStorageKey(house: MakerStudiosHouseScope): string {
  return `${MAKER_STORAGE_KEY}:${house}`;
}

export function makerSleeps(house: unknown): number {
  const scope = isMakerHouse(house) ? house : 'together';
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function makerSleepsLine(house: unknown): string {
  return `Up to ${makerSleeps(house)} guests, the published overnight count for this stay.`;
}

export function makerHouseIntro(house: unknown): string {
  const scope = isMakerHouse(house) ? house : 'together';
  return HOUSE_INTRO[scope];
}

export function makerStaging(house: unknown): MakerStaging {
  const scope = isMakerHouse(house) ? house : 'together';
  return STAGING[scope];
}

export function makerMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query: query.trim() });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function makerStudiosFor(medium: unknown, audience: unknown, zone: unknown): MakerStudio[] {
  const mediumFilter = isMakerMediumFilter(medium) ? medium : 'all';
  const audienceFilter = isMakerAudienceFilter(audience) ? audience : 'all';
  const zoneFilter = isMakerZoneFilter(zone) ? zone : 'all';
  return UTAH_MAKER_STUDIOS.filter((item) => studioMatches(item, mediumFilter, audienceFilter, zoneFilter));
}

export function studioWindowNote(item: MakerStudio, window: MakerWindow): string {
  if (window === 'winter') {
    return `${item.area} stays an indoor studio stop in the cozy winter season. Confirm the live schedule.`;
  }
  if (window === 'spring') {
    return `${item.area} fits the canyon-thaw creative getaway. Confirm the live schedule.`;
  }
  if (window === 'summer') {
    return `${item.area} is in the resort-studio peak and advance booking window. Reserve ahead and confirm kiln pickup if the piece is fired.`;
  }
  return `${item.area} pairs with an autumn foliage drive. Confirm the live schedule.`;
}

export function clampMakerGroup(house: unknown, group: unknown): number {
  const max = makerSleeps(house);
  const fallback = Math.min(MAKER_DEFAULT_GROUP, max);
  const parsed = readCount(group);
  if (parsed === null) return fallback;
  if (parsed < 1) return 1;
  if (parsed > max) return max;
  return parsed;
}

export function makerGroupNote(group: number): string {
  if (group <= 6) {
    return 'A small studio group can usually share one class when the studio has room. Confirm the class size on the studio schedule.';
  }
  if (group <= 12) {
    return 'Split a mid-size group across two benches or two class times. Confirm the class size on the studio schedule.';
  }
  return 'A reunion-size group needs more than one studio or more than one class time. Confirm the class size on the studio schedule.';
}

function clocksFor(house: MakerStudiosHouseScope): MakerClocks {
  if (house === 'together') {
    const riverStay = houseStay('river');
    const ranchStay = houseStay('ranch');
    const riverQuiet = quietHoursSentence('river');
    const ranchQuiet = quietHoursSentence('ranch');
    return {
      checkIn:
        riverStay.checkIn === ranchStay.checkIn
          ? riverStay.checkIn
          : `${riverStay.checkIn} at the River House and ${ranchStay.checkIn} at the Ranch House`,
      checkOut:
        riverStay.checkOut === ranchStay.checkOut
          ? riverStay.checkOut
          : `${riverStay.checkOut} at the River House and ${ranchStay.checkOut} at the Ranch House`,
      quietHours: riverQuiet === ranchQuiet ? riverQuiet : `${riverQuiet} ${ranchQuiet}`.trim(),
    };
  }
  const stay = houseStay(house);
  return {
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    quietHours: quietHoursSentence(house),
  };
}

export function publishedMakerClocks(house: unknown): MakerClocks {
  return clocksFor(isMakerHouse(house) ? house : 'together');
}

export function makerStayLine(house: unknown): string {
  const clocks = publishedMakerClocks(house);
  const quiet = clocks.quietHours ? `${clocks.quietHours} ` : '';
  return `Published check-in is ${clocks.checkIn}. Published check-out is ${clocks.checkOut}. ${quiet}Be back from the studio before quiet hours.`
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function makerCopyIssues(text: string): string[] {
  const hits: string[] = [];
  if (phonePattern('i').test(text)) hits.push('phone');
  if (pricePattern('i').test(text)) hits.push('price');
  if (secretPattern('i').test(text)) hits.push('secret');
  if (bookingPattern('i').test(text)) hits.push('booking');
  if (ratingPattern('i').test(text)) hits.push('rating');
  if (addressPattern('i').test(text)) hits.push('address');
  if (datePattern('i').test(text)) hits.push('date');
  if (hoursPattern('i').test(withoutPublishedClocks(text))) hits.push('hours');
  return hits;
}

export function makerAmenityLeaks(house: unknown, text: string): string[] {
  const scope = isMakerHouse(house) ? house : 'together';
  const found = text.match(amenityLeakPattern(scope));
  if (!found || found[0] === undefined) return [];
  return [`amenity:${found[0].toLowerCase()}`];
}

export function scrubMakerNote(value: unknown, house: unknown): string {
  if (typeof value !== 'string') return '';
  const scope = isMakerHouse(house) ? house : 'together';
  let replaced = value.replace(/\u0000/g, '');
  replaced = replaced.replace(pricePattern('gi'), ' ');
  replaced = replaced.replace(phonePattern('gi'), ' ');
  replaced = replaced.replace(secretPattern('gi'), ' ');
  replaced = replaced.replace(bookingPattern('gi'), ' ');
  replaced = replaced.replace(ratingPattern('gi'), ' ');
  replaced = replaced.replace(addressPattern('gi'), ' ');
  replaced = replaced.replace(datePattern('gi'), ' ');
  replaced = replaced.replace(hoursPattern('gi'), ' ');
  replaced = replaced.replace(amenityScrubPattern(scope), ' ');
  const ended = /\s$/.test(value);
  const text = replaced.replace(/\s+/g, ' ').trim();
  if (!/[A-Za-z]/.test(text)) return '';
  if (makerCopyIssues(text).length > 0 || makerAmenityLeaks(scope, text).length > 0) return '';
  if (text.length > MAKER_NOTE_LIMIT) return text.slice(0, MAKER_NOTE_LIMIT).trim();
  if (ended && text.length < MAKER_NOTE_LIMIT) return `${text} `;
  return text;
}

export function createMakerDraft(input: MakerDraftInput = {}): MakerDraft {
  const house = isMakerHouse(input.house) ? input.house : 'together';
  const window = isMakerWindow(input.window) ? input.window : monthToMakerWindow(readMonth(input.month));
  return {
    house,
    window,
    medium: isMakerMediumFilter(input.medium) ? input.medium : 'all',
    audience: isMakerAudienceFilter(input.audience) ? input.audience : 'all',
    zone: isMakerZoneFilter(input.zone) ? input.zone : 'all',
    group: clampMakerGroup(house, input.group),
    studioIds: normalizeStudioIds(input.studioIds),
    note: scrubMakerNote(input.note, house),
  };
}

export function toggleMakerStudio(ids: readonly string[], id: string): string[] {
  const has = ids.includes(id);
  const next = has ? ids.filter((item) => item !== id) : [...ids, id];
  return normalizeStudioIds(next);
}

export function savedMakerStudios(ids: readonly string[]): MakerStudio[] {
  const wanted = new Set(ids);
  return UTAH_MAKER_STUDIOS.filter((item) => wanted.has(item.id));
}

export function loadMakerDraft(
  storage: MakerStorage | null | undefined,
  house: unknown,
  month?: number,
): MakerDraft {
  const scope = isMakerHouse(house) ? house : 'together';
  const fallback = createMakerDraft({ house: scope, month, group: MAKER_DEFAULT_GROUP });
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(makerStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > MAKER_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== MAKER_STORAGE_VERSION || record.house !== scope) return fallback;
    return createMakerDraft({
      house: scope,
      month,
      window: record.window,
      medium: record.medium,
      audience: record.audience,
      zone: record.zone,
      group: record.group,
      studioIds: record.studioIds,
      note: record.note,
    });
  } catch {
    return fallback;
  }
}

export function saveMakerDraft(storage: MakerStorage | null | undefined, draft: MakerDraft): void {
  if (!storage || !isMakerHouse(draft.house)) return;
  const clean = createMakerDraft(draft);
  const payload = JSON.stringify({
    v: MAKER_STORAGE_VERSION,
    house: clean.house,
    window: clean.window,
    medium: clean.medium,
    audience: clean.audience,
    zone: clean.zone,
    group: clean.group,
    studioIds: clean.studioIds,
    note: clean.note.trim(),
  });
  if (payload.length > MAKER_STORAGE_LIMIT) return;
  try {
    storage.setItem(makerStorageKey(clean.house), payload);
  } catch {
    // The on-screen sheet still works when storage is full or blocked.
  }
}

export function resetMakerDraft(storage: MakerStorage | null | undefined, house: unknown, month?: number): MakerDraft {
  const scope = isMakerHouse(house) ? house : 'together';
  const fresh = createMakerDraft({ house: scope, month, group: MAKER_DEFAULT_GROUP });
  if (!storage) return fresh;
  try {
    storage.removeItem(makerStorageKey(scope));
  } catch {
    // A blocked delete still returns a clean draft.
  }
  return fresh;
}

export function formatMakerDaySheet(input: MakerDraftInput = {}): string {
  const draft = createMakerDraft(input);
  const staging = makerStaging(draft.house);
  const studios = savedMakerStudios(draft.studioIds);
  const lines = [
    MAKER_SHEET_HEADING,
    `House: ${MAKER_HOUSE_LABEL[draft.house]}`,
    `Window: ${MAKER_WINDOW_LABEL[draft.window]}`,
    MAKER_WINDOW_NOTE[draft.window],
    makerSleepsLine(draft.house),
    `Studio group: ${draft.group}`,
    makerGroupNote(draft.group),
    makerStayLine(draft.house),
    '',
    MAKER_KILN_TITLE,
    MAKER_KILN_NOTICE,
    '',
    MAKER_SAFETY_TITLE,
    MAKER_SAFETY_NOTICE,
    '',
    'Saved studios',
    ...(studios.length === 0
      ? ['None saved yet.']
      : studios.flatMap((item) => [
          item.name,
          item.area,
          MAKER_ZONE_LABEL[item.zone],
          item.detail,
          item.corridors[draft.house],
          studioWindowNote(item, draft.window),
          item.url,
          '',
        ])),
    'Post-workshop return',
    staging.title,
    ...staging.lines,
    '',
    'Group note',
    draft.note.trim() || 'None',
  ];
  return lines.join('\n');
}

export function makerHousePublicCopy(house: MakerStudiosHouseScope): string {
  const staging = makerStaging(house);
  return [
    makerSharedCopy(),
    MAKER_HOUSE_LABEL[house],
    makerHouseIntro(house),
    makerSleepsLine(house),
    makerStayLine(house),
    makerGroupNote(4),
    makerGroupNote(10),
    makerGroupNote(makerSleeps(house)),
    staging.title,
    ...staging.lines,
    ...UTAH_MAKER_STUDIOS.map((item) => item.corridors[house]),
    formatMakerDaySheet({
      house,
      month: 1,
      group: 4,
      studioIds: UTAH_MAKER_STUDIOS.map((item) => item.id),
      note: 'Canyon studio day',
    }),
  ].join('\n');
}

function ways(river: string, ranch: string, lindon: string, together: string): Record<MakerStudiosHouseScope, string> {
  return { river, ranch, lindon, together };
}

function studio(seed: Omit<MakerStudio, 'url'>): MakerStudio {
  return { ...seed, url: makerMapsSearchUrl(seed.query) };
}

function studioMatches(
  item: MakerStudio,
  medium: MakerMediumFilter,
  audience: MakerAudienceFilter,
  zone: MakerZoneFilter,
): boolean {
  if (medium !== 'all' && !item.media.some((entry) => entry === medium)) return false;
  if (audience !== 'all' && !item.audiences.some((entry) => entry === audience)) return false;
  if (zone !== 'all' && item.zone !== zone) return false;
  return true;
}

function normalizeStudioIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const wanted = new Set(value.filter((id): id is string => typeof id === 'string'));
  return UTAH_MAKER_STUDIOS.filter((item) => wanted.has(item.id)).map((item) => item.id);
}

function readMonth(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 12) return undefined;
  return value;
}

function readCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number.parseInt(value.trim(), 10);
  return null;
}

function makerSharedCopy(): string {
  return [
    MAKER_GUIDE_EYEBROW,
    MAKER_GUIDE_TITLE,
    MAKER_GUIDE_LEDE,
    MAKER_KILN_TITLE,
    MAKER_KILN_NOTICE,
    MAKER_SAFETY_TITLE,
    MAKER_SAFETY_NOTICE,
    MAKER_COPY_LABEL,
    MAKER_PRINT_LABEL,
    MAKER_RESET_LABEL,
    MAKER_MAP_LABEL,
    MAKER_NOTE_LABEL,
    MAKER_SHEET_LABEL,
    MAKER_SHEET_HEADING,
    MAKER_NOTE_PLACEHOLDER,
    MAKER_EMPTY_LABEL,
    ...MAKER_WINDOWS.map((window) => `${MAKER_WINDOW_LABEL[window]}\n${MAKER_WINDOW_NOTE[window]}`),
    ...MAKER_MEDIUM_FILTERS.map((medium) => MAKER_MEDIUM_LABEL[medium]),
    ...MAKER_AUDIENCE_FILTERS.map((audience) => MAKER_AUDIENCE_LABEL[audience]),
    ...MAKER_ZONE_FILTERS.map((zone) => MAKER_ZONE_LABEL[zone]),
    ...UTAH_MAKER_STUDIOS.flatMap((item) => [
      item.name,
      item.area,
      item.detail,
      item.query,
      item.url,
      ...item.media.map((medium) => MAKER_MEDIUM_LABEL[medium]),
      ...item.audiences.map((audience) => MAKER_AUDIENCE_LABEL[audience]),
      MAKER_ZONE_LABEL[item.zone],
      ...MAKER_WINDOWS.map((window) => studioWindowNote(item, window)),
    ]),
  ].join('\n');
}

function amenityLeakPattern(house: MakerStudiosHouseScope): RegExp {
  return new RegExp(AMENITY_SOURCE[house], 'i');
}

function amenityScrubPattern(house: MakerStudiosHouseScope): RegExp {
  return new RegExp(AMENITY_SOURCE[house], 'gi');
}

function phonePattern(flags: string): RegExp {
  return new RegExp(
    '(?:\\+?1[\\s.-]?)?(?:\\(\\s*)?(?:801|435|385)(?:\\s*\\))?(?:[\\s.-]*\\d){7}\\b|\\b\\d{3}[-.\\s]\\d{3}[-.\\s]\\d{4}\\b|\\b801[-.\\s]',
    flags,
  );
}

function pricePattern(flags: string): RegExp {
  const dollar = `\\${String.fromCharCode(36)}`;
  return new RegExp(
    `${dollar}\\s?\\d[\\d,]*(?:\\.\\d{2})?|\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*(?:dollars|usd)\\b|\\busd\\s*\\d[\\d,]*(?:\\.\\d{2})?\\b`,
    flags,
  );
}

function secretPattern(flags: string): RegExp {
  return new RegExp(
    '\\b(?:door|gate|entry|pin)\\s+codes?\\b(?:\\s*(?:is|:|#)?\\s*[A-Za-z0-9-]{2,16})?|\\bwi-?fi\\b(?:\\s+passwords?)?(?:\\s*(?:is|:)?\\s*\\S+)?|\\bpasswords?\\b(?:\\s*(?:is|:)?\\s*\\S+)?',
    flags,
  );
}

function bookingPattern(flags: string): RegExp {
  return new RegExp('\\b(?:book\\s+now|instantly\\s+book|instant\\s+booking|pay\\s+now|we\\s+will\\s+charge)\\b', flags);
}

function ratingPattern(flags: string): RegExp {
  return new RegExp(
    '\\b(?:rated\\s+)?\\d(?:\\.\\d)?\\s*stars?(?:\\s+ratings?)?\\b|\\brated\\s+\\d(?:\\.\\d)?\\b|\\b\\d(?:\\.\\d)?\\s*\\/\\s*5\\b|\\bstar\\s+ratings?\\b',
    flags,
  );
}

function addressPattern(flags: string): RegExp {
  return new RegExp(
    '\\b\\d{1,6}\\s+(?:[A-Za-z0-9.\'-]+\\s+){1,4}(?:street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|circle|cir|court|ct|way)\\b',
    flags,
  );
}

function datePattern(flags: string): RegExp {
  return new RegExp(
    '\\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\\s+\\d{1,2}\\b|\\b20\\d{2}-\\d{2}-\\d{2}\\b|\\b\\d{1,2}\\/\\d{1,2}\\/\\d{2,4}\\b',
    flags,
  );
}

function hoursPattern(flags: string): RegExp {
  return new RegExp(
    '\\b\\d{1,2}:\\d{2}\\b|\\b\\d{1,2}\\s*(?:a\\.?m\\.?|p\\.?m\\.?|am|pm)\\b|\\b(?:a\\.m\\.|p\\.m\\.)\\b|\\bopen\\s+(?:daily|at|from|until)\\b|\\b(?:opens|closes)\\s+at\\b|\\bhours\\s+of\\s+operation\\b',
    flags,
  );
}

function publishedClockPhrases(): readonly string[] {
  const found = new Set<string>();
  for (const id of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(id);
    found.add(stay.checkIn);
    found.add(stay.checkOut);
    const quiet = quietHoursSentence(id);
    if (quiet) found.add(quiet);
  }
  return [...found].filter((phrase) => phrase.length >= 3).sort((left, right) => right.length - left.length);
}

function withoutPublishedClocks(text: string): string {
  let next = text;
  for (const phrase of publishedClockPhrases()) next = next.split(phrase).join(' ');
  return next;
}

function assertMakerCopy(): void {
  if (SLEEPS_TOGETHER !== SLEEPS.river + SLEEPS.ranch) throw new Error('Together sleeps drifted from River plus Ranch');
  if (makerSleeps('together') === SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon) {
    throw new Error('Together sleeps includes the Lindon House');
  }
  for (const id of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(id);
    if (!stay.checkIn || !stay.checkOut) throw new Error(`Missing stay clock for ${id}`);
    if (!quietHoursSentence(id)) throw new Error(`Missing quiet hours for ${id}`);
    if (makerSleeps(id) !== SLEEPS[id]) throw new Error(`Sleeps drifted for ${id}`);
  }
  const ids = new Set<string>();
  for (const item of UTAH_MAKER_STUDIOS) {
    if (ids.has(item.id)) throw new Error(`Duplicate maker studio ${item.id}`);
    ids.add(item.id);
    if (item.media.length === 0 || item.audiences.length === 0) throw new Error(`Studio ${item.id} is missing a medium or audience`);
    if (/\d/.test(item.query)) throw new Error(`Map query for ${item.id} includes a digit`);
    const parsed = new URL(item.url);
    if (`${parsed.origin}${parsed.pathname}` !== 'https://www.google.com/maps/search/') {
      throw new Error(`Map link for ${item.id} is not a Google Maps search`);
    }
    if (parsed.searchParams.get('api') !== '1' || parsed.searchParams.get('query') !== item.query) {
      throw new Error(`Map link for ${item.id} does not match its query`);
    }
  }
  if (UTAH_MAKER_STUDIOS.length !== 6) throw new Error('Maker studio guide expected six studios');
  for (const medium of MAKER_MEDIA) {
    if (!UTAH_MAKER_STUDIOS.some((item) => item.media.some((entry) => entry === medium))) {
      throw new Error(`Missing medium ${medium}`);
    }
  }
  for (const audience of MAKER_AUDIENCES) {
    if (!UTAH_MAKER_STUDIOS.some((item) => item.audiences.some((entry) => entry === audience))) {
      throw new Error(`Missing audience ${audience}`);
    }
  }
  for (const zone of MAKER_ZONES) {
    if (!UTAH_MAKER_STUDIOS.some((item) => item.zone === zone)) throw new Error(`Missing zone ${zone}`);
  }
  const shared = makerSharedCopy();
  const sharedIssues = makerCopyIssues(shared);
  if (sharedIssues.length > 0) throw new Error(`Shared maker copy failed: ${sharedIssues.join(', ')}`);
  for (const house of MAKER_HOUSES) {
    const sharedLeaks = makerAmenityLeaks(house, shared);
    if (sharedLeaks.length > 0) throw new Error(`Shared maker copy failed for ${house}: ${sharedLeaks.join(', ')}`);
    const text = makerHousePublicCopy(house);
    const hits = [...makerCopyIssues(text), ...makerAmenityLeaks(house, text)];
    if (hits.length > 0) throw new Error(`Utah maker studios copy failed for ${house}: ${hits.join(', ')}`);
  }
}

assertMakerCopy();
