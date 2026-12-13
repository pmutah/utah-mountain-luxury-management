/**
 * Utah Valley and Wasatch Back park road trips, plus Mighty 5 extensions.
 *
 * Traveler caps come from `SLEEPS` and `SLEEPS_TOGETHER`. Together is the River
 * House plus the Ranch House. The Lindon House is not part of that cap.
 * Check-in and check-out come from `houseStay`. Quiet hours come from the
 * published stay rule. `HouseId` is the house-stay type; that module does not
 * re-export it, so it is imported from the same `market/types` module house-stay uses.
 *
 * Southern Utah parks are multi-night extensions. This file does not invent an
 * entrance fee, a hotel price, a phone number, a star rating, a booking pitch,
 * or a guaranteed drive time. Map links are Google searches. Plans persist
 * under `uml-utah-park-extensions-v1:<house>`.
 */

import { houseProfile } from './house-catalog';
import { quietHoursSentence } from './house-rules';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import type { HouseId } from './market/types';

export const PARK_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type ParksHouseScope = HouseId | 'together';

export const PARK_SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type ParkSeason = (typeof PARK_SEASONS)[number];

export const PARK_FORMATS = ['easy_day_trip', 'long_day_or_overnight', 'multi_night_extension'] as const;
export type ParkFormat = (typeof PARK_FORMATS)[number];

export const PARK_FORMAT_FILTERS = ['all', ...PARK_FORMATS] as const;
export type ParkFormatFilter = (typeof PARK_FORMAT_FILTERS)[number];

export const PARK_TIMINGS = ['during_stay', 'pre_stay', 'post_stay'] as const;
export type ParkTiming = (typeof PARK_TIMINGS)[number];

export const PARK_STORAGE_PREFIX = 'uml-utah-park-extensions-v1';
export const PARK_STORAGE_VERSION = 1;
export const PARK_STORAGE_LIMIT = 20000;
export const PARK_NOTE_LIMIT = 800;
export const PARK_SEASON_FALLBACK: ParkSeason = 'summer';
export const BOTTLES_PER_TRAVELER = 2;
export const SEATS_PER_VEHICLE = 4;
const DEFAULT_TRAVELERS = 4;

export const PARK_GUIDE_KICKER = 'Park extensions';
export const PARK_GUIDE_HEADING = 'Utah Valley and Mighty 5 road trips';
export const PARK_DECK =
  'Plan a Utah Valley monument day from the house, or add a Southern Utah Mighty 5 extension before or after the stay. Map links are searches only.';
export const PARK_RANGE_LINE =
  'Timpanogos Cave and Antelope Island are easy day trips when the season is open. Goblin Valley and Capitol Reef are a long day or an overnight, not a quick local hop. Arches, Canyonlands, Bryce, and Zion are multi-night extensions and are not realistic same-day round trips from Utah County.';
export const PARK_SAFETY_NOTICE =
  'Verify live NPS and Utah State Parks entry rules before departing. Confirm seasonal road closures, including the Alpine Loop, Bryce winter traction, and the Timpanogos Cave season. Confirm timed-entry reservations on recreation.gov and nps.gov. Watch desert heat, carry water, and check flash-flood alerts before a slot canyon. Check fuel and charging corridors before you leave. This planner does not quote entrance fees, hotel prices, phone numbers, or a guaranteed drive time.';
export const PARK_COPY_LABEL = 'Copy Park Extension Sheet';
export const PARK_RESET_LABEL = 'Reset';
export const PARK_MAP_LABEL = 'Map search';
export const PARK_SHEET_TITLE = 'Park Extension Sheet';
export const PARK_NOTE_LABEL = 'Road-trip note';
export const PARK_NOTE_PLACEHOLDER = 'A short note for the group road trip.';
export const PARK_SHEET_LABEL = 'Park extension sheet';

export const PARK_HOUSE_LABEL: Record<ParksHouseScope, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River House + Ranch House',
};

export const PARK_SEASON_LABEL: Record<ParkSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
};

export const PARK_SEASON_NOTE: Record<ParkSeason, string> = {
  winter:
    'Winter snow and traction are a real concern at Bryce Canyon, above 8,000 feet. Timpanogos Cave National Monument is closed for the season. Alpine Loop roads often close under snow.',
  spring:
    'Late spring is when Timpanogos Cave tours usually return. Confirm the live season before an easy day. Bryce can still hold snow, and desert slots can still flash-flood.',
  summer:
    'Summer desert heat at Moab, Zion, and Goblin Valley often passes 100°F. Carry extra water and check flash-flood alerts before a slot canyon.',
  autumn:
    'Autumn is a cooler desert window and often still inside the Timpanogos Cave season. Bryce can see early snow. Confirm seasonal roads before departing.',
};

export const PARK_FORMAT_LABEL: Record<ParkFormatFilter, string> = {
  all: 'All formats',
  easy_day_trip: 'Easy day trip',
  long_day_or_overnight: 'Long day or overnight',
  multi_night_extension: 'Multi-night extension',
};

export const PARK_FORMAT_NOTE: Record<ParkFormat, string> = {
  easy_day_trip:
    'A local Utah Valley or Great Salt Lake day when the season is open. Timpanogos Cave still needs a timed cave-tour reservation and a steep paved trail.',
  long_day_or_overnight:
    'A long day or an overnight. Goblin Valley and Capitol Reef are not quick local hops from Utah County.',
  multi_night_extension:
    'A pre-stay or post-stay Southern Utah extension. Arches, Canyonlands, Bryce, and Zion are not realistic same-day round trips from Utah County.',
};

export const PARK_TIMING_LABEL: Record<ParkTiming, string> = {
  during_stay: 'During the stay',
  pre_stay: 'Pre-stay',
  post_stay: 'Post-stay',
};

export const PARK_TIMING_NOTE: Record<ParkTiming, string> = {
  during_stay:
    'During the stay. Easy day trips and long days leave from the house and return on this visit. A Southern Utah multi-night park is still not a same-day round trip.',
  pre_stay: 'Pre-stay add-on. Use this for a Southern Utah extension before check-in, then arrive at the house.',
  post_stay: 'Post-stay add-on. Use this for a Southern Utah extension after check-out.',
};

export type UtahParkStop = {
  id: string;
  name: string;
  area: string;
  format: ParkFormat;
  detail: string;
  caution: string;
  query: string;
  url: string;
};

export type ParkCheck = { id: string; label: string };

export type ParkReadiness = {
  house: ParksHouseScope;
  travelers: number;
  maxTravelers: number;
  vehicles: number;
  waterBottles: number;
  evOvernight: boolean;
  checks: ParkCheck[];
};

export type ParkStaging = { title: string; lines: readonly string[] };

export type ParkExtensionState = {
  house: ParksHouseScope;
  season: ParkSeason;
  format: ParkFormatFilter;
  timing: ParkTiming;
  travelers: number;
  parkIds: string[];
  checkIds: string[];
  note: string;
};

export type ParkStateInput = {
  house?: unknown;
  month?: number;
  season?: unknown;
  format?: unknown;
  timing?: unknown;
  travelers?: unknown;
  parkIds?: unknown;
  checkIds?: unknown;
  note?: unknown;
};

export type ParkStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export function parkMapsSearchUrl(query: string): string {
  const url = new URL('https://www.google.com/maps/search/');
  url.searchParams.set('api', '1');
  url.searchParams.set('query', query);
  return url.toString();
}

function stop(seed: Omit<UtahParkStop, 'url'>): UtahParkStop {
  return { ...seed, url: parkMapsSearchUrl(seed.query) };
}

const NOT_SAME_DAY = 'Not realistic same-day round trips from Utah County. Treat this as a pre-stay or post-stay add-on.';

export const UTAH_PARK_STOPS: readonly UtahParkStop[] = [
  stop({
    id: 'timpanogos-cave',
    name: 'Timpanogos Cave National Monument',
    area: 'American Fork Canyon',
    format: 'easy_day_trip',
    detail:
      'American Fork Canyon. The walk to the cave is a steep paved trail. An NPS timed cave-tour reservation is required. The monument is a late-spring through autumn season.',
    caution: 'Confirm the live cave season on nps.gov and recreation.gov. Winter is a closure, not a tour day.',
    query: 'Timpanogos Cave National Monument American Fork Canyon Utah',
  }),
  stop({
    id: 'antelope-island',
    name: 'Antelope Island State Park',
    area: 'Great Salt Lake causeway',
    format: 'easy_day_trip',
    detail:
      'The causeway crosses to Antelope Island on the Great Salt Lake. Give bison a wide berth and follow the posted wildlife distance rule.',
    caution: 'Confirm causeway and entry rules with Utah State Parks before the drive.',
    query: 'Antelope Island State Park Great Salt Lake Utah',
  }),
  stop({
    id: 'goblin-valley',
    name: 'Goblin Valley State Park and Little Wild Horse Canyon',
    area: 'San Rafael Swell',
    format: 'long_day_or_overnight',
    detail:
      'San Rafael Swell hoodoos and a slot canyon. This is a long day or an overnight, not a quick local hop. Desert heat and slot-canyon flash-flood risk are real.',
    caution: 'Check the weather before Little Wild Horse Canyon. Do not enter a slot when rain is in the forecast.',
    query: 'Goblin Valley State Park Little Wild Horse Canyon Utah',
  }),
  stop({
    id: 'capitol-reef',
    name: 'Capitol Reef National Park',
    area: 'Fruita and the scenic drive',
    format: 'long_day_or_overnight',
    detail:
      'Fruita orchards and the scenic drive. Plan a long day or an overnight from Utah County. Orchard rules change with the season.',
    caution: 'Confirm NPS entry rules on nps.gov. This is not a quick local hop.',
    query: 'Capitol Reef National Park Fruita Utah',
  }),
  stop({
    id: 'arches',
    name: 'Arches National Park',
    area: 'Moab',
    format: 'multi_night_extension',
    detail:
      'Moab. A seasonal timed-entry check can apply. Confirm the current rule on recreation.gov or nps.gov before a pre-stay or post-stay extension.',
    caution: NOT_SAME_DAY,
    query: 'Arches National Park Moab Utah',
  }),
  stop({
    id: 'canyonlands',
    name: 'Canyonlands National Park',
    area: 'Island in the Sky',
    format: 'multi_night_extension',
    detail: 'Island in the Sky, on the Moab side of Canyonlands. Confirm the district roads on nps.gov.',
    caution: NOT_SAME_DAY,
    query: 'Canyonlands National Park Island in the Sky Utah',
  }),
  stop({
    id: 'bryce',
    name: 'Bryce Canyon National Park',
    area: 'Paunsaugunt Plateau',
    format: 'multi_night_extension',
    detail: 'High country above 8,000 feet. Winter snow and traction are a real concern on a pre-stay or post-stay extension.',
    caution: NOT_SAME_DAY,
    query: 'Bryce Canyon National Park Utah',
  }),
  stop({
    id: 'zion',
    name: 'Zion National Park',
    area: 'Zion Canyon',
    format: 'multi_night_extension',
    detail:
      'The main canyon runs a shuttle in the busy season, and some routes need a permit. Confirm both on nps.gov before a pre-stay or post-stay extension.',
    caution: NOT_SAME_DAY,
    query: 'Zion National Park Utah',
  }),
];

export function resolveParksHouse(value: unknown): ParksHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

export function parkStorageKey(house: unknown): string {
  return `${PARK_STORAGE_PREFIX}:${resolveParksHouse(house)}`;
}

export function monthToParkSeason(month?: number): ParkSeason {
  const value = readMonth(month);
  if (value === 12 || value === 1 || value === 2 || value === 3 || value === 11) return 'winter';
  if (value === 4 || value === 5) return 'spring';
  if (value === 6 || value === 7 || value === 8) return 'summer';
  if (value === 9 || value === 10) return 'autumn';
  return PARK_SEASON_FALLBACK;
}

export function parkSleeps(house: unknown): number {
  const scope = resolveParksHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function parkSleepsLine(house: unknown): string {
  const scope = resolveParksHouse(house);
  const cap = parkSleeps(scope);
  if (scope === 'together') {
    return `Traveler cap ${cap}. This pairs the River House and the Ranch House only and leaves Lindon out.`;
  }
  return `Traveler cap ${cap}.`;
}

export function clampParkTravelers(house: unknown, travelers: unknown): number {
  const max = parkSleeps(house);
  const fallback = Math.min(DEFAULT_TRAVELERS, max);
  const parsed = readCount(travelers);
  if (parsed === null) return fallback;
  if (parsed < 1) return 1;
  if (parsed > max) return max;
  return parsed;
}

export function showsEvOvernightCharge(house: unknown): boolean {
  const scope = resolveParksHouse(house);
  return scope === 'river' || scope === 'together';
}

export function isEasyDayTrip(park: UtahParkStop): boolean {
  return park.format === 'easy_day_trip';
}

export function parkById(id: string): UtahParkStop | null {
  return UTAH_PARK_STOPS.find((park) => park.id === id) ?? null;
}

export function parksForFormat(format: unknown): readonly UtahParkStop[] {
  if (format === 'easy_day_trip' || format === 'long_day_or_overnight' || format === 'multi_night_extension') {
    return UTAH_PARK_STOPS.filter((park) => park.format === format);
  }
  return UTAH_PARK_STOPS;
}

export function savedParkStops(ids: readonly string[]): UtahParkStop[] {
  const wanted = new Set(ids);
  return UTAH_PARK_STOPS.filter((park) => wanted.has(park.id));
}

export function parkSeasonCue(park: UtahParkStop, season: ParkSeason): string {
  if (park.id === 'timpanogos-cave' && season === 'winter') {
    return 'Closed for the winter season. Do not plan a cave tour until the monument reopens.';
  }
  if (park.id === 'timpanogos-cave' && season === 'spring') {
    return 'Late spring is the usual reopening. Confirm the live season on nps.gov before the drive.';
  }
  if (park.id === 'bryce' && (season === 'winter' || season === 'autumn')) {
    return 'High elevation above 8,000 feet. Snow and traction can show up in the cold months. Confirm the roads on nps.gov.';
  }
  if (season === 'summer' && (park.id === 'goblin-valley' || park.id === 'arches' || park.id === 'zion' || park.id === 'canyonlands')) {
    return 'Summer desert heat here often passes 100°F. Carry extra water and start earlier in the day.';
  }
  if (park.id === 'goblin-valley') {
    return 'Check a flash-flood alert before Little Wild Horse Canyon in any season.';
  }
  if (park.format === 'multi_night_extension') {
    return 'Plan this as a pre-stay or post-stay extension. It is not a realistic same-day round trip from Utah County.';
  }
  if (park.format === 'long_day_or_overnight') {
    return 'Give this a long day or an overnight. It is not a quick local hop from Utah County.';
  }
  return 'A local day when the season and the entry rules are open. Confirm both before you leave.';
}

export function parkHouseIntro(house: unknown): string {
  const scope = resolveParksHouse(house);
  if (scope === 'river') {
    return 'The River House in Provo Canyon is the launchpad for a local monument day and the overnight stop before a highway leg.';
  }
  if (scope === 'ranch') {
    return 'The Ranch House in the Lindon foothills is the quick jump onto I-15 and US-6.';
  }
  if (scope === 'lindon') {
    return 'The Lindon House is a fast I-15 jump toward American Fork Canyon, or south toward US-6.';
  }
  return 'This stay pairs the River House and the Ranch House only and leaves Lindon out.';
}

export function parkStaging(house: unknown): ParkStaging {
  const scope = resolveParksHouse(house);
  if (scope === 'river') {
    return {
      title: 'River House canyon launchpad',
      lines: [
        `Top off an electric vehicle overnight on the ${riverEvPhrase()} before a highway leg.`,
        'Stage coolers and packs in the heated game garage.',
        'After a Timpanogos Cave hike, recover in the hot tub and the barrel sauna.',
        clockParagraph(pairedHouses(scope)),
      ],
    };
  }
  if (scope === 'ranch') {
    return {
      title: 'Ranch House highway return',
      lines: [
        'Return-day recovery is the pergola hot tub and the brick fireplace.',
        'The detached casita is the quiet rest.',
        clockParagraph(pairedHouses(scope)),
      ],
    };
  }
  if (scope === 'lindon') {
    return {
      title: 'Lindon House pack-up',
      lines: [
        'Pack up on the covered porch and in the fenced yard.',
        'Fill a morning thermos at the kitchen coffee station.',
        'Wind down by the stone fireplace in the evening.',
        clockParagraph(pairedHouses(scope)),
      ],
    };
  }
  return {
    title: 'River House and Ranch House',
    lines: [
      `From the River House in Provo Canyon, top off an electric vehicle overnight on the ${riverEvPhrase()}, stage coolers and packs in the heated game garage, and recover in the hot tub and the barrel sauna after a Timpanogos Cave hike.`,
      'From the Ranch House in the Lindon foothills, use the quick I-15 and US-6 access, recover with the pergola hot tub and the brick fireplace, and rest in the detached casita.',
      clockParagraph(pairedHouses(scope)),
    ],
  };
}

export function buildParkReadiness(house: unknown, travelers: unknown): ParkReadiness {
  const scope = resolveParksHouse(house);
  const count = clampParkTravelers(scope, travelers);
  const maxTravelers = parkSleeps(scope);
  const vehicles = Math.max(1, Math.ceil(count / SEATS_PER_VEHICLE));
  const waterBottles = count * BOTTLES_PER_TRAVELER;
  const evOvernight = showsEvOvernightCharge(scope);
  return {
    house: scope,
    travelers: count,
    maxTravelers,
    vehicles,
    waterBottles,
    evOvernight,
    checks: readinessChecks(scope, waterBottles, vehicles),
  };
}

export function publishedStayClockTokens(): string[] {
  const houses: readonly HouseId[] = ['river', 'ranch', 'lindon'];
  const tokens: string[] = [];
  for (const house of houses) {
    const stay = houseStay(house);
    tokens.push(stay.checkIn, stay.checkOut, quietHoursSentence(house));
  }
  return tokens.filter((token) => token.trim().length > 0);
}

export function stripPublishedStayClocks(text: string): string {
  let next = text;
  for (const token of publishedStayClockTokens()) {
    next = next.split(token).join(' ');
  }
  return next;
}

export function parkCopyViolations(text: string): string[] {
  const stripped = stripPublishedStayClocks(text);
  const hits: string[] = [];
  if (pricePattern().test(stripped)) hits.push('price');
  if (phonePattern().test(stripped)) hits.push('phone');
  if (secretPattern().test(stripped)) hits.push('secret');
  if (bookingPattern().test(stripped)) hits.push('booking');
  if (ratingPattern().test(stripped)) hits.push('rating');
  if (hoursPattern().test(stripped)) hits.push('hours');
  if (driveTimePattern().test(stripped)) hits.push('drive-time');
  if (addressPattern().test(stripped)) hits.push('address');
  return hits;
}

export function parkAmenityLeaks(house: unknown, text: string): string[] {
  const scope = resolveParksHouse(house);
  const found = text.match(amenityLeakPattern(scope));
  if (!found || found[0] === undefined) return [];
  return [`amenity:${found[0].toLowerCase()}`];
}

export function scrubParkNote(value: unknown, house: unknown): string {
  if (typeof value !== 'string') return '';
  const scope = resolveParksHouse(house);
  const ended = /\s$/.test(value);
  let text = value.replace(/\r\n?/g, '\n');
  const patterns = [
    pricePatternGlobal(),
    phonePatternGlobal(),
    secretPatternGlobal(),
    bookingPatternGlobal(),
    ratingPatternGlobal(),
    hoursScrubPattern(),
    addressPatternGlobal(),
    amenityScrubPattern(scope),
  ];
  for (const pattern of patterns) text = text.replace(pattern, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  if (!/[A-Za-z]/.test(text)) return '';
  if (parkCopyViolations(text).length > 0 || parkAmenityLeaks(scope, text).length > 0) return '';
  if (text.length > PARK_NOTE_LIMIT) return text.slice(0, PARK_NOTE_LIMIT).trim();
  if (ended && text.length < PARK_NOTE_LIMIT) return `${text} `;
  return text;
}

export function createParkState(input: ParkStateInput = {}): ParkExtensionState {
  const house = resolveParksHouse(input.house);
  const season = isSeason(input.season) ? input.season : monthToParkSeason(readMonth(input.month));
  const format = isFormat(input.format) ? input.format : 'all';
  const timing = isTiming(input.timing) ? input.timing : 'during_stay';
  const travelers = clampParkTravelers(house, input.travelers);
  const parkIds = normalizeParkIds(input.parkIds);
  const note = scrubParkNote(input.note, house);
  const checkIds = normalizeCheckIds(house, travelers, input.checkIds);
  return { house, season, format, timing, travelers, parkIds, checkIds, note };
}

export function toggleParkId(ids: readonly string[], id: string): string[] {
  if (!UTAH_PARK_STOPS.some((park) => park.id === id)) return normalizeParkIds(ids);
  const next = ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
  return normalizeParkIds(next);
}

export function toggleParkCheck(ids: readonly string[], id: string, house: unknown, travelers: unknown): string[] {
  const scope = resolveParksHouse(house);
  const count = clampParkTravelers(scope, travelers);
  const allowed = new Set(buildParkReadiness(scope, count).checks.map((check) => check.id));
  if (!allowed.has(id)) return normalizeCheckIds(scope, count, ids);
  const next = ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
  return normalizeCheckIds(scope, count, next);
}

export function loadParkState(storage: ParkStorage | null | undefined, house: unknown, month?: number): ParkExtensionState {
  const scope = resolveParksHouse(house);
  const fallback = createParkState({ house: scope, month });
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(parkStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > PARK_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== PARK_STORAGE_VERSION || record.house !== scope) return fallback;
    return createParkState({
      house: scope,
      month,
      season: record.season,
      format: record.format,
      timing: record.timing,
      travelers: record.travelers,
      parkIds: record.parkIds,
      checkIds: record.checkIds,
      note: record.note,
    });
  } catch {
    return fallback;
  }
}

export function saveParkState(storage: ParkStorage | null | undefined, state: ParkExtensionState): void {
  if (!storage) return;
  const clean = createParkState(state);
  const payload = JSON.stringify({
    v: PARK_STORAGE_VERSION,
    house: clean.house,
    season: clean.season,
    format: clean.format,
    timing: clean.timing,
    travelers: clean.travelers,
    parkIds: clean.parkIds,
    checkIds: clean.checkIds,
    note: clean.note.trim(),
  });
  try {
    storage.setItem(parkStorageKey(clean.house), payload);
  } catch {
    // The on-screen sheet still works when storage is full or blocked.
  }
}

export function resetParkState(storage: ParkStorage | null | undefined, house: unknown, month?: number): ParkExtensionState {
  const scope = resolveParksHouse(house);
  if (storage) {
    try {
      storage.removeItem(parkStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean draft.
    }
  }
  return createParkState({ house: scope, month });
}

export function formatParkExtensionSheet(input: ParkStateInput = {}): string {
  const state = createParkState(input);
  const plan = buildParkReadiness(state.house, state.travelers);
  const staging = parkStaging(state.house);
  const stops = savedParkStops(state.parkIds);
  const formatNote = state.format === 'all' ? PARK_RANGE_LINE : PARK_FORMAT_NOTE[state.format];
  const lines = [
    PARK_SHEET_TITLE,
    `House: ${PARK_HOUSE_LABEL[state.house]}`,
    parkHouseIntro(state.house),
    parkSleepsLine(state.house),
    `Season: ${PARK_SEASON_LABEL[state.season]}`,
    PARK_SEASON_NOTE[state.season],
    `Timing: ${PARK_TIMING_LABEL[state.timing]}`,
    PARK_TIMING_NOTE[state.timing],
    `Format: ${PARK_FORMAT_LABEL[state.format]}`,
    formatNote,
    PARK_RANGE_LINE,
    `Travelers: ${plan.travelers} of ${plan.maxTravelers}`,
    `Vehicles: ${plan.vehicles}`,
    `Water bottles: ${plan.waterBottles}`,
    '',
    'Stops',
    ...(stops.length === 0
      ? ['No stops selected yet.']
      : stops.flatMap((park) => [
          park.name,
          PARK_FORMAT_LABEL[park.format],
          park.area,
          park.detail,
          park.caution,
          parkSeasonCue(park, state.season),
          park.url,
          '',
        ])),
    'House staging',
    staging.title,
    ...staging.lines,
    '',
    'Readiness',
    ...plan.checks.map((check) => `${state.checkIds.includes(check.id) ? '[x]' : '[ ]'} ${check.label}`),
    '',
    'Safety',
    PARK_SAFETY_NOTICE,
    '',
    'Note',
    state.note.trim() || 'None',
  ];
  return lines.join('\n');
}

export function parkHousePublicCopy(house: unknown): string {
  const scope = resolveParksHouse(house);
  const staging = parkStaging(scope);
  const parkIds = UTAH_PARK_STOPS.map((park) => park.id);
  return [
    parkSharedCopy(),
    PARK_HOUSE_LABEL[scope],
    parkHouseIntro(scope),
    parkSleepsLine(scope),
    staging.title,
    ...staging.lines,
    formatParkExtensionSheet({ house: scope, month: 1, travelers: 4, parkIds }),
    formatParkExtensionSheet({ house: scope, month: 7, travelers: 4, parkIds }),
    formatParkExtensionSheet({ house: scope, month: 4, travelers: 4, parkIds }),
    formatParkExtensionSheet({ house: scope, month: 10, travelers: 4, parkIds }),
  ].join('\n');
}

function pairedHouses(scope: ParksHouseScope): readonly HouseId[] {
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

function clockParagraph(houses: readonly HouseId[]): string {
  const facts = houses.map((house) => {
    const stay = houseStay(house);
    return { checkIn: stay.checkIn, checkOut: stay.checkOut, quiet: quietHoursSentence(house) };
  });
  const first = facts[0];
  if (!first) return '';
  const same = facts.every((row) => row.checkIn === first.checkIn && row.checkOut === first.checkOut && row.quiet === first.quiet);
  if (same) return `Check-in is ${first.checkIn}. Check-out is ${first.checkOut}. ${first.quiet}`;
  return houses
    .map((house, index) => {
      const row = facts[index];
      if (!row) return '';
      const name = house === 'river' ? 'River House' : house === 'ranch' ? 'Ranch House' : 'Lindon House';
      return `${name} check-in is ${row.checkIn}. Check-out is ${row.checkOut}. ${row.quiet}`;
    })
    .filter((line) => line.length > 0)
    .join(' ');
}

function readinessChecks(house: ParksHouseScope, waterBottles: number, vehicles: number): ParkCheck[] {
  const checks: ParkCheck[] = [
    {
      id: 'water',
      label: `Pack ${waterBottles} water bottles, ${BOTTLES_PER_TRAVELER} per traveler. Add more when the day runs into desert heat.`,
    },
    {
      id: 'vehicles',
      label: `Plan ${vehicles} ${vehicles === 1 ? 'vehicle' : 'vehicles'} so water and packs ride inside.`,
    },
    { id: 'fuel', label: 'Check fuel and charging corridors before departing.' },
    {
      id: 'rules',
      label: 'Verify live NPS and Utah State Parks entry rules, and any timed-entry reservation on recreation.gov or nps.gov.',
    },
    {
      id: 'flood',
      label: 'Check desert heat hydration and flash-flood alerts before Little Wild Horse Canyon or any slot.',
    },
    {
      id: 'season',
      label: 'Confirm seasonal road closures, including the Alpine Loop, Bryce winter traction, and the Timpanogos Cave season.',
    },
  ];
  if (showsEvOvernightCharge(house)) {
    checks.unshift({
      id: 'ev-overnight',
      label: `Top off an electric vehicle overnight on the River House ${riverEvPhrase()} before a highway leg.`,
    });
  }
  return checks;
}

function riverEvPhrase(): string {
  const line = houseProfile('river')
    .amenityGroups.flatMap((group) => group.items)
    .map((item) => item.trim())
    .find((item) => item.toLowerCase() === 'three ev chargers');
  if (!line) throw new Error('River House catalog is missing the published EV charger line.');
  return `${line.charAt(0).toLowerCase()}${line.slice(1)}`;
}

function assertNoCatalogEv(house: HouseId): void {
  const profile = houseProfile(house);
  const blob = [
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
  ].join('\n');
  if (/\bEV chargers?\b/i.test(blob)) throw new Error(`${house} catalog lists an EV charger.`);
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

function isSeason(value: unknown): value is ParkSeason {
  return value === 'winter' || value === 'spring' || value === 'summer' || value === 'autumn';
}

function isFormat(value: unknown): value is ParkFormatFilter {
  return value === 'all' || value === 'easy_day_trip' || value === 'long_day_or_overnight' || value === 'multi_night_extension';
}

function isTiming(value: unknown): value is ParkTiming {
  return value === 'during_stay' || value === 'pre_stay' || value === 'post_stay';
}

function normalizeParkIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const wanted = new Set(value.filter((id): id is string => typeof id === 'string'));
  return UTAH_PARK_STOPS.filter((park) => wanted.has(park.id)).map((park) => park.id);
}

function normalizeCheckIds(house: ParksHouseScope, travelers: number, value: unknown): string[] {
  const allowed = buildParkReadiness(house, travelers).checks.map((check) => check.id);
  if (!Array.isArray(value)) return [];
  const wanted = new Set(value.filter((id): id is string => typeof id === 'string'));
  return allowed.filter((id) => wanted.has(id));
}

function parkSharedCopy(): string {
  return [
    PARK_GUIDE_KICKER,
    PARK_GUIDE_HEADING,
    PARK_DECK,
    PARK_RANGE_LINE,
    PARK_SAFETY_NOTICE,
    PARK_COPY_LABEL,
    PARK_RESET_LABEL,
    PARK_MAP_LABEL,
    PARK_SHEET_TITLE,
    PARK_NOTE_LABEL,
    PARK_NOTE_PLACEHOLDER,
    PARK_SHEET_LABEL,
    ...PARK_SEASONS.flatMap((season) => [PARK_SEASON_LABEL[season], PARK_SEASON_NOTE[season]]),
    ...PARK_FORMAT_FILTERS.map((format) => PARK_FORMAT_LABEL[format]),
    ...PARK_FORMATS.map((format) => PARK_FORMAT_NOTE[format]),
    ...PARK_TIMINGS.flatMap((timing) => [PARK_TIMING_LABEL[timing], PARK_TIMING_NOTE[timing]]),
    ...UTAH_PARK_STOPS.flatMap((park) => [
      park.name,
      park.area,
      park.format,
      park.detail,
      park.caution,
      park.query,
      park.url,
      ...PARK_SEASONS.map((season) => parkSeasonCue(park, season)),
    ]),
  ].join('\n');
}

function amenityLeakSource(house: ParksHouseScope): string {
  if (house === 'river') {
    return '\\bfenced\\s+yards?\\b|\\bpool\\s+tables?\\b|\\barcades?\\b|\\bcasitas?\\b|\\bpergolas?\\b|\\bcovered\\s+porch\\b|\\bbrick\\s+fireplaces?\\b|\\bstone\\s+fireplaces?\\b';
  }
  if (house === 'ranch') {
    return '\\bbarrel\\s+saunas?\\b|\\bsaunas?\\b|\\bev\\s+chargers?\\b|\\briverbanks?\\b|\\briverfront\\b|\\briver\\s+frontage\\b|\\bheated\\s+game\\s+garages?\\b|\\bgame\\s+garages?\\b|\\bcovered\\s+porch\\b|\\bstone\\s+fireplaces?\\b';
  }
  if (house === 'lindon') {
    return '\\bhot\\s+tubs?\\b|\\bbarrel\\s+saunas?\\b|\\bsaunas?\\b|\\bev\\s+chargers?\\b|\\bgame\\s+rooms?\\b|\\bpool\\s+tables?\\b|\\barcades?\\b|\\bpergolas?\\b|\\bcasitas?\\b|\\bheated\\s+game\\s+garages?\\b|\\bgame\\s+garages?\\b|\\bbrick\\s+fireplaces?\\b';
  }
  return '\\blindon\\s+house\\b|\\bcovered\\s+porch\\b|\\bstone\\s+fireplaces?\\b|\\bgame\\s+rooms?\\b|\\bpool\\s+tables?\\b|\\barcades?\\b|\\bfenced\\s+yards?\\b';
}

function amenityLeakPattern(house: ParksHouseScope): RegExp {
  return new RegExp(amenityLeakSource(house), 'i');
}

function amenityScrubPattern(house: ParksHouseScope): RegExp {
  return new RegExp(amenityLeakSource(house), 'gi');
}

function pricePattern(): RegExp {
  return /\$\s?\d|\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b|\b(?:dollars|usd)\s*\d/i;
}

function pricePatternGlobal(): RegExp {
  return new RegExp(pricePattern().source, 'gi');
}

function phonePattern(): RegExp {
  return /(?:\+?1[\s.-]?)?(?:\(\s*\d{3}\s*\)|\b\d{3})[\s.-]\d{3}[\s.-]\d{4}\b/;
}

function phonePatternGlobal(): RegExp {
  return new RegExp(phonePattern().source, 'gi');
}

function secretPattern(): RegExp {
  return /\b(?:door|gate|entry|pin)\s+codes?\b(?:\s*(?:is|:|#)?\s*[A-Za-z0-9-]{2,})?|\bwi-?fi\b(?:\s+passwords?)?(?:\s*(?:is|:)?\s*\S+)?|\bpasswords?\b(?:\s*(?:is|:)?\s*\S+)?/i;
}

function secretPatternGlobal(): RegExp {
  return new RegExp(secretPattern().source, 'gi');
}

function bookingPattern(): RegExp {
  return /\b(?:book\s+now|instantly\s+book|instant\s+booking|pay\s+now|we\s+will\s+charge)\b/i;
}

function bookingPatternGlobal(): RegExp {
  return new RegExp(bookingPattern().source, 'gi');
}

function ratingPattern(): RegExp {
  return /\b(?:rated\s+)?\d(?:\.\d)?\s*stars?(?:\s+ratings?)?\b|\brated\s+\d(?:\.\d)?\b|\b\d(?:\.\d)?\s*\/\s*5\b|\bstar\s+ratings?\b/i;
}

function ratingPatternGlobal(): RegExp {
  return new RegExp(ratingPattern().source, 'gi');
}

function hoursPattern(): RegExp {
  return /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)\b|\b(?:a\.?m\.?|p\.?m\.?)\b|\bopen\s+(?:daily|at|from|until)\b|\b(?:opens|closes)\s+at\b/i;
}

function hoursScrubPattern(): RegExp {
  return new RegExp(hoursPattern().source, 'gi');
}

function driveTimePattern(): RegExp {
  return /\b\d+\s*(?:minutes?|hours?)\b|\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:minutes?|hours?)\b/i;
}

function addressPattern(): RegExp {
  return /\b\d{1,6}\s+(?:[A-Za-z]+\s+){1,3}(?:street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|circle|cir|court|ct)\b/i;
}

function addressPatternGlobal(): RegExp {
  return new RegExp(addressPattern().source, 'gi');
}

function assertNotice(text: string): void {
  const need: RegExp[] = [
    /NPS/i,
    /Utah State Parks/i,
    /Alpine Loop/i,
    /Bryce/i,
    /Timpanogos Cave/i,
    /recreation\.gov/i,
    /nps\.gov/i,
    /timed-entry/i,
    /desert heat/i,
    /flash-flood/i,
    /fuel/i,
    /charging corridors/i,
  ];
  for (const pattern of need) {
    if (!pattern.test(text)) throw new Error(`Safety notice missing ${pattern}`);
  }
}

function assertParkStops(): void {
  const ids = new Set<string>();
  for (const park of UTAH_PARK_STOPS) {
    if (ids.has(park.id)) throw new Error(`Duplicate park ${park.id}`);
    ids.add(park.id);
    if (/\d/.test(park.query)) throw new Error(`Map query for ${park.id} includes a digit`);
    const parsed = new URL(park.url);
    if (`${parsed.origin}${parsed.pathname}` !== 'https://www.google.com/maps/search/') {
      throw new Error(`Map link for ${park.id} is not a Google Maps search`);
    }
    if (parsed.searchParams.get('api') !== '1' || parsed.searchParams.get('query') !== park.query) {
      throw new Error(`Map link for ${park.id} does not match its query`);
    }
  }
  const easy = UTAH_PARK_STOPS.filter((park) => park.format === 'easy_day_trip').map((park) => park.id);
  if (easy.length !== 2 || !easy.includes('timpanogos-cave') || !easy.includes('antelope-island')) {
    throw new Error('Easy day trips must be Timpanogos Cave and Antelope Island only.');
  }
  for (const id of ['zion', 'arches', 'bryce', 'canyonlands']) {
    const park = UTAH_PARK_STOPS.find((item) => item.id === id);
    if (!park || park.format !== 'multi_night_extension') throw new Error(`${id} must be a multi-night extension`);
  }
  for (const id of ['goblin-valley', 'capitol-reef']) {
    const park = UTAH_PARK_STOPS.find((item) => item.id === id);
    if (!park || park.format !== 'long_day_or_overnight') throw new Error(`${id} must be a long day or overnight`);
  }
}

function assertHouseFacts(): void {
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(house);
    if (!/\d{1,2}:\d{2}\s*(?:AM|PM)/i.test(stay.checkIn)) throw new Error(`Missing published check-in for ${house}`);
    if (!/\d{1,2}:\d{2}\s*(?:AM|PM)/i.test(stay.checkOut)) throw new Error(`Missing published check-out for ${house}`);
    const quiet = quietHoursSentence(house);
    if (!/quiet hours/i.test(quiet) || !/\b(?:AM|PM)\b/i.test(quiet)) throw new Error(`Missing published quiet hours for ${house}`);
  }
  assertNoCatalogEv('ranch');
  assertNoCatalogEv('lindon');
  const river = parkHousePublicCopy('river');
  if (!/three EV chargers/i.test(river)) throw new Error('River copy is missing EV chargers');
  if (!/heated game garage/i.test(river)) throw new Error('River copy is missing the heated game garage');
  if (!/barrel sauna/i.test(river) || !/hot tub/i.test(river)) throw new Error('River copy is missing recovery amenities');
  const ranch = parkHousePublicCopy('ranch');
  if (!/pergola hot tub/i.test(ranch) || !/brick fireplace/i.test(ranch) || !/detached casita/i.test(ranch)) {
    throw new Error('Ranch copy is missing a published staging line');
  }
  if (/\bEV chargers?\b/i.test(ranch) || /\bsauna\b/i.test(ranch) || /riverfront|riverbank/i.test(ranch)) {
    throw new Error('Ranch copy claims a River-only amenity');
  }
  const lindon = parkHousePublicCopy('lindon');
  if (!/covered porch/i.test(lindon) || !/fenced yard/i.test(lindon) || !/coffee/i.test(lindon) || !/stone fireplace/i.test(lindon)) {
    throw new Error('Lindon copy is missing a published staging line');
  }
  if (/hot tub|\bsauna\b|\bEV chargers?\b|game room/i.test(lindon)) throw new Error('Lindon copy claims a forbidden amenity');
  const together = parkHousePublicCopy('together');
  if (!/leaves Lindon out/i.test(together)) throw new Error('Together copy must leave Lindon out');
  if (/Lindon House/i.test(together)) throw new Error('Together copy names the Lindon House');
  if (!/three EV chargers/i.test(together)) throw new Error('Together copy is missing River EV chargers');
  if (parkSleeps('together') !== SLEEPS.river + SLEEPS.ranch) throw new Error('Together cap drifted from River plus Ranch');
  if (parkSleeps('together') === SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon) throw new Error('Together cap includes Lindon');
}

function assertParkCopy(): void {
  assertNotice(PARK_SAFETY_NOTICE);
  assertParkStops();
  assertHouseFacts();
  const shared = parkSharedCopy();
  const sharedHits = parkCopyViolations(shared);
  if (sharedHits.length > 0) throw new Error(`Shared park copy failed: ${sharedHits.join(', ')}`);
  for (const house of PARK_HOUSES) {
    const sharedLeaks = parkAmenityLeaks(house, shared);
    if (sharedLeaks.length > 0) throw new Error(`Shared park copy failed for ${house}: ${sharedLeaks.join(', ')}`);
    const text = parkHousePublicCopy(house);
    if (!text.includes(PARK_SAFETY_NOTICE)) throw new Error(`Safety notice missing for ${house}`);
    if (!/not realistic same-day round trips from Utah County/i.test(text)) {
      throw new Error(`Same-day warning missing for ${house}`);
    }
    const hits = [...parkCopyViolations(text), ...parkAmenityLeaks(house, text)];
    if (hits.length > 0) throw new Error(`Park extension copy failed for ${house}: ${hits.join(', ')}`);
  }
}

assertParkCopy();
