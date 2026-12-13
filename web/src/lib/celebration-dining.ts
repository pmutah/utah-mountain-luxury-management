/**
 * Group meal rotation and in-house celebration dining for a stay.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. Kitchen sentences come from
 * `kitchenLine`. The Sunday shopping line is `SUNDAY_HOURS_REMINDER` itself.
 * Outdoor and kitchen pieces are read from the published house profile, so a sauna,
 * a pergola, or a grill is named only when that listing already says so.
 *
 * The board is a planning note for the families or for Nora. It does not place an
 * order, hold a table, or quote a price. Pure functions never touch the DOM.
 * Persistence goes through a Storage-shaped adapter and swallows quota and privacy errors.
 */

import { houseProfile } from './house-catalog';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import { kitchenLine, PROVISION_HOUSE_LABEL, SUNDAY_HOURS_REMINDER } from './canyon-provisions';
import type { HouseId } from './market/types';

export const CELEBRATION_STORAGE_PREFIX = 'uml-celebration-dining-v1';

export const CELEBRATION_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export type CelebrationHouse = (typeof CELEBRATION_HOUSES)[number];

export const CELEBRATION_OCCASIONS = [
  'family_reunion',
  'ski_weekend',
  'wedding_gathering',
  'corporate_retreat',
  'holiday_table',
] as const;

export type CelebrationOccasion = (typeof CELEBRATION_OCCASIONS)[number];

export const CELEBRATION_MEAL_STYLES = [
  'welcome_grazing',
  'hearth_supper',
  'long_table_dinner',
  'morning_brunch',
  'outdoor_grill',
  'catered_drop_off',
] as const;

export type CelebrationMealStyle = (typeof CELEBRATION_MEAL_STYLES)[number];

export const CELEBRATION_DIETARY_NEEDS = [
  'gluten_free',
  'dairy_free',
  'vegetarian',
  'nut_free',
  'kid_friendly',
] as const;

export type CelebrationDietaryNeed = (typeof CELEBRATION_DIETARY_NEEDS)[number];

export const CELEBRATION_MEAL_SLOTS = ['dinner', 'breakfast'] as const;

export type CelebrationMealSlot = (typeof CELEBRATION_MEAL_SLOTS)[number];

export const CELEBRATION_OCCASION_LABEL: Record<CelebrationOccasion, string> = {
  family_reunion: 'Family reunion',
  ski_weekend: 'Ski weekend',
  wedding_gathering: 'Wedding gathering',
  corporate_retreat: 'Corporate retreat',
  holiday_table: 'Holiday table',
};

export const CELEBRATION_MEAL_STYLE_LABEL: Record<CelebrationMealStyle, string> = {
  welcome_grazing: 'Welcome grazing',
  hearth_supper: 'Hearth supper',
  long_table_dinner: 'Long-table dinner',
  morning_brunch: 'Morning brunch',
  outdoor_grill: 'Outdoor grill',
  catered_drop_off: 'Catered drop-off',
};

export const CELEBRATION_DIETARY_LABEL: Record<CelebrationDietaryNeed, string> = {
  gluten_free: 'Gluten free',
  dairy_free: 'Dairy free',
  vegetarian: 'Vegetarian',
  nut_free: 'Nut free',
  kid_friendly: 'Kid friendly',
};

export const MIN_CELEBRATION_NIGHTS = 2;
export const MAX_CELEBRATION_NIGHTS = 5;
export const DEFAULT_CELEBRATION_NIGHTS = 3;
export const HOST_NAME_LIMIT = 48;
export const MENU_NOTE_LIMIT = 180;

export const CELEBRATION_BRIEF_HEADING = 'Group meal and caterer brief';
export const CELEBRATION_BRIEF_CLOSING = 'This brief does not place an order or hold a table.';
export const CELEBRATION_BRIEF_SHARE = 'Paste it into the family text or send it to Nora.';

const UNASSIGNED_HOST = 'Unassigned';
const STORAGE_VERSION = 1;
const MAX_STORAGE_CHARS = 20000;
const DOLLAR = String.fromCharCode(36);

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export type DietaryCounts = Record<CelebrationDietaryNeed, number>;

export type SlotPlan = {
  host: string;
  style: CelebrationMealStyle;
  note: string;
  sundayPrep: boolean;
};

export type RotationNight = {
  night: number;
  dinner: SlotPlan;
  breakfast: SlotPlan;
};

export type CelebrationBoard = {
  house: CelebrationHouse;
  occasion: CelebrationOccasion;
  nights: number;
  partySize: number;
  arrivalDate: string | null;
  sundayShopping: boolean;
  dietary: DietaryCounts;
  rotation: readonly RotationNight[];
};

export type CelebrationInput = {
  house?: unknown;
  occasion?: unknown;
  nights?: unknown;
  partySize?: unknown;
  arrivalDate?: unknown;
  sundayShopping?: unknown;
  dietary?: unknown;
  rotation?: unknown;
};

/** The get, set, and remove methods a browser store provides. Failures stay inside the loaders. */
export type CelebrationStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type DiningFeatures = {
  fireplace: boolean;
  twoKitchens: boolean;
  grill: boolean;
  pergola: boolean;
  barrelSauna: boolean;
  hotTub: boolean;
  riverFrontage: boolean;
  fencedYard: boolean;
  lawn: boolean;
  coffee: boolean;
  diningTable: boolean;
  island: boolean;
  cateringKitchen: boolean;
};

export type HouseDiningFacts = {
  house: HouseId;
  label: string;
  sleeps: number;
  setting: string;
  kitchenItems: readonly string[];
  groundsItems: readonly string[];
  features: DiningFeatures;
  waterCaution: string | null;
  checkIn: string;
  checkOut: string;
};

export type CelebrationContext = {
  house: CelebrationHouse;
  label: string;
  sleeps: number;
  checkIn: string;
  checkOut: string;
  kitchen: string;
  grounds: string;
  setting: string;
  houses: readonly HouseDiningFacts[];
};

export type HostShare = {
  host: string;
  assigned: boolean;
  dinners: number;
  breakfasts: number;
  meals: number;
};

export type ClockRow = { label: string; clock: string };

export function isCelebrationHouse(value: unknown): value is CelebrationHouse {
  return typeof value === 'string' && (CELEBRATION_HOUSES as readonly string[]).includes(value);
}

export function isCelebrationOccasion(value: unknown): value is CelebrationOccasion {
  return typeof value === 'string' && (CELEBRATION_OCCASIONS as readonly string[]).includes(value);
}

export function isCelebrationMealStyle(value: unknown): value is CelebrationMealStyle {
  return typeof value === 'string' && (CELEBRATION_MEAL_STYLES as readonly string[]).includes(value);
}

export function isCelebrationDietaryNeed(value: unknown): value is CelebrationDietaryNeed {
  return typeof value === 'string' && (CELEBRATION_DIETARY_NEEDS as readonly string[]).includes(value);
}

export function isCelebrationMealSlot(value: unknown): value is CelebrationMealSlot {
  return typeof value === 'string' && (CELEBRATION_MEAL_SLOTS as readonly string[]).includes(value);
}

export function celebrationHouseLabel(house: CelebrationHouse): string {
  return PROVISION_HOUSE_LABEL[house];
}

/** Published sleep count. Together is the Ranch plus the River, never a third copy of the sum. */
export function celebrationSleeps(house: CelebrationHouse): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

export function celebrationStorageKey(house: CelebrationHouse): string {
  return `${CELEBRATION_STORAGE_PREFIX}:${house}`;
}

export function celebrationTextViolations(text: string): string[] {
  const hits: string[] = [];
  if (text.includes(DOLLAR)) hits.push('price');
  if (/\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/.test(text)) hits.push('phone');
  if (/door\s*code/i.test(text)) hits.push('door-code');
  if (/wi-?fi|\bwifi\b/i.test(text)) hits.push('wifi');
  if (/password/i.test(text)) hits.push('password');
  if (/book now|instantly book|pay now/i.test(text)) hits.push('booking');
  return hits;
}

export function isCelebrationPublic(text: string): boolean {
  return text.trim().length > 0 && celebrationTextViolations(text).length === 0;
}

export function publicMealText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max > 0 ? max : 0;
  const text = value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit);
  if (!isCelebrationPublic(text)) return '';
  return text;
}

export function parseIsoDate(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return value;
}

export function addIsoDays(iso: string, days: number): string | null {
  const parsed = parseIsoDate(iso);
  if (!parsed || !Number.isInteger(days)) return null;
  const [year, month, day] = parsed.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const nextYear = date.getUTCFullYear();
  const nextMonth = String(date.getUTCMonth() + 1).padStart(2, '0');
  const nextDay = String(date.getUTCDate()).padStart(2, '0');
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

export function isSunday(iso: string): boolean {
  const parsed = parseIsoDate(iso);
  if (!parsed) return false;
  const [year, month, day] = parsed.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() === 0;
}

export function formatCelebrationDate(iso: string): string | null {
  const parsed = parseIsoDate(iso);
  if (!parsed) return null;
  const [year, month, day] = parsed.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = WEEKDAYS[date.getUTCDay()] ?? '';
  const monthName = MONTHS[date.getUTCMonth()] ?? '';
  if (!weekday || !monthName) return null;
  return `${weekday}, ${monthName} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

/**
 * Dinner is that overnight's evening (arrival plus night index, starting at zero).
 * Breakfast is the next morning, including checkout morning on the last night.
 */
export function slotDate(arrival: string | null, night: number, slot: CelebrationMealSlot): string | null {
  if (!arrival || !Number.isInteger(night) || night < 1) return null;
  const offset = slot === 'dinner' ? night - 1 : night;
  return addIsoDays(arrival, offset);
}

export function slotLabel(night: number, nights: number, slot: CelebrationMealSlot): string {
  if (slot === 'dinner' && night === 1) return 'Arrival dinner';
  if (slot === 'breakfast' && night === nights) return 'Checkout breakfast';
  if (slot === 'breakfast') return 'Morning breakfast';
  return 'Evening dinner';
}

export function joinHouseClocks(rows: readonly ClockRow[]): string {
  const first = rows[0];
  if (!first || !isCelebrationPublic(first.clock)) return '';
  const same = rows.every((row) => row.clock === first.clock);
  if (same) return first.clock;
  return rows
    .filter((row) => isCelebrationPublic(row.clock) && isCelebrationPublic(row.label))
    .map((row) => `${row.label} ${row.clock}`)
    .join(', ');
}

export function clampCelebrationNights(value: unknown): number {
  if (value === undefined || value === null || value === '') return DEFAULT_CELEBRATION_NIGHTS;
  const parsed = readInteger(value);
  if (parsed === null) return DEFAULT_CELEBRATION_NIGHTS;
  if (parsed < MIN_CELEBRATION_NIGHTS) return MIN_CELEBRATION_NIGHTS;
  if (parsed > MAX_CELEBRATION_NIGHTS) return MAX_CELEBRATION_NIGHTS;
  return parsed;
}

export function clampCelebrationParty(house: CelebrationHouse, value: unknown): number {
  const sleeps = celebrationSleeps(house);
  if (value === undefined || value === null || value === '') return sleeps;
  const parsed = readInteger(value);
  if (parsed === null) return sleeps;
  if (parsed < 1) return 1;
  if (parsed > sleeps) return sleeps;
  return parsed;
}

export function defaultMealStyle(
  occasion: CelebrationOccasion,
  slot: CelebrationMealSlot,
  night: number,
  nights: number,
): CelebrationMealStyle {
  if (slot === 'breakfast') return 'morning_brunch';
  switch (occasion) {
    case 'family_reunion':
      return night === 1 ? 'welcome_grazing' : 'long_table_dinner';
    case 'ski_weekend':
      return 'hearth_supper';
    case 'wedding_gathering':
      if (night === 1) return 'welcome_grazing';
      if (night === nights) return 'long_table_dinner';
      return 'catered_drop_off';
    case 'corporate_retreat':
      return 'catered_drop_off';
    case 'holiday_table':
      return night === nights ? 'hearth_supper' : 'long_table_dinner';
    default: {
      const exhaustive: never = occasion;
      return exhaustive;
    }
  }
}

export function houseDiningFacts(house: HouseId): HouseDiningFacts {
  const stay = houseStay(house);
  const setting = stayPublic(houseProfile(house).setting);
  return {
    house,
    label: PROVISION_HOUSE_LABEL[house],
    sleeps: SLEEPS[house],
    setting,
    kitchenItems: kitchenItems(house),
    groundsItems: groundsItems(house),
    features: featuresOf(house),
    waterCaution: waterCaution(house),
    checkIn: stayPublic(stay.checkIn),
    checkOut: stayPublic(stay.checkOut),
  };
}

export function celebrationContext(house: CelebrationHouse): CelebrationContext {
  const ids: HouseId[] = house === 'together' ? ['ranch', 'river'] : [house];
  const houses = ids.map((id) => houseDiningFacts(id));
  const grounds = houses.map((row) => groundsLine(row)).join('\n');
  const setting = houses
    .map((row) => row.setting)
    .filter((line) => line.length > 0)
    .join(' ');
  return {
    house,
    label: celebrationHouseLabel(house),
    sleeps: celebrationSleeps(house),
    checkIn: joinHouseClocks(houses.map((row) => ({ label: row.label, clock: row.checkIn }))),
    checkOut: joinHouseClocks(houses.map((row) => ({ label: row.label, clock: row.checkOut }))),
    kitchen: kitchenLine(house),
    grounds,
    setting,
    houses,
  };
}

export function groundsLine(facts: HouseDiningFacts): string {
  if (facts.groundsItems.length === 0) return `${facts.label}: the listing does not publish an outdoor dining list.`;
  return `${facts.label}: ${facts.groundsItems.join(' · ')}`;
}

export function mealStyleCue(house: CelebrationHouse, style: CelebrationMealStyle): string {
  return celebrationContext(house)
    .houses.map((facts) => cueFor(facts, style))
    .join(' ');
}

export function createCelebrationBoard(draft?: CelebrationInput): CelebrationBoard {
  const house = isCelebrationHouse(draft?.house) ? draft.house : 'river';
  const occasion = isCelebrationOccasion(draft?.occasion) ? draft.occasion : 'family_reunion';
  const nights = clampCelebrationNights(draft?.nights);
  const partySize = clampCelebrationParty(house, draft?.partySize);
  return {
    house,
    occasion,
    nights,
    partySize,
    arrivalDate: parseIsoDate(draft?.arrivalDate),
    sundayShopping: draft?.sundayShopping === true,
    dietary: normalizeDietary(draft?.dietary, partySize),
    rotation: buildRotation(occasion, nights, draft?.rotation),
  };
}

export function setOccasion(board: CelebrationBoard, occasion: unknown): CelebrationBoard {
  if (!isCelebrationOccasion(occasion)) return board;
  if (occasion === board.occasion) return board;
  return applyOccasionStyles({ ...board, occasion });
}

export function setNights(board: CelebrationBoard, nights: unknown): CelebrationBoard {
  return createCelebrationBoard({ ...board, nights, rotation: board.rotation });
}

export function setPartySize(board: CelebrationBoard, partySize: unknown): CelebrationBoard {
  const next = clampCelebrationParty(board.house, partySize);
  return { ...board, partySize: next, dietary: normalizeDietary(board.dietary, next) };
}

export function setArrivalDate(board: CelebrationBoard, value: unknown): CelebrationBoard {
  return { ...board, arrivalDate: parseIsoDate(value) };
}

export function setSundayShopping(board: CelebrationBoard, value: boolean): CelebrationBoard {
  return { ...board, sundayShopping: value === true };
}

export function setDietaryCount(board: CelebrationBoard, need: unknown, value: unknown): CelebrationBoard {
  if (!isCelebrationDietaryNeed(need)) return board;
  return { ...board, dietary: { ...board.dietary, [need]: clampCount(value, board.partySize) } };
}

export function updateMealSlot(
  board: CelebrationBoard,
  night: number,
  slot: unknown,
  patch: { host?: unknown; style?: unknown; note?: unknown; sundayPrep?: unknown },
): CelebrationBoard {
  if (!Number.isInteger(night) || !isCelebrationMealSlot(slot)) return board;
  const index = board.rotation.findIndex((row) => row.night === night);
  if (index < 0) return board;
  const current = board.rotation[index]?.[slot];
  if (!current) return board;
  const nextSlot: SlotPlan = {
    host: patch.host === undefined ? current.host : publicMealText(patch.host, HOST_NAME_LIMIT),
    style: patch.style === undefined ? current.style : isCelebrationMealStyle(patch.style) ? patch.style : current.style,
    note: patch.note === undefined ? current.note : publicMealText(patch.note, MENU_NOTE_LIMIT),
    sundayPrep: patch.sundayPrep === undefined ? current.sundayPrep : patch.sundayPrep === true,
  };
  const rotation = board.rotation.map((row, rowIndex) => (rowIndex === index ? { ...row, [slot]: nextSlot } : row));
  return { ...board, rotation };
}

export function applyOccasionStyles(board: CelebrationBoard): CelebrationBoard {
  return {
    ...board,
    rotation: board.rotation.map((night) => ({
      ...night,
      dinner: { ...night.dinner, style: defaultMealStyle(board.occasion, 'dinner', night.night, board.nights) },
      breakfast: { ...night.breakfast, style: defaultMealStyle(board.occasion, 'breakfast', night.night, board.nights) },
    })),
  };
}

export function hostShares(board: CelebrationBoard): HostShare[] {
  const map = new Map<string, HostShare>();
  for (const night of board.rotation) {
    for (const slot of CELEBRATION_MEAL_SLOTS) {
      const plan = night[slot];
      const assigned = plan.host.trim().length > 0;
      const key = assigned ? plan.host.toLocaleLowerCase() : '';
      const current = map.get(key) ?? {
        host: assigned ? plan.host : UNASSIGNED_HOST,
        assigned,
        dinners: 0,
        breakfasts: 0,
        meals: 0,
      };
      if (slot === 'dinner') current.dinners += 1;
      else current.breakfasts += 1;
      current.meals = current.dinners + current.breakfasts;
      map.set(key, current);
    }
  }
  return [...map.values()].sort((a, b) => b.meals - a.meals || a.host.localeCompare(b.host));
}

export function rotationBalance(board: CelebrationBoard): { even: boolean; line: string } {
  const named = hostShares(board).filter((row) => row.assigned);
  if (named.length === 0) {
    return { even: false, line: 'Name a host family on each meal so the cooking splits fairly.' };
  }
  if (named.length === 1) {
    return { even: false, line: 'One host family is named. Add the other families to split the board.' };
  }
  const meals = named.map((row) => row.meals);
  const gap = Math.max(...meals) - Math.min(...meals);
  if (gap <= 1) return { even: true, line: 'The named hosts are within one meal of each other.' };
  return {
    even: false,
    line: 'The rotation is uneven. Shift a meal so the host families stay within one meal of each other.',
  };
}

export function sundayMealRefs(board: CelebrationBoard): string[] {
  const refs: string[] = [];
  for (const night of board.rotation) {
    for (const slot of CELEBRATION_MEAL_SLOTS) {
      const plan = night[slot];
      const date = slotDate(board.arrivalDate, night.night, slot);
      const datedSunday = date ? isSunday(date) : false;
      if (!plan.sundayPrep && !datedSunday) continue;
      const when = date ? formatCelebrationDate(date) : null;
      refs.push(`Night ${night.night} ${slotLabel(night.night, board.nights, slot)} · ${when ?? 'date open'}`);
    }
  }
  return refs;
}

export function boardHasSunday(board: CelebrationBoard): boolean {
  return board.sundayShopping || sundayMealRefs(board).length > 0;
}

export function celebrationBrief(board: CelebrationBoard): string {
  const clean = createCelebrationBoard(board);
  const context = celebrationContext(clean.house);
  const lines: string[] = [
    CELEBRATION_BRIEF_HEADING,
    `House: ${context.label}`,
    `Sleeps ${context.sleeps}`,
    `Party: ${clean.partySize} of ${context.sleeps} guests`,
    `Occasion: ${CELEBRATION_OCCASION_LABEL[clean.occasion]}`,
    `Nights: ${clean.nights}`,
  ];
  if (context.checkIn) lines.push(`Check-in ${context.checkIn}.`);
  if (context.checkOut) lines.push(`Check-out ${context.checkOut}.`);
  if (clean.arrivalDate) {
    const arrival = formatCelebrationDate(clean.arrivalDate);
    if (arrival) lines.push(`Arrival date: ${arrival}`);
  }
  lines.push('', 'Kitchen', context.kitchen);
  for (const row of context.houses) {
    if (row.kitchenItems.length > 0) lines.push(`${row.label} kitchen list: ${row.kitchenItems.join(' · ')}`);
  }
  lines.push('', 'Grounds');
  for (const row of context.houses) {
    lines.push(groundsLine(row));
    if (row.waterCaution) lines.push(row.waterCaution);
  }
  if (context.setting) lines.push('', 'Setting', context.setting);
  lines.push('', 'Dietary headcount', 'One guest can count in more than one row.');
  for (const need of CELEBRATION_DIETARY_NEEDS) lines.push(`${CELEBRATION_DIETARY_LABEL[need]}: ${clean.dietary[need]}`);
  lines.push('', 'How this house cooks');
  for (const style of usedStyles(clean)) {
    lines.push(CELEBRATION_MEAL_STYLE_LABEL[style]);
    lines.push(mealStyleCue(clean.house, style));
  }
  lines.push('', 'Night by night');
  for (const night of clean.rotation) {
    lines.push(`Night ${night.night}`);
    for (const slot of CELEBRATION_MEAL_SLOTS) lines.push(...slotLines(clean, night, slot));
    lines.push('');
  }
  const balance = rotationBalance(clean);
  lines.push('Cooking rotation', balance.line);
  for (const share of hostShares(clean)) {
    lines.push(
      `${share.host}: ${share.dinners} ${share.dinners === 1 ? 'dinner' : 'dinners'}, ${share.breakfasts} ${share.breakfasts === 1 ? 'breakfast' : 'breakfasts'}`,
    );
  }
  if (boardHasSunday(clean)) {
    lines.push('', 'Sunday prep');
    if (clean.sundayShopping) lines.push('Sunday shopping is on this board.');
    for (const ref of sundayMealRefs(clean)) lines.push(ref);
    lines.push(SUNDAY_HOURS_REMINDER);
  }
  lines.push('', CELEBRATION_BRIEF_CLOSING, CELEBRATION_BRIEF_SHARE);
  return scrubBrief(lines.join('\n'));
}

export function loadCelebrationBoard(storage: CelebrationStorage | null | undefined, house: CelebrationHouse): CelebrationBoard {
  const fallback = createCelebrationBoard({ house });
  if (!storage || !isCelebrationHouse(house)) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(celebrationStorageKey(house));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || !raw.trim() || raw.length > MAX_STORAGE_CHARS) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== STORAGE_VERSION || record.house !== house) return fallback;
    return createCelebrationBoard(record);
  } catch {
    return fallback;
  }
}

export function saveCelebrationBoard(storage: CelebrationStorage | null | undefined, board: CelebrationBoard): void {
  if (!storage || !isCelebrationHouse(board.house)) return;
  const clean = createCelebrationBoard(board);
  const payload = JSON.stringify({
    v: STORAGE_VERSION,
    house: clean.house,
    occasion: clean.occasion,
    nights: clean.nights,
    partySize: clean.partySize,
    arrivalDate: clean.arrivalDate,
    sundayShopping: clean.sundayShopping,
    dietary: clean.dietary,
    rotation: clean.rotation,
  });
  try {
    storage.setItem(celebrationStorageKey(clean.house), payload);
  } catch {
    // The board on screen still works when storage is blocked or full.
  }
}

export function resetCelebrationBoard(storage: CelebrationStorage | null | undefined, house: CelebrationHouse): CelebrationBoard {
  const fresh = createCelebrationBoard({ house });
  if (!storage || !isCelebrationHouse(house)) return fresh;
  try {
    storage.removeItem(celebrationStorageKey(house));
  } catch {
    // A failed delete still returns the clean board for the screen.
  }
  return fresh;
}

function stayPublic(text: string): string {
  const line = text.trim();
  return isCelebrationPublic(line) ? line : '';
}

function readInteger(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

function clampCount(value: unknown, party: number): number {
  const parsed = readInteger(value);
  if (parsed === null || parsed < 1) return 0;
  if (parsed > party) return party;
  return parsed;
}

function emptyDietary(): DietaryCounts {
  return { gluten_free: 0, dairy_free: 0, vegetarian: 0, nut_free: 0, kid_friendly: 0 };
}

function normalizeDietary(value: unknown, party: number): DietaryCounts {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const counts = emptyDietary();
  for (const need of CELEBRATION_DIETARY_NEEDS) counts[need] = clampCount(source[need], party);
  return counts;
}

function normalizeSlot(value: unknown, fallback: CelebrationMealStyle): SlotPlan {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    host: publicMealText(raw.host, HOST_NAME_LIMIT),
    style: isCelebrationMealStyle(raw.style) ? raw.style : fallback,
    note: publicMealText(raw.note, MENU_NOTE_LIMIT),
    sundayPrep: raw.sundayPrep === true,
  };
}

function buildRotation(occasion: CelebrationOccasion, nights: number, raw: unknown): RotationNight[] {
  const rows = Array.isArray(raw) ? raw : [];
  const rotation: RotationNight[] = [];
  for (let index = 0; index < nights; index += 1) {
    const source = rows[index] && typeof rows[index] === 'object' ? (rows[index] as Record<string, unknown>) : {};
    const night = index + 1;
    rotation.push({
      night,
      dinner: normalizeSlot(source.dinner, defaultMealStyle(occasion, 'dinner', night, nights)),
      breakfast: normalizeSlot(source.breakfast, defaultMealStyle(occasion, 'breakfast', night, nights)),
    });
  }
  return rotation;
}

function profileBlob(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    profile.setting,
  ].join('\n');
}

function featuresOf(house: HouseId): DiningFeatures {
  const text = profileBlob(house);
  return {
    fireplace: /fireplace/i.test(text),
    twoKitchens: /two kitchens/i.test(text),
    grill: /barbecue grill|\bgrill\b/i.test(text),
    pergola: /pergola/i.test(text),
    barrelSauna: /barrel sauna/i.test(text),
    hotTub: /hot tub/i.test(text),
    riverFrontage: /river frontage|provo river/i.test(text),
    fencedYard: /fenced yard/i.test(text),
    lawn: /\blawn\b/i.test(text),
    coffee: /coffee/i.test(text),
    diningTable: /dining table|dining for the full group/i.test(text),
    island: /\bisland\b/i.test(text),
    cateringKitchen: /catering/i.test(text),
  };
}

function kitchenItems(house: HouseId): string[] {
  const profile = houseProfile(house);
  const titled = profile.amenityGroups.filter((group) => /kitchen|dining/i.test(group.title));
  const fromGroups =
    titled.length > 0
      ? titled.flatMap((group) => group.items)
      : profile.amenityGroups.flatMap((group) => group.items.filter((item) => /kitchen|dining|coffee|tea/i.test(item)));
  const fromRooms = profile.rooms.flatMap((room) => {
    const note = room.note?.trim() ?? '';
    return /kitchen|dining/i.test(note) ? [note] : [];
  });
  const seen = new Set<string>();
  const items: string[] = [];
  for (const item of [...fromGroups, ...fromRooms]) {
    const line = item.trim();
    if (!line || seen.has(line) || !isCelebrationPublic(line)) continue;
    seen.add(line);
    items.push(line);
  }
  return items;
}

function groundsItems(house: HouseId): string[] {
  const items: string[] = [];
  for (const group of houseProfile(house).amenityGroups) {
    if (!/outdoor|outside/i.test(group.title)) continue;
    for (const item of group.items) {
      const line = item.trim();
      if (!line || /parking|charger|driveway|garage/i.test(line) || !isCelebrationPublic(line)) continue;
      items.push(line);
    }
  }
  return items;
}

function waterCaution(house: HouseId): string | null {
  if (house !== 'river') return null;
  const note = houseStay(house).notes.find((row) => /river/i.test(row.title));
  if (!note) return null;
  const body = note.body.trim();
  return isCelebrationPublic(body) ? body : null;
}

function amenityMatch(house: HouseId, pattern: RegExp): string | null {
  for (const group of houseProfile(house).amenityGroups) {
    for (const item of group.items) {
      const line = item.trim();
      if (pattern.test(line) && isCelebrationPublic(line)) return line;
    }
  }
  return null;
}

function storySentence(house: HouseId, pattern: RegExp): string | null {
  for (const paragraph of houseProfile(house).story) {
    for (const part of paragraph.split(/(?<=\.)\s+/)) {
      const line = part.trim();
      if (pattern.test(line) && isCelebrationPublic(line)) return line;
    }
  }
  return null;
}

function finish(line: string): string {
  const text = line.trim();
  if (!text) return text;
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

function cueFor(facts: HouseDiningFacts, style: CelebrationMealStyle): string {
  const { house, label } = facts;
  switch (style) {
    case 'welcome_grazing': {
      const island = amenityMatch(house, /\bisland\b/i) ?? storySentence(house, /\bisland\b/i);
      if (island) return finish(`${label} sets welcome grazing from this published line: ${island}`);
      const kitchen = amenityMatch(house, /kitchen/i);
      if (kitchen) return finish(`${label} sets welcome grazing from this published piece: ${kitchen}`);
      return finish(`${label} sets welcome grazing in the published kitchen`);
    }
    case 'hearth_supper': {
      const fire = amenityMatch(house, /fireplace/i) ?? storySentence(house, /fireplace/i);
      if (fire && facts.features.fireplace) return finish(`${label} hearth supper uses this published fireplace line: ${fire}`);
      return finish(`${label} hearth supper stays in the published kitchen`);
    }
    case 'long_table_dinner': {
      const dining = amenityMatch(house, /dining/i) ?? storySentence(house, /dining table/i);
      if (dining && facts.features.diningTable) return finish(`${label} long table uses this published dining line: ${dining}`);
      return finish(`${label} long table uses the seating the listing already has`);
    }
    case 'morning_brunch': {
      const coffee = amenityMatch(house, /coffee/i);
      if (coffee && facts.features.coffee) return finish(`${label} morning brunch uses this published piece: ${coffee}`);
      return finish(`${label} morning brunch uses the published kitchen. The listing does not name a coffee maker`);
    }
    case 'outdoor_grill': {
      const grill = amenityMatch(house, /barbecue grill|\bgrill\b/i);
      if (grill && facts.features.grill) return finish(`${label} outdoor grill uses this published piece: ${grill}`);
      const grounds = facts.groundsItems.join(', ');
      return grounds
        ? finish(`${label} does not name a barbecue grill. Outdoor gathering stays on the published grounds: ${grounds}`)
        : finish(`${label} does not name a barbecue grill`);
    }
    case 'catered_drop_off': {
      const catering = storySentence(house, /catering/i);
      if (catering && facts.features.cateringKitchen) return finish(`${label}: ${catering}`);
      return finish(`${label} can take a catered drop-off in the published kitchen. This brief does not place an order`);
    }
    default: {
      const exhaustive: never = style;
      return exhaustive;
    }
  }
}

function usedStyles(board: CelebrationBoard): CelebrationMealStyle[] {
  const present = new Set<CelebrationMealStyle>();
  for (const night of board.rotation) {
    present.add(night.dinner.style);
    present.add(night.breakfast.style);
  }
  return CELEBRATION_MEAL_STYLES.filter((style) => present.has(style));
}

function slotLines(board: CelebrationBoard, night: RotationNight, slot: CelebrationMealSlot): string[] {
  const plan = night[slot];
  const date = slotDate(board.arrivalDate, night.night, slot);
  const when = date ? formatCelebrationDate(date) : null;
  const lines = [
    `${slotLabel(night.night, board.nights, slot)} · ${when ?? 'Date open'}`,
    `${slot === 'dinner' ? 'Dinner' : 'Breakfast'} · ${plan.host || UNASSIGNED_HOST} · ${CELEBRATION_MEAL_STYLE_LABEL[plan.style]}`,
  ];
  if (plan.note) lines.push(`Menu: ${plan.note}`);
  if (plan.sundayPrep) lines.push('Sunday prep: yes');
  return lines;
}

function scrubBrief(text: string): string {
  const trimmed = text.replace(/\n{3,}/g, '\n\n').trim();
  if (celebrationTextViolations(trimmed).length === 0) return trimmed;
  return trimmed
    .split('\n')
    .filter((line) => line === '' || celebrationTextViolations(line).length === 0)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
