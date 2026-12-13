/**
 * Utah Mountain scenic railroads, historic heritage sites, and Old West towns.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. Check-in and checkout
 * come from `houseStay`. Quiet hours come from `quietHoursSentence` in
 * `house-rules` (`house-stay` does not export that clock). Together is the
 * River House plus the Ranch House. The Lindon House is not included.
 *
 * Stop cards are Google Maps searches only: no ticket prices, no departure
 * times, no phones, no street addresses, no ratings, and no invented hours.
 * Pure functions never touch the DOM. Plans persist under
 * `uml-utah-heritage-trains-v1:<house>`.
 */

import { quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export type HeritageHouseScope = HouseId | 'together';

export const HERITAGE_HOUSES: readonly HeritageHouseScope[] = ['river', 'ranch', 'lindon', 'together'];

export const HERITAGE_SEASONS = [
  'winter_holiday_rail_and_indoor',
  'spring_canyon_thaw',
  'summer_pioneer_living_history',
  'autumn_canyon_train_foliage',
] as const;
export type HeritageSeason = (typeof HERITAGE_SEASONS)[number];

/** Unknown or out-of-range months use the warm-month window, which still says to verify opening dates. */
export const HERITAGE_SEASON_FALLBACK: HeritageSeason = 'summer_pioneer_living_history';

export const HERITAGE_CATEGORIES = [
  'scenic_rail',
  'pioneer_settlement',
  'mining_old_west',
  'swiss_mountain_heritage',
] as const;
export type HeritageCategory = (typeof HERITAGE_CATEGORIES)[number];
export const HERITAGE_CATEGORY_OPTIONS = ['all', ...HERITAGE_CATEGORIES] as const;
export type HeritageCategoryFilter = (typeof HERITAGE_CATEGORY_OPTIONS)[number];

export const HERITAGE_MULTIGEN_OPTIONS = ['all', 'multigen'] as const;
export type HeritageMultigenFilter = (typeof HERITAGE_MULTIGEN_OPTIONS)[number];

export const HERITAGE_STORAGE_PREFIX = 'uml-utah-heritage-trains-v1';
export const HERITAGE_STORAGE_VERSION = 1;
export const HERITAGE_STORAGE_LIMIT = 20000;
export const HERITAGE_NOTE_LIMIT = 800;
export const HERITAGE_DEFAULT_GUESTS = 4;

export const HERITAGE_GUIDE_TITLE =
  'Utah Mountain Scenic Railroads, Historic Heritage Sites & Old-West Town Guide';
export const HERITAGE_SHEET_TITLE = 'Scenic Rail & Heritage Day Sheet';
export const HERITAGE_NOTICE_TITLE = 'Active Railroad Safety & Seasonal Operations';
export const HERITAGE_RAIL_NOTICE =
  'Heber Valley Railroad runs on active tracks through Provo Canyon and Vivian Park — stay well clear of rails, trestles, and crossings, and never pose for photos on the tracks. Heritage sites and excursion trains follow seasonal schedules (Provo Pioneer Village operates primarily in warm months); always verify live departures, tickets, and road conditions directly with operators.';
export const HERITAGE_MAP_HONESTY =
  'Map search only. This sheet leaves out ticket prices, phone numbers, ratings, departure times, and hours.';

export const HERITAGE_HOUSE_LABEL: Record<HeritageHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River and Ranch Together',
};

export const HERITAGE_HOUSE_TITLE: Record<HeritageHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Utah Mountain Ranch',
};

export const HERITAGE_CATEGORY_LABEL: Record<HeritageCategoryFilter, string> = {
  all: 'All categories',
  scenic_rail: 'Scenic rail',
  pioneer_settlement: 'Pioneer settlement',
  mining_old_west: 'Mining and Old West',
  swiss_mountain_heritage: 'Swiss mountain heritage',
};

export const HERITAGE_MULTIGEN_LABEL: Record<HeritageMultigenFilter, string> = {
  all: 'All stops',
  multigen: 'Multi-generation and stroller',
};

export type HeritageSeasonProfile = {
  label: string;
  span: string;
  summary: string;
};

export const HERITAGE_SEASON_PROFILE: Record<HeritageSeason, HeritageSeasonProfile> = {
  winter_holiday_rail_and_indoor: {
    label: 'Winter holiday rail and indoor',
    span: 'December through February',
    summary:
      'Holiday scenic rail and indoor heritage stops. Canyon roads can ice. Provo Pioneer Village operates primarily in warm months, so verify current opening dates and keep a town heritage stop ready.',
  },
  spring_canyon_thaw: {
    label: 'Spring canyon thaw',
    span: 'March through May',
    summary:
      'Provo Canyon thaw and rising water along the scenic rail corridor. Heritage trains may run on a seasonal schedule. Verify live departures with the operator. Provo Pioneer Village operates primarily in warm months, so verify current opening dates.',
  },
  summer_pioneer_living_history: {
    label: 'Summer pioneer living history',
    span: 'June through August',
    summary:
      'Warm-month living-history window for Provo Pioneer Village and scenic canyon rail. Verify current opening dates and live departures before you go. Carry water and a sun layer for the Fairfield desert.',
  },
  autumn_canyon_train_foliage: {
    label: 'Autumn canyon train foliage',
    span: 'September through November',
    summary:
      'Foliage along the canyon rail corridor. Verify live departures and road conditions with the operator. Provo Pioneer Village operates primarily in warm months, so verify current opening dates.',
  },
};

export type HeritageStop = {
  id: string;
  name: string;
  area: string;
  category: HeritageCategory;
  strollerFriendly: boolean;
  summary: string;
  query: string;
  mapUrl: string;
};

export type HeritagePackItem = {
  id: string;
  label: string;
  detail: string;
};

export type HeritageClocks = {
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type HeritageReturn = {
  title: string;
  body: string;
  timing: string;
};

export type HeritageStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type HeritagePlan = {
  v: typeof HERITAGE_STORAGE_VERSION;
  house: HeritageHouseScope;
  season: HeritageSeason;
  category: HeritageCategoryFilter;
  multigen: HeritageMultigenFilter;
  guests: number;
  stopIds: string[];
  packIds: string[];
  note: string;
};

export type HeritagePlanInput = {
  house?: unknown;
  month?: number;
  season?: unknown;
  category?: unknown;
  multigen?: unknown;
  guests?: unknown;
  stopIds?: unknown;
  packIds?: unknown;
  note?: unknown;
};

export type LoadedHeritagePlan = {
  saved: boolean;
  plan: HeritagePlan;
};

type ReturnBody = {
  title: string;
  body: string;
};

const RETURN_BODIES: Record<HeritageHouseScope, ReturnBody> = {
  river: {
    title: 'Return home at the Provo Canyon River House',
    body: 'The River House is steps from the Vivian Park scenic rail corridor in Provo Canyon. Organize daypacks and strollers in the heated game garage. After the heritage excursion, soak in the hot tub or the barrel sauna, and respect the published canyon quiet hours.',
  },
  ranch: {
    title: 'Return home at Utah Mountain Ranch',
    body: 'The Ranch House in the Lindon foothills is a fast start up Provo Canyon toward Heber and Midway, or out toward Cedar Valley and Camp Floyd. Afterward, gather around the brick fireplace, the pergola hot tub, the fenced yard, or the detached casita.',
  },
  lindon: {
    title: 'Return home at the Lindon House',
    body: 'The Lindon House is an easy valley start for Provo Pioneer Village, Springville, or Camp Floyd. Wind down on the covered porch or by the stone fireplace with warm drinks from the kitchen and coffee station.',
  },
  together: {
    title: 'Return home for the River House and the Ranch House',
    body: 'This stay pairs the River House and the Ranch House only. It leaves the Lindon House out. From the River House, you are steps from the Vivian Park scenic rail corridor in Provo Canyon. Organize daypacks and strollers in the heated game garage, then soak in the hot tub or the barrel sauna after the heritage excursion, and respect the published canyon quiet hours. From the Ranch House, it is a fast start up Provo Canyon toward Heber and Midway, or out toward Cedar Valley and Camp Floyd. Afterward, gather around the brick fireplace, the pergola hot tub, the fenced yard, or the detached casita.',
  },
};

/** Phrases that belong to another house. A guest note that names one is dropped. */
const AMENITY_PHRASES: Record<HeritageHouseScope, readonly string[]> = {
  river: [
    'fenced yard',
    'pool table',
    'arcade',
    'game room',
    'detached casita',
    'casita',
    'pergola',
    'stone fireplace',
    'brick fireplace',
    'covered porch',
    'coffee station',
    'lindon house',
    'ranch house',
    'utah mountain ranch',
  ],
  ranch: [
    'barrel sauna',
    'sauna',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
    'heated game garage',
    'stone fireplace',
    'covered porch',
    'coffee station',
    'lindon house',
    'river house',
  ],
  lindon: [
    'hot tub',
    'barrel sauna',
    'sauna',
    'swimwear',
    'game room',
    'pool table',
    'arcade',
    'heated game garage',
    'brick fireplace',
    'pergola',
    'detached casita',
    'casita',
    'riverbank',
    'riverfront',
    'river front',
    'river house',
    'ranch house',
    'utah mountain ranch',
  ],
  together: ['stone fireplace', 'covered porch', 'coffee station', 'lindon house'],
};

type PackDef = {
  id: string;
  label: string;
  houses: readonly HeritageHouseScope[];
};

const PACK_DEFS: readonly PackDef[] = [
  { id: 'daypack', label: 'Daypack', houses: HERITAGE_HOUSES },
  { id: 'layers', label: 'Canyon and desert layers', houses: HERITAGE_HOUSES },
  { id: 'water', label: 'Water', houses: HERITAGE_HOUSES },
  { id: 'shoes', label: 'Closed shoes', houses: HERITAGE_HOUSES },
  { id: 'tracks', label: 'Track clearance', houses: HERITAGE_HOUSES },
  { id: 'stroller', label: 'Stroller', houses: HERITAGE_HOUSES },
  { id: 'swimwear', label: 'Swimwear for the hot tub', houses: ['river', 'ranch', 'together'] },
  { id: 'sauna-towel', label: 'Towel for the barrel sauna', houses: ['river', 'together'] },
];

export function normalizeHeritageHouse(value: unknown): HeritageHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

function isHeritageSeason(value: unknown): value is HeritageSeason {
  return (
    value === 'winter_holiday_rail_and_indoor' ||
    value === 'spring_canyon_thaw' ||
    value === 'summer_pioneer_living_history' ||
    value === 'autumn_canyon_train_foliage'
  );
}

/**
 * Map a stay month onto the heritage calendar.
 * December–February holiday rail, March–May canyon thaw, June–August living history,
 * September–November foliage. An omitted month follows the current calendar month.
 * Any other value uses the summer fallback, which still says to verify opening dates.
 */
export function monthToHeritageSeason(month?: number): HeritageSeason {
  const resolved = month === undefined ? new Date().getMonth() + 1 : month;
  if (typeof resolved !== 'number' || !Number.isInteger(resolved) || resolved < 1 || resolved > 12) {
    return HERITAGE_SEASON_FALLBACK;
  }
  if (resolved === 12 || resolved <= 2) return 'winter_holiday_rail_and_indoor';
  if (resolved <= 5) return 'spring_canyon_thaw';
  if (resolved <= 8) return 'summer_pioneer_living_history';
  return 'autumn_canyon_train_foliage';
}

function normalizeCategory(value: unknown): HeritageCategoryFilter {
  if (
    value === 'all' ||
    value === 'scenic_rail' ||
    value === 'pioneer_settlement' ||
    value === 'mining_old_west' ||
    value === 'swiss_mountain_heritage'
  ) {
    return value;
  }
  return 'all';
}

function normalizeMultigen(value: unknown): HeritageMultigenFilter {
  if (value === 'all' || value === 'multigen') return value;
  return 'all';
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
    `(?:${dollar}\\s*\\d[\\d,]*(?:\\.\\d+)?|\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*(?:dollars|usd)\\b|${dollar})`,
    'i',
  );
}

function streetPattern(): RegExp {
  return /\b(?:street|avenue|road|drive|lane|circle|boulevard|court)\b/i;
}

function bookingPattern(): RegExp {
  const parts = [
    ['book', 'now'],
    ['instantly', 'book'],
    ['instant', 'book'],
    ['pay', 'now'],
    ['we', 'will', 'charge'],
    ["we'll", 'charge'],
  ].map((words) => words.join('\\s+'));
  return new RegExp(`\\b(?:${parts.join('|')})\\b`, 'i');
}

function admissionPattern(): RegExp {
  const parts = [
    ['free', 'admission'],
    ['admission', 'fee'],
    ['ticket', 'price'],
  ].map((words) => words.join('\\s+'));
  return new RegExp(`\\b(?:${parts.join('|')})\\b`, 'i');
}

function ratingPattern(): RegExp {
  return /\b(?:rated|star rating|five stars)\b|\b\d(?:\.\d)?\s*\/\s*5\b/i;
}

function inventedHoursPattern(): RegExp {
  return /\b(?:open|closes|close|closed)\s+(?:at|from|daily|until)\b/i;
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b(?:\s*(?:is|was|:|#)?\s*[A-Za-z0-9-]{2,})?|\b(?:wi-?fi|wifi)\b(?:\s*(?:password|passcode|network|code))?(?:\s*(?:is|was|:|#)?\s*\S+)?|\b(?:passwords?|passcodes?|secrets?)\b(?:\s*(?:is|was|:|#)?\s*\S+)?/i;
}

function normalizeClock(value: string): string {
  return value.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ');
}

/** Drop a note that invents a train time. Published check-in and checkout clocks can stay. */
function inventedDeparture(sentence: string): boolean {
  if (/\b(?:departs?|departure)\s+at\b/i.test(sentence)) return true;
  const timed = sentence.match(/\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)\b/gi) ?? [];
  if (timed.length === 0) return false;
  if (/\b(?:trains?|departs?|departure|leaves?)\b/i.test(sentence)) return true;
  const stay = houseStay('river');
  const allowed = new Set([normalizeClock(stay.checkIn), normalizeClock(stay.checkOut)]);
  return timed.some((time) => !allowed.has(normalizeClock(time)));
}

/** Google Maps search only. Rejects phones, prices, street words, and digits so a link cannot smuggle an address. */
export function heritageMapSearchUrl(query: string): string {
  const trimmed = query.trim().replace(/\s+/g, ' ');
  if (
    trimmed.length === 0 ||
    /\d/.test(trimmed) ||
    /https?:|@/i.test(trimmed) ||
    phonePattern().test(trimmed) ||
    pricePattern().test(trimmed) ||
    streetPattern().test(trimmed)
  ) {
    throw new Error('Heritage map search needs a place name without a phone, price, or street address');
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}

function stop(
  id: string,
  name: string,
  area: string,
  category: HeritageCategory,
  strollerFriendly: boolean,
  summary: string,
  query: string,
): HeritageStop {
  return { id, name, area, category, strollerFriendly, summary, query, mapUrl: heritageMapSearchUrl(query) };
}

export const UTAH_HERITAGE_STOPS: readonly HeritageStop[] = [
  stop(
    'heber-depot',
    'Heber Valley Railroad ("Heber Creeper") Depot',
    'Heber City',
    'scenic_rail',
    true,
    'Historic heritage railroad running scenic canyon excursions along Deer Creek and Provo Canyon toward Vivian Park. Check the operator website for seasonal runs and reservations.',
    'Heber Valley Railroad Depot Heber City Utah',
  ),
  stop(
    'vivian-park',
    'Vivian Park Historic Rail Siding and Canyon Turnaround',
    'Provo Canyon',
    'scenic_rail',
    true,
    'Classic creekside viewing spot right in Provo Canyon. Stay well clear of active tracks.',
    'Vivian Park Provo Canyon Utah',
  ),
  stop(
    'midway-swiss',
    'Midway Historic Swiss Town Hall and Memorial Hill',
    'Midway',
    'swiss_mountain_heritage',
    false,
    'Swiss pioneer heritage architecture and a panoramic Heber Valley monument.',
    'Midway Historic Town Hall Memorial Hill Midway Utah',
  ),
  stop(
    'camp-floyd',
    'Camp Floyd State Park and Stagecoach Inn',
    'Fairfield',
    'pioneer_settlement',
    false,
    '1858 U.S. Army encampment and Pony Express and Overland Stagecoach heritage. Desert sun and wind call for a layer.',
    'Camp Floyd State Park Stagecoach Inn Fairfield Utah',
  ),
  stop(
    'provo-pioneer-village',
    'Provo Pioneer Village',
    'Provo',
    'pioneer_settlement',
    false,
    'Historic 1850s log cabins and a living-history village. Seasonal warm-month operation. Verify current opening dates before going.',
    'Provo Pioneer Village Provo Utah',
  ),
  stop(
    'park-city-mining',
    'Park City Silver-Mining Heritage and Historic Main Street',
    'Park City',
    'mining_old_west',
    false,
    'Restored silver-era headframes, a historic mining walking loop, and a mountain museum corridor.',
    'Park City silver mining heritage Park City Utah',
  ),
  stop(
    'springville-carnegie',
    'Springville Historic Carnegie and Pioneer Heritage Corridor',
    'Springville',
    'pioneer_settlement',
    true,
    'Classic Utah Valley brick civic architecture and local heritage plaques.',
    'Springville Carnegie pioneer heritage Springville Utah',
  ),
];

export function heritageStopsFor(category: unknown, multigen: unknown): HeritageStop[] {
  const categoryFilter = normalizeCategory(category);
  const multigenFilter = normalizeMultigen(multigen);
  return UTAH_HERITAGE_STOPS.filter((item) => {
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    if (multigenFilter === 'multigen' && !item.strollerFriendly) return false;
    return true;
  });
}

export function stopById(id: string): HeritageStop | undefined {
  return UTAH_HERITAGE_STOPS.find((item) => item.id === id);
}

/** Warm-month honesty for Provo Pioneer Village. Summer is the usual window. Every season still says to verify. */
export function pioneerSeasonNote(season: HeritageSeason): string {
  const shared =
    'Provo Pioneer Village operates primarily in warm months. Verify current opening dates before going.';
  if (season === 'summer_pioneer_living_history') {
    return `Warm-month living-history window. ${shared}`;
  }
  return `Outside the usual warm-month window. ${shared}`;
}

export function stopSeasonNote(item: HeritageStop, season: HeritageSeason): string {
  if (item.id === 'provo-pioneer-village') return pioneerSeasonNote(season);
  if (item.id === 'heber-depot') {
    return 'Seasonal scenic rail. Check the operator website for seasonal runs and reservations. This sheet does not list when a train leaves.';
  }
  if (item.id === 'vivian-park') {
    return 'Creekside viewing in Provo Canyon. Stay well clear of active tracks, trestles, and crossings.';
  }
  if (item.id === 'camp-floyd') {
    return 'Desert sun and wind. Bring a layer. This sheet does not list park hours.';
  }
  if (season === 'winter_holiday_rail_and_indoor') {
    return 'Winter heritage stop. Confirm the seasonal schedule with the operator before you go.';
  }
  if (season === 'summer_pioneer_living_history') {
    return 'Warm-month heritage stop. Carry water and confirm the seasonal schedule before you go.';
  }
  if (season === 'autumn_canyon_train_foliage') {
    return 'Foliage-season heritage stop. Confirm the seasonal schedule and road conditions before you go.';
  }
  return 'Spring heritage stop. Canyon thaw can change the drive. Confirm the seasonal schedule before you go.';
}

export function strollerLabel(friendly: boolean): string {
  return friendly
    ? 'Multi-generation and stroller planning tag. Confirm grades before you roll.'
    : 'Historic or uneven ground. Confirm steps before you bring a stroller.';
}

function packDetail(id: string, house: HeritageHouseScope): string {
  if (id === 'daypack') return 'A small pack for layers and water.';
  if (id === 'layers') return 'A wind layer for Provo Canyon and a sun layer for the Fairfield desert.';
  if (id === 'water') return 'Carry water for the canyon, the village paths, and the desert park.';
  if (id === 'shoes') return 'Closed shoes for gravel sidings, cabin paths, and town walks.';
  if (id === 'tracks') return 'Stay well clear of rails, trestles, and crossings. Never pose on the tracks.';
  if (id === 'stroller') return 'Optional stroller for a multi-generation outing. Confirm grades before you roll.';
  if (id === 'swimwear' && house === 'river') return 'For the hot tub after you are back from the canyon.';
  if (id === 'swimwear' && house === 'ranch') return 'For the pergola hot tub after you are back.';
  if (id === 'swimwear') return 'For the River House hot tub or the Ranch House pergola hot tub after you are back.';
  if (id === 'sauna-towel') return 'For the barrel sauna after the canyon excursion.';
  return 'Pack item for the heritage day.';
}

/** House day pack. Lindon omits hot-tub, sauna, and swimwear items. Ranch omits the barrel sauna. */
export function heritagePackFor(house: unknown): HeritagePackItem[] {
  const scope = normalizeHeritageHouse(house);
  return PACK_DEFS.filter((item) => item.houses.includes(scope)).map((item) => ({
    id: item.id,
    label: item.label,
    detail: packDetail(item.id, scope),
  }));
}

function readClocks(house: HouseId): HeritageClocks {
  const stay = houseStay(house);
  return {
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    quietHours: quietHoursSentence(house),
  };
}

function clocksFor(house: HeritageHouseScope): HeritageClocks {
  if (house === 'together') {
    const river = readClocks('river');
    const ranch = readClocks('ranch');
    return {
      checkIn: river.checkIn === ranch.checkIn ? river.checkIn : `${river.checkIn} at the River House and ${ranch.checkIn} at the Ranch House`,
      checkOut:
        river.checkOut === ranch.checkOut ? river.checkOut : `${river.checkOut} at the River House and ${ranch.checkOut} at the Ranch House`,
      quietHours: river.quietHours === ranch.quietHours ? river.quietHours : `${river.quietHours} ${ranch.quietHours}`.trim(),
    };
  }
  return readClocks(house);
}

export function publishedHeritageClocks(house: unknown): HeritageClocks {
  return clocksFor(normalizeHeritageHouse(house));
}

function timingFor(clocks: HeritageClocks): string {
  const quiet = clocks.quietHours ? `${clocks.quietHours} ` : '';
  return `Published stay check-in is ${clocks.checkIn}. Checkout is ${clocks.checkOut}. ${quiet}Finish the heritage day and be back at the house before quiet hours.`
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function heritageReturnFor(house: unknown): HeritageReturn {
  const scope = normalizeHeritageHouse(house);
  const body = RETURN_BODIES[scope];
  return { title: body.title, body: body.body, timing: timingFor(clocksFor(scope)) };
}

export function heritageReturnText(house: unknown): string {
  const cue = heritageReturnFor(house);
  return [cue.title, cue.body, cue.timing].join('\n');
}

/** Published overnight cap. Together is River plus Ranch only, so Lindon is not added. */
export function heritageSleepCap(house: HeritageHouseScope): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value.trim())) return Number(value.trim());
  return null;
}

export function clampHeritageGuests(house: HeritageHouseScope, guests: unknown): number {
  const cap = heritageSleepCap(house);
  const count = asCount(guests);
  if (count === null) return Math.min(HERITAGE_DEFAULT_GUESTS, cap);
  const whole = Math.round(count);
  if (whole < 1) return 1;
  return Math.min(whole, cap);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, (match) => `\\${match}`);
}

function amenityPattern(house: HeritageHouseScope): RegExp {
  const phrases = [...AMENITY_PHRASES[house]].sort((a, b) => b.length - a.length).map(escapeRegExp);
  return new RegExp(`\\b(?:${phrases.join('|')})\\b`, 'i');
}

function sentenceBlocked(sentence: string, house: HeritageHouseScope): boolean {
  return (
    amenityPattern(house).test(sentence) ||
    phonePattern().test(sentence) ||
    emailPattern().test(sentence) ||
    pricePattern().test(sentence) ||
    bookingPattern().test(sentence) ||
    admissionPattern().test(sentence) ||
    ratingPattern().test(sentence) ||
    inventedHoursPattern().test(sentence) ||
    secretPattern().test(sentence) ||
    inventedDeparture(sentence)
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

/** Drop sentences that carry a secret, phone, email, price, booking push, rating, train time, or a wrong-house amenity. */
export function scrubHeritageNote(value: unknown, house?: unknown): string {
  const scope = normalizeHeritageHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  return tidy(kept.join(' ')).slice(0, HERITAGE_NOTE_LIMIT);
}

function allowedStopIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return UTAH_HERITAGE_STOPS.map((item) => item.id).filter((id) => picked.has(id));
}

function allowedPackIds(house: HeritageHouseScope, value: unknown): string[] {
  const allowed = new Set(heritagePackFor(house).map((item) => item.id));
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return PACK_DEFS.map((item) => item.id).filter((id) => picked.has(id) && allowed.has(id));
}

function resolveSeason(season: unknown, month: number | undefined): HeritageSeason {
  if (isHeritageSeason(season)) return season;
  return monthToHeritageSeason(month);
}

export function createHeritagePlan(input: HeritagePlanInput = {}): HeritagePlan {
  const house = normalizeHeritageHouse(input.house);
  return {
    v: HERITAGE_STORAGE_VERSION,
    house,
    season: resolveSeason(input.season, input.month),
    category: normalizeCategory(input.category),
    multigen: normalizeMultigen(input.multigen),
    guests: clampHeritageGuests(house, input.guests),
    stopIds: allowedStopIds(input.stopIds),
    packIds: allowedPackIds(house, input.packIds),
    note: scrubHeritageNote(input.note, house),
  };
}

export function heritageStorageKey(house: unknown): string {
  return `${HERITAGE_STORAGE_PREFIX}:${normalizeHeritageHouse(house)}`;
}

export function loadHeritagePlan(
  storage: HeritageStorage | null | undefined,
  house: unknown,
  month?: number,
): LoadedHeritagePlan {
  const scope = normalizeHeritageHouse(house);
  const fallback = (): LoadedHeritagePlan => ({ saved: false, plan: createHeritagePlan({ house: scope, month }) });
  if (!storage) return fallback();
  let raw: string | null;
  try {
    raw = storage.getItem(heritageStorageKey(scope));
  } catch {
    return fallback();
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > HERITAGE_STORAGE_LIMIT) return fallback();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback();
    const record = parsed as Record<string, unknown>;
    if (record.v !== HERITAGE_STORAGE_VERSION || record.house !== scope) return fallback();
    return {
      saved: true,
      plan: createHeritagePlan({
        house: scope,
        month,
        season: record.season,
        category: record.category,
        multigen: record.multigen,
        guests: record.guests,
        stopIds: record.stopIds,
        packIds: record.packIds,
        note: record.note,
      }),
    };
  } catch {
    return fallback();
  }
}

export function saveHeritagePlan(storage: HeritageStorage | null | undefined, input: HeritagePlanInput): void {
  if (!storage) return;
  const plan = createHeritagePlan(input);
  const payload = JSON.stringify(plan);
  if (payload.length > HERITAGE_STORAGE_LIMIT) return;
  try {
    storage.setItem(heritageStorageKey(plan.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetHeritagePlan(storage: HeritageStorage | null | undefined, house: unknown, month?: number): HeritagePlan {
  const scope = normalizeHeritageHouse(house);
  if (storage) {
    try {
      storage.removeItem(heritageStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createHeritagePlan({ house: scope, month });
}

export function formatHeritageDaySheet(input: HeritagePlanInput = {}): string {
  const plan = createHeritagePlan(input);
  const profile = HERITAGE_SEASON_PROFILE[plan.season];
  const home = heritageReturnFor(plan.house);
  const clocks = publishedHeritageClocks(plan.house);
  const cap = heritageSleepCap(plan.house);
  const pack = heritagePackFor(plan.house);
  const lines: string[] = [
    HERITAGE_GUIDE_TITLE,
    HERITAGE_SHEET_TITLE,
    HERITAGE_NOTICE_TITLE,
    HERITAGE_RAIL_NOTICE,
    HERITAGE_MAP_HONESTY,
    '',
    HERITAGE_HOUSE_TITLE[plan.house],
    ...(HERITAGE_HOUSE_LABEL[plan.house] === HERITAGE_HOUSE_TITLE[plan.house] ? [] : [HERITAGE_HOUSE_LABEL[plan.house]]),
    `Season: ${profile.label} (${profile.span})`,
    profile.summary,
    `Guests: ${plan.guests}`,
    `Published stay: ${cap}`,
    `Published stay check-in: ${clocks.checkIn}`,
    `Published stay checkout: ${clocks.checkOut}`,
    clocks.quietHours,
    `Category: ${HERITAGE_CATEGORY_LABEL[plan.category]}`,
    `Group: ${HERITAGE_MULTIGEN_LABEL[plan.multigen]}`,
    '',
    'Saved heritage stops',
  ];
  if (plan.stopIds.length === 0) {
    lines.push('No heritage stops saved yet.');
  } else {
    for (const id of plan.stopIds) {
      const item = stopById(id);
      if (!item) continue;
      lines.push(
        `${item.name} — ${item.area}`,
        `${HERITAGE_CATEGORY_LABEL[item.category]} · ${item.strollerFriendly ? 'Multi-generation and stroller' : 'Confirm grades before a stroller'}`,
        item.summary,
        stopSeasonNote(item, plan.season),
        `Map: ${item.mapUrl}`,
      );
    }
  }
  lines.push('', 'Day pack');
  for (const item of pack) {
    const mark = plan.packIds.includes(item.id) ? 'Packed' : 'Bring';
    lines.push(`${mark}: ${item.label} — ${item.detail}`);
  }
  lines.push(
    '',
    'Return home',
    home.title,
    home.body,
    home.timing,
    '',
    'Group note',
    plan.note || 'None yet.',
    '',
    HERITAGE_NOTICE_TITLE,
    HERITAGE_RAIL_NOTICE,
  );
  return lines.filter((line, index, all) => line !== '' || all[index - 1] !== '').join('\n').trim();
}

export function heritagePublicCopy(): string {
  const houses = HERITAGE_HOUSES.flatMap((house) => {
    const home = heritageReturnFor(house);
    const clocks = publishedHeritageClocks(house);
    const pack = heritagePackFor(house).flatMap((item) => [item.label, item.detail]);
    return [
      home.title,
      home.body,
      home.timing,
      clocks.checkIn,
      clocks.checkOut,
      clocks.quietHours,
      HERITAGE_HOUSE_LABEL[house],
      HERITAGE_HOUSE_TITLE[house],
      ...pack,
    ];
  });
  const seasons = HERITAGE_SEASONS.flatMap((season) => {
    const profile = HERITAGE_SEASON_PROFILE[season];
    return [profile.label, profile.span, profile.summary, pioneerSeasonNote(season)];
  });
  const stops = UTAH_HERITAGE_STOPS.flatMap((item) => [
    item.name,
    item.area,
    item.summary,
    item.query,
    item.mapUrl,
    HERITAGE_CATEGORY_LABEL[item.category],
    strollerLabel(item.strollerFriendly),
    ...HERITAGE_SEASONS.map((season) => stopSeasonNote(item, season)),
  ]);
  return [
    HERITAGE_GUIDE_TITLE,
    HERITAGE_SHEET_TITLE,
    HERITAGE_NOTICE_TITLE,
    HERITAGE_RAIL_NOTICE,
    HERITAGE_MAP_HONESTY,
    ...Object.values(HERITAGE_CATEGORY_LABEL),
    ...Object.values(HERITAGE_MULTIGEN_LABEL),
    ...seasons,
    ...stops,
    ...houses,
  ].join('\n');
}
