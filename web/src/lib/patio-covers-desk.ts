/**
 * Owner patio furniture, outdoor cushions, umbrellas, and weather-cover desk.
 *
 * River is the Provo Canyon riverside estate: Main Lodge and Rec Wing riverside
 * patio seating, hot tub cover and wind-straps, canyon-wind umbrella and
 * weighted-base tie-downs, a barrel-sauna patio bench, and winter snow-cover
 * storage. River has no fenced yard, detached casita, pergola lounge, pool table,
 * or arcade.
 * Ranch is the foothill estate: pergola hot tub cover and lounge cushions, main
 * yard dining seating and umbrellas, detached casita patio chairs, and fenced-yard
 * lawn lounge furniture. Ranch has no barrel sauna, septic, EV charger, or
 * riverfront deck.
 * Lindon is Brandon's house: covered porch seating and weather cushions, a back
 * fenced-yard patio table and chairs, and seasonal weather covers with
 * canyon-breeze tie-downs. Lindon has no hot tub, barrel sauna, detached casita,
 * pergola, EV charger, or game room.
 *
 * Every starter checkpoint is unverified. The inspection log ships empty.
 * Nothing here is a completed date, a price, a vendor phone, a door code, or a
 * Wi-Fi password. A partner session passes `hideLindon` and cannot see or change
 * Lindon rows. Saves under that flag put the previous Lindon checkpoints and logs
 * back unchanged under `uml-patio-covers-v1`. This desk does not divide owner shares.
 */

export const PATIO_COVERS_STORAGE_KEY = 'uml-patio-covers-v1';
export const PATIO_COVERS_VERSION = 1;
export const PATIO_DUE_SOON_DAYS = 7;
export const PATIO_LABEL_LIMIT = 180;
export const PATIO_ZONE_LIMIT = 80;
export const PATIO_NOTE_LIMIT = 400;
export const PATIO_LOG_MAX = 240;
export const PATIO_CUSTOM_MAX = 40;
export const PATIO_CADENCE_MIN = PATIO_DUE_SOON_DAYS + 1;
export const PATIO_CADENCE_MAX = 366;
export const PATIO_BRIEF_TITLE = 'Owner Patio Turnover Brief';

export const PATIO_WEATHER_NOTICE =
  'Patio Weather Notice: confirm covers, cushions, umbrellas, and tie-downs for the current season before arrival. November through March is the snow-load cover lock. April and May are canyon-wind checks and cushion uncover. June through September are UV, shade, and a daily turnover look. October is leaf-blow and winter-cover staging.';

export const PATIO_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type PatioHouseId = (typeof PATIO_HOUSES)[number];

export const PATIO_CATEGORIES = [
  'seating_tables',
  'cushions_storage_box',
  'umbrellas_wind_anchors',
  'hot_tub_cover_straps',
  'casita_pergola_patio',
  'covered_porch_seating',
] as const;
export type PatioCategory = (typeof PATIO_CATEGORIES)[number];

/** Review intervals in days. These are desk cadences, not prices or vendor terms. */
export const PATIO_CADENCE_DAYS: Record<PatioCategory, number> = {
  seating_tables: 30,
  cushions_storage_box: 60,
  umbrellas_wind_anchors: 14,
  hot_tub_cover_straps: 14,
  casita_pergola_patio: 30,
  covered_porch_seating: 30,
};

export const PATIO_RECORDED_STATUSES = ['unverified', 'ready', 'stored_covered', 'needs_cover_repair'] as const;
export type PatioRecordedStatus = (typeof PATIO_RECORDED_STATUSES)[number];

export const PATIO_STATUSES = ['unverified', 'ready', 'due_soon', 'overdue', 'needs_cover_repair'] as const;
export type PatioStatus = (typeof PATIO_STATUSES)[number];

export const PATIO_SEASONS = [
  'winter_snow_cover_lock',
  'spring_wind_uncover',
  'summer_uv_turnover',
  'autumn_leaf_staging',
] as const;
export type PatioSeason = (typeof PATIO_SEASONS)[number];

export const PATIO_RESULTS = ['ready', 'stored_covered', 'needs_cover_repair'] as const;
export type PatioInspectionResult = (typeof PATIO_RESULTS)[number];

export const HOUSE_LABEL: Record<PatioHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<PatioHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_CONTEXT: Record<PatioHouseId, string> = {
  river:
    'Provo Canyon riverside luxury estate. Main Lodge and Rec Wing riverside patio seating, hot tub cover and wind-straps, canyon-wind umbrella and weighted-base tie-down checks, a barrel-sauna patio bench check, and winter snow-cover storage.',
  ranch:
    'Lindon foothills estate. Pergola hot tub cover and lounge cushions, main yard dining seating and umbrellas, detached casita patio chairs, and fenced-yard lawn lounge furniture.',
  lindon:
    'Cozy mountain-base home. Covered porch seating and weather cushions, a back fenced-yard patio table and chairs, and seasonal weather covers with canyon-breeze tie-down checks.',
};

const RANCH_PARTNER_CONTEXT =
  'Foothills estate. Pergola hot tub cover and lounge cushions, main yard dining seating and umbrellas, detached casita patio chairs, and fenced-yard lawn lounge furniture.';

export const CATEGORY_LABEL: Record<PatioCategory, string> = {
  seating_tables: 'Seating and tables',
  cushions_storage_box: 'Cushions and storage',
  umbrellas_wind_anchors: 'Umbrellas and wind anchors',
  hot_tub_cover_straps: 'Hot tub cover and straps',
  casita_pergola_patio: 'Casita and pergola patio',
  covered_porch_seating: 'Covered porch seating',
};

export const STATUS_LABEL: Record<PatioStatus, string> = {
  unverified: 'Unverified',
  ready: 'Ready',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  needs_cover_repair: 'Needs cover repair',
};

export const RECORDED_LABEL: Record<PatioRecordedStatus, string> = {
  unverified: 'Unverified',
  ready: 'Ready',
  stored_covered: 'Stored and covered',
  needs_cover_repair: 'Needs cover repair',
};

export const RESULT_LABEL: Record<PatioInspectionResult, string> = {
  ready: 'Ready',
  stored_covered: 'Stored and covered',
  needs_cover_repair: 'Needs cover repair',
};

export const SEASON_LABEL: Record<PatioSeason, string> = {
  winter_snow_cover_lock: 'Winter snow-load and cover lock',
  spring_wind_uncover: 'Spring canyon-wind and cushion uncover',
  summer_uv_turnover: 'Summer UV, shade, and daily turnover',
  autumn_leaf_staging: 'Autumn leaf-blow and winter-cover staging',
};

export const SEASON_DETAIL: Record<PatioSeason, string> = {
  winter_snow_cover_lock:
    'November through March. Lock weather covers against snow load and confirm weighted tie-downs before and after storms.',
  spring_wind_uncover:
    'April and May. Canyon-wind check on umbrellas and bases, and uncover cushions stored for winter.',
  summer_uv_turnover:
    'June through September. UV and shade check, plus a daily turnover look at covers, cushions, and tie-downs.',
  autumn_leaf_staging:
    'October. Leaf-blow seating and umbrellas, and stage winter covers before the first snow.',
};

export type PatioCheckpoint = {
  id: string;
  house: PatioHouseId;
  category: PatioCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real inspection. */
  lastInspectedIso: string | null;
  /** Recorded mark. Cadence status is computed from the inspection date. */
  status: PatioRecordedStatus;
  notes: string;
  /** Owner-added rows can be deleted. Starter checkpoints cannot. */
  custom: boolean;
};

export type PatioLog = {
  id: string;
  house: PatioHouseId;
  category: PatioCategory;
  checkpointId: string;
  result: PatioInspectionResult;
  loggedIso: string;
  notes: string;
  custom: boolean;
};

export type PatioState = {
  checkpoints: PatioCheckpoint[];
  logs: PatioLog[];
};

export type PatioOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type PatioQuery = PatioOptions & {
  house?: PatioHouseId | 'all';
  category?: PatioCategory | 'all';
  status?: PatioStatus | 'all';
  search?: string;
};

export type PatioInspectionDraft = {
  checkpointId?: string | null;
  result?: string | null;
  loggedIso?: string | null;
  notes?: string | null;
};

export type PatioCheckpointDraft = {
  house?: string | null;
  category?: string | null;
  zone?: string | null;
  label?: string | null;
  cadenceDays?: number | string | null;
  notes?: string | null;
};

export type PatioRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity' | 'protected' | 'house_rule';

export type PatioWriteResult =
  | { ok: true; state: PatioState; checkpoint: PatioCheckpoint | null; log: PatioLog | null }
  | { ok: false; reason: PatioRefusal; state: PatioState };

export type PatioTiming = {
  status: PatioStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
};

export type ListedPatioCheckpoint = {
  id: string;
  house: PatioHouseId;
  category: PatioCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  lastInspectedIso: string | null;
  recordedStatus: PatioRecordedStatus;
  recordedLabel: string;
  notes: string;
  custom: boolean;
  status: PatioStatus;
  statusLabel: string;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
  houseLabel: string;
  categoryLabel: string;
};

export type ListedPatioLog = PatioLog & {
  houseLabel: string;
  categoryLabel: string;
  resultLabel: string;
  checkpointLabel: string;
};

export type PatioSummary = {
  asOf: string;
  season: PatioSeason;
  seasonLabel: string;
  partnerView: boolean;
  total: number;
  unverified: number;
  ready: number;
  dueSoon: number;
  overdue: number;
  needsCoverRepair: number;
  logs: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type PatioStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<PatioHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<PatioCategory, number> = {
  seating_tables: 0,
  cushions_storage_box: 1,
  umbrellas_wind_anchors: 2,
  hot_tub_cover_straps: 3,
  casita_pergola_patio: 4,
  covered_porch_seating: 5,
};
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ROW_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b801[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b(?:airbnb|vrbo|vacasa|booking\.com)\b/gi,
  /\bbook\s+now\b/gi,
  /\bnightly\s+rates?\b/gi,
  /\bper\s+night\b/gi,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9]{3,12}\b/gi,
  /\b(?:door|gate|lockbox)\s+codes?\s*[#*]?\d{3,8}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\b(?:lockbox|lock-box)\s*(?:pin|code)?\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|ssid)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
];

const RIVER_AMENITY: readonly RegExp[] = [
  /\bfenced[\s-]?yards?\b/gi,
  /\b(?:detached\s+)?casitas?\b/gi,
  /\bpergola(?:\s+lounges?)?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel[\s-]?saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\briver[\s-]?front\s+decks?\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bbarrel[\s-]?saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\b(?:detached\s+)?casitas?\b/gi,
  /\bpergolas?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
];

const AMENITY: Record<PatioHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function checkpoint(
  house: PatioHouseId,
  category: PatioCategory,
  slug: string,
  zone: string,
  label: string,
): PatioCheckpoint {
  const row: PatioCheckpoint = {
    id: `${house}:${category}:${slug}`,
    house,
    category,
    zone,
    label,
    cadenceDays: PATIO_CADENCE_DAYS[category],
    lastInspectedIso: null,
    status: 'unverified',
    notes: '',
    custom: false,
  };
  return Object.freeze(row);
}

export const PATIO_CHECKPOINTS: readonly PatioCheckpoint[] = Object.freeze([
  checkpoint('river', 'seating_tables', 'main-lodge', 'Main Lodge', 'Main Lodge riverside patio seating'),
  checkpoint('river', 'seating_tables', 'rec-wing', 'Rec Wing', 'Rec Wing riverside patio seating'),
  checkpoint('river', 'seating_tables', 'barrel-sauna', 'Barrel sauna patio', 'Barrel-sauna patio bench check'),
  checkpoint('river', 'hot_tub_cover_straps', 'cover', 'Hot tub', 'Hot tub cover and wind-strap check'),
  checkpoint(
    'river',
    'umbrellas_wind_anchors',
    'canyon-wind',
    'Canyon wind',
    'Canyon-wind umbrella and weighted-base tie-down check',
  ),
  checkpoint(
    'river',
    'cushions_storage_box',
    'winter-storage',
    'Winter storage',
    'Winter snow-cover storage for cushions and covers',
  ),
  checkpoint('ranch', 'hot_tub_cover_straps', 'pergola', 'Pergola', 'Pergola hot tub cover and wind-strap check'),
  checkpoint('ranch', 'cushions_storage_box', 'pergola-lounge', 'Pergola lounge', 'Pergola lounge cushions'),
  checkpoint('ranch', 'seating_tables', 'main-yard', 'Main yard', 'Main yard dining seating'),
  checkpoint(
    'ranch',
    'umbrellas_wind_anchors',
    'main-yard',
    'Main yard',
    'Main yard dining umbrella and weighted-base tie-down',
  ),
  checkpoint('ranch', 'casita_pergola_patio', 'casita-chairs', 'Detached casita', 'Detached casita patio chairs'),
  checkpoint('ranch', 'casita_pergola_patio', 'pergola-lounge', 'Pergola lounge', 'Pergola lounge furniture'),
  checkpoint('ranch', 'seating_tables', 'fenced-yard', 'Fenced yard', 'Fenced-yard lawn lounge furniture'),
  checkpoint('lindon', 'covered_porch_seating', 'porch', 'Covered porch', 'Covered porch seating'),
  checkpoint('lindon', 'cushions_storage_box', 'porch-cushions', 'Covered porch', 'Covered porch weather cushions'),
  checkpoint('lindon', 'seating_tables', 'fenced-yard', 'Fenced yard', 'Back fenced-yard patio table and chairs'),
  checkpoint(
    'lindon',
    'umbrellas_wind_anchors',
    'canyon-breeze',
    'Canyon breeze',
    'Seasonal weather covers and canyon-breeze tie-down check',
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, PatioCheckpoint> = new Map(PATIO_CHECKPOINTS.map((row) => [row.id, row]));
const STARTER_IDS = new Set(STARTER_BY_ID.keys());

function isHouse(value: unknown): value is PatioHouseId {
  return typeof value === 'string' && (PATIO_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is PatioCategory {
  return typeof value === 'string' && (PATIO_CATEGORIES as readonly string[]).includes(value);
}

function isStatus(value: unknown): value is PatioStatus {
  return typeof value === 'string' && (PATIO_STATUSES as readonly string[]).includes(value);
}

function isRecorded(value: unknown): value is PatioRecordedStatus {
  return typeof value === 'string' && (PATIO_RECORDED_STATUSES as readonly string[]).includes(value);
}

function isResult(value: unknown): value is PatioInspectionResult {
  return value === 'ready' || value === 'stored_covered' || value === 'needs_cover_repair';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Hot tub covers are River and Ranch only. Casita and pergola patio is Ranch only. Covered porch seating is Ranch and Lindon only. */
export function patioCategoryAllowed(house: unknown, category: unknown): boolean {
  if (!isHouse(house) || !isCategory(category)) return false;
  if (category === 'hot_tub_cover_straps') return house === 'river' || house === 'ranch';
  if (category === 'casita_pergola_patio') return house === 'ranch';
  if (category === 'covered_porch_seating') return house === 'lindon' || house === 'ranch';
  return category === 'seating_tables' || category === 'cushions_storage_box' || category === 'umbrellas_wind_anchors';
}

export function categoriesForPatio(house: PatioHouseId): PatioCategory[] {
  return PATIO_CATEGORIES.filter((category) => patioCategoryAllowed(house, category));
}

export function isPatioIso(value: string): boolean {
  if (typeof value !== 'string') return false;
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
  if (!match || !isPatioIso(iso)) return 0;
  return Math.round(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000);
}

function isoFromDayNumber(dayNumber: number): string {
  return new Date(dayNumber * 86_400_000).toISOString().slice(0, 10);
}

export function resolvePatioToday(todayIso?: string | null, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isPatioIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * November through March is the winter snow-load cover lock.
 * April and May are spring canyon-wind and cushion uncover.
 * June through September is summer UV, shade, and daily turnover.
 * October is autumn leaf-blow and winter-cover staging.
 */
export function patioSeasonPosture(month: number): PatioSeason {
  const value = typeof month === 'number' ? month : Number(month);
  if (!Number.isInteger(value)) return 'winter_snow_cover_lock';
  if (value === 10) return 'autumn_leaf_staging';
  if (value === 4 || value === 5) return 'spring_wind_uncover';
  if (value >= 6 && value <= 9) return 'summer_uv_turnover';
  return 'winter_snow_cover_lock';
}

export function patioSeasonForIso(todayIso?: string | null): PatioSeason {
  return patioSeasonPosture(Number(resolvePatioToday(todayIso).slice(5, 7)));
}

/** UTC calendar add. Returns null when the start date is not a real ISO day. */
export function addUtcDays(iso: string, days: number): string | null {
  if (!isPatioIso(iso) || !Number.isInteger(days)) return null;
  return isoFromDayNumber(utcDayNumber(iso) + days);
}

export function nextPatioDueIso(lastInspectedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastInspectedIso !== 'string') return null;
  if (!Number.isInteger(cadenceDays) || cadenceDays < 1) return null;
  return addUtcDays(lastInspectedIso.trim(), cadenceDays);
}

function hideFrom(opts?: { hideLindon?: boolean } | boolean): boolean {
  if (typeof opts === 'boolean') return opts;
  return opts?.hideLindon === true;
}

export function visiblePatioHouses(hideLindonOrOpts: boolean | PatioOptions = false): PatioHouseId[] {
  if (hideFrom(hideLindonOrOpts)) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+([.,;:])/g, (gap) => gap.trim())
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
  return patterns.some((pattern) => new RegExp(pattern.source, pattern.flags.replace(/g/g, '')).test(text));
}

export function patioAmenityForbidden(house: unknown, text: unknown): boolean {
  if (!isHouse(house) || typeof text !== 'string' || text.trim() === '') return false;
  return matchesAny(text, AMENITY[house]);
}

/** Strip phones, dollar amounts, door codes, Wi-Fi passwords, booking pitches, and amenities that do not belong on the house. */
export function scrubPatioText(raw: unknown, house?: PatioHouseId | null, max = PATIO_NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let text = applyPatterns(raw, SECRET_PATTERNS);
  if (isHouse(house)) text = applyPatterns(text, AMENITY[house]);
  const cleaned = tidy(text);
  const limit = Number.isInteger(max) && max > 0 ? max : PATIO_NOTE_LIMIT;
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

function stripLindonToken(text: string): string {
  return text.replace(/\blindon(?:'s|’s)?\b/gi, '');
}

function hideHouseName(text: string): string {
  return tidy(stripLindonToken(text));
}

export function patioTiming(
  row: { lastInspectedIso?: string | null; cadenceDays?: number; status?: string | null } | null | undefined,
  todayIso?: string | null,
): PatioTiming {
  const last = typeof row?.lastInspectedIso === 'string' ? row.lastInspectedIso.trim() : '';
  const recorded = row?.status;
  if (!row || recorded === 'unverified' || !last || !isPatioIso(last)) {
    return { status: 'unverified', nextDueIso: null, daysSince: null, daysRemaining: null };
  }
  const cadence = row.cadenceDays;
  const cadenceOk = typeof cadence === 'number' && Number.isInteger(cadence) && cadence >= 1;
  const today = resolvePatioToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const due = cadenceOk ? nextPatioDueIso(last, cadence) : null;
  const daysRemaining = cadenceOk ? cadence - daysSince : null;
  if (recorded === 'needs_cover_repair') {
    return { status: 'needs_cover_repair', nextDueIso: due, daysSince, daysRemaining };
  }
  if (!cadenceOk || daysRemaining == null || due == null) {
    return { status: 'unverified', nextDueIso: null, daysSince: null, daysRemaining: null };
  }
  if (daysSince > cadence) return { status: 'overdue', nextDueIso: due, daysSince, daysRemaining };
  if (daysRemaining <= PATIO_DUE_SOON_DAYS) return { status: 'due_soon', nextDueIso: due, daysSince, daysRemaining };
  return { status: 'ready', nextDueIso: due, daysSince, daysRemaining };
}

/** Unverified with no inspection date. Cover repair sticks until a later ready or stored-covered check. Otherwise ready, due soon within 7 days, or overdue past the cadence. */
export function computePatioCadenceStatus(
  checkpoint: { lastInspectedIso?: string | null; cadenceDays?: number; status?: string | null } | null | undefined,
  todayIso?: string | null,
): PatioStatus {
  return patioTiming(checkpoint, todayIso).status;
}

function copyStarter(row: PatioCheckpoint): PatioCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastInspectedIso: null,
    status: 'unverified',
    notes: '',
    custom: false,
  };
}

export function starterPatioState(opts?: PatioOptions): PatioState {
  const hide = opts?.hideLindon === true;
  return {
    checkpoints: PATIO_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    logs: [],
  };
}

export function patioDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Owner patio furniture, outdoor cushions, umbrellas, and weather-cover readiness for the Provo Canyon River House and Utah Mountain Ranch. Checkpoints start unverified. The inspection log starts empty.';
  }
  return 'Owner patio furniture, outdoor cushions, umbrellas, and weather-cover readiness for the Provo Canyon River House, Utah Mountain Ranch, and Lindon House. Checkpoints start unverified. The inspection log starts empty.';
}

/** House blurb for the desk and the brief. A partner session never receives the Lindon house line. */
export function patioHouseBlurb(house: PatioHouseId, hideLindon = false): string {
  if (hideLindon && house === 'lindon') return '';
  if (hideLindon && house === 'ranch') return RANCH_PARTNER_CONTEXT;
  return HOUSE_CONTEXT[house];
}

export function patioRefusalMessage(reason: PatioRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'house_rule') return 'That category is not on this house.';
  if (reason === 'amenity') return 'That note does not belong on this house.';
  if (reason === 'protected') return 'Starter checkpoints stay on this desk.';
  if (reason === 'not_found') return 'That checkpoint or log is not on this desk.';
  return 'Check the house, category, date, and note.';
}

function readDate(value: unknown): string | null | 'bad' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isPatioIso(trimmed)) return 'bad';
  return trimmed;
}

function readPlain(value: unknown): string {
  return typeof value === 'string' ? tidy(value) : '';
}

function normalizeCadence(value: unknown, category: PatioCategory): number | 'bad' {
  if (value == null || value === '') return PATIO_CADENCE_DAYS[category];
  const cadence = typeof value === 'number' ? value : typeof value === 'string' ? Number(value.trim()) : Number.NaN;
  if (!Number.isInteger(cadence) || cadence < PATIO_CADENCE_MIN || cadence > PATIO_CADENCE_MAX) return 'bad';
  return cadence;
}

function recordedFrom(status: unknown, iso: string | null): { status: PatioRecordedStatus; lastInspectedIso: string | null } {
  if (!iso) return { status: 'unverified', lastInspectedIso: null };
  if (status === 'needs_cover_repair' || status === 'stored_covered' || status === 'ready') {
    return { status, lastInspectedIso: iso };
  }
  if (isRecorded(status) && status !== 'unverified') return { status, lastInspectedIso: iso };
  return { status: 'ready', lastInspectedIso: iso };
}

function latestLog(logs: readonly PatioLog[], checkpointId: string): PatioLog | null {
  let best: PatioLog | null = null;
  for (const entry of logs) {
    if (entry.checkpointId !== checkpointId) continue;
    if (!best || entry.loggedIso > best.loggedIso || (entry.loggedIso === best.loggedIso && entry.id > best.id)) {
      best = entry;
    }
  }
  return best;
}

function applyLogs(checkpoints: readonly PatioCheckpoint[], logs: readonly PatioLog[]): PatioCheckpoint[] {
  return checkpoints.map((row) => {
    const latest = latestLog(logs, row.id);
    if (!latest) return { ...row, lastInspectedIso: null, status: 'unverified' };
    return { ...row, lastInspectedIso: latest.loggedIso, status: latest.result };
  });
}

function overlayFrom(row: Record<string, unknown>, starter: PatioCheckpoint): { notes: string } | null {
  if (row.house != null && row.house !== starter.house) return null;
  if (row.category != null && row.category !== starter.category) return null;
  return { notes: scrubPatioText(row.notes, starter.house, PATIO_NOTE_LIMIT) };
}

function customFrom(row: Record<string, unknown>): PatioCheckpoint | null {
  if (row.custom === false) return null;
  if (!isHouse(row.house) || !isCategory(row.category)) return null;
  if (!patioCategoryAllowed(row.house, row.category)) return null;
  if (typeof row.id !== 'string' || !ROW_ID.test(row.id) || !row.id.startsWith(`${row.house}:`)) return null;
  if (STARTER_IDS.has(row.id)) return null;
  const zone = scrubPatioText(row.zone, row.house, PATIO_ZONE_LIMIT);
  const label = scrubPatioText(row.label, row.house, PATIO_LABEL_LIMIT);
  if (zone.length < 2 || label.length < 3) return null;
  if (patioAmenityForbidden(row.house, `${readPlain(row.zone)}\n${readPlain(row.label)}\n${readPlain(row.notes)}`)) return null;
  const cadenceDays = normalizeCadence(row.cadenceDays, row.category);
  if (cadenceDays === 'bad') return null;
  const parsedDate = readDate(row.lastInspectedIso);
  const recorded = recordedFrom(row.status, parsedDate === 'bad' ? null : parsedDate);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone,
    label,
    cadenceDays,
    lastInspectedIso: recorded.lastInspectedIso,
    status: recorded.status,
    notes: scrubPatioText(row.notes, row.house, PATIO_NOTE_LIMIT),
    custom: true,
  };
}

function sanitizeLog(value: unknown, known: ReadonlyMap<string, PatioCheckpoint>): PatioLog | null {
  if (!isRecord(value) || !isHouse(value.house) || !isCategory(value.category) || !isResult(value.result)) return null;
  if (typeof value.id !== 'string' || !ROW_ID.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  if (typeof value.checkpointId !== 'string') return null;
  const checkpointRow = known.get(value.checkpointId);
  if (!checkpointRow || checkpointRow.house !== value.house || checkpointRow.category !== value.category) return null;
  const logged = readDate(value.loggedIso);
  if (logged == null || logged === 'bad') return null;
  return {
    id: value.id,
    house: checkpointRow.house,
    category: checkpointRow.category,
    checkpointId: checkpointRow.id,
    result: value.result,
    loggedIso: logged,
    notes: scrubPatioText(value.notes, checkpointRow.house, PATIO_NOTE_LIMIT),
    custom: value.custom === false ? false : true,
  };
}

function compareLogs(a: PatioLog, b: PatioLog): number {
  if (a.loggedIso !== b.loggedIso) return a.loggedIso < b.loggedIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

function compareCheckpoints(a: PatioCheckpoint, b: PatioCheckpoint): number {
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
  if (categoryDelta !== 0) return categoryDelta;
  if (a.custom !== b.custom) return a.custom ? 1 : -1;
  return a.id.localeCompare(b.id);
}

export function sanitizePatioState(state: unknown): PatioState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const notes = new Map<string, string>();
  const customs: PatioCheckpoint[] = [];
  const customIds = new Set<string>();
  for (const row of checkpointsIn) {
    if (!isRecord(row) || typeof row.id !== 'string') continue;
    const starter = STARTER_BY_ID.get(row.id);
    if (starter) {
      const overlay = overlayFrom(row, starter);
      if (overlay) notes.set(starter.id, overlay.notes);
      continue;
    }
    const custom = customFrom(row);
    if (!custom || customIds.has(custom.id)) continue;
    customIds.add(custom.id);
    customs.push(custom);
    if (customs.length >= PATIO_CUSTOM_MAX) break;
  }
  const checkpoints = [
    ...PATIO_CHECKPOINTS.map((starter) => ({
      ...copyStarter(starter),
      notes: notes.get(starter.id) ?? '',
    })),
    ...customs,
  ];
  const known = new Map(checkpoints.map((row) => [row.id, row]));
  const seen = new Set<string>();
  const logs: PatioLog[] = [];
  for (const row of logsIn) {
    const log = sanitizeLog(row, known);
    if (!log || seen.has(log.id)) continue;
    seen.add(log.id);
    logs.push(log);
  }
  logs.sort(compareLogs);
  const capped = logs.slice(0, PATIO_LOG_MAX);
  return { checkpoints: applyLogs(checkpoints, capped).sort(compareCheckpoints), logs: capped };
}

function project(state: PatioState, opts?: PatioOptions): PatioState {
  if (opts?.hideLindon !== true) return state;
  return {
    checkpoints: state.checkpoints.filter((row) => row.house !== 'lindon'),
    logs: state.logs.filter((log) => log.house !== 'lindon'),
  };
}

function fail(state: PatioState, reason: PatioRefusal, opts?: PatioOptions): PatioWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function scopedHouses(query?: PatioQuery): PatioHouseId[] {
  const visible = visiblePatioHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function searchNeedle(query?: PatioQuery): string {
  return typeof query?.search === 'string' ? query.search.trim().toLowerCase() : '';
}

function matchesSearch(row: PatioCheckpoint, needle: string): boolean {
  if (!needle) return true;
  const hay = [row.label, row.zone, row.notes, row.category, CATEGORY_LABEL[row.category], HOUSE_LABEL[row.house], HOUSE_CHIP[row.house]]
    .join(' ')
    .toLowerCase();
  return hay.includes(needle);
}

function decorate(row: PatioCheckpoint, todayIso: string, hide: boolean): ListedPatioCheckpoint {
  const timing = patioTiming(row, todayIso);
  const clean = (value: string) => (hide ? hideHouseName(value) : value);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: clean(row.zone),
    label: clean(row.label),
    cadenceDays: row.cadenceDays,
    lastInspectedIso: row.lastInspectedIso,
    recordedStatus: row.status,
    recordedLabel: RECORDED_LABEL[row.status],
    notes: clean(row.notes),
    custom: row.custom,
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    nextDueIso: timing.nextDueIso,
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    houseLabel: clean(HOUSE_LABEL[row.house]),
    categoryLabel: CATEGORY_LABEL[row.category],
  };
}

function decorateLog(log: PatioLog, checkpoints: readonly PatioCheckpoint[], hide: boolean): ListedPatioLog {
  const checkpointRow = checkpoints.find((row) => row.id === log.checkpointId);
  const checkpointLabel = checkpointRow ? (hide ? hideHouseName(checkpointRow.label) : checkpointRow.label) : log.checkpointId;
  return {
    ...log,
    notes: hide ? hideHouseName(log.notes) : log.notes,
    houseLabel: hide ? hideHouseName(HOUSE_LABEL[log.house]) : HOUSE_LABEL[log.house],
    categoryLabel: CATEGORY_LABEL[log.category],
    resultLabel: RESULT_LABEL[log.result],
    checkpointLabel,
  };
}

function filteredCheckpoints(state: PatioState, query?: PatioQuery): PatioCheckpoint[] {
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  const needle = searchNeedle(query);
  const today = resolvePatioToday(query?.todayIso);
  return state.checkpoints.filter((row) => {
    if (!houses.has(row.house)) return false;
    if (category && category !== 'all') {
      if (!isCategory(category) || row.category !== category) return false;
    }
    if (!matchesSearch(row, needle)) return false;
    if (query?.status && query.status !== 'all') {
      if (!isStatus(query.status) || computePatioCadenceStatus(row, today) !== query.status) return false;
    }
    return true;
  });
}

export function listPatioCheckpoints(state: PatioState | null | undefined, query?: PatioQuery): ListedPatioCheckpoint[] {
  const today = resolvePatioToday(query?.todayIso);
  const hide = query?.hideLindon === true;
  const clean = project(sanitizePatioState(state), query);
  return filteredCheckpoints(clean, query)
    .sort(compareCheckpoints)
    .map((row) => decorate(row, today, hide));
}

export function listPatioLogs(state: PatioState | null | undefined, query?: PatioQuery): ListedPatioLog[] {
  const houses = new Set(scopedHouses(query));
  const hide = query?.hideLindon === true;
  const clean = project(sanitizePatioState(state), query);
  const visibleIds = new Set(filteredCheckpoints(clean, query).map((row) => row.id));
  return clean.logs
    .filter((log) => houses.has(log.house) && visibleIds.has(log.checkpointId))
    .map((log) => decorateLog(log, clean.checkpoints, hide));
}

export function summarizePatio(state: PatioState | null | undefined, query?: PatioQuery): PatioSummary {
  const checkpoints = listPatioCheckpoints(state, query);
  const logs = listPatioLogs(state, query);
  const season = patioSeasonForIso(query?.todayIso);
  return {
    asOf: resolvePatioToday(query?.todayIso),
    season,
    seasonLabel: SEASON_LABEL[season],
    partnerView: query?.hideLindon === true,
    total: checkpoints.length,
    unverified: checkpoints.filter((row) => row.status === 'unverified').length,
    ready: checkpoints.filter((row) => row.status === 'ready').length,
    dueSoon: checkpoints.filter((row) => row.status === 'due_soon').length,
    overdue: checkpoints.filter((row) => row.status === 'overdue').length,
    needsCoverRepair: checkpoints.filter((row) => row.status === 'needs_cover_repair').length,
    logs: logs.length,
  };
}

function allocateId(existing: readonly { id: string }[], house: PatioHouseId, kind: 'custom' | 'log'): string {
  const used = new Set(existing.map((row) => row.id));
  let n = 1;
  let id = `${house}:${kind}-${n}`;
  while (used.has(id) || STARTER_IDS.has(id)) {
    n += 1;
    id = `${house}:${kind}-${n}`;
  }
  return id;
}

export function logPatioInspection(
  state: PatioState | null | undefined,
  draft: PatioInspectionDraft,
  opts?: PatioOptions,
): PatioWriteResult {
  const clean = sanitizePatioState(state);
  if (!draft || typeof draft !== 'object') return fail(clean, 'invalid', opts);
  const checkpointId = typeof draft.checkpointId === 'string' ? draft.checkpointId.trim() : '';
  if (!checkpointId) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && checkpointId.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  const current = clean.checkpoints.find((row) => row.id === checkpointId);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isResult(draft.result)) return fail(clean, 'invalid', opts);
  if (clean.logs.length >= PATIO_LOG_MAX) return fail(clean, 'invalid', opts);
  let loggedIso: string;
  if (draft.loggedIso == null || (typeof draft.loggedIso === 'string' && draft.loggedIso.trim() === '')) {
    loggedIso = resolvePatioToday(opts?.todayIso);
  } else if (typeof draft.loggedIso !== 'string' || !isPatioIso(draft.loggedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    loggedIso = draft.loggedIso.trim();
  }
  const original = draft.notes === undefined ? null : readPlain(draft.notes);
  if (original != null && original.length > PATIO_NOTE_LIMIT) return fail(clean, 'invalid', opts);
  if (original != null && patioAmenityForbidden(current.house, original)) return fail(clean, 'amenity', opts);
  const notes = original == null ? current.notes : scrubPatioText(original, current.house, PATIO_NOTE_LIMIT);
  const log: PatioLog = {
    id: allocateId(clean.logs, current.house, 'log'),
    house: current.house,
    category: current.category,
    checkpointId: current.id,
    result: draft.result,
    loggedIso,
    notes,
    custom: true,
  };
  const logs = [...clean.logs, log].sort(compareLogs);
  const checkpoints = applyLogs(
    clean.checkpoints.map((row) => (row.id === current.id ? { ...row, notes } : row)),
    logs,
  );
  const next = { checkpoints, logs };
  return { ok: true, state: project(next, opts), checkpoint: checkpoints.find((row) => row.id === current.id) ?? null, log };
}

export function addPatioCheckpoint(
  state: PatioState | null | undefined,
  draft: PatioCheckpointDraft,
  opts?: PatioOptions,
): PatioWriteResult {
  const clean = sanitizePatioState(state);
  if (!draft || typeof draft !== 'object') return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (!isCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!patioCategoryAllowed(draft.house, draft.category)) return fail(clean, 'house_rule', opts);
  if (clean.checkpoints.filter((row) => row.custom).length >= PATIO_CUSTOM_MAX) return fail(clean, 'invalid', opts);
  const zoneRaw = readPlain(draft.zone);
  const labelRaw = readPlain(draft.label);
  const notesRaw = readPlain(draft.notes);
  if (zoneRaw.length < 2 || labelRaw.length < 3) return fail(clean, 'invalid', opts);
  if (zoneRaw.length > PATIO_ZONE_LIMIT || labelRaw.length > PATIO_LABEL_LIMIT || notesRaw.length > PATIO_NOTE_LIMIT) {
    return fail(clean, 'invalid', opts);
  }
  if (patioAmenityForbidden(draft.house, `${zoneRaw}\n${labelRaw}\n${notesRaw}`)) return fail(clean, 'amenity', opts);
  const cadenceDays = normalizeCadence(draft.cadenceDays, draft.category);
  if (cadenceDays === 'bad') return fail(clean, 'invalid', opts);
  const zone = scrubPatioText(zoneRaw, draft.house, PATIO_ZONE_LIMIT);
  const label = scrubPatioText(labelRaw, draft.house, PATIO_LABEL_LIMIT);
  const notes = scrubPatioText(notesRaw, draft.house, PATIO_NOTE_LIMIT);
  if (zone.length < 2 || label.length < 3) return fail(clean, 'invalid', opts);
  const item: PatioCheckpoint = {
    id: allocateId(clean.checkpoints, draft.house, 'custom'),
    house: draft.house,
    category: draft.category,
    zone,
    label,
    cadenceDays,
    lastInspectedIso: null,
    status: 'unverified',
    notes,
    custom: true,
  };
  const next = { checkpoints: [...clean.checkpoints, item].sort(compareCheckpoints), logs: clean.logs };
  return { ok: true, state: project(next, opts), checkpoint: item, log: null };
}

export function deletePatioCheckpoint(state: PatioState | null | undefined, id: string, opts?: PatioOptions): PatioWriteResult {
  const clean = sanitizePatioState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  const trimmed = id.trim();
  if (opts?.hideLindon === true && trimmed.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  if (STARTER_IDS.has(trimmed)) return fail(clean, 'protected', opts);
  const current = clean.checkpoints.find((row) => row.id === trimmed);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!current.custom) return fail(clean, 'protected', opts);
  const next = {
    checkpoints: clean.checkpoints.filter((row) => row.id !== trimmed),
    logs: clean.logs.filter((entry) => entry.checkpointId !== trimmed),
  };
  return { ok: true, state: project(next, opts), checkpoint: null, log: null };
}

export function deletePatioLog(state: PatioState | null | undefined, id: string, opts?: PatioOptions): PatioWriteResult {
  const clean = sanitizePatioState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  const trimmed = id.trim();
  if (opts?.hideLindon === true && trimmed.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  const current = clean.logs.find((entry) => entry.id === trimmed);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  const logs = clean.logs.filter((entry) => entry.id !== trimmed);
  const checkpoints = applyLogs(clean.checkpoints, logs);
  return { ok: true, state: project({ checkpoints, logs }, opts), checkpoint: null, log: current };
}

/** Reset the rows that match the current house, category, status, and search filters. Hidden-house rows stay. */
export function resetVisiblePatio(state: PatioState | null | undefined, query?: PatioQuery): PatioState {
  const clean = sanitizePatioState(state);
  const visible = new Set(listPatioCheckpoints(clean, query).map((row) => row.id));
  const checkpoints = clean.checkpoints.flatMap((row) => {
    if (!visible.has(row.id)) return [row];
    if (row.custom) return [];
    const starter = STARTER_BY_ID.get(row.id);
    return starter ? [copyStarter(starter)] : [];
  });
  const logs = clean.logs.filter((entry) => !visible.has(entry.checkpointId));
  return project({ checkpoints: applyLogs(checkpoints, logs), logs }, query);
}

function joinHouseNames(houses: readonly PatioHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

/** Plain-text owner patio turnover brief. Honors hideLindon. Does not invent dates, prices, or vendors. */
export function formatPatioBriefText(state: PatioState | null | undefined, query?: PatioQuery): string {
  const summary = summarizePatio(state, query);
  const checkpoints = listPatioCheckpoints(state, query);
  const logs = listPatioLogs(state, query);
  const houses = scopedHouses(query);
  const hide = query?.hideLindon === true;
  const lines = [
    PATIO_BRIEF_TITLE,
    PATIO_WEATHER_NOTICE,
    `As of ${summary.asOf}`,
    `Season: ${summary.seasonLabel}`,
    SEASON_DETAIL[summary.season],
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Unverified: ${summary.unverified}`,
    `Ready: ${summary.ready}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Needs cover repair: ${summary.needsCoverRepair}`,
    '',
  ];
  if (query?.category && query.category !== 'all' && isCategory(query.category)) {
    lines.splice(6, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    lines.push(`  ${patioHouseBlurb(house, hide)}`);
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
      if (row.recordedStatus !== row.status) lines.push(`    Recorded: ${row.recordedLabel}`);
      lines.push(`    Cadence: ${row.cadenceDays} days`);
      lines.push(`    Last inspected: ${row.lastInspectedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${row.nextDueIso ?? 'not scheduled'}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Cover inspection log');
  if (logs.length === 0) {
    lines.push('  No cover inspections recorded.');
  } else {
    for (const log of logs) {
      lines.push(`  ${log.houseLabel} · ${log.resultLabel} · ${log.loggedIso}`);
      lines.push(`    ${log.checkpointLabel}`);
      if (log.notes) lines.push(`    Note: ${log.notes}`);
    }
  }
  lines.push('');
  lines.push(PATIO_WEATHER_NOTICE);
  lines.push(
    'Dates stay blank until an owner records an inspection. Leave door codes, Wi-Fi passwords, phone numbers, prices, and booking pitches out of the note.',
  );
  const body = lines.join('\n');
  return hide ? stripLindonToken(body) : body;
}

/** RFC-4180 cell. A leading = + - @ tab or CR is prefixed so a spreadsheet will not run it. */
export function escapePatioCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function csvCell(value: string | number | null | undefined): string {
  return escapePatioCsvCell(value == null ? '' : String(value));
}

export function exportPatioCsv(state: PatioState | null | undefined, query?: PatioQuery): string {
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
    'recorded_status',
    'last_inspected',
    'next_due',
    'days_since',
    'days_remaining',
    'notes',
    'result',
    'logged',
    'custom',
  ];
  const lines = [header.join(',')];
  const season = patioSeasonForIso(query?.todayIso);
  lines.push(
    [
      'notice',
      '',
      '',
      '',
      '',
      '',
      '',
      PATIO_WEATHER_NOTICE,
      '',
      season,
      SEASON_LABEL[season],
      '',
      '',
      '',
      '',
      PATIO_WEATHER_NOTICE,
      '',
      '',
      '',
    ]
      .map((cell) => csvCell(cell))
      .join(','),
  );
  for (const row of listPatioCheckpoints(state, query)) {
    lines.push(
      [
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
        row.lastInspectedIso ?? '',
        row.nextDueIso ?? '',
        row.daysSince == null ? '' : String(row.daysSince),
        row.daysRemaining == null ? '' : String(row.daysRemaining),
        row.notes,
        '',
        '',
        row.custom ? 'yes' : 'no',
      ]
        .map((cell) => csvCell(cell))
        .join(','),
    );
  }
  for (const log of listPatioLogs(state, query)) {
    lines.push(
      [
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
        log.custom ? 'yes' : 'no',
      ]
        .map((cell) => csvCell(cell))
        .join(','),
    );
  }
  const csv = `${lines.join('\n')}\n`;
  return query?.hideLindon === true ? stripLindonToken(csv) : csv;
}

export function exportPatioJson(state: PatioState | null | undefined, query?: PatioQuery): string {
  const summary = summarizePatio(state, query);
  const hide = query?.hideLindon === true;
  const checkpoints = listPatioCheckpoints(state, query).map((row) => ({
    record: 'checkpoint',
    id: row.id,
    house: row.house,
    houseLabel: row.houseLabel,
    category: row.category,
    categoryLabel: row.categoryLabel,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    recordedStatus: row.recordedStatus,
    recordedLabel: row.recordedLabel,
    status: row.status,
    statusLabel: row.statusLabel,
    lastInspectedIso: row.lastInspectedIso,
    nextDueIso: row.nextDueIso,
    daysSince: row.daysSince,
    daysRemaining: row.daysRemaining,
    notes: row.notes,
    custom: row.custom,
    context: patioHouseBlurb(row.house, hide),
  }));
  const logs = listPatioLogs(state, query).map((log) => ({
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
    custom: log.custom,
  }));
  const json = `${JSON.stringify(
    {
      version: PATIO_COVERS_VERSION,
      title: PATIO_BRIEF_TITLE,
      weatherNotice: PATIO_WEATHER_NOTICE,
      asOf: summary.asOf,
      season: summary.season,
      seasonLabel: summary.seasonLabel,
      partnerView: summary.partnerView,
      summary,
      checkpoints,
      logs,
    },
    null,
    2,
  )}\n`;
  return hide ? stripLindonToken(json) : json;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: PatioStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(PATIO_COVERS_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== PATIO_COVERS_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.logs)) return null;
    return { checkpoints: parsed.checkpoints, logs: parsed.logs };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[], house: PatioHouseId): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== house) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadPatioCoversDesk(store: PatioStore, opts?: PatioOptions): PatioState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterPatioState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterPatioState(opts);
  return project(sanitizePatioState(stored), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function savePatioCoversDesk(store: PatioStore, state: PatioState | null | undefined, opts?: PatioOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizePatioState(state);
  if (!hide) {
    try {
      store.setItem(
        PATIO_COVERS_STORAGE_KEY,
        JSON.stringify({ version: PATIO_COVERS_VERSION, checkpoints: clean.checkpoints, logs: clean.logs }),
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
  try {
    store.setItem(
      PATIO_COVERS_STORAGE_KEY,
      JSON.stringify({
        version: PATIO_COVERS_VERSION,
        checkpoints: [...visible.checkpoints, ...keptCheckpoints],
        logs: [...visible.logs, ...keptLogs],
      }),
    );
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: PatioHouseId): string {
  return [HOUSE_CONTEXT[house], ...PATIO_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.zone}\n${row.label}`)].join(
    '\n',
  );
}

function assertCatalog(): void {
  const seen = new Set<string>();
  const counts: Record<PatioHouseId, number> = { river: 0, ranch: 0, lindon: 0 };
  for (const row of PATIO_CHECKPOINTS) {
    if (seen.has(row.id)) throw new Error(`patio duplicate ${row.id}`);
    seen.add(row.id);
    counts[row.house] += 1;
    if (!row.id.startsWith(`${row.house}:${row.category}:`)) throw new Error(`patio id ${row.id}`);
    if (!patioCategoryAllowed(row.house, row.category)) throw new Error(`patio category ${row.id}`);
    if (row.lastInspectedIso !== null || row.status !== 'unverified' || row.notes !== '' || row.custom !== false) {
      throw new Error(`patio blank ${row.id}`);
    }
    if (row.cadenceDays !== PATIO_CADENCE_DAYS[row.category]) throw new Error(`patio cadence ${row.id}`);
    if (row.cadenceDays <= PATIO_DUE_SOON_DAYS) throw new Error(`patio cadence window ${row.id}`);
    if (row.label.length > PATIO_LABEL_LIMIT || row.zone.length > PATIO_ZONE_LIMIT) throw new Error(`patio length ${row.id}`);
    if (scrubPatioText(row.label, row.house, PATIO_LABEL_LIMIT) !== row.label) throw new Error(`patio scrub ${row.id}`);
    if (scrubPatioText(row.zone, row.house, PATIO_ZONE_LIMIT) !== row.zone) throw new Error(`patio zone scrub ${row.id}`);
    const text = `${row.zone} ${row.label}`;
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(text)) throw new Error(`patio secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(text)) throw new Error(`patio date ${row.id}`);
  }
  if (counts.river !== 6 || counts.ranch !== 7 || counts.lindon !== 4) throw new Error('patio house counts');
  if (PATIO_CHECKPOINTS.length !== 17) throw new Error('patio catalog count');
  for (const house of PATIO_HOUSES) {
    if (scrubPatioText(HOUSE_CONTEXT[house], house, PATIO_NOTE_LIMIT) !== HOUSE_CONTEXT[house]) {
      throw new Error(`patio context scrub ${house}`);
    }
  }
  if (scrubPatioText(PATIO_WEATHER_NOTICE, 'river', 800) !== PATIO_WEATHER_NOTICE) throw new Error('notice scrub');
  if (/\blindon\b/i.test(PATIO_WEATHER_NOTICE) || /\blindon\b/i.test(patioDeskLead(true)) || /\blindon\b/i.test(RANCH_PARTNER_CONTEXT)) {
    throw new Error('partner copy');
  }
  if (!/Lindon House/.test(patioDeskLead(false))) throw new Error('owner lead');
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/i.test(river) || !/Rec Wing/i.test(river) || !/riverside/i.test(river)) throw new Error('river seating');
  if (!/hot tub cover/i.test(river) || !/wind-strap/i.test(river) || !/barrel-sauna/i.test(river)) throw new Error('river tub');
  if (!/canyon-wind/i.test(river) || !/weighted-base/i.test(river) || !/snow-cover/i.test(river)) throw new Error('river cover');
  if (/fenced yard|fenced-yard|detached casita|pergola|pool table|arcade/i.test(river)) throw new Error('river amenity leak');
  if (!/pergola/i.test(ranch) || !/hot tub cover/i.test(ranch) || !/lounge cushions/i.test(ranch)) throw new Error('ranch pergola');
  if (!/main yard dining/i.test(ranch) || !/umbrella/i.test(ranch)) throw new Error('ranch yard');
  if (!/detached casita/i.test(ranch) || !/fenced-yard/i.test(ranch) || !/lawn lounge/i.test(ranch)) throw new Error('ranch casita');
  if (/barrel[\s-]?sauna|septic|ev charger|riverfront/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/covered porch/i.test(lindon) || !/weather cushions/i.test(lindon)) throw new Error('lindon porch');
  if (!/fenced-yard/i.test(lindon) || !/patio table/i.test(lindon) || !/canyon-breeze/i.test(lindon)) throw new Error('lindon yard');
  if (/hot tub|sauna|casita|pergola|ev charger|game room/i.test(lindon)) throw new Error('lindon amenity leak');
  if (starterPatioState().logs.length !== 0) throw new Error('patio log not empty');
  if (starterPatioState().checkpoints.some((row) => row.status !== 'unverified' || row.lastInspectedIso !== null)) {
    throw new Error('patio starter status');
  }
  if (starterPatioState({ hideLindon: true }).checkpoints.some((row) => row.house === 'lindon')) throw new Error('partner starter');
  if (addUtcDays('2024-02-29', 1) !== '2024-03-01') throw new Error('leap day');
  if (addUtcDays('2024-01-31', 30) !== '2024-03-01') throw new Error('leap month end');
  if (addUtcDays('2025-01-31', 30) !== '2025-03-02') throw new Error('month end');
  if (addUtcDays('2026-01-31', 30) !== '2026-03-02') throw new Error('2026 month end');
  if (isPatioIso('2025-02-29') || isPatioIso('2024-02-30') || isPatioIso('2026-04-31')) throw new Error('bad iso');
  if (!isPatioIso('2024-02-29') || !isPatioIso('2026-12-31')) throw new Error('good iso');
  const dueToday = patioTiming({ lastInspectedIso: '2024-02-29', cadenceDays: 1, status: 'ready' }, '2024-03-01');
  if (dueToday.status !== 'due_soon' || dueToday.nextDueIso !== '2024-03-01' || dueToday.daysRemaining !== 0) {
    throw new Error('due today');
  }
  const overdue = computePatioCadenceStatus({ lastInspectedIso: '2024-02-29', cadenceDays: 1, status: 'ready' }, '2024-03-02');
  if (overdue !== 'overdue') throw new Error('overdue leap');
  if (patioSeasonPosture(3) !== 'winter_snow_cover_lock') throw new Error('march');
  if (patioSeasonPosture(4) !== 'spring_wind_uncover') throw new Error('april');
  if (patioSeasonPosture(9) !== 'summer_uv_turnover') throw new Error('september');
  if (patioSeasonPosture(10) !== 'autumn_leaf_staging') throw new Error('october');
  if (patioSeasonPosture(11) !== 'winter_snow_cover_lock') throw new Error('november');
  if (computePatioCadenceStatus({ lastInspectedIso: null, cadenceDays: 30, status: 'unverified' }, '2026-07-15') !== 'unverified') {
    throw new Error('unverified');
  }
}

assertCatalog();
