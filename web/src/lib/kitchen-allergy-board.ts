/**
 * Multi-family dietary flags, allergy-safe prep zones, and cooler splits for a stay.
 *
 * Overnight caps are `SLEEPS` and `SLEEPS_TOGETHER` from the published house stay.
 * Prep zones quote the house profile, so a recreation-wing counter, a casita
 * kitchenette, or Lindon's single kitchen appears only when that listing has it.
 *
 * Shared vacation kitchens are not certified allergen-free facilities. The sheet
 * is a planning note. It does not quote a price, hold a table, or supply medicine.
 * Pure functions never touch the DOM. Persistence uses a Storage-shaped adapter
 * and swallows quota and privacy errors.
 */

import { houseProfile } from './house-catalog';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export const KITCHEN_STORAGE_PREFIX = 'uml-kitchen-allergy-v1';

export const KITCHEN_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export type KitchenHouse = (typeof KITCHEN_HOUSES)[number];

export const DIETARY_TAGS = [
  'gluten_free',
  'nut_free',
  'dairy_free',
  'vegetarian',
  'vegan',
  'egg_free',
  'shellfish_free',
  'toddler_friendly',
  'no_pork',
] as const;

export type DietaryTag = (typeof DIETARY_TAGS)[number];

export const COOLER_STATIONS = [
  'breakfast_bar',
  'pantry_oils_spices',
  'allergy_safe_bin',
  'trail_snacks',
  'beverages_ice',
  'grill_and_sides',
] as const;

export type CoolerStation = (typeof COOLER_STATIONS)[number];

export const KITCHEN_HOUSE_LABEL: Record<KitchenHouse, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River House + Utah Mountain Ranch',
};

export const DIETARY_LABEL: Record<DietaryTag, string> = {
  gluten_free: 'Gluten free',
  nut_free: 'Nut free',
  dairy_free: 'Dairy free',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  egg_free: 'Egg free',
  shellfish_free: 'Shellfish free',
  toddler_friendly: 'Toddler friendly',
  no_pork: 'No pork',
};

export const DIETARY_SHORT: Record<DietaryTag, string> = {
  gluten_free: 'GF',
  nut_free: 'Nut',
  dairy_free: 'Dairy',
  vegetarian: 'Veg',
  vegan: 'Vegan',
  egg_free: 'Egg',
  shellfish_free: 'Shell',
  toddler_friendly: 'Todd',
  no_pork: 'Pork',
};

export const COOLER_LABEL: Record<CoolerStation, string> = {
  breakfast_bar: 'Breakfast bar',
  pantry_oils_spices: 'Pantry oils and spices',
  allergy_safe_bin: 'Allergy-safe bin',
  trail_snacks: 'Trail snacks',
  beverages_ice: 'Beverages and ice',
  grill_and_sides: 'Grill and sides',
};

export const SHARED_KITCHEN_NOTICE =
  'Shared vacation-home kitchens are not certified allergen-free facilities — guests with severe or anaphylactic allergies should wash surfaces before prep, bring dedicated sealed essentials, and keep personal emergency medication on hand.';

export const SHEET_HEADING = 'Group Kitchen, Allergy & Cooler Sheet';

export const DIETARY_CHART_LABEL = 'Dietary tally across households';

export const PACK_LINE = 'Guests pack these cooler and pantry zones. This sheet does not quote a cost.';

export const LABEL_LIMIT = 48;
export const NOTE_LIMIT = 180;
export const CAPTAIN_LIMIT = 48;
export const MAX_HOUSEHOLDS = 16;

const STORAGE_VERSION = 1;
const MAX_STORAGE_CHARS = 20000;

export type HouseholdEntry = {
  id: string;
  label: string;
  headcount: number;
  tags: DietaryTag[];
  prepNote: string;
};

export type CoolerAssignment = {
  station: CoolerStation;
  captain: string;
  packed: boolean;
};

export type KitchenBoard = {
  house: KitchenHouse;
  households: HouseholdEntry[];
  coolers: CoolerAssignment[];
};

export type HouseholdDraft = {
  label?: unknown;
  headcount?: unknown;
  tags?: unknown;
  prepNote?: unknown;
};

export type KitchenInput = {
  house?: unknown;
  households?: unknown;
  coolers?: unknown;
};

export type TallyRow = {
  tag: DietaryTag;
  label: string;
  households: number;
  heads: number;
};

export type BoardSummary = {
  households: number;
  heads: number;
  cap: number;
  overCap: boolean;
  activeFlags: number;
  tally: TallyRow[];
  coolerStations: number;
  coolerClaimed: number;
  coolerPacked: number;
};

export type PrepZone = {
  id: string;
  name: string;
  guidance: string;
};

export type PrepLayout = {
  house: KitchenHouse;
  label: string;
  sleeps: number;
  mode: 'split' | 'counter';
  summary: string;
  zones: PrepZone[];
  notice: string;
};

/** The get, set, and remove methods a browser store provides. Failures stay inside the loaders. */
export type KitchenStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

const CROSS_HOUSE_PHRASES: Record<KitchenHouse, readonly string[]> = {
  river: [
    'fenced yard and lawn',
    'fenced yard',
    'detached casita',
    'utah mountain ranch',
    'ranch house',
    'lindon aquatics',
    'lindon house',
    'coffee and tea station',
    'covered front porch',
    'stone fireplace',
    'barbecue grill',
    'aquatics center',
    'barbecue',
    'aquatics',
    'pergola',
    'casita',
  ],
  ranch: [
    'provo canyon river house',
    'covered front porch',
    'heated game garage',
    'stone fireplace',
    'coffee and tea station',
    'recreation wing',
    'river frontage',
    'barbecue grill',
    'second kitchen',
    'aquatics center',
    'lindon house',
    'two kitchens',
    'ev chargers',
    'barrel sauna',
    'riverfront',
    'ev charger',
    'main lodge',
    'provo river',
    'river house',
    'barbecue',
    'aquatics',
    'saunas',
    'sauna',
  ],
  lindon: [
    'provo canyon river house',
    'utah mountain ranch',
    'heated game garage',
    'recreation wing',
    'river frontage',
    'detached casita',
    'second kitchen',
    'vivian park',
    'two kitchens',
    'ev chargers',
    'barrel sauna',
    'kitchenette',
    'riverfront',
    'ev charger',
    'ranch house',
    'river house',
    'main lodge',
    'provo river',
    'hot tubs',
    'hot tub',
    'pergola',
    'casita',
    'saunas',
    'sauna',
  ],
  together: [
    'coffee and tea station',
    'covered front porch',
    'lindon aquatics',
    'stone fireplace',
    'barbecue grill',
    'aquatics center',
    'lindon house',
    'barbecue',
    'aquatics',
    'lindon',
  ],
};

export function isKitchenHouse(value: unknown): value is KitchenHouse {
  return typeof value === 'string' && (KITCHEN_HOUSES as readonly string[]).includes(value);
}

export function isDietaryTag(value: unknown): value is DietaryTag {
  return typeof value === 'string' && (DIETARY_TAGS as readonly string[]).includes(value);
}

export function isCoolerStation(value: unknown): value is CoolerStation {
  return typeof value === 'string' && (COOLER_STATIONS as readonly string[]).includes(value);
}

/** Houses that share this kitchen plan. Together is River and Ranch, and leaves Lindon out. */
export function kitchensIn(house: KitchenHouse): HouseId[] {
  if (house === 'together') return ['river', 'ranch'];
  return [house];
}

/** Published overnight cap. Together is the Ranch plus the River, never a rewritten total. */
export function sleepCap(house: KitchenHouse): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

export function kitchenStorageKey(house: KitchenHouse): string {
  return `${KITCHEN_STORAGE_PREFIX}:${house}`;
}

export function scrubGuestText(house: KitchenHouse, value: unknown, max = NOTE_LIMIT): string {
  if (!isKitchenHouse(house) || typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max > 0 ? max : 0;
  let text = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const dollar = String.fromCharCode(36);
  const rules: RegExp[] = [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\+\d{10,15}\b/g,
    /(?:\+\d{1,3}[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}\b/g,
    new RegExp(`\\${dollar}\\s?\\d+(?:[.,]\\d{2})?`, 'g'),
    /\b\d+(?:[.,]\d{2})?\s*(?:dollars|usd)\b/gi,
    /\busd\s*\d+(?:[.,]\d{2})?\b/gi,
    /\bdoor[-\s]*codes?\b(?:\s*(?:is|:|#)?\s*[A-Z0-9-]{2,16})?/gi,
    /\bwi-?fi\b(?:\s+pass(?:word|code))?(?:\s*(?:is|:))?\s*\S+/gi,
    /\bwi-?fi\b/gi,
    /\bpass(?:words?|codes?)\b(?:\s*(?:is|:)\s*\S+)?/gi,
    /\b(?:book\s+now|instantly\s+book|pay\s+now|we\s+will\s+charge)\b/gi,
    /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b/gi,
    /\brated\s+\d(?:\.\d{1,2})?\b/gi,
    /\brating\s+(?:of\s+)?\d(?:\.\d{1,2})?\b/gi,
    /\bcertified\s+allergen[-\s]?free\b/gi,
    /\ballergen[-\s]?free\s+(?:facility|facilities|guarantee|kitchen|home|house)\b/gi,
    /\bmedical\s+supplies\b/gi,
    /\bepi[-\s]?pens?\b/gi,
    /\bwe\s+(?:stock|provide)\s+(?:medication|medicine|epinephrine)\b/gi,
  ];
  for (const rule of rules) text = text.replace(rule, ' ');
  const phrases = [...CROSS_HOUSE_PHRASES[house]].sort((a, b) => b.length - a.length);
  for (const phrase of phrases) text = text.replace(phrasePattern(phrase), ' ');
  const cleaned = cleanSpaces(text);
  if (limit === 0) return '';
  return cleaned.slice(0, limit).trim();
}

export function createKitchenBoard(input: KitchenInput = {}): KitchenBoard {
  const house = isKitchenHouse(input.house) ? input.house : 'river';
  return {
    house,
    households: normalizeHouseholds(house, input.households),
    coolers: normalizeCoolers(house, input.coolers),
  };
}

export function addHousehold(board: KitchenBoard, draft: HouseholdDraft): KitchenBoard {
  const clean = createKitchenBoard(board);
  if (clean.households.length >= MAX_HOUSEHOLDS) return clean;
  const label = scrubName(clean.house, draft.label, LABEL_LIMIT);
  if (!label) return clean;
  const next: HouseholdEntry = {
    id: nextHouseholdId(clean.households),
    label,
    headcount: clampHeadcount(clean.house, draft.headcount),
    tags: normalizeTags(draft.tags),
    prepNote: scrubNote(clean.house, draft.prepNote),
  };
  return { house: clean.house, households: [...clean.households, next], coolers: clean.coolers };
}

export function removeHousehold(board: KitchenBoard, id: string): KitchenBoard {
  const clean = createKitchenBoard(board);
  if (!clean.households.some((row) => row.id === id)) return clean;
  return { ...clean, households: clean.households.filter((row) => row.id !== id) };
}

export function assignCooler(board: KitchenBoard, station: CoolerStation, captain: unknown): KitchenBoard {
  const clean = createKitchenBoard(board);
  if (!isCoolerStation(station)) return clean;
  const name = scrubName(clean.house, captain, CAPTAIN_LIMIT);
  return {
    ...clean,
    coolers: clean.coolers.map((row) => (row.station === station ? { ...row, captain: name } : row)),
  };
}

export function setCoolerPacked(board: KitchenBoard, station: CoolerStation, packed: boolean): KitchenBoard {
  const clean = createKitchenBoard(board);
  if (!isCoolerStation(station)) return clean;
  const flag = packed === true;
  return {
    ...clean,
    coolers: clean.coolers.map((row) => (row.station === station ? { ...row, packed: flag } : row)),
  };
}

export function boardSummary(board: KitchenBoard): BoardSummary {
  const clean = createKitchenBoard(board);
  const cap = sleepCap(clean.house);
  const heads = clean.households.reduce((sum, row) => sum + row.headcount, 0);
  const tally: TallyRow[] = DIETARY_TAGS.map((tag) => {
    const rows = clean.households.filter((row) => row.tags.includes(tag));
    const taggedHeads = rows.reduce((sum, row) => sum + row.headcount, 0);
    return { tag, label: DIETARY_LABEL[tag], households: rows.length, heads: taggedHeads };
  });
  const coolerClaimed = clean.coolers.filter((row) => row.captain.trim().length > 0).length;
  const coolerPacked = clean.coolers.filter((row) => row.packed).length;
  return {
    households: clean.households.length,
    heads,
    cap,
    overCap: heads > cap,
    activeFlags: tally.filter((row) => row.households > 0).length,
    tally,
    coolerStations: clean.coolers.length,
    coolerClaimed,
    coolerPacked,
  };
}

export function prepLayout(house: KitchenHouse): PrepLayout {
  const scope = isKitchenHouse(house) ? house : 'river';
  const body = scope === 'together' ? togetherLayoutBody() : layoutBody(scope);
  return {
    house: scope,
    label: KITCHEN_HOUSE_LABEL[scope],
    sleeps: sleepCap(scope),
    mode: scope === 'lindon' ? 'counter' : 'split',
    summary: body.summary,
    zones: body.zones,
    notice: SHARED_KITCHEN_NOTICE,
  };
}

export function kitchenSheet(board: KitchenBoard): string {
  const clean = createKitchenBoard(board);
  const summary = boardSummary(clean);
  const layout = prepLayout(clean.house);
  const lines: string[] = [
    SHEET_HEADING,
    layout.label,
    `Published sleep cap: ${summary.cap}`,
    `Households logged: ${summary.households}`,
    `Headcount: ${summary.heads} of ${summary.cap}`,
    summary.overCap ? 'Headcount is above the published sleep cap.' : 'Headcount fits the published sleep cap.',
    '',
    'Shared kitchen notice',
    SHARED_KITCHEN_NOTICE,
    '',
    'Kitchen prep zones',
    layout.summary,
  ];
  for (const zone of layout.zones) {
    lines.push(`- ${zone.name}`, `  ${zone.guidance}`);
  }
  lines.push('', 'Households');
  if (clean.households.length === 0) lines.push('None yet.');
  for (const row of clean.households) {
    const tags = row.tags.map((tag) => DIETARY_LABEL[tag]).join(', ');
    lines.push(`- ${row.label} · ${row.headcount} · ${tags || 'No dietary flags'}`);
    if (row.prepNote) lines.push(`  ${row.prepNote}`);
  }
  lines.push('', 'Dietary tally');
  for (const row of summary.tally) {
    lines.push(`- ${row.label}: ${row.households} households, ${row.heads} heads`);
  }
  lines.push(
    '',
    'Cooler and shared pantry',
    PACK_LINE,
    `Zones claimed: ${summary.coolerClaimed} of ${summary.coolerStations}`,
    `Packed: ${summary.coolerPacked}`,
  );
  for (const row of clean.coolers) {
    const captain = row.captain || 'Unassigned';
    lines.push(`- ${COOLER_LABEL[row.station]} · ${captain} · ${row.packed ? 'Packed' : 'Not packed'}`);
  }
  lines.push('', SHARED_KITCHEN_NOTICE);
  return lines.join('\n');
}

export function loadKitchenBoard(storage: KitchenStorage | null | undefined, house: KitchenHouse): KitchenBoard {
  const fallback = createKitchenBoard({ house });
  if (!storage || !isKitchenHouse(house)) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(kitchenStorageKey(house));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || !raw.trim() || raw.length > MAX_STORAGE_CHARS) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== STORAGE_VERSION || record.house !== house) return fallback;
    return createKitchenBoard({ house, households: record.households, coolers: record.coolers });
  } catch {
    return fallback;
  }
}

export function saveKitchenBoard(storage: KitchenStorage | null | undefined, board: KitchenBoard): void {
  if (!storage || !isKitchenHouse(board.house)) return;
  const clean = createKitchenBoard(board);
  const payload = JSON.stringify({
    v: STORAGE_VERSION,
    house: clean.house,
    households: clean.households,
    coolers: clean.coolers,
  });
  try {
    storage.setItem(kitchenStorageKey(clean.house), payload);
  } catch {
    // The board on screen still works when storage is blocked or full.
  }
}

export function resetKitchenBoard(storage: KitchenStorage | null | undefined, house: KitchenHouse): KitchenBoard {
  const fresh = createKitchenBoard({ house });
  if (!storage || !isKitchenHouse(house)) return fresh;
  try {
    storage.removeItem(kitchenStorageKey(house));
  } catch {
    // A failed delete still returns the clean board for the screen.
  }
  return fresh;
}

function togetherLayoutBody(): { summary: string; zones: PrepZone[] } {
  const parts = kitchensIn('together').map((id) => ({ id, body: layoutBody(id) }));
  return {
    summary: [
      `Multi-house reunion kitchen split for the ${KITCHEN_HOUSE_LABEL.river} and ${KITCHEN_HOUSE_LABEL.ranch}.`,
      ...parts.map((part) => part.body.summary),
    ].join(' '),
    zones: parts.flatMap((part) => part.body.zones.map((zone) => ({ ...zone, id: `${part.id}-${zone.id}` }))),
  };
}

function layoutBody(house: HouseId): { summary: string; zones: PrepZone[] } {
  if (house === 'river') return riverLayoutBody();
  if (house === 'ranch') return ranchLayoutBody();
  return lindonLayoutBody();
}

function riverLayoutBody(): { summary: string; zones: PrepZone[] } {
  const kitchens = highlight('river', /two kitchens/i);
  const lodge = listedRoom('river', /\bMain Lodge\b/);
  const wing = listedRoom('river', /\bRecreation Wing\b/);
  const zones: PrepZone[] = [];
  if (lodge && kitchens) {
    zones.push({
      id: 'main-lodge',
      name: 'Main Lodge kitchen',
      guidance: `Main Lodge kitchen. ${kitchens.detail}`,
    });
  }
  if (wing && kitchens) {
    zones.push({
      id: 'recreation-wing',
      name: 'Recreation Wing kitchenette',
      guidance: `Recreation Wing kitchenette. ${wing.where}. ${kitchens.detail} Two separate kitchen spaces make designating a gluten-free or nut-free prep counter practical.`,
    });
  }
  const summary =
    lodge && wing && kitchens
      ? `${KITCHEN_HOUSE_LABEL.river} keeps the Main Lodge kitchen and the Recreation Wing kitchenette as two separate kitchen spaces.`
      : `${KITCHEN_HOUSE_LABEL.river} prep follows the published kitchen listing.`;
  return { summary, zones };
}

function ranchLayoutBody(): { summary: string; zones: PrepZone[] } {
  const kitchen = amenity('ranch', /full kitchen with a wide island/i);
  const casita = listedRoom('ranch', /\bCasita\b/);
  const pergola = amenity('ranch', /pergola/i);
  const yard = amenity('ranch', /fenced yard/i);
  const zones: PrepZone[] = [];
  if (kitchen) {
    zones.push({
      id: 'main-floor',
      name: 'Main floor kitchen',
      guidance: `Main floor kitchen. ${kitchen}.`,
    });
  }
  if (casita && /kitchenette/i.test(casita.note)) {
    zones.push({
      id: 'casita',
      name: 'Detached casita kitchenette',
      guidance: `Detached casita kitchenette. ${casita.where}. ${casita.note} Quieter secondary prep and snack hub for families with toddlers or strict allergies.`,
    });
  }
  const grounds =
    pergola && yard ? `Published grounds include a pergola and a fenced yard. ${pergola}. ${yard}.` : '';
  const summary = casita
    ? `${KITCHEN_HOUSE_LABEL.ranch} uses the main floor kitchen and the detached casita kitchenette as a quieter secondary prep and snack hub for families with toddlers or strict allergies. ${grounds}`.trim()
    : `${KITCHEN_HOUSE_LABEL.ranch} prep follows the published kitchen listing.`;
  return { summary, zones };
}

function lindonLayoutBody(): { summary: string; zones: PrepZone[] } {
  const kitchen = amenity('lindon', /^full kitchen$/i);
  const coffee = amenity('lindon', /coffee and tea station/i);
  const grill = amenity('lindon', /^barbecue grill$/i);
  const yard = amenity('lindon', /^fenced yard$/i);
  if (!kitchen || !coffee || !grill || !yard) {
    return {
      summary: `${KITCHEN_HOUSE_LABEL.lindon} prep follows the published kitchen listing.`,
      zones: [],
    };
  }
  return {
    summary: `${KITCHEN_HOUSE_LABEL.lindon} kitchen and coffee station. Single-kitchen counter-zoning guide. ${kitchen}. ${coffee}. Outdoor ${grill}. ${yard}.`,
    zones: [
      {
        id: 'counter',
        name: 'Single kitchen counter zones',
        guidance: `Single-kitchen counter-zoning guide for the kitchen and coffee station. ${kitchen}. ${coffee}. Wash surfaces before prep, keep gluten-free or nut-free work on one end of the same kitchen, and use the other end for the rest of the meal. Outdoor ${grill}. ${yard}.`,
      },
    ],
  };
}

function amenity(house: HouseId, pattern: RegExp): string | null {
  for (const group of houseProfile(house).amenityGroups) {
    for (const item of group.items) {
      if (pattern.test(item)) return item;
    }
  }
  return null;
}

function listedRoom(house: HouseId, pattern: RegExp): { name: string; where: string; note: string } | null {
  const found = houseProfile(house).rooms.find((entry) =>
    pattern.test(`${entry.name} ${entry.where} ${entry.note ?? ''}`),
  );
  if (!found) return null;
  return { name: found.name, where: found.where, note: found.note ?? '' };
}

function highlight(house: HouseId, pattern: RegExp): { title: string; detail: string } | null {
  const found = houseProfile(house).highlights.find((item) => pattern.test(item.title) || pattern.test(item.detail));
  if (!found) return null;
  return { title: found.title, detail: found.detail };
}

function normalizeHouseholds(house: KitchenHouse, value: unknown): HouseholdEntry[] {
  if (!Array.isArray(value)) return [];
  const rows: HouseholdEntry[] = [];
  for (const entry of value) {
    if (rows.length >= MAX_HOUSEHOLDS) break;
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    const label = scrubName(house, record.label, LABEL_LIMIT);
    if (!label) continue;
    rows.push({
      id: takeHouseholdId(record.id, rows),
      label,
      headcount: clampHeadcount(house, record.headcount),
      tags: normalizeTags(record.tags),
      prepNote: scrubNote(house, record.prepNote),
    });
  }
  return rows;
}

function normalizeCoolers(house: KitchenHouse, value: unknown): CoolerAssignment[] {
  const rows = Array.isArray(value) ? value : [];
  return COOLER_STATIONS.map((station) => {
    const found = rows.find((row) => {
      if (!row || typeof row !== 'object') return false;
      return (row as { station?: unknown }).station === station;
    });
    const record = found && typeof found === 'object' ? (found as Record<string, unknown>) : {};
    return {
      station,
      captain: scrubName(house, record.captain, CAPTAIN_LIMIT),
      packed: record.packed === true,
    };
  });
}

function normalizeTags(value: unknown): DietaryTag[] {
  const picked = new Set<string>();
  if (Array.isArray(value)) {
    for (const tag of value) {
      if (typeof tag === 'string') picked.add(tag);
    }
  }
  return DIETARY_TAGS.filter((tag) => picked.has(tag));
}

function clampHeadcount(house: KitchenHouse, value: unknown): number {
  const cap = sleepCap(house);
  const parsed = readInteger(value);
  if (parsed === null || parsed < 1) return 1;
  if (parsed > cap) return cap;
  return parsed;
}

function readInteger(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value.trim())) return Math.trunc(Number(value.trim()));
  return null;
}

function scrubName(house: KitchenHouse, value: unknown, max: number): string {
  const text = scrubGuestText(house, value, max);
  return /[A-Za-z]/.test(text) ? text : '';
}

function scrubNote(house: KitchenHouse, value: unknown): string {
  const text = scrubGuestText(house, value, NOTE_LIMIT);
  return /[A-Za-z]/.test(text) ? text : '';
}

function nextHouseholdId(rows: readonly { id: string }[]): string {
  return takeHouseholdId('', rows);
}

function takeHouseholdId(value: unknown, rows: readonly { id: string }[]): string {
  const used = new Set(rows.map((row) => row.id));
  const raw = typeof value === 'string' ? value.trim() : '';
  if (/^hh-[1-9]\d{0,3}$/.test(raw) && !used.has(raw)) return raw;
  let n = 1;
  while (used.has(`hh-${n}`)) n += 1;
  return `hh-${n}`;
}

function phrasePattern(phrase: string): RegExp {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`\\b${escaped}\\b`, 'gi');
}

function cleanSpaces(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .replace(/\s+,/g, ',')
    .replace(/,\s*,/g, ',')
    .replace(/^[,.\s]+|[,.\s]+$/g, '')
    .trim();
}
