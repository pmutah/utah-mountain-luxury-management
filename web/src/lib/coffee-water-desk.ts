/**
 * Owner coffee bar, beverage station, ice maker, and water-filtration par desk.
 *
 * River is the Provo Canyon riverside lodge. The Main Lodge keeps a coffee bar,
 * fridge ice and water filtration, and a septic-safe brewer and kettle descale.
 * The Rec Wing keeps a beverage nook and a secondary ice station. River has no
 * detached casita, fenced yard, pool table, or arcade.
 * Ranch is the foothill house. The main kitchen keeps a coffee bar and fridge
 * ice and water filtration. The detached casita keeps a kettle and carafe nook.
 * The game room keeps a snack and drink cooler. Ranch has no barrel sauna,
 * septic, EV charger, or Rec Wing.
 * Lindon is Brandon's house. The kitchen keeps a coffee station, a drip and
 * kettle descale, a fridge water and ice filter, and a mug and glass par.
 * The covered porch stages coffee mugs. Lindon has no hot tub, barrel sauna,
 * septic, EV charger, game room, detached casita, or Rec Wing.
 *
 * Every starter checkpoint is unverified. The service and filter log ships
 * empty. Nothing here is a filter brand, a cartridge price, a service date,
 * a phone number, a door code, or a Wi-Fi password. A partner session passes
 * `hideLindon` and cannot see or change Lindon rows. Saves under that flag put
 * the previous Lindon checkpoints and logs back unchanged under
 * `uml-coffee-water-v1`. This desk does not divide owner shares.
 */

export const COFFEE_WATER_STORAGE_KEY = 'uml-coffee-water-v1';
export const COFFEE_WATER_VERSION = 1;
export const BEVERAGE_DUE_SOON_DAYS = 7;
export const BEVERAGE_CADENCE_MAX = 3650;
export const LABEL_LIMIT = 180;
export const ZONE_LIMIT = 80;
export const NOTE_LIMIT = 400;
export const BEVERAGE_CUSTOM_MAX = 80;
export const BEVERAGE_LOG_MAX = 240;
export const BEVERAGE_BRIEF_TITLE = 'Owner Beverage and Filter Brief';

export const RIVER_SEPTIC_NOTICE =
  'River septic-safe descaling: keep the descaler septic-safe and do not dump harsh chemicals into the septic.';

export const BEVERAGE_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type BeverageHouseId = (typeof BEVERAGE_HOUSES)[number];

export const BEVERAGE_CATEGORIES = [
  'main_coffee_station',
  'fridge_water_filter',
  'ice_maker_sanitize',
  'brewer_kettle_descale',
  'mug_glassware_par',
  'rec_wing_beverage_zone',
  'casita_coffee_nook',
  'game_room_drink_cooler',
  'porch_mug_staging',
] as const;
export type BeverageCategory = (typeof BEVERAGE_CATEGORIES)[number];

/** Desk cadences in whole UTC days. These are service intervals, not cartridge prices. */
export const BEVERAGE_CADENCE_DAYS: Record<BeverageCategory, number> = {
  main_coffee_station: 14,
  fridge_water_filter: 180,
  ice_maker_sanitize: 14,
  brewer_kettle_descale: 30,
  mug_glassware_par: 14,
  rec_wing_beverage_zone: 14,
  casita_coffee_nook: 30,
  game_room_drink_cooler: 14,
  porch_mug_staging: 14,
};

export const BEVERAGE_STORED_STATUSES = ['unverified', 'current', 'needs_service'] as const;
export type BeverageStoredStatus = (typeof BEVERAGE_STORED_STATUSES)[number];

export const BEVERAGE_STATUSES = ['unverified', 'current', 'due_soon', 'overdue', 'needs_service'] as const;
export type BeverageStatus = (typeof BEVERAGE_STATUSES)[number];

export const BEVERAGE_ACTIONS = ['serviced_verified', 'filter_replaced', 'descaled', 'needs_service'] as const;
export type BeverageAction = (typeof BEVERAGE_ACTIONS)[number];

export const HOUSE_LABEL: Record<BeverageHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<BeverageHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_CONTEXT: Record<BeverageHouseId, string> = {
  river: `Provo Canyon riverside luxury estate. Main Lodge coffee bar, fridge ice and water filtration, Rec Wing beverage nook, and a secondary ice station. ${RIVER_SEPTIC_NOTICE}`,
  ranch:
    'Lindon foothills estate. Main kitchen coffee bar, fridge ice and water filtration, detached casita coffee nook with a kettle and carafe, and a game room snack and drink cooler.',
  lindon:
    'Cozy mountain-base home. Kitchen coffee station, drip brewer and kettle descaling, fridge water and ice filter, mug and glass par, and covered porch coffee mug staging.',
};

const RANCH_PARTNER_CONTEXT =
  'Foothill estate. Main kitchen coffee bar, fridge ice and water filtration, detached casita coffee nook with a kettle and carafe, and a game room snack and drink cooler.';

export const CATEGORY_LABEL: Record<BeverageCategory, string> = {
  main_coffee_station: 'Coffee bar',
  fridge_water_filter: 'Fridge water filter',
  ice_maker_sanitize: 'Ice maker sanitize',
  brewer_kettle_descale: 'Brewer and kettle descale',
  mug_glassware_par: 'Mug and glassware par',
  rec_wing_beverage_zone: 'Rec Wing beverage zone',
  casita_coffee_nook: 'Casita coffee nook',
  game_room_drink_cooler: 'Game room drink cooler',
  porch_mug_staging: 'Covered porch mug staging',
};

export const STATUS_LABEL: Record<BeverageStatus, string> = {
  unverified: 'Unverified',
  current: 'Current',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  needs_service: 'Needs service',
};

export const ACTION_LABEL: Record<BeverageAction, string> = {
  serviced_verified: 'Serviced',
  filter_replaced: 'Filter replaced',
  descaled: 'Descaled',
  needs_service: 'Needs service',
};

export type BeverageCheckpoint = {
  id: string;
  house: BeverageHouseId;
  category: BeverageCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real service. */
  lastServicedIso: string | null;
  /** Recorded mark. Cadence status is computed from the service date. */
  status: BeverageStoredStatus;
  notes: string;
  /** Owner-added rows can be removed. Starter checkpoints cannot. */
  custom: boolean;
};

export type BeverageLog = {
  id: string;
  house: BeverageHouseId;
  category: BeverageCategory;
  checkpointId: string;
  action: BeverageAction;
  loggedIso: string;
  notes: string;
  label: string;
};

export type BeverageState = {
  checkpoints: BeverageCheckpoint[];
  logs: BeverageLog[];
};

export type BeverageOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type BeverageQuery = BeverageOptions & {
  house?: BeverageHouseId | 'all';
  category?: BeverageCategory | 'all';
  status?: BeverageStatus | 'all';
  search?: string;
};

export type BeverageCheckpointDraft = {
  house?: string;
  category?: string;
  zone?: string;
  label?: string;
  notes?: string | null;
  cadenceDays?: number | string | null;
};

export type BeverageLogDraft = {
  checkpointId?: string;
  action?: string;
  loggedIso?: string | null;
  notes?: string | null;
};

export type BeverageRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity' | 'protected' | 'house_rule';

export type BeverageWriteResult =
  | { ok: true; state: BeverageState; checkpoint: BeverageCheckpoint | null; log: BeverageLog | null }
  | { ok: false; reason: BeverageRefusal; state: BeverageState };

export type BeverageTiming = {
  status: BeverageStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
};

export type ListedBeverageCheckpoint = Omit<BeverageCheckpoint, 'status'> & {
  recordedStatus: BeverageStoredStatus;
  status: BeverageStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
  houseLabel: string;
  categoryLabel: string;
  statusLabel: string;
};

export type ListedBeverageLog = BeverageLog & {
  houseLabel: string;
  categoryLabel: string;
  actionLabel: string;
};

export type BeverageSummary = {
  total: number;
  unverified: number;
  current: number;
  dueSoon: number;
  overdue: number;
  needsService: number;
  logCount: number;
  asOf: string;
};

/** Storage with getItem and setItem. Tests pass an in-memory store. Calls are guarded. */
export type BeverageStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<BeverageHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<BeverageCategory, number> = {
  main_coffee_station: 0,
  fridge_water_filter: 1,
  ice_maker_sanitize: 2,
  brewer_kettle_descale: 3,
  mug_glassware_par: 4,
  rec_wing_beverage_zone: 5,
  casita_coffee_nook: 6,
  game_room_drink_cooler: 7,
  porch_mug_staging: 8,
};
const DAY_MS = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ROW_ID = /^[a-z0-9][a-z0-9:_-]{0,96}$/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b(?:price|priced|fee|cost)\s*(?:is|of|:|=)\s*\$?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b801[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b\d{10,11}\b/g,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9-]{3,24}\b/gi,
  /\b(?:door|gate|lockbox)\s+codes?\s*[#*]?\d{3,8}\b/gi,
  /\blockbox\s*(?:pin|code|#|:|=)?\s*[#*]?\d{3,10}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|ssid|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:wi-?fi|wifi)\s*[:=]\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
];

const PITCH_PATTERNS: readonly RegExp[] = [
  /\bbook\s+now\b/gi,
  /\bbook\s+direct(?:ly)?\b/gi,
  /\bdirect\s+book(?:ing|ings)?\b/gi,
  /\bnightly\s+rates?\b/gi,
  /\bspecial\s+offers?\b/gi,
  /\bpromo(?:tion|tional)?\s+codes?\s*[:=]?\s*[A-Za-z0-9-]{0,24}/gi,
  /\bbooking\s+pitch(?:es)?\b/gi,
  /\blimited[-\s]time\s+offers?\b/gi,
  /\breserve\s+(?:now|today|your\s+stay)\b/gi,
];

const RIVER_AMENITY: readonly RegExp[] = [
  /\bdetached\s+casitas?\b/gi,
  /\bcasitas?\b/gi,
  /\bfenced\s+yards?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bgame\s+rooms?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\brec(?:reation)?\s+wings?\b/gi,
  /\bmain\s+lodges?\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bdetached\s+casitas?\b/gi,
  /\bcasitas?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\brec(?:reation)?\s+wings?\b/gi,
  /\bmain\s+lodges?\b/gi,
];

const AMENITY: Record<BeverageHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function checkpoint(
  house: BeverageHouseId,
  category: BeverageCategory,
  slug: string,
  zone: string,
  label: string,
): BeverageCheckpoint {
  const row: BeverageCheckpoint = {
    id: `${house}:${category}:${slug}`,
    house,
    category,
    zone,
    label,
    cadenceDays: BEVERAGE_CADENCE_DAYS[category],
    lastServicedIso: null,
    status: 'unverified',
    notes: '',
    custom: false,
  };
  return Object.freeze(row);
}

export const BEVERAGE_STARTERS: readonly BeverageCheckpoint[] = Object.freeze([
  checkpoint('river', 'main_coffee_station', 'lodge', 'Coffee bar', 'Main Lodge coffee bar'),
  checkpoint('river', 'fridge_water_filter', 'lodge', 'Fridge', 'Main Lodge fridge ice and water filter'),
  checkpoint('river', 'ice_maker_sanitize', 'lodge', 'Ice maker', 'Main Lodge ice bin dump and sanitize'),
  checkpoint('river', 'brewer_kettle_descale', 'lodge', 'Brewer', 'Main Lodge septic-safe brewer and kettle descale'),
  checkpoint('river', 'mug_glassware_par', 'lodge', 'Glassware', 'Main Lodge mug and glassware par'),
  checkpoint('river', 'rec_wing_beverage_zone', 'nook', 'Rec Wing', 'Rec Wing beverage nook and secondary ice station'),
  checkpoint('ranch', 'main_coffee_station', 'kitchen', 'Coffee bar', 'Main kitchen coffee bar'),
  checkpoint('ranch', 'fridge_water_filter', 'kitchen', 'Fridge', 'Kitchen fridge ice and water filter'),
  checkpoint('ranch', 'ice_maker_sanitize', 'kitchen', 'Ice maker', 'Kitchen ice bin dump and sanitize'),
  checkpoint('ranch', 'brewer_kettle_descale', 'kitchen', 'Brewer', 'Kitchen brewer and kettle descale'),
  checkpoint('ranch', 'mug_glassware_par', 'kitchen', 'Glassware', 'Kitchen mug and glassware par'),
  checkpoint('ranch', 'casita_coffee_nook', 'casita', 'Casita', 'Detached casita coffee nook and kettle carafe'),
  checkpoint('ranch', 'game_room_drink_cooler', 'game-room', 'Game room', 'Game room snack and drink cooler'),
  checkpoint('lindon', 'main_coffee_station', 'kitchen', 'Coffee bar', 'Kitchen coffee station'),
  checkpoint('lindon', 'fridge_water_filter', 'kitchen', 'Fridge', 'Kitchen fridge water and ice filter'),
  checkpoint('lindon', 'ice_maker_sanitize', 'kitchen', 'Ice maker', 'Kitchen ice bin dump and sanitize'),
  checkpoint('lindon', 'brewer_kettle_descale', 'kitchen', 'Brewer', 'Kitchen drip brewer and kettle descale'),
  checkpoint('lindon', 'mug_glassware_par', 'kitchen', 'Glassware', 'Kitchen mug and glass par'),
  checkpoint('lindon', 'porch_mug_staging', 'porch', 'Covered porch', 'Covered porch coffee mug staging'),
]);

const STARTER_BY_ID = new Map(BEVERAGE_STARTERS.map((row) => [row.id, row]));
const STARTER_IDS = new Set(STARTER_BY_ID.keys());

export function visibleBeverageHouses(hideLindon = false): BeverageHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

/**
 * Rec Wing beverage zone is River only. Casita coffee nook and the game-room
 * cooler are Ranch only. Covered porch mug staging is Lindon only. The coffee
 * bar, fridge filter, ice sanitize, descale, and mug par belong on every house.
 */
export function beverageCategoryAllowed(house: unknown, category: unknown): boolean {
  if (!isBeverageHouse(house) || !isBeverageCategory(category)) return false;
  if (category === 'rec_wing_beverage_zone') return house === 'river';
  if (category === 'casita_coffee_nook' || category === 'game_room_drink_cooler') return house === 'ranch';
  if (category === 'porch_mug_staging') return house === 'lindon';
  return (
    category === 'main_coffee_station' ||
    category === 'fridge_water_filter' ||
    category === 'ice_maker_sanitize' ||
    category === 'brewer_kettle_descale' ||
    category === 'mug_glassware_par'
  );
}

export function categoriesForHouse(house: BeverageHouseId): BeverageCategory[] {
  return BEVERAGE_CATEGORIES.filter((category) => beverageCategoryAllowed(house, category));
}

export function visibleBeverageCategories(hideLindon = false): BeverageCategory[] {
  const houses = visibleBeverageHouses(hideLindon);
  return BEVERAGE_CATEGORIES.filter((category) => houses.some((house) => beverageCategoryAllowed(house, category)));
}

export function defaultBeverageCadence(category: BeverageCategory): number {
  return BEVERAGE_CADENCE_DAYS[category];
}

export function beverageDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Owner coffee bar, beverage station, ice maker, and water-filtration par desk for the Provo Canyon River House and Utah Mountain Ranch. Checkpoints start unverified. The service and filter log starts empty.';
  }
  return 'Owner coffee bar, beverage station, ice maker, and water-filtration par desk for the Provo Canyon River House, Utah Mountain Ranch, and Lindon House. Checkpoints start unverified. The service and filter log starts empty.';
}

/** House blurb for the desk and the brief. A partner session never receives the Lindon line. */
export function beverageHouseBlurb(house: BeverageHouseId, hideLindon = false): string {
  if (hideLindon && house === 'lindon') return '';
  if (hideLindon && house === 'ranch') return RANCH_PARTNER_CONTEXT;
  return HOUSE_CONTEXT[house];
}

export function beverageRefusalMessage(reason: BeverageRefusal): string {
  if (reason === 'hidden') return 'That house is off this desk.';
  if (reason === 'house_rule') return 'That beverage category does not belong on this house.';
  if (reason === 'amenity') return 'That note names an amenity this house does not have.';
  if (reason === 'protected') return 'Starter checkpoints stay on the desk.';
  if (reason === 'not_found') return 'That checkpoint is not on this desk.';
  return 'Check the house, category, and checkpoint name.';
}

export function isBeverageHouse(value: unknown): value is BeverageHouseId {
  return typeof value === 'string' && (BEVERAGE_HOUSES as readonly string[]).includes(value);
}

export function isBeverageCategory(value: unknown): value is BeverageCategory {
  return typeof value === 'string' && (BEVERAGE_CATEGORIES as readonly string[]).includes(value);
}

export function isBeverageDay(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function resolveBeverageToday(todayIso?: string | null): string {
  if (typeof todayIso === 'string' && isBeverageDay(todayIso)) return todayIso;
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAction(value: unknown): value is BeverageAction {
  return value === 'serviced_verified' || value === 'filter_replaced' || value === 'descaled' || value === 'needs_service';
}

function isStoredStatus(value: unknown): value is BeverageStoredStatus {
  return value === 'unverified' || value === 'current' || value === 'needs_service';
}

function utcDayNumber(iso: string): number {
  const match = ISO_DAY.exec(iso);
  if (!match) return 0;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

/** Add whole UTC days. Month ends and leap days follow the UTC calendar. */
export function beverageNextDueIso(lastServicedIso: string, cadenceDays: number): string | null {
  if (!isBeverageDay(lastServicedIso)) return null;
  if (!Number.isInteger(cadenceDays) || cadenceDays < 1 || cadenceDays > BEVERAGE_CADENCE_MAX) return null;
  const match = ISO_DAY.exec(lastServicedIso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month - 1, day + cadenceDays)).toISOString().slice(0, 10);
}

function resolveCadence(cadenceDays: unknown, category: unknown): number | null {
  if (typeof cadenceDays === 'number' && Number.isInteger(cadenceDays) && cadenceDays >= 1 && cadenceDays <= BEVERAGE_CADENCE_MAX) {
    return cadenceDays;
  }
  if (isBeverageCategory(category)) return BEVERAGE_CADENCE_DAYS[category];
  return null;
}

function tidy(value: string): string {
  return value
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/ {2,}/g, ' ')
    .trim();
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
  return patterns.some((pattern) => new RegExp(pattern.source, pattern.flags.replace('g', '')).test(text));
}

export function beverageAmenityForbidden(house: unknown, text: unknown): boolean {
  if (!isBeverageHouse(house) || typeof text !== 'string' || text.trim() === '') return false;
  return matchesAny(text, AMENITY[house]);
}

/** Strip phones, prices, door codes, Wi-Fi passwords, booking pitches, and wrong-house amenities. */
export function scrubBeverageText(note: unknown, house: unknown, max = NOTE_LIMIT): string {
  if (typeof note !== 'string' || !isBeverageHouse(house)) return '';
  const limit = Number.isInteger(max) && max > 0 ? max : NOTE_LIMIT;
  const cleaned = tidy(applyPatterns(note, [...SECRET_PATTERNS, ...PITCH_PATTERNS, ...AMENITY[house]]));
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

function stripLindonToken(text: string): string {
  return text.replace(/\blindon(?:'s|’s)?\b/gi, '');
}

function redactLindonDocument(text: string, hide: boolean): string {
  if (!hide) return text;
  return text
    .split('\n')
    .map((line) => line.replace(/\blindon(?:'s|’s)?\b/gi, '').replace(/ {2,}/g, ' ').trimEnd())
    .join('\n');
}

function redactLindonText(text: string, hide: boolean): string {
  if (!hide || !text) return text;
  return tidy(stripLindonToken(text));
}

/**
 * UTC cadence. No service date stays unverified. A needs-service mark wins over
 * the calendar. Due soon is the due day and the seven days before it. Overdue
 * begins the next UTC day. Month ends and leap days follow Date.UTC.
 */
export function beverageTiming(
  row:
    | {
        lastServicedIso?: string | null;
        cadenceDays?: number | null;
        status?: string | null;
        category?: string | null;
      }
    | null
    | undefined,
  todayIso?: string | null,
): BeverageTiming {
  const blank: BeverageTiming = { status: 'unverified', nextDueIso: null, daysSince: null, daysRemaining: null };
  if (!row) return blank;
  const statusText = typeof row.status === 'string' ? row.status : '';
  const last = typeof row.lastServicedIso === 'string' ? row.lastServicedIso.trim() : '';
  const validLast = last !== '' && isBeverageDay(last);
  const cadence = resolveCadence(row.cadenceDays, row.category);
  if (statusText === 'needs_service') {
    if (!validLast || cadence == null) return { status: 'needs_service', nextDueIso: null, daysSince: null, daysRemaining: null };
    const today = resolveBeverageToday(todayIso);
    const daysSince = utcDayNumber(today) - utcDayNumber(last);
    const daysRemaining = cadence - daysSince;
    return { status: 'needs_service', nextDueIso: beverageNextDueIso(last, cadence), daysSince, daysRemaining };
  }
  if (!validLast || cadence == null || statusText === 'unverified') return blank;
  const today = resolveBeverageToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  const nextDueIso = beverageNextDueIso(last, cadence);
  if (daysSince > cadence) return { status: 'overdue', nextDueIso, daysSince, daysRemaining };
  if (daysRemaining <= BEVERAGE_DUE_SOON_DAYS) return { status: 'due_soon', nextDueIso, daysSince, daysRemaining };
  return { status: 'current', nextDueIso, daysSince, daysRemaining };
}

export function computeBeverageCadenceStatus(
  checkpoint:
    | {
        lastServicedIso?: string | null;
        cadenceDays?: number | null;
        status?: string | null;
        category?: string | null;
      }
    | null
    | undefined,
  todayIso?: string | null,
): BeverageStatus {
  return beverageTiming(checkpoint, todayIso).status;
}

function cloneStarter(row: BeverageCheckpoint): BeverageCheckpoint {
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
    custom: false,
  };
}

function recordedStatus(value: unknown, lastServicedIso: string | null): BeverageStoredStatus {
  if (!lastServicedIso) return 'unverified';
  if (value === 'needs_service') return 'needs_service';
  return 'current';
}

function normalizeDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || !isBeverageDay(trimmed)) return null;
  return trimmed;
}

function sanitizeCustom(row: Record<string, unknown>): BeverageCheckpoint | null {
  if (typeof row.id !== 'string' || !ROW_ID.test(row.id) || STARTER_IDS.has(row.id)) return null;
  if (row.custom === false) return null;
  if (!isBeverageHouse(row.house) || !isBeverageCategory(row.category)) return null;
  if (!row.id.startsWith(`custom:${row.house}:`)) return null;
  if (!beverageCategoryAllowed(row.house, row.category)) return null;
  const zoneRaw = tidy(typeof row.zone === 'string' ? row.zone : '');
  const labelRaw = tidy(typeof row.label === 'string' ? row.label : '');
  if (zoneRaw.length < 2 || labelRaw.length < 3) return null;
  if (zoneRaw.length > ZONE_LIMIT || labelRaw.length > LABEL_LIMIT) return null;
  if (beverageAmenityForbidden(row.house, `${zoneRaw}\n${labelRaw}`)) return null;
  const zone = scrubBeverageText(zoneRaw, row.house, ZONE_LIMIT);
  const label = scrubBeverageText(labelRaw, row.house, LABEL_LIMIT);
  if (zone.length < 2 || label.length < 3) return null;
  const lastServicedIso = normalizeDay(row.lastServicedIso);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone,
    label,
    cadenceDays: resolveCadence(row.cadenceDays, row.category) ?? defaultBeverageCadence(row.category),
    lastServicedIso,
    status: recordedStatus(row.status, lastServicedIso),
    notes: scrubBeverageText(row.notes, row.house, NOTE_LIMIT),
    custom: true,
  };
}

function sanitizeLog(row: Record<string, unknown>, checkpoints: readonly BeverageCheckpoint[]): BeverageLog | null {
  if (!isBeverageHouse(row.house) || !isBeverageCategory(row.category) || !isAction(row.action)) return null;
  if (!beverageCategoryAllowed(row.house, row.category)) return null;
  if (typeof row.id !== 'string' || !ROW_ID.test(row.id) || !row.id.startsWith(`${row.house}:`)) return null;
  if (typeof row.checkpointId !== 'string' || !ROW_ID.test(row.checkpointId)) return null;
  const loggedIso = normalizeDay(row.loggedIso);
  if (!loggedIso) return null;
  const linked = checkpoints.find((item) => item.id === row.checkpointId);
  if (linked && (linked.house !== row.house || linked.category !== row.category)) return null;
  const labelRaw = tidy(typeof row.label === 'string' ? row.label : '');
  if (labelRaw.length < 3 || labelRaw.length > LABEL_LIMIT) return null;
  if (beverageAmenityForbidden(row.house, labelRaw)) return null;
  const label = scrubBeverageText(labelRaw, row.house, LABEL_LIMIT);
  if (label.length < 3) return null;
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    checkpointId: row.checkpointId,
    action: row.action,
    loggedIso,
    notes: scrubBeverageText(row.notes, row.house, NOTE_LIMIT),
    label,
  };
}

function compareLogs(a: BeverageLog, b: BeverageLog): number {
  if (a.loggedIso !== b.loggedIso) return a.loggedIso < b.loggedIso ? 1 : -1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function sanitizeBeverageState(state: unknown): BeverageState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastServicedIso: string | null; status: BeverageStoredStatus; notes: string }>();
  const customs: BeverageCheckpoint[] = [];
  const seenCustom = new Set<string>();
  for (const row of checkpointsIn) {
    if (!isRecord(row) || typeof row.id !== 'string') continue;
    if (STARTER_IDS.has(row.id)) {
      const starter = STARTER_BY_ID.get(row.id);
      if (!starter) continue;
      const lastServicedIso = normalizeDay(row.lastServicedIso);
      overlays.set(row.id, {
        lastServicedIso,
        status: recordedStatus(row.status, lastServicedIso),
        notes: scrubBeverageText(row.notes, starter.house, NOTE_LIMIT),
      });
      continue;
    }
    if (customs.length >= BEVERAGE_CUSTOM_MAX || seenCustom.has(row.id)) continue;
    const custom = sanitizeCustom(row);
    if (!custom) continue;
    seenCustom.add(custom.id);
    customs.push(custom);
  }
  const checkpoints = [
    ...BEVERAGE_STARTERS.map((starter) => {
      const copy = cloneStarter(starter);
      const overlay = overlays.get(starter.id);
      if (!overlay) return copy;
      copy.lastServicedIso = overlay.lastServicedIso;
      copy.status = overlay.status;
      copy.notes = overlay.notes;
      return copy;
    }),
    ...customs,
  ];
  const seenLogs = new Set<string>();
  const logs: BeverageLog[] = [];
  for (const row of logsIn) {
    if (!isRecord(row) || logs.length >= BEVERAGE_LOG_MAX) continue;
    const log = sanitizeLog(row, checkpoints);
    if (!log || seenLogs.has(log.id)) continue;
    seenLogs.add(log.id);
    logs.push(log);
  }
  logs.sort(compareLogs);
  return { checkpoints, logs };
}

export function projectBeverageState(state: BeverageState | null | undefined, opts?: { hideLindon?: boolean }): BeverageState {
  const clean = sanitizeBeverageState(state);
  if (opts?.hideLindon !== true) return clean;
  return {
    checkpoints: clean.checkpoints.filter((row) => row.house !== 'lindon'),
    logs: clean.logs.filter((row) => row.house !== 'lindon'),
  };
}

export function starterBeverageState(opts?: { hideLindon?: boolean }): BeverageState {
  const hide = opts?.hideLindon === true;
  return {
    checkpoints: BEVERAGE_STARTERS.filter((row) => !(hide && row.house === 'lindon')).map((row) => cloneStarter(row)),
    logs: [],
  };
}

function viewOf(state: BeverageState, opts?: BeverageOptions): BeverageState {
  return projectBeverageState(state, { hideLindon: opts?.hideLindon === true });
}

function fail(state: BeverageState, reason: BeverageRefusal, opts?: BeverageOptions): BeverageWriteResult {
  return { ok: false, reason, state: viewOf(state, opts) };
}

function stampDay(opts?: BeverageOptions): string | BeverageRefusal {
  if (opts?.todayIso !== undefined && !isBeverageDay(opts.todayIso)) return 'invalid';
  return resolveBeverageToday(opts?.todayIso);
}

function findCheckpoint(state: BeverageState, id: string): BeverageCheckpoint | undefined {
  return state.checkpoints.find((row) => row.id === id);
}

function hiddenTarget(id: string, house: unknown, hide: boolean): boolean {
  if (!hide) return false;
  if (house === 'lindon') return true;
  return id.startsWith('lindon:') || id.startsWith('custom:lindon:');
}

function nextCustomId(checkpoints: readonly BeverageCheckpoint[], house: BeverageHouseId): string {
  const taken = new Set(checkpoints.map((row) => row.id));
  let n = 1;
  let id = `custom:${house}:${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `custom:${house}:${n}`;
  }
  return id;
}

function nextLogId(logs: readonly BeverageLog[], house: BeverageHouseId): string {
  const taken = new Set(logs.map((row) => row.id));
  let n = 1;
  let id = `${house}:log-${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `${house}:log-${n}`;
  }
  return id;
}

function readCadence(value: number | string | null | undefined, category: BeverageCategory): number | 'invalid' {
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
    return defaultBeverageCadence(category);
  }
  const parsed = typeof value === 'number' ? value : Number(value.trim());
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > BEVERAGE_CADENCE_MAX) return 'invalid';
  return parsed;
}

export function addBeverageCheckpoint(
  state: BeverageState | null | undefined,
  draft: BeverageCheckpointDraft,
  opts?: BeverageOptions,
): BeverageWriteResult {
  const clean = sanitizeBeverageState(state);
  if (!draft || typeof draft !== 'object') return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isBeverageHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (!isBeverageCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!beverageCategoryAllowed(draft.house, draft.category)) return fail(clean, 'house_rule', opts);
  if (clean.checkpoints.filter((row) => row.custom).length >= BEVERAGE_CUSTOM_MAX) return fail(clean, 'invalid', opts);
  const zoneRaw = tidy(typeof draft.zone === 'string' ? draft.zone : '');
  const labelRaw = tidy(typeof draft.label === 'string' ? draft.label : '');
  const notesRaw = typeof draft.notes === 'string' ? draft.notes : '';
  if (zoneRaw.length < 2 || zoneRaw.length > ZONE_LIMIT || labelRaw.length < 3 || labelRaw.length > LABEL_LIMIT) {
    return fail(clean, 'invalid', opts);
  }
  if (notesRaw.length > NOTE_LIMIT) return fail(clean, 'invalid', opts);
  if (beverageAmenityForbidden(draft.house, `${zoneRaw}\n${labelRaw}`)) return fail(clean, 'amenity', opts);
  const cadenceDays = readCadence(draft.cadenceDays, draft.category);
  if (cadenceDays === 'invalid') return fail(clean, 'invalid', opts);
  const zone = scrubBeverageText(zoneRaw, draft.house, ZONE_LIMIT);
  const label = scrubBeverageText(labelRaw, draft.house, LABEL_LIMIT);
  const notes = scrubBeverageText(notesRaw, draft.house, NOTE_LIMIT);
  if (zone.length < 2 || label.length < 3) return fail(clean, 'invalid', opts);
  const row: BeverageCheckpoint = {
    id: nextCustomId(clean.checkpoints, draft.house),
    house: draft.house,
    category: draft.category,
    zone,
    label,
    cadenceDays,
    lastServicedIso: null,
    status: 'unverified',
    notes,
    custom: true,
  };
  return {
    ok: true,
    state: viewOf({ checkpoints: [...clean.checkpoints, row], logs: clean.logs }, opts),
    checkpoint: row,
    log: null,
  };
}

export function removeBeverageCheckpoint(
  state: BeverageState | null | undefined,
  id: string,
  opts?: BeverageOptions,
): BeverageWriteResult {
  const clean = sanitizeBeverageState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  const trimmed = id.trim();
  const current = findCheckpoint(clean, trimmed);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(trimmed, current.house, opts?.hideLindon === true)) return fail(clean, 'hidden', opts);
  if (!current.custom || STARTER_IDS.has(current.id)) return fail(clean, 'protected', opts);
  return {
    ok: true,
    state: viewOf(
      { checkpoints: clean.checkpoints.filter((row) => row.id !== trimmed), logs: clean.logs },
      opts,
    ),
    checkpoint: current,
    log: null,
  };
}

export function logBeverageService(
  state: BeverageState | null | undefined,
  draft: BeverageLogDraft,
  opts?: BeverageOptions,
): BeverageWriteResult {
  const clean = sanitizeBeverageState(state);
  if (!draft || typeof draft !== 'object') return fail(clean, 'invalid', opts);
  const checkpointId = typeof draft.checkpointId === 'string' ? draft.checkpointId.trim() : '';
  if (!checkpointId) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && (checkpointId.startsWith('lindon:') || checkpointId.startsWith('custom:lindon:'))) {
    return fail(clean, 'hidden', opts);
  }
  if (!isAction(draft.action)) return fail(clean, 'invalid', opts);
  if (clean.logs.length >= BEVERAGE_LOG_MAX) return fail(clean, 'invalid', opts);
  const current = findCheckpoint(clean, checkpointId);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(checkpointId, current.house, opts?.hideLindon === true)) return fail(clean, 'hidden', opts);
  if (!beverageCategoryAllowed(current.house, current.category)) return fail(clean, 'house_rule', opts);
  const notesRaw = typeof draft.notes === 'string' ? draft.notes : '';
  if (notesRaw.length > NOTE_LIMIT) return fail(clean, 'invalid', opts);
  let loggedIso: string;
  if (draft.loggedIso == null || (typeof draft.loggedIso === 'string' && draft.loggedIso.trim() === '')) {
    const today = stampDay(opts);
    if (today === 'invalid') return fail(clean, 'invalid', opts);
    loggedIso = today;
  } else if (typeof draft.loggedIso !== 'string' || !isBeverageDay(draft.loggedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    loggedIso = draft.loggedIso.trim();
  }
  const notes = scrubBeverageText(notesRaw, current.house, NOTE_LIMIT);
  const stored: BeverageStoredStatus = draft.action === 'needs_service' ? 'needs_service' : 'current';
  const checkpointNotes = notes ? notes : current.notes;
  const log: BeverageLog = {
    id: nextLogId(clean.logs, current.house),
    house: current.house,
    category: current.category,
    checkpointId: current.id,
    action: draft.action,
    loggedIso,
    notes,
    label: current.label,
  };
  const checkpoints = clean.checkpoints.map((row) =>
    row.id === current.id ? { ...row, lastServicedIso: loggedIso, status: stored, notes: checkpointNotes } : row,
  );
  const logs = [...clean.logs, log].sort(compareLogs);
  const next = { checkpoints, logs };
  return { ok: true, state: viewOf(next, opts), checkpoint: findCheckpoint(next, current.id) ?? null, log };
}

export function resetBeverageLedger(state: BeverageState | null | undefined, opts?: BeverageOptions): BeverageState {
  const hide = opts?.hideLindon === true;
  const houses = new Set(visibleBeverageHouses(hide));
  const clean = sanitizeBeverageState(state);
  const kept = clean.checkpoints.filter((row) => !houses.has(row.house));
  const fresh = BEVERAGE_STARTERS.filter((row) => houses.has(row.house)).map((row) => cloneStarter(row));
  const logs = clean.logs.filter((row) => !houses.has(row.house));
  return projectBeverageState({ checkpoints: [...fresh, ...kept], logs }, { hideLindon: hide });
}

function selectedHouse(query: BeverageQuery): BeverageHouseId | 'all' | 'none' {
  if (query.hideLindon === true && query.house === 'lindon') return 'none';
  if (query.house && query.house !== 'all' && isBeverageHouse(query.house)) return query.house;
  if (query.house && query.house !== 'all') return 'none';
  return 'all';
}

function selectedCategory(query: BeverageQuery): BeverageCategory | 'all' | 'none' {
  if (query.category == null || query.category === 'all') return 'all';
  if (isBeverageCategory(query.category)) return query.category;
  return 'none';
}

function selectedStatus(query: BeverageQuery): BeverageStatus | 'all' | 'none' {
  if (query.status == null || query.status === 'all') return 'all';
  if ((BEVERAGE_STATUSES as readonly string[]).includes(query.status)) return query.status;
  return 'none';
}

function normalizeSearch(value: unknown): string {
  if (typeof value !== 'string') return '';
  return tidy(value).toLowerCase();
}

function sortCheckpoints(rows: ListedBeverageCheckpoint[]): ListedBeverageCheckpoint[] {
  return [...rows].sort((a, b) => {
    const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
    if (houseDelta !== 0) return houseDelta;
    const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
    if (categoryDelta !== 0) return categoryDelta;
    if (a.custom !== b.custom) return a.custom ? 1 : -1;
    return a.label.localeCompare(b.label);
  });
}

function toListed(row: BeverageCheckpoint, today: string, hide: boolean): ListedBeverageCheckpoint {
  const timing = beverageTiming(row, today);
  return {
    ...row,
    zone: redactLindonText(row.zone, hide),
    label: redactLindonText(row.label, hide),
    notes: redactLindonText(row.notes, hide),
    recordedStatus: row.status,
    status: timing.status,
    nextDueIso: timing.nextDueIso,
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    houseLabel: redactLindonText(HOUSE_LABEL[row.house], hide),
    categoryLabel: CATEGORY_LABEL[row.category],
    statusLabel: STATUS_LABEL[timing.status],
  };
}

function matchesCheckpoint(row: ListedBeverageCheckpoint, needle: string): boolean {
  if (!needle) return true;
  const haystack = [row.label, row.zone, row.notes, row.categoryLabel, row.houseLabel, row.category].join(' ').toLowerCase();
  return haystack.includes(needle);
}

function matchesLog(row: ListedBeverageLog, needle: string): boolean {
  if (!needle) return true;
  const haystack = [row.label, row.notes, row.actionLabel, row.categoryLabel, row.houseLabel, row.action].join(' ').toLowerCase();
  return haystack.includes(needle);
}

export function listBeverageCheckpoints(state: BeverageState | null | undefined, query: BeverageQuery = {}): ListedBeverageCheckpoint[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  const category = selectedCategory(query);
  if (category === 'none') return [];
  const status = selectedStatus(query);
  if (status === 'none') return [];
  const hide = query.hideLindon === true;
  const today = resolveBeverageToday(query.todayIso);
  const needle = normalizeSearch(query.search);
  const rows = projectBeverageState(state, { hideLindon: hide }).checkpoints.filter((row) => {
    if (house !== 'all' && row.house !== house) return false;
    if (category !== 'all' && row.category !== category) return false;
    return true;
  });
  return sortCheckpoints(
    rows
      .map((row) => toListed(row, today, hide))
      .filter((row) => (status === 'all' || row.status === status) && matchesCheckpoint(row, needle)),
  );
}

export function listBeverageLogs(state: BeverageState | null | undefined, query: BeverageQuery = {}): ListedBeverageLog[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  const category = selectedCategory(query);
  if (category === 'none') return [];
  const hide = query.hideLindon === true;
  const needle = normalizeSearch(query.search);
  return projectBeverageState(state, { hideLindon: hide })
    .logs.filter((row) => (house === 'all' || row.house === house) && (category === 'all' || row.category === category))
    .map((row) => ({
      ...row,
      label: redactLindonText(row.label, hide),
      notes: redactLindonText(row.notes, hide),
      houseLabel: redactLindonText(HOUSE_LABEL[row.house], hide),
      categoryLabel: CATEGORY_LABEL[row.category],
      actionLabel: ACTION_LABEL[row.action],
    }))
    .filter((row) => matchesLog(row, needle));
}

export function summarizeBeverage(state: BeverageState | null | undefined, query: BeverageQuery = {}): BeverageSummary {
  const rows = listBeverageCheckpoints(state, query);
  return {
    total: rows.length,
    unverified: rows.filter((row) => row.status === 'unverified').length,
    current: rows.filter((row) => row.status === 'current').length,
    dueSoon: rows.filter((row) => row.status === 'due_soon').length,
    overdue: rows.filter((row) => row.status === 'overdue').length,
    needsService: rows.filter((row) => row.status === 'needs_service').length,
    logCount: listBeverageLogs(state, query).length,
    asOf: resolveBeverageToday(query.todayIso),
  };
}

function scopedHouses(query: BeverageQuery): BeverageHouseId[] {
  const selected = selectedHouse(query);
  if (selected === 'none') return [];
  if (selected === 'all') return visibleBeverageHouses(query.hideLindon === true);
  return [selected];
}

function joinHouseNames(houses: readonly BeverageHouseId[], hide: boolean): string {
  const names = houses.map((house) => redactLindonText(HOUSE_LABEL[house], hide));
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

/** Plain-text owner beverage and filter brief. Honors hideLindon and the active filters. */
export function formatBeverageBriefText(state: BeverageState | null | undefined, query: BeverageQuery = {}): string {
  const today = resolveBeverageToday(query.todayIso);
  const scoped: BeverageQuery = { ...query, todayIso: today };
  const hide = query.hideLindon === true;
  const summary = summarizeBeverage(state, scoped);
  const checkpoints = listBeverageCheckpoints(state, scoped);
  const logs = listBeverageLogs(state, scoped);
  const houses = scopedHouses(scoped);
  const lines = [
    BEVERAGE_BRIEF_TITLE,
    `As of ${summary.asOf}`,
    `Houses: ${joinHouseNames(houses, hide)}`,
    '',
    beverageDeskLead(hide),
    '',
  ];
  if (houses.includes('river')) lines.push(RIVER_SEPTIC_NOTICE, '');
  lines.push(
    `Checkpoints: ${summary.total}`,
    `Unverified: ${summary.unverified}`,
    `Current: ${summary.current}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Needs service: ${summary.needsService}`,
    `Log rows: ${summary.logCount}`,
    '',
  );
  for (const house of houses) {
    lines.push(redactLindonText(HOUSE_LABEL[house], hide));
    lines.push(beverageHouseBlurb(house, hide));
    const rows = checkpoints.filter((row) => row.house === house);
    if (rows.length === 0) {
      lines.push('No checkpoints for this filter.');
      lines.push('');
      continue;
    }
    for (const row of rows) {
      lines.push(`${row.categoryLabel} · ${row.zone}`);
      lines.push(row.label);
      lines.push(`Status: ${row.statusLabel}`);
      lines.push(`Cadence: ${row.cadenceDays} days`);
      lines.push(`Last serviced: ${row.lastServicedIso ?? 'not recorded'}`);
      lines.push(`Next due: ${row.nextDueIso ?? 'not scheduled'}`);
      if (row.notes) lines.push(`Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Service and filter log');
  if (logs.length === 0) {
    lines.push('No service or filter swaps recorded yet.');
  } else {
    for (const log of logs) {
      lines.push(`${log.houseLabel} · ${log.actionLabel} · ${log.loggedIso}`);
      lines.push(log.label);
      if (log.notes) lines.push(`Note: ${log.notes}`);
    }
  }
  lines.push('');
  lines.push('Service dates stay blank until an owner records them. Leave door codes, Wi-Fi passwords, phone numbers, and prices out of the note.');
  return redactLindonDocument(`${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`, hide);
}

/** RFC-4180 cell. A leading formula character is prefixed so a spreadsheet will not run it. */
export function escapeBeverageCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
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
  'status',
  'recorded_status',
  'last_serviced',
  'next_due',
  'days_since',
  'days_remaining',
  'notes',
  'action',
  'logged',
  'checkpoint_id',
  'custom',
];

export function exportBeverageCsv(state: BeverageState | null | undefined, query: BeverageQuery = {}): string {
  const today = resolveBeverageToday(query.todayIso);
  const scoped: BeverageQuery = { ...query, todayIso: today };
  const hide = query.hideLindon === true;
  const lines = [CSV_HEADER.join(',')];
  const push = (cells: string[]) => {
    lines.push(cells.map((cell) => escapeBeverageCsvCell(redactLindonText(cell, hide))).join(','));
  };
  for (const row of listBeverageCheckpoints(state, scoped)) {
    push([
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
      row.custom ? 'yes' : 'no',
    ]);
  }
  for (const log of listBeverageLogs(state, scoped)) {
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
      '',
      '',
      '',
      log.notes,
      log.action,
      log.loggedIso,
      log.checkpointId,
      '',
    ]);
  }
  return redactLindonDocument(`${lines.join('\n')}\n`, hide);
}

export function exportBeverageJson(state: BeverageState | null | undefined, query: BeverageQuery = {}): string {
  const today = resolveBeverageToday(query.todayIso);
  const scoped: BeverageQuery = { ...query, todayIso: today };
  const hide = query.hideLindon === true;
  const rows = listBeverageCheckpoints(state, scoped);
  const logs = listBeverageLogs(state, scoped);
  const body = {
    version: COFFEE_WATER_VERSION,
    title: BEVERAGE_BRIEF_TITLE,
    storageKey: COFFEE_WATER_STORAGE_KEY,
    asOf: today,
    partnerView: hide,
    kpis: summarizeBeverage(state, scoped),
    checkpoints: rows.map((row) => ({
      id: row.id,
      house: row.house,
      houseLabel: row.houseLabel,
      category: row.category,
      categoryLabel: row.categoryLabel,
      zone: row.zone,
      label: row.label,
      cadenceDays: row.cadenceDays,
      lastServicedIso: row.lastServicedIso,
      nextDueIso: row.nextDueIso,
      recordedStatus: row.recordedStatus,
      status: row.status,
      statusLabel: row.statusLabel,
      notes: row.notes,
      custom: row.custom,
      daysSince: row.daysSince,
      daysRemaining: row.daysRemaining,
    })),
    logs: logs.map((log) => ({
      id: log.id,
      house: log.house,
      houseLabel: log.houseLabel,
      category: log.category,
      categoryLabel: log.categoryLabel,
      checkpointId: log.checkpointId,
      action: log.action,
      actionLabel: log.actionLabel,
      loggedIso: log.loggedIso,
      label: log.label,
      notes: log.notes,
    })),
  };
  return redactLindonDocument(`${JSON.stringify(body, null, 2)}\n`, hide);
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: BeverageStore): RawRead {
  try {
    const value = store.getItem(COFFEE_WATER_STORAGE_KEY);
    return { ok: true, raw: typeof value === 'string' ? value : null };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== COFFEE_WATER_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.logs)) return null;
    return { checkpoints: parsed.checkpoints, logs: parsed.logs };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[]): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row)) continue;
    const id = typeof row.id === 'string' ? row.id : '';
    if (row.house === 'lindon' || id.startsWith('lindon:') || id.startsWith('custom:lindon:')) kept.push({ ...row });
  }
  return kept;
}

function serializeCheckpoint(row: BeverageCheckpoint): Record<string, unknown> {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastServicedIso: row.lastServicedIso,
    status: row.status,
    notes: row.notes,
    custom: row.custom,
  };
}

function serializeLog(row: BeverageLog): Record<string, unknown> {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    checkpointId: row.checkpointId,
    action: row.action,
    loggedIso: row.loggedIso,
    notes: row.notes,
    label: row.label,
  };
}

export function loadCoffeeWaterDesk(store: BeverageStore, opts?: { hideLindon?: boolean }): BeverageState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterBeverageState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterBeverageState(opts);
  return projectBeverageState(sanitizeBeverageState({ checkpoints: stored.checkpoints, logs: stored.logs }), opts);
}

/**
 * A hidden-house save writes the visible rows, then puts stored Lindon rows back
 * unchanged. Unreadable storage is left alone so a partner read cannot wipe it.
 */
export function saveCoffeeWaterDesk(
  store: BeverageStore,
  state: BeverageState | null | undefined,
  opts?: { hideLindon?: boolean },
): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeBeverageState(state);
  if (!hide) {
    try {
      store.setItem(
        COFFEE_WATER_STORAGE_KEY,
        JSON.stringify({
          version: COFFEE_WATER_VERSION,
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
  const visible = projectBeverageState(clean, { hideLindon: true });
  const checkpointIds = new Set(keptCheckpoints.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const checkpoints = [...visible.checkpoints.filter((row) => !checkpointIds.has(row.id)).map(serializeCheckpoint), ...keptCheckpoints];
  const logs = [...visible.logs.filter((row) => !logIds.has(row.id)).map(serializeLog), ...keptLogs];
  try {
    store.setItem(COFFEE_WATER_STORAGE_KEY, JSON.stringify({ version: COFFEE_WATER_VERSION, checkpoints, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: BeverageHouseId): string {
  return [HOUSE_CONTEXT[house], ...BEVERAGE_STARTERS.filter((row) => row.house === house).map((row) => `${row.zone}\n${row.label}`)].join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  for (const row of BEVERAGE_STARTERS) {
    if (seen.has(row.id)) throw new Error(`beverage duplicate ${row.id}`);
    seen.add(row.id);
    if (!row.id.startsWith(`${row.house}:`)) throw new Error(`beverage id house ${row.id}`);
    if (!ROW_ID.test(row.id)) throw new Error(`beverage id shape ${row.id}`);
    if (!beverageCategoryAllowed(row.house, row.category)) throw new Error(`beverage rule ${row.id}`);
    if (row.lastServicedIso !== null || row.status !== 'unverified' || row.notes !== '' || row.custom !== false) {
      throw new Error(`beverage blank ${row.id}`);
    }
    if (row.cadenceDays !== defaultBeverageCadence(row.category)) throw new Error(`beverage cadence ${row.id}`);
    if (row.cadenceDays <= BEVERAGE_DUE_SOON_DAYS) throw new Error(`beverage due soon ${row.id}`);
    if (scrubBeverageText(row.label, row.house, LABEL_LIMIT) !== row.label) throw new Error(`beverage scrub label ${row.id}`);
    if (scrubBeverageText(row.zone, row.house, ZONE_LIMIT) !== row.zone) throw new Error(`beverage scrub zone ${row.id}`);
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(`${row.label} ${row.zone}`)) throw new Error(`beverage secret ${row.id}`);
  }
  for (const house of BEVERAGE_HOUSES) {
    if (scrubBeverageText(HOUSE_CONTEXT[house], house, 800) !== HOUSE_CONTEXT[house]) throw new Error(`beverage context ${house}`);
    if (beverageHouseBlurb(house, false) !== HOUSE_CONTEXT[house]) throw new Error(`beverage blurb ${house}`);
  }
  if (scrubBeverageText(RIVER_SEPTIC_NOTICE, 'river', 400) !== RIVER_SEPTIC_NOTICE) throw new Error('beverage septic notice');
  if (scrubBeverageText(RANCH_PARTNER_CONTEXT, 'ranch', 800) !== RANCH_PARTNER_CONTEXT) throw new Error('beverage partner ranch scrub');
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/.test(river) || !/Rec Wing/.test(river) || !/secondary ice/i.test(river) || !/septic-safe/i.test(river)) {
    throw new Error('river beverage');
  }
  if (/casita|fenced yard|pool table|arcade|game room/i.test(river)) throw new Error('river amenity leak');
  if (!/detached casita/i.test(ranch) || !/kettle/i.test(ranch) || !/carafe/i.test(ranch) || !/game room/i.test(ranch)) {
    throw new Error('ranch beverage');
  }
  if (/barrel sauna|septic|ev charger|rec wing|main lodge/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/kitchen coffee/i.test(lindon) || !/covered porch/i.test(lindon) || !/mug and glass par/i.test(lindon)) {
    throw new Error('lindon beverage');
  }
  if (/hot tub|sauna|septic|ev charger|game room|casita|rec wing|main lodge|pool table|arcade/i.test(lindon)) {
    throw new Error('lindon amenity leak');
  }
  if (starterBeverageState().logs.length !== 0) throw new Error('beverage log not empty');
  if (starterBeverageState().checkpoints.length !== BEVERAGE_STARTERS.length) throw new Error('beverage starter count');
  if (/\blindon\b/i.test(beverageDeskLead(true))) throw new Error('partner lead');
  if (/\blindon\b/i.test(RANCH_PARTNER_CONTEXT)) throw new Error('partner ranch');
  if (/\blindon\b/i.test(beverageHouseBlurb('river', true))) throw new Error('partner river');
  if (beverageHouseBlurb('lindon', true) !== '') throw new Error('partner lindon blurb');
  if (!/Lindon House/.test(beverageDeskLead(false))) throw new Error('owner lead');
  if (/\b(?:brita|everydrop|breville|keurig|ninja)\b/i.test(`${river}\n${ranch}\n${lindon}`)) throw new Error('beverage brand');
  if (!isStoredStatus('unverified') || !isStoredStatus('current') || !isStoredStatus('needs_service')) throw new Error('stored status');
}

assertCatalog();
