/**
 * Utah mountain cycling, paved river parkway, and e-bike corridor guide.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. Together is the
 * River House plus Utah Mountain Ranch. The Lindon House is a separate stay.
 * Map links are Google search URLs. Copy stays free of phones, street
 * addresses, prices, shop hours, event dates, ratings, and booking language.
 * Pure functions never touch the DOM. Saved plans use a Storage-shaped adapter
 * under `uml-utah-cycling-v1:<house>`.
 */

import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';

export const CYCLING_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type CyclingHouseScope = (typeof CYCLING_HOUSES)[number];

export const CYCLING_SEASONS = ['summer', 'shoulder', 'winter'] as const;
export type CyclingSeason = (typeof CYCLING_SEASONS)[number];

export const CYCLING_SURFACES = ['all', 'paved_family', 'gravel_singletrack', 'scenic_road'] as const;
export type CyclingSurfaceFilter = (typeof CYCLING_SURFACES)[number];

export const CYCLING_RIDE_TYPES = ['paved_family', 'gravel_singletrack', 'scenic_road'] as const;
export type CyclingRideType = (typeof CYCLING_RIDE_TYPES)[number];

export type CyclingSurface = Exclude<CyclingSurfaceFilter, 'all'>;

/** Missing or out-of-range months land on the prime foothill season. */
export const CYCLING_SEASON_FALLBACK: CyclingSeason = 'shoulder';

export const CYCLING_STORAGE_PREFIX = 'uml-utah-cycling-v1';
export const CYCLING_STORAGE_VERSION = 1;
export const CYCLING_STORAGE_LIMIT = 12000;
export const CYCLING_NOTE_LIMIT = 800;
export const CYCLING_DEFAULT_RIDERS = 4;
export const BOTTLES_PER_RIDER = 2;
export const BIKES_PER_RACK = 4;

export const CYCLING_SHEET_TITLE = 'Utah Mountain Cycling Ride Sheet';

export const CYCLING_SAFETY_NOTICE =
  'Trail Etiquette, Helmet & E-Bike Safety Notice: Wear helmets, announce passes on shared paved paths, follow posted Utah e-bike class and speed rules, stay off muddy dirt singletrack after rain or snowmelt, and confirm current trailhead and road conditions via the map link before riding.';

export const CYCLING_BOTTLE_NOTE =
  'Carry two hydration bottles per rider. Utah air is dry, and these corridors sit at valley and canyon altitude.';

export const CYCLING_LIGHT_NOTE = 'Pack a front light and a rear light per rider for canyon shade.';

export const CYCLING_RACK_NOTE = 'Plan one bike rack and one shuttle car for every four riders.';

export const CYCLING_HOUSE_LABEL: Record<CyclingHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River + Ranch Together',
};

export const CYCLING_SURFACE_LABEL: Record<CyclingSurfaceFilter, string> = {
  all: 'All surfaces',
  paved_family: 'Paved family',
  gravel_singletrack: 'Gravel and singletrack',
  scenic_road: 'Scenic road',
};

export const CYCLING_RIDE_LABEL: Record<CyclingRideType, string> = {
  paved_family: 'Paved family path',
  gravel_singletrack: 'Gravel and singletrack',
  scenic_road: 'Scenic road',
};

const SEASON_BY_MONTH: Readonly<Record<number, CyclingSeason>> = {
  1: 'winter',
  2: 'winter',
  3: 'winter',
  4: 'shoulder',
  5: 'shoulder',
  6: 'summer',
  7: 'summer',
  8: 'summer',
  9: 'shoulder',
  10: 'shoulder',
  11: 'winter',
  12: 'winter',
};

export type CyclingSeasonGuide = {
  id: CyclingSeason;
  label: string;
  span: string;
  summary: string;
};

export const CYCLING_SEASON_GUIDE: Record<CyclingSeason, CyclingSeasonGuide> = {
  summer: {
    id: 'summer',
    label: 'Summer',
    span: 'June through August',
    summary:
      'Paved paths and alpine singletrack are in season. Start early in the morning, before valley afternoon heat and canyon trailhead crowds.',
  },
  shoulder: {
    id: 'shoulder',
    label: 'Shoulder',
    span: 'April through May and September through October',
    summary:
      'Prime foothill dirt and canyon leaf cruising. After rain, stay off muddy dirt singletrack so tires do not rut the tread. Stick to paved parkways until the dirt dries.',
  },
  winter: {
    id: 'winter',
    label: 'Winter',
    span: 'November through March',
    summary:
      'Snow and ice sit on canyon and alpine trails. Ride cleared paved valley segments only when they are dry and ice-free, or take an indoor trainer or gym day.',
  },
};

export type CyclingWinterStance = 'valley_paved' | 'canyon_caution' | 'dirt_closed' | 'alpine_closed';

export type CyclingCorridor = {
  id: string;
  name: string;
  surface: CyclingSurface;
  surfaceLabel: string;
  summary: string;
  corridorNote: string;
  seasonal: boolean;
  seasonalNote: string;
  winterStance: CyclingWinterStance;
  query: string;
  mapUrl: string;
};

export type CyclingStaging = {
  title: string;
  intro: string;
  cues: readonly string[];
};

export type CyclingStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type CyclingDraft = {
  v: typeof CYCLING_STORAGE_VERSION;
  house: CyclingHouseScope;
  routeIds: string[];
  riders: number;
  surface: CyclingSurfaceFilter;
  season: CyclingSeason;
  note: string;
};

export type CyclingDraftInput = {
  house?: unknown;
  month?: number | null;
  season?: unknown;
  riders?: unknown;
  surface?: unknown;
  routeIds?: unknown;
  note?: unknown;
};

export type LoadedCyclingDraft = {
  saved: boolean;
  draft: CyclingDraft;
};

export type CyclingKit = {
  house: CyclingHouseScope;
  houseLabel: string;
  riders: number;
  sleepCap: number;
  rideType: CyclingRideType;
  rideLabel: string;
  helmets: number;
  bottles: number;
  tubePumpKits: number;
  frontLights: number;
  rearLights: number;
  bikeRacks: number;
  shuttleCars: number;
  bottleNote: string;
  lightNote: string;
  rackNote: string;
};

export type CyclingPosture = {
  id: 'open' | 'confirm' | 'closed';
  label: string;
};

const SEASONAL_ALPINE_NOTE =
  'Seasonal summer through early autumn because of snow and winter road closures.';

export function cyclingMapSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function corridor(seed: Omit<CyclingCorridor, 'mapUrl' | 'surfaceLabel'>): CyclingCorridor {
  return {
    ...seed,
    surfaceLabel: CYCLING_RIDE_LABEL[seed.surface],
    mapUrl: cyclingMapSearchUrl(seed.query),
  };
}

export const UTAH_CYCLING_CORRIDORS: readonly CyclingCorridor[] = [
  corridor({
    id: 'provo-river-parkway-canyon',
    name: 'Provo River Parkway (Vivian Park → Bridal Veil Falls → Canyon Mouth)',
    surface: 'paved_family',
    summary:
      'Paved, mostly gentle downhill-then-return canyon river path. It traces Provo Canyon past Vivian Park and Bridal Veil Falls toward the canyon mouth. A fit for family cruisers, kids, and Class 1 e-bikes.',
    corridorNote:
      'The canyon path is the signature roll from the River House. Ride out, then turn around before the lower valley if the group wants a shorter loop. Shade lingers under the canyon walls.',
    seasonal: false,
    seasonalNote: '',
    winterStance: 'canyon_caution',
    query: 'Provo River Parkway Vivian Park Bridal Veil Falls Provo Canyon Utah',
  }),
  corridor({
    id: 'murdock-canal',
    name: 'Murdock Canal Trail (Lindon / Orem Foothill Corridor)',
    surface: 'paved_family',
    summary:
      'Wide paved foothill ribbon minutes from Utah Mountain Ranch and the Lindon House. It links Orem, Lindon, Pleasant Grove, and American Fork, with Wasatch views along the bench.',
    corridorNote:
      'A smooth family and Class 1 e-bike cruise on the bench. Expect walkers and other riders. Announce passes and keep a steady line.',
    seasonal: false,
    seasonalNote: '',
    winterStance: 'valley_paved',
    query: 'Murdock Canal Trail Lindon Orem Pleasant Grove American Fork Utah',
  }),
  corridor({
    id: 'bonneville-shoreline',
    name: 'Bonneville Shoreline Trail (Orem / Provo Foothill Bench)',
    surface: 'gravel_singletrack',
    summary:
      'Scenic dirt bench singletrack and gravel overlooking Utah Valley. The Orem and Provo foothill section rolls above the towns with a long view west.',
    corridorNote:
      'Choose a short out-and-back on the bench. It is dirt, so leave it alone when the tread is muddy after rain or snowmelt.',
    seasonal: false,
    seasonalNote: '',
    winterStance: 'dirt_closed',
    query: 'Bonneville Shoreline Trail Orem Provo Utah',
  }),
  corridor({
    id: 'lambert-park',
    name: 'Lambert Park (Alpine)',
    surface: 'gravel_singletrack',
    summary:
      'Beginner-to-intermediate foothill singletrack network in Alpine, with quick flow loops above the valley.',
    corridorNote:
      'Stack a short loop instead of a long climb when the group includes newer riders. Yield the trail and stay off it when the dirt is soft.',
    seasonal: false,
    seasonalNote: '',
    winterStance: 'dirt_closed',
    query: 'Lambert Park Alpine Utah',
  }),
  corridor({
    id: 'provo-river-parkway-lower',
    name: 'Provo River Parkway Lower Segment (Canyon Mouth → Utah Lake)',
    surface: 'paved_family',
    summary:
      'Flat urban-greenbelt paved cruise along the lower Provo River, from the canyon mouth toward Utah Lake.',
    corridorNote:
      'The valley segment is the calm option when the canyon is crowded or holding ice. It is shared with walkers the whole way.',
    seasonal: false,
    seasonalNote: '',
    winterStance: 'valley_paved',
    query: 'Provo River Parkway Utah Lake Provo Utah',
  }),
  corridor({
    id: 'hobble-creek',
    name: 'Hobble Creek Canyon Road & Paved Path Corridor (Springville)',
    surface: 'scenic_road',
    summary:
      'Scenic quiet canyon spin for road and gravel cyclists, climbing the paved corridor through Hobble Creek Canyon above Springville.',
    corridorNote:
      'A road and gravel ride, not a family cruiser path. Give cars room, and turn around when the group is ready rather than chasing the summit.',
    seasonal: false,
    seasonalNote: '',
    winterStance: 'canyon_caution',
    query: 'Hobble Creek Canyon Springville Utah',
  }),
  corridor({
    id: 'alpine-loop',
    name: 'Alpine Loop / Sundance Mountain Biking Corridor',
    surface: 'gravel_singletrack',
    summary:
      'High-elevation summer climbs and lift-served singletrack around the Alpine Loop and Sundance. This is a seasonal mountain ride, not a winter valley cruise.',
    corridorNote:
      'Use it in summer and early autumn only. Snow and winter road closures shut the high loop. Confirm the road and the trails on the map link before anyone drives up.',
    seasonal: true,
    seasonalNote: SEASONAL_ALPINE_NOTE,
    winterStance: 'alpine_closed',
    query: 'Alpine Loop Sundance Utah',
  }),
];

export const CYCLING_STAGING: Record<CyclingHouseScope, CyclingStaging> = {
  river: {
    title: 'River House bike staging and battery care',
    intro:
      'You are at the Provo Canyon River House, beside the paved parkway at Vivian Park. Stage bikes inside, and keep muddy tires off the lodge walls.',
    cues: [
      'Stage bikes cleanly inside the heated game garage. Never lean muddy bikes on Main Lodge or Rec Wing walls.',
      'Charge e-bike batteries only on standard attended garage outlets. The three EV chargers are for electric vehicles.',
      'Soak tired legs in the hot tub or the barrel sauna after the ride.',
    ],
  },
  ranch: {
    title: 'Ranch bike rinse and recovery',
    intro:
      'You are at Utah Mountain Ranch in the Lindon foothills, minutes from the Murdock Canal Trail.',
    cues: [
      'Rinse dusty mountain bikes on the fenced yard lawn, then store them neatly by the garage and casita.',
      'Recover in the pergola hot tub or the game room. The game room has a pool table and an arcade.',
    ],
  },
  lindon: {
    title: 'Lindon House porch, yard, and grill',
    intro: 'You are at the Lindon House, a quick foothill roll onto the Murdock Canal Trail.',
    cues: [
      'Wash dust off tires in the fenced yard, then store bikes under the covered porch or in the residential garage.',
      'Grill post-ride burgers on the barbecue grill.',
    ],
  },
  together: {
    title: 'River House and Ranch bike staging',
    intro:
      'You are riding from the Provo Canyon River House and Utah Mountain Ranch together. This stay does not include the Lindon House.',
    cues: [
      'Launch canyon parkway rides from the River House. Stage bikes inside the heated game garage, and never lean muddy bikes on Main Lodge or Rec Wing walls.',
      'Charge e-bike batteries at the River House only on standard attended garage outlets. The three EV chargers are for electric vehicles. Soak tired legs in the hot tub or the barrel sauna.',
      'Launch Murdock Canal and foothill singletrack loops from the Ranch. Rinse dusty bikes on the fenced yard lawn, store them by the garage and casita, and recover in the pergola hot tub or the game room with the pool table and arcade.',
    ],
  },
};

type AmenityBan = { id: string; pattern: RegExp };

const AMENITY_BANS: Record<CyclingHouseScope, readonly AmenityBan[]> = {
  river: [
    { id: 'fenced-yard', pattern: /\bfenced\s+(?:yard|lawn)\b/i },
    { id: 'pool-table', pattern: /\bpool\s+tables?\b/i },
    { id: 'arcade', pattern: /\barcades?\b/i },
    { id: 'game-room', pattern: /\bgame\s+rooms?\b/i },
    { id: 'casita', pattern: /\bcasitas?\b/i },
    { id: 'barbecue', pattern: /\bbarbecues?\b/i },
    { id: 'covered-porch', pattern: /\bcovered\s+porch\b/i },
    { id: 'pergola', pattern: /\bpergolas?\b/i },
    { id: 'lindon-house', pattern: /\blindon\s+house\b/i },
    { id: 'ranch-name', pattern: /\butah\s+mountain\s+ranch\b/i },
  ],
  ranch: [
    { id: 'sauna', pattern: /\bsaunas?\b/i },
    { id: 'septic', pattern: /\bseptic\b/i },
    { id: 'ev', pattern: /\bev[-\s]*chargers?\b|\belectric\s+vehicle\s+chargers?\b/i },
    { id: 'riverfront', pattern: /\briverfront\b|\briver\s+frontage\b/i },
    { id: 'main-lodge', pattern: /\bmain\s+lodge\b/i },
    { id: 'rec-wing', pattern: /\brec(?:reation)?\s+wing\b/i },
    { id: 'game-garage', pattern: /\bheated\s+game\s+garage\b/i },
    { id: 'barbecue', pattern: /\bbarbecues?\b/i },
    { id: 'covered-porch', pattern: /\bcovered\s+porch\b/i },
    { id: 'lindon-house', pattern: /\blindon\s+house\b/i },
  ],
  lindon: [
    { id: 'hot-tub', pattern: /\bhot\s*tubs?\b/i },
    { id: 'sauna', pattern: /\bsaunas?\b/i },
    { id: 'septic', pattern: /\bseptic\b/i },
    { id: 'ev', pattern: /\bev[-\s]*chargers?\b|\belectric\s+vehicle\s+chargers?\b/i },
    { id: 'game-room', pattern: /\bgame\s+rooms?\b/i },
    { id: 'pool-table', pattern: /\bpool\s+tables?\b/i },
    { id: 'arcade', pattern: /\barcades?\b/i },
    { id: 'casita', pattern: /\bcasitas?\b/i },
    { id: 'pergola', pattern: /\bpergolas?\b/i },
    { id: 'main-lodge', pattern: /\bmain\s+lodge\b/i },
    { id: 'rec-wing', pattern: /\brec(?:reation)?\s+wing\b/i },
    { id: 'game-garage', pattern: /\bheated\s+game\s+garage\b/i },
    { id: 'riverfront', pattern: /\briverfront\b|\briver\s+frontage\b/i },
  ],
  together: [
    { id: 'barbecue', pattern: /\bbarbecues?\b/i },
    { id: 'covered-porch', pattern: /\bcovered\s+porch\b/i },
    { id: 'lindon-house', pattern: /\blindon\s+house\b/i },
  ],
};

const TOGETHER_EXCLUSION = /\bdoes not include the Lindon House\b/i;

function isListed<T extends string>(value: unknown, list: readonly T[]): value is T {
  return typeof value === 'string' && list.some((item) => item === value);
}

export function normalizeCyclingHouse(value: unknown): CyclingHouseScope {
  if (isListed(value, CYCLING_HOUSES)) return value;
  return 'together';
}

export function normalizeCyclingSeason(value: unknown): CyclingSeason | null {
  if (isListed(value, CYCLING_SEASONS)) return value;
  return null;
}

export function normalizeCyclingSurface(value: unknown): CyclingSurfaceFilter {
  if (isListed(value, CYCLING_SURFACES)) return value;
  return 'all';
}

export function normalizeRideType(value: unknown): CyclingRideType {
  if (isListed(value, CYCLING_RIDE_TYPES)) return value;
  return 'paved_family';
}

export function rideTypeForSurface(surface: CyclingSurfaceFilter): CyclingRideType {
  if (surface === 'gravel_singletrack' || surface === 'scenic_road') return surface;
  return 'paved_family';
}

/** June–August summer, April–May and September–October shoulder, November–March winter. */
export function monthToCyclingSeason(month?: number | null): CyclingSeason {
  if (typeof month !== 'number' || !Number.isInteger(month)) return CYCLING_SEASON_FALLBACK;
  return SEASON_BY_MONTH[month] ?? CYCLING_SEASON_FALLBACK;
}

export function cyclingSleepCap(house: unknown): number {
  const scope = normalizeCyclingHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampCyclingRiders(house: unknown, riders: unknown): number {
  const cap = cyclingSleepCap(house);
  if (typeof riders !== 'number' || !Number.isFinite(riders)) return 1;
  const whole = Math.trunc(riders);
  if (whole < 1) return 1;
  if (whole > cap) return cap;
  return whole;
}

function tubePumpKitsFor(riders: number, rideType: CyclingRideType): number {
  if (rideType === 'gravel_singletrack') return riders;
  if (rideType === 'scenic_road') return Math.max(1, Math.ceil(riders / 2));
  return Math.max(1, Math.ceil(riders / BIKES_PER_RACK));
}

export function buildCyclingKit(house: unknown, riders: unknown, rideType?: unknown): CyclingKit {
  const scope = normalizeCyclingHouse(house);
  const count = clampCyclingRiders(scope, riders);
  const ride = normalizeRideType(rideType);
  const vehicles = Math.max(1, Math.ceil(count / BIKES_PER_RACK));
  return {
    house: scope,
    houseLabel: CYCLING_HOUSE_LABEL[scope],
    riders: count,
    sleepCap: cyclingSleepCap(scope),
    rideType: ride,
    rideLabel: CYCLING_RIDE_LABEL[ride],
    helmets: count,
    bottles: count * BOTTLES_PER_RIDER,
    tubePumpKits: tubePumpKitsFor(count, ride),
    frontLights: count,
    rearLights: count,
    bikeRacks: vehicles,
    shuttleCars: vehicles,
    bottleNote: CYCLING_BOTTLE_NOTE,
    lightNote: CYCLING_LIGHT_NOTE,
    rackNote: CYCLING_RACK_NOTE,
  };
}

export function cyclingCorridorPosture(corridorItem: CyclingCorridor, season: CyclingSeason): CyclingPosture {
  if (season === 'summer') {
    return {
      id: 'open',
      label: 'In season. Start early in the morning, before valley heat and trailhead crowds.',
    };
  }
  if (season === 'shoulder') {
    if (corridorItem.winterStance === 'alpine_closed') {
      return {
        id: 'confirm',
        label:
          'Seasonal summer through early autumn. Confirm the road is open before you climb. Snow can linger on the high loop.',
      };
    }
    if (corridorItem.winterStance === 'dirt_closed') {
      return {
        id: 'open',
        label:
          'Prime foothill dirt. After rain, stay off muddy singletrack and ride a paved parkway until the tread dries.',
      };
    }
    return {
      id: 'open',
      label: 'In season for a canyon or valley cruise. After rain, keep the group on the pavement.',
    };
  }
  switch (corridorItem.winterStance) {
    case 'alpine_closed':
      return {
        id: 'closed',
        label:
          'Closed for snow and winter road closures. Choose a cleared paved valley segment, or take an indoor trainer or gym day.',
      };
    case 'dirt_closed':
      return {
        id: 'closed',
        label: 'Closed while snow, ice, or mud is on the dirt. Stay off muddy singletrack so tires do not rut the tread.',
      };
    case 'canyon_caution':
      return {
        id: 'confirm',
        label: 'Canyon snow and ice are common. Ride only after you confirm the path is dry and ice-free.',
      };
    case 'valley_paved':
      return {
        id: 'confirm',
        label: 'A paved valley segment. Ride only when it is dry and ice-free.',
      };
    default: {
      const never: never = corridorItem.winterStance;
      return { id: 'confirm', label: never };
    }
  }
}

export function corridorsForSurface(surface: unknown): CyclingCorridor[] {
  const filter = normalizeCyclingSurface(surface);
  if (filter === 'all') return [...UTAH_CYCLING_CORRIDORS];
  return UTAH_CYCLING_CORRIDORS.filter((item) => item.surface === filter);
}

export function cyclingStorageKey(house: unknown): string {
  return `${CYCLING_STORAGE_PREFIX}:${normalizeCyclingHouse(house)}`;
}

export function cyclingStagingText(house: unknown): string {
  const block = CYCLING_STAGING[normalizeCyclingHouse(house)];
  return [block.title, block.intro, ...block.cues].join('\n');
}

function phonePattern(): RegExp {
  return /(?:\+?1[ \t.-]?)?(?:\(\d{3}\)[ \t.-]*\d{3}[ \t.-]*\d{4}|\b\d{3}[ \t.-]\d{3}[ \t.-]\d{4}\b|\b\d{10}\b)/;
}

function pricePattern(): RegExp {
  return /\$\s*\d|\b(?:dollars|usd)\b/i;
}

function bookingPattern(): RegExp {
  return /\b(?:book\s+now|instantly\s+book|instantly\s+booked|instant(?:ly)?\s+book|pay\s+now|we\s+will\s+charge|we'll\s+charge)\b/i;
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b|\b(?:wi-?fi|wifi)\b|\bpasswords?\b/i;
}

function hoursPattern(): RegExp {
  return /\b\d{1,2}:\d{2}\b|\b(?:open|closed)\s+(?:daily|at\s+\d)|\bhours\s+of\s+operation\b|\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;
}

function datePattern(): RegExp {
  return /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|\b20\d{2}-\d{2}-\d{2}\b/i;
}

function ratingPattern(): RegExp {
  return /\b\d(?:\.\d)?\s*stars?\b|\b[0-5](?:\.\d)?\s*\/\s*5\b|\bstar\s+ratings?\b|\breviews?\b|\brated\s+\d/i;
}

function addressPattern(): RegExp {
  return /\b\d{1,5}\s+(?:[A-Za-z0-9.'-]+\s+){1,4}(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Circle|Cir|Court|Ct|Way|Boulevard|Blvd)\b/;
}

const COPY_RULES: readonly { id: string; pattern: () => RegExp }[] = [
  { id: 'phone', pattern: phonePattern },
  { id: 'price', pattern: pricePattern },
  { id: 'booking', pattern: bookingPattern },
  { id: 'secret', pattern: secretPattern },
  { id: 'hours', pattern: hoursPattern },
  { id: 'date', pattern: datePattern },
  { id: 'rating', pattern: ratingPattern },
  { id: 'address', pattern: addressPattern },
];

export function cyclingCopyIssues(text: string): string[] {
  return COPY_RULES.filter((rule) => rule.pattern().test(text)).map((rule) => rule.id);
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function cyclingAmenityLeaks(house: unknown, text: string): string[] {
  const scope = normalizeCyclingHouse(house);
  const leaks: string[] = [];
  for (const sentence of splitSentences(text)) {
    if (scope === 'together' && TOGETHER_EXCLUSION.test(sentence)) continue;
    for (const ban of AMENITY_BANS[scope]) {
      if (ban.pattern.test(sentence) && !leaks.includes(ban.id)) leaks.push(ban.id);
    }
  }
  return leaks;
}

function tidy(text: string): string {
  return text.replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
}

/** Drop sentences that carry a phone, a price, a secret, a booking phrase, or a wrong-house amenity. */
export function scrubCyclingNote(value: unknown, house?: unknown): string {
  const scope = normalizeCyclingHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => {
    if (cyclingCopyIssues(sentence).length > 0) return false;
    if (cyclingAmenityLeaks(scope, sentence).length > 0) return false;
    return true;
  });
  return tidy(kept.join(' ')).slice(0, CYCLING_NOTE_LIMIT);
}

function allowedRouteIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return UTAH_CYCLING_CORRIDORS.map((item) => item.id).filter((id) => picked.has(id));
}

function resolveRiders(house: CyclingHouseScope, riders: unknown): number {
  if (riders === undefined || riders === null) return clampCyclingRiders(house, CYCLING_DEFAULT_RIDERS);
  return clampCyclingRiders(house, riders);
}

export function createCyclingDraft(input: CyclingDraftInput = {}): CyclingDraft {
  const house = normalizeCyclingHouse(input.house);
  const explicitSeason = normalizeCyclingSeason(input.season);
  const season = explicitSeason ?? (input.season === undefined ? monthToCyclingSeason(input.month) : CYCLING_SEASON_FALLBACK);
  return {
    v: CYCLING_STORAGE_VERSION,
    house,
    routeIds: allowedRouteIds(input.routeIds),
    riders: resolveRiders(house, input.riders),
    surface: normalizeCyclingSurface(input.surface),
    season,
    note: scrubCyclingNote(input.note, house),
  };
}

export function toggleCyclingRoute(draft: CyclingDraft, id: string): CyclingDraft {
  const allowed = UTAH_CYCLING_CORRIDORS.map((item) => item.id);
  if (!allowed.includes(id)) return draft;
  const selected = new Set(draft.routeIds);
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  return { ...draft, routeIds: allowed.filter((item) => selected.has(item)) };
}

function emptyDraft(house: CyclingHouseScope, month?: number | null): LoadedCyclingDraft {
  return { saved: false, draft: createCyclingDraft({ house, month }) };
}

export function loadCyclingPlan(
  storage: CyclingStorage | null | undefined,
  house: unknown,
  month?: number | null,
): LoadedCyclingDraft {
  const scope = normalizeCyclingHouse(house);
  const fallback = emptyDraft(scope, month);
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(cyclingStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > CYCLING_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== CYCLING_STORAGE_VERSION || record.house !== scope) return fallback;
    return {
      saved: true,
      draft: createCyclingDraft({
        house: scope,
        season: record.season,
        riders: record.riders,
        surface: record.surface,
        routeIds: record.routeIds,
        note: record.note,
        month,
      }),
    };
  } catch {
    return fallback;
  }
}

export function saveCyclingPlan(storage: CyclingStorage | null | undefined, draft: CyclingDraft): void {
  if (!storage) return;
  const clean = createCyclingDraft(draft);
  const payload = JSON.stringify(clean);
  if (payload.length > CYCLING_STORAGE_LIMIT) return;
  try {
    storage.setItem(cyclingStorageKey(clean.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetCyclingPlan(
  storage: CyclingStorage | null | undefined,
  house: unknown,
  month?: number | null,
): CyclingDraft {
  const scope = normalizeCyclingHouse(house);
  if (storage) {
    try {
      storage.removeItem(cyclingStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createCyclingDraft({ house: scope, month });
}

export function formatCyclingRideSheet(input: CyclingDraftInput = {}): string {
  const draft = createCyclingDraft(input);
  const kit = buildCyclingKit(draft.house, draft.riders, rideTypeForSurface(draft.surface));
  const season = CYCLING_SEASON_GUIDE[draft.season];
  const staging = CYCLING_STAGING[draft.house];
  const lines: string[] = [
    CYCLING_SHEET_TITLE,
    CYCLING_HOUSE_LABEL[draft.house],
    `Season: ${season.label} (${season.span})`,
    season.summary,
    `Riders: ${draft.riders}`,
    `Published beds: ${kit.sleepCap}`,
    '',
    `Ride kit (${kit.rideLabel})`,
    `Helmets: ${kit.helmets}`,
    `Hydration bottles: ${kit.bottles}`,
    `Spare tube and mini-pump kits: ${kit.tubePumpKits}`,
    `Front lights: ${kit.frontLights}`,
    `Rear lights: ${kit.rearLights}`,
    `Bike racks: ${kit.bikeRacks}`,
    `Shuttle cars: ${kit.shuttleCars}`,
    kit.bottleNote,
    kit.lightNote,
    kit.rackNote,
    '',
    'Routes',
  ];
  if (draft.routeIds.length === 0) {
    lines.push('No routes saved yet.');
  } else {
    for (const id of draft.routeIds) {
      const item = UTAH_CYCLING_CORRIDORS.find((corridorItem) => corridorItem.id === id);
      if (!item) continue;
      const posture = cyclingCorridorPosture(item, draft.season);
      lines.push(item.name, `Surface: ${item.surfaceLabel}`, item.summary, item.corridorNote);
      if (item.seasonalNote) lines.push(item.seasonalNote);
      lines.push(posture.label, `Map: ${item.mapUrl}`, '');
    }
  }
  lines.push('', staging.title, staging.intro, ...staging.cues, '', CYCLING_SAFETY_NOTICE, '', 'Group note', draft.note || 'None yet.');
  return lines.join('\n').trim();
}

export function cyclingPublishedText(): string {
  const postures = CYCLING_SEASONS.flatMap((season) =>
    UTAH_CYCLING_CORRIDORS.map((item) => cyclingCorridorPosture(item, season).label),
  );
  const staging = CYCLING_HOUSES.map((house) => cyclingStagingText(house));
  return [
    CYCLING_SAFETY_NOTICE,
    CYCLING_SHEET_TITLE,
    CYCLING_BOTTLE_NOTE,
    CYCLING_LIGHT_NOTE,
    CYCLING_RACK_NOTE,
    ...Object.values(CYCLING_HOUSE_LABEL),
    ...Object.values(CYCLING_SURFACE_LABEL),
    ...Object.values(CYCLING_RIDE_LABEL),
    ...CYCLING_SEASONS.flatMap((season) => {
      const guide = CYCLING_SEASON_GUIDE[season];
      return [guide.label, guide.span, guide.summary];
    }),
    ...UTAH_CYCLING_CORRIDORS.flatMap((item) => [
      item.name,
      item.surfaceLabel,
      item.summary,
      item.corridorNote,
      item.seasonalNote,
      item.query,
      item.mapUrl,
    ]),
    ...staging,
    ...postures,
  ].join('\n');
}
