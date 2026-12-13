/**
 * Owner HVAC, air-filter, fireplace, and chimney ledger for the three houses.
 *
 * River is the Provo Canyon lodge: Main Lodge filter, Recreation Wing filter,
 * heated game garage heater readiness, canyon freeze-protection airflow,
 * spring AC condenser and condensate service, and a fireplace hearth inspection.
 * It has no fenced yard, pool table, or arcade.
 * Ranch is the foothill house: Main House filter, detached casita mini-split,
 * a brick fireplace chimney sweep, spring AC coil service, and a fall furnace
 * start-up. It has no barrel sauna, septic, EV charger, or riverfront.
 * Lindon is Brandon's house: main filter, a stone fireplace chimney sweep,
 * spring AC coil and condensate service, and a fall furnace tune-up. It has
 * no hot tub, sauna, soak, septic, EV charger, or game room.
 *
 * Filter size and MERV start blank. The service log starts empty. A partner
 * session passes `hideLindon` and cannot see or change Lindon rows. Saves
 * under that flag put the previous Lindon checkpoints and log entries back
 * unchanged under `uml-hvac-fireplace-v1`.
 */

export const HVAC_STORAGE_KEY = 'uml-hvac-fireplace-v1';
export const HVAC_VERSION = 1;
export const HVAC_DUE_SOON_DAYS = 30;
export const NOTE_LIMIT = 400;
export const TECH_LIMIT = 80;
export const FILTER_LIMIT = 40;
export const MERV_LIMIT = 24;

export const HVAC_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type HvacHouseId = (typeof HVAC_HOUSES)[number];

export const HVAC_CATEGORIES = [
  'air_filter',
  'furnace_heat',
  'ac_cooling',
  'fireplace_chimney',
  'garage_casita_zone',
] as const;
export type HvacCategory = (typeof HVAC_CATEGORIES)[number];

export const HVAC_STATUSES = ['unlogged', 'overdue', 'due_soon', 'current'] as const;
export type HvacStatus = (typeof HVAC_STATUSES)[number];

export const HVAC_FOCUSES = ['winter_heat', 'spring_ac', 'summer_filter', 'fall_hearth'] as const;
export type HvacFocus = (typeof HVAC_FOCUSES)[number];

export const HOUSE_LABEL: Record<HvacHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<HvacHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_CONTEXT: Record<HvacHouseId, string> = {
  river: 'Provo Canyon. Main Lodge, Recreation Wing, heated game garage, and fireplace hearth.',
  ranch: 'Foothill house. Main House, detached casita, and brick fireplace.',
  lindon: 'Residential house. Main HVAC and stone fireplace.',
};

export const CATEGORY_LABEL: Record<HvacCategory, string> = {
  air_filter: 'Air filter',
  furnace_heat: 'Furnace and heat',
  ac_cooling: 'AC and cooling',
  fireplace_chimney: 'Fireplace and chimney',
  garage_casita_zone: 'Garage / casita zone',
};

export const STATUS_LABEL: Record<HvacStatus, string> = {
  unlogged: 'Unlogged',
  overdue: 'Overdue',
  due_soon: 'Due soon',
  current: 'Current',
};

export const FOCUS_LABEL: Record<HvacFocus, string> = {
  winter_heat: 'Winter heat',
  spring_ac: 'Spring AC',
  summer_filter: 'Summer filter',
  fall_hearth: 'Fall hearth',
};

export const FOCUS_BLURB: Record<HvacFocus, string> = {
  winter_heat: 'Heating start-up and freeze-protection checks are the seasonal focus.',
  spring_ac: 'Cooling start-up, coils, and condensate lines are the seasonal focus.',
  summer_filter: 'Air-filter swaps are the seasonal focus. Sizes and MERV ratings stay blank until an owner records them.',
  fall_hearth: 'Fireplace, chimney, and hearth inspections are the seasonal focus.',
};

export type HvacCheckpoint = {
  id: string;
  house: HvacHouseId;
  category: HvacCategory;
  area: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real service date. */
  lastServicedIso: string | null;
  /** Blank until an owner records the size printed on the filter. */
  filterSize: string;
  /** Blank until an owner records the MERV rating. */
  mervRating: string;
  notes: string;
};

export type HvacServiceEntry = {
  id: string;
  checkpointId: string;
  house: HvacHouseId;
  category: HvacCategory;
  label: string;
  servicedIso: string;
  technician: string;
  costUsd: number | null;
  filterSize: string;
  mervRating: string;
  notes: string;
};

export type HvacState = {
  checkpoints: HvacCheckpoint[];
  entries: HvacServiceEntry[];
};

export type HvacOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type HvacQuery = HvacOptions & {
  house?: HvacHouseId | 'all';
  category?: HvacCategory | 'all';
};

export type HvacLogDraft = {
  checkpointId: string;
  servicedIso?: string | null;
  technician?: string | null;
  costUsd?: number | string | null;
  filterSize?: string | null;
  mervRating?: string | null;
  notes?: string | null;
};

export type HvacCheckpointPatch = {
  filterSize?: string | null;
  mervRating?: string | null;
  notes?: string | null;
};

export type HvacRefusal = 'hidden' | 'invalid' | 'not_found';

export type HvacWriteResult =
  | { ok: true; state: HvacState; checkpoint: HvacCheckpoint | null; entry: HvacServiceEntry | null }
  | { ok: false; reason: HvacRefusal; state: HvacState };

export type HvacTiming = {
  status: HvacStatus;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
};

export type ListedHvacCheckpoint = HvacCheckpoint & {
  status: HvacStatus;
  statusLabel: string;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
  houseLabel: string;
  categoryLabel: string;
};

export type ListedHvacEntry = HvacServiceEntry & {
  houseLabel: string;
  categoryLabel: string;
};

export type HvacSummary = {
  asOf: string;
  focus: HvacFocus;
  partnerView: boolean;
  total: number;
  current: number;
  dueSoon: number;
  overdue: number;
  unlogged: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type HvacStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<HvacHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<HvacCategory, number> = {
  air_filter: 0,
  furnace_heat: 1,
  ac_cooling: 2,
  fireplace_chimney: 3,
  garage_casita_zone: 4,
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
  /\briver\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bsoaking\b/gi,
  /\bsoaks?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bgame\s+rooms?\b/gi,
];

const AMENITY: Record<HvacHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function checkpoint(
  id: string,
  house: HvacHouseId,
  category: HvacCategory,
  area: string,
  cadenceDays: number,
  label: string,
): HvacCheckpoint {
  const row: HvacCheckpoint = {
    id,
    house,
    category,
    area,
    label,
    cadenceDays,
    lastServicedIso: null,
    filterSize: '',
    mervRating: '',
    notes: '',
  };
  return Object.freeze(row);
}

export const HVAC_CHECKPOINTS: readonly HvacCheckpoint[] = Object.freeze([
  checkpoint(
    'river:air_filter:main-lodge',
    'river',
    'air_filter',
    'Main Lodge',
    90,
    'Main Lodge HVAC air filter inspection and swap',
  ),
  checkpoint(
    'river:air_filter:rec-wing',
    'river',
    'air_filter',
    'Recreation Wing',
    90,
    'Recreation Wing secondary zone air filter inspection and swap',
  ),
  checkpoint(
    'river:furnace_heat:freeze-airflow',
    'river',
    'furnace_heat',
    'Canyon airflow',
    365,
    'Canyon freeze-protection airflow check',
  ),
  checkpoint(
    'river:ac_cooling:condenser',
    'river',
    'ac_cooling',
    'AC condenser',
    365,
    'Spring AC condenser and condensate line service',
  ),
  checkpoint(
    'river:fireplace_chimney:hearth',
    'river',
    'fireplace_chimney',
    'Fireplace and hearth',
    365,
    'Fireplace and hearth seasonal inspection',
  ),
  checkpoint(
    'river:garage_casita_zone:heated-game-garage',
    'river',
    'garage_casita_zone',
    'Heated game garage',
    365,
    'Heated game garage heater pre-winter readiness',
  ),
  checkpoint(
    'ranch:air_filter:main-house',
    'ranch',
    'air_filter',
    'Main House',
    90,
    'Main House HVAC air filter inspection and swap',
  ),
  checkpoint(
    'ranch:furnace_heat:startup',
    'ranch',
    'furnace_heat',
    'Furnace',
    365,
    'Fall furnace start-up test',
  ),
  checkpoint(
    'ranch:ac_cooling:coil',
    'ranch',
    'ac_cooling',
    'AC coil',
    365,
    'Spring AC coil service',
  ),
  checkpoint(
    'ranch:fireplace_chimney:brick',
    'ranch',
    'fireplace_chimney',
    'Brick fireplace',
    365,
    'Brick fireplace annual chimney sweep, flue, damper, and firebox safety inspection',
  ),
  checkpoint(
    'ranch:garage_casita_zone:detached-casita',
    'ranch',
    'garage_casita_zone',
    'Detached casita',
    365,
    'Detached casita HVAC mini-split filter and condensate check',
  ),
  checkpoint('lindon:air_filter:main', 'lindon', 'air_filter', 'Main HVAC', 90, 'Main HVAC filter swap'),
  checkpoint('lindon:furnace_heat:tuneup', 'lindon', 'furnace_heat', 'Furnace', 365, 'Fall furnace tune-up'),
  checkpoint(
    'lindon:ac_cooling:coil',
    'lindon',
    'ac_cooling',
    'AC coil',
    365,
    'Spring AC coil and condensate check',
  ),
  checkpoint(
    'lindon:fireplace_chimney:stone',
    'lindon',
    'fireplace_chimney',
    'Stone fireplace',
    365,
    'Stone fireplace annual chimney sweep, damper, and hearth clearance inspection',
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, HvacCheckpoint> = new Map(HVAC_CHECKPOINTS.map((row) => [row.id, row]));

function isHouse(value: unknown): value is HvacHouseId {
  return typeof value === 'string' && (HVAC_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is HvacCategory {
  return typeof value === 'string' && (HVAC_CATEGORIES as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isHvacIso(value: string): boolean {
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

export function resolveHvacToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isHvacIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Dec–Feb winter heat, Mar–May spring AC, Jun–Aug summer filters, Sep–Nov fall hearth. */
export function seasonalHvacFocus(todayIso?: string): HvacFocus {
  const month = Number(resolveHvacToday(todayIso).slice(5, 7));
  if (month === 12 || month <= 2) return 'winter_heat';
  if (month <= 5) return 'spring_ac';
  if (month <= 8) return 'summer_filter';
  return 'fall_hearth';
}

/** UTC calendar add. Returns null when the start date is not a real ISO day. */
export function addIsoDays(iso: string, days: number): string | null {
  if (!isHvacIso(iso) || !Number.isInteger(days)) return null;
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

function hideFrom(opts?: { hideLindon?: boolean } | boolean): boolean {
  if (typeof opts === 'boolean') return opts;
  return opts?.hideLindon === true;
}

export function visibleHvacHouses(hideLindonOrOpts: boolean | HvacOptions = false): HvacHouseId[] {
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

type ScrubOpts = { house?: HvacHouseId; max?: number };

function readScrubOpts(houseOrOpts?: HvacHouseId | ScrubOpts): ScrubOpts {
  if (typeof houseOrOpts === 'string' && isHouse(houseOrOpts)) return { house: houseOrOpts };
  if (houseOrOpts && typeof houseOrOpts === 'object') return houseOrOpts;
  return {};
}

/** Strip phones, emails, dollar amounts, door codes, lockbox PINs, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubHvacText(raw: unknown, houseOrOpts?: HvacHouseId | ScrubOpts): string {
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

export function hvacTiming(
  row: { lastServicedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): HvacTiming {
  const last = typeof row?.lastServicedIso === 'string' ? row.lastServicedIso.trim() : '';
  const cadence = row?.cadenceDays;
  if (!last || !isHvacIso(last) || typeof cadence !== 'number' || !Number.isInteger(cadence) || cadence < 1) {
    return { status: 'unlogged', daysSince: null, daysRemaining: null, nextDueIso: null };
  }
  const today = resolveHvacToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  const due = nextDueIso(last, cadence);
  if (daysSince > cadence) return { status: 'overdue', daysSince, daysRemaining, nextDueIso: due };
  if (daysRemaining <= HVAC_DUE_SOON_DAYS) return { status: 'due_soon', daysSince, daysRemaining, nextDueIso: due };
  return { status: 'current', daysSince, daysRemaining, nextDueIso: due };
}

/** Unlogged with no date, current inside the cadence, due soon within 30 days of the due date, overdue after that date. */
export function evaluateHvacCheckpoint(
  row: { lastServicedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): HvacStatus {
  return hvacTiming(row, todayIso).status;
}

function copyStarter(row: HvacCheckpoint): HvacCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    area: row.area,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastServicedIso: null,
    filterSize: '',
    mervRating: '',
    notes: '',
  };
}

export function starterHvacState(opts?: HvacOptions): HvacState {
  const hide = opts?.hideLindon === true;
  return {
    checkpoints: HVAC_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    entries: [],
  };
}

export function hvacDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Preventive-care ledger for HVAC equipment, air-filter swaps, and fireplace and chimney inspections at the Provo Canyon River House and Utah Mountain Ranch. Filter sizes and MERV ratings stay blank until an owner records them. Service history starts empty.';
  }
  return 'Preventive-care ledger for HVAC equipment, air-filter swaps, and fireplace and chimney inspections at the Provo Canyon River House, Utah Mountain Ranch, and Lindon House. Filter sizes and MERV ratings stay blank until an owner records them. Service history starts empty.';
}

export function hvacRefusalMessage(reason: HvacRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'not_found') return 'That checkpoint is not on this desk.';
  return 'Check the service date, the cost, and the note.';
}

function readDate(value: unknown): string | null | 'bad' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isHvacIso(trimmed)) return 'bad';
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

function overlayFrom(row: unknown): {
  id: string;
  lastServicedIso: string | null;
  filterSize: string;
  mervRating: string;
  notes: string;
} | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  const lastServicedIso = readDate(row.lastServicedIso);
  const filterSize = scrubHvacText(row.filterSize, { house: starter.house, max: FILTER_LIMIT });
  const mervRating = scrubHvacText(row.mervRating, { house: starter.house, max: MERV_LIMIT });
  const notes = scrubHvacText(row.notes, { house: starter.house, max: NOTE_LIMIT });
  return {
    id: starter.id,
    lastServicedIso: lastServicedIso === 'bad' ? null : lastServicedIso,
    filterSize,
    mervRating,
    notes,
  };
}

function sanitizeEntry(value: unknown): HvacServiceEntry | null {
  if (!isRecord(value) || !isHouse(value.house)) return null;
  if (typeof value.id !== 'string' || !ENTRY_ID.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  if (typeof value.checkpointId !== 'string') return null;
  const starter = STARTER_BY_ID.get(value.checkpointId);
  if (!starter || starter.house !== value.house) return null;
  const serviced = readDate(value.servicedIso);
  if (serviced == null || serviced === 'bad') return null;
  const cost = readCost(value.costUsd);
  return {
    id: value.id,
    checkpointId: starter.id,
    house: starter.house,
    category: starter.category,
    label: starter.label,
    servicedIso: serviced,
    technician: scrubHvacText(value.technician, { house: starter.house, max: TECH_LIMIT }),
    costUsd: cost === 'bad' ? null : cost,
    filterSize: scrubHvacText(value.filterSize, { house: starter.house, max: FILTER_LIMIT }),
    mervRating: scrubHvacText(value.mervRating, { house: starter.house, max: MERV_LIMIT }),
    notes: scrubHvacText(value.notes, { house: starter.house, max: NOTE_LIMIT }),
  };
}

function compareEntries(a: HvacServiceEntry, b: HvacServiceEntry): number {
  if (a.servicedIso !== b.servicedIso) return a.servicedIso < b.servicedIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

export function sanitizeHvacState(state: unknown): HvacState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const entriesIn = isRecord(state) && Array.isArray(state.entries) ? state.entries : [];
  const overlays = new Map<
    string,
    { lastServicedIso: string | null; filterSize: string; mervRating: string; notes: string }
  >();
  for (const row of checkpointsIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const checkpoints = HVAC_CHECKPOINTS.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return {
      ...copyStarter(starter),
      lastServicedIso: overlay.lastServicedIso,
      filterSize: overlay.filterSize,
      mervRating: overlay.mervRating,
      notes: overlay.notes,
    };
  });
  const seen = new Set<string>();
  const entries: HvacServiceEntry[] = [];
  for (const row of entriesIn) {
    const entry = sanitizeEntry(row);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    entries.push(entry);
  }
  entries.sort(compareEntries);
  return { checkpoints, entries };
}

function project(state: HvacState, opts?: HvacOptions): HvacState {
  if (opts?.hideLindon !== true) return state;
  return {
    checkpoints: state.checkpoints.filter((row) => row.house !== 'lindon'),
    entries: state.entries.filter((entry) => entry.house !== 'lindon'),
  };
}

function fail(state: HvacState, reason: HvacRefusal, opts?: HvacOptions): HvacWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function scopedHouses(query?: HvacQuery): HvacHouseId[] {
  const visible = visibleHvacHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(row: HvacCheckpoint, todayIso: string): ListedHvacCheckpoint {
  const timing = hvacTiming(row, todayIso);
  return {
    ...row,
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    nextDueIso: timing.nextDueIso,
    houseLabel: HOUSE_LABEL[row.house],
    categoryLabel: CATEGORY_LABEL[row.category],
  };
}

function compareCheckpoints(a: HvacCheckpoint, b: HvacCheckpoint): number {
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
  if (categoryDelta !== 0) return categoryDelta;
  return a.id.localeCompare(b.id);
}

export function listHvacCheckpoints(state: HvacState | null | undefined, query?: HvacQuery): ListedHvacCheckpoint[] {
  const today = resolveHvacToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return project(sanitizeHvacState(state), query)
    .checkpoints.filter((row) => houses.has(row.house) && (!category || category === 'all' || row.category === category))
    .sort(compareCheckpoints)
    .map((row) => decorate(row, today));
}

export function listHvacEntries(state: HvacState | null | undefined, query?: HvacQuery): ListedHvacEntry[] {
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return project(sanitizeHvacState(state), query)
    .entries.filter((entry) => houses.has(entry.house) && (!category || category === 'all' || entry.category === category))
    .map((entry) => ({
      ...entry,
      houseLabel: HOUSE_LABEL[entry.house],
      categoryLabel: CATEGORY_LABEL[entry.category],
    }));
}

export function summarizeHvac(state: HvacState | null | undefined, query?: HvacQuery): HvacSummary {
  const rows = listHvacCheckpoints(state, query);
  return {
    asOf: resolveHvacToday(query?.todayIso),
    focus: seasonalHvacFocus(query?.todayIso),
    partnerView: query?.hideLindon === true,
    total: rows.length,
    current: rows.filter((row) => row.status === 'current').length,
    dueSoon: rows.filter((row) => row.status === 'due_soon').length,
    overdue: rows.filter((row) => row.status === 'overdue').length,
    unlogged: rows.filter((row) => row.status === 'unlogged').length,
  };
}

function checkpointById(state: HvacState, id: string): HvacCheckpoint | null {
  return state.checkpoints.find((row) => row.id === id) ?? null;
}

export function updateHvacCheckpoint(
  state: HvacState | null | undefined,
  id: string,
  patch: HvacCheckpointPatch,
  opts?: HvacOptions,
): HvacWriteResult {
  const clean = sanitizeHvacState(state);
  if (typeof id !== 'string' || !STARTER_BY_ID.has(id)) return fail(clean, 'not_found', opts);
  const house = STARTER_BY_ID.get(id)?.house;
  if (!house) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  const existing = checkpointById(clean, id);
  if (!existing) return fail(clean, 'not_found', opts);
  const filterSize =
    patch.filterSize === undefined || patch.filterSize == null
      ? existing.filterSize
      : scrubHvacText(patch.filterSize, { house, max: FILTER_LIMIT });
  const mervRating =
    patch.mervRating === undefined || patch.mervRating == null
      ? existing.mervRating
      : scrubHvacText(patch.mervRating, { house, max: MERV_LIMIT });
  const notes =
    patch.notes === undefined || patch.notes == null
      ? existing.notes
      : scrubHvacText(patch.notes, { house, max: NOTE_LIMIT });
  const checkpoints = clean.checkpoints.map((row) => (row.id === id ? { ...row, filterSize, mervRating, notes } : row));
  const next = { checkpoints, entries: clean.entries };
  return { ok: true, state: project(next, opts), checkpoint: checkpointById(next, id), entry: null };
}

function allocateEntryId(entries: readonly HvacServiceEntry[], house: HvacHouseId): string {
  const used = new Set(entries.map((entry) => entry.id));
  let n = 1;
  let id = `${house}:entry-${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${house}:entry-${n}`;
  }
  return id;
}

export function logHvacService(
  state: HvacState | null | undefined,
  draft: HvacLogDraft,
  opts?: HvacOptions,
): HvacWriteResult {
  const clean = sanitizeHvacState(state);
  if (typeof draft?.checkpointId !== 'string' || !STARTER_BY_ID.has(draft.checkpointId)) {
    return fail(clean, 'not_found', opts);
  }
  const starter = STARTER_BY_ID.get(draft.checkpointId);
  if (!starter) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && starter.house === 'lindon') return fail(clean, 'hidden', opts);
  const existing = checkpointById(clean, starter.id);
  if (!existing) return fail(clean, 'not_found', opts);
  let servicedIso: string;
  if (draft.servicedIso == null || (typeof draft.servicedIso === 'string' && draft.servicedIso.trim() === '')) {
    servicedIso = resolveHvacToday(opts?.todayIso);
  } else if (typeof draft.servicedIso !== 'string' || !isHvacIso(draft.servicedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    servicedIso = draft.servicedIso.trim();
  }
  const cost = readCost(draft.costUsd);
  if (cost === 'bad') return fail(clean, 'invalid', opts);
  const filterSize =
    draft.filterSize == null
      ? existing.filterSize
      : scrubHvacText(draft.filterSize, { house: starter.house, max: FILTER_LIMIT });
  const mervRating =
    draft.mervRating == null
      ? existing.mervRating
      : scrubHvacText(draft.mervRating, { house: starter.house, max: MERV_LIMIT });
  const notes = scrubHvacText(draft.notes, { house: starter.house, max: NOTE_LIMIT });
  const technician = scrubHvacText(draft.technician, { house: starter.house, max: TECH_LIMIT });
  const entry: HvacServiceEntry = {
    id: allocateEntryId(clean.entries, starter.house),
    checkpointId: starter.id,
    house: starter.house,
    category: starter.category,
    label: starter.label,
    servicedIso,
    technician,
    costUsd: cost,
    filterSize,
    mervRating,
    notes,
  };
  const checkpoints = clean.checkpoints.map((row) =>
    row.id === starter.id ? { ...row, lastServicedIso: servicedIso, filterSize, mervRating, notes } : row,
  );
  const entries = [...clean.entries, entry].sort(compareEntries);
  const next = { checkpoints, entries };
  return { ok: true, state: project(next, opts), checkpoint: checkpointById(next, starter.id), entry };
}

export function deleteHvacEntry(
  state: HvacState | null | undefined,
  id: string,
  opts?: HvacOptions,
): HvacWriteResult {
  const clean = sanitizeHvacState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && id.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  const existing = clean.entries.find((entry) => entry.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const next = { checkpoints: clean.checkpoints, entries: clean.entries.filter((entry) => entry.id !== id) };
  return { ok: true, state: project(next, opts), checkpoint: null, entry: existing };
}

export function resetVisibleHvac(state: HvacState | null | undefined, opts?: HvacOptions): HvacState {
  const houses = new Set(visibleHvacHouses(opts?.hideLindon === true));
  const clean = sanitizeHvacState(state);
  const checkpoints = clean.checkpoints.map((row) => {
    if (!houses.has(row.house)) return row;
    const starter = STARTER_BY_ID.get(row.id);
    return starter ? copyStarter(starter) : row;
  });
  const entries = clean.entries.filter((entry) => !houses.has(entry.house));
  return project({ checkpoints, entries }, opts);
}

function joinHouseNames(houses: readonly HvacHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

function recorded(value: string, blank: string): string {
  return value.trim() ? value : blank;
}

/** Plain-text seasonal HVAC and chimney dispatch brief. Honors hideLindon. Does not invent filter sizes or model numbers. */
export function formatHvacDispatchBrief(state: HvacState | null | undefined, query?: HvacQuery): string {
  const summary = summarizeHvac(state, query);
  const checkpoints = listHvacCheckpoints(state, query);
  const entries = listHvacEntries(state, query);
  const houses = scopedHouses(query);
  const lines = [
    'HVAC, Fireplace, and Air-Filter Dispatch Brief',
    `As of ${summary.asOf}`,
    `Seasonal focus: ${FOCUS_LABEL[summary.focus]}`,
    FOCUS_BLURB[summary.focus],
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
    lines.splice(5, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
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
      lines.push(`    Filter size: ${recorded(row.filterSize, 'not recorded')}`);
      lines.push(`    MERV: ${recorded(row.mervRating, 'not recorded')}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Service history');
  if (entries.length === 0) {
    lines.push('  No service logs recorded.');
  } else {
    for (const entry of entries) {
      lines.push(`  ${entry.houseLabel} · ${entry.categoryLabel} · ${entry.servicedIso}`);
      lines.push(`    ${entry.label}`);
      if (entry.technician) lines.push(`    Technician: ${entry.technician}`);
      if (entry.notes) lines.push(`    Note: ${entry.notes}`);
      lines.push(`    Filter size: ${recorded(entry.filterSize, 'not recorded')}`);
      lines.push(`    MERV: ${recorded(entry.mervRating, 'not recorded')}`);
    }
  }
  lines.push('');
  lines.push(
    'Filter sizes and MERV ratings stay blank until an owner records them. This brief does not invent equipment model numbers, service dates, or vendor names.',
  );
  lines.push('Leave door codes, lockbox PINs, Wi-Fi passwords, and phone numbers off this sheet.');
  return lines.join('\n');
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: HvacStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(HVAC_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; entries: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== HVAC_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.entries)) return null;
    return { checkpoints: parsed.checkpoints, entries: parsed.entries };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[], house: HvacHouseId): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== house) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadHvacDesk(store: HvacStore, opts?: HvacOptions): HvacState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterHvacState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterHvacState(opts);
  return project(sanitizeHvacState({ checkpoints: stored.checkpoints, entries: stored.entries }), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveHvacDesk(store: HvacStore, state: HvacState | null | undefined, opts?: HvacOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeHvacState(state);
  if (!hide) {
    try {
      store.setItem(
        HVAC_STORAGE_KEY,
        JSON.stringify({ version: HVAC_VERSION, checkpoints: clean.checkpoints, entries: clean.entries }),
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
    store.setItem(HVAC_STORAGE_KEY, JSON.stringify({ version: HVAC_VERSION, checkpoints, entries }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: HvacHouseId): string {
  return [HOUSE_CONTEXT[house], ...HVAC_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.area}\n${row.label}`)].join(
    '\n',
  );
}

function assertCatalog(): void {
  const seen = new Set<string>();
  const counts: Record<HvacHouseId, number> = { river: 0, ranch: 0, lindon: 0 };
  for (const row of HVAC_CHECKPOINTS) {
    if (seen.has(row.id)) throw new Error(`hvac duplicate ${row.id}`);
    seen.add(row.id);
    counts[row.house] += 1;
    if (!row.id.startsWith(`${row.house}:`)) throw new Error(`hvac id house ${row.id}`);
    if (!row.id.includes(`:${row.category}:`)) throw new Error(`hvac id category ${row.id}`);
    if (row.lastServicedIso !== null || row.filterSize !== '' || row.mervRating !== '' || row.notes !== '') {
      throw new Error(`hvac blank ${row.id}`);
    }
    if (row.cadenceDays <= HVAC_DUE_SOON_DAYS) throw new Error(`hvac cadence ${row.id}`);
    const text = `${row.area} ${row.label}`;
    if (scrubHvacText(row.label, { house: row.house, max: 200 }) !== row.label) throw new Error(`hvac scrub ${row.id}`);
    if (scrubHvacText(row.area, { house: row.house, max: 80 }) !== row.area) throw new Error(`hvac area scrub ${row.id}`);
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(text)) throw new Error(`hvac secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(text)) throw new Error(`hvac date ${row.id}`);
    if (/\d+x\d+/i.test(text)) throw new Error(`hvac invented size ${row.id}`);
  }
  if (counts.river !== 6 || counts.ranch !== 5 || counts.lindon !== 4) throw new Error('hvac house counts');
  if (HVAC_CHECKPOINTS.length !== 15) throw new Error('hvac catalog count');
  for (const house of ['river', 'ranch'] as const) {
    for (const category of HVAC_CATEGORIES) {
      if (!HVAC_CHECKPOINTS.some((row) => row.house === house && row.category === category)) {
        throw new Error(`hvac missing ${house} ${category}`);
      }
    }
  }
  const lindonCategories = new Set(HVAC_CHECKPOINTS.filter((row) => row.house === 'lindon').map((row) => row.category));
  if (lindonCategories.has('garage_casita_zone')) throw new Error('lindon zone leak');
  for (const category of ['air_filter', 'furnace_heat', 'ac_cooling', 'fireplace_chimney'] as const) {
    if (!lindonCategories.has(category)) throw new Error(`lindon missing ${category}`);
  }
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/.test(river) || !/Recreation Wing/.test(river) || !/secondary zone/i.test(river)) {
    throw new Error('river filters');
  }
  if (!/heated game garage/i.test(river) || !/freeze-protection airflow/i.test(river)) throw new Error('river heat');
  if (!/condenser/i.test(river) || !/condensate line/i.test(river) || !/fireplace and hearth/i.test(river)) {
    throw new Error('river cooling or hearth');
  }
  if (/fenced yard|pool table|pool-table|arcade|brick fireplace|stone fireplace|casita/i.test(river)) {
    throw new Error('river amenity leak');
  }
  if (!/Main House/i.test(ranch) || !/detached casita/i.test(ranch) || !/mini-split/i.test(ranch)) throw new Error('ranch zone');
  if (!/brick fireplace/i.test(ranch) || !/flue/i.test(ranch) || !/damper/i.test(ranch) || !/firebox/i.test(ranch)) {
    throw new Error('ranch chimney');
  }
  if (!/spring ac coil service/i.test(ranch) || !/fall furnace start-up/i.test(ranch)) throw new Error('ranch season');
  if (/sauna|septic|ev charger|riverfront|\briver\b|stone fireplace|heated game garage|game room|hot tub/i.test(ranch)) {
    throw new Error('ranch amenity leak');
  }
  if (!/main hvac filter/i.test(lindon) || !/stone fireplace/i.test(lindon) || !/damper/i.test(lindon)) {
    throw new Error('lindon chimney');
  }
  if (!/hearth clearance/i.test(lindon) || !/spring ac coil and condensate/i.test(lindon) || !/fall furnace tune-up/i.test(lindon)) {
    throw new Error('lindon season');
  }
  if (/hot tub|sauna|soak|septic|ev charger|game room|brick fireplace|casita|heated game garage/i.test(lindon)) {
    throw new Error('lindon amenity leak');
  }
  if (scrubHvacText(HOUSE_CONTEXT.river, { house: 'river', max: 200 }) !== HOUSE_CONTEXT.river) throw new Error('river context');
  if (scrubHvacText(HOUSE_CONTEXT.ranch, { house: 'ranch', max: 200 }) !== HOUSE_CONTEXT.ranch) throw new Error('ranch context');
  if (scrubHvacText(HOUSE_CONTEXT.lindon, { house: 'lindon', max: 200 }) !== HOUSE_CONTEXT.lindon) throw new Error('lindon context');
  if (starterHvacState().entries.length !== 0) throw new Error('hvac log not empty');
}

assertCatalog();
