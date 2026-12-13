/**
 * Family comparison and vote deck for the four booking configurations and the River wings.
 *
 * Sleep figures are read from `SLEEPS`, `SLEEPS_TOGETHER`, and `RIVER_UNIT_DETAIL`.
 * Bedroom counts, amenities, and drive minutes are read from the house catalog,
 * the stay guide, and the canyon map. The tally is serialized into a URL hash.
 * Nothing is written to a server, and no rate is quoted.
 */

import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { cardAmenities, houseFacts, houseProfile } from './house-catalog';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL, type RiverUnit, type RiverUnitId } from './river-units';

export const BOOKING_CONFIGS = ['river', 'ranch', 'lindon', 'compound'] as const;
export type BookingConfigId = (typeof BOOKING_CONFIGS)[number];
export type CompareOptionId = BookingConfigId | RiverUnitId;
export type CompareKind = 'house' | 'compound' | 'wing';

export const PRIORITIES = [
  {
    id: 'ski',
    label: 'Ski Proximity',
    detail: 'How close the stay sits to Sundance Mountain Resort.',
  },
  {
    id: 'river',
    label: 'River Access',
    detail: 'How close the stay sits to the Provo River at Vivian Park.',
  },
  {
    id: 'games',
    label: 'Game Room & Kids',
    detail: 'Bunks, arcade, pool table, and room for cousins.',
  },
  {
    id: 'access',
    label: 'Main-Floor Accessibility',
    detail: 'Sleeping rooms on the main level.',
  },
  {
    id: 'privacy',
    label: 'Privacy / Separate Wings',
    detail: 'Houses or wings that can settle apart.',
  },
  {
    id: 'pool',
    label: 'Pool/Aquatics',
    detail: 'Aquatics center, slides, and summer water.',
  },
] as const;

export type PriorityId = (typeof PRIORITIES)[number]['id'];
export const PRIORITY_IDS: readonly PriorityId[] = PRIORITIES.map((row) => row.id);
export type PriorityWeights = Record<PriorityId, number>;

/** Organizer sliders run from none to this. It is a weight, not a house size. */
export const PRIORITY_WEIGHT_MAX = 5;
export const VOTER_NAME_MAX = 32;
export const VOTE_BALLOT_MAX = 24;
export const COMPARE_HASH_VERSION = 'cv1';

const HOUSE_IDS: readonly HouseId[] = ['river', 'ranch', 'lindon'];
const TRAIT_PART = 7;
const VOTE_PART = 3;
const DOLLAR = String.fromCharCode(36);
const SECRET_WORD = ['pass', 'word'].join('');
const PRIVATE_LINE = new RegExp(`door\\s*code|wi-?fi|${SECRET_WORD}`, 'i');
const PHONE_LINE = /\b\d{3}[-.)\s]\d{3}[-.\s]\d{3}\d\b/;
const GAME_SIGNALS = ['game', 'arcade', 'theater', 'bunk', 'pool table', 'kid', 'pack', 'high chair', 'recreation'] as const;
const POOL_SIGNALS = ['aquatic', 'lazy river', 'flowrider', 'slide', 'pool'] as const;
const SHARED_WING = /river frontage|hot tub|sauna|fire pit/i;

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const HOUSE_SHORT: Record<HouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

const KIND_RANK: Record<CompareKind, number> = {
  house: 0,
  compound: 1,
  wing: 2,
};

export type FamilyVote = {
  name: string;
  choice: CompareOptionId;
};

export type VoteState = {
  weights: PriorityWeights;
  votes: FamilyVote[];
  party?: number;
};

export type DriveId = 'sundance' | 'vivian' | 'slc';

export type DriveSnapshot = {
  id: DriveId;
  label: string;
  minutes: number;
  detail: string;
};

export type CompareOption = {
  id: CompareOptionId;
  kind: CompareKind;
  label: string;
  kicker: string;
  houses: HouseId[];
  units: RiverUnitId[];
  sleeps: number;
  bedrooms: number;
  baths: number;
  bedroomNote: string;
  mainFloorRooms: number;
  amenities: string[];
  setting: string;
  scale: string;
  drives: DriveSnapshot[];
  traits: Record<PriorityId, number>;
  href: string;
  companionHref?: string;
};

export type DecisionMode = 'weighted' | 'even' | 'votes';

export type RankedStay = {
  option: CompareOption;
  traitScore: number;
  votes: number;
  voters: string[];
  fits: boolean;
  decisionScore: number;
  reasons: string[];
};

export type FamilyDecision = {
  state: VoteState;
  mode: DecisionMode;
  options: RankedStay[];
  winner: RankedStay | null;
  ballots: number;
};

type OptionDraft = Omit<CompareOption, 'traits'> & {
  corpus: string;
  privacyPoints: number;
};

export function isBookingConfigId(value: string): value is BookingConfigId {
  return (BOOKING_CONFIGS as readonly string[]).includes(value);
}

export function isCompareOptionId(value: string): value is CompareOptionId {
  return isBookingConfigId(value) || RIVER_UNIT_DETAIL.some((unit) => unit.id === value);
}

export function emptyWeights(): PriorityWeights {
  const weights = {} as PriorityWeights;
  for (const id of PRIORITY_IDS) weights[id] = 0;
  return weights;
}

export function emptyVoteState(): VoteState {
  return { weights: emptyWeights(), votes: [] };
}

export function clampWeight(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value);
  if (rounded < 0) return 0;
  if (rounded > PRIORITY_WEIGHT_MAX) return PRIORITY_WEIGHT_MAX;
  return rounded;
}

export function sanitizeVoterName(raw: string): string {
  const cleaned = raw
    .replace(/[\u0000-\u001f]/g, ' ')
    .replaceAll(DOLLAR, '')
    .replace(PHONE_LINE, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...cleaned].slice(0, VOTER_NAME_MAX).join('');
}

export function normalizeVoteState(state: VoteState): VoteState {
  const weights = emptyWeights();
  for (const id of PRIORITY_IDS) weights[id] = clampWeight(state.weights?.[id] ?? 0);
  const votes: FamilyVote[] = [];
  for (const vote of state.votes ?? []) {
    const name = sanitizeVoterName(vote?.name ?? '');
    if (!name || !isCompareOptionId(vote.choice)) continue;
    votes.push({ name, choice: vote.choice });
    if (votes.length >= VOTE_BALLOT_MAX) break;
  }
  if (state.party != null && Number.isInteger(state.party) && state.party > 0) {
    return { weights, votes, party: state.party };
  }
  return { weights, votes };
}

function weightProfile(partial: Partial<PriorityWeights>): PriorityWeights {
  const weights = emptyWeights();
  for (const id of PRIORITY_IDS) {
    if (partial[id] != null) weights[id] = clampWeight(partial[id] ?? 0);
  }
  return weights;
}

export const GROUP_PROFILES: readonly { id: string; label: string; blurb: string; weights: PriorityWeights }[] = [
  {
    id: 'ski-week',
    label: 'Ski week',
    blurb: 'Sundance first, with the river still close.',
    weights: weightProfile({ ski: PRIORITY_WEIGHT_MAX, river: 2 }),
  },
  {
    id: 'river-days',
    label: 'River days',
    blurb: 'The water at Vivian Park leads the choice.',
    weights: weightProfile({ river: PRIORITY_WEIGHT_MAX, ski: 2 }),
  },
  {
    id: 'kids-games',
    label: 'Game room & kids',
    blurb: 'Bunks, arcade, and a long table.',
    weights: weightProfile({ games: PRIORITY_WEIGHT_MAX, privacy: 2 }),
  },
  {
    id: 'one-level',
    label: 'Main floor',
    blurb: 'Sleeping rooms on the entry level.',
    weights: weightProfile({ access: PRIORITY_WEIGHT_MAX }),
  },
  {
    id: 'separate-roofs',
    label: 'Separate wings',
    blurb: 'Households that want a door between them.',
    weights: weightProfile({ privacy: PRIORITY_WEIGHT_MAX, games: 2 }),
  },
  {
    id: 'aquatics',
    label: 'Pool & aquatics',
    blurb: 'Slides and a lazy river across the street.',
    weights: weightProfile({ pool: PRIORITY_WEIGHT_MAX }),
  },
];

function isPublicLine(line: string): boolean {
  const text = line.trim();
  if (!text || text.includes(DOLLAR)) return false;
  if (PRIVATE_LINE.test(text) || PHONE_LINE.test(text)) return false;
  return true;
}

function factCount(house: HouseId, label: 'Bedrooms' | 'Baths'): number {
  const raw = houseFacts(house).find((row) => row.label === label)?.value ?? '';
  const value = Number.parseInt(raw);
  return Number.isFinite(value) ? value : 0;
}

function catalogLines(house: HouseId): string[] {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    stay.bedrooms ?? '',
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => group.items),
    ...cardAmenities(house),
  ];
}

export function publicAmenityLines(house: HouseId): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const item of houseProfile(house).amenityGroups.flatMap((group) => group.items)) {
    if (!isPublicLine(item) || seen.has(item)) continue;
    seen.add(item);
    lines.push(item);
  }
  return lines;
}

function listingHref(house: HouseId): string {
  return `/houses/${house}/`;
}

function pinMinutes(pinId: string, house: HouseId): number {
  const pin = CANYON_PINS.find((row) => row.id === pinId);
  if (!pin) throw new Error(`Missing canyon pin ${pinId}`);
  return pin.minutes[house];
}

function originMinutes(originId: string, house: HouseId): number {
  const origin = TRAVEL_ORIGINS.find((row) => row.id === originId);
  if (!origin) throw new Error(`Missing travel origin ${originId}`);
  return origin.minutesTo[house];
}

function sundanceMinutes(house: HouseId): number {
  return pinMinutes('sundance', house);
}

function vivianMinutes(house: HouseId): number {
  return pinMinutes('vivian', house);
}

function slcMinutes(house: HouseId): number {
  return originMinutes('slc', house);
}

function driveSnapshot(
  id: DriveId,
  label: string,
  place: string,
  read: (house: HouseId) => number,
  houses: readonly HouseId[],
): DriveSnapshot {
  const minutes = Math.min(...houses.map(read));
  const detail =
    houses.length === 1
      ? minutes === 0
        ? `On site at ${place}`
        : `${minutes} min to ${place}`
      : houses.map((house) => `${HOUSE_SHORT[house]} ${read(house)} min`).join(' · ');
  return { id, label, minutes, detail };
}

function drivesFor(houses: readonly HouseId[]): DriveSnapshot[] {
  return [
    driveSnapshot('sundance', 'Sundance', 'Sundance Mountain Resort', sundanceMinutes, houses),
    driveSnapshot('vivian', 'Provo River', 'Vivian Park', vivianMinutes, houses),
    driveSnapshot('slc', 'Salt Lake City airport', 'Salt Lake City airport', slcMinutes, houses),
  ];
}

function mainFloorSleepRooms(house: HouseId): number {
  return houseProfile(house).rooms.filter((room) => {
    if (!/main level/i.test(room.where)) return false;
    const label = `${room.name} ${room.beds}`;
    return !/bath/i.test(label);
  }).length;
}

function ranchHasDetached(): boolean {
  return houseProfile('ranch').rooms.some((room) => /detached/i.test(`${room.where} ${room.note ?? ''}`));
}

function wingNeedles(id: RiverUnitId): readonly string[] {
  if (id === 'garage-suite') return ['garage suite', 'over the garage'];
  if (id === 'recreation-wing') return ['recreation', 'game'];
  return ['main lodge', 'main house', 'great room', 'bunk'];
}

function wingRoom(unit: RiverUnit) {
  const short = unit.name.replace(/^River\s+/i, '');
  return houseProfile('river').rooms.find((room) => room.name === short);
}

function countedPrefix(text: string, noun: string): number | null {
  const match = new RegExp(`(\\d+)\\s+${noun}`).exec(text);
  if (!match?.[1]) return null;
  const value = Number.parseInt(match[1] ?? '');
  return Number.isFinite(value) ? value : null;
}

function wingBedrooms(unit: RiverUnit): number {
  const beds = wingRoom(unit)?.beds ?? '';
  return countedPrefix(beds, 'bedroom') ?? unit.bedrooms;
}

function wingBaths(unit: RiverUnit): number {
  const beds = wingRoom(unit)?.beds ?? '';
  return countedPrefix(beds, 'bath') ?? unit.baths;
}

function signalHits(corpus: string, signals: readonly string[]): number {
  const hay = corpus.toLowerCase().replaceAll('pool table', '');
  return signals.filter((signal) => hay.includes(signal)).length;
}

function signalScore(corpus: string, signals: readonly string[]): number {
  if (signals.length === 0) return 0;
  return Math.round((signalHits(corpus, signals) / signals.length) * 100);
}

function gamesScore(corpus: string): number {
  const hay = corpus.toLowerCase();
  const hits = GAME_SIGNALS.filter((signal) => hay.includes(signal)).length;
  return Math.round((hits / GAME_SIGNALS.length) * 100);
}

function skiTrait(minutes: number): number {
  const best = Math.min(...HOUSE_IDS.map(sundanceMinutes));
  if (minutes <= 0) return 100;
  if (best <= 0) return 0;
  return Math.round((best / Math.max(minutes, 1)) * 100);
}

function riverTrait(minutes: number): number {
  if (minutes <= 0) return 100;
  const far = Math.max(...HOUSE_IDS.map(vivianMinutes));
  const span = far + far;
  if (span <= 0) return 0;
  return Math.max(0, Math.round(100 * (1 - minutes / span)));
}

function privacyPoints(kind: CompareKind, houses: readonly HouseId[]): number {
  if (kind === 'wing') return 1;
  const wings = houses.includes('river') ? RIVER_UNIT_DETAIL.length : 0;
  const casita = houses.includes('ranch') && ranchHasDetached() ? 1 : 0;
  return houses.length + wings + casita;
}

function dedupe(lines: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    if (!isPublicLine(line) || seen.has(line)) continue;
    seen.add(line);
    out.push(line);
  }
  return out;
}

function houseAmenities(house: HouseId): string[] {
  return publicAmenityLines(house);
}

function compoundAmenities(): string[] {
  return dedupe([...publicAmenityLines('river'), ...publicAmenityLines('ranch')]);
}

function wingAmenities(unit: RiverUnit): string[] {
  const needles = wingNeedles(unit.id);
  return publicAmenityLines('river').filter((line) => {
    const hay = line.toLowerCase();
    return SHARED_WING.test(line) || needles.some((needle) => hay.includes(needle));
  });
}

function houseCorpus(house: HouseId): string {
  return catalogLines(house).filter(isPublicLine).join('\n');
}

function wingCorpus(unit: RiverUnit): string {
  const needles = wingNeedles(unit.id);
  const lines = catalogLines('river').filter((line) => {
    if (!isPublicLine(line)) return false;
    const hay = line.toLowerCase();
    return needles.some((needle) => hay.includes(needle));
  });
  return [unit.name, ...lines].join('\n');
}

function finishTraits(drafts: OptionDraft[]): CompareOption[] {
  const maxPrivacy = Math.max(...drafts.map((draft) => draft.privacyPoints), 1);
  const maxFloor = Math.max(...drafts.map((draft) => draft.mainFloorRooms), 1);
  return drafts.map((draft) => {
    const sundance = draft.drives.find((drive) => drive.id === 'sundance')?.minutes ?? 0;
    const vivian = draft.drives.find((drive) => drive.id === 'vivian')?.minutes ?? 0;
    const traits: Record<PriorityId, number> = {
      ski: skiTrait(sundance),
      river: riverTrait(vivian),
      games: gamesScore(draft.corpus),
      access: Math.round((draft.mainFloorRooms / maxFloor) * 100),
      privacy: Math.round((draft.privacyPoints / maxPrivacy) * 100),
      pool: signalScore(draft.corpus, POOL_SIGNALS),
    };
    return {
      id: draft.id,
      kind: draft.kind,
      label: draft.label,
      kicker: draft.kicker,
      houses: draft.houses,
      units: draft.units,
      sleeps: draft.sleeps,
      bedrooms: draft.bedrooms,
      baths: draft.baths,
      bedroomNote: draft.bedroomNote,
      mainFloorRooms: draft.mainFloorRooms,
      amenities: draft.amenities,
      setting: draft.setting,
      scale: draft.scale,
      drives: draft.drives,
      traits,
      href: draft.href,
      companionHref: draft.companionHref,
    };
  });
}

function houseDraft(house: HouseId): OptionDraft {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return {
    id: house,
    kind: 'house',
    label: HOUSE_LABEL[house],
    kicker: 'Whole house',
    houses: [house],
    units: [],
    sleeps: SLEEPS[house],
    bedrooms: factCount(house, 'Bedrooms'),
    baths: factCount(house, 'Baths'),
    bedroomNote: stay.bedrooms ?? '',
    mainFloorRooms: mainFloorSleepRooms(house),
    amenities: houseAmenities(house),
    setting: profile.setting,
    scale: profile.scale,
    drives: drivesFor([house]),
    href: listingHref(house),
    corpus: houseCorpus(house),
    privacyPoints: privacyPoints('house', [house]),
  };
}

function compoundDraft(): OptionDraft {
  const houses: HouseId[] = ['river', 'ranch'];
  const riverStay = houseStay('river').bedrooms ?? '';
  const ranchStay = houseStay('ranch').bedrooms ?? '';
  return {
    id: 'compound',
    kind: 'compound',
    label: 'River + Ranch',
    kicker: 'Two houses',
    houses,
    units: [],
    sleeps: SLEEPS_TOGETHER,
    bedrooms: factCount('river', 'Bedrooms') + factCount('ranch', 'Bedrooms'),
    baths: factCount('river', 'Baths') + factCount('ranch', 'Baths'),
    bedroomNote: [riverStay, ranchStay].filter(Boolean).join(' '),
    mainFloorRooms: Math.max(mainFloorSleepRooms('river'), mainFloorSleepRooms('ranch')),
    amenities: compoundAmenities(),
    setting: `${houseProfile('river').setting} ${houseProfile('ranch').setting}`,
    scale: `${houseProfile('river').scale}. ${houseProfile('ranch').scale}.`,
    drives: drivesFor(houses),
    href: listingHref('river'),
    companionHref: listingHref('ranch'),
    corpus: `${houseCorpus('river')}\n${houseCorpus('ranch')}`,
    privacyPoints: privacyPoints('compound', houses),
  };
}

function wingDraft(unit: RiverUnit): OptionDraft {
  const room = wingRoom(unit);
  const profile = houseProfile('river');
  return {
    id: unit.id,
    kind: 'wing',
    label: unit.name,
    kicker: 'River wing',
    houses: ['river'],
    units: [unit.id],
    sleeps: unit.sleeps,
    bedrooms: wingBedrooms(unit),
    baths: wingBaths(unit),
    bedroomNote: room ? `${room.beds}. ${room.where}.` : unit.name,
    mainFloorRooms: room && /main level/i.test(room.where) ? 1 : 0,
    amenities: wingAmenities(unit),
    setting: profile.setting,
    scale: unit.size === 'large' ? profile.scale : `${unit.name} at ${profile.scale}`,
    drives: drivesFor(['river']),
    href: listingHref('river'),
    corpus: wingCorpus(unit),
    privacyPoints: privacyPoints('wing', ['river']),
  };
}

/** Every configuration and River wing, in catalog order, with traits filled in. */
export function listCompareOptions(): readonly CompareOption[] {
  const drafts: OptionDraft[] = [
    ...HOUSE_IDS.map(houseDraft),
    compoundDraft(),
    ...RIVER_UNIT_DETAIL.map(wingDraft),
  ];
  return finishTraits(drafts);
}

export function derivedSleeps(id: CompareOptionId): number {
  if (id === 'compound') return SLEEPS_TOGETHER;
  if (id === 'river' || id === 'ranch' || id === 'lindon') return SLEEPS[id];
  return RIVER_UNIT_DETAIL.find((unit) => unit.id === id)?.sleeps ?? 0;
}

function weightSum(weights: PriorityWeights): number {
  return PRIORITY_IDS.reduce((sum, id) => sum + weights[id], 0);
}

function traitScore(traits: Record<PriorityId, number>, weights: PriorityWeights): number {
  const sum = weightSum(weights);
  if (sum <= 0) return 0;
  const acc = PRIORITY_IDS.reduce((total, id) => total + traits[id] * weights[id], 0);
  return acc / sum;
}

function evenWeights(): PriorityWeights {
  return weightProfile({ ski: 1, river: 1, games: 1, access: 1, privacy: 1, pool: 1 });
}

function decisionMode(weights: PriorityWeights, ballots: number): DecisionMode {
  if (weightSum(weights) > 0) return 'weighted';
  if (ballots > 0) return 'votes';
  return 'even';
}

function blendScore(trait: number, voteShare: number, mode: DecisionMode, ballots: number): number {
  if (mode === 'votes') return Math.round(voteShare);
  if (ballots === 0) return Math.round(trait);
  return Math.round((trait * TRAIT_PART + voteShare * VOTE_PART) / (TRAIT_PART + VOTE_PART));
}

function amenityMatch(lines: readonly string[], pattern: RegExp): string | null {
  return lines.find((line) => pattern.test(line)) ?? null;
}

function traitReason(option: CompareOption, id: PriorityId): string {
  if (id === 'ski' || id === 'river') {
    const drive = option.drives.find((row) => row.id === (id === 'ski' ? 'sundance' : 'vivian'));
    return drive?.detail ?? PRIORITIES.find((row) => row.id === id)?.label ?? id;
  }
  if (id === 'games') {
    return (
      amenityMatch(option.amenities, /game|arcade|bunk|theater|pool table|recreation/i) ??
      'No game room is listed for this stay.'
    );
  }
  if (id === 'access') {
    const count = option.mainFloorRooms;
    const noun = count === 1 ? 'sleeping room' : 'sleeping rooms';
    return `${count} main-level ${noun}.`;
  }
  if (id === 'privacy') {
    if (option.kind === 'wing') return 'One private River wing.';
    const roofs = option.houses.length === 1 ? 'house' : 'houses';
    return `${option.houses.length} ${roofs}, scored for separate space.`;
  }
  return (
    amenityMatch(option.amenities, /aquatic|lazy river|flowrider|slide|\bpool\b/i) ??
    'No aquatics center is listed for this stay.'
  );
}

function leadingIds(option: CompareOption, weights: PriorityWeights, mode: DecisionMode): PriorityId[] {
  if (mode === 'votes') return [];
  if (mode === 'even') {
    return [...PRIORITY_IDS].sort(
      (a, b) => option.traits[b] - option.traits[a] || PRIORITY_IDS.indexOf(a) - PRIORITY_IDS.indexOf(b),
    );
  }
  return [...PRIORITY_IDS]
    .filter((id) => weights[id] > 0)
    .sort((a, b) => weights[b] - weights[a] || PRIORITY_IDS.indexOf(a) - PRIORITY_IDS.indexOf(b));
}

function reasonsFor(
  option: CompareOption,
  weights: PriorityWeights,
  votes: number,
  ballots: number,
  fits: boolean,
  party: number | undefined,
  mode: DecisionMode,
): string[] {
  const lines = [
    fits || party == null
      ? `Sleeps ${option.sleeps}.`
      : `Sleeps ${option.sleeps}, short of a party of ${party}.`,
  ];
  for (const id of leadingIds(option, weights, mode).slice(0, 2)) {
    const label = PRIORITIES.find((row) => row.id === id)?.label ?? id;
    lines.push(`${label}: ${traitReason(option, id)}`);
  }
  if (votes > 0) {
    const noun = ballots === 1 ? 'vote' : 'votes';
    lines.push(`${votes} of ${ballots} family ${noun}.`);
  }
  return lines;
}

function compareRanked(a: RankedStay, b: RankedStay): number {
  if (a.fits !== b.fits) return a.fits ? -1 : 1;
  if (b.decisionScore !== a.decisionScore) return b.decisionScore - a.decisionScore;
  if (b.votes !== a.votes) return b.votes - a.votes;
  if (KIND_RANK[a.option.kind] !== KIND_RANK[b.option.kind]) {
    return KIND_RANK[a.option.kind] - KIND_RANK[b.option.kind];
  }
  if (a.option.id < b.option.id) return -1;
  if (a.option.id > b.option.id) return 1;
  return 0;
}

/** Rank the deck for an organizer's weights and the family's votes. */
export function decideFamilyStay(input: VoteState): FamilyDecision {
  const state = normalizeVoteState(input);
  const ballots = state.votes.length;
  const mode = decisionMode(state.weights, ballots);
  const weights = mode === 'even' ? evenWeights() : state.weights;
  const tallies = new Map<CompareOptionId, string[]>();
  for (const vote of state.votes) {
    const names = tallies.get(vote.choice) ?? [];
    names.push(vote.name);
    tallies.set(vote.choice, names);
  }
  const options = listCompareOptions().map((option) => {
    const voters = tallies.get(option.id) ?? [];
    const votes = voters.length;
    const fits = state.party == null || option.sleeps >= state.party;
    const share = ballots === 0 ? 0 : (votes / ballots) * 100;
    const trait = traitScore(option.traits, weights);
    const decisionScore = fits ? blendScore(trait, share, mode, ballots) : 0;
    return {
      option,
      traitScore: Math.round(trait),
      votes,
      voters,
      fits,
      decisionScore,
      reasons: reasonsFor(option, weights, votes, ballots, fits, state.party, mode),
    };
  });
  options.sort(compareRanked);
  return {
    state,
    mode,
    options,
    winner: options.find((row) => row.fits) ?? null,
    ballots,
  };
}

function encodeToken(value: string): string {
  return encodeURIComponent(value).replaceAll('~', '%7E').replaceAll('*', '%2A');
}

function decodeToken(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/** Hash fragment without the leading `#`. */
export function encodeVoteState(state: VoteState): string {
  const normalized = normalizeVoteState(state);
  const weights = PRIORITY_IDS.map((id) => normalized.weights[id]).join('.');
  const parts = [`${COMPARE_HASH_VERSION}.w=${weights}`];
  if (normalized.party != null) parts.push(`g=${normalized.party}`);
  if (normalized.votes.length > 0) {
    const votes = normalized.votes.map((vote) => `${encodeToken(vote.name)}*${vote.choice}`).join('~');
    parts.push(`v=${votes}`);
  }
  return parts.join('&');
}

/** Accepts a raw fragment or a full `#cv1...` hash. Malformed input returns null. */
export function decodeVoteState(fragment: string): VoteState | null {
  const hash = fragment.trim().replace(/^#/, '');
  const prefix = `${COMPARE_HASH_VERSION}.`;
  if (!hash.startsWith(prefix)) return null;
  const fields = new Map<string, string>();
  for (const pair of hash.slice(prefix.length).split('&')) {
    const index = pair.indexOf('=');
    if (index <= 0) return null;
    const key = pair.slice(0, index);
    if (fields.has(key)) return null;
    fields.set(key, pair.slice(index + 1));
  }
  const rawWeights = fields.get('w');
  if (!rawWeights) return null;
  const numbers = rawWeights.split('.').map((part) => Number(part));
  if (numbers.length !== PRIORITY_IDS.length || numbers.some((value) => !Number.isInteger(value))) return null;
  const weights = emptyWeights();
  PRIORITY_IDS.forEach((id, index) => {
    weights[id] = clampWeight(numbers[index] ?? 0);
  });
  const votes: FamilyVote[] = [];
  const rawVotes = fields.get('v');
  if (rawVotes) {
    for (const segment of rawVotes.split('~')) {
      const star = segment.indexOf('*');
      if (star <= 0) continue;
      const name = decodeToken(segment.slice(0, star));
      const choice = segment.slice(star + 1);
      if (name == null || !isCompareOptionId(choice)) continue;
      const clean = sanitizeVoterName(name);
      if (!clean) continue;
      votes.push({ name: clean, choice });
    }
  }
  let party: number | undefined;
  const rawParty = fields.get('g');
  if (rawParty != null && rawParty !== '') {
    if (!/^\d+$/.test(rawParty)) return null;
    const parsed = Number(rawParty);
    if (parsed > 0) party = parsed;
  }
  return normalizeVoteState({ weights, votes, party });
}

/** A page address whose hash round-trips through `decodeVoteState`. */
export function voteShareUrl(state: VoteState, pageHref = 'https://utahmountainluxury.com/houses/'): string {
  const base = pageHref.split('#')[0] || 'https://utahmountainluxury.com/houses/';
  return `${base}#${encodeVoteState(state)}`;
}
