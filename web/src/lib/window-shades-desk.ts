/**
 * Owner interior window treatments, blackout shades, screens, and sliders.
 *
 * Distinct from exterior roof and gutter inspections and from furniture and art.
 * River (Provo Canyon) keeps Main Lodge panoramic canyon glazing, Main Lodge
 * and Recreation Wing bedroom blackout shades, cordless and wand blind
 * child-safety, exterior deck slider tracks and latches, and window-screen
 * tears. River has no fenced yard, pool table, or arcade.
 * The Ranch House keeps main-house blackout curtains and blinds, the detached
 * casita shades and entry-door screen, a fenced-yard slider track, and a
 * cordless child-safety audit. The Ranch has no barrel sauna, septic, or EV
 * charger.
 * Lindon keeps primary and guest bedroom blackout curtains and blinds, covered
 * porch screens and weatherstrip, a fenced-yard patio door, and a cordless
 * child-safety audit. Lindon has no hot tub, barrel sauna, game room, septic,
 * or EV charger.
 *
 * Every starter checkpoint begins unverified. The inspection log starts empty.
 * A partner session passes `hideLindon`. Those saves leave Lindon rows on disk
 * under `uml-window-shades-v1` and omit them from the desk, the brief, and
 * exports. This desk does not compute a management fee or a partner split.
 */

export const WINDOW_SHADES_STORAGE_KEY = 'uml-window-shades-v1';
export const WINDOW_SHADES_VERSION = 1;
export const WINDOW_SHADES_BRIEF_TITLE = 'Window Treatments & Glazing Audit Brief';
export const WINDOW_DUE_SOON_DAYS = 14;
export const BLACKOUT_CADENCE_DAYS = 90;
export const CORDLESS_CADENCE_DAYS = 30;
export const SCREEN_CADENCE_DAYS = 90;
export const SLIDER_CADENCE_DAYS = 30;
export const GLASS_CADENCE_DAYS = 30;
export const WINDOW_LABEL_LIMIT = 140;
export const WINDOW_ZONE_LIMIT = 120;
export const WINDOW_NOTE_LIMIT = 400;
export const WINDOW_CADENCE_MAX = 3650;
export const WINDOW_CUSTOM_MAX = 80;
export const WINDOW_LOG_MAX = 240;

export const CORDLESS_CHILD_SAFETY_NOTICE =
  'Cordless Window-Covering Child-Safety Notice: inspect every guest sleeping and common space for dangling blind cords or broken wand stops, immediately remove or retrofit any corded hazard to CPSC cordless standards, and verify patio-door secondary security latches before family arrivals.';

export const WINDOW_SHADES_HONESTY_NOTICE =
  'Checkpoints stay unverified until an owner records a real window-treatment audit. The inspection log starts empty. This desk does not invent shade brands, window dimensions, glass-cleaner prices, vendor names, or phone numbers, and it does not store door codes or Wi-Fi passwords.';

export const WINDOW_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type WindowHouseId = (typeof WINDOW_HOUSES)[number];

export const WINDOW_CATEGORIES = [
  'bedroom_blackout_shades',
  'cordless_child_safety',
  'window_screens_seals',
  'patio_slider_tracks',
  'panoramic_glass_clean',
] as const;
export type WindowCategory = (typeof WINDOW_CATEGORIES)[number];

export const WINDOW_CONDITIONS = ['unverified', 'pass', 'watch', 'needs_repair'] as const;
export type WindowCondition = (typeof WINDOW_CONDITIONS)[number];

export const WINDOW_AUDIT_RESULTS = ['pass', 'watch', 'needs_repair'] as const;
export type WindowAuditResult = (typeof WINDOW_AUDIT_RESULTS)[number];

export const WINDOW_CADENCE_STATUSES = ['unverified', 'current', 'due_soon', 'overdue', 'needs_repair'] as const;
export type WindowCadenceStatus = (typeof WINDOW_CADENCE_STATUSES)[number];

export const HOUSE_LABEL: Record<WindowHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<WindowHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_AREA: Record<WindowHouseId, string> = {
  river:
    'Main Lodge panoramic canyon glazing streak and seal audit, Main Lodge and Recreation Wing bedroom blackout shades, cordless and wand blind child-safety, exterior deck slider track and latch alignment, and window-screen tear inspection.',
  ranch:
    'Main House bedroom blackout curtains and blinds, detached casita blackout shades and entry-door screen and seal, fenced yard patio slider track cleanout and lock check, and cordless blind child-safety.',
  lindon:
    'Primary and guest bedroom blackout curtains and blinds, covered porch window screens and entry weatherstrip seal, fenced yard patio door track and lock check, and cordless blind child-safety.',
};

export const CATEGORY_LABEL: Record<WindowCategory, string> = {
  bedroom_blackout_shades: 'Bedroom blackout shades',
  cordless_child_safety: 'Cordless child safety',
  window_screens_seals: 'Window screens and seals',
  patio_slider_tracks: 'Patio and slider tracks',
  panoramic_glass_clean: 'Panoramic glass',
};

export const CONDITION_LABEL: Record<WindowCondition, string> = {
  unverified: 'Unverified',
  pass: 'Pass',
  watch: 'Watch',
  needs_repair: 'Needs repair',
};

export const STATUS_LABEL: Record<WindowCadenceStatus, string> = {
  unverified: 'Unverified',
  current: 'Current',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  needs_repair: 'Needs repair',
};

export const RESULT_LABEL: Record<WindowAuditResult, string> = {
  pass: 'Pass',
  watch: 'Watch',
  needs_repair: 'Needs repair',
};

const LINDON_LEAD =
  'Lindon House keeps primary and guest bedroom blackout curtains and blinds, covered porch window screens and an entry weatherstrip seal check, a fenced yard patio door track and lock check, and a cordless blind child-safety audit. No hot tub, barrel sauna, game room, septic, or EV charger.';

export type WindowCheckpoint = {
  id: string;
  house: WindowHouseId;
  category: WindowCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  lastCheckedIso: string | null;
  condition: WindowCondition;
  notes: string;
  custom: boolean;
};

export type WindowAuditLog = {
  id: string;
  house: WindowHouseId;
  category: WindowCategory;
  checkpointId: string | null;
  result: WindowAuditResult;
  label: string;
  loggedIso: string | null;
  notes: string;
};

export type WindowState = {
  version: typeof WINDOW_SHADES_VERSION;
  checkpoints: WindowCheckpoint[];
  logs: WindowAuditLog[];
};

export type WindowOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type WindowAuditOptions = WindowOptions & {
  notes?: string | null;
};

export type WindowQuery = WindowOptions & {
  house?: WindowHouseId | 'all';
  category?: WindowCategory | 'all';
};

export type WindowCheckpointDraft = {
  house: string;
  category: string;
  zone: string;
  label: string;
  cadenceDays?: number | string | null;
  notes?: string | null;
};

export type WindowRefusal = 'hidden' | 'invalid' | 'amenity' | 'protected' | 'not_found' | 'house_rule';

export type WindowWriteResult =
  | { ok: true; state: WindowState; id: string }
  | { ok: false; reason: WindowRefusal; state: WindowState };

export type WindowEvaluation = {
  status: WindowCadenceStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
};

export type ListedWindowCheckpoint = WindowCheckpoint & {
  status: WindowCadenceStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
  houseLabel: string;
  categoryLabel: string;
  conditionLabel: string;
  statusLabel: string;
};

export type ListedWindowLog = WindowAuditLog & {
  houseLabel: string;
  categoryLabel: string;
  resultLabel: string;
};

export type WindowKpis = {
  total: number;
  unverified: number;
  current: number;
  dueSoon: number;
  overdue: number;
  needsRepair: number;
  /** Rows whose recorded condition is watch. A watch row still carries a calendar status. */
  watch: number;
  logCount: number;
};

/** Storage with getItem and setItem. Tests pass an in-memory store. */
export type WindowStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<WindowHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<WindowCategory, number> = {
  bedroom_blackout_shades: 0,
  cordless_child_safety: 1,
  window_screens_seals: 2,
  patio_slider_tracks: 3,
  panoramic_glass_clean: 4,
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
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bcovered\s+porch\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bmain\s+lodges?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\bpanoramic\b/gi,
  /\bcanyon\s+glazing\b/gi,
  /\bcovered\s+porch\b/gi,
  /\bpool[-\s]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverbanks?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\bprovo\s+river\b/gi,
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
  /\bcasitas?\b/gi,
  /\bmain\s+lodges?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\bpanoramic\b/gi,
  /\bcanyon\s+glazing\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverbanks?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\bprovo\s+river\b/gi,
];

const AMENITY: Record<WindowHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

const LINDON_WORD = /\blindon(?:'s|’s)?\b/gi;

export function defaultWindowCadence(category: WindowCategory): number {
  if (category === 'bedroom_blackout_shades') return BLACKOUT_CADENCE_DAYS;
  if (category === 'cordless_child_safety') return CORDLESS_CADENCE_DAYS;
  if (category === 'window_screens_seals') return SCREEN_CADENCE_DAYS;
  if (category === 'patio_slider_tracks') return SLIDER_CADENCE_DAYS;
  return GLASS_CADENCE_DAYS;
}

function starter(
  id: string,
  house: WindowHouseId,
  category: WindowCategory,
  zone: string,
  label: string,
): WindowCheckpoint {
  return Object.freeze({
    id,
    house,
    category,
    zone,
    label,
    cadenceDays: defaultWindowCadence(category),
    lastCheckedIso: null,
    condition: 'unverified',
    notes: '',
    custom: false,
  });
}

export const WINDOW_SHADES_STARTERS: readonly WindowCheckpoint[] = Object.freeze([
  starter(
    'river:lodge-blackout',
    'river',
    'bedroom_blackout_shades',
    'Main Lodge',
    'Main Lodge bedroom blackout shades',
  ),
  starter(
    'river:rec-blackout',
    'river',
    'bedroom_blackout_shades',
    'Recreation Wing',
    'Recreation Wing bedroom blackout shades',
  ),
  starter(
    'river:lodge-cordless',
    'river',
    'cordless_child_safety',
    'Main Lodge',
    'Main Lodge cordless and wand blind child-safety check',
  ),
  starter(
    'river:rec-cordless',
    'river',
    'cordless_child_safety',
    'Recreation Wing',
    'Recreation Wing cordless and wand blind child-safety check',
  ),
  starter(
    'river:lodge-screens',
    'river',
    'window_screens_seals',
    'Main Lodge',
    'Main Lodge window-screen tear inspection',
  ),
  starter(
    'river:rec-screens',
    'river',
    'window_screens_seals',
    'Recreation Wing',
    'Recreation Wing window-screen tear inspection',
  ),
  starter(
    'river:deck-slider',
    'river',
    'patio_slider_tracks',
    'Exterior deck',
    'Exterior deck slider track and latch alignment',
  ),
  starter(
    'river:lodge-glass',
    'river',
    'panoramic_glass_clean',
    'Main Lodge',
    'Main Lodge panoramic canyon glazing streak and seal audit',
  ),
  starter(
    'ranch:main-blackout',
    'ranch',
    'bedroom_blackout_shades',
    'Main House bedrooms',
    'Main House bedroom blackout curtains and blinds',
  ),
  starter(
    'ranch:casita-blackout',
    'ranch',
    'bedroom_blackout_shades',
    'Detached casita',
    'Detached casita blackout shades',
  ),
  starter(
    'ranch:casita-screen',
    'ranch',
    'window_screens_seals',
    'Detached casita',
    'Detached casita entry-door screen and seal check',
  ),
  starter(
    'ranch:yard-slider',
    'ranch',
    'patio_slider_tracks',
    'Fenced yard',
    'Fenced yard patio slider track cleanout and lock check',
  ),
  starter(
    'ranch:main-cordless',
    'ranch',
    'cordless_child_safety',
    'Main House bedrooms',
    'Main House cordless blind child-safety audit',
  ),
  starter(
    'ranch:casita-cordless',
    'ranch',
    'cordless_child_safety',
    'Detached casita',
    'Detached casita cordless blind child-safety audit',
  ),
  starter(
    'lindon:primary-blackout',
    'lindon',
    'bedroom_blackout_shades',
    'Primary bedrooms',
    'Primary bedroom blackout curtains and blinds',
  ),
  starter(
    'lindon:guest-blackout',
    'lindon',
    'bedroom_blackout_shades',
    'Guest bedrooms',
    'Guest bedroom blackout curtains and blinds',
  ),
  starter(
    'lindon:porch-screens',
    'lindon',
    'window_screens_seals',
    'Covered porch',
    'Covered porch window screens',
  ),
  starter(
    'lindon:porch-seal',
    'lindon',
    'window_screens_seals',
    'Covered porch',
    'Covered porch entry weatherstrip seal check',
  ),
  starter(
    'lindon:yard-slider',
    'lindon',
    'patio_slider_tracks',
    'Fenced yard',
    'Fenced yard patio door track and lock check',
  ),
  starter(
    'lindon:primary-cordless',
    'lindon',
    'cordless_child_safety',
    'Primary bedrooms',
    'Primary bedroom cordless blind child-safety audit',
  ),
  starter(
    'lindon:guest-cordless',
    'lindon',
    'cordless_child_safety',
    'Guest bedrooms',
    'Guest bedroom cordless blind child-safety audit',
  ),
]);

const STARTER_BY_ID = new Map(WINDOW_SHADES_STARTERS.map((row) => [row.id, row]));
const STARTER_IDS = new Set(STARTER_BY_ID.keys());

export function visibleWindowHouses(hideLindon = false): WindowHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

/** Panoramic canyon glazing is published at the River House only. */
export function windowCategoryAllowed(house: WindowHouseId, category: WindowCategory): boolean {
  if (category === 'panoramic_glass_clean') return house === 'river';
  return (WINDOW_CATEGORIES as readonly string[]).includes(category);
}

export function categoriesForHouse(house: WindowHouseId): WindowCategory[] {
  return WINDOW_CATEGORIES.filter((category) => windowCategoryAllowed(house, category));
}

export function categoriesOnDesk(hideLindon = false): WindowCategory[] {
  const allowed = new Set<WindowCategory>();
  for (const house of visibleWindowHouses(hideLindon)) {
    for (const category of categoriesForHouse(house)) allowed.add(category);
  }
  return WINDOW_CATEGORIES.filter((category) => allowed.has(category));
}

export function windowShadesDeskLead(hideLindon = false): string {
  const opening =
    'Owner desk for bedroom blackout shades, cordless child-safety, window screens and seals, patio and slider tracks, and panoramic glazing cleanliness. Separate from roof and gutter inspections and from furniture and art. Checkpoints start unverified and the inspection log starts empty.';
  const river =
    'The Provo Canyon River House keeps Main Lodge panoramic canyon glazing, Main Lodge and Recreation Wing bedroom blackout shades, a cordless and wand blind child-safety check, exterior deck slider track and latch alignment, and a window-screen tear inspection. No fenced yard, pool table, or arcade.';
  const ranch =
    'The Ranch House keeps Main House bedroom blackout curtains and blinds, detached casita blackout shades and an entry-door screen and seal check, a fenced yard patio slider track cleanout and lock check, and a cordless blind child-safety audit. No barrel sauna, septic, or EV charger.';
  const houses = hideLindon ? `${river} ${ranch}` : `${river} ${ranch} ${LINDON_LEAD}`;
  return `${opening} ${houses} ${CORDLESS_CHILD_SAFETY_NOTICE}`;
}

export function isWindowHouse(value: unknown): value is WindowHouseId {
  return typeof value === 'string' && (WINDOW_HOUSES as readonly string[]).includes(value);
}

export function isWindowCategory(value: unknown): value is WindowCategory {
  return typeof value === 'string' && (WINDOW_CATEGORIES as readonly string[]).includes(value);
}

export function isWindowCondition(value: unknown): value is WindowCondition {
  return typeof value === 'string' && (WINDOW_CONDITIONS as readonly string[]).includes(value);
}

export function isWindowAuditResult(value: unknown): value is WindowAuditResult {
  return typeof value === 'string' && (WINDOW_AUDIT_RESULTS as readonly string[]).includes(value);
}

export function isWindowDay(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function resolveWindowToday(todayIso?: string | null): string {
  if (typeof todayIso === 'string' && isWindowDay(todayIso)) return todayIso;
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
export function windowNextDueIso(lastCheckedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastCheckedIso !== 'string' || !isWindowDay(lastCheckedIso)) return null;
  if (!Number.isInteger(cadenceDays) || cadenceDays < 1 || cadenceDays > WINDOW_CADENCE_MAX) return null;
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

export function windowAmenityForbidden(house: WindowHouseId, text: string): boolean {
  if (!isWindowHouse(house) || typeof text !== 'string' || text.trim() === '') return false;
  return matchesAny(text, AMENITY[house]);
}

/** Strip phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities. */
export function scrubWindowText(note: unknown, house: WindowHouseId, max = WINDOW_NOTE_LIMIT): string {
  if (typeof note !== 'string' || !isWindowHouse(house)) return '';
  const limit = Number.isInteger(max) && max > 0 ? max : WINDOW_NOTE_LIMIT;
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

function normalizeCadence(value: unknown, category: WindowCategory): number {
  const cadence = typeof value === 'number' ? value : Number(value);
  if (Number.isInteger(cadence) && cadence >= 1 && cadence <= WINDOW_CADENCE_MAX) return cadence;
  return defaultWindowCadence(category);
}

function normalizeDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || !isWindowDay(trimmed)) return null;
  return trimmed;
}

function normalizeCondition(value: unknown, lastCheckedIso: string | null): WindowCondition {
  if (!lastCheckedIso) return 'unverified';
  if (value === 'pass' || value === 'watch' || value === 'needs_repair') return value;
  return 'pass';
}

/**
 * UTC cadence against todayIso.
 * No check date stays unverified and has no next due date.
 * needs_repair wins over the calendar.
 * Overdue begins the UTC day after nextDueIso. The due day is due_soon.
 * Due soon is the last 14 days of the cadence, including the due day.
 * A future check date stays current.
 * An invalid todayIso does not consult the clock.
 */
export function evaluateWindowCheckpoint(
  row: {
    lastCheckedIso?: string | null;
    cadenceDays?: number | null;
    condition?: string | null;
    category?: string | null;
  } | null | undefined,
  todayIso?: string,
): WindowEvaluation {
  const category = isWindowCategory(row?.category) ? row.category : 'bedroom_blackout_shades';
  const cadence = normalizeCadence(row?.cadenceDays, category);
  const last = typeof row?.lastCheckedIso === 'string' && isWindowDay(row.lastCheckedIso) ? row.lastCheckedIso : null;
  if (!last) return { status: 'unverified', nextDueIso: null, daysSince: null, daysRemaining: null };
  const nextDueIso = windowNextDueIso(last, cadence);
  const repair = row?.condition === 'needs_repair';
  if (todayIso != null && !isWindowDay(todayIso)) {
    return {
      status: repair ? 'needs_repair' : 'current',
      nextDueIso,
      daysSince: null,
      daysRemaining: null,
    };
  }
  const today = todayIso == null ? resolveWindowToday() : todayIso;
  const daysSince = utcDaysBetween(last, today);
  const daysRemaining = cadence - daysSince;
  if (repair) return { status: 'needs_repair', nextDueIso, daysSince, daysRemaining };
  if (daysSince > cadence) return { status: 'overdue', nextDueIso, daysSince, daysRemaining };
  if (daysRemaining <= WINDOW_DUE_SOON_DAYS) return { status: 'due_soon', nextDueIso, daysSince, daysRemaining };
  return { status: 'current', nextDueIso, daysSince, daysRemaining };
}

function cloneStarter(row: WindowCheckpoint): WindowCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastCheckedIso: null,
    condition: 'unverified',
    notes: '',
    custom: false,
  };
}

function presentText(text: string, fallback: string): string {
  return /[A-Za-z0-9]/.test(text) ? text : fallback;
}

function redactCheckpoint(row: WindowCheckpoint, hide: boolean): WindowCheckpoint {
  if (!hide) return row;
  return {
    ...row,
    zone: presentText(redactLindon(row.zone, true), 'Window zone'),
    label: presentText(redactLindon(row.label, true), 'Window checkpoint'),
    notes: redactLindon(row.notes, true),
  };
}

function redactLog(row: WindowAuditLog, hide: boolean): WindowAuditLog {
  if (!hide) return row;
  return {
    ...row,
    label: presentText(redactLindon(row.label, true), 'Window audit'),
    notes: redactLindon(row.notes, true),
  };
}

function targetsLindon(id: string, house: WindowHouseId | null): boolean {
  if (house === 'lindon') return true;
  if (id.startsWith('lindon:') || id.startsWith('custom:lindon:') || id.startsWith('log:lindon:')) return true;
  return STARTER_BY_ID.get(id)?.house === 'lindon';
}

function hiddenTarget(id: string, house: WindowHouseId | null, opts?: WindowOptions): boolean {
  return opts?.hideLindon === true && targetsLindon(id, house);
}

function hiddenRow(row: { id: string; house: WindowHouseId }, hide: boolean): boolean {
  return hide && targetsLindon(row.id, row.house);
}

function sanitizeCustom(row: Record<string, unknown>): WindowCheckpoint | null {
  if (typeof row.id !== 'string' || !ROW_ID.test(row.id) || STARTER_IDS.has(row.id)) return null;
  if (!isWindowHouse(row.house) || !isWindowCategory(row.category)) return null;
  if (!row.id.startsWith(`custom:${row.house}:`)) return null;
  if (!windowCategoryAllowed(row.house, row.category)) return null;
  const zoneRaw = readPlain(row.zone);
  const labelRaw = readPlain(row.label);
  if (!usable(zoneRaw) || !usable(labelRaw)) return null;
  if (zoneRaw.length > WINDOW_ZONE_LIMIT || labelRaw.length > WINDOW_LABEL_LIMIT) return null;
  if (windowAmenityForbidden(row.house, `${zoneRaw}\n${labelRaw}`)) return null;
  const zone = scrubWindowText(zoneRaw, row.house, WINDOW_ZONE_LIMIT);
  const label = scrubWindowText(labelRaw, row.house, WINDOW_LABEL_LIMIT);
  const notes = scrubWindowText(row.notes, row.house);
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

function sanitizeLog(row: unknown, seen: Set<string>): WindowAuditLog | null {
  if (!isRecord(row) || typeof row.id !== 'string' || !ROW_ID.test(row.id) || seen.has(row.id)) return null;
  if (!isWindowHouse(row.house) || !isWindowCategory(row.category) || !isWindowAuditResult(row.result)) return null;
  if (!row.id.startsWith(`log:${row.house}:`)) return null;
  if (!windowCategoryAllowed(row.house, row.category)) return null;
  const labelRaw = readPlain(row.label);
  if (!usable(labelRaw) || labelRaw.length > WINDOW_LABEL_LIMIT) return null;
  if (windowAmenityForbidden(row.house, labelRaw)) return null;
  const label = scrubWindowText(labelRaw, row.house, WINDOW_LABEL_LIMIT);
  if (!usable(label)) return null;
  const checkpointId = typeof row.checkpointId === 'string' && ROW_ID.test(row.checkpointId) ? row.checkpointId : null;
  if (checkpointId && targetsLindon(checkpointId, null) && row.house !== 'lindon') return null;
  seen.add(row.id);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    checkpointId,
    result: row.result,
    label,
    loggedIso: normalizeDay(row.loggedIso),
    notes: scrubWindowText(row.notes, row.house),
  };
}

export function sanitizeWindowState(state: unknown): WindowState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastCheckedIso: string | null; condition: WindowCondition; notes: string }>();
  const customs: WindowCheckpoint[] = [];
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
        notes: scrubWindowText(row.notes, known.house),
      });
      continue;
    }
    if (customs.length >= WINDOW_CUSTOM_MAX || seenCustom.has(row.id)) continue;
    const custom = sanitizeCustom(row);
    if (!custom) continue;
    seenCustom.add(custom.id);
    customs.push(custom);
  }
  const checkpoints = [
    ...WINDOW_SHADES_STARTERS.map((row) => {
      const base = cloneStarter(row);
      const overlay = overlays.get(row.id);
      if (!overlay) return base;
      return { ...base, lastCheckedIso: overlay.lastCheckedIso, condition: overlay.condition, notes: overlay.notes };
    }),
    ...customs,
  ];
  const seenLogs = new Set<string>();
  const logs: WindowAuditLog[] = [];
  for (const row of logsIn) {
    if (logs.length >= WINDOW_LOG_MAX) break;
    const log = sanitizeLog(row, seenLogs);
    if (log) logs.push(log);
  }
  return { version: WINDOW_SHADES_VERSION, checkpoints, logs };
}

export function projectWindowState(state: WindowState | null | undefined, opts?: { hideLindon?: boolean }): WindowState {
  const hide = opts?.hideLindon === true;
  const clean = state ?? { version: WINDOW_SHADES_VERSION, checkpoints: [], logs: [] };
  return {
    version: WINDOW_SHADES_VERSION,
    checkpoints: clean.checkpoints.filter((row) => !hiddenRow(row, hide)).map((row) => redactCheckpoint(row, hide)),
    logs: clean.logs.filter((row) => !hiddenRow(row, hide)).map((row) => redactLog(row, hide)),
  };
}

export function starterWindowState(opts?: { hideLindon?: boolean }): WindowState {
  return projectWindowState(
    {
      version: WINDOW_SHADES_VERSION,
      checkpoints: WINDOW_SHADES_STARTERS.map((row) => cloneStarter(row)),
      logs: [],
    },
    opts,
  );
}

function viewOf(state: WindowState, opts?: WindowOptions): WindowState {
  return projectWindowState(state, { hideLindon: opts?.hideLindon === true });
}

function fail(state: WindowState | null | undefined, reason: WindowRefusal, opts?: WindowOptions): WindowWriteResult {
  const clean = sanitizeWindowState(state ?? { version: WINDOW_SHADES_VERSION, checkpoints: [], logs: [] });
  return { ok: false, reason, state: viewOf(clean, opts) };
}

function stampDay(opts?: WindowOptions): string | 'invalid' {
  if (opts && 'todayIso' in opts && opts.todayIso != null) {
    return isWindowDay(opts.todayIso) ? opts.todayIso : 'invalid';
  }
  return resolveWindowToday();
}

function nextSerial(prefix: string, ids: readonly string[]): string {
  const taken = new Set(ids);
  let n = 1;
  let id = `${prefix}:${n}`;
  while (taken.has(id) || !ROW_ID.test(id)) {
    n += 1;
    id = `${prefix}:${n}`;
    if (n > WINDOW_LOG_MAX + WINDOW_CUSTOM_MAX + WINDOW_SHADES_STARTERS.length) break;
  }
  return id;
}

export function recordWindowAudit(
  state: WindowState | null | undefined,
  checkpointId: string,
  result: string,
  opts?: WindowAuditOptions,
): WindowWriteResult {
  if (hiddenTarget(checkpointId, null, opts)) return fail(state, 'hidden', opts);
  if (!isWindowAuditResult(result)) return fail(state, 'invalid', opts);
  const today = stampDay(opts);
  if (today === 'invalid') return fail(state, 'invalid', opts);
  const clean = sanitizeWindowState(state);
  const current = clean.checkpoints.find((row) => row.id === checkpointId);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(current.id, current.house, opts)) return fail(clean, 'hidden', opts);
  const noteProvided = opts != null && 'notes' in opts && opts.notes != null;
  if (noteProvided && windowAmenityForbidden(current.house, String(opts?.notes))) return fail(clean, 'amenity', opts);
  const notes = noteProvided ? scrubWindowText(opts?.notes, current.house) : current.notes;
  if (clean.logs.length >= WINDOW_LOG_MAX) return fail(clean, 'invalid', opts);
  const checkpoints = clean.checkpoints.map((row) =>
    row.id === current.id ? { ...row, lastCheckedIso: today, condition: result, notes } : row,
  );
  const log: WindowAuditLog = {
    id: nextSerial(`log:${current.house}`, clean.logs.map((row) => row.id)),
    house: current.house,
    category: current.category,
    checkpointId: current.id,
    result,
    label: current.label,
    loggedIso: today,
    notes,
  };
  return {
    ok: true,
    id: log.id,
    state: viewOf({ version: WINDOW_SHADES_VERSION, checkpoints, logs: [...clean.logs, log] }, opts),
  };
}

export function setWindowNote(
  state: WindowState | null | undefined,
  checkpointId: string,
  note: string,
  opts?: WindowOptions,
): WindowWriteResult {
  if (hiddenTarget(checkpointId, null, opts)) return fail(state, 'hidden', opts);
  const clean = sanitizeWindowState(state);
  const current = clean.checkpoints.find((row) => row.id === checkpointId);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(current.id, current.house, opts)) return fail(clean, 'hidden', opts);
  const raw = readPlain(note);
  if (raw.length > WINDOW_NOTE_LIMIT) return fail(clean, 'invalid', opts);
  if (windowAmenityForbidden(current.house, raw)) return fail(clean, 'amenity', opts);
  const notes = scrubWindowText(raw, current.house);
  const checkpoints = clean.checkpoints.map((row) => (row.id === current.id ? { ...row, notes } : row));
  return { ok: true, id: current.id, state: viewOf({ ...clean, checkpoints }, opts) };
}

export function addWindowCheckpoint(
  state: WindowState | null | undefined,
  draft: WindowCheckpointDraft,
  opts?: WindowOptions,
): WindowWriteResult {
  const house = draft.house;
  if (opts?.hideLindon === true && house === 'lindon') return fail(state, 'hidden', opts);
  if (!isWindowHouse(house) || !isWindowCategory(draft.category)) return fail(state, 'invalid', opts);
  if (hiddenTarget('', house, opts)) return fail(state, 'hidden', opts);
  if (!windowCategoryAllowed(house, draft.category)) return fail(state, 'house_rule', opts);
  const zoneRaw = readPlain(draft.zone);
  const labelRaw = readPlain(draft.label);
  if (!usable(zoneRaw) || !usable(labelRaw)) return fail(state, 'invalid', opts);
  if (zoneRaw.length > WINDOW_ZONE_LIMIT || labelRaw.length > WINDOW_LABEL_LIMIT) return fail(state, 'invalid', opts);
  if (windowAmenityForbidden(house, `${zoneRaw}\n${labelRaw}\n${readPlain(draft.notes)}`)) return fail(state, 'amenity', opts);
  const zone = scrubWindowText(zoneRaw, house, WINDOW_ZONE_LIMIT);
  const label = scrubWindowText(labelRaw, house, WINDOW_LABEL_LIMIT);
  if (!usable(zone) || !usable(label)) return fail(state, 'invalid', opts);
  const notes = scrubWindowText(draft.notes, house);
  let cadence = defaultWindowCadence(draft.category);
  if (draft.cadenceDays != null && String(draft.cadenceDays).trim() !== '') {
    const parsed = typeof draft.cadenceDays === 'number' ? draft.cadenceDays : Number(String(draft.cadenceDays).trim());
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > WINDOW_CADENCE_MAX) return fail(state, 'invalid', opts);
    cadence = parsed;
  }
  const clean = sanitizeWindowState(state);
  if (clean.checkpoints.filter((row) => row.custom).length >= WINDOW_CUSTOM_MAX) return fail(clean, 'invalid', opts);
  const id = nextSerial(`custom:${house}`, clean.checkpoints.map((row) => row.id));
  const checkpoint: WindowCheckpoint = {
    id,
    house,
    category: draft.category,
    zone,
    label,
    cadenceDays: cadence,
    lastCheckedIso: null,
    condition: 'unverified',
    notes,
    custom: true,
  };
  return {
    ok: true,
    id,
    state: viewOf({ ...clean, checkpoints: [...clean.checkpoints, checkpoint] }, opts),
  };
}

export function removeWindowCheckpoint(
  state: WindowState | null | undefined,
  checkpointId: string,
  opts?: WindowOptions,
): WindowWriteResult {
  if (hiddenTarget(checkpointId, null, opts)) return fail(state, 'hidden', opts);
  const clean = sanitizeWindowState(state);
  const current = clean.checkpoints.find((row) => row.id === checkpointId);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(current.id, current.house, opts)) return fail(clean, 'hidden', opts);
  if (!current.custom || STARTER_IDS.has(current.id)) return fail(clean, 'protected', opts);
  const checkpoints = clean.checkpoints.filter((row) => row.id !== current.id);
  return { ok: true, id: current.id, state: viewOf({ ...clean, checkpoints }, opts) };
}

export function deleteWindowLog(state: WindowState | null | undefined, logId: string, opts?: WindowOptions): WindowWriteResult {
  if (hiddenTarget(logId, null, opts)) return fail(state, 'hidden', opts);
  const clean = sanitizeWindowState(state);
  const current = clean.logs.find((row) => row.id === logId);
  if (!current) return fail(clean, 'not_found', opts);
  if (hiddenTarget(current.id, current.house, opts)) return fail(clean, 'hidden', opts);
  const logs = clean.logs.filter((row) => row.id !== current.id);
  return { ok: true, id: current.id, state: viewOf({ ...clean, logs }, opts) };
}

export function resetVisibleWindows(state: WindowState | null | undefined, opts?: WindowOptions): WindowState {
  const visible = new Set(visibleWindowHouses(opts?.hideLindon === true));
  const clean = sanitizeWindowState(state);
  const checkpoints = clean.checkpoints.flatMap((row) => {
    if (!visible.has(row.house)) return [row];
    if (row.custom) return [];
    const known = STARTER_BY_ID.get(row.id);
    return [known ? cloneStarter(known) : row];
  });
  const logs = clean.logs.filter((row) => !visible.has(row.house));
  return viewOf({ version: WINDOW_SHADES_VERSION, checkpoints, logs }, opts);
}

function queryToday(query: WindowQuery): string {
  return resolveWindowToday(query.todayIso);
}

function houseAllowed(house: WindowHouseId, query: WindowQuery): boolean {
  if (query.hideLindon === true && house === 'lindon') return false;
  if (query.house && query.house !== 'all' && query.house !== house) return false;
  return true;
}

function categoryAllowed(category: WindowCategory, query: WindowQuery): boolean {
  if (query.category && query.category !== 'all' && query.category !== category) return false;
  return true;
}

export function listWindowCheckpoints(state: WindowState | null | undefined, query: WindowQuery = {}): ListedWindowCheckpoint[] {
  const today = queryToday(query);
  const hide = query.hideLindon === true;
  const rows = projectWindowState(sanitizeWindowState(state), { hideLindon: hide }).checkpoints.filter(
    (row) => houseAllowed(row.house, query) && categoryAllowed(row.category, query),
  );
  return rows
    .map((row) => {
      const evaluation = evaluateWindowCheckpoint(row, today);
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

export function listWindowLogs(state: WindowState | null | undefined, query: WindowQuery = {}): ListedWindowLog[] {
  const hide = query.hideLindon === true;
  return projectWindowState(sanitizeWindowState(state), { hideLindon: hide })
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

export function windowKpis(state: WindowState | null | undefined, query: WindowQuery = {}): WindowKpis {
  const rows = listWindowCheckpoints(state, query);
  const logs = listWindowLogs(state, query);
  return {
    total: rows.length,
    unverified: rows.filter((row) => row.status === 'unverified').length,
    current: rows.filter((row) => row.status === 'current').length,
    dueSoon: rows.filter((row) => row.status === 'due_soon').length,
    overdue: rows.filter((row) => row.status === 'overdue').length,
    needsRepair: rows.filter((row) => row.status === 'needs_repair').length,
    watch: rows.filter((row) => row.condition === 'watch').length,
    logCount: logs.length,
  };
}

function joinHouseNames(houses: readonly WindowHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

function scopedHouses(query: WindowQuery): WindowHouseId[] {
  return visibleWindowHouses(query.hideLindon === true).filter((house) => houseAllowed(house, query));
}

/** Plain-text Window Treatments & Glazing Audit Brief. Honors hideLindon. */
export function formatWindowBriefText(state: WindowState | null | undefined, query: WindowQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today };
  const summary = windowKpis(state, scoped);
  const checkpoints = listWindowCheckpoints(state, scoped);
  const logs = listWindowLogs(state, scoped);
  const houses = scopedHouses(scoped);
  const lines = [
    WINDOW_SHADES_BRIEF_TITLE,
    `As of ${today}`,
    `Houses: ${joinHouseNames(houses)}`,
    '',
    CORDLESS_CHILD_SAFETY_NOTICE,
    '',
    `Checkpoints: ${summary.total}`,
    `Unverified: ${summary.unverified}`,
    `Current: ${summary.current}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Needs repair: ${summary.needsRepair}`,
    `On watch: ${summary.watch}`,
    `Audit log rows: ${summary.logCount}`,
    '',
  ];
  if (query.category && query.category !== 'all' && isWindowCategory(query.category)) {
    lines.splice(3, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    lines.push(HOUSE_AREA[house]);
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
  lines.push('Window treatment and glazing audit log');
  if (logs.length === 0) {
    lines.push('  No window treatment or glazing audit logs yet.');
  } else {
    for (const log of logs) {
      lines.push(`  ${log.houseLabel} · ${log.resultLabel} · ${log.loggedIso ?? 'date not recorded'}`);
      lines.push(`    ${log.label}`);
      if (log.notes) lines.push(`    Note: ${log.notes}`);
    }
  }
  lines.push('');
  lines.push(WINDOW_SHADES_HONESTY_NOTICE);
  lines.push(CORDLESS_CHILD_SAFETY_NOTICE);
  return sealDocument(`${lines.join('\n')}\n`, query.hideLindon === true);
}

/** RFC-style cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeWindowCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportWindowCsv(state: WindowState | null | undefined, query: WindowQuery = {}): string {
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
  for (const row of listWindowCheckpoints(state, scoped)) {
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
    lines.push(cells.map((cell) => escapeWindowCsvCell(cell)).join(','));
  }
  for (const log of listWindowLogs(state, scoped)) {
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
    lines.push(cells.map((cell) => escapeWindowCsvCell(cell)).join(','));
  }
  return sealDocument(`${lines.join('\n')}\n`, query.hideLindon === true);
}

export function exportWindowJson(state: WindowState | null | undefined, query: WindowQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today };
  const hide = query.hideLindon === true;
  const body = {
    version: WINDOW_SHADES_VERSION,
    title: WINDOW_SHADES_BRIEF_TITLE,
    asOf: today,
    partnerView: hide,
    childSafetyNotice: CORDLESS_CHILD_SAFETY_NOTICE,
    kpis: windowKpis(state, scoped),
    checkpoints: listWindowCheckpoints(state, scoped).map((row) => ({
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
    logs: listWindowLogs(state, scoped).map((log) => ({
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

export function windowRefusalMessage(reason: WindowRefusal): string {
  if (reason === 'hidden') return 'That house is off this desk.';
  if (reason === 'house_rule') return 'That window category does not belong on this house.';
  if (reason === 'amenity') return 'That note names an amenity that is not on this house.';
  if (reason === 'protected') return 'Starter window checkpoints stay on the desk.';
  if (reason === 'not_found') return 'That row is not on this desk.';
  return 'Check the house, the category, the zone, and the note.';
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: WindowStore): RawRead {
  try {
    const value = store.getItem(WINDOW_SHADES_STORAGE_KEY);
    return { ok: true, raw: typeof value === 'string' ? value : null };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== WINDOW_SHADES_VERSION) return null;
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

function serializeCheckpoint(row: WindowCheckpoint): Record<string, unknown> {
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

function serializeLog(row: WindowAuditLog): Record<string, unknown> {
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

export function loadWindowShades(store: WindowStore, opts?: { hideLindon?: boolean }): WindowState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterWindowState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterWindowState(opts);
  return projectWindowState(
    sanitizeWindowState({ version: WINDOW_SHADES_VERSION, checkpoints: stored.checkpoints, logs: stored.logs }),
    opts,
  );
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveWindowShades(store: WindowStore, state: WindowState | null | undefined, opts?: { hideLindon?: boolean }): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeWindowState(state);
  if (!hide) {
    try {
      store.setItem(
        WINDOW_SHADES_STORAGE_KEY,
        JSON.stringify({
          version: WINDOW_SHADES_VERSION,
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
  const visible = projectWindowState(clean, { hideLindon: true });
  const checkpointIds = new Set(keptCheckpoints.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const checkpoints = [
    ...visible.checkpoints.filter((row) => !checkpointIds.has(row.id)).map(serializeCheckpoint),
    ...keptCheckpoints,
  ];
  const logs = [...visible.logs.filter((row) => !logIds.has(row.id)).map(serializeLog), ...keptLogs];
  try {
    store.setItem(WINDOW_SHADES_STORAGE_KEY, JSON.stringify({ version: WINDOW_SHADES_VERSION, checkpoints, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: WindowHouseId): string {
  return WINDOW_SHADES_STARTERS.filter((row) => row.house === house)
    .map((row) => `${row.category} ${row.zone} ${row.label}`)
    .join('\n');
}

function assertWindowCatalog(): void {
  if (WINDOW_SHADES_STARTERS.length !== 21) throw new Error('window starter count');
  const seen = new Set<string>();
  for (const row of WINDOW_SHADES_STARTERS) {
    if (seen.has(row.id)) throw new Error(`window duplicate ${row.id}`);
    seen.add(row.id);
    if (!windowCategoryAllowed(row.house, row.category)) throw new Error(`window rule ${row.id}`);
    if (row.lastCheckedIso !== null || row.condition !== 'unverified' || row.notes !== '' || row.custom !== false) {
      throw new Error(`window blank ${row.id}`);
    }
    if (row.cadenceDays !== defaultWindowCadence(row.category)) throw new Error(`window cadence ${row.id}`);
    if (scrubWindowText(row.label, row.house, WINDOW_LABEL_LIMIT) !== row.label) throw new Error(`window scrub ${row.id}`);
    if (scrubWindowText(row.zone, row.house, WINDOW_ZONE_LIMIT) !== row.zone) throw new Error(`window zone ${row.id}`);
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(`${row.label} ${row.zone}`)) throw new Error(`window secret ${row.id}`);
    if (/\d/.test(`${row.label} ${row.zone}`)) throw new Error(`window digit ${row.id}`);
    if (windowAmenityForbidden(row.house, `${row.zone} ${row.label}`)) throw new Error(`window amenity ${row.id}`);
  }
  if (scrubWindowText(HOUSE_AREA.river, 'river', 500) !== HOUSE_AREA.river) throw new Error('river area scrub');
  if (scrubWindowText(HOUSE_AREA.ranch, 'ranch', 500) !== HOUSE_AREA.ranch) throw new Error('ranch area scrub');
  if (scrubWindowText(HOUSE_AREA.lindon, 'lindon', 500) !== HOUSE_AREA.lindon) throw new Error('lindon area scrub');
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/.test(river) || !/Recreation Wing/.test(river) || !/panoramic canyon glazing/.test(river)) {
    throw new Error('river glass');
  }
  if (!/blackout shades/.test(river) || !/cordless and wand/.test(river) || !/window-screen/.test(river)) {
    throw new Error('river shades');
  }
  if (!/Exterior deck/.test(river) || !/slider track/.test(river) || !/latch/.test(river)) throw new Error('river slider');
  if (/fenced yard|pool table|arcade|casita|hot tub|sauna|septic|ev charger|covered porch|game room/i.test(river)) {
    throw new Error('river amenity leak');
  }
  if (!/Detached casita/.test(ranch) || !/Fenced yard/.test(ranch) || !/blackout/.test(ranch)) throw new Error('ranch zones');
  if (!/entry-door screen/.test(ranch) || !/cordless/.test(ranch)) throw new Error('ranch screen');
  if (/sauna|septic|ev charger|hot tub|covered porch|main lodge|recreation wing|panoramic|arcade|pool table/i.test(ranch)) {
    throw new Error('ranch amenity leak');
  }
  if (!/Primary bedroom/.test(lindon) || !/Guest bedroom/.test(lindon) || !/Covered porch/.test(lindon)) {
    throw new Error('lindon rooms');
  }
  if (!/weatherstrip/.test(lindon) || !/Fenced yard/.test(lindon) || !/cordless/.test(lindon)) throw new Error('lindon porch');
  if (/hot tub|sauna|game room|septic|ev charger|casita|main lodge|recreation wing|panoramic|arcade|pool table/i.test(lindon)) {
    throw new Error('lindon amenity leak');
  }
  if (WINDOW_SHADES_STARTERS.some((row) => row.category === 'panoramic_glass_clean' && row.house !== 'river')) {
    throw new Error('glass house');
  }
  if (categoriesForHouse('ranch').includes('panoramic_glass_clean')) throw new Error('ranch glass category');
  if (categoriesForHouse('lindon').includes('panoramic_glass_clean')) throw new Error('lindon glass category');
  const partnerBrief = formatWindowBriefText(starterWindowState(), { hideLindon: true, todayIso: '2026-06-15' });
  const partnerCsv = exportWindowCsv(starterWindowState(), { hideLindon: true, todayIso: '2026-06-15' });
  const partnerJson = exportWindowJson(starterWindowState(), { hideLindon: true, todayIso: '2026-06-15' });
  if (/lindon/i.test(windowShadesDeskLead(true)) || /hot tub|covered porch|game room/i.test(windowShadesDeskLead(true))) {
    throw new Error('partner lead');
  }
  if (!/Lindon House/.test(windowShadesDeskLead(false)) || !/CPSC cordless standards/.test(windowShadesDeskLead(true))) {
    throw new Error('owner lead');
  }
  if (/lindon/i.test(partnerBrief) || /lindon/i.test(partnerCsv) || /lindon/i.test(partnerJson)) {
    throw new Error('partner export leak');
  }
  if (!partnerBrief.includes(CORDLESS_CHILD_SAFETY_NOTICE) || !partnerJson.includes(CORDLESS_CHILD_SAFETY_NOTICE)) {
    throw new Error('notice missing');
  }
  if (!/"house": "lindon"/.test(exportWindowJson(starterWindowState(), { todayIso: '2026-06-15' }))) {
    throw new Error('owner json');
  }
  if (starterWindowState().logs.length !== 0) throw new Error('starter log');
}

assertWindowCatalog();
