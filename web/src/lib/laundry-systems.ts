/**
 * Owner laundry, dryer-vent, and supply-hose preventive ledger for the three houses.
 *
 * River is the Provo Canyon lodge: high-volume laundry for Main Lodge and Recreation
 * Wing linen turnover. It has no fenced yard, pool table, or arcade.
 * Ranch is the foothill house: main laundry plus detached casita turnover staging.
 * It has no barrel sauna, septic, EV charger, or riverfront.
 * Lindon is Brandon's house: main laundry, supply-hose inspection, dryer-vent and
 * hood check, and an ironing station. It has no hot tub, barrel sauna, septic,
 * EV charger, or game room.
 *
 * Every starter checkpoint is unlogged. The service log starts empty. Nothing here
 * is an appliance brand, model, purchase date, or vendor. A partner session passes
 * `hideLindon` and cannot see or change Lindon rows. Saves under that flag put the
 * previous Lindon checkpoints and log entries back unchanged under
 * `uml-laundry-systems-v1`.
 */
import { SLEEPS } from './house-stay';

export const LAUNDRY_STORAGE_KEY = 'uml-laundry-systems-v1';
export const LAUNDRY_VERSION = 1;
export const LAUNDRY_DUE_SOON_DAYS = 14;
export const NOTE_LIMIT = 400;
export const TECH_LIMIT = 80;

export const LAUNDRY_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type LaundryHouseId = (typeof LAUNDRY_HOUSES)[number];

export const LAUNDRY_CATEGORIES = [
  'dryer_vent_fire',
  'hose_flood_guard',
  'washer_sanitize',
  'dryer_airflow',
  'station_readiness',
] as const;
export type LaundryCategory = (typeof LAUNDRY_CATEGORIES)[number];

export const LAUNDRY_STATUSES = ['unlogged', 'overdue', 'due_soon', 'current'] as const;
export type LaundryStatus = (typeof LAUNDRY_STATUSES)[number];

export const LAUNDRY_KINDS = ['check', 'hose_swap', 'duct_cleanout'] as const;
export type LaundryKind = (typeof LAUNDRY_KINDS)[number];

/** Professional cleanout, hose inspection, sanitize, airflow, and station cadence in days. */
export const LAUNDRY_CADENCE_DAYS: Record<LaundryCategory, number> = {
  dryer_vent_fire: 180,
  hose_flood_guard: 90,
  washer_sanitize: 30,
  dryer_airflow: 90,
  station_readiness: 30,
};

export const HOUSE_LABEL: Record<LaundryHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<LaundryHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_CONTEXT: Record<LaundryHouseId, string> = {
  river: `Provo Canyon. High-volume laundry for up to ${SLEEPS.river} guests. Main Lodge and Recreation Wing linen turnover.`,
  ranch: `Foothill house. Main laundry for up to ${SLEEPS.ranch} guests and detached casita turnover staging.`,
  lindon: `Main laundry for up to ${SLEEPS.lindon} guests.`,
};

export const CATEGORY_LABEL: Record<LaundryCategory, string> = {
  dryer_vent_fire: 'Dryer vent fire prevention',
  hose_flood_guard: 'Supply hose flood guard',
  washer_sanitize: 'Washer drum sanitize',
  dryer_airflow: 'Dryer airflow',
  station_readiness: 'Station readiness',
};

export const STATUS_LABEL: Record<LaundryStatus, string> = {
  unlogged: 'Unlogged',
  overdue: 'Overdue',
  due_soon: 'Due soon',
  current: 'Current',
};

export const KIND_LABEL: Record<LaundryKind, string> = {
  check: 'Check',
  hose_swap: 'Hose swap',
  duct_cleanout: 'Duct cleanout',
};

export type LaundryCheckpoint = {
  id: string;
  house: LaundryHouseId;
  category: LaundryCategory;
  area: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real service date. */
  lastServicedIso: string | null;
  notes: string;
};

export type LaundryLogEntry = {
  id: string;
  checkpointId: string;
  house: LaundryHouseId;
  category: LaundryCategory;
  kind: LaundryKind;
  label: string;
  servicedIso: string;
  technician: string;
  costUsd: number | null;
  notes: string;
};

export type LaundryState = {
  checkpoints: LaundryCheckpoint[];
  entries: LaundryLogEntry[];
};

export type LaundryOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type LaundryQuery = LaundryOptions & {
  house?: LaundryHouseId | 'all';
  category?: LaundryCategory | 'all';
};

export type LaundryLogDraft = {
  checkpointId: string;
  kind?: LaundryKind | string | null;
  servicedIso?: string | null;
  technician?: string | null;
  costUsd?: number | string | null;
  notes?: string | null;
};

export type LaundryRefusal = 'hidden' | 'invalid' | 'not_found';

export type LaundryWriteResult =
  | { ok: true; state: LaundryState; checkpoint: LaundryCheckpoint | null; entry: LaundryLogEntry | null }
  | { ok: false; reason: LaundryRefusal; state: LaundryState };

export type LaundryTiming = {
  status: LaundryStatus;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
};

export type ListedLaundryCheckpoint = LaundryCheckpoint & {
  status: LaundryStatus;
  statusLabel: string;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
  houseLabel: string;
  categoryLabel: string;
  safety: boolean;
};

export type ListedLaundryEntry = LaundryLogEntry & {
  houseLabel: string;
  categoryLabel: string;
  kindLabel: string;
};

export type LaundrySummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  current: number;
  dueSoon: number;
  overdue: number;
  unlogged: number;
  safetyAlerts: number;
  fireOverdue: number;
  floodOverdue: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type LaundryStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<LaundryHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<LaundryCategory, number> = {
  dryer_vent_fire: 0,
  hose_flood_guard: 1,
  washer_sanitize: 2,
  dryer_airflow: 3,
  station_readiness: 4,
};
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ENTRY_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;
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

const RIVER_AMENITY: readonly RegExp[] = [
  /\bfenced\s+yards?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\blindon\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\briver\b/gi,
  /\blindon\b/gi,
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
];

const AMENITY: Record<LaundryHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function isSafetyCategory(category: LaundryCategory): boolean {
  return category === 'dryer_vent_fire' || category === 'hose_flood_guard';
}

function checkpoint(
  house: LaundryHouseId,
  category: LaundryCategory,
  slug: string,
  area: string,
  label: string,
): LaundryCheckpoint {
  return Object.freeze({
    id: `${house}:${category}:${slug}`,
    house,
    category,
    area,
    label,
    cadenceDays: LAUNDRY_CADENCE_DAYS[category],
    lastServicedIso: null,
    notes: '',
  });
}

export const LAUNDRY_CHECKPOINTS: readonly LaundryCheckpoint[] = Object.freeze([
  checkpoint(
    'river',
    'dryer_vent_fire',
    'lint-vent-duct',
    'Dryer vent',
    'Dryer lint-trap housing and exterior vent-duct professional cleanout',
  ),
  checkpoint(
    'river',
    'hose_flood_guard',
    'braided-shutoff',
    'Supply hoses',
    'Braided supply-hose and shutoff leak inspection',
  ),
  checkpoint(
    'river',
    'washer_sanitize',
    'drum-gasket',
    'Main Lodge and Recreation Wing',
    'Washer drum and gasket sanitize cycle for Main Lodge and Recreation Wing linen turnover',
  ),
  checkpoint(
    'river',
    'dryer_airflow',
    'ventilation-floor-pan',
    'Laundry room',
    'Laundry-room ventilation and floor-pan check',
  ),
  checkpoint(
    'river',
    'station_readiness',
    'detergent-stain',
    'Turnover station',
    'Detergent and stain station readiness for Main Lodge and Recreation Wing linen turnover',
  ),
  checkpoint('ranch', 'dryer_vent_fire', 'lint-vent-duct', 'Dryer vent', 'Dryer lint-vent duct cleanout'),
  checkpoint(
    'ranch',
    'hose_flood_guard',
    'hose-standpipe',
    'Supply hoses',
    'Braided supply-hose and drain-standpipe check',
  ),
  checkpoint(
    'ranch',
    'washer_sanitize',
    'drum-inlet',
    'Main laundry',
    'Washer drum, gasket, and inlet screen check',
  ),
  checkpoint('ranch', 'dryer_airflow', 'exterior-flapper', 'Exterior vent', 'Exterior dryer flapper check'),
  checkpoint(
    'ranch',
    'station_readiness',
    'stain-folding',
    'Folding station',
    'Stain-treatment and folding station check',
  ),
  checkpoint('lindon', 'dryer_vent_fire', 'lint-vent-duct', 'Dryer vent', 'Dryer lint-vent duct cleanout'),
  checkpoint('lindon', 'hose_flood_guard', 'supply-hose', 'Supply hoses', 'Supply-hose leak inspection'),
  checkpoint('lindon', 'washer_sanitize', 'drum-gasket', 'Main laundry', 'Washer drum and gasket sanitize'),
  checkpoint('lindon', 'dryer_airflow', 'exterior-hood', 'Exterior hood', 'Exterior dryer hood check'),
  checkpoint(
    'lindon',
    'station_readiness',
    'supply-ironing',
    'Ironing station',
    'Laundry supply and ironing station readiness',
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, LaundryCheckpoint> = new Map(
  LAUNDRY_CHECKPOINTS.map((row) => [row.id, row]),
);

function isHouse(value: unknown): value is LaundryHouseId {
  return typeof value === 'string' && (LAUNDRY_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is LaundryCategory {
  return typeof value === 'string' && (LAUNDRY_CATEGORIES as readonly string[]).includes(value);
}

function isKind(value: unknown): value is LaundryKind {
  return value === 'check' || value === 'hose_swap' || value === 'duct_cleanout';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isLaundryIso(value: string): boolean {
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

export function resolveLaundryToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isLaundryIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** UTC calendar add. Returns null when the start date is not a real ISO day. */
export function addIsoDays(iso: string, days: number): string | null {
  if (!isLaundryIso(iso) || !Number.isInteger(days)) return null;
  const match = ISO_DAY.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Next due date is lastServicedIso plus cadenceDays. Unlogged checkpoints have no due date. */
export function nextDueIso(lastServicedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastServicedIso !== 'string') return null;
  return addIsoDays(lastServicedIso.trim(), cadenceDays);
}

/**
 * Lower ranks first. Overdue fire prevention outranks overdue flood guard,
 * and any overdue safety item outranks due-soon and unlogged items.
 */
export function laundryAlertRank(category: LaundryCategory, status: LaundryStatus): number {
  const statusRank = status === 'overdue' ? 0 : status === 'due_soon' ? 1 : status === 'unlogged' ? 2 : 3;
  const categoryRank = category === 'dryer_vent_fire' ? 0 : category === 'hose_flood_guard' ? 1 : 2;
  return statusRank * 10 + categoryRank;
}

function hideFrom(opts?: { hideLindon?: boolean } | boolean): boolean {
  if (typeof opts === 'boolean') return opts;
  return opts?.hideLindon === true;
}

export function visibleLaundryHouses(hideLindonOrOpts: boolean | LaundryOptions = false): LaundryHouseId[] {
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

/** Strip phones, emails, dollar amounts, door codes, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubLaundryText(raw: unknown, house?: LaundryHouseId, max = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let text = replaceAll(raw, SECRET_PATTERNS);
  if (house && isHouse(house)) text = replaceAll(text, AMENITY[house]);
  const cleaned = tidy(text);
  const limit = Number.isInteger(max) && max > 0 ? max : NOTE_LIMIT;
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

export function laundryTiming(
  row: { lastServicedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): LaundryTiming {
  const last = typeof row?.lastServicedIso === 'string' ? row.lastServicedIso.trim() : '';
  const cadence = row?.cadenceDays;
  if (!last || !isLaundryIso(last) || typeof cadence !== 'number' || !Number.isInteger(cadence) || cadence < 1) {
    return { status: 'unlogged', daysSince: null, daysRemaining: null, nextDueIso: null };
  }
  const today = resolveLaundryToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  const due = nextDueIso(last, cadence);
  if (daysSince > cadence) return { status: 'overdue', daysSince, daysRemaining, nextDueIso: due };
  if (daysRemaining <= LAUNDRY_DUE_SOON_DAYS) return { status: 'due_soon', daysSince, daysRemaining, nextDueIso: due };
  return { status: 'current', daysSince, daysRemaining, nextDueIso: due };
}

/** Unlogged with no date, current inside the cadence, due soon within 14 days of the due date, overdue after that date. */
export function evaluateLaundryCheckpoint(
  row: { lastServicedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): LaundryStatus {
  return laundryTiming(row, todayIso).status;
}

function copyStarter(row: LaundryCheckpoint): LaundryCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    area: row.area,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastServicedIso: null,
    notes: '',
  };
}

export function starterLaundryState(opts?: LaundryOptions): LaundryState {
  const hide = opts?.hideLindon === true;
  return {
    checkpoints: LAUNDRY_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    entries: [],
  };
}

export function laundryDeskLead(hideLindon = false): string {
  const houses = hideLindon
    ? 'the Provo Canyon River House and Utah Mountain Ranch'
    : 'the Provo Canyon River House, Utah Mountain Ranch, and Lindon House';
  return `Preventive safety and turnover ledger for laundry machines, dryer-vent fire prevention, braided supply hoses, and detergent stations at ${houses}. Service dates stay blank until an owner records a check, a hose swap, or a duct cleanout.`;
}

export function laundryRefusalMessage(reason: LaundryRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'not_found') return 'That record is not on this desk.';
  return 'Check the service date, the service kind, and the cost.';
}

function readDate(value: unknown): string | null | 'bad' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isLaundryIso(trimmed)) return 'bad';
  return trimmed;
}

function readCost(value: unknown): number | null | 'bad' {
  if (value == null) return null;
  let text: string;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'bad';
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

function readKind(value: unknown): LaundryKind | 'bad' {
  if (value == null || value === '') return 'check';
  if (isKind(value)) return value;
  return 'bad';
}

function overlayFrom(row: unknown): { id: string; lastServicedIso: string | null; notes: string } | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  const lastServicedIso = readDate(row.lastServicedIso);
  const notes = scrubLaundryText(row.notes, starter.house, NOTE_LIMIT);
  return {
    id: starter.id,
    lastServicedIso: lastServicedIso === 'bad' ? null : lastServicedIso,
    notes,
  };
}

function sanitizeEntry(value: unknown): LaundryLogEntry | null {
  if (!isRecord(value) || !isHouse(value.house)) return null;
  if (typeof value.id !== 'string' || !ENTRY_ID.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  if (typeof value.checkpointId !== 'string') return null;
  const starter = STARTER_BY_ID.get(value.checkpointId);
  if (!starter || starter.house !== value.house) return null;
  const serviced = readDate(value.servicedIso);
  if (serviced == null || serviced === 'bad') return null;
  const kind = readKind(value.kind);
  if (kind === 'bad') return null;
  const cost = readCost(value.costUsd);
  return {
    id: value.id,
    checkpointId: starter.id,
    house: starter.house,
    category: starter.category,
    kind,
    label: starter.label,
    servicedIso: serviced,
    technician: scrubLaundryText(value.technician, starter.house, TECH_LIMIT),
    costUsd: cost === 'bad' ? null : cost,
    notes: scrubLaundryText(value.notes, starter.house, NOTE_LIMIT),
  };
}

function compareEntries(a: LaundryLogEntry, b: LaundryLogEntry): number {
  if (a.servicedIso !== b.servicedIso) return a.servicedIso < b.servicedIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

export function sanitizeLaundryState(state: unknown): LaundryState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const entriesIn = isRecord(state) && Array.isArray(state.entries) ? state.entries : [];
  const overlays = new Map<string, { lastServicedIso: string | null; notes: string }>();
  for (const row of checkpointsIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const checkpoints = LAUNDRY_CHECKPOINTS.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return {
      ...copyStarter(starter),
      lastServicedIso: overlay.lastServicedIso,
      notes: overlay.notes,
    };
  });
  const seen = new Set<string>();
  const entries: LaundryLogEntry[] = [];
  for (const row of entriesIn) {
    const entry = sanitizeEntry(row);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    entries.push(entry);
  }
  entries.sort(compareEntries);
  return { checkpoints, entries };
}

function project(state: LaundryState, opts?: LaundryOptions): LaundryState {
  if (opts?.hideLindon !== true) return state;
  return {
    checkpoints: state.checkpoints.filter((row) => row.house !== 'lindon'),
    entries: state.entries.filter((entry) => entry.house !== 'lindon'),
  };
}

function fail(state: LaundryState, reason: LaundryRefusal, opts?: LaundryOptions): LaundryWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function scopedHouses(query?: LaundryQuery): LaundryHouseId[] {
  const visible = visibleLaundryHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(row: LaundryCheckpoint, todayIso: string): ListedLaundryCheckpoint {
  const timing = laundryTiming(row, todayIso);
  return {
    ...row,
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    nextDueIso: timing.nextDueIso,
    houseLabel: HOUSE_LABEL[row.house],
    categoryLabel: CATEGORY_LABEL[row.category],
    safety: isSafetyCategory(row.category),
  };
}

function compareCheckpoints(a: LaundryCheckpoint, b: LaundryCheckpoint): number {
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
  if (categoryDelta !== 0) return categoryDelta;
  return a.id.localeCompare(b.id);
}

export function listLaundryCheckpoints(
  state: LaundryState | null | undefined,
  query?: LaundryQuery,
): ListedLaundryCheckpoint[] {
  const today = resolveLaundryToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return project(sanitizeLaundryState(state), query)
    .checkpoints.filter((row) => houses.has(row.house) && (!category || category === 'all' || row.category === category))
    .sort(compareCheckpoints)
    .map((row) => decorate(row, today));
}

export function listLaundryEntries(state: LaundryState | null | undefined, query?: LaundryQuery): ListedLaundryEntry[] {
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return project(sanitizeLaundryState(state), query)
    .entries.filter((entry) => houses.has(entry.house) && (!category || category === 'all' || entry.category === category))
    .map((entry) => ({
      ...entry,
      houseLabel: HOUSE_LABEL[entry.house],
      categoryLabel: CATEGORY_LABEL[entry.category],
      kindLabel: KIND_LABEL[entry.kind],
    }));
}

function compareAlerts(a: ListedLaundryCheckpoint, b: ListedLaundryCheckpoint): number {
  const rankDelta = laundryAlertRank(a.category, a.status) - laundryAlertRank(b.category, b.status);
  if (rankDelta !== 0) return rankDelta;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

/** Fire and flood checkpoints that are overdue, due soon, or still unlogged. Overdue fire ranks first. */
export function listLaundryAlerts(
  state: LaundryState | null | undefined,
  query?: LaundryQuery,
): ListedLaundryCheckpoint[] {
  return listLaundryCheckpoints(state, query)
    .filter((row) => row.safety && row.status !== 'current')
    .sort(compareAlerts);
}

export function summarizeLaundry(state: LaundryState | null | undefined, query?: LaundryQuery): LaundrySummary {
  const rows = listLaundryCheckpoints(state, query);
  const alerts = listLaundryAlerts(state, query);
  return {
    asOf: resolveLaundryToday(query?.todayIso),
    partnerView: query?.hideLindon === true,
    total: rows.length,
    current: rows.filter((row) => row.status === 'current').length,
    dueSoon: rows.filter((row) => row.status === 'due_soon').length,
    overdue: rows.filter((row) => row.status === 'overdue').length,
    unlogged: rows.filter((row) => row.status === 'unlogged').length,
    safetyAlerts: alerts.length,
    fireOverdue: rows.filter((row) => row.category === 'dryer_vent_fire' && row.status === 'overdue').length,
    floodOverdue: rows.filter((row) => row.category === 'hose_flood_guard' && row.status === 'overdue').length,
  };
}

function checkpointById(state: LaundryState, id: string): LaundryCheckpoint | null {
  return state.checkpoints.find((row) => row.id === id) ?? null;
}

function latestServiceIso(entries: readonly LaundryLogEntry[], checkpointId: string): string | null {
  let latest: string | null = null;
  for (const entry of entries) {
    if (entry.checkpointId !== checkpointId) continue;
    if (latest == null || entry.servicedIso > latest) latest = entry.servicedIso;
  }
  return latest;
}

function allocateEntryId(entries: readonly LaundryLogEntry[], house: LaundryHouseId): string {
  const used = new Set(entries.map((entry) => entry.id));
  let n = 1;
  let id = `${house}:entry-${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${house}:entry-${n}`;
  }
  return id;
}

export function logLaundryService(
  state: LaundryState | null | undefined,
  draft: LaundryLogDraft,
  opts?: LaundryOptions,
): LaundryWriteResult {
  const clean = sanitizeLaundryState(state);
  if (!draft || typeof draft.checkpointId !== 'string' || !STARTER_BY_ID.has(draft.checkpointId)) {
    return fail(clean, 'not_found', opts);
  }
  const starter = STARTER_BY_ID.get(draft.checkpointId);
  if (!starter) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && starter.house === 'lindon') return fail(clean, 'hidden', opts);
  const existing = checkpointById(clean, starter.id);
  if (!existing) return fail(clean, 'not_found', opts);
  const kind = readKind(draft.kind);
  if (kind === 'bad') return fail(clean, 'invalid', opts);
  let servicedIso: string;
  if (draft.servicedIso == null || (typeof draft.servicedIso === 'string' && draft.servicedIso.trim() === '')) {
    servicedIso = resolveLaundryToday(opts?.todayIso);
  } else if (typeof draft.servicedIso !== 'string' || !isLaundryIso(draft.servicedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    servicedIso = draft.servicedIso.trim();
  }
  const cost = readCost(draft.costUsd);
  if (cost === 'bad') return fail(clean, 'invalid', opts);
  const notes = scrubLaundryText(draft.notes, starter.house, NOTE_LIMIT);
  const technician = scrubLaundryText(draft.technician, starter.house, TECH_LIMIT);
  const entry: LaundryLogEntry = {
    id: allocateEntryId(clean.entries, starter.house),
    checkpointId: starter.id,
    house: starter.house,
    category: starter.category,
    kind,
    label: starter.label,
    servicedIso,
    technician,
    costUsd: cost,
    notes,
  };
  const entries = [...clean.entries, entry].sort(compareEntries);
  const lastServicedIso = latestServiceIso(entries, starter.id) ?? servicedIso;
  const checkpoints = clean.checkpoints.map((row) =>
    row.id === starter.id ? { ...row, lastServicedIso, notes: notes || row.notes } : row,
  );
  const next = { checkpoints, entries };
  return { ok: true, state: project(next, opts), checkpoint: checkpointById(next, starter.id), entry };
}

export function deleteLaundryEntry(
  state: LaundryState | null | undefined,
  id: string,
  opts?: LaundryOptions,
): LaundryWriteResult {
  const clean = sanitizeLaundryState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && id.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  const existing = clean.entries.find((entry) => entry.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const entries = clean.entries.filter((entry) => entry.id !== id);
  const lastServicedIso = latestServiceIso(entries, existing.checkpointId);
  const checkpoints = clean.checkpoints.map((row) =>
    row.id === existing.checkpointId ? { ...row, lastServicedIso } : row,
  );
  const next = { checkpoints, entries };
  return { ok: true, state: project(next, opts), checkpoint: checkpointById(next, existing.checkpointId), entry: existing };
}

export function resetVisibleLaundry(state: LaundryState | null | undefined, opts?: LaundryOptions): LaundryState {
  const houses = new Set(visibleLaundryHouses(opts?.hideLindon === true));
  const clean = sanitizeLaundryState(state);
  const checkpoints = clean.checkpoints.map((row) => {
    if (!houses.has(row.house)) return row;
    const starter = STARTER_BY_ID.get(row.id);
    return starter ? copyStarter(starter) : row;
  });
  const entries = clean.entries.filter((entry) => !houses.has(entry.house));
  return project({ checkpoints, entries }, opts);
}

function joinHouseNames(houses: readonly LaundryHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

/** Plain-text laundry safety and service brief. Honors hideLindon. Does not invent appliance identity. */
export function formatLaundryBrief(state: LaundryState | null | undefined, query?: LaundryQuery): string {
  const summary = summarizeLaundry(state, query);
  const checkpoints = listLaundryCheckpoints(state, query);
  const entries = listLaundryEntries(state, query);
  const alerts = listLaundryAlerts(state, query);
  const houses = scopedHouses(query);
  const lines = [
    'Laundry safety and service brief',
    `As of ${summary.asOf}`,
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Current: ${summary.current}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Unlogged: ${summary.unlogged}`,
    `Fire and flood alerts: ${summary.safetyAlerts}`,
    `Overdue dryer-vent: ${summary.fireOverdue}`,
    `Overdue supply-hose: ${summary.floodOverdue}`,
    '',
    'Fire and flood safety alerts',
  ];
  if (query?.category && query.category !== 'all' && isCategory(query.category)) {
    lines.splice(3, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
  if (alerts.length === 0) {
    lines.push('  No open fire or flood alerts.');
  } else {
    for (const alert of alerts) {
      lines.push(`  ${alert.houseLabel} · ${alert.categoryLabel} · ${alert.statusLabel}`);
      lines.push(`    ${alert.label}`);
      lines.push(`    Last serviced: ${alert.lastServicedIso ?? 'not recorded'}`);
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
      lines.push(`    Last serviced: ${row.lastServicedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${row.nextDueIso ?? 'not scheduled'}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Service history');
  if (entries.length === 0) {
    lines.push('  No service logs recorded.');
  } else {
    for (const entry of entries) {
      lines.push(`  ${entry.houseLabel} · ${entry.kindLabel} · ${entry.categoryLabel} · ${entry.servicedIso}`);
      lines.push(`    ${entry.label}`);
      if (entry.technician) lines.push(`    Technician: ${entry.technician}`);
      if (entry.notes) lines.push(`    Note: ${entry.notes}`);
      if (entry.costUsd != null) lines.push(`    Cost USD: ${entry.costUsd}`);
    }
  }
  lines.push('');
  lines.push(
    'Service dates stay blank until an owner records a real check, hose swap, or duct cleanout. This brief does not invent appliance brands, model numbers, or vendor names.',
  );
  lines.push('Leave door codes, Wi-Fi passwords, phone numbers, and prices off this sheet.');
  return lines.join('\n');
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeLaundryCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function csvLine(cells: readonly string[]): string {
  return cells.map((cell) => escapeLaundryCsvCell(cell)).join(',');
}

export function exportLaundryCsv(state: LaundryState | null | undefined, query?: LaundryQuery): string {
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
    'status',
    'days_since',
    'days_remaining',
    'last_serviced',
    'next_due',
    'kind',
    'technician',
    'cost_usd',
    'notes',
  ];
  const lines = [header.join(',')];
  for (const row of listLaundryCheckpoints(state, query)) {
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
        row.status,
        row.daysSince == null ? '' : String(row.daysSince),
        row.daysRemaining == null ? '' : String(row.daysRemaining),
        row.lastServicedIso ?? '',
        row.nextDueIso ?? '',
        '',
        '',
        '',
        row.notes,
      ]),
    );
  }
  for (const entry of listLaundryEntries(state, query)) {
    lines.push(
      csvLine([
        'log',
        entry.id,
        entry.house,
        entry.houseLabel,
        entry.category,
        entry.categoryLabel,
        '',
        entry.label,
        '',
        'logged',
        '',
        '',
        entry.servicedIso,
        '',
        entry.kind,
        entry.technician,
        entry.costUsd == null ? '' : String(entry.costUsd),
        entry.notes,
      ]),
    );
  }
  return `${lines.join('\n')}\n`;
}

export function exportLaundryJson(state: LaundryState | null | undefined, query?: LaundryQuery): string {
  const summary = summarizeLaundry(state, query);
  const checkpoints = listLaundryCheckpoints(state, query).map((row) => ({
    record: 'checkpoint',
    id: row.id,
    house: row.house,
    houseLabel: row.houseLabel,
    category: row.category,
    categoryLabel: row.categoryLabel,
    area: row.area,
    label: row.label,
    cadenceDays: row.cadenceDays,
    status: row.status,
    statusLabel: row.statusLabel,
    safety: row.safety,
    daysSince: row.daysSince,
    daysRemaining: row.daysRemaining,
    lastServicedIso: row.lastServicedIso,
    nextDueIso: row.nextDueIso,
    notes: row.notes,
  }));
  const entries = listLaundryEntries(state, query).map((entry) => ({
    record: 'log',
    id: entry.id,
    house: entry.house,
    houseLabel: entry.houseLabel,
    category: entry.category,
    categoryLabel: entry.categoryLabel,
    kind: entry.kind,
    kindLabel: entry.kindLabel,
    label: entry.label,
    servicedIso: entry.servicedIso,
    technician: entry.technician,
    costUsd: entry.costUsd,
    notes: entry.notes,
  }));
  return `${JSON.stringify(
    {
      version: LAUNDRY_VERSION,
      title: 'Laundry safety and service brief',
      asOf: summary.asOf,
      partnerView: summary.partnerView,
      summary,
      checkpoints,
      entries,
    },
    null,
    2,
  )}\n`;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: LaundryStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(LAUNDRY_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; entries: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== LAUNDRY_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.entries)) return null;
    return { checkpoints: parsed.checkpoints, entries: parsed.entries };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[], house: LaundryHouseId): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== house) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadLaundryDesk(store: LaundryStore, opts?: LaundryOptions): LaundryState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterLaundryState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterLaundryState(opts);
  return project(sanitizeLaundryState({ checkpoints: stored.checkpoints, entries: stored.entries }), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveLaundryDesk(store: LaundryStore, state: LaundryState | null | undefined, opts?: LaundryOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeLaundryState(state);
  if (!hide) {
    try {
      store.setItem(
        LAUNDRY_STORAGE_KEY,
        JSON.stringify({ version: LAUNDRY_VERSION, checkpoints: clean.checkpoints, entries: clean.entries }),
      );
    } catch {
      /* This visit still shows the desk when storage is blocked. */
    }
    return;
  }
  const read = readRaw(store);
  if (!read.ok) return;
  let keptCheckpoints: Record<string, unknown>[] = [];
  let keptEntries: Record<string, unknown>[] = [];
  if (read.raw != null && read.raw.trim() !== '') {
    const stored = parseStored(read.raw);
    if (!stored) return;
    keptCheckpoints = rawHouseRows(stored.checkpoints, 'lindon');
    keptEntries = rawHouseRows(stored.entries, 'lindon');
  }
  const visible = project(clean, { hideLindon: true });
  const checkpointIds = new Set(keptCheckpoints.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const entryIds = new Set(keptEntries.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const checkpoints = [...visible.checkpoints.filter((row) => !checkpointIds.has(row.id)), ...keptCheckpoints];
  const entries = [...visible.entries.filter((row) => !entryIds.has(row.id)), ...keptEntries];
  try {
    store.setItem(LAUNDRY_STORAGE_KEY, JSON.stringify({ version: LAUNDRY_VERSION, checkpoints, entries }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: LaundryHouseId): string {
  return [
    HOUSE_CONTEXT[house],
    ...LAUNDRY_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.area}\n${row.label}`),
  ].join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  const counts: Record<LaundryHouseId, number> = { river: 0, ranch: 0, lindon: 0 };
  for (const row of LAUNDRY_CHECKPOINTS) {
    if (seen.has(row.id)) throw new Error(`laundry duplicate ${row.id}`);
    seen.add(row.id);
    counts[row.house] += 1;
    if (!row.id.startsWith(`${row.house}:${row.category}:`)) throw new Error(`laundry id ${row.id}`);
    if (row.lastServicedIso !== null || row.notes !== '') throw new Error(`laundry blank ${row.id}`);
    if (row.cadenceDays !== LAUNDRY_CADENCE_DAYS[row.category]) throw new Error(`laundry cadence ${row.id}`);
    if (row.cadenceDays <= LAUNDRY_DUE_SOON_DAYS) throw new Error(`laundry cadence window ${row.id}`);
    const text = `${row.area} ${row.label}`;
    if (scrubLaundryText(row.label, row.house, 400) !== row.label) throw new Error(`laundry scrub ${row.id}`);
    if (scrubLaundryText(row.area, row.house, 80) !== row.area) throw new Error(`laundry area scrub ${row.id}`);
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(text)) throw new Error(`laundry secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(text)) throw new Error(`laundry date ${row.id}`);
  }
  if (counts.river !== 5 || counts.ranch !== 5 || counts.lindon !== 5) throw new Error('laundry house counts');
  if (LAUNDRY_CHECKPOINTS.length !== 15) throw new Error('laundry catalog count');
  for (const house of LAUNDRY_HOUSES) {
    for (const category of LAUNDRY_CATEGORIES) {
      if (!LAUNDRY_CHECKPOINTS.some((row) => row.house === house && row.category === category)) {
        throw new Error(`laundry missing ${house} ${category}`);
      }
    }
  }
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/.test(river) || !/Recreation Wing/.test(river)) throw new Error('river wings');
  if (!new RegExp(`up to ${SLEEPS.river} guests`).test(river)) throw new Error('river capacity');
  if (!/drum and gasket sanitize/i.test(river) || !/braided supply-hose and shutoff/i.test(river)) {
    throw new Error('river washer or hose');
  }
  if (!/lint-trap housing/i.test(river) || !/exterior vent-duct/i.test(river)) throw new Error('river vent');
  if (!/ventilation and floor-pan/i.test(river) || !/detergent and stain station/i.test(river)) {
    throw new Error('river airflow or station');
  }
  if (/fenced yard|pool table|pool-table|arcade/i.test(river)) throw new Error('river amenity leak');
  if (!/foothill/i.test(ranch) || !/detached casita/i.test(ranch)) throw new Error('ranch place');
  if (!new RegExp(`up to ${SLEEPS.ranch} guests`).test(ranch)) throw new Error('ranch capacity');
  if (!/inlet screen/i.test(ranch) || !/drain-standpipe/i.test(ranch)) throw new Error('ranch washer or hose');
  if (!/lint-vent duct cleanout/i.test(ranch) || !/flapper/i.test(ranch)) throw new Error('ranch vent');
  if (!/stain-treatment and folding/i.test(ranch)) throw new Error('ranch station');
  if (/barrel sauna|septic|ev charger|riverfront|\briver\b|lindon/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!new RegExp(`up to ${SLEEPS.lindon} guests`).test(lindon)) throw new Error('lindon capacity');
  if (!/drum and gasket sanitize/i.test(lindon) || !/supply-hose leak/i.test(lindon)) throw new Error('lindon washer or hose');
  if (!/lint-vent duct cleanout/i.test(lindon) || !/exterior dryer hood/i.test(lindon)) throw new Error('lindon vent');
  if (!/ironing station/i.test(lindon)) throw new Error('lindon station');
  if (/hot tub|barrel sauna|septic|ev charger|game room/i.test(lindon)) throw new Error('lindon amenity leak');
  if (scrubLaundryText(HOUSE_CONTEXT.river, 'river', 400) !== HOUSE_CONTEXT.river) throw new Error('river context');
  if (scrubLaundryText(HOUSE_CONTEXT.ranch, 'ranch', 400) !== HOUSE_CONTEXT.ranch) throw new Error('ranch context');
  if (scrubLaundryText(HOUSE_CONTEXT.lindon, 'lindon', 400) !== HOUSE_CONTEXT.lindon) throw new Error('lindon context');
  if (starterLaundryState().entries.length !== 0) throw new Error('laundry log not empty');
  if (/50\s*\/\s*50|partner contribution|equity split/i.test(river + ranch + lindon)) throw new Error('laundry scope leak');
  if (/lindon/i.test(laundryDeskLead(true))) throw new Error('partner lead leak');
  if (!/Lindon House/.test(laundryDeskLead(false))) throw new Error('owner lead');
}

assertCatalog();
