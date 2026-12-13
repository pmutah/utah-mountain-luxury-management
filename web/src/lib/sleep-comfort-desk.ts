/**
 * Owner bedding, mattress, pillow, and sleep-quality turnover audit.
 *
 * This is the hard sleep surface. Sheet and towel par stays on the linen desk.
 *
 * River (Provo Canyon) keeps Main Lodge sleeping suites, the Recreation Wing
 * sleeping zone, and bunk and multi-bed hardware, plus waterproof protectors
 * and pillow encasements. River has no fenced yard, pool table, or arcade.
 * Ranch keeps main-house bedrooms, the detached casita sleeping suite,
 * waterproof mattress protectors, pillow loft, and frame hardware. Ranch has
 * no barrel sauna, septic, EV charger, or direct riverbank.
 * Lindon keeps primary and guest bedrooms, waterproof mattress protectors,
 * pillow encasements, and bed-frame hardware, plus the published downstairs
 * sofa bed and living-room futon. Lindon has no hot tub, barrel sauna, game
 * room, septic, or EV charger.
 *
 * Every starter checkpoint begins uninspected. The audit log starts empty.
 * Guest sleep capacity is read from SLEEPS. A partner session passes
 * `hideLindon`. Those saves leave Lindon rows on disk under
 * `uml-sleep-comfort-v1` and omit them from the desk, the brief, and exports.
 * This desk does not compute a management fee or a partner split.
 */
import { SLEEPS } from './house-stay';

export const SLEEP_COMFORT_STORAGE_KEY = 'uml-sleep-comfort-v1';
export const SLEEP_COMFORT_VERSION = 1;
export const SLEEP_BRIEF_TITLE = 'Sleep-Surface & Protector Audit Brief';
export const SLEEP_DUE_SOON_DAYS = 14;
export const MATTRESS_ROTATION_CADENCE_DAYS = 180;
export const PROTECTOR_CADENCE_DAYS = 90;
export const PILLOW_CADENCE_DAYS = 90;
export const FRAME_CADENCE_DAYS = 90;
export const SLEEPER_CADENCE_DAYS = 180;
export const SLEEP_LABEL_LIMIT = 140;
export const SLEEP_ZONE_LIMIT = 120;
export const SLEEP_NOTE_LIMIT = 400;
export const SLEEP_CADENCE_MAX = 3650;
export const SLEEP_CUSTOM_MAX = 80;
export const SLEEP_LOG_MAX = 240;
export const SLEEP_HONESTY_NOTICE =
  'Checkpoints stay uninspected until an owner records a real sleep-comfort audit. The audit log starts empty. This desk does not invent mattress brands, purchase dates, replacement prices, room counts, or phone numbers, and it does not store door codes or Wi-Fi passwords.';

export const SLEEP_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type SleepHouseId = (typeof SLEEP_HOUSES)[number];

export const SLEEP_CATEGORIES = [
  'mattress_rotation',
  'waterproof_protector',
  'pillow_encasement_loft',
  'frame_bunk_hardware',
  'sofa_sleeper_mechanism',
] as const;
export type SleepCategory = (typeof SLEEP_CATEGORIES)[number];

export const SLEEP_CONDITIONS = ['uninspected', 'comfort_pass', 'replace_soon', 'replaced'] as const;
export type SleepCondition = (typeof SLEEP_CONDITIONS)[number];

export const SLEEP_AUDIT_RESULTS = ['comfort_pass', 'replace_soon', 'replaced'] as const;
export type SleepAuditResult = (typeof SLEEP_AUDIT_RESULTS)[number];

export const SLEEP_CADENCE_STATUSES = ['uninspected', 'current', 'due_soon', 'overdue', 'replace_planned'] as const;
export type SleepCadenceStatus = (typeof SLEEP_CADENCE_STATUSES)[number];

export const HOUSE_LABEL: Record<SleepHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<SleepHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_AREA: Record<SleepHouseId, string> = {
  river:
    'Main Lodge sleeping suites, Recreation Wing sleeping zone, bunk and multi-bed hardware, waterproof protectors, and pillow encasements.',
  ranch:
    'Main house bedrooms, detached casita sleeping suite, waterproof mattress protectors, pillow loft, and frame hardware.',
  lindon: 'Primary and guest bedrooms, waterproof mattress protectors, pillow encasements, and bed-frame hardware.',
};

export const CATEGORY_LABEL: Record<SleepCategory, string> = {
  mattress_rotation: 'Mattress rotation',
  waterproof_protector: 'Waterproof protector',
  pillow_encasement_loft: 'Pillow encasement and loft',
  frame_bunk_hardware: 'Frame and bunk hardware',
  sofa_sleeper_mechanism: 'Sofa sleeper',
};

export const CONDITION_LABEL: Record<SleepCondition, string> = {
  uninspected: 'Uninspected',
  comfort_pass: 'Comfort pass',
  replace_soon: 'Replace soon',
  replaced: 'Replaced',
};

export const STATUS_LABEL: Record<SleepCadenceStatus, string> = {
  uninspected: 'Uninspected',
  current: 'Current',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  replace_planned: 'Replace planned',
};

export const RESULT_LABEL: Record<SleepAuditResult, string> = {
  comfort_pass: 'Comfort pass',
  replace_soon: 'Replace soon',
  replaced: 'Replaced',
};

export type SleepCheckpoint = {
  id: string;
  house: SleepHouseId;
  category: SleepCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  lastCheckedIso: string | null;
  condition: SleepCondition;
  notes: string;
  custom: boolean;
};

export type SleepAuditLog = {
  id: string;
  house: SleepHouseId;
  category: SleepCategory;
  checkpointId: string | null;
  result: SleepAuditResult;
  label: string;
  loggedIso: string | null;
  notes: string;
};

export type SleepState = {
  version: typeof SLEEP_COMFORT_VERSION;
  checkpoints: SleepCheckpoint[];
  logs: SleepAuditLog[];
};

export type SleepOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type SleepAuditOptions = SleepOptions & {
  notes?: string | null;
};

export type SleepQuery = SleepOptions & {
  house?: SleepHouseId | 'all';
  category?: SleepCategory | 'all';
};

export type SleepCheckpointDraft = {
  house: string;
  category: string;
  zone: string;
  label: string;
  cadenceDays?: number | string | null;
  notes?: string | null;
};

export type SleepRefusal = 'hidden' | 'invalid' | 'amenity' | 'protected' | 'not_found' | 'house_rule';

export type SleepWriteResult =
  | { ok: true; state: SleepState; id: string }
  | { ok: false; reason: SleepRefusal; state: SleepState };

export type SleepEvaluation = {
  status: SleepCadenceStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
};

export type ListedSleepCheckpoint = SleepCheckpoint & {
  status: SleepCadenceStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
  houseLabel: string;
  categoryLabel: string;
  conditionLabel: string;
  statusLabel: string;
};

export type ListedSleepLog = SleepAuditLog & {
  houseLabel: string;
  categoryLabel: string;
  resultLabel: string;
};

export type SleepKpis = {
  total: number;
  uninspected: number;
  current: number;
  dueSoon: number;
  overdue: number;
  replacePlanned: number;
  logCount: number;
};

/** Storage with getItem and setItem. Tests pass an in-memory store. */
export type SleepStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<SleepHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<SleepCategory, number> = {
  mattress_rotation: 0,
  waterproof_protector: 1,
  pillow_encasement_loft: 2,
  frame_bunk_hardware: 3,
  sofa_sleeper_mechanism: 4,
};
const DAY_MS = 86_400_000;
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

const RIVER_AMENITY: readonly RegExp[] = [
  /\bfenced\s+yards?\b/gi,
  /\bpool[-\s]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bcasitas?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bbrick[-\s]?fireplaces?\b/gi,
  /\bstone[-\s]?fireplaces?\b/gi,
  /\bpergolas?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverbanks?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\bprovo\s+river\b/gi,
  /\bmain\s+lodges?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\bheated\s+game\s+garages?\b/gi,
  /\bgame\s+garages?\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bpool[-\s]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bbunks?\b/gi,
  /\bcasitas?\b/gi,
  /\bmain\s+lodges?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverbanks?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\bheated\s+game\s+garages?\b/gi,
  /\bgame\s+garages?\b/gi,
];

const AMENITY: Record<SleepHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

const LINDON_WORD = /\blindon(?:'s|’s)?\b/gi;

function starter(
  id: string,
  house: SleepHouseId,
  category: SleepCategory,
  zone: string,
  label: string,
): SleepCheckpoint {
  return Object.freeze({
    id,
    house,
    category,
    zone,
    label,
    cadenceDays: defaultSleepCadence(category),
    lastCheckedIso: null,
    condition: 'uninspected',
    notes: '',
    custom: false,
  });
}

export const SLEEP_STARTERS: readonly SleepCheckpoint[] = Object.freeze([
  starter(
    'river:lodge-mattress-rotation',
    'river',
    'mattress_rotation',
    'Main Lodge sleeping suites',
    'Main Lodge sleeping suites mattress rotation',
  ),
  starter(
    'river:lodge-waterproof-protector',
    'river',
    'waterproof_protector',
    'Main Lodge sleeping suites',
    'Main Lodge sleeping suites waterproof protector',
  ),
  starter(
    'river:lodge-pillow-encasement',
    'river',
    'pillow_encasement_loft',
    'Main Lodge sleeping suites',
    'Main Lodge sleeping suites pillow encasement',
  ),
  starter(
    'river:lodge-frame-hardware',
    'river',
    'frame_bunk_hardware',
    'Main Lodge sleeping suites',
    'Main Lodge sleeping suites bed-frame hardware',
  ),
  starter(
    'river:rec-mattress-rotation',
    'river',
    'mattress_rotation',
    'Recreation Wing sleeping zone',
    'Recreation Wing sleeping zone mattress rotation',
  ),
  starter(
    'river:rec-waterproof-protector',
    'river',
    'waterproof_protector',
    'Recreation Wing sleeping zone',
    'Recreation Wing sleeping zone waterproof protector',
  ),
  starter(
    'river:rec-pillow-encasement',
    'river',
    'pillow_encasement_loft',
    'Recreation Wing sleeping zone',
    'Recreation Wing sleeping zone pillow encasement',
  ),
  starter(
    'river:rec-bunk-hardware',
    'river',
    'frame_bunk_hardware',
    'Recreation Wing sleeping zone',
    'Recreation Wing sleeping zone bunk and multi-bed hardware',
  ),
  starter(
    'ranch:main-mattress-rotation',
    'ranch',
    'mattress_rotation',
    'Main house bedrooms',
    'Main house bedrooms mattress rotation',
  ),
  starter(
    'ranch:main-waterproof-protector',
    'ranch',
    'waterproof_protector',
    'Main house bedrooms',
    'Main house bedrooms waterproof mattress protector',
  ),
  starter(
    'ranch:main-pillow-loft',
    'ranch',
    'pillow_encasement_loft',
    'Main house bedrooms',
    'Main house bedrooms pillow loft and encasement',
  ),
  starter(
    'ranch:main-frame-hardware',
    'ranch',
    'frame_bunk_hardware',
    'Main house bedrooms',
    'Main house bedrooms frame hardware',
  ),
  starter(
    'ranch:casita-mattress-rotation',
    'ranch',
    'mattress_rotation',
    'Detached casita sleeping suite',
    'Detached casita sleeping suite mattress rotation',
  ),
  starter(
    'ranch:casita-waterproof-protector',
    'ranch',
    'waterproof_protector',
    'Detached casita sleeping suite',
    'Detached casita sleeping suite waterproof mattress protector',
  ),
  starter(
    'ranch:casita-pillow-loft',
    'ranch',
    'pillow_encasement_loft',
    'Detached casita sleeping suite',
    'Detached casita sleeping suite pillow loft and encasement',
  ),
  starter(
    'ranch:casita-frame-hardware',
    'ranch',
    'frame_bunk_hardware',
    'Detached casita sleeping suite',
    'Detached casita sleeping suite frame hardware',
  ),
  starter(
    'lindon:primary-mattress-rotation',
    'lindon',
    'mattress_rotation',
    'Primary bedrooms',
    'Primary bedrooms mattress rotation',
  ),
  starter(
    'lindon:guest-mattress-rotation',
    'lindon',
    'mattress_rotation',
    'Guest bedrooms',
    'Guest bedrooms mattress rotation',
  ),
  starter(
    'lindon:primary-waterproof-protector',
    'lindon',
    'waterproof_protector',
    'Primary bedrooms',
    'Primary bedrooms waterproof mattress protector',
  ),
  starter(
    'lindon:guest-waterproof-protector',
    'lindon',
    'waterproof_protector',
    'Guest bedrooms',
    'Guest bedrooms waterproof mattress protector',
  ),
  starter(
    'lindon:primary-pillow-encasement',
    'lindon',
    'pillow_encasement_loft',
    'Primary bedrooms',
    'Primary bedrooms pillow encasement',
  ),
  starter(
    'lindon:guest-pillow-encasement',
    'lindon',
    'pillow_encasement_loft',
    'Guest bedrooms',
    'Guest bedrooms pillow encasement',
  ),
  starter(
    'lindon:primary-frame-hardware',
    'lindon',
    'frame_bunk_hardware',
    'Primary bedrooms',
    'Primary bedrooms bed-frame hardware',
  ),
  starter(
    'lindon:guest-frame-hardware',
    'lindon',
    'frame_bunk_hardware',
    'Guest bedrooms',
    'Guest bedrooms bed-frame hardware',
  ),
  starter(
    'lindon:suite-sofa-sleeper',
    'lindon',
    'sofa_sleeper_mechanism',
    'Downstairs suite',
    'Downstairs suite sofa-bed mechanism',
  ),
  starter(
    'lindon:living-futon',
    'lindon',
    'sofa_sleeper_mechanism',
    'Living room',
    'Living room futon mechanism',
  ),
]);

const STARTER_BY_ID = new Map(SLEEP_STARTERS.map((row) => [row.id, row]));
const STARTER_IDS = new Set(STARTER_BY_ID.keys());

export function visibleSleepHouses(hideLindon = false): SleepHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

/** A sofa bed and a living-room futon are published at Lindon. The other houses do not get that category. */
export function sleepCategoryAllowed(house: SleepHouseId, category: SleepCategory): boolean {
  if (category === 'sofa_sleeper_mechanism') return house === 'lindon';
  return (SLEEP_CATEGORIES as readonly string[]).includes(category);
}

export function categoriesForHouse(house: SleepHouseId): SleepCategory[] {
  return SLEEP_CATEGORIES.filter((category) => sleepCategoryAllowed(house, category));
}

export function categoriesOnDesk(hideLindon = false): SleepCategory[] {
  const allowed = new Set<SleepCategory>();
  for (const house of visibleSleepHouses(hideLindon)) {
    for (const category of categoriesForHouse(house)) allowed.add(category);
  }
  return SLEEP_CATEGORIES.filter((category) => allowed.has(category));
}

export function defaultSleepCadence(category: SleepCategory): number {
  if (category === 'mattress_rotation') return MATTRESS_ROTATION_CADENCE_DAYS;
  if (category === 'waterproof_protector') return PROTECTOR_CADENCE_DAYS;
  if (category === 'pillow_encasement_loft') return PILLOW_CADENCE_DAYS;
  if (category === 'frame_bunk_hardware') return FRAME_CADENCE_DAYS;
  return SLEEPER_CADENCE_DAYS;
}

/** Published guest sleep capacity. The figure always comes from SLEEPS. */
export function sleepCapacityLine(house: SleepHouseId): string {
  return `Published guest sleep capacity ${SLEEPS[house]}.`;
}

export function sleepComfortDeskLead(hideLindon = false): string {
  const opening =
    'Owner desk for mattress rotation, waterproof protectors, pillow encasement and loft, frame and bunk hardware, and sofa-sleeper mechanisms. Sheet and towel par stays on the linen desk. Checkpoints start uninspected and the audit log starts empty.';
  const river = `The Provo Canyon River House, ${sleepCapacityLine('river')} Sleep zones: Main Lodge sleeping suites and the Recreation Wing sleeping zone, with bunk and multi-bed hardware, waterproof protectors, and pillow encasements. No fenced yard, pool table, or arcade.`;
  const ranch = `The Ranch House, ${sleepCapacityLine('ranch')} Sleep zones: main house bedrooms and the detached casita sleeping suite, with waterproof mattress protectors, pillow loft, and frame hardware. No barrel sauna, septic, EV charger, or direct riverbank.`;
  if (hideLindon) return `${opening} ${river} ${ranch}`;
  const lindon = `Lindon House, ${sleepCapacityLine('lindon')} Sleep zones: primary and guest bedrooms, with waterproof mattress protectors, pillow encasements, and bed-frame hardware. No hot tub, barrel sauna, game room, septic, or EV charger.`;
  return `${opening} ${river} ${ranch} ${lindon}`;
}

export function isSleepHouse(value: unknown): value is SleepHouseId {
  return typeof value === 'string' && (SLEEP_HOUSES as readonly string[]).includes(value);
}

export function isSleepCategory(value: unknown): value is SleepCategory {
  return typeof value === 'string' && (SLEEP_CATEGORIES as readonly string[]).includes(value);
}

export function isSleepCondition(value: unknown): value is SleepCondition {
  return value === 'uninspected' || value === 'comfort_pass' || value === 'replace_soon' || value === 'replaced';
}

export function isSleepAuditResult(value: unknown): value is SleepAuditResult {
  return value === 'comfort_pass' || value === 'replace_soon' || value === 'replaced';
}

export function isSleepDay(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function resolveSleepToday(todayIso?: string | null): string {
  if (typeof todayIso === 'string' && isSleepDay(todayIso)) return todayIso;
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function utcDayNumber(iso: string): number {
  const match = ISO_DAY.exec(iso);
  if (!match) return 0;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

function utcDaysBetween(fromIso: string, toIso: string): number {
  return utcDayNumber(toIso) - utcDayNumber(fromIso);
}

/** Add whole UTC days. Leap days follow the UTC calendar. */
export function sleepNextDueIso(lastCheckedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastCheckedIso !== 'string' || !isSleepDay(lastCheckedIso)) return null;
  if (!Number.isInteger(cadenceDays) || cadenceDays < 1 || cadenceDays > SLEEP_CADENCE_MAX) return null;
  const match = ISO_DAY.exec(lastCheckedIso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month - 1, day + cadenceDays)).toISOString().slice(0, 10);
}

function tidy(value: string): string {
  return value
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+([.,;:])/g, (gap) => gap.trim())
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function readPlain(value: unknown): string {
  return typeof value === 'string' ? tidy(value) : '';
}

function applyPatterns(text: string, patterns: readonly RegExp[]): string {
  let next = text;
  for (let pass = 0; pass < 3; pass += 1) {
    for (const pattern of patterns) {
      next = next.replace(new RegExp(pattern.source, pattern.flags), ' ');
    }
  }
  return next;
}

function matchesAny(text: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => new RegExp(pattern.source, pattern.flags.replace(/g/g, '')).test(text));
}

export function sleepAmenityForbidden(house: SleepHouseId, text: string): boolean {
  if (!isSleepHouse(house) || typeof text !== 'string' || text.trim() === '') return false;
  return matchesAny(text, AMENITY[house]);
}

/** Strip phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities. */
export function scrubSleepText(note: unknown, house: SleepHouseId, max = SLEEP_NOTE_LIMIT): string {
  if (typeof note !== 'string' || !isSleepHouse(house)) return '';
  const limit = Number.isInteger(max) && max > 0 ? max : SLEEP_NOTE_LIMIT;
  const cleaned = tidy(applyPatterns(note, [...SECRET_PATTERNS, ...AMENITY[house]]));
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

function redactLindon(text: string, hide: boolean): string {
  if (!hide || !text) return text;
  const cleaned = tidy(text.replace(LINDON_WORD, ' '));
  return /[A-Za-z0-9]/.test(cleaned) ? cleaned : '';
}

function sealDocument(text: string, hide: boolean): string {
  if (!hide) return text;
  return text.replace(LINDON_WORD, '');
}

function usable(text: string): boolean {
  return text.length >= 3 && /[A-Za-z]/.test(text);
}

function normalizeCadence(value: unknown, category: SleepCategory): number {
  const cadence = typeof value === 'number' ? value : Number(value);
  if (Number.isInteger(cadence) && cadence >= 1 && cadence <= SLEEP_CADENCE_MAX) return cadence;
  return defaultSleepCadence(category);
}

function normalizeDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || !isSleepDay(trimmed)) return null;
  return trimmed;
}

function normalizeCondition(value: unknown, lastCheckedIso: string | null): SleepCondition {
  if (value === 'comfort_pass' || value === 'replace_soon' || value === 'replaced') {
    return lastCheckedIso ? value : 'uninspected';
  }
  if (value === 'uninspected') return lastCheckedIso ? 'comfort_pass' : 'uninspected';
  return lastCheckedIso ? 'comfort_pass' : 'uninspected';
}

/**
 * UTC cadence against todayIso.
 * No check date stays uninspected and has no next due date.
 * replace_soon wins over the calendar as replace_planned.
 * Overdue begins the UTC day after nextDueIso. The due day is due_soon.
 * Due soon is the last 14 days of the cadence, including the due day.
 * A future check date stays current.
 * An invalid todayIso does not consult the clock.
 */
export function evaluateSleepCheckpoint(
  row: {
    lastCheckedIso?: string | null;
    cadenceDays?: number | null;
    condition?: string | null;
    category?: string | null;
  } | null | undefined,
  todayIso?: string,
): SleepEvaluation {
  const category = isSleepCategory(row?.category) ? row.category : 'mattress_rotation';
  const cadence = normalizeCadence(row?.cadenceDays, category);
  const last = typeof row?.lastCheckedIso === 'string' && isSleepDay(row.lastCheckedIso) ? row.lastCheckedIso : null;
  if (!last) return { status: 'uninspected', nextDueIso: null, daysSince: null, daysRemaining: null };
  const nextDueIso = sleepNextDueIso(last, cadence);
  const replacePlanned = row?.condition === 'replace_soon';
  if (todayIso != null && !isSleepDay(todayIso)) {
    return {
      status: replacePlanned ? 'replace_planned' : 'current',
      nextDueIso,
      daysSince: null,
      daysRemaining: null,
    };
  }
  const today = todayIso == null ? resolveSleepToday() : todayIso;
  const daysSince = utcDaysBetween(last, today);
  const daysRemaining = cadence - daysSince;
  if (replacePlanned) return { status: 'replace_planned', nextDueIso, daysSince, daysRemaining };
  if (daysSince > cadence) return { status: 'overdue', nextDueIso, daysSince, daysRemaining };
  if (daysRemaining <= SLEEP_DUE_SOON_DAYS) return { status: 'due_soon', nextDueIso, daysSince, daysRemaining };
  return { status: 'current', nextDueIso, daysSince, daysRemaining };
}

function cloneStarter(row: SleepCheckpoint): SleepCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastCheckedIso: null,
    condition: 'uninspected',
    notes: '',
    custom: false,
  };
}

function presentText(text: string, fallback: string): string {
  return /[A-Za-z0-9]/.test(text) ? text : fallback;
}

function redactCheckpoint(row: SleepCheckpoint, hide: boolean): SleepCheckpoint {
  if (!hide) return row;
  return {
    ...row,
    zone: presentText(redactLindon(row.zone, true), 'Sleep zone'),
    label: presentText(redactLindon(row.label, true), 'Sleep checkpoint'),
    notes: redactLindon(row.notes, true),
  };
}

function redactLog(row: SleepAuditLog, hide: boolean): SleepAuditLog {
  if (!hide) return row;
  return {
    ...row,
    label: presentText(redactLindon(row.label, true), 'Sleep audit'),
    notes: redactLindon(row.notes, true),
  };
}

function targetsLindon(id: string, house: SleepHouseId | null): boolean {
  if (house === 'lindon') return true;
  if (id.startsWith('lindon:') || id.startsWith('custom:lindon:')) return true;
  return STARTER_BY_ID.get(id)?.house === 'lindon';
}

function hiddenTarget(id: string, house: SleepHouseId | null, opts?: SleepOptions): boolean {
  return opts?.hideLindon === true && targetsLindon(id, house);
}

function sanitizeCustom(row: Record<string, unknown>): SleepCheckpoint | null {
  if (typeof row.id !== 'string' || !ROW_ID.test(row.id) || STARTER_IDS.has(row.id)) return null;
  if (!isSleepHouse(row.house) || !isSleepCategory(row.category)) return null;
  if (!sleepCategoryAllowed(row.house, row.category)) return null;
  const zoneRaw = readPlain(row.zone);
  const labelRaw = readPlain(row.label);
  if (!usable(zoneRaw) || !usable(labelRaw)) return null;
  if (zoneRaw.length > SLEEP_ZONE_LIMIT || labelRaw.length > SLEEP_LABEL_LIMIT) return null;
  if (sleepAmenityForbidden(row.house, `${zoneRaw}\n${labelRaw}`)) return null;
  const zone = scrubSleepText(zoneRaw, row.house, SLEEP_ZONE_LIMIT);
  const label = scrubSleepText(labelRaw, row.house, SLEEP_LABEL_LIMIT);
  const notes = scrubSleepText(row.notes, row.house);
  if (!usable(zone) || !usable(label)) return null;
  const lastCheckedIso = normalizeDay(row.lastCheckedIso);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone,
    label,
    cadenceDays: normalizeCadence(row.cadenceDays, row.category),
    lastCheckedIso,
    condition: normalizeCondition(row.condition, lastCheckedIso),
    notes,
    custom: true,
  };
}

function sanitizeLog(row: unknown, seen: Set<string>): SleepAuditLog | null {
  if (!isRecord(row) || typeof row.id !== 'string' || !ROW_ID.test(row.id) || seen.has(row.id)) return null;
  if (!isSleepHouse(row.house) || !isSleepCategory(row.category) || !isSleepAuditResult(row.result)) return null;
  if (!sleepCategoryAllowed(row.house, row.category)) return null;
  const labelRaw = readPlain(row.label);
  if (!usable(labelRaw) || labelRaw.length > SLEEP_LABEL_LIMIT) return null;
  if (sleepAmenityForbidden(row.house, labelRaw)) return null;
  const label = scrubSleepText(labelRaw, row.house, SLEEP_LABEL_LIMIT);
  if (!usable(label)) return null;
  const checkpointId = typeof row.checkpointId === 'string' && ROW_ID.test(row.checkpointId) ? row.checkpointId : null;
  if (checkpointId && checkpointId.startsWith('lindon:') && row.house !== 'lindon') return null;
  seen.add(row.id);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    checkpointId,
    result: row.result,
    label,
    loggedIso: normalizeDay(row.loggedIso),
    notes: scrubSleepText(row.notes, row.house),
  };
}

export function sanitizeSleepState(state: unknown): SleepState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastCheckedIso: string | null; condition: SleepCondition; notes: string }>();
  const customs: SleepCheckpoint[] = [];
  const seenCustom = new Set<string>();
  for (const row of checkpointsIn) {
    if (!isRecord(row) || typeof row.id !== 'string') continue;
    if (STARTER_IDS.has(row.id)) {
      const known = STARTER_BY_ID.get(row.id);
      if (!known) continue;
      const lastCheckedIso = normalizeDay(row.lastCheckedIso);
      overlays.set(row.id, {
        lastCheckedIso,
        condition: normalizeCondition(row.condition, lastCheckedIso),
        notes: scrubSleepText(row.notes, known.house),
      });
      continue;
    }
    if (customs.length >= SLEEP_CUSTOM_MAX || seenCustom.has(row.id)) continue;
    const custom = sanitizeCustom(row);
    if (!custom) continue;
    seenCustom.add(custom.id);
    customs.push(custom);
  }
  const checkpoints = [
    ...SLEEP_STARTERS.map((row) => {
      const base = cloneStarter(row);
      const overlay = overlays.get(row.id);
      if (!overlay) return base;
      return { ...base, lastCheckedIso: overlay.lastCheckedIso, condition: overlay.condition, notes: overlay.notes };
    }),
    ...customs,
  ];
  const seenLogs = new Set<string>();
  const logs: SleepAuditLog[] = [];
  for (const row of logsIn) {
    if (logs.length >= SLEEP_LOG_MAX) break;
    const log = sanitizeLog(row, seenLogs);
    if (log) logs.push(log);
  }
  return { version: SLEEP_COMFORT_VERSION, checkpoints, logs };
}

export function projectSleepState(state: SleepState | null | undefined, opts?: { hideLindon?: boolean }): SleepState {
  const hide = opts?.hideLindon === true;
  const clean = state ?? { version: SLEEP_COMFORT_VERSION, checkpoints: [], logs: [] };
  return {
    version: SLEEP_COMFORT_VERSION,
    checkpoints: clean.checkpoints.filter((row) => !(hide && row.house === 'lindon')).map((row) => redactCheckpoint(row, hide)),
    logs: clean.logs.filter((row) => !(hide && row.house === 'lindon')).map((row) => redactLog(row, hide)),
  };
}

export function starterSleepState(opts?: { hideLindon?: boolean }): SleepState {
  return projectSleepState(
    {
      version: SLEEP_COMFORT_VERSION,
      checkpoints: SLEEP_STARTERS.map((row) => cloneStarter(row)),
      logs: [],
    },
    opts,
  );
}

function viewOf(state: SleepState, opts?: SleepOptions): SleepState {
  return projectSleepState(state, { hideLindon: opts?.hideLindon === true });
}

function fail(state: SleepState | null | undefined, reason: SleepRefusal, opts?: SleepOptions): SleepWriteResult {
  const clean = sanitizeSleepState(state ?? { version: SLEEP_COMFORT_VERSION, checkpoints: [], logs: [] });
  return { ok: false, reason, state: viewOf(clean, opts) };
}

function stampDay(opts?: SleepOptions): string | 'invalid' {
  if (opts && 'todayIso' in opts && opts.todayIso != null) {
    return isSleepDay(opts.todayIso) ? opts.todayIso : 'invalid';
  }
  return resolveSleepToday();
}

function nextSerial(prefix: string, ids: readonly string[]): string {
  const taken = new Set(ids);
  let n = 1;
  let id = `${prefix}:${n}`;
  while (taken.has(id) || !ROW_ID.test(id)) {
    n += 1;
    id = `${prefix}:${n}`;
    if (n > SLEEP_LOG_MAX + SLEEP_CUSTOM_MAX + SLEEP_STARTERS.length) break;
  }
  return id;
}

export function recordSleepAudit(
  state: SleepState | null | undefined,
  checkpointId: string,
  result: string,
  opts?: SleepAuditOptions,
): SleepWriteResult {
  if (hiddenTarget(checkpointId, null, opts)) return fail(state, 'hidden', opts);
  if (!isSleepAuditResult(result)) return fail(state, 'invalid', opts);
  const today = stampDay(opts);
  if (today === 'invalid') return fail(state, 'invalid', opts);
  const clean = sanitizeSleepState(state);
  const current = clean.checkpoints.find((row) => row.id === checkpointId);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(current.id, current.house, opts)) return fail(clean, 'hidden', opts);
  const noteSource = opts && 'notes' in opts && opts.notes != null ? opts.notes : current.notes;
  if (typeof noteSource === 'string' && sleepAmenityForbidden(current.house, noteSource)) {
    const scrubbed = scrubSleepText(noteSource, current.house);
    if (sleepAmenityForbidden(current.house, noteSource) && scrubbed === readPlain(noteSource)) {
      return fail(clean, 'amenity', opts);
    }
  }
  const notes = scrubSleepText(noteSource, current.house);
  if (clean.logs.length >= SLEEP_LOG_MAX) return fail(clean, 'invalid', opts);
  const condition: SleepCondition = result;
  const checkpoints = clean.checkpoints.map((row) =>
    row.id === current.id ? { ...row, lastCheckedIso: today, condition, notes } : row,
  );
  const log: SleepAuditLog = {
    id: nextSerial(`log:${current.house}`, clean.logs.map((row) => row.id)),
    house: current.house,
    category: current.category,
    checkpointId: current.id,
    result,
    label: current.label,
    loggedIso: today,
    notes,
  };
  return { ok: true, id: log.id, state: viewOf({ version: SLEEP_COMFORT_VERSION, checkpoints, logs: [...clean.logs, log] }, opts) };
}

export function setSleepNote(
  state: SleepState | null | undefined,
  checkpointId: string,
  note: string,
  opts?: SleepOptions,
): SleepWriteResult {
  if (hiddenTarget(checkpointId, null, opts)) return fail(state, 'hidden', opts);
  const clean = sanitizeSleepState(state);
  const current = clean.checkpoints.find((row) => row.id === checkpointId);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(current.id, current.house, opts)) return fail(clean, 'hidden', opts);
  const raw = readPlain(note);
  if (raw.length > SLEEP_NOTE_LIMIT) return fail(clean, 'invalid', opts);
  const notes = scrubSleepText(raw, current.house);
  const checkpoints = clean.checkpoints.map((row) => (row.id === current.id ? { ...row, notes } : row));
  return { ok: true, id: current.id, state: viewOf({ ...clean, checkpoints }, opts) };
}

export function addSleepCheckpoint(
  state: SleepState | null | undefined,
  draft: SleepCheckpointDraft,
  opts?: SleepOptions,
): SleepWriteResult {
  const house = draft.house;
  if (opts?.hideLindon === true && house === 'lindon') return fail(state, 'hidden', opts);
  if (!isSleepHouse(house) || !isSleepCategory(draft.category)) return fail(state, 'invalid', opts);
  if (hiddenTarget('', house, opts)) return fail(state, 'hidden', opts);
  if (!sleepCategoryAllowed(house, draft.category)) return fail(state, 'house_rule', opts);
  const zoneRaw = readPlain(draft.zone);
  const labelRaw = readPlain(draft.label);
  if (!usable(zoneRaw) || !usable(labelRaw)) return fail(state, 'invalid', opts);
  if (zoneRaw.length > SLEEP_ZONE_LIMIT || labelRaw.length > SLEEP_LABEL_LIMIT) return fail(state, 'invalid', opts);
  if (sleepAmenityForbidden(house, `${zoneRaw}\n${labelRaw}`)) return fail(state, 'amenity', opts);
  const zone = scrubSleepText(zoneRaw, house, SLEEP_ZONE_LIMIT);
  const label = scrubSleepText(labelRaw, house, SLEEP_LABEL_LIMIT);
  if (!usable(zone) || !usable(label)) return fail(state, 'invalid', opts);
  const notes = scrubSleepText(draft.notes, house);
  let cadence = defaultSleepCadence(draft.category);
  if (draft.cadenceDays != null && String(draft.cadenceDays).trim() !== '') {
    const parsed = typeof draft.cadenceDays === 'number' ? draft.cadenceDays : Number(String(draft.cadenceDays).trim());
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > SLEEP_CADENCE_MAX) return fail(state, 'invalid', opts);
    cadence = parsed;
  }
  const clean = sanitizeSleepState(state);
  if (clean.checkpoints.filter((row) => row.custom).length >= SLEEP_CUSTOM_MAX) return fail(clean, 'invalid', opts);
  const id = nextSerial(`custom:${house}`, clean.checkpoints.map((row) => row.id));
  const checkpoint: SleepCheckpoint = {
    id,
    house,
    category: draft.category,
    zone,
    label,
    cadenceDays: cadence,
    lastCheckedIso: null,
    condition: 'uninspected',
    notes,
    custom: true,
  };
  return {
    ok: true,
    id,
    state: viewOf({ ...clean, checkpoints: [...clean.checkpoints, checkpoint] }, opts),
  };
}

export function removeSleepCheckpoint(
  state: SleepState | null | undefined,
  checkpointId: string,
  opts?: SleepOptions,
): SleepWriteResult {
  if (hiddenTarget(checkpointId, null, opts)) return fail(state, 'hidden', opts);
  const clean = sanitizeSleepState(state);
  const current = clean.checkpoints.find((row) => row.id === checkpointId);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(current.id, current.house, opts)) return fail(clean, 'hidden', opts);
  if (!current.custom || STARTER_IDS.has(current.id)) return fail(clean, 'protected', opts);
  const checkpoints = clean.checkpoints.filter((row) => row.id !== current.id);
  return { ok: true, id: current.id, state: viewOf({ ...clean, checkpoints }, opts) };
}

export function deleteSleepLog(state: SleepState | null | undefined, logId: string, opts?: SleepOptions): SleepWriteResult {
  if (opts?.hideLindon === true && (logId.startsWith('log:lindon:') || logId.startsWith('lindon:'))) {
    return fail(state, 'hidden', opts);
  }
  const clean = sanitizeSleepState(state);
  const current = clean.logs.find((row) => row.id === logId);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(current.id, current.house, opts)) return fail(clean, 'hidden', opts);
  const logs = clean.logs.filter((row) => row.id !== current.id);
  return { ok: true, id: current.id, state: viewOf({ ...clean, logs }, opts) };
}

export function resetVisibleSleep(state: SleepState | null | undefined, opts?: SleepOptions): SleepState {
  const visible = new Set(visibleSleepHouses(opts?.hideLindon === true));
  const clean = sanitizeSleepState(state);
  const checkpoints = clean.checkpoints.flatMap((row) => {
    if (!visible.has(row.house)) return [row];
    if (row.custom) return [];
    const known = STARTER_BY_ID.get(row.id);
    return [known ? cloneStarter(known) : row];
  });
  const logs = clean.logs.filter((row) => !visible.has(row.house));
  return viewOf({ version: SLEEP_COMFORT_VERSION, checkpoints, logs }, opts);
}

function queryToday(query: SleepQuery): string {
  return resolveSleepToday(query.todayIso);
}

function houseAllowed(house: SleepHouseId, query: SleepQuery): boolean {
  if (query.hideLindon === true && house === 'lindon') return false;
  if (query.house && query.house !== 'all' && query.house !== house) return false;
  return true;
}

function categoryAllowed(category: SleepCategory, query: SleepQuery): boolean {
  if (query.category && query.category !== 'all' && query.category !== category) return false;
  return true;
}

export function listSleepCheckpoints(state: SleepState | null | undefined, query: SleepQuery = {}): ListedSleepCheckpoint[] {
  const today = queryToday(query);
  const hide = query.hideLindon === true;
  const rows = projectSleepState(sanitizeSleepState(state), { hideLindon: hide }).checkpoints.filter(
    (row) => houseAllowed(row.house, query) && categoryAllowed(row.category, query),
  );
  return rows
    .map((row) => {
      const evaluation = evaluateSleepCheckpoint(row, today);
      return {
        ...row,
        status: evaluation.status,
        nextDueIso: evaluation.nextDueIso,
        daysSince: evaluation.daysSince,
        daysRemaining: evaluation.daysRemaining,
        houseLabel: redactLindon(HOUSE_LABEL[row.house], hide),
        categoryLabel: CATEGORY_LABEL[row.category],
        conditionLabel: CONDITION_LABEL[row.condition],
        statusLabel: STATUS_LABEL[evaluation.status],
      };
    })
    .sort((a, b) => {
      const house = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
      if (house !== 0) return house;
      const category = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
      if (category !== 0) return category;
      const zone = a.zone.localeCompare(b.zone);
      if (zone !== 0) return zone;
      return a.id.localeCompare(b.id);
    });
}

export function listSleepLogs(state: SleepState | null | undefined, query: SleepQuery = {}): ListedSleepLog[] {
  const hide = query.hideLindon === true;
  return projectSleepState(sanitizeSleepState(state), { hideLindon: hide })
    .logs.filter((row) => houseAllowed(row.house, query) && categoryAllowed(row.category, query))
    .map((row) => ({
      ...row,
      houseLabel: redactLindon(HOUSE_LABEL[row.house], hide),
      categoryLabel: CATEGORY_LABEL[row.category],
      resultLabel: RESULT_LABEL[row.result],
    }))
    .sort((a, b) => {
      const day = (b.loggedIso ?? '').localeCompare(a.loggedIso ?? '');
      if (day !== 0) return day;
      return a.id.localeCompare(b.id);
    });
}

export function sleepKpis(state: SleepState | null | undefined, query: SleepQuery = {}): SleepKpis {
  const rows = listSleepCheckpoints(state, query);
  const logs = listSleepLogs(state, query);
  return {
    total: rows.length,
    uninspected: rows.filter((row) => row.status === 'uninspected').length,
    current: rows.filter((row) => row.status === 'current').length,
    dueSoon: rows.filter((row) => row.status === 'due_soon').length,
    overdue: rows.filter((row) => row.status === 'overdue').length,
    replacePlanned: rows.filter((row) => row.status === 'replace_planned').length,
    logCount: logs.length,
  };
}

function joinHouseNames(houses: readonly SleepHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

function scopedHouses(query: SleepQuery): SleepHouseId[] {
  return visibleSleepHouses(query.hideLindon === true).filter((house) => houseAllowed(house, query));
}

/** Plain-text Sleep-Surface & Protector Audit Brief. Honors hideLindon. */
export function formatSleepBriefText(state: SleepState | null | undefined, query: SleepQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today };
  const summary = sleepKpis(state, scoped);
  const checkpoints = listSleepCheckpoints(state, scoped);
  const logs = listSleepLogs(state, scoped);
  const houses = scopedHouses(scoped);
  const lines = [
    SLEEP_BRIEF_TITLE,
    `As of ${today}`,
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Uninspected: ${summary.uninspected}`,
    `Current: ${summary.current}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Replace planned: ${summary.replacePlanned}`,
    `Audit log rows: ${summary.logCount}`,
    '',
  ];
  if (query.category && query.category !== 'all' && isSleepCategory(query.category)) {
    lines.splice(3, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    lines.push(sleepCapacityLine(house));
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
      lines.push(`    Next due: ${row.nextDueIso ?? 'not scheduled'}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Sleep-comfort audit log');
  if (logs.length === 0) {
    lines.push('  No sleep-comfort audit logs yet.');
  } else {
    for (const log of logs) {
      lines.push(`  ${log.houseLabel} · ${log.resultLabel} · ${log.loggedIso ?? 'date not recorded'}`);
      lines.push(`    ${log.label}`);
      if (log.notes) lines.push(`    Note: ${log.notes}`);
    }
  }
  lines.push('');
  lines.push(
    'Checkpoints stay uninspected until an owner records a real sleep-comfort audit. Leave door codes, Wi-Fi passwords, phone numbers, and prices off this sheet.',
  );
  return sealDocument(`${lines.join('\n')}\n`, query.hideLindon === true);
}

/** RFC-style cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeSleepCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportSleepCsv(state: SleepState | null | undefined, query: SleepQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today };
  const header = [
    'record',
    'id',
    'house',
    'house_label',
    'category',
    'category_label',
    'zone',
    'label',
    'cadence_days',
    'condition',
    'status',
    'result',
    'next_due',
    'days_since',
    'days_remaining',
    'last_checked',
    'logged_iso',
    'notes',
    'custom',
  ];
  const lines = [header.join(',')];
  for (const row of listSleepCheckpoints(state, scoped)) {
    const cells = [
      'checkpoint',
      row.id,
      row.house,
      row.houseLabel,
      row.category,
      row.categoryLabel,
      row.zone,
      row.label,
      String(row.cadenceDays),
      row.condition,
      row.status,
      '',
      row.nextDueIso ?? '',
      row.daysSince == null ? '' : String(row.daysSince),
      row.daysRemaining == null ? '' : String(row.daysRemaining),
      row.lastCheckedIso ?? '',
      '',
      row.notes,
      row.custom ? 'yes' : 'no',
    ];
    lines.push(cells.map((cell) => escapeSleepCsvCell(cell)).join(','));
  }
  for (const log of listSleepLogs(state, scoped)) {
    const cells = [
      'log',
      log.id,
      log.house,
      log.houseLabel,
      log.category,
      log.categoryLabel,
      '',
      log.label,
      '',
      '',
      'logged',
      log.result,
      '',
      '',
      '',
      '',
      log.loggedIso ?? '',
      log.notes,
      '',
    ];
    lines.push(cells.map((cell) => escapeSleepCsvCell(cell)).join(','));
  }
  return sealDocument(`${lines.join('\n')}\n`, query.hideLindon === true);
}

export function exportSleepJson(state: SleepState | null | undefined, query: SleepQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today };
  const hide = query.hideLindon === true;
  const body = {
    version: SLEEP_COMFORT_VERSION,
    title: SLEEP_BRIEF_TITLE,
    asOf: today,
    partnerView: hide,
    kpis: sleepKpis(state, scoped),
    checkpoints: listSleepCheckpoints(state, scoped).map((row) => ({
      id: row.id,
      house: row.house,
      houseLabel: row.houseLabel,
      category: row.category,
      categoryLabel: row.categoryLabel,
      zone: row.zone,
      label: row.label,
      cadenceDays: row.cadenceDays,
      condition: row.condition,
      conditionLabel: row.conditionLabel,
      status: row.status,
      statusLabel: row.statusLabel,
      nextDueIso: row.nextDueIso,
      daysSince: row.daysSince,
      daysRemaining: row.daysRemaining,
      lastCheckedIso: row.lastCheckedIso,
      notes: row.notes,
      custom: row.custom,
    })),
    logs: listSleepLogs(state, scoped).map((log) => ({
      id: log.id,
      house: log.house,
      houseLabel: log.houseLabel,
      category: log.category,
      categoryLabel: log.categoryLabel,
      checkpointId: log.checkpointId,
      result: log.result,
      resultLabel: log.resultLabel,
      label: log.label,
      loggedIso: log.loggedIso,
      notes: log.notes,
    })),
  };
  return sealDocument(`${JSON.stringify(body, null, 2)}\n`, hide);
}

export function sleepRefusalMessage(reason: SleepRefusal): string {
  if (reason === 'hidden') return 'That house is off this desk.';
  if (reason === 'house_rule') return 'That sleep category does not belong on this house.';
  if (reason === 'amenity') return 'That note names an amenity that is not on this house.';
  if (reason === 'protected') return 'Starter sleep checkpoints stay on the desk.';
  if (reason === 'not_found') return 'That sleep checkpoint is not on this desk.';
  return 'Check the house, the category, the zone, and the note.';
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: SleepStore): RawRead {
  try {
    const value = store.getItem(SLEEP_COMFORT_STORAGE_KEY);
    return { ok: true, raw: typeof value === 'string' ? value : null };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== SLEEP_COMFORT_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.logs)) return null;
    return { checkpoints: parsed.checkpoints, logs: parsed.logs };
  } catch {
    return null;
  }
}

function isLindonRecord(row: Record<string, unknown>): boolean {
  if (row.house === 'lindon') return true;
  const id = typeof row.id === 'string' ? row.id : '';
  return id.startsWith('lindon:') || id.startsWith('custom:lindon:') || id.startsWith('log:lindon:');
}

function rawHouseRows(rows: readonly unknown[]): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || !isLindonRecord(row)) continue;
    kept.push({ ...row });
  }
  return kept;
}

function serializeCheckpoint(row: SleepCheckpoint): Record<string, unknown> {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastCheckedIso: row.lastCheckedIso,
    condition: row.condition,
    notes: row.notes,
    custom: row.custom,
  };
}

function serializeLog(row: SleepAuditLog): Record<string, unknown> {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    checkpointId: row.checkpointId,
    result: row.result,
    label: row.label,
    loggedIso: row.loggedIso,
    notes: row.notes,
  };
}

export function loadSleepComfort(store: SleepStore, opts?: { hideLindon?: boolean }): SleepState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterSleepState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterSleepState(opts);
  return projectSleepState(sanitizeSleepState({ version: SLEEP_COMFORT_VERSION, checkpoints: stored.checkpoints, logs: stored.logs }), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveSleepComfort(store: SleepStore, state: SleepState | null | undefined, opts?: { hideLindon?: boolean }): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeSleepState(state);
  if (!hide) {
    try {
      store.setItem(
        SLEEP_COMFORT_STORAGE_KEY,
        JSON.stringify({
          version: SLEEP_COMFORT_VERSION,
          checkpoints: clean.checkpoints.map(serializeCheckpoint),
          logs: clean.logs.map(serializeLog),
        }),
      );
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
    keptCheckpoints = rawHouseRows(stored.checkpoints);
    keptLogs = rawHouseRows(stored.logs);
  }
  const visible = projectSleepState(clean, { hideLindon: true });
  const checkpointIds = new Set(keptCheckpoints.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const checkpoints = [
    ...visible.checkpoints.filter((row) => !checkpointIds.has(row.id)).map(serializeCheckpoint),
    ...keptCheckpoints,
  ];
  const logs = [...visible.logs.filter((row) => !logIds.has(row.id)).map(serializeLog), ...keptLogs];
  try {
    store.setItem(SLEEP_COMFORT_STORAGE_KEY, JSON.stringify({ version: SLEEP_COMFORT_VERSION, checkpoints, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}
