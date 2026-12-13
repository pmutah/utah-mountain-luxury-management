/**
 * Utah Mountain hot chocolate, bakeries, ice cream, and sweet treats trail.
 *
 * Sleep counts, check-in, check-out, and the shared checkout lines come from `house-stay`.
 * `HouseId` is the argument of `houseStay` because `house-stay` imports that type and does not re-export it.
 * Quiet hours come from the published house rules via `quietHoursSentence`.
 * Together is the River House and the Ranch House. The Lindon House is a separate stay.
 * Corridor links are Google Maps searches: no shop prices, phones, street addresses, hours, or ratings.
 * Plans persist under `uml-utah-sweet-treats-v1:<house>`.
 */

import { SLEEPS, SLEEPS_TOGETHER, STAY_CHECKOUT, houseStay } from './house-stay';
import { quietHoursSentence } from './house-rules';

type HouseId = Parameters<typeof houseStay>[0];

export type TreatsHouseScope = HouseId | 'together';

export const TREATS_HOUSES: readonly TreatsHouseScope[] = ['river', 'ranch', 'lindon', 'together'];

export const TREATS_SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type TreatSeason = (typeof TREATS_SEASONS)[number];

/** Used when a month is outside 1–12. Cocoa season is the useful default. */
export const TREATS_SEASON_FALLBACK: TreatSeason = 'winter';

export const TREATS_STORAGE_PREFIX = 'uml-utah-sweet-treats-v1';
export const TREATS_STORAGE_VERSION = 1;
export const TREATS_STORAGE_LIMIT = 20000;
export const TREATS_NOTE_LIMIT = 800;
export const TREATS_DEFAULT_GUESTS = 4;

export const TREATS_SHEET_TITLE = 'Sweet Treats Trail Sheet';

export const TREATS_SUNDAY_NOTICE =
  'Utah Sunday-hours notice: many Utah Valley and Heber Valley bakeries and treat shops close on Sunday. Verify live hours before driving.';

export const TREATS_ALLERGY_NOTICE =
  'Allergy and cross-contact notice: confirm ingredients directly at the counter. Nut and dairy cross-contact is common in bakeries, creameries, cookie shops, and chocolate shops.';

export const TREATS_HOUSE_LABEL: Record<TreatsHouseScope, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River House + Ranch House',
};

export const TREATS_HOUSE_TITLE: Record<TreatsHouseScope, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River House and Ranch House',
};

const SEASON_LABEL: Record<TreatSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
};

const SEASON_SPAN: Record<TreatSeason, string> = {
  winter: 'December through March',
  spring: 'April through June',
  summer: 'July through August',
  autumn: 'September through November',
};

const SEASON_SUMMARY: Record<TreatSeason, string> = {
  winter: 'Hot chocolate and pastry boxes lead the trail. A cold treat can still be a side search.',
  spring: 'Fruit pastries and the first creamery weeks. Keep cocoa for a cool evening.',
  summer: 'Ice cream leads the daytime treats. Keep cocoa for anyone who wants a warm mug.',
  autumn: 'Pie and pastry lead, and cocoa fits the cooler evenings. Creamery searches still belong on the trail.',
};

export type TreatsCalendarSeason = {
  id: TreatSeason;
  label: string;
  span: string;
  summary: string;
};

export const TREATS_CALENDAR: readonly TreatsCalendarSeason[] = TREATS_SEASONS.map((id) => ({
  id,
  label: SEASON_LABEL[id],
  span: SEASON_SPAN[id],
  summary: SEASON_SUMMARY[id],
}));

export const TREAT_CATEGORIES = [
  'bakery_pastries',
  'ice_cream_creamery',
  'cocoa_apres',
  'utah_cookies_soda',
  'chocolate_confections',
] as const;
export type TreatCategory = (typeof TREAT_CATEGORIES)[number];

export const TREAT_CATEGORY_LABEL: Record<TreatCategory, string> = {
  bakery_pastries: 'Bakery and pastries',
  ice_cream_creamery: 'Ice cream and creamery',
  cocoa_apres: 'Cocoa and après-ski',
  utah_cookies_soda: 'Utah cookies and soda',
  chocolate_confections: 'Chocolate and confections',
};

export const TREAT_CORRIDOR_IDS = ['provo-orem-lindon', 'provo-canyon-sundance', 'heber-midway', 'park-city-main'] as const;
export type TreatCorridorId = (typeof TREAT_CORRIDOR_IDS)[number];

export const TREAT_CORRIDOR_LABEL: Record<TreatCorridorId, string> = {
  'provo-orem-lindon': 'Provo / Orem / Lindon Valley',
  'provo-canyon-sundance': 'Provo Canyon / Sundance',
  'heber-midway': 'Heber Valley / Midway',
  'park-city-main': 'Park City Main Street',
};

export const TREAT_CORRIDORS: readonly { id: TreatCorridorId; label: string }[] = TREAT_CORRIDOR_IDS.map((id) => ({
  id,
  label: TREAT_CORRIDOR_LABEL[id],
}));

export const TREAT_DIETARY = ['gluten-conscious', 'dairy-free', 'nut-aware'] as const;
export type TreatDietary = (typeof TREAT_DIETARY)[number];

export const TREAT_DIETARY_LABEL: Record<TreatDietary, string> = {
  'gluten-conscious': 'Gluten-conscious',
  'dairy-free': 'Dairy-free',
  'nut-aware': 'Nut-aware',
};

export const TREAT_DIETARY_COPY: Record<TreatDietary, string> = {
  'gluten-conscious':
    'Gluten-conscious: ask which pastries are baked apart from wheat, and which share an oven. Confirm at the counter.',
  'dairy-free':
    'Dairy-free: cocoa, ice cream, and creamery cases are often dairy. Ask what is dairy-free and whether the equipment is shared.',
  'nut-aware':
    'Nut-aware: bakeries and chocolate shops often handle nuts on shared benches. Confirm ingredients at the counter before anyone eats.',
};

export type TreatRatio = {
  guestsPerDozen: number;
  guestsPerBox: number;
};

/** Serving counts for the group. They are not prices. */
export const TREAT_RATIOS: Record<TreatSeason, TreatRatio> = {
  winter: { guestsPerDozen: 3, guestsPerBox: 8 },
  spring: { guestsPerDozen: 4, guestsPerBox: 8 },
  summer: { guestsPerDozen: 4, guestsPerBox: 6 },
  autumn: { guestsPerDozen: 3, guestsPerBox: 6 },
};

const ALL_SEASONS: readonly TreatSeason[] = ['winter', 'spring', 'summer', 'autumn'];
const WARM_SEASONS: readonly TreatSeason[] = ['spring', 'summer', 'autumn'];
const COCOA_SEASONS: readonly TreatSeason[] = ['winter', 'spring', 'autumn'];

const ICE_CREAM_OFF_SEASON = 'Cold months favor an indoor counter. The map link does not set hours.';
const COCOA_OFF_SEASON = 'Warm months still suit an evening mug. The map link does not set hours.';

export type TreatsStaging = {
  title: string;
  intro: string;
  cues: readonly string[];
};

export const TREATS_STAGING: Record<TreatsHouseScope, TreatsStaging> = {
  river: {
    title: 'River House pastry kitchen and cocoa bar',
    intro:
      'You are at the River House. Pastry and pie spreads go on the Main Lodge dining table, and the Rec Wing holds the cocoa bar.',
    cues: [
      'Use the Main Lodge large kitchen and the dining table for pastry and pie spreads.',
      'The Rec Wing cocoa bar is where mugs are poured after a canyon outing.',
      'After treats, wind down by the hot tub or the barrel sauna, and finish before canyon quiet hours.',
    ],
  },
  ranch: {
    title: 'Ranch House fireplace cocoa and yard social',
    intro:
      'You are at the Ranch House. Cocoa and pie gather at the brick fireplace, with an afternoon ice-cream social on the lawn.',
    cues: [
      'The main kitchen and the brick fireplace are the cocoa-and-pie gathering.',
      'The lawn and fenced yard host the afternoon ice-cream social.',
      'The detached casita is the quiet evening tea and dessert spot.',
    ],
  },
  lindon: {
    title: 'Lindon House coffee station and porch cones',
    intro:
      'You are at the Lindon House. The kitchen coffee station is the cocoa and pastry bar, and cones go out to the porch when the weather is kind.',
    cues: [
      'Set the cocoa and pastry bar at the kitchen coffee station.',
      'Evening treats gather at the stone fireplace.',
      'Ice-cream cones belong on the covered porch and in the fenced yard.',
    ],
  },
  together: {
    title: 'River House and Ranch House treat staging',
    intro: 'You are pairing the River House and the Ranch House. The Lindon House is not part of this stay.',
    cues: [
      'At the River House, use the Main Lodge large kitchen and the dining table for pastry and pie spreads, and keep the Rec Wing cocoa bar for mugs.',
      'At the River House, wind down by the hot tub or the barrel sauna, and finish before canyon quiet hours.',
      'At the Ranch House, the main kitchen and the brick fireplace are the cocoa-and-pie gathering. The lawn and fenced yard host the afternoon ice-cream social. The detached casita is the quiet evening tea and dessert spot.',
      'The Lindon House is not part of this pairing, so treats are not staged there.',
    ],
  },
};

export type TreatStop = {
  id: string;
  name: string;
  corridorId: TreatCorridorId;
  corridorLabel: string;
  category: TreatCategory;
  categoryLabel: string;
  blurb: string;
  bestSeasons: readonly TreatSeason[];
  offSeasonNote: string;
  query: string;
  mapUrl: string;
};

type TreatStopSeed = Omit<TreatStop, 'corridorLabel' | 'categoryLabel' | 'mapUrl'>;

const STOP_SEEDS: readonly TreatStopSeed[] = [
  {
    id: 'valley-bakery',
    name: 'Valley bakery and pastry search',
    corridorId: 'provo-orem-lindon',
    category: 'bakery_pastries',
    blurb: 'Pastry, pie, and breakfast bread searches across Provo, Orem, and Lindon. Pick a counter on the map, then confirm the case in person.',
    bestSeasons: ALL_SEASONS,
    offSeasonNote: '',
    query: 'Provo Orem Lindon Utah bakery pastry pie',
  },
  {
    id: 'valley-creamery',
    name: 'Valley ice cream and creamery search',
    corridorId: 'provo-orem-lindon',
    category: 'ice_cream_creamery',
    blurb: 'Ice cream and creamery searches in the Provo, Orem, and Lindon valley.',
    bestSeasons: WARM_SEASONS,
    offSeasonNote: ICE_CREAM_OFF_SEASON,
    query: 'Provo Orem Lindon Utah ice cream creamery',
  },
  {
    id: 'valley-cookies-soda',
    name: 'Valley cookie and craft soda search',
    corridorId: 'provo-orem-lindon',
    category: 'utah_cookies_soda',
    blurb: 'Cookie shops and craft soda stops in the Provo, Orem, and Lindon valley. Ask about flavors at the counter.',
    bestSeasons: ALL_SEASONS,
    offSeasonNote: '',
    query: 'Provo Orem Lindon Utah cookie shop craft soda',
  },
  {
    id: 'valley-chocolate',
    name: 'Valley chocolate and confection search',
    corridorId: 'provo-orem-lindon',
    category: 'chocolate_confections',
    blurb: 'Chocolate and confection searches in the Provo, Orem, and Lindon valley.',
    bestSeasons: ALL_SEASONS,
    offSeasonNote: '',
    query: 'Provo Orem Lindon Utah chocolate confection',
  },
  {
    id: 'canyon-cocoa',
    name: 'Provo Canyon and Sundance cocoa search',
    corridorId: 'provo-canyon-sundance',
    category: 'cocoa_apres',
    blurb: 'Hot chocolate and cocoa searches through Provo Canyon and Sundance.',
    bestSeasons: COCOA_SEASONS,
    offSeasonNote: COCOA_OFF_SEASON,
    query: 'Provo Canyon Sundance Utah hot chocolate cocoa',
  },
  {
    id: 'canyon-bakery',
    name: 'Provo Canyon and Sundance pastry search',
    corridorId: 'provo-canyon-sundance',
    category: 'bakery_pastries',
    blurb: 'Pastry searches through Provo Canyon and the Sundance village.',
    bestSeasons: ALL_SEASONS,
    offSeasonNote: '',
    query: 'Provo Canyon Sundance Utah bakery pastry',
  },
  {
    id: 'heber-swiss-bakery',
    name: 'Heber Valley and Midway Swiss bakery search',
    corridorId: 'heber-midway',
    category: 'bakery_pastries',
    blurb: 'Heber Valley and Midway have a Swiss bakery and creamery heritage. This stop searches bakeries along that corridor.',
    bestSeasons: ALL_SEASONS,
    offSeasonNote: '',
    query: 'Heber Valley Midway Utah Swiss bakery',
  },
  {
    id: 'heber-creamery',
    name: 'Heber Valley and Midway creamery search',
    corridorId: 'heber-midway',
    category: 'ice_cream_creamery',
    blurb: 'Heber Valley and Midway have a Swiss bakery and creamery heritage. This stop searches creameries and ice cream along that corridor.',
    bestSeasons: WARM_SEASONS,
    offSeasonNote: ICE_CREAM_OFF_SEASON,
    query: 'Heber Valley Midway Utah creamery ice cream',
  },
  {
    id: 'park-city-cocoa',
    name: 'Park City Main Street cocoa search',
    corridorId: 'park-city-main',
    category: 'cocoa_apres',
    blurb: 'Hot chocolate and cocoa searches along Park City Main Street. Plan it as a day trip and confirm the counter on the map before you drive.',
    bestSeasons: COCOA_SEASONS,
    offSeasonNote: COCOA_OFF_SEASON,
    query: 'Park City Main Street Utah hot chocolate cocoa',
  },
  {
    id: 'park-city-chocolate',
    name: 'Park City Main Street chocolate search',
    corridorId: 'park-city-main',
    category: 'chocolate_confections',
    blurb: 'Chocolate and confection searches along Park City Main Street.',
    bestSeasons: ALL_SEASONS,
    offSeasonNote: '',
    query: 'Park City Main Street Utah chocolate confection',
  },
];

export function treatsMapSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export const TREAT_STOPS: readonly TreatStop[] = STOP_SEEDS.map((seed) => ({
  ...seed,
  corridorLabel: TREAT_CORRIDOR_LABEL[seed.corridorId],
  categoryLabel: TREAT_CATEGORY_LABEL[seed.category],
  mapUrl: treatsMapSearchUrl(seed.query),
}));

export type TreatsStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type TreatsDraft = {
  v: typeof TREATS_STORAGE_VERSION;
  house: TreatsHouseScope;
  season: TreatSeason;
  guests: number;
  stopIds: string[];
  categories: TreatCategory[];
  dietary: TreatDietary[];
  note: string;
};

export type TreatsDraftInput = {
  house?: unknown;
  month?: number | null;
  season?: unknown;
  guests?: unknown;
  stopIds?: unknown;
  categories?: unknown;
  dietary?: unknown;
  note?: unknown;
};

export type LoadedTreatsDraft = {
  saved: boolean;
  draft: TreatsDraft;
};

export type TreatsStayClocks = {
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type TreatsPlan = {
  house: TreatsHouseScope;
  houseLabel: string;
  houseTitle: string;
  season: TreatSeason;
  seasonLabel: string;
  seasonSpan: string;
  seasonSummary: string;
  guests: number;
  sleepCap: number;
  dozens: number;
  boxes: number;
  mugs: number;
  guestsPerDozen: number;
  guestsPerBox: number;
  servingLine: string;
  staging: TreatsStaging;
  clocks: TreatsStayClocks;
  departureLine: string;
  sundayNotice: typeof TREATS_SUNDAY_NOTICE;
  allergyNotice: typeof TREATS_ALLERGY_NOTICE;
  dietaryNotes: readonly string[];
};

const SHARED_BLOCKS = [
  'pool table',
  'game room',
  'arcade',
  'swimwear',
  'swim wear',
  'swimsuit',
] as const;

const AMENITY_PHRASES: Record<TreatsHouseScope, readonly string[]> = {
  river: [
    ...SHARED_BLOCKS,
    'fenced yard',
    'fenced lawn',
    'casita',
    'brick fireplace',
    'stone fireplace',
    'coffee station',
    'covered porch',
    'porch',
    'ranch house',
    'lindon house',
  ],
  ranch: [
    ...SHARED_BLOCKS,
    'barrel sauna',
    'sauna',
    'riverbank',
    'riverfront',
    'river front',
    'river bank',
    'main lodge',
    'rec wing',
    'recreation wing',
    'stone fireplace',
    'coffee station',
    'covered porch',
    'porch',
    'river house',
    'lindon house',
  ],
  lindon: [
    ...SHARED_BLOCKS,
    'hot tub',
    'barrel sauna',
    'sauna',
    'main lodge',
    'rec wing',
    'recreation wing',
    'casita',
    'brick fireplace',
    'riverbank',
    'riverfront',
    'river front',
    'river bank',
    'river house',
    'ranch house',
  ],
  together: [
    ...SHARED_BLOCKS,
    'stone fireplace',
    'coffee station',
    'covered porch',
    'porch',
    'lindon house',
  ],
};

export function normalizeTreatsHouse(value: unknown): TreatsHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

export function isTreatSeason(value: unknown): value is TreatSeason {
  return value === 'winter' || value === 'spring' || value === 'summer' || value === 'autumn';
}

/**
 * Map a stay month onto the treats calendar.
 * April–June spring, July–August summer, September–November autumn, December–March winter.
 * An omitted month follows the current calendar month. Any other value uses the winter fallback.
 */
export function monthToTreatsSeason(month?: number | null): TreatSeason {
  const resolved = month === undefined ? new Date().getMonth() + 1 : month;
  if (typeof resolved !== 'number' || !Number.isInteger(resolved) || resolved < 1 || resolved > 12) {
    return TREATS_SEASON_FALLBACK;
  }
  if (resolved >= 4 && resolved <= 6) return 'spring';
  if (resolved >= 7 && resolved <= 8) return 'summer';
  if (resolved >= 9 && resolved <= 11) return 'autumn';
  return 'winter';
}

export function treatsSleepCap(house: TreatsHouseScope): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

export function treatsStayHouses(house: TreatsHouseScope): readonly HouseId[] {
  if (house === 'together') return ['river', 'ranch'];
  return [house];
}

function uniqueJoin(values: readonly string[]): string {
  const seen: string[] = [];
  for (const value of values) {
    const clean = value.trim();
    if (!clean || seen.includes(clean)) continue;
    seen.push(clean);
  }
  return seen.join(' ');
}

export function treatsStayClocks(house: TreatsHouseScope): TreatsStayClocks {
  const ids = treatsStayHouses(house);
  return {
    checkIn: uniqueJoin(ids.map((id) => houseStay(id).checkIn)),
    checkOut: uniqueJoin(ids.map((id) => houseStay(id).checkOut)),
    quietHours: uniqueJoin(ids.map((id) => quietHoursSentence(id))),
  };
}

export function treatsDepartureLine(): string {
  for (const line of STAY_CHECKOUT) {
    if (line.toLowerCase().includes('fireplace')) return line;
  }
  return STAY_CHECKOUT[0];
}

export function treatsStorageKey(house: TreatsHouseScope): string {
  return `${TREATS_STORAGE_PREFIX}:${house}`;
}

export function calendarSeason(season: TreatSeason): TreatsCalendarSeason {
  for (const item of TREATS_CALENDAR) {
    if (item.id === season) return item;
  }
  return TREATS_CALENDAR[0];
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

export function clampTreatsGuests(house: TreatsHouseScope, guests: unknown): number {
  const cap = treatsSleepCap(house);
  const count = asCount(guests);
  if (count === null) return Math.min(TREATS_DEFAULT_GUESTS, cap);
  const whole = Math.round(count);
  if (whole < 1) return 1;
  return Math.min(whole, cap);
}

function sized(guests: number, per: number): number {
  return Math.max(1, Math.ceil(guests / per));
}

function listed<T extends string>(value: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set(value.filter((item): item is string => typeof item === 'string'));
  return allowed.filter((item) => picked.has(item));
}

function categoriesFrom(value: unknown): TreatCategory[] {
  if (value === undefined || value === null) return [...TREAT_CATEGORIES];
  return listed(value, TREAT_CATEGORIES);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function amenityPattern(house: TreatsHouseScope): RegExp {
  const body = AMENITY_PHRASES[house].map(escapeRegExp).join('|');
  return new RegExp(`\\b(?:${body})\\b`, 'i');
}

function phonePattern(): RegExp {
  return /(?:\+?\d{1,2}[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}|\b801[\s.-]/;
}

function emailPattern(): RegExp {
  return /@/;
}

function pricePattern(): RegExp {
  const dollar = `\\${String.fromCharCode(36)}`;
  return new RegExp(
    `(?:${dollar}\\s*\\d[\\d,]*(?:\\.\\d+)?|\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*dollars?\\b|\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*usd\\b|${dollar})`,
    'i',
  );
}

function bookingPattern(): RegExp {
  return /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge|we['\u2019]ll\s+charge)\b/i;
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b(?:\s*(?:is|was|:|#)?\s*[A-Za-z0-9-]{2,})?|\b(?:wi-?fi|wifi)\b(?:\s*(?:password|passcode|network|code))?(?:\s*(?:is|was|:|#)?\s*\S+)?|\b(?:passwords?|passcodes?)\b(?:\s*(?:is|was|:|#)?\s*\S+)?/i;
}

function clockPattern(): RegExp {
  return /\b\d{1,2}:\d{2}\s*(?:a\.m\.|p\.m\.|am|pm)?\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b/i;
}

function datePattern(): RegExp {
  return /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
}

function sentenceBlocked(sentence: string, house: TreatsHouseScope): boolean {
  return (
    amenityPattern(house).test(sentence) ||
    phonePattern().test(sentence) ||
    emailPattern().test(sentence) ||
    pricePattern().test(sentence) ||
    bookingPattern().test(sentence) ||
    secretPattern().test(sentence) ||
    clockPattern().test(sentence) ||
    datePattern().test(sentence)
  );
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function tidy(text: string): string {
  return text.replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
}

/** Drop sentences that carry a secret, a phone, an email, a price, a booking push, a clock, or a wrong-house amenity. */
export function scrubTreatsNote(value: unknown, house?: unknown): string {
  const scope = normalizeTreatsHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  return tidy(kept.join(' ')).slice(0, TREATS_NOTE_LIMIT);
}

function toggleListed<T extends string>(current: readonly T[], id: string, allowed: readonly T[]): T[] {
  const picked = new Set<string>(current);
  if (allowed.some((item) => item === id)) {
    if (picked.has(id)) picked.delete(id);
    else picked.add(id);
  }
  return allowed.filter((item) => picked.has(item));
}

export function createTreatsDraft(input: TreatsDraftInput = {}): TreatsDraft {
  const house = normalizeTreatsHouse(input.house);
  const season = isTreatSeason(input.season)
    ? input.season
    : input.season === undefined
      ? monthToTreatsSeason(input.month)
      : TREATS_SEASON_FALLBACK;
  const guests = input.guests === undefined ? clampTreatsGuests(house, TREATS_DEFAULT_GUESTS) : clampTreatsGuests(house, input.guests);
  return {
    v: TREATS_STORAGE_VERSION,
    house,
    season,
    guests,
    stopIds: listed(input.stopIds, TREAT_STOPS.map((stop) => stop.id)),
    categories: categoriesFrom(input.categories),
    dietary: listed(input.dietary, TREAT_DIETARY),
    note: scrubTreatsNote(input.note, house),
  };
}

export function toggleTreatStop(draft: TreatsDraft, id: string): TreatsDraft {
  return { ...draft, stopIds: toggleListed(draft.stopIds, id, TREAT_STOPS.map((stop) => stop.id)) };
}

export function toggleTreatCategory(draft: TreatsDraft, id: string): TreatsDraft {
  return { ...draft, categories: toggleListed(draft.categories, id, TREAT_CATEGORIES) };
}

export function toggleTreatDietary(draft: TreatsDraft, id: string): TreatsDraft {
  return { ...draft, dietary: toggleListed(draft.dietary, id, TREAT_DIETARY) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function emptyDraft(house: TreatsHouseScope, month?: number | null): LoadedTreatsDraft {
  return { saved: false, draft: createTreatsDraft({ house, month }) };
}

export function loadTreatsDraft(
  storage: TreatsStorage | null | undefined,
  house: unknown,
  month?: number | null,
): LoadedTreatsDraft {
  const scope = normalizeTreatsHouse(house);
  const fallback = emptyDraft(scope, month);
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(treatsStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > TREATS_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return fallback;
    if (parsed.v !== TREATS_STORAGE_VERSION || parsed.house !== scope) return fallback;
    return {
      saved: true,
      draft: createTreatsDraft({
        house: scope,
        month,
        season: parsed.season,
        guests: parsed.guests,
        stopIds: parsed.stopIds,
        categories: parsed.categories,
        dietary: parsed.dietary,
        note: parsed.note,
      }),
    };
  } catch {
    return fallback;
  }
}

export function saveTreatsDraft(storage: TreatsStorage | null | undefined, draft: TreatsDraft): void {
  if (!storage) return;
  const clean = createTreatsDraft(draft);
  const payload = JSON.stringify(clean);
  if (payload.length > TREATS_STORAGE_LIMIT) return;
  try {
    storage.setItem(treatsStorageKey(clean.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetTreatsDraft(
  storage: TreatsStorage | null | undefined,
  house: unknown,
  month?: number | null,
): TreatsDraft {
  const scope = normalizeTreatsHouse(house);
  if (storage) {
    try {
      storage.removeItem(treatsStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createTreatsDraft({ house: scope, month });
}

function servingCopy(dozens: number, boxes: number, mugs: number, guestsPerDozen: number, guestsPerBox: number): string {
  const dozenLabel = dozens === 1 ? '1 dozen pastries or cookies' : `${dozens} dozens of pastries or cookies`;
  const boxLabel = boxes === 1 ? '1 share box' : `${boxes} share boxes`;
  const mugLabel = mugs === 1 ? '1 cocoa mug' : `${mugs} cocoa mugs`;
  return `Plan ${dozenLabel} and ${boxLabel}. Set out ${mugLabel}, one per guest. About one dozen for every ${guestsPerDozen} guests, and one share box for every ${guestsPerBox} guests. These are serving counts only.`;
}

export function buildTreatsPlan(house: unknown, guests: unknown, season: unknown, dietary?: unknown): TreatsPlan {
  const scope = normalizeTreatsHouse(house);
  const picked = isTreatSeason(season) ? season : TREATS_SEASON_FALLBACK;
  const headcount = clampTreatsGuests(scope, guests);
  const ratio = TREAT_RATIOS[picked];
  const profile = calendarSeason(picked);
  const flags = listed(dietary, TREAT_DIETARY);
  const dozens = sized(headcount, ratio.guestsPerDozen);
  const boxes = sized(headcount, ratio.guestsPerBox);
  return {
    house: scope,
    houseLabel: TREATS_HOUSE_LABEL[scope],
    houseTitle: TREATS_HOUSE_TITLE[scope],
    season: picked,
    seasonLabel: profile.label,
    seasonSpan: profile.span,
    seasonSummary: profile.summary,
    guests: headcount,
    sleepCap: treatsSleepCap(scope),
    dozens,
    boxes,
    mugs: headcount,
    guestsPerDozen: ratio.guestsPerDozen,
    guestsPerBox: ratio.guestsPerBox,
    servingLine: servingCopy(dozens, boxes, headcount, ratio.guestsPerDozen, ratio.guestsPerBox),
    staging: TREATS_STAGING[scope],
    clocks: treatsStayClocks(scope),
    departureLine: treatsDepartureLine(),
    sundayNotice: TREATS_SUNDAY_NOTICE,
    allergyNotice: TREATS_ALLERGY_NOTICE,
    dietaryNotes: flags.map((id) => TREAT_DIETARY_COPY[id]),
  };
}

function stopById(id: string): TreatStop | undefined {
  return TREAT_STOPS.find((stop) => stop.id === id);
}

export function formatTreatsSheet(input: TreatsDraftInput = {}): string {
  const draft = createTreatsDraft(input);
  const plan = buildTreatsPlan(draft.house, draft.guests, draft.season, draft.dietary);
  const lines: string[] = [
    TREATS_SHEET_TITLE,
    plan.sundayNotice,
    plan.allergyNotice,
    '',
    plan.houseTitle,
    plan.staging.intro,
    `Check-in: ${plan.clocks.checkIn}`,
    `Check-out: ${plan.clocks.checkOut}`,
    plan.clocks.quietHours,
    `Published checkout: ${plan.departureLine}`,
    '',
    `Season: ${plan.seasonLabel} (${plan.seasonSpan})`,
    plan.seasonSummary,
    `Guests: ${plan.guests}`,
    `Published beds: ${plan.sleepCap}`,
    '',
    'Serving counts',
    `Pastry or cookie dozens: ${plan.dozens}`,
    `Share boxes: ${plan.boxes}`,
    `Cocoa mugs: ${plan.mugs}`,
    plan.servingLine,
    '',
    'Dietary reminders',
  ];
  if (plan.dietaryNotes.length === 0) lines.push('No extra dietary flags selected.');
  else for (const note of plan.dietaryNotes) lines.push(note);
  lines.push('', 'Stops');
  if (draft.stopIds.length === 0) {
    lines.push('No treat stops saved yet.');
  } else {
    for (const id of draft.stopIds) {
      const stop = stopById(id);
      if (!stop) continue;
      lines.push(`${stop.name} — ${stop.corridorLabel} — ${stop.categoryLabel}`);
      lines.push(stop.blurb);
      if (!stop.bestSeasons.includes(draft.season) && stop.offSeasonNote) lines.push(stop.offSeasonNote);
      lines.push(`Map: ${stop.mapUrl}`);
    }
  }
  lines.push('', plan.staging.title);
  for (const cue of plan.staging.cues) lines.push(cue);
  lines.push('', 'Trip note', draft.note || 'None yet.', '', plan.sundayNotice, plan.allergyNotice);
  return lines.join('\n').trim();
}

export function treatsCatalogText(): string {
  const plans = TREATS_HOUSES.flatMap((house) =>
    TREATS_SEASONS.map((season) => buildTreatsPlan(house, TREATS_DEFAULT_GUESTS, season, TREAT_DIETARY)),
  );
  const sheets = TREATS_HOUSES.map((house) =>
    formatTreatsSheet({
      house,
      month: 1,
      stopIds: TREAT_STOPS.map((stop) => stop.id),
      dietary: [...TREAT_DIETARY],
      note: 'Cocoa after the outing.',
    }),
  );
  return [
    TREATS_SUNDAY_NOTICE,
    TREATS_ALLERGY_NOTICE,
    TREATS_SHEET_TITLE,
    treatsDepartureLine(),
    ...Object.values(TREATS_HOUSE_LABEL),
    ...Object.values(TREATS_HOUSE_TITLE),
    ...TREATS_CALENDAR.flatMap((season) => [season.label, season.span, season.summary]),
    ...Object.values(TREAT_CATEGORY_LABEL),
    ...Object.values(TREAT_CORRIDOR_LABEL),
    ...Object.values(TREAT_DIETARY_LABEL),
    ...Object.values(TREAT_DIETARY_COPY),
    ...TREAT_STOPS.flatMap((stop) => [
      stop.name,
      stop.blurb,
      stop.offSeasonNote,
      stop.query,
      stop.mapUrl,
      stop.corridorLabel,
      stop.categoryLabel,
    ]),
    ...TREATS_HOUSES.flatMap((house) => {
      const block = TREATS_STAGING[house];
      return [block.title, block.intro, ...block.cues];
    }),
    ...plans.flatMap((plan) => [
      plan.servingLine,
      plan.clocks.checkIn,
      plan.clocks.checkOut,
      plan.clocks.quietHours,
      plan.departureLine,
      ...plan.dietaryNotes,
    ]),
    ...sheets,
  ].join('\n');
}
