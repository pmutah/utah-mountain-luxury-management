/**
 * Owner exterior lighting, motion floods, pathway bulbs, and dark-sky audit desk.
 *
 * River (Provo Canyon) keeps Main Lodge and Recreation Wing entry-lock
 * illumination, a heated game garage apron flood, canyon driveway path lights,
 * hot tub and barrel sauna step-edge safety lights, and a shielded downward
 * canyon dark-sky photocell check. River has no fenced yard, no pool table,
 * and no arcade.
 * Ranch (foothill house) keeps Main House and detached casita entry
 * illumination, a driveway and parking-pad motion and photocell check, pergola
 * hot tub path and string lighting, and fenced yard gate and patio step
 * lighting. Ranch has no barrel sauna, septic, or EV charger.
 * Lindon keeps a covered porch fixture and front-lock illumination, a driveway
 * and front-walkway motion flood, fenced yard patio lighting, and barbecue
 * grill evening task lighting. Lindon has no hot tub, barrel sauna, game room,
 * septic, or EV charger.
 *
 * Starter fixtures stay unverified. The bulb and fixture service log starts
 * empty. A partner session passes `hideLindon`. Those saves leave Lindon rows
 * on disk under `uml-exterior-lighting-v1` and omit them from the desk, the
 * brief, and exports. This desk does not compute a management fee or a payout.
 */
import { SLEEPS } from './house-stay';

export const LIGHTING_STORAGE_KEY = 'uml-exterior-lighting-v1';
export const LIGHTING_VERSION = 1;
export const LIGHTING_BRIEF_TITLE = 'Exterior Lighting & Night-Arrival Brief';
export const LIGHTING_DUE_SOON_DAYS = 14;
export const LIGHTING_LABEL_LIMIT = 140;
export const LIGHTING_AREA_LIMIT = 120;
export const LIGHTING_NOTE_LIMIT = 400;
export const LIGHTING_WALKER_LIMIT = 80;
export const LIGHTING_CADENCE_MAX = 3650;
export const LIGHTING_CUSTOM_MAX = 80;
export const LIGHTING_LOG_MAX = 240;

export const DARK_SKY_NOTICE =
  'Canyon dark-sky check: confirm shielded downward fixtures, dusk-to-dawn photocells, and motion floods so entry locks and icy steps stay visible without harsh glare.';

export const LIGHTING_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type LightingHouseId = (typeof LIGHTING_HOUSES)[number];

export const LIGHTING_CATEGORIES = [
  'entry_keypad_illumination',
  'driveway_garage_floods',
  'step_walkway_path_lights',
  'outdoor_amenity_lighting',
  'dusk_dawn_timers_photocells',
] as const;
export type LightingCategory = (typeof LIGHTING_CATEGORIES)[number];

export const LIGHTING_RECORDED_STATUSES = ['unverified', 'working', 'bulb_out'] as const;
export type LightingRecordedStatus = (typeof LIGHTING_RECORDED_STATUSES)[number];

export const LIGHTING_STATUSES = ['unverified', 'working', 'due_soon', 'overdue', 'bulb_out'] as const;
export type LightingStatus = (typeof LIGHTING_STATUSES)[number];

export const LIGHTING_WALK_RESULTS = ['working', 'bulb_out', 'replaced'] as const;
export type LightingWalkResult = (typeof LIGHTING_WALK_RESULTS)[number];

export const DUSK_SEASONS = ['early_dusk_winter', 'spring_shift', 'late_sunset_summer', 'autumn_dusk_prep'] as const;
export type DuskSeason = (typeof DUSK_SEASONS)[number];

/** Walk cadence in UTC days. Photocells are seasonal. Bulb walks are monthly. */
export const LIGHTING_CADENCE_DAYS: Record<LightingCategory, number> = {
  entry_keypad_illumination: 30,
  driveway_garage_floods: 30,
  step_walkway_path_lights: 30,
  outdoor_amenity_lighting: 30,
  dusk_dawn_timers_photocells: 90,
};

export const HOUSE_LABEL: Record<LightingHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<LightingHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_CONTEXT: Record<LightingHouseId, string> = {
  river: `Provo Canyon. Main Lodge and Recreation Wing entry-lock illumination, Rec Wing locks, heated game garage apron flood, canyon driveway path lights, hot tub and barrel sauna step-edge safety lights, and a shielded downward canyon dark-sky photocell check for up to ${SLEEPS.river} guests.`,
  ranch: `Foothill house. Main House and detached casita entry illumination, driveway and parking-pad motion and photocell check, pergola hot tub path and string lighting, and fenced yard gate and patio step lighting for up to ${SLEEPS.ranch} guests.`,
  lindon: `Covered porch fixture and front-lock illumination, driveway and front-walkway motion flood, and fenced yard patio and barbecue grill evening task lighting for up to ${SLEEPS.lindon} guests.`,
};

export const CATEGORY_LABEL: Record<LightingCategory, string> = {
  entry_keypad_illumination: 'Entry and keypad illumination',
  driveway_garage_floods: 'Driveway and garage floods',
  step_walkway_path_lights: 'Step and walkway path lights',
  outdoor_amenity_lighting: 'Outdoor amenity lighting',
  dusk_dawn_timers_photocells: 'Dusk-to-dawn timers and photocells',
};

export const STATUS_LABEL: Record<LightingStatus, string> = {
  unverified: 'Unverified',
  working: 'Working',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  bulb_out: 'Bulb out',
};

export const RESULT_LABEL: Record<LightingWalkResult, string> = {
  working: 'Working',
  bulb_out: 'Bulb out',
  replaced: 'Replaced',
};

export const SEASON_LABEL: Record<DuskSeason, string> = {
  early_dusk_winter: 'Early dusk winter',
  spring_shift: 'Spring shift',
  late_sunset_summer: 'Late sunset summer',
  autumn_dusk_prep: 'Autumn dusk prep',
};

export type LightingFixture = {
  id: string;
  house: LightingHouseId;
  category: LightingCategory;
  area: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real lighting walk. */
  lastCheckedIso: string | null;
  /** Recorded result. Cadence math derives due_soon and overdue from working. */
  status: LightingRecordedStatus;
  notes: string;
  custom: boolean;
};

export type LightingLog = {
  id: string;
  fixtureId: string;
  house: LightingHouseId;
  category: LightingCategory;
  result: LightingWalkResult;
  checkedIso: string;
  walker: string;
  notes: string;
};

export type LightingState = {
  fixtures: LightingFixture[];
  logs: LightingLog[];
};

export type LightingOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type LightingQuery = LightingOptions & {
  house?: LightingHouseId | 'all';
  category?: LightingCategory | 'all';
};

export type LightingWalkDraft = {
  fixtureId: string;
  result?: string | null;
  checkedIso?: string | null;
  walker?: string | null;
  notes?: string | null;
};

export type LightingFixtureDraft = {
  house: string;
  category: string;
  area: string;
  label: string;
  cadenceDays?: number | string | null;
  notes?: string | null;
};

export type LightingRefusal = 'hidden' | 'invalid' | 'amenity' | 'protected' | 'not_found' | 'house_rule';

export type LightingWriteResult =
  | { ok: true; state: LightingState; id: string }
  | { ok: false; reason: LightingRefusal; state: LightingState };

export type LightingTiming = {
  status: LightingStatus;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
};

export type ListedLightingFixture = Omit<LightingFixture, 'status'> & {
  recordedStatus: LightingRecordedStatus;
  status: LightingStatus;
  statusLabel: string;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
  houseLabel: string;
  categoryLabel: string;
};

export type ListedLightingLog = LightingLog & {
  houseLabel: string;
  categoryLabel: string;
  resultLabel: string;
};

export type LightingSummary = {
  asOf: string;
  partnerView: boolean;
  season: DuskSeason;
  seasonLabel: string;
  total: number;
  working: number;
  dueSoon: number;
  overdue: number;
  unverified: number;
  bulbOut: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type LightingStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<LightingHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<LightingCategory, number> = {
  entry_keypad_illumination: 0,
  driveway_garage_floods: 1,
  step_walkway_path_lights: 2,
  outdoor_amenity_lighting: 3,
  dusk_dawn_timers_photocells: 4,
};
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ID_TEXT = /^[a-z0-9][a-z0-9:-]{0,80}$/;
const CUSTOM_ID = /^custom:(river|ranch|lindon):\d+$/;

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

const RIVER_AMENITY: readonly RegExp[] = [
  /\bfenced\s+yards?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bdetached\s+casitas?\b/gi,
  /\bcasitas?\b/gi,
  /\bpergolas?\b/gi,
  /\bcovered\s+porch(?:es)?\b/gi,
  /\bbarbecue\s+grills?\b/gi,
  /\bbarbecues?\b/gi,
  /\blindon(?:'s|’s)?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bheated[\s-]?game[\s-]?garages?\b/gi,
  /\bheated[\s-]?garages?\b/gi,
  /\bmain\s+lodge\b/gi,
  /\brecreation\s+wing\b/gi,
  /\brec\s+wing\b/gi,
  /\bcovered\s+porch(?:es)?\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverfronts?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briver\b/gi,
  /\blindon(?:'s|’s)?\b/gi,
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
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bpergolas?\b/gi,
  /\bdetached\s+casitas?\b/gi,
  /\bcasitas?\b/gi,
  /\bheated[\s-]?game[\s-]?garages?\b/gi,
  /\bheated[\s-]?garages?\b/gi,
  /\bmain\s+lodge\b/gi,
  /\brecreation\s+wing\b/gi,
  /\brec\s+wing\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverfronts?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briver\b/gi,
];

const AMENITY: Record<LightingHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function fixture(
  house: LightingHouseId,
  category: LightingCategory,
  slug: string,
  area: string,
  label: string,
): LightingFixture {
  return Object.freeze({
    id: `${house}:${category}:${slug}`,
    house,
    category,
    area,
    label,
    cadenceDays: LIGHTING_CADENCE_DAYS[category],
    lastCheckedIso: null,
    status: 'unverified',
    notes: '',
    custom: false,
  });
}

export const LIGHTING_FIXTURES: readonly LightingFixture[] = Object.freeze([
  fixture('river', 'entry_keypad_illumination', 'main-lodge', 'Main Lodge', 'Main Lodge entry-lock illumination'),
  fixture('river', 'entry_keypad_illumination', 'rec-wing', 'Recreation Wing', 'Rec Wing entry-lock illumination'),
  fixture('river', 'driveway_garage_floods', 'game-garage', 'Heated game garage', 'Heated game garage apron flood'),
  fixture('river', 'step_walkway_path_lights', 'canyon-drive', 'Canyon driveway', 'Canyon driveway path lights'),
  fixture('river', 'outdoor_amenity_lighting', 'hot-tub', 'Hot tub', 'Hot tub step-edge safety lights'),
  fixture('river', 'outdoor_amenity_lighting', 'barrel-sauna', 'Barrel sauna', 'Barrel sauna step-edge safety lights'),
  fixture(
    'river',
    'dusk_dawn_timers_photocells',
    'dark-sky',
    'Canyon dark-sky',
    'Shielded downward canyon dark-sky photocell check',
  ),
  fixture('ranch', 'entry_keypad_illumination', 'main-house', 'Main House', 'Main House entry illumination'),
  fixture('ranch', 'entry_keypad_illumination', 'casita', 'Detached casita', 'Detached casita entry illumination'),
  fixture(
    'ranch',
    'driveway_garage_floods',
    'parking-pad',
    'Driveway and parking pad',
    'Driveway and parking-pad motion flood',
  ),
  fixture(
    'ranch',
    'step_walkway_path_lights',
    'pergola',
    'Pergola hot tub',
    'Pergola hot tub path and string lighting',
  ),
  fixture(
    'ranch',
    'outdoor_amenity_lighting',
    'fenced-yard',
    'Fenced yard',
    'Fenced yard gate and patio step lighting',
  ),
  fixture(
    'ranch',
    'dusk_dawn_timers_photocells',
    'photocell',
    'Driveway and parking pad',
    'Driveway and parking-pad dusk-to-dawn photocell check',
  ),
  fixture(
    'lindon',
    'entry_keypad_illumination',
    'covered-porch',
    'Covered porch',
    'Covered porch fixture and front-lock illumination',
  ),
  fixture(
    'lindon',
    'driveway_garage_floods',
    'front-walk',
    'Driveway and front walkway',
    'Driveway and front-walkway motion flood',
  ),
  fixture(
    'lindon',
    'outdoor_amenity_lighting',
    'fenced-yard',
    'Fenced yard patio',
    'Fenced yard patio evening lighting',
  ),
  fixture(
    'lindon',
    'outdoor_amenity_lighting',
    'barbecue',
    'Barbecue grill',
    'Barbecue grill evening task lighting',
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, LightingFixture> = new Map(LIGHTING_FIXTURES.map((row) => [row.id, row]));
const STARTER_IDS = new Set(STARTER_BY_ID.keys());

export function isLightingHouse(value: unknown): value is LightingHouseId {
  return typeof value === 'string' && (LIGHTING_HOUSES as readonly string[]).includes(value);
}

export function isLightingCategory(value: unknown): value is LightingCategory {
  return typeof value === 'string' && (LIGHTING_CATEGORIES as readonly string[]).includes(value);
}

export function isLightingWalkResult(value: unknown): value is LightingWalkResult {
  return value === 'working' || value === 'bulb_out' || value === 'replaced';
}

/** Every lighting category can be logged on every house. Wrong-house wording is refused separately. */
export function lightingCategoryAllowed(house: LightingHouseId, category: LightingCategory): boolean {
  return isLightingHouse(house) && isLightingCategory(category);
}

export function lightingCategoriesForHouse(house: LightingHouseId): LightingCategory[] {
  return LIGHTING_CATEGORIES.filter((category) => lightingCategoryAllowed(house, category));
}

export function defaultLightingCadence(category: LightingCategory): number {
  return LIGHTING_CADENCE_DAYS[category];
}

export function visibleLightingHouses(hideLindonOrOpts: boolean | LightingOptions = false): LightingHouseId[] {
  const hide = typeof hideLindonOrOpts === 'boolean' ? hideLindonOrOpts : hideLindonOrOpts?.hideLindon === true;
  if (hide) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function isLightingIso(value: string): boolean {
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

export function resolveLightingToday(todayIso?: string | null, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isLightingIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Add whole UTC days. Leap days follow the UTC calendar. */
export function addLightingDays(iso: string, days: number): string | null {
  if (!isLightingIso(iso) || !Number.isInteger(days)) return null;
  const match = ISO_DAY.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Next due date is lastCheckedIso plus cadenceDays. Unverified rows have no due date. */
export function nextDueIso(lastCheckedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastCheckedIso !== 'string') return null;
  return addLightingDays(lastCheckedIso.trim(), cadenceDays);
}

/** Nov–Feb early dusk, Mar–May spring shift, Jun–Aug late sunset, Sep–Oct autumn prep. */
export function duskSeasonCue(todayIso?: string | null, now: Date = new Date()): DuskSeason {
  const today = resolveLightingToday(todayIso, now);
  const month = Number(today.slice(5, 7));
  if (month >= 11 || month <= 2) return 'early_dusk_winter';
  if (month >= 3 && month <= 5) return 'spring_shift';
  if (month >= 6 && month <= 8) return 'late_sunset_summer';
  return 'autumn_dusk_prep';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

function readPlain(value: unknown): string {
  return typeof value === 'string' ? tidy(value) : '';
}

function stripPatterns(text: string, patterns: readonly RegExp[]): string {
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

export function lightingAmenityForbidden(house: LightingHouseId, text: string): boolean {
  if (!isLightingHouse(house) || typeof text !== 'string' || text.trim() === '') return false;
  return matchesAny(text, AMENITY[house]);
}

/** Strip phones, emails, prices, door codes, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubLightingText(raw: unknown, house?: LightingHouseId, max = LIGHTING_NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let text = stripPatterns(raw, SECRET_PATTERNS);
  if (house && isLightingHouse(house)) text = stripPatterns(text, AMENITY[house]);
  const cleaned = tidy(text);
  const limit = Number.isInteger(max) && max > 0 ? max : LIGHTING_NOTE_LIMIT;
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

function redactLindon(text: string, hideLindon: boolean): string {
  if (!hideLindon || !text) return text;
  return tidy(text.replace(/\blindon(?:'s|’s)?\b/gi, ' '));
}

function redactDocument(text: string, hideLindon: boolean): string {
  if (!hideLindon) return text;
  return text
    .split('\n')
    .map((line) => redactLindon(line, true))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

/**
 * Unverified until a working walk. Working stays working until the due-soon
 * window, then due_soon, then overdue the UTC day after nextDueIso. A bulb
 * that is out stays bulb_out and drops off the cadence until it is replaced.
 */
export function lightingTiming(
  row: { lastCheckedIso?: string | null; status?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): LightingTiming {
  const recorded = row?.status;
  const last = typeof row?.lastCheckedIso === 'string' ? row.lastCheckedIso.trim() : '';
  const dated = last !== '' && isLightingIso(last);
  if (recorded === 'bulb_out') {
    const today = resolveLightingToday(todayIso);
    const daysSince = dated ? utcDayNumber(today) - utcDayNumber(last) : null;
    return { status: 'bulb_out', daysSince, daysRemaining: null, nextDueIso: null };
  }
  const cadence = row?.cadenceDays;
  const working = recorded === 'working' || recorded === 'replaced' || recorded === 'due_soon' || recorded === 'overdue';
  if (!working || !dated || typeof cadence !== 'number' || !Number.isInteger(cadence) || cadence < 1) {
    return { status: 'unverified', daysSince: null, daysRemaining: null, nextDueIso: null };
  }
  const today = resolveLightingToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  const due = nextDueIso(last, cadence);
  if (daysSince > cadence) return { status: 'overdue', daysSince, daysRemaining, nextDueIso: due };
  if (daysRemaining <= LIGHTING_DUE_SOON_DAYS) return { status: 'due_soon', daysSince, daysRemaining, nextDueIso: due };
  return { status: 'working', daysSince, daysRemaining, nextDueIso: due };
}

export function evaluateLightingFixture(
  row: { lastCheckedIso?: string | null; status?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): LightingStatus {
  return lightingTiming(row, todayIso).status;
}

function copyStarter(row: LightingFixture): LightingFixture {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    area: row.area,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastCheckedIso: null,
    status: 'unverified',
    notes: '',
    custom: false,
  };
}

export function starterLightingState(opts?: LightingOptions): LightingState {
  const hide = opts?.hideLindon === true;
  return {
    fixtures: LIGHTING_FIXTURES.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    logs: [],
  };
}

export function exteriorLightingDeskLead(hideLindon = false): string {
  const where = hideLindon
    ? 'the Provo Canyon River House and the Utah Mountain Ranch'
    : 'the Provo Canyon River House, the Utah Mountain Ranch, and Lindon House';
  return `Owner and caretaker ledger for outdoor lighting, step-edge safety, dusk-to-dawn photocells, and motion floods at ${where}. Entry locks, pathway bulbs, and icy steps start unverified. The bulb and fixture service log starts empty.`;
}

export function lightingRefusalMessage(reason: LightingRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'house_rule') return 'That category does not apply to this house.';
  if (reason === 'amenity') return 'That wording names an amenity this house does not have.';
  if (reason === 'protected') return 'Starter fixtures stay on the desk.';
  if (reason === 'not_found') return 'That record is not on this desk.';
  return 'Check the house, the category, the date, and the lighting walk result.';
}

function readDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!isLightingIso(trimmed)) return null;
  return trimmed;
}

function recordedFrom(status: unknown, last: string | null): LightingRecordedStatus {
  if (status === 'bulb_out') return 'bulb_out';
  if (last && (status === 'working' || status === 'replaced' || status === 'due_soon' || status === 'overdue')) {
    return 'working';
  }
  return 'unverified';
}

function normalizeCadence(value: unknown, category: LightingCategory): number | 'bad' {
  if (value == null) return defaultLightingCadence(category);
  if (typeof value === 'string' && value.trim() === '') return defaultLightingCadence(category);
  const parsed = typeof value === 'number' ? value : Number(typeof value === 'string' ? value.trim() : Number.NaN);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > LIGHTING_CADENCE_MAX) return 'bad';
  return parsed;
}

function overlayFrom(
  row: unknown,
): { id: string; lastCheckedIso: string | null; status: LightingRecordedStatus; notes: string } | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  const lastCheckedIso = readDate(row.lastCheckedIso);
  return {
    id: starter.id,
    lastCheckedIso,
    status: recordedFrom(row.status, lastCheckedIso),
    notes: scrubLightingText(row.notes, starter.house, LIGHTING_NOTE_LIMIT),
  };
}

function sanitizeCustom(row: unknown): LightingFixture | null {
  if (!isRecord(row) || row.custom === false) return null;
  if (typeof row.id !== 'string' || !CUSTOM_ID.test(row.id) || STARTER_IDS.has(row.id)) return null;
  if (!isLightingHouse(row.house) || !row.id.startsWith(`custom:${row.house}:`)) return null;
  if (!isLightingCategory(row.category) || !lightingCategoryAllowed(row.house, row.category)) return null;
  const area = scrubLightingText(row.area, row.house, LIGHTING_AREA_LIMIT);
  const label = scrubLightingText(row.label, row.house, LIGHTING_LABEL_LIMIT);
  if (area.length < 2 || label.length < 3) return null;
  if (lightingAmenityForbidden(row.house, `${readPlain(row.area)}\n${readPlain(row.label)}\n${readPlain(row.notes)}`)) {
    return null;
  }
  const cadenceDays = normalizeCadence(row.cadenceDays, row.category);
  if (cadenceDays === 'bad') return null;
  const lastCheckedIso = readDate(row.lastCheckedIso);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    area,
    label,
    cadenceDays,
    lastCheckedIso,
    status: recordedFrom(row.status, lastCheckedIso),
    notes: scrubLightingText(row.notes, row.house, LIGHTING_NOTE_LIMIT),
    custom: true,
  };
}

function sanitizeLog(value: unknown, fixtures: readonly LightingFixture[]): LightingLog | null {
  if (!isRecord(value) || !isLightingHouse(value.house)) return null;
  if (typeof value.id !== 'string' || !ID_TEXT.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  if (typeof value.fixtureId !== 'string') return null;
  const current = fixtures.find((row) => row.id === value.fixtureId);
  if (!current || current.house !== value.house) return null;
  if (!isLightingWalkResult(value.result)) return null;
  const checkedIso = readDate(value.checkedIso);
  if (!checkedIso) return null;
  const walkerRaw = readPlain(value.walker);
  const notesRaw = readPlain(value.notes);
  if (lightingAmenityForbidden(current.house, `${walkerRaw}\n${notesRaw}`)) return null;
  return {
    id: value.id,
    fixtureId: current.id,
    house: current.house,
    category: current.category,
    result: value.result,
    checkedIso,
    walker: scrubLightingText(value.walker, current.house, LIGHTING_WALKER_LIMIT),
    notes: scrubLightingText(value.notes, current.house, LIGHTING_NOTE_LIMIT),
  };
}

function logSerial(id: string): number {
  const match = /(\d+)$/.exec(id);
  if (!match) return 0;
  const parsed = Number(match[1]);
  return Number.isInteger(parsed) ? parsed : 0;
}

function compareLogs(a: LightingLog, b: LightingLog): number {
  if (a.checkedIso !== b.checkedIso) return a.checkedIso < b.checkedIso ? 1 : -1;
  const serial = logSerial(b.id) - logSerial(a.id);
  if (serial !== 0) return serial;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

export function sanitizeLightingState(state: unknown): LightingState {
  const fixturesIn = isRecord(state) && Array.isArray(state.fixtures) ? state.fixtures : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastCheckedIso: string | null; status: LightingRecordedStatus; notes: string }>();
  for (const row of fixturesIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const starters = LIGHTING_FIXTURES.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return {
      ...copyStarter(starter),
      lastCheckedIso: overlay.lastCheckedIso,
      status: overlay.status,
      notes: overlay.notes,
    };
  });
  const seenCustom = new Set<string>();
  const customs: LightingFixture[] = [];
  for (const row of fixturesIn) {
    const custom = sanitizeCustom(row);
    if (!custom || seenCustom.has(custom.id)) continue;
    seenCustom.add(custom.id);
    customs.push(custom);
    if (customs.length >= LIGHTING_CUSTOM_MAX) break;
  }
  customs.sort((a, b) => a.id.localeCompare(b.id));
  const fixtures = [...starters, ...customs];
  const seenLogs = new Set<string>();
  const logs: LightingLog[] = [];
  for (const row of logsIn) {
    const entry = sanitizeLog(row, fixtures);
    if (!entry || seenLogs.has(entry.id)) continue;
    seenLogs.add(entry.id);
    logs.push(entry);
  }
  logs.sort(compareLogs);
  return { fixtures, logs: logs.slice(0, LIGHTING_LOG_MAX) };
}

function viewOf(state: LightingState, opts?: { hideLindon?: boolean }): LightingState {
  if (opts?.hideLindon !== true) return state;
  return {
    fixtures: state.fixtures.filter((row) => row.house !== 'lindon'),
    logs: state.logs.filter((row) => row.house !== 'lindon'),
  };
}

function fail(state: LightingState, reason: LightingRefusal, opts?: LightingOptions): LightingWriteResult {
  return { ok: false, reason, state: viewOf(state, opts) };
}

function isHiddenTarget(opts: LightingOptions | undefined, id?: string, house?: unknown): boolean {
  if (opts?.hideLindon !== true) return false;
  if (house === 'lindon') return true;
  return typeof id === 'string' && (id.startsWith('lindon:') || id.startsWith('custom:lindon:'));
}

function scopedHouses(query?: LightingQuery): LightingHouseId[] {
  const visible = visibleLightingHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isLightingHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(row: LightingFixture, todayIso: string): ListedLightingFixture {
  const timing = lightingTiming(row, todayIso);
  return {
    ...row,
    recordedStatus: row.status,
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    nextDueIso: timing.nextDueIso,
    houseLabel: HOUSE_LABEL[row.house],
    categoryLabel: CATEGORY_LABEL[row.category],
  };
}

function compareFixtures(a: LightingFixture, b: LightingFixture): number {
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
  if (categoryDelta !== 0) return categoryDelta;
  if (a.custom !== b.custom) return a.custom ? 1 : -1;
  return a.label.localeCompare(b.label);
}

export function listLightingFixtures(
  state: LightingState | null | undefined,
  query?: LightingQuery,
): ListedLightingFixture[] {
  const today = resolveLightingToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return viewOf(sanitizeLightingState(state), query)
    .fixtures.filter((row) => houses.has(row.house) && (!category || category === 'all' || row.category === category))
    .sort(compareFixtures)
    .map((row) => decorate(row, today));
}

export function listLightingLogs(state: LightingState | null | undefined, query?: LightingQuery): ListedLightingLog[] {
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return viewOf(sanitizeLightingState(state), query)
    .logs.filter((entry) => houses.has(entry.house) && (!category || category === 'all' || entry.category === category))
    .map((entry) => ({
      ...entry,
      houseLabel: HOUSE_LABEL[entry.house],
      categoryLabel: CATEGORY_LABEL[entry.category],
      resultLabel: RESULT_LABEL[entry.result],
    }));
}

export function listLightingAlerts(
  state: LightingState | null | undefined,
  query?: LightingQuery,
): ListedLightingFixture[] {
  const rank: Record<LightingStatus, number> = {
    overdue: 0,
    due_soon: 1,
    bulb_out: 2,
    unverified: 3,
    working: 4,
  };
  return listLightingFixtures(state, query)
    .filter((row) => row.status === 'overdue' || row.status === 'due_soon' || row.status === 'bulb_out')
    .sort((a, b) => rank[a.status] - rank[b.status] || HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house] || a.id.localeCompare(b.id));
}

export function summarizeLighting(state: LightingState | null | undefined, query?: LightingQuery): LightingSummary {
  const rows = listLightingFixtures(state, query);
  const season = duskSeasonCue(query?.todayIso);
  return {
    asOf: resolveLightingToday(query?.todayIso),
    partnerView: query?.hideLindon === true,
    season,
    seasonLabel: SEASON_LABEL[season],
    total: rows.length,
    working: rows.filter((row) => row.status === 'working').length,
    dueSoon: rows.filter((row) => row.status === 'due_soon').length,
    overdue: rows.filter((row) => row.status === 'overdue').length,
    unverified: rows.filter((row) => row.status === 'unverified').length,
    bulbOut: rows.filter((row) => row.status === 'bulb_out').length,
  };
}

function nextSerial(ids: readonly string[], prefix: string): number {
  let max = 0;
  for (const id of ids) {
    if (!id.startsWith(prefix)) continue;
    const parsed = Number(id.slice(prefix.length));
    if (Number.isInteger(parsed) && parsed > max) max = parsed;
  }
  return max + 1;
}

function nextCustomId(fixtures: readonly LightingFixture[], house: LightingHouseId): string {
  const prefix = `custom:${house}:`;
  return `${prefix}${nextSerial(fixtures.map((row) => row.id), prefix)}`;
}

function nextLogId(logs: readonly LightingLog[], house: LightingHouseId): string {
  const prefix = `${house}:log-`;
  return `${prefix}${nextSerial(logs.map((row) => row.id), prefix)}`;
}

function latestLog(logs: readonly LightingLog[], fixtureId: string): LightingLog | null {
  let best: LightingLog | null = null;
  for (const entry of logs) {
    if (entry.fixtureId !== fixtureId) continue;
    if (!best || compareLogs(entry, best) < 0) best = entry;
  }
  return best;
}

function statusFromWalk(result: LightingWalkResult): LightingRecordedStatus {
  if (result === 'bulb_out') return 'bulb_out';
  return 'working';
}

function applyLatest(
  fixtures: readonly LightingFixture[],
  logs: readonly LightingLog[],
  id: string,
  notes: string,
): LightingFixture[] {
  const latest = latestLog(logs, id);
  return fixtures.map((row) => {
    if (row.id !== id) return row;
    if (!latest) return { ...row, lastCheckedIso: null, status: 'unverified' };
    return {
      ...row,
      lastCheckedIso: latest.checkedIso,
      status: statusFromWalk(latest.result),
      notes: notes || latest.notes || row.notes,
    };
  });
}

export function recordLightingWalk(
  state: LightingState | null | undefined,
  draft: LightingWalkDraft,
  opts?: LightingOptions,
): LightingWriteResult {
  const clean = sanitizeLightingState(state);
  const fixtureId = typeof draft?.fixtureId === 'string' ? draft.fixtureId : '';
  if (isHiddenTarget(opts, fixtureId)) return fail(clean, 'hidden', opts);
  const current = clean.fixtures.find((row) => row.id === fixtureId);
  if (!current) return fail(clean, 'not_found', opts);
  if (isHiddenTarget(opts, current.id, current.house)) return fail(clean, 'hidden', opts);
  if (!isLightingWalkResult(draft.result)) return fail(clean, 'invalid', opts);
  if (clean.logs.length >= LIGHTING_LOG_MAX) return fail(clean, 'invalid', opts);
  let checkedIso: string;
  if (draft.checkedIso == null || (typeof draft.checkedIso === 'string' && draft.checkedIso.trim() === '')) {
    checkedIso = resolveLightingToday(opts?.todayIso);
  } else if (typeof draft.checkedIso !== 'string' || !isLightingIso(draft.checkedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    checkedIso = draft.checkedIso.trim();
  }
  const walkerRaw = readPlain(draft.walker);
  const notesRaw = readPlain(draft.notes);
  if (walkerRaw.length > LIGHTING_WALKER_LIMIT || notesRaw.length > LIGHTING_NOTE_LIMIT) return fail(clean, 'invalid', opts);
  if (lightingAmenityForbidden(current.house, `${walkerRaw}\n${notesRaw}`)) return fail(clean, 'amenity', opts);
  const walker = scrubLightingText(walkerRaw, current.house, LIGHTING_WALKER_LIMIT);
  const notes = scrubLightingText(notesRaw, current.house, LIGHTING_NOTE_LIMIT);
  const entry: LightingLog = {
    id: nextLogId(clean.logs, current.house),
    fixtureId: current.id,
    house: current.house,
    category: current.category,
    result: draft.result,
    checkedIso,
    walker,
    notes,
  };
  const logs = [...clean.logs, entry].sort(compareLogs);
  const fixtures = applyLatest(clean.fixtures, logs, current.id, notes);
  return { ok: true, id: entry.id, state: viewOf({ fixtures, logs }, opts) };
}

export function addLightingFixture(
  state: LightingState | null | undefined,
  draft: LightingFixtureDraft | null | undefined,
  opts?: LightingOptions,
): LightingWriteResult {
  const clean = sanitizeLightingState(state);
  const house = draft && typeof draft.house === 'string' ? draft.house : undefined;
  if (isHiddenTarget(opts, undefined, house)) return fail(clean, 'hidden', opts);
  if (!draft || !isLightingHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (!isLightingCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!lightingCategoryAllowed(draft.house, draft.category)) return fail(clean, 'house_rule', opts);
  if (clean.fixtures.filter((row) => row.custom).length >= LIGHTING_CUSTOM_MAX) return fail(clean, 'invalid', opts);
  const areaRaw = readPlain(draft.area);
  const labelRaw = readPlain(draft.label);
  const notesRaw = readPlain(draft.notes);
  if (areaRaw.length < 2 || labelRaw.length < 3) return fail(clean, 'invalid', opts);
  if (areaRaw.length > LIGHTING_AREA_LIMIT || labelRaw.length > LIGHTING_LABEL_LIMIT || notesRaw.length > LIGHTING_NOTE_LIMIT) {
    return fail(clean, 'invalid', opts);
  }
  if (lightingAmenityForbidden(draft.house, `${areaRaw}\n${labelRaw}\n${notesRaw}`)) return fail(clean, 'amenity', opts);
  const cadenceDays = normalizeCadence(draft.cadenceDays, draft.category);
  if (cadenceDays === 'bad') return fail(clean, 'invalid', opts);
  const area = scrubLightingText(areaRaw, draft.house, LIGHTING_AREA_LIMIT);
  const label = scrubLightingText(labelRaw, draft.house, LIGHTING_LABEL_LIMIT);
  const notes = scrubLightingText(notesRaw, draft.house, LIGHTING_NOTE_LIMIT);
  if (area.length < 2 || label.length < 3) return fail(clean, 'invalid', opts);
  const id = nextCustomId(clean.fixtures, draft.house);
  const item: LightingFixture = {
    id,
    house: draft.house,
    category: draft.category,
    area,
    label,
    cadenceDays,
    lastCheckedIso: null,
    status: 'unverified',
    notes,
    custom: true,
  };
  return {
    ok: true,
    id,
    state: viewOf({ fixtures: [...clean.fixtures, item], logs: clean.logs }, opts),
  };
}

export function deleteLightingFixture(
  state: LightingState | null | undefined,
  id: string,
  opts?: LightingOptions,
): LightingWriteResult {
  const clean = sanitizeLightingState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (isHiddenTarget(opts, id)) return fail(clean, 'hidden', opts);
  const current = clean.fixtures.find((row) => row.id === id);
  if (!current) return fail(clean, 'not_found', opts);
  if (isHiddenTarget(opts, current.id, current.house)) return fail(clean, 'hidden', opts);
  if (!current.custom || STARTER_IDS.has(current.id)) return fail(clean, 'protected', opts);
  const next = {
    fixtures: clean.fixtures.filter((row) => row.id !== id),
    logs: clean.logs.filter((entry) => entry.fixtureId !== id),
  };
  return { ok: true, id, state: viewOf(next, opts) };
}

export function deleteLightingLog(
  state: LightingState | null | undefined,
  id: string,
  opts?: LightingOptions,
): LightingWriteResult {
  const clean = sanitizeLightingState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (isHiddenTarget(opts, id)) return fail(clean, 'hidden', opts);
  const current = clean.logs.find((entry) => entry.id === id);
  if (!current) return fail(clean, 'not_found', opts);
  if (isHiddenTarget(opts, current.id, current.house)) return fail(clean, 'hidden', opts);
  const logs = clean.logs.filter((entry) => entry.id !== id);
  const fixtures = applyLatest(clean.fixtures, logs, current.fixtureId, '');
  return { ok: true, id, state: viewOf({ fixtures, logs }, opts) };
}

export function resetVisibleLighting(state: LightingState | null | undefined, opts?: LightingOptions): LightingState {
  const houses = new Set(visibleLightingHouses(opts?.hideLindon === true));
  const clean = sanitizeLightingState(state);
  const fixtures = clean.fixtures.flatMap((row) => {
    if (!houses.has(row.house)) return [row];
    if (row.custom) return [];
    const starter = STARTER_BY_ID.get(row.id);
    return [starter ? copyStarter(starter) : row];
  });
  const logs = clean.logs.filter((entry) => !houses.has(entry.house));
  return viewOf({ fixtures, logs }, opts);
}

function joinHouseNames(houses: readonly LightingHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

/** Plain-text exterior lighting and night-arrival brief. Honors hideLindon. */
export function formatLightingBrief(state: LightingState | null | undefined, query?: LightingQuery): string {
  const summary = summarizeLighting(state, query);
  const fixtures = listLightingFixtures(state, query);
  const logs = listLightingLogs(state, query);
  const alerts = listLightingAlerts(state, query);
  const houses = scopedHouses(query);
  const hide = query?.hideLindon === true;
  const lines = [
    LIGHTING_BRIEF_TITLE,
    DARK_SKY_NOTICE,
    `As of ${summary.asOf}`,
    `Daylight cue: ${summary.seasonLabel} (${summary.season})`,
    `Houses: ${joinHouseNames(houses)}`,
  ];
  if (query?.category && query.category !== 'all' && isLightingCategory(query.category)) {
    lines.push(`Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
  lines.push(
    '',
    `Fixtures: ${summary.total}`,
    `Working: ${summary.working}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Unverified: ${summary.unverified}`,
    `Bulb out: ${summary.bulbOut}`,
    '',
    'Open night-arrival alerts',
  );
  if (alerts.length === 0) {
    lines.push('No overdue, due-soon, or bulb-out fixtures.');
  } else {
    for (const alert of alerts) {
      lines.push(`  ${alert.houseLabel} · ${alert.categoryLabel} · ${alert.statusLabel}`);
      lines.push(`    ${alert.area} · ${alert.label}`);
      lines.push(`    Last checked: ${alert.lastCheckedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${alert.nextDueIso ?? 'not scheduled'}`);
    }
  }
  lines.push('');
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    lines.push(`  ${HOUSE_CONTEXT[house]}`);
    const rows = fixtures.filter((row) => row.house === house);
    if (rows.length === 0) {
      lines.push('  No fixtures for this filter.');
      lines.push('');
      continue;
    }
    for (const row of rows) {
      lines.push(`  ${row.categoryLabel} · ${row.area}`);
      lines.push(`    ${row.label}`);
      lines.push(`    Status: ${row.statusLabel}`);
      lines.push(`    Cadence: ${row.cadenceDays} days`);
      lines.push(`    Last checked: ${row.lastCheckedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${row.nextDueIso ?? 'not scheduled'}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Bulb and fixture service log');
  if (logs.length === 0) {
    lines.push('Bulb and fixture service log is empty.');
  } else {
    for (const entry of logs) {
      lines.push(`  ${entry.houseLabel} · ${entry.resultLabel} · ${entry.categoryLabel} · ${entry.checkedIso}`);
      lines.push(`    ${entry.fixtureId}`);
      if (entry.walker) lines.push(`    Walker: ${entry.walker}`);
      if (entry.notes) lines.push(`    Note: ${entry.notes}`);
    }
  }
  lines.push('');
  lines.push(
    'Fixtures stay unverified until an owner records a lighting walk. This brief does not invent bulb brands, electrician phone numbers, or prices.',
  );
  lines.push('Leave door codes, lockbox PINs, Wi-Fi passwords, and prices off this sheet.');
  return redactDocument(lines.join('\n'), hide);
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeLightingCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function csvLine(cells: readonly string[]): string {
  return cells.map((cell) => escapeLightingCsvCell(cell)).join(',');
}

export function exportLightingCsv(state: LightingState | null | undefined, query?: LightingQuery): string {
  const season = duskSeasonCue(query?.todayIso);
  const header = [
    'record',
    'id',
    'house',
    'house_label',
    'category',
    'category_label',
    'area',
    'label',
    'cadence_days',
    'recorded_status',
    'status',
    'days_since',
    'days_remaining',
    'last_checked',
    'next_due',
    'result',
    'walker',
    'notes',
    'custom',
    'season',
  ];
  const lines = [header.join(',')];
  lines.push(
    csvLine([
      'notice',
      '',
      '',
      '',
      '',
      '',
      '',
      DARK_SKY_NOTICE,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      SEASON_LABEL[season],
      '',
      season,
    ]),
  );
  for (const row of listLightingFixtures(state, query)) {
    lines.push(
      csvLine([
        'fixture',
        row.id,
        row.house,
        row.houseLabel,
        row.category,
        row.categoryLabel,
        row.area,
        row.label,
        String(row.cadenceDays),
        row.recordedStatus,
        row.status,
        row.daysSince == null ? '' : String(row.daysSince),
        row.daysRemaining == null ? '' : String(row.daysRemaining),
        row.lastCheckedIso ?? '',
        row.nextDueIso ?? '',
        '',
        '',
        row.notes,
        row.custom ? 'yes' : 'no',
        season,
      ]),
    );
  }
  for (const entry of listLightingLogs(state, query)) {
    lines.push(
      csvLine([
        'log',
        entry.id,
        entry.house,
        entry.houseLabel,
        entry.category,
        entry.categoryLabel,
        '',
        entry.fixtureId,
        '',
        '',
        'logged',
        '',
        '',
        entry.checkedIso,
        '',
        entry.result,
        entry.walker,
        entry.notes,
        '',
        season,
      ]),
    );
  }
  return redactDocument(`${lines.join('\n')}\n`, query?.hideLindon === true);
}

export function exportLightingJson(state: LightingState | null | undefined, query?: LightingQuery): string {
  const summary = summarizeLighting(state, query);
  const hide = query?.hideLindon === true;
  const fixtures = listLightingFixtures(state, query).map((row) => ({
    record: 'fixture',
    id: row.id,
    house: row.house,
    houseLabel: redactLindon(row.houseLabel, hide),
    category: row.category,
    categoryLabel: row.categoryLabel,
    area: redactLindon(row.area, hide),
    label: redactLindon(row.label, hide),
    cadenceDays: row.cadenceDays,
    recordedStatus: row.recordedStatus,
    status: row.status,
    statusLabel: row.statusLabel,
    daysSince: row.daysSince,
    daysRemaining: row.daysRemaining,
    lastCheckedIso: row.lastCheckedIso,
    nextDueIso: row.nextDueIso,
    notes: redactLindon(row.notes, hide),
    custom: row.custom,
  }));
  const logs = listLightingLogs(state, query).map((entry) => ({
    record: 'log',
    id: entry.id,
    fixtureId: entry.fixtureId,
    house: entry.house,
    houseLabel: redactLindon(entry.houseLabel, hide),
    category: entry.category,
    categoryLabel: entry.categoryLabel,
    result: entry.result,
    resultLabel: entry.resultLabel,
    checkedIso: entry.checkedIso,
    walker: redactLindon(entry.walker, hide),
    notes: redactLindon(entry.notes, hide),
  }));
  return `${JSON.stringify(
    {
      version: LIGHTING_VERSION,
      storageKey: LIGHTING_STORAGE_KEY,
      title: LIGHTING_BRIEF_TITLE,
      darkSkyNotice: DARK_SKY_NOTICE,
      asOf: summary.asOf,
      season: summary.season,
      seasonLabel: summary.seasonLabel,
      partnerView: summary.partnerView,
      summary,
      fixtures,
      logs,
    },
    null,
    2,
  )}\n`;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: LightingStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(LIGHTING_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { fixtures: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== LIGHTING_VERSION) return null;
    if (!Array.isArray(parsed.fixtures) || !Array.isArray(parsed.logs)) return null;
    return { fixtures: parsed.fixtures, logs: parsed.logs };
  } catch {
    return null;
  }
}

function isLindonRaw(row: unknown): row is Record<string, unknown> {
  if (!isRecord(row)) return false;
  if (row.house === 'lindon') return true;
  return typeof row.id === 'string' && (row.id.startsWith('lindon:') || row.id.startsWith('custom:lindon:'));
}

function rawLindonRows(rows: readonly unknown[]): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isLindonRaw(row)) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadLightingDesk(store: LightingStore, opts?: LightingOptions): LightingState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterLightingState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterLightingState(opts);
  return viewOf(sanitizeLightingState({ fixtures: stored.fixtures, logs: stored.logs }), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * fixture and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveLightingDesk(store: LightingStore, state: LightingState | null | undefined, opts?: LightingOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeLightingState(state);
  if (!hide) {
    try {
      store.setItem(
        LIGHTING_STORAGE_KEY,
        JSON.stringify({ version: LIGHTING_VERSION, fixtures: clean.fixtures, logs: clean.logs }),
      );
    } catch {
      /* This visit still shows the desk when storage is blocked. */
    }
    return;
  }
  const read = readRaw(store);
  if (!read.ok) return;
  let keptFixtures: Record<string, unknown>[] = [];
  let keptLogs: Record<string, unknown>[] = [];
  if (read.raw != null && read.raw.trim() !== '') {
    const stored = parseStored(read.raw);
    if (!stored) return;
    keptFixtures = rawLindonRows(stored.fixtures);
    keptLogs = rawLindonRows(stored.logs);
  }
  const visible = viewOf(clean, { hideLindon: true });
  const fixtureIds = new Set(keptFixtures.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const fixtures = [...visible.fixtures.filter((row) => !fixtureIds.has(row.id)), ...keptFixtures];
  const logs = [...visible.logs.filter((row) => !logIds.has(row.id)), ...keptLogs];
  try {
    store.setItem(LIGHTING_STORAGE_KEY, JSON.stringify({ version: LIGHTING_VERSION, fixtures, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: LightingHouseId): string {
  return [
    HOUSE_CONTEXT[house],
    ...LIGHTING_FIXTURES.filter((row) => row.house === house).map((row) => `${row.area}\n${row.label}`),
  ].join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  const counts: Record<LightingHouseId, number> = { river: 0, ranch: 0, lindon: 0 };
  for (const row of LIGHTING_FIXTURES) {
    if (seen.has(row.id)) throw new Error(`lighting duplicate ${row.id}`);
    seen.add(row.id);
    counts[row.house] += 1;
    if (!row.id.startsWith(`${row.house}:${row.category}:`)) throw new Error(`lighting id ${row.id}`);
    if (!lightingCategoryAllowed(row.house, row.category)) throw new Error(`lighting category ${row.id}`);
    if (row.lastCheckedIso !== null || row.notes !== '' || row.status !== 'unverified' || row.custom) {
      throw new Error(`lighting blank ${row.id}`);
    }
    if (row.cadenceDays !== LIGHTING_CADENCE_DAYS[row.category]) throw new Error(`lighting cadence ${row.id}`);
    if (row.cadenceDays <= LIGHTING_DUE_SOON_DAYS) throw new Error(`lighting cadence window ${row.id}`);
    const text = `${row.area} ${row.label}`;
    if (scrubLightingText(row.label, row.house, LIGHTING_LABEL_LIMIT) !== row.label) throw new Error(`lighting scrub ${row.id}`);
    if (scrubLightingText(row.area, row.house, LIGHTING_AREA_LIMIT) !== row.area) throw new Error(`lighting area scrub ${row.id}`);
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(text)) throw new Error(`lighting secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(text)) throw new Error(`lighting date ${row.id}`);
    if (row.label.length > LIGHTING_LABEL_LIMIT || row.area.length > LIGHTING_AREA_LIMIT) throw new Error(`lighting length ${row.id}`);
  }
  if (counts.river !== 7 || counts.ranch !== 6 || counts.lindon !== 4) throw new Error('lighting house counts');
  if (LIGHTING_FIXTURES.length !== 17) throw new Error('lighting catalog count');
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Provo Canyon/.test(river) || !/Main Lodge/.test(river) || !/Recreation Wing/.test(river) || !/Rec Wing/.test(river)) {
    throw new Error('river wings');
  }
  if (!/heated game garage/i.test(river) || !/apron flood/i.test(river) || !/canyon driveway path lights/i.test(river)) {
    throw new Error('river floods');
  }
  if (!/hot tub/i.test(river) || !/barrel sauna/i.test(river) || !/step-edge/i.test(river)) throw new Error('river soak');
  if (!/shielded downward/i.test(river) || !/dark-sky/i.test(river) || !/photocell/i.test(river)) throw new Error('river sky');
  if (/fenced yard|pool table|pool-table|arcade|casita|pergola|covered porch|barbecue/i.test(river)) {
    throw new Error('river amenity leak');
  }
  if (!/foothill/i.test(ranch) || !/detached casita/i.test(ranch) || !/pergola hot tub/i.test(ranch)) {
    throw new Error('ranch place');
  }
  if (!/parking-pad/i.test(ranch) || !/motion/i.test(ranch) || !/photocell/i.test(ranch)) throw new Error('ranch drive');
  if (!/string lighting/i.test(ranch) || !/fenced yard/i.test(ranch) || !/patio step lighting/i.test(ranch)) {
    throw new Error('ranch path');
  }
  if (/barrel sauna|\bsauna\b|septic|ev charger|covered porch|\blindon\b|\briver\b|heated game garage|main lodge/i.test(ranch)) {
    throw new Error('ranch amenity leak');
  }
  if (!/covered porch/i.test(lindon) || !/front-lock/i.test(lindon) || !/front-walkway/i.test(lindon)) {
    throw new Error('lindon porch');
  }
  if (!/motion flood/i.test(lindon) || !/fenced yard/i.test(lindon) || !/barbecue grill/i.test(lindon)) {
    throw new Error('lindon yard');
  }
  if (/hot tub|hot-tub|\bsauna\b|game room|septic|ev charger|pergola|casita|main lodge|heated game garage|\briver\b/i.test(lindon)) {
    throw new Error('lindon amenity leak');
  }
  if (!new RegExp(`up to ${SLEEPS.river} guests`).test(river)) throw new Error('river capacity');
  if (!new RegExp(`up to ${SLEEPS.ranch} guests`).test(ranch)) throw new Error('ranch capacity');
  if (!new RegExp(`up to ${SLEEPS.lindon} guests`).test(lindon)) throw new Error('lindon capacity');
  if (scrubLightingText(HOUSE_CONTEXT.river, 'river', 500) !== HOUSE_CONTEXT.river) throw new Error('river context');
  if (scrubLightingText(HOUSE_CONTEXT.ranch, 'ranch', 500) !== HOUSE_CONTEXT.ranch) throw new Error('ranch context');
  if (scrubLightingText(HOUSE_CONTEXT.lindon, 'lindon', 500) !== HOUSE_CONTEXT.lindon) throw new Error('lindon context');
  if (starterLightingState().logs.length !== 0) throw new Error('lighting log not empty');
  if (/lindon/i.test(DARK_SKY_NOTICE) || /lindon/i.test(exteriorLightingDeskLead(true))) throw new Error('partner copy');
  if (!/Lindon House/.test(exteriorLightingDeskLead(false))) throw new Error('owner lead');
  const sample = { hideLindon: true, todayIso: '2026-07-15' };
  if (/lindon/i.test(formatLightingBrief(starterLightingState(), sample))) throw new Error('partner brief');
  if (/lindon/i.test(exportLightingCsv(starterLightingState(), sample))) throw new Error('partner csv');
  if (/lindon/i.test(exportLightingJson(starterLightingState(), sample))) throw new Error('partner json');
  if (!/lindon/i.test(exportLightingCsv(starterLightingState(), { todayIso: '2026-07-15' }))) throw new Error('owner csv');
  if (duskSeasonCue('2026-07-15') !== 'late_sunset_summer') throw new Error('july dusk');
  if (duskSeasonCue('2026-11-01') !== 'early_dusk_winter') throw new Error('november dusk');
  if (duskSeasonCue('2026-03-01') !== 'spring_shift') throw new Error('march dusk');
  if (duskSeasonCue('2026-09-01') !== 'autumn_dusk_prep') throw new Error('september dusk');
}

assertCatalog();
