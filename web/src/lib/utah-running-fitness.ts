/**
 * Utah mountain scenic running, trail jogging, and morning fitness routes.
 *
 * Overnight caps come from `SLEEPS` and `SLEEPS_TOGETHER`. Together is the
 * River House plus the Ranch House. The Lindon House is a separate stay.
 * Check-in and check-out are the published `houseStay` clocks. Quiet hours are
 * the published `quietHoursSentence` (house rules keep that clock; the stay
 * record does not export a second copy).
 *
 * Map links are Google search URLs. Copy does not invent a day-pass price, a
 * gym timetable, a phone, a street address, a pace, or a star rating.
 * Saved plans use a Storage-shaped adapter under `uml-utah-running-fitness-v1:<house>`.
 */

import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import { quietHoursSentence } from './house-rules';

/** Published house id, taken from the stay record so this guide cannot invent a fourth house. */
type HouseId = Parameters<typeof houseStay>[0];

export const RUNNING_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type FitnessHouseScope = HouseId | 'together';

export const RUNNING_SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type RunningSeason = (typeof RUNNING_SEASONS)[number];

export const RUNNING_SURFACES = ['paved_path', 'dirt_singletrack', 'high_valley', 'indoor_backup'] as const;
export type RunningSurface = (typeof RUNNING_SURFACES)[number];

export const RUNNING_EFFORTS = ['easy_shakeout', 'steady_miles', 'trail_hills', 'indoor_backup'] as const;
export type RunningEffort = (typeof RUNNING_EFFORTS)[number];

/** A missing or out-of-range month stays on the open-trail season. The safety notice still covers ice and mud. */
export const RUNNING_SEASON_FALLBACK: RunningSeason = 'summer';

export const RUNNING_STORAGE_PREFIX = 'uml-utah-running-fitness-v1';
export const RUNNING_STORAGE_VERSION = 1;
export const RUNNING_STORAGE_LIMIT = 12000;
export const RUNNING_NOTE_LIMIT = 800;
export const RUNNING_DEFAULT_RUNNERS = 2;

export const RUNNING_SHEET_TITLE = 'Morning Run Sheet';

export const RUNNING_ELEVATION_NOTICE =
  'Elevation and hydration: Utah Valley and Provo Canyon sit well above sea level. Ease pace for the first 24–48 hours, hydrate with electrolytes, and expect thin, dry mountain air.';

export const RUNNING_SURFACE_NOTICE =
  'Seasonal surface and visibility: check for black ice in shaded canyon segments in winter and spring, respect muddy-trail closures on dirt foothill singletrack (turn back if leaving footprints), wear reflective gear and a headlamp for dawn runs, yield properly on shared bike and foot parkways, and verify indoor rec-center drop-in policies and Sunday hours directly before driving.';

export const RUNNING_SAFETY_NOTICE = `${RUNNING_ELEVATION_NOTICE}\n${RUNNING_SURFACE_NOTICE}`;

export const RUNNING_HOUSE_LABEL: Record<FitnessHouseScope, string> = {
  river: 'River House, Provo Canyon',
  ranch: 'Ranch House, Lindon foothills',
  lindon: 'Lindon House, Lindon',
  together: 'River House and Ranch House',
};

export const RUNNING_SURFACE_LABEL: Record<RunningSurface, string> = {
  paved_path: 'Paved path',
  dirt_singletrack: 'Dirt singletrack',
  high_valley: 'High valley',
  indoor_backup: 'Indoor backup',
};

export const RUNNING_EFFORT_LABEL: Record<RunningEffort, string> = {
  easy_shakeout: 'Easy shakeout',
  steady_miles: 'Steady miles',
  trail_hills: 'Trail hills',
  indoor_backup: 'Indoor backup',
};

export const RUNNING_EFFORT_NOTE: Record<RunningEffort, string> = {
  easy_shakeout:
    'Keep the first outing easy while you adjust to altitude. A short paved shakeout is enough while the air still feels thin.',
  steady_miles: 'Steady paved or valley miles once the group is moving well. Carry electrolytes and run by effort.',
  trail_hills:
    'Dirt singletrack or higher valley loops. Wear trail shoes. Turn back if you are leaving footprints on a muddy trail.',
  indoor_backup:
    'Indoor track, gym, or lap pool backup. Verify the live drop-in policy and Sunday hours before you drive.',
};

export type RunningSeasonGuide = {
  id: RunningSeason;
  label: string;
  span: string;
  summary: string;
};

export const RUNNING_SEASON_GUIDE: Record<RunningSeason, RunningSeasonGuide> = {
  winter: {
    id: 'winter',
    label: 'Winter',
    span: 'November through March',
    summary:
      'Shaded canyon pavement can hold black ice, and dirt foothill singletrack is often snow, ice, or mud. Prefer a dry paved valley path, or use an indoor backup. Turn back if you are leaving footprints.',
  },
  spring: {
    id: 'spring',
    label: 'Spring',
    span: 'April and May',
    summary:
      'Dawn can still find black ice in shaded canyon segments. Foothill dirt is often muddy. Stay on paved paths until the tread is firm, and turn back if you are leaving footprints.',
  },
  summer: {
    id: 'summer',
    label: 'Summer',
    span: 'June through August',
    summary:
      'Start early. Valley paths are exposed to sun and wind, canyon shade is cooler, and the air is still thin and dry. Carry electrolytes. Leave dirt singletrack alone after rain.',
  },
  autumn: {
    id: 'autumn',
    label: 'Autumn',
    span: 'September and October',
    summary:
      'Cooler dawn miles and a shorter daylight window. Pack a reflective layer and a headlamp. Canyon shade can ice after a freeze, and storms turn foothill dirt muddy.',
  },
};

export type RunningRoute = {
  id: string;
  name: string;
  surface: RunningSurface;
  surfaceLabel: string;
  summary: string;
  note: string;
  query: string;
  mapUrl: string;
};

export type RunningLaunch = {
  title: string;
  intro: string;
  cues: readonly string[];
};

export type RunningStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type RunningDraft = {
  v: typeof RUNNING_STORAGE_VERSION;
  house: FitnessHouseScope;
  season: RunningSeason;
  surface: RunningSurface;
  effort: RunningEffort;
  runners: number;
  routeIds: string[];
  note: string;
};

export type RunningDraftInput = {
  house?: unknown;
  month?: unknown;
  season?: unknown;
  surface?: unknown;
  effort?: unknown;
  runners?: unknown;
  routeIds?: unknown;
  note?: unknown;
};

export type LoadedRunningDraft = {
  saved: boolean;
  draft: RunningDraft;
};

export type RunningScrubOptions = {
  effort?: unknown;
  routeIds?: unknown;
};

export type RunnerKit = {
  house: FitnessHouseScope;
  houseLabel: string;
  runners: number;
  sleepCap: number;
  effort: RunningEffort;
  effortLabel: string;
  includesSwimwear: boolean;
  includesHotTub: boolean;
  includesSauna: boolean;
  items: readonly string[];
};

const LAP_POOL_ROUTE_ID = 'provo-recreation-center';

export function runningMapSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function route(seed: Omit<RunningRoute, 'mapUrl' | 'surfaceLabel'>): RunningRoute {
  return {
    ...seed,
    surfaceLabel: RUNNING_SURFACE_LABEL[seed.surface],
    mapUrl: runningMapSearchUrl(seed.query),
  };
}

export const RUNNING_ROUTES: readonly RunningRoute[] = [
  route({
    id: 'provo-river-parkway-canyon',
    name: 'Provo River Parkway (Canyon Segment — Vivian Park to Bridal Veil / Canyon Mouth)',
    surface: 'paved_path',
    summary:
      'Paved scenic river grade through Provo Canyon, from Vivian Park toward Bridal Veil and the canyon mouth. Shaded stretches can hold ice in winter.',
    note: 'Icy winter shade is the caution on this canyon segment. Yield to people on bikes and on foot.',
    query: 'Provo River Parkway Vivian Park Bridal Veil Provo Canyon Utah',
  }),
  route({
    id: 'murdock-canal',
    name: 'Murdock Canal Trail (Lindon / Orem / Pleasant Grove)',
    surface: 'paved_path',
    summary:
      'Paved multi-use corridor with gentle rolling miles along the Lindon, Orem, and Pleasant Grove bench.',
    note: 'Shared with people on bikes and on foot. Yield and keep a predictable line.',
    query: 'Murdock Canal Trail Lindon Orem Pleasant Grove Utah',
  }),
  route({
    id: 'bonneville-shoreline-lindon',
    name: 'Bonneville Shoreline Trail — Lindon / Grove Creek Foothills',
    surface: 'dirt_singletrack',
    summary:
      'Dirt singletrack trail run on the Lindon and Grove Creek foothills. Wear trail shoes and practice muddy-trail stewardship.',
    note: 'Turn back if you are leaving footprints. Do not rut a soft trail.',
    query: 'Bonneville Shoreline Trail Lindon Grove Creek Utah',
  }),
  route({
    id: 'utah-lake-shoreline',
    name: 'Utah Lake Shoreline Paved Trail (Provo / Vineyard)',
    surface: 'paved_path',
    summary:
      'Flat valley tempo miles on a paved shoreline path in Provo and Vineyard. The path is exposed to sun and wind.',
    note: 'A valley tempo option when you want flat pavement. Start early on bright days and carry electrolytes.',
    query: 'Utah Lake Shoreline Trail Provo Vineyard Utah',
  }),
  route({
    id: 'soldier-hollow-midway',
    name: 'Soldier Hollow / Midway Valley Scenic Roads and Paths',
    surface: 'high_valley',
    summary: 'Higher-elevation endurance loops on scenic roads and paths around Soldier Hollow and Midway.',
    note: 'This valley sits higher than Utah Valley. Expect cooler air and a longer season of snow and ice.',
    query: 'Soldier Hollow Midway Utah',
  }),
  route({
    id: LAP_POOL_ROUTE_ID,
    name: 'Provo Recreation Center',
    surface: 'indoor_backup',
    summary:
      'Indoor track, gym, and lap pool backup in Provo. Verify the live drop-in policy and Sunday hours before you drive.',
    note: 'A lap-pool and indoor-track backup when the canyon or the foothills are a poor surface.',
    query: 'Provo Recreation Center Provo Utah',
  }),
  route({
    id: 'orem-family-fitness',
    name: 'Orem Family Fitness Center',
    surface: 'indoor_backup',
    summary:
      'Indoor track and gym backup in Orem. Verify the live drop-in rules and Sunday hours before you drive.',
    note: 'Use this when the canyon or the foothills are icy, muddy, or still dark. Confirm the live drop-in rules before you drive.',
    query: 'Orem Family Fitness Center Orem Utah',
  }),
];

export const RUNNING_LAUNCH: Record<FitnessHouseScope, RunningLaunch> = {
  river: {
    title: 'River House launch and recovery',
    intro:
      'You are at the River House in Provo Canyon, with immediate access to the Provo River Parkway corridor.',
    cues: [
      'Stage muddy or icy trail shoes in the heated game garage.',
      'Recover after the run in the hot tub and the barrel sauna.',
    ],
  },
  ranch: {
    title: 'Ranch House launch and recovery',
    intro:
      'You are at the Ranch House in the Lindon foothills, with fast access to the Murdock Canal Trail and the Bonneville Shoreline Trail.',
    cues: [
      'The Murdock Canal Trail is the paved path. The Bonneville Shoreline Trail is the foothill singletrack.',
      'Stretch on the fenced yard lawn.',
      'Soak in the pergola hot tub, or recover quietly in the detached casita.',
    ],
  },
  lindon: {
    title: 'Lindon House launch and recovery',
    intro:
      'You are at the Lindon House in Lindon, with quick valley access to the Murdock Canal Trail, local Lindon paths, and valley recreation centers.',
    cues: [
      'Kick running shoes off on the covered porch.',
      'Stretch in the fenced yard.',
      'Refuel at the kitchen and coffee station by the stone fireplace.',
    ],
  },
  together: {
    title: 'River House and Ranch House launch and recovery',
    intro:
      'You are using the River House and the Ranch House together. This stay leaves the Lindon House out.',
    cues: [
      'From the River House, the Provo River Parkway corridor in Provo Canyon is the immediate launch. Stage muddy or icy trail shoes in the heated game garage, then recover in the hot tub and the barrel sauna.',
      'From the Ranch House, the Murdock Canal Trail and the Bonneville Shoreline Trail foothills are the fast launch. Stretch on the fenced yard lawn, soak in the pergola hot tub, or recover quietly in the detached casita.',
    ],
  },
};

type AmenityBan = { id: string; pattern: RegExp };

const AMENITY_BANS: Record<FitnessHouseScope, readonly AmenityBan[]> = {
  river: [
    { id: 'fenced-yard', pattern: /\bfenced\s+(?:yard|lawn)\b/i },
    { id: 'pool-table', pattern: /\bpool\s+tables?\b/i },
    { id: 'arcade', pattern: /\barcades?\b/i },
    { id: 'game-room', pattern: /\bgame\s+rooms?\b/i },
    { id: 'casita', pattern: /\bcasitas?\b/i },
    { id: 'pergola', pattern: /\bpergolas?\b/i },
    { id: 'covered-porch', pattern: /\bcovered\s+porch\b/i },
    { id: 'stone-fireplace', pattern: /\bstone\s+fireplace\b/i },
    { id: 'coffee-station', pattern: /\bcoffee\s+station\b/i },
    { id: 'lindon-house', pattern: /\blindon\s+house\b/i },
  ],
  ranch: [
    { id: 'sauna', pattern: /\bsaunas?\b/i },
    { id: 'riverbank', pattern: /\briver\s*banks?\b|\briverfront\b|\briver\s+frontage\b/i },
    { id: 'game-garage', pattern: /\bheated\s+game\s+garage\b/i },
    { id: 'covered-porch', pattern: /\bcovered\s+porch\b/i },
    { id: 'stone-fireplace', pattern: /\bstone\s+fireplace\b/i },
    { id: 'coffee-station', pattern: /\bcoffee\s+station\b/i },
    { id: 'lindon-house', pattern: /\blindon\s+house\b/i },
  ],
  lindon: [
    { id: 'hot-tub', pattern: /\bhot\s*tubs?\b/i },
    { id: 'sauna', pattern: /\bsaunas?\b/i },
    { id: 'swimwear', pattern: /\bswimwear\b|\bswimsuits?\b|\bbathing\s+suits?\b/i },
    { id: 'game-room', pattern: /\bgame\s+rooms?\b/i },
    { id: 'pool-table', pattern: /\bpool\s+tables?\b/i },
    { id: 'arcade', pattern: /\barcades?\b/i },
    { id: 'riverbank', pattern: /\briver\s*banks?\b|\briverfront\b|\briver\s+frontage\b/i },
    { id: 'game-garage', pattern: /\bheated\s+game\s+garage\b/i },
    { id: 'pergola', pattern: /\bpergolas?\b/i },
    { id: 'casita', pattern: /\bcasitas?\b/i },
  ],
  together: [
    { id: 'covered-porch', pattern: /\bcovered\s+porch\b/i },
    { id: 'stone-fireplace', pattern: /\bstone\s+fireplace\b/i },
    { id: 'coffee-station', pattern: /\bcoffee\s+station\b/i },
    { id: 'lindon-house', pattern: /\blindon\s+house\b/i },
  ],
};

const TOGETHER_EXCLUSION = /leaves the Lindon House out/i;

const SWIMWEAR_LINE =
  'Swimwear for the indoor lap pool backup. Verify the live drop-in policy and Sunday hours before you drive.';

const TRAIL_SHOE_LINE = 'Trail shoes for dirt singletrack. Turn back if you are leaving footprints.';

function isListed<T extends string>(value: unknown, list: readonly T[]): value is T {
  return typeof value === 'string' && list.some((item) => item === value);
}

export function normalizeRunningHouse(value: unknown): FitnessHouseScope {
  if (isListed(value, RUNNING_HOUSES)) return value;
  return 'together';
}

export function normalizeRunningSeason(value: unknown): RunningSeason | null {
  if (isListed(value, RUNNING_SEASONS)) return value;
  return null;
}

export function normalizeRunningSurface(value: unknown): RunningSurface {
  if (isListed(value, RUNNING_SURFACES)) return value;
  return 'paved_path';
}

export function normalizeRunningEffort(value: unknown): RunningEffort {
  if (isListed(value, RUNNING_EFFORTS)) return value;
  return 'easy_shakeout';
}

/** November–March winter, April–May spring, June–August summer, September–October autumn. */
export function monthToRunningSeason(month?: number | null): RunningSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return RUNNING_SEASON_FALLBACK;
  if (month === 11 || month === 12 || month <= 3) return 'winter';
  if (month === 4 || month === 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  return 'autumn';
}

export function runningSleepCap(house: unknown): number {
  const scope = normalizeRunningHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampRunners(house: unknown, runners: unknown): number {
  const cap = runningSleepCap(house);
  if (typeof runners !== 'number' || !Number.isFinite(runners)) return 1;
  const whole = Math.trunc(runners);
  if (whole < 1) return 1;
  if (whole > cap) return cap;
  return whole;
}

function resolveRunners(house: FitnessHouseScope, runners: unknown): number {
  if (runners === undefined || runners === null) return clampRunners(house, RUNNING_DEFAULT_RUNNERS);
  return clampRunners(house, runners);
}

function readMonth(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}

function clocksFor(id: HouseId): string {
  const stay = houseStay(id);
  return `Check-in ${stay.checkIn}. Check-out ${stay.checkOut}. ${quietHoursSentence(id)}`;
}

function withQuietCue(clocks: string): string {
  return `${clocks} Slip out quietly during published quiet hours. On a departure morning, finish before the published check-out.`;
}

export function runningStayLine(house: unknown): string {
  const scope = normalizeRunningHouse(house);
  if (scope === 'together') {
    const river = clocksFor('river');
    const ranch = clocksFor('ranch');
    const shared = river === ranch ? river : `River House: ${river} Ranch House: ${ranch}`;
    return `${withQuietCue(shared)} The River House and the Ranch House share these published clocks.`;
  }
  return withQuietCue(clocksFor(scope));
}

export function runningLaunchText(house: unknown): string {
  const scope = normalizeRunningHouse(house);
  const block = RUNNING_LAUNCH[scope];
  return [block.title, block.intro, runningStayLine(scope), ...block.cues].join('\n');
}

export function runningStorageKey(house: unknown): string {
  return `${RUNNING_STORAGE_PREFIX}:${normalizeRunningHouse(house)}`;
}

function allowedRouteIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return RUNNING_ROUTES.map((item) => item.id).filter((id) => picked.has(id));
}

export function lapPoolBackupSelected(effort: unknown, routeIds: unknown): boolean {
  if (normalizeRunningEffort(effort) === 'indoor_backup') return true;
  return allowedRouteIds(routeIds).includes(LAP_POOL_ROUTE_ID);
}

export function routesForSurface(surface: unknown): RunningRoute[] {
  const filter = normalizeRunningSurface(surface);
  return RUNNING_ROUTES.filter((item) => item.surface === filter);
}

export function routeSeasonNote(item: RunningRoute, season: RunningSeason): string {
  if (item.surface === 'indoor_backup') {
    return 'Indoor backup. Verify the live drop-in policy and Sunday hours before you drive.';
  }
  if (season === 'winter') {
    if (item.surface === 'dirt_singletrack') return 'Snow, ice, or mud is common. Turn back if you are leaving footprints.';
    if (item.surface === 'high_valley') {
      return 'Higher elevation holds snow longer. Confirm the roads and paths are clear, or use an indoor backup.';
    }
    if (item.id === 'provo-river-parkway-canyon') {
      return 'Shaded canyon segments can hold black ice. Confirm the pavement is dry before a dawn run.';
    }
    return 'A paved valley path. Run it when the pavement is dry and ice-free.';
  }
  if (season === 'spring') {
    if (item.surface === 'dirt_singletrack') return 'Respect muddy-trail closures. Turn back if you are leaving footprints.';
    if (item.surface === 'high_valley') return 'Snow can linger at this elevation. Confirm the roads and paths are clear before you drive.';
    if (item.id === 'provo-river-parkway-canyon') {
      return 'Shaded canyon segments can still hold black ice at dawn. Confirm the pavement before you run.';
    }
    return 'Paved valley miles once the surface is dry. Dawn can still be cold.';
  }
  if (season === 'summer') {
    if (item.surface === 'dirt_singletrack') return 'Dry tread is the window. After rain, stay off the singletrack so shoes do not rut the trail.';
    if (item.surface === 'high_valley') return 'Higher-elevation endurance miles. Carry electrolytes and start early.';
    if (item.id === 'utah-lake-shoreline') return 'Exposed sun and wind. Start early and carry electrolytes.';
    if (item.id === 'provo-river-parkway-canyon') return 'Canyon shade is cooler than the valley. The air is still thin and dry. Start early.';
    return 'Gentle rolling paved miles. Yield on the shared path and carry electrolytes.';
  }
  if (item.surface === 'dirt_singletrack') return 'Storms turn the tread muddy. Turn back if you are leaving footprints.';
  if (item.surface === 'high_valley') return 'Cooler air and a shorter daylight window. Pack a headlamp. Confirm the roads are clear of ice.';
  if (item.id === 'provo-river-parkway-canyon') return 'Shade can ice after a freeze, and leaves can hide damp pavement. Pack a headlamp.';
  return 'Cooler tempo miles. Wear a reflective layer at dawn.';
}

function countLabel(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function recoveryItems(house: FitnessHouseScope, count: number): readonly string[] {
  const towels = countLabel(count, 'towel', 'towels');
  if (house === 'river') {
    return [
      'Stage muddy or icy trail shoes in the heated game garage.',
      `${towels} for the hot tub and the barrel sauna.`,
    ];
  }
  if (house === 'ranch') {
    return [
      'Stretch on the fenced yard lawn.',
      `${towels} for the pergola hot tub.`,
      'Recover quietly in the detached casita.',
    ];
  }
  if (house === 'lindon') {
    return [
      'Kick running shoes off on the covered porch.',
      'Stretch in the fenced yard.',
      'Refuel at the kitchen and coffee station by the stone fireplace.',
    ];
  }
  return [
    'Stage muddy or icy trail shoes in the heated game garage.',
    `${towels} for the River House hot tub and barrel sauna.`,
    'Stretch on the Ranch House fenced yard lawn.',
    `${towels} for the pergola hot tub.`,
    'Recover quietly in the detached casita.',
  ];
}

function wantsTrailShoes(effort: RunningEffort, surface: RunningSurface, routeIds: readonly string[]): boolean {
  if (effort === 'trail_hills' || surface === 'dirt_singletrack') return true;
  return RUNNING_ROUTES.some((item) => routeIds.includes(item.id) && item.surface === 'dirt_singletrack');
}

export function buildRunnerKit(
  house: unknown,
  runners: unknown,
  effort?: unknown,
  routeIds?: unknown,
  surface?: unknown,
): RunnerKit {
  const scope = normalizeRunningHouse(house);
  const count = resolveRunners(scope, runners);
  const effortId = normalizeRunningEffort(effort);
  const surfaceId = normalizeRunningSurface(surface);
  const ids = allowedRouteIds(routeIds);
  const lapPool = lapPoolBackupSelected(effortId, ids);
  const items = [
    countLabel(count, 'pair of running shoes', 'pairs of running shoes'),
    `${countLabel(count, 'reflective layer', 'reflective layers')} for dawn runs`,
    countLabel(count, 'headlamp', 'headlamps'),
    `${countLabel(count, 'electrolyte bottle', 'electrolyte bottles')} for thin, dry mountain air`,
    'Ease the effort for the first day or two. The air is thin and dry.',
    ...recoveryItems(scope, count),
  ];
  if (wantsTrailShoes(effortId, surfaceId, ids)) items.push(TRAIL_SHOE_LINE);
  if (lapPool) items.push(SWIMWEAR_LINE);
  return {
    house: scope,
    houseLabel: RUNNING_HOUSE_LABEL[scope],
    runners: count,
    sleepCap: runningSleepCap(scope),
    effort: effortId,
    effortLabel: RUNNING_EFFORT_LABEL[effortId],
    includesSwimwear: lapPool,
    includesHotTub: scope !== 'lindon',
    includesSauna: scope === 'river' || scope === 'together',
    items,
  };
}

function phonePattern(): RegExp {
  return /(?:\+?1[\s.-]?)?(?:\(\s*)?(?:801|435|385)(?:\s*\))?[\s.-]*\d{3}[\s.-]*\d{4}\b|\b\d{3}[\s.-]\d{3}[\s.-]\d{4}\b|\b\d{10}\b/;
}

function emailPattern(): RegExp {
  return /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
}

function pricePattern(): RegExp {
  return /\$\s*\d|\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b|\busd\s*\d|\bday[-\s]*pass(?:es)?\b/i;
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b|\b(?:wi-?fi|wifi)\b|\bpasswords?\b/i;
}

function bookingPattern(): RegExp {
  return /\b(?:book\s+now|instantly\s+book(?:ed)?|instant(?:ly)?\s+book|pay\s+now|we\s+will\s+charge|we'll\s+charge|we’ll\s+charge)\b/i;
}

function ratingPattern(): RegExp {
  return /\b\d(?:\.\d)?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d|\b[0-5](?:\.\d)?\s*\/\s*5\b/i;
}

function addressPattern(): RegExp {
  return /\b\d{1,5}\s+(?:[A-Za-z0-9.'-]+\s+){1,4}(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Circle|Cir|Court|Ct|Way|Boulevard|Blvd)\b/;
}

function datePattern(): RegExp {
  return /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b|\b20\d{2}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
}

function hoursPattern(): RegExp {
  return /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b|\b(?:a\.m\.|p\.m\.)\b|\bopen\s+(?:daily|at|from|until)\b|\b(?:opens|closes)\s+at\b|\bhours\s+of\s+operation\b/i;
}

function pacePattern(): RegExp {
  return /\b\d+\s*(?:-\s*\d+\s*)?minute\s+miles?\b|\b\d{1,2}:\d{2}\s*(?:\/\s*|\s*per\s+)miles?\b|\bpace\s+of\s+\d/i;
}

function publishedClockPhrases(): readonly string[] {
  const found = new Set<string>();
  for (const id of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(id);
    found.add(stay.checkIn);
    found.add(stay.checkOut);
    const quiet = quietHoursSentence(id);
    if (quiet) found.add(quiet);
  }
  return [...found].filter((phrase) => phrase.length >= 3).sort((a, b) => b.length - a.length);
}

function withoutPublishedClocks(text: string): string {
  let next = text;
  for (const phrase of publishedClockPhrases()) next = next.split(phrase).join(' ');
  return next;
}

export function runningCopyIssues(text: string): string[] {
  const hits: string[] = [];
  if (phonePattern().test(text)) hits.push('phone');
  if (emailPattern().test(text)) hits.push('email');
  if (pricePattern().test(text)) hits.push('price');
  if (secretPattern().test(text)) hits.push('secret');
  if (bookingPattern().test(text)) hits.push('booking');
  if (ratingPattern().test(text)) hits.push('rating');
  if (addressPattern().test(text)) hits.push('address');
  if (datePattern().test(text)) hits.push('date');
  const clocksRemoved = withoutPublishedClocks(text);
  if (hoursPattern().test(clocksRemoved)) hits.push('hours');
  if (pacePattern().test(clocksRemoved)) hits.push('pace');
  return hits;
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function lindonLapPoolSwimwearSentence(sentence: string): boolean {
  if (/\bhot\s*tubs?\b/i.test(sentence) || /\bsaunas?\b/i.test(sentence)) return false;
  if (!/\bswimwear\b|\bswimsuits?\b|\bbathing\s+suits?\b/i.test(sentence)) return false;
  return /\blap\s+pools?\b|\bprovo\s+recreation\s+center\b/i.test(sentence);
}

export function runningAmenityLeaks(house: unknown, text: string, options?: RunningScrubOptions): string[] {
  const scope = normalizeRunningHouse(house);
  const allowSwimwear = scope === 'lindon' && lapPoolBackupSelected(options?.effort, options?.routeIds);
  const leaks: string[] = [];
  for (const sentence of splitSentences(text)) {
    if (scope === 'together' && TOGETHER_EXCLUSION.test(sentence)) continue;
    for (const ban of AMENITY_BANS[scope]) {
      if (ban.id === 'swimwear' && allowSwimwear && lindonLapPoolSwimwearSentence(sentence)) continue;
      if (ban.pattern.test(sentence) && !leaks.includes(ban.id)) leaks.push(ban.id);
    }
  }
  return leaks;
}

function tidy(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.!?])/g, '$1')
    .trim();
}

/** Drop sentences that carry a secret, a phone, an email, a price, a booking push, or a wrong-house amenity. */
export function scrubRunNote(value: unknown, house?: unknown, options?: RunningScrubOptions): string {
  const scope = normalizeRunningHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => {
    if (runningCopyIssues(sentence).length > 0) return false;
    if (runningAmenityLeaks(scope, sentence, options).length > 0) return false;
    return true;
  });
  return tidy(kept.join(' ')).slice(0, RUNNING_NOTE_LIMIT);
}

export function createRunningDraft(input: RunningDraftInput = {}): RunningDraft {
  const house = normalizeRunningHouse(input.house);
  const season = normalizeRunningSeason(input.season) ?? monthToRunningSeason(readMonth(input.month));
  const surface = normalizeRunningSurface(input.surface);
  const effort = normalizeRunningEffort(input.effort);
  const routeIds = allowedRouteIds(input.routeIds);
  return {
    v: RUNNING_STORAGE_VERSION,
    house,
    season,
    surface,
    effort,
    runners: resolveRunners(house, input.runners),
    routeIds,
    note: scrubRunNote(input.note, house, { effort, routeIds }),
  };
}

export function toggleRunningRoute(draft: RunningDraft, id: string): RunningDraft {
  const allowed = RUNNING_ROUTES.map((item) => item.id);
  if (!allowed.includes(id)) return draft;
  const selected = new Set(draft.routeIds);
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  return { ...draft, routeIds: allowed.filter((item) => selected.has(item)) };
}

function emptyDraft(house: FitnessHouseScope, month?: number | null): LoadedRunningDraft {
  return { saved: false, draft: createRunningDraft({ house, month }) };
}

export function loadRunningPlan(
  storage: RunningStorage | null | undefined,
  house: unknown,
  month?: number | null,
): LoadedRunningDraft {
  const scope = normalizeRunningHouse(house);
  const fallback = emptyDraft(scope, month);
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(runningStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > RUNNING_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== RUNNING_STORAGE_VERSION || record.house !== scope) return fallback;
    return {
      saved: true,
      draft: createRunningDraft({
        house: scope,
        month,
        season: record.season,
        surface: record.surface,
        effort: record.effort,
        runners: record.runners,
        routeIds: record.routeIds,
        note: record.note,
      }),
    };
  } catch {
    return fallback;
  }
}

export function saveRunningPlan(storage: RunningStorage | null | undefined, draft: RunningDraft): void {
  if (!storage) return;
  const clean = createRunningDraft(draft);
  const payload = JSON.stringify(clean);
  if (payload.length > RUNNING_STORAGE_LIMIT) return;
  try {
    storage.setItem(runningStorageKey(clean.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetRunningPlan(
  storage: RunningStorage | null | undefined,
  house: unknown,
  month?: number | null,
): RunningDraft {
  const scope = normalizeRunningHouse(house);
  if (storage) {
    try {
      storage.removeItem(runningStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createRunningDraft({ house: scope, month });
}

export function formatMorningRunSheet(input: RunningDraftInput = {}): string {
  const draft = createRunningDraft(input);
  const kit = buildRunnerKit(draft.house, draft.runners, draft.effort, draft.routeIds, draft.surface);
  const season = RUNNING_SEASON_GUIDE[draft.season];
  const lines: string[] = [
    RUNNING_SHEET_TITLE,
    RUNNING_HOUSE_LABEL[draft.house],
    '',
    RUNNING_ELEVATION_NOTICE,
    RUNNING_SURFACE_NOTICE,
    '',
    `Season: ${season.label} (${season.span})`,
    season.summary,
    `Effort: ${RUNNING_EFFORT_LABEL[draft.effort]}`,
    RUNNING_EFFORT_NOTE[draft.effort],
    `Surface: ${RUNNING_SURFACE_LABEL[draft.surface]}`,
    `Runners: ${draft.runners}`,
    `Published overnight count: ${kit.sleepCap}`,
    '',
    'Runner kit',
    ...kit.items,
    '',
    'Routes',
  ];
  if (draft.routeIds.length === 0) {
    lines.push('No routes saved yet.');
  } else {
    for (const id of draft.routeIds) {
      const item = RUNNING_ROUTES.find((routeItem) => routeItem.id === id);
      if (!item) continue;
      lines.push(
        item.name,
        `Surface: ${item.surfaceLabel}`,
        item.summary,
        item.note,
        routeSeasonNote(item, draft.season),
        `Map: ${item.mapUrl}`,
        '',
      );
    }
  }
  lines.push('', runningLaunchText(draft.house), '', 'Run note', draft.note || 'None yet.');
  return lines.join('\n').trim();
}

export function runningPublishedText(): string {
  const seasons = RUNNING_SEASONS.flatMap((season) => {
    const guide = RUNNING_SEASON_GUIDE[season];
    return [guide.label, guide.span, guide.summary, ...RUNNING_ROUTES.map((item) => routeSeasonNote(item, season))];
  });
  const kits = RUNNING_HOUSES.flatMap((house) =>
    RUNNING_EFFORTS.map((effort) =>
      buildRunnerKit(
        house,
        2,
        effort,
        effort === 'indoor_backup' ? [LAP_POOL_ROUTE_ID] : [],
        effort === 'trail_hills' ? 'dirt_singletrack' : 'paved_path',
      ).items.join('\n'),
    ),
  );
  return [
    RUNNING_SAFETY_NOTICE,
    RUNNING_SHEET_TITLE,
    ...Object.values(RUNNING_HOUSE_LABEL),
    ...Object.values(RUNNING_SURFACE_LABEL),
    ...Object.values(RUNNING_EFFORT_LABEL),
    ...Object.values(RUNNING_EFFORT_NOTE),
    ...seasons,
    ...RUNNING_ROUTES.flatMap((item) => [item.name, item.surfaceLabel, item.summary, item.note, item.query, item.mapUrl]),
    ...RUNNING_HOUSES.map((house) => runningLaunchText(house)),
    ...kits,
    ...RUNNING_HOUSES.map((house) => formatMorningRunSheet({ house, month: 1, runners: 2, routeIds: [RUNNING_ROUTES[0].id] })),
  ].join('\n');
}
