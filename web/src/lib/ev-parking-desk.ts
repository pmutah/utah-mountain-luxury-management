/**
 * Owner EV charger, garage door, and parking-pad readiness for the three houses.
 *
 * River (Provo Canyon) keeps three EV chargers, the heated game garage overhead
 * door, and the canyon driveway. Ranch (foothill house) keeps the main driveway,
 * garage door, arrival lighting, and detached casita walkway. The residential
 * house keeps the driveway, covered porch lighting, and garage door.
 *
 * Starter checkpoints ship with a blank check date. The inspection log ships
 * empty. EV charger rows exist only on River. A partner session passes
 * `hideLindon` and cannot see or change the residential house. Saves under that
 * flag put the previous residential checkpoints and logs back unchanged under
 * `uml-ev-parking-desk-v1`.
 */

export const EV_PARKING_STORAGE_KEY = 'uml-ev-parking-desk-v1';
export const EV_PARKING_VERSION = 1;
export const EV_DUE_SOON_DAYS = 7;
export const NOTE_LIMIT = 400;
export const VENDOR_LIMIT = 120;

export const EV_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type EvHouseId = (typeof EV_HOUSES)[number];

export const EV_CATEGORIES = ['ev_charger', 'garage_door', 'parking_pad', 'arrival_lighting'] as const;
export type EvCategory = (typeof EV_CATEGORIES)[number];

export const EV_STATUSES = ['unlogged', 'overdue', 'due_soon', 'current'] as const;
export type EvStatus = (typeof EV_STATUSES)[number];

export const EV_LOG_KINDS = ['inspection', 'repair'] as const;
export type EvLogKind = (typeof EV_LOG_KINDS)[number];

export const HOUSE_LABEL: Record<EvHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<EvHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_AREA: Record<EvHouseId, string> = {
  river: 'Provo Canyon. Three EV chargers, the heated game garage overhead door, and the canyon driveway.',
  ranch: 'Foothill house. Main driveway, garage door, exterior arrival motion-lighting, and detached casita parking-walkway lighting.',
  lindon: 'Residential house. Driveway and street-side parking, covered porch arrival lighting, and the garage door.',
};

export const CATEGORY_LABEL: Record<EvCategory, string> = {
  ev_charger: 'EV charger',
  garage_door: 'Garage door',
  parking_pad: 'Parking pad',
  arrival_lighting: 'Arrival lighting',
};

export const STATUS_LABEL: Record<EvStatus, string> = {
  unlogged: 'Unlogged',
  overdue: 'Overdue',
  due_soon: 'Due soon',
  current: 'Current',
};

export const KIND_LABEL: Record<EvLogKind, string> = {
  inspection: 'Inspection',
  repair: 'Repair',
};

export const EV_BRIEF_TITLE = 'EV Charger, Garage Door & Parking Pad Readiness Brief';

export type EvCheckpoint = {
  id: string;
  house: EvHouseId;
  category: EvCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real check. */
  lastCheckedIso: string | null;
  notes: string;
};

export type EvLog = {
  id: string;
  house: EvHouseId;
  category: EvCategory;
  kind: EvLogKind;
  checkpointId: string | null;
  checkedIso: string | null;
  notes: string;
  vendor: string;
};

export type EvState = {
  checkpoints: EvCheckpoint[];
  logs: EvLog[];
};

export type EvOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type EvQuery = EvOptions & {
  house?: EvHouseId | 'all';
  category?: EvCategory | 'all';
};

export type EvLogDraft = {
  house: string;
  category: string;
  kind?: string | null;
  checkpointId?: string | null;
  checkedIso?: string | null;
  notes?: string | null;
  vendor?: string | null;
  /** When a checkpoint is chosen, its lastCheckedIso updates unless this is false. */
  updateCheckpoint?: boolean;
};

export type EvCheckpointPatch = {
  lastCheckedIso?: string | null;
  notes?: string | null;
};

export type EvRefusal = 'hidden' | 'invalid' | 'not_found' | 'category' | 'amenity';

export type EvWriteResult =
  | { ok: true; state: EvState; checkpoint: EvCheckpoint | null; log: EvLog | null }
  | { ok: false; reason: EvRefusal; state: EvState };

export type EvTiming = {
  status: EvStatus;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
};

export type ListedEvCheckpoint = EvCheckpoint & {
  status: EvStatus;
  statusLabel: string;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
  houseLabel: string;
  categoryLabel: string;
};

export type ListedEvLog = EvLog & {
  houseLabel: string;
  categoryLabel: string;
  kindLabel: string;
  checkpointLabel: string | null;
};

export type EvHouseKpi = {
  house: EvHouseId;
  houseLabel: string;
  total: number;
  current: number;
  dueSoon: number;
  overdue: number;
  unlogged: number;
};

export type EvSummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  current: number;
  dueSoon: number;
  overdue: number;
  unlogged: number;
  houses: EvHouseKpi[];
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type EvStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<EvHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ID_RE = /^[a-z0-9][a-z0-9:-]{0,80}$/;
const MAX_LOGS = 400;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b\d{10,11}\b/g,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9-]{3,24}\b/gi,
  /\b(?:door|gate|lockbox)\s+codes?\s*[#*]?\d{3,8}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\b(?:garage\s+)?(?:keypad\s*)?(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\bkeypad\s*(?:pin|code|#|:|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
];

const RIVER_AMENITY: readonly RegExp[] = [/\bfenced\s+yards?\b/gi, /\bpool[\s-]?tables?\b/gi, /\barcades?\b/gi];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\bprovo\s+river\b/gi,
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

const AMENITY: Record<EvHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function checkpoint(
  id: string,
  house: EvHouseId,
  category: EvCategory,
  zone: string,
  cadenceDays: number,
  label: string,
): EvCheckpoint {
  return Object.freeze({
    id,
    house,
    category,
    zone,
    label,
    cadenceDays,
    lastCheckedIso: null,
    notes: '',
  });
}

const CHARGER_LABEL =
  'Inspect connector pins, cord jacket, holster stow, breaker and GFCI readiness, and winter cold-weather cord stowage';

export const EV_CHECKPOINTS: readonly EvCheckpoint[] = Object.freeze([
  checkpoint('river:ev_charger:bay-1', 'river', 'ev_charger', 'EV charger 1', 30, CHARGER_LABEL),
  checkpoint('river:ev_charger:bay-2', 'river', 'ev_charger', 'EV charger 2', 30, CHARGER_LABEL),
  checkpoint('river:ev_charger:bay-3', 'river', 'ev_charger', 'EV charger 3', 30, CHARGER_LABEL),
  checkpoint(
    'river:garage_door:track',
    'river',
    'garage_door',
    'Heated game garage',
    90,
    'Visual check of the heated game garage overhead door track',
  ),
  checkpoint(
    'river:garage_door:springs',
    'river',
    'garage_door',
    'Heated game garage',
    90,
    'Visual check of the heated game garage door springs and cables',
  ),
  checkpoint(
    'river:garage_door:photo-eye',
    'river',
    'garage_door',
    'Heated game garage',
    30,
    'Photo-eye auto-reverse safety sensor test on the heated game garage overhead door',
  ),
  checkpoint(
    'river:garage_door:weather-seal',
    'river',
    'garage_door',
    'Heated game garage',
    90,
    'Bottom weather-seal check on the heated game garage overhead door',
  ),
  checkpoint(
    'river:parking_pad:layout',
    'river',
    'parking_pad',
    'Canyon driveway',
    30,
    'Canyon driveway parking layout and guest pull-in clearance',
  ),
  checkpoint(
    'river:parking_pad:traction',
    'river',
    'parking_pad',
    'Canyon driveway',
    14,
    'Winter traction and grade signage check on the canyon driveway',
  ),
  checkpoint(
    'ranch:parking_pad:driveway',
    'ranch',
    'parking_pad',
    'Main driveway',
    30,
    'Main driveway and foothill multi-vehicle parking clearance',
  ),
  checkpoint(
    'ranch:arrival_lighting:motion',
    'ranch',
    'arrival_lighting',
    'Arrival lighting',
    30,
    'Exterior arrival motion-lighting check',
  ),
  checkpoint(
    'ranch:garage_door:photo-eye',
    'ranch',
    'garage_door',
    'Garage door',
    30,
    'Garage door photo-eye safety test',
  ),
  checkpoint(
    'ranch:garage_door:rollers',
    'ranch',
    'garage_door',
    'Garage door',
    90,
    'Garage door track and roller lubrication',
  ),
  checkpoint(
    'ranch:garage_door:weather-seal',
    'ranch',
    'garage_door',
    'Garage door',
    90,
    'Garage door bottom weather-seal check',
  ),
  checkpoint(
    'ranch:arrival_lighting:casita',
    'ranch',
    'arrival_lighting',
    'Detached casita',
    30,
    'Detached casita parking-walkway lighting check',
  ),
  checkpoint(
    'lindon:parking_pad:driveway',
    'lindon',
    'parking_pad',
    'Driveway',
    30,
    'Driveway and street-side parking clearance',
  ),
  checkpoint(
    'lindon:arrival_lighting:porch',
    'lindon',
    'arrival_lighting',
    'Covered porch',
    30,
    'Covered porch arrival lighting check',
  ),
  checkpoint(
    'lindon:garage_door:photo-eye',
    'lindon',
    'garage_door',
    'Garage door',
    30,
    'Garage door photo-eye safety test',
  ),
  checkpoint(
    'lindon:garage_door:weather-seal',
    'lindon',
    'garage_door',
    'Garage door',
    90,
    'Garage door weather-seal check',
  ),
  checkpoint(
    'lindon:garage_door:hardware',
    'lindon',
    'garage_door',
    'Garage door',
    90,
    'Garage door hardware check',
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, EvCheckpoint> = new Map(EV_CHECKPOINTS.map((row) => [row.id, row]));

function isHouse(value: unknown): value is EvHouseId {
  return typeof value === 'string' && (EV_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is EvCategory {
  return typeof value === 'string' && (EV_CATEGORIES as readonly string[]).includes(value);
}

function isKind(value: unknown): value is EvLogKind {
  return typeof value === 'string' && (EV_LOG_KINDS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isEvIso(value: string): boolean {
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

/** Add a whole number of UTC days. Invalid dates return null. */
export function addUtcDays(iso: string, days: number): string | null {
  if (!isEvIso(iso) || !Number.isInteger(days)) return null;
  const utc = Date.parse(`${iso}T00:00:00.000Z`);
  if (Number.isNaN(utc)) return null;
  return new Date(utc + days * 86_400_000).toISOString().slice(0, 10);
}

export function resolveEvToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isEvIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function hideFrom(opts?: { hideLindon?: boolean } | boolean): boolean {
  if (typeof opts === 'boolean') return opts;
  return opts?.hideLindon === true;
}

export function visibleEvHouses(hideLindonOrOpts: boolean | EvOptions = false): EvHouseId[] {
  if (hideFrom(hideLindonOrOpts)) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

/** EV chargers are on the Provo Canyon River House only. */
export function categoryAllowedOnHouse(house: EvHouseId, category: EvCategory): boolean {
  if (category === 'ev_charger') return house === 'river';
  return true;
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

type ScrubOpts = { house?: EvHouseId; max?: number };

function readScrubOpts(houseOrOpts?: EvHouseId | ScrubOpts): ScrubOpts {
  if (typeof houseOrOpts === 'string' && isHouse(houseOrOpts)) return { house: houseOrOpts };
  if (houseOrOpts && typeof houseOrOpts === 'object') return houseOrOpts;
  return {};
}

/** Strip phones, emails, prices, door codes, keypad PINs, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubEvText(raw: unknown, houseOrOpts?: EvHouseId | ScrubOpts): string {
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

export function evTiming(
  row: { lastCheckedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): EvTiming {
  const last = typeof row?.lastCheckedIso === 'string' ? row.lastCheckedIso.trim() : '';
  const cadence = row?.cadenceDays;
  if (!last || !isEvIso(last) || typeof cadence !== 'number' || !Number.isInteger(cadence) || cadence < 1) {
    return { status: 'unlogged', daysSince: null, daysRemaining: null, nextDueIso: null };
  }
  const today = resolveEvToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  const nextDueIso = addUtcDays(last, cadence);
  if (daysSince > cadence) return { status: 'overdue', daysSince, daysRemaining, nextDueIso };
  if (daysRemaining <= EV_DUE_SOON_DAYS) return { status: 'due_soon', daysSince, daysRemaining, nextDueIso };
  return { status: 'current', daysSince, daysRemaining, nextDueIso };
}

/** Unlogged with no date, current inside the cadence, due soon within 7 days of expiry, overdue past the cadence. */
export function evaluateEvCheckpoint(
  row: { lastCheckedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): EvStatus {
  return evTiming(row, todayIso).status;
}

function copyStarter(row: EvCheckpoint): EvCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastCheckedIso: null,
    notes: '',
  };
}

export function starterEvState(opts?: EvOptions): EvState {
  const hide = opts?.hideLindon === true;
  return {
    checkpoints: EV_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    logs: [],
  };
}

export function evDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Preventive inspection and readiness for EV chargers, garage doors, and parking pads at the Provo Canyon River House and Utah Mountain Ranch. River keeps three EV chargers and the heated game garage. Ranch has no EV charger. Checkpoints start unlogged until an owner records a real check.';
  }
  return 'Preventive inspection and readiness for EV chargers, garage doors, and parking pads at the Provo Canyon River House, Utah Mountain Ranch, and the Lindon House. River keeps three EV chargers and the heated game garage. Ranch and the Lindon House have no EV charger. Checkpoints start unlogged until an owner records a real check.';
}

export function evRefusalMessage(reason: EvRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'category') return 'EV chargers are only on the Provo Canyon River House.';
  if (reason === 'amenity') return 'That note does not belong on this house.';
  if (reason === 'not_found') return 'That checkpoint is not on this desk.';
  return 'Check the house, the category, and the date.';
}

function readDate(value: unknown): string | null | 'bad' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isEvIso(trimmed)) return 'bad';
  return trimmed;
}

function overlayFrom(row: unknown): { id: string; lastCheckedIso: string | null; notes: string } | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  if (row.category != null && row.category !== starter.category) return null;
  const lastCheckedIso = readDate(row.lastCheckedIso);
  const notes = scrubEvText(row.notes, { house: starter.house, max: NOTE_LIMIT });
  if (lastCheckedIso === 'bad') return { id: starter.id, lastCheckedIso: null, notes };
  return { id: starter.id, lastCheckedIso, notes };
}

function sanitizeLog(value: unknown): EvLog | null {
  if (!isRecord(value) || !isHouse(value.house) || !isCategory(value.category) || !isKind(value.kind)) return null;
  if (!categoryAllowedOnHouse(value.house, value.category)) return null;
  if (typeof value.id !== 'string' || !ID_RE.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  const checked = readDate(value.checkedIso);
  let checkpointId: string | null = null;
  if (typeof value.checkpointId === 'string' && value.checkpointId.trim()) {
    const starter = STARTER_BY_ID.get(value.checkpointId);
    if (starter && starter.house === value.house && starter.category === value.category) checkpointId = starter.id;
  }
  return {
    id: value.id,
    house: value.house,
    category: value.category,
    kind: value.kind,
    checkpointId,
    checkedIso: checked === 'bad' ? null : checked,
    notes: scrubEvText(value.notes, { house: value.house, max: NOTE_LIMIT }),
    vendor: scrubEvText(value.vendor, { house: value.house, max: VENDOR_LIMIT }),
  };
}

function compareLogs(a: EvLog, b: EvLog): number {
  const aIso = a.checkedIso ?? '';
  const bIso = b.checkedIso ?? '';
  if (aIso !== bIso) return aIso < bIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function sanitizeEvState(state: unknown): EvState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastCheckedIso: string | null; notes: string }>();
  for (const row of checkpointsIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const checkpoints = EV_CHECKPOINTS.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return { ...copyStarter(starter), lastCheckedIso: overlay.lastCheckedIso, notes: overlay.notes };
  });
  const seen = new Set<string>();
  const logs: EvLog[] = [];
  for (const row of logsIn) {
    const log = sanitizeLog(row);
    if (!log || seen.has(log.id)) continue;
    seen.add(log.id);
    logs.push(log);
  }
  logs.sort(compareLogs);
  return { checkpoints, logs: logs.slice(0, MAX_LOGS) };
}

function project(state: EvState, opts?: EvOptions): EvState {
  if (opts?.hideLindon !== true) return state;
  return {
    checkpoints: state.checkpoints.filter((row) => row.house !== 'lindon'),
    logs: state.logs.filter((row) => row.house !== 'lindon'),
  };
}

function fail(state: EvState, reason: EvRefusal, opts?: EvOptions): EvWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function scopedHouses(query?: EvQuery): EvHouseId[] {
  const visible = visibleEvHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function presentText(text: string, hide: boolean): string {
  if (!hide || !/lindon/i.test(text)) return text;
  const cleaned = tidy(text.replace(/\blindon(?:\s+house)?\b/gi, ' '));
  return /[A-Za-z0-9]/.test(cleaned) ? cleaned : '';
}

function decorate(row: EvCheckpoint, todayIso: string, hide: boolean): ListedEvCheckpoint {
  const timing = evTiming(row, todayIso);
  return {
    ...row,
    zone: presentText(row.zone, hide),
    label: presentText(row.label, hide),
    notes: presentText(row.notes, hide),
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    nextDueIso: timing.nextDueIso,
    houseLabel: presentText(HOUSE_LABEL[row.house], hide),
    categoryLabel: CATEGORY_LABEL[row.category],
  };
}

export function listEvCheckpoints(state: EvState | null | undefined, query?: EvQuery): ListedEvCheckpoint[] {
  const today = resolveEvToday(query?.todayIso);
  const hide = query?.hideLindon === true;
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return project(sanitizeEvState(state), query)
    .checkpoints.filter((row) => houses.has(row.house) && (!category || category === 'all' || row.category === category))
    .map((row) => decorate(row, today, hide));
}

export function listEvLogs(state: EvState | null | undefined, query?: EvQuery): ListedEvLog[] {
  const hide = query?.hideLindon === true;
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return project(sanitizeEvState(state), query)
    .logs.filter((row) => houses.has(row.house) && (!category || category === 'all' || row.category === category))
    .map((row) => {
      const starter = row.checkpointId ? STARTER_BY_ID.get(row.checkpointId) : undefined;
      const checkpointLabel = starter ? presentText(`${starter.zone}: ${starter.label}`, hide) : null;
      return {
        ...row,
        notes: presentText(row.notes, hide),
        vendor: presentText(row.vendor, hide),
        houseLabel: presentText(HOUSE_LABEL[row.house], hide),
        categoryLabel: CATEGORY_LABEL[row.category],
        kindLabel: KIND_LABEL[row.kind],
        checkpointLabel,
      };
    });
}

function countStatus(rows: readonly { status: EvStatus }[], status: EvStatus): number {
  return rows.filter((row) => row.status === status).length;
}

export function summarizeEv(state: EvState | null | undefined, query?: EvQuery): EvSummary {
  const checkpoints = listEvCheckpoints(state, query);
  const houses = scopedHouses(query).map((house) => {
    const rows = checkpoints.filter((row) => row.house === house);
    return {
      house,
      houseLabel: presentText(HOUSE_LABEL[house], query?.hideLindon === true),
      total: rows.length,
      current: countStatus(rows, 'current'),
      dueSoon: countStatus(rows, 'due_soon'),
      overdue: countStatus(rows, 'overdue'),
      unlogged: countStatus(rows, 'unlogged'),
    };
  });
  return {
    asOf: resolveEvToday(query?.todayIso),
    partnerView: query?.hideLindon === true,
    total: checkpoints.length,
    current: countStatus(checkpoints, 'current'),
    dueSoon: countStatus(checkpoints, 'due_soon'),
    overdue: countStatus(checkpoints, 'overdue'),
    unlogged: countStatus(checkpoints, 'unlogged'),
    houses,
  };
}

function checkpointById(state: EvState, id: string): EvCheckpoint | null {
  return state.checkpoints.find((row) => row.id === id) ?? null;
}

export function markEvChecked(state: EvState | null | undefined, id: string, opts?: EvOptions): EvWriteResult {
  const clean = sanitizeEvState(state);
  if (typeof id !== 'string' || !STARTER_BY_ID.has(id)) return fail(clean, 'not_found', opts);
  const house = STARTER_BY_ID.get(id)?.house;
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  const today = resolveEvToday(opts?.todayIso);
  const checkpoints = clean.checkpoints.map((row) => (row.id === id ? { ...row, lastCheckedIso: today } : row));
  const next = { checkpoints, logs: clean.logs };
  return { ok: true, state: project(next, opts), checkpoint: checkpointById(next, id), log: null };
}

export function updateEvCheckpoint(
  state: EvState | null | undefined,
  id: string,
  patch: EvCheckpointPatch,
  opts?: EvOptions,
): EvWriteResult {
  const clean = sanitizeEvState(state);
  if (typeof id !== 'string' || !STARTER_BY_ID.has(id)) return fail(clean, 'not_found', opts);
  const house = STARTER_BY_ID.get(id)?.house;
  if (!house) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  const existing = checkpointById(clean, id);
  if (!existing) return fail(clean, 'not_found', opts);
  let lastCheckedIso = existing.lastCheckedIso;
  if (patch.lastCheckedIso !== undefined) {
    const parsed = readDate(patch.lastCheckedIso);
    if (parsed === 'bad') return fail(clean, 'invalid', opts);
    lastCheckedIso = parsed;
  }
  const notes = patch.notes === undefined ? existing.notes : scrubEvText(patch.notes, { house, max: NOTE_LIMIT });
  const checkpoints = clean.checkpoints.map((row) => (row.id === id ? { ...row, lastCheckedIso, notes } : row));
  const next = { checkpoints, logs: clean.logs };
  return { ok: true, state: project(next, opts), checkpoint: checkpointById(next, id), log: null };
}

function allocateLogId(logs: readonly EvLog[], house: EvHouseId): string {
  const used = new Set(logs.map((row) => row.id));
  let n = 1;
  let id = `${house}:log-${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${house}:log-${n}`;
  }
  return id;
}

export function addEvLog(state: EvState | null | undefined, draft: EvLogDraft, opts?: EvOptions): EvWriteResult {
  const clean = sanitizeEvState(state);
  if (!draft || typeof draft !== 'object') return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isHouse(draft.house) || !isCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!categoryAllowedOnHouse(draft.house, draft.category)) return fail(clean, 'category', opts);
  const kind = draft.kind == null || draft.kind === '' ? 'inspection' : draft.kind;
  if (!isKind(kind)) return fail(clean, 'invalid', opts);
  let checkedIso: string | null;
  if (draft.checkedIso == null || (typeof draft.checkedIso === 'string' && draft.checkedIso.trim() === '')) {
    checkedIso = resolveEvToday(opts?.todayIso);
  } else if (typeof draft.checkedIso !== 'string' || !isEvIso(draft.checkedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    checkedIso = draft.checkedIso.trim();
  }
  let checkpointId: string | null = null;
  if (typeof draft.checkpointId === 'string' && draft.checkpointId.trim()) {
    const starter = STARTER_BY_ID.get(draft.checkpointId.trim());
    if (!starter) return fail(clean, 'not_found', opts);
    if (opts?.hideLindon === true && starter.house === 'lindon') return fail(clean, 'hidden', opts);
    if (starter.house !== draft.house || starter.category !== draft.category) return fail(clean, 'category', opts);
    checkpointId = starter.id;
  }
  const log: EvLog = {
    id: allocateLogId(clean.logs, draft.house),
    house: draft.house,
    category: draft.category,
    kind,
    checkpointId,
    checkedIso,
    notes: scrubEvText(draft.notes, { house: draft.house, max: NOTE_LIMIT }),
    vendor: scrubEvText(draft.vendor, { house: draft.house, max: VENDOR_LIMIT }),
  };
  let checkpoints = clean.checkpoints;
  if (checkpointId && draft.updateCheckpoint !== false) {
    checkpoints = checkpoints.map((row) => (row.id === checkpointId ? { ...row, lastCheckedIso: checkedIso } : row));
  }
  const logs = [...clean.logs, log].sort(compareLogs);
  const next = { checkpoints, logs };
  return {
    ok: true,
    state: project(next, opts),
    checkpoint: checkpointId ? checkpointById(next, checkpointId) : null,
    log,
  };
}

export function deleteEvLog(state: EvState | null | undefined, id: string, opts?: EvOptions): EvWriteResult {
  const clean = sanitizeEvState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && (id.startsWith('lindon:') || clean.logs.some((row) => row.id === id && row.house === 'lindon'))) {
    return fail(clean, 'hidden', opts);
  }
  const existing = clean.logs.find((row) => row.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const next = { checkpoints: clean.checkpoints, logs: clean.logs.filter((row) => row.id !== id) };
  return { ok: true, state: project(next, opts), checkpoint: null, log: existing };
}

export function resetVisibleEv(state: EvState | null | undefined, opts?: EvOptions): EvState {
  const houses = new Set(visibleEvHouses(opts?.hideLindon === true));
  const clean = sanitizeEvState(state);
  const checkpoints = clean.checkpoints.map((row) => {
    if (!houses.has(row.house)) return row;
    const starter = STARTER_BY_ID.get(row.id);
    return starter ? copyStarter(starter) : row;
  });
  const logs = clean.logs.filter((row) => !houses.has(row.house));
  return project({ checkpoints, logs }, opts);
}

function joinHouseNames(houses: readonly EvHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

function omitHiddenHouseName(text: string, hide: boolean): string {
  if (!hide || !/lindon/i.test(text)) return text;
  return text.replace(/\blindon(?:\s+house)?\b/gi, '');
}

/** Plain-text readiness brief. Honors hideLindon. */
export function formatEvBriefText(state: EvState | null | undefined, query?: EvQuery): string {
  const hide = query?.hideLindon === true;
  const summary = summarizeEv(state, query);
  const checkpoints = listEvCheckpoints(state, query);
  const logs = listEvLogs(state, query);
  const houses = scopedHouses(query);
  const lines = [
    EV_BRIEF_TITLE,
    `As of ${summary.asOf}`,
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Current: ${summary.current}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Unlogged: ${summary.unlogged}`,
    '',
  ];
  if (query?.category && query.category !== 'all' && isCategory(query.category)) {
    lines.splice(3, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
  for (const house of houses) {
    lines.push(presentText(HOUSE_LABEL[house], hide));
    lines.push(`  ${presentText(HOUSE_AREA[house], hide)}`);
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
      lines.push(`    Last checked: ${row.lastCheckedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${row.nextDueIso ?? 'not scheduled'}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Inspection and service log');
  if (logs.length === 0) {
    lines.push('  No inspection logs recorded.');
  } else {
    for (const log of logs) {
      lines.push(`  ${log.houseLabel} · ${log.categoryLabel} · ${log.kindLabel} · ${log.checkedIso ?? 'date not recorded'}`);
      if (log.checkpointLabel) lines.push(`    Checkpoint: ${log.checkpointLabel}`);
      if (log.notes) lines.push(`    Note: ${log.notes}`);
      if (log.vendor) lines.push(`    Vendor: ${log.vendor}`);
    }
  }
  lines.push('');
  lines.push('Dates stay blank until an owner records a real check. Leave door codes, garage keypad PINs, Wi-Fi passwords, phone numbers, and prices off this sheet.');
  return omitHiddenHouseName(lines.join('\n'), hide);
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeEvCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportEvCsv(state: EvState | null | undefined, query?: EvQuery): string {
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
    'days_since',
    'days_remaining',
    'last_checked',
    'next_due',
    'notes',
    'kind',
    'vendor',
  ];
  const lines = [header.join(',')];
  for (const row of listEvCheckpoints(state, query)) {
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
      row.daysSince == null ? '' : String(row.daysSince),
      row.daysRemaining == null ? '' : String(row.daysRemaining),
      row.lastCheckedIso ?? '',
      row.nextDueIso ?? '',
      row.notes,
      '',
      '',
    ];
    lines.push(cells.map((cell) => escapeEvCsvCell(cell)).join(','));
  }
  for (const log of listEvLogs(state, query)) {
    const cells = [
      'log',
      log.id,
      log.house,
      log.houseLabel,
      log.category,
      log.categoryLabel,
      'Inspection log',
      log.checkpointLabel ?? '',
      '',
      'logged',
      '',
      '',
      log.checkedIso ?? '',
      '',
      log.notes,
      log.kind,
      log.vendor,
    ];
    lines.push(cells.map((cell) => escapeEvCsvCell(cell)).join(','));
  }
  return omitHiddenHouseName(`${lines.join('\n')}\n`, query?.hideLindon === true);
}

export function exportEvJson(state: EvState | null | undefined, query?: EvQuery): string {
  const summary = summarizeEv(state, query);
  const checkpoints = listEvCheckpoints(state, query).map((row) => ({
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
    daysSince: row.daysSince,
    daysRemaining: row.daysRemaining,
    lastCheckedIso: row.lastCheckedIso,
    nextDueIso: row.nextDueIso,
    notes: row.notes,
  }));
  const logs = listEvLogs(state, query).map((log) => ({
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
    checkedIso: log.checkedIso,
    notes: log.notes,
    vendor: log.vendor,
  }));
  const body = JSON.stringify(
    {
      version: EV_PARKING_VERSION,
      title: EV_BRIEF_TITLE,
      asOf: summary.asOf,
      partnerView: summary.partnerView,
      summary,
      checkpoints,
      logs,
    },
    null,
    2,
  );
  return omitHiddenHouseName(`${body}\n`, query?.hideLindon === true);
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: EvStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(EV_PARKING_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== EV_PARKING_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.logs)) return null;
    return { checkpoints: parsed.checkpoints, logs: parsed.logs };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[], house: EvHouseId): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== house) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadEvParking(store: EvStore, opts?: EvOptions): EvState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterEvState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterEvState(opts);
  return project(sanitizeEvState({ checkpoints: stored.checkpoints, logs: stored.logs }), opts);
}

/**
 * Partner saves write the visible houses, then put the previous residential
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveEvParking(store: EvStore, state: EvState | null | undefined, opts?: EvOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeEvState(state);
  if (!hide) {
    try {
      store.setItem(
        EV_PARKING_STORAGE_KEY,
        JSON.stringify({ version: EV_PARKING_VERSION, checkpoints: clean.checkpoints, logs: clean.logs }),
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
    keptCheckpoints = rawHouseRows(stored.checkpoints, 'lindon');
    keptLogs = rawHouseRows(stored.logs, 'lindon');
  }
  const visible = project(clean, { hideLindon: true });
  const checkpointIds = new Set(keptCheckpoints.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const checkpoints = [...visible.checkpoints.filter((row) => !checkpointIds.has(row.id)), ...keptCheckpoints];
  const logs = [...visible.logs.filter((row) => !logIds.has(row.id)), ...keptLogs];
  try {
    store.setItem(EV_PARKING_STORAGE_KEY, JSON.stringify({ version: EV_PARKING_VERSION, checkpoints, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: EvHouseId): string {
  return EV_CHECKPOINTS.filter((row) => row.house === house)
    .map((row) => `${row.zone}\n${row.label}`)
    .join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  for (const row of EV_CHECKPOINTS) {
    if (seen.has(row.id)) throw new Error(`ev duplicate ${row.id}`);
    seen.add(row.id);
    if (!row.id.startsWith(`${row.house}:${row.category}:`)) throw new Error(`ev id ${row.id}`);
    if (row.lastCheckedIso !== null || row.notes !== '') throw new Error(`ev blank ${row.id}`);
    if (row.cadenceDays <= EV_DUE_SOON_DAYS) throw new Error(`ev cadence ${row.id}`);
    if (!categoryAllowedOnHouse(row.house, row.category)) throw new Error(`ev category ${row.id}`);
    if (scrubEvText(row.label, { house: row.house, max: NOTE_LIMIT }) !== row.label) throw new Error(`ev scrub ${row.id}`);
    if (scrubEvText(row.zone, { house: row.house, max: NOTE_LIMIT }) !== row.zone) throw new Error(`ev zone scrub ${row.id}`);
    const blob = `${row.zone} ${row.label}`;
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(blob)) throw new Error(`ev secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(row.label)) throw new Error(`ev date ${row.id}`);
    if (/\b\d+\s*(?:v|volt|volts|amp|amps)\b/i.test(blob)) throw new Error(`ev electrical guess ${row.id}`);
    if (/\b(?:serial|sku)\b/i.test(blob)) throw new Error(`ev serial ${row.id}`);
    if (/lindon/i.test(blob)) throw new Error(`ev house word on checkpoint ${row.id}`);
  }
  const chargers = EV_CHECKPOINTS.filter((row) => row.house === 'river' && row.category === 'ev_charger');
  if (chargers.length !== 3) throw new Error('river chargers');
  if (EV_CHECKPOINTS.some((row) => row.house !== 'river' && row.category === 'ev_charger')) throw new Error('charger house');
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/EV charger 1/.test(river) || !/EV charger 2/.test(river) || !/EV charger 3/.test(river)) throw new Error('river bays');
  if (!/connector pins/i.test(river) || !/cord jacket/i.test(river) || !/holster stow/i.test(river)) throw new Error('river cord');
  if (!/GFCI readiness/i.test(river) || !/cold-weather cord stowage/i.test(river)) throw new Error('river readiness');
  if (!/heated game garage/i.test(river) || !/overhead door track/i.test(river)) throw new Error('river track');
  if (!/springs and cables/i.test(river) || !/photo-eye auto-reverse/i.test(river)) throw new Error('river door');
  if (!/bottom weather-seal/i.test(river)) throw new Error('river seal');
  if (!/canyon driveway/i.test(river) || !/guest pull-in clearance/i.test(river)) throw new Error('river pad');
  if (!/winter traction/i.test(river) || !/grade signage/i.test(river)) throw new Error('river grade');
  if (/fenced yard|pool table|pool-table|arcade/i.test(river)) throw new Error('river amenity leak');
  if (!/main driveway/i.test(ranch) || !/foothill multi-vehicle parking/i.test(ranch)) throw new Error('ranch pad');
  if (!/motion-lighting/i.test(ranch) || !/detached casita/i.test(ranch) || !/parking-walkway lighting/i.test(ranch)) {
    throw new Error('ranch lighting');
  }
  if (!/photo-eye safety test/i.test(ranch) || !/track and roller lubrication/i.test(ranch)) throw new Error('ranch door');
  if (!/bottom weather-seal/i.test(ranch)) throw new Error('ranch seal');
  if (/sauna|septic|ev charger|riverfront|\briver\b/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/street-side parking/i.test(lindon) || !/covered porch arrival lighting/i.test(lindon)) throw new Error('lindon pad');
  if (!/photo-eye safety test/i.test(lindon) || !/weather-seal/i.test(lindon) || !/door hardware/i.test(lindon)) {
    throw new Error('lindon door');
  }
  if (/hot tub|sauna|septic|ev charger|game room/i.test(lindon)) throw new Error('lindon amenity leak');
  if (starterEvState().logs.length !== 0) throw new Error('ev log not empty');
  if (/lindon/i.test(evDeskLead(true))) throw new Error('partner lead');
  if (!/Lindon House/.test(evDeskLead(false))) throw new Error('owner lead');
  const partnerBrief = formatEvBriefText(starterEvState(), { hideLindon: true, todayIso: '2026-12-12' });
  if (/lindon/i.test(partnerBrief)) throw new Error('partner brief');
}

assertCatalog();
