/**
 * Utah geothermal crater and natural hot-springs outing planner.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. A paired stay is the
 * River House plus the Ranch House. The Lindon House is never added to that
 * cap. Check-in and checkout are the published `houseStay` clocks. Quiet hours
 * are the published `quietHoursSentence` (house rules keep the clock; house-stay
 * does not export one). HouseId is the same stay id those modules use.
 *
 * Spring links are Google Maps searches. Published copy does not invent a
 * ticket price, a water temperature, a phone number, a street address, a
 * venue hour, a rating, or a booking pitch. Pure functions never touch the
 * DOM. Plans persist under `uml-utah-thermal-springs-v1:<house>`.
 */

import { quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export type { HouseId };

export const THERMAL_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type ThermalHouseScope = HouseId | 'together';

export const THERMAL_WINDOWS = [
  'winter_steam_and_gates',
  'spring_runoff_mud_watch',
  'summer_early_morning_soak',
  'autumn_crisp_canyon_soak',
] as const;
export type ThermalWindow = (typeof THERMAL_WINDOWS)[number];

export const THERMAL_STYLES = ['geothermal_crater', 'hiked_natural_spring', 'mineral_resort_pool'] as const;
export type ThermalStyle = (typeof THERMAL_STYLES)[number];

export const THERMAL_SPRING_IDS = [
  'homestead-crater',
  'fifth-water',
  'saratoga-seep',
  'crystal-hot-springs',
  'mystic-hot-springs',
] as const;
export type ThermalSpringId = (typeof THERMAL_SPRING_IDS)[number];

export const THERMAL_PACK_IDS = ['water', 'layers', 'water_shoes', 'swimwear', 'towels', 'boots', 'pack_out'] as const;
export type ThermalPackId = (typeof THERMAL_PACK_IDS)[number];
export type ThermalPacks = Record<ThermalPackId, boolean>;

export const THERMAL_STORAGE_PREFIX = 'uml-utah-thermal-springs-v1';
export const THERMAL_STORAGE_VERSION = 1;
export const THERMAL_STORAGE_LIMIT = 20000;
export const THERMAL_NOTE_LIMIT = 800;
export const DEFAULT_THERMAL_GROUP = 4;

export const THERMAL_SHEET_TITLE = 'Thermal Springs & Geothermal Day Sheet';
export const THERMAL_GUIDE_KICKER = 'Geothermal and hot springs';
export const THERMAL_GUIDE_HEADING = 'Utah mountain hot springs, geothermal craters, and natural thermal soaks';
export const THERMAL_GUIDE_DECK =
  'A safety-first plan for Homestead Crater, Fifth Water, and the mineral springs worth the drive from your stay. Match the season, the hike, and the house before you soak.';
export const THERMAL_COPY_LABEL = 'Copy Thermal Springs & Geothermal Day Sheet';
export const THERMAL_RESET_LABEL = 'Reset this house';
export const THERMAL_EASY_LABEL = 'Easy access, no hike';

/** Omitted or out-of-range months fall back to the summer early-morning soak. */
export const THERMAL_WINDOW_FALLBACK: ThermalWindow = 'summer_early_morning_soak';

export const THERMAL_SAFETY_TITLE = 'Thermal Water and Backcountry Safety';
export const THERMAL_SAFETY_NOTICE =
  'Never submerge your head in undeveloped natural hot springs because of thermophilic water risk. Test water temperature carefully before stepping in. Hydrate frequently at mountain elevation. Pack out all trash and gear. Never bring glass to natural springs. Verify USFS Diamond Fork road-gate and trail conditions before hiking Fifth Water. Check advance reservation policies for Homestead Crater and commercial mineral springs.';

export const FIFTH_WATER_GATE_NOTICE =
  'A seasonal winter and spring road gate on Diamond Fork Road adds hiking mileage to Fifth Water. The trail can be icy or muddy. Check USFS status before departing.';

export const THERMAL_HOUSE_LABEL: Record<ThermalHouseScope, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River House + Ranch House',
};

export const THERMAL_HOUSE_TITLE: Record<ThermalHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Lindon foothills Ranch House',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Ranch House',
};

export const WINDOW_COPY: Record<ThermalWindow, { label: string; detail: string }> = {
  winter_steam_and_gates: {
    label: 'Winter steam and gates',
    detail: `December through March is the winter steam and gates window. A reserved geothermal crater is the straightforward soak. ${FIFTH_WATER_GATE_NOTICE} Do not treat the upper Diamond Fork trailhead as a short stroll in this season.`,
  },
  spring_runoff_mud_watch: {
    label: 'Spring runoff and mud',
    detail: `April and May are the spring runoff and mud watch. Soft trails and high water are the norm. ${FIFTH_WATER_GATE_NOTICE}`,
  },
  summer_early_morning_soak: {
    label: 'Summer early morning',
    detail:
      'June through August is the summer early-morning soak. Start before the canyon day heats up, and carry water. Fifth Water is still a hike, so confirm USFS trail conditions before you leave. The Diamond Fork road gate is a winter and spring concern, not the summer plan.',
  },
  autumn_crisp_canyon_soak: {
    label: 'Autumn crisp canyon',
    detail:
      'September through November is the crisp canyon soak. Bring layers for the morning steam and the drive back. Confirm USFS trail conditions before a Fifth Water hike, and keep Homestead Crater and commercial mineral-spring reservations current.',
  },
};

export const STYLE_COPY: Record<ThermalStyle, { label: string; detail: string }> = {
  geothermal_crater: {
    label: 'Geothermal crater',
    detail:
      'A developed geothermal dome you reach by car. Homestead Crater in Midway is the crater in this guide. An advance operator reservation is strongly recommended.',
  },
  hiked_natural_spring: {
    label: 'Hiked natural spring',
    detail:
      'Undeveloped or trail-access mineral water. Fifth Water is a canyon hike. The Saratoga seep is a muddy shoreline with no facilities. Never submerge your head, and never bring glass.',
  },
  mineral_resort_pool: {
    label: 'Mineral resort pool',
    detail:
      'Commercial mineral pools. Crystal Hot Springs is a northern day trip. Mystic Hot Springs is a southern day or overnight add-on and requires an advance reservation. Verify live operator capacity before you go.',
  },
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const HOUSE_STAGING: Record<ThermalHouseScope, string> = {
  river:
    'Provo Canyon River House. Just up US-189 is Midway and Homestead Crater. Hang wet towels and dry trail boots in the heated game garage, or stay in for the private hot tub and barrel sauna within published canyon quiet hours.',
  ranch:
    'Lindon foothills Ranch House. Fast access south toward Spanish Fork and Diamond Fork Canyon, or up Provo Canyon to Midway. Unwind at the pergola hot tub, the brick fireplace, the fenced yard, or the detached casita.',
  lindon:
    'Lindon House. Easy valley staging for a Midway drive or a Diamond Fork drive. Warm up afterward on the covered porch or beside the stone fireplace with hot drinks from the kitchen and coffee station.',
  together:
    'This stay pairs the Provo Canyon River House with the Ranch House. The Lindon House is not part of this stay. At the River House, just up US-189 is Midway and Homestead Crater. Hang wet towels and dry trail boots in the heated game garage, or stay in for the private hot tub and barrel sauna within published canyon quiet hours. At the Ranch House in the Lindon foothills, fast access runs south toward Spanish Fork and Diamond Fork Canyon, or up Provo Canyon to Midway. Unwind at the pergola hot tub, the brick fireplace, the fenced yard, or the detached casita.',
};

const PACK_LABEL: Record<ThermalHouseScope, Record<ThermalPackId, string>> = {
  river: {
    water: 'Water bottles for the canyon and the soak',
    layers: 'Layers for the crater steam and the canyon air',
    water_shoes: 'Water shoes for mineral pools',
    swimwear: 'Swimwear for the private hot tub, the barrel sauna, and off-site soaks',
    towels: 'Wet towels to hang in the heated game garage',
    boots: 'Trail boots to dry in the heated game garage',
    pack_out: 'A bag to pack out trash and every piece of gear',
  },
  ranch: {
    water: 'Water bottles for Diamond Fork or the Midway drive',
    layers: 'Layers for the drive and the brick fireplace afterward',
    water_shoes: 'Water shoes for mineral pools',
    swimwear: 'Swimwear for the pergola hot tub and off-site soaks',
    towels: 'Towels for the pergola hot tub and off-site soaks',
    boots: 'Trail shoes for Diamond Fork mud',
    pack_out: 'A bag to pack out trash and every piece of gear',
  },
  lindon: {
    water: 'Water bottles for the drive and the soak',
    layers: 'Layers for the drive back to the covered porch',
    water_shoes: 'Water shoes for off-site geothermal excursions only',
    swimwear: 'Swimwear for off-site geothermal excursions only',
    towels: 'Towels for off-site geothermal excursions only',
    boots: 'Trail shoes for off-site geothermal excursions only',
    pack_out: 'A bag to pack out trash and every piece of gear',
  },
  together: {
    water: 'Water bottles for the River House and the Ranch House',
    layers: 'Layers for the canyon and the Ranch House brick fireplace',
    water_shoes: 'Water shoes for mineral pools',
    swimwear: 'Swimwear for the River House hot tub and barrel sauna and the Ranch House pergola hot tub',
    towels: 'Wet towels for the River House heated game garage and the Ranch House pergola hot tub',
    boots: 'Trail boots to dry in the River House heated game garage',
    pack_out: 'A bag to pack out trash and every piece of gear',
  },
};

const WRONG_AMENITY: Record<ThermalHouseScope, readonly string[]> = {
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
    'coffee station',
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
    'river bank',
    'heated game garage',
    'game garage',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'coffee station',
    'pool table',
    'arcade cabinet',
    'arcade',
    'game room',
    'lindon house',
  ],
  lindon: [
    'hot tub',
    'barrel sauna',
    'sauna',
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
    'brick fireplace',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
    'river bank',
  ],
  together: [
    'lindon house',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'coffee station',
    'pool table',
    'arcade cabinet',
    'arcade',
    'game room',
  ],
};

export type ThermalSpring = {
  id: ThermalSpringId;
  name: string;
  area: string;
  style: ThermalStyle;
  easyAccess: boolean;
  summary: string;
  mapsQuery: string;
  mapsUrl: string;
};

type SpringSeed = Omit<ThermalSpring, 'mapsUrl'>;

const SPRING_SEEDS: readonly SpringSeed[] = [
  {
    id: 'homestead-crater',
    name: 'Homestead Crater',
    area: 'Midway',
    style: 'geothermal_crater',
    easyAccess: true,
    summary:
      'A 10,000-year-old beehive limestone geothermal dome just up Provo Canyon. The crater is a developed soak inside the dome. An advance operator reservation is strongly recommended.',
    mapsQuery: 'Homestead Crater Midway Utah',
  },
  {
    id: 'fifth-water',
    name: 'Fifth Water Hot Springs',
    area: 'Diamond Fork',
    style: 'hiked_natural_spring',
    easyAccess: false,
    summary: `Iconic hiked-in canyon mineral pools on the Diamond Fork Trail in Spanish Fork Canyon. ${FIFTH_WATER_GATE_NOTICE} Never bring glass, and do not submerge your head.`,
    mapsQuery: 'Fifth Water Hot Springs Diamond Fork Trail Utah',
  },
  {
    id: 'saratoga-seep',
    name: 'Saratoga Hot Springs',
    area: 'Saratoga Springs',
    style: 'hiked_natural_spring',
    easyAccess: false,
    summary:
      'Undeveloped shoreline thermal spring on the north shore of Utah Lake near Saratoga Springs. Access is muddy and there are no facilities. Verify current public access and any water advisory before you go.',
    mapsQuery: 'Saratoga Hot Springs Utah Lake',
  },
  {
    id: 'crystal-hot-springs',
    name: 'Crystal Hot Springs',
    area: 'Honeyville',
    style: 'mineral_resort_pool',
    easyAccess: true,
    summary:
      'Commercial mineral pools and a cold plunge in Honeyville, a northern day trip along I-15. Verify live operator hours and capacity before you leave. This guide does not sell entry.',
    mapsQuery: 'Crystal Hot Springs Honeyville Utah',
  },
  {
    id: 'mystic-hot-springs',
    name: 'Mystic Hot Springs',
    area: 'Monroe',
    style: 'mineral_resort_pool',
    easyAccess: true,
    summary:
      'Historic outdoor mineral soaking tubs in Monroe, in the Sevier Valley, a southern day or overnight add-on. Advance reservations are required. This guide does not sell entry.',
    mapsQuery: 'Mystic Hot Springs Monroe Utah',
  },
];

export function thermalMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;
}

export const THERMAL_SPRINGS: readonly ThermalSpring[] = SPRING_SEEDS.map((seed) => ({
  ...seed,
  mapsUrl: thermalMapsSearchUrl(seed.mapsQuery),
}));

const SPRING_IDS = new Set<string>(THERMAL_SPRINGS.map((spring) => spring.id));

const SPRING_ORDER: Record<ThermalHouseScope, readonly ThermalSpringId[]> = {
  river: ['homestead-crater', 'fifth-water', 'saratoga-seep', 'crystal-hot-springs', 'mystic-hot-springs'],
  ranch: ['fifth-water', 'homestead-crater', 'saratoga-seep', 'crystal-hot-springs', 'mystic-hot-springs'],
  lindon: ['homestead-crater', 'fifth-water', 'saratoga-seep', 'crystal-hot-springs', 'mystic-hot-springs'],
  together: ['homestead-crater', 'fifth-water', 'saratoga-seep', 'crystal-hot-springs', 'mystic-hot-springs'],
};

const CLOSE_SPRINGS: Record<ThermalHouseScope, readonly ThermalSpringId[]> = {
  river: ['homestead-crater'],
  ranch: ['fifth-water', 'homestead-crater'],
  lindon: ['homestead-crater', 'fifth-water'],
  together: ['homestead-crater', 'fifth-water'],
};

export type ThermalState = {
  v: number;
  house: ThermalHouseScope;
  springIds: string[];
  group: number;
  style: ThermalStyle;
  window: ThermalWindow;
  easyAccess: boolean;
  packs: ThermalPacks;
  note: string;
};

export type ThermalGearLine = {
  id: ThermalPackId;
  label: string;
  count: number;
};

export type ThermalStayFact = {
  house: HouseId;
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type ThermalPlan = {
  house: ThermalHouseScope;
  window: ThermalWindow;
  style: ThermalStyle;
  easyAccess: boolean;
  group: number;
  maxGroup: number;
  gear: readonly ThermalGearLine[];
  staging: string;
  rhythm: string;
  rules: string;
  windowDetail: string;
  styleDetail: string;
  gateNote: string;
};

export type ThermalStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type LoadedThermalPlan = {
  saved: boolean;
  state: ThermalState;
};

export function resolveThermalHouse(value: unknown): ThermalHouseScope {
  if (typeof value === 'string' && (THERMAL_HOUSES as readonly string[]).includes(value)) return value as ThermalHouseScope;
  return 'together';
}

export function thermalHouses(house: unknown): readonly HouseId[] {
  const scope = resolveThermalHouse(house);
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

function classifyMonth(month: unknown): ThermalWindow | null {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return null;
  if (month === 12 || month <= 3) return 'winter_steam_and_gates';
  if (month <= 5) return 'spring_runoff_mud_watch';
  if (month <= 8) return 'summer_early_morning_soak';
  return 'autumn_crisp_canyon_soak';
}

export function monthToThermalWindow(month?: number): ThermalWindow {
  return classifyMonth(month) ?? THERMAL_WINDOW_FALLBACK;
}

export function resolveThermalWindow(value: unknown, month?: number): ThermalWindow {
  if (typeof value === 'string' && (THERMAL_WINDOWS as readonly string[]).includes(value)) return value as ThermalWindow;
  return monthToThermalWindow(month);
}

export function defaultThermalStyle(month?: number): ThermalStyle {
  const season = monthToThermalWindow(month);
  if (season === 'spring_runoff_mud_watch' || season === 'autumn_crisp_canyon_soak') return 'hiked_natural_spring';
  return 'geothermal_crater';
}

export function resolveThermalStyle(value: unknown, month?: number): ThermalStyle {
  if (typeof value === 'string' && (THERMAL_STYLES as readonly string[]).includes(value)) return value as ThermalStyle;
  return defaultThermalStyle(month);
}

export function maxThermalGroup(house: unknown): number {
  const scope = resolveThermalHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampThermalGroup(house: unknown, group: unknown): number {
  const cap = maxThermalGroup(house);
  const count = asCount(group);
  if (count === null) return 1;
  const whole = Math.trunc(count);
  if (whole < 1) return 1;
  if (whole > cap) return cap;
  return whole;
}

export function thermalStayFacts(house: unknown): readonly ThermalStayFact[] {
  return thermalHouses(house).map((id) => {
    const stay = houseStay(id);
    return {
      house: id,
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      quietHours: quietHoursSentence(id),
    };
  });
}

export function publishedThermalRhythm(house: unknown): string {
  const facts = thermalStayFacts(house);
  const clocks = facts.map((fact) => `${HOUSE_NAME[fact.house]} check-in ${fact.checkIn}. Checkout ${fact.checkOut}.`);
  const quiet = facts
    .map((fact) => fact.quietHours)
    .filter((line, index, all) => line.length > 0 && all.indexOf(line) === index);
  return [...clocks, ...quiet].join(' ');
}

export function houseThermalStaging(house: unknown): string {
  return HOUSE_STAGING[resolveThermalHouse(house)];
}

export function houseThermalRules(house: unknown): string {
  const scope = resolveThermalHouse(house);
  return `${houseThermalStaging(scope)} ${publishedThermalRhythm(scope)}`;
}

/**
 * Diamond Fork gate honesty follows the calendar when the month is a winter
 * or spring gate month. A winter or spring window still tells the truth when
 * the month is missing or sits in summer. Summer and autumn stay quiet here;
 * the standing safety notice still says to verify USFS status.
 */
export function fifthWaterGateHonesty(window: unknown, month?: number): string {
  const picked = resolveThermalWindow(window, month);
  const bucket = classifyMonth(month);
  const effective = bucket === 'winter_steam_and_gates' || bucket === 'spring_runoff_mud_watch' ? bucket : picked;
  if (effective === 'winter_steam_and_gates' || effective === 'spring_runoff_mud_watch') return FIFTH_WATER_GATE_NOTICE;
  return '';
}

export function thermalEmptySpringNote(style: unknown, easyAccess: unknown): string {
  const picked = resolveThermalStyle(style);
  if (easyAccess === true && picked === 'hiked_natural_spring') {
    return 'Easy access hides hiked and muddy natural springs. Fifth Water is a trail, and the Saratoga seep is an undeveloped muddy shoreline. Turn easy access off to see them.';
  }
  if (easyAccess === true) {
    return 'No easy-access spring in this guide matches that style. Turn easy access off, or choose another style.';
  }
  return 'No spring in this guide matches that style.';
}

export function thermalPackLabel(house: unknown, id: ThermalPackId): string {
  return PACK_LABEL[resolveThermalHouse(house)][id];
}

/** Packing labels stay factual for the house. Counts follow the clamped group. */
export function thermalGearLines(house: unknown, group: unknown): ThermalGearLine[] {
  const scope = resolveThermalHouse(house);
  const count = clampThermalGroup(scope, group);
  return THERMAL_PACK_IDS.map((id) => ({ id, label: thermalPackLabel(scope, id), count }));
}

export function buildThermalPlan(
  house: unknown,
  group: unknown,
  window: unknown,
  style: unknown,
  easyAccess: unknown,
  month?: number,
): ThermalPlan {
  const scope = resolveThermalHouse(house);
  const pickedWindow = resolveThermalWindow(window, month);
  const pickedStyle = resolveThermalStyle(style, month);
  const easy = easyAccess === true;
  const count = clampThermalGroup(scope, group);
  const staging = houseThermalStaging(scope);
  const rhythm = publishedThermalRhythm(scope);
  return {
    house: scope,
    window: pickedWindow,
    style: pickedStyle,
    easyAccess: easy,
    group: count,
    maxGroup: maxThermalGroup(scope),
    gear: thermalGearLines(scope, count),
    staging,
    rhythm,
    rules: `${staging} ${rhythm}`,
    windowDetail: WINDOW_COPY[pickedWindow].detail,
    styleDetail: STYLE_COPY[pickedStyle].detail,
    gateNote: fifthWaterGateHonesty(pickedWindow, month),
  };
}

export function thermalSpring(id: string): ThermalSpring | undefined {
  return THERMAL_SPRINGS.find((spring) => spring.id === id);
}

export function isNearThermalSpring(house: unknown, id: string): boolean {
  return (CLOSE_SPRINGS[resolveThermalHouse(house)] as readonly string[]).includes(id);
}

export function orderedThermalSprings(house: unknown, style: unknown, easyAccess: unknown): ThermalSpring[] {
  const scope = resolveThermalHouse(house);
  const picked = resolveThermalStyle(style);
  const easy = easyAccess === true;
  const order = SPRING_ORDER[scope];
  return THERMAL_SPRINGS.filter((spring) => spring.style === picked && (!easy || spring.easyAccess)).sort(
    (left, right) => orderRank(order, left.id) - orderRank(order, right.id),
  );
}

export function thermalStorageKey(house: unknown): string {
  return `${THERMAL_STORAGE_PREFIX}:${resolveThermalHouse(house)}`;
}

export function defaultThermalPacks(): ThermalPacks {
  return {
    water: false,
    layers: false,
    water_shoes: false,
    swimwear: false,
    towels: false,
    boots: false,
    pack_out: false,
  };
}

export function defaultThermalState(house: unknown, month?: number): ThermalState {
  const scope = resolveThermalHouse(house);
  return {
    v: THERMAL_STORAGE_VERSION,
    house: scope,
    springIds: [],
    group: clampThermalGroup(scope, DEFAULT_THERMAL_GROUP),
    style: defaultThermalStyle(month),
    window: monthToThermalWindow(month),
    easyAccess: false,
    packs: defaultThermalPacks(),
    note: '',
  };
}

/** Drop any sentence that carries a secret, a phone, a price, a rating, a booking pitch, or the wrong house. */
export function scrubThermalNote(house: unknown, value: unknown, max = THERMAL_NOTE_LIMIT): string {
  const scope = resolveThermalHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max >= 0 ? max : THERMAL_NOTE_LIMIT;
  if (limit === 0) return '';
  const source = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  const cleaned = tidy(kept.join(' '));
  if (!/[A-Za-z0-9]/.test(cleaned)) return '';
  return cleaned.slice(0, limit).trim();
}

export function prepareThermalState(input: unknown, month?: number): ThermalState {
  const scope = resolveThermalHouse(readField(input, 'house'));
  const base = defaultThermalState(scope, month);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return base;
  const groupField = readField(input, 'group');
  return {
    v: THERMAL_STORAGE_VERSION,
    house: scope,
    springIds: normalizeSpringIds(readField(input, 'springIds')),
    group: clampThermalGroup(scope, groupField === undefined ? base.group : groupField),
    style: resolveThermalStyle(readField(input, 'style'), month),
    window: resolveThermalWindow(readField(input, 'window'), month),
    easyAccess: readField(input, 'easyAccess') === true,
    packs: normalizePacks(readField(input, 'packs')),
    note: scrubThermalNote(scope, readField(input, 'note')),
  };
}

export function toggleThermalSpring(state: ThermalState, id: string): ThermalState {
  if (!SPRING_IDS.has(id)) return state;
  const springIds = state.springIds.includes(id) ? state.springIds.filter((item) => item !== id) : [...state.springIds, id];
  return { ...state, springIds };
}

export function toggleThermalPack(state: ThermalState, id: string): ThermalState {
  if (!isPackId(id)) return state;
  return { ...state, packs: { ...state.packs, [id]: !state.packs[id] } };
}

export function formatThermalSheet(input?: unknown, month?: number): string {
  const state = prepareThermalState(input, month);
  const plan = buildThermalPlan(state.house, state.group, state.window, state.style, state.easyAccess, month);
  const saved = state.springIds.flatMap((id) => {
    const spring = thermalSpring(id);
    return spring ? [spring] : [];
  });
  const lines = [
    THERMAL_SHEET_TITLE,
    `House: ${THERMAL_HOUSE_TITLE[state.house]}`,
    `Stay: ${plan.rhythm}`,
    '',
    'House staging',
    plan.staging,
    '',
    `Window: ${WINDOW_COPY[state.window].label}`,
    plan.windowDetail,
  ];
  if (plan.gateNote) lines.push(plan.gateNote);
  lines.push(
    '',
    `Style: ${STYLE_COPY[state.style].label}`,
    plan.styleDetail,
    '',
    `Easy access, no hike: ${plan.easyAccess ? 'yes' : 'no'}`,
    '',
    `Group: ${plan.group}`,
    `Overnight cap: ${plan.maxGroup}`,
    '',
    'Packing counts',
  );
  for (const line of plan.gear) lines.push(`${line.label}: ${line.count}`);
  lines.push('', 'Packing checklist');
  for (const id of THERMAL_PACK_IDS) {
    lines.push(`${thermalPackLabel(state.house, id)}: ${state.packs[id] ? 'packed' : 'not yet'}`);
  }
  lines.push('', 'Saved springs');
  if (saved.length === 0) lines.push('None saved yet.');
  else {
    for (const spring of saved) {
      lines.push(`- ${spring.name}`, `  ${spring.area}`, `  ${spring.summary}`, `  Map: ${spring.mapsUrl}`);
    }
  }
  lines.push('', THERMAL_SAFETY_TITLE, THERMAL_SAFETY_NOTICE, '', 'Group note', state.note || 'None yet.');
  return lines.join('\n');
}

export function loadThermalPlan(
  storage: ThermalStorage | null | undefined,
  house: unknown,
  month?: number,
): LoadedThermalPlan {
  const scope = resolveThermalHouse(house);
  const fallback = defaultThermalState(scope, month);
  if (!storage) return { saved: false, state: fallback };
  let raw: string | null;
  try {
    raw = storage.getItem(thermalStorageKey(scope));
  } catch {
    return { saved: false, state: fallback };
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > THERMAL_STORAGE_LIMIT) {
    return { saved: false, state: fallback };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { saved: false, state: fallback };
    const record = parsed as Record<string, unknown>;
    if (record.v !== THERMAL_STORAGE_VERSION || record.house !== scope) return { saved: false, state: fallback };
    return { saved: true, state: prepareThermalState(record, month) };
  } catch {
    return { saved: false, state: fallback };
  }
}

export function saveThermalPlan(
  storage: ThermalStorage | null | undefined,
  input: unknown,
  month?: number,
): ThermalState {
  const state = prepareThermalState(input, month);
  if (!storage) return state;
  const payload = JSON.stringify(state);
  if (payload.length > THERMAL_STORAGE_LIMIT) return state;
  try {
    storage.setItem(thermalStorageKey(state.house), payload);
  } catch {
    // The planner still works on screen when storage is blocked.
  }
  return state;
}

export function resetThermalPlan(
  storage: ThermalStorage | null | undefined,
  house: unknown,
  month?: number,
): ThermalState {
  const scope = resolveThermalHouse(house);
  const next = defaultThermalState(scope, month);
  if (!storage) return next;
  try {
    storage.removeItem(thermalStorageKey(scope));
  } catch {
    // The screen still returns to a clean plan for this house.
  }
  return next;
}

function orderRank(order: readonly string[], id: string): number {
  const found = order.indexOf(id);
  return found === -1 ? order.length : found;
}

function readField(input: unknown, key: string): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  return (input as Record<string, unknown>)[key];
}

function normalizeSpringIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !SPRING_IDS.has(item) || ids.includes(item)) continue;
    ids.push(item);
  }
  return ids;
}

function normalizePacks(value: unknown): ThermalPacks {
  const packs = defaultThermalPacks();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return packs;
  const record = value as Record<string, unknown>;
  for (const id of THERMAL_PACK_IDS) packs[id] = record[id] === true;
  return packs;
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

function isPackId(value: string): value is ThermalPackId {
  return (THERMAL_PACK_IDS as readonly string[]).includes(value);
}

function escapeRegExp(phrase: string): string {
  return phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function amenityPattern(house: ThermalHouseScope): RegExp {
  const phrases = [...WRONG_AMENITY[house]].sort((left, right) => right.length - left.length).map(escapeRegExp);
  return new RegExp(`\\b(?:${phrases.join('|')})\\b`, 'i');
}

function phonePattern(): RegExp {
  return /(?:\+?1[-.\s]+)?(?:\(\d{3}\)|\b\d{3}\b)[-.\s]+\d{3}[-.\s]+\d{4}\b/;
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

function sentenceBlocked(sentence: string, house: ThermalHouseScope): boolean {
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
