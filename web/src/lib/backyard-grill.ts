/**
 * Backyard grill, fire-safe canyon cookout, and side-dish captain planner.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. Quiet hours come from
 * `quietHoursSentence`. Yard, kitchen, and grill lines are citations of
 * `houseProfile` and the published house rules, so a fenced yard, a casita,
 * a barbecue grill, or river frontage appears only when that listing already
 * says so.
 *
 * Grocery cards are map searches. They do not invent a price, a phone number,
 * a shop hour, or a booking. The sheet is a note for the cookout captains.
 *
 * Persistence goes through a Storage-shaped adapter and swallows quota and
 * privacy errors. Corrupt JSON is ignored.
 */

import { houseProfile } from './house-catalog';
import { houseRules, quietHoursSentence } from './house-rules';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export const BACKYARD_GRILL_STORAGE_PREFIX = 'uml-backyard-grill-v1';

export const GRILL_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export type GrillHouse = (typeof GRILL_HOUSES)[number];

export const GRILL_MENUS = [
  'classic_burgers_dogs',
  'mountain_steak_trout',
  'grilled_fajita_taco',
  'veggie_mediterranean',
] as const;

export type GrillMenuId = (typeof GRILL_MENUS)[number];

export const GRILL_ROLES = [
  'grill_captain',
  'salad_and_sides',
  'buns_and_condiments',
  'drinks_and_ice',
  'cleanup_and_valve_check',
] as const;

export type GrillRoleId = (typeof GRILL_ROLES)[number];

export const GRILL_CHECKS = [
  'propane_valve_off',
  'lid_closed',
  'wildlife_food_put_away',
  'quiet_hours_by_10',
] as const;

export type GrillCheckId = (typeof GRILL_CHECKS)[number];

export const GRILL_MENU_LABEL: Record<GrillMenuId, string> = {
  classic_burgers_dogs: 'Classic burgers and dogs',
  mountain_steak_trout: 'Mountain steak and trout',
  grilled_fajita_taco: 'Grilled fajita tacos',
  veggie_mediterranean: 'Veggie Mediterranean',
};

export const GRILL_ROLE_LABEL: Record<GrillRoleId, string> = {
  grill_captain: 'Grill captain',
  salad_and_sides: 'Salad and sides',
  buns_and_condiments: 'Buns and condiments',
  drinks_and_ice: 'Drinks and ice',
  cleanup_and_valve_check: 'Cleanup and valve check',
};

export const GRILL_CHECK_LABEL: Record<GrillCheckId, string> = {
  propane_valve_off: 'Propane valve off',
  lid_closed: 'Lid closed',
  wildlife_food_put_away: 'Wildlife food and trash put away',
  quiet_hours_by_10: 'Quiet hours',
};

export const GRILL_HOUSE_LABEL: Record<GrillHouse, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River House + Utah Mountain Ranch',
};

export const CLASSIC_BUNS_PER_ADULT = 2;
export const CLASSIC_BUNS_PER_KID = 1;
export const CLASSIC_MAINS_PER_ADULT = 2;
export const CLASSIC_MAINS_PER_KID = 1;
export const FAJITA_TORTILLAS_PER_GUEST = 3;
export const FAJITA_MAINS_PER_ADULT = 2;
export const FAJITA_MAINS_PER_KID = 1;
export const VEGGIE_PITAS_PER_GUEST = 2;
export const SKEWERS_PER_GUEST = 2;
export const MOUNTAIN_FOIL_PER_GUEST = 1;
export const GUESTS_PER_FOIL_SHEET = 4;
export const GUESTS_PER_ICE_BAG = 6;
export const GUESTS_PER_SIDE_TRAY = 6;
export const GUESTS_PER_VEGGIE_SIDE_TRAY = 4;
export const GUESTS_PER_TONG = 8;
export const CAPTAIN_LIMIT = 48;
export const NOTE_LIMIT = 240;

export const GRILL_SHEET_HEADING = 'Backyard Cookout Captain Sheet';

export const GRILL_SHEET_CLOSING =
  'This sheet is a planning note for the cookout captains. It does not place an order.';

export const GRILL_SUNDAY_NOTICE =
  'Many Utah Valley and Heber grocery stores and butcher counters close or shorten hours on Sunday. Confirm before you drive.';

export const GRILL_STOP_HONESTY = 'Map search only. No phone number and no price are listed here.';

export const GRILL_FIRE_SAFETY =
  'Utah mountain outdoor cooking and fire safety: check active Utah canyon and county fire restrictions at UtahFireInfo.gov before using open charcoal or outdoor flames. Shut off propane and valves completely when finished. Keep a safe clearance from timber and porch siding. Dispose of fully cooled ash only in metal containers.';

export const GRILL_CHECKLIST_LEAD =
  'Pre-grill and post-grill safety: propane valve off, lid closed, wildlife food put away, and outdoor cooking and music inside quiet hours.';

export const DEFAULT_GRILL_HOUSE: GrillHouse = 'river';
export const DEFAULT_GRILL_MENU: GrillMenuId = 'classic_burgers_dogs';

const STORAGE_VERSION = 1;
const MAX_STORAGE_CHARS = 20000;
const DOLLAR = String.fromCharCode(36);

export type BackyardGrillStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type GrillAssignment = {
  name: string;
  ready: boolean;
};

export type BackyardGrillInput = {
  house?: unknown;
  menu?: unknown;
  adults?: unknown;
  kids?: unknown;
  roles?: unknown;
  checks?: unknown;
  note?: unknown;
};

export type BackyardGrillDraft = {
  house: GrillHouse;
  menu: GrillMenuId;
  adults: number;
  kids: number;
  roles: Record<GrillRoleId, GrillAssignment>;
  checks: Record<GrillCheckId, boolean>;
  note: string;
};

export type GrillSupplies = {
  bunsOrTortillas: number;
  mainPortions: number;
  foilSheets: number;
  tongs: number;
  skewers: number;
  iceBags: number;
  fuelChecks: number;
  sideDishTrays: number;
};

export type GrillStagePiece = {
  id: string;
  title: string;
  detail: string;
};

export type GrillStop = {
  id: string;
  label: string;
  corridor: string;
  query: string;
  url: string;
  honesty: string;
};

export type GrillRoleState = {
  id: GrillRoleId;
  label: string;
  name: string;
  ready: boolean;
};

export type GrillCheckState = {
  id: GrillCheckId;
  label: string;
  checked: boolean;
};

export type PlateSegment = {
  id: 'adults' | 'kids';
  label: string;
  count: number;
  tone: 'gold' | 'glacier';
};

export type BackyardGrillPlan = {
  house: GrillHouse;
  label: string;
  sleeps: number;
  menu: GrillMenuId;
  menuLabel: string;
  menuCue: string;
  adults: number;
  kids: number;
  headcount: number;
  overOvernight: boolean;
  overnightNote: string;
  quietHours: string;
  quietClock: string;
  quietReminder: string;
  fireSafety: string;
  checklistIntro: string;
  stagingIntro: string;
  groceryIntro: string;
  staging: readonly GrillStagePiece[];
  supplies: GrillSupplies;
  stops: readonly GrillStop[];
  sundayNotice: string;
  roles: readonly GrillRoleState[];
  checks: readonly GrillCheckState[];
  note: string;
  segments: readonly PlateSegment[];
  readiness: { ready: number; open: number };
  sheet: string;
};

type StageSeed = {
  id: string;
  house: HouseId;
  title: string;
  detail: string;
  evidence: readonly RegExp[];
};

type StopSeed = {
  id: string;
  label: string;
  corridor: string;
  query: string;
  houses: readonly GrillHouse[];
};

const STAGE_SEEDS: readonly StageSeed[] = [
  {
    id: 'river-lodge',
    house: 'river',
    title: 'Main Lodge kitchen',
    detail: 'Prep on the Main Lodge kitchen island in the great room, then move platters outside when quiet hours allow.',
    evidence: [/Main Lodge/i, /kitchen/i],
  },
  {
    id: 'river-wing',
    house: 'river',
    title: 'Recreation Wing kitchen staging',
    detail: 'The Recreation Wing kitchen is the staging station for sauces, sides, and a second platter.',
    evidence: [/Recreation Wing/i, /kitchen/i],
  },
  {
    id: 'river-grounds',
    house: 'river',
    title: 'Riverside grounds',
    detail: riverGroundsDetail(),
    evidence: [/river frontage/i],
  },
  {
    id: 'ranch-kitchen',
    house: 'ranch',
    title: 'Main floor kitchen',
    detail: 'The main floor kitchen is the prep anchor for grill platters.',
    evidence: [/main floor holds the kitchen/i],
  },
  {
    id: 'ranch-casita',
    house: 'ranch',
    title: 'Detached casita prep hub',
    detail: 'The detached casita and its kitchenette are the prep hub for a second cook.',
    evidence: [/casita/i, /kitchenette/i],
  },
  {
    id: 'ranch-pergola',
    house: 'ranch',
    title: 'Fenced lawn and timber pergola',
    detail: ranchPergolaDetail(),
    evidence: [/timber pergola/i, /fenced yard/i, /hot tub/i],
  },
  {
    id: 'lindon-kitchen',
    house: 'lindon',
    title: 'Kitchen and coffee station',
    detail: 'Finish sides at the kitchen and coffee station. The listing publishes a coffee and tea station.',
    evidence: [/coffee and tea station/i, /full kitchen/i],
  },
  {
    id: 'lindon-grill',
    house: 'lindon',
    title: 'Published barbecue grill',
    detail: 'The listing publishes a barbecue grill. Keep it clear of porch siding.',
    evidence: [/Barbecue grill/i],
  },
  {
    id: 'lindon-porch',
    house: 'lindon',
    title: 'Fenced yard and covered front porch',
    detail: 'The fenced yard and the covered front porch are the outdoor dining edge.',
    evidence: [/Fenced yard/i, /Covered front porch/i],
  },
];

const STOP_SEEDS: readonly StopSeed[] = [
  {
    id: 'utah-valley-grocery',
    label: 'Utah Valley grocery search',
    corridor: 'Utah Valley',
    query: 'grocery store Utah Valley Utah',
    houses: GRILL_HOUSES,
  },
  {
    id: 'utah-valley-butcher',
    label: 'Utah Valley butcher search',
    corridor: 'Utah Valley',
    query: 'butcher shop Utah Valley Utah',
    houses: GRILL_HOUSES,
  },
  {
    id: 'heber-grocery',
    label: 'Heber grocery search',
    corridor: 'Heber',
    query: 'grocery store Heber Utah',
    houses: GRILL_HOUSES,
  },
  {
    id: 'heber-butcher',
    label: 'Heber butcher search',
    corridor: 'Heber',
    query: 'butcher shop Heber Utah',
    houses: GRILL_HOUSES,
  },
];

export function isGrillHouse(value: unknown): value is GrillHouse {
  return typeof value === 'string' && (GRILL_HOUSES as readonly string[]).includes(value);
}

export function isGrillMenu(value: unknown): value is GrillMenuId {
  return typeof value === 'string' && (GRILL_MENUS as readonly string[]).includes(value);
}

export function grillStorageKey(house: GrillHouse): string {
  return `${BACKYARD_GRILL_STORAGE_PREFIX}:${house}`;
}

export function grillScope(house: GrillHouse): HouseId[] {
  if (house === 'together') return ['river', 'ranch'];
  return [house];
}

export function grillSleeps(house: GrillHouse): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

export function partyOverOvernight(adults: number, kids: number, house: GrillHouse): boolean {
  return adults + kids > grillSleeps(house);
}

export function clampGrillCount(value: unknown, cap: number): number {
  const parsed = readInteger(value);
  const ceiling = Number.isFinite(cap) && cap > 0 ? Math.trunc(cap) : 0;
  if (parsed === null || parsed < 0) return 0;
  if (parsed > ceiling) return ceiling;
  return parsed;
}

export function emptyGrillSupplies(): GrillSupplies {
  return {
    bunsOrTortillas: 0,
    mainPortions: 0,
    foilSheets: 0,
    tongs: 0,
    skewers: 0,
    iceBags: 0,
    fuelChecks: 0,
    sideDishTrays: 0,
  };
}

export function sanitizeGrillText(value: unknown, house: GrillHouse, limit: number): string {
  if (typeof value !== 'string') return '';
  const scope = isGrillHouse(house) ? house : DEFAULT_GRILL_HOUSE;
  let text = value.replace(pricePattern(), ' ');
  text = text.replace(phonePattern(), ' ');
  text = text.replace(emailPattern(), ' ');
  text = text.replace(secretPattern(), ' ');
  text = text.replace(bookingPattern(), ' ');
  text = text.replace(starPattern(), ' ');
  text = text.replace(crossHousePattern(scope), ' ');
  text = text.replace(/\s+/g, ' ').trim().slice(0, limit).trim();
  if (!/[A-Za-z]/.test(text)) return '';
  if (textViolations(text, scope).length > 0) return '';
  return text;
}

export function textViolations(text: string, house: GrillHouse): string[] {
  const issues: string[] = [];
  if (pricePattern().test(text)) issues.push('price');
  if (phonePattern().test(text)) issues.push('phone');
  if (emailPattern().test(text)) issues.push('email');
  if (secretPattern().test(text)) issues.push('secret');
  if (bookingPattern().test(text)) issues.push('booking');
  if (starPattern().test(text)) issues.push('rating');
  if (crossHousePattern(house).test(text)) issues.push('cross-house');
  return issues;
}

export function estimateGrillSupplies(adults: number, kids: number, menu: GrillMenuId): GrillSupplies {
  const safeAdults = whole(adults);
  const safeKids = whole(kids);
  const people = safeAdults + safeKids;
  if (people <= 0) return emptyGrillSupplies();
  const shared = {
    tongs: Math.ceil(people / GUESTS_PER_TONG),
    iceBags: packs(people, GUESTS_PER_ICE_BAG),
    fuelChecks: 1,
  };
  switch (menu) {
    case 'classic_burgers_dogs':
      return {
        ...shared,
        bunsOrTortillas: safeAdults * CLASSIC_BUNS_PER_ADULT + safeKids * CLASSIC_BUNS_PER_KID,
        mainPortions: safeAdults * CLASSIC_MAINS_PER_ADULT + safeKids * CLASSIC_MAINS_PER_KID,
        foilSheets: packs(people, GUESTS_PER_FOIL_SHEET),
        skewers: 0,
        sideDishTrays: packs(people, GUESTS_PER_SIDE_TRAY),
      };
    case 'mountain_steak_trout':
      return {
        ...shared,
        bunsOrTortillas: 0,
        mainPortions: people,
        foilSheets: people * MOUNTAIN_FOIL_PER_GUEST,
        skewers: 0,
        sideDishTrays: packs(people, GUESTS_PER_SIDE_TRAY),
      };
    case 'grilled_fajita_taco':
      return {
        ...shared,
        bunsOrTortillas: people * FAJITA_TORTILLAS_PER_GUEST,
        mainPortions: safeAdults * FAJITA_MAINS_PER_ADULT + safeKids * FAJITA_MAINS_PER_KID,
        foilSheets: packs(people, GUESTS_PER_FOIL_SHEET),
        skewers: people * SKEWERS_PER_GUEST,
        sideDishTrays: packs(people, GUESTS_PER_SIDE_TRAY),
      };
    case 'veggie_mediterranean':
      return {
        ...shared,
        bunsOrTortillas: people * VEGGIE_PITAS_PER_GUEST,
        mainPortions: people,
        foilSheets: packs(people, GUESTS_PER_FOIL_SHEET),
        skewers: people * SKEWERS_PER_GUEST,
        sideDishTrays: packs(people, GUESTS_PER_VEGGIE_SIDE_TRAY),
      };
    default: {
      const exhaustive: never = menu;
      throw new Error(exhaustive);
    }
  }
}

export function grillMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query: query.trim() });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function createBackyardGrill(input: BackyardGrillInput = {}): BackyardGrillDraft {
  const house = isGrillHouse(input.house) ? input.house : DEFAULT_GRILL_HOUSE;
  const menu = isGrillMenu(input.menu) ? input.menu : DEFAULT_GRILL_MENU;
  const cap = grillSleeps(house);
  return {
    house,
    menu,
    adults: clampGrillCount(input.adults, cap),
    kids: clampGrillCount(input.kids, cap),
    roles: normalizeRoles(input.roles, house),
    checks: normalizeChecks(input.checks),
    note: sanitizeGrillText(input.note, house, NOTE_LIMIT),
  };
}

export function planBackyardGrill(input: BackyardGrillInput = {}): BackyardGrillPlan {
  const draft = createBackyardGrill(input);
  const sleeps = grillSleeps(draft.house);
  const headcount = draft.adults + draft.kids;
  const overOvernight = partyOverOvernight(draft.adults, draft.kids, draft.house);
  const quiet = quietBlock(draft.house);
  const roles = roleStates(draft);
  const checks = checkStates(draft, quiet.quietClock);
  const supplies = estimateGrillSupplies(draft.adults, draft.kids, draft.menu);
  const staging = stagePiecesFor(draft.house);
  const stops = stopsFor(draft.house);
  const plan: BackyardGrillPlan = {
    house: draft.house,
    label: GRILL_HOUSE_LABEL[draft.house],
    sleeps,
    menu: draft.menu,
    menuLabel: GRILL_MENU_LABEL[draft.menu],
    menuCue: voiced(draft.house, menuCue(draft.menu)),
    adults: draft.adults,
    kids: draft.kids,
    headcount,
    overOvernight,
    overnightNote: voiced(draft.house, overnightNote(sleeps, overOvernight)),
    quietHours: quiet.quietHours,
    quietClock: quiet.quietClock,
    quietReminder: voiced(draft.house, quiet.quietReminder),
    fireSafety: voiced(draft.house, GRILL_FIRE_SAFETY),
    checklistIntro: voiced(draft.house, checklistIntro(quiet.quietClock)),
    stagingIntro: voiced(draft.house, stagingIntroFor(draft.house)),
    groceryIntro: voiced(draft.house, groceryIntroFor(draft.house)),
    staging,
    supplies,
    stops,
    sundayNotice: GRILL_SUNDAY_NOTICE,
    roles,
    checks,
    note: draft.note,
    segments: plateSegments(draft.adults, draft.kids),
    readiness: readinessOf(roles, checks),
    sheet: '',
  };
  return { ...plan, sheet: captainSheet(plan) };
}

export function loadBackyardGrill(
  storage: BackyardGrillStorage | null | undefined,
  house: GrillHouse,
): { draft: BackyardGrillDraft; saved: boolean } {
  const fallback = createBackyardGrill({ house });
  if (!storage || !isGrillHouse(house)) return { draft: fallback, saved: false };
  let raw: string | null;
  try {
    raw = storage.getItem(grillStorageKey(house));
  } catch {
    return { draft: fallback, saved: false };
  }
  if (typeof raw !== 'string' || !raw.trim() || raw.length > MAX_STORAGE_CHARS) return { draft: fallback, saved: false };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { draft: fallback, saved: false };
    const record = parsed as Record<string, unknown>;
    if (record.v !== STORAGE_VERSION || record.house !== house) return { draft: fallback, saved: false };
    return { draft: createBackyardGrill(record), saved: true };
  } catch {
    return { draft: fallback, saved: false };
  }
}

export function saveBackyardGrill(storage: BackyardGrillStorage | null | undefined, draft: BackyardGrillDraft): void {
  if (!storage || !isGrillHouse(draft.house)) return;
  const clean = createBackyardGrill(draft);
  const payload = JSON.stringify({
    v: STORAGE_VERSION,
    house: clean.house,
    menu: clean.menu,
    adults: clean.adults,
    kids: clean.kids,
    roles: clean.roles,
    checks: clean.checks,
    note: clean.note,
  });
  try {
    storage.setItem(grillStorageKey(clean.house), payload);
  } catch {
    // The sheet on screen still works when storage is blocked or full.
  }
}

export function resetBackyardGrill(
  storage: BackyardGrillStorage | null | undefined,
  house: GrillHouse,
): BackyardGrillDraft {
  const fresh = createBackyardGrill({ house });
  if (!storage || !isGrillHouse(house)) return fresh;
  try {
    storage.removeItem(grillStorageKey(house));
  } catch {
    // A failed delete still returns the clean draft for the screen.
  }
  return fresh;
}

function riverGroundsDetail(): string {
  const bank = houseRules('river').some((row) => /watch kids/i.test(row.text));
  const watch = bank ? ' Watch kids near the bank.' : '';
  return `The listing publishes river frontage. These are riverside grounds. Supervise kids near moving river water.${watch} Keep food and trash locked up for canyon wildlife.`;
}

function ranchPergolaDetail(): string {
  const glass = houseRules('ranch').some((row) => /no glass/i.test(row.text));
  const seating = 'Seat people on the fenced lawn and the fenced yard under the timber pergola.';
  if (!glass) return seating;
  return `${seating} Keep glass away from the pergola hot tub.`;
}

function captainSheet(plan: BackyardGrillPlan): string {
  const supplies = plan.supplies;
  const lines = [
    GRILL_SHEET_HEADING,
    `House: ${plan.label}`,
    `Menu: ${plan.menuLabel}`,
    `Published overnight count: ${plan.sleeps}`,
    `Adults: ${plan.adults}`,
    `Kids: ${plan.kids}`,
    `Cookout headcount: ${plan.headcount}`,
    plan.overnightNote,
    plan.menuCue,
    '',
    'Patio, yard, and fire safety',
    plan.stagingIntro,
    ...plan.staging.flatMap((piece) => [piece.title, piece.detail]),
    plan.fireSafety,
    plan.quietReminder,
    '',
    'Portion counts only. A fuel check means look at the tank and the valve. No prices.',
    `Buns or tortillas: ${supplies.bunsOrTortillas}`,
    `Main portions: ${supplies.mainPortions}`,
    `Foil sheets: ${supplies.foilSheets}`,
    `Tongs: ${supplies.tongs}`,
    `Skewers: ${supplies.skewers}`,
    `Ice bags: ${supplies.iceBags}`,
    `Propane or fuel checks: ${supplies.fuelChecks}`,
    `Side-dish trays: ${supplies.sideDishTrays}`,
    '',
    'Cookout roles',
    ...plan.roles.map((role) => `${role.label}: ${role.name || 'Unassigned'} (${role.ready ? 'ready' : 'open'})`),
    '',
    'Pre-grill and post-grill safety',
    plan.checklistIntro,
    ...plan.checks.map((check) => `${check.label}: ${check.checked ? 'yes' : 'not yet'}`),
    '',
    'Grocery and butcher map searches',
    plan.groceryIntro,
    GRILL_STOP_HONESTY,
    ...plan.stops.flatMap((stop) => [stop.label, stop.corridor, stop.url]),
    '',
    'Sunday',
    plan.sundayNotice,
    '',
    'Note',
    plan.note || 'None',
    '',
    GRILL_SHEET_CLOSING,
  ];
  return lines.join('\n');
}

function stagePiecesFor(house: GrillHouse): GrillStagePiece[] {
  const scope = new Set(grillScope(house));
  return STAGE_SEEDS.flatMap((seed) => {
    if (!scope.has(seed.house) || !citesAll(seed.house, seed.evidence)) return [];
    const title = voiced(house, seed.title);
    const detail = voiced(house, seed.detail);
    if (!title || !detail) return [];
    return [{ id: seed.id, title, detail }];
  });
}

function stopsFor(house: GrillHouse): GrillStop[] {
  return STOP_SEEDS.filter((seed) => seed.houses.includes(house) && safeQuery(seed.query)).map((seed) => ({
    id: seed.id,
    label: seed.label,
    corridor: seed.corridor,
    query: seed.query,
    url: grillMapsSearchUrl(seed.query),
    honesty: GRILL_STOP_HONESTY,
  }));
}

function roleStates(draft: BackyardGrillDraft): GrillRoleState[] {
  return GRILL_ROLES.map((id) => ({
    id,
    label: GRILL_ROLE_LABEL[id],
    name: draft.roles[id].name,
    ready: draft.roles[id].ready,
  }));
}

function checkStates(draft: BackyardGrillDraft, clock: string): GrillCheckState[] {
  return GRILL_CHECKS.map((id) => ({
    id,
    label: id === 'quiet_hours_by_10' && clock ? `Outdoor cooking and music inside quiet hours (${clock})` : GRILL_CHECK_LABEL[id],
    checked: draft.checks[id],
  }));
}

function plateSegments(adults: number, kids: number): PlateSegment[] {
  return [
    { id: 'adults', label: 'Adult plates', count: adults, tone: 'gold' },
    { id: 'kids', label: 'Kid plates', count: kids, tone: 'glacier' },
  ];
}

function readinessOf(roles: readonly GrillRoleState[], checks: readonly GrillCheckState[]): { ready: number; open: number } {
  const ready = roles.filter((role) => role.ready).length + checks.filter((check) => check.checked).length;
  const total = roles.length + checks.length;
  return { ready, open: total - ready };
}

function overnightNote(sleeps: number, over: boolean): string {
  if (over) {
    return `This cookout headcount is above the published overnight count of ${sleeps}. Plan the plates for everyone eating, and keep the overnight stay inside that published count.`;
  }
  return `This cookout headcount fits the published overnight count of ${sleeps}.`;
}

function checklistIntro(clock: string): string {
  if (!clock) return GRILL_CHECKLIST_LEAD;
  return `${GRILL_CHECKLIST_LEAD} On the clock, quiet hours are ${clock}.`;
}

function menuCue(menu: GrillMenuId): string {
  switch (menu) {
    case 'classic_burgers_dogs':
      return `Count ${countNoun(CLASSIC_BUNS_PER_ADULT, 'bun', 'buns')} and ${countNoun(CLASSIC_MAINS_PER_ADULT, 'main portion', 'main portions')} for each adult, and ${countNoun(CLASSIC_BUNS_PER_KID, 'bun', 'buns')} and ${countNoun(CLASSIC_MAINS_PER_KID, 'main portion', 'main portions')} for each kid.`;
    case 'mountain_steak_trout':
      return `Count one steak or trout portion and ${countNoun(MOUNTAIN_FOIL_PER_GUEST, 'foil packet', 'foil packets')} per person.`;
    case 'grilled_fajita_taco':
      return `Count ${countNoun(FAJITA_TORTILLAS_PER_GUEST, 'tortilla', 'tortillas')} per person, ${countNoun(FAJITA_MAINS_PER_ADULT, 'main portion', 'main portions')} for each adult, and ${countNoun(FAJITA_MAINS_PER_KID, 'main portion', 'main portions')} for each kid, plus skewers.`;
    case 'veggie_mediterranean':
      return `Count ${countNoun(VEGGIE_PITAS_PER_GUEST, 'pita', 'pitas')} and ${countNoun(SKEWERS_PER_GUEST, 'skewer', 'skewers')} per person, with side-dish trays for the vegetable platters.`;
    default: {
      const exhaustive: never = menu;
      return exhaustive;
    }
  }
}

function stagingIntroFor(house: GrillHouse): string {
  if (house === 'river') {
    return 'Stage the cookout from the Main Lodge kitchen and the Recreation Wing kitchen, then use the riverside grounds.';
  }
  if (house === 'ranch') {
    return 'Prep in the main floor kitchen and the detached casita, then seat the group on the fenced lawn.';
  }
  if (house === 'lindon') {
    return 'The published barbecue grill, the fenced yard, and the covered front porch are the outdoor cookout.';
  }
  return 'Dual-house reunion cookout for the Provo Canyon River House and the Utah Mountain Ranch.';
}

function groceryIntroFor(house: GrillHouse): string {
  if (house === 'together') {
    return 'Grocery and butcher runs are map searches for the Provo Canyon River House and the Utah Mountain Ranch. Look at Heber and at Utah Valley. Nothing here lists a price or a phone number.';
  }
  if (house === 'river') {
    return 'Grocery and butcher runs are map searches for Heber and Utah Valley. Nothing here lists a price or a phone number.';
  }
  return 'Grocery and butcher runs are map searches across Utah Valley and Heber. Nothing here lists a price or a phone number.';
}

function quietBlock(house: GrillHouse): { quietHours: string; quietClock: string; quietReminder: string } {
  const sentences = grillScope(house)
    .map((id) => quietHoursSentence(id).trim())
    .filter((line) => line.length > 0);
  const unique = [...new Set(sentences)];
  const quietHours = unique.join(' ');
  const quietClock = formatQuietClock(unique[0] ?? '');
  const clockLine = quietClock ? `On the clock, quiet hours are ${quietClock}.` : '';
  const music = 'Keep outdoor cooking and music inside quiet hours.';
  return {
    quietHours,
    quietClock,
    quietReminder: [quietHours, clockLine, music].filter((line) => line.length > 0).join(' '),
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

function normalizeRoles(value: unknown, house: GrillHouse): Record<GrillRoleId, GrillAssignment> {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const roles = {} as Record<GrillRoleId, GrillAssignment>;
  for (const id of GRILL_ROLES) {
    const row = source[id];
    const record = row && typeof row === 'object' ? (row as Record<string, unknown>) : {};
    roles[id] = {
      name: sanitizeGrillText(record.name, house, CAPTAIN_LIMIT),
      ready: record.ready === true,
    };
  }
  return roles;
}

function normalizeChecks(value: unknown): Record<GrillCheckId, boolean> {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const checks = {} as Record<GrillCheckId, boolean>;
  for (const id of GRILL_CHECKS) checks[id] = source[id] === true;
  return checks;
}

function citesAll(house: HouseId, evidence: readonly RegExp[]): boolean {
  const blob = listingBlob(house);
  return evidence.every((pattern) => pattern.test(blob));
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

function voiced(house: GrillHouse, text: string): string {
  const clean = text.trim();
  if (!clean || voicePattern(house).test(clean)) return '';
  return clean;
}

function countNoun(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function whole(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.trunc(value);
}

function packs(count: number, size: number): number {
  if (count <= 0 || size <= 0) return 0;
  return Math.ceil(count / size);
}

function safeQuery(query: string): boolean {
  if (!query.trim() || /\d/.test(query)) return false;
  if (pricePattern().test(query) || phonePattern().test(query) || emailPattern().test(query)) return false;
  if (/\d+\s+\w+\s+(?:st|street|ave|avenue|rd|road|blvd)\b/i.test(query)) return false;
  return true;
}

function readInteger(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

function voicePattern(house: GrillHouse): RegExp {
  return new RegExp(forbiddenSource(house), 'i');
}

function crossHousePattern(house: GrillHouse): RegExp {
  return new RegExp(forbiddenSource(house), 'gi');
}

function forbiddenSource(house: GrillHouse): string {
  if (house === 'river') return '\\bfenced\\s+yards?\\b|\\bfenced\\s+lawns?\\b|\\blindon\\s+house\\b';
  if (house === 'ranch') return '\\bsaunas?\\b|\\briverfront\\b|\\briver\\s+frontage\\b|\\bev\\s+chargers?\\b|\\blindon\\s+house\\b';
  if (house === 'lindon') return '\\bhot\\s+tubs?\\b|\\bsaunas?\\b|\\bcasitas?\\b|\\brecreation\\s+wing\\b|\\briver\\s+frontage\\b|\\briverfront\\b';
  return "\\blindon(?:['\u2019]s)?(?:\\s+house)?\\b";
}

function pricePattern(): RegExp {
  return new RegExp(`\\${DOLLAR}\\s?\\d[\\d,]*(?:\\.\\d+)?|\\b\\d[\\d,]*(?:\\.\\d+)?\\s*(?:dollars|usd)\\b`, 'gi');
}

function phonePattern(): RegExp {
  return /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;
}

function emailPattern(): RegExp {
  return /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
}

function secretPattern(): RegExp {
  return /\b(?:door|gate|entry|lock|pin|access)\s+codes?(?:\s*[:#-]?\s*\d+)?\b|\bpasscodes?(?:\s*[:#-]?\s*\d+)?\b|\bcodes?\s*[:#-]?\s*\d{3,}\b|\bwi-?fi(?:\s+passwords?)?\b|\bpasswords?\b/gi;
}

function bookingPattern(): RegExp {
  return /\b(?:book\s+now|instantly\s+book|pay\s+now|we\s+will\s+charge)\b/gi;
}

function starPattern(): RegExp {
  return /\b(?:rated\s+)?\d(?:\.\d)?\s*stars?\b|\brated\s+\d(?:\.\d)?\b/gi;
}
