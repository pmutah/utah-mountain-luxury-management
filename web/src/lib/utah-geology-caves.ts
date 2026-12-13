/**
 * Utah mountain rockhounding, fossil hunting, caves, and geology planner.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. A paired stay is the
 * River House plus the Ranch House. The Lindon House is never added to that
 * cap. Check-in and checkout are the published `houseStay` clocks. Quiet hours
 * are the published `quietHoursSentence` (house rules keep the clock; house-stay
 * does not export one). HouseId is the same stay id those modules use.
 *
 * Stop links are Google Maps searches. Published copy does not invent a ticket
 * price, a tour time, a phone number, a street address, a star rating, or a
 * booking pitch. Pure functions never touch the DOM. Plans persist under
 * `uml-utah-geology-caves-v1:<house>`.
 */

import { quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export type { HouseId };

export const GEOLOGY_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type GeologyHouseScope = HouseId | 'together';

export const GEOLOGY_WINDOWS = [
  'cave_season_open',
  'shoulder_snow_check',
  'winter_indoor_fossils_and_canyon_strata',
] as const;
export type GeologyWindow = (typeof GEOLOGY_WINDOWS)[number];

export const GEOLOGY_CATEGORIES = [
  'limestone_cave',
  'fossil_paleontology',
  'canyon_strata',
  'west_desert_rockhounding',
] as const;
export type GeologyCategory = (typeof GEOLOGY_CATEGORIES)[number];

export const GEOLOGY_FILTERS = ['all', ...GEOLOGY_CATEGORIES] as const;
export type GeologyFilter = (typeof GEOLOGY_FILTERS)[number];

export const GEOLOGY_SITE_IDS = [
  'timpanogos-cave',
  'byu-paleontology',
  'provo-canyon-cliffs',
  'bonneville-terraces',
  'udig-wheeler',
  'topaz-mountain',
] as const;
export type GeologySiteId = (typeof GEOLOGY_SITE_IDS)[number];

export const GEOLOGY_CHECK_IDS = [
  'white_nose',
  'no_collecting',
  'water_sun',
  'road_clearance',
  'safety_glasses',
] as const;
export type GeologyCheckId = (typeof GEOLOGY_CHECK_IDS)[number];
export type GeologyChecklist = Record<GeologyCheckId, boolean>;

export const GEOLOGY_STORAGE_PREFIX = 'uml-utah-geology-caves-v1';
export const GEOLOGY_STORAGE_VERSION = 1;
export const GEOLOGY_STORAGE_LIMIT = 20000;
export const GEOLOGY_NOTE_LIMIT = 800;
export const DEFAULT_GEOLOGY_GROUP = 4;

export const GEOLOGY_SHEET_TITLE = 'Caves, Fossils & Geology Day Sheet';
export const GEOLOGY_GUIDE_KICKER = 'Caves, fossils, and geology';
export const GEOLOGY_GUIDE_HEADING = 'Utah mountain rockhounding, fossil hunting, caves, and geology';
export const GEOLOGY_GUIDE_DECK =
  'A multi-generation plan for limestone caverns, dinosaur fossils, Wasatch cliffs, ancient lake terraces, and West Desert rockhounding. The month picks the cave season, and the house picks where dusty boots come off.';
export const GEOLOGY_COPY_LABEL = 'Copy Caves, Fossils & Geology Day Sheet';
export const GEOLOGY_RESET_LABEL = 'Reset this house';

/** Omitted or out-of-range months fall back to the warm-month cave season. */
export const GEOLOGY_WINDOW_FALLBACK: GeologyWindow = 'cave_season_open';

export const GEOLOGY_ETHICS_TITLE = 'Cave protection and rockhounding ethics';
export const GEOLOGY_ETHICS_NOTICE =
  'Follow National Park Service White-Nose Syndrome rules at Timpanogos Cave. Never bring boots, packs, or clothing worn inside any other cave. Never collect rocks, fossils, or artifacts inside national monuments, national parks, or on private mining claims. On Bureau of Land Management (BLM) land, stay on public ground and off marked claims. Carry abundant water and sun protection. Verify dirt-road clearance before a West Desert trip. Confirm seasonal opening windows directly with the National Park Service or the operator.';
export const GEOLOGY_RECREATION_URL = 'https://www.recreation.gov';
export const GEOLOGY_NOTICES = [GEOLOGY_ETHICS_NOTICE] as const;

export const GEOLOGY_HOUSE_LABEL: Record<GeologyHouseScope, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River House + Ranch House',
};

export const GEOLOGY_HOUSE_TITLE: Record<GeologyHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Lindon foothills Ranch House',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Ranch House',
};

export const WINDOW_COPY: Record<GeologyWindow, { label: string; detail: string }> = {
  cave_season_open: {
    label: 'Cave season open',
    detail:
      'June through September is the warm-month cave season at Timpanogos Cave National Monument in American Fork Canyon. The paved trail to three decorated limestone caverns is steep, and the cave air stays cool even in midsummer. Advance timed tickets on Recreation.gov are required. Confirm the season directly with the National Park Service.',
  },
  shoulder_snow_check: {
    label: 'Shoulder snow check',
    detail:
      'April, May, October, and November need a snow check on the steep Timpanogos Cave trail. Snow can still cover the paved approach, and the warm-month cave season may not be running yet or may already be finished. Confirm the seasonal window with the National Park Service before you plan a tour. The BYU Museum of Paleontology stays the indoor fossil plan when the cave is not receiving guests.',
  },
  winter_indoor_fossils_and_canyon_strata: {
    label: 'Winter indoor fossils',
    detail:
      'December through March is the winter closure for Timpanogos Cave National Monument. Do not plan a cave tour. The BYU Museum of Paleontology in Provo is the indoor dinosaur and fossil plan. Provo Canyon limestone cliffs and Lake Bonneville shoreline terraces remain outdoor geology viewing when canyon roads are clear. Confirm a West Desert quarry or rockhounding day with the operator before a long drive.',
  },
};

export const FILTER_COPY: Record<GeologyFilter, { label: string; detail: string }> = {
  all: {
    label: 'All stops',
    detail: 'Every cave, fossil, canyon, and rockhounding stop that fits this season.',
  },
  limestone_cave: {
    label: 'Limestone cave',
    detail: 'The decorated limestone caverns at Timpanogos Cave National Monument.',
  },
  fossil_paleontology: {
    label: 'Fossils and paleontology',
    detail: 'The campus fossil museum and the West Desert trilobite quarry.',
  },
  canyon_strata: {
    label: 'Canyon strata',
    detail: 'Provo Canyon limestone walls and the Lake Bonneville shoreline terraces.',
  },
  west_desert_rockhounding: {
    label: 'West Desert rockhounding',
    detail: 'Public-land topaz in the Thomas Range, with a rough-road clearance check.',
  },
};

export const GEOLOGY_CHECK_LABEL: Record<GeologyCheckId, string> = {
  white_nose: 'Clean cave gear only: nothing worn in another cave',
  no_collecting: 'No collecting in monuments, parks, or on private claims',
  water_sun: 'Water and sun protection are packed',
  road_clearance: 'Dirt-road clearance checked before a West Desert day',
  safety_glasses: 'Safety glasses packed for rhyolite rockhounding',
};

const HOUSE_STAGING: Record<GeologyHouseScope, string> = {
  river:
    'Provo Canyon River House. Brush dusty boots and unload rock bags in the heated game garage. Limestone cliffs and the Bridal Veil travertine falls are in this same canyon. Ease tired legs after the steep Timpanogos Cave climb in the hot tub or the barrel sauna, and finish before canyon quiet hours.',
  ranch:
    'Lindon foothills Ranch House. Just minutes from the mouth of American Fork Canyon and Timpanogos Cave, with visible Lake Bonneville terraces on the foothills. Rinse dusty hiking gear near the fenced yard, then relax around the pergola hot tub, the brick fireplace, or the detached casita.',
  lindon:
    'Lindon House. A close valley launchpad for American Fork Canyon or the BYU Earth Science Museum. Shake dusty gear off at the covered porch and in the fenced yard, then unwind inside by the stone fireplace and the kitchen and coffee station.',
  together:
    'This stay pairs the Provo Canyon River House with the Ranch House. The Lindon House is not part of this stay. At the River House, brush dusty boots and unload rock bags in the heated game garage. Limestone cliffs and the Bridal Veil travertine falls are in this same canyon. Ease tired legs after the steep Timpanogos Cave climb in the hot tub or the barrel sauna, and finish before canyon quiet hours. At the Ranch House, just minutes from the mouth of American Fork Canyon and Timpanogos Cave, with visible Lake Bonneville terraces on the foothills, rinse dusty hiking gear near the fenced yard, then relax around the pergola hot tub, the brick fireplace, or the detached casita.',
};

const WRONG_AMENITY: Record<GeologyHouseScope, readonly string[]> = {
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
    'brick fireplace',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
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

export type GeologySite = {
  id: GeologySiteId;
  name: string;
  area: string;
  category: GeologyCategory;
  summary: string;
  mapsQuery: string;
  mapsUrl: string;
  windows: readonly GeologyWindow[];
  familyAccessible: boolean;
};

type SiteSeed = Omit<GeologySite, 'mapsUrl'>;

const SITE_SEEDS: readonly SiteSeed[] = [
  {
    id: 'timpanogos-cave',
    name: 'Timpanogos Cave National Monument',
    area: 'American Fork Canyon',
    category: 'limestone_cave',
    summary:
      'Steep paved canyon trail to three decorated limestone caverns at Timpanogos Cave National Monument in American Fork Canyon. Tours are a warm-month season only. Advance timed tickets on Recreation.gov are required. Cave air stays cool even in midsummer. National Park Service White-Nose Syndrome rules require clean gear that has never been inside another cave.',
    mapsQuery: 'Timpanogos Cave National Monument American Fork Canyon Utah',
    windows: ['cave_season_open', 'shoulder_snow_check'],
    familyAccessible: true,
  },
  {
    id: 'byu-paleontology',
    name: 'BYU Museum of Paleontology',
    area: 'Provo',
    category: 'fossil_paleontology',
    summary:
      'Indoor dinosaur and fossil collection at the BYU Museum of Paleontology, the Earth Science Museum on the Brigham Young University campus in Provo. A strong plan in every season, and the indoor stop when cave tours are not running. Confirm live campus hours and whether Sunday visits are paused before you go.',
    mapsQuery: 'BYU Museum of Paleontology Earth Science Museum Provo Utah',
    windows: GEOLOGY_WINDOWS,
    familyAccessible: true,
  },
  {
    id: 'provo-canyon-cliffs',
    name: 'Provo Canyon Limestone Cliffs and Bridal Veil',
    area: 'Provo Canyon',
    category: 'canyon_strata',
    summary:
      'Towering Wasatch thrust-fault limestone walls and a spring-fed travertine waterfall in lower Provo Canyon. This is a cliff and falls overlook, not a cavern tour.',
    mapsQuery: 'Bridal Veil Falls Provo Canyon Utah',
    windows: GEOLOGY_WINDOWS,
    familyAccessible: true,
  },
  {
    id: 'bonneville-terraces',
    name: 'Lake Bonneville Shoreline Terraces',
    area: 'Lindon and Orem foothills',
    category: 'canyon_strata',
    summary:
      'Ancient Pleistocene Lake Bonneville wave-cut benches on the Lindon and Orem foothills. The terraces are a roadside geology lesson above the valley. Leave the rocks in place. This is not a collecting site.',
    mapsQuery: 'Lake Bonneville shoreline terraces Lindon Utah',
    windows: GEOLOGY_WINDOWS,
    familyAccessible: true,
  },
  {
    id: 'udig-wheeler',
    name: 'U-Dig Fossils and the Wheeler Shale',
    area: 'Millard County',
    category: 'fossil_paleontology',
    summary:
      'A full-day West Desert excursion to a Cambrian marine trilobite quarry in the Wheeler Shale of Millard County. Confirm the seasonal opening with the operator, and carry extra water and fuel on the remote desert route. Collect only what that quarry allows. This is not a national monument or a national park.',
    mapsQuery: 'U-Dig Fossils Wheeler Shale Millard County Utah',
    windows: GEOLOGY_WINDOWS,
    familyAccessible: true,
  },
  {
    id: 'topaz-mountain',
    name: 'Topaz Mountain and the Thomas Range',
    area: 'Juab County',
    category: 'west_desert_rockhounding',
    summary:
      'A full-day West Desert rockhounding trip on public Bureau of Land Management land in the Thomas Range of Juab County. Volcanic rhyolite cavities can hold natural topaz. The approach is a rough dirt road, so confirm vehicle clearance before you leave. Wear safety glasses. Stay off marked private mining claims.',
    mapsQuery: 'Topaz Mountain Thomas Range Juab County Utah',
    windows: GEOLOGY_WINDOWS,
    familyAccessible: false,
  },
];

export function geologyMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;
}

export const GEOLOGY_SITES: readonly GeologySite[] = SITE_SEEDS.map((seed) => ({
  ...seed,
  mapsUrl: geologyMapsSearchUrl(seed.mapsQuery),
}));

const SITE_ID_SET = new Set<string>(GEOLOGY_SITES.map((site) => site.id));

const SITE_ORDER: Record<GeologyHouseScope, readonly GeologySiteId[]> = {
  river: [
    'provo-canyon-cliffs',
    'timpanogos-cave',
    'byu-paleontology',
    'bonneville-terraces',
    'udig-wheeler',
    'topaz-mountain',
  ],
  ranch: [
    'timpanogos-cave',
    'bonneville-terraces',
    'byu-paleontology',
    'provo-canyon-cliffs',
    'udig-wheeler',
    'topaz-mountain',
  ],
  lindon: [
    'byu-paleontology',
    'timpanogos-cave',
    'bonneville-terraces',
    'provo-canyon-cliffs',
    'udig-wheeler',
    'topaz-mountain',
  ],
  together: [
    'timpanogos-cave',
    'provo-canyon-cliffs',
    'bonneville-terraces',
    'byu-paleontology',
    'udig-wheeler',
    'topaz-mountain',
  ],
};

const CLOSE_SITES: Record<GeologyHouseScope, readonly GeologySiteId[]> = {
  river: ['provo-canyon-cliffs'],
  ranch: ['timpanogos-cave', 'bonneville-terraces'],
  lindon: ['byu-paleontology', 'bonneville-terraces', 'timpanogos-cave'],
  together: ['provo-canyon-cliffs', 'timpanogos-cave', 'bonneville-terraces'],
};

export type GeologyState = {
  v: number;
  house: GeologyHouseScope;
  siteIds: string[];
  groupSize: number;
  category: GeologyFilter;
  familyOnly: boolean;
  window: GeologyWindow;
  checks: GeologyChecklist;
  note: string;
};

export type GeologyGearLine = {
  id: string;
  label: string;
  count: number;
};

export type GeologyStayFact = {
  house: HouseId;
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type GeologyPlan = {
  house: GeologyHouseScope;
  window: GeologyWindow;
  category: GeologyFilter;
  familyOnly: boolean;
  groupSize: number;
  maxGroup: number;
  gear: readonly GeologyGearLine[];
  staging: string;
  rhythm: string;
  rules: string;
  windowDetail: string;
  categoryDetail: string;
};

export type GeologyStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type LoadedGeologyPlan = {
  saved: boolean;
  state: GeologyState;
};

export function resolveGeologyHouse(value: unknown): GeologyHouseScope {
  if (typeof value === 'string' && (GEOLOGY_HOUSES as readonly string[]).includes(value)) return value as GeologyHouseScope;
  return 'together';
}

export function geologyHouses(house: unknown): readonly HouseId[] {
  const scope = resolveGeologyHouse(house);
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

function classifyMonth(month: unknown): GeologyWindow | null {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return null;
  if (month === 12 || month <= 3) return 'winter_indoor_fossils_and_canyon_strata';
  if (month <= 5 || month >= 10) return 'shoulder_snow_check';
  return 'cave_season_open';
}

export function monthToGeologyWindow(month?: number): GeologyWindow {
  return classifyMonth(month) ?? GEOLOGY_WINDOW_FALLBACK;
}

export function resolveGeologyWindow(value: unknown, month?: number): GeologyWindow {
  if (typeof value === 'string' && (GEOLOGY_WINDOWS as readonly string[]).includes(value)) return value as GeologyWindow;
  return monthToGeologyWindow(month);
}

export function resolveGeologyFilter(value: unknown): GeologyFilter {
  if (typeof value === 'string' && (GEOLOGY_FILTERS as readonly string[]).includes(value)) return value as GeologyFilter;
  return 'all';
}

export function resolveFamilyOnly(value: unknown): boolean {
  return value === true;
}

export function maxGeologyGroup(house: unknown): number {
  const scope = resolveGeologyHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampGeologyGroup(house: unknown, groupSize: unknown): number {
  const cap = maxGeologyGroup(house);
  const count = asCount(groupSize);
  if (count === null) return 1;
  const whole = Math.trunc(count);
  if (whole < 1) return 1;
  if (whole > cap) return cap;
  return whole;
}

export function geologyStayFacts(house: unknown): readonly GeologyStayFact[] {
  return geologyHouses(house).map((id) => {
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
  const facts = geologyStayFacts(house);
  const clocks = facts.map((fact) => `${HOUSE_NAME[fact.house]} check-in ${fact.checkIn}. Checkout ${fact.checkOut}.`);
  const quiet = facts
    .map((fact) => fact.quietHours)
    .filter((line, index, all) => line.length > 0 && all.indexOf(line) === index);
  return [...clocks, ...quiet].join(' ');
}

export function houseGeologyStaging(house: unknown): string {
  return HOUSE_STAGING[resolveGeologyHouse(house)];
}

export function houseGeologyRules(house: unknown): string {
  const scope = resolveGeologyHouse(house);
  return `${houseGeologyStaging(scope)} ${publishedStayRhythm(scope)}`;
}

/**
 * Winter and shoulder months tell the truth even if a warm-month cave window
 * is selected. A summer month stays quiet unless the selected window is the
 * closure or the snow check.
 */
export function geologyCaveHonesty(window: unknown, month?: number): string {
  const picked = resolveGeologyWindow(window, month);
  const bucket = classifyMonth(month);
  const effective =
    bucket === 'winter_indoor_fossils_and_canyon_strata' || bucket === 'shoulder_snow_check' ? bucket : picked;
  if (effective === 'cave_season_open') return '';
  return WINDOW_COPY[effective].detail;
}

export function geologyEmptySiteNote(category: unknown, window: unknown, familyOnly?: unknown): string {
  const season = resolveGeologyWindow(window);
  const filter = resolveGeologyFilter(category);
  const family = resolveFamilyOnly(familyOnly);
  if (filter === 'limestone_cave' && season === 'winter_indoor_fossils_and_canyon_strata') {
    return 'Timpanogos Cave is in its winter closure. The BYU Museum of Paleontology is the indoor fossil plan until the warm-month cave season returns.';
  }
  if (family && filter === 'west_desert_rockhounding') {
    return 'Topaz Mountain is a rough West Desert rockhound day with private-claim rules, not a short family stop. Choose fossils or canyon strata, or turn the family filter off.';
  }
  if (season === 'winter_indoor_fossils_and_canyon_strata') {
    return 'No stop matches this filter during the winter closure. The BYU Museum of Paleontology is the indoor fossil plan.';
  }
  return 'No stop matches this season and filter. Widen the filter to see canyon strata, fossils, or the warm-month cave.';
}

/**
 * Boots, bags, water, sun protection, cave layers, and safety glasses match
 * the group. Swimwear is only for houses with a hot tub or sauna. Lindon has
 * neither, so the soak line stays off and coffee mugs take its place.
 */
export function geologyGearLines(house: unknown, groupSize: unknown): GeologyGearLine[] {
  const scope = resolveGeologyHouse(house);
  const count = clampGeologyGroup(scope, groupSize);
  const lines: GeologyGearLine[] = [
    { id: 'boots', label: 'Hiking boots', count },
    { id: 'bags', label: 'Rock and fossil bags', count },
    { id: 'water', label: 'Water bottles', count },
    { id: 'sun', label: 'Sun protection', count },
    { id: 'layers', label: 'Layers for cool cave air', count },
    { id: 'glasses', label: 'Safety glasses for rhyolite cavities', count },
  ];
  if (scope === 'river') lines.push({ id: 'swimwear', label: 'Swimwear for the hot tub and barrel sauna', count });
  else if (scope === 'ranch') lines.push({ id: 'swimwear', label: 'Swimwear for the pergola hot tub', count });
  else if (scope === 'together') lines.push({ id: 'swimwear', label: 'Swimwear for the hot tub warm-up', count });
  else lines.push({ id: 'coffee', label: 'Coffee mugs at the kitchen and coffee station', count });
  return lines;
}

export function buildGeologyPlan(
  house: unknown,
  groupSize: unknown,
  window: unknown,
  category: unknown,
  familyOnly: unknown,
  month?: number,
): GeologyPlan {
  const scope = resolveGeologyHouse(house);
  const picked = resolveGeologyWindow(window, month);
  const filter = resolveGeologyFilter(category);
  const family = resolveFamilyOnly(familyOnly);
  const count = clampGeologyGroup(scope, groupSize);
  const staging = houseGeologyStaging(scope);
  const rhythm = publishedStayRhythm(scope);
  return {
    house: scope,
    window: picked,
    category: filter,
    familyOnly: family,
    groupSize: count,
    maxGroup: maxGeologyGroup(scope),
    gear: geologyGearLines(scope, count),
    staging,
    rhythm,
    rules: `${staging} ${rhythm}`,
    windowDetail: WINDOW_COPY[picked].detail,
    categoryDetail: FILTER_COPY[filter].detail,
  };
}

export function geologySite(id: string): GeologySite | undefined {
  return GEOLOGY_SITES.find((site) => site.id === id);
}

export function isNearGeologySite(house: unknown, id: string): boolean {
  return (CLOSE_SITES[resolveGeologyHouse(house)] as readonly string[]).includes(id);
}

export function orderedGeologySites(
  house: unknown,
  category: unknown,
  window: unknown,
  familyOnly?: unknown,
): GeologySite[] {
  const scope = resolveGeologyHouse(house);
  const season = resolveGeologyWindow(window);
  const filter = resolveGeologyFilter(category);
  const family = resolveFamilyOnly(familyOnly);
  const order = SITE_ORDER[scope];
  const sites = GEOLOGY_SITES.filter((site) => {
    if (!site.windows.includes(season)) return false;
    if (filter !== 'all' && site.category !== filter) return false;
    if (family && !site.familyAccessible) return false;
    return true;
  }).sort((left, right) => orderRank(order, left.id) - orderRank(order, right.id));
  if (season !== 'winter_indoor_fossils_and_canyon_strata') return sites;
  const museum = sites.filter((site) => site.id === 'byu-paleontology');
  const rest = sites.filter((site) => site.id !== 'byu-paleontology');
  return [...museum, ...rest];
}

export function geologyStorageKey(house: unknown): string {
  return `${GEOLOGY_STORAGE_PREFIX}:${resolveGeologyHouse(house)}`;
}

export function defaultGeologyChecks(): GeologyChecklist {
  return {
    white_nose: false,
    no_collecting: false,
    water_sun: false,
    road_clearance: false,
    safety_glasses: false,
  };
}

export function defaultGeologyState(house: unknown, month?: number): GeologyState {
  const scope = resolveGeologyHouse(house);
  return {
    v: GEOLOGY_STORAGE_VERSION,
    house: scope,
    siteIds: [],
    groupSize: clampGeologyGroup(scope, DEFAULT_GEOLOGY_GROUP),
    category: 'all',
    familyOnly: false,
    window: monthToGeologyWindow(month),
    checks: defaultGeologyChecks(),
    note: '',
  };
}

/** Drop any sentence that carries a secret, a phone, a price, a rating, a booking pitch, or the wrong house. */
export function scrubGeologyNote(house: unknown, value: unknown, max = GEOLOGY_NOTE_LIMIT): string {
  const scope = resolveGeologyHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max >= 0 ? max : GEOLOGY_NOTE_LIMIT;
  if (limit === 0) return '';
  const source = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  const cleaned = tidy(kept.join(' '));
  if (!/[A-Za-z0-9]/.test(cleaned)) return '';
  return cleaned.slice(0, limit).trim();
}

export function prepareGeologyState(input: unknown, month?: number): GeologyState {
  const scope = resolveGeologyHouse(readField(input, 'house'));
  const base = defaultGeologyState(scope, month);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return base;
  const groupField = readField(input, 'groupSize');
  return {
    v: GEOLOGY_STORAGE_VERSION,
    house: scope,
    siteIds: normalizeSiteIds(readField(input, 'siteIds')),
    groupSize: clampGeologyGroup(scope, groupField === undefined ? base.groupSize : groupField),
    category: resolveGeologyFilter(readField(input, 'category')),
    familyOnly: resolveFamilyOnly(readField(input, 'familyOnly')),
    window: resolveGeologyWindow(readField(input, 'window'), month),
    checks: normalizeChecks(readField(input, 'checks')),
    note: scrubGeologyNote(scope, readField(input, 'note')),
  };
}

export function toggleGeologySite(state: GeologyState, id: string): GeologyState {
  if (!SITE_ID_SET.has(id)) return state;
  const siteIds = state.siteIds.includes(id) ? state.siteIds.filter((item) => item !== id) : [...state.siteIds, id];
  return { ...state, siteIds };
}

export function toggleGeologyCheck(state: GeologyState, id: string): GeologyState {
  if (!isCheckId(id)) return state;
  return { ...state, checks: { ...state.checks, [id]: !state.checks[id] } };
}

export function formatGeologySheet(input?: unknown, month?: number): string {
  const state = prepareGeologyState(input, month);
  const plan = buildGeologyPlan(state.house, state.groupSize, state.window, state.category, state.familyOnly, month);
  const saved = state.siteIds.flatMap((id) => {
    const site = geologySite(id);
    return site ? [site] : [];
  });
  const honesty = geologyCaveHonesty(state.window, month);
  const lines = [
    GEOLOGY_SHEET_TITLE,
    `House: ${GEOLOGY_HOUSE_TITLE[state.house]}`,
    `Stay: ${plan.rhythm}`,
    '',
    'Staging and cleanup',
    plan.staging,
    '',
    `Window: ${WINDOW_COPY[state.window].label}`,
    plan.windowDetail,
  ];
  if (honesty && honesty !== plan.windowDetail) lines.push(honesty);
  lines.push(
    '',
    `Filter: ${FILTER_COPY[state.category].label}`,
    plan.categoryDetail,
    `Kid and family filter: ${plan.familyOnly ? 'on' : 'off'}`,
    '',
    `Group: ${plan.groupSize}`,
    `Overnight cap: ${plan.maxGroup}`,
    '',
    'Gear and specimen checklist',
  );
  for (const line of plan.gear) lines.push(`${line.label}: ${line.count}`);
  lines.push('', 'Field checks');
  for (const id of GEOLOGY_CHECK_IDS) {
    lines.push(`${GEOLOGY_CHECK_LABEL[id]}: ${state.checks[id] ? 'yes' : 'not yet'}`);
  }
  lines.push('', 'Saved stops');
  if (saved.length === 0) lines.push('None saved yet.');
  else {
    for (const site of saved) {
      lines.push(`- ${site.name}`, `  ${site.area}`, `  ${site.summary}`, `  Map: ${site.mapsUrl}`);
      if (!site.windows.includes(state.window)) lines.push('  Not in this seasonal window.');
    }
  }
  lines.push('', GEOLOGY_ETHICS_TITLE, GEOLOGY_ETHICS_NOTICE, '', 'Group note', state.note || 'None yet.');
  return lines.join('\n');
}

export function loadGeologyPlan(
  storage: GeologyStorage | null | undefined,
  house: unknown,
  month?: number,
): LoadedGeologyPlan {
  const scope = resolveGeologyHouse(house);
  const fallback = defaultGeologyState(scope, month);
  if (!storage) return { saved: false, state: fallback };
  let raw: string | null;
  try {
    raw = storage.getItem(geologyStorageKey(scope));
  } catch {
    return { saved: false, state: fallback };
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > GEOLOGY_STORAGE_LIMIT) {
    return { saved: false, state: fallback };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { saved: false, state: fallback };
    const record = parsed as Record<string, unknown>;
    if (record.v !== GEOLOGY_STORAGE_VERSION || record.house !== scope) return { saved: false, state: fallback };
    return { saved: true, state: prepareGeologyState(record, month) };
  } catch {
    return { saved: false, state: fallback };
  }
}

export function saveGeologyPlan(storage: GeologyStorage | null | undefined, input: unknown, month?: number): GeologyState {
  const state = prepareGeologyState(input, month);
  if (!storage) return state;
  const payload = JSON.stringify(state);
  if (payload.length > GEOLOGY_STORAGE_LIMIT) return state;
  try {
    storage.setItem(geologyStorageKey(state.house), payload);
  } catch {
    // The planner still works on screen when storage is blocked.
  }
  return state;
}

export function resetGeologyPlan(storage: GeologyStorage | null | undefined, house: unknown, month?: number): GeologyState {
  const scope = resolveGeologyHouse(house);
  const next = defaultGeologyState(scope, month);
  if (!storage) return next;
  try {
    storage.removeItem(geologyStorageKey(scope));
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

function normalizeSiteIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !SITE_ID_SET.has(item) || ids.includes(item)) continue;
    ids.push(item);
  }
  return ids;
}

function normalizeChecks(value: unknown): GeologyChecklist {
  const checks = defaultGeologyChecks();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return checks;
  const record = value as Record<string, unknown>;
  for (const id of GEOLOGY_CHECK_IDS) checks[id] = record[id] === true;
  return checks;
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

function isCheckId(value: string): value is GeologyCheckId {
  return (GEOLOGY_CHECK_IDS as readonly string[]).includes(value);
}

function escapeRegExp(phrase: string): string {
  return phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function amenityPattern(house: GeologyHouseScope): RegExp {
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

function sentenceBlocked(sentence: string, house: GeologyHouseScope): boolean {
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
