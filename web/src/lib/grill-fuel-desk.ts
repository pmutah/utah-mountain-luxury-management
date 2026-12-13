/**
 * Owner outdoor grill, propane cylinder, and fire-restriction ledger.
 *
 * River is the Provo Canyon lodge. The outdoor grill keeps a primary propane
 * cylinder and a spare, both stored upright outdoors and never indoors. Turnover
 * covers a grate and drip-pan scrub, burner ignition, and a soapy-water hose and
 * regulator leak check, plus a Provo Canyon / USFS wildfire and fire-restriction
 * check. River has no fenced yard, pool table, or arcade.
 * Ranch is the foothill house. It tracks outdoor-grill primary and spare propane
 * cylinder swaps, a grate and grease-tray scrub, burner ignition and a hose leak
 * check, fenced-yard grill clearance, and a Utah County seasonal fire-restriction
 * check. Ranch has no barrel sauna, septic, or EV charger.
 * Lindon is Brandon's house. The barbecue grill keeps a primary cylinder and a
 * spare, a grate and grease-tray scrub, burner ignition and a hose leak check,
 * and clearance away from the covered porch overhang and siding inside the
 * fenced yard, plus a municipal fire-restriction check. Lindon has no hot tub,
 * barrel sauna, game room, septic, or EV charger.
 *
 * Every starter checkpoint is unverified. The tank-swap and scrub log ships
 * empty. Nothing here is a grill model, a burner rating, a refill price, a
 * supplier, a swap date, or a phone number. A partner session passes `hideLindon` and
 * cannot see or change Lindon rows. Saves under that flag put the previous
 * Lindon checkpoints and logs back unchanged under `uml-grill-fuel-desk-v1`.
 * This desk does not divide owner shares.
 */

export const GRILL_FUEL_STORAGE_KEY = 'uml-grill-fuel-desk-v1';
export const GRILL_FUEL_VERSION = 1;
export const GRILL_DUE_SOON_DAYS = 7;
export const LABEL_LIMIT = 180;
export const NOTE_LIMIT = 400;
export const GRILL_LOG_MAX = 240;
export const GRILL_BRIEF_TITLE = 'Grill & Propane Turnover Brief';

export const PROPANE_FIRE_SAFETY_NOTICE =
  'Propane & Wildfire Safety Notice: store propane cylinders upright outdoors in shade and ventilation, never inside living spaces or garages. Run a soapy-water test on connections after every tank swap. Keep lit grills well clear of porch overhangs, siding, and railings. Verify current Utah County and USFS Provo Canyon wildfire restrictions before guest arrivals.';

export const GRILL_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type GrillHouseId = (typeof GRILL_HOUSES)[number];

export const GRILL_CATEGORIES = [
  'primary_propane_tank',
  'spare_cylinder_swap',
  'grate_grease_scrub',
  'ignition_hose_leak_check',
  'fire_restriction_clearance',
] as const;
export type GrillCategory = (typeof GRILL_CATEGORIES)[number];

/** Review intervals in days. These are desk cadences, not tank sizes or burner ratings. */
export const GRILL_CADENCE_DAYS: Record<GrillCategory, number> = {
  primary_propane_tank: 14,
  spare_cylinder_swap: 30,
  grate_grease_scrub: 14,
  ignition_hose_leak_check: 30,
  fire_restriction_clearance: 14,
};

export const GRILL_STORED_STATUSES = ['unverified', 'ready', 'needs_swap'] as const;
export type GrillStoredStatus = (typeof GRILL_STORED_STATUSES)[number];

export const GRILL_STATUSES = ['unverified', 'ready', 'due_soon', 'overdue', 'needs_swap'] as const;
export type GrillStatus = (typeof GRILL_STATUSES)[number];

export const GRILL_FIRE_WATCHES = [
  'peak_fire_restriction_watch',
  'shoulder_grilling',
  'winter_freeze_regulator_watch',
] as const;
export type GrillFireWatch = (typeof GRILL_FIRE_WATCHES)[number];

export const GRILL_LOG_KINDS = ['tank_swap', 'grease_scrub', 'leak_check', 'fire_ban_check'] as const;
export type GrillLogKind = (typeof GRILL_LOG_KINDS)[number];

export const GRILL_MARKS = ['ready', 'needs_swap'] as const;
export type GrillMark = (typeof GRILL_MARKS)[number];

export const HOUSE_LABEL: Record<GrillHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<GrillHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_CONTEXT: Record<GrillHouseId, string> = {
  river:
    'Provo Canyon. Outdoor grill primary and spare propane cylinders stay upright outdoors and never indoors. Grate and drip-pan scrub, burner ignition, and a soapy-water hose and regulator leak check. USFS summer wildfire and fire-restriction check before arrivals.',
  ranch:
    'Lindon foothills. Outdoor grill primary and spare propane cylinder swap tracking, grate and grease-tray scrub, burner ignition and hose leak check, fenced yard grill clearance, and a Utah County seasonal fire-restriction check.',
  lindon:
    'Barbecue grill primary and spare propane cylinders, grate and grease-tray scrub, burner ignition and hose leak check, and safe grill clearance away from the covered porch overhang and siding inside the fenced yard. Municipal fire-restriction check before arrivals.',
};

const RANCH_PARTNER_CONTEXT =
  'Foothill house. Outdoor grill primary and spare propane cylinder swap tracking, grate and grease-tray scrub, burner ignition and hose leak check, fenced yard grill clearance, and a Utah County seasonal fire-restriction check.';

export const CATEGORY_LABEL: Record<GrillCategory, string> = {
  primary_propane_tank: 'Primary propane tank',
  spare_cylinder_swap: 'Spare cylinder swap',
  grate_grease_scrub: 'Grate and grease scrub',
  ignition_hose_leak_check: 'Ignition and hose leak check',
  fire_restriction_clearance: 'Fire-restriction clearance',
};

export const STATUS_LABEL: Record<GrillStatus, string> = {
  unverified: 'Unverified',
  ready: 'Ready',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  needs_swap: 'Needs swap',
};

export const FIRE_WATCH_LABEL: Record<GrillFireWatch, string> = {
  peak_fire_restriction_watch: 'Peak fire-restriction watch',
  shoulder_grilling: 'Shoulder grilling',
  winter_freeze_regulator_watch: 'Winter freeze and regulator watch',
};

export const FIRE_WATCH_DETAIL: Record<GrillFireWatch, string> = {
  peak_fire_restriction_watch:
    'June through September. Verify Utah County and USFS Provo Canyon wildfire restrictions before every arrival, and keep lit grills clear of overhangs, siding, and railings.',
  shoulder_grilling:
    'April, May, and October. Recheck propane, hose fittings, and the current fire restriction before guest arrivals.',
  winter_freeze_regulator_watch:
    'November through March. Watch regulators and hoses for freeze damage, and keep cylinders upright outdoors with ventilation.',
};

export const KIND_LABEL: Record<GrillLogKind, string> = {
  tank_swap: 'Tank swap',
  grease_scrub: 'Grease scrub',
  leak_check: 'Leak check',
  fire_ban_check: 'Fire-ban check',
};

export type GrillCheckpoint = {
  id: string;
  house: GrillHouseId;
  category: GrillCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real check. */
  lastServicedIso: string | null;
  /** Recorded mark. Cadence status is computed from the service date. */
  status: GrillStoredStatus;
  notes: string;
};

export type GrillFuelLog = {
  id: string;
  house: GrillHouseId;
  category: GrillCategory;
  kind: GrillLogKind;
  checkpointId: string;
  result: GrillMark;
  loggedIso: string;
  /** Blank until an owner types a refill receipt. */
  costUsd: number | null;
  notes: string;
  /** Owner-entered rows can be deleted. Starter checkpoints cannot. */
  custom: boolean;
};

export type GrillState = {
  checkpoints: GrillCheckpoint[];
  logs: GrillFuelLog[];
};

export type GrillOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type GrillQuery = GrillOptions & {
  house?: GrillHouseId | 'all';
  category?: GrillCategory | 'all';
};

export type GrillLogDraft = {
  house?: string;
  checkpointId?: string | null;
  category?: string | null;
  kind?: string | null;
  result?: string | null;
  loggedIso?: string | null;
  costUsd?: number | string | null;
  notes?: string | null;
};

export type GrillRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity' | 'protected';

export type GrillWriteResult =
  | { ok: true; state: GrillState; checkpoint: GrillCheckpoint | null; log: GrillFuelLog | null }
  | { ok: false; reason: GrillRefusal; state: GrillState };

export type GrillTiming = {
  status: GrillStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
};

export type ListedGrillCheckpoint = {
  id: string;
  house: GrillHouseId;
  category: GrillCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  lastServicedIso: string | null;
  recordedStatus: GrillStoredStatus;
  notes: string;
  status: GrillStatus;
  statusLabel: string;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
  houseLabel: string;
  categoryLabel: string;
};

export type ListedGrillLog = GrillFuelLog & {
  houseLabel: string;
  categoryLabel: string;
  kindLabel: string;
  checkpointLabel: string;
};

export type GrillSummary = {
  asOf: string;
  fireWatch: GrillFireWatch;
  fireWatchLabel: string;
  partnerView: boolean;
  total: number;
  unverified: number;
  ready: number;
  dueSoon: number;
  overdue: number;
  needsSwap: number;
  logs: number;
  tankSwaps: number;
  greaseScrubs: number;
  leakChecks: number;
  fireBanChecks: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type GrillStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<GrillHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<GrillCategory, number> = {
  primary_propane_tank: 0,
  spare_cylinder_swap: 1,
  grate_grease_scrub: 2,
  ignition_hose_leak_check: 3,
  fire_restriction_clearance: 4,
};
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ROW_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;
const COST_TEXT = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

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

const RIVER_AMENITY: readonly RegExp[] = [/\bfenced\s+yards?\b/gi, /\bpool[\s-]?tables?\b/gi, /\barcades?\b/gi];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bprovo\s+canyon\b/gi,
  /\busfs\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverbanks?\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bprovo\s+canyon\b/gi,
  /\busfs\b/gi,
];

const AMENITY: Record<GrillHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function checkpoint(
  house: GrillHouseId,
  category: GrillCategory,
  slug: string,
  zone: string,
  label: string,
): GrillCheckpoint {
  const row: GrillCheckpoint = {
    id: `${house}:${category}:${slug}`,
    house,
    category,
    zone,
    label,
    cadenceDays: GRILL_CADENCE_DAYS[category],
    lastServicedIso: null,
    status: 'unverified',
    notes: '',
  };
  return Object.freeze(row);
}

export const GRILL_CHECKPOINTS: readonly GrillCheckpoint[] = Object.freeze([
  checkpoint(
    'river',
    'primary_propane_tank',
    'outdoor',
    'Outdoor grill',
    'Outdoor grill primary propane cylinder, stored upright outdoors and never indoors',
  ),
  checkpoint(
    'river',
    'spare_cylinder_swap',
    'outdoor',
    'Outdoor grill',
    'Outdoor grill spare propane cylinder, stored upright outdoors and never indoors',
  ),
  checkpoint('river', 'grate_grease_scrub', 'drip-pan', 'Grill grate and drip pan', 'Outdoor grill grate and drip-pan deep scrub'),
  checkpoint(
    'river',
    'ignition_hose_leak_check',
    'hose',
    'Burner, hose, and regulator',
    'Burner ignition and soapy-water hose and regulator leak check',
  ),
  checkpoint(
    'river',
    'fire_restriction_clearance',
    'usfs',
    'Provo Canyon',
    'Provo Canyon and USFS summer wildfire and fire-restriction check',
  ),
  checkpoint('ranch', 'primary_propane_tank', 'outdoor', 'Outdoor grill', 'Outdoor grill primary propane cylinder swap tracking'),
  checkpoint('ranch', 'spare_cylinder_swap', 'outdoor', 'Outdoor grill', 'Outdoor grill spare propane cylinder swap tracking'),
  checkpoint('ranch', 'grate_grease_scrub', 'grease-tray', 'Grill grate and grease tray', 'Outdoor grill grate and grease-tray scrub'),
  checkpoint('ranch', 'ignition_hose_leak_check', 'hose', 'Burner and hose', 'Burner ignition and hose leak check'),
  checkpoint(
    'ranch',
    'fire_restriction_clearance',
    'fenced-yard',
    'Fenced yard',
    'Fenced yard grill clearance and Utah County foothill seasonal fire-restriction check',
  ),
  checkpoint('lindon', 'primary_propane_tank', 'barbecue', 'Barbecue grill', 'Barbecue grill primary propane cylinder check'),
  checkpoint('lindon', 'spare_cylinder_swap', 'barbecue', 'Barbecue grill', 'Barbecue grill spare propane cylinder check'),
  checkpoint('lindon', 'grate_grease_scrub', 'grease-tray', 'Grill grate and grease tray', 'Barbecue grill grate and grease-tray scrub'),
  checkpoint('lindon', 'ignition_hose_leak_check', 'hose', 'Burner and hose', 'Burner ignition and hose leak check'),
  checkpoint(
    'lindon',
    'fire_restriction_clearance',
    'porch',
    'Covered porch and fenced yard',
    'Covered porch overhang and siding clearance for the barbecue grill inside the fenced yard, plus the municipal fire-restriction check',
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, GrillCheckpoint> = new Map(GRILL_CHECKPOINTS.map((row) => [row.id, row]));

function isHouse(value: unknown): value is GrillHouseId {
  return typeof value === 'string' && (GRILL_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is GrillCategory {
  return typeof value === 'string' && (GRILL_CATEGORIES as readonly string[]).includes(value);
}

function isKind(value: unknown): value is GrillLogKind {
  return typeof value === 'string' && (GRILL_LOG_KINDS as readonly string[]).includes(value);
}

function isMark(value: unknown): value is GrillMark {
  return value === 'ready' || value === 'needs_swap';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isGrillIso(value: string): boolean {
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

function isoFromDayNumber(dayNumber: number): string {
  return new Date(dayNumber * 86_400_000).toISOString().slice(0, 10);
}

export function resolveGrillToday(todayIso?: string | null, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isGrillIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** June through September is peak fire-restriction watch, April May and October are shoulder grilling, November through March is the winter regulator watch. */
export function grillFireWatch(todayIso?: string | null): GrillFireWatch {
  const month = Number(resolveGrillToday(todayIso).slice(5, 7));
  if (month >= 6 && month <= 9) return 'peak_fire_restriction_watch';
  if (month === 4 || month === 5 || month === 10) return 'shoulder_grilling';
  return 'winter_freeze_regulator_watch';
}

/** UTC calendar add. Returns null when the start date is not a real ISO day. */
export function addUtcDays(iso: string, days: number): string | null {
  if (!isGrillIso(iso) || !Number.isInteger(days)) return null;
  return isoFromDayNumber(utcDayNumber(iso) + days);
}

/** Next due date is lastServicedIso plus cadenceDays. Unverified checkpoints have no due date. */
export function nextDueIso(lastServicedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastServicedIso !== 'string') return null;
  if (!Number.isInteger(cadenceDays) || cadenceDays < 1) return null;
  return addUtcDays(lastServicedIso.trim(), cadenceDays);
}

export function kindForCategory(category: GrillCategory): GrillLogKind {
  if (category === 'primary_propane_tank' || category === 'spare_cylinder_swap') return 'tank_swap';
  if (category === 'grate_grease_scrub') return 'grease_scrub';
  if (category === 'ignition_hose_leak_check') return 'leak_check';
  return 'fire_ban_check';
}

export function categoryMatchesKind(category: GrillCategory, kind: GrillLogKind): boolean {
  return kindForCategory(category) === kind;
}

function defaultCategoryForKind(kind: GrillLogKind): GrillCategory {
  if (kind === 'tank_swap') return 'primary_propane_tank';
  if (kind === 'grease_scrub') return 'grate_grease_scrub';
  if (kind === 'leak_check') return 'ignition_hose_leak_check';
  return 'fire_restriction_clearance';
}

function hideFrom(opts?: { hideLindon?: boolean } | boolean): boolean {
  if (typeof opts === 'boolean') return opts;
  return opts?.hideLindon === true;
}

export function visibleGrillHouses(hideLindonOrOpts: boolean | GrillOptions = false): GrillHouseId[] {
  if (hideFrom(hideLindonOrOpts)) return ['river', 'ranch'];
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

type ScrubOpts = { house?: GrillHouseId; max?: number };

function readScrubOpts(houseOrOpts?: GrillHouseId | ScrubOpts): ScrubOpts {
  if (typeof houseOrOpts === 'string' && isHouse(houseOrOpts)) return { house: houseOrOpts };
  if (houseOrOpts && typeof houseOrOpts === 'object') return houseOrOpts;
  return {};
}

/** Strip phones, emails, dollar amounts, door codes, lockbox PINs, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubGrillText(raw: unknown, houseOrOpts?: GrillHouseId | ScrubOpts): string {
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

function stripLindonToken(text: string): string {
  return text.replace(/\blindon\b/gi, '');
}

function hideHouseName(text: string): string {
  return tidy(stripLindonToken(text));
}

export function grillTiming(
  row: { lastServicedIso?: string | null; cadenceDays?: number; status?: string | null } | null | undefined,
  todayIso?: string | null,
): GrillTiming {
  const last = typeof row?.lastServicedIso === 'string' ? row.lastServicedIso.trim() : '';
  const cadence = row?.cadenceDays;
  if (!last || !isGrillIso(last) || typeof cadence !== 'number' || !Number.isInteger(cadence) || cadence < 1) {
    return { status: 'unverified', nextDueIso: null, daysSince: null, daysRemaining: null };
  }
  const today = resolveGrillToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  const due = nextDueIso(last, cadence);
  if (row?.status === 'needs_swap') {
    return { status: 'needs_swap', nextDueIso: due, daysSince, daysRemaining };
  }
  if (daysSince > cadence) return { status: 'overdue', nextDueIso: due, daysSince, daysRemaining };
  if (daysRemaining <= GRILL_DUE_SOON_DAYS) return { status: 'due_soon', nextDueIso: due, daysSince, daysRemaining };
  return { status: 'ready', nextDueIso: due, daysSince, daysRemaining };
}

/** Unverified with no service date. Needs swap sticks until a later ready check. Otherwise ready, due soon within 7 days, or overdue past the cadence. */
export function evaluateGrillCheckpoint(
  row: { lastServicedIso?: string | null; cadenceDays?: number; status?: string | null } | null | undefined,
  todayIso?: string | null,
): GrillStatus {
  return grillTiming(row, todayIso).status;
}

function copyStarter(row: GrillCheckpoint): GrillCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastServicedIso: null,
    status: 'unverified',
    notes: '',
  };
}

export function starterGrillState(opts?: GrillOptions): GrillState {
  const hide = opts?.hideLindon === true;
  return {
    checkpoints: GRILL_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    logs: [],
  };
}

export function grillDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Propane cylinder, outdoor grill deep-scrub, ignition, and Utah fire-restriction ledger for the Provo Canyon River House and Utah Mountain Ranch. Checkpoints start unverified. The tank-swap and scrub log starts empty.';
  }
  return 'Propane cylinder, outdoor grill deep-scrub, ignition, and Utah fire-restriction ledger for the Provo Canyon River House, Utah Mountain Ranch, and Lindon House. Checkpoints start unverified. The tank-swap and scrub log starts empty.';
}

/** House blurb for the desk and the brief. A partner session never receives the Lindon house line. */
export function grillHouseBlurb(house: GrillHouseId, hideLindon = false): string {
  if (hideLindon && house === 'lindon') return '';
  if (hideLindon && house === 'ranch') return RANCH_PARTNER_CONTEXT;
  return HOUSE_CONTEXT[house];
}

export function grillRefusalMessage(reason: GrillRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'amenity') return 'That note does not belong on this house.';
  if (reason === 'protected') return 'Starter checkpoints stay on this desk.';
  if (reason === 'not_found') return 'That checkpoint or log is not on this desk.';
  return 'Check the date, the receipt cost, and the note.';
}

function readDate(value: unknown): string | null | 'bad' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isGrillIso(trimmed)) return 'bad';
  return trimmed;
}

function readCost(value: unknown): number | null | 'bad' {
  if (value == null) return null;
  let text: string;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > 99999.99) return 'bad';
    text = String(value);
  } else if (typeof value === 'string') {
    text = value.trim().replace(/[$,\s]/g, '');
    if (!text) return null;
  } else {
    return 'bad';
  }
  if (!COST_TEXT.test(text)) return 'bad';
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount > 99999.99) return 'bad';
  return amount;
}

function overlayFrom(row: unknown): {
  id: string;
  lastServicedIso: string | null;
  status: GrillStoredStatus;
  notes: string;
} | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  if (row.category != null && row.category !== starter.category) return null;
  const parsedDate = readDate(row.lastServicedIso);
  const lastServicedIso = parsedDate === 'bad' ? null : parsedDate;
  let status: GrillStoredStatus = 'unverified';
  if (lastServicedIso) status = row.status === 'needs_swap' ? 'needs_swap' : 'ready';
  return {
    id: starter.id,
    lastServicedIso,
    status,
    notes: scrubGrillText(row.notes, { house: starter.house, max: NOTE_LIMIT }),
  };
}

function sanitizeLog(value: unknown): GrillFuelLog | null {
  if (!isRecord(value) || !isHouse(value.house) || !isCategory(value.category) || !isKind(value.kind) || !isMark(value.result)) {
    return null;
  }
  if (typeof value.id !== 'string' || !ROW_ID.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  if (typeof value.checkpointId !== 'string') return null;
  const starter = STARTER_BY_ID.get(value.checkpointId);
  if (!starter || starter.house !== value.house || starter.category !== value.category) return null;
  if (!categoryMatchesKind(starter.category, value.kind)) return null;
  const logged = readDate(value.loggedIso);
  if (logged == null || logged === 'bad') return null;
  const cost = readCost(value.costUsd);
  return {
    id: value.id,
    house: starter.house,
    category: starter.category,
    kind: value.kind,
    checkpointId: starter.id,
    result: value.result,
    loggedIso: logged,
    costUsd: cost === 'bad' ? null : cost,
    notes: scrubGrillText(value.notes, { house: starter.house, max: NOTE_LIMIT }),
    custom: value.custom === false ? false : true,
  };
}

function compareLogs(a: GrillFuelLog, b: GrillFuelLog): number {
  if (a.loggedIso !== b.loggedIso) return a.loggedIso < b.loggedIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

export function sanitizeGrillState(state: unknown): GrillState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastServicedIso: string | null; status: GrillStoredStatus; notes: string }>();
  for (const row of checkpointsIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const checkpoints = GRILL_CHECKPOINTS.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return {
      ...copyStarter(starter),
      lastServicedIso: overlay.lastServicedIso,
      status: overlay.status,
      notes: overlay.notes,
    };
  });
  const seen = new Set<string>();
  const logs: GrillFuelLog[] = [];
  for (const row of logsIn) {
    const log = sanitizeLog(row);
    if (!log || seen.has(log.id)) continue;
    seen.add(log.id);
    logs.push(log);
  }
  logs.sort(compareLogs);
  return { checkpoints, logs: logs.slice(0, GRILL_LOG_MAX) };
}

function project(state: GrillState, opts?: GrillOptions): GrillState {
  if (opts?.hideLindon !== true) return state;
  return {
    checkpoints: state.checkpoints.filter((row) => row.house !== 'lindon'),
    logs: state.logs.filter((log) => log.house !== 'lindon'),
  };
}

function fail(state: GrillState, reason: GrillRefusal, opts?: GrillOptions): GrillWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function scopedHouses(query?: GrillQuery): GrillHouseId[] {
  const visible = visibleGrillHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(row: GrillCheckpoint, todayIso: string, hide: boolean): ListedGrillCheckpoint {
  const timing = grillTiming(row, todayIso);
  const clean = (value: string) => (hide ? hideHouseName(value) : value);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: clean(row.zone),
    label: clean(row.label),
    cadenceDays: row.cadenceDays,
    lastServicedIso: row.lastServicedIso,
    recordedStatus: row.status,
    notes: clean(row.notes),
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    nextDueIso: timing.nextDueIso,
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    houseLabel: clean(HOUSE_LABEL[row.house]),
    categoryLabel: CATEGORY_LABEL[row.category],
  };
}

function decorateLog(log: GrillFuelLog, hide: boolean): ListedGrillLog {
  const starter = STARTER_BY_ID.get(log.checkpointId);
  const checkpointLabel = starter ? (hide ? hideHouseName(starter.label) : starter.label) : '';
  return {
    ...log,
    notes: hide ? hideHouseName(log.notes) : log.notes,
    houseLabel: hide ? hideHouseName(HOUSE_LABEL[log.house]) : HOUSE_LABEL[log.house],
    categoryLabel: CATEGORY_LABEL[log.category],
    kindLabel: KIND_LABEL[log.kind],
    checkpointLabel,
  };
}

function compareCheckpoints(a: GrillCheckpoint, b: GrillCheckpoint): number {
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
  if (categoryDelta !== 0) return categoryDelta;
  return a.id.localeCompare(b.id);
}

export function listGrillCheckpoints(state: GrillState | null | undefined, query?: GrillQuery): ListedGrillCheckpoint[] {
  const today = resolveGrillToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  const hide = query?.hideLindon === true;
  return project(sanitizeGrillState(state), query)
    .checkpoints.filter((row) => houses.has(row.house) && (!category || category === 'all' || row.category === category))
    .sort(compareCheckpoints)
    .map((row) => decorate(row, today, hide));
}

export function listGrillLogs(state: GrillState | null | undefined, query?: GrillQuery): ListedGrillLog[] {
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  const hide = query?.hideLindon === true;
  return project(sanitizeGrillState(state), query)
    .logs.filter((log) => houses.has(log.house) && (!category || category === 'all' || log.category === category))
    .map((log) => decorateLog(log, hide));
}

export function summarizeGrill(state: GrillState | null | undefined, query?: GrillQuery): GrillSummary {
  const checkpoints = listGrillCheckpoints(state, query);
  const logs = listGrillLogs(state, query);
  const fireWatch = grillFireWatch(query?.todayIso);
  return {
    asOf: resolveGrillToday(query?.todayIso),
    fireWatch,
    fireWatchLabel: FIRE_WATCH_LABEL[fireWatch],
    partnerView: query?.hideLindon === true,
    total: checkpoints.length,
    unverified: checkpoints.filter((row) => row.status === 'unverified').length,
    ready: checkpoints.filter((row) => row.status === 'ready').length,
    dueSoon: checkpoints.filter((row) => row.status === 'due_soon').length,
    overdue: checkpoints.filter((row) => row.status === 'overdue').length,
    needsSwap: checkpoints.filter((row) => row.status === 'needs_swap').length,
    logs: logs.length,
    tankSwaps: logs.filter((log) => log.kind === 'tank_swap').length,
    greaseScrubs: logs.filter((log) => log.kind === 'grease_scrub').length,
    leakChecks: logs.filter((log) => log.kind === 'leak_check').length,
    fireBanChecks: logs.filter((log) => log.kind === 'fire_ban_check').length,
  };
}

function checkpointById(state: GrillState, id: string): GrillCheckpoint | null {
  return state.checkpoints.find((row) => row.id === id) ?? null;
}

function starterForHouseCategory(house: GrillHouseId, category: GrillCategory): GrillCheckpoint | null {
  return GRILL_CHECKPOINTS.find((row) => row.house === house && row.category === category) ?? null;
}

type ResolvedLog = { starter: GrillCheckpoint; kind: GrillLogKind };

function resolveLogTarget(draft: GrillLogDraft, opts?: GrillOptions): ResolvedLog | GrillRefusal {
  const hide = opts?.hideLindon === true;
  const checkpointId = typeof draft.checkpointId === 'string' ? draft.checkpointId.trim() : '';
  if (checkpointId) {
    if (hide && checkpointId.startsWith('lindon:')) return 'hidden';
    const starter = STARTER_BY_ID.get(checkpointId);
    if (!starter) return 'not_found';
    if (hide && starter.house === 'lindon') return 'hidden';
    if (draft.house != null && draft.house !== '' && draft.house !== starter.house) return 'invalid';
    if (draft.kind == null || draft.kind === '') {
      return { starter, kind: kindForCategory(starter.category) };
    }
    if (!isKind(draft.kind) || !categoryMatchesKind(starter.category, draft.kind)) return 'invalid';
    return { starter, kind: draft.kind };
  }
  if (hide && draft.house === 'lindon') return 'hidden';
  if (!isHouse(draft.house) || !isKind(draft.kind)) return 'invalid';
  let category = defaultCategoryForKind(draft.kind);
  if (draft.category != null && draft.category !== '') {
    if (!isCategory(draft.category) || !categoryMatchesKind(draft.category, draft.kind)) return 'invalid';
    category = draft.category;
  }
  const starter = starterForHouseCategory(draft.house, category);
  if (!starter) return 'not_found';
  if (hide && starter.house === 'lindon') return 'hidden';
  return { starter, kind: draft.kind };
}

function allocateLogId(logs: readonly GrillFuelLog[], house: GrillHouseId): string {
  const used = new Set(logs.map((log) => log.id));
  let n = 1;
  let id = `${house}:log-${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${house}:log-${n}`;
  }
  return id;
}

export function logGrillFuel(state: GrillState | null | undefined, draft: GrillLogDraft, opts?: GrillOptions): GrillWriteResult {
  const clean = sanitizeGrillState(state);
  if (!draft || typeof draft !== 'object') return fail(clean, 'invalid', opts);
  const resolved = resolveLogTarget(draft, opts);
  if (typeof resolved === 'string') return fail(clean, resolved, opts);
  if (!isMark(draft.result)) return fail(clean, 'invalid', opts);
  const mark = draft.result;
  if (clean.logs.length >= GRILL_LOG_MAX) return fail(clean, 'invalid', opts);
  const { starter, kind } = resolved;
  let loggedIso: string;
  if (draft.loggedIso == null || (typeof draft.loggedIso === 'string' && draft.loggedIso.trim() === '')) {
    loggedIso = resolveGrillToday(opts?.todayIso);
  } else if (typeof draft.loggedIso !== 'string' || !isGrillIso(draft.loggedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    loggedIso = draft.loggedIso.trim();
  }
  const cost = readCost(draft.costUsd);
  if (cost === 'bad') return fail(clean, 'invalid', opts);
  const existing = checkpointById(clean, starter.id);
  if (!existing) return fail(clean, 'not_found', opts);
  let notes = draft.notes === undefined ? '' : scrubGrillText(draft.notes, { house: starter.house, max: NOTE_LIMIT });
  if (draft.notes !== undefined) {
    const original = typeof draft.notes === 'string' ? draft.notes : '';
    if (original.trim() && !notes && matchesAny(original, AMENITY[starter.house])) return fail(clean, 'amenity', opts);
    if (original.trim() && !notes) return fail(clean, 'invalid', opts);
  }
  const checkpointNotes = draft.notes === undefined ? existing.notes : notes;
  const log: GrillFuelLog = {
    id: allocateLogId(clean.logs, starter.house),
    house: starter.house,
    category: starter.category,
    kind,
    checkpointId: starter.id,
    result: mark,
    loggedIso,
    costUsd: cost,
    notes,
    custom: true,
  };
  const checkpoints = clean.checkpoints.map((row) =>
    row.id === starter.id ? { ...row, lastServicedIso: loggedIso, status: mark, notes: checkpointNotes } : row,
  );
  const logs = [...clean.logs, log].sort(compareLogs);
  const next = { checkpoints, logs };
  return { ok: true, state: project(next, opts), checkpoint: checkpointById(next, starter.id), log };
}

export function deleteGrillLog(state: GrillState | null | undefined, id: string, opts?: GrillOptions): GrillWriteResult {
  const clean = sanitizeGrillState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  const trimmed = id.trim();
  if (opts?.hideLindon === true && trimmed.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  if (STARTER_BY_ID.has(trimmed)) return fail(clean, 'protected', opts);
  const existing = clean.logs.find((log) => log.id === trimmed);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  if (existing.custom === false) return fail(clean, 'protected', opts);
  const next = { checkpoints: clean.checkpoints, logs: clean.logs.filter((log) => log.id !== trimmed) };
  return { ok: true, state: project(next, opts), checkpoint: null, log: existing };
}

/** Starter checkpoints cannot be removed. There is no custom checkpoint catalog on this desk. */
export function deleteGrillCheckpoint(state: GrillState | null | undefined, id: string, opts?: GrillOptions): GrillWriteResult {
  const clean = sanitizeGrillState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  const trimmed = id.trim();
  if (opts?.hideLindon === true && trimmed.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  if (STARTER_BY_ID.has(trimmed)) return fail(clean, 'protected', opts);
  return fail(clean, 'not_found', opts);
}

export function resetVisibleGrill(state: GrillState | null | undefined, opts?: GrillOptions): GrillState {
  const houses = new Set(visibleGrillHouses(opts?.hideLindon === true));
  const clean = sanitizeGrillState(state);
  const checkpoints = clean.checkpoints.map((row) => {
    if (!houses.has(row.house)) return row;
    const starter = STARTER_BY_ID.get(row.id);
    return starter ? copyStarter(starter) : row;
  });
  const logs = clean.logs.filter((log) => !houses.has(log.house));
  return project({ checkpoints, logs }, opts);
}

function joinHouseNames(houses: readonly GrillHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

function money(cost: number | null): string {
  if (cost == null) return 'not recorded';
  return `${cost.toFixed(2)} USD`;
}

/** Plain-text grill and propane turnover brief. Honors hideLindon. Does not invent brands, prices, or swap dates. */
export function formatGrillBriefText(state: GrillState | null | undefined, query?: GrillQuery): string {
  const summary = summarizeGrill(state, query);
  const checkpoints = listGrillCheckpoints(state, query);
  const logs = listGrillLogs(state, query);
  const houses = scopedHouses(query);
  const hide = query?.hideLindon === true;
  const lines = [
    GRILL_BRIEF_TITLE,
    PROPANE_FIRE_SAFETY_NOTICE,
    `As of ${summary.asOf}`,
    `Fire watch: ${summary.fireWatchLabel}`,
    FIRE_WATCH_DETAIL[summary.fireWatch],
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Unverified: ${summary.unverified}`,
    `Ready: ${summary.ready}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Needs swap: ${summary.needsSwap}`,
    '',
  ];
  if (query?.category && query.category !== 'all' && isCategory(query.category)) {
    lines.splice(6, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    lines.push(`  ${grillHouseBlurb(house, hide)}`);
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
      lines.push(`    Cadence: ${row.cadenceDays} days`);
      lines.push(`    Last serviced: ${row.lastServicedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${row.nextDueIso ?? 'not scheduled'}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Tank-swap and scrub log');
  if (logs.length === 0) {
    lines.push('  No tank swaps, scrubs, leak checks, or fire-ban checks recorded.');
  } else {
    for (const log of logs) {
      lines.push(`  ${log.houseLabel} · ${log.kindLabel} · ${log.loggedIso}`);
      lines.push(`    ${log.checkpointLabel}`);
      lines.push(`    Result: ${log.result === 'needs_swap' ? 'Needs swap' : 'Ready'}`);
      lines.push(`    Receipt cost: ${money(log.costUsd)}`);
      if (log.notes) lines.push(`    Note: ${log.notes}`);
    }
  }
  lines.push('');
  lines.push(PROPANE_FIRE_SAFETY_NOTICE);
  lines.push('Dates and receipt costs stay blank until an owner records them. Leave door codes, lockbox PINs, Wi-Fi passwords, phone numbers, and prices out of the note.');
  const body = lines.join('\n');
  return hide ? stripLindonToken(body) : body;
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeGrillCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportGrillCsv(state: GrillState | null | undefined, query?: GrillQuery): string {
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
    'status',
    'recorded_status',
    'last_serviced',
    'next_due',
    'days_since',
    'days_remaining',
    'notes',
    'kind',
    'result',
    'logged',
    'cost_usd',
    'custom',
  ];
  const lines = [header.join(',')];
  lines.push(
    [
      'notice',
      '',
      '',
      '',
      '',
      '',
      '',
      PROPANE_FIRE_SAFETY_NOTICE,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      PROPANE_FIRE_SAFETY_NOTICE,
      '',
      '',
      '',
      '',
      '',
    ]
      .map((cell) => escapeGrillCsvCell(cell))
      .join(','),
  );
  for (const row of listGrillCheckpoints(state, query)) {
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
      row.status,
      row.recordedStatus,
      row.lastServicedIso ?? '',
      row.nextDueIso ?? '',
      row.daysSince == null ? '' : String(row.daysSince),
      row.daysRemaining == null ? '' : String(row.daysRemaining),
      row.notes,
      '',
      '',
      '',
      '',
      '',
    ];
    lines.push(cells.map((cell) => escapeGrillCsvCell(cell)).join(','));
  }
  for (const log of listGrillLogs(state, query)) {
    const cells = [
      'log',
      log.id,
      log.house,
      log.houseLabel,
      log.category,
      log.categoryLabel,
      '',
      log.checkpointLabel,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      log.notes,
      log.kind,
      log.result,
      log.loggedIso,
      log.costUsd == null ? '' : log.costUsd.toFixed(2),
      log.custom ? 'yes' : 'no',
    ];
    lines.push(cells.map((cell) => escapeGrillCsvCell(cell)).join(','));
  }
  const csv = `${lines.join('\n')}\n`;
  return query?.hideLindon === true ? stripLindonToken(csv) : csv;
}

export function exportGrillJson(state: GrillState | null | undefined, query?: GrillQuery): string {
  const summary = summarizeGrill(state, query);
  const hide = query?.hideLindon === true;
  const checkpoints = listGrillCheckpoints(state, query).map((row) => ({
    record: 'checkpoint',
    id: row.id,
    house: row.house,
    houseLabel: row.houseLabel,
    category: row.category,
    categoryLabel: row.categoryLabel,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    recordedStatus: row.recordedStatus,
    status: row.status,
    statusLabel: row.statusLabel,
    lastServicedIso: row.lastServicedIso,
    nextDueIso: row.nextDueIso,
    daysSince: row.daysSince,
    daysRemaining: row.daysRemaining,
    notes: row.notes,
    context: grillHouseBlurb(row.house, hide),
  }));
  const logs = listGrillLogs(state, query).map((log) => ({
    record: 'log',
    id: log.id,
    house: log.house,
    houseLabel: log.houseLabel,
    category: log.category,
    categoryLabel: log.categoryLabel,
    kind: log.kind,
    kindLabel: log.kindLabel,
    checkpointId: log.checkpointId,
    checkpointLabel: log.checkpointLabel,
    result: log.result,
    loggedIso: log.loggedIso,
    costUsd: log.costUsd,
    notes: log.notes,
    custom: log.custom,
  }));
  const json = `${JSON.stringify(
    {
      version: GRILL_FUEL_VERSION,
      title: GRILL_BRIEF_TITLE,
      safetyNotice: PROPANE_FIRE_SAFETY_NOTICE,
      asOf: summary.asOf,
      fireWatch: summary.fireWatch,
      fireWatchLabel: summary.fireWatchLabel,
      partnerView: summary.partnerView,
      summary,
      checkpoints,
      logs,
    },
    null,
    2,
  )}\n`;
  return hide ? stripLindonToken(json) : json;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: GrillStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(GRILL_FUEL_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== GRILL_FUEL_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.logs)) return null;
    return { checkpoints: parsed.checkpoints, logs: parsed.logs };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[], house: GrillHouseId): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== house) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadGrillFuelDesk(store: GrillStore, opts?: GrillOptions): GrillState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterGrillState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterGrillState(opts);
  return project(sanitizeGrillState(stored), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveGrillFuelDesk(store: GrillStore, state: GrillState | null | undefined, opts?: GrillOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeGrillState(state);
  if (!hide) {
    try {
      store.setItem(GRILL_FUEL_STORAGE_KEY, JSON.stringify({ version: GRILL_FUEL_VERSION, checkpoints: clean.checkpoints, logs: clean.logs }));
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
  const logs = [...visible.logs.filter((log) => !logIds.has(log.id)), ...keptLogs];
  try {
    store.setItem(GRILL_FUEL_STORAGE_KEY, JSON.stringify({ version: GRILL_FUEL_VERSION, checkpoints, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: GrillHouseId): string {
  return [HOUSE_CONTEXT[house], ...GRILL_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.zone}\n${row.label}`)].join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  const counts: Record<GrillHouseId, number> = { river: 0, ranch: 0, lindon: 0 };
  for (const row of GRILL_CHECKPOINTS) {
    if (seen.has(row.id)) throw new Error(`grill duplicate ${row.id}`);
    seen.add(row.id);
    counts[row.house] += 1;
    if (!row.id.startsWith(`${row.house}:${row.category}:`)) throw new Error(`grill id ${row.id}`);
    if (row.lastServicedIso !== null || row.status !== 'unverified' || row.notes !== '') throw new Error(`grill blank ${row.id}`);
    if (row.cadenceDays !== GRILL_CADENCE_DAYS[row.category]) throw new Error(`grill cadence ${row.id}`);
    if (row.cadenceDays <= GRILL_DUE_SOON_DAYS) throw new Error(`grill cadence window ${row.id}`);
    if (row.label.length > LABEL_LIMIT || row.zone.length > LABEL_LIMIT) throw new Error(`grill length ${row.id}`);
    if (scrubGrillText(row.label, { house: row.house, max: LABEL_LIMIT }) !== row.label) throw new Error(`grill scrub ${row.id}`);
    if (scrubGrillText(row.zone, { house: row.house, max: LABEL_LIMIT }) !== row.zone) throw new Error(`grill zone scrub ${row.id}`);
    const text = `${row.zone} ${row.label}`;
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(text)) throw new Error(`grill secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(text)) throw new Error(`grill date ${row.id}`);
  }
  if (counts.river !== 5 || counts.ranch !== 5 || counts.lindon !== 5) throw new Error('grill house counts');
  if (GRILL_CHECKPOINTS.length !== 15) throw new Error('grill catalog count');
  for (const house of GRILL_HOUSES) {
    for (const category of GRILL_CATEGORIES) {
      if (!GRILL_CHECKPOINTS.some((row) => row.house === house && row.category === category)) {
        throw new Error(`grill missing ${house} ${category}`);
      }
    }
    if (scrubGrillText(HOUSE_CONTEXT[house], { house, max: NOTE_LIMIT }) !== HOUSE_CONTEXT[house]) {
      throw new Error(`grill context scrub ${house}`);
    }
  }
  if (/\blindon\b/i.test(PROPANE_FIRE_SAFETY_NOTICE)) throw new Error('notice names a hidden house');
  if (!/Propane & Wildfire Safety Notice/.test(PROPANE_FIRE_SAFETY_NOTICE)) throw new Error('notice title');
  if (!/upright outdoors/i.test(PROPANE_FIRE_SAFETY_NOTICE) || !/soapy-water/i.test(PROPANE_FIRE_SAFETY_NOTICE)) {
    throw new Error('notice propane');
  }
  if (!/porch overhangs/i.test(PROPANE_FIRE_SAFETY_NOTICE) || !/USFS Provo Canyon/i.test(PROPANE_FIRE_SAFETY_NOTICE)) {
    throw new Error('notice fire');
  }
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Provo Canyon/i.test(river) || !/USFS/i.test(river) || !/fire-restriction/i.test(river)) throw new Error('river fire');
  if (!/upright outdoors/i.test(river) || !/never indoors/i.test(river)) throw new Error('river cylinders');
  if (!/drip-pan/i.test(river) || !/soapy-water/i.test(river) || !/regulator/i.test(river)) throw new Error('river scrub');
  if (/fenced yard|pool table|pool-table|arcade/i.test(river)) throw new Error('river amenity leak');
  if (/barbecue grill|covered porch|grease-tray|barrel sauna|septic|ev charger/i.test(river)) throw new Error('river house leak');
  if (!/Lindon foothills/i.test(ranch) || !/fenced yard/i.test(ranch)) throw new Error('ranch yard');
  if (!/grease-tray/i.test(ranch) || !/fire-restriction/i.test(ranch) || !/swap tracking/i.test(ranch)) throw new Error('ranch grill');
  if (/sauna|septic|ev charger|hot tub|pool table|arcade|covered porch|barbecue grill/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/barbecue grill/i.test(lindon) || !/covered porch/i.test(lindon) || !/overhang/i.test(lindon)) throw new Error('lindon porch');
  if (!/siding/i.test(lindon) || !/fenced yard/i.test(lindon) || !/municipal fire-restriction/i.test(lindon)) {
    throw new Error('lindon clearance');
  }
  if (/hot tub|sauna|game room|septic|ev charger|pool table|arcade|usfs|provo canyon/i.test(lindon)) throw new Error('lindon amenity leak');
  if (starterGrillState().logs.length !== 0) throw new Error('grill log not empty');
  if (starterGrillState().checkpoints.some((row) => row.status !== 'unverified' || row.lastServicedIso !== null)) {
    throw new Error('grill starter status');
  }
  if (/\blindon\b/i.test(grillDeskLead(true)) || /\blindon\b/i.test(RANCH_PARTNER_CONTEXT)) throw new Error('partner copy');
  if (!/Lindon House/.test(grillDeskLead(false))) throw new Error('owner lead');
}

assertCatalog();
