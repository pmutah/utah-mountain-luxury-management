/**
 * Utah Mountain local shopping, art galleries, and Wasatch boutique strolls.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. Together is the
 * River House plus the Ranch House. The Lindon House is a separate stay.
 * Check-in and check-out are read from `houseStay`. Quiet hours are read from
 * `quietHoursSentence` — house rules publish that clock; `house-stay` does not
 * export it. District links are Google Maps searches. Published copy does not
 * invent a price, a phone, a street address, a store hour, a rating, or a
 * booking pitch. Pure functions never touch the DOM. Plans persist under
 * `uml-utah-local-shopping-v1:<house>`.
 */

import { quietHoursSentence } from './house-rules';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import type { HouseId } from './market/types';

export type { HouseId };
export type ShoppingHouseScope = HouseId | 'together';

export const SHOPPING_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export const SHOPPING_SEASONS = [
  'winter_apres_and_holiday',
  'spring_gallery_stroll',
  'summer_open_air_walk',
  'autumn_canyon_markets',
] as const;
export type ShoppingSeason = (typeof SHOPPING_SEASONS)[number];

/** Used when a month is missing, fractional, or outside 1–12. */
export const SHOPPING_SEASON_FALLBACK: ShoppingSeason = 'summer_open_air_walk';

export const SHOPPING_CATEGORIES = [
  'alpine_artisan',
  'historic_main_street',
  'art_galleries',
  'valley_outlets',
] as const;
export type ShoppingCategory = (typeof SHOPPING_CATEGORIES)[number];

export const SHOPPING_CATEGORY_FILTERS = ['all', ...SHOPPING_CATEGORIES] as const;
export type ShoppingCategoryFilter = (typeof SHOPPING_CATEGORY_FILTERS)[number];

export const SHOPPING_ACCESS_FILTERS = ['all', 'stroller'] as const;
export type ShoppingAccessFilter = (typeof SHOPPING_ACCESS_FILTERS)[number];

export const SHOPPING_STORAGE_PREFIX = 'uml-utah-local-shopping-v1';
export const SHOPPING_STORAGE_VERSION = 1 as const;
export const SHOPPING_STORAGE_LIMIT = 20000;
export const SHOPPING_NOTE_LIMIT = 800;
export const SHOPPING_DEFAULT_GUESTS = 4;

export const SHOPPING_GUIDE_TITLE =
  'Utah Mountain Local Shopping, Art Galleries & Wasatch Boutique Stroll Guide';
export const SHOPPING_SHEET_TITLE = 'Local Shopping & Gallery Stroll Sheet';
export const SHOPPING_NOTICE_TITLE = 'Utah Sunday-Hours & Seasonal-Road Notice';
export const SHOPPING_SUNDAY_NOTICE =
  'Many independent Utah Valley boutiques and local galleries observe reduced or closed Sunday hours and seasonal schedules. Always confirm live hours directly before driving, and check UDOT canyon and pass conditions before winter runs to Park City or Sundance.';
export const SHOPPING_MAP_HONESTY =
  'Map search only. This sheet leaves out prices, phone numbers, ratings, store hours, and street addresses.';

export const SHOPPING_HOUSE_LABEL: Record<ShoppingHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River and Ranch Together',
};

export const SHOPPING_HOUSE_TITLE: Record<ShoppingHouseScope, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River House and Ranch House',
};

export const SHOPPING_CATEGORY_LABEL: Record<ShoppingCategoryFilter, string> = {
  all: 'All districts',
  alpine_artisan: 'Alpine artisan',
  historic_main_street: 'Historic main street',
  art_galleries: 'Art galleries',
  valley_outlets: 'Valley outlets',
};

export const SHOPPING_ACCESS_LABEL: Record<ShoppingAccessFilter, string> = {
  all: 'Any walking',
  stroller: 'Stroller and accessible',
};

export type ShoppingSeasonProfile = {
  id: ShoppingSeason;
  label: string;
  span: string;
  summary: string;
  walking: string;
};

export const SHOPPING_SEASON_PROFILE: Record<ShoppingSeason, ShoppingSeasonProfile> = {
  winter_apres_and_holiday: {
    id: 'winter_apres_and_holiday',
    label: 'Winter apres and holiday',
    span: 'November through March',
    summary:
      'Holiday windows and apres browsing suit warm layers. Step into galleries between cold stretches, and check canyon conditions before a Wasatch Back or Sundance drive.',
    walking: 'Warm layers, a wind shell, and shoes with grip.',
  },
  spring_gallery_stroll: {
    id: 'spring_gallery_stroll',
    label: 'Spring gallery stroll',
    span: 'April through May',
    summary: 'Gallery strolls swing between sun and a cold breeze. A light shell covers brick sidewalks and village walks.',
    walking: 'A light shell and walking shoes for a cool breeze.',
  },
  summer_open_air_walk: {
    id: 'summer_open_air_walk',
    label: 'Summer open-air walk',
    span: 'June through August',
    summary: 'Open-air courtyards and village walks are sun-hat weather. Carry water and keep a shade stop in the plan.',
    walking: 'A sun hat, water, and breathable layers.',
  },
  autumn_canyon_markets: {
    id: 'autumn_canyon_markets',
    label: 'Autumn canyon markets',
    span: 'September through October',
    summary: 'Canyon markets and clear walking weather, with a cool evening. A warm layer rides in the tote for the drive home.',
    walking: 'A warm layer for the evening drive back.',
  },
};

export type ShoppingChecklistItem = {
  id: string;
  label: string;
};

const SHARED_CHECKLIST: readonly ShoppingChecklistItem[] = [
  { id: 'totes', label: 'Reusable shopping totes for prints, textiles, and small crafts' },
  { id: 'shoes', label: 'Comfortable walking shoes' },
  { id: 'sunday-hours', label: 'Confirm live boutique and gallery hours before driving, especially on Sunday' },
  { id: 'udot', label: 'Check UDOT canyon and pass conditions before a winter run to Park City or Sundance' },
  { id: 'layers', label: 'A layer for the walk and the drive back to the house' },
];

const RIVER_CHECKLIST: readonly ShoppingChecklistItem[] = [
  { id: 'river-garage', label: 'Drop shopping totes in the heated game garage before the Main Lodge and the Rec Wing' },
  { id: 'river-swim', label: 'Swimwear for the hot tub or barrel sauna after the stroll' },
];

const RANCH_CHECKLIST: readonly ShoppingChecklistItem[] = [
  { id: 'ranch-swim', label: 'Swimwear for the pergola hot tub after the stroll' },
  { id: 'ranch-hearth', label: 'Evening by the brick fireplace, the fenced yard, or the detached casita' },
];

const LINDON_CHECKLIST: readonly ShoppingChecklistItem[] = [
  { id: 'lindon-porch', label: 'Set shopping totes on the covered porch before heading inside' },
  { id: 'lindon-coffee', label: 'Coffee from the kitchen and coffee station' },
  { id: 'lindon-hearth', label: 'Settle in by the stone fireplace' },
];

export type ShoppingReturn = {
  title: string;
  body: string;
  timing: string;
};

const RETURN_BODIES: Record<ShoppingHouseScope, { title: string; body: string }> = {
  river: {
    title: 'Post-stroll unwind at the Provo Canyon River House',
    body: 'The River House is the Provo Canyon base for this stroll. Drop shopping totes in the heated game garage before heading inside the Main Lodge and the Rec Wing. Unwind in the hot tub or the barrel sauna within published canyon quiet hours.',
  },
  ranch: {
    title: 'Post-stroll unwind at the Ranch House',
    body: 'The Ranch House is the Lindon foothills base, with fast valley access to Orem, Provo Center Street, and Traverse Mountain. Return to the brick fireplace, the pergola hot tub, the fenced yard, or the detached casita.',
  },
  lindon: {
    title: 'Post-stroll unwind at the Lindon House',
    body: 'The Lindon House is an easy valley-corridor base near Orem, Lehi, and Provo boutiques. Relax on the covered porch or by the stone fireplace with coffee from the kitchen and coffee station.',
  },
  together: {
    title: 'Post-stroll unwind for the River House and the Ranch House',
    body: 'This stay pairs the River House and the Ranch House only. It leaves the Lindon House out. From the River House in Provo Canyon, drop shopping totes in the heated game garage before heading inside the Main Lodge and the Rec Wing, then unwind in the hot tub or the barrel sauna within published canyon quiet hours. From the Ranch House in the Lindon foothills, Orem, Provo Center Street, and Traverse Mountain are a fast valley hop. Return there to the brick fireplace, the pergola hot tub, the fenced yard, or the detached casita.',
  },
};

/**
 * Phrases that do not belong on that stay. A guest note that names one is dropped.
 * River keeps the heated game garage, hot tub, and barrel sauna.
 * Ranch keeps the pergola hot tub, brick fireplace, fenced yard, and detached casita.
 * Lindon keeps the covered porch, stone fireplace, and coffee station, and never a tub, sauna, or swimwear line.
 * Together is River plus Ranch and leaves Lindon amenities out.
 */
const AMENITY_PHRASES: Record<ShoppingHouseScope, readonly string[]> = {
  river: [
    'fenced yard',
    'pool table',
    'arcade',
    'game room',
    'detached casita',
    'casita',
    'pergola',
    'brick fireplace',
    'stone fireplace',
    'covered porch',
    'coffee station',
    'lindon house',
    'ranch house',
  ],
  ranch: [
    'barrel sauna',
    'sauna',
    'riverbank',
    'river front',
    'riverfront',
    'river bank',
    'heated game garage',
    'game garage',
    'main lodge',
    'rec wing',
    'recreation wing',
    'stone fireplace',
    'covered porch',
    'coffee station',
    'lindon house',
    'river house',
    'pool table',
    'arcade',
  ],
  lindon: [
    'hot tub',
    'barrel sauna',
    'sauna',
    'swimwear',
    'swimsuit',
    'bathing suit',
    'game room',
    'pool table',
    'arcade',
    'heated game garage',
    'game garage',
    'main lodge',
    'rec wing',
    'recreation wing',
    'pergola',
    'detached casita',
    'casita',
    'brick fireplace',
    'fenced yard',
    'riverbank',
    'river front',
    'riverfront',
    'river bank',
    'river house',
    'ranch house',
  ],
  together: [
    'stone fireplace',
    'covered porch',
    'coffee station',
    'lindon house',
    'pool table',
    'arcade',
  ],
};

export type ShoppingDistrict = {
  id: string;
  name: string;
  area: string;
  categories: readonly ShoppingCategory[];
  strollerFriendly: boolean;
  strollerNote: string;
  winterRoad: boolean;
  summary: string;
  roadNote: string;
  seasonNotes: Record<ShoppingSeason, string>;
  query: string;
  mapUrl: string;
};

export type ShoppingStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type ShoppingPlan = {
  v: typeof SHOPPING_STORAGE_VERSION;
  house: ShoppingHouseScope;
  season: ShoppingSeason;
  category: ShoppingCategoryFilter;
  access: ShoppingAccessFilter;
  guests: number;
  stopIds: string[];
  packedIds: string[];
  note: string;
};

export type ShoppingPlanInput = {
  house?: unknown;
  month?: number;
  season?: unknown;
  category?: unknown;
  access?: unknown;
  guests?: unknown;
  stopIds?: unknown;
  packedIds?: unknown;
  note?: unknown;
};

export type LoadedShoppingPlan = {
  saved: boolean;
  plan: ShoppingPlan;
};

export type ShoppingClocks = {
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

const STROLLER_YES =
  'Stroller and accessible walking is a planning tag for this paved stroll. Confirm ramps and curb cuts before you go.';
const STROLLER_NO =
  'Mountain or historic paths may include steps, brick, or winter ice. Confirm an accessible route before you go.';

function seasonNotes(winter: string, spring: string, summer: string, autumn: string): Record<ShoppingSeason, string> {
  return {
    winter_apres_and_holiday: winter,
    spring_gallery_stroll: spring,
    summer_open_air_walk: summer,
    autumn_canyon_markets: autumn,
  };
}

function phonePattern(): RegExp {
  return /(?:\+?\d{1,2}[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}|\b801\s*[-.]/;
}

function emailPattern(): RegExp {
  return /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
}

function pricePattern(): RegExp {
  const dollar = `\\${String.fromCharCode(36)}`;
  return new RegExp(
    `(?:${dollar}\\s*\\d[\\d,]*(?:\\.\\d+)?|\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*(?:dollars|usd)\\b|${dollar}|\\b(?:discounts?|percent\\s+off)\\b|\\d+\\s*%\\s*off)`,
    'i',
  );
}

function numberedStreetPattern(): RegExp {
  return /\b\d{1,6}\s+[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,4}\s+(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|court|ct)\b/i;
}

function bookingPattern(): RegExp {
  const parts = [
    ['book', 'now'],
    ['instantly', 'book'],
    ['instant', 'book'],
    ['pay', 'now'],
    ['we', 'will', 'charge'],
    ["we'll", 'charge'],
    ['we\u2019ll', 'charge'],
  ].map((words) => words.join('\\s+'));
  return new RegExp(`\\b(?:${parts.join('|')})\\b`, 'i');
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b(?:\s*(?:is|was|:|#)?\s*[A-Za-z0-9-]{2,})?|\b(?:wi-?fi|wifi)\b(?:\s*(?:password|passcode|network|code))?(?:\s*(?:is|was|:|#)?\s*\S+)?|\b(?:passwords?|passcodes?|secrets?)\b(?:\s*(?:is|was|:|#)?\s*\S+)?/i;
}

function ratingPattern(): RegExp {
  return /\b(?:rated|star ratings?|five stars|four stars)\b|\b\d(?:\.\d)?\s*\/\s*5\b|\b\d(?:\.\d)?\s*-?\s*stars?\b/i;
}

function inventedHoursPattern(): RegExp {
  return /\b(?:open|closes|close|closed)\s+(?:at|from|daily|until)\b/i;
}

/** Google Maps search only. Rejects phones, prices, and numbered street addresses. District names may say Main Street or Center Street. */
export function shoppingMapSearchUrl(query: string): string {
  const trimmed = query.trim().replace(/\s+/g, ' ');
  if (
    trimmed.length === 0 ||
    /\d/.test(trimmed) ||
    /https?:|@/i.test(trimmed) ||
    phonePattern().test(trimmed) ||
    pricePattern().test(trimmed) ||
    numberedStreetPattern().test(trimmed)
  ) {
    throw new Error('Shopping map search needs a place name without a phone, price, or street address');
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}

function district(
  id: string,
  name: string,
  area: string,
  categories: readonly ShoppingCategory[],
  strollerFriendly: boolean,
  winterRoad: boolean,
  summary: string,
  roadNote: string,
  notes: Record<ShoppingSeason, string>,
  query: string,
): ShoppingDistrict {
  return {
    id,
    name,
    area,
    categories,
    strollerFriendly,
    strollerNote: strollerFriendly ? STROLLER_YES : STROLLER_NO,
    winterRoad,
    summary,
    roadNote,
    seasonNotes: notes,
    query,
    mapUrl: shoppingMapSearchUrl(query),
  };
}

export const UTAH_SHOPPING_DISTRICTS: readonly ShoppingDistrict[] = [
  district(
    'sundance-studio',
    'Sundance Mountain Resort General Store & Art Studio',
    'Provo Canyon',
    ['alpine_artisan'],
    false,
    true,
    'Mountain-crafted goods, textiles, and a glassblowing and art studio stroll in Provo Canyon.',
    'The drive follows Provo Canyon. Check UDOT before a winter run up to Sundance.',
    seasonNotes(
      'Holiday and apres browsing between the general store and the art studio. Wear a wind shell and shoes with grip.',
      'A cool canyon stroll between textiles and the glass studio. A light shell is enough.',
      'A warm canyon walk. Carry water and step inside the studio when the sun is high.',
      'Clear canyon light and local crafts. A warm layer rides home in the tote.',
    ),
    'Sundance Mountain Resort General Store and Art Studio Provo Canyon Utah',
  ),
  district(
    'provo-center',
    'Downtown Provo Center Street Boutiques, Indie Bookstores & Galleries',
    'Downtown Provo',
    ['historic_main_street', 'art_galleries'],
    true,
    false,
    'A walkable historic brick corridor of local crafts, vintage finds, indie bookstores, and galleries in downtown Provo.',
    '',
    seasonNotes(
      'Brick sidewalks can be icy. Step into bookstores and galleries to warm up between blocks.',
      'A bright gallery and vintage stroll on the historic brick corridor.',
      'A shaded sidewalk walk for crafts, books, and galleries. Carry water.',
      'Clear walking weather for vintage finds and galleries, with a cool evening.',
    ),
    'Downtown Provo Center Street boutiques bookstores galleries Provo Utah',
  ),
  district(
    'university-place',
    'University Place',
    'Orem',
    ['valley_outlets'],
    true,
    false,
    'Open-air valley shopping and a family-friendly courtyard in Orem.',
    '',
    seasonNotes(
      'The courtyard is an open-air valley walk. Wear a wind shell between shops.',
      'A family courtyard stroll when the breeze is still cool.',
      'A sunny open-air courtyard. A hat and water help the longer walk.',
      'A mild open-air walk with a layer for the evening drive.',
    ),
    'University Place Orem Utah',
  ),
  district(
    'traverse-outlets',
    'Outlets at Traverse Mountain',
    'Lehi',
    ['valley_outlets'],
    true,
    false,
    'An easy I-15 valley outlet stroll and outdoor-gear browse in Lehi.',
    '',
    seasonNotes(
      'A valley outlet walk. A wind shell covers the outdoor-gear browse between shops.',
      'A mild outlet and outdoor-gear stroll.',
      'A sunny outlet courtyard. Carry water for the longer browse.',
      'A crisp outlet walk with a layer for the drive home.',
    ),
    'Outlets at Traverse Mountain Lehi Utah',
  ),
  district(
    'park-city-main',
    'Historic Main Street Park City Galleries & Boutiques',
    'Park City',
    ['historic_main_street', 'art_galleries'],
    false,
    true,
    'Alpine art galleries, western wear, and mountain home decor on Historic Main Street in Park City.',
    'Allow extra time for parking. Check UDOT canyon and pass conditions before a winter drive.',
    seasonNotes(
      'Holiday and apres gallery browsing. Wear warm layers, allow extra time for parking, and check the canyon before the drive.',
      'A cool gallery and western-wear stroll. A light shell covers the sidewalk.',
      'An alpine sidewalk walk for galleries and mountain decor. Carry water.',
      'Clear Wasatch light for galleries and boutiques, with a cool evening walk back to the car.',
    ),
    'Historic Main Street Park City galleries boutiques Utah',
  ),
  district(
    'midway-heber',
    'Midway & Heber Valley Artisan Shops',
    'Midway and Heber Valley',
    ['alpine_artisan'],
    true,
    true,
    'Swiss-inspired village boutiques and local mountain crafts in Midway and Heber Valley.',
    'The drive up to Midway and Heber Valley can be wintry. Check UDOT canyon conditions before you leave.',
    seasonNotes(
      'Village boutiques in cold, clear weather. Wear a wind shell and check the canyon before the drive.',
      'A Swiss-village stroll for local mountain crafts. A light shell covers a breezy walk.',
      'A warm village walk. Carry water between the shops.',
      'Harvest-season crafts and a cool evening. A warm layer rides home in the tote.',
    ),
    'Midway and Heber Valley artisan shops Utah',
  ),
  district(
    'springville-art',
    'Springville Art City & Local Galleries',
    'Springville',
    ['art_galleries'],
    true,
    false,
    "Utah's historic Art City district for fine-art browsing and local galleries in Springville.",
    '',
    seasonNotes(
      'Indoor fine-art browsing for a cold afternoon in Art City.',
      'A gallery stroll through Art City when the light is soft.',
      'A warm afternoon for local galleries. Step inside when the sun is high.',
      'Clear light for fine-art browsing, with a layer for the evening.',
    ),
    'Springville Art City galleries Utah',
  ),
];

export function normalizeShoppingHouse(value: unknown): ShoppingHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

/** Together is the River House and the Ranch House. Lindon is never included. */
export function shoppingStayIds(house: unknown): readonly HouseId[] {
  const scope = normalizeShoppingHouse(house);
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

function isShoppingSeason(value: unknown): value is ShoppingSeason {
  return (
    value === 'winter_apres_and_holiday' ||
    value === 'spring_gallery_stroll' ||
    value === 'summer_open_air_walk' ||
    value === 'autumn_canyon_markets'
  );
}

/**
 * Map a stay month onto the shopping calendar.
 * November–March winter apres and holiday, April–May spring gallery stroll,
 * June–August summer open-air walk, September–October autumn canyon markets.
 * An omitted month follows the current calendar month. Any other value uses the summer fallback.
 */
export function monthToShoppingSeason(month?: number): ShoppingSeason {
  const resolved = month === undefined ? new Date().getMonth() + 1 : month;
  if (typeof resolved !== 'number' || !Number.isInteger(resolved) || resolved < 1 || resolved > 12) {
    return SHOPPING_SEASON_FALLBACK;
  }
  if (resolved >= 6 && resolved <= 8) return 'summer_open_air_walk';
  if (resolved >= 4 && resolved <= 5) return 'spring_gallery_stroll';
  if (resolved >= 9 && resolved <= 10) return 'autumn_canyon_markets';
  return 'winter_apres_and_holiday';
}

function normalizeCategory(value: unknown): ShoppingCategoryFilter {
  if (
    value === 'all' ||
    value === 'alpine_artisan' ||
    value === 'historic_main_street' ||
    value === 'art_galleries' ||
    value === 'valley_outlets'
  ) {
    return value;
  }
  return 'all';
}

function normalizeAccess(value: unknown): ShoppingAccessFilter {
  if (value === 'all' || value === 'stroller') return value;
  return 'all';
}

export function districtsFor(category: unknown, access: unknown): ShoppingDistrict[] {
  const categoryFilter = normalizeCategory(category);
  const accessFilter = normalizeAccess(access);
  return UTAH_SHOPPING_DISTRICTS.filter((item) => {
    if (categoryFilter !== 'all' && !item.categories.includes(categoryFilter)) return false;
    if (accessFilter === 'stroller' && !item.strollerFriendly) return false;
    return true;
  });
}

export function districtById(id: string): ShoppingDistrict | undefined {
  return UTAH_SHOPPING_DISTRICTS.find((item) => item.id === id);
}

export function districtSeasonNote(item: ShoppingDistrict, season: ShoppingSeason): string {
  return item.seasonNotes[season];
}

export function districtCategoryLine(item: ShoppingDistrict): string {
  return item.categories.map((category) => SHOPPING_CATEGORY_LABEL[category]).join(', ');
}

function uniqueJoin(values: readonly string[]): string {
  const seen: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed || seen.includes(trimmed)) continue;
    seen.push(trimmed);
  }
  return seen.join(' ');
}

export function publishedShoppingClocks(house: unknown): ShoppingClocks {
  const ids = shoppingStayIds(house);
  return {
    checkIn: uniqueJoin(ids.map((id) => houseStay(id).checkIn)),
    checkOut: uniqueJoin(ids.map((id) => houseStay(id).checkOut)),
    quietHours: uniqueJoin(ids.map((id) => quietHoursSentence(id))),
  };
}

function timingFor(clocks: ShoppingClocks): string {
  const quiet = clocks.quietHours ? `${clocks.quietHours} ` : '';
  return `Published stay check-in is ${clocks.checkIn}. Checkout is ${clocks.checkOut}. ${quiet}Finish the stroll and be back at the house before quiet hours.`
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function shoppingReturnFor(house: unknown): ShoppingReturn {
  const scope = normalizeShoppingHouse(house);
  const body = RETURN_BODIES[scope];
  return { title: body.title, body: body.body, timing: timingFor(publishedShoppingClocks(scope)) };
}

export function shoppingReturnText(house: unknown): string {
  const cue = shoppingReturnFor(house);
  return [cue.title, cue.body, cue.timing].join('\n');
}

/** Published overnight cap. Together is River plus Ranch only, so Lindon is not added. */
export function shoppingSleepCap(house: ShoppingHouseScope): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value.trim())) return Number(value.trim());
  return null;
}

export function clampShoppingGuests(house: ShoppingHouseScope, guests: unknown): number {
  const cap = shoppingSleepCap(house);
  const count = asCount(guests);
  if (count === null) return Math.min(SHOPPING_DEFAULT_GUESTS, cap);
  const whole = Math.round(count);
  if (whole < 1) return 1;
  return Math.min(whole, cap);
}

export function shoppingChecklist(house: unknown): ShoppingChecklistItem[] {
  const scope = normalizeShoppingHouse(house);
  const items =
    scope === 'river'
      ? [...SHARED_CHECKLIST, ...RIVER_CHECKLIST]
      : scope === 'ranch'
        ? [...SHARED_CHECKLIST, ...RANCH_CHECKLIST]
        : scope === 'lindon'
          ? [...SHARED_CHECKLIST, ...LINDON_CHECKLIST]
          : [...SHARED_CHECKLIST, ...RIVER_CHECKLIST, ...RANCH_CHECKLIST];
  return items.map((item) => ({ ...item }));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, (match) => `\\${match}`);
}

function amenityPattern(house: ShoppingHouseScope): RegExp {
  const phrases = [...AMENITY_PHRASES[house]].sort((a, b) => b.length - a.length).map(escapeRegExp);
  return new RegExp(`\\b(?:${phrases.join('|')})\\b`, 'i');
}

function sentenceBlocked(sentence: string, house: ShoppingHouseScope): boolean {
  return (
    amenityPattern(house).test(sentence) ||
    phonePattern().test(sentence) ||
    emailPattern().test(sentence) ||
    pricePattern().test(sentence) ||
    bookingPattern().test(sentence) ||
    ratingPattern().test(sentence) ||
    inventedHoursPattern().test(sentence) ||
    secretPattern().test(sentence)
  );
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function tidy(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.!?])/g, (match) => match.trim())
    .trim();
}

/** Drop sentences that carry a phone, email, price, code, password, booking push, rating, invented hours, or a wrong-house amenity. */
export function scrubShoppingNote(value: unknown, house?: unknown): string {
  const scope = normalizeShoppingHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  return tidy(kept.join(' ')).slice(0, SHOPPING_NOTE_LIMIT);
}

function allowedStopIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return UTAH_SHOPPING_DISTRICTS.map((item) => item.id).filter((id) => picked.has(id));
}

function allowedPackedIds(house: ShoppingHouseScope, value: unknown): string[] {
  const allowed = shoppingChecklist(house).map((item) => item.id);
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return allowed.filter((id) => picked.has(id));
}

function resolveSeason(season: unknown, month: number | undefined): ShoppingSeason {
  if (isShoppingSeason(season)) return season;
  return monthToShoppingSeason(month);
}

export function createShoppingPlan(input: ShoppingPlanInput = {}): ShoppingPlan {
  const house = normalizeShoppingHouse(input.house);
  return {
    v: SHOPPING_STORAGE_VERSION,
    house,
    season: resolveSeason(input.season, input.month),
    category: normalizeCategory(input.category),
    access: normalizeAccess(input.access),
    guests: clampShoppingGuests(house, input.guests),
    stopIds: allowedStopIds(input.stopIds),
    packedIds: allowedPackedIds(house, input.packedIds),
    note: scrubShoppingNote(input.note, house),
  };
}

export function shoppingStorageKey(house: unknown): string {
  return `${SHOPPING_STORAGE_PREFIX}:${normalizeShoppingHouse(house)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function loadShoppingPlan(storage: ShoppingStorage | null | undefined, house: unknown, month?: number): LoadedShoppingPlan {
  const scope = normalizeShoppingHouse(house);
  const fallback = (): LoadedShoppingPlan => ({ saved: false, plan: createShoppingPlan({ house: scope, month }) });
  if (!storage) return fallback();
  let raw: string | null;
  try {
    raw = storage.getItem(shoppingStorageKey(scope));
  } catch {
    return fallback();
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > SHOPPING_STORAGE_LIMIT) return fallback();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return fallback();
    if (parsed.v !== SHOPPING_STORAGE_VERSION || parsed.house !== scope) return fallback();
    return {
      saved: true,
      plan: createShoppingPlan({
        house: scope,
        month,
        season: parsed.season,
        category: parsed.category,
        access: parsed.access,
        guests: parsed.guests,
        stopIds: parsed.stopIds,
        packedIds: parsed.packedIds,
        note: parsed.note,
      }),
    };
  } catch {
    return fallback();
  }
}

export function saveShoppingPlan(storage: ShoppingStorage | null | undefined, input: ShoppingPlanInput): void {
  if (!storage) return;
  const plan = createShoppingPlan(input);
  const payload = JSON.stringify(plan);
  if (payload.length > SHOPPING_STORAGE_LIMIT) return;
  try {
    storage.setItem(shoppingStorageKey(plan.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetShoppingPlan(storage: ShoppingStorage | null | undefined, house: unknown, month?: number): ShoppingPlan {
  const scope = normalizeShoppingHouse(house);
  if (storage) {
    try {
      storage.removeItem(shoppingStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createShoppingPlan({ house: scope, month });
}

export function formatShoppingSheet(input: ShoppingPlanInput = {}): string {
  const plan = createShoppingPlan(input);
  const profile = SHOPPING_SEASON_PROFILE[plan.season];
  const home = shoppingReturnFor(plan.house);
  const clocks = publishedShoppingClocks(plan.house);
  const cap = shoppingSleepCap(plan.house);
  const lines: string[] = [
    SHOPPING_GUIDE_TITLE,
    SHOPPING_SHEET_TITLE,
    SHOPPING_NOTICE_TITLE,
    SHOPPING_SUNDAY_NOTICE,
    SHOPPING_MAP_HONESTY,
    '',
    SHOPPING_HOUSE_TITLE[plan.house],
  ];
  if (SHOPPING_HOUSE_LABEL[plan.house] !== SHOPPING_HOUSE_TITLE[plan.house]) {
    lines.push(SHOPPING_HOUSE_LABEL[plan.house]);
  }
  lines.push(
    `Season: ${profile.label} (${profile.span})`,
    profile.summary,
    profile.walking,
    `Guests: ${plan.guests}`,
    `Published stay: ${cap}`,
    `Published stay check-in: ${clocks.checkIn}`,
    `Published stay checkout: ${clocks.checkOut}`,
    ...(clocks.quietHours ? [clocks.quietHours] : []),
    `Category: ${SHOPPING_CATEGORY_LABEL[plan.category]}`,
    `Walking: ${SHOPPING_ACCESS_LABEL[plan.access]}`,
    '',
    'Packing and errands',
  );
  for (const item of shoppingChecklist(plan.house)) {
    const mark = plan.packedIds.includes(item.id) ? '[x]' : '[ ]';
    lines.push(`${mark} ${item.label}`);
  }
  lines.push('', 'Saved districts');
  if (plan.stopIds.length === 0) {
    lines.push('No districts saved yet.');
  } else {
    for (const id of plan.stopIds) {
      const item = districtById(id);
      if (!item) continue;
      lines.push(
        `${item.name} — ${item.area}`,
        districtCategoryLine(item),
        item.summary,
        districtSeasonNote(item, plan.season),
        item.strollerNote,
        ...(item.roadNote ? [item.roadNote] : []),
        `Map: ${item.mapUrl}`,
      );
    }
  }
  lines.push(
    '',
    'Post-stroll unwind',
    home.title,
    home.body,
    home.timing,
    '',
    'Group note',
    plan.note || 'None yet.',
    '',
    SHOPPING_NOTICE_TITLE,
    SHOPPING_SUNDAY_NOTICE,
  );
  return lines.filter((line, index, all) => line !== '' || all[index - 1] !== '').join('\n').trim();
}

export function shoppingPublicCopy(): string {
  const houses = SHOPPING_HOUSES.flatMap((house) => {
    const home = shoppingReturnFor(house);
    const clocks = publishedShoppingClocks(house);
    return [
      home.title,
      home.body,
      home.timing,
      clocks.checkIn,
      clocks.checkOut,
      clocks.quietHours,
      SHOPPING_HOUSE_LABEL[house],
      SHOPPING_HOUSE_TITLE[house],
      ...shoppingChecklist(house).map((item) => item.label),
    ];
  });
  const seasons = SHOPPING_SEASONS.flatMap((season) => {
    const profile = SHOPPING_SEASON_PROFILE[season];
    return [profile.label, profile.span, profile.summary, profile.walking];
  });
  const districts = UTAH_SHOPPING_DISTRICTS.flatMap((item) => [
    item.name,
    item.area,
    item.summary,
    item.query,
    item.mapUrl,
    item.roadNote,
    item.strollerNote,
    districtCategoryLine(item),
    ...SHOPPING_SEASONS.map((season) => districtSeasonNote(item, season)),
  ]);
  return [
    SHOPPING_GUIDE_TITLE,
    SHOPPING_SHEET_TITLE,
    SHOPPING_NOTICE_TITLE,
    SHOPPING_SUNDAY_NOTICE,
    SHOPPING_MAP_HONESTY,
    ...Object.values(SHOPPING_CATEGORY_LABEL),
    ...Object.values(SHOPPING_ACCESS_LABEL),
    ...seasons,
    ...districts,
    ...houses,
  ].join('\n');
}
