/**
 * Owner entryway, mudroom, boot-dryer, coat-hook, and snow-track desk.
 *
 * River is the Provo Canyon riverside estate: Main Lodge mudroom and entry,
 * Recreation Wing entry, heated game garage boot, wader, and ski drop, and
 * hot tub and barrel sauna towel hooks by the patio door. River has no fenced
 * yard, pool table, arcade, or detached casita.
 * Ranch is the foothill estate: main house entry foyer, garage mudroom,
 * detached casita entry, pergola hot tub towel hooks, and game room entry.
 * Ranch has no barrel sauna, septic, EV charger, or riverfront wader drop.
 * Lindon is the mountain-base home: covered porch welcome mat, front entry
 * shoe bench and boot tray, and a kitchen and back-door mud mat for the
 * fenced yard. Lindon has no hot tub, barrel sauna, EV charger, game room,
 * detached casita, or river wader drop.
 *
 * Starter checkpoints are unverified. The inspection log starts empty.
 * A partner session passes hideLindon. Saves under that flag put the previous
 * Lindon checkpoints and logs back unchanged under uml-mudroom-entry-v1.
 * This desk does not divide owner shares.
 */

import { houseStay, partyFits } from './house-stay';
import { houseRules, quietHoursSentence } from './house-rules';

export const MUDROOM_ENTRY_STORAGE_KEY = 'uml-mudroom-entry-v1';
export const MUDROOM_ENTRY_VERSION = 1;
export const MUDROOM_DUE_SOON_DAYS = 7;
export const MUDROOM_LABEL_LIMIT = 180;
export const MUDROOM_ZONE_LIMIT = 80;
export const MUDROOM_NOTE_LIMIT = 400;
export const MUDROOM_CUSTOM_MAX = 80;
export const MUDROOM_LOG_MAX = 240;
export const MUDROOM_CADENCE_MAX = 3650;
export const MUDROOM_BRIEF_TITLE = 'Entryway, Mudroom & Snow-Track Turnover Brief';

export const MUDROOM_READINESS_NOTICE =
  'Mudroom & Snow-Track Notice: entry mats, boot trays, boot dryers, coat hooks, and snow-track staging stay unverified until an owner records a real inspection. The inspection log starts empty. Keep door codes, Wi-Fi passwords, phone numbers, and prices out of notes.';

export const MUDROOM_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type MudroomHouseId = (typeof MUDROOM_HOUSES)[number];

export const MUDROOM_CATEGORIES = [
  'entry_mats_runners',
  'boot_trays_dryers',
  'coat_hooks_benches',
  'snow_ice_staging',
  'casita_secondary_entry',
  'garage_gear_drop',
  'spa_towel_hooks',
  'game_room_entry',
  'fenced_yard_entry',
] as const;
export type MudroomCategory = (typeof MUDROOM_CATEGORIES)[number];

export const MUDROOM_CONDITIONS = ['unverified', 'ready', 'needs_attention', 'replaced_refreshed'] as const;
export type MudroomCondition = (typeof MUDROOM_CONDITIONS)[number];

export const MUDROOM_INSPECTION_RESULTS = ['ready', 'needs_attention', 'replaced_refreshed'] as const;
export type MudroomInspectionResult = (typeof MUDROOM_INSPECTION_RESULTS)[number];

export const MUDROOM_CADENCE_STATUSES = ['unverified', 'ready', 'due_soon', 'overdue', 'needs_attention'] as const;
export type MudroomCadenceStatus = (typeof MUDROOM_CADENCE_STATUSES)[number];

/** Review intervals in days. These are desk cadences, not vendor schedules. */
export const MUDROOM_CADENCE_DAYS: Record<MudroomCategory, number> = {
  entry_mats_runners: 14,
  boot_trays_dryers: 14,
  coat_hooks_benches: 30,
  snow_ice_staging: 14,
  casita_secondary_entry: 30,
  garage_gear_drop: 14,
  spa_towel_hooks: 14,
  game_room_entry: 30,
  fenced_yard_entry: 14,
};

export const CATEGORY_LABEL: Record<MudroomCategory, string> = {
  entry_mats_runners: 'Entry mats and runners',
  boot_trays_dryers: 'Boot trays and dryers',
  coat_hooks_benches: 'Coat hooks and benches',
  snow_ice_staging: 'Snow and ice staging',
  casita_secondary_entry: 'Casita entry',
  garage_gear_drop: 'Garage gear drop',
  spa_towel_hooks: 'Spa towel hooks',
  game_room_entry: 'Game room entry',
  fenced_yard_entry: 'Fenced-yard entry',
};

export const STATUS_LABEL: Record<MudroomCadenceStatus, string> = {
  unverified: 'Unverified',
  ready: 'Ready',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  needs_attention: 'Needs attention',
};

export const CONDITION_LABEL: Record<MudroomCondition, string> = {
  unverified: 'Unverified',
  ready: 'Ready',
  needs_attention: 'Needs attention',
  replaced_refreshed: 'Replaced or refreshed',
};

export const RESULT_LABEL: Record<MudroomInspectionResult, string> = {
  ready: 'Ready',
  needs_attention: 'Needs attention',
  replaced_refreshed: 'Replaced or refreshed',
};

export const HOUSE_CHIP: Record<MudroomHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

const HOUSE_CONTEXT: Record<MudroomHouseId, string> = {
  river:
    'Provo Canyon riverside luxury estate. Main Lodge mudroom and entry, Recreation Wing entry, heated game garage boot, wader, and ski gear drop, and hot tub and barrel sauna towel hooks by the patio door.',
  ranch:
    'Lindon foothills estate. Main house entry foyer, garage mudroom, detached casita entry mat and coat rack, pergola hot tub towel hooks, and game room entry.',
  lindon:
    'Cozy mountain-base home. Covered porch welcome mat, front entry shoe bench and boot tray, and a kitchen and back-door mud mat for the fenced yard.',
};

const RANCH_PARTNER_CONTEXT =
  'Foothill estate. Main house entry foyer, garage mudroom, detached casita entry mat and coat rack, pergola hot tub towel hooks, and game room entry.';

const ALLOWED: Record<MudroomHouseId, readonly MudroomCategory[]> = {
  river: [
    'entry_mats_runners',
    'boot_trays_dryers',
    'coat_hooks_benches',
    'snow_ice_staging',
    'garage_gear_drop',
    'spa_towel_hooks',
  ],
  ranch: [
    'entry_mats_runners',
    'boot_trays_dryers',
    'coat_hooks_benches',
    'snow_ice_staging',
    'casita_secondary_entry',
    'garage_gear_drop',
    'spa_towel_hooks',
    'game_room_entry',
  ],
  lindon: ['entry_mats_runners', 'boot_trays_dryers', 'coat_hooks_benches', 'snow_ice_staging', 'fenced_yard_entry'],
};

export type MudroomCheckpoint = {
  id: string;
  house: MudroomHouseId;
  category: MudroomCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real inspection. */
  lastCheckedIso: string | null;
  condition: MudroomCondition;
  notes: string;
  custom: boolean;
};

export type MudroomLog = {
  id: string;
  house: MudroomHouseId;
  category: MudroomCategory;
  checkpointId: string;
  result: MudroomInspectionResult;
  loggedIso: string;
  notes: string;
};

export type MudroomState = {
  checkpoints: MudroomCheckpoint[];
  logs: MudroomLog[];
};

export type MudroomOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type MudroomQuery = MudroomOptions & {
  house?: MudroomHouseId | 'all';
  category?: MudroomCategory | 'all';
  status?: MudroomCadenceStatus | 'all';
  search?: string;
};

export type MudroomInspectionDraft = {
  checkpointId?: string;
  result?: string;
  loggedIso?: string | null;
  notes?: string | null;
};

export type MudroomCustomDraft = {
  house?: string;
  category?: string;
  zone?: string;
  label?: string;
  cadenceDays?: number | string | null;
  notes?: string | null;
};

export type MudroomRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity' | 'protected' | 'house_rule';

export type MudroomWriteResult =
  | { ok: true; state: MudroomState; checkpoint: MudroomCheckpoint | null; log: MudroomLog | null }
  | { ok: false; reason: MudroomRefusal; state: MudroomState };

export type EntryTiming = {
  status: MudroomCadenceStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
};

export type ListedMudroomCheckpoint = {
  id: string;
  house: MudroomHouseId;
  category: MudroomCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  lastCheckedIso: string | null;
  condition: MudroomCondition;
  notes: string;
  custom: boolean;
  status: MudroomCadenceStatus;
  statusLabel: string;
  conditionLabel: string;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
  houseLabel: string;
  categoryLabel: string;
};

export type ListedMudroomLog = MudroomLog & {
  houseLabel: string;
  categoryLabel: string;
  resultLabel: string;
  checkpointLabel: string;
};

export type MudroomSummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  unverified: number;
  ready: number;
  dueSoon: number;
  overdue: number;
  needsAttention: number;
  logs: number;
  houseCounts: Record<MudroomHouseId, number>;
  categoryCounts: Record<MudroomCategory, number>;
  statusCounts: Record<MudroomCadenceStatus, number>;
};

/** Storage with getItem and setItem. Tests pass an in-memory store. */
export type MudroomStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<MudroomHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<MudroomCategory, number> = {
  entry_mats_runners: 0,
  boot_trays_dryers: 1,
  coat_hooks_benches: 2,
  snow_ice_staging: 3,
  casita_secondary_entry: 4,
  garage_gear_drop: 5,
  spa_towel_hooks: 6,
  game_room_entry: 7,
  fenced_yard_entry: 8,
};
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ROW_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b801[-.\s]?\d{3}[-.\s]?\d{4}\b/g,
  /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)\s*[#*]?[A-Za-z0-9-]{2,24}/gi,
  /\b(?:pin|pincode)\s*(?:is|:|#|=)\s*[#*]?\d{3,10}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
];

const BOOKING_PATTERNS: readonly RegExp[] = [
  /\b(?:book\s+now|book\s+direct|reserve\s+now|reserve\s+your\s+stay|nightly\s+rate|per\s+night|special\s+offer|promo\s+code|limited\s+availability)\b/gi,
  /\b(?:airbnb|vrbo|booking\.com)\b/gi,
];

const AMENITY: Record<MudroomHouseId, readonly RegExp[]> = {
  river: [
    /\bfenced(?:\s*|-)?yards?\b/gi,
    /\bpool[-\s]?tables?\b/gi,
    /\barcades?\b/gi,
    /\bcasitas?\b/gi,
    /\bgame\s+rooms?\b/gi,
  ],
  ranch: [
    /\bbarrel\s+saunas?\b/gi,
    /\bsaunas?\b/gi,
    /\bseptic\b/gi,
    /\bev\s+chargers?\b/gi,
    /\belectric\s+vehicle\s+chargers?\b/gi,
    /\briverfront\b/gi,
    /\briver\s*front\b/gi,
    /\bwaders?\b/gi,
    /\b(?:heated\s+)?game\s+garages?\b/gi,
  ],
  lindon: [
    /\bhot\s*tubs?\b/gi,
    /\bbarrel\s+saunas?\b/gi,
    /\bsaunas?\b/gi,
    /\bev\s+chargers?\b/gi,
    /\belectric\s+vehicle\s+chargers?\b/gi,
    /\bgame\s+rooms?\b/gi,
    /\bcasitas?\b/gi,
    /\bwaders?\b/gi,
    /\briverfront\b/gi,
    /\briver\s*front\b/gi,
    /\bpool[-\s]?tables?\b/gi,
    /\barcades?\b/gi,
    /\b(?:heated\s+)?game\s+garages?\b/gi,
    /\bpergolas?\b/gi,
  ],
};

function checkpoint(
  house: MudroomHouseId,
  category: MudroomCategory,
  zoneSlug: string,
  zone: string,
  label: string,
): MudroomCheckpoint {
  return {
    id: `${house}:${category}:${zoneSlug}`,
    house,
    category,
    zone,
    label,
    cadenceDays: MUDROOM_CADENCE_DAYS[category],
    lastCheckedIso: null,
    condition: 'unverified',
    notes: '',
    custom: false,
  };
}

export const MUDROOM_CHECKPOINTS: readonly MudroomCheckpoint[] = Object.freeze([
  checkpoint('river', 'entry_mats_runners', 'main-lodge', 'Main Lodge mudroom', 'Main Lodge mudroom runners and entry mats'),
  checkpoint('river', 'entry_mats_runners', 'rec-wing', 'Recreation Wing entry', 'Recreation Wing entry mat'),
  checkpoint('river', 'boot_trays_dryers', 'main-lodge', 'Main Lodge entry', 'Boot trays and boot dryer'),
  checkpoint('river', 'coat_hooks_benches', 'main-lodge', 'Main Lodge entry', 'Coat hooks and entry bench'),
  checkpoint('river', 'snow_ice_staging', 'main-entry', 'Main entry', 'Snow and ice track staging'),
  checkpoint('river', 'garage_gear_drop', 'game-garage', 'Heated game garage', 'Boot, wader, and ski gear drop'),
  checkpoint('river', 'spa_towel_hooks', 'patio-door', 'Patio door', 'Hot tub and barrel sauna towel hooks'),
  checkpoint('ranch', 'entry_mats_runners', 'foyer', 'Main house entry foyer', 'Foyer mat and runner'),
  checkpoint('ranch', 'boot_trays_dryers', 'foyer', 'Main house entry', 'Boot tray and boot dryer'),
  checkpoint('ranch', 'coat_hooks_benches', 'foyer', 'Main house entry', 'Coat hooks and entry bench'),
  checkpoint('ranch', 'snow_ice_staging', 'foyer', 'Main entry', 'Snow and ice track staging'),
  checkpoint('ranch', 'garage_gear_drop', 'garage-mudroom', 'Garage mudroom', 'Garage mudroom boot and coat drop'),
  checkpoint('ranch', 'casita_secondary_entry', 'casita', 'Detached casita entry', 'Casita entry mat and coat rack'),
  checkpoint('ranch', 'spa_towel_hooks', 'pergola', 'Pergola entry', 'Pergola hot tub towel hooks'),
  checkpoint('ranch', 'game_room_entry', 'game-room', 'Game room entry', 'Game room entry mat and coat hooks'),
  checkpoint('lindon', 'entry_mats_runners', 'porch', 'Covered porch', 'Covered porch welcome mat'),
  checkpoint('lindon', 'boot_trays_dryers', 'front-entry', 'Front entry', 'Shoe bench and boot tray'),
  checkpoint('lindon', 'coat_hooks_benches', 'front-entry', 'Front entry', 'Front entry coat hooks'),
  checkpoint('lindon', 'snow_ice_staging', 'porch', 'Covered porch', 'Snow and ice track staging'),
  checkpoint('lindon', 'fenced_yard_entry', 'kitchen-back', 'Kitchen and back door', 'Fenced-yard mud mat'),
]);

const STARTER_BY_ID: ReadonlyMap<string, MudroomCheckpoint> = new Map(MUDROOM_CHECKPOINTS.map((row) => [row.id, row]));
const STARTER_IDS = new Set(STARTER_BY_ID.keys());

function isHouse(value: unknown): value is MudroomHouseId {
  return typeof value === 'string' && (MUDROOM_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is MudroomCategory {
  return typeof value === 'string' && (MUDROOM_CATEGORIES as readonly string[]).includes(value);
}

function isCondition(value: unknown): value is MudroomCondition {
  return typeof value === 'string' && (MUDROOM_CONDITIONS as readonly string[]).includes(value);
}

function isResult(value: unknown): value is MudroomInspectionResult {
  return typeof value === 'string' && (MUDROOM_INSPECTION_RESULTS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Casita entry is Ranch only. Garage gear drop is River and Ranch. Fenced-yard entry is Lindon only. */
export function mudroomCategoryAllowed(house: unknown, category: unknown): boolean {
  if (!isHouse(house) || !isCategory(category)) return false;
  return ALLOWED[house].includes(category);
}

export function categoriesForHouse(house: MudroomHouseId): MudroomCategory[] {
  return MUDROOM_CATEGORIES.filter((category) => mudroomCategoryAllowed(house, category));
}

export function visibleMudroomHouses(hideLindonOrOpts: boolean | MudroomOptions = false): MudroomHouseId[] {
  const hide = typeof hideLindonOrOpts === 'boolean' ? hideLindonOrOpts : hideLindonOrOpts.hideLindon === true;
  if (hide) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function isMudroomIso(value: string): boolean {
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

export function resolveMudroomToday(todayIso?: string | null, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isMudroomIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Add whole UTC days. Month-end and leap-day edges follow the UTC calendar. */
export function addUtcDays(iso: string, days: number): string | null {
  if (!isMudroomIso(iso) || !Number.isInteger(days)) return null;
  const match = ISO_DAY.exec(iso);
  if (!match) return null;
  const shifted = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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

export function mudroomAmenityForbidden(house: MudroomHouseId, text: string): boolean {
  return matchesAny(text, AMENITY[house]);
}

type ScrubOpts = { house?: MudroomHouseId; max?: number };

/** Strip door codes, Wi-Fi passwords, 801 phones, prices, booking pitches, and wrong-house amenities. */
export function scrubMudroomText(raw: unknown, houseOrOpts?: MudroomHouseId | ScrubOpts): string {
  if (typeof raw !== 'string') return '';
  const opts: ScrubOpts = typeof houseOrOpts === 'string' ? { house: houseOrOpts } : (houseOrOpts ?? {});
  let text = replaceAll(raw, SECRET_PATTERNS);
  text = replaceAll(text, BOOKING_PATTERNS);
  if (opts.house && isHouse(opts.house)) text = replaceAll(text, AMENITY[opts.house]);
  const cleaned = tidy(text);
  const limit = typeof opts.max === 'number' && Number.isInteger(opts.max) && opts.max > 0 ? opts.max : MUDROOM_NOTE_LIMIT;
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

function stripLindonWord(text: string): string {
  return text.replace(/\blindon(?:'s|’s)?\b/gi, '');
}

function presentText(text: string, hide: boolean): string {
  if (!hide) return text;
  return tidy(stripLindonWord(text));
}

function stripLindonDocument(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/\blindon(?:'s|’s)?\b/gi, '').replace(/ {2,}/g, ' '))
    .join('\n');
}

/**
 * Unverified until a check date is stored.
 * Needs attention sticks until a later ready or replaced inspection.
 * Otherwise ready, due soon within 7 days (including the due date), or overdue the next UTC day.
 */
export function entryTiming(
  row: { lastCheckedIso?: string | null; condition?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string | null,
): EntryTiming {
  const last = typeof row?.lastCheckedIso === 'string' ? row.lastCheckedIso.trim() : '';
  const cadence = row?.cadenceDays;
  const condition = typeof row?.condition === 'string' ? row.condition : '';
  if (!last || !isMudroomIso(last) || typeof cadence !== 'number' || !Number.isInteger(cadence) || cadence < 1) {
    return { status: 'unverified', nextDueIso: null, daysSince: null, daysRemaining: null };
  }
  if (condition === 'unverified' || condition === '') {
    return { status: 'unverified', nextDueIso: null, daysSince: null, daysRemaining: null };
  }
  const today = resolveMudroomToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  const due = addUtcDays(last, cadence);
  if (condition === 'needs_attention') {
    return { status: 'needs_attention', nextDueIso: due, daysSince, daysRemaining };
  }
  if (condition !== 'ready' && condition !== 'replaced_refreshed') {
    return { status: 'unverified', nextDueIso: null, daysSince: null, daysRemaining: null };
  }
  if (daysSince > cadence) return { status: 'overdue', nextDueIso: due, daysSince, daysRemaining };
  if (daysRemaining <= MUDROOM_DUE_SOON_DAYS) return { status: 'due_soon', nextDueIso: due, daysSince, daysRemaining };
  return { status: 'ready', nextDueIso: due, daysSince, daysRemaining };
}

export function computeEntryCadenceStatus(
  checkpoint: { lastCheckedIso?: string | null; condition?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string | null,
): MudroomCadenceStatus {
  return entryTiming(checkpoint, todayIso).status;
}

function copyStarter(row: MudroomCheckpoint): MudroomCheckpoint {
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

export function starterMudroomState(opts?: MudroomOptions): MudroomState {
  const hide = opts?.hideLindon === true;
  return {
    checkpoints: MUDROOM_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    logs: [],
  };
}

/** Published house name from the guest-guide party line. Sleep counts stay in house-stay. */
export function mudroomHouseLabel(house: MudroomHouseId): string {
  const stay = houseStay(house);
  const reason = partyFits(house, stay.sleeps + 1).reason ?? '';
  const suffix = ` sleeps ${stay.sleeps}.`;
  if (reason.endsWith(suffix)) return reason.slice(0, -suffix.length);
  return house;
}

function ruleExcerpt(house: MudroomHouseId): string {
  if (house === 'river') return houseRules(house).find((rule) => rule.id === 'river')?.text.trim() ?? '';
  if (house === 'ranch') return houseRules(house).find((rule) => rule.id === 'tub')?.text.trim() ?? '';
  return '';
}

export function mudroomDeskLead(hideLindon = false): string {
  const river = houseStay('river');
  const ranch = houseStay('ranch');
  const riverLabel = mudroomHouseLabel('river');
  const ranchLabel = mudroomHouseLabel('ranch');
  if (hideLindon) {
    return `Owner entryway, mudroom, boot-dryer, coat-hook, and snow-track desk for ${riverLabel} (sleeps ${river.sleeps}) and ${ranchLabel} (sleeps ${ranch.sleeps}). Checkpoints start unverified. The inspection log starts empty.`;
  }
  const lindon = houseStay('lindon');
  return `Owner entryway, mudroom, boot-dryer, coat-hook, and snow-track desk for ${riverLabel} (sleeps ${river.sleeps}), ${ranchLabel} (sleeps ${ranch.sleeps}), and ${mudroomHouseLabel('lindon')} (sleeps ${lindon.sleeps}). Checkpoints start unverified. The inspection log starts empty.`;
}

/** House blurb for the desk and the brief. A partner session never receives the Lindon house line. */
export function mudroomHouseBlurb(house: MudroomHouseId, hideLindon = false): string {
  if (hideLindon && house === 'lindon') return '';
  const stay = houseStay(house);
  const quiet = quietHoursSentence(house);
  const context = hideLindon && house === 'ranch' ? RANCH_PARTNER_CONTEXT : HOUSE_CONTEXT[house];
  const capacity = `${mudroomHouseLabel(house)} sleeps ${stay.sleeps}. Check-in ${stay.checkIn}. Check-out ${stay.checkOut}. ${quiet}`.trim();
  const excerpt = scrubMudroomText(ruleExcerpt(house), house);
  return [context, capacity, excerpt].filter((part) => part.trim().length > 0).join(' ');
}

export function mudroomRefusalMessage(reason: MudroomRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'amenity') return 'That item does not belong on this house.';
  if (reason === 'protected') return 'Starter checkpoints stay on this desk.';
  if (reason === 'not_found') return 'That checkpoint is not on this desk.';
  if (reason === 'house_rule') return 'That category is not used on this house.';
  return 'Check the zone, the label, the date, and the note.';
}

function readDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!isMudroomIso(trimmed)) return null;
  return trimmed;
}

function normalizeCadence(value: unknown, category: MudroomCategory): number | 'bad' {
  if (value == null) return MUDROOM_CADENCE_DAYS[category];
  if (typeof value === 'string' && value.trim() === '') return MUDROOM_CADENCE_DAYS[category];
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
  if (!/^[1-9]\d*$/.test(text)) return 'bad';
  const days = Number(text);
  if (!Number.isInteger(days) || days < 1 || days > MUDROOM_CADENCE_MAX) return 'bad';
  return days;
}

function readStoredCondition(value: unknown, lastCheckedIso: string | null): { lastCheckedIso: string | null; condition: MudroomCondition } {
  if (!lastCheckedIso || value === 'unverified' || value == null || value === '') {
    return { lastCheckedIso: null, condition: 'unverified' };
  }
  if (value === 'needs_attention' || value === 'replaced_refreshed' || value === 'ready') {
    return { lastCheckedIso, condition: value };
  }
  if (isCondition(value)) return { lastCheckedIso: null, condition: 'unverified' };
  return { lastCheckedIso, condition: 'ready' };
}

type Overlay = { id: string; lastCheckedIso: string | null; condition: MudroomCondition; notes: string };

function overlayFrom(row: unknown): Overlay | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  if (row.category != null && row.category !== starter.category) return null;
  const stored = readStoredCondition(row.condition, readDate(row.lastCheckedIso));
  return {
    id: starter.id,
    lastCheckedIso: stored.lastCheckedIso,
    condition: stored.condition,
    notes: scrubMudroomText(row.notes, { house: starter.house, max: MUDROOM_NOTE_LIMIT }),
  };
}

function customFrom(row: unknown): MudroomCheckpoint | null {
  if (!isRecord(row) || row.custom !== true) return null;
  if (!isHouse(row.house) || !isCategory(row.category)) return null;
  if (!mudroomCategoryAllowed(row.house, row.category)) return null;
  if (typeof row.id !== 'string' || !ROW_ID.test(row.id) || !row.id.startsWith(`${row.house}:`)) return null;
  if (STARTER_IDS.has(row.id)) return null;
  const cadenceDays = normalizeCadence(row.cadenceDays, row.category);
  if (cadenceDays === 'bad') return null;
  const zone = scrubMudroomText(row.zone, { house: row.house, max: MUDROOM_ZONE_LIMIT });
  const label = scrubMudroomText(row.label, { house: row.house, max: MUDROOM_LABEL_LIMIT });
  if (zone.length < 2 || label.length < 3) return null;
  if (mudroomAmenityForbidden(row.house, `${zone}\n${label}`)) return null;
  const stored = readStoredCondition(row.condition, readDate(row.lastCheckedIso));
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone,
    label,
    cadenceDays,
    lastCheckedIso: stored.lastCheckedIso,
    condition: stored.condition,
    notes: scrubMudroomText(row.notes, { house: row.house, max: MUDROOM_NOTE_LIMIT }),
    custom: true,
  };
}

function sanitizeLog(value: unknown, byId: ReadonlyMap<string, MudroomCheckpoint>): MudroomLog | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.checkpointId !== 'string') return null;
  const current = byId.get(value.checkpointId);
  if (!current) return null;
  if (value.house != null && value.house !== current.house) return null;
  if (value.category != null && value.category !== current.category) return null;
  if (!ROW_ID.test(value.id) || !value.id.startsWith(`${current.house}:`)) return null;
  if (!isResult(value.result)) return null;
  const loggedIso = readDate(value.loggedIso);
  if (!loggedIso) return null;
  return {
    id: value.id,
    house: current.house,
    category: current.category,
    checkpointId: current.id,
    result: value.result,
    loggedIso,
    notes: scrubMudroomText(value.notes, { house: current.house, max: MUDROOM_NOTE_LIMIT }),
  };
}

function compareLogs(a: MudroomLog, b: MudroomLog): number {
  if (a.loggedIso !== b.loggedIso) return a.loggedIso < b.loggedIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function compareCheckpoints(a: MudroomCheckpoint, b: MudroomCheckpoint): number {
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
  if (categoryDelta !== 0) return categoryDelta;
  if (a.custom !== b.custom) return a.custom ? 1 : -1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function sanitizeMudroomState(state: unknown): MudroomState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, Overlay>();
  const customs: MudroomCheckpoint[] = [];
  const seenCustom = new Set<string>();
  for (const row of checkpointsIn) {
    const overlay = overlayFrom(row);
    if (overlay) {
      overlays.set(overlay.id, overlay);
      continue;
    }
    const custom = customFrom(row);
    if (!custom || seenCustom.has(custom.id)) continue;
    seenCustom.add(custom.id);
    customs.push(custom);
  }
  const checkpoints = [
    ...MUDROOM_CHECKPOINTS.map((starter) => {
      const overlay = overlays.get(starter.id);
      if (!overlay) return copyStarter(starter);
      return {
        ...copyStarter(starter),
        lastCheckedIso: overlay.lastCheckedIso,
        condition: overlay.condition,
        notes: overlay.notes,
      };
    }),
    ...customs.slice(0, MUDROOM_CUSTOM_MAX),
  ];
  const byId = new Map(checkpoints.map((row) => [row.id, row]));
  const seenLogs = new Set<string>();
  const logs: MudroomLog[] = [];
  for (const row of logsIn) {
    const log = sanitizeLog(row, byId);
    if (!log || seenLogs.has(log.id)) continue;
    seenLogs.add(log.id);
    logs.push(log);
  }
  logs.sort(compareLogs);
  return { checkpoints, logs: logs.slice(0, MUDROOM_LOG_MAX) };
}

function project(state: MudroomState, opts?: MudroomOptions): MudroomState {
  if (opts?.hideLindon !== true) return state;
  return {
    checkpoints: state.checkpoints.filter((row) => row.house !== 'lindon'),
    logs: state.logs.filter((log) => log.house !== 'lindon'),
  };
}

function fail(state: MudroomState, reason: MudroomRefusal, opts?: MudroomOptions): MudroomWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function scopedHouses(query?: MudroomQuery): MudroomHouseId[] {
  const visible = visibleMudroomHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(row: MudroomCheckpoint, todayIso: string, hide: boolean): ListedMudroomCheckpoint {
  const timing = entryTiming(row, todayIso);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: presentText(row.zone, hide),
    label: presentText(row.label, hide),
    cadenceDays: row.cadenceDays,
    lastCheckedIso: row.lastCheckedIso,
    condition: row.condition,
    notes: presentText(row.notes, hide),
    custom: row.custom,
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    conditionLabel: CONDITION_LABEL[row.condition],
    nextDueIso: timing.nextDueIso,
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    houseLabel: presentText(mudroomHouseLabel(row.house), hide),
    categoryLabel: CATEGORY_LABEL[row.category],
  };
}

function decorateLog(log: MudroomLog, checkpoints: readonly MudroomCheckpoint[], hide: boolean): ListedMudroomLog {
  const row = checkpoints.find((item) => item.id === log.checkpointId);
  return {
    ...log,
    notes: presentText(log.notes, hide),
    houseLabel: presentText(mudroomHouseLabel(log.house), hide),
    categoryLabel: CATEGORY_LABEL[log.category],
    resultLabel: RESULT_LABEL[log.result],
    checkpointLabel: row ? presentText(row.label, hide) : '',
  };
}

function haystack(row: ListedMudroomCheckpoint): string {
  return [row.label, row.zone, row.notes, row.categoryLabel, row.houseLabel, row.category, row.id].join(' ').toLowerCase();
}

export function listMudroomCheckpoints(state: MudroomState | null | undefined, query?: MudroomQuery): ListedMudroomCheckpoint[] {
  const today = resolveMudroomToday(query?.todayIso);
  const hide = query?.hideLindon === true;
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  const status = query?.status;
  const search = query?.search?.trim().toLowerCase() ?? '';
  return project(sanitizeMudroomState(state), query)
    .checkpoints.filter((row) => houses.has(row.house))
    .filter((row) => !category || category === 'all' || row.category === category)
    .sort(compareCheckpoints)
    .map((row) => decorate(row, today, hide))
    .filter((row) => !status || status === 'all' || row.status === status)
    .filter((row) => !search || haystack(row).includes(search));
}

export function listMudroomLogs(state: MudroomState | null | undefined, query?: MudroomQuery): ListedMudroomLog[] {
  const hide = query?.hideLindon === true;
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  const narrowed = Boolean((query?.status && query.status !== 'all') || query?.search?.trim());
  const visibleIds = narrowed ? new Set(listMudroomCheckpoints(state, query).map((row) => row.id)) : null;
  const clean = project(sanitizeMudroomState(state), query);
  return clean.logs
    .filter((log) => houses.has(log.house))
    .filter((log) => !category || category === 'all' || log.category === category)
    .filter((log) => !visibleIds || visibleIds.has(log.checkpointId))
    .map((log) => decorateLog(log, clean.checkpoints, hide));
}

export function summarizeMudroom(state: MudroomState | null | undefined, query?: MudroomQuery): MudroomSummary {
  const checkpoints = listMudroomCheckpoints(state, query);
  const logs = listMudroomLogs(state, query);
  const houseCounts: Record<MudroomHouseId, number> = {
    river: listMudroomCheckpoints(state, { ...query, house: 'river' }).length,
    ranch: listMudroomCheckpoints(state, { ...query, house: 'ranch' }).length,
    lindon: listMudroomCheckpoints(state, { ...query, house: 'lindon' }).length,
  };
  const categoryCounts = {} as Record<MudroomCategory, number>;
  for (const category of MUDROOM_CATEGORIES) {
    categoryCounts[category] = listMudroomCheckpoints(state, { ...query, category }).length;
  }
  const statusCounts = {} as Record<MudroomCadenceStatus, number>;
  for (const status of MUDROOM_CADENCE_STATUSES) {
    statusCounts[status] = listMudroomCheckpoints(state, { ...query, status }).length;
  }
  return {
    asOf: resolveMudroomToday(query?.todayIso),
    partnerView: query?.hideLindon === true,
    total: checkpoints.length,
    unverified: checkpoints.filter((row) => row.status === 'unverified').length,
    ready: checkpoints.filter((row) => row.status === 'ready').length,
    dueSoon: checkpoints.filter((row) => row.status === 'due_soon').length,
    overdue: checkpoints.filter((row) => row.status === 'overdue').length,
    needsAttention: checkpoints.filter((row) => row.status === 'needs_attention').length,
    logs: logs.length,
    houseCounts,
    categoryCounts,
    statusCounts,
  };
}

function nextCustomId(checkpoints: readonly MudroomCheckpoint[], house: MudroomHouseId): string {
  const used = new Set(checkpoints.map((row) => row.id));
  let n = 1;
  let id = `${house}:custom:${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${house}:custom:${n}`;
  }
  return id;
}

function nextLogId(logs: readonly MudroomLog[], house: MudroomHouseId): string {
  const used = new Set(logs.map((log) => log.id));
  let n = 1;
  let id = `${house}:log:${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${house}:log:${n}`;
  }
  return id;
}

export function recordMudroomInspection(
  state: MudroomState | null | undefined,
  draft: MudroomInspectionDraft,
  opts?: MudroomOptions,
): MudroomWriteResult {
  const clean = sanitizeMudroomState(state);
  if (!draft || typeof draft !== 'object') return fail(clean, 'invalid', opts);
  const checkpointId = typeof draft.checkpointId === 'string' ? draft.checkpointId.trim() : '';
  if (!checkpointId) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && checkpointId.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  const current = clean.checkpoints.find((row) => row.id === checkpointId);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isResult(draft.result)) return fail(clean, 'invalid', opts);
  if (clean.logs.length >= MUDROOM_LOG_MAX) return fail(clean, 'invalid', opts);
  let loggedIso: string;
  if (draft.loggedIso == null || (typeof draft.loggedIso === 'string' && draft.loggedIso.trim() === '')) {
    loggedIso = resolveMudroomToday(opts?.todayIso);
  } else if (typeof draft.loggedIso !== 'string' || !isMudroomIso(draft.loggedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    loggedIso = draft.loggedIso.trim();
  }
  const typed = typeof draft.notes === 'string' ? draft.notes : '';
  const scrubbed = scrubMudroomText(typed, { house: current.house, max: MUDROOM_NOTE_LIMIT });
  const checkpointNotes = scrubbed ? scrubbed : current.notes;
  const log: MudroomLog = {
    id: nextLogId(clean.logs, current.house),
    house: current.house,
    category: current.category,
    checkpointId: current.id,
    result: draft.result,
    loggedIso,
    notes: scrubbed,
  };
  const checkpoints = clean.checkpoints.map((row) =>
    row.id === current.id ? { ...row, lastCheckedIso: loggedIso, condition: draft.result as MudroomInspectionResult, notes: checkpointNotes } : row,
  );
  const logs = [log, ...clean.logs].sort(compareLogs);
  const next = { checkpoints, logs };
  const saved = next.checkpoints.find((row) => row.id === current.id) ?? null;
  return { ok: true, state: project(next, opts), checkpoint: saved, log };
}

export function addMudroomCheckpoint(
  state: MudroomState | null | undefined,
  draft: MudroomCustomDraft,
  opts?: MudroomOptions,
): MudroomWriteResult {
  const clean = sanitizeMudroomState(state);
  if (!draft || typeof draft !== 'object') return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (!isCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!mudroomCategoryAllowed(draft.house, draft.category)) return fail(clean, 'house_rule', opts);
  if (clean.checkpoints.filter((row) => row.custom).length >= MUDROOM_CUSTOM_MAX) return fail(clean, 'invalid', opts);
  const zoneRaw = typeof draft.zone === 'string' ? draft.zone : '';
  const labelRaw = typeof draft.label === 'string' ? draft.label : '';
  const notesRaw = typeof draft.notes === 'string' ? draft.notes : '';
  if (zoneRaw.trim().length < 2 || labelRaw.trim().length < 3) return fail(clean, 'invalid', opts);
  if (zoneRaw.length > MUDROOM_ZONE_LIMIT || labelRaw.length > MUDROOM_LABEL_LIMIT || notesRaw.length > MUDROOM_NOTE_LIMIT) {
    return fail(clean, 'invalid', opts);
  }
  if (mudroomAmenityForbidden(draft.house, `${zoneRaw}\n${labelRaw}`)) return fail(clean, 'amenity', opts);
  const cadenceDays = normalizeCadence(draft.cadenceDays, draft.category);
  if (cadenceDays === 'bad') return fail(clean, 'invalid', opts);
  const zone = scrubMudroomText(zoneRaw, { house: draft.house, max: MUDROOM_ZONE_LIMIT });
  const label = scrubMudroomText(labelRaw, { house: draft.house, max: MUDROOM_LABEL_LIMIT });
  if (zone.length < 2 || label.length < 3) return fail(clean, 'invalid', opts);
  const item: MudroomCheckpoint = {
    id: nextCustomId(clean.checkpoints, draft.house),
    house: draft.house,
    category: draft.category,
    zone,
    label,
    cadenceDays,
    lastCheckedIso: null,
    condition: 'unverified',
    notes: scrubMudroomText(notesRaw, { house: draft.house, max: MUDROOM_NOTE_LIMIT }),
    custom: true,
  };
  const next = { checkpoints: [...clean.checkpoints, item], logs: clean.logs };
  return { ok: true, state: project(next, opts), checkpoint: item, log: null };
}

export function removeMudroomCheckpoint(
  state: MudroomState | null | undefined,
  id: string,
  opts?: MudroomOptions,
): MudroomWriteResult {
  const clean = sanitizeMudroomState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  const trimmed = id.trim();
  if (opts?.hideLindon === true && trimmed.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  const current = clean.checkpoints.find((row) => row.id === trimmed);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!current.custom || STARTER_IDS.has(current.id)) return fail(clean, 'protected', opts);
  const next = {
    checkpoints: clean.checkpoints.filter((row) => row.id !== trimmed),
    logs: clean.logs.filter((log) => log.checkpointId !== trimmed),
  };
  return { ok: true, state: project(next, opts), checkpoint: current, log: null };
}

export function resetMudroomLedger(state: MudroomState | null | undefined, opts?: MudroomOptions): MudroomState {
  const houses = new Set(visibleMudroomHouses(opts?.hideLindon === true));
  const clean = sanitizeMudroomState(state);
  const checkpoints = clean.checkpoints.flatMap((row) => {
    if (!houses.has(row.house)) return [row];
    if (row.custom) return [];
    const starter = STARTER_BY_ID.get(row.id);
    return [starter ? copyStarter(starter) : row];
  });
  const logs = clean.logs.filter((log) => !houses.has(log.house));
  return project({ checkpoints, logs }, opts);
}

function joinHouseNames(houses: readonly MudroomHouseId[]): string {
  const names = houses.map((house) => mudroomHouseLabel(house));
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

/** Plain-text entryway turnover brief. Honors hideLindon. Does not invent dates, prices, or vendors. */
export function formatMudroomBriefText(state: MudroomState | null | undefined, query?: MudroomQuery): string {
  const summary = summarizeMudroom(state, query);
  const checkpoints = listMudroomCheckpoints(state, query);
  const logs = listMudroomLogs(state, query);
  const houses = scopedHouses(query);
  const hide = query?.hideLindon === true;
  const lines = [
    MUDROOM_BRIEF_TITLE,
    MUDROOM_READINESS_NOTICE,
    `As of ${summary.asOf}`,
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Unverified: ${summary.unverified}`,
    `Ready: ${summary.ready}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Needs attention: ${summary.needsAttention}`,
    '',
  ];
  if (query?.category && query.category !== 'all' && isCategory(query.category)) {
    lines.splice(4, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
  if (query?.status && query.status !== 'all') {
    lines.splice(4, 0, `Status filter: ${STATUS_LABEL[query.status]}`);
  }
  const search = query?.search?.trim() ?? '';
  if (search) {
    const cleanSearch = hide ? presentText(scrubMudroomText(search), true) : scrubMudroomText(search);
    if (cleanSearch) lines.splice(4, 0, `Search: ${cleanSearch}`);
  }
  for (const house of houses) {
    lines.push(mudroomHouseLabel(house));
    lines.push(`  ${mudroomHouseBlurb(house, hide)}`);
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
      lines.push(`    Recorded: ${row.conditionLabel}`);
      lines.push(`    Cadence: ${row.cadenceDays} days`);
      lines.push(`    Last checked: ${row.lastCheckedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${row.nextDueIso ?? 'not scheduled'}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Inspection log');
  if (logs.length === 0) {
    lines.push('  No inspections recorded.');
  } else {
    for (const log of logs) {
      lines.push(`  ${log.houseLabel} · ${log.resultLabel} · ${log.loggedIso}`);
      lines.push(`    ${log.checkpointLabel}`);
      if (log.notes) lines.push(`    Note: ${log.notes}`);
    }
  }
  lines.push('');
  lines.push(MUDROOM_READINESS_NOTICE);
  lines.push('Dates stay blank until an owner records them. Leave door codes, Wi-Fi passwords, phone numbers, and prices out of the note.');
  const body = lines.join('\n');
  return hide ? stripLindonDocument(body) : body;
}

/** RFC-4180 cell. A leading = + - @ tab or CR is prefixed so a spreadsheet will not run it. */
export function escapeMudroomCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function csvCell(value: string, hide: boolean): string {
  const clean = hide ? stripLindonWord(value) : value;
  return escapeMudroomCsvCell(clean);
}

export function exportMudroomCsv(state: MudroomState | null | undefined, query?: MudroomQuery): string {
  const hide = query?.hideLindon === true;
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
    'last_checked',
    'next_due',
    'days_since',
    'days_remaining',
    'notes',
    'result',
    'logged',
    'custom',
  ];
  const lines = [header.join(',')];
  const noticeRow: string[] = [];
  for (let index = 0; index < header.length; index += 1) {
    noticeRow.push(index === 7 || index === 15 ? MUDROOM_READINESS_NOTICE : index === 0 ? 'notice' : '');
  }
  lines.push(noticeRow.map((cell) => csvCell(cell, hide)).join(','));
  for (const row of listMudroomCheckpoints(state, query)) {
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
      row.lastCheckedIso ?? '',
      row.nextDueIso ?? '',
      row.daysSince == null ? '' : String(row.daysSince),
      row.daysRemaining == null ? '' : String(row.daysRemaining),
      row.notes,
      '',
      '',
      row.custom ? 'yes' : 'no',
    ];
    lines.push(cells.map((cell) => csvCell(cell, hide)).join(','));
  }
  for (const log of listMudroomLogs(state, query)) {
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
      log.result,
      log.loggedIso,
      '',
    ];
    lines.push(cells.map((cell) => csvCell(cell, hide)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

function publicSummary(summary: MudroomSummary, hide: boolean) {
  if (!hide) return summary;
  const categoryCounts: Partial<Record<MudroomCategory, number>> = {};
  for (const category of MUDROOM_CATEGORIES) {
    if (category === 'fenced_yard_entry') continue;
    categoryCounts[category] = summary.categoryCounts[category];
  }
  return {
    ...summary,
    houseCounts: { river: summary.houseCounts.river, ranch: summary.houseCounts.ranch },
    categoryCounts,
  };
}

export function exportMudroomJson(state: MudroomState | null | undefined, query?: MudroomQuery): string {
  const hide = query?.hideLindon === true;
  const summary = publicSummary(summarizeMudroom(state, query), hide);
  const houseCounts = hide
    ? { river: summary.houseCounts.river, ranch: summary.houseCounts.ranch }
    : summary.houseCounts;
  const checkpoints = listMudroomCheckpoints(state, query).map((row) => ({
    record: 'checkpoint',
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
    lastCheckedIso: row.lastCheckedIso,
    nextDueIso: row.nextDueIso,
    daysSince: row.daysSince,
    daysRemaining: row.daysRemaining,
    notes: row.notes,
    custom: row.custom,
    context: mudroomHouseBlurb(row.house, hide),
  }));
  const logs = listMudroomLogs(state, query).map((log) => ({
    record: 'log',
    id: log.id,
    house: log.house,
    houseLabel: log.houseLabel,
    category: log.category,
    categoryLabel: log.categoryLabel,
    checkpointId: log.checkpointId,
    checkpointLabel: log.checkpointLabel,
    result: log.result,
    resultLabel: log.resultLabel,
    loggedIso: log.loggedIso,
    notes: log.notes,
  }));
  const packet = {
    version: MUDROOM_ENTRY_VERSION,
    title: MUDROOM_BRIEF_TITLE,
    notice: MUDROOM_READINESS_NOTICE,
    asOf: summary.asOf,
    partnerView: summary.partnerView,
    summary: { ...summary, houseCounts },
    checkpoints,
    logs,
  };
  return `${JSON.stringify(packet, null, 2)}\n`;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: MudroomStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(MUDROOM_ENTRY_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== MUDROOM_ENTRY_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.logs)) return null;
    return { checkpoints: parsed.checkpoints, logs: parsed.logs };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[], house: MudroomHouseId): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== house) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadMudroomEntryDesk(store: MudroomStore, opts?: MudroomOptions): MudroomState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterMudroomState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterMudroomState(opts);
  return project(sanitizeMudroomState(stored), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveMudroomEntryDesk(store: MudroomStore, state: MudroomState | null | undefined, opts?: MudroomOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeMudroomState(state);
  if (!hide) {
    try {
      store.setItem(
        MUDROOM_ENTRY_STORAGE_KEY,
        JSON.stringify({ version: MUDROOM_ENTRY_VERSION, checkpoints: clean.checkpoints, logs: clean.logs }),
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
    store.setItem(MUDROOM_ENTRY_STORAGE_KEY, JSON.stringify({ version: MUDROOM_ENTRY_VERSION, checkpoints, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: MudroomHouseId): string {
  return [
    mudroomHouseBlurb(house, false),
    ...MUDROOM_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.zone}\n${row.label}`),
  ].join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  const counts: Record<MudroomHouseId, number> = { river: 0, ranch: 0, lindon: 0 };
  for (const row of MUDROOM_CHECKPOINTS) {
    if (seen.has(row.id)) throw new Error(`mudroom duplicate ${row.id}`);
    seen.add(row.id);
    counts[row.house] += 1;
    if (!row.id.startsWith(`${row.house}:${row.category}:`)) throw new Error(`mudroom id ${row.id}`);
    if (row.lastCheckedIso !== null || row.condition !== 'unverified' || row.notes !== '' || row.custom) {
      throw new Error(`mudroom blank ${row.id}`);
    }
    if (row.cadenceDays !== MUDROOM_CADENCE_DAYS[row.category]) throw new Error(`mudroom cadence ${row.id}`);
    if (row.cadenceDays <= MUDROOM_DUE_SOON_DAYS) throw new Error(`mudroom cadence window ${row.id}`);
    if (!mudroomCategoryAllowed(row.house, row.category)) throw new Error(`mudroom allowed ${row.id}`);
    if (row.label.length > MUDROOM_LABEL_LIMIT || row.zone.length > MUDROOM_ZONE_LIMIT) throw new Error(`mudroom length ${row.id}`);
    const text = `${row.zone} ${row.label}`;
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(text)) throw new Error(`mudroom secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(text)) throw new Error(`mudroom date ${row.id}`);
  }
  if (counts.river !== 7 || counts.ranch !== 8 || counts.lindon !== 5) throw new Error('mudroom house counts');
  if (MUDROOM_CHECKPOINTS.length !== 20) throw new Error('mudroom catalog count');
  for (const house of MUDROOM_HOUSES) {
    for (const category of MUDROOM_CATEGORIES) {
      const present = MUDROOM_CHECKPOINTS.some((row) => row.house === house && row.category === category);
      if (present !== mudroomCategoryAllowed(house, category)) throw new Error(`mudroom matrix ${house} ${category}`);
    }
    const blurb = mudroomHouseBlurb(house, false);
    if (mudroomAmenityForbidden(house, blurb)) throw new Error(`mudroom blurb amenity ${house}`);
    if (scrubMudroomText(blurb, { house, max: 2000 }) !== blurb) throw new Error(`mudroom blurb scrub ${house}`);
    if (!blurb.includes(`sleeps ${houseStay(house).sleeps}`)) throw new Error(`mudroom sleeps ${house}`);
    if (!blurb.includes(houseStay(house).checkIn)) throw new Error(`mudroom check-in ${house}`);
    const quiet = quietHoursSentence(house);
    if (!quiet || !blurb.includes(quiet)) throw new Error(`mudroom quiet ${house}`);
    if (scrubMudroomText(MUDROOM_READINESS_NOTICE, house) !== MUDROOM_READINESS_NOTICE) throw new Error(`notice scrub ${house}`);
  }
  if (mudroomHouseLabel('river') !== 'The River House') throw new Error(`label river ${mudroomHouseLabel('river')}`);
  if (mudroomHouseLabel('ranch') !== 'The Ranch House') throw new Error(`label ranch ${mudroomHouseLabel('ranch')}`);
  if (mudroomHouseLabel('lindon') !== 'The Lindon House') throw new Error(`label lindon ${mudroomHouseLabel('lindon')}`);
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/i.test(river) || !/Recreation Wing/i.test(river)) throw new Error('river entry');
  if (!/heated game garage/i.test(river) || !/wader/i.test(river)) throw new Error('river gear');
  if (!/hot tub/i.test(river) || !/barrel sauna/i.test(river)) throw new Error('river spa');
  if (!/Provo River/i.test(river)) throw new Error('river rule');
  if (/fenced yard|pool table|arcade|casita/i.test(river)) throw new Error('river amenity leak');
  if (!/entry foyer/i.test(ranch) || !/garage mudroom/i.test(ranch)) throw new Error('ranch entry');
  if (!/casita/i.test(ranch) || !/pergola/i.test(ranch) || !/hot tub/i.test(ranch) || !/game room/i.test(ranch)) {
    throw new Error('ranch zones');
  }
  if (/barrel sauna|\bsauna\b|septic|ev charger|\bwaders?\b|riverfront/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/covered porch/i.test(lindon) || !/shoe bench/i.test(lindon) || !/boot tray/i.test(lindon) || !/fenced/i.test(lindon)) {
    throw new Error('lindon entry');
  }
  if (/hot tub|sauna|ev charger|game room|casita|\bwaders?\b|riverfront|pergola/i.test(lindon)) throw new Error('lindon amenity leak');
  if (starterMudroomState().logs.length !== 0) throw new Error('mudroom log not empty');
  if (starterMudroomState().checkpoints.some((row) => row.condition !== 'unverified' || row.lastCheckedIso !== null)) {
    throw new Error('mudroom starter status');
  }
  const partnerLead = mudroomDeskLead(true);
  const partnerRanch = mudroomHouseBlurb('ranch', true);
  if (/\blindon\b/i.test(partnerLead) || /\blindon\b/i.test(partnerRanch) || /\blindon\b/i.test(RANCH_PARTNER_CONTEXT)) {
    throw new Error('partner copy');
  }
  if (mudroomHouseBlurb('lindon', true) !== '') throw new Error('partner lindon blurb');
  if (!/The Lindon House/.test(mudroomDeskLead(false))) throw new Error('owner lead');
  if (/\blindon\b/i.test(MUDROOM_READINESS_NOTICE)) throw new Error('notice names a hidden house');
  const partnerQuery = { hideLindon: true, todayIso: '2026-07-15' };
  if (/\blindon\b/i.test(exportMudroomJson(starterMudroomState(), partnerQuery))) throw new Error('partner json names lindon');
  if (/\blindon\b/i.test(exportMudroomCsv(starterMudroomState(), partnerQuery))) throw new Error('partner csv names lindon');
  if (/\blindon\b/i.test(formatMudroomBriefText(starterMudroomState(), partnerQuery))) throw new Error('partner brief names lindon');
  if (!/\blindon\b/i.test(exportMudroomJson(starterMudroomState(), { todayIso: '2026-07-15' }))) throw new Error('owner json');
}

assertCatalog();
