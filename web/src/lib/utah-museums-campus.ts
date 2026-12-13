/**
 * Utah Mountain museums, discovery centers, and BYU campus cultural days.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. Check-in and checkout
 * come from `houseStay` in `house-stay`. Quiet hours come from the published
 * stay rules via `quietHoursSentence` (`house-stay` does not export that clock).
 * Together is the River House plus the Ranch. The Lindon House is not included.
 *
 * Venue cards are Google Maps searches only: no ticket prices, no admission
 * claims, no phones, no street addresses, no ratings, and no invented hours.
 * Pure functions never touch the DOM. Plans persist under
 * `uml-utah-museums-campus-v1:<house>`.
 */

import { quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export type MuseumsHouseScope = HouseId | 'together';

export const MUSEUM_HOUSES: readonly MuseumsHouseScope[] = ['river', 'ranch', 'lindon', 'together'];

export const MUSEUM_SEASONS = ['summer', 'shoulder', 'winter'] as const;
export type MuseumSeason = (typeof MUSEUM_SEASONS)[number];

/** Unknown, missing, or out-of-range months use the warm-afternoon season. */
export const MUSEUM_SEASON_FALLBACK: MuseumSeason = 'summer';

export const MUSEUM_CATEGORIES = ['art_campus', 'science_dinosaurs', 'gardens_nature', 'utah_heritage', 'kids_hands_on'] as const;
export type MuseumCategory = (typeof MUSEUM_CATEGORIES)[number];
export const MUSEUM_CATEGORY_OPTIONS = ['all', ...MUSEUM_CATEGORIES] as const;
export type MuseumCategoryFilter = (typeof MUSEUM_CATEGORY_OPTIONS)[number];

export const MUSEUM_SETTINGS = ['all', 'indoor', 'outdoor'] as const;
export type MuseumSettingFilter = (typeof MUSEUM_SETTINGS)[number];
export type MuseumPlaceSetting = Exclude<MuseumSettingFilter, 'all'>;

export const MUSEUM_PACES = ['all', 'half_day', 'full_day'] as const;
export type MuseumPaceFilter = (typeof MUSEUM_PACES)[number];
export type MuseumPace = Exclude<MuseumPaceFilter, 'all'>;

export const MUSEUM_STROLLER_FILTERS = ['all', 'stroller'] as const;
export type MuseumStrollerFilter = (typeof MUSEUM_STROLLER_FILTERS)[number];

export const MUSEUM_STORAGE_PREFIX = 'uml-utah-museums-campus-v1';
export const MUSEUM_STORAGE_VERSION = 1;
export const MUSEUM_STORAGE_LIMIT = 20000;
export const MUSEUM_NOTE_LIMIT = 800;
export const MUSEUM_DEFAULT_GUESTS = 4;
export const MUSEUM_LARGE_GROUP = 10;

export const MUSEUM_GUIDE_TITLE = 'Utah Mountain Museums, Discovery Centers & BYU Campus Cultural Day Guide';
export const MUSEUM_SHEET_TITLE = 'Cultural Day Sheet';
export const MUSEUM_NOTICE_TITLE = 'Utah Sunday & Holiday Closure Notice';
export const MUSEUM_SUNDAY_NOTICE =
  'BYU campus museums and several Utah Valley institutions close Sundays and select holidays — check official museum hours, parking/visitor permits, and timed-entry tickets before driving.';
export const MUSEUM_MAP_HONESTY =
  'Map search only. This sheet leaves out prices, phone numbers, ratings, and museum hours.';
export const MUSEUM_LARGE_GROUP_NOTE =
  'Groups of 10 or more should call or check ahead with each museum before the visit. This is a courtesy check.';
export const MUSEUM_LARGE_GROUP_ACTIVE = 'This group is 10 or more. Call or check ahead before you go.';

const riverClocks = houseStay('river');
/** Published stay clock, read from `houseStay` so it cannot drift from the listing. */
export const MUSEUM_CHECK_IN = riverClocks.checkIn;
/** Published stay clock, read from `houseStay` so it cannot drift from the listing. */
export const MUSEUM_CHECK_OUT = riverClocks.checkOut;
/** Published quiet-hours sentence for the River House. Ranch and Lindon use the same clock today. */
export const MUSEUM_QUIET_HOURS = quietHoursSentence('river');

export const MUSEUM_HOUSE_LABEL: Record<MuseumsHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River and Ranch Together',
};

export const MUSEUM_HOUSE_TITLE: Record<MuseumsHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Utah Mountain Ranch',
};

export const MUSEUM_CATEGORY_LABEL: Record<MuseumCategoryFilter, string> = {
  all: 'All categories',
  art_campus: 'Art and campus',
  science_dinosaurs: 'Science and dinosaurs',
  gardens_nature: 'Gardens and nature',
  utah_heritage: 'Utah heritage',
  kids_hands_on: 'Kids hands-on',
};

export const MUSEUM_SETTING_LABEL: Record<MuseumSettingFilter, string> = {
  all: 'All settings',
  indoor: 'Indoor',
  outdoor: 'Outdoor',
};

export const MUSEUM_PACE_LABEL: Record<MuseumPaceFilter, string> = {
  all: 'All pacing',
  half_day: 'Half day',
  full_day: 'Full day',
};

export const MUSEUM_STROLLER_LABEL: Record<MuseumStrollerFilter, string> = {
  all: 'Any access',
  stroller: 'Stroller and step-free',
};

export type MuseumSeasonProfile = {
  label: string;
  span: string;
  summary: string;
};

export const MUSEUM_SEASON_PROFILE: Record<MuseumSeason, MuseumSeasonProfile> = {
  summer: {
    label: 'Summer',
    span: 'June through August',
    summary:
      'Warm afternoons suit campus galleries, dinosaur halls, and seasonal outdoor gardens. Keep an indoor museum ready if a storm builds.',
  },
  shoulder: {
    label: 'Shoulder',
    span: 'April through May and September through October',
    summary:
      'Spring and fall afternoons can be bright or stormy. Pair an indoor campus or valley museum with a short outdoor garden walk when the weather holds.',
  },
  winter: {
    label: 'Winter',
    span: 'November through March',
    summary:
      'Stormy and cold afternoons belong indoors at campus museums, dinosaur halls, and discovery rooms. Seasonal outdoor gardens and the pioneer village wait for a warmer month.',
  },
};

export type MuseumVenue = {
  id: string;
  name: string;
  area: string;
  category: MuseumCategory;
  setting: MuseumPlaceSetting;
  pace: MuseumPace;
  strollerFriendly: boolean;
  summary: string;
  query: string;
  mapUrl: string;
};

export type MuseumClocks = {
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type MuseumReturn = {
  title: string;
  body: string;
  timing: string;
};

export type MuseumStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type MuseumPlan = {
  v: typeof MUSEUM_STORAGE_VERSION;
  house: MuseumsHouseScope;
  season: MuseumSeason;
  category: MuseumCategoryFilter;
  setting: MuseumSettingFilter;
  pace: MuseumPaceFilter;
  stroller: MuseumStrollerFilter;
  guests: number;
  venueIds: string[];
  note: string;
};

export type MuseumPlanInput = {
  house?: unknown;
  month?: number;
  season?: unknown;
  category?: unknown;
  setting?: unknown;
  pace?: unknown;
  stroller?: unknown;
  guests?: unknown;
  venueIds?: unknown;
  note?: unknown;
};

export type LoadedMuseumPlan = {
  saved: boolean;
  plan: MuseumPlan;
};

type ReturnBody = {
  title: string;
  body: string;
};

const RETURN_BODIES: Record<MuseumsHouseScope, ReturnBody> = {
  river: {
    title: 'Afternoon return at the Provo Canyon River House',
    body: 'The River House is the Provo Canyon base for this cultural day. BYU campus and Provo are a quick run down the canyon, and Park City and Heber Valley are north from here. Return to the Main Lodge and the Rec Wing. Unload strollers and daypacks in the heated game garage, then wind down in the hot tub and the barrel sauna.',
  },
  ranch: {
    title: 'Afternoon return at Utah Mountain Ranch',
    body: 'The Ranch House is the Lindon foothills base for this cultural day. Lehi and Thanksgiving Point are minutes away, and Provo and the BYU campus are a short trip from here. Return to the fenced yard, take a quiet break in the detached casita, or settle in the game room, beside the brick fireplace, or in the pergola hot tub. Strollers can pause by the fenced yard or the detached casita.',
  },
  lindon: {
    title: 'Afternoon return at the Lindon House',
    body: 'The Lindon House is the central Lindon base, and the closest valley launchpad to Thanksgiving Point, Lehi, and the BYU campus. Return to the covered porch and the fenced yard, then the kitchen and coffee station or the stone fireplace. Strollers can pause on the covered porch.',
  },
  together: {
    title: 'Afternoon return for the River House and the Ranch House',
    body: 'This stay pairs the River House and the Ranch House only. It leaves the Lindon House out. From the River House, BYU campus and Provo are a quick run down the canyon, and Park City and Heber Valley are north. Return there to the Main Lodge and the Rec Wing, unload strollers and daypacks in the heated game garage, and wind down in the hot tub and the barrel sauna. From the Ranch House in the Lindon foothills, Lehi, Thanksgiving Point, and the BYU campus are minutes away. Return there to the fenced yard, the detached casita, the game room, the brick fireplace, or the pergola hot tub.',
  },
};

/** Phrases that belong to another house. A guest note that names one is dropped. */
const AMENITY_PHRASES: Record<MuseumsHouseScope, readonly string[]> = {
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
    'residential kitchen',
    'septic',
    'barbecue',
  ],
  ranch: [
    'barrel sauna',
    'sauna',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
    'main lodge',
    'rec wing',
    'recreation wing',
    'heated game garage',
    'stone fireplace',
    'covered porch',
    'coffee station',
    'lindon house',
    'river house',
    'residential kitchen',
    'septic',
    'ev charger',
    'ev chargers',
    'barbecue',
  ],
  lindon: [
    'hot tub',
    'barrel sauna',
    'sauna',
    'game room',
    'pool table',
    'arcade',
    'detached casita',
    'casita',
    'pergola',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
    'main lodge',
    'rec wing',
    'recreation wing',
    'heated game garage',
    'brick fireplace',
    'river house',
    'ranch house',
    'utah mountain ranch',
    'septic',
    'ev charger',
    'ev chargers',
    'barbecue',
  ],
  together: [
    'stone fireplace',
    'covered porch',
    'coffee station',
    'lindon house',
    'residential kitchen',
    'septic',
    'ev charger',
    'ev chargers',
    'barbecue',
  ],
};

export function normalizeMuseumHouse(value: unknown): MuseumsHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

function isMuseumSeason(value: unknown): value is MuseumSeason {
  return value === 'summer' || value === 'shoulder' || value === 'winter';
}

/**
 * Map a stay month onto the cultural-day calendar.
 * June–August summer, April–May and September–October shoulder, November–March winter.
 * An omitted month follows the current calendar month. Any other value uses the summer fallback.
 */
export function monthToMuseumSeason(month?: number): MuseumSeason {
  const resolved = month === undefined ? new Date().getMonth() + 1 : month;
  if (typeof resolved !== 'number' || !Number.isInteger(resolved) || resolved < 1 || resolved > 12) {
    return MUSEUM_SEASON_FALLBACK;
  }
  if (resolved >= 6 && resolved <= 8) return 'summer';
  if ((resolved >= 4 && resolved <= 5) || (resolved >= 9 && resolved <= 10)) return 'shoulder';
  return 'winter';
}

function normalizeCategory(value: unknown): MuseumCategoryFilter {
  if (
    value === 'all' ||
    value === 'art_campus' ||
    value === 'science_dinosaurs' ||
    value === 'gardens_nature' ||
    value === 'utah_heritage' ||
    value === 'kids_hands_on'
  ) {
    return value;
  }
  return 'all';
}

function normalizeSetting(value: unknown): MuseumSettingFilter {
  if (value === 'all' || value === 'indoor' || value === 'outdoor') return value;
  return 'all';
}

function normalizePace(value: unknown): MuseumPaceFilter {
  if (value === 'all' || value === 'half_day' || value === 'full_day') return value;
  return 'all';
}

function normalizeStroller(value: unknown): MuseumStrollerFilter {
  if (value === 'all' || value === 'stroller') return value;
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
    ['cover', 'charge'],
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

/** Google Maps search only. Rejects phones, prices, street words, and digits so a link cannot smuggle an address. */
export function museumMapSearchUrl(query: string): string {
  const trimmed = query.trim().replace(/\s+/g, ' ');
  if (
    trimmed.length === 0 ||
    /\d/.test(trimmed) ||
    /https?:|@/i.test(trimmed) ||
    phonePattern().test(trimmed) ||
    pricePattern().test(trimmed) ||
    streetPattern().test(trimmed)
  ) {
    throw new Error('Museum map search needs a place name without a phone, price, or street address');
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}

function venue(
  id: string,
  name: string,
  area: string,
  category: MuseumCategory,
  setting: MuseumPlaceSetting,
  pace: MuseumPace,
  strollerFriendly: boolean,
  summary: string,
  query: string,
): MuseumVenue {
  return { id, name, area, category, setting, pace, strollerFriendly, summary, query, mapUrl: museumMapSearchUrl(query) };
}

export const UTAH_MUSEUMS: readonly MuseumVenue[] = [
  venue(
    'byu-moa',
    'BYU Museum of Art (MOA)',
    'Provo campus',
    'art_campus',
    'indoor',
    'half_day',
    true,
    'Campus art museum in Provo. Galleries for a focused indoor afternoon on a BYU campus day.',
    'BYU Museum of Art MOA Provo Utah',
  ),
  venue(
    'bean-life-science',
    'Monte L. Bean Life Science Museum',
    'Provo campus',
    'science_dinosaurs',
    'indoor',
    'half_day',
    true,
    'Campus life-science museum in Provo. Natural history halls for a multi-generation indoor afternoon.',
    'Monte L Bean Life Science Museum Provo Utah',
  ),
  venue(
    'byu-peoples-cultures',
    'BYU Museum of Peoples and Cultures',
    'Provo campus',
    'art_campus',
    'indoor',
    'half_day',
    true,
    'Campus museum of peoples and cultures in Provo. A smaller indoor stop on a BYU campus day.',
    'BYU Museum of Peoples and Cultures Provo Utah',
  ),
  venue(
    'ancient-life',
    'Thanksgiving Point Museum of Ancient Life',
    'Lehi',
    'science_dinosaurs',
    'indoor',
    'full_day',
    true,
    'Dinosaur and ancient-life halls at Thanksgiving Point in Lehi. An indoor science day for families.',
    'Thanksgiving Point Museum of Ancient Life Lehi Utah',
  ),
  venue(
    'ashton-gardens',
    'Thanksgiving Point Ashton Gardens',
    'Lehi',
    'gardens_nature',
    'outdoor',
    'full_day',
    true,
    'Seasonal outdoor gardens at Thanksgiving Point in Lehi. A warm, dry afternoon suits the paths. On a stormy afternoon, choose an indoor museum instead.',
    'Thanksgiving Point Ashton Gardens Lehi Utah',
  ),
  venue(
    'butterfly-curiosity',
    'Thanksgiving Point Butterfly Biosphere & Curiosity Museum',
    'Lehi',
    'kids_hands_on',
    'indoor',
    'full_day',
    true,
    'Indoor butterfly biosphere and hands-on curiosity museum at Thanksgiving Point in Lehi. A family discovery day.',
    'Thanksgiving Point Butterfly Biosphere and Curiosity Museum Lehi Utah',
  ),
  venue(
    'hutchings',
    'Hutchings Museum',
    'Lehi',
    'utah_heritage',
    'indoor',
    'half_day',
    false,
    'Local heritage museum in Lehi. A smaller indoor half-day stop near Thanksgiving Point.',
    'Hutchings Museum Lehi Utah',
  ),
  venue(
    'provo-pioneer-village',
    'Provo Pioneer Village',
    'Provo',
    'utah_heritage',
    'outdoor',
    'half_day',
    false,
    'Seasonal outdoor heritage village in Provo. Plan a warm, dry afternoon, and switch to an indoor museum when the day turns stormy.',
    'Provo Pioneer Village Provo Utah',
  ),
  venue(
    'crandall-printing',
    'Crandall Historical Printing Museum',
    'Provo',
    'utah_heritage',
    'indoor',
    'half_day',
    false,
    'Indoor museum of historical printing in Provo. A quieter half-day heritage stop.',
    'Crandall Historical Printing Museum Provo Utah',
  ),
  venue(
    'park-city-museum',
    'Park City Museum',
    'Park City',
    'utah_heritage',
    'indoor',
    'half_day',
    true,
    'Heritage museum in Park City. An indoor half-day stop on a Wasatch Back afternoon.',
    'Park City Museum Park City Utah',
  ),
  venue(
    'alf-engen-ski',
    'Utah Olympic Park Alf Engen Ski Museum',
    'Park City',
    'utah_heritage',
    'indoor',
    'half_day',
    true,
    'Ski and Olympic heritage museum at Utah Olympic Park in Park City. An indoor stop on a Wasatch Back afternoon.',
    'Alf Engen Ski Museum Utah Olympic Park Park City Utah',
  ),
];

export function museumsFor(category: unknown, setting: unknown, pace: unknown, stroller: unknown): MuseumVenue[] {
  const categoryFilter = normalizeCategory(category);
  const settingFilter = normalizeSetting(setting);
  const paceFilter = normalizePace(pace);
  const strollerFilter = normalizeStroller(stroller);
  return UTAH_MUSEUMS.filter((item) => {
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    if (settingFilter !== 'all' && item.setting !== settingFilter) return false;
    if (paceFilter !== 'all' && item.pace !== paceFilter) return false;
    if (strollerFilter === 'stroller' && !item.strollerFriendly) return false;
    return true;
  });
}

export function venueById(id: string): MuseumVenue | undefined {
  return UTAH_MUSEUMS.find((item) => item.id === id);
}

export function venueSeasonNote(item: MuseumVenue, season: MuseumSeason): string {
  if (item.setting === 'outdoor' && season === 'winter') {
    return 'Seasonal outdoor stop. On a stormy or winter afternoon, choose an indoor museum and confirm the current season before you leave.';
  }
  if (item.setting === 'outdoor' && season === 'summer') {
    return 'Warm-afternoon outdoor highlight. Confirm the weather before you leave the house.';
  }
  if (item.setting === 'outdoor') {
    return 'Shoulder-season outdoor stop. Have an indoor museum ready if the afternoon turns stormy.';
  }
  if (season === 'winter') {
    return 'Indoor museum for a stormy or cold afternoon. Confirm Sunday and holiday closures before you leave.';
  }
  return 'Indoor stop that works in warm or unsettled weather.';
}

export function venueBadge(item: MuseumVenue, season: MuseumSeason): string {
  if (item.setting === 'outdoor' && season === 'winter') return 'Seasonal outdoor';
  if (item.setting === 'outdoor' && season === 'summer') return 'Warm-afternoon outdoor';
  if (item.setting === 'outdoor') return 'Weather-ready outdoor';
  if (item.category === 'kids_hands_on') return 'Hands-on indoor';
  if (season === 'winter') return 'Stormy-afternoon indoor';
  return 'Indoor museum';
}

export function venueSettingLabel(setting: MuseumPlaceSetting): string {
  return setting === 'indoor' ? 'Indoor' : 'Outdoor';
}

export function paceLabel(pace: MuseumPace): string {
  return pace === 'half_day' ? 'Half day' : 'Full day';
}

export function strollerLabel(friendly: boolean): string {
  return friendly
    ? 'Stroller and step-free planning tag. Confirm ramps with the museum before you go.'
    : 'Compact or historic stop. Confirm steps and stroller rules before you go.';
}

function readClocks(house: HouseId): MuseumClocks {
  const stay = houseStay(house);
  return {
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    quietHours: quietHoursSentence(house),
  };
}

function clocksFor(house: MuseumsHouseScope): MuseumClocks {
  if (house === 'together') {
    const river = readClocks('river');
    const ranch = readClocks('ranch');
    return {
      checkIn: river.checkIn === ranch.checkIn ? river.checkIn : `${river.checkIn} at the River House and ${ranch.checkIn} at the Ranch House`,
      checkOut: river.checkOut === ranch.checkOut ? river.checkOut : `${river.checkOut} at the River House and ${ranch.checkOut} at the Ranch House`,
      quietHours: river.quietHours === ranch.quietHours ? river.quietHours : `${river.quietHours} ${ranch.quietHours}`.trim(),
    };
  }
  return readClocks(house);
}

export function publishedMuseumClocks(house: unknown): MuseumClocks {
  return clocksFor(normalizeMuseumHouse(house));
}

function timingFor(clocks: MuseumClocks): string {
  const quiet = clocks.quietHours ? `${clocks.quietHours} ` : '';
  return `Published stay check-in is ${clocks.checkIn}. Checkout is ${clocks.checkOut}. ${quiet}Finish the cultural day and be back at the house before quiet hours.`
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function museumReturnFor(house: unknown): MuseumReturn {
  const scope = normalizeMuseumHouse(house);
  const body = RETURN_BODIES[scope];
  return { title: body.title, body: body.body, timing: timingFor(clocksFor(scope)) };
}

export function museumReturnText(house: unknown): string {
  const cue = museumReturnFor(house);
  return [cue.title, cue.body, cue.timing].join('\n');
}

/** Published overnight cap. Together is River plus Ranch only, so Lindon is not added. */
export function museumSleepCap(house: MuseumsHouseScope): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value.trim())) return Number(value.trim());
  return null;
}

export function clampMuseumGuests(house: MuseumsHouseScope, guests: unknown): number {
  const cap = museumSleepCap(house);
  const count = asCount(guests);
  if (count === null) return Math.min(MUSEUM_DEFAULT_GUESTS, cap);
  const whole = Math.round(count);
  if (whole < 1) return 1;
  return Math.min(whole, cap);
}

export function largeGroupReminder(guests: number): string {
  if (guests >= MUSEUM_LARGE_GROUP) return MUSEUM_LARGE_GROUP_ACTIVE;
  return '';
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^()|[\]\\{}]/g, (match) => `\\${match}`);
}

function amenityPattern(house: MuseumsHouseScope): RegExp {
  const phrases = [...AMENITY_PHRASES[house]].sort((a, b) => b.length - a.length).map(escapeRegExp);
  return new RegExp(`\\b(?:${phrases.join('|')})\\b`, 'i');
}

function sentenceBlocked(sentence: string, house: MuseumsHouseScope): boolean {
  return (
    amenityPattern(house).test(sentence) ||
    phonePattern().test(sentence) ||
    emailPattern().test(sentence) ||
    pricePattern().test(sentence) ||
    bookingPattern().test(sentence) ||
    admissionPattern().test(sentence) ||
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

/** Drop sentences that carry a phone, email, price, code, password, booking push, rating, or a wrong-house amenity. */
export function scrubMuseumNote(value: unknown, house?: unknown): string {
  const scope = normalizeMuseumHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  return tidy(kept.join(' ')).slice(0, MUSEUM_NOTE_LIMIT);
}

function allowedIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return UTAH_MUSEUMS.map((item) => item.id).filter((id) => picked.has(id));
}

function resolveSeason(season: unknown, month: number | undefined): MuseumSeason {
  if (isMuseumSeason(season)) return season;
  return monthToMuseumSeason(month);
}

export function createMuseumPlan(input: MuseumPlanInput = {}): MuseumPlan {
  const house = normalizeMuseumHouse(input.house);
  return {
    v: MUSEUM_STORAGE_VERSION,
    house,
    season: resolveSeason(input.season, input.month),
    category: normalizeCategory(input.category),
    setting: normalizeSetting(input.setting),
    pace: normalizePace(input.pace),
    stroller: normalizeStroller(input.stroller),
    guests: clampMuseumGuests(house, input.guests),
    venueIds: allowedIds(input.venueIds),
    note: scrubMuseumNote(input.note, house),
  };
}

export function museumStorageKey(house: unknown): string {
  return `${MUSEUM_STORAGE_PREFIX}:${normalizeMuseumHouse(house)}`;
}

export function loadMuseumPlan(storage: MuseumStorage | null | undefined, house: unknown, month?: number): LoadedMuseumPlan {
  const scope = normalizeMuseumHouse(house);
  const fallback = (): LoadedMuseumPlan => ({ saved: false, plan: createMuseumPlan({ house: scope, month }) });
  if (!storage) return fallback();
  let raw: string | null;
  try {
    raw = storage.getItem(museumStorageKey(scope));
  } catch {
    return fallback();
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > MUSEUM_STORAGE_LIMIT) return fallback();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback();
    const record = parsed as Record<string, unknown>;
    if (record.v !== MUSEUM_STORAGE_VERSION || record.house !== scope) return fallback();
    return {
      saved: true,
      plan: createMuseumPlan({
        house: scope,
        month,
        season: record.season,
        category: record.category,
        setting: record.setting,
        pace: record.pace,
        stroller: record.stroller,
        guests: record.guests,
        venueIds: record.venueIds,
        note: record.note,
      }),
    };
  } catch {
    return fallback();
  }
}

export function saveMuseumPlan(storage: MuseumStorage | null | undefined, input: MuseumPlanInput): void {
  if (!storage) return;
  const plan = createMuseumPlan(input);
  const payload = JSON.stringify(plan);
  if (payload.length > MUSEUM_STORAGE_LIMIT) return;
  try {
    storage.setItem(museumStorageKey(plan.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetMuseumPlan(storage: MuseumStorage | null | undefined, house: unknown, month?: number): MuseumPlan {
  const scope = normalizeMuseumHouse(house);
  if (storage) {
    try {
      storage.removeItem(museumStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createMuseumPlan({ house: scope, month });
}

export function formatCulturalDaySheet(input: MuseumPlanInput = {}): string {
  const plan = createMuseumPlan(input);
  const profile = MUSEUM_SEASON_PROFILE[plan.season];
  const home = museumReturnFor(plan.house);
  const clocks = publishedMuseumClocks(plan.house);
  const cap = museumSleepCap(plan.house);
  const activeGroup = largeGroupReminder(plan.guests);
  const lines: string[] = [
    MUSEUM_GUIDE_TITLE,
    MUSEUM_SHEET_TITLE,
    MUSEUM_NOTICE_TITLE,
    MUSEUM_SUNDAY_NOTICE,
    MUSEUM_MAP_HONESTY,
    '',
    MUSEUM_HOUSE_TITLE[plan.house],
    ...(MUSEUM_HOUSE_LABEL[plan.house] === MUSEUM_HOUSE_TITLE[plan.house] ? [] : [MUSEUM_HOUSE_LABEL[plan.house]]),
    `Season: ${profile.label} (${profile.span})`,
    profile.summary,
    `Guests: ${plan.guests}`,
    `Published stay: ${cap}`,
    `Published stay check-in: ${clocks.checkIn}`,
    `Published stay checkout: ${clocks.checkOut}`,
    clocks.quietHours,
    `Category: ${MUSEUM_CATEGORY_LABEL[plan.category]}`,
    `Setting: ${MUSEUM_SETTING_LABEL[plan.setting]}`,
    `Pace: ${MUSEUM_PACE_LABEL[plan.pace]}`,
    `Access: ${MUSEUM_STROLLER_LABEL[plan.stroller]}`,
    '',
    MUSEUM_LARGE_GROUP_NOTE,
    ...(activeGroup ? [activeGroup] : []),
    '',
    'Saved museums',
  ];
  if (plan.venueIds.length === 0) {
    lines.push('No museums saved yet.');
  } else {
    for (const id of plan.venueIds) {
      const item = venueById(id);
      if (!item) continue;
      lines.push(
        `${item.name} — ${item.area}`,
        `${MUSEUM_CATEGORY_LABEL[item.category]} · ${venueSettingLabel(item.setting)} · ${paceLabel(item.pace)}`,
        item.summary,
        venueSeasonNote(item, plan.season),
        strollerLabel(item.strollerFriendly),
        `Map: ${item.mapUrl}`,
      );
    }
  }
  lines.push(
    '',
    'Afternoon return',
    home.title,
    home.body,
    home.timing,
    '',
    'Group note',
    plan.note || 'None yet.',
    '',
    MUSEUM_NOTICE_TITLE,
    MUSEUM_SUNDAY_NOTICE,
  );
  return lines.filter((line, index, all) => line !== '' || all[index - 1] !== '').join('\n').trim();
}

export function museumsPublicCopy(): string {
  const houses = MUSEUM_HOUSES.flatMap((house) => {
    const home = museumReturnFor(house);
    const clocks = publishedMuseumClocks(house);
    return [home.title, home.body, home.timing, clocks.checkIn, clocks.checkOut, clocks.quietHours, MUSEUM_HOUSE_LABEL[house], MUSEUM_HOUSE_TITLE[house]];
  });
  const seasons = MUSEUM_SEASONS.flatMap((season) => {
    const profile = MUSEUM_SEASON_PROFILE[season];
    return [profile.label, profile.span, profile.summary];
  });
  const venues = UTAH_MUSEUMS.flatMap((item) => [
    item.name,
    item.area,
    item.summary,
    item.query,
    item.mapUrl,
    MUSEUM_CATEGORY_LABEL[item.category],
    venueSettingLabel(item.setting),
    paceLabel(item.pace),
    strollerLabel(item.strollerFriendly),
    ...MUSEUM_SEASONS.flatMap((season) => [venueSeasonNote(item, season), venueBadge(item, season)]),
  ]);
  return [
    MUSEUM_GUIDE_TITLE,
    MUSEUM_SHEET_TITLE,
    MUSEUM_NOTICE_TITLE,
    MUSEUM_SUNDAY_NOTICE,
    MUSEUM_MAP_HONESTY,
    MUSEUM_LARGE_GROUP_NOTE,
    MUSEUM_LARGE_GROUP_ACTIVE,
    ...Object.values(MUSEUM_CATEGORY_LABEL),
    ...Object.values(MUSEUM_SETTING_LABEL),
    ...Object.values(MUSEUM_PACE_LABEL),
    ...Object.values(MUSEUM_STROLLER_LABEL),
    ...seasons,
    ...venues,
    ...houses,
  ].join('\n');
}
