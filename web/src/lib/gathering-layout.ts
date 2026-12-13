/**
 * Reunion, wedding, and group gathering zones with a weather pivot.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. Quiet hours come from
 * `quietHoursSentence`. Parking lines come from `houseStay`. Zone names are
 * citations of `houseProfile` and the River unit names, so a sauna, a pergola,
 * or a stone fireplace appears only when that listing already says so.
 *
 * The sheet is a coordination note for the family or for Nora. It does not
 * send a request. Pure functions never touch the DOM. Persistence goes through
 * a Storage-shaped adapter and swallows quota and privacy errors.
 */

import { PROVISION_HOUSE_LABEL } from './canyon-provisions';
import { houseProfile } from './house-catalog';
import { houseRules, quietHoursSentence } from './house-rules';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

export const GATHERING_STORAGE_PREFIX = 'uml-gathering-layout-v1';

export const GATHERING_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export type GatheringHouse = (typeof GATHERING_HOUSES)[number];

export const WEATHER_MODES = ['clear_sky', 'rain_or_snow'] as const;

export type WeatherMode = (typeof WEATHER_MODES)[number];

export const GATHERING_STYLES = [
  'reunion_dinner',
  'welcome_reception',
  'apres_mixer',
  'team_workshop',
  'morning_brunch',
] as const;

export type GatheringStyle = (typeof GATHERING_STYLES)[number];

export const ZONE_PURPOSES = ['anchor', 'meal', 'lounge', 'play', 'grounds', 'retreat'] as const;

export type ZonePurpose = (typeof ZONE_PURPOSES)[number];

export const ZONE_PLACEMENTS = ['indoor', 'outdoor'] as const;

export type ZonePlacement = (typeof ZONE_PLACEMENTS)[number];

export const ZONE_STATUSES = ['outdoor_open', 'indoor_open', 'pivoted'] as const;

export type ZoneStatus = (typeof ZONE_STATUSES)[number];

export const WEATHER_MODE_LABEL: Record<WeatherMode, string> = {
  clear_sky: 'Clear sky',
  rain_or_snow: 'Rain or snow',
};

export const GATHERING_STYLE_LABEL: Record<GatheringStyle, string> = {
  reunion_dinner: 'Reunion dinner',
  welcome_reception: 'Welcome reception',
  apres_mixer: 'Après mixer',
  team_workshop: 'Team workshop',
  morning_brunch: 'Morning brunch',
};

export const ZONE_PURPOSE_LABEL: Record<ZonePurpose, string> = {
  anchor: 'Anchor gathering',
  meal: 'Meal gathering',
  lounge: 'Quieter lounge',
  play: 'Social and games',
  grounds: 'Outdoor grounds',
  retreat: 'Quiet retreat',
};

export const GATHERING_ASK_NORA = 'Ask Nora before planning day-visitors or organized events.';

export const DAY_VISITOR_LINE = 'Day visitors are outside the published overnight count.';

export const CARPOOL_LINE = 'Carpool when the driveway fills. This planner does not count parking stalls.';

export const CAPTAIN_LIMIT = 48;

export const NOTE_LIMIT = 180;

export const SHEET_HEADING = 'Gathering and quiet-hours coordination sheet';

export const SHEET_CLOSING = 'This sheet is a coordination note for the group. It does not send a request.';

export const SHEET_SHARE = 'Paste it into the family text or send it to Nora.';

const STORAGE_VERSION = 1;
const MAX_STORAGE_CHARS = 20000;
const DOLLAR = String.fromCharCode(36);
const UTAH_PREFIXES = ['801', '435'] as const;
const UNASSIGNED_CAPTAIN = 'Unassigned';

const NOTE_BLOCK: Record<HouseId, RegExp> = {
  river: /pergola|\bcasita\b|stone fireplace|barbecue grill|fenced yard/i,
  ranch: /sauna|provo river|stone fireplace|barbecue grill|heated game garage|recreation wing|\bbarrel\b/i,
  lindon: /sauna|hot tub|pergola|provo river|\bcasita\b|heated game garage|game room|\bbarrel\b|recreation wing/i,
};

type ZoneSeed = {
  id: string;
  house: HouseId;
  title: string;
  purpose: ZonePurpose;
  placement: ZonePlacement;
  pivotTo: string | null;
  weatherHold: boolean;
  nameInListing: RegExp;
  exact: readonly string[];
  patterns: readonly RegExp[];
};

const ZONE_SEEDS: readonly ZoneSeed[] = [
  {
    id: 'river-main-lodge',
    house: 'river',
    title: 'Main Lodge kitchen and great room',
    purpose: 'anchor',
    placement: 'indoor',
    pivotTo: null,
    weatherHold: true,
    nameInListing: /main lodge|great room/i,
    exact: ['Main Lodge', 'River Main Lodge', 'Two kitchens', 'Great room with a fireplace', 'Dining for the full group', 'Dedicated workspace'],
    patterns: [/great room with a fireplace, a dining table/i, /main kitchen with a long island/i],
  },
  {
    id: 'river-recreation-wing',
    house: 'river',
    title: 'Recreation Wing',
    purpose: 'lounge',
    placement: 'indoor',
    pivotTo: null,
    weatherHold: false,
    nameInListing: /recreation wing|recreation room/i,
    exact: ['Recreation Wing', 'River Recreation Wing', 'The recreation wing', 'Recreation room and den'],
    patterns: [/second kitchen in the recreation wing/i],
  },
  {
    id: 'river-game-garage',
    house: 'river',
    title: 'Heated game garage',
    purpose: 'play',
    placement: 'indoor',
    pivotTo: null,
    weatherHold: true,
    nameInListing: /game garage/i,
    exact: ['Heated game garage', 'A heated game garage'],
    patterns: [/games and river gear/i],
  },
  {
    id: 'river-grounds',
    house: 'river',
    title: 'Riverside grounds',
    purpose: 'grounds',
    placement: 'outdoor',
    pivotTo: 'river-main-lodge',
    weatherHold: false,
    nameInListing: /provo river frontage|barrel sauna|river frontage at vivian park/i,
    exact: ['Provo River frontage', 'Hot tub', 'Barrel sauna', 'Fire pit', 'Hot tub and barrel sauna', 'On the Provo River'],
    patterns: [/River frontage at Vivian Park/i, /river running past/i],
  },
  {
    id: 'ranch-main-floor',
    house: 'ranch',
    title: 'Main floor kitchen and living room',
    purpose: 'anchor',
    placement: 'indoor',
    pivotTo: null,
    weatherHold: true,
    nameInListing: /main floor holds the kitchen/i,
    exact: ['Full kitchen with a wide island', 'Dining table for the group', 'Stainless appliances'],
    patterns: [/main floor holds the kitchen, the dining table, and a living room with a brick fireplace/i],
  },
  {
    id: 'ranch-game-room',
    house: 'ranch',
    title: 'Game room',
    purpose: 'play',
    placement: 'indoor',
    pivotTo: null,
    weatherHold: true,
    nameInListing: /game room/i,
    exact: ['Pool table', 'Stand-up arcade', 'Theater seating and a bar'],
    patterns: [/lower level is the fun one/i],
  },
  {
    id: 'ranch-casita',
    house: 'ranch',
    title: 'Detached casita',
    purpose: 'retreat',
    placement: 'indoor',
    pivotTo: null,
    weatherHold: false,
    nameInListing: /\bcasita\b/i,
    exact: ['Casita', 'Detached, off the garage'],
    patterns: [/own bath and kitchenette/i],
  },
  {
    id: 'ranch-pergola-lawn',
    house: 'ranch',
    title: 'Lawn and pergola',
    purpose: 'grounds',
    placement: 'outdoor',
    pivotTo: 'ranch-game-room',
    weatherHold: false,
    nameInListing: /pergola|fenced yard and lawn/i,
    exact: ['Hot tub under a pergola', 'Gas fire pit with seating', 'Fenced yard and lawn', 'Patio furniture', 'Hot tub and fire pit'],
    patterns: [/timber pergola/i],
  },
  {
    id: 'lindon-living-room',
    house: 'lindon',
    title: 'Living room with stone fireplace',
    purpose: 'lounge',
    placement: 'indoor',
    pivotTo: null,
    weatherHold: true,
    nameInListing: /stone fireplace/i,
    exact: ['Stone fireplace', 'Living room'],
    patterns: [/stone fireplace in the living room/i],
  },
  {
    id: 'lindon-kitchen',
    house: 'lindon',
    title: 'Kitchen and coffee station',
    purpose: 'meal',
    placement: 'indoor',
    pivotTo: null,
    weatherHold: false,
    nameInListing: /full kitchen|coffee and tea station/i,
    exact: ['Full kitchen', 'Coffee and tea station'],
    patterns: [/kitchen window/i],
  },
  {
    id: 'lindon-yard',
    house: 'lindon',
    title: 'Fenced yard and porch',
    purpose: 'grounds',
    placement: 'outdoor',
    pivotTo: 'lindon-living-room',
    weatherHold: false,
    nameInListing: /fenced yard/i,
    exact: ['Fenced yard', 'Covered front porch', 'Private balcony with bistro seating', 'Barbecue grill'],
    patterns: [],
  },
];

type StyleTarget = {
  clearAnchor: string;
  clearSupport: string;
  rainAnchor: string;
  rainSupport: string;
};

const STYLE_TARGETS: Record<GatheringHouse, Record<GatheringStyle, StyleTarget>> = {
  river: {
    reunion_dinner: targets('river-main-lodge', 'river-recreation-wing', 'river-main-lodge', 'river-game-garage'),
    welcome_reception: targets('river-grounds', 'river-main-lodge', 'river-main-lodge', 'river-game-garage'),
    apres_mixer: targets('river-game-garage', 'river-recreation-wing', 'river-game-garage', 'river-recreation-wing'),
    team_workshop: targets('river-main-lodge', 'river-recreation-wing', 'river-main-lodge', 'river-recreation-wing'),
    morning_brunch: targets('river-main-lodge', 'river-grounds', 'river-main-lodge', 'river-recreation-wing'),
  },
  ranch: {
    reunion_dinner: targets('ranch-main-floor', 'ranch-game-room', 'ranch-main-floor', 'ranch-game-room'),
    welcome_reception: targets('ranch-pergola-lawn', 'ranch-main-floor', 'ranch-main-floor', 'ranch-game-room'),
    apres_mixer: targets('ranch-game-room', 'ranch-casita', 'ranch-game-room', 'ranch-casita'),
    team_workshop: targets('ranch-main-floor', 'ranch-casita', 'ranch-main-floor', 'ranch-casita'),
    morning_brunch: targets('ranch-main-floor', 'ranch-pergola-lawn', 'ranch-main-floor', 'ranch-game-room'),
  },
  lindon: {
    reunion_dinner: targets('lindon-kitchen', 'lindon-living-room', 'lindon-kitchen', 'lindon-living-room'),
    welcome_reception: targets('lindon-yard', 'lindon-living-room', 'lindon-living-room', 'lindon-kitchen'),
    apres_mixer: targets('lindon-living-room', 'lindon-kitchen', 'lindon-living-room', 'lindon-kitchen'),
    team_workshop: targets('lindon-living-room', 'lindon-kitchen', 'lindon-living-room', 'lindon-kitchen'),
    morning_brunch: targets('lindon-kitchen', 'lindon-yard', 'lindon-kitchen', 'lindon-living-room'),
  },
  together: {
    reunion_dinner: targets('river-main-lodge', 'ranch-main-floor', 'river-main-lodge', 'ranch-game-room'),
    welcome_reception: targets('river-grounds', 'ranch-pergola-lawn', 'river-main-lodge', 'ranch-game-room'),
    apres_mixer: targets('river-game-garage', 'ranch-game-room', 'river-game-garage', 'ranch-game-room'),
    team_workshop: targets('river-main-lodge', 'ranch-casita', 'river-main-lodge', 'ranch-main-floor'),
    morning_brunch: targets('river-main-lodge', 'ranch-main-floor', 'river-main-lodge', 'ranch-main-floor'),
  },
};

export type GatheringZone = {
  id: string;
  house: HouseId;
  title: string;
  purpose: ZonePurpose;
  placement: ZonePlacement;
  pivotTo: string | null;
  weatherHold: boolean;
  published: readonly string[];
  quietBoundary: string | null;
};

export type ZoneNote = {
  captain: string;
  note: string;
};

export type GatheringPlan = {
  house: GatheringHouse;
  weather: WeatherMode;
  style: GatheringStyle;
  assignments: Record<string, ZoneNote>;
};

export type GatheringInput = {
  house?: unknown;
  weather?: unknown;
  style?: unknown;
  assignments?: unknown;
};

/** Methods we use from a key-value store. Callers may pass the browser store. Failures stay inside the loaders. */
export type GatheringStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type LayoutRecommendation = {
  anchor: GatheringZone;
  support: GatheringZone;
  sentence: string;
};

export function isGatheringHouse(value: unknown): value is GatheringHouse {
  return typeof value === 'string' && (GATHERING_HOUSES as readonly string[]).includes(value);
}

export function isWeatherMode(value: unknown): value is WeatherMode {
  return typeof value === 'string' && (WEATHER_MODES as readonly string[]).includes(value);
}

export function isGatheringStyle(value: unknown): value is GatheringStyle {
  return typeof value === 'string' && (GATHERING_STYLES as readonly string[]).includes(value);
}

export function gatheringHouseLabel(house: GatheringHouse): string {
  return PROVISION_HOUSE_LABEL[house];
}

/** Together is the River House and the Ranch House. The Lindon House stays out of that scope. */
export function gatheringHousesIn(house: GatheringHouse): HouseId[] {
  if (house === 'together') return ['river', 'ranch'];
  return [house];
}

/** Published overnight count. Together is the Ranch plus the River, never a third copy of the sum. */
export function gatheringSleeps(house: GatheringHouse): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

export function gatheringStorageKey(house: GatheringHouse): string {
  return `${GATHERING_STORAGE_PREFIX}:${house}`;
}

export function gatheringTextViolations(text: string): string[] {
  const hits: string[] = [];
  if (text.includes(DOLLAR)) hits.push('price');
  if (UTAH_PREFIXES.some((prefix) => text.includes(`${prefix}-`))) hits.push('phone');
  if (/\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/.test(text)) hits.push('phone');
  if (/door\s*code/i.test(text)) hits.push('door-code');
  if (/wi-?fi|\bwifi\b/i.test(text)) hits.push('wifi');
  if (/password/i.test(text)) hits.push('password');
  if (/book\s+now|instantly\s+book|pay\s+now/i.test(text)) hits.push('booking');
  if (/\b\d+\s+(chairs|tables|stalls|seats)\b/i.test(text)) hits.push('count');
  if (/banquet|rental chairs|chair rental/i.test(text)) hits.push('banquet');
  return hits;
}

export function isGatheringPublic(text: string): boolean {
  return text.trim().length > 0 && gatheringTextViolations(text).length === 0;
}

export function publicGatheringText(value: unknown, max: number, house?: HouseId): string {
  if (typeof value !== 'string') return '';
  const text = value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text || !isGatheringPublic(text)) return '';
  if (house && NOTE_BLOCK[house].test(text)) return '';
  const limit = Number.isInteger(max) && max > 0 ? max : 0;
  return text.slice(0, limit);
}

export function formatQuietClock(sentence: string): string {
  const match = sentence.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s+to\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
  if (!match) return sentence.trim();
  const startHour = match[1];
  const startMeridiem = match[3];
  const endHour = match[4];
  const endMeridiem = match[6];
  if (!startHour || !startMeridiem || !endHour || !endMeridiem) return sentence.trim();
  const clock = (hour: string, minute: string | undefined, meridiem: string) =>
    `${Number(hour)}:${minute ?? '00'} ${meridiem.toUpperCase()}`;
  return `${clock(startHour, match[2], startMeridiem)} \u2013 ${clock(endHour, match[5], endMeridiem)}`;
}

export function quietHoursClock(house: HouseId): string {
  return formatQuietClock(quietHoursSentence(house));
}

export function gatheringQuietClock(house: GatheringHouse): string {
  const rows = gatheringHousesIn(house).map((id) => ({ label: gatheringHouseLabel(id), clock: quietHoursClock(id) }));
  const clocks = rows.map((row) => row.clock).filter((clock) => clock.length > 0);
  const unique = [...new Set(clocks)];
  if (unique.length === 1) return unique[0] ?? '';
  return rows
    .filter((row) => row.clock.length > 0)
    .map((row) => `${row.label} ${row.clock}`)
    .join('; ');
}

export function gatheringQuietSentence(house: GatheringHouse): string {
  const sentences = gatheringHousesIn(house)
    .map((id) => quietHoursSentence(id).trim())
    .filter((sentence) => sentence.length > 0 && isGatheringPublic(sentence));
  return [...new Set(sentences)].join(' ');
}

export function gatheringGuard(house: GatheringHouse): string {
  const rules: string[] = [];
  for (const id of gatheringHousesIn(house)) {
    for (const line of partySentences(id)) {
      if (!rules.includes(line)) rules.push(line);
    }
  }
  return [...rules, GATHERING_ASK_NORA, DAY_VISITOR_LINE].join(' ');
}

export function gatheringParking(house: GatheringHouse): string[] {
  const lines = gatheringHousesIn(house).flatMap((id) => {
    const parking = houseStay(id).parking.trim();
    if (!isGatheringPublic(parking)) return [];
    if (house === 'together') return [`${gatheringHouseLabel(id)}: ${parking}`];
    return [parking];
  });
  return [...lines, CARPOOL_LINE];
}

/** Published setting for one house. Together leaves the Lindon House out, including its city line. */
export function gatheringSetting(house: GatheringHouse): string {
  if (house === 'together') return '';
  const setting = houseProfile(house).setting.trim();
  return isGatheringPublic(setting) ? setting : '';
}

export function capacityLine(house: GatheringHouse): string {
  const sleeps = gatheringSleeps(house);
  const label = gatheringHouseLabel(house);
  const verb = house === 'together' ? 'sleep' : 'sleeps';
  return `${label} ${verb} ${sleeps}.`;
}

/** Published profile lines that are safe to show a guest. Parking counts and Wi-Fi stay off this list. */
export function listingLines(house: HouseId): string[] {
  const profile = houseProfile(house);
  const chunks = [
    profile.tagline,
    profile.scale,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    profile.setting,
  ];
  if (house === 'river') {
    for (const unit of RIVER_UNIT_DETAIL) chunks.push(unit.name);
  }
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const chunk of chunks) {
    for (const part of chunk.split(/(?<=\.)\s+/)) {
      const line = part.trim();
      if (!line || seen.has(line) || !zoneLineOk(line)) continue;
      seen.add(line);
      lines.push(line);
    }
  }
  return lines;
}

export function gatheringZones(house: GatheringHouse): GatheringZone[] {
  const allowed = new Set(gatheringHousesIn(house));
  return ZONE_SEEDS.flatMap((seed) => (allowed.has(seed.house) ? buildZone(seed) : []));
}

export function zoneStatus(zone: GatheringZone, weather: WeatherMode): ZoneStatus {
  if (zone.placement === 'outdoor') return weather === 'rain_or_snow' ? 'pivoted' : 'outdoor_open';
  return 'indoor_open';
}

export function zoneStatusLine(zone: GatheringZone, weather: WeatherMode, zones: readonly GatheringZone[]): string {
  if (zone.placement === 'outdoor' && weather === 'rain_or_snow') {
    const target = zones.find((item) => item.id === zone.pivotTo);
    return target ? `Rain or snow pivots this zone indoors to ${target.title}.` : 'Rain or snow pivots this zone indoors.';
  }
  if (zone.placement === 'outdoor') return 'Clear sky keeps this outdoor zone active.';
  if (weather === 'rain_or_snow' && zone.weatherHold) return 'Rain or snow uses this indoor zone.';
  return 'This indoor zone stays available.';
}

export function weatherSummary(plan: GatheringPlan): string {
  const zones = gatheringZones(plan.house);
  const outdoor = zones.filter((zone) => zone.placement === 'outdoor');
  if (plan.weather === 'clear_sky') {
    if (outdoor.length === 0) return 'Clear sky.';
    return `Clear sky keeps these outdoor zones active: ${outdoor.map((zone) => zone.title).join('; ')}.`;
  }
  const moves = outdoor.map((zone) => {
    const target = zones.find((item) => item.id === zone.pivotTo);
    return target ? `${zone.title} pivots indoors to ${target.title}` : `${zone.title} pivots indoors`;
  });
  const holds = zones.filter((zone) => zone.weatherHold).map((zone) => zone.title);
  const holdLine = holds.length > 0 ? ` Indoor pivot: ${holds.join('; ')}.` : '';
  return `Rain or snow. ${moves.join('. ')}.${holdLine}`;
}

export function layoutRecommendation(plan: GatheringPlan): LayoutRecommendation | null {
  const zones = gatheringZones(plan.house);
  const ids = targetIds(plan.house, plan.style, plan.weather);
  const anchor = zones.find((zone) => zone.id === ids.anchor) ?? zones.find((zone) => zone.placement === 'indoor') ?? null;
  if (!anchor) return null;
  let support = zones.find((zone) => zone.id === ids.support && zone.id !== anchor.id) ?? null;
  if (plan.house === 'together') {
    support = zones.find((zone) => zone.id === ids.support && zone.house !== anchor.house) ?? support;
    if (!support || support.house === anchor.house) {
      support = zones.find((zone) => zone.house !== anchor.house) ?? null;
    }
  }
  if (!support) support = zones.find((zone) => zone.id !== anchor.id) ?? null;
  if (!support) return null;
  return { anchor, support, sentence: recommendationSentence(plan, anchor, support) };
}

export function createGatheringPlan(draft?: GatheringInput): GatheringPlan {
  const house = isGatheringHouse(draft?.house) ? draft.house : 'river';
  const weather = isWeatherMode(draft?.weather) ? draft.weather : 'clear_sky';
  const style = isGatheringStyle(draft?.style) ? draft.style : 'reunion_dinner';
  return {
    house,
    weather,
    style,
    assignments: normalizeAssignments(house, draft?.assignments),
  };
}

export function setWeather(plan: GatheringPlan, weather: unknown): GatheringPlan {
  if (!isWeatherMode(weather) || weather === plan.weather) return plan;
  return { ...plan, weather };
}

export function setStyle(plan: GatheringPlan, style: unknown): GatheringPlan {
  if (!isGatheringStyle(style) || style === plan.style) return plan;
  return { ...plan, style };
}

export function assignZone(
  plan: GatheringPlan,
  zoneId: unknown,
  patch: { captain?: unknown; note?: unknown },
): GatheringPlan {
  if (typeof zoneId !== 'string' || !Object.prototype.hasOwnProperty.call(plan.assignments, zoneId)) return plan;
  const zone = gatheringZones(plan.house).find((item) => item.id === zoneId);
  const current = plan.assignments[zoneId];
  if (!zone || !current) return plan;
  return {
    ...plan,
    assignments: {
      ...plan.assignments,
      [zoneId]: {
        captain: patch.captain === undefined ? current.captain : publicGatheringText(patch.captain, CAPTAIN_LIMIT, zone.house),
        note: patch.note === undefined ? current.note : publicGatheringText(patch.note, NOTE_LIMIT, zone.house),
      },
    },
  };
}

export function gatheringSheet(plan: GatheringPlan): string {
  const clean = createGatheringPlan(plan);
  const zones = gatheringZones(clean.house);
  const recommendation = layoutRecommendation(clean);
  const lines: string[] = [
    SHEET_HEADING,
    `House: ${gatheringHouseLabel(clean.house)}`,
    capacityLine(clean.house),
  ];
  const setting = gatheringSetting(clean.house);
  if (setting) lines.push(setting);
  lines.push(`Style: ${GATHERING_STYLE_LABEL[clean.style]}`, `Weather: ${WEATHER_MODE_LABEL[clean.weather]}`);
  if (recommendation) lines.push(recommendation.sentence);
  lines.push(weatherSummary(clean));
  const clock = gatheringQuietClock(clean.house);
  if (clock) lines.push(`Quiet hours: ${clock}`);
  const quiet = gatheringQuietSentence(clean.house);
  if (quiet) lines.push(quiet);
  lines.push(gatheringGuard(clean.house), '', 'Parking');
  for (const line of gatheringParking(clean.house)) lines.push(line);
  lines.push('', 'Zones');
  for (const zone of zones) {
    lines.push(...zoneSheetLines(clean, zone, zones));
    lines.push('');
  }
  lines.push(SHEET_CLOSING, SHEET_SHARE);
  return scrubSheet(lines.join('\n'));
}

export function loadGatheringPlan(storage: GatheringStorage | null | undefined, house: GatheringHouse): GatheringPlan {
  const fallback = createGatheringPlan({ house });
  if (!storage || !isGatheringHouse(house)) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(gatheringStorageKey(house));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || !raw.trim() || raw.length > MAX_STORAGE_CHARS) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== STORAGE_VERSION || record.house !== house) return fallback;
    return createGatheringPlan(record);
  } catch {
    return fallback;
  }
}

export function saveGatheringPlan(storage: GatheringStorage | null | undefined, plan: GatheringPlan): void {
  if (!storage || !isGatheringHouse(plan.house)) return;
  const clean = createGatheringPlan(plan);
  const payload = JSON.stringify({
    v: STORAGE_VERSION,
    house: clean.house,
    weather: clean.weather,
    style: clean.style,
    assignments: clean.assignments,
  });
  try {
    storage.setItem(gatheringStorageKey(clean.house), payload);
  } catch {
    // The plan on screen still works when storage is blocked or full.
  }
}

export function resetGatheringPlan(storage: GatheringStorage | null | undefined, house: GatheringHouse): GatheringPlan {
  const fresh = createGatheringPlan({ house });
  if (!storage || !isGatheringHouse(house)) return fresh;
  try {
    storage.removeItem(gatheringStorageKey(house));
  } catch {
    // A failed delete still returns the clean plan for the screen.
  }
  return fresh;
}

function targets(clearAnchor: string, clearSupport: string, rainAnchor: string, rainSupport: string): StyleTarget {
  return { clearAnchor, clearSupport, rainAnchor, rainSupport };
}

function targetIds(house: GatheringHouse, style: GatheringStyle, weather: WeatherMode): { anchor: string; support: string } {
  const row = STYLE_TARGETS[house][style];
  switch (weather) {
    case 'clear_sky':
      return { anchor: row.clearAnchor, support: row.clearSupport };
    case 'rain_or_snow':
      return { anchor: row.rainAnchor, support: row.rainSupport };
    default: {
      const exhaustive: never = weather;
      return exhaustive;
    }
  }
}

function zoneLineOk(line: string): boolean {
  if (!isGatheringPublic(line)) return false;
  if (/driveway|parking|ev charger|sleeps\s+\d+/i.test(line)) return false;
  if (/\b\d+\s+(chairs|tables|stalls|seats)\b/i.test(line)) return false;
  return true;
}

function partySentences(house: HouseId): string[] {
  const stay = houseRules(house).find((rule) => rule.id === 'stay')?.text ?? '';
  return stay
    .split(/(?<=\.)\s+/)
    .map((part) => part.trim())
    .filter((part) => /part(?:y|ies)|events?/i.test(part) && isGatheringPublic(part));
}

function buildZone(seed: ZoneSeed): GatheringZone[] {
  const corpus = listingLines(seed.house);
  if (!corpus.some((line) => seed.nameInListing.test(line))) return [];
  const published = corpus.filter(
    (line) => seed.exact.some((item) => line === item) || seed.patterns.some((pattern) => pattern.test(line)),
  );
  if (published.length === 0) return [];
  return [
    {
      id: seed.id,
      house: seed.house,
      title: seed.title,
      purpose: seed.purpose,
      placement: seed.placement,
      pivotTo: seed.pivotTo,
      weatherHold: seed.weatherHold,
      published,
      quietBoundary: quietBoundary(seed.house, seed.placement, published),
    },
  ];
}

function quietBoundary(house: HouseId, placement: ZonePlacement, published: readonly string[]): string | null {
  if (placement !== 'outdoor') return null;
  const blob = published.join('\n');
  const tub = /hot tub/i.test(blob);
  const sauna = /sauna/i.test(blob);
  if (house === 'river' && tub && sauna) {
    return 'The hot tub and the barrel sauna stay outside and are not the indoor pivot. Keep them quiet during quiet hours.';
  }
  if (house === 'ranch' && tub && /pergola/i.test(blob) && !sauna) {
    return 'The hot tub under the pergola stays outside and is not the indoor pivot. Keep it quiet during quiet hours.';
  }
  return null;
}

function recommendationSentence(plan: GatheringPlan, anchor: GatheringZone, support: GatheringZone): string {
  const style = GATHERING_STYLE_LABEL[plan.style];
  const quieter = support.purpose === 'retreat' || support.purpose === 'lounge';
  if (plan.house === 'together') {
    const overflow = quieter ? 'quieter overflow' : 'overflow gathering';
    return `${style} anchors at ${gatheringHouseLabel(anchor.house)}, ${anchor.title}. ${gatheringHouseLabel(support.house)}, ${support.title}, is the ${overflow}.`;
  }
  const role = quieter ? 'quieter support' : 'supporting zone';
  return `${style} anchors at ${anchor.title}. ${support.title} is the ${role}.`;
}

function normalizeAssignments(house: GatheringHouse, raw: unknown): Record<string, ZoneNote> {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const notes: Record<string, ZoneNote> = {};
  for (const zone of gatheringZones(house)) {
    const item = source[zone.id];
    const record = item && typeof item === 'object' && !Array.isArray(item) ? (item as Record<string, unknown>) : {};
    notes[zone.id] = {
      captain: publicGatheringText(record.captain, CAPTAIN_LIMIT, zone.house),
      note: publicGatheringText(record.note, NOTE_LIMIT, zone.house),
    };
  }
  return notes;
}

function zoneSheetLines(plan: GatheringPlan, zone: GatheringZone, zones: readonly GatheringZone[]): string[] {
  const note = plan.assignments[zone.id] ?? { captain: '', note: '' };
  const lines: string[] = [];
  if (plan.house === 'together') lines.push(gatheringHouseLabel(zone.house));
  lines.push(zone.title, ZONE_PURPOSE_LABEL[zone.purpose], zoneStatusLine(zone, plan.weather, zones), 'Published listing:');
  for (const line of zone.published) lines.push(line);
  if (zone.quietBoundary) lines.push(zone.quietBoundary);
  lines.push(`Captain: ${note.captain || UNASSIGNED_CAPTAIN}`);
  if (note.note) lines.push(`Note: ${note.note}`);
  return lines;
}

function scrubSheet(text: string): string {
  return text
    .split('\n')
    .filter((line) => line === '' || gatheringTextViolations(line).length === 0)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
