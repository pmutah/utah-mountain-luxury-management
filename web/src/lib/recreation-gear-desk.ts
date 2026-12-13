/**
 * Owner game room, outdoor recreation, and guest amenity gear desk.
 *
 * River (Provo Canyon) keeps the heated game garage, Recreation Wing
 * entertainment, Main Lodge board games and card sets, outdoor deck hardware,
 * and canyon gear-rack / boot-staging hooks. River has no pool table, no arcade,
 * and no fenced yard.
 * Ranch (Lindon foothills) keeps the game room pool table and arcade, the
 * board-game and puzzle shelf, fenced-yard lawn games, pergola seating, and
 * the brick fireplace. Ranch has no barrel sauna, septic, EV charger, or
 * riverbank.
 * Lindon (Brandon's house) keeps board games and family puzzles, covered porch
 * seating, fenced-yard lawn games, and the stone fireplace. Lindon has no game
 * room, pool table, arcade, hot tub, barrel sauna, septic, or EV charger.
 *
 * Starter rows stay unverified. The audit and replacement log starts empty.
 * A partner session passes `hideLindon`. Those saves leave Lindon rows on disk
 * under `uml-recreation-gear-v1` and omit them from the desk, the brief, and
 * exports. This desk does not compute a management fee or a partner split.
 */

export const RECREATION_GEAR_STORAGE_KEY = 'uml-recreation-gear-v1';
export const RECREATION_GEAR_VERSION = 1;
export const BOARD_GAME_CADENCE_DAYS = 30;
export const YARD_GAME_CADENCE_DAYS = 60;
export const HARDWARE_CADENCE_DAYS = 90;
export const GEAR_LABEL_LIMIT = 140;
export const GEAR_ZONE_LIMIT = 120;
export const GEAR_NOTE_LIMIT = 400;
export const GEAR_CADENCE_MAX = 3650;
export const GEAR_COST_MAX = 100000;
export const GEAR_CUSTOM_MAX = 80;
export const GEAR_LOG_MAX = 240;
export const RECREATION_HONESTY_NOTICE =
  'Gear stays unverified until an owner records a real audit. The audit and replacement log starts empty. This desk does not store door codes, Wi-Fi passwords, vendor phone numbers, purchase dates, or made-up counts, brands, or prices.';

export const RECREATION_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type RecreationHouseId = (typeof RECREATION_HOUSES)[number];

export const RECREATION_CATEGORIES = [
  'pool_table_arcade',
  'board_games',
  'garage_rec_wing',
  'fenced_yard_games',
  'patio_hearth_gear',
] as const;
export type RecreationCategory = (typeof RECREATION_CATEGORIES)[number];

export const RECREATION_RECORDED_STATUSES = ['unverified', 'ready', 'missing_parts', 'needs_replacement'] as const;
export type RecreationRecordedStatus = (typeof RECREATION_RECORDED_STATUSES)[number];

export const RECREATION_STATUSES = ['unverified', 'ready', 'missing_parts', 'needs_replacement', 'overdue'] as const;
export type RecreationGearStatus = (typeof RECREATION_STATUSES)[number];

export const RECREATION_AUDIT_RESULTS = ['ready', 'missing_parts', 'needs_replacement'] as const;
export type RecreationAuditResult = (typeof RECREATION_AUDIT_RESULTS)[number];

export const RECREATION_LOG_KINDS = ['missing_pieces', 'replacement'] as const;
export type RecreationLogKind = (typeof RECREATION_LOG_KINDS)[number];

export const HOUSE_LABEL: Record<RecreationHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<RecreationHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_AREA: Record<RecreationHouseId, string> = {
  river:
    'Heated game garage and Recreation Wing entertainment gear, Main Lodge board games and card sets, outdoor deck seating, umbrella, and table hardware, and canyon gear-rack and boot-staging hooks.',
  ranch:
    'Game room pool table and arcade, board-game and puzzle shelf, fenced yard lawn-game sets, pergola patio seating hardware, and brick-fireplace screen and tools.',
  lindon:
    'Board-game and family puzzle shelf, covered porch seating hardware, fenced yard lawn-game gear, and stone fireplace screen and tools.',
};

export const CATEGORY_LABEL: Record<RecreationCategory, string> = {
  pool_table_arcade: 'Pool table and arcade',
  board_games: 'Board games and cards',
  garage_rec_wing: 'Game garage and Rec Wing',
  fenced_yard_games: 'Fenced yard games',
  patio_hearth_gear: 'Patio and hearth gear',
};

export const STATUS_LABEL: Record<RecreationGearStatus, string> = {
  unverified: 'Unverified',
  ready: 'Ready',
  missing_parts: 'Missing parts',
  needs_replacement: 'Needs replacement',
  overdue: 'Overdue',
};

export const LOG_KIND_LABEL: Record<RecreationLogKind, string> = {
  missing_pieces: 'Missing pieces',
  replacement: 'Replacement',
};

export type RecreationGearItem = {
  id: string;
  house: RecreationHouseId;
  category: RecreationCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  lastAuditedIso: string | null;
  status: RecreationRecordedStatus;
  notes: string;
  custom: boolean;
};

export type RecreationGearLog = {
  id: string;
  house: RecreationHouseId;
  category: RecreationCategory;
  kind: RecreationLogKind;
  itemId: string | null;
  label: string;
  loggedIso: string | null;
  costUsd: number | null;
  notes: string;
};

export type RecreationState = {
  version: typeof RECREATION_GEAR_VERSION;
  items: RecreationGearItem[];
  logs: RecreationGearLog[];
};

export type RecreationOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type RecreationQuery = RecreationOptions & {
  house?: RecreationHouseId | 'all';
  category?: RecreationCategory | 'all';
};

export type RecreationItemDraft = {
  house: string;
  category: string;
  zone: string;
  label: string;
  cadenceDays?: number | string | null;
  notes?: string | null;
};

export type RecreationLogDraft = {
  house: string;
  category: string;
  kind: string;
  label: string;
  notes?: string | null;
  costUsd?: number | string | null;
  loggedIso?: string | null;
  itemId?: string | null;
};

export type RecreationRefusal = 'hidden' | 'invalid' | 'amenity' | 'protected' | 'not_found' | 'house_rule';

export type RecreationWriteResult =
  | { ok: true; state: RecreationState; id: string }
  | { ok: false; reason: RecreationRefusal; state: RecreationState };

export type RecreationEvaluation = {
  status: RecreationGearStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysPastDue: number | null;
};

export type ListedRecreationItem = {
  id: string;
  house: RecreationHouseId;
  category: RecreationCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  lastAuditedIso: string | null;
  recordedStatus: RecreationRecordedStatus;
  status: RecreationGearStatus;
  notes: string;
  custom: boolean;
  nextDueIso: string | null;
  daysSince: number | null;
  daysPastDue: number | null;
  houseLabel: string;
  categoryLabel: string;
  statusLabel: string;
};

export type ListedRecreationLog = RecreationGearLog & {
  houseLabel: string;
  categoryLabel: string;
  kindLabel: string;
};

export type RecreationKpis = {
  total: number;
  unverified: number;
  ready: number;
  missingParts: number;
  needsReplacement: number;
  overdue: number;
  logCount: number;
};

/** Storage with getItem and setItem. Tests pass an in-memory store. */
export type RecreationStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<RecreationHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<RecreationCategory, number> = {
  pool_table_arcade: 0,
  board_games: 1,
  garage_rec_wing: 2,
  fenced_yard_games: 3,
  patio_hearth_gear: 4,
};
const DAY_MS = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ITEM_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;
const COST_TEXT = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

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
  /\bpool[-\s]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bfenced\s+yards?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bbrick[-\s]?fireplaces?\b/gi,
  /\bstone[-\s]?fireplaces?\b/gi,
  /\bcovered\s+porch(?:es)?\b/gi,
  /\bpergolas?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverbanks?\b/gi,
  /\bprovo\s+river\b/gi,
  /\bheated\s+game\s+garages?\b/gi,
  /\bgame\s+garages?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\bmain\s+lodges?\b/gi,
  /\bstone[-\s]?fireplaces?\b/gi,
  /\bcovered\s+porch(?:es)?\b/gi,
  /\bcanyon\s+gear[-\s]?racks?\b/gi,
  /\bboot[-\s]?staging\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  /\bgame\s+rooms?\b/gi,
  /\bpool[-\s]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bheated\s+game\s+garages?\b/gi,
  /\bgame\s+garages?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\bmain\s+lodges?\b/gi,
  /\bbrick[-\s]?fireplaces?\b/gi,
  /\bpergolas?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverbanks?\b/gi,
  /\bprovo\s+river\b/gi,
  /\bcanyon\s+gear[-\s]?racks?\b/gi,
  /\bboot[-\s]?staging\b/gi,
];

const AMENITY: Record<RecreationHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

const RIVER_RANCH_LEAD =
  'River keeps a heated game garage, Recreation Wing entertainment, Main Lodge board games, deck hardware, and canyon gear-rack hooks, with no pool table, arcade, or fenced yard. Ranch keeps a game room pool table and arcade, a puzzle shelf, fenced yard lawn games, pergola seating, and a brick fireplace, with no barrel sauna, septic, EV charger, or riverbank.';

function starterItem(
  id: string,
  house: RecreationHouseId,
  category: RecreationCategory,
  zone: string,
  label: string,
): RecreationGearItem {
  return Object.freeze({
    id,
    house,
    category,
    zone,
    label,
    cadenceDays: defaultRecreationCadence(category),
    lastAuditedIso: null,
    status: 'unverified',
    notes: '',
    custom: false,
  });
}

export const RECREATION_GEAR_STARTERS: readonly RecreationGearItem[] = Object.freeze([
  starterItem(
    'river:game-garage-gear',
    'river',
    'garage_rec_wing',
    'Heated game garage',
    'Confirm heated game garage entertainment gear is present and working',
  ),
  starterItem(
    'river:rec-wing-gear',
    'river',
    'garage_rec_wing',
    'Recreation Wing',
    'Confirm Recreation Wing entertainment gear is present and working',
  ),
  starterItem(
    'river:gear-rack-hooks',
    'river',
    'garage_rec_wing',
    'Canyon gear rack',
    'Confirm canyon gear-rack and boot-staging hooks are present',
  ),
  starterItem(
    'river:lodge-board-games',
    'river',
    'board_games',
    'Main Lodge',
    'Confirm Main Lodge board games and card sets are complete',
  ),
  starterItem(
    'river:deck-hardware',
    'river',
    'patio_hearth_gear',
    'Outdoor deck',
    'Confirm outdoor deck seating, umbrella, and table hardware',
  ),
  starterItem(
    'ranch:pool-table',
    'ranch',
    'pool_table_arcade',
    'Game room',
    'Confirm pool table cues, tips, chalk, rack, ball-set completeness, and felt condition',
  ),
  starterItem(
    'ranch:arcade',
    'ranch',
    'pool_table_arcade',
    'Game room',
    'Confirm arcade joysticks, buttons, screen, and power',
  ),
  starterItem(
    'ranch:board-puzzles',
    'ranch',
    'board_games',
    'Puzzle shelf',
    'Confirm board-game and puzzle shelf completeness',
  ),
  starterItem(
    'ranch:yard-games',
    'ranch',
    'fenced_yard_games',
    'Fenced yard',
    'Confirm fenced yard lawn-game sets are complete',
  ),
  starterItem(
    'ranch:pergola-seating',
    'ranch',
    'patio_hearth_gear',
    'Pergola patio',
    'Confirm pergola patio seating hardware',
  ),
  starterItem(
    'ranch:brick-hearth',
    'ranch',
    'patio_hearth_gear',
    'Brick fireplace',
    'Confirm brick-fireplace screen and tools',
  ),
  starterItem(
    'lindon:board-puzzles',
    'lindon',
    'board_games',
    'Family shelf',
    'Confirm board-game and family puzzle shelf completeness',
  ),
  starterItem(
    'lindon:porch-seating',
    'lindon',
    'patio_hearth_gear',
    'Covered porch',
    'Confirm covered porch seating hardware',
  ),
  starterItem(
    'lindon:yard-games',
    'lindon',
    'fenced_yard_games',
    'Fenced yard',
    'Confirm fenced yard lawn-game gear is complete',
  ),
  starterItem(
    'lindon:stone-hearth',
    'lindon',
    'patio_hearth_gear',
    'Stone fireplace',
    'Confirm stone fireplace screen and tools',
  ),
]);

const STARTER_BY_ID = new Map(RECREATION_GEAR_STARTERS.map((row) => [row.id, row]));
const STARTER_IDS = new Set(STARTER_BY_ID.keys());

export function visibleRecreationHouses(hideLindon = false): RecreationHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

/** Pool table and arcade are Ranch only. The game garage is River only. A fenced yard is Ranch and Lindon only. */
export function recreationCategoryAllowed(house: RecreationHouseId, category: RecreationCategory): boolean {
  if (category === 'pool_table_arcade') return house === 'ranch';
  if (category === 'garage_rec_wing') return house === 'river';
  if (category === 'fenced_yard_games') return house === 'ranch' || house === 'lindon';
  return category === 'board_games' || category === 'patio_hearth_gear';
}

export function categoriesForHouse(house: RecreationHouseId): RecreationCategory[] {
  return RECREATION_CATEGORIES.filter((category) => recreationCategoryAllowed(house, category));
}

export function defaultRecreationCadence(category: RecreationCategory): number {
  if (category === 'board_games') return BOARD_GAME_CADENCE_DAYS;
  if (category === 'fenced_yard_games') return YARD_GAME_CADENCE_DAYS;
  return HARDWARE_CADENCE_DAYS;
}

export function recreationDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return `Owner turnover audit for guest entertainment and outdoor recreation gear at the Provo Canyon River House and Utah Mountain Ranch. ${RIVER_RANCH_LEAD} Rows stay unverified until an owner records an audit.`;
  }
  return `Owner turnover audit for guest entertainment and outdoor recreation gear at the Provo Canyon River House, Utah Mountain Ranch, and Lindon House. ${RIVER_RANCH_LEAD} Lindon keeps a board-game and family puzzle shelf, covered porch seating, fenced yard lawn games, and a stone fireplace, with no game room, pool table, arcade, hot tub, barrel sauna, septic, or EV charger. Rows stay unverified until an owner records an audit.`;
}

export function isRecreationHouse(value: unknown): value is RecreationHouseId {
  return typeof value === 'string' && (RECREATION_HOUSES as readonly string[]).includes(value);
}

export function isRecreationCategory(value: unknown): value is RecreationCategory {
  return typeof value === 'string' && (RECREATION_CATEGORIES as readonly string[]).includes(value);
}

export function isRecreationDay(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function resolveRecreationToday(todayIso?: string | null): string {
  if (typeof todayIso === 'string' && isRecreationDay(todayIso)) return todayIso;
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAuditResult(value: unknown): value is RecreationAuditResult {
  return value === 'ready' || value === 'missing_parts' || value === 'needs_replacement';
}

function isLogKind(value: unknown): value is RecreationLogKind {
  return value === 'missing_pieces' || value === 'replacement';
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

/** Add whole UTC days. Leap days follow the UTC calendar, not the local timezone. */
export function recreationNextDueIso(lastAuditedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastAuditedIso !== 'string' || !isRecreationDay(lastAuditedIso)) return null;
  if (!Number.isInteger(cadenceDays) || cadenceDays < 1 || cadenceDays > GEAR_CADENCE_MAX) return null;
  const match = ISO_DAY.exec(lastAuditedIso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month - 1, day + cadenceDays)).toISOString().slice(0, 10);
}

function normalizeCadence(value: unknown, category: RecreationCategory): number {
  const cadence = typeof value === 'number' ? value : Number(value);
  if (Number.isInteger(cadence) && cadence >= 1 && cadence <= GEAR_CADENCE_MAX) return cadence;
  return defaultRecreationCadence(category);
}

function normalizeDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || !isRecreationDay(trimmed)) return null;
  return trimmed;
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
  return patterns.some((pattern) => new RegExp(pattern.source, pattern.flags.replaceAll('g', '')).test(text));
}

export function recreationAmenityForbidden(house: RecreationHouseId, text: string): boolean {
  if (!isRecreationHouse(house) || typeof text !== 'string' || text.trim() === '') return false;
  return matchesAny(text, AMENITY[house]);
}

/** Strip phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities. */
export function scrubRecreationText(note: unknown, house: RecreationHouseId, max = GEAR_NOTE_LIMIT): string {
  if (typeof note !== 'string' || !isRecreationHouse(house)) return '';
  const limit = Number.isInteger(max) && max > 0 ? max : GEAR_NOTE_LIMIT;
  const cleaned = tidy(applyPatterns(note, [...SECRET_PATTERNS, ...AMENITY[house]]));
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

function redactLindonText(text: string, hideLindon: boolean): string {
  if (!hideLindon || !text) return text;
  return tidy(text.replace(/\blindon(?:'s|’s)?\b/gi, ' '));
}

function redactLindonDocument(text: string, hideLindon: boolean): string {
  if (!hideLindon) return text;
  return text
    .split('\n')
    .map((line) => tidy(line.replace(/\blindon(?:'s|’s)?\b/gi, ' ')))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

/**
 * UTC cadence. No audit date stays unverified. Missing parts and replacement
 * win over the calendar. Overdue begins the UTC day after nextDueIso.
 * On the due day the row is still ready.
 */
export function evaluateRecreationItem(
  item: Pick<RecreationGearItem, 'lastAuditedIso' | 'status' | 'cadenceDays' | 'category'>,
  todayIso: string,
): RecreationEvaluation {
  const audited = typeof item.lastAuditedIso === 'string' && isRecreationDay(item.lastAuditedIso) ? item.lastAuditedIso : null;
  if (!audited) return { status: 'unverified', nextDueIso: null, daysSince: null, daysPastDue: null };
  const category = isRecreationCategory(item.category) ? item.category : 'board_games';
  const cadence = normalizeCadence(item.cadenceDays, category);
  const nextDueIso = recreationNextDueIso(audited, cadence);
  const recorded: RecreationAuditResult = isAuditResult(item.status) ? item.status : 'ready';
  if (!isRecreationDay(todayIso)) {
    return { status: recorded, nextDueIso, daysSince: null, daysPastDue: null };
  }
  const elapsed = utcDaysBetween(audited, todayIso);
  const daysSince = elapsed < 0 ? 0 : elapsed;
  if (recorded === 'missing_parts' || recorded === 'needs_replacement') {
    return { status: recorded, nextDueIso, daysSince, daysPastDue: null };
  }
  if (nextDueIso && utcDaysBetween(nextDueIso, todayIso) > 0) {
    return { status: 'overdue', nextDueIso, daysSince, daysPastDue: utcDaysBetween(nextDueIso, todayIso) };
  }
  return { status: 'ready', nextDueIso, daysSince, daysPastDue: 0 };
}

function cloneStarter(row: RecreationGearItem): RecreationGearItem {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastAuditedIso: null,
    status: 'unverified',
    notes: '',
    custom: false,
  };
}

function recordedFrom(value: unknown, lastAuditedIso: string | null): RecreationRecordedStatus {
  if (!lastAuditedIso) return 'unverified';
  if (value === 'overdue') return 'ready';
  if (value === 'missing_parts' || value === 'needs_replacement' || value === 'ready') return value;
  return 'ready';
}

function readCost(value: unknown): number | null | 'bad' {
  if (value == null) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
  if (!text || !COST_TEXT.test(text)) return 'bad';
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount > GEAR_COST_MAX) return 'bad';
  return amount;
}

function sanitizeCustom(row: Record<string, unknown>): RecreationGearItem | null {
  if (typeof row.id !== 'string' || !ITEM_ID.test(row.id) || STARTER_IDS.has(row.id)) return null;
  if (row.custom === false) return null;
  if (!isRecreationHouse(row.house) || !isRecreationCategory(row.category)) return null;
  if (!recreationCategoryAllowed(row.house, row.category)) return null;
  const zoneRaw = readPlain(row.zone);
  const labelRaw = readPlain(row.label);
  const notesRaw = readPlain(row.notes);
  if (!zoneRaw || !labelRaw) return null;
  if (zoneRaw.length > GEAR_ZONE_LIMIT || labelRaw.length > GEAR_LABEL_LIMIT || notesRaw.length > GEAR_NOTE_LIMIT) return null;
  if (recreationAmenityForbidden(row.house, `${zoneRaw}\n${labelRaw}`)) return null;
  const zone = scrubRecreationText(zoneRaw, row.house, GEAR_ZONE_LIMIT);
  const label = scrubRecreationText(labelRaw, row.house, GEAR_LABEL_LIMIT);
  const notes = scrubRecreationText(notesRaw, row.house, GEAR_NOTE_LIMIT);
  if (zone.length < 2 || label.length < 3) return null;
  const lastAuditedIso = normalizeDay(row.lastAuditedIso);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone,
    label,
    cadenceDays: normalizeCadence(row.cadenceDays, row.category),
    lastAuditedIso,
    status: recordedFrom(row.status, lastAuditedIso),
    notes,
    custom: true,
  };
}

function sanitizeLog(row: Record<string, unknown>, items: readonly RecreationGearItem[]): RecreationGearLog | null {
  if (!isRecreationHouse(row.house) || !isRecreationCategory(row.category) || !isLogKind(row.kind)) return null;
  if (!recreationCategoryAllowed(row.house, row.category)) return null;
  if (typeof row.id !== 'string' || !ITEM_ID.test(row.id) || !row.id.startsWith(`${row.house}:`)) return null;
  const labelRaw = readPlain(row.label);
  const notesRaw = readPlain(row.notes);
  if (labelRaw.length < 3 || labelRaw.length > GEAR_LABEL_LIMIT || notesRaw.length > GEAR_NOTE_LIMIT) return null;
  if (recreationAmenityForbidden(row.house, `${labelRaw}\n${notesRaw}`)) return null;
  const label = scrubRecreationText(labelRaw, row.house, GEAR_LABEL_LIMIT);
  if (label.length < 3) return null;
  const cost = readCost(row.costUsd);
  let itemId: string | null = null;
  if (typeof row.itemId === 'string' && ITEM_ID.test(row.itemId)) {
    const linked = items.find((item) => item.id === row.itemId);
    if (linked && linked.house === row.house && linked.category === row.category) itemId = linked.id;
  }
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    kind: row.kind,
    itemId,
    label,
    loggedIso: normalizeDay(row.loggedIso),
    costUsd: cost === 'bad' ? null : cost,
    notes: scrubRecreationText(notesRaw, row.house, GEAR_NOTE_LIMIT),
  };
}

function compareLogs(a: RecreationGearLog, b: RecreationGearLog): number {
  const aIso = a.loggedIso ?? '';
  const bIso = b.loggedIso ?? '';
  if (aIso !== bIso) return aIso < bIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

export function sanitizeRecreationState(state: unknown): RecreationState {
  const itemsIn = isRecord(state) && Array.isArray(state.items) ? state.items : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastAuditedIso: string | null; status: RecreationRecordedStatus; notes: string }>();
  const customs: RecreationGearItem[] = [];
  const seenCustom = new Set<string>();
  for (const row of itemsIn) {
    if (!isRecord(row) || typeof row.id !== 'string') continue;
    if (STARTER_IDS.has(row.id)) {
      const starter = STARTER_BY_ID.get(row.id);
      if (!starter) continue;
      const lastAuditedIso = normalizeDay(row.lastAuditedIso);
      overlays.set(row.id, {
        lastAuditedIso,
        status: recordedFrom(row.status, lastAuditedIso),
        notes: scrubRecreationText(row.notes, starter.house, GEAR_NOTE_LIMIT),
      });
      continue;
    }
    if (customs.length >= GEAR_CUSTOM_MAX || seenCustom.has(row.id)) continue;
    const custom = sanitizeCustom(row);
    if (!custom) continue;
    seenCustom.add(custom.id);
    customs.push(custom);
  }
  const items = [
    ...RECREATION_GEAR_STARTERS.map((starter) => {
      const copy = cloneStarter(starter);
      const overlay = overlays.get(starter.id);
      if (!overlay) return copy;
      copy.lastAuditedIso = overlay.lastAuditedIso;
      copy.status = overlay.status;
      copy.notes = overlay.notes;
      return copy;
    }),
    ...customs,
  ];
  const seenLogs = new Set<string>();
  const logs: RecreationGearLog[] = [];
  for (const row of logsIn) {
    if (!isRecord(row) || logs.length >= GEAR_LOG_MAX) continue;
    const log = sanitizeLog(row, items);
    if (!log || seenLogs.has(log.id)) continue;
    seenLogs.add(log.id);
    logs.push(log);
  }
  logs.sort(compareLogs);
  return { version: RECREATION_GEAR_VERSION, items, logs };
}

export function projectRecreationState(state: RecreationState | null | undefined, opts?: { hideLindon?: boolean }): RecreationState {
  const clean = sanitizeRecreationState(state);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: RECREATION_GEAR_VERSION,
    items: clean.items.filter((item) => item.house !== 'lindon'),
    logs: clean.logs.filter((log) => log.house !== 'lindon'),
  };
}

export function starterRecreationState(opts?: { hideLindon?: boolean }): RecreationState {
  return projectRecreationState(
    {
      version: RECREATION_GEAR_VERSION,
      items: RECREATION_GEAR_STARTERS.map(cloneStarter),
      logs: [],
    },
    opts,
  );
}

function viewOf(state: RecreationState, opts?: RecreationOptions): RecreationState {
  return projectRecreationState(state, { hideLindon: opts?.hideLindon === true });
}

function fail(state: RecreationState, reason: RecreationRefusal, opts?: RecreationOptions): RecreationWriteResult {
  return { ok: false, reason, state: viewOf(state, opts) };
}

function stampDay(opts?: RecreationOptions): string | RecreationRefusal {
  if (opts?.todayIso !== undefined && !isRecreationDay(opts.todayIso)) return 'invalid';
  return resolveRecreationToday(opts?.todayIso);
}

function findItem(state: RecreationState, id: string): RecreationGearItem | undefined {
  return state.items.find((item) => item.id === id);
}

export function auditRecreationItem(
  state: RecreationState | null | undefined,
  id: string,
  result: RecreationAuditResult,
  opts?: RecreationOptions,
): RecreationWriteResult {
  const clean = sanitizeRecreationState(state);
  if (!isAuditResult(result)) return fail(clean, 'invalid', opts);
  const today = stampDay(opts);
  if (today === 'invalid') return fail(clean, 'invalid', opts);
  const current = findItem(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!recreationCategoryAllowed(current.house, current.category)) return fail(clean, 'house_rule', opts);
  const items = clean.items.map((item) => (item.id === id ? { ...item, lastAuditedIso: today, status: result } : item));
  const next = viewOf({ version: RECREATION_GEAR_VERSION, items, logs: clean.logs }, opts);
  return { ok: true, id, state: next };
}

export function setRecreationNote(
  state: RecreationState | null | undefined,
  id: string,
  note: string,
  opts?: RecreationOptions,
): RecreationWriteResult {
  const clean = sanitizeRecreationState(state);
  const current = findItem(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  const raw = readPlain(note);
  if (raw.length > GEAR_NOTE_LIMIT) return fail(clean, 'invalid', opts);
  if (recreationAmenityForbidden(current.house, raw)) return fail(clean, 'amenity', opts);
  const notes = scrubRecreationText(raw, current.house, GEAR_NOTE_LIMIT);
  const items = clean.items.map((item) => (item.id === id ? { ...item, notes } : item));
  return { ok: true, id, state: viewOf({ version: RECREATION_GEAR_VERSION, items, logs: clean.logs }, opts) };
}

function nextCustomId(items: readonly RecreationGearItem[], house: RecreationHouseId): string {
  const taken = new Set(items.map((item) => item.id));
  let n = 1;
  let id = `custom:${house}:${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `custom:${house}:${n}`;
  }
  return id;
}

export function addRecreationItem(
  state: RecreationState | null | undefined,
  draft: RecreationItemDraft,
  opts?: RecreationOptions,
): RecreationWriteResult {
  const clean = sanitizeRecreationState(state);
  if (!isRecreationHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isRecreationCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!recreationCategoryAllowed(draft.house, draft.category)) return fail(clean, 'house_rule', opts);
  if (clean.items.filter((item) => item.custom).length >= GEAR_CUSTOM_MAX) return fail(clean, 'invalid', opts);
  const zoneRaw = readPlain(draft.zone);
  const labelRaw = readPlain(draft.label);
  const notesRaw = readPlain(draft.notes);
  if (zoneRaw.length < 2 || labelRaw.length < 3) return fail(clean, 'invalid', opts);
  if (zoneRaw.length > GEAR_ZONE_LIMIT || labelRaw.length > GEAR_LABEL_LIMIT || notesRaw.length > GEAR_NOTE_LIMIT) {
    return fail(clean, 'invalid', opts);
  }
  if (recreationAmenityForbidden(draft.house, `${zoneRaw}\n${labelRaw}\n${notesRaw}`)) return fail(clean, 'amenity', opts);
  let cadenceDays = defaultRecreationCadence(draft.category);
  if (draft.cadenceDays !== undefined && draft.cadenceDays !== null && `${draft.cadenceDays}`.trim() !== '') {
    const parsed = typeof draft.cadenceDays === 'number' ? draft.cadenceDays : Number(String(draft.cadenceDays).trim());
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > GEAR_CADENCE_MAX) return fail(clean, 'invalid', opts);
    cadenceDays = parsed;
  }
  const zone = scrubRecreationText(zoneRaw, draft.house, GEAR_ZONE_LIMIT);
  const label = scrubRecreationText(labelRaw, draft.house, GEAR_LABEL_LIMIT);
  const notes = scrubRecreationText(notesRaw, draft.house, GEAR_NOTE_LIMIT);
  if (zone.length < 2 || label.length < 3) return fail(clean, 'invalid', opts);
  const id = nextCustomId(clean.items, draft.house);
  const item: RecreationGearItem = {
    id,
    house: draft.house,
    category: draft.category,
    zone,
    label,
    cadenceDays,
    lastAuditedIso: null,
    status: 'unverified',
    notes,
    custom: true,
  };
  return {
    ok: true,
    id,
    state: viewOf({ version: RECREATION_GEAR_VERSION, items: [...clean.items, item], logs: clean.logs }, opts),
  };
}

export function removeRecreationItem(
  state: RecreationState | null | undefined,
  id: string,
  opts?: RecreationOptions,
): RecreationWriteResult {
  const clean = sanitizeRecreationState(state);
  const current = findItem(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!current.custom || STARTER_IDS.has(current.id)) return fail(clean, 'protected', opts);
  const logs = clean.logs.map((log) => (log.itemId === id ? { ...log, itemId: null } : log));
  return {
    ok: true,
    id,
    state: viewOf(
      { version: RECREATION_GEAR_VERSION, items: clean.items.filter((item) => item.id !== id), logs },
      opts,
    ),
  };
}

function nextLogId(logs: readonly RecreationGearLog[], house: RecreationHouseId): string {
  const taken = new Set(logs.map((log) => log.id));
  let n = 1;
  let id = `${house}:log-${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `${house}:log-${n}`;
  }
  return id;
}

export function addRecreationLog(
  state: RecreationState | null | undefined,
  draft: RecreationLogDraft,
  opts?: RecreationOptions,
): RecreationWriteResult {
  const clean = sanitizeRecreationState(state);
  if (opts?.hideLindon === true && (draft.house === 'lindon' || (typeof draft.itemId === 'string' && draft.itemId.startsWith('lindon:')))) {
    return fail(clean, 'hidden', opts);
  }
  if (!isRecreationHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (!isRecreationCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!recreationCategoryAllowed(draft.house, draft.category)) return fail(clean, 'house_rule', opts);
  if (!isLogKind(draft.kind)) return fail(clean, 'invalid', opts);
  if (clean.logs.length >= GEAR_LOG_MAX) return fail(clean, 'invalid', opts);
  const labelRaw = readPlain(draft.label);
  const notesRaw = readPlain(draft.notes);
  if (labelRaw.length < 3 || labelRaw.length > GEAR_LABEL_LIMIT || notesRaw.length > GEAR_NOTE_LIMIT) return fail(clean, 'invalid', opts);
  if (recreationAmenityForbidden(draft.house, `${labelRaw}\n${notesRaw}`)) return fail(clean, 'amenity', opts);
  const cost = readCost(draft.costUsd);
  if (cost === 'bad') return fail(clean, 'invalid', opts);
  let loggedIso: string | null;
  if (draft.loggedIso === undefined || draft.loggedIso == null || draft.loggedIso.trim() === '') {
    const today = stampDay(opts);
    if (today === 'invalid') return fail(clean, 'invalid', opts);
    loggedIso = today;
  } else if (!isRecreationDay(draft.loggedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    loggedIso = draft.loggedIso.trim();
  }
  let itemId: string | null = null;
  if (draft.itemId != null && `${draft.itemId}`.trim() !== '') {
    const linked = findItem(clean, String(draft.itemId));
    if (!linked || linked.house !== draft.house) return fail(clean, 'not_found', opts);
    if (linked.category !== draft.category) return fail(clean, 'house_rule', opts);
    itemId = linked.id;
  }
  const label = scrubRecreationText(labelRaw, draft.house, GEAR_LABEL_LIMIT);
  if (label.length < 3) return fail(clean, 'invalid', opts);
  const log: RecreationGearLog = {
    id: nextLogId(clean.logs, draft.house),
    house: draft.house,
    category: draft.category,
    kind: draft.kind,
    itemId,
    label,
    loggedIso,
    costUsd: cost,
    notes: scrubRecreationText(notesRaw, draft.house, GEAR_NOTE_LIMIT),
  };
  const logs = [...clean.logs, log].sort(compareLogs);
  return { ok: true, id: log.id, state: viewOf({ version: RECREATION_GEAR_VERSION, items: clean.items, logs }, opts) };
}

export function removeRecreationLog(
  state: RecreationState | null | undefined,
  id: string,
  opts?: RecreationOptions,
): RecreationWriteResult {
  const clean = sanitizeRecreationState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  const current = clean.logs.find((log) => log.id === id);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  return {
    ok: true,
    id,
    state: viewOf(
      { version: RECREATION_GEAR_VERSION, items: clean.items, logs: clean.logs.filter((log) => log.id !== id) },
      opts,
    ),
  };
}

export function resetVisibleRecreation(state: RecreationState | null | undefined, opts?: { hideLindon?: boolean }): RecreationState {
  const hide = opts?.hideLindon === true;
  const houses = new Set(visibleRecreationHouses(hide));
  const fresh = RECREATION_GEAR_STARTERS.filter((row) => houses.has(row.house)).map(cloneStarter);
  const clean = sanitizeRecreationState(state);
  const hiddenItems = hide ? clean.items.filter((item) => item.house === 'lindon') : [];
  const hiddenLogs = hide ? clean.logs.filter((log) => log.house === 'lindon') : [];
  return projectRecreationState(
    { version: RECREATION_GEAR_VERSION, items: [...fresh, ...hiddenItems], logs: hiddenLogs },
    { hideLindon: hide },
  );
}

function selectedHouse(query: RecreationQuery): RecreationHouseId | 'all' | 'none' {
  if (query.hideLindon === true && query.house === 'lindon') return 'none';
  if (query.house && query.house !== 'all' && isRecreationHouse(query.house)) return query.house;
  if (query.house && query.house !== 'all') return 'none';
  return 'all';
}

function queryToday(query: RecreationQuery): string {
  return resolveRecreationToday(query.todayIso);
}

function sortItems(rows: ListedRecreationItem[]): ListedRecreationItem[] {
  return [...rows].sort((a, b) => {
    const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
    if (houseDelta !== 0) return houseDelta;
    const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
    if (categoryDelta !== 0) return categoryDelta;
    if (a.custom !== b.custom) return a.custom ? 1 : -1;
    return a.label.localeCompare(b.label);
  });
}

export function listRecreationItems(state: RecreationState | null | undefined, query: RecreationQuery = {}): ListedRecreationItem[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  const hide = query.hideLindon === true;
  const today = queryToday(query);
  const category = query.category && query.category !== 'all' && isRecreationCategory(query.category) ? query.category : 'all';
  const rows = projectRecreationState(state, { hideLindon: hide }).items.filter((item) => {
    if (house !== 'all' && item.house !== house) return false;
    if (category !== 'all' && item.category !== category) return false;
    return true;
  });
  return sortItems(
    rows.map((item) => {
      const evaluation = evaluateRecreationItem(item, today);
      return {
        id: item.id,
        house: item.house,
        category: item.category,
        zone: redactLindonText(item.zone, hide),
        label: redactLindonText(item.label, hide),
        cadenceDays: item.cadenceDays,
        lastAuditedIso: item.lastAuditedIso,
        recordedStatus: item.status,
        status: evaluation.status,
        notes: redactLindonText(item.notes, hide),
        custom: item.custom,
        nextDueIso: evaluation.nextDueIso,
        daysSince: evaluation.daysSince,
        daysPastDue: evaluation.daysPastDue,
        houseLabel: redactLindonText(HOUSE_LABEL[item.house], hide),
        categoryLabel: CATEGORY_LABEL[item.category],
        statusLabel: STATUS_LABEL[evaluation.status],
      };
    }),
  );
}

export function listRecreationLogs(state: RecreationState | null | undefined, query: RecreationQuery = {}): ListedRecreationLog[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  const hide = query.hideLindon === true;
  const category = query.category && query.category !== 'all' && isRecreationCategory(query.category) ? query.category : 'all';
  return projectRecreationState(state, { hideLindon: hide })
    .logs.filter((log) => (house === 'all' || log.house === house) && (category === 'all' || log.category === category))
    .map((log) => ({
      ...log,
      label: redactLindonText(log.label, hide),
      notes: redactLindonText(log.notes, hide),
      houseLabel: redactLindonText(HOUSE_LABEL[log.house], hide),
      categoryLabel: CATEGORY_LABEL[log.category],
      kindLabel: LOG_KIND_LABEL[log.kind],
    }));
}

export function recreationKpis(state: RecreationState | null | undefined, query: RecreationQuery = {}): RecreationKpis {
  const rows = listRecreationItems(state, query);
  return {
    total: rows.length,
    unverified: rows.filter((row) => row.status === 'unverified').length,
    ready: rows.filter((row) => row.status === 'ready').length,
    missingParts: rows.filter((row) => row.status === 'missing_parts').length,
    needsReplacement: rows.filter((row) => row.status === 'needs_replacement').length,
    overdue: rows.filter((row) => row.status === 'overdue').length,
    logCount: listRecreationLogs(state, query).length,
  };
}

function scopeLine(query: RecreationQuery): string {
  const house = selectedHouse(query);
  if (house === 'none') return 'Scope: no house is in this view.';
  const ids = house === 'all' ? visibleRecreationHouses(query.hideLindon === true) : [house];
  const names = ids.map((id) => HOUSE_LABEL[id]);
  if (names.length === 1) return `Scope: ${names[0]}.`;
  if (names.length === 2) return `Scope: ${names[0]} and ${names[1]}.`;
  return `Scope: ${names[0]}, ${names[1]}, and ${names[2]}.`;
}

export function formatRecreationBriefText(state: RecreationState | null | undefined, query: RecreationQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today };
  const rows = listRecreationItems(state, scoped);
  const logs = listRecreationLogs(state, scoped);
  const kpis = recreationKpis(state, scoped);
  const lines = [
    'Utah Mountain Luxury',
    'Recreation Gear Turnover Brief',
    `As of ${today}`,
    '',
    scopeLine(query),
    '',
    RECREATION_HONESTY_NOTICE,
    '',
    `Gear rows: ${kpis.total}`,
    `Unverified: ${kpis.unverified}`,
    `Ready: ${kpis.ready}`,
    `Missing parts: ${kpis.missingParts}`,
    `Needs replacement: ${kpis.needsReplacement}`,
    `Overdue: ${kpis.overdue}`,
    `Log rows: ${kpis.logCount}`,
    '',
  ];
  if (rows.length === 0) {
    lines.push('No gear rows are in this view.');
  } else {
    let last: RecreationHouseId | null = null;
    for (const row of rows) {
      if (row.house !== last) {
        if (last) lines.push('');
        lines.push(row.houseLabel);
        last = row.house;
      }
      lines.push(row.label);
      lines.push(
        `Zone: ${row.zone}. Category: ${row.categoryLabel}. Status: ${row.statusLabel}. Cadence: ${row.cadenceDays} days. Last audited: ${row.lastAuditedIso ?? 'not recorded'}. Next due: ${row.nextDueIso ?? 'not scheduled'}.`,
      );
      if (row.notes) lines.push(`Note: ${row.notes}`);
    }
  }
  lines.push('');
  lines.push('Audit and replacement log');
  if (logs.length === 0) {
    lines.push('No missing-piece or replacement logs yet.');
  } else {
    for (const log of logs) {
      const cost = log.costUsd == null ? 'cost not recorded' : `cost USD ${log.costUsd.toFixed(2)}`;
      lines.push(`${log.houseLabel}. ${log.kindLabel}. ${log.loggedIso ?? 'date not recorded'}. ${cost}.`);
      lines.push(log.label);
      if (log.notes) lines.push(`Note: ${log.notes}`);
    }
  }
  const body = `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
  return `${redactLindonDocument(body, query.hideLindon === true).trim()}\n`;
}

/** Quote commas, quotes, and line breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeRecreationCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replaceAll('"', '""')}"`;
  return cell;
}

const CSV_HEADER = [
  'record',
  'id',
  'house',
  'house_label',
  'category',
  'category_label',
  'zone',
  'label',
  'cadence_days',
  'last_audited',
  'next_due',
  'recorded_status',
  'status',
  'notes',
  'log_kind',
  'logged_iso',
  'cost_usd',
  'item_id',
];

export function exportRecreationCsv(state: RecreationState | null | undefined, query: RecreationQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today };
  const hide = query.hideLindon === true;
  const lines = [CSV_HEADER.join(',')];
  const push = (cells: string[]) => {
    lines.push(cells.map((cell) => escapeRecreationCsvCell(redactLindonText(cell, hide))).join(','));
  };
  for (const row of listRecreationItems(state, scoped)) {
    push([
      'item',
      row.id,
      row.house,
      row.houseLabel,
      row.category,
      row.categoryLabel,
      row.zone,
      row.label,
      String(row.cadenceDays),
      row.lastAuditedIso ?? '',
      row.nextDueIso ?? '',
      row.recordedStatus,
      row.status,
      row.notes,
      '',
      '',
      '',
      '',
    ]);
  }
  for (const log of listRecreationLogs(state, scoped)) {
    push([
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
      '',
      '',
      log.kind,
      log.notes,
      log.kind,
      log.loggedIso ?? '',
      log.costUsd == null ? '' : String(log.costUsd),
      log.itemId ?? '',
    ]);
  }
  return `${redactLindonDocument(`${lines.join('\n')}\n`, hide)}`;
}

export function exportRecreationJson(state: RecreationState | null | undefined, query: RecreationQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today };
  const hide = query.hideLindon === true;
  const rows = listRecreationItems(state, scoped);
  const logs = listRecreationLogs(state, scoped);
  const body = {
    version: RECREATION_GEAR_VERSION,
    title: 'Recreation Gear Turnover Brief',
    asOf: today,
    partnerView: hide,
    kpis: recreationKpis(state, scoped),
    items: rows.map((row) => ({
      id: row.id,
      house: row.house,
      houseLabel: row.houseLabel,
      category: row.category,
      categoryLabel: row.categoryLabel,
      zone: row.zone,
      label: row.label,
      cadenceDays: row.cadenceDays,
      lastAuditedIso: row.lastAuditedIso,
      nextDueIso: row.nextDueIso,
      recordedStatus: row.recordedStatus,
      status: row.status,
      statusLabel: row.statusLabel,
      notes: row.notes,
      custom: row.custom,
      daysSince: row.daysSince,
      daysPastDue: row.daysPastDue,
    })),
    logs: logs.map((log) => ({
      id: log.id,
      house: log.house,
      houseLabel: log.houseLabel,
      category: log.category,
      categoryLabel: log.categoryLabel,
      kind: log.kind,
      kindLabel: log.kindLabel,
      itemId: log.itemId,
      label: log.label,
      loggedIso: log.loggedIso,
      costUsd: log.costUsd,
      notes: log.notes,
    })),
  };
  return `${redactLindonDocument(`${JSON.stringify(body, null, 2)}\n`, hide)}`;
}

export function recreationRefusalMessage(reason: RecreationRefusal): string {
  if (reason === 'hidden') return 'That house is off this desk.';
  if (reason === 'house_rule') return 'That gear category does not belong on this house.';
  if (reason === 'amenity') return 'That note names an amenity from another house.';
  if (reason === 'protected') return 'Starter gear rows stay on the desk.';
  if (reason === 'not_found') return 'That gear row is not on this desk.';
  return 'Check the house, category, and gear name.';
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: RecreationStore): RawRead {
  try {
    const value = store.getItem(RECREATION_GEAR_STORAGE_KEY);
    return { ok: true, raw: typeof value === 'string' ? value : null };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { items: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== RECREATION_GEAR_VERSION) return null;
    if (!Array.isArray(parsed.items) || !Array.isArray(parsed.logs)) return null;
    return { items: parsed.items, logs: parsed.logs };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[]): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row)) continue;
    const id = typeof row.id === 'string' ? row.id : '';
    if (row.house === 'lindon' || id.startsWith('lindon:')) kept.push({ ...row });
  }
  return kept;
}

function serializeItem(item: RecreationGearItem): Record<string, unknown> {
  return {
    id: item.id,
    house: item.house,
    category: item.category,
    zone: item.zone,
    label: item.label,
    cadenceDays: item.cadenceDays,
    lastAuditedIso: item.lastAuditedIso,
    status: item.status,
    notes: item.notes,
    custom: item.custom,
  };
}

function serializeLog(log: RecreationGearLog): Record<string, unknown> {
  return {
    id: log.id,
    house: log.house,
    category: log.category,
    kind: log.kind,
    itemId: log.itemId,
    label: log.label,
    loggedIso: log.loggedIso,
    costUsd: log.costUsd,
    notes: log.notes,
  };
}

export function loadRecreationGear(store: RecreationStore, opts?: { hideLindon?: boolean }): RecreationState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterRecreationState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterRecreationState(opts);
  return projectRecreationState(sanitizeRecreationState({ items: stored.items, logs: stored.logs }), opts);
}

/**
 * A hidden-house save writes the visible rows, then puts stored Lindon item
 * and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveRecreationGear(
  store: RecreationStore,
  state: RecreationState | null | undefined,
  opts?: { hideLindon?: boolean },
): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeRecreationState(state);
  if (!hide) {
    try {
      store.setItem(
        RECREATION_GEAR_STORAGE_KEY,
        JSON.stringify({
          version: RECREATION_GEAR_VERSION,
          items: clean.items.map(serializeItem),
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
  let keptItems: Record<string, unknown>[] = [];
  let keptLogs: Record<string, unknown>[] = [];
  if (read.raw != null && read.raw.trim() !== '') {
    const stored = parseStored(read.raw);
    if (!stored) return;
    keptItems = rawHouseRows(stored.items);
    keptLogs = rawHouseRows(stored.logs);
  }
  const visible = projectRecreationState(clean, { hideLindon: true });
  const itemIds = new Set(keptItems.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const items = [...visible.items.filter((item) => !itemIds.has(item.id)).map(serializeItem), ...keptItems];
  const logs = [...visible.logs.filter((log) => !logIds.has(log.id)).map(serializeLog), ...keptLogs];
  try {
    store.setItem(RECREATION_GEAR_STORAGE_KEY, JSON.stringify({ version: RECREATION_GEAR_VERSION, items, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: RecreationHouseId): string {
  return RECREATION_GEAR_STARTERS.filter((item) => item.house === house)
    .map((item) => `${item.zone}\n${item.label}`)
    .join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  for (const item of RECREATION_GEAR_STARTERS) {
    if (seen.has(item.id)) throw new Error(`recreation duplicate ${item.id}`);
    seen.add(item.id);
    if (!item.id.startsWith(`${item.house}:`)) throw new Error(`recreation id house ${item.id}`);
    if (!recreationCategoryAllowed(item.house, item.category)) throw new Error(`recreation rule ${item.id}`);
    if (item.lastAuditedIso !== null || item.status !== 'unverified' || item.notes !== '' || item.custom !== false) {
      throw new Error(`recreation blank ${item.id}`);
    }
    if (item.cadenceDays !== defaultRecreationCadence(item.category)) throw new Error(`recreation cadence ${item.id}`);
    if (scrubRecreationText(item.label, item.house, GEAR_LABEL_LIMIT) !== item.label) throw new Error(`recreation scrub ${item.id}`);
    if (scrubRecreationText(item.zone, item.house, GEAR_ZONE_LIMIT) !== item.zone) throw new Error(`recreation zone ${item.id}`);
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(`${item.label} ${item.zone}`)) throw new Error(`recreation secret ${item.id}`);
    if (/\d/.test(`${item.label} ${item.zone}`)) throw new Error(`recreation digit ${item.id}`);
  }
  if (scrubRecreationText(HOUSE_AREA.river, 'river', 400) !== HOUSE_AREA.river) throw new Error('river area scrub');
  if (scrubRecreationText(HOUSE_AREA.ranch, 'ranch', 400) !== HOUSE_AREA.ranch) throw new Error('ranch area scrub');
  if (scrubRecreationText(HOUSE_AREA.lindon, 'lindon', 400) !== HOUSE_AREA.lindon) throw new Error('lindon area scrub');
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/heated game garage/i.test(river) || !/Recreation Wing/.test(river) || !/Main Lodge/.test(river)) throw new Error('river gear');
  if (!/gear-rack/i.test(river) || !/boot-staging/i.test(river) || !/outdoor deck/i.test(river) || !/umbrella/i.test(river)) {
    throw new Error('river deck');
  }
  if (/pool table|arcade|fenced yard|brick-fireplace|stone fireplace|covered porch|pergola|hot tub|sauna/i.test(river)) {
    throw new Error('river amenity leak');
  }
  if (!/pool table/i.test(ranch) || !/arcade/i.test(ranch) || !/fenced yard/i.test(ranch)) throw new Error('ranch game');
  if (!/puzzle shelf/i.test(ranch) || !/pergola/i.test(ranch) || !/brick-fireplace/i.test(ranch)) throw new Error('ranch patio');
  if (/sauna|septic|ev charger|riverfront|riverbank|heated game garage|recreation wing|main lodge|covered porch|stone fireplace/i.test(ranch)) {
    throw new Error('ranch amenity leak');
  }
  if (!/family puzzle/i.test(lindon) || !/covered porch/i.test(lindon) || !/fenced yard/i.test(lindon) || !/stone fireplace/i.test(lindon)) {
    throw new Error('lindon gear');
  }
  if (/hot tub|sauna|septic|ev charger|game room|pool table|arcade|pergola|brick-fireplace|heated game garage/i.test(lindon)) {
    throw new Error('lindon amenity leak');
  }
  if (RECREATION_GEAR_STARTERS.some((item) => item.category === 'pool_table_arcade' && item.house !== 'ranch')) {
    throw new Error('pool table house');
  }
  if (RECREATION_GEAR_STARTERS.some((item) => item.category === 'garage_rec_wing' && item.house !== 'river')) {
    throw new Error('garage house');
  }
  if (RECREATION_GEAR_STARTERS.some((item) => item.category === 'fenced_yard_games' && item.house === 'river')) {
    throw new Error('river yard');
  }
  if (starterRecreationState().logs.length !== 0) throw new Error('recreation log not empty');
  if (/\blindon\b/i.test(recreationDeskLead(true))) throw new Error('partner lead');
}

assertCatalog();
