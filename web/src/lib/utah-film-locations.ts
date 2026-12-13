/**
 * Utah Valley, Sundance, and Park City film locations, independent cinema, and movie night.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. Check-in and checkout
 * come from `houseStay`. Quiet hours come from `quietHoursSentence` in
 * `house-rules`. Together is the River House plus the Ranch House. The Lindon
 * House is not included.
 *
 * Stop cards are Google Maps searches only: no ticket prices, no showtimes,
 * no phones, no street addresses, no ratings, and no invented hours.
 * Pure functions never touch the DOM. Plans persist under
 * `uml-utah-film-locations-v1:<house>`.
 */

import { quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export type FilmHouseScope = HouseId | 'together';

export const FILM_HOUSES: readonly FilmHouseScope[] = ['river', 'ranch', 'lindon', 'together'];

export const FILM_SEASONS = [
  'winter_festival_and_indoor_screens',
  'spring_canyon_scouting_and_theaters',
  'summer_outdoor_canyon_screenings',
  'autumn_foliage_film_drives',
] as const;
export type FilmSeason = (typeof FILM_SEASONS)[number];

/** Unknown or out-of-range months use the warm-month window, which still says to verify live schedules. */
export const FILM_SEASON_FALLBACK: FilmSeason = 'summer_outdoor_canyon_screenings';

export const FILM_CATEGORIES = [
  'sundance_heritage',
  'historic_theater',
  'scenic_film_corridor',
  'valley_cinema_backup',
] as const;
export type FilmCategory = (typeof FILM_CATEGORIES)[number];
export const FILM_CATEGORY_OPTIONS = ['all', ...FILM_CATEGORIES] as const;
export type FilmCategoryFilter = (typeof FILM_CATEGORY_OPTIONS)[number];

export const FILM_RAINY_OPTIONS = ['all', 'indoor'] as const;
export type FilmRainyFilter = (typeof FILM_RAINY_OPTIONS)[number];

export const FILM_STORAGE_PREFIX = 'uml-utah-film-locations-v1';
export const FILM_STORAGE_VERSION = 1;
export const FILM_STORAGE_LIMIT = 20000;
export const FILM_NOTE_LIMIT = 800;
export const FILM_DEFAULT_GUESTS = 4;

export const FILM_GUIDE_TITLE =
  'Utah Valley, Sundance & Park City Film Locations, Independent Cinema & Movie-Night Guide';
export const FILM_SHEET_TITLE = 'Film Locations & Cinema Day Sheet';
export const FILM_NOTICE_TITLE = 'Filming-Site Etiquette & Seasonal Operations';
export const FILM_ETIQUETTE_NOTICE =
  'Admire canyon, town, and rail locations strictly from public roads, parks, and open venues. Never trespass on private ranches, residential streets, or active sets. Stay well clear of active Heber Valley Railroad tracks. Winter festival and ski traffic around Park City makes public transit smart, and outdoor canyon screenings run seasonally in warm months. Always confirm live showtimes, tickets, and UDOT canyon road conditions directly with venues.';
export const FILM_MAP_HONESTY =
  'Map search only. This sheet leaves out ticket prices, phone numbers, ratings, showtimes, and hours.';

export const FILM_HOUSE_LABEL: Record<FilmHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River and Ranch Together',
};

export const FILM_HOUSE_TITLE: Record<FilmHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Ranch House in the Lindon foothills',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and the Ranch House',
};

export const FILM_CATEGORY_LABEL: Record<FilmCategoryFilter, string> = {
  all: 'All categories',
  sundance_heritage: 'Sundance heritage',
  historic_theater: 'Historic theater',
  scenic_film_corridor: 'Scenic film corridor',
  valley_cinema_backup: 'Valley cinema backup',
};

export const FILM_RAINY_LABEL: Record<FilmRainyFilter, string> = {
  all: 'All weather',
  indoor: 'Rainy-day indoor screens',
};

export type FilmSeasonProfile = {
  label: string;
  span: string;
  summary: string;
};

export const FILM_SEASON_PROFILE: Record<FilmSeason, FilmSeasonProfile> = {
  winter_festival_and_indoor_screens: {
    label: 'Winter festival and indoor screens',
    span: 'December through February',
    summary:
      'Park City winter festival and indoor screens. Outside the usual warm-month window for outdoor canyon screenings. Public transit is the smart Park City plan. Confirm live schedules and UDOT canyon road conditions.',
  },
  spring_canyon_scouting_and_theaters: {
    label: 'Spring canyon scouting and theaters',
    span: 'March through May',
    summary:
      'Canyon scouting along Provo Canyon and Vivian Park, with indoor theaters as the backup. Outside the usual warm-month window for outdoor canyon screenings. Verify live schedules and UDOT canyon road conditions.',
  },
  summer_outdoor_canyon_screenings: {
    label: 'Summer outdoor canyon screenings',
    span: 'June through August',
    summary:
      'Warm-month outdoor canyon screening window for Sundance. Verify live seasonal outdoor-screening schedules. Carry a layer for a canyon evening and confirm UDOT canyon road conditions.',
  },
  autumn_foliage_film_drives: {
    label: 'Autumn foliage film drives',
    span: 'September through November',
    summary:
      'Foliage drives through Provo Canyon film scenery, with indoor screens when the evening turns cold. Outside the usual warm-month window for outdoor canyon screenings. Verify live schedules and UDOT canyon road conditions.',
  },
};

export type FilmStop = {
  id: string;
  name: string;
  area: string;
  category: FilmCategory;
  indoor: boolean;
  summary: string;
  query: string;
  mapUrl: string;
};

export type FilmPackItem = {
  id: string;
  label: string;
  detail: string;
};

export type FilmClocks = {
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type FilmReturn = {
  title: string;
  body: string;
  timing: string;
};

export type FilmStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type FilmPlan = {
  v: typeof FILM_STORAGE_VERSION;
  house: FilmHouseScope;
  season: FilmSeason;
  category: FilmCategoryFilter;
  rainy: FilmRainyFilter;
  guests: number;
  stopIds: string[];
  packIds: string[];
  note: string;
};

export type FilmPlanInput = {
  house?: unknown;
  month?: number;
  season?: unknown;
  category?: unknown;
  rainy?: unknown;
  guests?: unknown;
  stopIds?: unknown;
  packIds?: unknown;
  note?: unknown;
};

export type LoadedFilmPlan = {
  saved: boolean;
  plan: FilmPlan;
};

type ReturnBody = {
  title: string;
  body: string;
};

const RETURN_BODIES: Record<FilmHouseScope, ReturnBody> = {
  river: {
    title: 'Return home at the Provo Canyon River House',
    body: 'The River House sits in Provo Canyon, literally minutes up-canyon from Sundance Mountain Resort and right beside Provo Canyon and Vivian Park filming scenery. Stage outdoor amphitheater blankets and warm coats in the heated game garage. Wrap up cinema night in the hot tub or the barrel sauna, and respect the published canyon quiet hours.',
  },
  ranch: {
    title: 'Return home at the Ranch House',
    body: 'The Ranch House in the Lindon foothills is a fast start up Provo Canyon to Sundance or out into Utah Valley theaters. Keep the evening rolling back home beside the brick fireplace, the game room with its pool table and arcade, the pergola hot tub, or the detached casita.',
  },
  lindon: {
    title: 'Return home at the Lindon House',
    body: 'The Lindon House in Lindon is an easy valley start for Orem, Provo, and Lehi cinemas, plus a quick run up Provo Canyon. Pop snacks at the kitchen and coffee station, relax on the covered porch, and settle in for movie night by the stone fireplace.',
  },
  together: {
    title: 'Return home for the River House and the Ranch House',
    body: 'This stay pairs the River House and the Ranch House only. It leaves the Lindon House out. From the River House, you are literally minutes up-canyon from Sundance Mountain Resort and right beside Provo Canyon and Vivian Park filming scenery. Stage outdoor amphitheater blankets and warm coats in the heated game garage, then wrap up cinema night in the hot tub or the barrel sauna, and respect the published canyon quiet hours. From the Ranch House, it is a fast start up Provo Canyon to Sundance or out into Utah Valley theaters. Keep the evening rolling back home beside the brick fireplace, the game room with its pool table and arcade, the pergola hot tub, or the detached casita.',
  },
};

/** Phrases that belong to another house. A guest note that names one is dropped. */
const AMENITY_PHRASES: Record<FilmHouseScope, readonly string[]> = {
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
    'river bank',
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
    'river bank',
    'river house',
    'ranch house',
    'utah mountain ranch',
  ],
  together: ['stone fireplace', 'covered porch', 'coffee station', 'lindon house'],
};

type PackDef = {
  id: string;
  label: string;
  houses: readonly FilmHouseScope[];
};

const PACK_DEFS: readonly PackDef[] = [
  { id: 'coats', label: 'Warm coats', houses: FILM_HOUSES },
  { id: 'blankets', label: 'Outdoor amphitheater blankets', houses: FILM_HOUSES },
  { id: 'water', label: 'Water', houses: FILM_HOUSES },
  { id: 'shoes', label: 'Closed shoes', houses: FILM_HOUSES },
  { id: 'transit', label: 'Park City transit plan', houses: FILM_HOUSES },
  { id: 'tracks', label: 'Track clearance', houses: FILM_HOUSES },
  { id: 'snacks', label: 'Movie-night snacks', houses: FILM_HOUSES },
  { id: 'swimwear', label: 'Swimwear for the hot tub', houses: ['river', 'ranch', 'together'] },
  { id: 'sauna-towel', label: 'Towel for the barrel sauna', houses: ['river', 'together'] },
];

export function normalizeFilmHouse(value: unknown): FilmHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

function isFilmSeason(value: unknown): value is FilmSeason {
  return (
    value === 'winter_festival_and_indoor_screens' ||
    value === 'spring_canyon_scouting_and_theaters' ||
    value === 'summer_outdoor_canyon_screenings' ||
    value === 'autumn_foliage_film_drives'
  );
}

/**
 * Map a stay month onto the cinema calendar.
 * December–February festival and indoor screens, March–May canyon scouting,
 * June–August outdoor canyon screenings, September–November foliage drives.
 * An omitted month follows the current calendar month.
 * Any other value uses the summer fallback, which still says to verify live schedules.
 */
export function monthToFilmSeason(month?: number): FilmSeason {
  const resolved = month === undefined ? new Date().getMonth() + 1 : month;
  if (typeof resolved !== 'number' || !Number.isInteger(resolved) || resolved < 1 || resolved > 12) {
    return FILM_SEASON_FALLBACK;
  }
  if (resolved === 12 || resolved <= 2) return 'winter_festival_and_indoor_screens';
  if (resolved <= 5) return 'spring_canyon_scouting_and_theaters';
  if (resolved <= 8) return 'summer_outdoor_canyon_screenings';
  return 'autumn_foliage_film_drives';
}

function normalizeCategory(value: unknown): FilmCategoryFilter {
  if (
    value === 'all' ||
    value === 'sundance_heritage' ||
    value === 'historic_theater' ||
    value === 'scenic_film_corridor' ||
    value === 'valley_cinema_backup'
  ) {
    return value;
  }
  return 'all';
}

function normalizeRainy(value: unknown): FilmRainyFilter {
  if (value === 'all' || value === 'indoor') return value;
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
    ['festival', 'pass'],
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

/** Drop a note that invents a showtime. Published check-in and checkout clocks can stay. */
function inventedShowtime(sentence: string, house: FilmHouseScope): boolean {
  if (/\b(?:showtime|showtimes)\s+(?:is|are|at)\b/i.test(sentence)) return true;
  if (/\b(?:starts?|begins?)\s+at\b/i.test(sentence)) return true;
  const timed = sentence.match(/\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)\b/gi) ?? [];
  if (timed.length === 0) return false;
  if (/\b(?:showtime|showtimes|screening|movie|cinema|film)\b/i.test(sentence)) return true;
  const scopes: HouseId[] = house === 'together' ? ['river', 'ranch'] : [house];
  const allowed = new Set<string>();
  for (const id of scopes) {
    const stay = houseStay(id);
    allowed.add(normalizeClock(stay.checkIn));
    allowed.add(normalizeClock(stay.checkOut));
  }
  return timed.some((time) => !allowed.has(normalizeClock(time)));
}

/** Google Maps search only. Rejects phones, prices, street words, and digits so a link cannot smuggle an address. */
export function filmMapSearchUrl(query: string): string {
  const trimmed = query.trim().replace(/\s+/g, ' ');
  if (
    trimmed.length === 0 ||
    /\d/.test(trimmed) ||
    /https?:|@/i.test(trimmed) ||
    phonePattern().test(trimmed) ||
    pricePattern().test(trimmed) ||
    streetPattern().test(trimmed)
  ) {
    throw new Error('Film map search needs a place name without a phone, price, or street address');
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}

function stop(
  id: string,
  name: string,
  area: string,
  category: FilmCategory,
  indoor: boolean,
  summary: string,
  query: string,
): FilmStop {
  return { id, name, area, category, indoor, summary, query, mapUrl: filmMapSearchUrl(query) };
}

export const UTAH_FILM_STOPS: readonly FilmStop[] = [
  stop(
    'sundance-resort',
    'Sundance Mountain Resort and Outdoor Screening Grounds',
    'Provo Canyon',
    'sundance_heritage',
    false,
    "Robert Redford's historic canyon resort and iconic summer outdoor film heritage, just minutes up the canyon from the River House. Verify live seasonal outdoor-screening schedules.",
    'Sundance Mountain Resort Provo Canyon Utah',
  ),
  stop(
    'provo-canyon-vivian',
    'Provo Canyon and Vivian Park Classic Western and Mountain Film Corridor',
    'Provo Canyon',
    'scenic_film_corridor',
    false,
    'Dramatic cliffs, river bends, and a heritage rail corridor featured in decades of Utah-filmed productions. Admire the canyon from public roads and parks.',
    'Provo Canyon Vivian Park Utah',
  ),
  stop(
    'egyptian-theatre',
    'Historic Egyptian Theatre and Park City Main Street Screening District',
    'Park City',
    'historic_theater',
    true,
    "Storied Wasatch Back venue at the heart of Utah's independent-film culture. Heavy winter festival and ski traffic around Park City makes public transit smart. Confirm live schedules with the venue.",
    'Egyptian Theatre Park City Utah',
  ),
  stop(
    'heber-midway',
    'Heber Valley Railroad and Midway Mountain Backdrops',
    'Heber Valley',
    'scenic_film_corridor',
    false,
    'Classic period-rail and alpine meadow scenery frequently used for historic film shoots. Stay well clear of active tracks.',
    'Heber Valley Railroad Midway Utah',
  ),
  stop(
    'downtown-provo',
    'Downtown Provo Historic Cinema and Indie-Arts Corridor',
    'Provo',
    'historic_theater',
    true,
    'Walkable brick theater and evening snack district minutes down the canyon. Confirm live schedules with the venue.',
    'Downtown Provo historic cinema Provo Utah',
  ),
  stop(
    'university-place',
    'University Place, Orem, and Traverse Mountain Modern Cinemas',
    'Utah Valley',
    'valley_cinema_backup',
    true,
    'Easy rainy-day or cold-evening big-screen backup near the Ranch House and the Lindon House. Confirm live schedules with the venue.',
    'University Place Orem Traverse Mountain Utah',
  ),
];

export function filmStopsFor(category: unknown, rainy: unknown): FilmStop[] {
  const categoryFilter = normalizeCategory(category);
  const rainyFilter = normalizeRainy(rainy);
  return UTAH_FILM_STOPS.filter((item) => {
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    if (rainyFilter === 'indoor' && !item.indoor) return false;
    return true;
  });
}

export function stopById(id: string): FilmStop | undefined {
  return UTAH_FILM_STOPS.find((item) => item.id === id);
}

/**
 * Warm-month honesty for Sundance outdoor screenings.
 * Summer is the usual window. Every season still says to verify live schedules.
 */
export function outdoorScreeningNote(season: FilmSeason): string {
  const shared =
    'Outdoor canyon screenings at Sundance run seasonally in warm months. Verify live seasonal outdoor-screening schedules before going.';
  if (season === 'summer_outdoor_canyon_screenings') {
    return `Warm-month outdoor canyon screening window. ${shared}`;
  }
  return `Outside the usual warm-month window. ${shared}`;
}

export function stopSeasonNote(item: FilmStop, season: FilmSeason): string {
  if (item.id === 'sundance-resort') return outdoorScreeningNote(season);
  if (item.id === 'heber-midway') {
    return 'Stay well clear of active Heber Valley Railroad tracks. This sheet does not list showtimes.';
  }
  if (item.id === 'egyptian-theatre') {
    return 'Heavy winter festival and ski traffic around Park City makes public transit smart. Confirm live schedules with the venue. This sheet does not list showtimes.';
  }
  if (item.id === 'university-place' || item.id === 'downtown-provo') {
    return 'Indoor screen backup for a rainy day or a cold evening. Confirm live schedules with the venue. This sheet does not list showtimes.';
  }
  if (season === 'summer_outdoor_canyon_screenings') {
    return 'Warm-month canyon film stop. Verify live seasonal outdoor-screening schedules before you go. This sheet does not list showtimes.';
  }
  if (season === 'autumn_foliage_film_drives') {
    return 'Foliage-season film drive. Outdoor canyon screenings run seasonally in warm months. Confirm live schedules and UDOT canyon road conditions. This sheet does not list showtimes.';
  }
  if (season === 'spring_canyon_scouting_and_theaters') {
    return 'Spring canyon scouting stop. Outdoor canyon screenings run seasonally in warm months. Confirm live schedules and UDOT canyon road conditions. This sheet does not list showtimes.';
  }
  return 'Winter film stop. Outdoor canyon screenings run seasonally in warm months. Confirm live schedules and UDOT canyon road conditions. This sheet does not list showtimes.';
}

export function indoorLabel(indoor: boolean): string {
  return indoor
    ? 'Rainy-day indoor screen. Confirm the live schedule with the venue.'
    : 'Outdoor or canyon stop. Outdoor canyon screenings run seasonally in warm months.';
}

function packDetail(id: string, house: FilmHouseScope): string {
  if (id === 'coats') return 'Warm coats for a canyon evening or a festival night.';
  if (id === 'blankets' && house === 'river') return 'Stage outdoor amphitheater blankets in the heated game garage.';
  if (id === 'blankets' && house === 'together') {
    return 'Stage outdoor amphitheater blankets in the River House heated game garage.';
  }
  if (id === 'blankets') return 'Outdoor amphitheater blankets for a warm-month canyon screening.';
  if (id === 'water') return 'Carry water for a canyon scouting stop or a long screening evening.';
  if (id === 'shoes') return 'Closed shoes for canyon paths, town walks, and rail viewing spots.';
  if (id === 'transit') return 'Winter festival and ski traffic around Park City makes public transit smart.';
  if (id === 'tracks') return 'Stay well clear of active Heber Valley Railroad tracks. Never stand on the rails.';
  if (id === 'snacks' && house === 'lindon') return 'Pop snacks at the kitchen and coffee station before the movie.';
  if (id === 'snacks' && house === 'ranch') return 'Snacks for movie night beside the brick fireplace.';
  if (id === 'snacks' && house === 'together') {
    return 'Snacks for cinema night at the River House or beside the Ranch House brick fireplace.';
  }
  if (id === 'snacks') return 'Snacks for cinema night after you are back.';
  if (id === 'swimwear' && house === 'river') return 'For the hot tub after cinema night.';
  if (id === 'swimwear' && house === 'ranch') return 'For the pergola hot tub after cinema night.';
  if (id === 'swimwear') return 'For the River House hot tub or the Ranch House pergola hot tub after cinema night.';
  if (id === 'sauna-towel') return 'For the barrel sauna after cinema night.';
  return 'Pack item for the cinema day.';
}

/** House movie-night checklist. Lindon omits hot-tub, sauna, and swimwear items. Ranch omits the barrel sauna. */
export function filmPackFor(house: unknown): FilmPackItem[] {
  const scope = normalizeFilmHouse(house);
  return PACK_DEFS.filter((item) => item.houses.includes(scope)).map((item) => ({
    id: item.id,
    label: item.label,
    detail: packDetail(item.id, scope),
  }));
}

function readClocks(house: HouseId): FilmClocks {
  const stay = houseStay(house);
  return {
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    quietHours: quietHoursSentence(house),
  };
}

function clocksFor(house: FilmHouseScope): FilmClocks {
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

export function publishedFilmClocks(house: unknown): FilmClocks {
  return clocksFor(normalizeFilmHouse(house));
}

function timingFor(clocks: FilmClocks): string {
  const quiet = clocks.quietHours ? `${clocks.quietHours} ` : '';
  return `Published stay check-in is ${clocks.checkIn}. Checkout is ${clocks.checkOut}. ${quiet}Finish the cinema night and be back at the house before quiet hours.`
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function filmReturnFor(house: unknown): FilmReturn {
  const scope = normalizeFilmHouse(house);
  const body = RETURN_BODIES[scope];
  return { title: body.title, body: body.body, timing: timingFor(clocksFor(scope)) };
}

export function filmReturnText(house: unknown): string {
  const cue = filmReturnFor(house);
  return [cue.title, cue.body, cue.timing].join('\n');
}

/** Published overnight cap. Together is River plus Ranch only, so Lindon is not added. */
export function filmSleepCap(house: FilmHouseScope): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value.trim())) return Number(value.trim());
  return null;
}

export function clampFilmGuests(house: FilmHouseScope, guests: unknown): number {
  const cap = filmSleepCap(house);
  const count = asCount(guests);
  if (count === null) return Math.min(FILM_DEFAULT_GUESTS, cap);
  const whole = Math.round(count);
  if (whole < 1) return 1;
  return Math.min(whole, cap);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, (match) => `\\${match}`);
}

function amenityPattern(house: FilmHouseScope): RegExp {
  const phrases = [...AMENITY_PHRASES[house]].sort((a, b) => b.length - a.length).map(escapeRegExp);
  return new RegExp(`\\b(?:${phrases.join('|')})\\b`, 'i');
}

function sentenceBlocked(sentence: string, house: FilmHouseScope): boolean {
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
    inventedShowtime(sentence, house)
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

/** Drop sentences that carry a secret, phone, email, price, booking push, rating, showtime, or a wrong-house amenity. */
export function scrubFilmNote(value: unknown, house?: unknown): string {
  const scope = normalizeFilmHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  return tidy(kept.join(' ')).slice(0, FILM_NOTE_LIMIT);
}

function allowedStopIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return UTAH_FILM_STOPS.map((item) => item.id).filter((id) => picked.has(id));
}

function allowedPackIds(house: FilmHouseScope, value: unknown): string[] {
  const allowed = new Set(filmPackFor(house).map((item) => item.id));
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return PACK_DEFS.map((item) => item.id).filter((id) => picked.has(id) && allowed.has(id));
}

function resolveSeason(season: unknown, month: number | undefined): FilmSeason {
  if (isFilmSeason(season)) return season;
  return monthToFilmSeason(month);
}

export function createFilmPlan(input: FilmPlanInput = {}): FilmPlan {
  const house = normalizeFilmHouse(input.house);
  return {
    v: FILM_STORAGE_VERSION,
    house,
    season: resolveSeason(input.season, input.month),
    category: normalizeCategory(input.category),
    rainy: normalizeRainy(input.rainy),
    guests: clampFilmGuests(house, input.guests),
    stopIds: allowedStopIds(input.stopIds),
    packIds: allowedPackIds(house, input.packIds),
    note: scrubFilmNote(input.note, house),
  };
}

export function filmStorageKey(house: unknown): string {
  return `${FILM_STORAGE_PREFIX}:${normalizeFilmHouse(house)}`;
}

export function loadFilmPlan(
  storage: FilmStorage | null | undefined,
  house: unknown,
  month?: number,
): LoadedFilmPlan {
  const scope = normalizeFilmHouse(house);
  const fallback = (): LoadedFilmPlan => ({ saved: false, plan: createFilmPlan({ house: scope, month }) });
  if (!storage) return fallback();
  let raw: string | null;
  try {
    raw = storage.getItem(filmStorageKey(scope));
  } catch {
    return fallback();
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > FILM_STORAGE_LIMIT) return fallback();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback();
    const record = parsed as Record<string, unknown>;
    if (record.v !== FILM_STORAGE_VERSION || record.house !== scope) return fallback();
    return {
      saved: true,
      plan: createFilmPlan({
        house: scope,
        month,
        season: record.season,
        category: record.category,
        rainy: record.rainy,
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

export function saveFilmPlan(storage: FilmStorage | null | undefined, input: FilmPlanInput): void {
  if (!storage) return;
  const plan = createFilmPlan(input);
  const payload = JSON.stringify(plan);
  if (payload.length > FILM_STORAGE_LIMIT) return;
  try {
    storage.setItem(filmStorageKey(plan.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetFilmPlan(storage: FilmStorage | null | undefined, house: unknown, month?: number): FilmPlan {
  const scope = normalizeFilmHouse(house);
  if (storage) {
    try {
      storage.removeItem(filmStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createFilmPlan({ house: scope, month });
}

export function formatFilmDaySheet(input: FilmPlanInput = {}): string {
  const plan = createFilmPlan(input);
  const profile = FILM_SEASON_PROFILE[plan.season];
  const home = filmReturnFor(plan.house);
  const clocks = publishedFilmClocks(plan.house);
  const cap = filmSleepCap(plan.house);
  const pack = filmPackFor(plan.house);
  const lines: string[] = [
    FILM_GUIDE_TITLE,
    FILM_SHEET_TITLE,
    FILM_NOTICE_TITLE,
    FILM_ETIQUETTE_NOTICE,
    FILM_MAP_HONESTY,
    '',
    FILM_HOUSE_TITLE[plan.house],
    ...(FILM_HOUSE_LABEL[plan.house] === FILM_HOUSE_TITLE[plan.house] ? [] : [FILM_HOUSE_LABEL[plan.house]]),
    `Season: ${profile.label} (${profile.span})`,
    profile.summary,
    outdoorScreeningNote(plan.season),
    `Guests: ${plan.guests}`,
    `Published stay: ${cap}`,
    `Published stay check-in: ${clocks.checkIn}`,
    `Published stay checkout: ${clocks.checkOut}`,
    clocks.quietHours,
    `Category: ${FILM_CATEGORY_LABEL[plan.category]}`,
    `Weather: ${FILM_RAINY_LABEL[plan.rainy]}`,
    '',
    'Saved film stops',
  ];
  if (plan.stopIds.length === 0) {
    lines.push('No film stops saved yet.');
  } else {
    for (const id of plan.stopIds) {
      const item = stopById(id);
      if (!item) continue;
      lines.push(
        `${item.name} — ${item.area}`,
        `${FILM_CATEGORY_LABEL[item.category]} · ${item.indoor ? 'Rainy-day indoor screen' : 'Outdoor or canyon stop'}`,
        item.summary,
        stopSeasonNote(item, plan.season),
        `Map: ${item.mapUrl}`,
      );
    }
  }
  lines.push('', 'Outing and movie-night checklist');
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
    FILM_NOTICE_TITLE,
    FILM_ETIQUETTE_NOTICE,
  );
  return lines.filter((line, index, all) => line !== '' || all[index - 1] !== '').join('\n').trim();
}

export function filmPublicCopy(): string {
  const houses = FILM_HOUSES.flatMap((house) => {
    const home = filmReturnFor(house);
    const clocks = publishedFilmClocks(house);
    const pack = filmPackFor(house).flatMap((item) => [item.label, item.detail]);
    return [
      home.title,
      home.body,
      home.timing,
      clocks.checkIn,
      clocks.checkOut,
      clocks.quietHours,
      FILM_HOUSE_LABEL[house],
      FILM_HOUSE_TITLE[house],
      ...pack,
    ];
  });
  const seasons = FILM_SEASONS.flatMap((season) => {
    const profile = FILM_SEASON_PROFILE[season];
    return [profile.label, profile.span, profile.summary, outdoorScreeningNote(season)];
  });
  const stops = UTAH_FILM_STOPS.flatMap((item) => [
    item.name,
    item.area,
    item.summary,
    item.query,
    item.mapUrl,
    FILM_CATEGORY_LABEL[item.category],
    indoorLabel(item.indoor),
    ...FILM_SEASONS.map((season) => stopSeasonNote(item, season)),
  ]);
  return [
    FILM_GUIDE_TITLE,
    FILM_SHEET_TITLE,
    FILM_NOTICE_TITLE,
    FILM_ETIQUETTE_NOTICE,
    FILM_MAP_HONESTY,
    ...Object.values(FILM_CATEGORY_LABEL),
    ...Object.values(FILM_RAINY_LABEL),
    ...seasons,
    ...stops,
    ...houses,
  ].join('\n');
}
