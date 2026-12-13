/**
 * Utah mountain waterfalls, wildflowers, and autumn foliage guide.
 *
 * Hiker counts clamp to `SLEEPS` and `SLEEPS_TOGETHER` from `house-stay`.
 * A together stay is the River House plus Utah Mountain Ranch. The Lindon House
 * is a separate stay and is not added to that cap.
 *
 * Copy stays on map search links. No telephone numbers, street addresses,
 * prices, clock times, or booking language.
 * Pure functions never touch the DOM. Plans persist under
 * `uml-utah-blooms-falls-v1:<house>`.
 */

import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';

export const SPECTACLE_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type SpectacleHouseScope = (typeof SPECTACLE_HOUSES)[number];

export const SPECTACLE_PHASES = [
  'waterfalls_spring',
  'wildflowers_summer',
  'foliage_autumn',
  'icefalls_winter',
] as const;
export type SpectaclePhase = (typeof SPECTACLE_PHASES)[number];

/** Used when a month is missing from the 1–12 calendar. Spring snowmelt is the canyon signature. */
export const SPECTACLE_PHASE_FALLBACK: SpectaclePhase = 'waterfalls_spring';

export const SPECTACLE_EFFORT_MODES = ['easy_viewpoint', 'short_hike', 'scenic_drive'] as const;
export type SpectacleEffortMode = (typeof SPECTACLE_EFFORT_MODES)[number];

export const SPECTACLE_EFFORTS = ['all', ...SPECTACLE_EFFORT_MODES] as const;
export type SpectacleEffort = (typeof SPECTACLE_EFFORTS)[number];

export const SPECTACLE_STORAGE_PREFIX = 'uml-utah-blooms-falls-v1';
export const SPECTACLE_STORAGE_VERSION = 1;
export const SPECTACLE_STORAGE_LIMIT = 20000;
export const SPECTACLE_NOTE_LIMIT = 800;
export const SPECTACLE_DEFAULT_HIKERS = 4;
export const SPECTACLE_HIKERS_PER_CAR = 4;

export const SPECTACLE_SHEET_TITLE = 'Utah Mountain Waterfalls, Wildflowers, and Foliage';

export const SPECTACLE_LNT_NOTICE =
  'Leave No Trace, Runoff & Seasonal Gate Notice: Peak blooms, snowmelt flow, and autumn color shift every year with mountain weather. Stay on durable trails and never trample alpine wildflowers. Keep clear of slick waterfall rocks and cold fast snowmelt. Check live UDOT and USFS canyon road gates via the map link before driving.';

export const SPECTACLE_HOUSE_LABEL: Record<SpectacleHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River + Ranch Together',
};

export const SPECTACLE_HOUSE_TITLE: Record<SpectacleHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Utah Mountain Ranch',
};

export const SPECTACLE_EFFORT_LABEL: Record<SpectacleEffort, string> = {
  all: 'All outings',
  easy_viewpoint: 'Easy viewpoint',
  short_hike: 'Short hike',
  scenic_drive: 'Scenic drive',
};

export type SpectaclePhaseGuide = {
  id: SpectaclePhase;
  label: string;
  span: string;
  summary: string;
  caution: string;
  traction: string;
  layers: string;
  lightWindow: string;
  bottlesEach: number;
};

export const SPECTACLE_PHASE_GUIDE: Record<SpectaclePhase, SpectaclePhaseGuide> = {
  waterfalls_spring: {
    id: 'waterfalls_spring',
    label: 'Spring waterfalls',
    span: 'April through June',
    summary: 'Peak snowmelt cascades in the canyon. Bridal Veil, Stewart, and Battle Creek run cold and fast.',
    caution: 'Cold fast runoff and slick spray rocks. Stay off the wet stone beside the falls.',
    traction: 'Waterproof grippy shoes for spring spray and mud.',
    layers: 'A rain shell and a warm midlayer. Spray soaks cotton, and canyon shade stays cold.',
    lightWindow: 'Soft canyon light suits falling water. A clear late-day window lights the lower Bridal Veil viewpoint.',
    bottlesEach: 2,
  },
  wildflowers_summer: {
    id: 'wildflowers_summer',
    label: 'Summer wildflowers',
    span: 'July through August',
    summary: 'High-elevation alpine wildflower meadows open along Timpooneke, Cascade Springs, and the Stewart Falls trail.',
    caution: 'Bloom windows shift with mountain weather. Start in morning light and keep a thunderstorm watch on the ridges.',
    traction: 'Grippy trail shoes for meadow paths and boardwalks.',
    layers: 'A sun layer and a light shell for ridge wind and afternoon thunderstorms.',
    lightWindow: 'Morning light opens alpine wildflower meadows. Build in a thunderstorm watch before the ridges build cloud.',
    bottlesEach: 2,
  },
  foliage_autumn: {
    id: 'foliage_autumn',
    label: 'Autumn foliage',
    span: 'September through October',
    summary: 'Peak Wasatch crimson maple and golden aspen along the Alpine Loop, North Fork, Hobble Creek, and the Kyhv overlook.',
    caution: 'Color shifts every year with mountain weather. Early weekend canyon parking fills fast.',
    traction: 'Grippy shoes for leaf-covered canyon paths.',
    layers: 'A warm layer for canyon shade and a shell for the evening chill.',
    lightWindow: 'Golden-hour light warms crimson maple and golden aspen. Go early on weekends, when canyon parking fills fast.',
    bottlesEach: 1,
  },
  icefalls_winter: {
    id: 'icefalls_winter',
    label: 'Winter icefalls',
    span: 'November through March',
    summary:
      'Frozen lower-canyon viewpoints, with Bridal Veil ice curtains and snow-dusted overlooks. Upper Alpine Loop and dirt trails sit under winter snowpack and gates.',
    caution: 'Treat ice curtains as a viewpoint stop. Upper roads and dirt trails stay behind seasonal snow gates.',
    traction: 'Microspikes for winter ice, with waterproof boots for frozen spray.',
    layers: 'An insulated layer and a shell. Keep the stop short and head down while the canyon is still light.',
    lightWindow: 'Low winter sun lights ice curtains. Keep the outing inside the short daylight window.',
    bottlesEach: 1,
  },
};

export type SpectacleLaunch = {
  title: string;
  intro: string;
  cues: readonly string[];
};

export const SPECTACLE_LAUNCH: Record<SpectacleHouseScope, SpectacleLaunch> = {
  river: {
    title: 'River House launch and boot dry',
    intro:
      'You are at the Provo Canyon River House, minutes from Bridal Veil Falls, the North Fork aspen corridor, and the Provo Canyon entrance toward Alpine Loop and Stewart Falls.',
    cues: [
      'Set muddy trail boots and rain shells inside the heated game garage.',
      'Warm up in the hot tub or the barrel sauna afterward.',
    ],
  },
  ranch: {
    title: 'Ranch launch and boot dry',
    intro:
      'You are at Utah Mountain Ranch in the Lindon foothills, minutes from Battle Creek Falls and the west side of American Fork Canyon toward Timpooneke and Alpine Loop.',
    cues: [
      'Rinse dusty trail boots outdoors by the fenced yard, and store packs near the entry and the casita.',
      'Relax in the pergola hot tub or the game room, with the pool table and the arcade.',
    ],
  },
  lindon: {
    title: 'Lindon House launch and boot dry',
    intro: 'You are at the Lindon House, a quick foothill jump to Battle Creek Falls, the mouth of Provo Canyon, and Hobble Creek.',
    cues: [
      'Dry misty jackets on the covered porch, and rinse shoes in the fenced yard.',
      'Warm up by the stone fireplace.',
    ],
  },
  together: {
    title: 'River and Ranch launch and boot dry',
    intro:
      'You are staying at the Provo Canyon River House and Utah Mountain Ranch together. The Lindon House is not part of this stay. Launch North Fork and Stewart Falls from the River House, and launch Battle Creek and American Fork Canyon spots from the Ranch.',
    cues: [
      'At the River House, set muddy trail boots and rain shells inside the heated game garage, then warm up in the hot tub or the barrel sauna.',
      'At the Ranch, rinse dusty trail boots outdoors by the fenced yard, store packs near the entry and the casita, and relax in the pergola hot tub or the game room with the pool table and the arcade.',
    ],
  },
};

export type SpectacleSpot = {
  id: string;
  name: string;
  corridor: string;
  summary: string;
  effort: SpectacleEffortMode;
  peakPhases: readonly SpectaclePhase[];
  warmAccess: string;
  winterAccess: string;
  query: string;
  mapUrl: string;
};

export type SpectacleStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type SpectacleDraft = {
  v: typeof SPECTACLE_STORAGE_VERSION;
  house: SpectacleHouseScope;
  phase: SpectaclePhase;
  hikers: number;
  effort: SpectacleEffort;
  spotIds: string[];
  note: string;
};

export type SpectacleDraftInput = {
  house?: unknown;
  month?: number;
  phase?: unknown;
  hikers?: unknown;
  effort?: unknown;
  spotIds?: unknown;
  note?: unknown;
};

export type LoadedSpectacleDraft = {
  saved: boolean;
  draft: SpectacleDraft;
};

export type SpectaclePackPlan = {
  house: SpectacleHouseScope;
  houseLabel: string;
  houseTitle: string;
  phase: SpectaclePhase;
  phaseLabel: string;
  phaseSpan: string;
  summary: string;
  caution: string;
  hikers: number;
  sleepCap: number;
  waterBottles: number;
  bottlesEach: number;
  cars: number;
  traction: string;
  layers: string;
  lightWindow: string;
  launch: SpectacleLaunch;
  notice: typeof SPECTACLE_LNT_NOTICE;
};

const NEAR_SPOTS: Record<SpectacleHouseScope, readonly string[]> = {
  river: [
    'bridal-veil-falls',
    'stewart-falls',
    'north-fork-aspens',
    'kyhv-peak-overlook',
    'cascade-springs-alpine-loop',
  ],
  ranch: ['battle-creek-falls', 'timpooneke-scout-falls', 'cascade-springs-alpine-loop'],
  lindon: ['battle-creek-falls', 'hobble-creek', 'bridal-veil-falls'],
  together: [
    'bridal-veil-falls',
    'stewart-falls',
    'north-fork-aspens',
    'kyhv-peak-overlook',
    'cascade-springs-alpine-loop',
    'battle-creek-falls',
    'timpooneke-scout-falls',
  ],
};

const WRONG_AMENITY: Record<SpectacleHouseScope, readonly string[]> = {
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
    'barbecue',
    'stone fireplace',
    'brick fireplace',
    'lindon house',
    'utah mountain ranch',
    'game room',
    'septic',
    'electric vehicle charger',
    'ev chargers',
    'ev charger',
    'river frontage',
    'riverfront',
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
    'barbecue',
    'stone fireplace',
    'brick fireplace',
    'lindon house',
    'river house',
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
    'river house',
    'utah mountain ranch',
    'kitchenette',
  ],
  together: [
    'lindon house',
    'covered front porch',
    'covered porch',
    'barbecue grill',
    'barbecue',
    'stone fireplace',
    'brick fireplace',
    'septic',
    'electric vehicle charger',
    'ev chargers',
    'ev charger',
    'river frontage',
    'riverfront',
  ],
};

export function spectacleMapUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function withMap(spot: Omit<SpectacleSpot, 'mapUrl'>): SpectacleSpot {
  return { ...spot, mapUrl: spectacleMapUrl(spot.query) };
}

export const UTAH_SPECTACLE_SPOTS: readonly SpectacleSpot[] = [
  withMap({
    id: 'bridal-veil-falls',
    name: 'Bridal Veil Falls',
    corridor: 'Provo Canyon',
    summary:
      'The year-round waterfall of Provo Canyon. Spring brings the snowmelt surge, summer hangs mist on the cliff, and winter turns the lower drop into ice curtains. The paved lower viewpoint sits in the River House corridor.',
    effort: 'easy_viewpoint',
    peakPhases: ['waterfalls_spring', 'wildflowers_summer', 'icefalls_winter'],
    warmAccess:
      'Paved lower viewpoint in the Provo Canyon corridor. Spring snowmelt is the loud season, and summer mist still hangs on the cliff.',
    winterAccess: 'Frozen ice curtains at the lower viewpoint. Keep off slick spray rocks and cold fast snowmelt.',
    query: 'Bridal Veil Falls Provo Canyon Utah',
  }),
  withMap({
    id: 'stewart-falls',
    name: 'Stewart Falls',
    corridor: 'Sundance and Aspen Grove',
    summary:
      'An iconic two-tier alpine waterfall hike, framed by summer wildflowers and autumn aspens. The upper road and trailhead parking are seasonal.',
    effort: 'short_hike',
    peakPhases: ['wildflowers_summer', 'foliage_autumn'],
    warmAccess:
      'Hike the two-tier falls from the Sundance and Aspen Grove side when the upper road is open. Wildflowers line the trail in mid-summer, and aspens turn it gold in autumn.',
    winterAccess: 'The upper road and trailhead sit under seasonal snow gates. Check the map link before driving.',
    query: 'Stewart Falls Sundance Aspen Grove Utah',
  }),
  withMap({
    id: 'battle-creek-falls',
    name: 'Battle Creek Falls',
    corridor: 'Pleasant Grove foothills',
    summary: 'A short, steep foothill waterfall hike, minutes from Utah Mountain Ranch and the Lindon House.',
    effort: 'short_hike',
    peakPhases: ['waterfalls_spring'],
    warmAccess:
      'The path climbs quickly from the foothills to a single cascade. Spring snowmelt is the full-voice season. Give slick rock a wide berth.',
    winterAccess: 'The foothill path ices over. Treat a winter visit as a cautious walk and turn around when the trail is a sheet of ice.',
    query: 'Battle Creek Falls Pleasant Grove Utah',
  }),
  withMap({
    id: 'cascade-springs-alpine-loop',
    name: 'Cascade Springs and Alpine Loop',
    corridor: 'Wasatch Ridge',
    summary:
      'A terraced spring on a boardwalk, then the Alpine Loop: summer wildflowers and the legendary September through October maple and aspen drive. Strictly a warm-season loop, before the winter snow gate.',
    effort: 'scenic_drive',
    peakPhases: ['wildflowers_summer', 'foliage_autumn'],
    warmAccess:
      'Ride the boardwalk at Cascade Springs, then continue the Alpine Loop while the ridge road is open. Confirm the snow gate on the map link before you go.',
    winterAccess: 'Alpine Loop and Cascade Springs sit behind winter snow gates. Save this drive for the warm season and check the map link.',
    query: 'Cascade Springs Alpine Loop Utah',
  }),
  withMap({
    id: 'timpooneke-scout-falls',
    name: 'Timpooneke Basin and Scout Falls Corridor',
    corridor: 'American Fork Canyon',
    summary: 'Mid-summer alpine wildflower meadows and cool conifer shade on the way toward Scout Falls. The canyon road is seasonal.',
    effort: 'short_hike',
    peakPhases: ['wildflowers_summer'],
    warmAccess:
      'The basin is a mid-summer wildflower walk in cool conifer shade. The American Fork Canyon road is seasonal, so check the map link before the drive.',
    winterAccess: 'The upper canyon road is a seasonal snow gate. Check live UDOT and USFS status on the map link before driving.',
    query: 'Timpooneke Trailhead American Fork Canyon Utah',
  }),
  withMap({
    id: 'hobble-creek',
    name: 'Hobble Creek Canyon and Right Fork',
    corridor: 'Springville',
    summary: 'A quiet autumn drive through red maple and golden cottonwood along Hobble Creek and the Right Fork.',
    effort: 'scenic_drive',
    peakPhases: ['foliage_autumn'],
    warmAccess: 'Follow the canyon as maple and cottonwood turn. It is a quieter color drive than the Alpine Loop ridge.',
    winterAccess: 'Upper dirt forks sit under snowpack. Confirm the canyon road on the map link before a winter drive.',
    query: 'Hobble Creek Canyon Springville Utah',
  }),
  withMap({
    id: 'north-fork-aspens',
    name: 'Provo Canyon North Fork and Sundance Aspen Corridor',
    corridor: 'Provo Canyon',
    summary: 'A crisp golden aspen corridor in Provo Canyon, right above the River House, on the way toward Sundance.',
    effort: 'scenic_drive',
    peakPhases: ['foliage_autumn'],
    warmAccess:
      'The North Fork canyon road is the close aspen walk and drive from the River House corridor. Color peaks with the rest of the Wasatch and shifts every year.',
    winterAccess: 'Snow-dusted aspens can line the plowed canyon road. Upper dirt roads sit under winter snowpack. Check the map link.',
    query: 'Provo Canyon North Fork Sundance Utah',
  }),
  withMap({
    id: 'kyhv-peak-overlook',
    name: 'Squaw Peak / Kyhv Peak Overlook',
    corridor: 'Provo Canyon',
    summary: 'A sweeping Utah Valley and Mount Timpanogos sunset foliage vista. The upper overlook sits behind a seasonal gate.',
    effort: 'scenic_drive',
    peakPhases: ['foliage_autumn'],
    warmAccess: 'The overlook is a sunset foliage stop when the upper gate is open. Pair it with North Fork aspens on the same canyon evening.',
    winterAccess: 'The upper overlook gate closes under winter snowpack. Stay with lower canyon viewpoints until the map link shows the gate open.',
    query: 'Kyhv Peak Overlook Provo Canyon Utah',
  }),
];

const SPOT_IDS = new Set(UTAH_SPECTACLE_SPOTS.map((spot) => spot.id));

export function normalizeSpectacleHouse(value: unknown): SpectacleHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

export function isSpectaclePhase(value: unknown): value is SpectaclePhase {
  return (
    value === 'waterfalls_spring' ||
    value === 'wildflowers_summer' ||
    value === 'foliage_autumn' ||
    value === 'icefalls_winter'
  );
}

export function normalizeSpectacleEffort(value: unknown): SpectacleEffort {
  if (value === 'all' || value === 'easy_viewpoint' || value === 'short_hike' || value === 'scenic_drive') return value;
  return 'all';
}

/**
 * Map a stay month onto the Wasatch spectacle calendar.
 * April–June snowmelt falls, July–August alpine blooms, September–October foliage,
 * November–March ice curtains. An omitted month follows the current calendar month.
 * Any other value uses the spring waterfall fallback.
 */
export function monthToSpectaclePhase(month?: number): SpectaclePhase {
  const resolved = month === undefined ? new Date().getMonth() + 1 : month;
  if (typeof resolved !== 'number' || !Number.isInteger(resolved) || resolved < 1 || resolved > 12) {
    return SPECTACLE_PHASE_FALLBACK;
  }
  if (resolved >= 4 && resolved <= 6) return 'waterfalls_spring';
  if (resolved >= 7 && resolved <= 8) return 'wildflowers_summer';
  if (resolved >= 9 && resolved <= 10) return 'foliage_autumn';
  return 'icefalls_winter';
}

export function spectacleSleepCap(house: SpectacleHouseScope): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

export function spectacleStorageKey(house: unknown): string {
  return `${SPECTACLE_STORAGE_PREFIX}:${normalizeSpectacleHouse(house)}`;
}

export function spotsForEffort(effort: unknown): readonly SpectacleSpot[] {
  const mode = normalizeSpectacleEffort(effort);
  if (mode === 'all') return UTAH_SPECTACLE_SPOTS;
  return UTAH_SPECTACLE_SPOTS.filter((spot) => spot.effort === mode);
}

export function spectacleIsNear(house: unknown, id: string): boolean {
  return NEAR_SPOTS[normalizeSpectacleHouse(house)].includes(id);
}

export function spectacleIsPeak(spot: SpectacleSpot, phase: SpectaclePhase): boolean {
  return spot.peakPhases.includes(phase);
}

export function spectacleAccessNote(spot: SpectacleSpot, phase: SpectaclePhase): string {
  return phase === 'icefalls_winter' ? spot.winterAccess : spot.warmAccess;
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

export function clampSpectacleHikers(house: SpectacleHouseScope, hikers: unknown): number {
  const cap = spectacleSleepCap(normalizeSpectacleHouse(house));
  const count = asCount(hikers);
  if (count === null) return Math.min(SPECTACLE_DEFAULT_HIKERS, cap);
  const whole = Math.round(count);
  if (whole < 1) return 1;
  return Math.min(whole, cap);
}

export function buildSpectaclePackPlan(house: unknown, hikers: unknown, phase: unknown): SpectaclePackPlan {
  const scope = normalizeSpectacleHouse(house);
  const picked = isSpectaclePhase(phase) ? phase : SPECTACLE_PHASE_FALLBACK;
  const guide = SPECTACLE_PHASE_GUIDE[picked];
  const headcount = clampSpectacleHikers(scope, hikers);
  return {
    house: scope,
    houseLabel: SPECTACLE_HOUSE_LABEL[scope],
    houseTitle: SPECTACLE_HOUSE_TITLE[scope],
    phase: picked,
    phaseLabel: guide.label,
    phaseSpan: guide.span,
    summary: guide.summary,
    caution: guide.caution,
    hikers: headcount,
    sleepCap: spectacleSleepCap(scope),
    waterBottles: headcount * guide.bottlesEach,
    bottlesEach: guide.bottlesEach,
    cars: Math.max(1, Math.ceil(headcount / SPECTACLE_HIKERS_PER_CAR)),
    traction: guide.traction,
    layers: guide.layers,
    lightWindow: guide.lightWindow,
    launch: SPECTACLE_LAUNCH[scope],
    notice: SPECTACLE_LNT_NOTICE,
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function phrasePattern(phrase: string): RegExp {
  const body = escapeRegExp(phrase).replace(/\s+/g, '\\s+');
  return new RegExp(`\\b${body}s?\\b`, 'i');
}

function phonePattern(): RegExp {
  return /(?:\+\d{10,15})|(?:\+?1[\s.-]*)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}|\b\d{10,}\b/;
}

function pricePattern(): RegExp {
  const dollar = `\\${String.fromCharCode(36)}`;
  return new RegExp(
    `(?:${dollar}\\s*\\d[\\d,]*(?:\\.\\d+)?)|(?:\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*(?:dollars|usd)\\b)|(?:\\b(?:dollars|usd)\\s*\\d)|(?:${dollar})`,
    'i',
  );
}

function wordsPattern(groups: readonly (readonly string[])[]): RegExp {
  const body = groups.map((words) => words.map(escapeRegExp).join('\\s+')).join('|');
  return new RegExp(`\\b(?:${body})\\b`, 'i');
}

function bookingPattern(): RegExp {
  return wordsPattern([
    ['book', 'now'],
    ['instantly', 'book'],
    ['instant', 'book'],
    ['pay', 'now'],
    ['we', 'will', 'charge'],
    ["we'll", 'charge'],
  ]);
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b|\b(?:wi-?fi|wifi)\b|\bpass(?:words?|codes?)\b/i;
}

function clockPattern(): RegExp {
  return /\b\d{1,2}:\d{2}\s*(?:a\.m\.|p\.m\.|am|pm)?\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b/i;
}

function datePattern(): RegExp {
  return /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
}

function ratingPattern(): RegExp {
  return /\b(?:rated|rating|reviews?)\b|\b\d(?:\.\d)?\s*-?\s*stars?\b|\bstar\s+ratings?\b/i;
}

function emailPattern(): RegExp {
  return /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
}

function sentenceBlocked(sentence: string, house: SpectacleHouseScope): boolean {
  if (phonePattern().test(sentence)) return true;
  if (pricePattern().test(sentence)) return true;
  if (bookingPattern().test(sentence)) return true;
  if (secretPattern().test(sentence)) return true;
  if (clockPattern().test(sentence)) return true;
  if (datePattern().test(sentence)) return true;
  if (ratingPattern().test(sentence)) return true;
  if (emailPattern().test(sentence)) return true;
  return WRONG_AMENITY[house].some((phrase) => phrasePattern(phrase).test(sentence));
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function tidy(text: string): string {
  return text.replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
}

/** Drop sentences that carry a phone, a price, a secret, a booking phrase, or a wrong-house amenity. */
export function scrubSpectacleNote(value: unknown, house?: unknown): string {
  const scope = normalizeSpectacleHouse(house);
  if (typeof value !== 'string') return '';
  const source = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  return tidy(kept.join(' ')).slice(0, SPECTACLE_NOTE_LIMIT);
}

function knownSpotIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string' && SPOT_IDS.has(id)) picked.add(id);
  }
  return UTAH_SPECTACLE_SPOTS.map((spot) => spot.id).filter((id) => picked.has(id));
}

export function createSpectacleDraft(input: SpectacleDraftInput = {}): SpectacleDraft {
  const house = normalizeSpectacleHouse(input.house);
  const phase = isSpectaclePhase(input.phase) ? input.phase : monthToSpectaclePhase(input.month);
  const hikers =
    input.hikers === undefined ? clampSpectacleHikers(house, SPECTACLE_DEFAULT_HIKERS) : clampSpectacleHikers(house, input.hikers);
  return {
    v: SPECTACLE_STORAGE_VERSION,
    house,
    phase,
    hikers,
    effort: normalizeSpectacleEffort(input.effort),
    spotIds: knownSpotIds(input.spotIds),
    note: scrubSpectacleNote(input.note, house),
  };
}

export function toggleSpectacleSpot(draft: SpectacleDraft, id: string): SpectacleDraft {
  if (!SPOT_IDS.has(id)) return draft;
  const spotIds = draft.spotIds.includes(id) ? draft.spotIds.filter((item) => item !== id) : [...draft.spotIds, id];
  return { ...draft, spotIds: knownSpotIds(spotIds) };
}

function emptyDraft(house: SpectacleHouseScope, month?: number): LoadedSpectacleDraft {
  return { saved: false, draft: createSpectacleDraft({ house, month }) };
}

export function loadSpectacleDraft(
  storage: SpectacleStorage | null | undefined,
  house: unknown,
  month?: number,
): LoadedSpectacleDraft {
  const scope = normalizeSpectacleHouse(house);
  const fallback = emptyDraft(scope, month);
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(spectacleStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > SPECTACLE_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== SPECTACLE_STORAGE_VERSION || record.house !== scope) return fallback;
    return {
      saved: true,
      draft: createSpectacleDraft({
        house: scope,
        month,
        phase: record.phase,
        hikers: record.hikers,
        effort: record.effort,
        spotIds: record.spotIds,
        note: record.note,
      }),
    };
  } catch {
    return fallback;
  }
}

export function saveSpectacleDraft(storage: SpectacleStorage | null | undefined, draft: SpectacleDraft): void {
  if (!storage) return;
  const clean = createSpectacleDraft(draft);
  const payload = JSON.stringify(clean);
  if (payload.length > SPECTACLE_STORAGE_LIMIT) return;
  try {
    storage.setItem(spectacleStorageKey(clean.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetSpectacleDraft(
  storage: SpectacleStorage | null | undefined,
  house: unknown,
  month?: number,
): SpectacleDraft {
  const scope = normalizeSpectacleHouse(house);
  if (storage) {
    try {
      storage.removeItem(spectacleStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createSpectacleDraft({ house: scope, month });
}

export function formatSpectacleSheet(input: SpectacleDraftInput = {}): string {
  const draft = createSpectacleDraft(input);
  const plan = buildSpectaclePackPlan(draft.house, draft.hikers, draft.phase);
  const lines: string[] = [
    SPECTACLE_SHEET_TITLE,
    SPECTACLE_LNT_NOTICE,
    '',
    plan.houseTitle,
    plan.launch.intro,
    `Phase: ${plan.phaseLabel} (${plan.phaseSpan})`,
    plan.summary,
    plan.caution,
    `Hikers: ${plan.hikers}`,
    `Published beds: ${plan.sleepCap}`,
    `Effort filter: ${SPECTACLE_EFFORT_LABEL[draft.effort]}`,
    '',
    'Pack and light window',
    `Water bottles: ${plan.waterBottles}`,
    `Carpool cars: ${plan.cars}`,
    plan.traction,
    plan.layers,
    plan.lightWindow,
    '',
    'Saved spots',
  ];
  if (draft.spotIds.length === 0) {
    lines.push('No spectacle spots saved yet.');
  } else {
    for (const id of draft.spotIds) {
      const spot = UTAH_SPECTACLE_SPOTS.find((item) => item.id === id);
      if (!spot) continue;
      const peak = spectacleIsPeak(spot, draft.phase) ? 'Peak this season' : 'Shoulder window';
      lines.push(`${spot.name} — ${spot.corridor}`, spot.summary, spectacleAccessNote(spot, draft.phase), peak, `Map: ${spot.mapUrl}`);
    }
  }
  lines.push('', plan.launch.title);
  for (const cue of plan.launch.cues) lines.push(cue);
  lines.push('', 'Group note', draft.note || 'None yet.', '', SPECTACLE_LNT_NOTICE);
  return lines.join('\n');
}

export function spectacleCatalogText(): string {
  const launches = SPECTACLE_HOUSES.flatMap((house) => {
    const block = SPECTACLE_LAUNCH[house];
    return [block.title, block.intro, ...block.cues];
  });
  const phases = SPECTACLE_PHASES.flatMap((phase) => {
    const guide = SPECTACLE_PHASE_GUIDE[phase];
    return [guide.label, guide.span, guide.summary, guide.caution, guide.traction, guide.layers, guide.lightWindow];
  });
  const spots = UTAH_SPECTACLE_SPOTS.flatMap((spot) => [
    spot.name,
    spot.corridor,
    spot.summary,
    spot.warmAccess,
    spot.winterAccess,
    spot.query,
    spot.mapUrl,
    SPECTACLE_EFFORT_LABEL[spot.effort],
  ]);
  return [
    SPECTACLE_SHEET_TITLE,
    SPECTACLE_LNT_NOTICE,
    ...Object.values(SPECTACLE_HOUSE_LABEL),
    ...Object.values(SPECTACLE_HOUSE_TITLE),
    ...Object.values(SPECTACLE_EFFORT_LABEL),
    ...phases,
    ...spots,
    ...launches,
  ].join('\n');
}
