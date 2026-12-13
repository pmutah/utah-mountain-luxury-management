/**
 * Utah Valley and Heber Valley paragliding, balloons, gliders, and flight-park
 * spectator days for a guest stay.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. A paired stay is
 * the River House plus the Ranch House. The Lindon House is never added to
 * that cap. Check-in and checkout are the published `houseStay` clocks. Quiet
 * hours are the published `quietHoursSentence`. HouseId is the same stay id
 * those modules use.
 *
 * Flight-park links are Google Maps searches. Copy does not quote a flight
 * price, a launch clock, a weight cutoff, a rating, or a sales pitch, and it
 * does not carry a phone number, a street address, a door code, or a Wi-Fi
 * password. Pure functions never touch the DOM. Plans persist under
 * `uml-utah-aerial-flight-v1:<house>`.
 */

import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import { quietHoursSentence } from './house-rules';
import type { HouseId } from './market/types';

export type AerialHouseScope = HouseId | 'together';

export type UtahAerialFlightGuideProps = { house?: AerialHouseScope; month?: number };

export const AERIAL_HOUSES: readonly AerialHouseScope[] = ['river', 'ranch', 'lindon', 'together'];

export const AERIAL_WINDOWS = [
  'winter_crisp_calm_windows',
  'spring_gusty_weather_flex',
  'summer_dawn_thermals_and_soaring',
  'autumn_golden_ridge_flying',
] as const;
export type AerialWindow = (typeof AERIAL_WINDOWS)[number];

export const AERIAL_STYLES = [
  'ground_spectator_friendly',
  'tandem_paragliding',
  'hot_air_balloon',
  'glider_scenic_flight',
] as const;
export type AerialStyle = (typeof AERIAL_STYLES)[number];

export const AERIAL_STYLE_FILTERS = ['all', ...AERIAL_STYLES] as const;
export type AerialStyleFilter = (typeof AERIAL_STYLE_FILTERS)[number];

export const AERIAL_STORAGE_PREFIX = 'uml-utah-aerial-flight-v1';
export const AERIAL_STORAGE_VERSION = 1;
export const AERIAL_STORAGE_LIMIT = 20000;
export const AERIAL_NOTE_LIMIT = 800;
export const DEFAULT_AERIAL_GROUP = 4;
export const AERIAL_SEATS_PER_VEHICLE = 4;

export const AERIAL_SHEET_TITLE = 'Aerial Flight & Spectator Day Sheet';
export const AERIAL_GUIDE_KICKER = 'Aerial days';
export const AERIAL_GUIDE_HEADING = 'Utah Valley and Heber Valley flight parks';
export const AERIAL_GUIDE_DECK =
  'A calm plan for Point of the Mountain paragliders and hang gliders, Heber Valley dawn balloons, and silent mountain gliders. Watch from the ground, or fly with a certificated pilot when the wind is right.';
export const AERIAL_COPY_LABEL = 'Copy Aerial Flight & Spectator Day Sheet';
export const AERIAL_RESET_LABEL = 'Reset';

/** Omitted or out-of-range months fall back to summer, the core soaring window. */
export const AERIAL_WINDOW_FALLBACK: AerialWindow = 'summer_dawn_thermals_and_soaring';

export const AERIAL_SAFETY_TITLE = 'Aviation Safety, Weather Holds & Spectator Rules';
export const AERIAL_SAFETY_NOTICE =
  'All balloons, gliders, and paragliders are strictly weather- and wind-dependent. Expect early-morning timing or a last-minute weather reschedule. Fly only with FAA-certificated pilots or USHPA-certified tandem instructors and confirm age, weight, footwear, and medical rules directly with operators. Ground spectators at Point of the Mountain must stay strictly outside active launch ramps and landing zones, keeping children and pets well back from wings and lines.';

export const POTM_SOUTH_ID = 'potm-south';
export const POTM_NORTH_ID = 'potm-north';
export const HEBER_BALLOONS_ID = 'heber-balloons';
export const HEBER_GLIDERS_ID = 'heber-gliders';
export const PROVO_SCENIC_ID = 'provo-scenic';

export const AERIAL_HOUSE_LABEL: Record<AerialHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Lindon Foothills Ranch House',
  lindon: 'Lindon House',
  together: 'River House + Ranch House',
};

export const AERIAL_HOUSE_TITLE: Record<AerialHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Lindon Foothills Ranch House',
  lindon: 'Lindon House',
  together: 'River House and Ranch House',
};

export const WINDOW_COPY: Record<AerialWindow, { label: string; detail: string }> = {
  winter_crisp_calm_windows: {
    label: 'Winter crisp calm windows',
    detail:
      'December through February offers short, crisp days and only occasional calm air for ridge soaring or a balloon launch. Many mornings are too windy. Treat the outing as weather-standby and confirm with the operator before you leave.',
  },
  spring_gusty_weather_flex: {
    label: 'Spring gusty weather flex',
    detail:
      'March through May is a gusty shoulder. Canyon wind cancels more often than it flies. Keep a ground-spectator plan ready and expect a weather hold.',
  },
  summer_dawn_thermals_and_soaring: {
    label: 'Summer dawn thermals and soaring',
    detail:
      'June through August is the long season for dawn thermals, ridge soaring, and early balloon launches. Afternoon air often turns turbulent. Plan the overlook or the flight for the calm morning.',
  },
  autumn_golden_ridge_flying: {
    label: 'Autumn golden ridge flying',
    detail:
      'September through November is golden ridge flying, with cooler air and often smoother soaring along the Wasatch benches and Heber Valley. A storm or a canyon gust can still hold a launch. Confirm the morning of the outing.',
  },
};

export const STYLE_LABEL: Record<AerialStyleFilter, string> = {
  all: 'All flight styles',
  ground_spectator_friendly: 'Ground spectator',
  tandem_paragliding: 'Tandem paragliding',
  hot_air_balloon: 'Hot-air balloon',
  glider_scenic_flight: 'Glider and scenic flight',
};

export const STYLE_DETAIL: Record<AerialStyleFilter, string> = {
  all: 'Ridge overlooks, tandem paragliding, dawn balloons, and glider or scenic flights.',
  ground_spectator_friendly: 'Places where the group can watch from outside the launch and landing zones.',
  tandem_paragliding: 'Vetted tandem paragliding on the Point of the Mountain ridge. Operator rules apply.',
  hot_air_balloon: 'Heber Valley dawn balloons, plus meadow viewing when the group stays on the ground.',
  glider_scenic_flight: 'Silent Heber Valley gliders and valley-to-summit scenic flights over Utah Lake.',
};

export const SPECTATOR_LABEL = 'Zero-fear spectator only';
export const SPECTATOR_DETAIL =
  'A ground-only morning for grandparents and toddlers. Everyone stays outside the launch and landing zones, well back from wings and lines. Tandem seats, balloon baskets, and glider cockpits stay off this list. Overlooks and meadow viewing remain.';

const HOUSE_STAGING: Record<AerialHouseScope, string> = {
  river:
    'Quick dawn run up US-189 from Provo Canyon to Heber Valley hot-air balloon launches and glider soaring. Stage folding chairs, windbreakers, and binoculars in the heated game garage. Warm up afterward in the hot tub or the barrel sauna while respecting published canyon quiet hours.',
  ranch:
    'Fast I-15 hop from the Lindon foothills to Point of the Mountain Flight Park, or up Provo Canyon to Heber Valley. Relive the views back home around the brick fireplace, the pergola hot tub, the fenced yard, the game room with its pool table and arcade, or the detached casita.',
  lindon:
    'Minutes from Point of the Mountain Flight Park. Brew early dawn thermoses at the kitchen and coffee station, relax afterward on the covered porch overlooking the fenced yard, and warm up by the stone fireplace.',
  together:
    'This stay pairs the River House with the Ranch House. The Lindon House is not part of this stay. At the River House in Provo Canyon, take a quick dawn run up US-189 to Heber Valley hot-air balloon launches and glider soaring, stage folding chairs, windbreakers, and binoculars in the heated game garage, then warm up in the hot tub or the barrel sauna within published canyon quiet hours. At the Ranch House on the Lindon foothills, take a fast I-15 hop to Point of the Mountain Flight Park or up Provo Canyon to Heber Valley, then relive the views around the brick fireplace, the pergola hot tub, the fenced yard, the game room with its pool table and arcade, or the detached casita.',
};

const WRONG_AMENITY: Record<AerialHouseScope, readonly string[]> = {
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
    'coffee station',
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
    'coffee station',
    'lindon house',
    'river house',
  ],
  lindon: [
    'hot tub',
    'hot-tub',
    'hottub',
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
  together: ['lindon house', 'covered front porch', 'covered porch', 'stone fireplace', 'coffee station'],
};

type SiteSeed = {
  id: string;
  name: string;
  area: string;
  styles: readonly AerialStyle[];
  spectator: boolean;
  tag: string;
  cue: string;
  mapsQuery: string;
};

const SITE_SEEDS: readonly SiteSeed[] = [
  {
    id: POTM_SOUTH_ID,
    name: 'Point of the Mountain Flight Park — South Side',
    area: 'Lehi / Utah Valley',
    styles: ['ground_spectator_friendly', 'tandem_paragliding'],
    spectator: true,
    tag: 'Ridge soaring and tandem',
    cue: 'World-renowned ridge-soaring bench for paragliders and hang gliders, for ground spectators and vetted tandem flights. Stay well clear of active launch and landing zones.',
    mapsQuery: 'Point of the Mountain Flight Park South Side Lehi Utah',
  },
  {
    id: POTM_NORTH_ID,
    name: 'Point of the Mountain Flight Park — North Side',
    area: 'Draper',
    styles: ['ground_spectator_friendly'],
    spectator: true,
    tag: 'North-wind spectator overlook',
    cue: 'Evening north-wind ridge soaring and a valley sunset spectator overlook. Watch from outside the active launch ramps and landing zones, and keep children and pets well back from wings and lines.',
    mapsQuery: 'Point of the Mountain Flight Park North Side Draper Utah',
  },
  {
    id: HEBER_BALLOONS_ID,
    name: 'Heber Valley Dawn Hot-Air Balloon Corridor',
    area: 'Heber City / Midway',
    styles: ['hot_air_balloon', 'ground_spectator_friendly'],
    spectator: true,
    tag: 'Dawn balloons',
    cue: 'Serene mountain-valley sunrise balloon flights, with meadow viewing when the group stays on the ground. Strictly weather and calm-wind dependent.',
    mapsQuery: 'Heber Valley hot air balloon Heber City Midway Utah',
  },
  {
    id: HEBER_GLIDERS_ID,
    name: 'Heber Valley Airport — Mountain Glider and Sailplane Soaring',
    area: 'Heber City',
    styles: ['glider_scenic_flight'],
    spectator: false,
    tag: 'Glider soaring',
    cue: 'Silent alpine ridge soaring and mountain scenic flights above Mt. Timpanogos and the Wasatch peaks. Go up only with an FAA-certificated pilot.',
    mapsQuery: 'Heber Valley Airport glider soaring Heber City Utah',
  },
  {
    id: PROVO_SCENIC_ID,
    name: 'Provo Municipal Airport and Utah Lake Scenic Flight Corridor',
    area: 'Provo',
    styles: ['glider_scenic_flight'],
    spectator: false,
    tag: 'Valley scenic flight',
    cue: 'Valley-to-summit scenic air sightseeing over Utah Valley and Utah Lake. Confirm the weather and the operator rules before you go.',
    mapsQuery: 'Provo Municipal Airport Utah Lake scenic flight Utah',
  },
];

export type AerialSite = SiteSeed & { mapsUrl: string };

export function aerialMapsSearchUrl(query: string): string {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query.trim());
}

export const UTAH_AERIAL_SITES: readonly AerialSite[] = SITE_SEEDS.map((seed) => ({
  ...seed,
  mapsUrl: aerialMapsSearchUrl(seed.mapsQuery),
}));

const SITE_IDS = new Set(UTAH_AERIAL_SITES.map((site) => site.id));

const SITE_ORDER: Record<AerialHouseScope, readonly string[]> = {
  river: [HEBER_BALLOONS_ID, HEBER_GLIDERS_ID, PROVO_SCENIC_ID, POTM_SOUTH_ID, POTM_NORTH_ID],
  ranch: [POTM_SOUTH_ID, POTM_NORTH_ID, HEBER_BALLOONS_ID, HEBER_GLIDERS_ID, PROVO_SCENIC_ID],
  lindon: [POTM_SOUTH_ID, POTM_NORTH_ID, PROVO_SCENIC_ID, HEBER_BALLOONS_ID, HEBER_GLIDERS_ID],
  together: [HEBER_BALLOONS_ID, POTM_SOUTH_ID, HEBER_GLIDERS_ID, POTM_NORTH_ID, PROVO_SCENIC_ID],
};

const CLOSE_SITES: Record<AerialHouseScope, readonly string[]> = {
  river: [HEBER_BALLOONS_ID, HEBER_GLIDERS_ID],
  ranch: [POTM_SOUTH_ID, POTM_NORTH_ID],
  lindon: [POTM_SOUTH_ID, POTM_NORTH_ID],
  together: [HEBER_BALLOONS_ID, POTM_SOUTH_ID],
};

export type AerialFlightState = {
  v: number;
  house: AerialHouseScope;
  spotIds: string[];
  groupSize: number;
  style: AerialStyleFilter;
  spectatorOnly: boolean;
  window: AerialWindow;
  note: string;
};

export type AerialPackLine = {
  id: string;
  label: string;
  count: number;
};

export type AerialStayFact = {
  house: HouseId;
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type AerialFlightPlan = {
  house: AerialHouseScope;
  window: AerialWindow;
  groupSize: number;
  maxGroup: number;
  gear: readonly AerialPackLine[];
  vehicles: number;
  staging: string;
  rhythm: string;
  rules: string;
  safetyNotice: string;
  windowDetail: string;
};

export type AerialStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type LoadedAerialPlan = {
  saved: boolean;
  state: AerialFlightState;
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export function resolveAerialHouse(value: unknown): AerialHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

export function aerialHouses(house: unknown): readonly HouseId[] {
  const scope = resolveAerialHouse(house);
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

function isCalendarMonth(month: unknown): month is number {
  return typeof month === 'number' && Number.isInteger(month) && month >= 1 && month <= 12;
}

export function monthToAerialWindow(month?: number): AerialWindow {
  if (!isCalendarMonth(month)) return AERIAL_WINDOW_FALLBACK;
  if (month === 12 || month <= 2) return 'winter_crisp_calm_windows';
  if (month <= 5) return 'spring_gusty_weather_flex';
  if (month <= 8) return 'summer_dawn_thermals_and_soaring';
  return 'autumn_golden_ridge_flying';
}

export function resolveAerialWindow(value: unknown, month?: number): AerialWindow {
  if (
    value === 'winter_crisp_calm_windows' ||
    value === 'spring_gusty_weather_flex' ||
    value === 'summer_dawn_thermals_and_soaring' ||
    value === 'autumn_golden_ridge_flying'
  ) {
    return value;
  }
  return monthToAerialWindow(month);
}

export function resolveAerialStyle(value: unknown): AerialStyleFilter {
  if (typeof value === 'string' && (AERIAL_STYLE_FILTERS as readonly string[]).includes(value)) {
    return value as AerialStyleFilter;
  }
  return 'all';
}

export function resolveSpectatorOnly(value: unknown): boolean {
  return value === true;
}

/**
 * A selected window that disagrees with the stay month still carries the
 * month's honest season, so a winter stay cannot be described as summer flying.
 */
export function aerialSeasonHonesty(window: unknown, month?: number): string {
  const picked = resolveAerialWindow(window, month);
  if (!isCalendarMonth(month)) return '';
  const fromMonth = monthToAerialWindow(month);
  if (fromMonth === picked) return '';
  return WINDOW_COPY[fromMonth].detail;
}

export function maxAerialGroup(house: unknown): number {
  const scope = resolveAerialHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampAerialGroup(house: unknown, groupSize: unknown): number {
  const cap = maxAerialGroup(house);
  const count = asCount(groupSize);
  if (count === null) return 1;
  const whole = Math.trunc(count);
  if (whole < 1) return 1;
  if (whole > cap) return cap;
  return whole;
}

export function aerialStayFacts(house: unknown): readonly AerialStayFact[] {
  return aerialHouses(house).map((id) => {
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
  const facts = aerialStayFacts(house);
  const clocks = facts.map((fact) => HOUSE_NAME[fact.house] + ' check-in ' + fact.checkIn + '. Checkout ' + fact.checkOut + '.');
  const quiet = facts
    .map((fact) => fact.quietHours)
    .filter((line, index, all) => line.length > 0 && all.indexOf(line) === index);
  return [...clocks, ...quiet].join(' ');
}

export function houseAerialStaging(house: unknown): string {
  return HOUSE_STAGING[resolveAerialHouse(house)];
}

export function houseAerialRules(house: unknown): string {
  const scope = resolveAerialHouse(house);
  return houseAerialStaging(scope) + ' ' + publishedStayRhythm(scope);
}

/**
 * Dawn layers, windbreakers, chairs, binoculars, and closed-toe shoes match the
 * group one-to-one. Swimwear is only for a house with a hot tub or sauna.
 * Lindon has neither, so the soak line stays off and a thermos takes its place.
 */
export function aerialPackLines(house: unknown, groupSize: unknown): AerialPackLine[] {
  const scope = resolveAerialHouse(house);
  const count = clampAerialGroup(scope, groupSize);
  const lines: AerialPackLine[] = [
    { id: 'windbreakers', label: 'Windbreakers', count },
    { id: 'layers', label: 'Dawn layers', count },
    { id: 'chairs', label: 'Folding chairs', count },
    { id: 'binoculars', label: 'Binoculars', count },
    { id: 'shoes', label: 'Closed-toe shoes', count },
  ];
  if (scope === 'river') lines.push({ id: 'swimwear', label: 'Swimwear for the hot tub and barrel sauna', count });
  else if (scope === 'ranch') lines.push({ id: 'swimwear', label: 'Swimwear for the pergola hot tub', count });
  else if (scope === 'together') lines.push({ id: 'swimwear', label: 'Swimwear for the hot tub warm-up', count });
  else lines.push({ id: 'thermos', label: 'Thermos from the kitchen and coffee station', count });
  return lines;
}

export function buildAerialPlan(house: unknown, groupSize: unknown, window: unknown, month?: number): AerialFlightPlan {
  const scope = resolveAerialHouse(house);
  const picked = resolveAerialWindow(window, month);
  const count = clampAerialGroup(scope, groupSize);
  const staging = houseAerialStaging(scope);
  const rhythm = publishedStayRhythm(scope);
  return {
    house: scope,
    window: picked,
    groupSize: count,
    maxGroup: maxAerialGroup(scope),
    gear: aerialPackLines(scope, count),
    vehicles: Math.max(1, Math.ceil(count / AERIAL_SEATS_PER_VEHICLE)),
    staging,
    rhythm,
    rules: staging + ' ' + rhythm,
    safetyNotice: AERIAL_SAFETY_NOTICE,
    windowDetail: WINDOW_COPY[picked].detail,
  };
}

export function aerialSite(id: string): AerialSite | undefined {
  return UTAH_AERIAL_SITES.find((site) => site.id === id);
}

export function isCloseAerialSite(house: unknown, id: string): boolean {
  return CLOSE_SITES[resolveAerialHouse(house)].includes(id);
}

export function orderedAerialSpots(
  house: unknown,
  style: unknown,
  spectatorOnly: unknown,
  window: unknown,
): AerialSite[] {
  const scope = resolveAerialHouse(house);
  const mode = resolveAerialStyle(style);
  const groundOnly = resolveSpectatorOnly(spectatorOnly);
  const season = resolveAerialWindow(window);
  const order = SITE_ORDER[scope];
  const calmFirst = season === 'winter_crisp_calm_windows' || season === 'spring_gusty_weather_flex';
  const ranked = UTAH_AERIAL_SITES.map((site, index) => ({ site, index })).filter(({ site }) => {
    if (groundOnly && !site.spectator) return false;
    if (mode !== 'all' && !(site.styles as readonly string[]).includes(mode)) return false;
    return true;
  });
  ranked.sort((left, right) => {
    if (calmFirst) {
      const spec = Number(right.site.spectator) - Number(left.site.spectator);
      if (spec !== 0) return spec;
    }
    return nearRank(order, left.site.id, left.index) - nearRank(order, right.site.id, right.index);
  });
  return ranked.map(({ site }) => site);
}

export function aerialStorageKey(house: unknown): string {
  return AERIAL_STORAGE_PREFIX + ':' + resolveAerialHouse(house);
}

export function defaultAerialState(house: unknown, month?: number): AerialFlightState {
  const scope = resolveAerialHouse(house);
  return {
    v: AERIAL_STORAGE_VERSION,
    house: scope,
    spotIds: [],
    groupSize: clampAerialGroup(scope, DEFAULT_AERIAL_GROUP),
    style: 'all',
    spectatorOnly: false,
    window: monthToAerialWindow(month),
    note: '',
  };
}

/** Drop any sentence that carries a secret, a phone, a price, a rating, a sales pitch, a foreign clock, or the wrong house. */
export function scrubAerialNote(house: unknown, value: unknown, max = AERIAL_NOTE_LIMIT): string {
  const scope = resolveAerialHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max >= 0 ? max : AERIAL_NOTE_LIMIT;
  if (limit === 0) return '';
  const source = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  const cleaned = tidy(kept.join(' '));
  if (!/[A-Za-z0-9]/.test(cleaned)) return '';
  return cleaned.slice(0, limit).trim();
}

export function prepareAerialState(input: unknown, month?: number): AerialFlightState {
  const scope = resolveAerialHouse(readField(input, 'house'));
  const base = defaultAerialState(scope, month);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return base;
  const groupField = readField(input, 'groupSize');
  return {
    v: AERIAL_STORAGE_VERSION,
    house: scope,
    spotIds: normalizeSpotIds(readField(input, 'spotIds')),
    groupSize: clampAerialGroup(scope, groupField === undefined ? base.groupSize : groupField),
    style: resolveAerialStyle(readField(input, 'style')),
    spectatorOnly: resolveSpectatorOnly(readField(input, 'spectatorOnly')),
    window: resolveAerialWindow(readField(input, 'window'), month),
    note: scrubAerialNote(scope, readField(input, 'note')),
  };
}

export function toggleAerialSpot(state: AerialFlightState, id: string): AerialFlightState {
  if (!SITE_IDS.has(id)) return state;
  const spotIds = state.spotIds.includes(id) ? state.spotIds.filter((item) => item !== id) : [...state.spotIds, id];
  return { ...state, spotIds };
}

export function formatAerialSheet(input?: unknown, month?: number): string {
  const state = prepareAerialState(input, month);
  const plan = buildAerialPlan(state.house, state.groupSize, state.window, month);
  const inView = orderedAerialSpots(state.house, state.style, state.spectatorOnly, state.window);
  const saved = state.spotIds.flatMap((id) => {
    const site = aerialSite(id);
    return site ? [site] : [];
  });
  const honesty = aerialSeasonHonesty(state.window, month);
  const lines = [
    AERIAL_SHEET_TITLE,
    'House: ' + AERIAL_HOUSE_TITLE[state.house],
    'Stay: ' + plan.rhythm,
    '',
    'Return home',
    plan.staging,
    '',
    'Window: ' + WINDOW_COPY[state.window].label,
    plan.windowDetail,
  ];
  if (honesty && honesty !== plan.windowDetail) lines.push(honesty);
  lines.push(
    '',
    'Style: ' + STYLE_LABEL[state.style],
    'Spectator only: ' + (state.spectatorOnly ? 'yes' : 'no'),
    '',
    'Group size: ' + String(plan.groupSize),
    'Overnight cap: ' + String(plan.maxGroup),
    '',
    'Dawn-watch and wind-layer packing',
  );
  for (const line of plan.gear) lines.push(line.label + ': ' + String(line.count));
  lines.push('Cars for the dawn run: ' + String(plan.vehicles), '', 'Flight parks for this filter');
  if (inView.length === 0) lines.push('None for this filter.');
  else {
    for (const site of inView) lines.push('- ' + site.name, '  ' + site.area, '  ' + site.cue, '  Map: ' + site.mapsUrl);
  }
  lines.push('', 'Saved shortlist');
  if (saved.length === 0) lines.push('None saved yet.');
  else {
    for (const site of saved) lines.push('- ' + site.name, '  ' + site.area, '  ' + site.cue, '  Map: ' + site.mapsUrl);
  }
  lines.push('', AERIAL_SAFETY_TITLE, AERIAL_SAFETY_NOTICE, '', 'Group note', state.note || 'None yet.');
  return lines.join('\n');
}

export function loadAerialPlan(
  storage: AerialStorage | null | undefined,
  house: unknown,
  month?: number,
): LoadedAerialPlan {
  const scope = resolveAerialHouse(house);
  const fallback = defaultAerialState(scope, month);
  if (!storage) return { saved: false, state: fallback };
  let raw: string | null;
  try {
    raw = storage.getItem(aerialStorageKey(scope));
  } catch {
    return { saved: false, state: fallback };
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > AERIAL_STORAGE_LIMIT) {
    return { saved: false, state: fallback };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { saved: false, state: fallback };
    const record = parsed as Record<string, unknown>;
    if (record.v !== AERIAL_STORAGE_VERSION || record.house !== scope) return { saved: false, state: fallback };
    return { saved: true, state: prepareAerialState(record, month) };
  } catch {
    return { saved: false, state: fallback };
  }
}

export function saveAerialPlan(storage: AerialStorage | null | undefined, input: unknown, month?: number): AerialFlightState {
  const state = prepareAerialState(input, month);
  if (!storage) return state;
  const payload = JSON.stringify(state);
  if (payload.length > AERIAL_STORAGE_LIMIT) return state;
  try {
    storage.setItem(aerialStorageKey(state.house), payload);
  } catch {
    // The planner still works on screen when storage is blocked.
  }
  return state;
}

export function resetAerialPlan(storage: AerialStorage | null | undefined, house: unknown, month?: number): AerialFlightState {
  const scope = resolveAerialHouse(house);
  const next = defaultAerialState(scope, month);
  if (!storage) return next;
  try {
    storage.removeItem(aerialStorageKey(scope));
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
    if (typeof item !== 'string' || !SITE_IDS.has(item) || ids.includes(item)) continue;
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
  const special = new Set(['.', '*', '+', '?', '^', String.fromCharCode(36), '{', '}', '(', ')', '|', '[', ']', '\\']);
  let out = '';
  for (const char of phrase) out += special.has(char) ? '\\' + char : char;
  return out;
}

function amenityPattern(house: AerialHouseScope): RegExp {
  const phrases = [...WRONG_AMENITY[house]].sort((left, right) => right.length - left.length).map(escapeRegExp);
  return new RegExp('\\b(?:' + phrases.join('|') + ')\\b', 'i');
}

function phonePattern(): RegExp {
  return /(?:\+?\d{1,2}[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}|\b801\s*[-.]/;
}

function pricePattern(): RegExp {
  const dollar = String.fromCharCode(36);
  return new RegExp('(?:\\' + dollar + '\\s*\\d|\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*(?:dollars|usd)\\b)', 'i');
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
  return new RegExp('\\b(?:' + parts.join('|') + ')\\b', 'i');
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b|\b(?:wi-?fi|wifi)\b|\bpasswords?\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
}

function weightPattern(): RegExp {
  return /\b\d+(?:\.\d+)?\s*(?:lbs?|pounds?|kilograms?|kg)\b|\b(?:weight\s+(?:limit|cutoff|cap|maximum|max)|max(?:imum)?\s+weight)\b/i;
}

function ratingPattern(): RegExp {
  return /\b(?:rated|rating|reviews?)\b|\b\d(?:\.\d)?\s*-?\s*stars?\b|\bfive\s+stars\b/i;
}

function addressPattern(): RegExp {
  return /\b\d{1,6}\s+[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,4}\s+(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|circle|cir|court|ct)\b/i;
}

function clockTokens(sentence: string): string[] {
  return sentence.match(/\b\d{1,2}:\d{2}\s*(?:a\.m\.|p\.m\.|am|pm)?\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b|\b\d{1,2}\s*o['’]?clock\b/gi) ?? [];
}

function normClock(value: string): string {
  return value.toLowerCase().replace(/\./g, '').replace(/\s+/g, '');
}

function allowedClocks(house: AerialHouseScope): Set<string> {
  const set = new Set<string>();
  for (const id of aerialHouses(house)) {
    const stay = houseStay(id);
    set.add(normClock(stay.checkIn));
    set.add(normClock(stay.checkOut));
  }
  return set;
}

function hasForeignClock(sentence: string, house: AerialHouseScope): boolean {
  const allowed = allowedClocks(house);
  return clockTokens(sentence).some((token) => !allowed.has(normClock(token)));
}

function sentenceBlocked(sentence: string, house: AerialHouseScope): boolean {
  return (
    amenityPattern(house).test(sentence) ||
    phonePattern().test(sentence) ||
    pricePattern().test(sentence) ||
    bookingPattern().test(sentence) ||
    secretPattern().test(sentence) ||
    hasForeignClock(sentence, house) ||
    weightPattern().test(sentence) ||
    ratingPattern().test(sentence) ||
    addressPattern().test(sentence)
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
