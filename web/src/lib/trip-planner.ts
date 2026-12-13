/**
 * Personalized luxury trip brief.
 *
 * Every fit threshold is read from SLEEPS, SLEEPS_TOGETHER, and RIVER_UNIT_DETAIL.
 * The share string stores the party, not a frozen ranking, so a capacity change recomputes the fit.
 * Planning guide only: it does not hold dates or quote a rate.
 */

import { houseProfile } from './house-catalog';
import { housePageHref } from './house-page';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import {
  CURATED_TRACKS,
  buildItineraryIcs,
  generateUtahItinerary,
  type ItineraryDayPlan,
  type ItineraryTrackId,
} from './itinerary-studio';
import { denverToday, isRealDay } from './market/dates';
import type { HouseId } from './market/types';
import { computeMountainLight, type MountainLightWindow } from './mountain-alpenglow';
import { RIVER_UNIT_DETAIL, type RiverUnitId } from './river-units';
import {
  encodeRoomAssignments,
  roomsForPlanner,
  sampleFamilyAssignments,
  type PlannableRoom,
  type RoomAssignments,
} from './room-planner';

export type TripOccasion =
  | 'family-reunion'
  | 'ski-trip'
  | 'wedding-weekend'
  | 'executive-retreat'
  | 'summer-escape'
  | 'couples-getaway';

export type TripSeason = 'winter' | 'spring' | 'summer' | 'fall';

export type TripVibe =
  | 'riverfront'
  | 'hot-tub-sauna'
  | 'game-room'
  | 'sundance-ski'
  | 'aquatics-pool'
  | 'dual-kitchen'
  | 'quiet-retreat';

export type TripPlannerInput = {
  occasion: TripOccasion;
  adults: number;
  children: number;
  dogs: number;
  grandparents: boolean;
  season: TripSeason;
  checkIn?: string;
  checkOut?: string;
  vibes: TripVibe[];
};

export type TripStayKind = 'house' | 'river-wing' | 'compound';

export type TripMatch = {
  id: string;
  kind: TripStayKind;
  house: HouseId;
  houses: HouseId[];
  units: RiverUnitId[];
  label: string;
  capacity: number;
  score: number;
  reasons: string[];
  matchedVibes: TripVibe[];
  track: ItineraryTrackId;
  trackLabel: string;
  trackSummary: string;
  itinerary: ItineraryDayPlan[];
  rooms: PlannableRoom[];
  assignments: RoomAssignments;
  href: string;
  companionHref?: string;
  light: MountainLightWindow | null;
};

export type TripPlan = {
  input: TripPlannerInput;
  guests: number;
  matches: TripMatch[];
  top: TripMatch | null;
  runnerUp: TripMatch | null;
};

export const TRIP_OCCASIONS: readonly { id: TripOccasion; label: string; blurb: string }[] = [
  {
    id: 'family-reunion',
    label: 'Family reunion',
    blurb: 'A long table, cousins in the bunks, and room for the whole noise.',
  },
  {
    id: 'ski-trip',
    label: 'Ski trip',
    blurb: 'Sundance days, canyon air, and a sauna after the last run.',
  },
  {
    id: 'wedding-weekend',
    label: 'Wedding weekend',
    blurb: 'Rehearsal dinner, a downstairs game room, and venues a short drive away.',
  },
  {
    id: 'executive-retreat',
    label: 'Executive retreat',
    blurb: 'Morning work blocks, a canyon reset, and a dinner that still feels hosted.',
  },
  {
    id: 'summer-escape',
    label: 'Summer escape',
    blurb: 'Aquatics, the lake, and long light on the mountain.',
  },
  {
    id: 'couples-getaway',
    label: 'Couples getaway',
    blurb: 'A quiet suite, an unhurried morning, and the canyon or the valley.',
  },
];

export const TRIP_SEASONS: readonly { id: TripSeason; label: string; detail: string }[] = [
  { id: 'winter', label: 'Winter', detail: 'Ski light, early dark, sauna evenings.' },
  { id: 'spring', label: 'Spring', detail: 'River trail, waterfalls, and green canyon walls.' },
  { id: 'summer', label: 'Summer', detail: 'Long days, the pool, and Deer Creek.' },
  { id: 'fall', label: 'Fall', detail: 'Alpenglow, quieter trails, wedding weekends.' },
];

export const TRIP_VIBES: readonly { id: TripVibe; label: string; detail: string }[] = [
  { id: 'riverfront', label: 'Riverfront', detail: 'On the Provo River' },
  { id: 'hot-tub-sauna', label: 'Hot tub & sauna', detail: 'Evening soak' },
  { id: 'game-room', label: 'Game room', detail: 'After-dinner landing spot' },
  { id: 'sundance-ski', label: 'Sundance ski', detail: 'Canyon resort days' },
  { id: 'aquatics-pool', label: 'Aquatics & pool', detail: 'Slides, lake, summer water' },
  { id: 'dual-kitchen', label: 'Two kitchens', detail: 'Two families cooking' },
  { id: 'quiet-retreat', label: 'Quiet retreat', detail: 'Main-level calm' },
];

// input-ceilings: guest form limits, not house capacities
export const TRIP_INPUT_LIMITS = {
  adults: { min: 1, max: 36 },
  children: { min: 0, max: 20 },
  dogs: { min: 0, max: 2 },
};
// end-input-ceilings

/** A starting party for the empty form. Not a house size. */
const DEFAULT_ADULTS = 6;

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const UNIT_ORDER: readonly RiverUnitId[] = ['main-lodge', 'recreation-wing', 'garage-suite'];

const OCCASION_CODE: Record<TripOccasion, string> = {
  'family-reunion': 'fr',
  'ski-trip': 'sk',
  'wedding-weekend': 'wd',
  'executive-retreat': 'ex',
  'summer-escape': 'su',
  'couples-getaway': 'cg',
};

const SEASON_CODE: Record<TripSeason, string> = {
  winter: 'w',
  spring: 'p',
  summer: 'u',
  fall: 'f',
};

const VIBE_CODE: Record<TripVibe, string> = {
  riverfront: 'rf',
  'hot-tub-sauna': 'hs',
  'game-room': 'gr',
  'sundance-ski': 'ss',
  'aquatics-pool': 'aq',
  'dual-kitchen': 'dk',
  'quiet-retreat': 'qr',
};

/**
 * Rank weights. These are fit points, not guest caps.
 * Utilization is measured against the published sleep count for that stay.
 */
const SCORE = {
  fitScale: 48,
  fitPeak: 0.74,
  fitSpan: 0.62,
  packedUtil: 0.93,
  packedCut: 11,
  skiHouse: 28,
  skiWing: 11,
  skiElsewhere: 3,
  weddingRanch: 30,
  weddingHouse: 6,
  weddingWing: 5,
  reunionCompound: 24,
  reunionRanch: 11,
  reunionRiver: 9,
  reunionLindon: 7,
  reunionWing: 5,
  couplesWing: 21,
  couplesLindon: 16,
  couplesOther: 3,
  retreatLindon: 17,
  retreatRiver: 11,
  retreatWing: 13,
  retreatOther: 3,
  summerLindon: 16,
  summerRiver: 6,
  summerOther: 3,
  vibeStrong: 17,
  vibeWeak: 6,
  grandparent: 15,
  dogYard: 5,
  winterSkiHouse: 7,
  shoulderRiver: 3,
} as const;

const VIBE_RULES: Record<TripVibe, { strong: RegExp; weak: RegExp }> = {
  riverfront: { strong: /river frontage|on the provo river/i, weak: /provo river/i },
  'hot-tub-sauna': { strong: /sauna/i, weak: /hot tub/i },
  'game-room': { strong: /game room|game garage|arcade/i, weak: /recreation room|pool table/i },
  'sundance-ski': { strong: /sundance is a short drive|short drive up the canyon/i, weak: /sundance/i },
  'aquatics-pool': { strong: /aquatics center/i, weak: /flowrider|lazy river/i },
  'dual-kitchen': { strong: /two kitchens|second kitchen/i, weak: /kitchenette/i },
  'quiet-retreat': { strong: /the quiet one|quiet suite/i, weak: /private balcony|most private/i },
};

const VIBE_LINE: Record<TripVibe, string> = {
  riverfront: 'The Provo River is part of why this stay is on the list.',
  'hot-tub-sauna': 'Hot tub or sauna time is part of the evening plan.',
  'game-room': 'A game room or game garage gives the group a place to land after dinner.',
  'sundance-ski': 'Sundance and the canyon sit close to this stay.',
  'aquatics-pool': 'Summer water, the aquatics center or the lake, sits close to this stay.',
  'dual-kitchen': 'A second kitchen, or a kitchenette apart from the main one, lets the group cook without stacking up.',
  'quiet-retreat': 'Quieter rooms are prioritized for this group.',
};

type StayShape = {
  id: string;
  kind: TripStayKind;
  house: HouseId;
  houses: HouseId[];
  units: RiverUnitId[];
  capacity: number;
  label: string;
};

const OCCASION_FROM = invertMap(OCCASION_CODE);
const SEASON_FROM = invertMap(SEASON_CODE);
const VIBE_FROM = invertMap(VIBE_CODE);

function invertMap<T extends string>(map: Record<T, string>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const key of Object.keys(map) as T[]) out[map[key]] = key;
  return out;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const numeric = typeof value === 'number' ? value : Number.NaN;
  const resolved = Number.isInteger(numeric) ? numeric : fallback;
  return Math.min(max, Math.max(min, resolved));
}

function cleanDay(value: unknown): string | undefined {
  return typeof value === 'string' && isRealDay(value) ? value : undefined;
}

function isOccasion(value: unknown): value is TripOccasion {
  return typeof value === 'string' && value in OCCASION_CODE;
}

function isSeason(value: unknown): value is TripSeason {
  return typeof value === 'string' && value in SEASON_CODE;
}

function isVibe(value: unknown): value is TripVibe {
  return typeof value === 'string' && value in VIBE_CODE;
}

export function normalizeTripInput(raw: Partial<TripPlannerInput> = {}): TripPlannerInput {
  const occasion = isOccasion(raw.occasion) ? raw.occasion : 'family-reunion';
  const season = isSeason(raw.season) ? raw.season : 'summer';
  const adults = clampInt(raw.adults, TRIP_INPUT_LIMITS.adults.min, TRIP_INPUT_LIMITS.adults.max, DEFAULT_ADULTS);
  const children = clampInt(
    raw.children,
    TRIP_INPUT_LIMITS.children.min,
    TRIP_INPUT_LIMITS.children.max,
    TRIP_INPUT_LIMITS.children.min,
  );
  const dogs = clampInt(raw.dogs, TRIP_INPUT_LIMITS.dogs.min, TRIP_INPUT_LIMITS.dogs.max, TRIP_INPUT_LIMITS.dogs.min);
  const checkIn = cleanDay(raw.checkIn);
  let checkOut = cleanDay(raw.checkOut);
  if (checkIn && checkOut && checkOut <= checkIn) checkOut = undefined;
  return {
    occasion,
    adults,
    children,
    dogs,
    grandparents: Boolean(raw.grandparents),
    season,
    ...(checkIn ? { checkIn } : {}),
    ...(checkOut ? { checkOut } : {}),
    vibes: canonicalVibes(raw.vibes),
  };
}

function canonicalVibes(value: unknown): TripVibe[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<TripVibe>();
  const vibes: TripVibe[] = [];
  for (const item of value) {
    if (!isVibe(item) || seen.has(item)) continue;
    seen.add(item);
    vibes.push(item);
  }
  return vibes;
}

function orderedUnits() {
  const byId = new Map(RIVER_UNIT_DETAIL.map((unit) => [unit.id, unit]));
  const ordered = UNIT_ORDER.flatMap((id) => {
    const unit = byId.get(id);
    return unit ? [unit] : [];
  });
  const seen = new Set<RiverUnitId>(ordered.map((unit) => unit.id));
  return [...ordered, ...RIVER_UNIT_DETAIL.filter((unit) => !seen.has(unit.id))];
}

function sortUnits(units: readonly RiverUnitId[]): RiverUnitId[] {
  const rank = new Map(UNIT_ORDER.map((id, index) => [id, index]));
  return [...units].sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0) || a.localeCompare(b));
}

function wingLabel(units: readonly { name: string }[]): string {
  const names = units.map((unit) => unit.name.replace(/^River\s+/, ''));
  return `${HOUSE_LABEL.river} · ${names.join(' + ')}`;
}

function profileBlob(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
  ]
    .join(' ')
    .toLowerCase();
}

function wingBlob(units: readonly RiverUnitId[]): string {
  const parts = ['provo river', 'river frontage', 'on the provo river', 'vivian park', 'sundance', 'hot tub'];
  if (units.includes('main-lodge')) parts.push('quiet suite', 'primary king', 'main level', 'great room');
  if (units.includes('recreation-wing')) parts.push('second kitchen', 'two kitchens', 'recreation room');
  if (units.includes('garage-suite')) parts.push('game garage', 'heated game garage');
  return parts.join(' ').toLowerCase();
}

function stayBlob(stay: StayShape): string {
  if (stay.kind === 'compound') return `${profileBlob('river')}\n${profileBlob('ranch')}`;
  if (stay.kind === 'river-wing') return wingBlob(stay.units);
  return profileBlob(stay.house);
}

function vibeAffinity(blob: string, vibe: TripVibe): number {
  const rule = VIBE_RULES[vibe];
  if (rule.strong.test(blob)) return SCORE.vibeStrong;
  if (rule.weak.test(blob)) return SCORE.vibeWeak;
  return 0;
}

function fitScore(party: number, capacity: number): number {
  if (party > capacity || capacity <= 0) return -1;
  const utilization = party / capacity;
  const distance = Math.abs(utilization - SCORE.fitPeak);
  const shaped = SCORE.fitScale * (1 - distance / SCORE.fitSpan);
  let score = Math.max(0, Math.round(shaped));
  if (utilization > SCORE.packedUtil) score = Math.max(0, score - SCORE.packedCut);
  return score;
}

function occasionScore(occasion: TripOccasion, stay: StayShape): number {
  if (occasion === 'ski-trip') {
    if (stay.kind === 'house' && stay.house === 'river') return SCORE.skiHouse;
    if (stay.kind === 'river-wing' || stay.house === 'river') return SCORE.skiWing;
    return SCORE.skiElsewhere;
  }
  if (occasion === 'wedding-weekend') {
    if (stay.kind === 'house' && stay.house === 'ranch') return SCORE.weddingRanch;
    if (stay.kind === 'river-wing') return SCORE.weddingWing;
    return SCORE.weddingHouse;
  }
  if (occasion === 'family-reunion') {
    if (stay.kind === 'compound') return SCORE.reunionCompound;
    if (stay.house === 'ranch' && stay.kind === 'house') return SCORE.reunionRanch;
    if (stay.house === 'river' && stay.kind === 'house') return SCORE.reunionRiver;
    if (stay.house === 'lindon') return SCORE.reunionLindon;
    return SCORE.reunionWing;
  }
  if (occasion === 'couples-getaway') {
    if (stay.kind === 'river-wing' && stay.units.length === 1) return SCORE.couplesWing;
    if (stay.house === 'lindon') return SCORE.couplesLindon;
    return SCORE.couplesOther;
  }
  if (occasion === 'executive-retreat') {
    if (stay.kind === 'house' && stay.house === 'lindon') return SCORE.retreatLindon;
    if (stay.kind === 'house' && stay.house === 'river') return SCORE.retreatRiver;
    if (stay.kind === 'river-wing') return SCORE.retreatWing;
    return SCORE.retreatOther;
  }
  if (stay.kind === 'house' && stay.house === 'lindon') return SCORE.summerLindon;
  if (stay.house === 'river') return SCORE.summerRiver;
  return SCORE.summerOther;
}

function seasonScore(input: TripPlannerInput, stay: StayShape): number {
  if (
    input.season === 'winter' &&
    input.occasion === 'ski-trip' &&
    stay.kind === 'house' &&
    stay.house === 'river'
  ) {
    return SCORE.winterSkiHouse;
  }
  if (input.season === 'spring' || input.season === 'fall') {
    if (stay.house === 'river' && stay.kind !== 'compound') return SCORE.shoulderRiver;
  }
  return 0;
}

function isMainZone(room: PlannableRoom): boolean {
  const where = room.where.toLowerCase();
  const name = room.name.toLowerCase();
  return where.includes('main') || name.includes('primary');
}

function isKing(room: PlannableRoom): boolean {
  return `${room.name} ${room.beds}`.toLowerCase().includes('king');
}

function hasMainLevelKing(rooms: readonly PlannableRoom[]): boolean {
  return rooms.some((room) => isMainZone(room) && isKing(room));
}

function dogFriendly(blob: string): boolean {
  return /fenced yard|\byard\b/i.test(blob);
}

function occasionSentence(input: TripPlannerInput, stay: StayShape): string {
  if (input.occasion === 'ski-trip' && stay.kind === 'house' && stay.house === 'river') {
    return 'The ski trip wants the canyon lodge: Sundance is a short drive, and the evening belongs to the hot tub and barrel sauna.';
  }
  if (input.occasion === 'ski-trip' && stay.kind === 'river-wing') {
    return 'The canyon wing keeps a ski crew on the Provo River without opening every suite in the lodge.';
  }
  if (input.occasion === 'wedding-weekend' && stay.kind === 'house' && stay.house === 'ranch') {
    return 'The wedding weekend wants the Ranch House: the downstairs game room holds the group, and Walker Farms, Wadley Farms, and BYU are a short drive.';
  }
  if (input.occasion === 'family-reunion' && stay.kind === 'compound') {
    return 'A reunion this size is the two-house compound: one long table cannot cover it, and the two houses can.';
  }
  if (input.occasion === 'executive-retreat') {
    return 'The retreat track holds a morning work block, a canyon reset, and a hosted dinner.';
  }
  if (input.occasion === 'summer-escape') {
    return 'The summer escape leans on long light, the water, and an easy evening outside.';
  }
  if (input.occasion === 'couples-getaway') {
    return 'The couple stay stays small, with a quiet suite and an unhurried day.';
  }
  return 'The reunion track leaves room for a long table, scattered afternoons, and a game-room evening.';
}

function fitSentence(guests: number, stay: StayShape): string {
  const room = `published room for ${stay.capacity}`;
  if (stay.kind === 'compound') {
    return `This party of ${guests} is past what ${HOUSE_LABEL.river} holds alone. ${HOUSE_LABEL.river} and ${HOUSE_LABEL.ranch} together cover it (${room}).`;
  }
  if (stay.kind === 'river-wing') {
    return `This party of ${guests} fits ${stay.label} without opening the rest of the lodge (${room}).`;
  }
  return `This party of ${guests} fits ${stay.label} (${room}).`;
}

function trackFor(input: TripPlannerInput): ItineraryTrackId {
  if (input.occasion === 'executive-retreat') return 'work-retreat';
  if (input.occasion === 'ski-trip') return 'ski-sauna';
  if (input.occasion === 'wedding-weekend' || input.occasion === 'family-reunion') return 'reunion-celebration';
  if (input.occasion === 'summer-escape' || input.vibes.includes('aquatics-pool') || input.season === 'summer') {
    return 'summer-lake';
  }
  if (input.season === 'winter' || input.vibes.includes('sundance-ski')) return 'ski-sauna';
  if (input.vibes.includes('quiet-retreat')) return 'work-retreat';
  return 'river-trails';
}

function trackMeta(track: ItineraryTrackId) {
  return CURATED_TRACKS.find((item) => item.id === track) ?? CURATED_TRACKS[0]!;
}

function houseOption(house: HouseId, guests: number): StayShape | null {
  const capacity = SLEEPS[house];
  if (guests > capacity) return null;
  return {
    id: house,
    kind: 'house',
    house,
    houses: [house],
    units: [],
    capacity,
    label: HOUSE_LABEL[house],
  };
}

function wingOptions(guests: number): StayShape[] {
  const units = orderedUnits();
  const fullMask = (1 << units.length) - 1;
  const stays: StayShape[] = [];
  for (let mask = 1; mask < fullMask; mask += 1) {
    const picked = units.filter((_, index) => (mask & (1 << index)) !== 0);
    const capacity = picked.reduce((sum, unit) => sum + unit.sleeps, 0);
    if (capacity < guests || capacity >= SLEEPS.river) continue;
    const ids = sortUnits(picked.map((unit) => unit.id));
    const ordered = ids.flatMap((id) => {
      const unit = picked.find((item) => item.id === id);
      return unit ? [unit] : [];
    });
    stays.push({
      id: `wing:${ids.join('+')}`,
      kind: 'river-wing',
      house: 'river',
      houses: ['river'],
      units: ids,
      capacity,
      label: wingLabel(ordered),
    });
  }
  return stays;
}

function compoundOption(guests: number): StayShape | null {
  if (guests <= SLEEPS.river || guests > SLEEPS_TOGETHER) return null;
  return {
    id: 'compound',
    kind: 'compound',
    house: 'river',
    houses: ['river', 'ranch'],
    units: [],
    capacity: SLEEPS_TOGETHER,
    label: `${HOUSE_LABEL.river} & ${HOUSE_LABEL.ranch}`,
  };
}

function candidateStays(guests: number): StayShape[] {
  const stays: StayShape[] = [];
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseOption(house, guests);
    if (stay) stays.push(stay);
  }
  stays.push(...wingOptions(guests));
  const compound = compoundOption(guests);
  if (compound) stays.push(compound);
  return stays;
}

function arrangeRooms(rooms: readonly PlannableRoom[], grandparents: boolean): PlannableRoom[] {
  if (!grandparents) return [...rooms];
  const weight = (room: PlannableRoom) => {
    const text = `${room.name} ${room.beds} ${room.note ?? ''}`.toLowerCase();
    let score = 0;
    if (isKing(room) && isMainZone(room)) score += 5;
    else if (isKing(room)) score += 3;
    if (isMainZone(room) && (text.includes('quiet') || text.includes('primary') || text.includes('private'))) score += 2;
    if (text.includes('bunk') || text.includes('twin') || text.includes('loft')) score -= 2;
    return score;
  };
  return [...rooms].sort((a, b) => weight(b) - weight(a) || a.name.localeCompare(b.name));
}

function roomsForStay(stay: StayShape, grandparents: boolean): PlannableRoom[] {
  if (stay.kind === 'compound') {
    return arrangeRooms([...roomsForPlanner('river'), ...roomsForPlanner('ranch')], grandparents);
  }
  if (stay.kind === 'river-wing') return arrangeRooms(roomsForPlanner('river', stay.units), grandparents);
  return arrangeRooms(roomsForPlanner(stay.house), grandparents);
}

function withQuery(href: string, key: string, value: string): string {
  const url = new URL(href, 'http://localhost');
  url.searchParams.set(key, value);
  return `${url.pathname}${url.search}`;
}

function hrefFor(
  house: HouseId,
  input: TripPlannerInput,
  guests: number,
  rooms: readonly PlannableRoom[],
  assignments: RoomAssignments,
): string {
  const base = housePageHref(
    house,
    input.checkIn ?? '',
    input.checkOut ?? '',
    String(guests),
    input.children > 0 ? String(input.children) : '',
  );
  const encoded = encodeRoomAssignments(rooms, assignments);
  return encoded ? withQuery(base, 'rooms', encoded) : base;
}

function arrivalLine(houses: readonly HouseId[]): string {
  return houses
    .map((house) => {
      const stay = houseStay(house);
      return `${HOUSE_LABEL[house]} arrival ${stay.checkIn}, departure ${stay.checkOut}`;
    })
    .join('. ');
}

function buildMatch(input: TripPlannerInput, guests: number, stay: StayShape): TripMatch {
  const rooms = roomsForStay(stay, input.grandparents);
  const assignments = sampleFamilyAssignments(rooms);
  const blob = stayBlob(stay);
  const matchedVibes = input.vibes.filter((vibe) => vibeAffinity(blob, vibe) > 0);
  const fit = fitScore(guests, stay.capacity);
  let score = fit;
  if (fit >= 0) {
    score += occasionScore(input.occasion, stay);
    score += seasonScore(input, stay);
    if (input.grandparents && hasMainLevelKing(rooms)) score += SCORE.grandparent;
    if (input.dogs > 0 && dogFriendly(blob)) score += SCORE.dogYard;
    for (const vibe of input.vibes) score += vibeAffinity(blob, vibe);
  }

  const reasons = [fitSentence(guests, stay), occasionSentence(input, stay)];
  if (input.grandparents) {
    reasons.push(
      hasMainLevelKing(rooms)
        ? 'Grandparents lead the chart on a main-level king suite, with quieter rooms ahead of bunks.'
        : 'Grandparents are in the starter chart. Move them on the house page if you want a different king.',
    );
  }
  for (const vibe of matchedVibes) reasons.push(VIBE_LINE[vibe]);
  if (input.dogs > 0) {
    reasons.push(
      `${input.dogs} dog${input.dogs === 1 ? '' : 's'} noted for the host. This brief does not set a pet rule.`,
    );
  }

  const track = trackFor(input);
  const meta = trackMeta(track);
  const primaryRooms = stay.kind === 'compound' ? rooms.filter((room) => room.unitId) : rooms;
  const ranchRooms = stay.kind === 'compound' ? rooms.filter((room) => !room.unitId) : [];
  const href = hrefFor(stay.house, input, guests, stay.kind === 'compound' ? primaryRooms : rooms, assignments);
  const companionHref =
    ranchRooms.length > 0 ? hrefFor('ranch', input, guests, ranchRooms, assignments) : undefined;
  const light = computeMountainLight(input.checkIn ?? denverToday(), stay.house);

  return {
    id: stay.id,
    kind: stay.kind,
    house: stay.house,
    houses: stay.houses,
    units: stay.units,
    label: stay.label,
    capacity: stay.capacity,
    score,
    reasons,
    matchedVibes,
    track,
    trackLabel: meta.label,
    trackSummary: meta.summary,
    itinerary: generateUtahItinerary({
      house: stay.house,
      track,
      days: 3,
      startDate: input.checkIn,
    }),
    rooms,
    assignments,
    href,
    ...(companionHref ? { companionHref } : {}),
    light,
  };
}

export function recommendTripPlan(raw: Partial<TripPlannerInput>): TripPlan {
  const input = normalizeTripInput(raw);
  const guests = input.adults + input.children;
  const matches = candidateStays(guests)
    .map((stay) => buildMatch(input, guests, stay))
    .filter((match) => match.score >= 0 && match.capacity >= guests)
    .sort((a, b) => b.score - a.score || a.capacity - b.capacity || a.id.localeCompare(b.id));
  return {
    input,
    guests,
    matches,
    top: matches[0] ?? null,
    runnerUp: matches[1] ?? null,
  };
}

const BRIEF_FIELDS = [
  'version',
  'occasion',
  'adults',
  'children',
  'dogs',
  'grandparents',
  'season',
  'checkIn',
  'checkOut',
  'vibes',
] as const;

function briefField(fields: readonly string[], name: (typeof BRIEF_FIELDS)[number]): string {
  return fields[BRIEF_FIELDS.indexOf(name)] ?? '';
}

function readCount(raw: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(raw)) return null;
  if (raw.length > 1 && raw.startsWith('0')) return null;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) return null;
  return value;
}

function readVibes(raw: string): TripVibe[] | null {
  if (!raw) return [];
  const vibes: TripVibe[] = [];
  const seen = new Set<TripVibe>();
  for (const token of raw.split('.')) {
    if (!token) return null;
    const vibe = VIBE_FROM[token];
    if (!vibe || seen.has(vibe)) return null;
    seen.add(vibe);
    vibes.push(vibe);
  }
  return vibes;
}

function unwrapBrief(raw: string): string {
  let text = raw.trim();
  if (!text) return '';
  try {
    text = decodeURIComponent(text);
  } catch {
    // A broken percent sequence stays as typed.
  }
  text = text.replace(/^#/, '');
  const hashTrip = text.match(/(?:^|[?&#])trip=([^&#]*)/);
  if (hashTrip?.[1]) {
    try {
      return decodeURIComponent(hashTrip[1]);
    } catch {
      return hashTrip[1];
    }
  }
  return text;
}

/** Compact party string for a family-chat link. Ranking is recomputed on open. */
export function encodeTripBrief(input: TripPlannerInput): string {
  const normalized = normalizeTripInput(input);
  return [
    '1',
    OCCASION_CODE[normalized.occasion],
    String(normalized.adults),
    String(normalized.children),
    String(normalized.dogs),
    normalized.grandparents ? '1' : '0',
    SEASON_CODE[normalized.season],
    normalized.checkIn ?? '',
    normalized.checkOut ?? '',
    normalized.vibes.map((vibe) => VIBE_CODE[vibe]).join('.'),
  ].join('|');
}

export function tripShareHash(input: TripPlannerInput): string {
  return `#trip=${encodeTripBrief(input)}`;
}

export function decodeTripBrief(raw: string | null | undefined): TripPlannerInput | null {
  if (!raw) return null;
  const fields = unwrapBrief(raw).split('|');
  if (fields.length !== BRIEF_FIELDS.length || briefField(fields, 'version') !== '1') return null;
  const occasion = OCCASION_FROM[briefField(fields, 'occasion')];
  const season = SEASON_FROM[briefField(fields, 'season')];
  if (!occasion || !season) return null;
  const adults = readCount(briefField(fields, 'adults'), TRIP_INPUT_LIMITS.adults.min, TRIP_INPUT_LIMITS.adults.max);
  const children = readCount(briefField(fields, 'children'), TRIP_INPUT_LIMITS.children.min, TRIP_INPUT_LIMITS.children.max);
  const dogs = readCount(briefField(fields, 'dogs'), TRIP_INPUT_LIMITS.dogs.min, TRIP_INPUT_LIMITS.dogs.max);
  const grandparentsRaw = briefField(fields, 'grandparents');
  if (adults === null || children === null || dogs === null) return null;
  if (grandparentsRaw !== '0' && grandparentsRaw !== '1') return null;
  const checkInRaw = briefField(fields, 'checkIn');
  const checkOutRaw = briefField(fields, 'checkOut');
  const checkIn = checkInRaw ? cleanDay(checkInRaw) : undefined;
  const checkOut = checkOutRaw ? cleanDay(checkOutRaw) : undefined;
  if (checkInRaw && !checkIn) return null;
  if (checkOutRaw && !checkOut) return null;
  if (checkIn && checkOut && checkOut <= checkIn) return null;
  const vibes = readVibes(briefField(fields, 'vibes'));
  if (!vibes) return null;
  return {
    occasion,
    adults,
    children,
    dogs,
    grandparents: grandparentsRaw === '1',
    season,
    ...(checkIn ? { checkIn } : {}),
    ...(checkOut ? { checkOut } : {}),
    vibes,
  };
}

function pushRooms(lines: string[], rooms: readonly PlannableRoom[], assignments: RoomAssignments) {
  for (const room of rooms) {
    const who = assignments[room.id] ?? 'Open';
    lines.push(`- ${room.name} (${room.where}) — ${who} — ${room.beds}`);
  }
}

function labelFor(id: TripOccasion | TripSeason | TripVibe, list: readonly { id: string; label: string }[]): string {
  return list.find((item) => item.id === id)?.label ?? id;
}

/** Plain-text brief for the family group chat, a note, or a printout. */
export function formatTripBriefText(plan: TripPlan, shareUrl = ''): string {
  const { input } = plan;
  const lines: string[] = [
    'Utah Mountain Luxury — Family Trip Brief',
    'A planning guide for the group chat. It does not hold dates or quote a rate.',
    '',
    `Occasion: ${labelFor(input.occasion, TRIP_OCCASIONS)}`,
    `Season: ${labelFor(input.season, TRIP_SEASONS)}`,
    `Party: ${input.adults} adults, ${input.children} children, ${input.dogs} dog${input.dogs === 1 ? '' : 's'} (${plan.guests} overnight)`,
    `Grandparents: ${input.grandparents ? 'Yes, prioritize main-level kings and quiet rooms' : 'No'}`,
    `Dates: ${
      input.checkIn && input.checkOut
        ? `${input.checkIn} → ${input.checkOut}`
        : input.checkIn
          ? `Starting ${input.checkIn}, checkout still open`
          : 'Dates still open'
    }`,
    `Vibes: ${input.vibes.length ? input.vibes.map((vibe) => labelFor(vibe, TRIP_VIBES)).join(', ') : 'None chosen'}`,
    '',
  ];

  const top = plan.top;
  if (!top) {
    lines.push(
      `${HOUSE_LABEL.river} and ${HOUSE_LABEL.ranch} together are the largest stay we plan here, and this party is past that.`,
      'Lower the overnight count, or split the reunion across two weekends.',
    );
    if (shareUrl) lines.push('', `Shareable link: ${shareUrl}`);
    return lines.join('\n').trim();
  }

  lines.push(`Top match: ${top.label}`, `Track: ${top.trackLabel}`, top.trackSummary, 'Why:');
  for (const reason of top.reasons) lines.push(`- ${reason}`);
  lines.push('', `Arrival: ${arrivalLine(top.houses)}.`, '', 'Sleeping chart', 'Starter names only. Rename every room on the house page; the link carries these names.');
  pushRooms(lines, top.rooms, top.assignments);

  if (plan.runnerUp) {
    lines.push('', `Runner-up: ${plan.runnerUp.label}`, `- ${plan.runnerUp.reasons[0] ?? ''}`);
  }

  lines.push('', '3-day itinerary');
  for (const day of top.itinerary) {
    lines.push(`Day ${day.dayNumber} (${day.dateLabel}): ${day.headline}`);
    if (day.alpenglowSummary) lines.push(`  Light: ${day.alpenglowSummary}`);
    for (const stop of day.stops) {
      lines.push(`  • ${stop.slot} (${stop.timeHint}) — ${stop.title}: ${stop.detail}`);
    }
  }

  if (top.light) {
    lines.push(
      '',
      `Mountain light at ${top.light.date}`,
      top.light.alpenglowLine,
      `Moon: ${top.light.moon.name} (${top.light.moon.illuminationPct}% illuminated). ${top.light.moon.stargazingNote}.`,
    );
  }

  lines.push('', `House page: ${top.href}`);
  if (top.companionHref) lines.push(`Companion house: ${top.companionHref}`);
  if (shareUrl) lines.push(`Shareable link: ${shareUrl}`);
  lines.push('', 'Nothing is held. Ask the host when you are ready to request these dates.');
  return lines.join('\n').trim();
}

export function buildTripIcs(plan: TripPlan): string | null {
  if (!plan.top) return null;
  return buildItineraryIcs(plan.top.label, plan.top.trackLabel, plan.top.itinerary);
}
