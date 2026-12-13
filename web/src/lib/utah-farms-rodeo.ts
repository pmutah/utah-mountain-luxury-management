/**
 * Utah Valley and Wasatch Back family farms, animal encounters, and rodeo days.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. Check-in and checkout
 * come from `houseStay`. Quiet hours come from `quietHoursSentence` in
 * `house-rules`. Together is the River House plus the Ranch House. The Lindon
 * House is not included.
 *
 * Stop cards are Google Maps searches only: no ticket prices, no show times,
 * no phones, no street addresses, no ratings, and no invented hours.
 * Pure functions never touch the DOM. Plans persist under
 * `uml-utah-farms-rodeo-v1:<house>`.
 */

import { quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export type FarmsRodeoHouseScope = HouseId | 'together';

export const FARMS_HOUSES: readonly FarmsRodeoHouseScope[] = ['river', 'ranch', 'lindon', 'together'];

export const FARMS_SEASONS = [
  'winter_indoor_aquarium_and_dairy',
  'spring_baby_animals_and_farms',
  'summer_rodeos_and_early_farmyards',
  'autumn_country_farms_and_fairgrounds',
] as const;
export type FarmsSeason = (typeof FARMS_SEASONS)[number];

/** Unknown or out-of-range months use the summer window, which still says to confirm live dates. */
export const FARMS_SEASON_FALLBACK: FarmsSeason = 'summer_rodeos_and_early_farmyards';

export const FARMS_STYLES = ['petting_farm', 'working_dairy', 'rodeo_fairgrounds', 'indoor_aquarium_zoo'] as const;
export type FarmsStyle = (typeof FARMS_STYLES)[number];
export const FARMS_STYLE_OPTIONS = ['all', ...FARMS_STYLES] as const;
export type FarmsStyleFilter = (typeof FARMS_STYLE_OPTIONS)[number];

export const FARMS_ACCESS_OPTIONS = ['all', 'stroller_toddler', 'indoor_backup'] as const;
export type FarmsAccessFilter = (typeof FARMS_ACCESS_OPTIONS)[number];

export const FARMS_STORAGE_PREFIX = 'uml-utah-farms-rodeo-v1';
export const FARMS_STORAGE_VERSION = 1;
export const FARMS_STORAGE_LIMIT = 20000;
export const FARMS_NOTE_LIMIT = 800;
export const FARMS_DEFAULT_GUESTS = 4;

export const FARMS_GUIDE_TITLE = 'Utah Valley & Wasatch Back Family Farms, Animal Encounters & Rodeo Days Guide';
export const FARMS_SHEET_TITLE = 'Family Farms, Animals & Rodeo Day Sheet';
export const FARMS_NOTICE_TITLE = 'Animal Safety, Handwashing & Seasonal Schedules';
export const FARMS_ANIMAL_NOTICE =
  'Supervise children closely around livestock fences, horses, and rodeo chutes. Wash or sanitize hands thoroughly after petting animals and before snacks. Wear closed-toe shoes for dusty farmyards and outdoor bleachers. Check seasonal open dates, Sunday closures, and live rodeo and fair calendars directly with each venue before driving.';
export const FARMS_MAP_HONESTY =
  'Map search only. This sheet leaves out ticket prices, phone numbers, ratings, show times, and hours.';

export const FARMS_HOUSE_LABEL: Record<FarmsRodeoHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River and Ranch Together',
};

export const FARMS_HOUSE_TITLE: Record<FarmsRodeoHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Utah Mountain Ranch',
};

export const FARMS_STYLE_LABEL: Record<FarmsStyleFilter, string> = {
  all: 'All styles',
  petting_farm: 'Petting farm',
  working_dairy: 'Working dairy',
  rodeo_fairgrounds: 'Rodeo and fairgrounds',
  indoor_aquarium_zoo: 'Aquarium and zoo',
};

export const FARMS_ACCESS_LABEL: Record<FarmsAccessFilter, string> = {
  all: 'All outings',
  stroller_toddler: 'Stroller and toddler',
  indoor_backup: 'Indoor backup',
};

export type FarmsSeasonProfile = {
  label: string;
  span: string;
  summary: string;
};

export const FARMS_SEASON_PROFILE: Record<FarmsSeason, FarmsSeasonProfile> = {
  winter_indoor_aquarium_and_dairy: {
    label: 'Winter indoor aquarium and dairy',
    span: 'December through February',
    summary:
      'Cold-month window. Seasonal farmyards and outdoor rodeos are typically closed for the winter, so confirm live open months before you drive. Loveland Living Planet Aquarium is the year-round indoor animal backup, and the Midway working dairy is the cold-month farm stop when you verify the live tour schedule and Sunday hours.',
  },
  spring_baby_animals_and_farms: {
    label: 'Spring baby animals and farms',
    span: 'March through May',
    summary:
      'Baby-animal and farmyard season across Utah Valley. Seasonal farms may be returning. Verify live open months and Sunday closures before you drive. Outdoor rodeos stay on a summer calendar.',
  },
  summer_rodeos_and_early_farmyards: {
    label: 'Summer rodeos and early farmyards',
    span: 'June through August',
    summary:
      'Summer rodeo and early farmyard window. Spanish Fork and Heber Valley rodeo grounds follow a seasonal summer calendar. Confirm live rodeo dates before you drive. Loveland Living Planet Aquarium is the indoor backup for midsummer heat.',
  },
  autumn_country_farms_and_fairgrounds: {
    label: 'Autumn country farms and fairgrounds',
    span: 'September through November',
    summary:
      'Country farms and fairgrounds in the valley and the Wasatch Back. Verify seasonal farm hours and Sunday closures. Outdoor rodeo nights are usually past, so confirm any remaining fair dates before you drive.',
  },
};

export type FarmsStop = {
  id: string;
  name: string;
  area: string;
  style: FarmsStyle;
  strollerFriendly: boolean;
  indoorBackup: boolean;
  summary: string;
  query: string;
  mapUrl: string;
};

export type FarmsPackItem = {
  id: string;
  label: string;
  detail: string;
};

export type FarmsClocks = {
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type FarmsReturn = {
  title: string;
  body: string;
  timing: string;
};

export type FarmsStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type FarmsPlan = {
  v: typeof FARMS_STORAGE_VERSION;
  house: FarmsRodeoHouseScope;
  season: FarmsSeason;
  style: FarmsStyleFilter;
  access: FarmsAccessFilter;
  guests: number;
  stopIds: string[];
  packIds: string[];
  note: string;
};

export type FarmsPlanInput = {
  house?: unknown;
  month?: number;
  season?: unknown;
  style?: unknown;
  access?: unknown;
  guests?: unknown;
  stopIds?: unknown;
  packIds?: unknown;
  note?: unknown;
};

export type LoadedFarmsPlan = {
  saved: boolean;
  plan: FarmsPlan;
};

type ReturnBody = {
  title: string;
  body: string;
};

const RETURN_BODIES: Record<FarmsRodeoHouseScope, ReturnBody> = {
  river: {
    title: 'Return home at the Provo Canyon River House',
    body: "The River House in Provo Canyon sits just down-canyon from Midway's working valley dairy and close to Utah Valley farm stops. Brush dusty boots and park strollers in the heated game garage. Unwind in the hot tub or the barrel sauna within the published canyon quiet hours.",
  },
  ranch: {
    title: 'Return home at Utah Mountain Ranch',
    body: 'The Ranch House in the Lindon foothills is minutes from Pleasant Grove and Lehi family farms. Let kids keep playing in the fenced yard or the game room with the pool table and arcade. Gather around the pergola hot tub, the brick fireplace, or the detached casita.',
  },
  lindon: {
    title: 'Return home at the Lindon House',
    body: 'The Lindon House is right around the corner from Pleasant Grove and Lehi farmyards. Shake off dusty boots by the covered porch and the fenced yard. Warm up inside at the kitchen and coffee station beside the stone fireplace.',
  },
  together: {
    title: 'Return home for the River House and the Ranch House',
    body: "This stay pairs the River House and the Ranch House only. It leaves the Lindon House out. From the River House in Provo Canyon, you are just down-canyon from Midway's working valley dairy and close to Utah Valley farm stops. Brush dusty boots and park strollers in the heated game garage, then unwind in the hot tub or the barrel sauna within the published canyon quiet hours. From the Ranch House in the Lindon foothills, you are minutes from Pleasant Grove and Lehi family farms. Let kids keep playing in the fenced yard or the game room with the pool table and arcade, and gather around the pergola hot tub, the brick fireplace, or the detached casita.",
  },
};

/** Phrases that belong to another house. A guest note that names one is dropped. */
const AMENITY_PHRASES: Record<FarmsRodeoHouseScope, readonly string[]> = {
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
  houses: readonly FarmsRodeoHouseScope[];
};

const PACK_DEFS: readonly PackDef[] = [
  { id: 'shoes', label: 'Closed-toe shoes', houses: FARMS_HOUSES },
  { id: 'hands', label: 'Handwashing', houses: FARMS_HOUSES },
  { id: 'layers', label: 'Layers', houses: FARMS_HOUSES },
  { id: 'water', label: 'Water', houses: FARMS_HOUSES },
  { id: 'stroller', label: 'Stroller', houses: FARMS_HOUSES },
  { id: 'dust', label: 'Boot brush', houses: FARMS_HOUSES },
  { id: 'swimwear', label: 'Swimwear for the hot tub', houses: ['river', 'ranch', 'together'] },
  { id: 'sauna-towel', label: 'Towel for the barrel sauna', houses: ['river', 'together'] },
];

export function normalizeFarmsHouse(value: unknown): FarmsRodeoHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

function isFarmsSeason(value: unknown): value is FarmsSeason {
  return (
    value === 'winter_indoor_aquarium_and_dairy' ||
    value === 'spring_baby_animals_and_farms' ||
    value === 'summer_rodeos_and_early_farmyards' ||
    value === 'autumn_country_farms_and_fairgrounds'
  );
}

/**
 * Map a stay month onto the farm and rodeo calendar.
 * December–February indoor aquarium and dairy, March–May baby animals,
 * June–August rodeos, September–November country farms.
 * An omitted month follows the current calendar month.
 * Any other value uses the summer fallback, which still says to confirm live dates.
 */
export function monthToFarmsSeason(month?: number): FarmsSeason {
  const resolved = month === undefined ? new Date().getMonth() + 1 : month;
  if (typeof resolved !== 'number' || !Number.isInteger(resolved) || resolved < 1 || resolved > 12) {
    return FARMS_SEASON_FALLBACK;
  }
  if (resolved === 12 || resolved <= 2) return 'winter_indoor_aquarium_and_dairy';
  if (resolved <= 5) return 'spring_baby_animals_and_farms';
  if (resolved <= 8) return 'summer_rodeos_and_early_farmyards';
  return 'autumn_country_farms_and_fairgrounds';
}

function normalizeStyle(value: unknown): FarmsStyleFilter {
  if (
    value === 'all' ||
    value === 'petting_farm' ||
    value === 'working_dairy' ||
    value === 'rodeo_fairgrounds' ||
    value === 'indoor_aquarium_zoo'
  ) {
    return value;
  }
  return 'all';
}

function normalizeAccess(value: unknown): FarmsAccessFilter {
  if (value === 'all' || value === 'stroller_toddler' || value === 'indoor_backup') return value;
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
    ['feeding', 'cup'],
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

/** Drop a note that invents a show, rodeo, feeding, or tour time. Published stay clocks can stay. */
function inventedShowTime(sentence: string): boolean {
  if (/\b(?:show|rodeo|feeding|tour|tasting)\s+(?:is|starts?|begins)\s+at\b/i.test(sentence)) return true;
  const timed = sentence.match(/\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)\b/gi) ?? [];
  if (timed.length === 0) return false;
  if (/\b(?:rodeos?|shows?|feedings?|tours?|tastings?)\b/i.test(sentence)) return true;
  const stay = houseStay('river');
  const allowed = new Set([normalizeClock(stay.checkIn), normalizeClock(stay.checkOut)]);
  return timed.some((time) => !allowed.has(normalizeClock(time)));
}

/** Google Maps search only. Rejects phones, prices, street words, and digits so a link cannot smuggle an address. */
export function farmsMapSearchUrl(query: string): string {
  const trimmed = query.trim().replace(/\s+/g, ' ');
  if (
    trimmed.length === 0 ||
    /\d/.test(trimmed) ||
    /https?:|@/i.test(trimmed) ||
    phonePattern().test(trimmed) ||
    pricePattern().test(trimmed) ||
    streetPattern().test(trimmed)
  ) {
    throw new Error('Farms map search needs a place name without a phone, price, or street address');
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}

function stop(
  id: string,
  name: string,
  area: string,
  style: FarmsStyle,
  strollerFriendly: boolean,
  indoorBackup: boolean,
  summary: string,
  query: string,
): FarmsStop {
  return {
    id,
    name,
    area,
    style,
    strollerFriendly,
    indoorBackup,
    summary,
    query,
    mapUrl: farmsMapSearchUrl(query),
  };
}

export const UTAH_FARMS_RODEO_STOPS: readonly FarmsStop[] = [
  stop(
    'farm-country',
    'Farm Country at Thanksgiving Point',
    'Lehi',
    'petting_farm',
    true,
    false,
    'Hands-on working family farmyard with barnyard animals and pioneer-style farm exhibits. Verify the live seasonal calendar and Sunday hours before you drive.',
    'Farm Country Thanksgiving Point Lehi Utah',
  ),
  stop(
    'hee-haw',
    'Hee Haw Farms',
    'Pleasant Grove',
    'petting_farm',
    true,
    false,
    'Neighborhood family petting farm in Pleasant Grove. The operating calendar is seasonal. Verify live open months directly before you drive.',
    'Hee Haw Farms Pleasant Grove Utah',
  ),
  stop(
    'kohler-dairy',
    'Heber Valley Artisan Cheese & Kohler Dairy',
    'Midway',
    'working_dairy',
    true,
    false,
    'Scenic Swiss-valley working dairy farm in Midway, up Provo Canyon. Verify the live tour and tasting schedule, and note Sunday hours, before you drive.',
    'Heber Valley Artisan Cheese Kohler Dairy Midway Utah',
  ),
  stop(
    'spanish-fork-rodeo',
    'Spanish Fork Fairgrounds & Fiesta Days Rodeo Arena',
    'Spanish Fork',
    'rodeo_fairgrounds',
    false,
    false,
    'Iconic Utah Valley summer rodeo and county fair hub. The event schedule is a seasonal summer calendar. Confirm live rodeo dates before you drive.',
    'Spanish Fork Fairgrounds Fiesta Days Rodeo Arena Utah',
  ),
  stop(
    'wasatch-rodeo',
    'Wasatch County Event Complex & Rodeo Grounds',
    'Heber City',
    'rodeo_fairgrounds',
    false,
    false,
    'Mountain-valley rodeo nights, equine events, and a summer county fair in Heber City, up the canyon. Confirm the live event calendar before you drive.',
    'Wasatch County Event Complex Rodeo Grounds Heber City Utah',
  ),
  stop(
    'loveland',
    'Loveland Living Planet Aquarium',
    'Draper',
    'indoor_aquarium_zoo',
    true,
    true,
    'Large climate-controlled aquatic and rainforest animal encounter in Draper. A year-round indoor backup for winter cold snaps and midsummer heat.',
    'Loveland Living Planet Aquarium Draper Utah',
  ),
  stop(
    'hogle',
    "Utah's Hogle Zoo",
    'Salt Lake Foothills',
    'indoor_aquarium_zoo',
    true,
    false,
    'Classic Wasatch Front zoo and wildlife conservation park in the Salt Lake foothills.',
    "Utah's Hogle Zoo Salt Lake City Utah",
  ),
];

export function farmsStopsFor(style: unknown, access: unknown): FarmsStop[] {
  const styleFilter = normalizeStyle(style);
  const accessFilter = normalizeAccess(access);
  return UTAH_FARMS_RODEO_STOPS.filter((item) => {
    if (styleFilter !== 'all' && item.style !== styleFilter) return false;
    if (accessFilter === 'stroller_toddler' && !item.strollerFriendly) return false;
    if (accessFilter === 'indoor_backup' && !item.indoorBackup) return false;
    return true;
  });
}

export function stopById(id: string): FarmsStop | undefined {
  return UTAH_FARMS_RODEO_STOPS.find((item) => item.id === id);
}

export function stopSeasonNote(item: FarmsStop, season: FarmsSeason): string {
  if (item.id === 'farm-country' || item.id === 'hee-haw') {
    if (season === 'winter_indoor_aquarium_and_dairy') {
      return 'Seasonal farm. Winter is outside the usual open months. Verify the live seasonal calendar and Sunday closures directly before you drive.';
    }
    return 'Seasonal farm calendar. Verify live open months and Sunday closures directly before you drive.';
  }
  if (item.id === 'spanish-fork-rodeo' || item.id === 'wasatch-rodeo') {
    if (season === 'winter_indoor_aquarium_and_dairy') {
      return 'Outdoor summer rodeo. Winter is outside the rodeo season, so this is not a winter outing. Confirm live dates before you drive.';
    }
    if (season === 'summer_rodeos_and_early_farmyards') {
      return 'Seasonal summer rodeo and fair window. Confirm live rodeo dates directly before you drive. This sheet does not list a start time.';
    }
    return 'Outdoor rodeo grounds follow a seasonal summer calendar. Confirm live rodeo dates directly before you drive.';
  }
  if (item.id === 'loveland') {
    return 'Year-round indoor animal backup. Climate-controlled aquatic and rainforest encounters suit winter cold snaps and midsummer heat. Verify the visit directly before you drive.';
  }
  if (item.id === 'kohler-dairy') {
    if (season === 'winter_indoor_aquarium_and_dairy') {
      return 'Cold-month working dairy in the Heber Valley. Verify the live tour and tasting schedule, and note Sunday hours, before you drive.';
    }
    return 'Working dairy in the Heber Valley. Verify the live tour and tasting schedule, and note Sunday hours, before you drive.';
  }
  return 'Wasatch Front zoo and wildlife park. Outdoor paths can be cold in winter and warm in summer. Verify the visit directly before you drive.';
}

export function strollerLabel(friendly: boolean): string {
  return friendly
    ? 'Stroller and toddler planning tag. Confirm farm lanes and bleachers before you roll.'
    : 'Livestock, horses, or bleachers. Confirm the ground before you bring a stroller.';
}

export function indoorLabel(indoor: boolean): string {
  return indoor
    ? 'Year-round indoor backup for winter cold snaps and midsummer heat.'
    : 'Outdoor farm, dairy, zoo, or rodeo outing. Confirm the seasonal calendar before you drive.';
}

function packDetail(id: string, house: FarmsRodeoHouseScope): string {
  if (id === 'shoes') return 'Closed-toe shoes for dusty farmyards and outdoor bleachers.';
  if (id === 'hands') return 'Wash or sanitize hands thoroughly after petting animals and before snacks.';
  if (id === 'layers') return 'A layer for canyon mornings, fairground bleachers, and a warm afternoon.';
  if (id === 'water') return 'Carry water for farmyards, fairgrounds, and the drive.';
  if (id === 'stroller') return 'Optional stroller for a toddler outing. Confirm lanes and bleachers before you roll.';
  if (id === 'dust' && house === 'river') return 'Brush dusty boots and park strollers cleanly before the heated game garage.';
  if (id === 'dust' && house === 'ranch') return 'Brush dusty boots before kids head back to the fenced yard or the game room.';
  if (id === 'dust' && house === 'lindon') return 'Brush dusty boots by the covered porch and the fenced yard.';
  if (id === 'dust') return 'Brush dusty boots at the heated game garage, or before the fenced yard and the game room.';
  if (id === 'swimwear' && house === 'river') return 'For the hot tub after you are back.';
  if (id === 'swimwear' && house === 'ranch') return 'For the pergola hot tub after you are back.';
  if (id === 'swimwear') return 'For the River House hot tub or the Ranch House pergola hot tub after you are back.';
  if (id === 'sauna-towel') return 'For the barrel sauna after the farm day.';
  return 'Pack item for the farm and rodeo day.';
}

/** House outing kit. Lindon omits hot-tub, sauna, and swimwear items. Ranch omits the barrel sauna. */
export function farmsPackFor(house: unknown): FarmsPackItem[] {
  const scope = normalizeFarmsHouse(house);
  return PACK_DEFS.filter((item) => item.houses.includes(scope)).map((item) => ({
    id: item.id,
    label: item.label,
    detail: packDetail(item.id, scope),
  }));
}

function readClocks(house: HouseId): FarmsClocks {
  const stay = houseStay(house);
  return {
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    quietHours: quietHoursSentence(house),
  };
}

function clocksFor(house: FarmsRodeoHouseScope): FarmsClocks {
  if (house === 'together') {
    const river = readClocks('river');
    const ranch = readClocks('ranch');
    return {
      checkIn: river.checkIn === ranch.checkIn ? river.checkIn : `${river.checkIn} at the River House and ${ranch.checkIn} at the Ranch House`,
      checkOut:
        river.checkOut === ranch.checkOut
          ? river.checkOut
          : `${river.checkOut} at the River House and ${ranch.checkOut} at the Ranch House`,
      quietHours: river.quietHours === ranch.quietHours ? river.quietHours : `${river.quietHours} ${ranch.quietHours}`.trim(),
    };
  }
  return readClocks(house);
}

export function publishedFarmsClocks(house: unknown): FarmsClocks {
  return clocksFor(normalizeFarmsHouse(house));
}

function timingFor(clocks: FarmsClocks): string {
  const quiet = clocks.quietHours ? `${clocks.quietHours} ` : '';
  return `Published stay check-in is ${clocks.checkIn}. Checkout is ${clocks.checkOut}. ${quiet}Finish the farm day and be back at the house before quiet hours.`
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function farmsReturnFor(house: unknown): FarmsReturn {
  const scope = normalizeFarmsHouse(house);
  const body = RETURN_BODIES[scope];
  return { title: body.title, body: body.body, timing: timingFor(clocksFor(scope)) };
}

export function farmsReturnText(house: unknown): string {
  const cue = farmsReturnFor(house);
  return [cue.title, cue.body, cue.timing].join('\n');
}

/** Published overnight cap. Together is River plus Ranch only, so Lindon is not added. */
export function farmsSleepCap(house: FarmsRodeoHouseScope): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value.trim())) return Number(value.trim());
  return null;
}

export function clampFarmsGuests(house: FarmsRodeoHouseScope, guests: unknown): number {
  const cap = farmsSleepCap(house);
  const count = asCount(guests);
  if (count === null) return Math.min(FARMS_DEFAULT_GUESTS, cap);
  const whole = Math.round(count);
  if (whole < 1) return 1;
  return Math.min(whole, cap);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, (match) => `\\${match}`);
}

function amenityPattern(house: FarmsRodeoHouseScope): RegExp {
  const phrases = [...AMENITY_PHRASES[house]].sort((a, b) => b.length - a.length).map(escapeRegExp);
  return new RegExp(`\\b(?:${phrases.join('|')})\\b`, 'i');
}

function sentenceBlocked(sentence: string, house: FarmsRodeoHouseScope): boolean {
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
    inventedShowTime(sentence)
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

/** Drop sentences that carry a secret, phone, email, price, booking push, rating, show time, or a wrong-house amenity. */
export function scrubFarmsNote(value: unknown, house?: unknown): string {
  const scope = normalizeFarmsHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  return tidy(kept.join(' ')).slice(0, FARMS_NOTE_LIMIT);
}

function allowedStopIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return UTAH_FARMS_RODEO_STOPS.map((item) => item.id).filter((id) => picked.has(id));
}

function allowedPackIds(house: FarmsRodeoHouseScope, value: unknown): string[] {
  const allowed = new Set(farmsPackFor(house).map((item) => item.id));
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return PACK_DEFS.map((item) => item.id).filter((id) => picked.has(id) && allowed.has(id));
}

function resolveSeason(season: unknown, month: number | undefined): FarmsSeason {
  if (isFarmsSeason(season)) return season;
  return monthToFarmsSeason(month);
}

export function createFarmsPlan(input: FarmsPlanInput = {}): FarmsPlan {
  const house = normalizeFarmsHouse(input.house);
  return {
    v: FARMS_STORAGE_VERSION,
    house,
    season: resolveSeason(input.season, input.month),
    style: normalizeStyle(input.style),
    access: normalizeAccess(input.access),
    guests: clampFarmsGuests(house, input.guests),
    stopIds: allowedStopIds(input.stopIds),
    packIds: allowedPackIds(house, input.packIds),
    note: scrubFarmsNote(input.note, house),
  };
}

export function farmsStorageKey(house: unknown): string {
  return `${FARMS_STORAGE_PREFIX}:${normalizeFarmsHouse(house)}`;
}

export function loadFarmsPlan(
  storage: FarmsStorage | null | undefined,
  house: unknown,
  month?: number,
): LoadedFarmsPlan {
  const scope = normalizeFarmsHouse(house);
  const fallback = (): LoadedFarmsPlan => ({ saved: false, plan: createFarmsPlan({ house: scope, month }) });
  if (!storage) return fallback();
  let raw: string | null;
  try {
    raw = storage.getItem(farmsStorageKey(scope));
  } catch {
    return fallback();
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > FARMS_STORAGE_LIMIT) return fallback();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback();
    const record = parsed as Record<string, unknown>;
    if (record.v !== FARMS_STORAGE_VERSION || record.house !== scope) return fallback();
    return {
      saved: true,
      plan: createFarmsPlan({
        house: scope,
        month,
        season: record.season,
        style: record.style,
        access: record.access,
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

export function saveFarmsPlan(storage: FarmsStorage | null | undefined, input: FarmsPlanInput): void {
  if (!storage) return;
  const plan = createFarmsPlan(input);
  const payload = JSON.stringify(plan);
  if (payload.length > FARMS_STORAGE_LIMIT) return;
  try {
    storage.setItem(farmsStorageKey(plan.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetFarmsPlan(storage: FarmsStorage | null | undefined, house: unknown, month?: number): FarmsPlan {
  const scope = normalizeFarmsHouse(house);
  if (storage) {
    try {
      storage.removeItem(farmsStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createFarmsPlan({ house: scope, month });
}

export function formatFarmsDaySheet(input: FarmsPlanInput = {}): string {
  const plan = createFarmsPlan(input);
  const profile = FARMS_SEASON_PROFILE[plan.season];
  const home = farmsReturnFor(plan.house);
  const clocks = publishedFarmsClocks(plan.house);
  const cap = farmsSleepCap(plan.house);
  const pack = farmsPackFor(plan.house);
  const lines: string[] = [
    FARMS_GUIDE_TITLE,
    FARMS_SHEET_TITLE,
    FARMS_NOTICE_TITLE,
    FARMS_ANIMAL_NOTICE,
    FARMS_MAP_HONESTY,
    '',
    FARMS_HOUSE_TITLE[plan.house],
    ...(FARMS_HOUSE_LABEL[plan.house] === FARMS_HOUSE_TITLE[plan.house] ? [] : [FARMS_HOUSE_LABEL[plan.house]]),
    `Season: ${profile.label} (${profile.span})`,
    profile.summary,
    `Guests: ${plan.guests}`,
    `Published stay: ${cap}`,
    `Published stay check-in: ${clocks.checkIn}`,
    `Published stay checkout: ${clocks.checkOut}`,
    clocks.quietHours,
    `Style: ${FARMS_STYLE_LABEL[plan.style]}`,
    `Outing: ${FARMS_ACCESS_LABEL[plan.access]}`,
    '',
    'Saved farm and rodeo stops',
  ];
  if (plan.stopIds.length === 0) {
    lines.push('No farm stops saved yet.');
  } else {
    for (const id of plan.stopIds) {
      const item = stopById(id);
      if (!item) continue;
      lines.push(
        `${item.name} — ${item.area}`,
        `${FARMS_STYLE_LABEL[item.style]} · ${item.strollerFriendly ? 'Stroller and toddler' : 'Confirm the ground before a stroller'}`,
        item.summary,
        stopSeasonNote(item, plan.season),
        indoorLabel(item.indoorBackup),
        `Map: ${item.mapUrl}`,
      );
    }
  }
  lines.push('', 'Outing kit');
  for (const item of pack) {
    const mark = plan.packIds.includes(item.id) ? 'Packed' : 'Bring';
    lines.push(`${mark}: ${item.label} — ${item.detail}`);
  }
  lines.push('', 'Return home', home.title, home.body, home.timing, '', 'Group note', plan.note || 'None yet.', '', FARMS_NOTICE_TITLE, FARMS_ANIMAL_NOTICE);
  return lines.filter((line, index, all) => line !== '' || all[index - 1] !== '').join('\n').trim();
}

export function farmsPublicCopy(): string {
  const houses = FARMS_HOUSES.flatMap((house) => {
    const home = farmsReturnFor(house);
    const clocks = publishedFarmsClocks(house);
    const pack = farmsPackFor(house).flatMap((item) => [item.label, item.detail]);
    return [home.title, home.body, home.timing, clocks.checkIn, clocks.checkOut, clocks.quietHours, FARMS_HOUSE_LABEL[house], FARMS_HOUSE_TITLE[house], ...pack];
  });
  const seasons = FARMS_SEASONS.flatMap((season) => {
    const profile = FARMS_SEASON_PROFILE[season];
    return [profile.label, profile.span, profile.summary];
  });
  const stops = UTAH_FARMS_RODEO_STOPS.flatMap((item) => [
    item.name,
    item.area,
    item.summary,
    item.query,
    item.mapUrl,
    FARMS_STYLE_LABEL[item.style],
    strollerLabel(item.strollerFriendly),
    indoorLabel(item.indoorBackup),
    ...FARMS_SEASONS.map((season) => stopSeasonNote(item, season)),
  ]);
  return [
    FARMS_GUIDE_TITLE,
    FARMS_SHEET_TITLE,
    FARMS_NOTICE_TITLE,
    FARMS_ANIMAL_NOTICE,
    FARMS_MAP_HONESTY,
    ...Object.values(FARMS_STYLE_LABEL),
    ...Object.values(FARMS_ACCESS_LABEL),
    ...seasons,
    ...stops,
    ...houses,
  ].join('\n');
}
