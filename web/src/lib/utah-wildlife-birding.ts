/**
 * Utah Valley and Wasatch Back birding, wildlife watching, and wetlands.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. Together is the
 * River House plus the Ranch House. The Lindon House is a separate stay.
 * Check-in and check-out are read from `houseStay`. Quiet hours are read from
 * `quietHoursSentence` — house rules keep that clock; house-stay does not
 * export one. Map links are Google search URLs. Published copy does not
 * invent a fee, a phone number, a street address, a refuge hour, a rating,
 * or a booking pitch. Plans persist under
 * `uml-utah-wildlife-birding-v1:<house>`.
 */

import { quietHoursSentence } from './house-rules';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import type { HouseId } from './market/types';

export type BirdingHouseScope = HouseId | 'together';

export const BIRDING_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export const BIRDING_SEASONS = [
  'winter_eagles_and_waterfowl',
  'spring_flyway_migration',
  'summer_alpine_songbirds_and_moose',
  'autumn_migration_and_wma_awareness',
] as const;
export type BirdingSeason = (typeof BIRDING_SEASONS)[number];

export const BIRDING_HABITATS = ['wetlands_boardwalk', 'canyon_riparian', 'mountain_meadow', 'flyway_day_trip'] as const;
export type BirdingHabitat = (typeof BIRDING_HABITATS)[number];
export type BirdingHabitatFilter = BirdingHabitat | 'all';

export const BIRDING_SITE_IDS = [
  'provo-river-delta',
  'powell-slough',
  'vivian-parkway',
  'deer-creek-eagles',
  'cascade-wasatch',
  'bear-river-refuge',
] as const;
export type BirdingSiteId = (typeof BIRDING_SITE_IDS)[number];

export const BIRDING_CHECK_IDS = [
  'binoculars',
  'spotting_scope',
  'layers',
  'mud_boots',
  'thermos',
  'high_vis',
  'leash',
  'moose_distance',
  'dwr_dates',
  'usfws_road',
  'hearth',
  'warm_return',
] as const;
export type BirdingCheckId = (typeof BIRDING_CHECK_IDS)[number];
export type BirdingChecklist = Record<BirdingCheckId, boolean>;

/** Missing or out-of-range months land on the summer alpine window. */
export const BIRDING_SEASON_FALLBACK: BirdingSeason = 'summer_alpine_songbirds_and_moose';
export const BIRDING_DEFAULT_HABITAT: BirdingHabitatFilter = 'all';
export const BIRDING_DEFAULT_GROUP = 4;
export const BIRDING_SCOPE_PARTY = 8;

export const BIRDING_STORAGE_PREFIX = 'uml-utah-wildlife-birding-v1';
export const BIRDING_STORAGE_VERSION = 1;
export const BIRDING_STORAGE_LIMIT = 20000;
export const BIRDING_NOTE_LIMIT = 800;

export const BIRDING_SHEET_TITLE = 'Birding & Wildlife Watching Day Sheet';
export const BIRDING_GUIDE_KICKER = 'Guest birding planner';
export const BIRDING_GUIDE_HEADING = 'Utah Valley & Wasatch Back Birding, Wildlife Watching & Wetlands Sanctuary Guide';
export const BIRDING_GUIDE_LEDE =
  'A calm, binoculars-friendly plan for riparian wetlands, canyon birds, and ethical wildlife viewing around Utah Lake, Provo Canyon, and the Wasatch Back.';
export const BIRDING_COPY_LABEL = 'Copy Birding & Wildlife Watching Day Sheet';
export const BIRDING_RESET_LABEL = 'Reset this house';
export const BIRDING_ALL_HABITATS_LABEL = 'All habitats';
export const BIRDING_ALL_HABITATS_DETAIL =
  'Every habitat on this list, from the Utah Lake marshes to the canyon and the northern flyway. Turn on flat and boardwalk access to hide muddy dikes, alpine meadows, and the auto-tour.';
export const BIRDING_BOARDWALK_ON =
  'Flat paths and boardwalks only. Muddy dikes, alpine meadows, and the Bear River auto-tour are hidden.';
export const BIRDING_BOARDWALK_OFF = 'All stops, including muddy dikes, alpine meadows, and the driving auto-tour.';
export const BIRDING_EMPTY_SITES =
  'No stop in this filter is a flat boardwalk. Muddy dikes, alpine meadows, and the Bear River auto-tour stay on the full list when flat and boardwalk access is off.';

export const BIRDING_ETHICS_TITLE = 'Ethical Wildlife & Wetlands Safety';
export const BIRDING_ETHICS_NOTICE =
  'Stay well back from moose, mule deer, and nesting birds. Moose along willow creeks or with calves can charge if crowded. Never feed or bait wildlife. Keep pets leashed and out of sensitive nesting marshes. Check Utah DWR seasonal waterfowl hunting dates and wear high-visibility colors near WMAs in autumn/winter. Respect private property boundaries.';

export const BIRDING_HOUSE_LABEL: Record<BirdingHouseScope, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River House + Ranch House',
};

export type BirdingSeasonGuide = {
  id: BirdingSeason;
  label: string;
  span: string;
  detail: string;
};

export const BIRDING_SEASON_GUIDE: Record<BirdingSeason, BirdingSeasonGuide> = {
  winter_eagles_and_waterfowl: {
    id: 'winter_eagles_and_waterfowl',
    label: 'Winter eagles and waterfowl',
    span: 'December through February',
    detail:
      'December through February is the winter eagle and waterfowl window. Deer Creek Reservoir and the Provo Canyon corridor hold winter bald eagles, golden eagles, and open-water migrants. American dippers and belted kingfishers stay on the Provo River. Powell Slough can be muddy, and waterfowl hunting may be underway: check Utah DWR seasonal dates and wear high-visibility colors near the WMA. Verify Bear River auto-tour road and visitor-center conditions directly with USFWS before a northern drive.',
  },
  spring_flyway_migration: {
    id: 'spring_flyway_migration',
    label: 'Spring flyway migration',
    span: 'March through May',
    detail:
      'March through May is the spring flyway migration. Restored wetlands at the Provo River Delta and Powell Slough fill with seasonal waterfowl, herons, and migrating birds. American dippers and belted kingfishers stay on the canyon river. Moose may use willow creeks as snow melts, so keep a wide distance. Verify the Bear River auto-tour with USFWS before a full-day drive.',
  },
  summer_alpine_songbirds_and_moose: {
    id: 'summer_alpine_songbirds_and_moose',
    label: 'Summer alpine songbirds and moose',
    span: 'June through August',
    detail:
      'June through August is the alpine songbird and moose window. Cascade Springs and Wasatch Mountain State Park meadows hold hummingbirds, wild turkeys, and alpine songbirds. Moose use the willow habitat: stay well back, especially from moose with calves, because a crowded moose can charge. Valley marshes still hold marsh wrens, ospreys, and ducks, with mosquitoes and mud at Powell Slough.',
  },
  autumn_migration_and_wma_awareness: {
    id: 'autumn_migration_and_wma_awareness',
    label: 'Autumn migration and WMA awareness',
    span: 'September through November',
    detail:
      'September through November is autumn migration and WMA awareness. Waterfowl move through the Provo River Delta, Powell Slough, and the Utah Lake shore, and bald eagles return as open water concentrates birds. Check Utah DWR seasonal waterfowl hunting dates before a marsh morning, and wear high-visibility colors near WMAs. Powell Slough stays muddy. Moose remain in willow habitat at Cascade Springs and the Heber Valley meadows: keep a wide distance.',
  },
};

export type BirdingHabitatGuide = {
  id: BirdingHabitat;
  label: string;
  detail: string;
};

export const BIRDING_HABITAT_GUIDE: Record<BirdingHabitat, BirdingHabitatGuide> = {
  wetlands_boardwalk: {
    id: 'wetlands_boardwalk',
    label: 'Wetlands and boardwalks',
    detail: 'Restored marshes, boardwalks, and viewing towers along Utah Lake, including the Provo River Delta and Powell Slough.',
  },
  canyon_riparian: {
    id: 'canyon_riparian',
    label: 'Canyon riparian',
    detail: 'The Provo River and Vivian Park corridor, plus the Deer Creek shoreline where winter eagles gather.',
  },
  mountain_meadow: {
    id: 'mountain_meadow',
    label: 'Mountain meadow',
    detail: 'Cascade Springs and Wasatch Mountain State Park meadows, with alpine songbirds and moose in the willows.',
  },
  flyway_day_trip: {
    id: 'flyway_day_trip',
    label: 'Flyway day trip',
    detail:
      'The Bear River Migratory Bird Refuge auto-tour in northern Utah. Verify seasonal road and visitor-center conditions directly with USFWS before driving.',
  },
};

export type BirdingSite = {
  id: BirdingSiteId;
  name: string;
  area: string;
  summary: string;
  seasonNote: string;
  habitat: BirdingHabitat;
  boardwalk: boolean;
  mapQuery: string;
  mapUrl: string;
};

export type BirdingCheckItem = {
  id: BirdingCheckId;
  label: string;
  detail: string;
};

export type BirdingOptics = {
  binoculars: number;
  scopes: number;
  layers: number;
};

export type BirdingStayClock = {
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type BirdingStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type BirdingPlan = {
  v: typeof BIRDING_STORAGE_VERSION;
  house: BirdingHouseScope;
  season: BirdingSeason;
  habitat: BirdingHabitatFilter;
  boardwalk: boolean;
  siteIds: BirdingSiteId[];
  groupSize: number;
  checklist: BirdingChecklist;
  note: string;
};

export type LoadedBirdingPlan = {
  saved: boolean;
  plan: BirdingPlan;
};

const STAY_IDS: Record<BirdingHouseScope, readonly HouseId[]> = {
  river: ['river'],
  ranch: ['ranch'],
  lindon: ['lindon'],
  together: ['river', 'ranch'],
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const HOUSE_PREP: Record<BirdingHouseScope, string> = {
  river:
    'The River House is in Provo Canyon. Step right into the Provo River and Vivian Park riparian corridor for American dippers, belted kingfishers, ospreys, and mule deer. Dry muddy boots and stage binoculars and spotting scopes in the heated game garage. Warm up after dawn frost in the hot tub or the barrel sauna within published canyon quiet hours.',
  ranch:
    'The Ranch House is in the Lindon foothills, just minutes from Powell Slough Waterfowl Management Area and the Provo River Delta along Utah Lake. Watch foothill songbirds from the fenced yard. Unwind beside the brick fireplace, the pergola hot tub, or the detached casita.',
  lindon:
    'The Lindon House is in Lindon, with quick valley access to Powell Slough, the Provo River Delta, and the Utah Lake shore. Sip dawn thermos brew from the kitchen and coffee station on the covered porch overlooking the fenced yard, then warm up inside by the stone fireplace.',
  together:
    'This stay pairs the River House and the Ranch House only. The Lindon House is not part of this stay. At the River House in Provo Canyon, step right into the Provo River and Vivian Park riparian corridor for American dippers, belted kingfishers, ospreys, and mule deer. Dry muddy boots and stage binoculars and spotting scopes in the heated game garage. Warm up after dawn frost in the hot tub or the barrel sauna within published canyon quiet hours. At the Ranch House in the Lindon foothills, just minutes from Powell Slough Waterfowl Management Area and the Provo River Delta along Utah Lake, watch foothill songbirds from the fenced yard. Unwind beside the brick fireplace, the pergola hot tub, or the detached casita.',
};

const WRONG_AMENITY: Record<BirdingHouseScope, readonly string[]> = {
  river: [
    'fenced lawn',
    'fenced yard',
    'pool table',
    'arcade cabinet',
    'arcade',
    'detached casita',
    'casita',
    'pergola hot tub',
    'pergola',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'brick fireplace',
    'game room',
    'coffee station',
    'lindon house',
  ],
  ranch: [
    'barrel sauna',
    'sauna',
    'river frontage',
    'riverfront',
    'river bank',
    'riverbank',
    'heated game garage',
    'game garage',
    'main lodge',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'game room',
    'pool table',
    'arcade cabinet',
    'arcade',
    'coffee station',
    'lindon house',
  ],
  lindon: [
    'swimming suit',
    'swim suit',
    'swimsuit',
    'swimwear',
    'pergola hot tub',
    'hot tub',
    'barrel sauna',
    'sauna',
    'river frontage',
    'riverfront',
    'river bank',
    'riverbank',
    'game room',
    'pool table',
    'arcade cabinet',
    'arcade',
    'heated game garage',
    'game garage',
    'pergola',
    'detached casita',
    'casita',
    'brick fireplace',
    'main lodge',
  ],
  together: [
    'lindon house',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'coffee station',
    'game room',
    'pool table',
    'arcade cabinet',
    'arcade',
  ],
};

type SiteSeed = Omit<BirdingSite, 'mapUrl'>;

const SITE_SEEDS: readonly SiteSeed[] = [
  {
    id: 'provo-river-delta',
    name: 'Provo River Delta Restoration Area',
    area: 'Provo / Utah Lake Mouth',
    summary:
      'Restored braided wetlands with accessible boardwalks and viewing towers for American white pelicans, herons, bald eagles, and seasonal waterfowl.',
    seasonNote: 'Use the boardwalks and towers, and give nesting birds a wide berth. Confirm current field conditions before you go.',
    habitat: 'wetlands_boardwalk',
    boardwalk: true,
    mapQuery: 'Provo River Delta Restoration Area Utah Lake',
  },
  {
    id: 'powell-slough',
    name: 'Powell Slough Waterfowl Management Area',
    area: 'Orem / Utah Lake',
    summary: 'A close valley marsh near the Ranch House and Lindon, with marsh wrens, ospreys, ducks, and shoreline sunsets.',
    seasonNote:
      'Expect seasonal mud, mosquitoes, and autumn waterfowl-hunting visibility awareness. Check Utah DWR seasonal waterfowl hunting dates and wear high-visibility colors near this WMA in autumn/winter.',
    habitat: 'wetlands_boardwalk',
    boardwalk: false,
    mapQuery: 'Powell Slough Waterfowl Management Area Orem Utah',
  },
  {
    id: 'vivian-parkway',
    name: 'Vivian Park and Provo River Parkway Riparian Corridor',
    area: 'Provo Canyon',
    summary:
      'Year-round American dippers, belted kingfishers, canyon raptors, and mule deer on the paved riparian corridor beside the River House.',
    seasonNote: 'The parkway is a flat walk in every season. Dawn frost is common in the canyon. Give mule deer room.',
    habitat: 'canyon_riparian',
    boardwalk: true,
    mapQuery: 'Vivian Park Provo River Parkway Provo Canyon Utah',
  },
  {
    id: 'deer-creek-eagles',
    name: 'Deer Creek Reservoir Shoreline and Provo Canyon Winter Eagle Corridor',
    area: 'Wasatch Back',
    summary: 'Winter bald eagles, golden eagles, and open-water migrations along the reservoir shoreline and the Provo Canyon eagle corridor.',
    seasonNote: 'This is the winter eagle watch. Shoulder seasons still deserve a scan of the open water. The shoreline is not a boardwalk.',
    habitat: 'canyon_riparian',
    boardwalk: false,
    mapQuery: 'Deer Creek Reservoir Provo Canyon Utah eagles',
  },
  {
    id: 'cascade-wasatch',
    name: 'Cascade Springs and Wasatch Mountain State Park Meadows',
    area: 'Midway / Heber Valley',
    summary: 'Alpine songbirds, wild turkeys, and hummingbirds in the meadows, and moose in the willow habitat.',
    seasonNote:
      'Keep a wide distance from moose, especially along willow creeks or with calves. The alpine road is seasonal. Confirm it with UDOT and the U.S. Forest Service before you drive.',
    habitat: 'mountain_meadow',
    boardwalk: false,
    mapQuery: 'Cascade Springs Wasatch Mountain State Park Midway Utah',
  },
  {
    id: 'bear-river-refuge',
    name: 'Bear River Migratory Bird Refuge',
    area: 'Northern Utah',
    summary: 'A Pacific Flyway and Central Flyway wetland auto-tour loop, and a full-day drive from Utah Valley.',
    seasonNote: 'Verify seasonal road and visitor-center conditions directly with USFWS before driving.',
    habitat: 'flyway_day_trip',
    boardwalk: false,
    mapQuery: 'Bear River Migratory Bird Refuge Utah',
  },
];

const SITE_ID_SET = new Set<string>(BIRDING_SITE_IDS);
const CHECK_ID_SET = new Set<string>(BIRDING_CHECK_IDS);

export function birdingMapSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query: query.trim() });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export const BIRDING_SITES: readonly BirdingSite[] = SITE_SEEDS.map((seed) => ({
  ...seed,
  mapUrl: birdingMapSearchUrl(seed.mapQuery),
}));

export function resolveBirdingHouse(value: unknown): BirdingHouseScope {
  if (typeof value === 'string' && (BIRDING_HOUSES as readonly string[]).includes(value)) return value as BirdingHouseScope;
  return 'together';
}

export function birdingStayHouses(house: unknown): readonly HouseId[] {
  return STAY_IDS[resolveBirdingHouse(house)];
}

export function monthToBirdingSeason(month?: number | null): BirdingSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return BIRDING_SEASON_FALLBACK;
  if (month === 12 || month <= 2) return 'winter_eagles_and_waterfowl';
  if (month <= 5) return 'spring_flyway_migration';
  if (month <= 8) return 'summer_alpine_songbirds_and_moose';
  return 'autumn_migration_and_wma_awareness';
}

export function resolveBirdingSeason(value: unknown, month?: number | null): BirdingSeason {
  if (
    value === 'winter_eagles_and_waterfowl' ||
    value === 'spring_flyway_migration' ||
    value === 'summer_alpine_songbirds_and_moose' ||
    value === 'autumn_migration_and_wma_awareness'
  ) {
    return value;
  }
  return monthToBirdingSeason(month);
}

export function resolveBirdingHabitat(value: unknown): BirdingHabitatFilter {
  if (value === 'wetlands_boardwalk' || value === 'canyon_riparian' || value === 'mountain_meadow' || value === 'flyway_day_trip' || value === 'all') {
    return value;
  }
  return BIRDING_DEFAULT_HABITAT;
}

export function birdingSleepCap(house: unknown): number {
  const scope = resolveBirdingHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampBirdingGroup(house: unknown, groupSize: unknown): number {
  const cap = birdingSleepCap(house);
  const numeric = typeof groupSize === 'number' ? groupSize : typeof groupSize === 'string' && groupSize.trim() !== '' ? Number(groupSize) : Number.NaN;
  if (!Number.isFinite(numeric)) return 1;
  const raw = Math.trunc(numeric);
  if (raw < 1) return 1;
  if (raw > cap) return cap;
  return raw;
}

export function birdingOptics(groupSize: number): BirdingOptics {
  const group = Math.max(1, Math.trunc(Number.isFinite(groupSize) ? groupSize : 1));
  return {
    binoculars: group,
    scopes: Math.max(1, Math.ceil(group / BIRDING_SCOPE_PARTY)),
    layers: group,
  };
}

export function birdingOpticsLine(groupSize: number): string {
  const optics = birdingOptics(groupSize);
  return `Pack ${countNoun(optics.binoculars, 'pair of binoculars', 'pairs of binoculars')}, ${countNoun(optics.scopes, 'spotting scope', 'spotting scopes')}, and ${countNoun(optics.layers, 'warm layer', 'warm layers')}.`;
}

export function birdingStayClock(house: unknown): BirdingStayClock {
  const ids = birdingStayHouses(house);
  return {
    checkIn: sharedStayValue(ids, (id) => houseStay(id).checkIn),
    checkOut: sharedStayValue(ids, (id) => houseStay(id).checkOut),
    quietHours: sharedStayValue(ids, (id) => quietHoursSentence(id)),
  };
}

export function birdingStayClockLine(house: unknown): string {
  const clock = birdingStayClock(house);
  return `Check-in ${clock.checkIn}. Check-out ${clock.checkOut}. ${clock.quietHours}`;
}

export function birdingHousePrep(house: unknown): string {
  const scope = resolveBirdingHouse(house);
  const quiet = birdingStayClock(scope).quietHours;
  const body = HOUSE_PREP[scope];
  return quiet.length > 0 ? `${body} ${quiet}` : body;
}

export function visibleBirdingSites(habitat: unknown, boardwalk: unknown): readonly BirdingSite[] {
  const selected = resolveBirdingHabitat(habitat);
  const flat = boardwalk === true;
  return BIRDING_SITES.filter((site) => {
    if (flat && !site.boardwalk) return false;
    if (selected !== 'all' && site.habitat !== selected) return false;
    return true;
  });
}

export function birdingChecks(house: unknown, groupSize?: unknown): readonly BirdingCheckItem[] {
  const scope = resolveBirdingHouse(house);
  const group = clampBirdingGroup(scope, groupSize === undefined ? BIRDING_DEFAULT_GROUP : groupSize);
  const optics = birdingOptics(group);
  return BIRDING_CHECK_IDS.flatMap((id) => {
    const item = checkItem(id, scope, optics);
    return item ? [item] : [];
  });
}

export function birdingStorageKey(house: unknown): string {
  return `${BIRDING_STORAGE_PREFIX}:${resolveBirdingHouse(house)}`;
}

export function emptyBirdingChecklist(): BirdingChecklist {
  return {
    binoculars: false,
    spotting_scope: false,
    layers: false,
    mud_boots: false,
    thermos: false,
    high_vis: false,
    leash: false,
    moose_distance: false,
    dwr_dates: false,
    usfws_road: false,
    hearth: false,
    warm_return: false,
  };
}

export function defaultBirdingPlan(house: unknown, month?: number | null): BirdingPlan {
  const scope = resolveBirdingHouse(house);
  return {
    v: BIRDING_STORAGE_VERSION,
    house: scope,
    season: monthToBirdingSeason(month),
    habitat: BIRDING_DEFAULT_HABITAT,
    boardwalk: false,
    siteIds: [],
    groupSize: clampBirdingGroup(scope, BIRDING_DEFAULT_GROUP),
    checklist: emptyBirdingChecklist(),
    note: '',
  };
}

export function scrubBirdingNote(house: unknown, value: unknown, max = BIRDING_NOTE_LIMIT): string {
  const scope = resolveBirdingHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max >= 0 ? max : BIRDING_NOTE_LIMIT;
  if (limit === 0) return '';
  let text = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const dollar = String.fromCharCode(36);
  const rules: RegExp[] = [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\+\d{10,15}\b/g,
    /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\(\d{3}\)\s*\d{3}[-.\s]\d{4}/g,
    /\b801-\d{0,7}\b/g,
    new RegExp(`${'\\'}${dollar}\\s?\\d[\\d,]*(?:[.,]\\d{2})?`, 'g'),
    /\b\d[\d,]*(?:[.,]\d{2})?\s*(?:dollars|usd)\b/gi,
    /\busd\s*\d[\d,]*(?:[.,]\d{2})?\b/gi,
    new RegExp(`${'\\'}${dollar}`, 'g'),
    /\bwi-?fi\s+pass(?:word|code)\s*[:=]?\s*\S+/gi,
    /\bdoor[-\s]*codes?\s*[:=#]?\s*[A-Z0-9-]{2,16}/gi,
    /\bpass(?:words?|codes?)\s*[:=]?\s*\S+/gi,
    /\bwi-?fi\b/gi,
    /\bdoor[-\s]*codes?\b/gi,
    /\bpass(?:words?|codes?)\b/gi,
    /\b(?:book\s+now|instantly\s+book|pay\s+now|we\s+will\s+charge)\b/gi,
    /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b/gi,
    /\bstar\s+ratings?\b|\bstar\s+rating\b/gi,
    /\brated\s+\d(?:\.\d{1,2})?\b/gi,
    /\brated\b/gi,
    /\bstars?\b/gi,
  ];
  for (const rule of rules) text = text.replace(rule, ' ');
  const phrases = [...WRONG_AMENITY[scope]].sort((a, b) => b.length - a.length);
  for (const phrase of phrases) text = text.replace(phrasePattern(phrase), ' ');
  const cleaned = cleanSpaces(text);
  if (!/[A-Za-z0-9]/.test(cleaned)) return '';
  return cleaned.slice(0, limit).trim();
}

export function prepareBirdingPlan(input: unknown, month?: number | null): BirdingPlan {
  const scope = resolveBirdingHouse(readField(input, 'house'));
  if (!input || typeof input !== 'object' || Array.isArray(input)) return defaultBirdingPlan(scope, month);
  const groupField = readField(input, 'groupSize');
  return {
    v: BIRDING_STORAGE_VERSION,
    house: scope,
    season: resolveBirdingSeason(readField(input, 'season'), month),
    habitat: resolveBirdingHabitat(readField(input, 'habitat')),
    boardwalk: readField(input, 'boardwalk') === true,
    siteIds: normalizeSiteIds(readField(input, 'siteIds')),
    groupSize: clampBirdingGroup(scope, groupField === undefined ? BIRDING_DEFAULT_GROUP : groupField),
    checklist: normalizeChecklist(scope, readField(input, 'checklist')),
    note: scrubBirdingNote(scope, readField(input, 'note')),
  };
}

export function toggleBirdingSite(plan: BirdingPlan, id: string): BirdingPlan {
  if (!SITE_ID_SET.has(id)) return plan;
  const siteId = id as BirdingSiteId;
  const siteIds = plan.siteIds.includes(siteId) ? plan.siteIds.filter((item) => item !== siteId) : [...plan.siteIds, siteId];
  return { ...plan, siteIds };
}

export function toggleBirdingCheck(plan: BirdingPlan, id: string): BirdingPlan {
  if (!CHECK_ID_SET.has(id)) return plan;
  const checkId = id as BirdingCheckId;
  if (checkId === 'warm_return' && plan.house === 'lindon') return plan;
  if (checkId === 'hearth' && plan.house !== 'lindon') return plan;
  return { ...plan, checklist: { ...plan.checklist, [checkId]: !plan.checklist[checkId] } };
}

export function formatBirdingDaySheet(input?: unknown, month?: number | null): string {
  const plan = prepareBirdingPlan(input, month);
  const season = BIRDING_SEASON_GUIDE[plan.season];
  const habitatLabel = plan.habitat === 'all' ? BIRDING_ALL_HABITATS_LABEL : BIRDING_HABITAT_GUIDE[plan.habitat].label;
  const habitatDetail = plan.habitat === 'all' ? BIRDING_ALL_HABITATS_DETAIL : BIRDING_HABITAT_GUIDE[plan.habitat].detail;
  const cap = birdingSleepCap(plan.house);
  const optics = birdingOptics(plan.groupSize);
  const saved = plan.siteIds.flatMap((id) => {
    const site = BIRDING_SITES.find((item) => item.id === id);
    return site ? [site] : [];
  });
  const lines = [
    BIRDING_SHEET_TITLE,
    BIRDING_GUIDE_HEADING,
    `House: ${BIRDING_HOUSE_LABEL[plan.house]}`,
    `Stay: ${birdingStayClockLine(plan.house)}`,
    'House staging',
    birdingHousePrep(plan.house),
    '',
    BIRDING_ETHICS_TITLE,
    BIRDING_ETHICS_NOTICE,
    '',
    `Migration window: ${season.label}`,
    season.span,
    season.detail,
    `Habitat: ${habitatLabel}`,
    habitatDetail,
    `Flat and boardwalk access: ${plan.boardwalk ? 'yes' : 'no'}`,
    `Group: ${plan.groupSize}`,
    `Overnight cap: ${cap}`,
    `Binoculars: ${optics.binoculars}`,
    `Spotting scopes: ${optics.scopes}`,
    `Warm layers: ${optics.layers}`,
    birdingOpticsLine(plan.groupSize),
    '',
    'Birding and wildlife stops',
  ];
  if (saved.length === 0) {
    lines.push('None chosen yet.');
  } else {
    for (const site of saved) {
      lines.push(
        `- ${site.name}`,
        `  ${site.area}`,
        `  ${BIRDING_HABITAT_GUIDE[site.habitat].label}`,
        `  ${site.summary}`,
        `  ${site.seasonNote}`,
        `  Map: ${site.mapUrl}`,
      );
    }
  }
  lines.push('', 'Field optics and layers');
  for (const item of birdingChecks(plan.house, plan.groupSize)) {
    lines.push(`- ${item.label}: ${plan.checklist[item.id] ? 'packed' : 'still to pack'}`, `  ${item.detail}`);
  }
  lines.push('', BIRDING_ETHICS_TITLE, BIRDING_ETHICS_NOTICE, '', 'Field note', plan.note || 'None yet.');
  return lines.join('\n');
}

export function birdingPublishedCorpus(house: unknown): string {
  const scope = resolveBirdingHouse(house);
  const cap = birdingSleepCap(scope);
  return [
    BIRDING_HOUSE_LABEL[scope],
    BIRDING_GUIDE_HEADING,
    BIRDING_GUIDE_LEDE,
    BIRDING_COPY_LABEL,
    BIRDING_RESET_LABEL,
    BIRDING_SHEET_TITLE,
    birdingHousePrep(scope),
    birdingStayClockLine(scope),
    birdingOpticsLine(BIRDING_DEFAULT_GROUP),
    birdingOpticsLine(cap),
    BIRDING_BOARDWALK_ON,
    BIRDING_BOARDWALK_OFF,
    BIRDING_EMPTY_SITES,
    ...BIRDING_SEASONS.flatMap((id) => [BIRDING_SEASON_GUIDE[id].label, BIRDING_SEASON_GUIDE[id].span, BIRDING_SEASON_GUIDE[id].detail]),
    BIRDING_ALL_HABITATS_LABEL,
    BIRDING_ALL_HABITATS_DETAIL,
    ...BIRDING_HABITATS.flatMap((id) => [BIRDING_HABITAT_GUIDE[id].label, BIRDING_HABITAT_GUIDE[id].detail]),
    ...BIRDING_SITES.flatMap((site) => [site.name, site.area, site.summary, site.seasonNote, site.mapQuery, site.mapUrl]),
    ...birdingChecks(scope, cap).flatMap((item) => [item.label, item.detail]),
    BIRDING_ETHICS_TITLE,
    BIRDING_ETHICS_NOTICE,
    formatBirdingDaySheet(defaultBirdingPlan(scope, 1), 1),
    formatBirdingDaySheet(defaultBirdingPlan(scope, 4), 4),
    formatBirdingDaySheet(defaultBirdingPlan(scope, 7), 7),
    formatBirdingDaySheet(defaultBirdingPlan(scope, 10), 10),
  ].join('\n');
}

export function birdingPublishIssues(text: string): string[] {
  const dollar = String.fromCharCode(36);
  const price = new RegExp(`${'\\'}${dollar}|\\b(?:fee|fees|dollars|usd|admission)\\b`, 'i');
  const phone = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b801-\d|\+\d{10,15}\b|\(\d{3}\)\s*\d{3}/;
  const rating = /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d/i;
  const booking = /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i;
  const secret = /\bdoor[-\s]*codes?\b|\bwi-?fi\b|\bpass(?:words?|codes?)\b/i;
  const address = /\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|circle|cir|lane|ln|way|court|ct|boulevard|blvd)\b/i;
  const hours = /\b(?:open daily|closes at|opens at|shop hours|store hours|park hours|refuge hours|visitor-center hours|visitor center hours|business hours)\b/i;
  const problems: string[] = [];
  if (price.test(text)) problems.push('price');
  if (phone.test(text)) problems.push('phone');
  if (rating.test(text)) problems.push('rating');
  if (booking.test(text)) problems.push('booking');
  if (secret.test(text)) problems.push('secret');
  if (address.test(text)) problems.push('address');
  if (hours.test(text)) problems.push('hours');
  return problems;
}

export function loadBirdingPlan(
  storage: BirdingStorage | null | undefined,
  house: unknown,
  month?: number | null,
): LoadedBirdingPlan {
  const scope = resolveBirdingHouse(house);
  const fallback = defaultBirdingPlan(scope, month);
  if (!storage) return { saved: false, plan: fallback };
  let raw: string | null;
  try {
    raw = storage.getItem(birdingStorageKey(scope));
  } catch {
    return { saved: false, plan: fallback };
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > BIRDING_STORAGE_LIMIT) {
    return { saved: false, plan: fallback };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { saved: false, plan: fallback };
    const record = parsed as Record<string, unknown>;
    if (record.v !== BIRDING_STORAGE_VERSION || record.house !== scope) return { saved: false, plan: fallback };
    return { saved: true, plan: prepareBirdingPlan(record, month) };
  } catch {
    return { saved: false, plan: fallback };
  }
}

export function saveBirdingPlan(
  storage: BirdingStorage | null | undefined,
  input: unknown,
  month?: number | null,
): BirdingPlan {
  const plan = prepareBirdingPlan(input, month);
  if (!storage) return plan;
  const payload = JSON.stringify(plan);
  if (payload.length > BIRDING_STORAGE_LIMIT) return plan;
  try {
    storage.setItem(birdingStorageKey(plan.house), payload);
  } catch {
    // The planner still works on screen when storage is blocked.
  }
  return plan;
}

export function resetBirdingPlan(
  storage: BirdingStorage | null | undefined,
  house: unknown,
  month?: number | null,
): BirdingPlan {
  const scope = resolveBirdingHouse(house);
  const next = defaultBirdingPlan(scope, month);
  if (!storage) return next;
  try {
    storage.removeItem(birdingStorageKey(scope));
  } catch {
    // The screen still returns to a clean plan for this house.
  }
  return next;
}

function checkItem(id: BirdingCheckId, house: BirdingHouseScope, optics: BirdingOptics): BirdingCheckItem | null {
  switch (id) {
    case 'binoculars':
      return {
        id,
        label: 'Binoculars',
        detail: `${countNoun(optics.binoculars, 'pair of binoculars', 'pairs of binoculars')}, one for each person.`,
      };
    case 'spotting_scope':
      return {
        id,
        label: 'Spotting scope',
        detail: `${countNoun(optics.scopes, 'spotting scope', 'spotting scopes')}. ${scopeDetail(house)}`,
      };
    case 'layers':
      return {
        id,
        label: 'Warm layers',
        detail: `${countNoun(optics.layers, 'warm layer', 'warm layers')}, one for each person, for dawn frost and canyon wind.`,
      };
    case 'mud_boots':
      return { id, label: 'Mud boots', detail: bootDetail(house) };
    case 'thermos':
      return { id, label: 'Dawn thermos', detail: thermosDetail(house) };
    case 'high_vis':
      return {
        id,
        label: 'High-visibility colors',
        detail: 'Wear high-visibility colors near WMAs in autumn/winter, and check Utah DWR seasonal waterfowl hunting dates before a marsh morning.',
      };
    case 'leash':
      return {
        id,
        label: 'Leashed pets',
        detail: 'Keep pets leashed and out of sensitive nesting marshes.',
      };
    case 'moose_distance':
      return {
        id,
        label: 'Moose and nesting distance',
        detail: 'Stay well back from moose, mule deer, and nesting birds. Moose along willow creeks or with calves can charge if crowded.',
      };
    case 'dwr_dates':
      return {
        id,
        label: 'Utah DWR hunting dates',
        detail: 'Check Utah DWR seasonal waterfowl hunting dates. Do not assume a WMA is empty of hunters.',
      };
    case 'usfws_road':
      return {
        id,
        label: 'Bear River road check',
        detail: 'Before the Bear River Migratory Bird Refuge auto-tour, verify seasonal road and visitor-center conditions directly with USFWS.',
      };
    case 'hearth':
      return hearthCheck(house);
    case 'warm_return':
      return warmReturnCheck(house);
    default: {
      const leftover: never = id;
      return leftover;
    }
  }
}

function scopeDetail(house: BirdingHouseScope): string {
  if (house === 'river') return 'Stage them with the binoculars in the heated game garage.';
  if (house === 'ranch') return 'Pack them for Powell Slough, the Provo River Delta towers, and foothill songbirds in the fenced yard.';
  if (house === 'lindon') return 'Pack them for Powell Slough, the Provo River Delta, and the Utah Lake shore.';
  return 'Stage them in the River House heated game garage, and pack a scope for the Ranch House marsh morning.';
}

function bootDetail(house: BirdingHouseScope): string {
  if (house === 'river') return 'Dry muddy boots in the heated game garage after the riparian walk.';
  if (house === 'ranch') return 'Expect seasonal mud and mosquitoes at Powell Slough.';
  if (house === 'lindon') return 'Expect seasonal mud at Powell Slough and the Provo River Delta.';
  return 'Dry River House boots in the heated game garage. Expect seasonal mud at Powell Slough after a Ranch House morning.';
}

function thermosDetail(house: BirdingHouseScope): string {
  if (house === 'lindon') {
    return 'Sip dawn thermos brew from the kitchen and coffee station on the covered porch overlooking the fenced yard.';
  }
  if (house === 'river') return 'Fill a dawn thermos before you step onto the Provo River corridor.';
  if (house === 'ranch') return 'Fill a dawn thermos before the drive to Powell Slough and the Provo River Delta.';
  return 'Fill a dawn thermos at the River House and at the Ranch House before you leave.';
}

function hearthCheck(house: BirdingHouseScope): BirdingCheckItem | null {
  if (house !== 'lindon') return null;
  return {
    id: 'hearth',
    label: 'Stone fireplace',
    detail: 'Warm up inside by the stone fireplace after the marsh. The covered porch and the fenced yard are the outdoor seats.',
  };
}

function warmReturnCheck(house: BirdingHouseScope): BirdingCheckItem | null {
  if (house === 'lindon') return null;
  if (house === 'river') {
    return {
      id: 'warm_return',
      label: 'Swimwear for the soak',
      detail: 'A change of swimwear for the hot tub or the barrel sauna after dawn frost. Finish the soak within published canyon quiet hours.',
    };
  }
  if (house === 'ranch') {
    return {
      id: 'warm_return',
      label: 'Swimwear for the soak',
      detail: 'A change of swimwear for the pergola hot tub. The brick fireplace and the detached casita are the dry warm-up.',
    };
  }
  return {
    id: 'warm_return',
    label: 'Swimwear for the soak',
    detail:
      'A change of swimwear for the River House hot tub and barrel sauna, and for the Ranch House pergola hot tub. The brick fireplace and the detached casita are the dry warm-up at the Ranch House.',
  };
}

function sharedStayValue(ids: readonly HouseId[], pick: (id: HouseId) => string): string {
  const parts = ids.map((id) => ({ id, value: pick(id).trim() })).filter((part) => part.value.length > 0);
  const unique = [...new Set(parts.map((part) => part.value))];
  if (unique.length === 1) return unique[0] ?? '';
  return parts.map((part) => `${HOUSE_NAME[part.id]} ${part.value}`).join('. ');
}

function readField(input: unknown, key: string): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  return (input as Record<string, unknown>)[key];
}

function normalizeSiteIds(value: unknown): BirdingSiteId[] {
  if (!Array.isArray(value)) return [];
  const ids: BirdingSiteId[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !SITE_ID_SET.has(item) || ids.includes(item as BirdingSiteId)) continue;
    ids.push(item as BirdingSiteId);
  }
  return ids;
}

function normalizeChecklist(house: BirdingHouseScope, value: unknown): BirdingChecklist {
  const next = emptyBirdingChecklist();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return next;
  const record = value as Record<string, unknown>;
  for (const id of BIRDING_CHECK_IDS) {
    if (id === 'warm_return' && house === 'lindon') {
      next.warm_return = false;
      continue;
    }
    if (id === 'hearth' && house !== 'lindon') {
      next.hearth = false;
      continue;
    }
    next[id] = record[id] === true;
  }
  return next;
}

function phrasePattern(phrase: string): RegExp {
  const body = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`\\b${body}s?\\b`, 'gi');
}

function cleanSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
}

function countNoun(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
