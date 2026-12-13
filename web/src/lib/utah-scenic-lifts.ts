/**
 * Utah Valley and Wasatch Back scenic chairlifts, aerial trams, and mountain
 * coasters for a multi-generation guest day.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. A paired stay is
 * the River House plus the Ranch House. The Lindon House is never added to
 * that cap. Check-in and checkout are the published `houseStay` clocks. Quiet
 * hours are the published `quietHoursSentence` (house rules keep that clock;
 * house-stay does not export one). HouseId is the same stay id those modules
 * use.
 *
 * Ride links are Google Maps searches. Copy does not quote a ticket price, a
 * height cutoff, a venue clock, a rating, or a booking pitch, and it does not
 * carry a phone number, a street address, a door code, or a Wi-Fi password.
 * Pure functions never touch the DOM. Plans persist under
 * `uml-utah-scenic-lifts-v1:<house>`.
 */

import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import { quietHoursSentence } from './house-rules';
import type { HouseId } from './market/types';

export const SCENIC_LIFTS_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type ScenicLiftsHouseScope = HouseId | 'together';

export const SCENIC_WINDOWS = [
  'summer_scenic_lifts_and_slides',
  'autumn_foliage_lift_rides',
  'spring_mud_maintenance_check',
  'winter_tram_and_coaster_weather',
] as const;
export type ScenicLiftWindow = (typeof SCENIC_WINDOWS)[number];

export const SCENIC_RIDE_STYLES = ['scenic_chairlift', 'enclosed_aerial_tram', 'mountain_coaster_slide'] as const;
export type ScenicRideStyle = (typeof SCENIC_RIDE_STYLES)[number];

export const SCENIC_STYLE_FILTERS = ['all', ...SCENIC_RIDE_STYLES] as const;
export type ScenicRideStyleFilter = (typeof SCENIC_STYLE_FILTERS)[number];

export const SCENIC_PACES = ['all_rides', 'enclosed_or_easy'] as const;
export type ScenicPace = (typeof SCENIC_PACES)[number];

export const SCENIC_LIFTS_STORAGE_PREFIX = 'uml-utah-scenic-lifts-v1';
export const SCENIC_LIFTS_STORAGE_VERSION = 1;
export const SCENIC_LIFTS_STORAGE_LIMIT = 20000;
export const SCENIC_LIFTS_NOTE_LIMIT = 800;
export const DEFAULT_SCENIC_GROUP = 4;
const SEATS_PER_VEHICLE = 4;

export const SCENIC_LIFTS_SHEET_TITLE = 'Scenic Lifts & Coasters Day Sheet';
export const SCENIC_LIFTS_GUIDE_KICKER = 'Scenic lifts';
export const SCENIC_LIFTS_GUIDE_HEADING = 'Wasatch scenic lifts, trams, and coasters';
export const SCENIC_LIFTS_GUIDE_DECK =
  'A multi-generation alpine sightseeing plan for grandparents, kids, and non-skiers who want high Wasatch views from a scenic chairlift, an enclosed tram, a mountain coaster, or an alpine slide, without a strenuous hike.';
export const SCENIC_LIFTS_COPY_LABEL = 'Copy Scenic Lifts & Coasters Day Sheet';
export const SCENIC_LIFTS_RESET_LABEL = 'Reset';

/** Omitted or out-of-range months fall back to summer, the core scenic-ride window. */
export const SCENIC_WINDOW_FALLBACK: ScenicLiftWindow = 'summer_scenic_lifts_and_slides';

export const SCENIC_SAFETY_TITLE = 'High-Elevation Weather & Operator Safety';
export const SCENIC_SAFETY_NOTICE =
  'Alpine lifts, trams, and mountain coasters can pause at any time for wind or lightning holds. Summit ridges feel dramatically cooler than Utah Valley even in midsummer. Pack warm layers, closed-toe shoes, and sun protection. Always verify live operating windows, seasonal maintenance closures, rider height and age rules, and UDOT canyon road conditions directly with each resort before driving. Canyon road conditions are posted at udottraffic.utah.gov.';

export const SCENIC_UDOT_URL = 'https://udottraffic.utah.gov';

export const SUNDANCE_CHAIR_ID = 'sundance-scenic-chairlift';
export const SNOWBIRD_TRAM_ID = 'snowbird-aerial-tram';
export const PARK_CITY_COASTER_ID = 'park-city-mountain-coaster';
export const DEER_VALLEY_CHAIR_ID = 'deer-valley-scenic-chairlift';
export const OLYMPIC_PARK_CHAIR_ID = 'utah-olympic-park-chairlift';

export const SCENIC_HOUSE_LABEL: Record<ScenicLiftsHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Lindon Foothills Ranch House',
  lindon: 'Lindon House',
  together: 'River House + Ranch House',
};

export const SCENIC_HOUSE_TITLE: Record<ScenicLiftsHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Lindon Foothills Ranch House',
  lindon: 'Lindon House',
  together: 'River House and Ranch House',
};

export const WINDOW_COPY: Record<ScenicLiftWindow, { label: string; detail: string }> = {
  summer_scenic_lifts_and_slides: {
    label: 'Summer scenic lifts and slides',
    detail:
      'June through August is the season for scenic chairlifts, alpine slides, and mountain coasters. Wind or lightning can still pause a ride. Confirm each resort operating dates before you drive.',
  },
  autumn_foliage_lift_rides: {
    label: 'Autumn foliage lift rides',
    detail:
      'September and October are foliage lift rides, including Sundance Full Moon rides when the resort publishes them. Some lifts close as the season ends. Confirm which rides are still running.',
  },
  spring_mud_maintenance_check: {
    label: 'Spring mud and maintenance',
    detail:
      'March through May is the shoulder. Scenic summer chairlifts, alpine slides, and mountain coasters are often closed for maintenance, mud, and the changeover from ski season. A late ski day in March is not a scenic foot passenger ride. Confirm maintenance closures with each resort before driving.',
  },
  winter_tram_and_coaster_weather: {
    label: 'Winter tram and coaster weather',
    detail:
      'November through February is ski season. Many chairlifts require a lift pass, and a foot passenger may not ride. The enclosed Snowbird tram may run for skiers when the resort is operating, so confirm whether sightseeing without skis is offered. Summer alpine slides and mountain coasters are typically closed. Wind and storms can hold any lift.',
  },
};

export const STYLE_LABEL: Record<ScenicRideStyleFilter, string> = {
  all: 'All ride styles',
  scenic_chairlift: 'Scenic chairlift',
  enclosed_aerial_tram: 'Enclosed aerial tram',
  mountain_coaster_slide: 'Mountain coaster and slide',
};

export const STYLE_DETAIL: Record<ScenicRideStyleFilter, string> = {
  all: 'Scenic chairlifts, the enclosed aerial tram, and the mountain coaster with its alpine slide.',
  scenic_chairlift: 'Open-air scenic chairlifts for summit views. Confirm the seasonal schedule before you drive.',
  enclosed_aerial_tram: 'An enclosed cable-car cabin. A calm ride for grandparents, kids, and non-skiers when it is running.',
  mountain_coaster_slide: 'A curved alpine rail coaster and a summer alpine slide. Operator rider rules apply. Confirm the season.',
};

export const PACE_LABEL: Record<ScenicPace, string> = {
  all_rides: 'All rides',
  enclosed_or_easy: 'Non-skier and multi-gen',
};

export const PACE_DETAIL: Record<ScenicPace, string> = {
  all_rides: 'Scenic chairlifts, the enclosed tram, and the mountain coaster and alpine slide.',
  enclosed_or_easy:
    'Enclosed tram and calm scenic chairlifts for grandparents, kids, and non-skiers. The mountain coaster and alpine slide stay off this list.',
};

const HOUSE_STAGING: Record<ScenicLiftsHouseScope, string> = {
  river:
    'Provo Canyon base, just minutes up the canyon from Sundance Mountain Resort scenic chairlifts and Mt. Timpanogos vistas. Stage warm summit jackets and daypacks in the heated game garage. After you come down off the ridge, soak in the hot tub or the barrel sauna within the published canyon quiet hours.',
  ranch:
    'Lindon foothills base with fast access up Provo Canyon to Sundance, north to the Snowbird Aerial Tram, or over to Park City. Gather afterward by the brick fireplace, the pergola hot tub, the fenced yard, or the detached casita.',
  lindon:
    'Lindon valley-corridor launch toward Sundance, Snowbird, or Park City. Unwind on the covered porch or beside the stone fireplace with hot drinks from the kitchen and coffee station.',
  together:
    'This stay pairs the River House with the Ranch House. The Lindon House is not part of this stay. At the River House, just minutes up Provo Canyon from Sundance Mountain Resort scenic chairlifts, stage warm summit jackets and daypacks in the heated game garage, then soak in the hot tub or the barrel sauna within the published canyon quiet hours. At the Ranch House on the Lindon foothills, drive up Provo Canyon to Sundance, north to the Snowbird Aerial Tram, or over to Park City, then gather by the brick fireplace, the pergola hot tub, the fenced yard, or the detached casita.',
};

const WRONG_AMENITY: Record<ScenicLiftsHouseScope, readonly string[]> = {
  river: [
    'fenced lawn',
    'fenced yard',
    'pool table',
    'arcade cabinet',
    'arcade',
    'detached casita',
    'casita',
    'timber pergola',
    'pergola',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'brick fireplace',
    'game room',
    'lindon house',
    'ranch house',
  ],
  ranch: [
    'barrel sauna',
    'sauna',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
    'heated game garage',
    'game garage',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'lindon house',
    'river house',
  ],
  lindon: [
    'hot tub',
    'barrel sauna',
    'sauna',
    'swimwear',
    'swimsuit',
    'bathing suit',
    'game room',
    'heated game garage',
    'game garage',
    'timber pergola',
    'pergola',
    'detached casita',
    'casita',
    'pool table',
    'arcade cabinet',
    'arcade',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
    'brick fireplace',
    'river house',
    'ranch house',
  ],
  together: ['lindon house', 'covered front porch', 'covered porch', 'stone fireplace'],
};

type SpotSeed = {
  id: string;
  name: string;
  area: string;
  style: ScenicRideStyle;
  easy: boolean;
  tag: string;
  cue: string;
  mapsQuery: string;
};

const SPOT_SEEDS: readonly SpotSeed[] = [
  {
    id: SUNDANCE_CHAIR_ID,
    name: 'Sundance Mountain Resort — Scenic Chairlift Rides',
    area: 'Provo Canyon',
    style: 'scenic_chairlift',
    easy: true,
    tag: 'Scenic chairlift',
    cue: 'Right up Provo Canyon for Mt. Timpanogos vistas and summer or autumn Full Moon rides. The schedule is seasonal. Confirm resort operating dates before you drive.',
    mapsQuery: 'Sundance Mountain Resort scenic chairlift Provo Canyon Utah',
  },
  {
    id: SNOWBIRD_TRAM_ID,
    name: 'Snowbird Aerial Tram',
    area: 'Little Cottonwood Canyon',
    style: 'enclosed_aerial_tram',
    easy: true,
    tag: 'Enclosed aerial tram',
    cue: 'Dramatic enclosed cable-car ride to Hidden Peak summit views. The enclosed cabin is a calm ride for all ages and non-skiers. Check resort maintenance windows and UDOT SR-210 canyon traction rules before you drive Little Cottonwood Canyon.',
    mapsQuery: 'Snowbird Aerial Tram Little Cottonwood Canyon Utah',
  },
  {
    id: PARK_CITY_COASTER_ID,
    name: 'Park City Mountain — Mountain Coaster & Alpine Slide',
    area: 'Park City',
    style: 'mountain_coaster_slide',
    easy: false,
    tag: 'Mountain coaster and slide',
    cue: 'Curved alpine rail coaster and summer alpine slide, plus scenic lift sightseeing at Park City Mountain. Verify seasonal dates and operator rider rules before you go. This is a thrill ride, not a calm enclosed cabin.',
    mapsQuery: 'Park City Mountain mountain coaster alpine slide Utah',
  },
  {
    id: DEER_VALLEY_CHAIR_ID,
    name: 'Deer Valley Resort — Scenic Chairlift Sightseeing',
    area: 'Park City',
    style: 'scenic_chairlift',
    easy: true,
    tag: 'Scenic chairlift',
    cue: 'Calm summer high-alpine chairlift sightseeing above Silver Lake and Bald Mountain. The scenic schedule is seasonal. Confirm resort operating dates before you drive.',
    mapsQuery: 'Deer Valley Resort scenic chairlift Silver Lake Utah',
  },
  {
    id: OLYMPIC_PARK_CHAIR_ID,
    name: 'Utah Olympic Park — Scenic Chairlift & Summer Alpine Discovery',
    area: 'Park City',
    style: 'scenic_chairlift',
    easy: true,
    tag: 'Scenic chairlift',
    cue: 'Wasatch Back overlook views from a scenic chairlift, paired with the Olympic ski-jump and museum grounds. Confirm the summer scenic schedule before you drive.',
    mapsQuery: 'Utah Olympic Park scenic chairlift Park City Utah',
  },
];

export type ScenicSpot = SpotSeed & { mapsUrl: string };

export function scenicMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;
}

export const UTAH_SCENIC_LIFTS: readonly ScenicSpot[] = SPOT_SEEDS.map((seed) => ({
  ...seed,
  mapsUrl: scenicMapsSearchUrl(seed.mapsQuery),
}));

const SPOT_IDS = new Set(UTAH_SCENIC_LIFTS.map((spot) => spot.id));

const SPOT_ORDER: Record<ScenicLiftsHouseScope, readonly string[]> = {
  river: [SUNDANCE_CHAIR_ID, SNOWBIRD_TRAM_ID, DEER_VALLEY_CHAIR_ID, OLYMPIC_PARK_CHAIR_ID, PARK_CITY_COASTER_ID],
  ranch: [SUNDANCE_CHAIR_ID, SNOWBIRD_TRAM_ID, DEER_VALLEY_CHAIR_ID, OLYMPIC_PARK_CHAIR_ID, PARK_CITY_COASTER_ID],
  lindon: [SUNDANCE_CHAIR_ID, SNOWBIRD_TRAM_ID, DEER_VALLEY_CHAIR_ID, OLYMPIC_PARK_CHAIR_ID, PARK_CITY_COASTER_ID],
  together: [SUNDANCE_CHAIR_ID, SNOWBIRD_TRAM_ID, DEER_VALLEY_CHAIR_ID, OLYMPIC_PARK_CHAIR_ID, PARK_CITY_COASTER_ID],
};

const CLOSE_SPOTS: Record<ScenicLiftsHouseScope, readonly string[]> = {
  river: [SUNDANCE_CHAIR_ID],
  ranch: [],
  lindon: [],
  together: [SUNDANCE_CHAIR_ID],
};

export type ScenicLiftsState = {
  v: number;
  house: ScenicLiftsHouseScope;
  spotIds: string[];
  groupSize: number;
  style: ScenicRideStyleFilter;
  pace: ScenicPace;
  window: ScenicLiftWindow;
  note: string;
};

export type ScenicLayerLine = {
  id: string;
  label: string;
  count: number;
};

export type ScenicStayFact = {
  house: HouseId;
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type ScenicLiftsPlan = {
  house: ScenicLiftsHouseScope;
  window: ScenicLiftWindow;
  groupSize: number;
  maxGroup: number;
  gear: readonly ScenicLayerLine[];
  vehicles: number;
  staging: string;
  rhythm: string;
  rules: string;
  safetyNotice: string;
  windowDetail: string;
};

export type ScenicStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type LoadedScenicPlan = {
  saved: boolean;
  state: ScenicLiftsState;
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export function resolveScenicHouse(value: unknown): ScenicLiftsHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

export function scenicHouses(house: unknown): readonly HouseId[] {
  const scope = resolveScenicHouse(house);
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

function isCalendarMonth(month: unknown): month is number {
  return typeof month === 'number' && Number.isInteger(month) && month >= 1 && month <= 12;
}

export function monthToScenicWindow(month?: number): ScenicLiftWindow {
  if (!isCalendarMonth(month)) return SCENIC_WINDOW_FALLBACK;
  if (month >= 6 && month <= 8) return 'summer_scenic_lifts_and_slides';
  if (month === 9 || month === 10) return 'autumn_foliage_lift_rides';
  if (month >= 3 && month <= 5) return 'spring_mud_maintenance_check';
  return 'winter_tram_and_coaster_weather';
}

export function resolveScenicWindow(value: unknown, month?: number): ScenicLiftWindow {
  if (
    value === 'summer_scenic_lifts_and_slides' ||
    value === 'autumn_foliage_lift_rides' ||
    value === 'spring_mud_maintenance_check' ||
    value === 'winter_tram_and_coaster_weather'
  ) {
    return value;
  }
  return monthToScenicWindow(month);
}

export function resolveScenicStyle(value: unknown): ScenicRideStyleFilter {
  if (typeof value === 'string' && (SCENIC_STYLE_FILTERS as readonly string[]).includes(value)) {
    return value as ScenicRideStyleFilter;
  }
  return 'all';
}

export function resolveScenicPace(value: unknown): ScenicPace {
  if (value === 'all_rides' || value === 'enclosed_or_easy') return value;
  return 'all_rides';
}

export function scenicShoulderActive(window: unknown, month?: number): boolean {
  if (resolveScenicWindow(window, month) === 'spring_mud_maintenance_check') return true;
  return isCalendarMonth(month) && monthToScenicWindow(month) === 'spring_mud_maintenance_check';
}

export function scenicPassRulesActive(window: unknown, month?: number): boolean {
  if (resolveScenicWindow(window, month) === 'winter_tram_and_coaster_weather') return true;
  return isCalendarMonth(month) && monthToScenicWindow(month) === 'winter_tram_and_coaster_weather';
}

/**
 * Shoulder months name maintenance closures. Winter months name lift-pass versus
 * foot-passenger rules. A selected window that disagrees with the stay month
 * still carries the month's honest season.
 */
export function scenicSeasonHonesty(window: unknown, month?: number): string {
  const picked = resolveScenicWindow(window, month);
  if (isCalendarMonth(month)) {
    const fromMonth = monthToScenicWindow(month);
    if (fromMonth !== picked) return WINDOW_COPY[fromMonth].detail;
  }
  if (picked === 'spring_mud_maintenance_check' || picked === 'winter_tram_and_coaster_weather') {
    return WINDOW_COPY[picked].detail;
  }
  return '';
}

export function maxScenicGroup(house: unknown): number {
  const scope = resolveScenicHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampScenicGroup(house: unknown, groupSize: unknown): number {
  const cap = maxScenicGroup(house);
  const count = asCount(groupSize);
  if (count === null) return 1;
  const whole = Math.trunc(count);
  if (whole < 1) return 1;
  if (whole > cap) return cap;
  return whole;
}

export function scenicStayFacts(house: unknown): readonly ScenicStayFact[] {
  return scenicHouses(house).map((id) => {
    const stay = houseStay(id);
    return {
      house: id,
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      quietHours: quietHoursSentence(id),
    };
  });
}

export function publishedStayRhythm(house: unknown): string {
  const facts = scenicStayFacts(house);
  const clocks = facts.map((fact) => `${HOUSE_NAME[fact.house]} check-in ${fact.checkIn}. Checkout ${fact.checkOut}.`);
  const quiet = facts
    .map((fact) => fact.quietHours)
    .filter((line, index, all) => line.length > 0 && all.indexOf(line) === index);
  return [...clocks, ...quiet].join(' ');
}

export function houseScenicStaging(house: unknown): string {
  return HOUSE_STAGING[resolveScenicHouse(house)];
}

export function houseScenicRules(house: unknown): string {
  const scope = resolveScenicHouse(house);
  return `${houseScenicStaging(scope)} ${publishedStayRhythm(scope)}`;
}

/**
 * Warm layers, closed-toe shoes, sun protection, and daypacks match the group
 * one-to-one. Swimwear is only for houses with a hot tub or sauna. Lindon has
 * neither, so the soak line stays off and hot drinks take its place.
 */
export function scenicLayerLines(house: unknown, groupSize: unknown): ScenicLayerLine[] {
  const scope = resolveScenicHouse(house);
  const count = clampScenicGroup(scope, groupSize);
  const lines: ScenicLayerLine[] = [
    { id: 'layers', label: 'Warm summit layers', count },
    { id: 'shoes', label: 'Closed-toe shoes', count },
    { id: 'sun', label: 'Sun protection', count },
    { id: 'daypacks', label: 'Daypacks', count },
  ];
  if (scope === 'river') lines.push({ id: 'swimwear', label: 'Swimwear for the hot tub and barrel sauna', count });
  else if (scope === 'ranch') lines.push({ id: 'swimwear', label: 'Swimwear for the pergola hot tub', count });
  else if (scope === 'together') lines.push({ id: 'swimwear', label: 'Swimwear for the hot tub warm-up', count });
  else lines.push({ id: 'drinks', label: 'Hot drinks from the kitchen and coffee station', count });
  return lines;
}

export function buildScenicPlan(house: unknown, groupSize: unknown, window: unknown, month?: number): ScenicLiftsPlan {
  const scope = resolveScenicHouse(house);
  const picked = resolveScenicWindow(window, month);
  const count = clampScenicGroup(scope, groupSize);
  const staging = houseScenicStaging(scope);
  const rhythm = publishedStayRhythm(scope);
  return {
    house: scope,
    window: picked,
    groupSize: count,
    maxGroup: maxScenicGroup(scope),
    gear: scenicLayerLines(scope, count),
    vehicles: Math.max(1, Math.ceil(count / SEATS_PER_VEHICLE)),
    staging,
    rhythm,
    rules: `${staging} ${rhythm}`,
    safetyNotice: SCENIC_SAFETY_NOTICE,
    windowDetail: WINDOW_COPY[picked].detail,
  };
}

export function scenicSpot(id: string): ScenicSpot | undefined {
  return UTAH_SCENIC_LIFTS.find((spot) => spot.id === id);
}

export function isCloseScenicSpot(house: unknown, id: string): boolean {
  return CLOSE_SPOTS[resolveScenicHouse(house)].includes(id);
}

export function orderedScenicSpots(
  house: unknown,
  style: unknown,
  pace: unknown,
  window: unknown,
): ScenicSpot[] {
  const scope = resolveScenicHouse(house);
  const mode = resolveScenicStyle(style);
  const paceMode = resolveScenicPace(pace);
  const season = resolveScenicWindow(window);
  const order = SPOT_ORDER[scope];
  const ranked = UTAH_SCENIC_LIFTS.map((spot, index) => ({ spot, index })).filter(({ spot }) => {
    if (mode !== 'all' && spot.style !== mode) return false;
    if (paceMode === 'enclosed_or_easy' && !spot.easy) return false;
    return true;
  });
  ranked.sort((a, b) => {
    if (season === 'winter_tram_and_coaster_weather') {
      const tramDelta =
        Number(a.spot.style === 'enclosed_aerial_tram') - Number(b.spot.style === 'enclosed_aerial_tram');
      if (tramDelta !== 0) return -tramDelta;
    }
    return nearRank(order, a.spot.id, a.index) - nearRank(order, b.spot.id, b.index);
  });
  return ranked.map(({ spot }) => spot);
}

export function scenicStorageKey(house: unknown): string {
  return `${SCENIC_LIFTS_STORAGE_PREFIX}:${resolveScenicHouse(house)}`;
}

export function defaultScenicState(house: unknown, month?: number): ScenicLiftsState {
  const scope = resolveScenicHouse(house);
  return {
    v: SCENIC_LIFTS_STORAGE_VERSION,
    house: scope,
    spotIds: [],
    groupSize: clampScenicGroup(scope, DEFAULT_SCENIC_GROUP),
    style: 'all',
    pace: 'all_rides',
    window: monthToScenicWindow(month),
    note: '',
  };
}

/** Drop any sentence that carries a secret, a phone, a price, a rating, a booking pitch, a height cutoff, or the wrong house. */
export function scrubScenicNote(house: unknown, value: unknown, max = SCENIC_LIFTS_NOTE_LIMIT): string {
  const scope = resolveScenicHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max >= 0 ? max : SCENIC_LIFTS_NOTE_LIMIT;
  if (limit === 0) return '';
  const source = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  const cleaned = tidy(kept.join(' '));
  if (!/[A-Za-z0-9]/.test(cleaned)) return '';
  return cleaned.slice(0, limit).trim();
}

export function prepareScenicState(input: unknown, month?: number): ScenicLiftsState {
  const scope = resolveScenicHouse(readField(input, 'house'));
  const base = defaultScenicState(scope, month);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return base;
  const groupField = readField(input, 'groupSize');
  return {
    v: SCENIC_LIFTS_STORAGE_VERSION,
    house: scope,
    spotIds: normalizeSpotIds(readField(input, 'spotIds')),
    groupSize: clampScenicGroup(scope, groupField === undefined ? base.groupSize : groupField),
    style: resolveScenicStyle(readField(input, 'style')),
    pace: resolveScenicPace(readField(input, 'pace')),
    window: resolveScenicWindow(readField(input, 'window'), month),
    note: scrubScenicNote(scope, readField(input, 'note')),
  };
}

export function toggleScenicSpot(state: ScenicLiftsState, id: string): ScenicLiftsState {
  if (!SPOT_IDS.has(id)) return state;
  const spotIds = state.spotIds.includes(id) ? state.spotIds.filter((item) => item !== id) : [...state.spotIds, id];
  return { ...state, spotIds };
}

export function formatScenicSheet(input?: unknown, month?: number): string {
  const state = prepareScenicState(input, month);
  const plan = buildScenicPlan(state.house, state.groupSize, state.window, month);
  const saved = state.spotIds.flatMap((id) => {
    const spot = scenicSpot(id);
    return spot ? [spot] : [];
  });
  const honesty = scenicSeasonHonesty(state.window, month);
  const lines = [
    SCENIC_LIFTS_SHEET_TITLE,
    `House: ${SCENIC_HOUSE_TITLE[state.house]}`,
    `Stay: ${plan.rhythm}`,
    '',
    'Return home',
    plan.staging,
    '',
    `Window: ${WINDOW_COPY[state.window].label}`,
    plan.windowDetail,
  ];
  if (honesty && honesty !== plan.windowDetail) lines.push(honesty);
  lines.push('', `Group size: ${plan.groupSize}`, `Overnight cap: ${plan.maxGroup}`, '', 'Alpine layering and sun prep');
  for (const line of plan.gear) lines.push(`${line.label}: ${line.count}`);
  lines.push(`Cars for the canyon: ${plan.vehicles}`, '', 'Saved rides');
  if (saved.length === 0) lines.push('None saved yet.');
  else {
    for (const spot of saved) {
      lines.push(`- ${spot.name}`, `  ${spot.area}`, `  ${spot.cue}`, `  Map: ${spot.mapsUrl}`);
    }
  }
  lines.push('', SCENIC_SAFETY_TITLE, SCENIC_SAFETY_NOTICE, '', 'Group note', state.note || 'None yet.');
  return lines.join('\n');
}

export function loadScenicPlan(
  storage: ScenicStorage | null | undefined,
  house: unknown,
  month?: number,
): LoadedScenicPlan {
  const scope = resolveScenicHouse(house);
  const fallback = defaultScenicState(scope, month);
  if (!storage) return { saved: false, state: fallback };
  let raw: string | null;
  try {
    raw = storage.getItem(scenicStorageKey(scope));
  } catch {
    return { saved: false, state: fallback };
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > SCENIC_LIFTS_STORAGE_LIMIT) {
    return { saved: false, state: fallback };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { saved: false, state: fallback };
    const record = parsed as Record<string, unknown>;
    if (record.v !== SCENIC_LIFTS_STORAGE_VERSION || record.house !== scope) return { saved: false, state: fallback };
    return { saved: true, state: prepareScenicState(record, month) };
  } catch {
    return { saved: false, state: fallback };
  }
}

export function saveScenicPlan(storage: ScenicStorage | null | undefined, input: unknown, month?: number): ScenicLiftsState {
  const state = prepareScenicState(input, month);
  if (!storage) return state;
  const payload = JSON.stringify(state);
  if (payload.length > SCENIC_LIFTS_STORAGE_LIMIT) return state;
  try {
    storage.setItem(scenicStorageKey(state.house), payload);
  } catch {
    // The planner still works on screen when storage is blocked.
  }
  return state;
}

export function resetScenicPlan(storage: ScenicStorage | null | undefined, house: unknown, month?: number): ScenicLiftsState {
  const scope = resolveScenicHouse(house);
  const next = defaultScenicState(scope, month);
  if (!storage) return next;
  try {
    storage.removeItem(scenicStorageKey(scope));
  } catch {
    // The screen still returns to a clean plan for this house.
  }
  return next;
}

function nearRank(order: readonly string[], id: string, index: number): number {
  const found = order.indexOf(id);
  return found === -1 ? order.length + index : found;
}

function readField(input: unknown, key: string): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  return (input as Record<string, unknown>)[key];
}

function normalizeSpotIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !SPOT_IDS.has(item) || ids.includes(item)) continue;
    ids.push(item);
  }
  return ids;
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

function escapeRegExp(phrase: string): string {
  return phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function amenityPattern(house: ScenicLiftsHouseScope): RegExp {
  const phrases = [...WRONG_AMENITY[house]].sort((left, right) => right.length - left.length).map(escapeRegExp);
  return new RegExp(`\\b(?:${phrases.join('|')})\\b`, 'i');
}

function phonePattern(): RegExp {
  return /(?:\+?\d{1,2}[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}/;
}

function pricePattern(): RegExp {
  const dollar = `\\${String.fromCharCode(36)}`;
  return new RegExp(
    `(?:${dollar}\\s*\\d[\\d,]*(?:\\.\\d+)?|\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*(?:dollars|usd)\\b|${dollar})`,
    'i',
  );
}

function bookingPattern(): RegExp {
  const parts = [
    ['book', 'now'],
    ['instantly', 'book'],
    ['instant', 'book'],
    ['pay', 'now'],
    ['we', 'will', 'charge'],
  ].map((words) => words.join('\\s+'));
  parts.push("we['’]\\s*ll\\s+charge");
  return new RegExp(`\\b(?:${parts.join('|')})\\b`, 'i');
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b(?:\s*(?:is|was|:|#)?\s*[A-Za-z0-9-]{2,})?|\b(?:wi-?fi|wifi)\b(?:\s*(?:password|passcode|network|code))?(?:\s*(?:is|was|:|#)?\s*\S+)?|\b(?:passwords?|passcodes?|secrets?)\b(?:\s*(?:is|was|:|#)?\s*\S+)?|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
}

function clockPattern(): RegExp {
  return /\b\d{1,2}:\d{2}\s*(?:a\.m\.|p\.m\.|am|pm)?\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b/i;
}

function datePattern(): RegExp {
  return /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
}

function ratingPattern(): RegExp {
  return /\b(?:rated|rating|reviews?)\b|\b\d(?:\.\d)?\s*-?\s*stars?\b/i;
}

function heightCutoffPattern(): RegExp {
  return /\b\d+\s*(?:inches|inch)\b|\b(?:min(?:imum)?|under|over|at least)\s+\d+\s*(?:in|cm)\b/i;
}

function sentenceBlocked(sentence: string, house: ScenicLiftsHouseScope): boolean {
  return (
    amenityPattern(house).test(sentence) ||
    phonePattern().test(sentence) ||
    pricePattern().test(sentence) ||
    bookingPattern().test(sentence) ||
    secretPattern().test(sentence) ||
    clockPattern().test(sentence) ||
    datePattern().test(sentence) ||
    ratingPattern().test(sentence) ||
    heightCutoffPattern().test(sentence)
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
    .replace(/\s+([,.!?])/g, (_space, mark: string) => mark)
    .trim();
}
