/**
 * Morning coffee, bakery, and craft-soda planning for a stay.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. Quiet hours come from
 * `quietHoursSentence`. Station names are citations of `houseProfile` and the
 * canyon map, so a casita, a recreation wing, or a fenced yard appears only
 * when that listing already says so.
 *
 * Corridor cards are map searches. They do not invent a shop hour, a street
 * address, a phone number, a price, or a menu. The sheet is a note for the
 * morning captain. It does not place an order.
 *
 * Persistence goes through a Storage-shaped adapter and swallows quota and
 * privacy errors. Corrupt JSON is ignored.
 */

import { CANYON_PINS } from './canyon-map';
import { houseProfile } from './house-catalog';
import { quietHoursSentence } from './house-rules';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export const MORNING_COFFEE_STORAGE_PREFIX = 'uml-morning-coffee-v1';

export const MORNING_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export type MorningHouse = (typeof MORNING_HOUSES)[number];

export const MORNING_PLANS = [
  'early_ski_or_trail',
  'slow_lodge_brunch',
  'sunday_quiet_morning',
  'valley_bakery_run',
] as const;

export type MorningPlan = (typeof MORNING_PLANS)[number];

export const MORNING_SEASONS = ['winter', 'summer', 'shoulder'] as const;

export type MorningSeason = (typeof MORNING_SEASONS)[number];

export const DRINK_COUNT_FIELDS = ['regularCoffee', 'decafOrTea', 'hotCocoaKids', 'craftSodaRun'] as const;

export type DrinkCountField = (typeof DRINK_COUNT_FIELDS)[number];

export type DrinkCounts = Record<DrinkCountField, number>;

export const DRINK_COUNT_LABEL: Record<DrinkCountField, string> = {
  regularCoffee: 'Regular coffee',
  decafOrTea: 'Decaf / tea',
  hotCocoaKids: 'Kids hot cocoa',
  craftSodaRun: 'Craft soda run',
};

export const MORNING_PLAN_LABEL: Record<MorningPlan, string> = {
  early_ski_or_trail: 'Early Ski / Trail Launch',
  slow_lodge_brunch: 'Slow Lodge Brunch',
  sunday_quiet_morning: 'Sunday Quiet Morning',
  valley_bakery_run: 'Valley Bakery & Soda Run',
};

export const MORNING_SEASON_LABEL: Record<MorningSeason, string> = {
  winter: 'Winter',
  summer: 'Summer',
  shoulder: 'Shoulder',
};

export const MORNING_HOUSE_LABEL: Record<MorningHouse, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River House + Utah Mountain Ranch',
};

export const DRINK_COUNT_MAX = 40;
export const MUGS_PER_BREW_BATCH = 10;
export const MUGS_PER_GROUND_CUP = 8;
export const TEA_BAGS_PER_GUEST = 2;
export const COCOA_PACKETS_PER_CHILD = 2;
export const HOT_DRINKS_PER_MILK_CARTON = 8;
export const COFFEE_DRINKERS_PER_CREAMER = 12;
export const GUESTS_PER_PASTRY_DOZEN = 12;
export const CAPTAIN_LIMIT = 48;
export const NOTE_LIMIT = 240;

export const MORNING_SHEET_HEADING = 'Morning Coffee & Bakery Captain Sheet';

export const MORNING_SHEET_CLOSING =
  'This sheet is a planning note for the morning captain. It does not place an order or hold a table.';

export const MORNING_SUNDAY_NOTICE =
  'Many Utah Valley family bakeries and soda shops close or run shorter hours on Sunday — pick up pastries Saturday evening.';

export const MORNING_STOP_HONESTY = 'Map search only. No hours, menu, or price are listed here.';

export const DEFAULT_MORNING_HOUSE: MorningHouse = 'river';
export const DEFAULT_MORNING_PLAN: MorningPlan = 'slow_lodge_brunch';

const STORAGE_VERSION = 1;
const MAX_STORAGE_CHARS = 20000;
const DOLLAR = String.fromCharCode(36);

export type MorningCoffeeStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type MorningCoffeeInput = {
  house?: unknown;
  morningPlan?: unknown;
  season?: unknown;
  month?: unknown;
  counts?: unknown;
  captainName?: unknown;
  customNote?: unknown;
};

export type MorningCoffeeDraft = {
  house: MorningHouse;
  morningPlan: MorningPlan;
  season: MorningSeason;
  counts: DrinkCounts;
  captainName: string;
  customNote: string;
};

export type MorningSupplies = {
  groundCoffeeCups: number;
  teaBags: number;
  cocoaPackets: number;
  milkCartons: number;
  creamerCartons: number;
  pastryDozens: number;
  craftSodaEach: number;
  brewBatches: number;
};

export type MorningStationPiece = {
  id: string;
  title: string;
  detail: string;
};

export type CorridorKind = 'coffee' | 'bakery' | 'donut' | 'soda';

export type MorningStop = {
  id: string;
  label: string;
  corridor: string;
  query: string;
  url: string;
  kind: CorridorKind;
  honesty: string;
};

export type DrinkMixSegment = {
  id: DrinkCountField;
  label: string;
  count: number;
  tone: 'gold' | 'glacier';
};

export type MorningCoffeePlan = {
  house: MorningHouse;
  label: string;
  sleeps: number;
  houses: readonly HouseId[];
  morningPlan: MorningPlan;
  planLabel: string;
  season: MorningSeason;
  seasonLabel: string;
  captainName: string;
  customNote: string;
  quietHours: string;
  quietClock: string;
  quietReminder: string;
  stationPieces: readonly MorningStationPiece[];
  pacing: string;
  secondaryTip: string;
  seasonCue: string;
  planCue: string;
  corridorIntro: string;
  supplies: MorningSupplies;
  stops: readonly MorningStop[];
  sundayNotice: string;
  sundayMorning: boolean;
  segments: readonly DrinkMixSegment[];
  sheet: string;
};

type PieceSeed = {
  id: string;
  house: HouseId;
  title: string;
  detail: string;
  evidence: RegExp;
};

type StopSeed = {
  id: string;
  label: string;
  corridor: string;
  query: string;
  kind: CorridorKind;
  houses: readonly MorningHouse[];
  plans: readonly MorningPlan[];
};

const PIECE_SEEDS: readonly PieceSeed[] = [
  {
    id: 'river-lodge',
    house: 'river',
    title: 'Main Lodge kitchen and great room',
    detail: 'Brew on the main kitchen island and set the first mugs in the great room so the pot stays with the group.',
    evidence: /great room/i,
  },
  {
    id: 'river-wing',
    house: 'river',
    title: 'Recreation Wing secondary kitchen',
    detail: 'The recreation wing kitchen is the second morning station for another pot, decaf, or cocoa.',
    evidence: /recreation wing/i,
  },
  {
    id: 'river-grounds',
    house: 'river',
    title: 'Riverside morning grounds',
    detail: 'The listing publishes river frontage. Keep early-morning outdoor chatter cozy and inside until quiet hours end.',
    evidence: /river frontage|provo river/i,
  },
  {
    id: 'ranch-kitchen',
    house: 'ranch',
    title: 'Main floor kitchen and living room',
    detail: 'Start the pot on the main floor kitchen and set brunch mugs in the living room.',
    evidence: /main floor holds the kitchen/i,
  },
  {
    id: 'ranch-casita',
    house: 'ranch',
    title: 'Detached casita morning setup',
    detail: 'The detached casita has its own kitchenette for a second pot when guests wake up out there.',
    evidence: /kitchenette/i,
  },
  {
    id: 'ranch-grounds',
    house: 'ranch',
    title: 'Fenced lawn and pergola',
    detail: 'After quiet hours, the fenced yard and lawn under the pergola are the outdoor coffee spot.',
    evidence: /fenced yard/i,
  },
  {
    id: 'lindon-kitchen',
    house: 'lindon',
    title: 'Kitchen and coffee station',
    detail: 'The listing publishes a full kitchen and a coffee and tea station. That is the one morning brewer.',
    evidence: /coffee and tea station/i,
  },
  {
    id: 'lindon-hearth',
    house: 'lindon',
    title: 'Living room by the stone fireplace',
    detail: 'Set the tray in the living room by the stone fireplace so the mugs stay with the group.',
    evidence: /stone fireplace/i,
  },
  {
    id: 'lindon-porch',
    house: 'lindon',
    title: 'Covered front porch and fenced yard',
    detail: 'After quiet hours, the covered front porch and fenced yard are the outdoor morning spot.',
    evidence: /covered front porch/i,
  },
];

const STOP_SEEDS: readonly StopSeed[] = [
  {
    id: 'provo-canyon-coffee',
    label: 'Provo Canyon coffee roasters',
    corridor: 'Provo Canyon',
    query: 'coffee roasters Provo Canyon Utah',
    kind: 'coffee',
    houses: ['river', 'together'],
    plans: [...MORNING_PLANS],
  },
  {
    id: 'sundance-coffee',
    label: 'Sundance coffee',
    corridor: 'Sundance',
    query: 'coffee Sundance Utah',
    kind: 'coffee',
    houses: ['river', 'together'],
    plans: ['early_ski_or_trail', 'slow_lodge_brunch'],
  },
  {
    id: 'heber-bakery',
    label: 'Heber bakery search',
    corridor: 'Heber',
    query: 'bakery Heber Utah',
    kind: 'bakery',
    houses: ['river', 'together'],
    plans: ['valley_bakery_run', 'sunday_quiet_morning', 'slow_lodge_brunch'],
  },
  {
    id: 'midway-bakery',
    label: 'Midway bakery search',
    corridor: 'Midway',
    query: 'bakery Midway Utah',
    kind: 'bakery',
    houses: ['river', 'together'],
    plans: ['valley_bakery_run', 'sunday_quiet_morning'],
  },
  {
    id: 'orem-coffee',
    label: 'Orem coffee roasters',
    corridor: 'Orem',
    query: 'coffee roasters Orem Utah',
    kind: 'coffee',
    houses: ['river', 'ranch', 'lindon', 'together'],
    plans: [...MORNING_PLANS],
  },
  {
    id: 'provo-coffee',
    label: 'Provo coffee roasters',
    corridor: 'Provo',
    query: 'coffee roasters Provo Utah',
    kind: 'coffee',
    houses: ['river', 'together'],
    plans: ['early_ski_or_trail', 'valley_bakery_run'],
  },
  {
    id: 'lindon-bakery',
    label: 'Lindon bakery search',
    corridor: 'Lindon',
    query: 'bakery Lindon Utah',
    kind: 'bakery',
    houses: ['ranch', 'lindon'],
    plans: ['valley_bakery_run', 'sunday_quiet_morning', 'slow_lodge_brunch'],
  },
  {
    id: 'lindon-coffee',
    label: 'Lindon coffee search',
    corridor: 'Lindon',
    query: 'coffee Lindon Utah',
    kind: 'coffee',
    houses: ['ranch', 'lindon'],
    plans: ['early_ski_or_trail', 'slow_lodge_brunch'],
  },
  {
    id: 'pg-donuts',
    label: 'Pleasant Grove donut shops',
    corridor: 'Pleasant Grove',
    query: 'donut shop Pleasant Grove Utah',
    kind: 'donut',
    houses: ['ranch', 'lindon', 'together'],
    plans: ['valley_bakery_run', 'sunday_quiet_morning', 'early_ski_or_trail'],
  },
  {
    id: 'pg-coffee',
    label: 'Pleasant Grove coffee',
    corridor: 'Pleasant Grove',
    query: 'coffee Pleasant Grove Utah',
    kind: 'coffee',
    houses: ['ranch', 'lindon'],
    plans: ['early_ski_or_trail', 'slow_lodge_brunch'],
  },
  {
    id: 'orem-bakery',
    label: 'Orem bakery search',
    corridor: 'Orem',
    query: 'bakery Orem Utah',
    kind: 'bakery',
    houses: ['river', 'ranch', 'lindon', 'together'],
    plans: ['valley_bakery_run', 'sunday_quiet_morning'],
  },
  {
    id: 'dirty-soda',
    label: 'Utah dirty-soda drive-thrus',
    corridor: 'Utah Valley',
    query: 'dirty soda Utah Valley',
    kind: 'soda',
    houses: ['river', 'ranch', 'lindon', 'together'],
    plans: ['valley_bakery_run', 'slow_lodge_brunch'],
  },
];

const SEASON_CUE: Record<MorningSeason, string> = {
  winter: 'Winter morning: brew a full pot and fill a thermos for the canyon or the valley drive. Keep cocoa inside until the car is warm.',
  summer: 'Summer morning: brew the hot pot, then cool a carafe in the kitchen if the group wants it over ice.',
  shoulder: 'Shoulder season: keep the hot pot on the main station and leave room for a lighter second pour as people wake.',
};

const PLAN_CUE: Record<MorningPlan, string> = {
  early_ski_or_trail:
    'Early ski or trail launch: start the first batch on the main station so carafes are ready before the group heads out. Keep outdoor voices cozy until quiet hours end.',
  slow_lodge_brunch:
    'Slow lodge brunch: one batch, then a second as people wander in. Set pastries on the main table and leave the brewer free between pots.',
  sunday_quiet_morning:
    'Sunday quiet morning: drink at the house. Treat bakeries as a Saturday evening pickup rather than a Sunday assumption.',
  valley_bakery_run:
    'Valley bakery and soda run: brew a pot for whoever stays back, and use the corridor searches for pastries and craft soda.',
};

function voicePattern(house: MorningHouse): RegExp {
  if (house === 'river') return /\bfenced\s+yards?\b/i;
  if (house === 'ranch') return /\bsaunas?\b|\briverfront\b|\briver\s+frontage\b|\bev\s+chargers?\b/i;
  if (house === 'lindon') return /\bhot\s+tubs?\b|\bsaunas?\b/i;
  return /\blindon\b/i;
}

function crossHousePattern(house: MorningHouse): RegExp {
  if (house === 'river') return /\bfenced\s+yards?\b/gi;
  if (house === 'ranch') return /\bsaunas?\b|\briverfront\b|\briver\s+frontage\b|\bev\s+chargers?\b/gi;
  if (house === 'lindon') return /\bhot\s+tubs?\b|\bsaunas?\b/gi;
  return /\blindon(?:'s)?(?:\s+house)?\b/gi;
}

export function isMorningHouse(value: unknown): value is MorningHouse {
  return typeof value === 'string' && (MORNING_HOUSES as readonly string[]).includes(value);
}

export function isMorningPlan(value: unknown): value is MorningPlan {
  return typeof value === 'string' && (MORNING_PLANS as readonly string[]).includes(value);
}

export function isMorningSeason(value: unknown): value is MorningSeason {
  return typeof value === 'string' && (MORNING_SEASONS as readonly string[]).includes(value);
}

export function morningCoffeeStorageKey(house: MorningHouse): string {
  return `${MORNING_COFFEE_STORAGE_PREFIX}:${house}`;
}

export function morningScope(house: MorningHouse): HouseId[] {
  if (house === 'together') return ['river', 'ranch'];
  return [house];
}

export function morningSleeps(house: MorningHouse): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

/**
 * Calendar month 1–12.
 * Winter is December through March. Summer is June through August.
 * April, May, and September through November are shoulder.
 * A missing or out-of-range month stays on shoulder.
 */
export function seasonFromMonth(month?: number): MorningSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return 'shoulder';
  if (month === 12 || month <= 3) return 'winter';
  if (month >= 6 && month <= 8) return 'summer';
  return 'shoulder';
}

export function clampDrinkCount(value: unknown): number {
  const parsed = readInteger(value);
  if (parsed === null || parsed < 0) return 0;
  if (parsed > DRINK_COUNT_MAX) return DRINK_COUNT_MAX;
  return parsed;
}

export function emptyDrinkCounts(): DrinkCounts {
  return { regularCoffee: 0, decafOrTea: 0, hotCocoaKids: 0, craftSodaRun: 0 };
}

export function normalizeDrinkCounts(value: unknown): DrinkCounts {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const counts = emptyDrinkCounts();
  for (const field of DRINK_COUNT_FIELDS) counts[field] = clampDrinkCount(source[field]);
  return counts;
}

export function sanitizeMorningText(value: unknown, house: MorningHouse, limit: number): string {
  if (typeof value !== 'string') return '';
  const scope = isMorningHouse(house) ? house : DEFAULT_MORNING_HOUSE;
  let text = value.replace(pricePattern(), ' ');
  text = text.replace(phonePattern(), ' ');
  text = text.replace(secretPattern(), ' ');
  text = text.replace(bookingPattern(), ' ');
  text = text.replace(starPattern(), ' ');
  text = text.replace(crossHousePattern(scope), ' ');
  text = text.replace(/\s+/g, ' ').trim().slice(0, limit).trim();
  if (!/[A-Za-z]/.test(text)) return '';
  if (textViolations(text, scope).length > 0) return '';
  return text;
}

export function textViolations(text: string, house: MorningHouse): string[] {
  const issues: string[] = [];
  if (pricePattern().test(text)) issues.push('price');
  if (phonePattern().test(text)) issues.push('phone');
  if (secretPattern().test(text)) issues.push('secret');
  if (bookingPattern().test(text)) issues.push('booking');
  if (starPattern().test(text)) issues.push('rating');
  if (crossHousePattern(house).test(text)) issues.push('cross-house');
  return issues;
}

export function estimateMorningSupplies(counts: DrinkCounts, plan: MorningPlan): MorningSupplies {
  const coffee = counts.regularCoffee;
  const tea = counts.decafOrTea;
  const cocoa = counts.hotCocoaKids;
  const soda = counts.craftSodaRun;
  const hotDrinks = coffee + tea + cocoa;
  const pastryGuests = coffee + tea + cocoa + soda;
  const groundCoffeeCups =
    coffee === 0 ? 0 : Math.ceil(coffee / MUGS_PER_GROUND_CUP) + (plan === 'early_ski_or_trail' ? 1 : 0);
  return {
    groundCoffeeCups,
    teaBags: tea * TEA_BAGS_PER_GUEST,
    cocoaPackets: cocoa * COCOA_PACKETS_PER_CHILD,
    milkCartons: hotDrinks === 0 ? 0 : Math.ceil(hotDrinks / HOT_DRINKS_PER_MILK_CARTON),
    creamerCartons: coffee === 0 ? 0 : Math.ceil(coffee / COFFEE_DRINKERS_PER_CREAMER),
    pastryDozens: pastryGuests === 0 ? 0 : Math.ceil(pastryGuests / GUESTS_PER_PASTRY_DOZEN),
    craftSodaEach: soda,
    brewBatches: coffee === 0 ? 0 : Math.ceil(coffee / MUGS_PER_BREW_BATCH),
  };
}

export function drinkMixSegments(counts: DrinkCounts): DrinkMixSegment[] {
  return [
    { id: 'regularCoffee', label: DRINK_COUNT_LABEL.regularCoffee, count: counts.regularCoffee, tone: 'gold' },
    { id: 'decafOrTea', label: DRINK_COUNT_LABEL.decafOrTea, count: counts.decafOrTea, tone: 'glacier' },
    { id: 'hotCocoaKids', label: DRINK_COUNT_LABEL.hotCocoaKids, count: counts.hotCocoaKids, tone: 'gold' },
    { id: 'craftSodaRun', label: DRINK_COUNT_LABEL.craftSodaRun, count: counts.craftSodaRun, tone: 'glacier' },
  ];
}

export function morningMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query: query.trim() });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function createMorningCoffee(input: MorningCoffeeInput = {}): MorningCoffeeDraft {
  const house = isMorningHouse(input.house) ? input.house : DEFAULT_MORNING_HOUSE;
  const morningPlan = isMorningPlan(input.morningPlan) ? input.morningPlan : DEFAULT_MORNING_PLAN;
  const month = readMonth(input.month);
  const season = isMorningSeason(input.season) ? input.season : seasonFromMonth(month);
  return {
    house,
    morningPlan,
    season,
    counts: normalizeDrinkCounts(input.counts),
    captainName: sanitizeMorningText(input.captainName, house, CAPTAIN_LIMIT),
    customNote: sanitizeMorningText(input.customNote, house, NOTE_LIMIT),
  };
}

export function planMorningCoffee(input: MorningCoffeeInput = {}): MorningCoffeePlan {
  const draft = createMorningCoffee(input);
  const houses = morningScope(draft.house);
  const quiet = quietBlock(draft.house);
  const stationPieces = stationPiecesFor(draft.house).flatMap((piece) => {
    const title = voiced(draft.house, piece.title);
    const detail = voiced(draft.house, piece.detail);
    if (!title || !detail) return [];
    return [{ id: piece.id, title, detail }];
  });
  const supplies = estimateMorningSupplies(draft.counts, draft.morningPlan);
  const stops = stopsFor(draft.house, draft.morningPlan);
  const corridorIntro = voiced(draft.house, corridorIntroFor(draft.house));
  const pacing = voiced(draft.house, pacingLine(draft.house, supplies.brewBatches));
  const secondaryTip = voiced(draft.house, secondaryTipFor(draft.house));
  const seasonCue = voiced(draft.house, SEASON_CUE[draft.season]);
  const planCue = voiced(draft.house, PLAN_CUE[draft.morningPlan]);
  const plan: MorningCoffeePlan = {
    house: draft.house,
    label: MORNING_HOUSE_LABEL[draft.house],
    sleeps: morningSleeps(draft.house),
    houses,
    morningPlan: draft.morningPlan,
    planLabel: MORNING_PLAN_LABEL[draft.morningPlan],
    season: draft.season,
    seasonLabel: MORNING_SEASON_LABEL[draft.season],
    captainName: draft.captainName,
    customNote: draft.customNote,
    quietHours: quiet.quietHours,
    quietClock: quiet.quietClock,
    quietReminder: voiced(draft.house, quiet.quietReminder),
    stationPieces,
    pacing,
    secondaryTip,
    seasonCue,
    planCue,
    corridorIntro,
    supplies,
    stops,
    sundayNotice: MORNING_SUNDAY_NOTICE,
    sundayMorning: draft.morningPlan === 'sunday_quiet_morning',
    segments: drinkMixSegments(draft.counts),
    sheet: '',
  };
  return { ...plan, sheet: captainSheet(plan) };
}

export function loadMorningCoffee(
  storage: MorningCoffeeStorage | null | undefined,
  house: MorningHouse,
  month?: number,
): { draft: MorningCoffeeDraft; saved: boolean } {
  const fallback = createMorningCoffee({ house, month });
  if (!storage || !isMorningHouse(house)) return { draft: fallback, saved: false };
  let raw: string | null;
  try {
    raw = storage.getItem(morningCoffeeStorageKey(house));
  } catch {
    return { draft: fallback, saved: false };
  }
  if (typeof raw !== 'string' || !raw.trim() || raw.length > MAX_STORAGE_CHARS) return { draft: fallback, saved: false };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { draft: fallback, saved: false };
    const record = parsed as Record<string, unknown>;
    if (record.v !== STORAGE_VERSION || record.house !== house) return { draft: fallback, saved: false };
    return { draft: createMorningCoffee(record), saved: true };
  } catch {
    return { draft: fallback, saved: false };
  }
}

export function saveMorningCoffee(storage: MorningCoffeeStorage | null | undefined, draft: MorningCoffeeDraft): void {
  if (!storage || !isMorningHouse(draft.house)) return;
  const clean = createMorningCoffee(draft);
  const payload = JSON.stringify({
    v: STORAGE_VERSION,
    house: clean.house,
    morningPlan: clean.morningPlan,
    season: clean.season,
    counts: clean.counts,
    captainName: clean.captainName,
    customNote: clean.customNote,
  });
  try {
    storage.setItem(morningCoffeeStorageKey(clean.house), payload);
  } catch {
    // The sheet on screen still works when storage is blocked or full.
  }
}

export function resetMorningCoffee(
  storage: MorningCoffeeStorage | null | undefined,
  house: MorningHouse,
  month?: number,
): MorningCoffeeDraft {
  const fresh = createMorningCoffee({ house, month });
  if (!storage || !isMorningHouse(house)) return fresh;
  try {
    storage.removeItem(morningCoffeeStorageKey(house));
  } catch {
    // A failed delete still returns the clean draft for the screen.
  }
  return fresh;
}

function captainSheet(plan: MorningCoffeePlan): string {
  const supplies = plan.supplies;
  const lines = [
    MORNING_SHEET_HEADING,
    `House: ${plan.label}`,
    `Published overnight count: ${plan.sleeps}`,
    `Pace: ${plan.planLabel}`,
    `Season: ${plan.seasonLabel}`,
    `Captain: ${plan.captainName || 'Unassigned'}`,
    '',
    'Morning station',
    ...plan.stationPieces.flatMap((piece) => [piece.title, piece.detail]),
    plan.pacing,
    plan.secondaryTip,
    plan.quietReminder,
    plan.seasonCue,
    plan.planCue,
    '',
    'Quantities (counts only, no prices)',
    `Cups of ground coffee: ${supplies.groundCoffeeCups}`,
    `Tea bags: ${supplies.teaBags}`,
    `Cocoa packets: ${supplies.cocoaPackets}`,
    `Milk cartons: ${supplies.milkCartons}`,
    `Creamer cartons: ${supplies.creamerCartons}`,
    `Pastry dozens: ${supplies.pastryDozens}`,
    `Craft soda, one each: ${supplies.craftSodaEach}`,
    `Brew batches: ${supplies.brewBatches}`,
    '',
    'Corridor searches',
    plan.corridorIntro,
    MORNING_STOP_HONESTY,
    ...plan.stops.flatMap((stop) => [stop.label, stop.corridor, stop.url]),
    '',
    'Sunday',
    plan.sundayNotice,
    '',
    'Note',
    plan.customNote || 'None',
    '',
    MORNING_SHEET_CLOSING,
  ];
  return lines.join('\n');
}

function stationPiecesFor(house: MorningHouse): MorningStationPiece[] {
  const scope = new Set(morningScope(house));
  return PIECE_SEEDS.filter((seed) => scope.has(seed.house) && cites(seed.house, seed.evidence)).map((seed) => ({
    id: seed.id,
    title: seed.title,
    detail: seed.detail,
  }));
}

function stopsFor(house: MorningHouse, plan: MorningPlan): MorningStop[] {
  return STOP_SEEDS.filter((seed) => seed.houses.includes(house) && seed.plans.includes(plan) && safeQuery(seed.query)).map(
    (seed) => ({
      id: seed.id,
      label: seed.label,
      corridor: seed.corridor,
      query: seed.query,
      url: morningMapsSearchUrl(seed.query),
      kind: seed.kind,
      honesty: MORNING_STOP_HONESTY,
    }),
  );
}

function pacingLine(house: MorningHouse, batches: number): string {
  if (batches === 0) return 'No regular coffee is counted, so leave the brewer clear for tea and cocoa.';
  if (batches === 1) {
    return 'One batch covers the regular coffee. Start it on the main station and pour before a second request stacks up.';
  }
  const next = house === 'lindon' ? 'Stagger the next batch on the same station.' : 'Start the next batch on the secondary station when the first carafe is poured.';
  return `${batches} batches cover the regular coffee. Start the first on the main station. ${next}`;
}

function secondaryTipFor(house: MorningHouse): string {
  if (house === 'river' && cites('river', /recreation wing/i)) {
    return 'Secondary station: use the Recreation Wing kitchen for the next batch, decaf, or cocoa.';
  }
  if (house === 'ranch' && cites('ranch', /kitchenette/i)) {
    return 'Secondary station: the detached casita kitchenette, for guests waking up away from the main floor.';
  }
  if (house === 'lindon') {
    return 'One station: the kitchen coffee station is the brewer on this listing, so stagger pours there.';
  }
  if (house === 'together') {
    return 'Secondary stations: the River House Recreation Wing kitchen, and the Utah Mountain Ranch casita kitchenette.';
  }
  return 'Stagger pours on the main station.';
}

function corridorIntroFor(house: MorningHouse): string {
  if (house === 'river') {
    return [us189Line(), sundanceLine(), 'Search Provo Canyon and Sundance, valley coffee down the canyon into Orem and Provo, or up toward Heber and Midway.'].filter((line): line is string => Boolean(line)).join(' ');
  }
  if (house === 'ranch') {
    return 'Easy valley run toward Lindon, Pleasant Grove, and Orem for bakeries, donuts, and Utah craft-soda shops. These are map searches, not a menu or a set of hours.';
  }
  if (house === 'lindon') {
    return 'Closest valley access for coffee, donuts, and craft soda is Lindon, Pleasant Grove, and Orem. These are map searches, not a menu or a set of hours.';
  }
  return 'Two-house morning: canyon searches from the Provo Canyon River House, and valley bakery and soda searches from the Utah Mountain Ranch. These are map searches, not a menu or a set of hours.';
}

function quietBlock(house: MorningHouse): { quietHours: string; quietClock: string; quietReminder: string } {
  const sentences = morningScope(house)
    .map((id) => quietHoursSentence(id).trim())
    .filter((line) => line.length > 0);
  const unique = [...new Set(sentences)];
  const quietHours = unique.join(' ');
  const quietClock = formatQuietClock(unique[0] ?? '');
  const clockLine = quietClock ? `On the clock, quiet hours are ${quietClock}.` : '';
  const cozy = 'Keep early-morning outdoor chatter cozy and inside until quiet hours end.';
  return {
    quietHours,
    quietClock,
    quietReminder: [quietHours, clockLine, cozy].filter((line) => line.length > 0).join(' '),
  };
}

function formatQuietClock(sentence: string): string {
  const matches = [...sentence.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi)];
  if (matches.length < 2) return '';
  const part = (match: RegExpMatchArray): string => {
    const hour = match[1] ?? '';
    const minute = (match[2] ?? '00').padStart(2, '0');
    const suffix = (match[3] ?? '').toUpperCase();
    if (!hour || (suffix !== 'AM' && suffix !== 'PM')) return '';
    return `${hour}:${minute} ${suffix}`;
  };
  const first = matches[0];
  const second = matches[1];
  if (!first || !second) return '';
  const start = part(first);
  const end = part(second);
  if (!start || !end) return '';
  return `${start} \u2013 ${end}`;
}

function cites(house: HouseId, evidence: RegExp): boolean {
  return evidence.test(listingBlob(house));
}

function listingBlob(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
  ].join('\n');
}

function us189Line(): string | null {
  const pin = CANYON_PINS.find((row) => row.id === 'vivian');
  if (!pin || !/\bUS-189\b/.test(pin.corridor)) return null;
  return 'The canyon map places the River House corridor on US-189.';
}

function sundanceLine(): string | null {
  const pin = CANYON_PINS.find((row) => row.id === 'sundance');
  if (!pin) return null;
  return `${pin.name} is on the canyon map for an early ski or trail coffee search.`;
}

function voiced(house: MorningHouse, text: string): string {
  const clean = text.trim();
  if (!clean || voicePattern(house).test(clean)) return '';
  return clean;
}

function safeQuery(query: string): boolean {
  if (!query.trim() || /\d/.test(query)) return false;
  if (pricePattern().test(query) || phonePattern().test(query)) return false;
  if (/\d+\s+\w+\s+(?:st|street|ave|avenue|rd|road|blvd)\b/i.test(query)) return false;
  return true;
}

function readMonth(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isInteger(value)) return undefined;
  return value;
}

function readInteger(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

function pricePattern(): RegExp {
  return new RegExp(`\\${DOLLAR}\\s?\\d[\\d,]*(?:\\.\\d+)?|\\b\\d[\\d,]*(?:\\.\\d+)?\\s*(?:dollars|usd)\\b`, 'gi');
}

function phonePattern(): RegExp {
  return /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;
}

function secretPattern(): RegExp {
  return /\b(?:door|gate|entry)\s+codes?\b|\bwi-?fi(?:\s+passwords?)?\b|\bpasswords?\b/gi;
}

function bookingPattern(): RegExp {
  return /\b(?:book\s+now|instantly\s+book|pay\s+now|we\s+will\s+charge)\b/gi;
}

function starPattern(): RegExp {
  return /\b(?:rated\s+)?\d(?:\.\d)?\s*stars?\b|\brated\s+\d(?:\.\d)?\b/gi;
}
