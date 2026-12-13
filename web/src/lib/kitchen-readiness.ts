/**
 * Owner kitchen appliances, cookware, small electrics, and outdoor grill
 * readiness for the three houses.
 *
 * River (Provo Canyon) keeps the Main Lodge large-group kitchen, the Recreation
 * Wing kitchenette, coffee makers, blenders, griddles, toasters, the knife-block
 * and large pots, and the outdoor grill. It has no fenced yard, pool table, or
 * arcade. Ranch keeps the main kitchen, the detached casita kitchenette, small
 * electrics, large-group cookware and servingware, and the outdoor grill with
 * patio prep. It has no barrel sauna, septic, EV charger, or riverfront.
 * Lindon keeps the main kitchen, dishwasher and fridge filters, the coffee
 * station, cookware and utensils, and the outdoor barbecue. It has no hot tub,
 * barrel sauna, septic, EV charger, or game room.
 *
 * Starter checkpoints ship with a blank check date and condition Watch. The
 * service log ships empty. No brand, model, serial, price, or contractor is
 * invented. A partner session passes `hideLindon` and cannot see or change
 * Lindon rows. Saves under that flag put the previous Lindon checkpoints and
 * logs back unchanged under `uml-kitchen-readiness-v1`.
 */

export const KITCHEN_STORAGE_KEY = 'uml-kitchen-readiness-v1';
export const KITCHEN_VERSION = 1;
export const KITCHEN_DUE_SOON_DAYS = 7;
export const SMALL_ELECTRIC_CADENCE_DAYS = 30;
export const OUTDOOR_GRILL_CADENCE_DAYS = 30;
export const MAJOR_APPLIANCE_CADENCE_DAYS = 90;
export const COOKWARE_CADENCE_DAYS = 90;
export const FILTER_CADENCE_DAYS = 90;

const LABEL_LIMIT = 160;
const NOTE_LIMIT = 400;
const ZONE_LIMIT = 120;

export const KITCHEN_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type KitchenHouseId = (typeof KITCHEN_HOUSES)[number];

export const KITCHEN_CATEGORIES = ['major_appliance', 'small_electric', 'cookware_knives', 'water_ice_filter', 'outdoor_grill'] as const;
export type KitchenCategory = (typeof KITCHEN_CATEGORIES)[number];

export const KITCHEN_CONDITIONS = ['ready', 'watch', 'needs_action'] as const;
export type KitchenCondition = (typeof KITCHEN_CONDITIONS)[number];

export const KITCHEN_LOG_KINDS = ['check', 'descale', 'filter_swap', 'knife_sharpen', 'replacement'] as const;
export type KitchenLogKind = (typeof KITCHEN_LOG_KINDS)[number];

export const KITCHEN_STATUSES = ['unlogged', 'overdue', 'due_soon', 'current'] as const;
export type KitchenStatus = (typeof KITCHEN_STATUSES)[number];

export const HOUSE_LABEL: Record<KitchenHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<KitchenHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const CATEGORY_LABEL: Record<KitchenCategory, string> = {
  major_appliance: 'Major appliance',
  small_electric: 'Small electric',
  cookware_knives: 'Cookware and knives',
  water_ice_filter: 'Water and ice filter',
  outdoor_grill: 'Outdoor grill',
};

export const CONDITION_LABEL: Record<KitchenCondition, string> = {
  ready: 'Ready',
  watch: 'Watch',
  needs_action: 'Needs action',
};

export const KIND_LABEL: Record<KitchenLogKind, string> = {
  check: 'Check',
  descale: 'Descale',
  filter_swap: 'Filter swap',
  knife_sharpen: 'Knife sharpening',
  replacement: 'Replacement',
};

export const STATUS_LABEL: Record<KitchenStatus, string> = {
  unlogged: 'Unlogged',
  overdue: 'Overdue',
  due_soon: 'Due soon',
  current: 'Current',
};

export type KitchenCheckpoint = {
  id: string;
  house: KitchenHouseId;
  category: KitchenCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real check. */
  lastCheckedIso: string | null;
  condition: KitchenCondition;
  notes: string;
};

export type KitchenLog = {
  id: string;
  house: KitchenHouseId;
  category: KitchenCategory;
  kind: KitchenLogKind;
  checkpointId: string | null;
  label: string;
  loggedIso: string | null;
  condition: KitchenCondition;
  notes: string;
};

export type KitchenState = {
  version: number;
  checkpoints: KitchenCheckpoint[];
  logs: KitchenLog[];
};

export type KitchenOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type KitchenQuery = KitchenOptions & {
  house?: KitchenHouseId | 'all';
  category?: KitchenCategory | 'all';
};

export type KitchenLogDraft = {
  house: string;
  category: string;
  kind: string;
  checkpointId?: string | null;
  label: string;
  loggedIso?: string | null;
  condition?: string | null;
  notes?: string | null;
};

export type KitchenCheckpointPatch = {
  lastCheckedIso?: string | null;
  condition?: string | null;
  notes?: string | null;
};

export type KitchenRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity';

export type KitchenWriteResult =
  | { ok: true; state: KitchenState; checkpoint: KitchenCheckpoint | null; log: KitchenLog | null }
  | { ok: false; reason: KitchenRefusal; state: KitchenState };

export type KitchenTiming = {
  status: KitchenStatus;
  daysSince: number | null;
  daysRemaining: number | null;
};

export type ListedKitchenCheckpoint = KitchenCheckpoint & {
  status: KitchenStatus;
  statusLabel: string;
  conditionLabel: string;
  daysSince: number | null;
  daysRemaining: number | null;
  houseLabel: string;
  categoryLabel: string;
};

export type ListedKitchenLog = KitchenLog & {
  houseLabel: string;
  categoryLabel: string;
  kindLabel: string;
  conditionLabel: string;
};

export type KitchenSummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  current: number;
  dueSoon: number;
  overdue: number;
  unlogged: number;
  ready: number;
  watch: number;
  needsAction: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type KitchenStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<KitchenHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<KitchenCategory, number> = {
  major_appliance: 0,
  small_electric: 1,
  cookware_knives: 2,
  water_ice_filter: 3,
  outdoor_grill: 4,
};
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ROW_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b\d{10,11}\b/g,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9-]{3,24}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\blockbox\s*[#*]?\d{3,8}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
];

const SEPTIC_EV: readonly RegExp[] = [
  /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
];

const RIVER_ZONES: readonly RegExp[] = [
  /\bmain\s+lodges?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\bheated\s+game\s+garages?\b/gi,
  /\bgame\s+garages?\b/gi,
];

const RANCH_ZONES: readonly RegExp[] = [/\bdetached\s+casitas?\b/gi, /\bcasitas?\b/gi];

const LINDON_ZONES: readonly RegExp[] = [/\bcoffee\s+stations?\b/gi];

const RIVER_AMENITY: readonly RegExp[] = [
  ...SEPTIC_EV,
  /\bfenced\s+yards?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bgame\s+rooms?\b/gi,
  ...RANCH_ZONES,
  ...LINDON_ZONES,
];

const RANCH_AMENITY: readonly RegExp[] = [
  ...SEPTIC_EV,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\bprovo\s+river\b/gi,
  /\briver\b/gi,
  ...RIVER_ZONES,
  ...LINDON_ZONES,
];

const LINDON_AMENITY: readonly RegExp[] = [
  ...SEPTIC_EV,
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\bprovo\s+river\b/gi,
  /\briver\b/gi,
  ...RIVER_ZONES,
  ...RANCH_ZONES,
];

const AMENITY: Record<KitchenHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function checkpoint(
  id: string,
  house: KitchenHouseId,
  category: KitchenCategory,
  zone: string,
  label: string,
): KitchenCheckpoint {
  return Object.freeze({
    id,
    house,
    category,
    zone,
    label,
    cadenceDays: defaultKitchenCadence(category),
    lastCheckedIso: null,
    condition: 'watch',
    notes: '',
  });
}

export const KITCHEN_CHECKPOINTS: readonly KitchenCheckpoint[] = Object.freeze([
  checkpoint('river:lodge-ovens-range', 'river', 'major_appliance', 'Main Lodge kitchen', 'Main Lodge large-group kitchen ovens and range operational check'),
  checkpoint('river:lodge-dishwasher', 'river', 'major_appliance', 'Main Lodge kitchen', 'Main Lodge dishwasher spray-arm check'),
  checkpoint('river:lodge-disposal', 'river', 'major_appliance', 'Main Lodge kitchen', 'Main Lodge garbage disposal check'),
  checkpoint('river:lodge-fridge-filter', 'river', 'water_ice_filter', 'Main Lodge kitchen', 'Main Lodge fridge, ice-maker, and water filter check'),
  checkpoint('river:lodge-dishwasher-filter', 'river', 'water_ice_filter', 'Main Lodge kitchen', 'Main Lodge dishwasher filter check'),
  checkpoint('river:rec-kitchenette', 'river', 'major_appliance', 'Recreation Wing kitchenette', 'Recreation Wing kitchenette and staging appliances readiness check'),
  checkpoint('river:coffee-descale', 'river', 'small_electric', 'Small electrics', 'Coffee makers descaling check'),
  checkpoint('river:counter-electrics', 'river', 'small_electric', 'Small electrics', 'Blenders, griddles, and toasters test'),
  checkpoint('river:knives-pots', 'river', 'cookware_knives', 'Cookware', 'Count the knife-block and large-pot cookware'),
  checkpoint('river:outdoor-grill', 'river', 'outdoor_grill', 'Outdoor grill', 'Outdoor grill grate and burner check'),
  checkpoint('ranch:main-appliances', 'ranch', 'major_appliance', 'Main kitchen', 'Main kitchen appliances readiness check'),
  checkpoint('ranch:main-filters', 'ranch', 'water_ice_filter', 'Main kitchen', 'Main kitchen water and appliance filter check'),
  checkpoint('ranch:casita-kitchenette', 'ranch', 'major_appliance', 'Detached casita kitchenette', 'Detached casita kitchenette readiness check'),
  checkpoint('ranch:small-electrics', 'ranch', 'small_electric', 'Small electrics', 'Small electrics descaling and test'),
  checkpoint('ranch:cookware', 'ranch', 'cookware_knives', 'Cookware', 'Large-group cookware and servingware count check'),
  checkpoint('ranch:outdoor-grill', 'ranch', 'outdoor_grill', 'Outdoor grill', 'Outdoor grill and patio prep readiness check'),
  checkpoint('lindon:main-appliances', 'lindon', 'major_appliance', 'Main kitchen', 'Main kitchen appliances readiness check'),
  checkpoint('lindon:filters', 'lindon', 'water_ice_filter', 'Main kitchen', 'Main kitchen dishwasher and fridge filter check'),
  checkpoint('lindon:coffee-electrics', 'lindon', 'small_electric', 'Coffee station', 'Coffee station descaling and small-electrics check'),
  checkpoint('lindon:cookware', 'lindon', 'cookware_knives', 'Cookware', 'Cookware and utensil readiness check'),
  checkpoint('lindon:barbecue', 'lindon', 'outdoor_grill', 'Outdoor barbecue', 'Outdoor barbecue grill grate and burner check'),
]);

const STARTER_BY_ID: ReadonlyMap<string, KitchenCheckpoint> = new Map(KITCHEN_CHECKPOINTS.map((row) => [row.id, row]));

function isHouse(value: unknown): value is KitchenHouseId {
  return typeof value === 'string' && (KITCHEN_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is KitchenCategory {
  return typeof value === 'string' && (KITCHEN_CATEGORIES as readonly string[]).includes(value);
}

function isCondition(value: unknown): value is KitchenCondition {
  return value === 'ready' || value === 'watch' || value === 'needs_action';
}

function isKind(value: unknown): value is KitchenLogKind {
  return typeof value === 'string' && (KITCHEN_LOG_KINDS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isKitchenIso(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function utcDayNumber(iso: string): number {
  const match = ISO_DAY.exec(iso);
  if (!match) return 0;
  return Math.round(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000);
}

export function resolveKitchenToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isKitchenIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function defaultKitchenCadence(category: KitchenCategory): number {
  if (category === 'small_electric') return SMALL_ELECTRIC_CADENCE_DAYS;
  if (category === 'outdoor_grill') return OUTDOOR_GRILL_CADENCE_DAYS;
  if (category === 'cookware_knives') return COOKWARE_CADENCE_DAYS;
  if (category === 'water_ice_filter') return FILTER_CADENCE_DAYS;
  return MAJOR_APPLIANCE_CADENCE_DAYS;
}

export function visibleKitchenHouses(hideLindonOrOpts: boolean | KitchenOptions = false): KitchenHouseId[] {
  const hide = typeof hideLindonOrOpts === 'boolean' ? hideLindonOrOpts : hideLindonOrOpts?.hideLindon === true;
  if (hide) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

function replaceAll(text: string, patterns: readonly RegExp[]): string {
  let next = text;
  for (let pass = 0; pass < 3; pass += 1) {
    for (const pattern of patterns) {
      next = next.replace(new RegExp(pattern.source, pattern.flags), ' ');
    }
  }
  return next;
}

function matchesAny(text: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => new RegExp(pattern.source, pattern.flags.replace('g', '')).test(text));
}

type ScrubOpts = { house?: KitchenHouseId; max?: number };

function readScrubOpts(houseOrOpts?: KitchenHouseId | ScrubOpts): ScrubOpts {
  if (typeof houseOrOpts === 'string' && isHouse(houseOrOpts)) return { house: houseOrOpts };
  if (houseOrOpts && typeof houseOrOpts === 'object') return houseOrOpts;
  return {};
}

/** Strip phones, emails, dollar amounts, door codes, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubKitchenText(raw: unknown, houseOrOpts?: KitchenHouseId | ScrubOpts): string {
  if (typeof raw !== 'string') return '';
  const opts = readScrubOpts(houseOrOpts);
  let text = replaceAll(raw, SECRET_PATTERNS);
  if (opts.house) text = replaceAll(text, AMENITY[opts.house]);
  const cleaned = tidy(text);
  const limit = typeof opts.max === 'number' && Number.isInteger(opts.max) && opts.max > 0 ? opts.max : NOTE_LIMIT;
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

function usableLabel(label: string): boolean {
  return label.length >= 3 && /[A-Za-z0-9]/.test(label);
}

function presentField(text: string, hide: boolean): string {
  if (!hide) return text;
  const cleaned = text.replace(/\blindon\b/gi, '').replace(/ {2,}/g, ' ').trim();
  return /[A-Za-z0-9]/.test(cleaned) ? cleaned : '';
}

function sealPartner(text: string, hide: boolean): string {
  if (!hide) return text;
  return text.replace(/\blindon\b/gi, '');
}

/**
 * UTC calendar status. No check date is unlogged.
 * Overdue means elapsed UTC days are greater than the cadence.
 * Due soon means 7 or fewer days remain, including the due day.
 * A future check date stays current.
 */
export function kitchenTiming(
  row: { lastCheckedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): KitchenTiming {
  const last = typeof row?.lastCheckedIso === 'string' ? row.lastCheckedIso.trim() : '';
  const cadence = row?.cadenceDays;
  if (!last || !isKitchenIso(last) || typeof cadence !== 'number' || !Number.isInteger(cadence) || cadence < 1) {
    return { status: 'unlogged', daysSince: null, daysRemaining: null };
  }
  const today = resolveKitchenToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  if (daysSince > cadence) return { status: 'overdue', daysSince, daysRemaining };
  if (daysRemaining <= KITCHEN_DUE_SOON_DAYS) return { status: 'due_soon', daysSince, daysRemaining };
  return { status: 'current', daysSince, daysRemaining };
}

export function evaluateKitchenCheckpoint(
  row: { lastCheckedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): KitchenStatus {
  return kitchenTiming(row, todayIso).status;
}

function copyStarter(row: KitchenCheckpoint): KitchenCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastCheckedIso: null,
    condition: 'watch',
    notes: '',
  };
}

export function starterKitchenState(opts?: KitchenOptions): KitchenState {
  const hide = opts?.hideLindon === true;
  return {
    version: KITCHEN_VERSION,
    checkpoints: KITCHEN_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    logs: [],
  };
}

export function kitchenDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Owner kitchen, cookware, and small-electrics readiness for the Provo Canyon River House and the Ranch House. Checkpoints start unlogged. The service log starts empty. Record a check, descale, filter swap, knife sharpening, or replacement when the work is done.';
  }
  return 'Owner kitchen, cookware, and small-electrics readiness for the Provo Canyon River House, the Ranch House, and Lindon House. Checkpoints start unlogged. The service log starts empty. Record a check, descale, filter swap, knife sharpening, or replacement when the work is done.';
}

export function kitchenRefusalMessage(reason: KitchenRefusal): string {
  if (reason === 'hidden') return 'That house is off this desk.';
  if (reason === 'amenity') return 'That note does not belong on this house.';
  if (reason === 'not_found') return 'That checkpoint is not on this desk.';
  return 'Check the house, the category, and the note.';
}

function readDate(value: unknown): string | null | 'bad' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isKitchenIso(trimmed)) return 'bad';
  return trimmed;
}

function overlayFrom(row: unknown): { id: string; lastCheckedIso: string | null; condition: KitchenCondition; notes: string } | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  const lastCheckedIso = readDate(row.lastCheckedIso);
  const condition = isCondition(row.condition) ? row.condition : 'watch';
  const notes = scrubKitchenText(row.notes, { house: starter.house, max: NOTE_LIMIT });
  return {
    id: starter.id,
    lastCheckedIso: lastCheckedIso === 'bad' ? null : lastCheckedIso,
    condition,
    notes,
  };
}

function readCheckpointLink(value: unknown, house: KitchenHouseId): string | null {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') return null;
  const id = value.trim();
  if (!ROW_ID.test(id)) return null;
  const starter = STARTER_BY_ID.get(id);
  if (!starter || starter.house !== house) return null;
  return id;
}

function sanitizeLog(value: unknown): KitchenLog | null {
  if (!isRecord(value) || !isHouse(value.house) || !isCategory(value.category) || !isKind(value.kind)) return null;
  if (!isCondition(value.condition)) return null;
  if (typeof value.id !== 'string' || !ROW_ID.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  if (!kindFits(value.kind, value.category)) return null;
  const label = scrubKitchenText(value.label, { house: value.house, max: LABEL_LIMIT });
  if (!usableLabel(label)) return null;
  const logged = readDate(value.loggedIso);
  return {
    id: value.id,
    house: value.house,
    category: value.category,
    kind: value.kind,
    checkpointId: readCheckpointLink(value.checkpointId, value.house),
    label,
    loggedIso: logged === 'bad' ? null : logged,
    condition: value.condition,
    notes: scrubKitchenText(value.notes, { house: value.house, max: NOTE_LIMIT }),
  };
}

function compareLogs(a: KitchenLog, b: KitchenLog): number {
  const aIso = a.loggedIso ?? '';
  const bIso = b.loggedIso ?? '';
  if (aIso !== bIso) return aIso < bIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

export function sanitizeKitchenState(state: unknown): KitchenState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastCheckedIso: string | null; condition: KitchenCondition; notes: string }>();
  for (const row of checkpointsIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const checkpoints = KITCHEN_CHECKPOINTS.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return {
      ...copyStarter(starter),
      lastCheckedIso: overlay.lastCheckedIso,
      condition: overlay.condition,
      notes: overlay.notes,
    };
  });
  const seen = new Set<string>();
  const logs: KitchenLog[] = [];
  for (const row of logsIn) {
    const log = sanitizeLog(row);
    if (!log || seen.has(log.id)) continue;
    seen.add(log.id);
    logs.push(log);
  }
  logs.sort(compareLogs);
  return { version: KITCHEN_VERSION, checkpoints, logs };
}

function project(state: KitchenState, opts?: KitchenOptions): KitchenState {
  if (opts?.hideLindon !== true) return state;
  return {
    version: KITCHEN_VERSION,
    checkpoints: state.checkpoints.filter((row) => row.house !== 'lindon'),
    logs: state.logs.filter((row) => row.house !== 'lindon'),
  };
}

function fail(state: KitchenState, reason: KitchenRefusal, opts?: KitchenOptions): KitchenWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function isLindonId(id: unknown): boolean {
  return typeof id === 'string' && id.trim().toLowerCase().startsWith('lindon:');
}

function isLindonHouse(house: unknown): boolean {
  return typeof house === 'string' && house.trim().toLowerCase() === 'lindon';
}

function targetsHidden(opts: KitchenOptions | undefined, house: unknown, id?: unknown): boolean {
  if (opts?.hideLindon !== true) return false;
  return isLindonHouse(house) || isLindonId(id);
}

function scopedHouses(query?: KitchenQuery): KitchenHouseId[] {
  const visible = visibleKitchenHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(row: KitchenCheckpoint, todayIso: string, hide: boolean): ListedKitchenCheckpoint {
  const timing = kitchenTiming(row, todayIso);
  return {
    ...row,
    zone: presentField(row.zone, hide),
    label: presentField(row.label, hide),
    notes: presentField(row.notes, hide),
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    conditionLabel: CONDITION_LABEL[row.condition],
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    houseLabel: presentField(HOUSE_LABEL[row.house], hide),
    categoryLabel: CATEGORY_LABEL[row.category],
  };
}

export function listKitchenCheckpoints(state: KitchenState | null | undefined, query?: KitchenQuery): ListedKitchenCheckpoint[] {
  const today = resolveKitchenToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  const hide = query?.hideLindon === true;
  if (category && category !== 'all' && !isCategory(category)) return [];
  return project(sanitizeKitchenState(state), query)
    .checkpoints.filter((row) => houses.has(row.house) && (!category || category === 'all' || row.category === category))
    .map((row) => decorate(row, today, hide))
    .sort((a, b) => {
      const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
      if (houseDelta !== 0) return houseDelta;
      const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
      if (categoryDelta !== 0) return categoryDelta;
      return a.label.localeCompare(b.label);
    });
}

export function listKitchenLogs(state: KitchenState | null | undefined, query?: KitchenQuery): ListedKitchenLog[] {
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  const hide = query?.hideLindon === true;
  if (category && category !== 'all' && !isCategory(category)) return [];
  return project(sanitizeKitchenState(state), query)
    .logs.filter((row) => houses.has(row.house) && (!category || category === 'all' || row.category === category))
    .map((row) => ({
      ...row,
      label: presentField(row.label, hide),
      notes: presentField(row.notes, hide),
      houseLabel: presentField(HOUSE_LABEL[row.house], hide),
      categoryLabel: CATEGORY_LABEL[row.category],
      kindLabel: KIND_LABEL[row.kind],
      conditionLabel: CONDITION_LABEL[row.condition],
    }));
}

export function summarizeKitchen(state: KitchenState | null | undefined, query?: KitchenQuery): KitchenSummary {
  const rows = listKitchenCheckpoints(state, query);
  return {
    asOf: resolveKitchenToday(query?.todayIso),
    partnerView: query?.hideLindon === true,
    total: rows.length,
    current: rows.filter((row) => row.status === 'current').length,
    dueSoon: rows.filter((row) => row.status === 'due_soon').length,
    overdue: rows.filter((row) => row.status === 'overdue').length,
    unlogged: rows.filter((row) => row.status === 'unlogged').length,
    ready: rows.filter((row) => row.condition === 'ready').length,
    watch: rows.filter((row) => row.condition === 'watch').length,
    needsAction: rows.filter((row) => row.condition === 'needs_action').length,
  };
}

function checkpointById(state: KitchenState, id: string): KitchenCheckpoint | null {
  return state.checkpoints.find((row) => row.id === id) ?? null;
}

function kindFits(kind: KitchenLogKind, category: KitchenCategory): boolean {
  if (kind === 'check' || kind === 'replacement') return true;
  if (kind === 'descale') return category === 'small_electric';
  if (kind === 'filter_swap') return category === 'water_ice_filter';
  return category === 'cookware_knives';
}

export function markKitchenChecked(state: KitchenState | null | undefined, id: string, opts?: KitchenOptions): KitchenWriteResult {
  const clean = sanitizeKitchenState(state);
  if (targetsHidden(opts, undefined, id)) return fail(clean, 'hidden', opts);
  if (typeof id !== 'string' || !STARTER_BY_ID.has(id)) return fail(clean, 'not_found', opts);
  const today = resolveKitchenToday(opts?.todayIso);
  const checkpoints = clean.checkpoints.map((row) => (row.id === id ? { ...row, lastCheckedIso: today, condition: 'ready' as const } : row));
  const next = { version: KITCHEN_VERSION, checkpoints, logs: clean.logs };
  return { ok: true, state: project(next, opts), checkpoint: checkpointById(next, id), log: null };
}

export function updateKitchenCheckpoint(
  state: KitchenState | null | undefined,
  id: string,
  patch: KitchenCheckpointPatch,
  opts?: KitchenOptions,
): KitchenWriteResult {
  const clean = sanitizeKitchenState(state);
  if (targetsHidden(opts, undefined, id)) return fail(clean, 'hidden', opts);
  if (typeof id !== 'string' || !STARTER_BY_ID.has(id)) return fail(clean, 'not_found', opts);
  const house = STARTER_BY_ID.get(id)?.house;
  if (!house) return fail(clean, 'not_found', opts);
  const existing = checkpointById(clean, id);
  if (!existing) return fail(clean, 'not_found', opts);
  let lastCheckedIso = existing.lastCheckedIso;
  if (patch.lastCheckedIso !== undefined) {
    const parsed = readDate(patch.lastCheckedIso);
    if (parsed === 'bad') return fail(clean, 'invalid', opts);
    lastCheckedIso = parsed;
  }
  let condition = existing.condition;
  if (patch.condition !== undefined) {
    if (!isCondition(patch.condition)) return fail(clean, 'invalid', opts);
    condition = patch.condition;
  }
  let notes = existing.notes;
  if (patch.notes !== undefined) {
    const original = typeof patch.notes === 'string' ? patch.notes : '';
    const cleaned = scrubKitchenText(original, { house, max: NOTE_LIMIT });
    if (tidy(original) && !cleaned && matchesAny(original, AMENITY[house])) return fail(clean, 'amenity', opts);
    notes = cleaned;
  }
  const checkpoints = clean.checkpoints.map((row) => (row.id === id ? { ...row, lastCheckedIso, condition, notes } : row));
  const next = { version: KITCHEN_VERSION, checkpoints, logs: clean.logs };
  return { ok: true, state: project(next, opts), checkpoint: checkpointById(next, id), log: null };
}

function allocateLogId(logs: readonly KitchenLog[], house: KitchenHouseId): string {
  const used = new Set(logs.map((log) => log.id));
  let n = 1;
  let id = `${house}:log-${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${house}:log-${n}`;
  }
  return id;
}

export function recordKitchenService(
  state: KitchenState | null | undefined,
  draft: KitchenLogDraft,
  opts?: KitchenOptions,
): KitchenWriteResult {
  const clean = sanitizeKitchenState(state);
  if (targetsHidden(opts, draft.house, draft.checkpointId)) return fail(clean, 'hidden', opts);
  if (!isHouse(draft.house) || !isCategory(draft.category) || !isKind(draft.kind)) return fail(clean, 'invalid', opts);
  if (!kindFits(draft.kind, draft.category)) return fail(clean, 'invalid', opts);
  let condition: KitchenCondition = 'ready';
  if (draft.condition != null && draft.condition !== '') {
    if (!isCondition(draft.condition)) return fail(clean, 'invalid', opts);
    condition = draft.condition;
  }
  const original = typeof draft.label === 'string' ? draft.label : '';
  const label = scrubKitchenText(original, { house: draft.house, max: LABEL_LIMIT });
  if (!usableLabel(label)) {
    return fail(clean, matchesAny(original, AMENITY[draft.house]) ? 'amenity' : 'invalid', opts);
  }
  let loggedIso: string | null;
  if (draft.loggedIso == null || draft.loggedIso.trim() === '') {
    loggedIso = resolveKitchenToday(opts?.todayIso);
  } else if (!isKitchenIso(draft.loggedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    loggedIso = draft.loggedIso.trim();
  }
  const notesOriginal = typeof draft.notes === 'string' ? draft.notes : '';
  const notes = scrubKitchenText(notesOriginal, { house: draft.house, max: NOTE_LIMIT });
  if (tidy(notesOriginal) && !notes && matchesAny(notesOriginal, AMENITY[draft.house]) && !usableLabel(label)) {
    return fail(clean, 'amenity', opts);
  }
  let checkpointId: string | null = null;
  if (draft.checkpointId != null && draft.checkpointId !== '') {
    if (typeof draft.checkpointId !== 'string') return fail(clean, 'invalid', opts);
    const starter = STARTER_BY_ID.get(draft.checkpointId);
    if (!starter) return fail(clean, 'not_found', opts);
    if (starter.house !== draft.house || starter.category !== draft.category) return fail(clean, 'invalid', opts);
    checkpointId = starter.id;
  }
  const log: KitchenLog = {
    id: allocateLogId(clean.logs, draft.house),
    house: draft.house,
    category: draft.category,
    kind: draft.kind,
    checkpointId,
    label,
    loggedIso,
    condition,
    notes,
  };
  const checkpoints = clean.checkpoints.map((row) => {
    if (row.id !== checkpointId) return row;
    return { ...row, lastCheckedIso: loggedIso, condition };
  });
  const logs = [...clean.logs, log].sort(compareLogs);
  const next = { version: KITCHEN_VERSION, checkpoints, logs };
  return { ok: true, state: project(next, opts), checkpoint: checkpointId ? checkpointById(next, checkpointId) : null, log };
}

export function deleteKitchenLog(state: KitchenState | null | undefined, id: string, opts?: KitchenOptions): KitchenWriteResult {
  const clean = sanitizeKitchenState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (targetsHidden(opts, undefined, id)) return fail(clean, 'hidden', opts);
  const existing = clean.logs.find((log) => log.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (targetsHidden(opts, existing.house, existing.id)) return fail(clean, 'hidden', opts);
  const next = { version: KITCHEN_VERSION, checkpoints: clean.checkpoints, logs: clean.logs.filter((log) => log.id !== id) };
  return { ok: true, state: project(next, opts), checkpoint: null, log: existing };
}

export function resetVisibleKitchen(state: KitchenState | null | undefined, opts?: KitchenOptions): KitchenState {
  const houses = new Set(visibleKitchenHouses(opts?.hideLindon === true));
  const clean = sanitizeKitchenState(state);
  const checkpoints = clean.checkpoints.map((row) => {
    if (!houses.has(row.house)) return row;
    const starter = STARTER_BY_ID.get(row.id);
    return starter ? copyStarter(starter) : row;
  });
  const logs = clean.logs.filter((log) => !houses.has(log.house));
  return project({ version: KITCHEN_VERSION, checkpoints, logs }, opts);
}

function joinHouseNames(houses: readonly KitchenHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

/** Plain-text kitchen turnover brief. Honors hideLindon. */
export function formatKitchenBriefText(state: KitchenState | null | undefined, query?: KitchenQuery): string {
  const summary = summarizeKitchen(state, query);
  const checkpoints = listKitchenCheckpoints(state, query);
  const logs = listKitchenLogs(state, query);
  const houses = scopedHouses(query);
  const lines = [
    'Kitchen Turnover Brief',
    `As of ${summary.asOf}`,
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Current: ${summary.current}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Unlogged: ${summary.unlogged}`,
    `Ready: ${summary.ready}`,
    `Watch: ${summary.watch}`,
    `Needs action: ${summary.needsAction}`,
    '',
  ];
  if (query?.category && query.category !== 'all' && isCategory(query.category)) {
    lines.splice(3, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    const rows = checkpoints.filter((row) => row.house === house);
    if (rows.length === 0) {
      lines.push('  No checkpoints for this filter.');
      lines.push('');
      continue;
    }
    for (const row of rows) {
      lines.push(`  ${row.categoryLabel} · ${row.zone}`);
      lines.push(`    ${row.label}`);
      lines.push(`    Status: ${row.statusLabel}`);
      lines.push(`    Condition: ${row.conditionLabel}`);
      lines.push(`    Cadence: ${row.cadenceDays} days`);
      lines.push(`    Last checked: ${row.lastCheckedIso ?? 'not recorded'}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Service and replacement log');
  if (logs.length === 0) {
    lines.push('  No service logs recorded.');
  } else {
    for (const log of logs) {
      lines.push(`  ${log.houseLabel} · ${log.kindLabel} · ${log.conditionLabel} · ${log.loggedIso ?? 'date not recorded'}`);
      lines.push(`    ${log.label}`);
      if (log.notes) lines.push(`    Note: ${log.notes}`);
    }
  }
  lines.push('');
  lines.push('Dates stay blank until an owner records a real check. Leave door codes, Wi-Fi passwords, phone numbers, and prices off this sheet.');
  return sealPartner(`${lines.join('\n')}\n`, query?.hideLindon === true);
}

/** RFC-style cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeKitchenCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportKitchenCsv(state: KitchenState | null | undefined, query?: KitchenQuery): string {
  const header = [
    'record',
    'id',
    'house',
    'house_label',
    'category',
    'category_label',
    'kind',
    'condition',
    'zone',
    'label',
    'cadence_days',
    'status',
    'days_since',
    'days_remaining',
    'last_checked',
    'notes',
  ];
  const lines = [header.join(',')];
  for (const row of listKitchenCheckpoints(state, query)) {
    const cells = [
      'checkpoint',
      row.id,
      row.house,
      row.houseLabel,
      row.category,
      row.categoryLabel,
      '',
      row.condition,
      row.zone,
      row.label,
      String(row.cadenceDays),
      row.status,
      row.daysSince == null ? '' : String(row.daysSince),
      row.daysRemaining == null ? '' : String(row.daysRemaining),
      row.lastCheckedIso ?? '',
      row.notes,
    ];
    lines.push(cells.map((cell) => escapeKitchenCsvCell(cell)).join(','));
  }
  for (const log of listKitchenLogs(state, query)) {
    const cells = [
      'log',
      log.id,
      log.house,
      log.houseLabel,
      log.category,
      log.categoryLabel,
      log.kind,
      log.condition,
      'Service log',
      log.label,
      '',
      'logged',
      '',
      '',
      log.loggedIso ?? '',
      log.notes,
    ];
    lines.push(cells.map((cell) => escapeKitchenCsvCell(cell)).join(','));
  }
  return sealPartner(`${lines.join('\n')}\n`, query?.hideLindon === true);
}

export function exportKitchenJson(state: KitchenState | null | undefined, query?: KitchenQuery): string {
  const summary = summarizeKitchen(state, query);
  const checkpoints = listKitchenCheckpoints(state, query).map((row) => ({
    record: 'checkpoint',
    id: row.id,
    house: row.house,
    houseLabel: row.houseLabel,
    category: row.category,
    categoryLabel: row.categoryLabel,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    status: row.status,
    statusLabel: row.statusLabel,
    condition: row.condition,
    conditionLabel: row.conditionLabel,
    daysSince: row.daysSince,
    daysRemaining: row.daysRemaining,
    lastCheckedIso: row.lastCheckedIso,
    notes: row.notes,
  }));
  const logs = listKitchenLogs(state, query).map((log) => ({
    record: 'log',
    id: log.id,
    house: log.house,
    houseLabel: log.houseLabel,
    category: log.category,
    categoryLabel: log.categoryLabel,
    kind: log.kind,
    kindLabel: log.kindLabel,
    condition: log.condition,
    conditionLabel: log.conditionLabel,
    checkpointId: log.checkpointId,
    label: log.label,
    loggedIso: log.loggedIso,
    notes: log.notes,
  }));
  const body = JSON.stringify(
    {
      version: KITCHEN_VERSION,
      title: 'Kitchen Turnover Brief',
      asOf: summary.asOf,
      partnerView: summary.partnerView,
      summary,
      checkpoints,
      logs,
    },
    null,
    2,
  );
  return sealPartner(`${body}\n`, query?.hideLindon === true);
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: KitchenStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(KITCHEN_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== KITCHEN_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.logs)) return null;
    return { checkpoints: parsed.checkpoints, logs: parsed.logs };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[], house: KitchenHouseId): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== house) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadKitchenReadiness(store: KitchenStore, opts?: KitchenOptions): KitchenState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterKitchenState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterKitchenState(opts);
  return project(sanitizeKitchenState({ version: KITCHEN_VERSION, checkpoints: stored.checkpoints, logs: stored.logs }), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveKitchenReadiness(store: KitchenStore, state: KitchenState | null | undefined, opts?: KitchenOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeKitchenState(state);
  if (!hide) {
    try {
      store.setItem(KITCHEN_STORAGE_KEY, JSON.stringify({ version: KITCHEN_VERSION, checkpoints: clean.checkpoints, logs: clean.logs }));
    } catch {
      /* This visit still shows the desk when storage is blocked. */
    }
    return;
  }
  const read = readRaw(store);
  if (!read.ok) return;
  let keptCheckpoints: Record<string, unknown>[] = [];
  let keptLogs: Record<string, unknown>[] = [];
  if (read.raw != null && read.raw.trim() !== '') {
    const stored = parseStored(read.raw);
    if (!stored) return;
    keptCheckpoints = rawHouseRows(stored.checkpoints, 'lindon');
    keptLogs = rawHouseRows(stored.logs, 'lindon');
  }
  const visible = project(clean, { hideLindon: true });
  const checkpointIds = new Set(keptCheckpoints.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const checkpoints = [...visible.checkpoints.filter((row) => !checkpointIds.has(row.id)), ...keptCheckpoints];
  const logs = [...visible.logs.filter((row) => !logIds.has(row.id)), ...keptLogs];
  try {
    store.setItem(KITCHEN_STORAGE_KEY, JSON.stringify({ version: KITCHEN_VERSION, checkpoints, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: KitchenHouseId): string {
  return KITCHEN_CHECKPOINTS.filter((row) => row.house === house)
    .map((row) => `${row.zone}\n${row.label}`)
    .join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  for (const row of KITCHEN_CHECKPOINTS) {
    if (seen.has(row.id)) throw new Error(`kitchen duplicate ${row.id}`);
    seen.add(row.id);
    if (!row.id.startsWith(`${row.house}:`)) throw new Error(`kitchen id house ${row.id}`);
    if (row.lastCheckedIso !== null || row.notes !== '' || row.condition !== 'watch') throw new Error(`kitchen blank ${row.id}`);
    if (row.cadenceDays !== defaultKitchenCadence(row.category) || row.cadenceDays <= KITCHEN_DUE_SOON_DAYS) {
      throw new Error(`kitchen cadence ${row.id}`);
    }
    if (row.label.length > LABEL_LIMIT || row.zone.length > ZONE_LIMIT) throw new Error(`kitchen length ${row.id}`);
    if (scrubKitchenText(row.label, { house: row.house, max: LABEL_LIMIT }) !== row.label) throw new Error(`kitchen scrub ${row.id}`);
    if (scrubKitchenText(row.zone, { house: row.house, max: ZONE_LIMIT }) !== row.zone) throw new Error(`kitchen zone scrub ${row.id}`);
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(`${row.label} ${row.zone}`)) throw new Error(`kitchen secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(row.label)) throw new Error(`kitchen date ${row.id}`);
    if (/\b(?:model|serial|sku)\b/i.test(`${row.label} ${row.zone}`)) throw new Error(`kitchen serial ${row.id}`);
  }
  for (const house of KITCHEN_HOUSES) {
    for (const category of KITCHEN_CATEGORIES) {
      if (!KITCHEN_CHECKPOINTS.some((row) => row.house === house && row.category === category)) {
        throw new Error(`kitchen missing ${house} ${category}`);
      }
    }
  }
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/.test(river) || !/Recreation Wing/.test(river)) throw new Error('river lodge');
  if (!/ovens and range/.test(river) || !/spray-arm/.test(river) || !/garbage disposal/.test(river)) throw new Error('river appliances');
  if (!/ice-maker/.test(river) || !/water filter/.test(river) || !/dishwasher filter/.test(river)) throw new Error('river filters');
  if (!/Coffee makers/.test(river) || !/Blenders/.test(river) || !/griddles/.test(river) || !/toasters/.test(river)) throw new Error('river electrics');
  if (!/knife-block/.test(river) || !/large-pot/.test(river) || !/Outdoor grill grate and burner/.test(river)) throw new Error('river cookware');
  if (/fenced yard|pool table|pool-table|arcade|casita|game room|coffee station/i.test(river)) throw new Error('river amenity leak');
  if (!/Main kitchen appliances/.test(ranch) || !/appliance filter/.test(ranch) || !/Detached casita/.test(ranch)) throw new Error('ranch kitchen');
  if (!/descaling/.test(ranch) || !/servingware/.test(ranch) || !/patio prep/.test(ranch)) throw new Error('ranch service');
  if (/sauna|septic|ev charger|riverfront|\briver\b|\blindon\b|coffee station/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/dishwasher and fridge filter/.test(lindon) || !/Coffee station/.test(lindon) || !/small-electrics/.test(lindon)) throw new Error('lindon kitchen');
  if (!/utensil/.test(lindon) || !/barbecue/.test(lindon) || !/grate and burner/.test(lindon)) throw new Error('lindon grill');
  if (/hot tub|sauna|septic|ev charger|game room|\briver\b|casita|Main Lodge|Recreation Wing/i.test(lindon)) throw new Error('lindon amenity leak');
  if (starterKitchenState().logs.length !== 0) throw new Error('kitchen log not empty');
}

assertCatalog();
