/**
 * Owner emergency power, winter freeze-pipe, and canyon outage continuity.
 *
 * River is the Provo Canyon lodge: router and smart-lock UPS, Main Lodge,
 * Rec Wing, and heated game garage lighting, hose-bib freeze covers, canyon
 * cold-snap pipe circulation, and a post-outage restart for the hot tub,
 * barrel sauna, septic, and three EV chargers. It has no fenced yard, pool
 * table, or arcade.
 * Ranch is the foothill house: router and lock-hub UPS, Main House and detached
 * casita lighting, hose-bib freeze covers, a casita cold-weather line, and a
 * pergola hot tub restart with GFCI and thermostat checks. It has no barrel
 * sauna, septic, EV charger, or direct riverbank.
 * Lindon is Brandon's house: router and lock-hub UPS, LED lanterns and spare
 * batteries, hose-bib freeze covers, a covered porch storm kit, and a
 * thermostat, GFCI, and Wi-Fi reconnect. It has no hot tub, barrel sauna,
 * septic, EV charger, or game room.
 *
 * Every starter checkpoint is unverified. The outage and drill log ships empty.
 * Nothing here is a battery voltage, capacity, wattage, test date, price, or
 * contractor. A partner session passes `hideLindon` and cannot see or change
 * Lindon rows. Saves under that flag put the previous Lindon checkpoints and
 * logs back unchanged under `uml-outage-continuity-v1`. No ownership split is
 * calculated on this desk.
 */

export const OUTAGE_STORAGE_KEY = 'uml-outage-continuity-v1';
export const OUTAGE_VERSION = 1;
export const OUTAGE_DUE_SOON_DAYS = 14;
export const LABEL_LIMIT = 180;
export const NOTE_LIMIT = 400;

export const OUTAGE_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type OutageHouseId = (typeof OUTAGE_HOUSES)[number];

export const OUTAGE_CATEGORIES = [
  'backup_power_ups',
  'emergency_lighting',
  'freeze_pipe_guard',
  'post_outage_restart',
  'winter_storm_kit',
] as const;
export type OutageCategory = (typeof OUTAGE_CATEGORIES)[number];

/** Review intervals in days. These are desk cadences, not measured equipment specs. */
export const OUTAGE_CADENCE_DAYS: Record<OutageCategory, number> = {
  backup_power_ups: 30,
  emergency_lighting: 90,
  freeze_pipe_guard: 30,
  post_outage_restart: 90,
  winter_storm_kit: 90,
};

export const OUTAGE_STORED_STATUSES = ['unverified', 'ready', 'needs_attention'] as const;
export type OutageStoredStatus = (typeof OUTAGE_STORED_STATUSES)[number];

export const OUTAGE_STATUSES = ['unverified', 'ready', 'due_soon', 'overdue', 'needs_attention'] as const;
export type OutageStatus = (typeof OUTAGE_STATUSES)[number];

export const OUTAGE_ALERTS = ['winter_high_alert', 'shoulder_watch', 'summer_wind_readiness'] as const;
export type OutageAlert = (typeof OUTAGE_ALERTS)[number];

export const OUTAGE_KINDS = ['outage', 'drill'] as const;
export type OutageKind = (typeof OUTAGE_KINDS)[number];

export const OUTAGE_MARKS = ['ready', 'needs_attention'] as const;
export type OutageMark = (typeof OUTAGE_MARKS)[number];

export const HOUSE_LABEL: Record<OutageHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<OutageHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_CONTEXT: Record<OutageHouseId, string> = {
  river:
    'Provo Canyon. Smart-lock UPS, Main Lodge, Rec Wing, heated game garage, hose-bib freeze covers, canyon cold-snap pipe circulation, hot tub, barrel sauna, septic, and 3 EV chargers.',
  ranch:
    'Foothill house. Lock-hub UPS, Main House, detached casita, hose-bib freeze covers, casita cold-weather line, and pergola hot tub.',
  lindon:
    'Lock-hub UPS, emergency LED lanterns, spare batteries, hose-bib freeze covers, covered porch storm kit, and thermostat, GFCI, and Wi-Fi reconnect.',
};

export const CATEGORY_LABEL: Record<OutageCategory, string> = {
  backup_power_ups: 'Backup power and UPS',
  emergency_lighting: 'Emergency lighting',
  freeze_pipe_guard: 'Freeze-pipe guard',
  post_outage_restart: 'Post-outage restart',
  winter_storm_kit: 'Winter storm kit',
};

export const STATUS_LABEL: Record<OutageStatus, string> = {
  unverified: 'Unverified',
  ready: 'Ready',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  needs_attention: 'Needs attention',
};

export const ALERT_LABEL: Record<OutageAlert, string> = {
  winter_high_alert: 'Winter high alert',
  shoulder_watch: 'Shoulder watch',
  summer_wind_readiness: 'Summer wind readiness',
};

export const ALERT_DETAIL: Record<OutageAlert, string> = {
  winter_high_alert: 'November through March. Freeze-pipe covers, pipe circulation, and backup power checks come first.',
  shoulder_watch: 'April and October. Recheck hose bibs, kits, and restart steps before the season turns.',
  summer_wind_readiness: 'May through September. Keep lighting, UPS checks, and outage restart steps ready for canyon wind flickers.',
};

export const KIND_LABEL: Record<OutageKind, string> = {
  outage: 'Outage',
  drill: 'Readiness drill',
};

export type OutageCheckpoint = {
  id: string;
  house: OutageHouseId;
  category: OutageCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real test. */
  lastTestedIso: string | null;
  /** Last recorded mark. Cadence status is computed from the test date. */
  status: OutageStoredStatus;
  notes: string;
};

export type OutageLog = {
  id: string;
  house: OutageHouseId;
  kind: OutageKind;
  occurredIso: string;
  durationHours: number | null;
  restartVerified: boolean;
  notes: string;
};

export type OutageState = {
  checkpoints: OutageCheckpoint[];
  logs: OutageLog[];
};

export type OutageOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type OutageQuery = OutageOptions & {
  house?: OutageHouseId | 'all';
  category?: OutageCategory | 'all';
};

export type OutageMarkDraft = {
  result: OutageMark;
  testedIso?: string | null;
  notes?: string | null;
};

export type OutageLogDraft = {
  house: string;
  kind: string;
  occurredIso?: string | null;
  durationHours?: number | string | null;
  restartVerified?: boolean | null;
  notes?: string | null;
};

export type OutageRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity';

export type OutageWriteResult =
  | { ok: true; state: OutageState; checkpoint: OutageCheckpoint | null; log: OutageLog | null }
  | { ok: false; reason: OutageRefusal; state: OutageState };

export type OutageTiming = {
  status: OutageStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
};

export type ListedOutageCheckpoint = {
  id: string;
  house: OutageHouseId;
  category: OutageCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  lastTestedIso: string | null;
  /** Stored mark: unverified, ready, or needs attention. */
  result: OutageStoredStatus;
  notes: string;
  status: OutageStatus;
  statusLabel: string;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
  houseLabel: string;
  categoryLabel: string;
};

export type ListedOutageLog = OutageLog & {
  houseLabel: string;
  kindLabel: string;
};

export type OutageSummary = {
  asOf: string;
  alert: OutageAlert;
  alertLabel: string;
  partnerView: boolean;
  total: number;
  unverified: number;
  ready: number;
  dueSoon: number;
  overdue: number;
  needsAttention: number;
  outages: number;
  drills: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type OutageStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<OutageHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ROW_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;
const SPEC_UNIT = /\b\d+(?:\.\d+)?\s*(?:v(?:olts?)?|w(?:atts?)?|ah|amps?|kwh|kw)\b/i;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b\d{10,11}\b/g,
  /\blockbox\s+(?:pin|pins|code|codes)\s*(?:is|:|#|=)?\s*[#*]?\w{3,16}\b/gi,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9]{3,12}\b/gi,
  /\b(?:door|gate|lockbox)\s+codes?\s*[#*]?\d{3,8}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
];

const RIVER_AMENITY: readonly RegExp[] = [
  /\bfenced\s+yards?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\briverbanks?\b/gi,
  /\briver\s+banks?\b/gi,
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

const AMENITY: Record<OutageHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function checkpoint(
  id: string,
  house: OutageHouseId,
  category: OutageCategory,
  zone: string,
  label: string,
): OutageCheckpoint {
  return Object.freeze({
    id,
    house,
    category,
    zone,
    label,
    cadenceDays: OUTAGE_CADENCE_DAYS[category],
    lastTestedIso: null,
    status: 'unverified',
    notes: '',
  });
}

export const OUTAGE_CHECKPOINTS: readonly OutageCheckpoint[] = Object.freeze([
  checkpoint(
    'river:backup_power_ups:router-lock',
    'river',
    'backup_power_ups',
    'Router and smart lock',
    'Router and smart-lock UPS battery test',
  ),
  checkpoint(
    'river:emergency_lighting:lanterns',
    'river',
    'emergency_lighting',
    'Main Lodge, Rec Wing, heated game garage',
    'Main Lodge, Rec Wing, and heated game garage LED lanterns and flashlights',
  ),
  checkpoint(
    'river:freeze_pipe_guard:hose-bib',
    'river',
    'freeze_pipe_guard',
    'Exterior hose bibs',
    'Confirm exterior hose-bib freeze covers are fitted',
  ),
  checkpoint(
    'river:freeze_pipe_guard:pipe-circulation',
    'river',
    'freeze_pipe_guard',
    'Canyon supply lines',
    'Canyon cold-snap pipe circulation check',
  ),
  checkpoint(
    'river:post_outage_restart:hot-tub',
    'river',
    'post_outage_restart',
    'Hot tub',
    'Hot tub freeze-protect heater and circulation check',
  ),
  checkpoint(
    'river:post_outage_restart:barrel-sauna',
    'river',
    'post_outage_restart',
    'Barrel sauna',
    'Barrel sauna breaker check',
  ),
  checkpoint(
    'river:post_outage_restart:septic',
    'river',
    'post_outage_restart',
    'Septic',
    'Septic pump and alarm check',
  ),
  checkpoint(
    'river:post_outage_restart:ev-chargers',
    'river',
    'post_outage_restart',
    'EV chargers',
    '3 EV charger GFCI reset',
  ),
  checkpoint(
    'river:winter_storm_kit:canyon-kit',
    'river',
    'winter_storm_kit',
    'Canyon storm kit',
    'Confirm the canyon winter storm kit is staged for the Main Lodge, Rec Wing, and heated game garage',
  ),
  checkpoint(
    'ranch:backup_power_ups:router-lock',
    'ranch',
    'backup_power_ups',
    'Router and lock hub',
    'Router and lock-hub UPS check',
  ),
  checkpoint(
    'ranch:emergency_lighting:lanterns',
    'ranch',
    'emergency_lighting',
    'Main House and detached casita',
    'Main House and detached casita emergency flashlights and lanterns',
  ),
  checkpoint(
    'ranch:freeze_pipe_guard:hose-bib',
    'ranch',
    'freeze_pipe_guard',
    'Exterior hose bibs',
    'Confirm exterior hose-bib freeze covers are fitted',
  ),
  checkpoint(
    'ranch:freeze_pipe_guard:casita-line',
    'ranch',
    'freeze_pipe_guard',
    'Casita supply line',
    'Casita cold-weather line check',
  ),
  checkpoint(
    'ranch:post_outage_restart:pergola-hot-tub',
    'ranch',
    'post_outage_restart',
    'Pergola hot tub',
    'Pergola hot tub heater and circulation check',
  ),
  checkpoint(
    'ranch:post_outage_restart:gfci-thermostat',
    'ranch',
    'post_outage_restart',
    'GFCI and thermostat',
    'GFCI and thermostat verify',
  ),
  checkpoint(
    'ranch:winter_storm_kit:foothill-kit',
    'ranch',
    'winter_storm_kit',
    'Foothill storm kit',
    'Confirm the foothill winter storm kit is staged for the Main House and detached casita',
  ),
  checkpoint(
    'lindon:backup_power_ups:router-lock',
    'lindon',
    'backup_power_ups',
    'Router and lock hub',
    'Router and lock-hub UPS check',
  ),
  checkpoint(
    'lindon:emergency_lighting:lanterns',
    'lindon',
    'emergency_lighting',
    'Emergency lanterns',
    'Emergency LED lanterns and spare batteries',
  ),
  checkpoint(
    'lindon:freeze_pipe_guard:hose-bib',
    'lindon',
    'freeze_pipe_guard',
    'Exterior hose bibs',
    'Confirm exterior hose-bib freeze covers are fitted',
  ),
  checkpoint(
    'lindon:winter_storm_kit:porch-kit',
    'lindon',
    'winter_storm_kit',
    'Covered porch',
    'Covered porch storm kit check',
  ),
  checkpoint(
    'lindon:post_outage_restart:reconnect',
    'lindon',
    'post_outage_restart',
    'Thermostat and network',
    'Thermostat, GFCI, and Wi-Fi reconnect verify',
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, OutageCheckpoint> = new Map(
  OUTAGE_CHECKPOINTS.map((row) => [row.id, row]),
);

function isHouse(value: unknown): value is OutageHouseId {
  return typeof value === 'string' && (OUTAGE_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is OutageCategory {
  return typeof value === 'string' && (OUTAGE_CATEGORIES as readonly string[]).includes(value);
}

function isKind(value: unknown): value is OutageKind {
  return typeof value === 'string' && (OUTAGE_KINDS as readonly string[]).includes(value);
}

function isMark(value: unknown): value is OutageMark {
  return value === 'ready' || value === 'needs_attention';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isOutageIso(value: string): boolean {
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

export function resolveOutageToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isOutageIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** November through March is winter high alert, April and October are shoulder watch, May through September is summer wind readiness. */
export function isoToStormAlert(todayIso?: string): OutageAlert {
  const month = Number(resolveOutageToday(todayIso).slice(5, 7));
  if (month === 11 || month === 12 || month <= 3) return 'winter_high_alert';
  if (month === 4 || month === 10) return 'shoulder_watch';
  return 'summer_wind_readiness';
}

function hideFrom(opts?: { hideLindon?: boolean } | boolean): boolean {
  if (typeof opts === 'boolean') return opts;
  return opts?.hideLindon === true;
}

export function visibleOutageHouses(hideLindonOrOpts: boolean | OutageOptions = false): OutageHouseId[] {
  if (hideFrom(hideLindonOrOpts)) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+([.,;:!?])/g, (match) => match.trim())
    .replace(/([.!?])(?:\s*[.!?])+/g, (match) => match.slice(0, 1))
    .replace(/\(\s*\)/g, ' ')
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

type ScrubOpts = { house?: OutageHouseId; max?: number };

function readScrubOpts(houseOrOpts?: OutageHouseId | ScrubOpts): ScrubOpts {
  if (typeof houseOrOpts === 'string' && isHouse(houseOrOpts)) return { house: houseOrOpts };
  if (houseOrOpts && typeof houseOrOpts === 'object') return houseOrOpts;
  return {};
}

/** Strip phones, emails, dollar amounts, door codes, lockbox PINs, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubOutageText(raw: unknown, houseOrOpts?: OutageHouseId | ScrubOpts): string {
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

export function nextOutageDueIso(lastTestedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastTestedIso !== 'string' || !isOutageIso(lastTestedIso.trim())) return null;
  if (!Number.isInteger(cadenceDays) || cadenceDays < 1) return null;
  return isoFromDayNumber(utcDayNumber(lastTestedIso.trim()) + cadenceDays);
}

export function outageTiming(
  row: { lastTestedIso?: string | null; cadenceDays?: number; status?: string | null } | null | undefined,
  todayIso?: string,
): OutageTiming {
  const last = typeof row?.lastTestedIso === 'string' ? row.lastTestedIso.trim() : '';
  const cadence = row?.cadenceDays;
  if (!last || !isOutageIso(last) || typeof cadence !== 'number' || !Number.isInteger(cadence) || cadence < 1) {
    return { status: 'unverified', nextDueIso: null, daysSince: null, daysRemaining: null };
  }
  const today = resolveOutageToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  const nextDueIso = nextOutageDueIso(last, cadence);
  if (row?.status === 'needs_attention') {
    return { status: 'needs_attention', nextDueIso, daysSince, daysRemaining };
  }
  if (daysSince > cadence) return { status: 'overdue', nextDueIso, daysSince, daysRemaining };
  if (daysRemaining <= OUTAGE_DUE_SOON_DAYS) return { status: 'due_soon', nextDueIso, daysSince, daysRemaining };
  return { status: 'ready', nextDueIso, daysSince, daysRemaining };
}

/** Unverified with no test date. Needs attention sticks until a later ready test. Otherwise ready, due soon within 14 days, or overdue past the cadence. */
export function evaluateOutageCheckpoint(
  row: { lastTestedIso?: string | null; cadenceDays?: number; status?: string | null } | null | undefined,
  todayIso?: string,
): OutageStatus {
  return outageTiming(row, todayIso).status;
}

export function formatOutageDuration(hours: number | null | undefined): string {
  if (hours == null || !Number.isFinite(hours)) return '';
  const text = Number.isInteger(hours) ? String(hours) : String(hours);
  return hours === 1 ? '1 hour' : `${text} hours`;
}

function copyStarter(row: OutageCheckpoint): OutageCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastTestedIso: null,
    status: 'unverified',
    notes: '',
  };
}

export function starterOutageState(opts?: OutageOptions): OutageState {
  const hide = opts?.hideLindon === true;
  return {
    checkpoints: OUTAGE_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    logs: [],
  };
}

export function outageDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Pre-storm readiness, backup power, freeze-pipe guard, and post-outage restart for the Provo Canyon River House and Utah Mountain Ranch. Checkpoints start unverified. Record a test, a drill, or an outage when it happens.';
  }
  return 'Pre-storm readiness, backup power, freeze-pipe guard, and post-outage restart for the Provo Canyon River House, Utah Mountain Ranch, and the Lindon House. Checkpoints start unverified. Record a test, a drill, or an outage when it happens.';
}

export function outageRefusalMessage(reason: OutageRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'amenity') return 'That note does not belong on this house.';
  if (reason === 'not_found') return 'That checkpoint or log is not on this desk.';
  return 'Check the house, the date, and the entry.';
}

function readDate(value: unknown): string | null | 'bad' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isOutageIso(trimmed)) return 'bad';
  return trimmed;
}

function readDuration(value: unknown): number | null | 'bad' {
  if (value == null) return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > 336) return 'bad';
    const scaled = Math.round(value * 100);
    if (Math.abs(value * 100 - scaled) > 1e-6) return 'bad';
    return scaled / 100;
  }
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return 'bad';
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed > 336) return 'bad';
  return parsed;
}

function readRestart(value: unknown): boolean | 'bad' {
  if (value == null) return false;
  if (typeof value === 'boolean') return value;
  return 'bad';
}

function overlayFrom(row: unknown): {
  id: string;
  lastTestedIso: string | null;
  status: OutageStoredStatus;
  notes: string;
} | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  if (row.category != null && row.category !== starter.category) return null;
  const parsedDate = readDate(row.lastTestedIso);
  const lastTestedIso = parsedDate === 'bad' ? null : parsedDate;
  let status: OutageStoredStatus = 'unverified';
  if (lastTestedIso) status = row.status === 'needs_attention' ? 'needs_attention' : 'ready';
  return {
    id: starter.id,
    lastTestedIso,
    status,
    notes: scrubOutageText(row.notes, { house: starter.house, max: NOTE_LIMIT }),
  };
}

function sanitizeLog(value: unknown): OutageLog | null {
  if (!isRecord(value) || !isHouse(value.house) || !isKind(value.kind)) return null;
  if (typeof value.id !== 'string' || !ROW_ID.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  const occurred = readDate(value.occurredIso);
  if (occurred == null || occurred === 'bad') return null;
  if (typeof value.restartVerified !== 'boolean') return null;
  const duration = readDuration(value.durationHours);
  return {
    id: value.id,
    house: value.house,
    kind: value.kind,
    occurredIso: occurred,
    durationHours: duration === 'bad' ? null : duration,
    restartVerified: value.restartVerified,
    notes: scrubOutageText(value.notes, { house: value.house, max: NOTE_LIMIT }),
  };
}

function compareLogs(a: OutageLog, b: OutageLog): number {
  if (a.occurredIso !== b.occurredIso) return a.occurredIso < b.occurredIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

export function sanitizeOutageState(state: unknown): OutageState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastTestedIso: string | null; status: OutageStoredStatus; notes: string }>();
  for (const row of checkpointsIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const checkpoints = OUTAGE_CHECKPOINTS.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return {
      ...copyStarter(starter),
      lastTestedIso: overlay.lastTestedIso,
      status: overlay.status,
      notes: overlay.notes,
    };
  });
  const seen = new Set<string>();
  const logs: OutageLog[] = [];
  for (const row of logsIn) {
    const log = sanitizeLog(row);
    if (!log || seen.has(log.id)) continue;
    seen.add(log.id);
    logs.push(log);
  }
  logs.sort(compareLogs);
  return { checkpoints, logs };
}

function project(state: OutageState, opts?: OutageOptions): OutageState {
  if (opts?.hideLindon !== true) return state;
  return {
    checkpoints: state.checkpoints.filter((row) => row.house !== 'lindon'),
    logs: state.logs.filter((log) => log.house !== 'lindon'),
  };
}

function fail(state: OutageState, reason: OutageRefusal, opts?: OutageOptions): OutageWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function scopedHouses(query?: OutageQuery): OutageHouseId[] {
  const visible = visibleOutageHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(row: OutageCheckpoint, todayIso: string, hide: boolean): ListedOutageCheckpoint {
  const timing = outageTiming(row, todayIso);
  const clean = (value: string) => (hide ? hideHouseName(value) : value);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: clean(row.zone),
    label: clean(row.label),
    cadenceDays: row.cadenceDays,
    lastTestedIso: row.lastTestedIso,
    result: row.status,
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

function decorateLog(log: OutageLog, hide: boolean): ListedOutageLog {
  return {
    ...log,
    notes: hide ? hideHouseName(log.notes) : log.notes,
    houseLabel: hide ? hideHouseName(HOUSE_LABEL[log.house]) : HOUSE_LABEL[log.house],
    kindLabel: KIND_LABEL[log.kind],
  };
}

export function listOutageCheckpoints(
  state: OutageState | null | undefined,
  query?: OutageQuery,
): ListedOutageCheckpoint[] {
  const today = resolveOutageToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  const hide = query?.hideLindon === true;
  return project(sanitizeOutageState(state), query)
    .checkpoints.filter((row) => {
      if (!houses.has(row.house)) return false;
      if (category && category !== 'all' && row.category !== category) return false;
      return true;
    })
    .map((row) => decorate(row, today, hide));
}

export function listOutageLogs(state: OutageState | null | undefined, query?: OutageQuery): ListedOutageLog[] {
  const houses = new Set(scopedHouses(query));
  const hide = query?.hideLindon === true;
  return project(sanitizeOutageState(state), query)
    .logs.filter((log) => houses.has(log.house))
    .map((log) => decorateLog(log, hide));
}

export function summarizeOutage(state: OutageState | null | undefined, query?: OutageQuery): OutageSummary {
  const checkpoints = listOutageCheckpoints(state, query);
  const logs = listOutageLogs(state, query);
  const alert = isoToStormAlert(query?.todayIso);
  return {
    asOf: resolveOutageToday(query?.todayIso),
    alert,
    alertLabel: ALERT_LABEL[alert],
    partnerView: query?.hideLindon === true,
    total: checkpoints.length,
    unverified: checkpoints.filter((row) => row.status === 'unverified').length,
    ready: checkpoints.filter((row) => row.status === 'ready').length,
    dueSoon: checkpoints.filter((row) => row.status === 'due_soon').length,
    overdue: checkpoints.filter((row) => row.status === 'overdue').length,
    needsAttention: checkpoints.filter((row) => row.status === 'needs_attention').length,
    outages: logs.filter((log) => log.kind === 'outage').length,
    drills: logs.filter((log) => log.kind === 'drill').length,
  };
}

function checkpointById(state: OutageState, id: string): OutageCheckpoint | null {
  return state.checkpoints.find((row) => row.id === id) ?? null;
}

function readMarkInput(mark: OutageMark | OutageMarkDraft): OutageMarkDraft | null {
  if (isMark(mark)) return { result: mark };
  if (mark && typeof mark === 'object' && isMark(mark.result)) return mark;
  return null;
}

export function markOutageCheckpoint(
  state: OutageState | null | undefined,
  id: string,
  mark: OutageMark | OutageMarkDraft,
  opts?: OutageOptions,
): OutageWriteResult {
  const clean = sanitizeOutageState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && id.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  const starter = STARTER_BY_ID.get(id);
  if (!starter) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && starter.house === 'lindon') return fail(clean, 'hidden', opts);
  const input = readMarkInput(mark);
  if (!input) return fail(clean, 'invalid', opts);
  let testedIso: string;
  if (input.testedIso === undefined || (typeof input.testedIso === 'string' && input.testedIso.trim() === '')) {
    testedIso = resolveOutageToday(opts?.todayIso);
  } else if (typeof input.testedIso === 'string' && isOutageIso(input.testedIso.trim())) {
    testedIso = input.testedIso.trim();
  } else {
    return fail(clean, 'invalid', opts);
  }
  const existing = checkpointById(clean, id);
  if (!existing) return fail(clean, 'not_found', opts);
  let notes = existing.notes;
  if (input.notes !== undefined) {
    const original = typeof input.notes === 'string' ? input.notes : '';
    const cleaned = scrubOutageText(input.notes, { house: starter.house, max: NOTE_LIMIT });
    if (original.trim() && !cleaned && matchesAny(original, AMENITY[starter.house])) {
      return fail(clean, 'amenity', opts);
    }
    notes = cleaned;
  }
  const checkpoints = clean.checkpoints.map((row) =>
    row.id === id ? { ...row, lastTestedIso: testedIso, status: input.result, notes } : row,
  );
  const next = { checkpoints, logs: clean.logs };
  return { ok: true, state: project(next, opts), checkpoint: checkpointById(next, id), log: null };
}

function allocateLogId(logs: readonly OutageLog[], house: OutageHouseId): string {
  const used = new Set(logs.map((log) => log.id));
  let n = 1;
  let id = `${house}:log-${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${house}:log-${n}`;
  }
  return id;
}

export function logOutageEvent(
  state: OutageState | null | undefined,
  draft: OutageLogDraft,
  opts?: OutageOptions,
): OutageWriteResult {
  const clean = sanitizeOutageState(state);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isHouse(draft.house)) return fail(clean, 'invalid', opts);
  const house = draft.house;
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isKind(draft.kind)) return fail(clean, 'invalid', opts);
  let occurredIso: string;
  if (draft.occurredIso == null || draft.occurredIso.trim() === '') {
    occurredIso = resolveOutageToday(opts?.todayIso);
  } else if (!isOutageIso(draft.occurredIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    occurredIso = draft.occurredIso.trim();
  }
  const duration = readDuration(draft.durationHours === undefined ? null : draft.durationHours);
  if (duration === 'bad') return fail(clean, 'invalid', opts);
  const restart = readRestart(draft.restartVerified);
  if (restart === 'bad') return fail(clean, 'invalid', opts);
  const originalNotes = typeof draft.notes === 'string' ? draft.notes : '';
  const notes = scrubOutageText(draft.notes, { house, max: NOTE_LIMIT });
  if (originalNotes.trim() && !notes && matchesAny(originalNotes, AMENITY[house])) {
    return fail(clean, 'amenity', opts);
  }
  const log: OutageLog = {
    id: allocateLogId(clean.logs, house),
    house,
    kind: draft.kind,
    occurredIso,
    durationHours: duration,
    restartVerified: restart,
    notes,
  };
  const logs = [...clean.logs, log].sort(compareLogs);
  const next = { checkpoints: clean.checkpoints, logs };
  return { ok: true, state: project(next, opts), checkpoint: null, log };
}

export function deleteOutageLog(
  state: OutageState | null | undefined,
  id: string,
  opts?: OutageOptions,
): OutageWriteResult {
  const clean = sanitizeOutageState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && id.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  const existing = clean.logs.find((log) => log.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const next = { checkpoints: clean.checkpoints, logs: clean.logs.filter((log) => log.id !== id) };
  return { ok: true, state: project(next, opts), checkpoint: null, log: existing };
}

export function resetVisibleOutage(state: OutageState | null | undefined, opts?: OutageOptions): OutageState {
  const houses = new Set(visibleOutageHouses(opts?.hideLindon === true));
  const clean = sanitizeOutageState(state);
  const checkpoints = clean.checkpoints.map((row) => {
    if (!houses.has(row.house)) return row;
    const starter = STARTER_BY_ID.get(row.id);
    return starter ? copyStarter(starter) : row;
  });
  const logs = clean.logs.filter((log) => !houses.has(log.house));
  return project({ checkpoints, logs }, opts);
}

function joinHouseNames(houses: readonly OutageHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

function timingLine(row: ListedOutageCheckpoint): string {
  if (row.status === 'unverified' || row.nextDueIso == null) return 'not recorded';
  return row.nextDueIso;
}

/** Plain-text storm readiness and post-outage restart brief. Honors hideLindon. */
export function formatOutageBriefText(state: OutageState | null | undefined, query?: OutageQuery): string {
  const summary = summarizeOutage(state, query);
  const checkpoints = listOutageCheckpoints(state, query);
  const logs = listOutageLogs(state, query);
  const houses = scopedHouses(query);
  const hide = query?.hideLindon === true;
  const lines = [
    'Storm Readiness & Post-Outage Restart Brief',
    `As of ${summary.asOf}`,
    `Storm readiness: ${summary.alertLabel}`,
    ALERT_DETAIL[summary.alert],
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Unverified: ${summary.unverified}`,
    `Ready: ${summary.ready}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Needs attention: ${summary.needsAttention}`,
    `Outages: ${summary.outages}`,
    `Drills: ${summary.drills}`,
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
      lines.push(`  ${row.zone} · ${row.categoryLabel}`);
      lines.push(`    ${row.label}`);
      lines.push(`    Status: ${row.statusLabel}`);
      lines.push(`    Cadence: ${row.cadenceDays} days`);
      lines.push(`    Last tested: ${row.lastTestedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${timingLine(row)}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Outage and drill log');
  if (logs.length === 0) {
    lines.push('  No outages or drills recorded.');
  } else {
    for (const log of logs) {
      const duration = formatOutageDuration(log.durationHours);
      const durationText = duration ? ` · ${duration}` : '';
      const restart = log.restartVerified ? 'Restart verified' : 'Restart not verified';
      lines.push(`  ${log.houseLabel} · ${log.kindLabel} · ${log.occurredIso}${durationText} · ${restart}`);
      if (log.notes) lines.push(`    Note: ${log.notes}`);
    }
  }
  lines.push('');
  lines.push(
    'Test dates stay blank until an owner records a real test. Leave door codes, lockbox PINs, Wi-Fi passwords, phone numbers, and prices off this sheet.',
  );
  const body = lines.join('\n');
  return hide ? stripLindonToken(body) : body;
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeOutageCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportOutageCsv(state: OutageState | null | undefined, query?: OutageQuery): string {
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
    'next_due',
    'last_tested',
    'notes',
    'kind',
    'occurred',
    'duration_hours',
    'restart_verified',
  ];
  const lines = [header.join(',')];
  for (const row of listOutageCheckpoints(state, query)) {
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
      row.nextDueIso ?? '',
      row.lastTestedIso ?? '',
      row.notes,
      '',
      '',
      '',
      '',
    ];
    lines.push(cells.map((cell) => escapeOutageCsvCell(cell)).join(','));
  }
  for (const log of listOutageLogs(state, query)) {
    const cells = [
      'log',
      log.id,
      log.house,
      log.houseLabel,
      '',
      '',
      'Outage log',
      log.notes || log.kindLabel,
      '',
      log.kind,
      '',
      '',
      log.notes,
      log.kind,
      log.occurredIso,
      log.durationHours == null ? '' : String(log.durationHours),
      log.restartVerified ? 'yes' : 'no',
    ];
    lines.push(cells.map((cell) => escapeOutageCsvCell(cell)).join(','));
  }
  const csv = `${lines.join('\n')}\n`;
  return query?.hideLindon === true ? stripLindonToken(csv) : csv;
}

export function exportOutageJson(state: OutageState | null | undefined, query?: OutageQuery): string {
  const summary = summarizeOutage(state, query);
  const checkpoints = listOutageCheckpoints(state, query).map((row) => ({
    record: 'checkpoint',
    id: row.id,
    house: row.house,
    houseLabel: row.houseLabel,
    category: row.category,
    categoryLabel: row.categoryLabel,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    result: row.result,
    status: row.status,
    statusLabel: row.statusLabel,
    nextDueIso: row.nextDueIso,
    daysSince: row.daysSince,
    daysRemaining: row.daysRemaining,
    lastTestedIso: row.lastTestedIso,
    notes: row.notes,
  }));
  const logs = listOutageLogs(state, query).map((log) => ({
    record: 'log',
    id: log.id,
    house: log.house,
    houseLabel: log.houseLabel,
    kind: log.kind,
    kindLabel: log.kindLabel,
    occurredIso: log.occurredIso,
    durationHours: log.durationHours,
    restartVerified: log.restartVerified,
    notes: log.notes,
  }));
  const json = `${JSON.stringify(
    {
      version: OUTAGE_VERSION,
      title: 'Storm Readiness & Post-Outage Restart Brief',
      asOf: summary.asOf,
      alert: summary.alert,
      alertLabel: summary.alertLabel,
      partnerView: summary.partnerView,
      summary,
      checkpoints,
      logs,
    },
    null,
    2,
  )}\n`;
  return query?.hideLindon === true ? stripLindonToken(json) : json;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: OutageStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(OUTAGE_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== OUTAGE_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.logs)) return null;
    return { checkpoints: parsed.checkpoints, logs: parsed.logs };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[], house: OutageHouseId): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== house) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadOutageContinuity(store: OutageStore, opts?: OutageOptions): OutageState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterOutageState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterOutageState(opts);
  return project(sanitizeOutageState(stored), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveOutageContinuity(
  store: OutageStore,
  state: OutageState | null | undefined,
  opts?: OutageOptions,
): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeOutageState(state);
  if (!hide) {
    try {
      store.setItem(
        OUTAGE_STORAGE_KEY,
        JSON.stringify({ version: OUTAGE_VERSION, checkpoints: clean.checkpoints, logs: clean.logs }),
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
  const logs = [...visible.logs.filter((log) => !logIds.has(log.id)), ...keptLogs];
  try {
    store.setItem(OUTAGE_STORAGE_KEY, JSON.stringify({ version: OUTAGE_VERSION, checkpoints, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: OutageHouseId): string {
  return [HOUSE_CONTEXT[house], ...OUTAGE_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.zone}\n${row.label}`)].join(
    '\n',
  );
}

function assertCatalog(): void {
  const seen = new Set<string>();
  for (const row of OUTAGE_CHECKPOINTS) {
    if (seen.has(row.id)) throw new Error(`outage duplicate ${row.id}`);
    seen.add(row.id);
    if (!row.id.startsWith(`${row.house}:`)) throw new Error(`outage id house ${row.id}`);
    if (!row.id.startsWith(`${row.house}:${row.category}:`)) throw new Error(`outage id category ${row.id}`);
    if (row.lastTestedIso !== null || row.status !== 'unverified' || row.notes !== '') throw new Error(`outage blank ${row.id}`);
    if (row.cadenceDays !== OUTAGE_CADENCE_DAYS[row.category]) throw new Error(`outage cadence ${row.id}`);
    if (row.cadenceDays <= OUTAGE_DUE_SOON_DAYS) throw new Error(`outage cadence window ${row.id}`);
    if (row.label.length > LABEL_LIMIT || row.zone.length > LABEL_LIMIT) throw new Error(`outage length ${row.id}`);
    if (scrubOutageText(row.label, { house: row.house, max: LABEL_LIMIT }) !== row.label) throw new Error(`outage scrub ${row.id}`);
    if (scrubOutageText(row.zone, { house: row.house, max: LABEL_LIMIT }) !== row.zone) throw new Error(`outage zone scrub ${row.id}`);
    if (SPEC_UNIT.test(`${row.label} ${row.zone}`)) throw new Error(`outage spec ${row.id}`);
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(`${row.label} ${row.zone}`)) throw new Error(`outage secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(`${row.label} ${row.zone}`)) throw new Error(`outage date ${row.id}`);
  }
  for (const house of OUTAGE_HOUSES) {
    for (const category of OUTAGE_CATEGORIES) {
      if (!OUTAGE_CHECKPOINTS.some((row) => row.house === house && row.category === category)) {
        throw new Error(`outage missing ${house} ${category}`);
      }
    }
    if (scrubOutageText(HOUSE_CONTEXT[house], { house, max: NOTE_LIMIT }) !== HOUSE_CONTEXT[house]) {
      throw new Error(`outage context scrub ${house}`);
    }
    if (SPEC_UNIT.test(HOUSE_CONTEXT[house])) throw new Error(`outage context spec ${house}`);
  }
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/smart-lock/i.test(river) || !/UPS/.test(river)) throw new Error('river ups');
  if (!/Main Lodge/.test(river) || !/Rec Wing/.test(river) || !/heated game garage/i.test(river)) throw new Error('river lights');
  if (!/LED lanterns/i.test(river) || !/flashlights/i.test(river)) throw new Error('river lamps');
  if (!/hose-bib/i.test(river) || !/freeze covers/i.test(river)) throw new Error('river bib');
  if (!/cold-snap/i.test(river) || !/pipe circulation/i.test(river)) throw new Error('river pipes');
  if (!/hot tub/i.test(river) || !/freeze-protect/i.test(river)) throw new Error('river tub');
  if (!/barrel sauna/i.test(river) || !/breaker/i.test(river)) throw new Error('river sauna');
  if (!/septic/i.test(river) || !/pump/i.test(river) || !/alarm/i.test(river)) throw new Error('river septic');
  if (!/3 EV charger/i.test(river) || !/GFCI/i.test(river)) throw new Error('river ev');
  if (/fenced yard|pool table|pool-table|arcade/i.test(river)) throw new Error('river amenity leak');
  if (/casita|pergola|lock-hub/i.test(river)) throw new Error('river house leak');
  if (!/lock-hub/i.test(ranch) || !/UPS/.test(ranch)) throw new Error('ranch ups');
  if (!/Main House/.test(ranch) || !/detached casita/i.test(ranch)) throw new Error('ranch lights');
  if (!/flashlights/i.test(ranch) || !/lanterns/i.test(ranch)) throw new Error('ranch lamps');
  if (!/hose-bib/i.test(ranch) || !/freeze covers/i.test(ranch)) throw new Error('ranch bib');
  if (!/cold-weather line/i.test(ranch)) throw new Error('ranch line');
  if (!/pergola hot tub/i.test(ranch) || !/circulation/i.test(ranch) || !/heater/i.test(ranch)) throw new Error('ranch tub');
  if (!/GFCI/i.test(ranch) || !/thermostat/i.test(ranch)) throw new Error('ranch gfci');
  if (/sauna|septic|ev charger|riverbank|riverfront|smart-lock|game garage|Main Lodge|cold-snap/i.test(ranch)) {
    throw new Error('ranch amenity leak');
  }
  if (!/lock-hub/i.test(lindon) || !/spare batteries/i.test(lindon) || !/LED lanterns/i.test(lindon)) throw new Error('lindon power');
  if (!/hose-bib/i.test(lindon) || !/freeze covers/i.test(lindon)) throw new Error('lindon bib');
  if (!/covered porch/i.test(lindon) || !/storm kit/i.test(lindon)) throw new Error('lindon porch');
  if (!/thermostat/i.test(lindon) || !/GFCI/i.test(lindon) || !/Wi-Fi reconnect/i.test(lindon)) throw new Error('lindon restart');
  if (/hot tub|sauna|septic|ev charger|game room|pergola|casita|barrel|cold-snap/i.test(lindon)) throw new Error('lindon amenity leak');
  if (starterOutageState().logs.length !== 0) throw new Error('outage log not empty');
  if (starterOutageState().checkpoints.some((row) => row.status !== 'unverified' || row.lastTestedIso !== null)) {
    throw new Error('outage starter verified');
  }
}

assertCatalog();
