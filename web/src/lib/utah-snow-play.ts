/**
 * Utah mountain tubing, ice skating, sledding, and snow-play planner.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. A paired stay is the
 * River House plus Utah Mountain Ranch. The Lindon House is never added to that
 * cap. Check-in and checkout are the published `houseStay` clocks. Quiet hours
 * are the published `quietHoursSentence` (house rules keep the clock; house-stay
 * does not export one). HouseId is the same stay id those modules use.
 *
 * Activity links are Google Maps searches. Copy does not quote a fee, a session
 * length, a venue clock, a rating, or a booking pitch, and it does not carry a
 * phone number, a street address, a door code, or a Wi-Fi password. Pure
 * functions never touch the DOM. Plans persist under `uml-utah-snow-play-v1:<house>`.
 */

import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import { quietHoursSentence } from './house-rules';
import type { HouseId } from './market/types';

export const SNOW_PLAY_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type SnowPlayHouseScope = HouseId | 'together';

export const SNOW_PLAY_WINDOWS = ['peak_winter', 'early_late_snow', 'off_season_planning'] as const;
export type SnowPlayWindow = (typeof SNOW_PLAY_WINDOWS)[number];

export const SNOW_PLAY_CATEGORIES = [
  'tubing_hill',
  'ice_skating',
  'snowshoe_nordic',
  'indoor_ice_backup',
  'gentle_snow_play',
] as const;
export type SnowPlayCategory = (typeof SNOW_PLAY_CATEGORIES)[number];

export const SNOW_PLAY_CATEGORY_FILTERS = ['all', ...SNOW_PLAY_CATEGORIES] as const;
export type SnowPlayCategoryFilter = (typeof SNOW_PLAY_CATEGORY_FILTERS)[number];

export const SNOW_PLAY_AGES = ['all_ages', 'kids_toddlers', 'active_snowshoe'] as const;
export type SnowPlayAge = (typeof SNOW_PLAY_AGES)[number];

export const SNOW_PLAY_STORAGE_PREFIX = 'uml-utah-snow-play-v1';
export const SNOW_PLAY_STORAGE_VERSION = 1;
export const SNOW_PLAY_STORAGE_LIMIT = 20000;
export const SNOW_PLAY_NOTE_LIMIT = 800;
export const DEFAULT_SNOW_PLAY_GROUP = 4;
const SEATS_PER_VEHICLE = 4;

export const SNOW_PLAY_SHEET_TITLE = 'Snow-Play Day Sheet';
export const SNOW_PLAY_GUIDE_KICKER = 'Snow play';
export const SNOW_PLAY_GUIDE_HEADING = 'Tubing, skating, and gentle snow days';
export const SNOW_PLAY_GUIDE_DECK =
  'A safety-first day for families, kids, grandparents, and mixed-age crews: tubing lanes, ice rinks, gentle snowshoeing, and snowy play without an alpine chairlift.';
export const SNOW_PLAY_COPY_LABEL = 'Copy Snow-Play Day Sheet';
export const SNOW_PLAY_RESET_LABEL = 'Reset';

/** Omitted or out-of-range months fall back to peak winter, the core snow-play window. */
export const SNOW_PLAY_WINDOW_FALLBACK: SnowPlayWindow = 'peak_winter';

export const SNOW_PLAY_SAFETY_TITLE = 'Snow-Play Safety & Traction';
export const SNOW_PLAY_SAFETY_NOTICE =
  'Stick to groomed, designated tubing lanes and official parks. Never sled toward roads, parking lots, fences, or riverbanks. Check the Utah Avalanche Center at utahavalanchecenter.org and the UDOT winter traction law at udottraffic.utah.gov before heading into Provo Canyon or Wasatch Back canyons. Dress in waterproof layers, mittens, and helmets for tubing and sledding.';

export const SNOW_PLAY_AVALANCHE_URL = 'https://utahavalanchecenter.org';
export const SNOW_PLAY_UDOT_URL = 'https://udottraffic.utah.gov';

export const PEAKS_ICE_ID = 'peaks-ice-arena';

export const SNOW_PLAY_HOUSE_LABEL: Record<SnowPlayHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River + Ranch Together',
};

export const SNOW_PLAY_HOUSE_TITLE: Record<SnowPlayHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Utah Mountain Ranch',
};

export const WINDOW_COPY: Record<SnowPlayWindow, { label: string; detail: string }> = {
  peak_winter: {
    label: 'Peak winter',
    detail:
      'December through March is the peak window for groomed tubing lanes, outdoor ice, and snowshoe trails. Confirm the day on the map link before you leave.',
  },
  early_late_snow: {
    label: 'Early and late snow',
    detail:
      'November and April can bring early or late snow. Outdoor tubing and snowshoeing are possible and not guaranteed. Peaks Ice Arena in Provo stays the indoor skating backup.',
  },
  off_season_planning: {
    label: 'Off-season planning',
    detail:
      'May through October (May\u2013October) is off-season for outdoor tubing and snowshoeing. This is winter-planning mode. Peaks Ice Arena in Provo is the year-round indoor skating backup.',
  },
};

export const CATEGORY_LABEL: Record<SnowPlayCategoryFilter, string> = {
  all: 'All snow play',
  tubing_hill: 'Tubing hills',
  ice_skating: 'Ice skating',
  snowshoe_nordic: 'Snowshoe and Nordic',
  indoor_ice_backup: 'Indoor ice backup',
  gentle_snow_play: 'Gentle snow play',
};

export const CATEGORY_DETAIL: Record<SnowPlayCategoryFilter, string> = {
  all: 'Tubing hills, outdoor ice, snowshoe trails, indoor skating, and gentle groomed snow play.',
  tubing_hill: 'Designated tubing lanes at official winter hills. Stay in the groomed lane.',
  ice_skating: 'Seasonal outdoor ice. Confirm the season on the map link.',
  snowshoe_nordic: 'Groomed snowshoe and Nordic trails for an active outing.',
  indoor_ice_backup: 'Year-round indoor skating when the hills and trails are between seasons.',
  gentle_snow_play: 'Short, groomed winter paths for easy snow play. Stay on the official route.',
};

export const AGE_LABEL: Record<SnowPlayAge, string> = {
  all_ages: 'All ages',
  kids_toddlers: 'Kids and toddlers',
  active_snowshoe: 'Active snowshoe',
};

export const AGE_DETAIL: Record<SnowPlayAge, string> = {
  all_ages: 'Tubing hills, ice, gentle snow play, and snowshoe trails for a mixed-age crew.',
  kids_toddlers:
    'Tubing lanes, outdoor ice, indoor skating, and gentle snow play. Active snowshoe trails stay off this list.',
  active_snowshoe:
    'Groomed snowshoe and Nordic trails, gentle winter paths, and indoor skating. Tubing hills and the outdoor rink stay off this list.',
};

const HOUSE_DRYING: Record<SnowPlayHouseScope, string> = {
  river:
    'Provo Canyon winter base. Dry boots, gloves, snow pants, and sleds in the heated game garage. After snow play, warm up in the hot tub and the barrel sauna. Canyon winter driving needs traction and good tires. Respect quiet hours.',
  ranch:
    'Lindon foothills base. When snow falls in the valley, the fenced yard is the snowman and gentle play space. Warm up by the brick fireplace or the pergola hot tub. Rest in the cozy game room or the detached casita.',
  lindon:
    'Lindon valley base. Knock snow off boots on the covered porch before you go inside. When valley snow sticks, the fenced yard is the snowy play space. Warm up at the stone fireplace and make cocoa at the kitchen coffee station.',
  together:
    'This stay pairs the Provo Canyon River House with Utah Mountain Ranch. The Lindon House is not part of this stay. At the River House, dry boots, gloves, snow pants, and sleds in the heated game garage, then warm up in the hot tub and the barrel sauna. Canyon winter driving needs traction and good tires. Respect quiet hours. At the Ranch, when snow falls in the valley, the fenced yard is the snowman and gentle play space. Warm up by the brick fireplace or the pergola hot tub, and rest in the cozy game room or the detached casita.',
};

const WRONG_AMENITY: Record<SnowPlayHouseScope, readonly string[]> = {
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
    'game garage',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'lindon house',
    'main lodge',
    'recreation wing',
    'rec wing',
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
    'main lodge',
    'brick fireplace',
  ],
  together: ['lindon house', 'covered front porch', 'covered porch', 'stone fireplace'],
};

const AGE_FIT: Record<SnowPlayAge, readonly SnowPlayCategory[] | 'all'> = {
  all_ages: 'all',
  kids_toddlers: ['tubing_hill', 'ice_skating', 'indoor_ice_backup', 'gentle_snow_play'],
  active_snowshoe: ['snowshoe_nordic', 'indoor_ice_backup', 'gentle_snow_play'],
};

type SpotSeed = {
  id: string;
  name: string;
  area: string;
  category: SnowPlayCategory;
  tag: string;
  cue: string;
  mapsQuery: string;
  yearRound: boolean;
};

const SPOT_SEEDS: readonly SpotSeed[] = [
  {
    id: 'soldier-hollow-tubing',
    name: 'Soldier Hollow Nordic Center Tubing and Snow-Play',
    area: 'Midway',
    category: 'tubing_hill',
    tag: 'Tubing hill',
    cue: 'Soldier Hollow Nordic Center in Midway has designated tubing lanes and a snow-play area when the winter operation is running. Stay in the groomed lanes. Confirm the season on the map link.',
    mapsQuery: 'Soldier Hollow Nordic Center tubing Midway Utah',
    yearRound: false,
  },
  {
    id: 'midway-ice-rink',
    name: 'Midway Ice Rink',
    area: 'Midway',
    category: 'ice_skating',
    tag: 'Seasonal outdoor rink',
    cue: 'A seasonal outdoor community rink in Midway. Skate when the ice is in, and bring a warm layer. Confirm the season on the map link.',
    mapsQuery: 'Midway Ice Rink Utah',
    yearRound: false,
  },
  {
    id: 'woodward-park-city-tubing',
    name: 'Woodward Park City Snow Tubing',
    area: 'Park City',
    category: 'tubing_hill',
    tag: 'Seasonal tubing',
    cue: 'Seasonal snow tubing at Woodward Park City. Use the designated lanes only. Confirm the season on the map link.',
    mapsQuery: 'Woodward Park City snow tubing Utah',
    yearRound: false,
  },
  {
    id: PEAKS_ICE_ID,
    name: 'Peaks Ice Arena',
    area: 'Provo',
    category: 'indoor_ice_backup',
    tag: 'Year-round indoor ice',
    cue: 'Peaks Ice Arena in Provo is the year-round indoor skating backup when outdoor tubing and snowshoe trails are between seasons.',
    mapsQuery: 'Peaks Ice Arena Provo Utah',
    yearRound: true,
  },
  {
    id: 'sundance-nordic-snowshoe',
    name: 'Sundance Nordic Center Snowshoeing',
    area: 'Provo Canyon',
    category: 'snowshoe_nordic',
    tag: 'Snowshoe and Nordic',
    cue: 'Sundance Nordic Center in Provo Canyon offers snowshoeing on groomed Nordic trails when snow is in. This is an active outing, not a toddler sled hill. Confirm conditions on the map link.',
    mapsQuery: 'Sundance Nordic Center snowshoeing Provo Canyon Utah',
    yearRound: false,
  },
  {
    id: 'wasatch-mountain-snowshoe',
    name: 'Wasatch Mountain State Park Snowshoe Trails',
    area: 'Midway',
    category: 'snowshoe_nordic',
    tag: 'Park snowshoe trails',
    cue: 'Wasatch Mountain State Park near Midway has winter snowshoe trails on designated park routes. Stay on the official trail. Confirm conditions on the map link.',
    mapsQuery: 'Wasatch Mountain State Park snowshoe Midway Utah',
    yearRound: false,
  },
  {
    id: 'uinta-wasatch-cache-trails',
    name: 'Uinta-Wasatch-Cache Gentle Winter Trailheads',
    area: 'Uinta-Wasatch-Cache',
    category: 'gentle_snow_play',
    tag: 'Gentle groomed trails',
    cue: 'Gentle groomed winter trailheads in the Uinta-Wasatch-Cache for easy snow play and short walks. Stay on the groomed path. This is not a backcountry route. Check the Utah Avalanche Center before any canyon trailhead.',
    mapsQuery: 'Uinta-Wasatch-Cache groomed winter trailhead Utah',
    yearRound: false,
  },
];

export type SnowPlaySpot = SpotSeed & { mapsUrl: string };

export function snowPlayMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;
}

export const UTAH_SNOW_PLAY_SPOTS: readonly SnowPlaySpot[] = SPOT_SEEDS.map((seed) => ({
  ...seed,
  mapsUrl: snowPlayMapsSearchUrl(seed.mapsQuery),
}));

const SPOT_IDS = new Set(UTAH_SNOW_PLAY_SPOTS.map((spot) => spot.id));

const SPOT_ORDER: Record<SnowPlayHouseScope, readonly string[]> = {
  river: [
    'sundance-nordic-snowshoe',
    PEAKS_ICE_ID,
    'soldier-hollow-tubing',
    'wasatch-mountain-snowshoe',
    'midway-ice-rink',
    'uinta-wasatch-cache-trails',
    'woodward-park-city-tubing',
  ],
  ranch: [
    PEAKS_ICE_ID,
    'soldier-hollow-tubing',
    'midway-ice-rink',
    'wasatch-mountain-snowshoe',
    'uinta-wasatch-cache-trails',
    'woodward-park-city-tubing',
    'sundance-nordic-snowshoe',
  ],
  lindon: [
    PEAKS_ICE_ID,
    'soldier-hollow-tubing',
    'midway-ice-rink',
    'uinta-wasatch-cache-trails',
    'wasatch-mountain-snowshoe',
    'sundance-nordic-snowshoe',
    'woodward-park-city-tubing',
  ],
  together: [
    'sundance-nordic-snowshoe',
    PEAKS_ICE_ID,
    'soldier-hollow-tubing',
    'wasatch-mountain-snowshoe',
    'midway-ice-rink',
    'uinta-wasatch-cache-trails',
    'woodward-park-city-tubing',
  ],
};

const CLOSE_SPOTS: Record<SnowPlayHouseScope, readonly string[]> = {
  river: ['sundance-nordic-snowshoe', PEAKS_ICE_ID, 'soldier-hollow-tubing', 'wasatch-mountain-snowshoe'],
  ranch: [PEAKS_ICE_ID, 'soldier-hollow-tubing', 'midway-ice-rink'],
  lindon: [PEAKS_ICE_ID],
  together: ['sundance-nordic-snowshoe', PEAKS_ICE_ID, 'soldier-hollow-tubing', 'wasatch-mountain-snowshoe', 'midway-ice-rink'],
};

export type SnowPlayState = {
  v: number;
  house: SnowPlayHouseScope;
  spotIds: string[];
  groupSize: number;
  category: SnowPlayCategoryFilter;
  age: SnowPlayAge;
  window: SnowPlayWindow;
  note: string;
};

export type SnowGearLine = {
  id: string;
  label: string;
  count: number;
};

export type SnowPlayStayFact = {
  house: HouseId;
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type SnowPlayPlan = {
  house: SnowPlayHouseScope;
  window: SnowPlayWindow;
  groupSize: number;
  maxGroup: number;
  gear: readonly SnowGearLine[];
  vehicles: number;
  drying: string;
  rhythm: string;
  rules: string;
  safetyNotice: string;
  windowDetail: string;
};

export type SnowPlayStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type LoadedSnowPlayPlan = {
  saved: boolean;
  state: SnowPlayState;
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export function resolveSnowPlayHouse(value: unknown): SnowPlayHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

export function snowPlayHouses(house: unknown): readonly HouseId[] {
  const scope = resolveSnowPlayHouse(house);
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

/** May through October is off-season for outdoor tubing and snowshoeing. */
export function isWarmSnowMonth(month: unknown): boolean {
  return typeof month === 'number' && Number.isInteger(month) && month >= 5 && month <= 10;
}

export function monthToSnowPlayWindow(month?: number): SnowPlayWindow {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return SNOW_PLAY_WINDOW_FALLBACK;
  if (month >= 5 && month <= 10) return 'off_season_planning';
  if (month === 11 || month === 4) return 'early_late_snow';
  return 'peak_winter';
}

export function resolveSnowPlayWindow(value: unknown, month?: number): SnowPlayWindow {
  if (value === 'peak_winter' || value === 'early_late_snow' || value === 'off_season_planning') return value;
  return monthToSnowPlayWindow(month);
}

export function resolveSnowPlayCategory(value: unknown): SnowPlayCategoryFilter {
  if (typeof value === 'string' && (SNOW_PLAY_CATEGORY_FILTERS as readonly string[]).includes(value)) {
    return value as SnowPlayCategoryFilter;
  }
  return 'all';
}

export function resolveSnowPlayAge(value: unknown): SnowPlayAge {
  if (value === 'all_ages' || value === 'kids_toddlers' || value === 'active_snowshoe') return value;
  return 'all_ages';
}

export function maxSnowPlayGroup(house: unknown): number {
  const scope = resolveSnowPlayHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampSnowPlayGroup(house: unknown, groupSize: unknown): number {
  const cap = maxSnowPlayGroup(house);
  const count = asCount(groupSize);
  if (count === null) return 1;
  const whole = Math.trunc(count);
  if (whole < 1) return 1;
  if (whole > cap) return cap;
  return whole;
}

export function snowPlayStayFacts(house: unknown): readonly SnowPlayStayFact[] {
  return snowPlayHouses(house).map((id) => {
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
  const facts = snowPlayStayFacts(house);
  const clocks = facts.map((fact) => `${HOUSE_NAME[fact.house]} check-in ${fact.checkIn}. Checkout ${fact.checkOut}.`);
  const quiet = facts
    .map((fact) => fact.quietHours)
    .filter((line, index, all) => line.length > 0 && all.indexOf(line) === index);
  return [...clocks, ...quiet].join(' ');
}

export function houseSnowPlayDrying(house: unknown): string {
  return HOUSE_DRYING[resolveSnowPlayHouse(house)];
}

export function houseSnowPlayRules(house: unknown): string {
  const scope = resolveSnowPlayHouse(house);
  return `${houseSnowPlayDrying(scope)} ${publishedStayRhythm(scope)}`;
}

export function snowPlaySeasonHonesty(window: unknown, month?: number): string {
  const picked = resolveSnowPlayWindow(window, month);
  if (picked === 'off_season_planning' || isWarmSnowMonth(month)) return WINDOW_COPY.off_season_planning.detail;
  return '';
}

/**
 * Waterproof layers, mittens, helmets, socks, and boots match the group one-to-one.
 * Swimwear is only for houses with a hot tub or sauna. Lindon has neither, so the
 * soak line stays off and cocoa mugs take its place.
 */
export function snowGearLines(house: unknown, groupSize: unknown): SnowGearLine[] {
  const scope = resolveSnowPlayHouse(house);
  const count = clampSnowPlayGroup(scope, groupSize);
  const lines: SnowGearLine[] = [
    { id: 'layers', label: 'Waterproof layers', count },
    { id: 'mittens', label: 'Mittens', count },
    { id: 'helmets', label: 'Tubing and sledding helmets', count },
    { id: 'socks', label: 'Wool socks', count },
    { id: 'boots', label: 'Winter boots', count },
  ];
  if (scope === 'river') lines.push({ id: 'swimwear', label: 'Swimwear for the hot tub and barrel sauna', count });
  else if (scope === 'ranch') lines.push({ id: 'swimwear', label: 'Swimwear for the pergola hot tub', count });
  else if (scope === 'together') lines.push({ id: 'swimwear', label: 'Swimwear for the hot tub warm-up', count });
  else lines.push({ id: 'cocoa', label: 'Cocoa mugs at the kitchen coffee station', count });
  return lines;
}

export function buildSnowPlayPlan(house: unknown, groupSize: unknown, window: unknown, month?: number): SnowPlayPlan {
  const scope = resolveSnowPlayHouse(house);
  const picked = resolveSnowPlayWindow(window, month);
  const count = clampSnowPlayGroup(scope, groupSize);
  const drying = houseSnowPlayDrying(scope);
  const rhythm = publishedStayRhythm(scope);
  return {
    house: scope,
    window: picked,
    groupSize: count,
    maxGroup: maxSnowPlayGroup(scope),
    gear: snowGearLines(scope, count),
    vehicles: Math.max(1, Math.ceil(count / SEATS_PER_VEHICLE)),
    drying,
    rhythm,
    rules: `${drying} ${rhythm}`,
    safetyNotice: SNOW_PLAY_SAFETY_NOTICE,
    windowDetail: WINDOW_COPY[picked].detail,
  };
}

export function snowPlaySpot(id: string): SnowPlaySpot | undefined {
  return UTAH_SNOW_PLAY_SPOTS.find((spot) => spot.id === id);
}

export function isNearSnowPlaySpot(house: unknown, id: string): boolean {
  return CLOSE_SPOTS[resolveSnowPlayHouse(house)].includes(id);
}

export function orderedSnowPlaySpots(
  house: unknown,
  category: unknown,
  age: unknown,
  window: unknown,
): SnowPlaySpot[] {
  const scope = resolveSnowPlayHouse(house);
  const mode = resolveSnowPlayCategory(category);
  const ageMode = resolveSnowPlayAge(age);
  const season = resolveSnowPlayWindow(window);
  const allowed = AGE_FIT[ageMode];
  const order = SPOT_ORDER[scope];
  const ranked = UTAH_SNOW_PLAY_SPOTS.map((spot, index) => ({ spot, index })).filter(({ spot }) => {
    if (mode !== 'all' && spot.category !== mode) return false;
    if (allowed !== 'all' && !allowed.includes(spot.category)) return false;
    return true;
  });
  ranked.sort((a, b) => {
    if (season === 'off_season_planning') {
      const indoor = Number(a.spot.category === 'indoor_ice_backup') - Number(b.spot.category === 'indoor_ice_backup');
      if (indoor !== 0) return -indoor;
    }
    return nearRank(order, a.spot.id, a.index) - nearRank(order, b.spot.id, b.index);
  });
  return ranked.map(({ spot }) => spot);
}

export function snowPlayStorageKey(house: unknown): string {
  return `${SNOW_PLAY_STORAGE_PREFIX}:${resolveSnowPlayHouse(house)}`;
}

export function defaultSnowPlayState(house: unknown, month?: number): SnowPlayState {
  const scope = resolveSnowPlayHouse(house);
  return {
    v: SNOW_PLAY_STORAGE_VERSION,
    house: scope,
    spotIds: [],
    groupSize: clampSnowPlayGroup(scope, DEFAULT_SNOW_PLAY_GROUP),
    category: 'all',
    age: 'all_ages',
    window: monthToSnowPlayWindow(month),
    note: '',
  };
}

/** Drop any sentence that carries a secret, a phone, a price, a rating, a booking pitch, or the wrong house. */
export function scrubSnowPlayNote(house: unknown, value: unknown, max = SNOW_PLAY_NOTE_LIMIT): string {
  const scope = resolveSnowPlayHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max >= 0 ? max : SNOW_PLAY_NOTE_LIMIT;
  if (limit === 0) return '';
  const source = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  const cleaned = tidy(kept.join(' '));
  if (!/[A-Za-z0-9]/.test(cleaned)) return '';
  return cleaned.slice(0, limit).trim();
}

export function prepareSnowPlayState(input: unknown, month?: number): SnowPlayState {
  const scope = resolveSnowPlayHouse(readField(input, 'house'));
  const base = defaultSnowPlayState(scope, month);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return base;
  const groupField = readField(input, 'groupSize');
  return {
    v: SNOW_PLAY_STORAGE_VERSION,
    house: scope,
    spotIds: normalizeSpotIds(readField(input, 'spotIds')),
    groupSize: clampSnowPlayGroup(scope, groupField === undefined ? base.groupSize : groupField),
    category: resolveSnowPlayCategory(readField(input, 'category')),
    age: resolveSnowPlayAge(readField(input, 'age')),
    window: resolveSnowPlayWindow(readField(input, 'window'), month),
    note: scrubSnowPlayNote(scope, readField(input, 'note')),
  };
}

export function toggleSnowPlaySpot(state: SnowPlayState, id: string): SnowPlayState {
  if (!SPOT_IDS.has(id)) return state;
  const spotIds = state.spotIds.includes(id) ? state.spotIds.filter((item) => item !== id) : [...state.spotIds, id];
  return { ...state, spotIds };
}

export function formatSnowPlaySheet(input?: unknown, month?: number): string {
  const state = prepareSnowPlayState(input, month);
  const plan = buildSnowPlayPlan(state.house, state.groupSize, state.window, month);
  const saved = state.spotIds.flatMap((id) => {
    const spot = snowPlaySpot(id);
    return spot ? [spot] : [];
  });
  const honesty = snowPlaySeasonHonesty(state.window, month);
  const lines = [
    SNOW_PLAY_SHEET_TITLE,
    `House: ${SNOW_PLAY_HOUSE_TITLE[state.house]}`,
    `Stay: ${plan.rhythm}`,
    '',
    'Gear drying and warm-up',
    plan.drying,
    '',
    `Window: ${WINDOW_COPY[state.window].label}`,
    plan.windowDetail,
  ];
  if (honesty && honesty !== plan.windowDetail) lines.push(honesty);
  lines.push(
    '',
    `Group size: ${plan.groupSize}`,
    `Overnight cap: ${plan.maxGroup}`,
    '',
    'Winter layers and gear',
  );
  for (const line of plan.gear) lines.push(`${line.label}: ${line.count}`);
  lines.push(`Cars for winter roads: ${plan.vehicles}`, '', 'Saved spots');
  if (saved.length === 0) lines.push('None saved yet.');
  else {
    for (const spot of saved) {
      lines.push(`- ${spot.name}`, `  ${spot.area}`, `  ${spot.cue}`, `  Map: ${spot.mapsUrl}`);
    }
  }
  lines.push('', SNOW_PLAY_SAFETY_TITLE, SNOW_PLAY_SAFETY_NOTICE, '', 'Group note', state.note || 'None yet.');
  return lines.join('\n');
}

export function loadSnowPlayPlan(
  storage: SnowPlayStorage | null | undefined,
  house: unknown,
  month?: number,
): LoadedSnowPlayPlan {
  const scope = resolveSnowPlayHouse(house);
  const fallback = defaultSnowPlayState(scope, month);
  if (!storage) return { saved: false, state: fallback };
  let raw: string | null;
  try {
    raw = storage.getItem(snowPlayStorageKey(scope));
  } catch {
    return { saved: false, state: fallback };
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > SNOW_PLAY_STORAGE_LIMIT) {
    return { saved: false, state: fallback };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { saved: false, state: fallback };
    const record = parsed as Record<string, unknown>;
    if (record.v !== SNOW_PLAY_STORAGE_VERSION || record.house !== scope) return { saved: false, state: fallback };
    return { saved: true, state: prepareSnowPlayState(record, month) };
  } catch {
    return { saved: false, state: fallback };
  }
}

export function saveSnowPlayPlan(
  storage: SnowPlayStorage | null | undefined,
  input: unknown,
  month?: number,
): SnowPlayState {
  const state = prepareSnowPlayState(input, month);
  if (!storage) return state;
  const payload = JSON.stringify(state);
  if (payload.length > SNOW_PLAY_STORAGE_LIMIT) return state;
  try {
    storage.setItem(snowPlayStorageKey(state.house), payload);
  } catch {
    // The planner still works on screen when storage is blocked.
  }
  return state;
}

export function resetSnowPlayPlan(
  storage: SnowPlayStorage | null | undefined,
  house: unknown,
  month?: number,
): SnowPlayState {
  const scope = resolveSnowPlayHouse(house);
  const next = defaultSnowPlayState(scope, month);
  if (!storage) return next;
  try {
    storage.removeItem(snowPlayStorageKey(scope));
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

function amenityPattern(house: SnowPlayHouseScope): RegExp {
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

function sentenceBlocked(sentence: string, house: SnowPlayHouseScope): boolean {
  return (
    amenityPattern(house).test(sentence) ||
    phonePattern().test(sentence) ||
    pricePattern().test(sentence) ||
    bookingPattern().test(sentence) ||
    secretPattern().test(sentence) ||
    clockPattern().test(sentence) ||
    datePattern().test(sentence) ||
    ratingPattern().test(sentence)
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
