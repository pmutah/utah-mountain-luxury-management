/**
 * Utah mountain OHV, side-by-side, winter snowmobile, and Tread Lightly planner.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. A paired stay is the
 * River House plus the Ranch House. The Lindon House is never added to that
 * cap. Check-in and checkout are the published `houseStay` clocks. Quiet hours
 * are the published `quietHoursSentence` (house rules keep the clock; house-stay
 * does not export one). HouseId is the same stay id those modules use.
 *
 * Corridor links are Google Maps searches. Published copy does not invent a
 * permit amount, a rental price, a phone number, a street address, a shop hour,
 * a rating, or a booking pitch. Pure functions never touch the DOM. Plans
 * persist under `uml-utah-ohv-backcountry-v1:<house>`.
 */

import { quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export type { HouseId };

export const OHV_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type OhvHouseScope = HouseId | 'together';

export const OHV_WINDOWS = ['summer_high_country', 'spring_fall_desert', 'winter_snowmobile_only'] as const;
export type OhvWindow = (typeof OHV_WINDOWS)[number];

export const OHV_MODES = ['guided_utv_rental', 'bring_own_ohv', 'winter_snowmobile', 'scenic_4x4_passenger'] as const;
export type OhvMode = (typeof OHV_MODES)[number];

export const OHV_CORRIDOR_IDS = [
  'wasatch-midway',
  'american-fork-canyon',
  'daniels-strawberry',
  'five-mile-pass',
] as const;
export type OhvCorridorId = (typeof OHV_CORRIDOR_IDS)[number];

export const OHV_CHECK_IDS = [
  'education',
  'registration',
  'spark_arrester',
  'mvum',
  'neighborhood',
  'avalanche',
] as const;
export type OhvCheckId = (typeof OHV_CHECK_IDS)[number];
export type OhvChecklist = Record<OhvCheckId, boolean>;

export const OHV_STORAGE_PREFIX = 'uml-utah-ohv-backcountry-v1';
export const OHV_STORAGE_VERSION = 1;
export const OHV_STORAGE_LIMIT = 20000;
export const OHV_NOTE_LIMIT = 800;
export const DEFAULT_OHV_RIDERS = 4;
const SEATS_PER_TOW = 4;

export const OHV_SHEET_TITLE = 'OHV & Backcountry Trail Sheet';
export const OHV_GUIDE_KICKER = 'OHV and backcountry';
export const OHV_GUIDE_HEADING = 'Utah mountain OHV, side-by-side, and winter snowmobile trails';
export const OHV_GUIDE_DECK =
  'A safety-first plan for the Wasatch Back, American Fork Canyon, Strawberry Reservoir, and Five Mile Pass. Match the season, the machine, and the house rules before you roll.';
export const OHV_COPY_LABEL = 'Copy OHV & Backcountry Trail Sheet';
export const OHV_RESET_LABEL = 'Reset this house';

/** Omitted or out-of-range months fall back to the summer high-country window. */
export const OHV_WINDOW_FALLBACK: OhvWindow = 'summer_high_country';

export const OHV_EDUCATION_TITLE = 'Utah OHV Education Certificate';
export const OHV_EDUCATION_NOTICE =
  'Utah law requires OHV operators, including out-of-state visitors, to carry proof of completing the Utah Division of Outdoor Recreation OHV Education Course. Youth supervision and helmet rules apply. Verify current registration, non-resident permit rules, and trailhead fees directly with the Utah Division of Outdoor Recreation at recreation.utah.gov before riding.';
export const OHV_EDUCATION_URL = 'https://recreation.utah.gov';

export const OHV_TREAD_TITLE = 'Tread Lightly and Fire and Avalanche Safety';
export const OHV_TREAD_NOTICE =
  'Tread Lightly. Stay strictly on designated U.S. Forest Service Motor Vehicle Use Map (MVUM) routes and state-park trails. Obey summer spark-arrester and fire restrictions. Never ride on residential neighborhood streets or on US-189. Check the Utah Avalanche Center at utahavalanchecenter.org before winter snowmobiling in the Daniels Summit, Strawberry, or Mirror Lake backcountry.';
export const OHV_AVALANCHE_URL = 'https://utahavalanchecenter.org';

export const OHV_NOTICES = [OHV_EDUCATION_NOTICE, OHV_TREAD_NOTICE] as const;

export const OHV_HOUSE_LABEL: Record<OhvHouseScope, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River House + Ranch House',
};

export const OHV_HOUSE_TITLE: Record<OhvHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Lindon foothills Ranch House',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Ranch House',
};

export const WINDOW_COPY: Record<OhvWindow, { label: string; detail: string }> = {
  summer_high_country: {
    label: 'Summer high country',
    detail:
      'June through September is the summer high-country window for designated OHV and four-wheel-drive routes. Confirm the pass is open on the Motor Vehicle Use Map before you leave. Wasatch Mountain State Park and Daniels Summit guided routes are in season when the road is clear.',
  },
  spring_fall_desert: {
    label: 'Spring and autumn desert',
    detail:
      'April, May, October, and November are the spring and autumn desert window. Alpine passes are often still snow-closed, including American Fork Canyon, Tibble Fork, Mineral Basin, and Forest Lake through late spring and again when snow returns. Five Mile Pass, west of Utah Lake near Cedar Fort, is the open-desert OHV and side-by-side alternative. Daniels Summit and Mirror Lake wheeled routes are not a shoulder-season plan.',
  },
  winter_snowmobile_only: {
    label: 'Winter snowmobile only',
    detail:
      'December through March is winter snowmobile only. High passes are snow-closed, including American Fork Canyon, Tibble Fork, Mineral Basin, Forest Lake, and the Mirror Lake alpine road. Do not plan a summer dirt or four-wheel-drive ride on those passes. Snowmobile travel stays on designated routes at Daniels Summit and Strawberry, and only after you check the Utah Avalanche Center.',
  },
};

export const MODE_COPY: Record<OhvMode, { label: string; detail: string }> = {
  guided_utv_rental: {
    label: 'Guided UTV rental',
    detail:
      'A guided UTV day with an outfitter you arrange yourself. Meet at the trailhead. This stay does not sell rides or rent machines.',
  },
  bring_own_ohv: {
    label: 'Bring your own OHV',
    detail:
      'Trailer your own registered machine. Never ride an unlicensed OHV on a neighborhood street or on US-189. Unload at a designated trailhead.',
  },
  winter_snowmobile: {
    label: 'Winter snowmobile',
    detail:
      'Winter travel is on designated snowmobile routes only. Check grooming and the Utah Avalanche Center before a Daniels Summit, Strawberry, or Mirror Lake ride.',
  },
  scenic_4x4_passenger: {
    label: 'Scenic four-wheel-drive',
    detail:
      'A passenger day on designated four-wheel-drive routes. Stay on the Motor Vehicle Use Map. High roads are a summer plan.',
  },
};

export const OHV_CHECK_LABEL: Record<OhvCheckId, string> = {
  education: 'OHV Education Certificate is with the group',
  registration: 'Registration and non-resident permit rules verified',
  spark_arrester: 'Spark arresters and fire restrictions checked',
  mvum: 'Route is on the Motor Vehicle Use Map or a state-park trail',
  neighborhood: 'No riding on neighborhood streets or US-189',
  avalanche: 'Utah Avalanche Center checked before any snowmobile plan',
};

const HOUSE_STAGING: Record<OhvHouseScope, string> = {
  river:
    'Provo Canyon River House. Never ride an unlicensed OHV on US-189 or on Vivian Park residential lanes. Meet guided outfitters at the trailhead or trailer the machine responsibly. Rinse and stow dusty helmets, goggles, and boots in the heated game garage. Recover after dusty miles in the hot tub and the barrel sauna. Honor canyon quiet hours.',
  ranch:
    'Lindon foothills Ranch House. Confirm trailer parking clearance before arrival. Never ride an unlicensed OHV on Lindon neighborhood streets. Air dusty riding packs in the fenced yard. Soak in the pergola hot tub, or unwind in the detached casita and the brick fireplace room.',
  lindon:
    'Lindon House. Quick freeway and west-valley access toward Five Mile Pass or American Fork Canyon. Never ride an unlicensed OHV on residential streets. Shake off trail dust on the covered porch and in the fenced yard. Warm up by the stone fireplace and the kitchen coffee station.',
  together:
    'This stay pairs the Provo Canyon River House with the Ranch House. The Lindon House is not part of this stay. At the River House, never ride an unlicensed OHV on US-189 or on Vivian Park residential lanes. Meet guided outfitters at the trailhead or trailer the machine responsibly. Rinse and stow dusty helmets, goggles, and boots in the heated game garage. Recover after dusty miles in the hot tub and the barrel sauna. Honor canyon quiet hours. At the Ranch House, confirm trailer parking clearance before arrival and never ride an unlicensed OHV on neighborhood streets. Air dusty riding packs in the fenced yard, soak in the pergola hot tub, or unwind in the detached casita and the brick fireplace room.',
};

const WRONG_AMENITY: Record<OhvHouseScope, readonly string[]> = {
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
    'pool table',
    'arcade cabinet',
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
  ],
  together: [
    'lindon house',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'pool table',
    'arcade cabinet',
    'arcade',
    'game room',
  ],
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export type OhvCorridorUse = {
  mode: OhvMode;
  windows: readonly OhvWindow[];
};

export type OhvCorridor = {
  id: OhvCorridorId;
  name: string;
  area: string;
  summary: string;
  mapsQuery: string;
  mapsUrl: string;
  uses: readonly OhvCorridorUse[];
};

type CorridorSeed = Omit<OhvCorridor, 'mapsUrl'>;

const CORRIDOR_SEEDS: readonly CorridorSeed[] = [
  {
    id: 'wasatch-midway',
    name: 'Wasatch Mountain State Park and Midway Trailheads',
    area: 'Midway',
    summary:
      'Guided UTV rides and designated backcountry routes at Wasatch Mountain State Park and the Midway trailheads. Summer is the dirt window. Winter access is for snowmobiles on designated routes. Confirm the season and stay on the signed trail.',
    mapsQuery: 'Wasatch Mountain State Park Midway Utah trailhead',
    uses: [
      { mode: 'guided_utv_rental', windows: ['summer_high_country'] },
      { mode: 'bring_own_ohv', windows: ['summer_high_country'] },
      { mode: 'scenic_4x4_passenger', windows: ['summer_high_country'] },
      { mode: 'winter_snowmobile', windows: ['winter_snowmobile_only'] },
    ],
  },
  {
    id: 'american-fork-canyon',
    name: 'American Fork Canyon: Tibble Fork, Mineral Basin, and Forest Lake',
    area: 'American Fork Canyon',
    summary:
      'High-mountain summer-only dirt, four-wheel-drive, and OHV trails through American Fork Canyon, including Tibble Fork, Mineral Basin, and Forest Lake. This is a Uinta-Wasatch-Cache fee corridor. Treat winter through late spring as closed to wheeled traffic and confirm the Motor Vehicle Use Map before a summer ride.',
    mapsQuery: 'American Fork Canyon Tibble Fork Mineral Basin Utah',
    uses: [
      { mode: 'bring_own_ohv', windows: ['summer_high_country'] },
      { mode: 'scenic_4x4_passenger', windows: ['summer_high_country'] },
    ],
  },
  {
    id: 'daniels-strawberry',
    name: 'Daniels Summit and Strawberry Reservoir Backcountry',
    area: 'Daniels Summit',
    summary:
      'Summer high-country UTV trails and a winter groomed snowmobile network around Daniels Summit and Strawberry Reservoir. Verify avalanche conditions and trail grooming with the Utah Avalanche Center before any winter ride. Mirror Lake alpine routes are a summer wheeled corridor.',
    mapsQuery: 'Daniels Summit Strawberry Reservoir Utah',
    uses: [
      { mode: 'guided_utv_rental', windows: ['summer_high_country'] },
      { mode: 'bring_own_ohv', windows: ['summer_high_country'] },
      { mode: 'scenic_4x4_passenger', windows: ['summer_high_country'] },
      { mode: 'winter_snowmobile', windows: ['winter_snowmobile_only'] },
    ],
  },
  {
    id: 'five-mile-pass',
    name: 'Five Mile Pass Recreation Area',
    area: 'Cedar Fort',
    summary:
      'Open desert OHV and side-by-side riding at Five Mile Pass, west of Utah Lake near Cedar Fort. This is the prime spring and autumn alternative when alpine passes are not ready for wheeled traffic. Stay on designated routes.',
    mapsQuery: 'Five Mile Pass Recreation Area Cedar Fort Utah',
    uses: [
      { mode: 'bring_own_ohv', windows: ['spring_fall_desert', 'summer_high_country', 'winter_snowmobile_only'] },
      { mode: 'scenic_4x4_passenger', windows: ['spring_fall_desert', 'winter_snowmobile_only'] },
    ],
  },
];

export function ohvMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;
}

export const OHV_CORRIDORS: readonly OhvCorridor[] = CORRIDOR_SEEDS.map((seed) => ({
  ...seed,
  mapsUrl: ohvMapsSearchUrl(seed.mapsQuery),
}));

const CORRIDOR_IDS = new Set<string>(OHV_CORRIDORS.map((corridor) => corridor.id));

const CORRIDOR_ORDER: Record<OhvHouseScope, readonly OhvCorridorId[]> = {
  river: ['wasatch-midway', 'daniels-strawberry', 'american-fork-canyon', 'five-mile-pass'],
  ranch: ['american-fork-canyon', 'five-mile-pass', 'wasatch-midway', 'daniels-strawberry'],
  lindon: ['five-mile-pass', 'american-fork-canyon', 'wasatch-midway', 'daniels-strawberry'],
  together: ['wasatch-midway', 'american-fork-canyon', 'daniels-strawberry', 'five-mile-pass'],
};

const CLOSE_CORRIDORS: Record<OhvHouseScope, readonly OhvCorridorId[]> = {
  river: ['wasatch-midway', 'daniels-strawberry'],
  ranch: ['american-fork-canyon', 'five-mile-pass'],
  lindon: ['five-mile-pass', 'american-fork-canyon'],
  together: ['wasatch-midway', 'daniels-strawberry', 'american-fork-canyon', 'five-mile-pass'],
};

export type OhvState = {
  v: number;
  house: OhvHouseScope;
  corridorIds: string[];
  riders: number;
  mode: OhvMode;
  window: OhvWindow;
  checks: OhvChecklist;
  note: string;
};

export type OhvGearLine = {
  id: string;
  label: string;
  count: number;
};

export type OhvStayFact = {
  house: HouseId;
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type OhvPlan = {
  house: OhvHouseScope;
  window: OhvWindow;
  mode: OhvMode;
  riders: number;
  maxRiders: number;
  gear: readonly OhvGearLine[];
  towVehicles: number;
  staging: string;
  rhythm: string;
  rules: string;
  windowDetail: string;
  modeDetail: string;
};

export type OhvStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type LoadedOhvPlan = {
  saved: boolean;
  state: OhvState;
};

export function resolveOhvHouse(value: unknown): OhvHouseScope {
  if (typeof value === 'string' && (OHV_HOUSES as readonly string[]).includes(value)) return value as OhvHouseScope;
  return 'together';
}

export function ohvHouses(house: unknown): readonly HouseId[] {
  const scope = resolveOhvHouse(house);
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

function classifyMonth(month: unknown): OhvWindow | null {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return null;
  if (month === 12 || month <= 3) return 'winter_snowmobile_only';
  if (month <= 5 || month >= 10) return 'spring_fall_desert';
  return 'summer_high_country';
}

export function monthToOhvWindow(month?: number): OhvWindow {
  return classifyMonth(month) ?? OHV_WINDOW_FALLBACK;
}

export function resolveOhvWindow(value: unknown, month?: number): OhvWindow {
  if (typeof value === 'string' && (OHV_WINDOWS as readonly string[]).includes(value)) return value as OhvWindow;
  return monthToOhvWindow(month);
}

export function defaultOhvMode(month?: number): OhvMode {
  const season = monthToOhvWindow(month);
  if (season === 'winter_snowmobile_only') return 'winter_snowmobile';
  if (season === 'spring_fall_desert') return 'bring_own_ohv';
  return 'guided_utv_rental';
}

export function resolveOhvMode(value: unknown, month?: number): OhvMode {
  if (typeof value === 'string' && (OHV_MODES as readonly string[]).includes(value)) return value as OhvMode;
  return defaultOhvMode(month);
}

export function maxOhvRiders(house: unknown): number {
  const scope = resolveOhvHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampOhvRiders(house: unknown, riders: unknown): number {
  const cap = maxOhvRiders(house);
  const count = asCount(riders);
  if (count === null) return 1;
  const whole = Math.trunc(count);
  if (whole < 1) return 1;
  if (whole > cap) return cap;
  return whole;
}

export function ohvStayFacts(house: unknown): readonly OhvStayFact[] {
  return ohvHouses(house).map((id) => {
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
  const facts = ohvStayFacts(house);
  const clocks = facts.map((fact) => `${HOUSE_NAME[fact.house]} check-in ${fact.checkIn}. Checkout ${fact.checkOut}.`);
  const quiet = facts
    .map((fact) => fact.quietHours)
    .filter((line, index, all) => line.length > 0 && all.indexOf(line) === index);
  return [...clocks, ...quiet].join(' ');
}

export function houseOhvStaging(house: unknown): string {
  return HOUSE_STAGING[resolveOhvHouse(house)];
}

export function houseOhvRules(house: unknown): string {
  const scope = resolveOhvHouse(house);
  return `${houseOhvStaging(scope)} ${publishedStayRhythm(scope)}`;
}

/**
 * High-pass honesty follows the calendar when the month is a closure month.
 * A winter or shoulder window still tells the truth when the month is missing
 * or sits in summer. Summer on a summer month stays quiet.
 */
export function ohvHighPassHonesty(window: unknown, month?: number): string {
  const picked = resolveOhvWindow(window, month);
  const bucket = classifyMonth(month);
  const effective = bucket === 'winter_snowmobile_only' || bucket === 'spring_fall_desert' ? bucket : picked;
  if (effective === 'summer_high_country') return '';
  return WINDOW_COPY[effective].detail;
}

export function ohvEmptyCorridorNote(mode: unknown, window: unknown): string {
  const ride = resolveOhvMode(mode);
  const season = resolveOhvWindow(window);
  if (ride === 'winter_snowmobile' && season !== 'winter_snowmobile_only') {
    return 'Groomed snowmobile routes are a winter plan. This season is for wheeled trails on designated routes, or for waiting until snowmobile season.';
  }
  if (season === 'winter_snowmobile_only' && ride !== 'winter_snowmobile') {
    return 'Winter is snowmobile season on designated routes. Wheeled high-country trails are snow-closed. Five Mile Pass stays the desert option when you bring your own machine or ride as a passenger.';
  }
  if (ride === 'guided_utv_rental' && season !== 'summer_high_country') {
    return 'Guided UTV trailheads in this guide are a summer high-country plan. Alpine passes are often snow-closed outside that window. A desert day at Five Mile Pass means bringing your own machine.';
  }
  return 'No designated corridor matches this season and mode. Stay on the Motor Vehicle Use Map when you do ride.';
}

/**
 * Helmets, goggles, gloves, boots, dust gaiters, and cold layers match the
 * rider count. Swimwear is only for houses with a hot tub or sauna. Lindon
 * has neither, so the soak line stays off and coffee mugs take its place.
 */
export function ohvGearLines(house: unknown, riders: unknown, mode?: unknown): OhvGearLine[] {
  const scope = resolveOhvHouse(house);
  const count = clampOhvRiders(scope, riders);
  const ride = resolveOhvMode(mode);
  const lines: OhvGearLine[] = [
    { id: 'helmets', label: ride === 'winter_snowmobile' ? 'Snowmobile helmets' : 'OHV helmets', count },
    { id: 'goggles', label: 'Goggles', count },
    { id: 'gloves', label: 'Gloves', count },
    { id: 'boots', label: 'Riding boots', count },
    { id: 'dust', label: 'Dust neck gaiters', count },
    { id: 'cold', label: 'Insulated cold layers', count },
  ];
  if (scope === 'river') lines.push({ id: 'swimwear', label: 'Swimwear for the hot tub and barrel sauna', count });
  else if (scope === 'ranch') lines.push({ id: 'swimwear', label: 'Swimwear for the pergola hot tub', count });
  else if (scope === 'together') lines.push({ id: 'swimwear', label: 'Swimwear for the hot tub warm-up', count });
  else lines.push({ id: 'coffee', label: 'Coffee mugs at the kitchen coffee station', count });
  return lines;
}

export function buildOhvPlan(
  house: unknown,
  riders: unknown,
  window: unknown,
  mode: unknown,
  month?: number,
): OhvPlan {
  const scope = resolveOhvHouse(house);
  const picked = resolveOhvWindow(window, month);
  const ride = resolveOhvMode(mode, month);
  const count = clampOhvRiders(scope, riders);
  const staging = houseOhvStaging(scope);
  const rhythm = publishedStayRhythm(scope);
  return {
    house: scope,
    window: picked,
    mode: ride,
    riders: count,
    maxRiders: maxOhvRiders(scope),
    gear: ohvGearLines(scope, count, ride),
    towVehicles: Math.max(1, Math.ceil(count / SEATS_PER_TOW)),
    staging,
    rhythm,
    rules: `${staging} ${rhythm}`,
    windowDetail: WINDOW_COPY[picked].detail,
    modeDetail: MODE_COPY[ride].detail,
  };
}

export function ohvCorridor(id: string): OhvCorridor | undefined {
  return OHV_CORRIDORS.find((corridor) => corridor.id === id);
}

export function isNearOhvCorridor(house: unknown, id: string): boolean {
  return (CLOSE_CORRIDORS[resolveOhvHouse(house)] as readonly string[]).includes(id);
}

export function orderedOhvCorridors(house: unknown, mode: unknown, window: unknown): OhvCorridor[] {
  const scope = resolveOhvHouse(house);
  const ride = resolveOhvMode(mode);
  const season = resolveOhvWindow(window);
  const order = CORRIDOR_ORDER[scope];
  return OHV_CORRIDORS.filter((corridor) => corridorFits(corridor, ride, season)).sort(
    (left, right) => orderRank(order, left.id) - orderRank(order, right.id),
  );
}

export function ohvStorageKey(house: unknown): string {
  return `${OHV_STORAGE_PREFIX}:${resolveOhvHouse(house)}`;
}

export function defaultOhvChecks(): OhvChecklist {
  return {
    education: false,
    registration: false,
    spark_arrester: false,
    mvum: false,
    neighborhood: false,
    avalanche: false,
  };
}

export function defaultOhvState(house: unknown, month?: number): OhvState {
  const scope = resolveOhvHouse(house);
  return {
    v: OHV_STORAGE_VERSION,
    house: scope,
    corridorIds: [],
    riders: clampOhvRiders(scope, DEFAULT_OHV_RIDERS),
    mode: defaultOhvMode(month),
    window: monthToOhvWindow(month),
    checks: defaultOhvChecks(),
    note: '',
  };
}

/** Drop any sentence that carries a secret, a phone, a price, a rating, a booking pitch, or the wrong house. */
export function scrubOhvNote(house: unknown, value: unknown, max = OHV_NOTE_LIMIT): string {
  const scope = resolveOhvHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max >= 0 ? max : OHV_NOTE_LIMIT;
  if (limit === 0) return '';
  const source = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  const cleaned = tidy(kept.join(' '));
  if (!/[A-Za-z0-9]/.test(cleaned)) return '';
  return cleaned.slice(0, limit).trim();
}

export function prepareOhvState(input: unknown, month?: number): OhvState {
  const scope = resolveOhvHouse(readField(input, 'house'));
  const base = defaultOhvState(scope, month);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return base;
  const ridersField = readField(input, 'riders');
  return {
    v: OHV_STORAGE_VERSION,
    house: scope,
    corridorIds: normalizeCorridorIds(readField(input, 'corridorIds')),
    riders: clampOhvRiders(scope, ridersField === undefined ? base.riders : ridersField),
    mode: resolveOhvMode(readField(input, 'mode'), month),
    window: resolveOhvWindow(readField(input, 'window'), month),
    checks: normalizeChecks(readField(input, 'checks')),
    note: scrubOhvNote(scope, readField(input, 'note')),
  };
}

export function toggleOhvCorridor(state: OhvState, id: string): OhvState {
  if (!CORRIDOR_IDS.has(id)) return state;
  const corridorIds = state.corridorIds.includes(id)
    ? state.corridorIds.filter((item) => item !== id)
    : [...state.corridorIds, id];
  return { ...state, corridorIds };
}

export function toggleOhvCheck(state: OhvState, id: string): OhvState {
  if (!isCheckId(id)) return state;
  return { ...state, checks: { ...state.checks, [id]: !state.checks[id] } };
}

export function formatOhvSheet(input?: unknown, month?: number): string {
  const state = prepareOhvState(input, month);
  const plan = buildOhvPlan(state.house, state.riders, state.window, state.mode, month);
  const saved = state.corridorIds.flatMap((id) => {
    const corridor = ohvCorridor(id);
    return corridor ? [corridor] : [];
  });
  const honesty = ohvHighPassHonesty(state.window, month);
  const lines = [
    OHV_SHEET_TITLE,
    `House: ${OHV_HOUSE_TITLE[state.house]}`,
    `Stay: ${plan.rhythm}`,
    '',
    'Staging, trailer, and neighborhood',
    plan.staging,
    '',
    `Window: ${WINDOW_COPY[state.window].label}`,
    plan.windowDetail,
  ];
  if (honesty && honesty !== plan.windowDetail) lines.push(honesty);
  lines.push(
    '',
    `Experience: ${MODE_COPY[state.mode].label}`,
    plan.modeDetail,
    '',
    `Riders: ${plan.riders}`,
    `Overnight cap: ${plan.maxRiders}`,
    '',
    'Safety and dust or cold gear',
  );
  for (const line of plan.gear) lines.push(`${line.label}: ${line.count}`);
  lines.push(`Tow vehicles: ${plan.towVehicles}`, '', 'Safety checks');
  for (const id of OHV_CHECK_IDS) {
    lines.push(`${OHV_CHECK_LABEL[id]}: ${state.checks[id] ? 'yes' : 'not yet'}`);
  }
  lines.push('', 'Saved corridors');
  if (saved.length === 0) lines.push('None saved yet.');
  else {
    for (const corridor of saved) {
      lines.push(`- ${corridor.name}`, `  ${corridor.area}`, `  ${corridor.summary}`, `  Map: ${corridor.mapsUrl}`);
    }
  }
  lines.push(
    '',
    OHV_EDUCATION_TITLE,
    OHV_EDUCATION_NOTICE,
    '',
    OHV_TREAD_TITLE,
    OHV_TREAD_NOTICE,
    '',
    'Rider note',
    state.note || 'None yet.',
  );
  return lines.join('\n');
}

export function loadOhvPlan(
  storage: OhvStorage | null | undefined,
  house: unknown,
  month?: number,
): LoadedOhvPlan {
  const scope = resolveOhvHouse(house);
  const fallback = defaultOhvState(scope, month);
  if (!storage) return { saved: false, state: fallback };
  let raw: string | null;
  try {
    raw = storage.getItem(ohvStorageKey(scope));
  } catch {
    return { saved: false, state: fallback };
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > OHV_STORAGE_LIMIT) {
    return { saved: false, state: fallback };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { saved: false, state: fallback };
    const record = parsed as Record<string, unknown>;
    if (record.v !== OHV_STORAGE_VERSION || record.house !== scope) return { saved: false, state: fallback };
    return { saved: true, state: prepareOhvState(record, month) };
  } catch {
    return { saved: false, state: fallback };
  }
}

export function saveOhvPlan(storage: OhvStorage | null | undefined, input: unknown, month?: number): OhvState {
  const state = prepareOhvState(input, month);
  if (!storage) return state;
  const payload = JSON.stringify(state);
  if (payload.length > OHV_STORAGE_LIMIT) return state;
  try {
    storage.setItem(ohvStorageKey(state.house), payload);
  } catch {
    // The planner still works on screen when storage is blocked.
  }
  return state;
}

export function resetOhvPlan(storage: OhvStorage | null | undefined, house: unknown, month?: number): OhvState {
  const scope = resolveOhvHouse(house);
  const next = defaultOhvState(scope, month);
  if (!storage) return next;
  try {
    storage.removeItem(ohvStorageKey(scope));
  } catch {
    // The screen still returns to a clean plan for this house.
  }
  return next;
}

function corridorFits(corridor: OhvCorridor, mode: OhvMode, window: OhvWindow): boolean {
  return corridor.uses.some((use) => use.mode === mode && use.windows.includes(window));
}

function orderRank(order: readonly string[], id: string): number {
  const found = order.indexOf(id);
  return found === -1 ? order.length : found;
}

function readField(input: unknown, key: string): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  return (input as Record<string, unknown>)[key];
}

function normalizeCorridorIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !CORRIDOR_IDS.has(item) || ids.includes(item)) continue;
    ids.push(item);
  }
  return ids;
}

function normalizeChecks(value: unknown): OhvChecklist {
  const checks = defaultOhvChecks();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return checks;
  const record = value as Record<string, unknown>;
  for (const id of OHV_CHECK_IDS) checks[id] = record[id] === true;
  return checks;
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

function isCheckId(value: string): value is OhvCheckId {
  return (OHV_CHECK_IDS as readonly string[]).includes(value);
}

function escapeRegExp(phrase: string): string {
  return phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function amenityPattern(house: OhvHouseScope): RegExp {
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
  return /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d/i;
}

function sentenceBlocked(sentence: string, house: OhvHouseScope): boolean {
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
