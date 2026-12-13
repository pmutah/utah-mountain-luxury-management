/**
 * Owner guest accessibility, mobility-aid, and family baby-gear audit desk.
 *
 * River (Provo Canyon) keeps a pack-n-play / portable crib, a high chair, Main
 * Lodge and Recreation Wing bath traction and stair-handrail checks, hallway
 * night-lights, heated-garage entry step lighting, and a hot-tub cover latch.
 * River has no fenced yard, so yard-gate checks are refused. It also has no
 * pool table and no arcade.
 * Ranch (foothill house) keeps a portable crib, a high chair, Main House and
 * detached casita bath traction, exterior and casita entry lighting, a fenced
 * yard gate, and a pergola hot-tub cover latch. Ranch has no barrel sauna,
 * septic, EV charger, or direct riverbank.
 * Lindon (Brandon's house) keeps a portable crib, a high chair, bath traction,
 * covered-porch step-edge lighting, hallway night-lights, and a fenced yard
 * gate. Lindon has no hot tub, barrel sauna, game room, septic, or EV charger.
 *
 * Starter checkpoints stay uninspected. The inspection log starts empty.
 * A partner session passes `hideLindon`. Those saves leave Lindon rows on disk
 * under `uml-family-accessibility-v1` and omit them from the desk, the brief,
 * and exports. This desk does not compute a management fee or a payout split.
 */
import { SLEEPS } from './house-stay';

export const FAMILY_STORAGE_KEY = 'uml-family-accessibility-v1';
export const FAMILY_VERSION = 1;
export const FAMILY_DUE_SOON_DAYS = 14;
export const FAMILY_LABEL_LIMIT = 140;
export const FAMILY_AREA_LIMIT = 120;
export const FAMILY_NOTE_LIMIT = 400;
export const FAMILY_INSPECTOR_LIMIT = 80;
export const FAMILY_CADENCE_MAX = 3650;
export const FAMILY_CUSTOM_MAX = 80;
export const FAMILY_LOG_MAX = 240;

export const FAMILY_CPSC_NOTICE =
  'CPSC Recall & Safe-Sleep Notice: verify portable cribs, high chairs, and child safety gear against cpsc.gov and recalls.gov before guest use. Remove damaged or recalled gear from service immediately. Never provide loose blankets or pillows in infant sleep spaces.';

export const FAMILY_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type FamilyHouseId = (typeof FAMILY_HOUSES)[number];

export const FAMILY_CATEGORIES = [
  'baby_sleep_gear',
  'feeding_highchair',
  'bath_traction_rails',
  'entry_lighting_steps',
  'yard_gate_safety',
] as const;
export type FamilyCategory = (typeof FAMILY_CATEGORIES)[number];

export const FAMILY_RECORDED_STATUSES = ['uninspected', 'pass', 'removed_from_service'] as const;
export type FamilyRecordedStatus = (typeof FAMILY_RECORDED_STATUSES)[number];

export const FAMILY_STATUSES = ['uninspected', 'pass', 'due_soon', 'overdue', 'removed_from_service'] as const;
export type FamilyStatus = (typeof FAMILY_STATUSES)[number];

export const FAMILY_RESULTS = ['pass', 'removed_from_service'] as const;
export type FamilyInspectionResult = (typeof FAMILY_RESULTS)[number];

/** Latch, sanitize, tightness, lighting, and gate cadence in UTC days. */
export const FAMILY_CADENCE_DAYS: Record<FamilyCategory, number> = {
  baby_sleep_gear: 30,
  feeding_highchair: 30,
  bath_traction_rails: 90,
  entry_lighting_steps: 30,
  yard_gate_safety: 30,
};

export const HOUSE_LABEL: Record<FamilyHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<FamilyHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_CONTEXT: Record<FamilyHouseId, string> = {
  river: `Provo Canyon. Pack-n-play, high chair, bath traction, night-lights, heated-garage entry lighting, and hot-tub cover checks for up to ${SLEEPS.river} guests in the Main Lodge and Recreation Wing.`,
  ranch: `Foothill house. Portable crib, high chair, detached casita bath and entry lighting, fenced yard gate, and pergola hot-tub cover checks for up to ${SLEEPS.ranch} guests.`,
  lindon: `Portable crib, high chair, bath traction, covered porch step-edge lighting, hallway night-lights, and fenced yard gate checks for up to ${SLEEPS.lindon} guests.`,
};

export const CATEGORY_LABEL: Record<FamilyCategory, string> = {
  baby_sleep_gear: 'Baby sleep gear',
  feeding_highchair: 'High chair and feeding',
  bath_traction_rails: 'Bath traction and rails',
  entry_lighting_steps: 'Entry lighting and steps',
  yard_gate_safety: 'Yard gate and latch',
};

export const STATUS_LABEL: Record<FamilyStatus, string> = {
  uninspected: 'Uninspected',
  pass: 'Pass',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  removed_from_service: 'Removed from service',
};

export const RESULT_LABEL: Record<FamilyInspectionResult, string> = {
  pass: 'Pass',
  removed_from_service: 'Removed from service',
};

export type FamilyCheckpoint = {
  id: string;
  house: FamilyHouseId;
  category: FamilyCategory;
  area: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real inspection. */
  lastCheckedIso: string | null;
  /** Recorded result. Cadence math derives due_soon and overdue from a pass. */
  status: FamilyRecordedStatus;
  notes: string;
  custom: boolean;
};

export type FamilyLog = {
  id: string;
  checkpointId: string;
  house: FamilyHouseId;
  category: FamilyCategory;
  result: FamilyInspectionResult;
  checkedIso: string;
  inspector: string;
  notes: string;
};

export type FamilyState = {
  checkpoints: FamilyCheckpoint[];
  logs: FamilyLog[];
};

export type FamilyOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type FamilyQuery = FamilyOptions & {
  house?: FamilyHouseId | 'all';
  category?: FamilyCategory | 'all';
};

export type FamilyInspectionDraft = {
  checkpointId: string;
  result?: string | null;
  checkedIso?: string | null;
  inspector?: string | null;
  notes?: string | null;
};

export type FamilyItemDraft = {
  house: string;
  category: string;
  area: string;
  label: string;
  cadenceDays?: number | string | null;
  notes?: string | null;
};

export type FamilyRefusal = 'hidden' | 'invalid' | 'amenity' | 'protected' | 'not_found' | 'house_rule';

export type FamilyWriteResult =
  | { ok: true; state: FamilyState; id: string }
  | { ok: false; reason: FamilyRefusal; state: FamilyState };

export type FamilyTiming = {
  status: FamilyStatus;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
};

export type ListedFamilyCheckpoint = Omit<FamilyCheckpoint, 'status'> & {
  recordedStatus: FamilyRecordedStatus;
  status: FamilyStatus;
  statusLabel: string;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
  houseLabel: string;
  categoryLabel: string;
};

export type ListedFamilyLog = FamilyLog & {
  houseLabel: string;
  categoryLabel: string;
  resultLabel: string;
};

export type FamilySummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  pass: number;
  dueSoon: number;
  overdue: number;
  uninspected: number;
  removed: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type FamilyStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<FamilyHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<FamilyCategory, number> = {
  baby_sleep_gear: 0,
  feeding_highchair: 1,
  bath_traction_rails: 2,
  entry_lighting_steps: 3,
  yard_gate_safety: 4,
};
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ID_TEXT = /^[a-z0-9][a-z0-9:-]{0,80}$/;
const CUSTOM_ID = /^custom:(river|ranch|lindon):\d+$/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b801[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b\d{10,11}\b/g,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9]{3,12}\b/gi,
  /\b(?:door|gate|lockbox)\s+codes?\s*[#*]?\d{3,8}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\b(?:lockbox|lock-box)\s*(?:pin|code)?\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|ssid|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
];

const RIVER_AMENITY: readonly RegExp[] = [
  /\bfenced\s+yards?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bdetached\s+casitas?\b/gi,
  /\bcasitas?\b/gi,
  /\bpergolas?\b/gi,
  /\bcovered\s+porch(?:es)?\b/gi,
  /\blindon(?:'s|’s)?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverfronts?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briver\b/gi,
  /\bcovered\s+porch(?:es)?\b/gi,
  /\blindon(?:'s|’s)?\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bpergolas?\b/gi,
  /\bdetached\s+casitas?\b/gi,
  /\bcasitas?\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverfronts?\b/gi,
  /\briver\b/gi,
  /\bmain\s+lodge\b/gi,
  /\brecreation\s+wing\b/gi,
  /\brec\s+wing\b/gi,
  /\bheated[\s-]?garage\b/gi,
];

const AMENITY: Record<FamilyHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function checkpoint(
  house: FamilyHouseId,
  category: FamilyCategory,
  slug: string,
  area: string,
  label: string,
  cadenceDays = FAMILY_CADENCE_DAYS[category],
): FamilyCheckpoint {
  return Object.freeze({
    id: `${house}:${category}:${slug}`,
    house,
    category,
    area,
    label,
    cadenceDays,
    lastCheckedIso: null,
    status: 'uninspected',
    notes: '',
    custom: false,
  });
}

export const FAMILY_CHECKPOINTS: readonly FamilyCheckpoint[] = Object.freeze([
  checkpoint(
    'river',
    'baby_sleep_gear',
    'pack-n-play',
    'Main Lodge',
    'Pack-n-play and portable crib latch and snug-mattress safety check',
  ),
  checkpoint(
    'river',
    'feeding_highchair',
    'harness-tray',
    'Main Lodge',
    'High-chair harness and tray sanitize check',
  ),
  checkpoint(
    'river',
    'bath_traction_rails',
    'lodge-mats',
    'Main Lodge and Rec Wing',
    'Bathroom non-slip mat and stair-handrail tightness check',
  ),
  checkpoint(
    'river',
    'entry_lighting_steps',
    'night-lights',
    'Hallway and heated garage',
    'Hallway night-lights and heated-garage entry step lighting check',
  ),
  checkpoint(
    'river',
    'bath_traction_rails',
    'hot-tub-cover',
    'Hot tub',
    'Hot-tub cover lock and latch child-safety check',
    30,
  ),
  checkpoint(
    'ranch',
    'baby_sleep_gear',
    'pack-n-play',
    'Main house',
    'Portable crib and pack-n-play latch and CPSC recall check',
  ),
  checkpoint(
    'ranch',
    'feeding_highchair',
    'buckle-tray',
    'Main house',
    'High-chair buckle and tray sanitize check',
  ),
  checkpoint(
    'ranch',
    'bath_traction_rails',
    'casita-mats',
    'Main House and detached casita',
    'Bath non-slip traction and handrail tightness check',
  ),
  checkpoint(
    'ranch',
    'entry_lighting_steps',
    'casita-entry',
    'Exterior walkway and detached casita',
    'Exterior walkway and casita entry lighting check',
  ),
  checkpoint(
    'ranch',
    'yard_gate_safety',
    'gate-hot-tub',
    'Fenced yard and pergola',
    'Fenced yard gate self-closing latch and pergola hot-tub cover latch safety check',
  ),
  checkpoint(
    'lindon',
    'baby_sleep_gear',
    'portable-crib',
    'Main house',
    'Portable crib latch and snug-mattress safety check',
  ),
  checkpoint(
    'lindon',
    'feeding_highchair',
    'harness-tray',
    'Main house',
    'High-chair safety and tray sanitize check',
  ),
  checkpoint(
    'lindon',
    'bath_traction_rails',
    'bath-mats',
    'Main bath',
    'Bath non-slip traction and handrail tightness check',
  ),
  checkpoint(
    'lindon',
    'entry_lighting_steps',
    'porch-lights',
    'Covered porch and hallway',
    'Covered porch step-edge lighting and hallway night-lights check',
  ),
  checkpoint(
    'lindon',
    'yard_gate_safety',
    'yard-gate',
    'Fenced yard',
    'Fenced yard gate latch safety check',
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, FamilyCheckpoint> = new Map(
  FAMILY_CHECKPOINTS.map((row) => [row.id, row]),
);
const STARTER_IDS = new Set(STARTER_BY_ID.keys());

export function isFamilyHouse(value: unknown): value is FamilyHouseId {
  return typeof value === 'string' && (FAMILY_HOUSES as readonly string[]).includes(value);
}

export function isFamilyCategory(value: unknown): value is FamilyCategory {
  return typeof value === 'string' && (FAMILY_CATEGORIES as readonly string[]).includes(value);
}

/** Yard-gate safety is Ranch and Lindon only. River House has no fenced yard. */
export function familyCategoryAllowed(house: FamilyHouseId, category: FamilyCategory): boolean {
  if (category === 'yard_gate_safety') return house === 'ranch' || house === 'lindon';
  return (
    category === 'baby_sleep_gear' ||
    category === 'feeding_highchair' ||
    category === 'bath_traction_rails' ||
    category === 'entry_lighting_steps'
  );
}

export function categoriesForHouse(house: FamilyHouseId): FamilyCategory[] {
  return FAMILY_CATEGORIES.filter((category) => familyCategoryAllowed(house, category));
}

export function defaultFamilyCadence(category: FamilyCategory): number {
  return FAMILY_CADENCE_DAYS[category];
}

export function visibleFamilyHouses(hideLindonOrOpts: boolean | FamilyOptions = false): FamilyHouseId[] {
  const hide = typeof hideLindonOrOpts === 'boolean' ? hideLindonOrOpts : hideLindonOrOpts?.hideLindon === true;
  if (hide) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function isFamilyIso(value: string): boolean {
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

export function resolveFamilyToday(todayIso?: string | null, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isFamilyIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Add whole UTC days. Leap days follow the UTC calendar. */
export function addIsoDays(iso: string, days: number): string | null {
  if (!isFamilyIso(iso) || !Number.isInteger(days)) return null;
  const match = ISO_DAY.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Next due date is lastCheckedIso plus cadenceDays. Uninspected rows have no due date. */
export function nextDueIso(lastCheckedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastCheckedIso !== 'string') return null;
  return addIsoDays(lastCheckedIso.trim(), cadenceDays);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isResult(value: unknown): value is FamilyInspectionResult {
  return value === 'pass' || value === 'removed_from_service';
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

function readPlain(value: unknown): string {
  return typeof value === 'string' ? tidy(value) : '';
}

function stripPatterns(text: string, patterns: readonly RegExp[]): string {
  let next = text;
  for (let pass = 0; pass < 3; pass += 1) {
    for (const pattern of patterns) {
      next = next.replace(new RegExp(pattern.source, pattern.flags), ' ');
    }
  }
  return next;
}

function matchesAny(text: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => new RegExp(pattern.source, pattern.flags.replaceAll('g', '')).test(text));
}

export function familyAmenityForbidden(house: FamilyHouseId, text: string): boolean {
  if (!isFamilyHouse(house) || typeof text !== 'string' || text.trim() === '') return false;
  return matchesAny(text, AMENITY[house]);
}

/** Strip phones, emails, prices, door codes, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubFamilyText(raw: unknown, house?: FamilyHouseId, max = FAMILY_NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let text = stripPatterns(raw, SECRET_PATTERNS);
  if (house && isFamilyHouse(house)) text = stripPatterns(text, AMENITY[house]);
  const cleaned = tidy(text);
  const limit = Number.isInteger(max) && max > 0 ? max : FAMILY_NOTE_LIMIT;
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

function redactLindon(text: string, hideLindon: boolean): string {
  if (!hideLindon || !text) return text;
  return tidy(text.replace(/\blindon(?:'s|’s)?\b/gi, ' '));
}

function redactDocument(text: string, hideLindon: boolean): string {
  if (!hideLindon) return text;
  return text
    .split('\n')
    .map((line) => redactLindon(line, true))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

/**
 * Uninspected with no pass date. A pass stays pass until the due-soon window,
 * then due_soon, then overdue the UTC day after nextDueIso. Removed gear stays
 * removed and drops off the cadence.
 */
export function familyTiming(
  row: { lastCheckedIso?: string | null; status?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): FamilyTiming {
  const recorded = row?.status;
  const last = typeof row?.lastCheckedIso === 'string' ? row.lastCheckedIso.trim() : '';
  const dated = last !== '' && isFamilyIso(last);
  if (recorded === 'removed_from_service') {
    const today = resolveFamilyToday(todayIso);
    const daysSince = dated ? utcDayNumber(today) - utcDayNumber(last) : null;
    return { status: 'removed_from_service', daysSince, daysRemaining: null, nextDueIso: null };
  }
  const cadence = row?.cadenceDays;
  if (recorded !== 'pass' || !dated || typeof cadence !== 'number' || !Number.isInteger(cadence) || cadence < 1) {
    return { status: 'uninspected', daysSince: null, daysRemaining: null, nextDueIso: null };
  }
  const today = resolveFamilyToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  const due = nextDueIso(last, cadence);
  if (daysSince > cadence) return { status: 'overdue', daysSince, daysRemaining, nextDueIso: due };
  if (daysRemaining <= FAMILY_DUE_SOON_DAYS) return { status: 'due_soon', daysSince, daysRemaining, nextDueIso: due };
  return { status: 'pass', daysSince, daysRemaining, nextDueIso: due };
}

export function evaluateFamilyCheckpoint(
  row: { lastCheckedIso?: string | null; status?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): FamilyStatus {
  return familyTiming(row, todayIso).status;
}

function copyStarter(row: FamilyCheckpoint): FamilyCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    area: row.area,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastCheckedIso: null,
    status: 'uninspected',
    notes: '',
    custom: false,
  };
}

export function starterFamilyState(opts?: FamilyOptions): FamilyState {
  const hide = opts?.hideLindon === true;
  return {
    checkpoints: FAMILY_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    logs: [],
  };
}

export function familyDeskLead(hideLindon = false): string {
  const where = hideLindon
    ? 'the Provo Canyon River House and the Utah Mountain Ranch'
    : 'the Provo Canyon River House, the Utah Mountain Ranch, and Lindon House';
  return `Owner and housekeeping ledger for baby gear and mobility aids at ${where}. Pack-n-plays, portable cribs, high chairs, step stools, non-slip mats, grab bars, handrails, night-lights, and step-edge lights start uninspected. The inspection log starts empty.`;
}

export function familyRefusalMessage(reason: FamilyRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'house_rule') return 'That category does not apply to this house.';
  if (reason === 'amenity') return 'That wording names an amenity this house does not have.';
  if (reason === 'protected') return 'Starter checkpoints stay on the desk.';
  if (reason === 'not_found') return 'That record is not on this desk.';
  return 'Check the house, the category, the date, and the inspection result.';
}

function readDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!isFamilyIso(trimmed)) return null;
  return trimmed;
}

function recordedFrom(status: unknown, last: string | null): FamilyRecordedStatus {
  if (status === 'removed_from_service') return 'removed_from_service';
  if (last && (status === 'pass' || status === 'due_soon' || status === 'overdue')) return 'pass';
  return 'uninspected';
}

function normalizeCadence(value: unknown, category: FamilyCategory): number | 'bad' {
  if (value == null) return defaultFamilyCadence(category);
  if (typeof value === 'string' && value.trim() === '') return defaultFamilyCadence(category);
  const parsed = typeof value === 'number' ? value : Number(typeof value === 'string' ? value.trim() : Number.NaN);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > FAMILY_CADENCE_MAX) return 'bad';
  return parsed;
}

function overlayFrom(row: unknown): { id: string; lastCheckedIso: string | null; status: FamilyRecordedStatus; notes: string } | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  const lastCheckedIso = readDate(row.lastCheckedIso);
  return {
    id: starter.id,
    lastCheckedIso,
    status: recordedFrom(row.status, lastCheckedIso),
    notes: scrubFamilyText(row.notes, starter.house, FAMILY_NOTE_LIMIT),
  };
}

function sanitizeCustom(row: unknown): FamilyCheckpoint | null {
  if (!isRecord(row) || row.custom === false) return null;
  if (typeof row.id !== 'string' || !CUSTOM_ID.test(row.id) || STARTER_IDS.has(row.id)) return null;
  if (!isFamilyHouse(row.house) || !row.id.startsWith(`custom:${row.house}:`)) return null;
  if (!isFamilyCategory(row.category) || !familyCategoryAllowed(row.house, row.category)) return null;
  const area = scrubFamilyText(row.area, row.house, FAMILY_AREA_LIMIT);
  const label = scrubFamilyText(row.label, row.house, FAMILY_LABEL_LIMIT);
  if (area.length < 2 || label.length < 3) return null;
  if (familyAmenityForbidden(row.house, `${readPlain(row.area)}\n${readPlain(row.label)}\n${readPlain(row.notes)}`)) return null;
  const cadenceDays = normalizeCadence(row.cadenceDays, row.category);
  if (cadenceDays === 'bad') return null;
  const lastCheckedIso = readDate(row.lastCheckedIso);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    area,
    label,
    cadenceDays,
    lastCheckedIso,
    status: recordedFrom(row.status, lastCheckedIso),
    notes: scrubFamilyText(row.notes, row.house, FAMILY_NOTE_LIMIT),
    custom: true,
  };
}

function sanitizeLog(value: unknown, checkpoints: readonly FamilyCheckpoint[]): FamilyLog | null {
  if (!isRecord(value) || !isFamilyHouse(value.house)) return null;
  if (typeof value.id !== 'string' || !ID_TEXT.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  if (typeof value.checkpointId !== 'string') return null;
  const checkpoint = checkpoints.find((row) => row.id === value.checkpointId);
  if (!checkpoint || checkpoint.house !== value.house) return null;
  if (!isResult(value.result)) return null;
  const checkedIso = readDate(value.checkedIso);
  if (!checkedIso) return null;
  const inspectorRaw = readPlain(value.inspector);
  const notesRaw = readPlain(value.notes);
  if (familyAmenityForbidden(checkpoint.house, `${inspectorRaw}\n${notesRaw}`)) return null;
  return {
    id: value.id,
    checkpointId: checkpoint.id,
    house: checkpoint.house,
    category: checkpoint.category,
    result: value.result,
    checkedIso,
    inspector: scrubFamilyText(value.inspector, checkpoint.house, FAMILY_INSPECTOR_LIMIT),
    notes: scrubFamilyText(value.notes, checkpoint.house, FAMILY_NOTE_LIMIT),
  };
}

function compareLogs(a: FamilyLog, b: FamilyLog): number {
  if (a.checkedIso !== b.checkedIso) return a.checkedIso < b.checkedIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

export function sanitizeFamilyState(state: unknown): FamilyState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastCheckedIso: string | null; status: FamilyRecordedStatus; notes: string }>();
  for (const row of checkpointsIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const starters = FAMILY_CHECKPOINTS.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return {
      ...copyStarter(starter),
      lastCheckedIso: overlay.lastCheckedIso,
      status: overlay.status,
      notes: overlay.notes,
    };
  });
  const seenCustom = new Set<string>();
  const customs: FamilyCheckpoint[] = [];
  for (const row of checkpointsIn) {
    const custom = sanitizeCustom(row);
    if (!custom || seenCustom.has(custom.id)) continue;
    seenCustom.add(custom.id);
    customs.push(custom);
    if (customs.length >= FAMILY_CUSTOM_MAX) break;
  }
  customs.sort((a, b) => a.id.localeCompare(b.id));
  const checkpoints = [...starters, ...customs];
  const seenLogs = new Set<string>();
  const logs: FamilyLog[] = [];
  for (const row of logsIn) {
    const entry = sanitizeLog(row, checkpoints);
    if (!entry || seenLogs.has(entry.id)) continue;
    seenLogs.add(entry.id);
    logs.push(entry);
  }
  logs.sort(compareLogs);
  return { checkpoints, logs: logs.slice(0, FAMILY_LOG_MAX) };
}

function viewOf(state: FamilyState, opts?: { hideLindon?: boolean }): FamilyState {
  if (opts?.hideLindon !== true) return state;
  return {
    checkpoints: state.checkpoints.filter((row) => row.house !== 'lindon'),
    logs: state.logs.filter((row) => row.house !== 'lindon'),
  };
}

function fail(state: FamilyState, reason: FamilyRefusal, opts?: FamilyOptions): FamilyWriteResult {
  return { ok: false, reason, state: viewOf(state, opts) };
}

function isHiddenTarget(opts: FamilyOptions | undefined, id?: string, house?: unknown): boolean {
  if (opts?.hideLindon !== true) return false;
  if (house === 'lindon') return true;
  return typeof id === 'string' && (id.startsWith('lindon:') || id.startsWith('custom:lindon:'));
}

function scopedHouses(query?: FamilyQuery): FamilyHouseId[] {
  const visible = visibleFamilyHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isFamilyHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(row: FamilyCheckpoint, todayIso: string): ListedFamilyCheckpoint {
  const timing = familyTiming(row, todayIso);
  return {
    ...row,
    recordedStatus: row.status,
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    nextDueIso: timing.nextDueIso,
    houseLabel: HOUSE_LABEL[row.house],
    categoryLabel: CATEGORY_LABEL[row.category],
  };
}

function compareCheckpoints(a: FamilyCheckpoint, b: FamilyCheckpoint): number {
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
  if (categoryDelta !== 0) return categoryDelta;
  if (a.custom !== b.custom) return a.custom ? 1 : -1;
  return a.label.localeCompare(b.label);
}

export function listFamilyCheckpoints(
  state: FamilyState | null | undefined,
  query?: FamilyQuery,
): ListedFamilyCheckpoint[] {
  const today = resolveFamilyToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return viewOf(sanitizeFamilyState(state), query)
    .checkpoints.filter((row) => houses.has(row.house) && (!category || category === 'all' || row.category === category))
    .sort(compareCheckpoints)
    .map((row) => decorate(row, today));
}

export function listFamilyLogs(state: FamilyState | null | undefined, query?: FamilyQuery): ListedFamilyLog[] {
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return viewOf(sanitizeFamilyState(state), query)
    .logs.filter((entry) => houses.has(entry.house) && (!category || category === 'all' || entry.category === category))
    .map((entry) => ({
      ...entry,
      houseLabel: HOUSE_LABEL[entry.house],
      categoryLabel: CATEGORY_LABEL[entry.category],
      resultLabel: RESULT_LABEL[entry.result],
    }));
}

export function listFamilyAlerts(
  state: FamilyState | null | undefined,
  query?: FamilyQuery,
): ListedFamilyCheckpoint[] {
  const rank: Record<FamilyStatus, number> = {
    overdue: 0,
    due_soon: 1,
    removed_from_service: 2,
    uninspected: 3,
    pass: 4,
  };
  return listFamilyCheckpoints(state, query)
    .filter((row) => row.status === 'overdue' || row.status === 'due_soon' || row.status === 'removed_from_service')
    .sort((a, b) => rank[a.status] - rank[b.status] || HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house] || a.id.localeCompare(b.id));
}

export function summarizeFamily(state: FamilyState | null | undefined, query?: FamilyQuery): FamilySummary {
  const rows = listFamilyCheckpoints(state, query);
  return {
    asOf: resolveFamilyToday(query?.todayIso),
    partnerView: query?.hideLindon === true,
    total: rows.length,
    pass: rows.filter((row) => row.status === 'pass').length,
    dueSoon: rows.filter((row) => row.status === 'due_soon').length,
    overdue: rows.filter((row) => row.status === 'overdue').length,
    uninspected: rows.filter((row) => row.status === 'uninspected').length,
    removed: rows.filter((row) => row.status === 'removed_from_service').length,
  };
}

function nextCustomId(checkpoints: readonly FamilyCheckpoint[], house: FamilyHouseId): string {
  const taken = new Set(checkpoints.map((row) => row.id));
  let n = 1;
  let id = `custom:${house}:${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `custom:${house}:${n}`;
  }
  return id;
}

function nextLogId(logs: readonly FamilyLog[], house: FamilyHouseId): string {
  const taken = new Set(logs.map((row) => row.id));
  let n = 1;
  let id = `${house}:log-${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `${house}:log-${n}`;
  }
  return id;
}

function latestLog(logs: readonly FamilyLog[], checkpointId: string): FamilyLog | null {
  let best: FamilyLog | null = null;
  for (const entry of logs) {
    if (entry.checkpointId !== checkpointId) continue;
    if (!best || entry.checkedIso > best.checkedIso || (entry.checkedIso === best.checkedIso && entry.id > best.id)) {
      best = entry;
    }
  }
  return best;
}

function applyLatest(checkpoints: readonly FamilyCheckpoint[], logs: readonly FamilyLog[], id: string, notes: string): FamilyCheckpoint[] {
  const latest = latestLog(logs, id);
  return checkpoints.map((row) => {
    if (row.id !== id) return row;
    if (!latest) return { ...row, lastCheckedIso: null, status: 'uninspected' };
    return {
      ...row,
      lastCheckedIso: latest.checkedIso,
      status: latest.result,
      notes: notes || latest.notes || row.notes,
    };
  });
}

export function recordFamilyInspection(
  state: FamilyState | null | undefined,
  draft: FamilyInspectionDraft,
  opts?: FamilyOptions,
): FamilyWriteResult {
  const clean = sanitizeFamilyState(state);
  const checkpointId = typeof draft?.checkpointId === 'string' ? draft.checkpointId : '';
  if (isHiddenTarget(opts, checkpointId)) return fail(clean, 'hidden', opts);
  const current = clean.checkpoints.find((row) => row.id === checkpointId);
  if (!current) return fail(clean, 'not_found', opts);
  if (isHiddenTarget(opts, current.id, current.house)) return fail(clean, 'hidden', opts);
  if (!isResult(draft.result)) return fail(clean, 'invalid', opts);
  if (clean.logs.length >= FAMILY_LOG_MAX) return fail(clean, 'invalid', opts);
  let checkedIso: string;
  if (draft.checkedIso == null || (typeof draft.checkedIso === 'string' && draft.checkedIso.trim() === '')) {
    checkedIso = resolveFamilyToday(opts?.todayIso);
  } else if (typeof draft.checkedIso !== 'string' || !isFamilyIso(draft.checkedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    checkedIso = draft.checkedIso.trim();
  }
  const inspectorRaw = readPlain(draft.inspector);
  const notesRaw = readPlain(draft.notes);
  if (inspectorRaw.length > FAMILY_INSPECTOR_LIMIT || notesRaw.length > FAMILY_NOTE_LIMIT) return fail(clean, 'invalid', opts);
  if (familyAmenityForbidden(current.house, `${inspectorRaw}\n${notesRaw}`)) return fail(clean, 'amenity', opts);
  const inspector = scrubFamilyText(inspectorRaw, current.house, FAMILY_INSPECTOR_LIMIT);
  const notes = scrubFamilyText(notesRaw, current.house, FAMILY_NOTE_LIMIT);
  const entry: FamilyLog = {
    id: nextLogId(clean.logs, current.house),
    checkpointId: current.id,
    house: current.house,
    category: current.category,
    result: draft.result,
    checkedIso,
    inspector,
    notes,
  };
  const logs = [...clean.logs, entry].sort(compareLogs);
  const checkpoints = applyLatest(clean.checkpoints, logs, current.id, notes);
  const next = { checkpoints, logs };
  return { ok: true, id: entry.id, state: viewOf(next, opts) };
}

export function addFamilyCheckpoint(
  state: FamilyState | null | undefined,
  draft: FamilyItemDraft,
  opts?: FamilyOptions,
): FamilyWriteResult {
  const clean = sanitizeFamilyState(state);
  if (isHiddenTarget(opts, undefined, draft?.house)) return fail(clean, 'hidden', opts);
  if (!draft || !isFamilyHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (!isFamilyCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!familyCategoryAllowed(draft.house, draft.category)) return fail(clean, 'house_rule', opts);
  if (clean.checkpoints.filter((row) => row.custom).length >= FAMILY_CUSTOM_MAX) return fail(clean, 'invalid', opts);
  const areaRaw = readPlain(draft.area);
  const labelRaw = readPlain(draft.label);
  const notesRaw = readPlain(draft.notes);
  if (areaRaw.length < 2 || labelRaw.length < 3) return fail(clean, 'invalid', opts);
  if (areaRaw.length > FAMILY_AREA_LIMIT || labelRaw.length > FAMILY_LABEL_LIMIT || notesRaw.length > FAMILY_NOTE_LIMIT) {
    return fail(clean, 'invalid', opts);
  }
  if (familyAmenityForbidden(draft.house, `${areaRaw}\n${labelRaw}\n${notesRaw}`)) return fail(clean, 'amenity', opts);
  const cadenceDays = normalizeCadence(draft.cadenceDays, draft.category);
  if (cadenceDays === 'bad') return fail(clean, 'invalid', opts);
  const area = scrubFamilyText(areaRaw, draft.house, FAMILY_AREA_LIMIT);
  const label = scrubFamilyText(labelRaw, draft.house, FAMILY_LABEL_LIMIT);
  const notes = scrubFamilyText(notesRaw, draft.house, FAMILY_NOTE_LIMIT);
  if (area.length < 2 || label.length < 3) return fail(clean, 'invalid', opts);
  const id = nextCustomId(clean.checkpoints, draft.house);
  const item: FamilyCheckpoint = {
    id,
    house: draft.house,
    category: draft.category,
    area,
    label,
    cadenceDays,
    lastCheckedIso: null,
    status: 'uninspected',
    notes,
    custom: true,
  };
  return {
    ok: true,
    id,
    state: viewOf({ checkpoints: [...clean.checkpoints, item], logs: clean.logs }, opts),
  };
}

export function deleteFamilyCheckpoint(
  state: FamilyState | null | undefined,
  id: string,
  opts?: FamilyOptions,
): FamilyWriteResult {
  const clean = sanitizeFamilyState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (isHiddenTarget(opts, id)) return fail(clean, 'hidden', opts);
  const current = clean.checkpoints.find((row) => row.id === id);
  if (!current) return fail(clean, 'not_found', opts);
  if (isHiddenTarget(opts, current.id, current.house)) return fail(clean, 'hidden', opts);
  if (!current.custom || STARTER_IDS.has(current.id)) return fail(clean, 'protected', opts);
  const next = {
    checkpoints: clean.checkpoints.filter((row) => row.id !== id),
    logs: clean.logs.filter((entry) => entry.checkpointId !== id),
  };
  return { ok: true, id, state: viewOf(next, opts) };
}

export function deleteFamilyLog(
  state: FamilyState | null | undefined,
  id: string,
  opts?: FamilyOptions,
): FamilyWriteResult {
  const clean = sanitizeFamilyState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (isHiddenTarget(opts, id)) return fail(clean, 'hidden', opts);
  const current = clean.logs.find((entry) => entry.id === id);
  if (!current) return fail(clean, 'not_found', opts);
  if (isHiddenTarget(opts, current.id, current.house)) return fail(clean, 'hidden', opts);
  const logs = clean.logs.filter((entry) => entry.id !== id);
  const checkpoints = applyLatest(clean.checkpoints, logs, current.checkpointId, '');
  return { ok: true, id, state: viewOf({ checkpoints, logs }, opts) };
}

export function resetVisibleFamily(state: FamilyState | null | undefined, opts?: FamilyOptions): FamilyState {
  const houses = new Set(visibleFamilyHouses(opts?.hideLindon === true));
  const clean = sanitizeFamilyState(state);
  const checkpoints = clean.checkpoints.flatMap((row) => {
    if (!houses.has(row.house)) return [row];
    if (row.custom) return [];
    const starter = STARTER_BY_ID.get(row.id);
    return [starter ? copyStarter(starter) : row];
  });
  const logs = clean.logs.filter((entry) => !houses.has(entry.house));
  return viewOf({ checkpoints, logs }, opts);
}

function joinHouseNames(houses: readonly FamilyHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

/** Plain-text turnover safety and family-gear brief. Honors hideLindon. */
export function formatFamilyBrief(state: FamilyState | null | undefined, query?: FamilyQuery): string {
  const summary = summarizeFamily(state, query);
  const checkpoints = listFamilyCheckpoints(state, query);
  const logs = listFamilyLogs(state, query);
  const alerts = listFamilyAlerts(state, query);
  const houses = scopedHouses(query);
  const hide = query?.hideLindon === true;
  const lines = [
    'Turnover Safety & Family-Gear Brief',
    FAMILY_CPSC_NOTICE,
    `As of ${summary.asOf}`,
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Pass: ${summary.pass}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Uninspected: ${summary.uninspected}`,
    `Removed from service: ${summary.removed}`,
    '',
    'Open safety alerts',
  ];
  if (query?.category && query.category !== 'all' && isFamilyCategory(query.category)) {
    lines.splice(4, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
  if (alerts.length === 0) {
    lines.push('No overdue, due-soon, or removed gear.');
  } else {
    for (const alert of alerts) {
      lines.push(`  ${alert.houseLabel} · ${alert.categoryLabel} · ${alert.statusLabel}`);
      lines.push(`    ${alert.area} · ${alert.label}`);
      lines.push(`    Last checked: ${alert.lastCheckedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${alert.nextDueIso ?? 'not scheduled'}`);
    }
  }
  lines.push('');
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    lines.push(`  ${HOUSE_CONTEXT[house]}`);
    const rows = checkpoints.filter((row) => row.house === house);
    if (rows.length === 0) {
      lines.push('  No checkpoints for this filter.');
      lines.push('');
      continue;
    }
    for (const row of rows) {
      lines.push(`  ${row.categoryLabel} · ${row.area}`);
      lines.push(`    ${row.label}`);
      lines.push(`    Status: ${row.statusLabel}`);
      lines.push(`    Cadence: ${row.cadenceDays} days`);
      lines.push(`    Last checked: ${row.lastCheckedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${row.nextDueIso ?? 'not scheduled'}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Inspection log');
  if (logs.length === 0) {
    lines.push('Inspection log is empty.');
  } else {
    for (const entry of logs) {
      lines.push(`  ${entry.houseLabel} · ${entry.resultLabel} · ${entry.categoryLabel} · ${entry.checkedIso}`);
      lines.push(`    ${entry.checkpointId}`);
      if (entry.inspector) lines.push(`    Inspector: ${entry.inspector}`);
      if (entry.notes) lines.push(`    Note: ${entry.notes}`);
    }
  }
  lines.push('');
  lines.push(
    'Checkpoints stay uninspected until an owner records a real pass or removes the gear from service. This brief does not invent brands, model numbers, purchase dates, or prices.',
  );
  lines.push('Leave door codes, Wi-Fi passwords, phone numbers, and prices off this sheet.');
  return redactDocument(lines.join('\n'), hide);
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeFamilyCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function csvLine(cells: readonly string[]): string {
  return cells.map((cell) => escapeFamilyCsvCell(cell)).join(',');
}

export function exportFamilyCsv(state: FamilyState | null | undefined, query?: FamilyQuery): string {
  const header = [
    'record',
    'id',
    'house',
    'house_label',
    'category',
    'category_label',
    'area',
    'label',
    'cadence_days',
    'recorded_status',
    'status',
    'days_since',
    'days_remaining',
    'last_checked',
    'next_due',
    'result',
    'inspector',
    'notes',
    'custom',
  ];
  const lines = [header.join(',')];
  lines.push(
    csvLine(['notice', '', '', '', '', '', '', FAMILY_CPSC_NOTICE, '', '', '', '', '', '', '', '', '', '', '']),
  );
  for (const row of listFamilyCheckpoints(state, query)) {
    lines.push(
      csvLine([
        'checkpoint',
        row.id,
        row.house,
        row.houseLabel,
        row.category,
        row.categoryLabel,
        row.area,
        row.label,
        String(row.cadenceDays),
        row.recordedStatus,
        row.status,
        row.daysSince == null ? '' : String(row.daysSince),
        row.daysRemaining == null ? '' : String(row.daysRemaining),
        row.lastCheckedIso ?? '',
        row.nextDueIso ?? '',
        '',
        '',
        row.notes,
        row.custom ? 'yes' : 'no',
      ]),
    );
  }
  for (const entry of listFamilyLogs(state, query)) {
    lines.push(
      csvLine([
        'log',
        entry.id,
        entry.house,
        entry.houseLabel,
        entry.category,
        entry.categoryLabel,
        '',
        entry.checkpointId,
        '',
        '',
        'logged',
        '',
        '',
        entry.checkedIso,
        '',
        entry.result,
        entry.inspector,
        entry.notes,
        '',
      ]),
    );
  }
  return redactDocument(`${lines.join('\n')}\n`, query?.hideLindon === true);
}

export function exportFamilyJson(state: FamilyState | null | undefined, query?: FamilyQuery): string {
  const summary = summarizeFamily(state, query);
  const hide = query?.hideLindon === true;
  const checkpoints = listFamilyCheckpoints(state, query).map((row) => ({
    record: 'checkpoint',
    id: row.id,
    house: row.house,
    houseLabel: redactLindon(row.houseLabel, hide),
    category: row.category,
    categoryLabel: row.categoryLabel,
    area: redactLindon(row.area, hide),
    label: redactLindon(row.label, hide),
    cadenceDays: row.cadenceDays,
    recordedStatus: row.recordedStatus,
    status: row.status,
    statusLabel: row.statusLabel,
    daysSince: row.daysSince,
    daysRemaining: row.daysRemaining,
    lastCheckedIso: row.lastCheckedIso,
    nextDueIso: row.nextDueIso,
    notes: redactLindon(row.notes, hide),
    custom: row.custom,
  }));
  const logs = listFamilyLogs(state, query).map((entry) => ({
    record: 'log',
    id: entry.id,
    checkpointId: entry.checkpointId,
    house: entry.house,
    houseLabel: redactLindon(entry.houseLabel, hide),
    category: entry.category,
    categoryLabel: entry.categoryLabel,
    result: entry.result,
    resultLabel: entry.resultLabel,
    checkedIso: entry.checkedIso,
    inspector: redactLindon(entry.inspector, hide),
    notes: redactLindon(entry.notes, hide),
  }));
  return `${JSON.stringify(
    {
      version: FAMILY_VERSION,
      title: 'Turnover Safety & Family-Gear Brief',
      cpscNotice: FAMILY_CPSC_NOTICE,
      asOf: summary.asOf,
      partnerView: summary.partnerView,
      summary,
      checkpoints,
      logs,
    },
    null,
    2,
  )}\n`;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: FamilyStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(FAMILY_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== FAMILY_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.logs)) return null;
    return { checkpoints: parsed.checkpoints, logs: parsed.logs };
  } catch {
    return null;
  }
}

function isLindonRaw(row: unknown): row is Record<string, unknown> {
  if (!isRecord(row)) return false;
  if (row.house === 'lindon') return true;
  return typeof row.id === 'string' && (row.id.startsWith('lindon:') || row.id.startsWith('custom:lindon:'));
}

function rawLindonRows(rows: readonly unknown[]): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isLindonRaw(row)) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadFamilyDesk(store: FamilyStore, opts?: FamilyOptions): FamilyState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterFamilyState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterFamilyState(opts);
  return viewOf(sanitizeFamilyState({ checkpoints: stored.checkpoints, logs: stored.logs }), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveFamilyDesk(store: FamilyStore, state: FamilyState | null | undefined, opts?: FamilyOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeFamilyState(state);
  if (!hide) {
    try {
      store.setItem(
        FAMILY_STORAGE_KEY,
        JSON.stringify({ version: FAMILY_VERSION, checkpoints: clean.checkpoints, logs: clean.logs }),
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
    keptCheckpoints = rawLindonRows(stored.checkpoints);
    keptLogs = rawLindonRows(stored.logs);
  }
  const visible = viewOf(clean, { hideLindon: true });
  const checkpointIds = new Set(keptCheckpoints.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const checkpoints = [...visible.checkpoints.filter((row) => !checkpointIds.has(row.id)), ...keptCheckpoints];
  const logs = [...visible.logs.filter((row) => !logIds.has(row.id)), ...keptLogs];
  try {
    store.setItem(FAMILY_STORAGE_KEY, JSON.stringify({ version: FAMILY_VERSION, checkpoints, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: FamilyHouseId): string {
  return [
    HOUSE_CONTEXT[house],
    ...FAMILY_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.area}\n${row.label}`),
  ].join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  const counts: Record<FamilyHouseId, number> = { river: 0, ranch: 0, lindon: 0 };
  for (const row of FAMILY_CHECKPOINTS) {
    if (seen.has(row.id)) throw new Error(`family duplicate ${row.id}`);
    seen.add(row.id);
    counts[row.house] += 1;
    if (!row.id.startsWith(`${row.house}:${row.category}:`)) throw new Error(`family id ${row.id}`);
    if (!familyCategoryAllowed(row.house, row.category)) throw new Error(`family category ${row.id}`);
    if (row.lastCheckedIso !== null || row.notes !== '' || row.status !== 'uninspected' || row.custom) {
      throw new Error(`family blank ${row.id}`);
    }
    const expectedCadence = row.id === 'river:bath_traction_rails:hot-tub-cover' ? 30 : FAMILY_CADENCE_DAYS[row.category];
    if (row.cadenceDays !== expectedCadence) throw new Error(`family cadence ${row.id}`);
    if (row.cadenceDays <= FAMILY_DUE_SOON_DAYS) throw new Error(`family cadence window ${row.id}`);
    const text = `${row.area} ${row.label}`;
    if (scrubFamilyText(row.label, row.house, FAMILY_LABEL_LIMIT) !== row.label) throw new Error(`family scrub ${row.id}`);
    if (scrubFamilyText(row.area, row.house, FAMILY_AREA_LIMIT) !== row.area) throw new Error(`family area scrub ${row.id}`);
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(text)) throw new Error(`family secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(text)) throw new Error(`family date ${row.id}`);
    if (row.label.length > FAMILY_LABEL_LIMIT || row.area.length > FAMILY_AREA_LIMIT) throw new Error(`family length ${row.id}`);
  }
  if (counts.river !== 5 || counts.ranch !== 5 || counts.lindon !== 5) throw new Error('family house counts');
  if (FAMILY_CHECKPOINTS.length !== 15) throw new Error('family catalog count');
  if (FAMILY_CHECKPOINTS.some((row) => row.house === 'river' && row.category === 'yard_gate_safety')) {
    throw new Error('river yard gate');
  }
  const hotTubHouses = FAMILY_CHECKPOINTS.filter((row) => /hot-tub/i.test(`${row.area} ${row.label}`))
    .map((row) => row.house)
    .sort()
    .join(',');
  if (hotTubHouses !== 'ranch,river') throw new Error('hot tub houses');
  const porchHouses = FAMILY_CHECKPOINTS.filter((row) => /covered porch/i.test(`${row.area} ${row.label}`))
    .map((row) => row.house)
    .join(',');
  if (porchHouses !== 'lindon') throw new Error('covered porch');
  const casitaHouses = FAMILY_CHECKPOINTS.filter((row) => /detached casita/i.test(`${row.area} ${row.label}`))
    .map((row) => row.house)
    .join(',');
  if (casitaHouses !== 'ranch,ranch') throw new Error('detached casita');
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/.test(river) || !/Recreation Wing/.test(river) || !/Rec Wing/.test(river)) throw new Error('river wings');
  if (!/pack-n-play/i.test(river) || !/snug-mattress/i.test(river)) throw new Error('river sleep');
  if (!/high-chair harness/i.test(river) || !/non-slip/i.test(river) || !/stair-handrail/i.test(river)) {
    throw new Error('river chair or bath');
  }
  if (!/night-lights/i.test(river) || !/heated-garage/i.test(river) || !/heated garage/i.test(river)) {
    throw new Error('river lighting');
  }
  if (!/hot-tub cover/i.test(river)) throw new Error('river hot tub');
  if (/fenced yard|pool table|pool-table|arcade|casita|pergola|covered porch/i.test(river)) throw new Error('river amenity leak');
  if (!/foothill/i.test(ranch) || !/detached casita/i.test(ranch)) throw new Error('ranch place');
  if (!/CPSC recall/i.test(ranch) || !/high-chair buckle/i.test(ranch)) throw new Error('ranch gear');
  if (!/self-closing/i.test(ranch) || !/pergola/i.test(ranch) || !/fenced yard/i.test(ranch)) throw new Error('ranch gate');
  if (!/hot-tub cover/i.test(ranch)) throw new Error('ranch hot tub');
  if (/barrel sauna|septic|ev charger|riverbank|\briver\b|covered porch|\blindon\b/i.test(ranch)) {
    throw new Error('ranch amenity leak');
  }
  if (!/covered porch/i.test(lindon) || !/step-edge/i.test(lindon) || !/fenced yard/i.test(lindon)) {
    throw new Error('lindon porch or gate');
  }
  if (!/portable crib/i.test(lindon) || !/high-chair/i.test(lindon) || !/snug-mattress/i.test(lindon)) {
    throw new Error('lindon gear');
  }
  if (/hot tub|hot-tub|barrel sauna|septic|ev charger|game room|pergola|casita|main lodge/i.test(lindon)) {
    throw new Error('lindon amenity leak');
  }
  if (!new RegExp(`up to ${SLEEPS.river} guests`).test(river)) throw new Error('river capacity');
  if (!new RegExp(`up to ${SLEEPS.ranch} guests`).test(ranch)) throw new Error('ranch capacity');
  if (!new RegExp(`up to ${SLEEPS.lindon} guests`).test(lindon)) throw new Error('lindon capacity');
  if (scrubFamilyText(HOUSE_CONTEXT.river, 'river', 400) !== HOUSE_CONTEXT.river) throw new Error('river context');
  if (scrubFamilyText(HOUSE_CONTEXT.ranch, 'ranch', 400) !== HOUSE_CONTEXT.ranch) throw new Error('ranch context');
  if (scrubFamilyText(HOUSE_CONTEXT.lindon, 'lindon', 400) !== HOUSE_CONTEXT.lindon) throw new Error('lindon context');
  if (starterFamilyState().logs.length !== 0) throw new Error('family log not empty');
  if (!FAMILY_CPSC_NOTICE.includes('cpsc.gov') || !FAMILY_CPSC_NOTICE.includes('recalls.gov')) throw new Error('cpsc');
  if (!/loose blankets/i.test(FAMILY_CPSC_NOTICE) || !/pillows/i.test(FAMILY_CPSC_NOTICE)) throw new Error('safe sleep');
  if (/lindon/i.test(FAMILY_CPSC_NOTICE) || /lindon/i.test(familyDeskLead(true))) throw new Error('partner copy');
  if (!/Lindon House/.test(familyDeskLead(false))) throw new Error('owner lead');
  const sample = { hideLindon: true, todayIso: '2026-07-15' };
  if (/lindon/i.test(formatFamilyBrief(starterFamilyState(), sample))) throw new Error('partner brief');
  if (/lindon/i.test(exportFamilyCsv(starterFamilyState(), sample))) throw new Error('partner csv');
  if (/lindon/i.test(exportFamilyJson(starterFamilyState(), sample))) throw new Error('partner json');
  if (!/lindon/i.test(exportFamilyCsv(starterFamilyState(), { todayIso: '2026-07-15' }))) throw new Error('owner csv');
}

assertCatalog();
