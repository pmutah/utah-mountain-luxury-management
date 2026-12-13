/**
 * Utah mountain lake, reservoir, and paddleboard day planner.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. A canyon-pair stay
 * is the River House plus Utah Mountain Ranch. The Lindon House is never added
 * to that cap. Deer Creek is the canyon morning from the River House. Lindon
 * Marina and American Fork Canyon are the close days from the Ranch and the
 * Lindon House.
 *
 * Copy stays on map search links. It does not quote a fee, a clock time, a
 * calendar date, a rating, or a booking pitch, and it does not carry a phone
 * number, a street address, a door code, or a Wi-Fi password. Pure functions
 * never touch the DOM. Plans persist under `uml-utah-lake-paddle-v1:<house>`.
 */

import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';

export const WATER_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type WaterHouseScope = (typeof WATER_HOUSES)[number];

export const WATER_SEASONS = ['summer', 'shoulder', 'winter'] as const;
export type WaterSeason = (typeof WATER_SEASONS)[number];

export const LAKE_ACTIVITY_MODES = ['sup_kayak', 'scenic_boat', 'shoreline'] as const;
export type LakeActivityMode = (typeof LAKE_ACTIVITY_MODES)[number];

export const LAKE_ACTIVITIES = ['all', ...LAKE_ACTIVITY_MODES] as const;
export type LakeActivity = (typeof LAKE_ACTIVITIES)[number];

export const LAKE_CHECK_IDS = ['pfds', 'dryBags', 'sun', 'advisories', 'mussels'] as const;
export type LakeCheckId = (typeof LAKE_CHECK_IDS)[number];
export type LakeChecklist = Record<LakeCheckId, boolean>;

export const LAKE_STORAGE_PREFIX = 'uml-utah-lake-paddle-v1';
export const LAKE_STORAGE_VERSION = 1;
export const LAKE_STORAGE_LIMIT = 20000;
export const LAKE_NOTE_LIMIT = 800;
export const DEFAULT_PADDLERS = 4;

export const LAKE_SHEET_TITLE = 'Utah Mountain Lake Day';
export const LAKE_GUIDE_KICKER = 'Lake and paddle day';
export const LAKE_GUIDE_HEADING = 'Utah mountain lakes and paddle days';
export const LAKE_COPY_LABEL = 'Copy Lake-Day Sheet';
export const LAKE_RESET_LABEL = 'Reset';

/** Omitted or out-of-range months fall back to summer, the peak paddling season. */
export const WATER_SEASON_FALLBACK: WaterSeason = 'summer';

export const WATER_SAFETY_NOTICE =
  'Mountain reservoirs stay cold even in summer. Afternoon thermal winds build fast on Deer Creek and Utah Lake. Life jackets (PFDs) are essential for every paddler. Check current Utah State Parks launch conditions and Utah DEQ water-quality advisories before entering the water.';

export const MORNING_GLASS_CUE =
  'Plan the paddle for morning glass, before afternoon thermal wind builds on Deer Creek and Utah Lake.';

export const LAKE_HOUSE_LABEL: Record<WaterHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River + Ranch Together',
};

export const LAKE_HOUSE_TITLE: Record<WaterHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Utah Mountain Ranch',
};

export const SEASON_COPY: Record<WaterSeason, { label: string; detail: string }> = {
  summer: {
    label: 'Summer',
    detail:
      'Peak warm-air paddling. Keep the plan on morning glass, before afternoon canyon and valley thermal winds build.',
  },
  shoulder: {
    label: 'Shoulder',
    detail:
      'Quiet coves and golden foliage reflections. Cold-water immersion risk is high, so a wetsuit or a dry layer is the right choice.',
  },
  winter: {
    label: 'Winter',
    detail:
      'Icy and freezing mountain reservoirs call for scenic shoreline walks only. Casual swimming and paddling wait for winter cold-water gear.',
  },
};

export const ACTIVITY_LABEL: Record<LakeActivity, string> = {
  all: 'All water',
  sup_kayak: 'SUP and kayak',
  scenic_boat: 'Scenic boat',
  shoreline: 'Shoreline',
};

export const ACTIVITY_DETAIL: Record<LakeActivity, string> = {
  all: 'Every reservoir on this list.',
  sup_kayak: 'Stand-up paddleboard and kayak water.',
  scenic_boat: 'Wide water and boat launches. Tibble Fork stays off this filter because it is a non-motorized cove.',
  shoreline: 'Bank-side walks, picnics, and putting in from shore.',
};

export const LAKE_CHECKS: readonly { id: LakeCheckId; label: string; detail: string }[] = [
  {
    id: 'pfds',
    label: 'PFDs packed',
    detail: 'One life jacket for every paddler, including strong swimmers.',
  },
  {
    id: 'dryBags',
    label: 'Dry bags',
    detail: 'Devices, layers, and a spare set of clothes stay dry.',
  },
  {
    id: 'sun',
    label: 'Sun protection',
    detail: 'Hats, sunscreen, and shade for high-altitude sun.',
  },
  {
    id: 'advisories',
    label: 'DEQ and weather checked',
    detail: 'Utah DEQ water-quality advisories, Utah State Parks launch conditions, and the afternoon wind.',
  },
  {
    id: 'mussels',
    label: 'Drain, clean, and dry zebra-mussel boat rinse',
    detail: 'Drain, clean, and dry every boat, board, and kayak before the next water.',
  },
];

const HOUSE_INTRO: Record<WaterHouseScope, string> = {
  river: 'Deer Creek Reservoir is minutes up Provo Canyon from this house.',
  ranch: 'Lindon Marina on Utah Lake and Tibble Fork in American Fork Canyon are the close days from these foothills.',
  lindon: 'Utah Lake and Lindon Marina are a quick drop downhill from this house.',
  together: 'Deer Creek canyon mornings leave from the River House. Valley water and American Fork Canyon leave from the Ranch.',
};

const HOUSE_RINSE: Record<WaterHouseScope, string> = {
  river:
    'Provo Canyon River House sits minutes below Deer Creek dam. Stage deflated boards, paddles, and PFDs inside the heated game garage. Never leave gear blocking the Main Lodge or Recreation Wing walkways. Warm up afterward in the hot tub or the barrel sauna.',
  ranch:
    'Utah Mountain Ranch sits on the Lindon foothills, close to Lindon Marina and American Fork Canyon. Rinse boards and life jackets on the fenced yard lawn. Stage wet gear outside the main house and the casita. Unwind in the pergola hot tub.',
  lindon:
    'Lindon House is a quick drop to Utah Lake and Lindon Marina. Rinse sand and dry PFDs in the fenced yard and on the covered porch. Fire up the barbecue grill back home.',
  together:
    'This stay is the Provo Canyon River House and Utah Mountain Ranch together. The Lindon House is not part of this stay. Launch Deer Creek canyon mornings from the River House, and valley or American Fork Canyon trips from the Ranch. At the River House, stage boards, paddles, and PFDs in the heated game garage, keep the Main Lodge and Recreation Wing walkways clear, and warm up in the hot tub or the barrel sauna. At the Ranch, rinse gear on the fenced yard lawn, stage wet gear outside the main house and the casita, and unwind in the pergola hot tub.',
};

const WRONG_AMENITY: Record<WaterHouseScope, readonly string[]> = {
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
    'barbecue grill',
    'stone fireplace',
    'brick fireplace',
    'lindon house',
    'game room',
  ],
  ranch: [
    'barrel sauna',
    'sauna',
    'river frontage',
    'riverfront',
    'electric vehicle charger',
    'ev chargers',
    'ev charger',
    'septic',
    'heated game garage',
    'game garage',
    'main lodge',
    'recreation wing',
    'rec wing',
    'covered front porch',
    'covered porch',
    'barbecue grill',
    'stone fireplace',
    'lindon house',
  ],
  lindon: [
    'hot tub',
    'barrel sauna',
    'sauna',
    'septic',
    'electric vehicle charger',
    'ev chargers',
    'ev charger',
    'game room',
    'heated game garage',
    'game garage',
    'timber pergola',
    'pergola',
    'detached casita',
    'casita',
    'main lodge',
    'recreation wing',
    'rec wing',
    'river frontage',
    'riverfront',
    'pool table',
    'arcade cabinet',
    'arcade',
    'brick fireplace',
  ],
  together: ['lindon house', 'covered front porch', 'covered porch', 'barbecue grill', 'stone fireplace'],
};

type SpotSeed = {
  id: string;
  name: string;
  area: string;
  summary: string;
  windCue: string;
  activities: readonly LakeActivityMode[];
  mapsQuery: string;
};

const SPOT_SEEDS: readonly SpotSeed[] = [
  {
    id: 'deer-creek',
    name: 'Deer Creek Reservoir',
    area: 'Provo Canyon / Wasatch Back',
    summary:
      'Minutes up Provo Canyon from the River House, just above the dam. Morning glass is the calm window for a stand-up paddleboard or kayak, before afternoon thermal wind builds on the reservoir.',
    windCue: 'Morning glass first. Afternoon thermal wind builds across the open water.',
    activities: ['sup_kayak', 'scenic_boat', 'shoreline'],
    mapsQuery: 'Deer Creek Reservoir Utah',
  },
  {
    id: 'tibble-fork',
    name: 'Tibble Fork Reservoir',
    area: 'American Fork Canyon',
    summary: 'An alpine pine cove for calm, non-motorized paddleboards and kayaks. Arrive early for canyon parking.',
    windCue: 'A sheltered cove. Keep the group close to shore if canyon wind funnels through.',
    activities: ['sup_kayak', 'shoreline'],
    mapsQuery: 'Tibble Fork Reservoir American Fork Canyon Utah',
  },
  {
    id: 'jordanelle',
    name: 'Jordanelle Reservoir',
    area: 'Heber / Park City corridor',
    summary:
      'Wide mountain water with the Hailstone and Rock Cliff areas, and clear alpine water for a scenic boat, a kayak, or a shoreline pause.',
    windCue: 'Give the afternoon wind room on the wide water and stay with the group.',
    activities: ['sup_kayak', 'scenic_boat', 'shoreline'],
    mapsQuery: 'Jordanelle Reservoir Utah',
  },
  {
    id: 'utah-lake',
    name: 'Utah Lake State Park / Lindon Marina Corridor',
    area: 'Utah Valley',
    summary:
      'Flat valley water for a sunset paddle and boat launches, minutes downhill from Utah Mountain Ranch and the Lindon House. Check Utah DEQ water-quality advisories before swimming.',
    windCue: 'Valley thermal wind often builds in the afternoon. The water stays cold even when the air is warm.',
    activities: ['sup_kayak', 'scenic_boat', 'shoreline'],
    mapsQuery: 'Utah Lake State Park Lindon Marina Utah',
  },
  {
    id: 'strawberry',
    name: 'Strawberry Reservoir',
    area: 'Wasatch backcountry',
    summary: 'A high-elevation scenic lake for a cool summer day and a bank-side picnic when the group wants alpine flatwater.',
    windCue: 'High-elevation water stays cold. A bank-side picnic is the easy plan when the wind is up.',
    activities: ['sup_kayak', 'scenic_boat', 'shoreline'],
    mapsQuery: 'Strawberry Reservoir Utah',
  },
];

export type WaterSpot = SpotSeed & { mapsUrl: string };

export function lakeMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query: query.trim() });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export const UTAH_WATER_SPOTS: readonly WaterSpot[] = SPOT_SEEDS.map((seed) => ({
  ...seed,
  mapsUrl: lakeMapsSearchUrl(seed.mapsQuery),
}));

const SPOT_IDS = new Set(UTAH_WATER_SPOTS.map((spot) => spot.id));

const NEAR_SPOTS: Record<WaterHouseScope, readonly string[]> = {
  river: ['deer-creek'],
  ranch: ['utah-lake', 'tibble-fork'],
  lindon: ['utah-lake'],
  together: ['deer-creek', 'tibble-fork', 'utah-lake'],
};

export type LakePaddleState = {
  v: number;
  house: WaterHouseScope;
  spotIds: string[];
  paddlers: number;
  activity: LakeActivity;
  season: WaterSeason;
  checklist: LakeChecklist;
  note: string;
};

export type LakeDayKit = {
  house: WaterHouseScope;
  season: WaterSeason;
  paddlers: number;
  maxPaddlers: number;
  pfds: number;
  boards: number;
  kayaks: number;
  dryBags: number;
  sunShades: number;
  towels: number;
  waterGallons: number;
  coolers: number;
};

export type LakeStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type LoadedLakePlan = {
  saved: boolean;
  state: LakePaddleState;
};

export function resolveWaterHouse(value: unknown): WaterHouseScope {
  if (typeof value === 'string' && (WATER_HOUSES as readonly string[]).includes(value)) {
    return value as WaterHouseScope;
  }
  return 'together';
}

export function monthToWaterSeason(month?: number): WaterSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return WATER_SEASON_FALLBACK;
  if (month >= 6 && month <= 8) return 'summer';
  if (month === 5 || month === 9 || month === 10) return 'shoulder';
  return 'winter';
}

export function resolveWaterSeason(value: unknown, month?: number): WaterSeason {
  if (value === 'summer' || value === 'shoulder' || value === 'winter') return value;
  return monthToWaterSeason(month);
}

export function resolveLakeActivity(value: unknown): LakeActivity {
  if (typeof value === 'string' && (LAKE_ACTIVITIES as readonly string[]).includes(value)) {
    return value as LakeActivity;
  }
  return 'all';
}

export function maxPaddlers(house: unknown): number {
  const scope = resolveWaterHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampPaddlers(house: unknown, paddlers: unknown): number {
  const cap = maxPaddlers(house);
  if (typeof paddlers !== 'number' || !Number.isFinite(paddlers)) return 1;
  const raw = Math.trunc(paddlers);
  if (raw < 1) return 1;
  if (raw > cap) return cap;
  return raw;
}

/**
 * One life jacket per paddler. Kayaks are counted as tandems (two seats) and
 * boards fill the remaining seats, so boards + kayaks * 2 equals the group.
 */
export function buildLakeDayKit(house: unknown, paddlers: unknown, season: unknown): LakeDayKit {
  const scope = resolveWaterHouse(house);
  const waterSeason = resolveWaterSeason(season);
  const count = clampPaddlers(scope, paddlers);
  const kayaks = Math.floor(count / 3);
  const boards = count - kayaks * 2;
  const gallonsEach = waterSeason === 'summer' ? 1 : waterSeason === 'shoulder' ? 0.75 : 0.5;
  return {
    house: scope,
    season: waterSeason,
    paddlers: count,
    maxPaddlers: maxPaddlers(scope),
    pfds: count,
    boards,
    kayaks,
    dryBags: Math.ceil(count / 2),
    sunShades: Math.max(1, Math.ceil(count / 6)),
    towels: count,
    waterGallons: Math.max(1, Math.ceil(count * gallonsEach)),
    coolers: Math.max(1, Math.ceil(count / 8)),
  };
}

export function houseLakeIntro(house: unknown): string {
  return HOUSE_INTRO[resolveWaterHouse(house)];
}

export function houseRinseCue(house: unknown): string {
  return HOUSE_RINSE[resolveWaterHouse(house)];
}

export function isNearSpot(house: unknown, id: string): boolean {
  return NEAR_SPOTS[resolveWaterHouse(house)].includes(id);
}

export function orderedSpots(house: unknown, activity: unknown): WaterSpot[] {
  const scope = resolveWaterHouse(house);
  const mode = resolveLakeActivity(activity);
  const near = NEAR_SPOTS[scope];
  const ranked = UTAH_WATER_SPOTS.map((spot, index) => ({ spot, index })).filter(({ spot }) => supportsActivity(spot, mode));
  ranked.sort((a, b) => nearRank(near, a.spot.id, a.index) - nearRank(near, b.spot.id, b.index));
  return ranked.map(({ spot }) => spot);
}

export function lakeStorageKey(house: unknown): string {
  return `${LAKE_STORAGE_PREFIX}:${resolveWaterHouse(house)}`;
}

export function emptyLakeChecklist(): LakeChecklist {
  return { pfds: false, dryBags: false, sun: false, advisories: false, mussels: false };
}

export function defaultLakeState(house: unknown, month?: number): LakePaddleState {
  const scope = resolveWaterHouse(house);
  return {
    v: LAKE_STORAGE_VERSION,
    house: scope,
    spotIds: [],
    paddlers: clampPaddlers(scope, DEFAULT_PADDLERS),
    activity: 'all',
    season: monthToWaterSeason(month),
    checklist: emptyLakeChecklist(),
    note: '',
  };
}

export function scrubLakeNote(house: unknown, value: unknown, max = LAKE_NOTE_LIMIT): string {
  const scope = resolveWaterHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max >= 0 ? max : LAKE_NOTE_LIMIT;
  if (limit === 0) return '';
  let text = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const dollar = String.fromCharCode(36);
  const rules: RegExp[] = [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\+\d{10,15}\b/g,
    /(?:\+?1[\s.-]*)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}\b/g,
    new RegExp(`\\${dollar}\\s?\\d[\\d,]*(?:[.,]\\d{2})?`, 'g'),
    /\b\d[\d,]*(?:[.,]\d{2})?\s*(?:dollars|usd)\b/gi,
    /\busd\s*\d[\d,]*(?:[.,]\d{2})?\b/gi,
    new RegExp(`\\${dollar}`, 'g'),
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

export function prepareLakeState(input: unknown, month?: number): LakePaddleState {
  const scope = resolveWaterHouse(readField(input, 'house'));
  const base = defaultLakeState(scope, month);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return base;
  const paddlersField = readField(input, 'paddlers');
  return {
    v: LAKE_STORAGE_VERSION,
    house: scope,
    spotIds: normalizeSpotIds(readField(input, 'spotIds')),
    paddlers: clampPaddlers(scope, paddlersField === undefined ? base.paddlers : paddlersField),
    activity: resolveLakeActivity(readField(input, 'activity')),
    season: resolveWaterSeason(readField(input, 'season'), month),
    checklist: normalizeChecklist(readField(input, 'checklist')),
    note: scrubLakeNote(scope, readField(input, 'note')),
  };
}

export function toggleLakeSpot(state: LakePaddleState, id: string): LakePaddleState {
  if (!SPOT_IDS.has(id)) return state;
  const spotIds = state.spotIds.includes(id) ? state.spotIds.filter((item) => item !== id) : [...state.spotIds, id];
  return { ...state, spotIds };
}

export function toggleLakeCheck(state: LakePaddleState, id: string): LakePaddleState {
  if (!(LAKE_CHECK_IDS as readonly string[]).includes(id)) return state;
  const checkId = id as LakeCheckId;
  return { ...state, checklist: { ...state.checklist, [checkId]: !state.checklist[checkId] } };
}

export function formatLakeDaySheet(input?: unknown, month?: number): string {
  const state = prepareLakeState(input, month);
  const kit = buildLakeDayKit(state.house, state.paddlers, state.season);
  const saved = state.spotIds.flatMap((id) => {
    const spot = UTAH_WATER_SPOTS.find((item) => item.id === id);
    return spot ? [spot] : [];
  });
  const lines = [
    LAKE_SHEET_TITLE,
    `House: ${LAKE_HOUSE_TITLE[state.house]}`,
    `From this stay: ${houseLakeIntro(state.house)}`,
    `Season: ${SEASON_COPY[state.season].label}`,
    SEASON_COPY[state.season].detail,
    `Activity: ${ACTIVITY_LABEL[state.activity]}`,
    ACTIVITY_DETAIL[state.activity],
    `Paddlers: ${kit.paddlers}`,
    `Overnight cap: ${kit.maxPaddlers}`,
    '',
    'Kit',
    `PFDs: ${kit.pfds}`,
    `Boards: ${kit.boards}`,
    `Kayaks: ${kit.kayaks}`,
    `Dry bags: ${kit.dryBags}`,
    `Sun shades: ${kit.sunShades}`,
    `Towels: ${kit.towels}`,
    `Drinking water gallons: ${kit.waterGallons}`,
    `Coolers: ${kit.coolers}`,
    '',
    'Saved reservoirs',
  ];
  if (saved.length === 0) {
    lines.push('None saved yet.');
  } else {
    for (const spot of saved) {
      lines.push(`- ${spot.name}`, `  ${spot.area}`, `  ${spot.windCue}`, `  Map: ${spot.mapsUrl}`);
    }
  }
  lines.push(
    '',
    'Morning glass',
    MORNING_GLASS_CUE,
    '',
    'Rinse and staging',
    houseRinseCue(state.house),
    '',
    'Water, wind, and Utah advisory',
    WATER_SAFETY_NOTICE,
    '',
    'Readiness',
  );
  for (const item of LAKE_CHECKS) {
    lines.push(`- ${item.label}: ${state.checklist[item.id] ? 'ready' : 'still to pack'}`);
  }
  lines.push('', 'Group note', state.note || 'None yet.');
  return lines.join('\n');
}

export function loadLakePlan(storage: LakeStorage | null | undefined, house: unknown, month?: number): LoadedLakePlan {
  const scope = resolveWaterHouse(house);
  const fallback = defaultLakeState(scope, month);
  if (!storage) return { saved: false, state: fallback };
  let raw: string | null;
  try {
    raw = storage.getItem(lakeStorageKey(scope));
  } catch {
    return { saved: false, state: fallback };
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > LAKE_STORAGE_LIMIT) {
    return { saved: false, state: fallback };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { saved: false, state: fallback };
    const record = parsed as Record<string, unknown>;
    if (record.v !== LAKE_STORAGE_VERSION || record.house !== scope) return { saved: false, state: fallback };
    return { saved: true, state: prepareLakeState(record, month) };
  } catch {
    return { saved: false, state: fallback };
  }
}

export function saveLakePlan(storage: LakeStorage | null | undefined, input: unknown, month?: number): LakePaddleState {
  const state = prepareLakeState(input, month);
  if (!storage) return state;
  const payload = JSON.stringify(state);
  if (payload.length > LAKE_STORAGE_LIMIT) return state;
  try {
    storage.setItem(lakeStorageKey(state.house), payload);
  } catch {
    // The planner still works on screen when storage is blocked.
  }
  return state;
}

export function resetLakePlan(storage: LakeStorage | null | undefined, house: unknown, month?: number): LakePaddleState {
  const scope = resolveWaterHouse(house);
  const next = defaultLakeState(scope, month);
  if (!storage) return next;
  try {
    storage.removeItem(lakeStorageKey(scope));
  } catch {
    // The screen still returns to a clean plan for this house.
  }
  return next;
}

function supportsActivity(spot: WaterSpot, mode: LakeActivity): boolean {
  if (mode === 'all') return true;
  return spot.activities.includes(mode);
}

function nearRank(near: readonly string[], id: string, index: number): number {
  const found = near.indexOf(id);
  return found === -1 ? near.length + index : found;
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

function normalizeChecklist(value: unknown): LakeChecklist {
  const next = emptyLakeChecklist();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return next;
  const record = value as Record<string, unknown>;
  for (const id of LAKE_CHECK_IDS) next[id] = record[id] === true;
  return next;
}

function phrasePattern(phrase: string): RegExp {
  const body = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`\\b${body}s?\\b`, 'gi');
}

function cleanSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
}
