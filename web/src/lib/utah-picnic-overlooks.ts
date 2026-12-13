/**
 * Utah mountain scenic picnics, canyon parks, and sunset overlooks.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. Together is the
 * River House plus the Ranch House. The Lindon House is a separate stay.
 * Check-in and check-out are read from `houseStay`. Quiet hours are read from
 * `quietHoursSentence`. Map links are Google search URLs. Published copy does
 * not invent a fee, a phone number, a street address, a park hour, a rating,
 * or a booking pitch. Plans persist under
 * `uml-utah-picnic-overlooks-v1:<house>`.
 */

import { quietHoursSentence } from './house-rules';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import type { HouseId } from './market/types';

export type { HouseId };
export type PicnicHouseScope = HouseId | 'together';

export const PICNIC_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export const PICNIC_SEASONS = ['warm_canyon_picnic', 'shoulder_sun_layers', 'winter_thermos_and_home'] as const;
export type PicnicSeason = (typeof PICNIC_SEASONS)[number];

export const PICNIC_VIBES = ['riverside_meadow', 'sunset_overlook', 'shaded_pavilion', 'valley_stroller_friendly'] as const;
export type PicnicVibe = (typeof PICNIC_VIBES)[number];
export type PicnicVibeFilter = PicnicVibe | 'all';

export const PICNIC_SPOT_IDS = [
  'vivian-park',
  'bridal-veil',
  'south-fork-big-springs',
  'nunns-park',
  'kyhv-peak',
  'lindon-fryer',
  'cascade-alpine',
] as const;
export type PicnicSpotId = (typeof PICNIC_SPOT_IDS)[number];

export const PICNIC_CHECK_IDS = [
  'coolers',
  'blankets',
  'trash_bags',
  'water',
  'layers',
  'pack_out',
  'wildlife',
  'fire_rules',
  'gate_check',
  'pavilion_plan',
  'warm_return',
] as const;
export type PicnicCheckId = (typeof PICNIC_CHECK_IDS)[number];
export type PicnicChecklist = Record<PicnicCheckId, boolean>;

/** Missing or out-of-range months land on the warm canyon picnic window. */
export const PICNIC_SEASON_FALLBACK: PicnicSeason = 'warm_canyon_picnic';
export const PICNIC_DEFAULT_VIBE: PicnicVibeFilter = 'all';
export const PICNIC_DEFAULT_GROUP = 4;

export const PICNIC_STORAGE_PREFIX = 'uml-utah-picnic-overlooks-v1';
export const PICNIC_STORAGE_VERSION = 1;
export const PICNIC_STORAGE_LIMIT = 20000;
export const PICNIC_NOTE_LIMIT = 800;

export const PICNIC_SHEET_TITLE = 'Picnic & Sunset Overlook Sheet';
export const PICNIC_GUIDE_KICKER = 'Guest picnic planner';
export const PICNIC_GUIDE_HEADING = 'Utah Mountain Scenic Picnics, Canyon Parks & Sunset Overlook Spots';
export const PICNIC_GUIDE_LEDE =
  'A relaxed picnic and sunset plan around Provo Canyon, Vivian Park, the Lindon foothills, and the Wasatch Back.';
export const PICNIC_COPY_LABEL = 'Copy Picnic & Sunset Overlook Sheet';
export const PICNIC_RESET_LABEL = 'Reset this house';
export const PICNIC_ALL_VIBES_LABEL = 'All spots';
export const PICNIC_ALL_VIBES_DETAIL =
  'Every spot on this list, from the canyon lawns to the valley parks. Turn on stroller and step-free access to hide steep and seasonal roads.';

export const PICNIC_LNT_NOTICE =
  'Leave No Trace and Canyon Wildlife: Pack out every wrapper and food scrap. Never feed deer, squirrels, or birds in canyon parks. Obey posted summer fire and grill restrictions. Check local county and city park websites before planning a large pavilion gathering, because some pavilions are first-come and some are reserved. Confirm the Kyhv Peak and Alpine Loop seasonal road gates with UDOT and the U.S. Forest Service before a sunset drive.';

export const PICNIC_HOUSE_LABEL: Record<PicnicHouseScope, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River House + Ranch House',
};

export type PicnicSeasonGuide = {
  id: PicnicSeason;
  label: string;
  span: string;
  detail: string;
};

export const PICNIC_SEASON_GUIDE: Record<PicnicSeason, PicnicSeasonGuide> = {
  warm_canyon_picnic: {
    id: 'warm_canyon_picnic',
    label: 'Warm canyon picnic',
    span: 'June through August',
    detail:
      'June through August is the warm canyon picnic window. Lower-canyon lawns and valley parks are the easy plan. Kyhv Peak and the Alpine Loop are more often open, and they are still seasonal roads: verify the UDOT and U.S. Forest Service gates before a sunset drive. Cascade Springs stays a summer-only stop. Obey posted summer fire and grill restrictions.',
  },
  shoulder_sun_layers: {
    id: 'shoulder_sun_layers',
    label: 'Shoulder sun and layers',
    span: 'March through May and September through November',
    detail:
      'Shoulder months bring sun on the meadow and a chill by sunset. Pack a layer and a thermos. Kyhv Peak and the Alpine Loop may still sit behind a snow gate, especially early and late in the season. Verify the UDOT and U.S. Forest Service seasonal opening before a sunset drive. South Fork and Big Springs need the same canyon-road check.',
  },
  winter_thermos_and_home: {
    id: 'winter_thermos_and_home',
    label: 'Winter thermos and home',
    span: 'December through February',
    detail:
      'December through February is a chilly canyon. Kyhv Peak and the Alpine Loop are closed by the winter snow gate. Do not plan a sunset drive up either road. Verify UDOT and the U.S. Forest Service before you trust an old memory of the gate. South Fork and Big Springs also need a seasonal canyon-road check. A thermos picnic at a valley lawn, or back at the house, is the honest plan.',
  },
};

export type PicnicVibeGuide = {
  id: PicnicVibe;
  label: string;
  detail: string;
};

export const PICNIC_VIBE_GUIDE: Record<PicnicVibe, PicnicVibeGuide> = {
  riverside_meadow: {
    id: 'riverside_meadow',
    label: 'Riverside meadow',
    detail: 'A lawn or meadow beside the water, with room to spread a blanket and a paved way back to the car.',
  },
  sunset_overlook: {
    id: 'sunset_overlook',
    label: 'Sunset overlook',
    detail:
      'A high view for the last light. Steep and seasonal roads stay behind the snow gate until UDOT and the forest service say they are open.',
  },
  shaded_pavilion: {
    id: 'shaded_pavilion',
    label: 'Shaded pavilion',
    detail:
      'Shade trees or a pavilion when the sun is strong. Check the park site for first-come versus reserved pavilions before a large group.',
  },
  valley_stroller_friendly: {
    id: 'valley_stroller_friendly',
    label: 'Valley and stroller friendly',
    detail: 'Flat valley lawns with paved paths, shade, and playgrounds when a canyon road is a poor idea.',
  },
};

export type PicnicSpot = {
  id: PicnicSpotId;
  name: string;
  area: string;
  summary: string;
  seasonNote: string;
  vibes: readonly PicnicVibe[];
  stepFree: boolean;
  mapQuery: string;
  mapUrl: string;
};

export type PicnicCheckItem = {
  id: PicnicCheckId;
  label: string;
  detail: string;
};

export type PicnicSupplies = {
  blankets: number;
  trashBags: number;
  waterBottles: number;
};

export type PicnicStayClock = {
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type PicnicStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type PicnicPlan = {
  v: typeof PICNIC_STORAGE_VERSION;
  house: PicnicHouseScope;
  season: PicnicSeason;
  vibe: PicnicVibeFilter;
  stepFree: boolean;
  spotIds: PicnicSpotId[];
  groupSize: number;
  checklist: PicnicChecklist;
  note: string;
};

export type LoadedPicnicPlan = {
  saved: boolean;
  plan: PicnicPlan;
};

const STAY_IDS: Record<PicnicHouseScope, readonly HouseId[]> = {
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

const WRONG_AMENITY: Record<PicnicHouseScope, readonly string[]> = {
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

type SpotSeed = Omit<PicnicSpot, 'mapUrl'>;

const SPOT_SEEDS: readonly SpotSeed[] = [
  {
    id: 'vivian-park',
    name: 'Vivian Park',
    area: 'Provo Canyon',
    summary: 'Riverside lawn, shaded tables, views toward the Heber Creeper depot, and paved walking access.',
    seasonNote: 'A lower-canyon lawn. Winter afternoons are chilly, so bring a thermos and keep the visit short.',
    vibes: ['riverside_meadow', 'shaded_pavilion'],
    stepFree: true,
    mapQuery: 'Vivian Park Provo Canyon Utah picnic',
  },
  {
    id: 'bridal-veil',
    name: 'Bridal Veil Falls Riverside Picnic Area',
    area: 'Provo Canyon',
    summary: 'Paved parkway bench access and a breeze off the waterfall mist.',
    seasonNote: 'The lower canyon is the steadier picnic than the snow-gate overlooks. Pack a layer when the month is cold.',
    vibes: ['riverside_meadow'],
    stepFree: true,
    mapQuery: 'Bridal Veil Falls riverside picnic Provo Canyon Utah',
  },
  {
    id: 'south-fork-big-springs',
    name: 'South Fork Park & Big Springs Park',
    area: 'Provo Canyon',
    summary: 'Shaded mountain canyon pavilions and cold stream ambience.',
    seasonNote: 'Check the seasonal canyon road and gate status in winter before you drive up for a picnic.',
    vibes: ['shaded_pavilion'],
    stepFree: false,
    mapQuery: 'South Fork Park Big Springs Park Provo Canyon Utah',
  },
  {
    id: 'nunns-park',
    name: "Nunn's Park",
    area: 'Provo Canyon',
    summary: 'Open historic canyon meadow and paved river-parkway benches.',
    seasonNote: 'A shoulder-season layer is the honest add. Winter picnics here are short and chilly.',
    vibes: ['riverside_meadow'],
    stepFree: true,
    mapQuery: "Nunn's Park Provo Canyon Utah picnic",
  },
  {
    id: 'kyhv-peak',
    name: 'Kyhv Peak / Squaw Peak Overlook',
    area: 'Above Provo Canyon',
    summary: 'Panoramic sunset vista over Utah Lake and the Wasatch front. The road is steep and paved.',
    seasonNote:
      'Closed by the winter snow gate. Verify the UDOT and USFS seasonal opening before a sunset drive. This is not the winter thermos plan.',
    vibes: ['sunset_overlook'],
    stepFree: false,
    mapQuery: 'Kyhv Peak Squaw Peak Overlook Provo Canyon Utah',
  },
  {
    id: 'lindon-fryer',
    name: 'Lindon City Park & Fryer Park',
    area: 'Lindon',
    summary:
      'Flat, stroller and mobility friendly valley lawns, shade trees, playgrounds, and pavilions, minutes from the Ranch House and from Lindon.',
    seasonNote: 'The easy valley backup when canyon gates are closed or the breeze picks up.',
    vibes: ['valley_stroller_friendly', 'shaded_pavilion'],
    stepFree: true,
    mapQuery: 'Lindon City Park Fryer Park Lindon Utah',
  },
  {
    id: 'cascade-alpine',
    name: 'Cascade Springs & Alpine Loop Overlook Pullouts',
    area: 'Wasatch Back',
    summary:
      'Summer-only high-elevation meadow picnic stops and overlook pullouts. A seasonal snow gate closes the road, and the drive carries a USFS fee-corridor notice. Confirm that notice before you go. This planner does not quote a price.',
    seasonNote:
      'Treat this as a summer stop. The winter snow gate and shoulder-season storms close it. Verify the UDOT and U.S. Forest Service seasonal opening before a sunset drive.',
    vibes: ['sunset_overlook'],
    stepFree: false,
    mapQuery: 'Cascade Springs Alpine Loop overlook Utah',
  },
];

const SPOT_ID_SET = new Set<string>(PICNIC_SPOT_IDS);
const CHECK_ID_SET = new Set<string>(PICNIC_CHECK_IDS);

export function picnicMapSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query: query.trim() });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export const PICNIC_SPOTS: readonly PicnicSpot[] = SPOT_SEEDS.map((seed) => ({
  ...seed,
  mapUrl: picnicMapSearchUrl(seed.mapQuery),
}));

export function resolvePicnicHouse(value: unknown): PicnicHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

export function picnicStayHouses(house: unknown): readonly HouseId[] {
  return STAY_IDS[resolvePicnicHouse(house)];
}

export function monthToPicnicSeason(month?: number | null): PicnicSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return PICNIC_SEASON_FALLBACK;
  if (month === 12 || month <= 2) return 'winter_thermos_and_home';
  if (month <= 5 || month >= 9) return 'shoulder_sun_layers';
  return 'warm_canyon_picnic';
}

export function resolvePicnicSeason(value: unknown, month?: number | null): PicnicSeason {
  if (value === 'warm_canyon_picnic' || value === 'shoulder_sun_layers' || value === 'winter_thermos_and_home') return value;
  return monthToPicnicSeason(month);
}

export function resolvePicnicVibe(value: unknown): PicnicVibeFilter {
  if (value === 'riverside_meadow' || value === 'sunset_overlook' || value === 'shaded_pavilion' || value === 'valley_stroller_friendly' || value === 'all') {
    return value;
  }
  return PICNIC_DEFAULT_VIBE;
}

export function picnicSleepCap(house: unknown): number {
  const scope = resolvePicnicHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampPicnicGroup(house: unknown, groupSize: unknown): number {
  const cap = picnicSleepCap(house);
  if (typeof groupSize !== 'number' || !Number.isFinite(groupSize)) return 1;
  const raw = Math.trunc(groupSize);
  if (raw < 1) return 1;
  if (raw > cap) return cap;
  return raw;
}

export function picnicSupplies(groupSize: number): PicnicSupplies {
  const group = Math.max(1, Math.trunc(groupSize));
  return {
    blankets: Math.max(1, Math.ceil(group / 4)),
    trashBags: Math.max(1, Math.ceil(group / 6)),
    waterBottles: group,
  };
}

export function picnicSupplyLine(groupSize: number): string {
  const supplies = picnicSupplies(groupSize);
  return `Pack ${countNoun(supplies.blankets, 'blanket', 'blankets')}, ${countNoun(supplies.trashBags, 'trash bag', 'trash bags')}, and ${countNoun(supplies.waterBottles, 'water bottle', 'water bottles')} for this group.`;
}

export function picnicStayClock(house: unknown): PicnicStayClock {
  const ids = picnicStayHouses(house);
  return {
    checkIn: sharedStayValue(ids, (id) => houseStay(id).checkIn),
    checkOut: sharedStayValue(ids, (id) => houseStay(id).checkOut),
    quietHours: sharedStayValue(ids, (id) => quietHoursSentence(id)),
  };
}

export function picnicStayClockLine(house: unknown): string {
  const clock = picnicStayClock(house);
  return `Check-in ${clock.checkIn}. Check-out ${clock.checkOut}. ${clock.quietHours}`;
}

export function picnicHousePrep(house: unknown): string {
  const scope = resolvePicnicHouse(house);
  if (scope === 'river') {
    return 'The River House is in Provo Canyon. Pack coolers on the Main Lodge kitchen counter and load them through the heated game garage. The Vivian Park meadow is right next door. After sunset, return to the hot tub or the barrel sauna, and respect canyon quiet hours.';
  }
  if (scope === 'ranch') {
    return 'The Ranch House is in the Lindon foothills, minutes from Lindon City Park and the Provo Canyon mouth. If mountain breezes pick up, the easy backup picnic is on the fenced yard lawn. After sunset, return to the brick fireplace, the pergola hot tub, or the detached casita.';
  }
  if (scope === 'lindon') {
    return 'The Lindon House is in Lindon. Prep sandwiches and thermoses at the kitchen and coffee station. The easy backup spread is on the covered porch and the fenced yard. After sunset, warm up by the stone fireplace.';
  }
  return 'This stay pairs the River House and the Ranch House only. The Lindon House is not part of this stay. At the River House in Provo Canyon, pack coolers on the Main Lodge kitchen counter and load them through the heated game garage. The Vivian Park meadow is right next door. After sunset, return to the hot tub or the barrel sauna, and respect canyon quiet hours. At the Ranch House in the Lindon foothills, minutes from Lindon City Park and the Provo Canyon mouth, the backup picnic is on the fenced yard lawn if mountain breezes pick up. Return to the brick fireplace, the pergola hot tub, or the detached casita.';
}

export function visiblePicnicSpots(vibe: unknown, stepFree: unknown): readonly PicnicSpot[] {
  const selected = resolvePicnicVibe(vibe);
  const paved = stepFree === true;
  return PICNIC_SPOTS.filter((spot) => {
    if (paved && !spot.stepFree) return false;
    if (selected !== 'all' && !spot.vibes.includes(selected)) return false;
    return true;
  });
}

export function picnicChecks(house: unknown, groupSize?: unknown): readonly PicnicCheckItem[] {
  const scope = resolvePicnicHouse(house);
  const group = clampPicnicGroup(scope, groupSize === undefined ? PICNIC_DEFAULT_GROUP : groupSize);
  const supplies = picnicSupplies(group);
  return PICNIC_CHECK_IDS.flatMap((id) => {
    const item = checkItem(id, scope, supplies);
    return item ? [item] : [];
  });
}

export function picnicStorageKey(house: unknown): string {
  return `${PICNIC_STORAGE_PREFIX}:${resolvePicnicHouse(house)}`;
}

export function emptyPicnicChecklist(): PicnicChecklist {
  return {
    coolers: false,
    blankets: false,
    trash_bags: false,
    water: false,
    layers: false,
    pack_out: false,
    wildlife: false,
    fire_rules: false,
    gate_check: false,
    pavilion_plan: false,
    warm_return: false,
  };
}

export function defaultPicnicPlan(house: unknown, month?: number | null): PicnicPlan {
  const scope = resolvePicnicHouse(house);
  return {
    v: PICNIC_STORAGE_VERSION,
    house: scope,
    season: monthToPicnicSeason(month),
    vibe: PICNIC_DEFAULT_VIBE,
    stepFree: false,
    spotIds: [],
    groupSize: clampPicnicGroup(scope, PICNIC_DEFAULT_GROUP),
    checklist: emptyPicnicChecklist(),
    note: '',
  };
}

export function scrubPicnicNote(house: unknown, value: unknown, max = PICNIC_NOTE_LIMIT): string {
  const scope = resolvePicnicHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max >= 0 ? max : PICNIC_NOTE_LIMIT;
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
    /\bstar\s+ratings?\b/gi,
    /\brated\s+\d(?:\.\d{1,2})?\b/gi,
  ];
  for (const rule of rules) text = text.replace(rule, ' ');
  const phrases = [...WRONG_AMENITY[scope]].sort((a, b) => b.length - a.length);
  for (const phrase of phrases) text = text.replace(phrasePattern(phrase), ' ');
  const cleaned = cleanSpaces(text);
  if (!/[A-Za-z0-9]/.test(cleaned)) return '';
  return cleaned.slice(0, limit).trim();
}

export function preparePicnicPlan(input: unknown, month?: number | null): PicnicPlan {
  const scope = resolvePicnicHouse(readField(input, 'house'));
  if (!input || typeof input !== 'object' || Array.isArray(input)) return defaultPicnicPlan(scope, month);
  const groupField = readField(input, 'groupSize');
  return {
    v: PICNIC_STORAGE_VERSION,
    house: scope,
    season: resolvePicnicSeason(readField(input, 'season'), month),
    vibe: resolvePicnicVibe(readField(input, 'vibe')),
    stepFree: readField(input, 'stepFree') === true,
    spotIds: normalizeSpotIds(readField(input, 'spotIds')),
    groupSize: clampPicnicGroup(scope, groupField === undefined ? PICNIC_DEFAULT_GROUP : groupField),
    checklist: normalizeChecklist(scope, readField(input, 'checklist')),
    note: scrubPicnicNote(scope, readField(input, 'note')),
  };
}

export function togglePicnicSpot(plan: PicnicPlan, id: string): PicnicPlan {
  if (!SPOT_ID_SET.has(id)) return plan;
  const spotId = id as PicnicSpotId;
  const spotIds = plan.spotIds.includes(spotId) ? plan.spotIds.filter((item) => item !== spotId) : [...plan.spotIds, spotId];
  return { ...plan, spotIds };
}

export function togglePicnicCheck(plan: PicnicPlan, id: string): PicnicPlan {
  if (!CHECK_ID_SET.has(id)) return plan;
  const checkId = id as PicnicCheckId;
  if (checkId === 'warm_return' && plan.house === 'lindon') return plan;
  return { ...plan, checklist: { ...plan.checklist, [checkId]: !plan.checklist[checkId] } };
}

export function formatPicnicOverlookSheet(input?: unknown, month?: number | null): string {
  const plan = preparePicnicPlan(input, month);
  const season = PICNIC_SEASON_GUIDE[plan.season];
  const vibeLabel = plan.vibe === 'all' ? PICNIC_ALL_VIBES_LABEL : PICNIC_VIBE_GUIDE[plan.vibe].label;
  const vibeDetail = plan.vibe === 'all' ? PICNIC_ALL_VIBES_DETAIL : PICNIC_VIBE_GUIDE[plan.vibe].detail;
  const cap = picnicSleepCap(plan.house);
  const supplies = picnicSupplies(plan.groupSize);
  const saved = plan.spotIds.flatMap((id) => {
    const spot = PICNIC_SPOTS.find((item) => item.id === id);
    return spot ? [spot] : [];
  });
  const lines = [
    PICNIC_SHEET_TITLE,
    `House: ${PICNIC_HOUSE_LABEL[plan.house]}`,
    `Stay: ${picnicStayClockLine(plan.house)}`,
    'House prep',
    picnicHousePrep(plan.house),
    `Season: ${season.label}`,
    season.span,
    season.detail,
    `Vibe: ${vibeLabel}`,
    vibeDetail,
    `Stroller and step-free: ${plan.stepFree ? 'yes' : 'no'}`,
    `Group: ${plan.groupSize}`,
    `Overnight cap: ${cap}`,
    `Blankets: ${supplies.blankets}`,
    `Trash bags: ${supplies.trashBags}`,
    `Water bottles: ${supplies.waterBottles}`,
    picnicSupplyLine(plan.groupSize),
    '',
    'Picnic and sunset spots',
  ];
  if (saved.length === 0) {
    lines.push('None chosen yet.');
  } else {
    for (const spot of saved) {
      lines.push(`- ${spot.name}`, `  ${spot.area}`, `  ${spot.summary}`, `  ${spot.seasonNote}`, `  Map: ${spot.mapUrl}`);
    }
  }
  lines.push('', 'Packing and cleanup');
  for (const item of picnicChecks(plan.house, plan.groupSize)) {
    lines.push(`- ${item.label}: ${plan.checklist[item.id] ? 'packed' : 'still to pack'}`);
  }
  lines.push('', 'Leave No Trace and canyon wildlife', PICNIC_LNT_NOTICE, '', 'Group note', plan.note || 'None yet.');
  return lines.join('\n');
}

export function picnicPublishedCorpus(house: unknown): string {
  const scope = resolvePicnicHouse(house);
  const cap = picnicSleepCap(scope);
  return [
    PICNIC_HOUSE_LABEL[scope],
    PICNIC_GUIDE_HEADING,
    PICNIC_GUIDE_LEDE,
    PICNIC_COPY_LABEL,
    PICNIC_RESET_LABEL,
    picnicHousePrep(scope),
    picnicStayClockLine(scope),
    picnicSupplyLine(clampPicnicGroup(scope, PICNIC_DEFAULT_GROUP)),
    picnicSupplyLine(cap),
    ...PICNIC_SEASONS.flatMap((id) => [PICNIC_SEASON_GUIDE[id].label, PICNIC_SEASON_GUIDE[id].span, PICNIC_SEASON_GUIDE[id].detail]),
    PICNIC_ALL_VIBES_LABEL,
    PICNIC_ALL_VIBES_DETAIL,
    ...PICNIC_VIBES.flatMap((id) => [PICNIC_VIBE_GUIDE[id].label, PICNIC_VIBE_GUIDE[id].detail]),
    ...PICNIC_SPOTS.flatMap((spot) => [spot.name, spot.area, spot.summary, spot.seasonNote, spot.mapQuery, spot.mapUrl]),
    ...picnicChecks(scope, cap).flatMap((item) => [item.label, item.detail]),
    PICNIC_LNT_NOTICE,
    formatPicnicOverlookSheet(defaultPicnicPlan(scope, 1)),
    formatPicnicOverlookSheet(defaultPicnicPlan(scope, 4)),
    formatPicnicOverlookSheet(defaultPicnicPlan(scope, 7)),
    formatPicnicOverlookSheet(defaultPicnicPlan(scope, 10)),
  ].join('\n');
}

export function picnicPublishIssues(text: string): string[] {
  const dollar = String.fromCharCode(36);
  const price = new RegExp(`${'\\'}${dollar}|\\b(?:dollars|usd)\\b`, 'i');
  const phone = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b801-\d|\+\d{10,15}\b/;
  const rating = /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d/i;
  const booking = /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i;
  const secret = /\bdoor[-\s]*codes?\b|\bwi-?fi\b|\bpass(?:words?|codes?)\b/i;
  const address = /\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|circle|cir|lane|ln|way|court|ct)\b/i;
  const hours = /\b(?:open daily|closes at|opens at|shop hours|store hours|park hours)\b/i;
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

export function loadPicnicPlan(
  storage: PicnicStorage | null | undefined,
  house: unknown,
  month?: number | null,
): LoadedPicnicPlan {
  const scope = resolvePicnicHouse(house);
  const fallback = defaultPicnicPlan(scope, month);
  if (!storage) return { saved: false, plan: fallback };
  let raw: string | null;
  try {
    raw = storage.getItem(picnicStorageKey(scope));
  } catch {
    return { saved: false, plan: fallback };
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > PICNIC_STORAGE_LIMIT) {
    return { saved: false, plan: fallback };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { saved: false, plan: fallback };
    const record = parsed as Record<string, unknown>;
    if (record.v !== PICNIC_STORAGE_VERSION || record.house !== scope) return { saved: false, plan: fallback };
    return { saved: true, plan: preparePicnicPlan(record, month) };
  } catch {
    return { saved: false, plan: fallback };
  }
}

export function savePicnicPlan(
  storage: PicnicStorage | null | undefined,
  input: unknown,
  month?: number | null,
): PicnicPlan {
  const plan = preparePicnicPlan(input, month);
  if (!storage) return plan;
  const payload = JSON.stringify(plan);
  if (payload.length > PICNIC_STORAGE_LIMIT) return plan;
  try {
    storage.setItem(picnicStorageKey(plan.house), payload);
  } catch {
    // The planner still works on screen when storage is blocked.
  }
  return plan;
}

export function resetPicnicPlan(
  storage: PicnicStorage | null | undefined,
  house: unknown,
  month?: number | null,
): PicnicPlan {
  const scope = resolvePicnicHouse(house);
  const next = defaultPicnicPlan(scope, month);
  if (!storage) return next;
  try {
    storage.removeItem(picnicStorageKey(scope));
  } catch {
    // The screen still returns to a clean plan for this house.
  }
  return next;
}

function checkItem(id: PicnicCheckId, house: PicnicHouseScope, supplies: PicnicSupplies): PicnicCheckItem | null {
  switch (id) {
    case 'coolers':
      return { id, label: 'Coolers', detail: coolerDetail(house) };
    case 'blankets':
      return {
        id,
        label: 'Blankets',
        detail: `${countNoun(supplies.blankets, 'blanket', 'blankets')} for this group. About four people share one blanket.`,
      };
    case 'trash_bags':
      return {
        id,
        label: 'Trash bags',
        detail: `${countNoun(supplies.trashBags, 'trash bag', 'trash bags')} so every wrapper and food scrap leaves with you.`,
      };
    case 'water':
      return {
        id,
        label: 'Water bottles',
        detail: `${countNoun(supplies.waterBottles, 'water bottle', 'water bottles')}, one for each person.`,
      };
    case 'layers':
      return {
        id,
        label: 'Sun and a warm layer',
        detail: 'Sun on the meadow, a layer when the canyon turns chilly, and a thermos in winter.',
      };
    case 'pack_out':
      return {
        id,
        label: 'Pack out every scrap',
        detail: 'Pack out every wrapper and food scrap. Leave the lawn, table, and overlook the way you found them.',
      };
    case 'wildlife':
      return {
        id,
        label: 'Do not feed wildlife',
        detail: 'Never feed deer, squirrels, or birds in canyon parks.',
      };
    case 'fire_rules':
      return {
        id,
        label: 'Fire and grill restrictions',
        detail: 'Obey posted summer fire and grill restrictions. Read the sign at the park before you light anything.',
      };
    case 'gate_check':
      return {
        id,
        label: 'Seasonal road gates',
        detail:
          'Confirm the Kyhv Peak and Alpine Loop seasonal road gates with UDOT and the U.S. Forest Service before a sunset drive.',
      };
    case 'pavilion_plan':
      return {
        id,
        label: 'Pavilion gathering check',
        detail:
          'Check the local county or city park website before a large pavilion gathering. Some pavilions are first-come and some are reserved.',
      };
    case 'warm_return':
      return warmReturnCheck(house);
    default: {
      const leftover: never = id;
      return leftover;
    }
  }
}

function coolerDetail(house: PicnicHouseScope): string {
  if (house === 'river') {
    return 'Pack coolers on the Main Lodge kitchen counter and load them through the heated game garage.';
  }
  if (house === 'ranch') {
    return 'Pack the coolers, and keep the fenced yard lawn as the backup picnic if mountain breezes pick up.';
  }
  if (house === 'lindon') {
    return 'Prep sandwiches and thermoses at the kitchen and coffee station.';
  }
  return 'Pack River House coolers on the Main Lodge kitchen counter and load them through the heated game garage. Use the Ranch House fenced yard lawn as the backup if mountain breezes pick up.';
}

function warmReturnCheck(house: PicnicHouseScope): PicnicCheckItem | null {
  if (house === 'lindon') return null;
  if (house === 'river') {
    return {
      id: 'warm_return',
      label: 'Swimwear for the soak',
      detail: 'A change of swimwear for the hot tub or the barrel sauna after sunset. Respect canyon quiet hours when you come back.',
    };
  }
  if (house === 'ranch') {
    return {
      id: 'warm_return',
      label: 'Swimwear for the soak',
      detail: 'A change of swimwear for the pergola hot tub after sunset. The brick fireplace and the detached casita are the dry warm-up.',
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

function normalizeSpotIds(value: unknown): PicnicSpotId[] {
  if (!Array.isArray(value)) return [];
  const ids: PicnicSpotId[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !SPOT_ID_SET.has(item) || ids.includes(item as PicnicSpotId)) continue;
    ids.push(item as PicnicSpotId);
  }
  return ids;
}

function normalizeChecklist(house: PicnicHouseScope, value: unknown): PicnicChecklist {
  const next = emptyPicnicChecklist();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return next;
  const record = value as Record<string, unknown>;
  for (const id of PICNIC_CHECK_IDS) {
    if (id === 'warm_return' && house === 'lindon') {
      next.warm_return = false;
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
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, (_space, mark: string) => mark)
    .trim();
}

function countNoun(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
