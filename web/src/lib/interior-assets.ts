/**
 * Owner mattress, furniture, and interior hardware inspection log.
 *
 * River is the Provo Canyon River House: Main Lodge sleeping suites and dining,
 * Recreation Wing sleeping and kitchenette hardware, and the heated game garage
 * benches and door hardware. Ranch is the foothill house: main bedrooms, the
 * brick-fireplace hearth screen, the detached casita, the game room pool table
 * and arcade, and main dining and living seating. Lindon is the residential
 * house: bedrooms, the stone-fireplace hearth and seating, and kitchen cabinets
 * and dining chairs.
 *
 * Pool-table and arcade hardware belong to Ranch only. Every starter checkpoint
 * begins uninspected. A partner session passes `hideLindon`. Those saves leave
 * Lindon rows on disk under `uml-interior-assets-v1` and omit them from counts,
 * the brief, and exports. Notes drop phones, emails, prices, door codes, Wi-Fi
 * passwords, and wrong-house amenities.
 */

export const INTERIOR_STORAGE_KEY = 'uml-interior-assets-v1';
export const INTERIOR_STATE_VERSION = 1;
export const INTERIOR_DUE_SOON_DAYS = 14;
export const MATTRESS_CADENCE_DAYS = 180;
export const SEATING_CADENCE_DAYS = 180;
export const FRAME_HARDWARE_CADENCE_DAYS = 90;
export const INTERIOR_NOTE_LIMIT = 400;
export const INTERIOR_LABEL_LIMIT = 140;
export const INTERIOR_ZONE_LIMIT = 120;
export const INTERIOR_CADENCE_MAX = 3650;
export const INTERIOR_HONESTY_NOTICE =
  'Checkpoints stay uninspected until an owner records a real inspection. This log does not store vendor phone numbers, replacement costs, or purchase dates.';

export const INTERIOR_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type InteriorHouseId = (typeof INTERIOR_HOUSES)[number];

export const INTERIOR_CATEGORIES = [
  'mattress_rotation',
  'bed_frame_bunk',
  'seating_dining',
  'doors_cabinets',
  'game_hearth_hardware',
] as const;
export type InteriorCategory = (typeof INTERIOR_CATEGORIES)[number];

export const INTERIOR_CONDITIONS = ['uninspected', 'good', 'needs_repair'] as const;
export type InteriorCondition = (typeof INTERIOR_CONDITIONS)[number];

export const INTERIOR_STATUSES = ['uninspected', 'needs_repair', 'overdue', 'due_soon', 'good'] as const;
export type InteriorStatus = (typeof INTERIOR_STATUSES)[number];

export const HOUSE_LABEL: Record<InteriorHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<InteriorHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_AREA: Record<InteriorHouseId, string> = {
  river:
    'Main Lodge sleeping suites and dining, Recreation Wing sleeping and kitchenette, and heated game garage benches and door hardware.',
  ranch:
    'Main house bedrooms and brick-fireplace hearth screen, detached casita beds and kitchenette, game room pool-table and arcade hardware, and main dining and living seating.',
  lindon: 'Bedrooms, living room stone-fireplace hearth and seating, and residential kitchen cabinets and dining chairs.',
};

export const CATEGORY_LABEL: Record<InteriorCategory, string> = {
  mattress_rotation: 'Mattress rotation',
  bed_frame_bunk: 'Bed frame and bunk',
  seating_dining: 'Seating and dining',
  doors_cabinets: 'Doors and cabinets',
  game_hearth_hardware: 'Game and hearth hardware',
};

export const STATUS_LABEL: Record<InteriorStatus, string> = {
  uninspected: 'Uninspected',
  needs_repair: 'Needs repair',
  overdue: 'Overdue',
  due_soon: 'Due soon',
  good: 'Good',
};

export type InteriorCheckpoint = {
  readonly id: string;
  readonly house: InteriorHouseId;
  readonly category: InteriorCategory;
  readonly zone: string;
  readonly label: string;
  readonly cadenceDays: number;
  readonly lastCheckedIso: null;
  readonly condition: 'uninspected';
  readonly notes: '';
  readonly custom: false;
};

export type InteriorItem = {
  id: string;
  house: InteriorHouseId;
  category: InteriorCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  lastCheckedIso: string | null;
  condition: InteriorCondition;
  notes: string;
  custom: boolean;
};

export type InteriorState = {
  version: typeof INTERIOR_STATE_VERSION;
  items: InteriorItem[];
};

export type InteriorOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type InteriorQuery = InteriorOptions & {
  house?: InteriorHouseId | 'all';
  category?: InteriorCategory | 'all';
};

export type InteriorDraft = {
  house: string;
  category: string;
  zone: string;
  label: string;
  cadenceDays?: number | string | null;
  notes?: string | null;
};

export type InteriorRefusal = 'hidden' | 'invalid' | 'amenity' | 'protected' | 'not_found';

export type InteriorWriteResult =
  | { ok: true; state: InteriorState; id: string }
  | { ok: false; reason: InteriorRefusal; state: InteriorState };

export type InteriorListedItem = InteriorItem & {
  status: InteriorStatus;
  houseLabel: string;
  categoryLabel: string;
  statusLabel: string;
  daysSince: number | null;
};

export type InteriorKpis = {
  total: number;
  good: number;
  needsRepair: number;
  dueSoon: number;
  overdue: number;
  dueOrOverdue: number;
  uninspected: number;
};

/** Storage with getItem and setItem. Tests pass an in-memory store. */
export type InteriorStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<InteriorHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<InteriorCategory, number> = {
  mattress_rotation: 0,
  bed_frame_bunk: 1,
  seating_dining: 2,
  doors_cabinets: 3,
  game_hearth_hardware: 4,
};
const DAY_MS = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ITEM_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;
const MAX_CUSTOM = 80;

function checkpoint(
  id: string,
  house: InteriorHouseId,
  category: InteriorCategory,
  cadenceDays: number,
  zone: string,
  label: string,
): InteriorCheckpoint {
  return Object.freeze({
    id,
    house,
    category,
    zone,
    label,
    cadenceDays,
    lastCheckedIso: null,
    condition: 'uninspected',
    notes: '',
    custom: false,
  });
}

export const INTERIOR_CHECKPOINTS: readonly InteriorCheckpoint[] = Object.freeze([
  checkpoint(
    'river:lodge-mattress-rotation',
    'river',
    'mattress_rotation',
    MATTRESS_CADENCE_DAYS,
    'Main Lodge sleeping suites',
    'Main Lodge sleeping suites mattress rotation and flip',
  ),
  checkpoint(
    'river:lodge-mattress-protector',
    'river',
    'mattress_rotation',
    MATTRESS_CADENCE_DAYS,
    'Main Lodge sleeping suites',
    'Main Lodge sleeping suites waterproof mattress protector',
  ),
  checkpoint(
    'river:lodge-bed-bolts',
    'river',
    'bed_frame_bunk',
    FRAME_HARDWARE_CADENCE_DAYS,
    'Main Lodge sleeping suites',
    'Main Lodge sleeping suites bed-frame bolt tightening',
  ),
  checkpoint(
    'river:lodge-dining',
    'river',
    'seating_dining',
    SEATING_CADENCE_DAYS,
    'Main Lodge dining',
    'Main Lodge dining table and chairs stability',
  ),
  checkpoint(
    'river:rec-mattress',
    'river',
    'mattress_rotation',
    MATTRESS_CADENCE_DAYS,
    'Recreation Wing sleeping',
    'Recreation Wing sleeping mattress rotation and protector',
  ),
  checkpoint(
    'river:rec-bed-bolts',
    'river',
    'bed_frame_bunk',
    FRAME_HARDWARE_CADENCE_DAYS,
    'Recreation Wing sleeping',
    'Recreation Wing sleeping bed-frame and bunk bolt tightening',
  ),
  checkpoint(
    'river:rec-kitchenette',
    'river',
    'doors_cabinets',
    FRAME_HARDWARE_CADENCE_DAYS,
    'Recreation Wing kitchenette',
    'Recreation Wing kitchenette cabinet hinges and door latches',
  ),
  checkpoint(
    'river:garage-benches',
    'river',
    'seating_dining',
    SEATING_CADENCE_DAYS,
    'Heated Game Garage',
    'Heated Game Garage benches stability',
  ),
  checkpoint(
    'river:garage-doors',
    'river',
    'doors_cabinets',
    FRAME_HARDWARE_CADENCE_DAYS,
    'Heated Game Garage',
    'Heated Game Garage door hardware',
  ),
  checkpoint(
    'ranch:bedroom-mattress',
    'ranch',
    'mattress_rotation',
    MATTRESS_CADENCE_DAYS,
    'Main house bedrooms',
    'Main house bedrooms mattress rotation and protector',
  ),
  checkpoint(
    'ranch:bedroom-bolts',
    'ranch',
    'bed_frame_bunk',
    FRAME_HARDWARE_CADENCE_DAYS,
    'Main house bedrooms',
    'Main house bedrooms bed-frame bolt tightening',
  ),
  checkpoint(
    'ranch:hearth-screen',
    'ranch',
    'game_hearth_hardware',
    FRAME_HARDWARE_CADENCE_DAYS,
    'Main house brick fireplace',
    'Main house brick-fireplace hearth screen',
  ),
  checkpoint(
    'ranch:casita-mattress',
    'ranch',
    'mattress_rotation',
    MATTRESS_CADENCE_DAYS,
    'Detached Casita beds',
    'Detached Casita beds mattress rotation and protector',
  ),
  checkpoint(
    'ranch:casita-kitchenette',
    'ranch',
    'doors_cabinets',
    FRAME_HARDWARE_CADENCE_DAYS,
    'Detached Casita kitchenette',
    'Detached Casita kitchenette cabinet hinges and door latches',
  ),
  checkpoint(
    'ranch:pool-table',
    'ranch',
    'game_hearth_hardware',
    FRAME_HARDWARE_CADENCE_DAYS,
    'Game Room',
    'Game Room pool-table felt and cues',
  ),
  checkpoint(
    'ranch:arcade',
    'ranch',
    'game_hearth_hardware',
    FRAME_HARDWARE_CADENCE_DAYS,
    'Game Room',
    'Game Room arcade cabinet hardware',
  ),
  checkpoint(
    'ranch:dining',
    'ranch',
    'seating_dining',
    SEATING_CADENCE_DAYS,
    'Main dining',
    'Main dining table and chairs stability',
  ),
  checkpoint(
    'ranch:living',
    'ranch',
    'seating_dining',
    SEATING_CADENCE_DAYS,
    'Main living',
    'Main living seating stability',
  ),
  checkpoint(
    'lindon:bedroom-mattress',
    'lindon',
    'mattress_rotation',
    MATTRESS_CADENCE_DAYS,
    'Bedrooms',
    'Bedrooms mattress rotation and flip',
  ),
  checkpoint(
    'lindon:bedroom-protector',
    'lindon',
    'mattress_rotation',
    MATTRESS_CADENCE_DAYS,
    'Bedrooms',
    'Bedrooms waterproof mattress protector',
  ),
  checkpoint(
    'lindon:bedroom-bolts',
    'lindon',
    'bed_frame_bunk',
    FRAME_HARDWARE_CADENCE_DAYS,
    'Bedrooms',
    'Bedrooms bed-frame bolt tightening',
  ),
  checkpoint(
    'lindon:stone-hearth',
    'lindon',
    'game_hearth_hardware',
    FRAME_HARDWARE_CADENCE_DAYS,
    'Living room stone fireplace',
    'Living room stone-fireplace hearth',
  ),
  checkpoint(
    'lindon:living-seating',
    'lindon',
    'seating_dining',
    SEATING_CADENCE_DAYS,
    'Living room seating',
    'Living room seating stability',
  ),
  checkpoint(
    'lindon:kitchen-cabinets',
    'lindon',
    'doors_cabinets',
    FRAME_HARDWARE_CADENCE_DAYS,
    'Residential kitchen',
    'Residential kitchen cabinets hinges and door latches',
  ),
  checkpoint(
    'lindon:dining-chairs',
    'lindon',
    'seating_dining',
    SEATING_CADENCE_DAYS,
    'Dining',
    'Dining chairs stability',
  ),
]);

const STARTER_BY_ID = new Map(INTERIOR_CHECKPOINTS.map((row) => [row.id, row]));
const STARTER_IDS = new Set(STARTER_BY_ID.keys());

export function visibleInteriorHouses(hideLindon = false): InteriorHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function defaultInteriorCadence(category: InteriorCategory): number {
  if (category === 'mattress_rotation') return MATTRESS_CADENCE_DAYS;
  if (category === 'seating_dining') return SEATING_CADENCE_DAYS;
  return FRAME_HARDWARE_CADENCE_DAYS;
}

export function interiorDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Mattress, furniture, and interior hardware checks for the Provo Canyon River House and Utah Mountain Ranch. Dates stay blank until an owner records an inspection.';
  }
  return 'Mattress, furniture, and interior hardware checks for the Provo Canyon River House, Utah Mountain Ranch, and Lindon House. Dates stay blank until an owner records an inspection.';
}

export function isInteriorHouse(value: unknown): value is InteriorHouseId {
  return typeof value === 'string' && (INTERIOR_HOUSES as readonly string[]).includes(value);
}

export function isInteriorCategory(value: unknown): value is InteriorCategory {
  return typeof value === 'string' && (INTERIOR_CATEGORIES as readonly string[]).includes(value);
}

function isCondition(value: unknown): value is InteriorCondition {
  return value === 'uninspected' || value === 'good' || value === 'needs_repair';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isRealInteriorDay(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function resolveInteriorToday(todayIso?: string): string {
  if (todayIso && isRealInteriorDay(todayIso)) return todayIso;
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function utcDays(fromIso: string, toIso: string): number {
  const from = fromIso.split('-').map(Number);
  const to = toIso.split('-').map(Number);
  return Math.round((Date.UTC(to[0], to[1] - 1, to[2]) - Date.UTC(from[0], from[1] - 1, from[2])) / DAY_MS);
}

function normalizeCadence(value: unknown, category: InteriorCategory): number {
  const cadence = typeof value === 'number' ? value : Number(value);
  if (Number.isInteger(cadence) && cadence >= 1 && cadence <= INTERIOR_CADENCE_MAX) return cadence;
  return defaultInteriorCadence(category);
}

function normalizeDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return isRealInteriorDay(trimmed) ? trimmed : null;
}

function normalizeCondition(value: unknown): InteriorCondition {
  return isCondition(value) ? value : 'uninspected';
}

function secretPatterns(): RegExp[] {
  return [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
    /\b\d{10,11}\b/g,
    /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
    /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
    /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9-]{3,24}\b/gi,
    /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
    /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
    /\blockbox\s*[#*]?\d{3,8}\b/gi,
    /\b(?:wi-?fi|wifi|wireless|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
  ];
}

function amenityPatterns(house: InteriorHouseId): RegExp[] {
  const septic = [
    /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
    /\belectric\s+vehicle\s+chargers?\b/gi,
    /\bev\s+chargers?\b/gi,
  ];
  const poolArcade = [/\bpool[-\s]?tables?\b/gi, /\barcades?\b/gi];
  const riverOnly = [
    /\bheated\s+game\s+garages?\b/gi,
    /\bgame\s+garages?\b/gi,
    /\brecreation\s+wings?\b/gi,
    /\bmain\s+lodges?\b/gi,
  ];
  const ranchOnly = [/\bdetached\s+casitas?\b/gi, /\bcasitas?\b/gi, /\bpergolas?\b/gi, /\bgame\s+rooms?\b/gi];
  if (house === 'river') {
    return [
      ...septic,
      ...poolArcade,
      ...ranchOnly,
      /\bfenced\s+yards?\b/gi,
      /\bbrick[-\s]?fireplaces?\b/gi,
      /\bstone[-\s]?fireplaces?\b/gi,
    ];
  }
  if (house === 'ranch') {
    return [
      ...septic,
      ...riverOnly,
      /\bbarrel\s+saunas?\b/gi,
      /\bsaunas?\b/gi,
      /\briverfronts?\b/gi,
      /\bprovo\s+river\b/gi,
      /\bstone[-\s]?fireplaces?\b/gi,
    ];
  }
  return [
    ...septic,
    ...poolArcade,
    ...ranchOnly,
    ...riverOnly,
    /\bhot[\s-]*tubs?\b/gi,
    /\bhottubs?\b/gi,
    /\bbarrel\s+saunas?\b/gi,
    /\bsaunas?\b/gi,
    /\briverfronts?\b/gi,
    /\bprovo\s+river\b/gi,
    /\bbrick[-\s]?fireplaces?\b/gi,
  ];
}

function collapseSpaces(value: string): string {
  return value.replace(/[ \t]{2,}/g, ' ').replace(/\s+([.,;:])/g, '$1').trim();
}

export function interiorAmenityForbidden(house: InteriorHouseId, text: string): boolean {
  if (!isInteriorHouse(house) || typeof text !== 'string' || text.trim() === '') return false;
  return amenityPatterns(house).some((pattern) => pattern.test(text));
}

/** Strip phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities. */
export function scrubInteriorNote(note: unknown, house: InteriorHouseId): string {
  if (typeof note !== 'string' || !isInteriorHouse(house)) return '';
  let text = note;
  for (const pattern of [...secretPatterns(), ...amenityPatterns(house)]) {
    text = text.replace(pattern, ' ');
  }
  return collapseSpaces(text).slice(0, INTERIOR_NOTE_LIMIT);
}

/**
 * UTC calendar status. No check date is uninspected. A recorded needs-repair
 * condition wins over the cadence. Overdue is strictly past the cadence.
 * Due soon is the last 14 days of the cadence, including the due day.
 */
export function evaluateInteriorItem(
  item: Pick<InteriorItem, 'condition' | 'lastCheckedIso' | 'cadenceDays' | 'category'>,
  todayIso: string,
): InteriorStatus {
  const checked = typeof item.lastCheckedIso === 'string' && isRealInteriorDay(item.lastCheckedIso) ? item.lastCheckedIso : null;
  if (!checked) return 'uninspected';
  if (item.condition === 'needs_repair') return 'needs_repair';
  if (!isRealInteriorDay(todayIso)) return 'uninspected';
  const days = utcDays(checked, todayIso);
  if (days < 0) return 'good';
  const category = isInteriorCategory(item.category) ? item.category : 'mattress_rotation';
  const cadence = normalizeCadence(item.cadenceDays, category);
  if (days > cadence) return 'overdue';
  if (cadence - days <= INTERIOR_DUE_SOON_DAYS) return 'due_soon';
  return 'good';
}

function cloneCheckpoint(row: InteriorCheckpoint): InteriorItem {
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

function tidy(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim();
}

function sanitizeCustom(row: Record<string, unknown>): InteriorItem | null {
  if (typeof row.id !== 'string' || !ITEM_ID.test(row.id) || STARTER_IDS.has(row.id)) return null;
  if (!isInteriorHouse(row.house) || !isInteriorCategory(row.category)) return null;
  const zoneRaw = tidy(row.zone);
  const labelRaw = tidy(row.label);
  const notesRaw = tidy(row.notes);
  if (!zoneRaw || !labelRaw) return null;
  if (zoneRaw.length > INTERIOR_ZONE_LIMIT || labelRaw.length > INTERIOR_LABEL_LIMIT) return null;
  if (notesRaw.length > INTERIOR_NOTE_LIMIT) return null;
  const blob = `${zoneRaw}\n${labelRaw}\n${notesRaw}`;
  if (interiorAmenityForbidden(row.house, blob)) return null;
  const zone = scrubInteriorNote(zoneRaw, row.house);
  const label = scrubInteriorNote(labelRaw, row.house);
  const notes = scrubInteriorNote(notesRaw, row.house);
  if (!zone || !label) return null;
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone,
    label,
    cadenceDays: normalizeCadence(row.cadenceDays, row.category),
    lastCheckedIso: normalizeDay(row.lastCheckedIso),
    condition: normalizeCondition(row.condition),
    notes,
    custom: true,
  };
}

function mergeItems(list: readonly unknown[]): InteriorState {
  const overlays = new Map<string, { lastCheckedIso: string | null; condition: InteriorCondition; notes: string }>();
  const customs: InteriorItem[] = [];
  const seen = new Set<string>();
  for (const row of list) {
    if (!isRecord(row) || typeof row.id !== 'string') continue;
    if (STARTER_IDS.has(row.id)) {
      const starter = STARTER_BY_ID.get(row.id);
      if (!starter) continue;
      overlays.set(row.id, {
        lastCheckedIso: normalizeDay(row.lastCheckedIso),
        condition: normalizeCondition(row.condition),
        notes: scrubInteriorNote(typeof row.notes === 'string' ? row.notes : '', starter.house),
      });
      continue;
    }
    if (customs.length >= MAX_CUSTOM || seen.has(row.id)) continue;
    const custom = sanitizeCustom(row);
    if (!custom) continue;
    seen.add(custom.id);
    customs.push(custom);
  }
  const items = INTERIOR_CHECKPOINTS.map((starter) => {
    const copy = cloneCheckpoint(starter);
    const overlay = overlays.get(starter.id);
    if (!overlay) return copy;
    copy.lastCheckedIso = overlay.lastCheckedIso;
    copy.condition = overlay.condition;
    copy.notes = overlay.notes;
    return copy;
  });
  return { version: INTERIOR_STATE_VERSION, items: [...items, ...customs] };
}

export function sanitizeInteriorState(state: InteriorState | null | undefined): InteriorState {
  const items = Array.isArray(state?.items) ? state.items : [];
  return mergeItems(items);
}

export function projectInteriorState(state: InteriorState | null | undefined, opts?: { hideLindon?: boolean }): InteriorState {
  const clean = sanitizeInteriorState(state);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: INTERIOR_STATE_VERSION,
    items: clean.items.filter((item) => item.house !== 'lindon'),
  };
}

export function starterInteriorState(opts?: { hideLindon?: boolean }): InteriorState {
  return projectInteriorState({ version: INTERIOR_STATE_VERSION, items: INTERIOR_CHECKPOINTS.map(cloneCheckpoint) }, opts);
}

function viewOf(state: InteriorState | null | undefined, opts?: InteriorOptions): InteriorState {
  return projectInteriorState(state, { hideLindon: opts?.hideLindon === true });
}

function fail(state: InteriorState | null | undefined, reason: InteriorRefusal, opts?: InteriorOptions): InteriorWriteResult {
  return { ok: false, reason, state: viewOf(state, opts) };
}

function stampDay(opts?: InteriorOptions): string | InteriorRefusal {
  if (opts?.todayIso !== undefined && !isRealInteriorDay(opts.todayIso)) return 'invalid';
  return resolveInteriorToday(opts?.todayIso);
}

function findItem(state: InteriorState, id: string): InteriorItem | undefined {
  return state.items.find((item) => item.id === id);
}

function replaceItem(state: InteriorState, id: string, next: InteriorItem, opts?: InteriorOptions): InteriorWriteResult {
  const items = state.items.map((item) => (item.id === id ? next : item));
  return { ok: true, state: viewOf({ version: INTERIOR_STATE_VERSION, items }, opts), id };
}

export function markInteriorChecked(
  state: InteriorState | null | undefined,
  id: string,
  opts?: InteriorOptions,
): InteriorWriteResult {
  const today = stampDay(opts);
  if (today === 'invalid') return fail(state, 'invalid', opts);
  const clean = sanitizeInteriorState(state);
  const current = findItem(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  return replaceItem(
    clean,
    id,
    {
      ...current,
      lastCheckedIso: today,
      condition: current.condition === 'needs_repair' ? 'needs_repair' : 'good',
    },
    opts,
  );
}

export function setInteriorCondition(
  state: InteriorState | null | undefined,
  id: string,
  condition: InteriorCondition,
  opts?: InteriorOptions,
): InteriorWriteResult {
  if (condition !== 'good' && condition !== 'needs_repair') return fail(state, 'invalid', opts);
  const today = stampDay(opts);
  if (today === 'invalid') return fail(state, 'invalid', opts);
  const clean = sanitizeInteriorState(state);
  const current = findItem(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  const lastCheckedIso = current.lastCheckedIso && isRealInteriorDay(current.lastCheckedIso) ? current.lastCheckedIso : today;
  return replaceItem(clean, id, { ...current, condition, lastCheckedIso }, opts);
}

export function setInteriorNote(
  state: InteriorState | null | undefined,
  id: string,
  note: string,
  opts?: InteriorOptions,
): InteriorWriteResult {
  const clean = sanitizeInteriorState(state);
  const current = findItem(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  const raw = tidy(note);
  if (raw.length > INTERIOR_NOTE_LIMIT) return fail(clean, 'invalid', opts);
  if (interiorAmenityForbidden(current.house, raw)) return fail(clean, 'amenity', opts);
  return replaceItem(clean, id, { ...current, notes: scrubInteriorNote(raw, current.house) }, opts);
}

function nextCustomId(items: readonly InteriorItem[], house: InteriorHouseId): string {
  const taken = new Set(items.map((item) => item.id));
  let n = 1;
  let id = `custom:${house}:${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `custom:${house}:${n}`;
  }
  return id;
}

export function addInteriorItem(
  state: InteriorState | null | undefined,
  draft: InteriorDraft,
  opts?: InteriorOptions,
): InteriorWriteResult {
  const clean = sanitizeInteriorState(state);
  if (!isInteriorHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isInteriorCategory(draft.category)) return fail(clean, 'invalid', opts);
  const zoneRaw = tidy(draft.zone);
  const labelRaw = tidy(draft.label);
  const notesRaw = tidy(draft.notes);
  if (!zoneRaw || !labelRaw) return fail(clean, 'invalid', opts);
  if (zoneRaw.length > INTERIOR_ZONE_LIMIT || labelRaw.length > INTERIOR_LABEL_LIMIT || notesRaw.length > INTERIOR_NOTE_LIMIT) {
    return fail(clean, 'invalid', opts);
  }
  if (interiorAmenityForbidden(draft.house, `${zoneRaw}\n${labelRaw}\n${notesRaw}`)) return fail(clean, 'amenity', opts);
  let cadenceDays = defaultInteriorCadence(draft.category);
  if (draft.cadenceDays !== undefined && draft.cadenceDays !== null && `${draft.cadenceDays}`.trim() !== '') {
    const parsed = typeof draft.cadenceDays === 'number' ? draft.cadenceDays : Number(String(draft.cadenceDays).trim());
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > INTERIOR_CADENCE_MAX) return fail(clean, 'invalid', opts);
    cadenceDays = parsed;
  }
  const zone = scrubInteriorNote(zoneRaw, draft.house);
  const label = scrubInteriorNote(labelRaw, draft.house);
  const notes = scrubInteriorNote(notesRaw, draft.house);
  if (!zone || !label) return fail(clean, 'invalid', opts);
  const id = nextCustomId(clean.items, draft.house);
  const item: InteriorItem = {
    id,
    house: draft.house,
    category: draft.category,
    zone,
    label,
    cadenceDays,
    lastCheckedIso: null,
    condition: 'uninspected',
    notes,
    custom: true,
  };
  return {
    ok: true,
    id,
    state: viewOf({ version: INTERIOR_STATE_VERSION, items: [...clean.items, item] }, opts),
  };
}

export function removeInteriorItem(
  state: InteriorState | null | undefined,
  id: string,
  opts?: InteriorOptions,
): InteriorWriteResult {
  const clean = sanitizeInteriorState(state);
  const current = findItem(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!current.custom || STARTER_IDS.has(current.id)) return fail(clean, 'protected', opts);
  return {
    ok: true,
    id,
    state: viewOf({ version: INTERIOR_STATE_VERSION, items: clean.items.filter((item) => item.id !== id) }, opts),
  };
}

export function resetVisibleInterior(state: InteriorState | null | undefined, opts?: { hideLindon?: boolean }): InteriorState {
  const hide = opts?.hideLindon === true;
  const fresh = INTERIOR_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map(cloneCheckpoint);
  if (!hide) return { version: INTERIOR_STATE_VERSION, items: fresh };
  const hidden = sanitizeInteriorState(state).items.filter((item) => item.house === 'lindon');
  return { version: INTERIOR_STATE_VERSION, items: [...fresh, ...hidden] };
}

function selectedHouse(query: InteriorQuery): InteriorHouseId | 'all' | 'none' {
  if (query.hideLindon === true && query.house === 'lindon') return 'none';
  if (query.house && query.house !== 'all') return query.house;
  return 'all';
}

function queryToday(query: InteriorQuery): string {
  if (typeof query.todayIso === 'string') return query.todayIso;
  return resolveInteriorToday();
}

export function listInteriorItems(state: InteriorState | null | undefined, query: InteriorQuery = {}): InteriorListedItem[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  const today = queryToday(query);
  const items = projectInteriorState(state, { hideLindon: query.hideLindon === true }).items.filter((item) => {
    if (house !== 'all' && item.house !== house) return false;
    if (query.category && query.category !== 'all' && item.category !== query.category) return false;
    return true;
  });
  const rows: InteriorListedItem[] = items.map((item) => {
    const status = evaluateInteriorItem(item, today);
    let daysSince: number | null = null;
    if (item.lastCheckedIso && isRealInteriorDay(item.lastCheckedIso) && isRealInteriorDay(today)) {
      const days = utcDays(item.lastCheckedIso, today);
      daysSince = days < 0 ? 0 : days;
    }
    return {
      ...item,
      status,
      houseLabel: HOUSE_LABEL[item.house],
      categoryLabel: CATEGORY_LABEL[item.category],
      statusLabel: STATUS_LABEL[status],
      daysSince,
    };
  });
  rows.sort((a, b) => {
    const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
    if (houseDelta !== 0) return houseDelta;
    const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
    if (categoryDelta !== 0) return categoryDelta;
    if (a.custom !== b.custom) return a.custom ? 1 : -1;
    return a.label.localeCompare(b.label);
  });
  return rows;
}

export function interiorKpis(state: InteriorState | null | undefined, query: InteriorQuery = {}): InteriorKpis {
  const rows = listInteriorItems(state, query);
  const dueSoon = rows.filter((row) => row.status === 'due_soon').length;
  const overdue = rows.filter((row) => row.status === 'overdue').length;
  return {
    total: rows.length,
    good: rows.filter((row) => row.status === 'good').length,
    needsRepair: rows.filter((row) => row.status === 'needs_repair').length,
    dueSoon,
    overdue,
    dueOrOverdue: dueSoon + overdue,
    uninspected: rows.filter((row) => row.status === 'uninspected').length,
  };
}

function scopeLine(query: InteriorQuery): string {
  const house = selectedHouse(query);
  if (house === 'none') return 'Scope: no house is in this view.';
  const ids = house === 'all' ? visibleInteriorHouses(query.hideLindon === true) : [house];
  const names = ids.map((id) => HOUSE_LABEL[id]);
  if (names.length === 1) return `Scope: ${names[0]}.`;
  if (names.length === 2) return `Scope: ${names[0]} and ${names[1]}.`;
  return `Scope: ${names[0]}, ${names[1]}, and ${names[2]}.`;
}

export function formatInteriorBriefText(state: InteriorState | null | undefined, query: InteriorQuery = {}): string {
  const today = queryToday(query);
  const rows = listInteriorItems(state, { ...query, todayIso: today });
  const kpis = interiorKpis(state, { ...query, todayIso: today });
  const lines = [
    'Utah Mountain Luxury',
    'Interior Inspection Brief',
    isRealInteriorDay(today) ? `As of ${today}` : 'As of an unrecorded day',
    '',
    scopeLine(query),
    '',
    INTERIOR_HONESTY_NOTICE,
    '',
    `Total checkpoints: ${kpis.total}`,
    `Good: ${kpis.good}`,
    `Needs repair: ${kpis.needsRepair}`,
    `Due or overdue: ${kpis.dueOrOverdue}`,
    `Uninspected: ${kpis.uninspected}`,
    '',
  ];
  if (rows.length === 0) {
    lines.push('No checkpoints are in this view.');
  } else {
    let last: InteriorHouseId | null = null;
    for (const row of rows) {
      if (row.house !== last) {
        if (last) lines.push('');
        lines.push(row.houseLabel);
        last = row.house;
      }
      lines.push(row.label);
      lines.push(
        `Zone: ${row.zone}. Category: ${row.categoryLabel}. Status: ${row.statusLabel}. Cadence: ${row.cadenceDays} days. Last checked: ${row.lastCheckedIso ?? 'not recorded'}.`,
      );
      if (row.notes) lines.push(`Note: ${row.notes}`);
    }
  }
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Quote commas, quotes, and line breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeInteriorCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

const CSV_HEADER = [
  'id',
  'house',
  'houseLabel',
  'category',
  'categoryLabel',
  'zone',
  'label',
  'cadenceDays',
  'lastCheckedIso',
  'condition',
  'status',
  'notes',
];

export function exportInteriorCsv(state: InteriorState | null | undefined, query: InteriorQuery = {}): string {
  const today = queryToday(query);
  const lines = [CSV_HEADER.join(',')];
  for (const row of listInteriorItems(state, { ...query, todayIso: today })) {
    lines.push(
      [
        row.id,
        row.house,
        row.houseLabel,
        row.category,
        row.categoryLabel,
        row.zone,
        row.label,
        String(row.cadenceDays),
        row.lastCheckedIso ?? '',
        row.condition,
        row.status,
        row.notes,
      ]
        .map(escapeInteriorCsvCell)
        .join(','),
    );
  }
  return `${lines.join('\r\n')}\r\n`;
}

export function exportInteriorJson(state: InteriorState | null | undefined, query: InteriorQuery = {}): string {
  const today = queryToday(query);
  const rows = listInteriorItems(state, { ...query, todayIso: today });
  const kpis = interiorKpis(state, { ...query, todayIso: today });
  const body = {
    version: INTERIOR_STATE_VERSION,
    asOf: isRealInteriorDay(today) ? today : null,
    partnerView: query.hideLindon === true,
    kpis,
    items: rows.map((row) => ({
      id: row.id,
      house: row.house,
      houseLabel: row.houseLabel,
      category: row.category,
      categoryLabel: row.categoryLabel,
      zone: row.zone,
      label: row.label,
      cadenceDays: row.cadenceDays,
      lastCheckedIso: row.lastCheckedIso,
      condition: row.condition,
      status: row.status,
      statusLabel: row.statusLabel,
      notes: row.notes,
      custom: row.custom,
      daysSince: row.daysSince,
    })),
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

export function interiorRefusalMessage(reason: InteriorRefusal): string {
  if (reason === 'hidden') return 'That house is off this desk.';
  if (reason === 'amenity') return 'That note names hardware from another house.';
  if (reason === 'protected') return 'Starter checkpoints stay on the desk.';
  if (reason === 'not_found') return 'That checkpoint is no longer on this desk.';
  return 'Check the house, category, zone, and checkpoint name.';
}

function readRaw(store: InteriorStore): string | null | undefined {
  try {
    const value = store.getItem(INTERIOR_STORAGE_KEY);
    return typeof value === 'string' ? value : null;
  } catch {
    return undefined;
  }
}

function readItemArray(parsed: unknown): unknown[] | null {
  if (!isRecord(parsed) || !Array.isArray(parsed.items)) return null;
  return parsed.items;
}

function rawLindonItems(raw: string | null): Record<string, unknown>[] | null {
  if (raw == null || raw.trim() === '') return [];
  try {
    const list = readItemArray(JSON.parse(raw) as unknown);
    if (!list) return null;
    const kept: Record<string, unknown>[] = [];
    for (const row of list) {
      if (!isRecord(row)) continue;
      const id = typeof row.id === 'string' ? row.id : '';
      if (row.house === 'lindon' || id.startsWith('lindon:')) kept.push({ ...row });
    }
    return kept;
  } catch {
    return null;
  }
}

function serializeItem(item: InteriorItem): Record<string, unknown> {
  return {
    id: item.id,
    house: item.house,
    category: item.category,
    zone: item.zone,
    label: item.label,
    cadenceDays: item.cadenceDays,
    lastCheckedIso: item.lastCheckedIso,
    condition: item.condition,
    notes: item.notes,
    custom: item.custom,
  };
}

export function loadInteriorState(store: InteriorStore, opts?: { hideLindon?: boolean }): InteriorState {
  const raw = readRaw(store);
  if (typeof raw !== 'string' || raw.trim() === '') return starterInteriorState(opts);
  try {
    const list = readItemArray(JSON.parse(raw) as unknown);
    if (!list) return starterInteriorState(opts);
    return projectInteriorState(mergeItems(list), opts);
  } catch {
    return starterInteriorState(opts);
  }
}

/**
 * A hidden-house save writes the visible rows, then puts stored Lindon rows back
 * unchanged. Unreadable storage is left alone so that session cannot wipe it.
 */
export function saveInteriorState(store: InteriorStore, state: InteriorState | null | undefined, opts?: { hideLindon?: boolean }): void {
  try {
    const hide = opts?.hideLindon === true;
    const visible = sanitizeInteriorState(state).items.filter((item) => !(hide && item.house === 'lindon'));
    let items: unknown[] = visible.map(serializeItem);
    if (hide) {
      const raw = readRaw(store);
      if (raw === undefined) return;
      const kept = rawLindonItems(raw);
      if (kept === null) return;
      const taken = new Set(kept.map((row) => (typeof row.id === 'string' ? row.id : '')));
      items = [...visible.filter((item) => !taken.has(item.id)).map(serializeItem), ...kept];
    }
    store.setItem(INTERIOR_STORAGE_KEY, JSON.stringify({ version: INTERIOR_STATE_VERSION, items }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}
