/**
 * Owner ledger for printed, laminated, and framed guest signs and QR cards.
 *
 * Check-in and check-out come from `houseStay`. Quiet hours come from
 * `quietHoursSentence` (house rules keep that clock; house-stay does not export it).
 * The ledger records condition, placement, QR scan tests, and revision accuracy.
 * Door codes, lockbox PINs, Wi-Fi passwords, phone numbers, prices, and print
 * shops are never stored. Starter rows stay unverified. The reprint log starts empty.
 *
 * Hot tub cards are River and Ranch. Barrel sauna, septic, and EV signs are River
 * only. The casita and game-room sign is Ranch only. Fireplace and porch cards are
 * Ranch (brick) and Lindon (stone fireplace and covered porch).
 *
 * A partner session passes `hideLindon`. Those saves leave Lindon rows on disk
 * under `uml-inroom-signage-v1` and omit them from the desk, the brief, and exports.
 * This desk does not compute a management fee or a partner split.
 */
import { quietHoursSentence } from './house-rules';
import { houseStay } from './house-stay';

export const SIGNAGE_STORAGE_KEY = 'uml-inroom-signage-v1';
export const SIGNAGE_VERSION = 1;
export const SIGNAGE_DUE_SOON_DAYS = 7;
export const QR_CADENCE_DAYS = 30;
export const TRASH_CADENCE_DAYS = 60;
export const AMENITY_CADENCE_DAYS = 90;
export const SIGNAGE_LABEL_LIMIT = 140;
export const SIGNAGE_PLACEMENT_LIMIT = 120;
export const SIGNAGE_NOTE_LIMIT = 400;
export const SIGNAGE_CADENCE_MAX = 3650;
export const SIGNAGE_CUSTOM_MAX = 80;
export const SIGNAGE_LOG_MAX = 240;

export const SIGNAGE_BRIEF_TITLE = 'In-Room Signage & Print Refresh Brief';
export const SIGNAGE_HONESTY_NOTICE =
  'Every sign stays unverified until an owner records a real audit. The reprint and audit log starts empty. This ledger stores sign condition, placement, QR scan tests, and revision accuracy only. Door codes, lockbox PINs, Wi-Fi passwords, phone numbers, print prices, and vendor names stay off the ledger.';

export const SIGNAGE_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type SignageHouseId = (typeof SIGNAGE_HOUSES)[number];

export const SIGNAGE_CATEGORIES = [
  'welcome_qr_card',
  'checkout_quiet_hours',
  'hot_tub_rules',
  'barrel_sauna_card',
  'septic_bath_placard',
  'ev_charger_sign',
  'casita_gameroom_sign',
  'fireplace_porch_card',
  'trash_recycling_sign',
] as const;
export type SignageCategory = (typeof SIGNAGE_CATEGORIES)[number];

export const SIGNAGE_CONDITIONS = ['unverified', 'clean_verified', 'needs_reprint', 'reprinted'] as const;
export type SignageCondition = (typeof SIGNAGE_CONDITIONS)[number];

export const SIGNAGE_STATUSES = ['unverified', 'current', 'due_soon', 'overdue', 'needs_reprint'] as const;
export type SignageStatus = (typeof SIGNAGE_STATUSES)[number];

export const SIGNAGE_MARKS = ['clean_verified', 'needs_reprint', 'reprinted'] as const;
export type SignageMark = (typeof SIGNAGE_MARKS)[number];

export const SIGNAGE_QR = ['untested', 'scans_live', 'stale_target', 'not_a_qr'] as const;
export type SignageQr = (typeof SIGNAGE_QR)[number];

export const SIGNAGE_LOG_KINDS = ['audit', 'reprint'] as const;
export type SignageLogKind = (typeof SIGNAGE_LOG_KINDS)[number];

/** Live gallery pages a welcome card may point at. No stay token and no network secret. */
export const SIGNAGE_SCAN_URL: Record<SignageHouseId, string> = {
  river: 'https://wilhite-portfolio.pages.dev/properties/river/',
  ranch: 'https://wilhite-portfolio.pages.dev/properties/ranch/',
  lindon: 'https://wilhite-portfolio.pages.dev/properties/lindon/',
};

export const HOUSE_LABEL: Record<SignageHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<SignageHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_AREA: Record<SignageHouseId, string> = {
  river:
    'Provo Canyon. Welcome QR card, checkout and quiet-hours card, hot tub rules, barrel sauna card, septic bath placard, EV charger sign, and the trash and recycling sign.',
  ranch:
    'Foothill house. Welcome QR card, checkout and quiet-hours card, hot tub rules, detached casita with a pool table and arcade game room, brick fireplace card, and the trash and recycling sign.',
  lindon:
    'Residential house. Welcome QR card, checkout and quiet-hours card, stone fireplace and covered porch card, and the trash and recycling sign.',
};

export const CATEGORY_LABEL: Record<SignageCategory, string> = {
  welcome_qr_card: 'Welcome QR card',
  checkout_quiet_hours: 'Checkout and quiet hours',
  hot_tub_rules: 'Hot tub rules',
  barrel_sauna_card: 'Barrel sauna card',
  septic_bath_placard: 'Septic bath placard',
  ev_charger_sign: 'EV charger sign',
  casita_gameroom_sign: 'Casita and game room',
  fireplace_porch_card: 'Fireplace and porch card',
  trash_recycling_sign: 'Trash and recycling',
};

export const STATUS_LABEL: Record<SignageStatus, string> = {
  unverified: 'Unverified',
  current: 'Current',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  needs_reprint: 'Needs reprint',
};

export const MARK_LABEL: Record<SignageMark, string> = {
  clean_verified: 'Clean verified',
  needs_reprint: 'Needs reprint',
  reprinted: 'Reprinted',
};

export const QR_LABEL: Record<SignageQr, string> = {
  untested: 'QR scan not recorded',
  scans_live: 'QR scans the live URL',
  stale_target: 'QR opens a stale target',
  not_a_qr: 'Not a QR card',
};

export const LOG_KIND_LABEL: Record<SignageLogKind, string> = {
  audit: 'Audit',
  reprint: 'Reprint',
};

export type SignageRow = {
  id: string;
  house: SignageHouseId;
  category: SignageCategory;
  placement: string;
  label: string;
  cadenceDays: number;
  lastAuditedIso: string | null;
  condition: SignageCondition;
  qrScan: SignageQr;
  notes: string;
  custom: boolean;
};

export type SignageLog = {
  id: string;
  house: SignageHouseId;
  category: SignageCategory;
  signId: string | null;
  kind: SignageLogKind;
  result: SignageMark;
  loggedIso: string | null;
  label: string;
  notes: string;
};

export type SignageState = {
  version: typeof SIGNAGE_VERSION;
  items: SignageRow[];
  logs: SignageLog[];
};

export type SignageOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type SignageQuery = SignageOptions & {
  house?: SignageHouseId | 'all';
  category?: SignageCategory | 'all';
};

export type SignageDraft = {
  house: string;
  category: string;
  placement: string;
  label: string;
  cadenceDays?: number | string | null;
  notes?: string | null;
};

export type SignageLogDraft = {
  house: string;
  category: string;
  result: string;
  label: string;
  notes?: string | null;
  loggedIso?: string | null;
  signId?: string | null;
};

export type SignageRefusal = 'hidden' | 'invalid' | 'amenity' | 'protected' | 'not_found' | 'house_rule';

export type SignageWriteResult =
  | { ok: true; state: SignageState; id: string }
  | { ok: false; reason: SignageRefusal; state: SignageState };

export type SignageEvaluation = {
  status: SignageStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
  daysPastDue: number | null;
};

export type ListedSignage = {
  id: string;
  house: SignageHouseId;
  category: SignageCategory;
  placement: string;
  label: string;
  cadenceDays: number;
  lastAuditedIso: string | null;
  condition: SignageCondition;
  status: SignageStatus;
  notes: string;
  custom: boolean;
  qrScan: SignageQr;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
  daysPastDue: number | null;
  houseLabel: string;
  categoryLabel: string;
  statusLabel: string;
  qrLabel: string;
  publishedClock: string | null;
  scanTarget: string | null;
};

export type ListedSignageLog = SignageLog & {
  houseLabel: string;
  categoryLabel: string;
  kindLabel: string;
  resultLabel: string;
};

export type SignageKpis = {
  total: number;
  unverified: number;
  current: number;
  dueSoon: number;
  overdue: number;
  needsReprint: number;
  logCount: number;
};

/** Storage with getItem and setItem. Tests pass an in-memory store. Calls are guarded. */
export type SignageStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<SignageHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<SignageCategory, number> = {
  welcome_qr_card: 0,
  checkout_quiet_hours: 1,
  hot_tub_rules: 2,
  barrel_sauna_card: 3,
  septic_bath_placard: 4,
  ev_charger_sign: 5,
  casita_gameroom_sign: 6,
  fireplace_porch_card: 7,
  trash_recycling_sign: 8,
};
const DAY_MS = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ITEM_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b801[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b\d{10,11}\b/g,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9-]{3,24}\b/gi,
  /\b(?:door|gate|lockbox)\s+codes?\s*[#*]?\d{3,8}\b/gi,
  /\blockbox\s*(?:pin|code|#|:|=)?\s*[#*]?\d{3,10}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
];

const RIVER_AMENITY: readonly RegExp[] = [
  /\bcasitas?\b/gi,
  /\bpool[-\s]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bbrick[-\s]?fireplaces?\b/gi,
  /\bstone[-\s]?fireplaces?\b/gi,
  /\bcovered\s+porch(?:es)?\b/gi,
  /\bfenced\s+yards?\b/gi,
  /\bpergolas?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+(?:tank|system|field|bath))?s?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverbanks?\b/gi,
  /\bprovo\s+river\b/gi,
  /\bstone[-\s]?fireplaces?\b/gi,
  /\bcovered\s+porch(?:es)?\b/gi,
  /\bheated\s+game\s+garages?\b/gi,
  /\bgame\s+garages?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\bmain\s+lodges?\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  /\bcasitas?\b/gi,
  /\bpool[-\s]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+(?:tank|system|field|bath))?s?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bbrick[-\s]?fireplaces?\b/gi,
  /\bpergolas?\b/gi,
  /\bheated\s+game\s+garages?\b/gi,
  /\bgame\s+garages?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\bmain\s+lodges?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverbanks?\b/gi,
  /\bprovo\s+river\b/gi,
];

const AMENITY: Record<SignageHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

const PAIR_LEAD =
  'River keeps a hot tub, a barrel sauna, a septic bath placard, and an EV charger sign. River does not keep a casita, a pool table, an arcade, or a fireplace and porch card. Ranch keeps a hot tub, a detached casita with a pool table and an arcade game room, and a brick fireplace. Ranch does not keep a barrel sauna, a septic system, or an EV charger.';

function starterItem(
  id: string,
  house: SignageHouseId,
  category: SignageCategory,
  placement: string,
  label: string,
  qrScan: SignageQr,
): SignageRow {
  return Object.freeze({
    id,
    house,
    category,
    placement,
    label,
    cadenceDays: defaultSignageCadence(category),
    lastAuditedIso: null,
    condition: 'unverified',
    qrScan,
    notes: '',
    custom: false,
  });
}

function welcome(house: SignageHouseId): SignageRow {
  const place = house === 'river' ? 'River House' : house === 'ranch' ? 'Ranch House' : 'gallery';
  return starterItem(
    `${house}:welcome-qr`,
    house,
    'welcome_qr_card',
    'Entry table',
    `Confirm the welcome QR card opens the live ${place} page`,
    'untested',
  );
}

function checkout(house: SignageHouseId): SignageRow {
  return starterItem(
    `${house}:checkout-quiet`,
    house,
    'checkout_quiet_hours',
    'Kitchen counter',
    'Confirm the checkout and quiet-hours card matches the published stay clock',
    'not_a_qr',
  );
}

function trash(house: SignageHouseId): SignageRow {
  return starterItem(
    `${house}:trash`,
    house,
    'trash_recycling_sign',
    'Trash enclosure',
    'Confirm the trash and recycling sign matches the bins',
    'not_a_qr',
  );
}

export const SIGNAGE_STARTERS: readonly SignageRow[] = Object.freeze([
  welcome('river'),
  checkout('river'),
  starterItem('river:hot-tub', 'river', 'hot_tub_rules', 'Hot tub deck', 'Confirm the hot tub rules card matches the listing', 'not_a_qr'),
  starterItem('river:barrel-sauna', 'river', 'barrel_sauna_card', 'Barrel sauna', 'Confirm the barrel sauna card matches the River House', 'not_a_qr'),
  starterItem('river:septic-bath', 'river', 'septic_bath_placard', 'Bathrooms', 'Confirm the septic bath placard matches the listing', 'not_a_qr'),
  starterItem('river:ev-charger', 'river', 'ev_charger_sign', 'Canyon chargers', 'Confirm the EV charger sign matches the canyon stall', 'not_a_qr'),
  trash('river'),
  welcome('ranch'),
  checkout('ranch'),
  starterItem('ranch:hot-tub', 'ranch', 'hot_tub_rules', 'Hot tub deck', 'Confirm the hot tub cover, glass, and adult supervision lines', 'not_a_qr'),
  starterItem(
    'ranch:casita-gameroom',
    'ranch',
    'casita_gameroom_sign',
    'Detached casita',
    'Confirm the detached casita, pool table, and arcade game room sign',
    'not_a_qr',
  ),
  starterItem(
    'ranch:fireplace-porch',
    'ranch',
    'fireplace_porch_card',
    'Brick fireplace',
    'Confirm the brick fireplace hearth card',
    'not_a_qr',
  ),
  trash('ranch'),
  welcome('lindon'),
  checkout('lindon'),
  starterItem(
    'lindon:fireplace-porch',
    'lindon',
    'fireplace_porch_card',
    'Covered porch',
    'Confirm the stone fireplace and covered porch card',
    'not_a_qr',
  ),
  trash('lindon'),
]);

const STARTER_BY_ID = new Map(SIGNAGE_STARTERS.map((row) => [row.id, row]));
const STARTER_IDS = new Set(STARTER_BY_ID.keys());

export function visibleSignageHouses(hideLindon = false): SignageHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

/**
 * Hot tub cards are River and Ranch. Barrel sauna, septic, and EV signs are River only.
 * The casita and game-room sign is Ranch only. Fireplace and porch cards are Ranch and Lindon.
 * Welcome, checkout, and trash signs belong on every house.
 */
export function signageCategoryAllowed(house: SignageHouseId, category: SignageCategory): boolean {
  if (category === 'hot_tub_rules') return house === 'river' || house === 'ranch';
  if (category === 'barrel_sauna_card' || category === 'septic_bath_placard' || category === 'ev_charger_sign') {
    return house === 'river';
  }
  if (category === 'casita_gameroom_sign') return house === 'ranch';
  if (category === 'fireplace_porch_card') return house === 'ranch' || house === 'lindon';
  return category === 'welcome_qr_card' || category === 'checkout_quiet_hours' || category === 'trash_recycling_sign';
}

export function categoriesForHouse(house: SignageHouseId): SignageCategory[] {
  return SIGNAGE_CATEGORIES.filter((category) => signageCategoryAllowed(house, category));
}

export function defaultSignageCadence(category: SignageCategory): number {
  if (category === 'welcome_qr_card' || category === 'checkout_quiet_hours') return QR_CADENCE_DAYS;
  if (category === 'trash_recycling_sign') return TRASH_CADENCE_DAYS;
  return AMENITY_CADENCE_DAYS;
}

/** Published check-in, check-out, and quiet hours for the checkout card. Arrival text stays off this line. */
export function publishedSignageClock(house: SignageHouseId): string {
  const stay = houseStay(house);
  const quiet = quietHoursSentence(house).trim();
  const clock = `Check-in ${stay.checkIn}. Check-out ${stay.checkOut}.`;
  return quiet ? `${clock} ${quiet}` : clock;
}

export function signageScanTarget(house: SignageHouseId, opts?: { hideLindon?: boolean }): string | null {
  if (!isSignageHouse(house)) return null;
  if (opts?.hideLindon === true && house === 'lindon') return null;
  return SIGNAGE_SCAN_URL[house];
}

export function signageDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return `Owner audit of printed, laminated, and framed guest signs and QR cards at the Provo Canyon River House and Utah Mountain Ranch. ${PAIR_LEAD} Signs stay unverified until an owner records a real audit.`;
  }
  return `Owner audit of printed, laminated, and framed guest signs and QR cards at the Provo Canyon River House, Utah Mountain Ranch, and the Lindon House. ${PAIR_LEAD} The Lindon House keeps a stone fireplace and a covered porch card. The Lindon House does not keep a hot tub, a barrel sauna, a septic system, an EV charger, a casita, or a game room. Signs stay unverified until an owner records a real audit.`;
}

export function isSignageHouse(value: unknown): value is SignageHouseId {
  return typeof value === 'string' && (SIGNAGE_HOUSES as readonly string[]).includes(value);
}

export function isSignageCategory(value: unknown): value is SignageCategory {
  return typeof value === 'string' && (SIGNAGE_CATEGORIES as readonly string[]).includes(value);
}

export function isSignageDay(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function resolveSignageToday(todayIso?: string | null): string {
  if (typeof todayIso === 'string' && isSignageDay(todayIso)) return todayIso;
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMark(value: unknown): value is SignageMark {
  return value === 'clean_verified' || value === 'needs_reprint' || value === 'reprinted';
}

function isQr(value: unknown): value is SignageQr {
  return value === 'untested' || value === 'scans_live' || value === 'stale_target' || value === 'not_a_qr';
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
export function signageNextDueIso(lastAuditedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastAuditedIso !== 'string' || !isSignageDay(lastAuditedIso)) return null;
  if (!Number.isInteger(cadenceDays) || cadenceDays < 1 || cadenceDays > SIGNAGE_CADENCE_MAX) return null;
  const match = ISO_DAY.exec(lastAuditedIso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month - 1, day + cadenceDays)).toISOString().slice(0, 10);
}

function normalizeCadence(value: unknown, category: SignageCategory): number {
  const cadence = typeof value === 'number' ? value : Number(value);
  if (Number.isInteger(cadence) && cadence >= 1 && cadence <= SIGNAGE_CADENCE_MAX) return cadence;
  return defaultSignageCadence(category);
}

function normalizeDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || !isSignageDay(trimmed)) return null;
  return trimmed;
}

function normalizeQr(value: unknown, category: SignageCategory): SignageQr {
  if (isQr(value)) return value;
  return category === 'welcome_qr_card' ? 'untested' : 'not_a_qr';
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

export function signageAmenityForbidden(house: SignageHouseId, text: string): boolean {
  if (!isSignageHouse(house) || typeof text !== 'string' || text.trim() === '') return false;
  return matchesAny(text, AMENITY[house]);
}

/** Strip phones, emails, prices, door codes, lockbox PINs, Wi-Fi passwords, and wrong-house amenities. */
export function scrubSignageText(note: unknown, house: SignageHouseId, max = SIGNAGE_NOTE_LIMIT): string {
  if (typeof note !== 'string' || !isSignageHouse(house)) return '';
  const limit = Number.isInteger(max) && max > 0 ? max : SIGNAGE_NOTE_LIMIT;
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
 * UTC cadence. No audit date stays unverified. A needs-reprint mark wins over the calendar.
 * Due soon is the due day and the seven days before it. Overdue begins the next UTC day.
 */
export function evaluateSignage(
  item: Pick<SignageRow, 'lastAuditedIso' | 'condition' | 'cadenceDays' | 'category'>,
  todayIso: string,
): SignageEvaluation {
  const audited = typeof item.lastAuditedIso === 'string' && isSignageDay(item.lastAuditedIso) ? item.lastAuditedIso : null;
  if (!audited) return { status: 'unverified', nextDueIso: null, daysSince: null, daysRemaining: null, daysPastDue: null };
  const category = isSignageCategory(item.category) ? item.category : 'welcome_qr_card';
  const cadence = normalizeCadence(item.cadenceDays, category);
  const nextDueIso = signageNextDueIso(audited, cadence);
  const needsReprint = item.condition === 'needs_reprint';
  if (!isSignageDay(todayIso)) {
    return {
      status: needsReprint ? 'needs_reprint' : 'current',
      nextDueIso,
      daysSince: null,
      daysRemaining: null,
      daysPastDue: null,
    };
  }
  const elapsed = utcDaysBetween(audited, todayIso);
  const daysSince = elapsed < 0 ? 0 : elapsed;
  const daysRemaining = cadence - elapsed;
  if (needsReprint) {
    return { status: 'needs_reprint', nextDueIso, daysSince, daysRemaining, daysPastDue: null };
  }
  if (elapsed > cadence) {
    return { status: 'overdue', nextDueIso, daysSince, daysRemaining, daysPastDue: elapsed - cadence };
  }
  if (daysRemaining <= SIGNAGE_DUE_SOON_DAYS) {
    return { status: 'due_soon', nextDueIso, daysSince, daysRemaining, daysPastDue: 0 };
  }
  return { status: 'current', nextDueIso, daysSince, daysRemaining, daysPastDue: 0 };
}

function cloneStarter(row: SignageRow): SignageRow {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    placement: row.placement,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastAuditedIso: null,
    condition: 'unverified',
    qrScan: row.qrScan,
    notes: '',
    custom: false,
  };
}

function recordedFrom(value: unknown, lastAuditedIso: string | null): SignageCondition {
  if (!lastAuditedIso) return 'unverified';
  if (value === 'needs_reprint' || value === 'reprinted' || value === 'clean_verified') return value;
  return 'clean_verified';
}

function sanitizeCustom(row: Record<string, unknown>): SignageRow | null {
  if (typeof row.id !== 'string' || !ITEM_ID.test(row.id) || STARTER_IDS.has(row.id)) return null;
  if (row.custom === false) return null;
  if (!isSignageHouse(row.house) || !isSignageCategory(row.category)) return null;
  if (!signageCategoryAllowed(row.house, row.category)) return null;
  const placementRaw = readPlain(row.placement);
  const labelRaw = readPlain(row.label);
  const notesRaw = readPlain(row.notes);
  if (!placementRaw || !labelRaw) return null;
  if (placementRaw.length > SIGNAGE_PLACEMENT_LIMIT || labelRaw.length > SIGNAGE_LABEL_LIMIT || notesRaw.length > SIGNAGE_NOTE_LIMIT) {
    return null;
  }
  if (signageAmenityForbidden(row.house, `${placementRaw}\n${labelRaw}`)) return null;
  const placement = scrubSignageText(placementRaw, row.house, SIGNAGE_PLACEMENT_LIMIT);
  const label = scrubSignageText(labelRaw, row.house, SIGNAGE_LABEL_LIMIT);
  const notes = scrubSignageText(notesRaw, row.house, SIGNAGE_NOTE_LIMIT);
  if (placement.length < 2 || label.length < 3) return null;
  const lastAuditedIso = normalizeDay(row.lastAuditedIso);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    placement,
    label,
    cadenceDays: normalizeCadence(row.cadenceDays, row.category),
    lastAuditedIso,
    condition: recordedFrom(row.condition, lastAuditedIso),
    qrScan: normalizeQr(row.qrScan, row.category),
    notes,
    custom: true,
  };
}

function sanitizeLog(row: Record<string, unknown>, items: readonly SignageRow[]): SignageLog | null {
  if (!isSignageHouse(row.house) || !isSignageCategory(row.category) || !isMark(row.result)) return null;
  if (!signageCategoryAllowed(row.house, row.category)) return null;
  if (typeof row.id !== 'string' || !ITEM_ID.test(row.id) || !row.id.startsWith(`${row.house}:`)) return null;
  const labelRaw = readPlain(row.label);
  const notesRaw = readPlain(row.notes);
  if (labelRaw.length < 3 || labelRaw.length > SIGNAGE_LABEL_LIMIT || notesRaw.length > SIGNAGE_NOTE_LIMIT) return null;
  if (signageAmenityForbidden(row.house, `${labelRaw}\n${notesRaw}`)) return null;
  const label = scrubSignageText(labelRaw, row.house, SIGNAGE_LABEL_LIMIT);
  if (label.length < 3) return null;
  let signId: string | null = null;
  if (typeof row.signId === 'string' && ITEM_ID.test(row.signId)) {
    const linked = items.find((item) => item.id === row.signId);
    if (linked && linked.house === row.house && linked.category === row.category) signId = linked.id;
  }
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    signId,
    kind: row.result === 'reprinted' ? 'reprint' : 'audit',
    result: row.result,
    loggedIso: normalizeDay(row.loggedIso),
    label,
    notes: scrubSignageText(notesRaw, row.house, SIGNAGE_NOTE_LIMIT),
  };
}

function compareLogs(a: SignageLog, b: SignageLog): number {
  const aIso = a.loggedIso ?? '';
  const bIso = b.loggedIso ?? '';
  if (aIso !== bIso) return aIso < bIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

export function sanitizeSignageState(state: unknown): SignageState {
  const itemsIn = isRecord(state) && Array.isArray(state.items) ? state.items : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastAuditedIso: string | null; condition: SignageCondition; notes: string; qrScan: SignageQr }>();
  const customs: SignageRow[] = [];
  const seenCustom = new Set<string>();
  for (const row of itemsIn) {
    if (!isRecord(row) || typeof row.id !== 'string') continue;
    if (STARTER_IDS.has(row.id)) {
      const starter = STARTER_BY_ID.get(row.id);
      if (!starter) continue;
      const lastAuditedIso = normalizeDay(row.lastAuditedIso);
      overlays.set(row.id, {
        lastAuditedIso,
        condition: recordedFrom(row.condition, lastAuditedIso),
        notes: scrubSignageText(row.notes, starter.house, SIGNAGE_NOTE_LIMIT),
        qrScan: normalizeQr(row.qrScan, starter.category),
      });
      continue;
    }
    if (customs.length >= SIGNAGE_CUSTOM_MAX || seenCustom.has(row.id)) continue;
    const custom = sanitizeCustom(row);
    if (!custom) continue;
    seenCustom.add(custom.id);
    customs.push(custom);
  }
  const items = [
    ...SIGNAGE_STARTERS.map((starter) => {
      const copy = cloneStarter(starter);
      const overlay = overlays.get(starter.id);
      if (!overlay) return copy;
      copy.lastAuditedIso = overlay.lastAuditedIso;
      copy.condition = overlay.condition;
      copy.notes = overlay.notes;
      copy.qrScan = overlay.qrScan;
      return copy;
    }),
    ...customs,
  ];
  const seenLogs = new Set<string>();
  const logs: SignageLog[] = [];
  for (const row of logsIn) {
    if (!isRecord(row) || logs.length >= SIGNAGE_LOG_MAX) continue;
    const log = sanitizeLog(row, items);
    if (!log || seenLogs.has(log.id)) continue;
    seenLogs.add(log.id);
    logs.push(log);
  }
  logs.sort(compareLogs);
  return { version: SIGNAGE_VERSION, items, logs };
}

export function projectSignageState(state: SignageState | null | undefined, opts?: { hideLindon?: boolean }): SignageState {
  const clean = sanitizeSignageState(state);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: SIGNAGE_VERSION,
    items: clean.items.filter((item) => item.house !== 'lindon'),
    logs: clean.logs.filter((log) => log.house !== 'lindon'),
  };
}

export function starterSignageState(opts?: { hideLindon?: boolean }): SignageState {
  return projectSignageState(
    {
      version: SIGNAGE_VERSION,
      items: SIGNAGE_STARTERS.map(cloneStarter),
      logs: [],
    },
    opts,
  );
}

function viewOf(state: SignageState, opts?: SignageOptions): SignageState {
  return projectSignageState(state, { hideLindon: opts?.hideLindon === true });
}

function fail(state: SignageState, reason: SignageRefusal, opts?: SignageOptions): SignageWriteResult {
  return { ok: false, reason, state: viewOf(state, opts) };
}

function stampDay(opts?: SignageOptions): string | SignageRefusal {
  if (opts?.todayIso !== undefined && !isSignageDay(opts.todayIso)) return 'invalid';
  return resolveSignageToday(opts?.todayIso);
}

function findSign(state: SignageState, id: string): SignageRow | undefined {
  return state.items.find((item) => item.id === id);
}

function hiddenTarget(id: string, house: unknown, hide: boolean): boolean {
  if (!hide) return false;
  if (house === 'lindon') return true;
  return id.startsWith('lindon:') || id.startsWith('custom:lindon:');
}

export function markSignage(
  state: SignageState | null | undefined,
  id: string,
  result: SignageMark,
  opts?: SignageOptions,
): SignageWriteResult {
  const clean = sanitizeSignageState(state);
  if (!isMark(result)) return fail(clean, 'invalid', opts);
  const today = stampDay(opts);
  if (today === 'invalid') return fail(clean, 'invalid', opts);
  const current = findSign(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(id, current.house, opts?.hideLindon === true)) return fail(clean, 'hidden', opts);
  if (!signageCategoryAllowed(current.house, current.category)) return fail(clean, 'house_rule', opts);
  if (clean.logs.length >= SIGNAGE_LOG_MAX) return fail(clean, 'invalid', opts);
  const items = clean.items.map((item) => (item.id === id ? { ...item, lastAuditedIso: today, condition: result } : item));
  const log: SignageLog = {
    id: nextLogId(clean.logs, current.house),
    house: current.house,
    category: current.category,
    signId: current.id,
    kind: result === 'reprinted' ? 'reprint' : 'audit',
    result,
    loggedIso: today,
    label: current.label,
    notes: '',
  };
  const logs = [...clean.logs, log].sort(compareLogs);
  return { ok: true, id: current.id, state: viewOf({ version: SIGNAGE_VERSION, items, logs }, opts) };
}

export function setSignageNote(
  state: SignageState | null | undefined,
  id: string,
  note: string,
  opts?: SignageOptions,
): SignageWriteResult {
  const clean = sanitizeSignageState(state);
  const current = findSign(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(id, current.house, opts?.hideLindon === true)) return fail(clean, 'hidden', opts);
  const raw = readPlain(note);
  if (raw.length > SIGNAGE_NOTE_LIMIT) return fail(clean, 'invalid', opts);
  if (signageAmenityForbidden(current.house, raw)) return fail(clean, 'amenity', opts);
  const notes = scrubSignageText(raw, current.house, SIGNAGE_NOTE_LIMIT);
  const items = clean.items.map((item) => (item.id === id ? { ...item, notes } : item));
  return { ok: true, id, state: viewOf({ version: SIGNAGE_VERSION, items, logs: clean.logs }, opts) };
}

export function setSignageQr(
  state: SignageState | null | undefined,
  id: string,
  result: string,
  opts?: SignageOptions,
): SignageWriteResult {
  const clean = sanitizeSignageState(state);
  if (!isQr(result)) return fail(clean, 'invalid', opts);
  const current = findSign(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(id, current.house, opts?.hideLindon === true)) return fail(clean, 'hidden', opts);
  const items = clean.items.map((item) => (item.id === id ? { ...item, qrScan: result } : item));
  return { ok: true, id, state: viewOf({ version: SIGNAGE_VERSION, items, logs: clean.logs }, opts) };
}

function nextCustomId(items: readonly SignageRow[], house: SignageHouseId): string {
  const taken = new Set(items.map((item) => item.id));
  let n = 1;
  let id = `custom:${house}:${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `custom:${house}:${n}`;
  }
  return id;
}

export function addSignage(
  state: SignageState | null | undefined,
  draft: SignageDraft,
  opts?: SignageOptions,
): SignageWriteResult {
  const clean = sanitizeSignageState(state);
  if (!isSignageHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isSignageCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!signageCategoryAllowed(draft.house, draft.category)) return fail(clean, 'house_rule', opts);
  if (clean.items.filter((item) => item.custom).length >= SIGNAGE_CUSTOM_MAX) return fail(clean, 'invalid', opts);
  const placementRaw = readPlain(draft.placement);
  const labelRaw = readPlain(draft.label);
  const notesRaw = readPlain(draft.notes);
  if (placementRaw.length < 2 || labelRaw.length < 3) return fail(clean, 'invalid', opts);
  if (placementRaw.length > SIGNAGE_PLACEMENT_LIMIT || labelRaw.length > SIGNAGE_LABEL_LIMIT || notesRaw.length > SIGNAGE_NOTE_LIMIT) {
    return fail(clean, 'invalid', opts);
  }
  if (signageAmenityForbidden(draft.house, `${placementRaw}\n${labelRaw}\n${notesRaw}`)) return fail(clean, 'amenity', opts);
  let cadenceDays = defaultSignageCadence(draft.category);
  if (draft.cadenceDays !== undefined && draft.cadenceDays !== null && `${draft.cadenceDays}`.trim() !== '') {
    const parsed = typeof draft.cadenceDays === 'number' ? draft.cadenceDays : Number(String(draft.cadenceDays).trim());
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > SIGNAGE_CADENCE_MAX) return fail(clean, 'invalid', opts);
    cadenceDays = parsed;
  }
  const placement = scrubSignageText(placementRaw, draft.house, SIGNAGE_PLACEMENT_LIMIT);
  const label = scrubSignageText(labelRaw, draft.house, SIGNAGE_LABEL_LIMIT);
  const notes = scrubSignageText(notesRaw, draft.house, SIGNAGE_NOTE_LIMIT);
  if (placement.length < 2 || label.length < 3) return fail(clean, 'invalid', opts);
  const id = nextCustomId(clean.items, draft.house);
  const item: SignageRow = {
    id,
    house: draft.house,
    category: draft.category,
    placement,
    label,
    cadenceDays,
    lastAuditedIso: null,
    condition: 'unverified',
    qrScan: draft.category === 'welcome_qr_card' ? 'untested' : 'not_a_qr',
    notes,
    custom: true,
  };
  return {
    ok: true,
    id,
    state: viewOf({ version: SIGNAGE_VERSION, items: [...clean.items, item], logs: clean.logs }, opts),
  };
}

export function removeSignage(
  state: SignageState | null | undefined,
  id: string,
  opts?: SignageOptions,
): SignageWriteResult {
  const clean = sanitizeSignageState(state);
  const current = findSign(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(id, current.house, opts?.hideLindon === true)) return fail(clean, 'hidden', opts);
  if (!current.custom || STARTER_IDS.has(current.id)) return fail(clean, 'protected', opts);
  const logs = clean.logs.map((log) => (log.signId === id ? { ...log, signId: null } : log));
  return {
    ok: true,
    id,
    state: viewOf({ version: SIGNAGE_VERSION, items: clean.items.filter((item) => item.id !== id), logs }, opts),
  };
}

function nextLogId(logs: readonly SignageLog[], house: SignageHouseId): string {
  const taken = new Set(logs.map((log) => log.id));
  let n = 1;
  let id = `${house}:log-${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `${house}:log-${n}`;
  }
  return id;
}

export function addSignageLog(
  state: SignageState | null | undefined,
  draft: SignageLogDraft,
  opts?: SignageOptions,
): SignageWriteResult {
  const clean = sanitizeSignageState(state);
  const signIdText = typeof draft.signId === 'string' ? draft.signId : '';
  if (
    opts?.hideLindon === true &&
    (draft.house === 'lindon' || signIdText.startsWith('lindon:') || signIdText.startsWith('custom:lindon:'))
  ) {
    return fail(clean, 'hidden', opts);
  }
  if (!isSignageHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (!isSignageCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!signageCategoryAllowed(draft.house, draft.category)) return fail(clean, 'house_rule', opts);
  if (!isMark(draft.result)) return fail(clean, 'invalid', opts);
  if (clean.logs.length >= SIGNAGE_LOG_MAX) return fail(clean, 'invalid', opts);
  const labelRaw = readPlain(draft.label);
  const notesRaw = readPlain(draft.notes);
  if (labelRaw.length < 3 || labelRaw.length > SIGNAGE_LABEL_LIMIT || notesRaw.length > SIGNAGE_NOTE_LIMIT) return fail(clean, 'invalid', opts);
  if (signageAmenityForbidden(draft.house, `${labelRaw}\n${notesRaw}`)) return fail(clean, 'amenity', opts);
  let loggedIso: string | null;
  if (draft.loggedIso === undefined || draft.loggedIso == null || draft.loggedIso.trim() === '') {
    const today = stampDay(opts);
    if (today === 'invalid') return fail(clean, 'invalid', opts);
    loggedIso = today;
  } else if (!isSignageDay(draft.loggedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    loggedIso = draft.loggedIso.trim();
  }
  let signId: string | null = null;
  if (draft.signId != null && `${draft.signId}`.trim() !== '') {
    const linked = findSign(clean, String(draft.signId));
    if (!linked || linked.house !== draft.house) return fail(clean, 'not_found', opts);
    if (linked.category !== draft.category) return fail(clean, 'house_rule', opts);
    signId = linked.id;
  }
  const label = scrubSignageText(labelRaw, draft.house, SIGNAGE_LABEL_LIMIT);
  if (label.length < 3) return fail(clean, 'invalid', opts);
  const log: SignageLog = {
    id: nextLogId(clean.logs, draft.house),
    house: draft.house,
    category: draft.category,
    signId,
    kind: draft.result === 'reprinted' ? 'reprint' : 'audit',
    result: draft.result,
    loggedIso,
    label,
    notes: scrubSignageText(notesRaw, draft.house, SIGNAGE_NOTE_LIMIT),
  };
  const logs = [...clean.logs, log].sort(compareLogs);
  return { ok: true, id: log.id, state: viewOf({ version: SIGNAGE_VERSION, items: clean.items, logs }, opts) };
}

export function removeSignageLog(
  state: SignageState | null | undefined,
  id: string,
  opts?: SignageOptions,
): SignageWriteResult {
  const clean = sanitizeSignageState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  const current = clean.logs.find((log) => log.id === id);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(id, current.house, opts?.hideLindon === true)) return fail(clean, 'hidden', opts);
  return {
    ok: true,
    id,
    state: viewOf({ version: SIGNAGE_VERSION, items: clean.items, logs: clean.logs.filter((log) => log.id !== id) }, opts),
  };
}

export function resetVisibleSignage(state: SignageState | null | undefined, opts?: { hideLindon?: boolean }): SignageState {
  const hide = opts?.hideLindon === true;
  const houses = new Set(visibleSignageHouses(hide));
  const fresh = SIGNAGE_STARTERS.filter((row) => houses.has(row.house)).map(cloneStarter);
  const clean = sanitizeSignageState(state);
  const hiddenItems = hide ? clean.items.filter((item) => item.house === 'lindon') : [];
  const hiddenLogs = hide ? clean.logs.filter((log) => log.house === 'lindon') : [];
  return projectSignageState(
    { version: SIGNAGE_VERSION, items: [...fresh, ...hiddenItems], logs: hiddenLogs },
    { hideLindon: hide },
  );
}

function selectedHouse(query: SignageQuery): SignageHouseId | 'all' | 'none' {
  if (query.hideLindon === true && query.house === 'lindon') return 'none';
  if (query.house && query.house !== 'all' && isSignageHouse(query.house)) return query.house;
  if (query.house && query.house !== 'all') return 'none';
  return 'all';
}

function queryToday(query: SignageQuery): string {
  return resolveSignageToday(query.todayIso);
}

function sortItems(rows: ListedSignage[]): ListedSignage[] {
  return [...rows].sort((a, b) => {
    const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
    if (houseDelta !== 0) return houseDelta;
    const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
    if (categoryDelta !== 0) return categoryDelta;
    if (a.custom !== b.custom) return a.custom ? 1 : -1;
    return a.label.localeCompare(b.label);
  });
}

export function listSignage(state: SignageState | null | undefined, query: SignageQuery = {}): ListedSignage[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  const hide = query.hideLindon === true;
  const today = queryToday(query);
  const category = query.category && query.category !== 'all' && isSignageCategory(query.category) ? query.category : 'all';
  const rows = projectSignageState(state, { hideLindon: hide }).items.filter((item) => {
    if (house !== 'all' && item.house !== house) return false;
    if (category !== 'all' && item.category !== category) return false;
    return true;
  });
  return sortItems(
    rows.map((item) => {
      const evaluation = evaluateSignage(item, today);
      const scanTarget = item.category === 'welcome_qr_card' ? signageScanTarget(item.house, { hideLindon: hide }) : null;
      const publishedClock = item.category === 'checkout_quiet_hours' ? publishedSignageClock(item.house) : null;
      return {
        id: item.id,
        house: item.house,
        category: item.category,
        placement: redactLindonText(item.placement, hide),
        label: redactLindonText(item.label, hide),
        cadenceDays: item.cadenceDays,
        lastAuditedIso: item.lastAuditedIso,
        condition: item.condition,
        status: evaluation.status,
        notes: redactLindonText(item.notes, hide),
        custom: item.custom,
        qrScan: item.qrScan,
        nextDueIso: evaluation.nextDueIso,
        daysSince: evaluation.daysSince,
        daysRemaining: evaluation.daysRemaining,
        daysPastDue: evaluation.daysPastDue,
        houseLabel: redactLindonText(HOUSE_LABEL[item.house], hide),
        categoryLabel: CATEGORY_LABEL[item.category],
        statusLabel: STATUS_LABEL[evaluation.status],
        qrLabel: QR_LABEL[item.qrScan],
        publishedClock: publishedClock ? redactLindonText(publishedClock, hide) : null,
        scanTarget: scanTarget ? redactLindonText(scanTarget, hide) : null,
      };
    }),
  );
}

export function listSignageLogs(state: SignageState | null | undefined, query: SignageQuery = {}): ListedSignageLog[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  const hide = query.hideLindon === true;
  const category = query.category && query.category !== 'all' && isSignageCategory(query.category) ? query.category : 'all';
  return projectSignageState(state, { hideLindon: hide })
    .logs.filter((log) => (house === 'all' || log.house === house) && (category === 'all' || log.category === category))
    .map((log) => ({
      ...log,
      label: redactLindonText(log.label, hide),
      notes: redactLindonText(log.notes, hide),
      houseLabel: redactLindonText(HOUSE_LABEL[log.house], hide),
      categoryLabel: CATEGORY_LABEL[log.category],
      kindLabel: LOG_KIND_LABEL[log.kind],
      resultLabel: MARK_LABEL[log.result],
    }));
}

export function signageKpis(state: SignageState | null | undefined, query: SignageQuery = {}): SignageKpis {
  const rows = listSignage(state, query);
  return {
    total: rows.length,
    unverified: rows.filter((row) => row.status === 'unverified').length,
    current: rows.filter((row) => row.status === 'current').length,
    dueSoon: rows.filter((row) => row.status === 'due_soon').length,
    overdue: rows.filter((row) => row.status === 'overdue').length,
    needsReprint: rows.filter((row) => row.status === 'needs_reprint').length,
    logCount: listSignageLogs(state, query).length,
  };
}

function scopeLine(query: SignageQuery): string {
  const house = selectedHouse(query);
  if (house === 'none') return 'Scope: no house is in this view.';
  const hide = query.hideLindon === true;
  const ids = house === 'all' ? visibleSignageHouses(hide) : [house];
  const names = ids.map((id) => redactLindonText(HOUSE_LABEL[id], hide));
  if (names.length === 1) return `Scope: ${names[0]}.`;
  if (names.length === 2) return `Scope: ${names[0]} and ${names[1]}.`;
  return `Scope: ${names[0]}, ${names[1]}, and ${names[2]}.`;
}

export function formatSignageBriefText(state: SignageState | null | undefined, query: SignageQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today };
  const hide = query.hideLindon === true;
  const rows = listSignage(state, scoped);
  const logs = listSignageLogs(state, scoped);
  const kpis = signageKpis(state, scoped);
  const lines = [
    'Utah Mountain Luxury',
    SIGNAGE_BRIEF_TITLE,
    `As of ${today}`,
    '',
    scopeLine(query),
    '',
    signageDeskLead(hide),
    '',
    SIGNAGE_HONESTY_NOTICE,
    '',
    'Published stay clocks',
  ];
  for (const house of visibleSignageHouses(hide)) {
    const url = signageScanTarget(house, { hideLindon: hide });
    lines.push(`${HOUSE_LABEL[house]}. ${publishedSignageClock(house)}${url ? ` Live QR ${url}.` : ''}`);
  }
  lines.push(
    '',
    `Signs: ${kpis.total}`,
    `Unverified: ${kpis.unverified}`,
    `Current: ${kpis.current}`,
    `Due soon: ${kpis.dueSoon}`,
    `Overdue: ${kpis.overdue}`,
    `Needs reprint: ${kpis.needsReprint}`,
    `Log rows: ${kpis.logCount}`,
    '',
  );
  if (rows.length === 0) {
    lines.push('No signs are in this view.');
  } else {
    let last: SignageHouseId | null = null;
    for (const row of rows) {
      if (row.house !== last) {
        if (last) lines.push('');
        lines.push(row.houseLabel);
        last = row.house;
      }
      lines.push(row.label);
      lines.push(
        `Placement: ${row.placement}. Category: ${row.categoryLabel}. Status: ${row.statusLabel}. QR: ${row.qrLabel}. Cadence: ${row.cadenceDays} days. Last audited: ${row.lastAuditedIso ?? 'not recorded'}. Next due: ${row.nextDueIso ?? 'not scheduled'}.`,
      );
      if (row.publishedClock) lines.push(`Published clock: ${row.publishedClock}`);
      if (row.scanTarget) lines.push(`Live QR: ${row.scanTarget}`);
      if (row.notes) lines.push(`Note: ${row.notes}`);
    }
  }
  lines.push('');
  lines.push('Reprint and audit log');
  if (logs.length === 0) {
    lines.push('No reprint or audit logs yet.');
  } else {
    for (const log of logs) {
      lines.push(`${log.houseLabel}. ${log.kindLabel}. ${log.resultLabel}. ${log.loggedIso ?? 'date not recorded'}.`);
      lines.push(log.label);
      if (log.notes) lines.push(`Note: ${log.notes}`);
    }
  }
  const body = `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
  return `${redactLindonDocument(body, hide).trim()}\n`;
}

/** Quote commas, quotes, and line breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeSignageCsvCell(value: string): string {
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
  'placement',
  'label',
  'cadence_days',
  'last_audited',
  'next_due',
  'condition',
  'status',
  'qr_scan',
  'notes',
  'scan_target',
  'published_clock',
  'log_kind',
  'log_result',
  'logged_iso',
  'sign_id',
];

export function exportSignageCsv(state: SignageState | null | undefined, query: SignageQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today };
  const hide = query.hideLindon === true;
  const lines = [CSV_HEADER.join(',')];
  const push = (cells: string[]) => {
    lines.push(cells.map((cell) => escapeSignageCsvCell(redactLindonText(cell, hide))).join(','));
  };
  for (const row of listSignage(state, scoped)) {
    push([
      'item',
      row.id,
      row.house,
      row.houseLabel,
      row.category,
      row.categoryLabel,
      row.placement,
      row.label,
      String(row.cadenceDays),
      row.lastAuditedIso ?? '',
      row.nextDueIso ?? '',
      row.condition,
      row.status,
      row.qrScan,
      row.notes,
      row.scanTarget ?? '',
      row.publishedClock ?? '',
      '',
      '',
      '',
      '',
    ]);
  }
  for (const log of listSignageLogs(state, scoped)) {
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
      log.notes,
      '',
      '',
      log.kind,
      log.result,
      log.loggedIso ?? '',
      log.signId ?? '',
    ]);
  }
  return redactLindonDocument(`${lines.join('\n')}\n`, hide);
}

export function exportSignageJson(state: SignageState | null | undefined, query: SignageQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today };
  const hide = query.hideLindon === true;
  const rows = listSignage(state, scoped);
  const logs = listSignageLogs(state, scoped);
  const body = {
    version: SIGNAGE_VERSION,
    title: SIGNAGE_BRIEF_TITLE,
    asOf: today,
    partnerView: hide,
    kpis: signageKpis(state, scoped),
    items: rows.map((row) => ({
      id: row.id,
      house: row.house,
      houseLabel: row.houseLabel,
      category: row.category,
      categoryLabel: row.categoryLabel,
      placement: row.placement,
      label: row.label,
      cadenceDays: row.cadenceDays,
      lastAuditedIso: row.lastAuditedIso,
      nextDueIso: row.nextDueIso,
      condition: row.condition,
      status: row.status,
      statusLabel: row.statusLabel,
      qrScan: row.qrScan,
      qrLabel: row.qrLabel,
      notes: row.notes,
      custom: row.custom,
      scanTarget: row.scanTarget,
      publishedClock: row.publishedClock,
      daysSince: row.daysSince,
      daysRemaining: row.daysRemaining,
      daysPastDue: row.daysPastDue,
    })),
    logs: logs.map((log) => ({
      id: log.id,
      house: log.house,
      houseLabel: log.houseLabel,
      category: log.category,
      categoryLabel: log.categoryLabel,
      signId: log.signId,
      kind: log.kind,
      kindLabel: log.kindLabel,
      result: log.result,
      resultLabel: log.resultLabel,
      label: log.label,
      loggedIso: log.loggedIso,
      notes: log.notes,
    })),
  };
  return redactLindonDocument(`${JSON.stringify(body, null, 2)}\n`, hide);
}

export function signageRefusalMessage(reason: SignageRefusal): string {
  if (reason === 'hidden') return 'That house is off this desk.';
  if (reason === 'house_rule') return 'That sign category does not belong on this house.';
  if (reason === 'amenity') return 'That note names an amenity this house does not have.';
  if (reason === 'protected') return 'Starter signs stay on the desk.';
  if (reason === 'not_found') return 'That sign is not on this desk.';
  return 'Check the house, category, and sign name.';
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: SignageStore): RawRead {
  try {
    const value = store.getItem(SIGNAGE_STORAGE_KEY);
    return { ok: true, raw: typeof value === 'string' ? value : null };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { items: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== SIGNAGE_VERSION) return null;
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
    if (row.house === 'lindon' || id.startsWith('lindon:') || id.startsWith('custom:lindon:')) kept.push({ ...row });
  }
  return kept;
}

function serializeItem(item: SignageRow): Record<string, unknown> {
  return {
    id: item.id,
    house: item.house,
    category: item.category,
    placement: item.placement,
    label: item.label,
    cadenceDays: item.cadenceDays,
    lastAuditedIso: item.lastAuditedIso,
    condition: item.condition,
    qrScan: item.qrScan,
    notes: item.notes,
    custom: item.custom,
  };
}

function serializeLog(log: SignageLog): Record<string, unknown> {
  return {
    id: log.id,
    house: log.house,
    category: log.category,
    signId: log.signId,
    kind: log.kind,
    result: log.result,
    loggedIso: log.loggedIso,
    label: log.label,
    notes: log.notes,
  };
}

export function loadSignageDesk(store: SignageStore, opts?: { hideLindon?: boolean }): SignageState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterSignageState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterSignageState(opts);
  return projectSignageState(sanitizeSignageState({ items: stored.items, logs: stored.logs }), opts);
}

/**
 * A hidden-house save writes the visible rows, then puts stored Lindon rows back
 * unchanged. Unreadable storage is left alone.
 */
export function saveSignageDesk(
  store: SignageStore,
  state: SignageState | null | undefined,
  opts?: { hideLindon?: boolean },
): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeSignageState(state);
  if (!hide) {
    try {
      store.setItem(
        SIGNAGE_STORAGE_KEY,
        JSON.stringify({
          version: SIGNAGE_VERSION,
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
  const visible = projectSignageState(clean, { hideLindon: true });
  const itemIds = new Set(keptItems.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const items = [...visible.items.filter((item) => !itemIds.has(item.id)).map(serializeItem), ...keptItems];
  const logs = [...visible.logs.filter((log) => !logIds.has(log.id)).map(serializeLog), ...keptLogs];
  try {
    store.setItem(SIGNAGE_STORAGE_KEY, JSON.stringify({ version: SIGNAGE_VERSION, items, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: SignageHouseId): string {
  return SIGNAGE_STARTERS.filter((item) => item.house === house)
    .map((item) => `${item.category}\n${item.placement}\n${item.label}`)
    .join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  for (const item of SIGNAGE_STARTERS) {
    if (seen.has(item.id)) throw new Error(`signage duplicate ${item.id}`);
    seen.add(item.id);
    if (!item.id.startsWith(`${item.house}:`)) throw new Error(`signage id house ${item.id}`);
    if (!signageCategoryAllowed(item.house, item.category)) throw new Error(`signage rule ${item.id}`);
    if (item.lastAuditedIso !== null || item.condition !== 'unverified' || item.notes !== '' || item.custom !== false) {
      throw new Error(`signage blank ${item.id}`);
    }
    if (item.cadenceDays !== defaultSignageCadence(item.category)) throw new Error(`signage cadence ${item.id}`);
    if (item.cadenceDays <= SIGNAGE_DUE_SOON_DAYS) throw new Error(`signage due soon ${item.id}`);
    const qr: SignageQr = item.category === 'welcome_qr_card' ? 'untested' : 'not_a_qr';
    if (item.qrScan !== qr) throw new Error(`signage qr ${item.id}`);
    if (scrubSignageText(item.label, item.house, SIGNAGE_LABEL_LIMIT) !== item.label) throw new Error(`signage scrub ${item.id}`);
    if (scrubSignageText(item.placement, item.house, SIGNAGE_PLACEMENT_LIMIT) !== item.placement) {
      throw new Error(`signage placement ${item.id}`);
    }
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(`${item.label} ${item.placement}`)) throw new Error(`signage secret ${item.id}`);
    if (/\d/.test(`${item.label} ${item.placement}`)) throw new Error(`signage digit ${item.id}`);
  }
  for (const house of SIGNAGE_HOUSES) {
    if (scrubSignageText(HOUSE_AREA[house], house, 400) !== HOUSE_AREA[house]) throw new Error(`signage area ${house}`);
    if (/\d|@|\$/.test(HOUSE_AREA[house])) throw new Error(`signage area digit ${house}`);
    const clock = publishedSignageClock(house);
    if (!clock.includes(houseStay(house).checkIn) || !clock.includes(houseStay(house).checkOut)) throw new Error(`signage clock ${house}`);
    if (!clock.includes(quietHoursSentence(house))) throw new Error(`signage quiet ${house}`);
    if (house !== 'lindon' && /\blindon\b/i.test(clock)) throw new Error(`signage clock name ${house}`);
  }
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/hot_tub_rules/.test(river) || !/barrel_sauna_card/.test(river) || !/septic_bath_placard/.test(river) || !/ev_charger_sign/.test(river)) {
    throw new Error('river signs');
  }
  if (/casita|pool table|arcade|game room|brick fireplace|stone fireplace|covered porch/i.test(river)) throw new Error('river amenity leak');
  if (!/hot_tub_rules/.test(ranch) || !/casita_gameroom_sign/.test(ranch) || !/fireplace_porch_card/.test(ranch)) throw new Error('ranch signs');
  if (/barrel sauna|septic|ev charger|stone fireplace|covered porch/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/fireplace_porch_card/.test(lindon) || !/stone fireplace/i.test(lindon) || !/covered porch/i.test(lindon)) throw new Error('lindon signs');
  if (/hot tub|sauna|septic|ev charger|casita|pool table|arcade|game room|brick fireplace/i.test(lindon)) throw new Error('lindon amenity leak');
  if (SIGNAGE_STARTERS.some((item) => item.category === 'hot_tub_rules' && item.house === 'lindon')) throw new Error('lindon tub');
  if (SIGNAGE_STARTERS.some((item) => item.category === 'barrel_sauna_card' && item.house !== 'river')) throw new Error('sauna house');
  if (SIGNAGE_STARTERS.some((item) => item.category === 'septic_bath_placard' && item.house !== 'river')) throw new Error('septic house');
  if (SIGNAGE_STARTERS.some((item) => item.category === 'ev_charger_sign' && item.house !== 'river')) throw new Error('ev house');
  if (SIGNAGE_STARTERS.some((item) => item.category === 'casita_gameroom_sign' && item.house !== 'ranch')) throw new Error('casita house');
  if (SIGNAGE_STARTERS.some((item) => item.category === 'fireplace_porch_card' && item.house === 'river')) throw new Error('river hearth');
  if (starterSignageState().logs.length !== 0) throw new Error('signage log not empty');
  if (/\blindon\b/i.test(signageDeskLead(true))) throw new Error('partner lead');
  if (/stone fireplace|covered porch/i.test(signageDeskLead(true))) throw new Error('partner porch');
  if (!/Lindon House/.test(signageDeskLead(false))) throw new Error('owner lead');
  if (SIGNAGE_SCAN_URL.river.includes('river-house') || SIGNAGE_SCAN_URL.ranch.includes('river-house')) throw new Error('scan path');
  if (/\$\d|\b\d{3}-\d{3}-\d{4}\b/.test(`${signageDeskLead(false)}\n${SIGNAGE_HONESTY_NOTICE}`)) throw new Error('lead secret');
}

assertCatalog();
