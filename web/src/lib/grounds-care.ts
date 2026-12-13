/**
 * Owner yard, irrigation, snow-melt, and grounds care for the three houses.
 *
 * River keeps the Main Lodge and Recreation Wing walkways, the heated game
 * garage apron, the hot tub and barrel sauna deck, canyon culverts, and
 * exterior ice-melt buckets. It has no fenced yard and no sprinkler blowout.
 * Ranch keeps the fenced yard, irrigation, the pergola hot tub, the detached
 * casita path, and the foothill driveway. It has no barrel sauna, septic,
 * EV charger, or river frontage. Lindon keeps the fenced yard, irrigation,
 * the covered porch, the barbecue grill, and the sidewalk. It has no hot tub,
 * barrel sauna, septic, EV charger, or game room.
 *
 * Starter checkpoints ship with a blank completion date. The service log ships
 * empty. A partner session passes `hideLindon` and cannot see or change Lindon
 * rows. Saves under that flag put the previous Lindon tasks and logs back
 * unchanged under `uml-grounds-care-v1`.
 */

export const GROUNDS_STORAGE_KEY = 'uml-grounds-care-v1';
export const GROUNDS_VERSION = 1;
export const GROUNDS_DUE_SOON_DAYS = 7;
export const LABEL_LIMIT = 160;
export const NOTE_LIMIT = 400;

export const GROUNDS_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type GroundsHouseId = (typeof GROUNDS_HOUSES)[number];

export const GROUNDS_SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type GroundsSeason = (typeof GROUNDS_SEASONS)[number];

export const GROUNDS_DUE_STATES = ['unlogged', 'current', 'due_soon', 'overdue'] as const;
export type GroundsDueState = (typeof GROUNDS_DUE_STATES)[number];

export const HOUSE_LABEL: Record<GroundsHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<GroundsHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const SEASON_LABEL: Record<GroundsSeason, string> = {
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
};

export const STATUS_LABEL: Record<GroundsDueState, string> = {
  unlogged: 'Unlogged',
  current: 'Current',
  due_soon: 'Due soon',
  overdue: 'Overdue',
};

export type GroundsTask = {
  id: string;
  house: GroundsHouseId;
  season: GroundsSeason;
  zone: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real completion. */
  lastCompletedIso: string | null;
  notes: string;
};

export type GroundsLog = {
  id: string;
  house: GroundsHouseId;
  season: GroundsSeason;
  label: string;
  completedIso: string | null;
  notes: string;
};

export type GroundsState = {
  tasks: GroundsTask[];
  logs: GroundsLog[];
};

export type GroundsOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type GroundsQuery = GroundsOptions & {
  house?: GroundsHouseId | 'all';
  season?: GroundsSeason | 'all';
};

export type GroundsLogDraft = {
  house: string;
  season: string;
  label: string;
  completedIso?: string | null;
  notes?: string | null;
};

export type GroundsTaskPatch = {
  lastCompletedIso?: string | null;
  notes?: string | null;
};

export type GroundsRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity';

export type GroundsWriteResult =
  | { ok: true; state: GroundsState; task: GroundsTask | null; log: GroundsLog | null }
  | { ok: false; reason: GroundsRefusal; state: GroundsState };

export type GroundsTiming = {
  status: GroundsDueState;
  daysSince: number | null;
  daysRemaining: number | null;
};

export type ListedGroundsTask = GroundsTask & {
  status: GroundsDueState;
  statusLabel: string;
  daysSince: number | null;
  daysRemaining: number | null;
  houseLabel: string;
  seasonLabel: string;
};

export type ListedGroundsLog = GroundsLog & {
  houseLabel: string;
  seasonLabel: string;
};

export type GroundsSummary = {
  asOf: string;
  season: GroundsSeason;
  partnerView: boolean;
  total: number;
  current: number;
  dueSoon: number;
  overdue: number;
  unlogged: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type GroundsStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<GroundsHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const TASK_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b\d{10,11}\b/g,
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
  /\blawn\s+sprinklers?\b/gi,
  /\bsprinklers?\b/gi,
  /\bblow[\s-]*outs?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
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
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
];

const AMENITY: Record<GroundsHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function checkpoint(
  id: string,
  house: GroundsHouseId,
  season: GroundsSeason,
  zone: string,
  cadenceDays: number,
  label: string,
): GroundsTask {
  return Object.freeze({
    id,
    house,
    season,
    zone,
    label,
    cadenceDays,
    lastCompletedIso: null,
    notes: '',
  });
}

export const GROUNDS_TASKS: readonly GroundsTask[] = Object.freeze([
  checkpoint(
    'river:spring:walkways-culverts',
    'river',
    'spring',
    'Walkways and culverts',
    90,
    'Sweep winter grit from Main Lodge and Recreation Wing walkways and inspect canyon drainage culverts',
  ),
  checkpoint(
    'river:spring:spa-deck',
    'river',
    'spring',
    'Spa deck',
    90,
    'Clear leaves and leftover ice from the hot tub and barrel sauna deck',
  ),
  checkpoint(
    'river:summer:walkways-culverts',
    'river',
    'summer',
    'Walkways and culverts',
    21,
    'Sweep Main Lodge and Recreation Wing walkways and confirm canyon drainage culverts are open',
  ),
  checkpoint(
    'river:summer:spa-deck',
    'river',
    'summer',
    'Spa deck',
    21,
    'Clear leaves from the hot tub and barrel sauna deck',
  ),
  checkpoint(
    'river:autumn:spa-culverts',
    'river',
    'autumn',
    'Spa deck and culverts',
    90,
    'Clear the hot tub and barrel sauna deck and canyon drainage culverts before freeze',
  ),
  checkpoint(
    'river:autumn:apron-buckets',
    'river',
    'autumn',
    'Garage apron',
    90,
    'Sweep the heated game garage apron and parking pad and stage exterior ice-melt buckets',
  ),
  checkpoint(
    'river:winter:walkways-apron',
    'river',
    'winter',
    'Walkways and apron',
    14,
    'Clear snow from Main Lodge and Recreation Wing walkways and ice-melt the heated game garage apron and parking pad',
  ),
  checkpoint(
    'river:winter:spa-buckets',
    'river',
    'winter',
    'Spa deck and ice-melt',
    14,
    'Clear snow from the hot tub and barrel sauna deck and check exterior ice-melt buckets',
  ),
  checkpoint(
    'ranch:spring:irrigation-lawn',
    'ranch',
    'spring',
    'Fenced yard',
    90,
    'Irrigation startup, first mow, and gate latch check on the fenced yard',
  ),
  checkpoint(
    'ranch:spring:patio-path',
    'ranch',
    'spring',
    'Pergola and casita',
    90,
    'Sweep the timber pergola and hot tub patio and the detached casita path',
  ),
  checkpoint(
    'ranch:summer:lawn-gate',
    'ranch',
    'summer',
    'Fenced yard',
    21,
    'Fenced yard lawn mowing and gate latch check',
  ),
  checkpoint(
    'ranch:summer:patio-path',
    'ranch',
    'summer',
    'Pergola and casita',
    21,
    'Sweep the timber pergola and hot tub patio and the detached casita path',
  ),
  checkpoint(
    'ranch:autumn:blowout-lawn',
    'ranch',
    'autumn',
    'Irrigation',
    90,
    'Fall sprinkler blowout and final fenced yard mow with gate latch check',
  ),
  checkpoint(
    'ranch:autumn:driveway-patio',
    'ranch',
    'autumn',
    'Driveway and pergola',
    90,
    'Stage foothill driveway ice-melt and sweep the timber pergola and hot tub patio',
  ),
  checkpoint(
    'ranch:winter:driveway-path',
    'ranch',
    'winter',
    'Driveway and casita',
    14,
    'Ice-melt and clear snow on the foothill driveway and the detached casita path',
  ),
  checkpoint(
    'ranch:winter:patio-gate',
    'ranch',
    'winter',
    'Pergola and gate',
    14,
    'Sweep snow from the timber pergola and hot tub patio and check the gate latch',
  ),
  checkpoint(
    'lindon:spring:irrigation-lawn',
    'lindon',
    'spring',
    'Fenced yard',
    90,
    'Irrigation startup and fenced yard lawn and gate check',
  ),
  checkpoint(
    'lindon:spring:porch-grill',
    'lindon',
    'spring',
    'Porch and grill',
    90,
    'Sweep the covered porch and barbecue grill patio',
  ),
  checkpoint(
    'lindon:summer:lawn-gate',
    'lindon',
    'summer',
    'Fenced yard',
    21,
    'Fenced yard lawn mowing and gate check',
  ),
  checkpoint(
    'lindon:summer:porch-grill',
    'lindon',
    'summer',
    'Porch and grill',
    21,
    'Sweep the covered porch and barbecue grill patio',
  ),
  checkpoint(
    'lindon:autumn:blowout-lawn',
    'lindon',
    'autumn',
    'Irrigation',
    90,
    'Fall sprinkler blowout and final fenced yard mow with gate check',
  ),
  checkpoint(
    'lindon:autumn:sidewalk-porch',
    'lindon',
    'autumn',
    'Sidewalk and porch',
    90,
    'Stage sidewalk ice-melt and sweep the covered porch and barbecue grill patio',
  ),
  checkpoint(
    'lindon:winter:sidewalk',
    'lindon',
    'winter',
    'Sidewalk',
    14,
    'Clear sidewalk snow and stage ice-melt',
  ),
  checkpoint(
    'lindon:winter:porch-gate',
    'lindon',
    'winter',
    'Porch and gate',
    14,
    'Sweep snow from the covered porch and barbecue grill patio and check the gate',
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, GroundsTask> = new Map(GROUNDS_TASKS.map((task) => [task.id, task]));

function isHouse(value: unknown): value is GroundsHouseId {
  return typeof value === 'string' && (GROUNDS_HOUSES as readonly string[]).includes(value);
}

function isSeason(value: unknown): value is GroundsSeason {
  return typeof value === 'string' && (GROUNDS_SEASONS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isGroundsIso(value: string): boolean {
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

export function resolveGroundsToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isGroundsIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Dec–Feb winter, Mar–May spring, Jun–Aug summer, Sep–Nov autumn. Invalid dates use UTC today. */
export function isoToGroundsSeason(todayIso?: string): GroundsSeason {
  const month = Number(resolveGroundsToday(todayIso).slice(5, 7));
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}

function hideFrom(opts?: { hideLindon?: boolean } | boolean): boolean {
  if (typeof opts === 'boolean') return opts;
  return opts?.hideLindon === true;
}

export function visibleGroundsHouses(hideLindonOrOpts: boolean | GroundsOptions = false): GroundsHouseId[] {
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

function matchesAny(text: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => new RegExp(pattern.source, pattern.flags.replace('g', '')).test(text));
}

type ScrubOpts = { house?: GroundsHouseId; max?: number };

function readScrubOpts(houseOrOpts?: GroundsHouseId | ScrubOpts): ScrubOpts {
  if (typeof houseOrOpts === 'string' && isHouse(houseOrOpts)) return { house: houseOrOpts };
  if (houseOrOpts && typeof houseOrOpts === 'object') return houseOrOpts;
  return {};
}

/** Strip phones, emails, dollar amounts, door codes, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubGroundsText(raw: unknown, houseOrOpts?: GroundsHouseId | ScrubOpts): string {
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

function usableLabel(label: string): boolean {
  return label.length >= 3 && /[A-Za-z0-9]/.test(label);
}

export function groundsTiming(
  task: { lastCompletedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): GroundsTiming {
  const last = typeof task?.lastCompletedIso === 'string' ? task.lastCompletedIso.trim() : '';
  const cadence = task?.cadenceDays;
  if (!last || !isGroundsIso(last) || typeof cadence !== 'number' || !Number.isInteger(cadence) || cadence < 1) {
    return { status: 'unlogged', daysSince: null, daysRemaining: null };
  }
  const today = resolveGroundsToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  if (daysSince > cadence) return { status: 'overdue', daysSince, daysRemaining };
  if (daysRemaining <= GROUNDS_DUE_SOON_DAYS) return { status: 'due_soon', daysSince, daysRemaining };
  return { status: 'current', daysSince, daysRemaining };
}

/** Unlogged with no date, current inside the cadence, due soon within 7 days of expiry, overdue past the cadence. */
export function evaluateGroundsTask(
  task: { lastCompletedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): GroundsDueState {
  return groundsTiming(task, todayIso).status;
}

function copyStarter(task: GroundsTask): GroundsTask {
  return {
    id: task.id,
    house: task.house,
    season: task.season,
    zone: task.zone,
    label: task.label,
    cadenceDays: task.cadenceDays,
    lastCompletedIso: null,
    notes: '',
  };
}

export function starterGroundsState(opts?: GroundsOptions): GroundsState {
  const hide = opts?.hideLindon === true;
  return {
    tasks: GROUNDS_TASKS.filter((task) => !(hide && task.house === 'lindon')).map((task) => copyStarter(task)),
    logs: [],
  };
}

export function groundsDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Owner yard, snow-melt, and grounds care for the Provo Canyon River House and Utah Mountain Ranch. Checkpoints start unlogged. Record a completion date when the work is done.';
  }
  return 'Owner yard, snow-melt, and grounds care for the Provo Canyon River House, Utah Mountain Ranch, and the Lindon House. Checkpoints start unlogged. Record a completion date when the work is done.';
}

export function groundsRefusalMessage(reason: GroundsRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'amenity') return 'That note does not belong on this house.';
  if (reason === 'not_found') return 'That checkpoint is not on this desk.';
  return 'Check the house, the season, and the note.';
}

function readDate(value: unknown): string | null | 'bad' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isGroundsIso(trimmed)) return 'bad';
  return trimmed;
}

function overlayFrom(row: unknown): { id: string; lastCompletedIso: string | null; notes: string } | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  const lastCompletedIso = readDate(row.lastCompletedIso);
  if (lastCompletedIso === 'bad') return { id: starter.id, lastCompletedIso: null, notes: scrubGroundsText(row.notes, { house: starter.house, max: NOTE_LIMIT }) };
  return {
    id: starter.id,
    lastCompletedIso,
    notes: scrubGroundsText(row.notes, { house: starter.house, max: NOTE_LIMIT }),
  };
}

function sanitizeLog(value: unknown): GroundsLog | null {
  if (!isRecord(value) || !isHouse(value.house) || !isSeason(value.season)) return null;
  if (typeof value.id !== 'string' || !TASK_ID.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  const originalLabel = typeof value.label === 'string' ? value.label : '';
  const label = scrubGroundsText(originalLabel, { house: value.house, max: LABEL_LIMIT });
  if (!usableLabel(label)) return null;
  const completed = readDate(value.completedIso);
  return {
    id: value.id,
    house: value.house,
    season: value.season,
    label,
    completedIso: completed === 'bad' ? null : completed,
    notes: scrubGroundsText(value.notes, { house: value.house, max: NOTE_LIMIT }),
  };
}

function compareLogs(a: GroundsLog, b: GroundsLog): number {
  const aIso = a.completedIso ?? '';
  const bIso = b.completedIso ?? '';
  if (aIso !== bIso) return aIso < bIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

export function sanitizeGroundsState(state: unknown): GroundsState {
  const tasksIn = isRecord(state) && Array.isArray(state.tasks) ? state.tasks : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastCompletedIso: string | null; notes: string }>();
  for (const row of tasksIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const tasks = GROUNDS_TASKS.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return { ...copyStarter(starter), lastCompletedIso: overlay.lastCompletedIso, notes: overlay.notes };
  });
  const seen = new Set<string>();
  const logs: GroundsLog[] = [];
  for (const row of logsIn) {
    const log = sanitizeLog(row);
    if (!log || seen.has(log.id)) continue;
    seen.add(log.id);
    logs.push(log);
  }
  logs.sort(compareLogs);
  return { tasks, logs };
}

function project(state: GroundsState, opts?: GroundsOptions): GroundsState {
  if (opts?.hideLindon !== true) return state;
  return {
    tasks: state.tasks.filter((task) => task.house !== 'lindon'),
    logs: state.logs.filter((log) => log.house !== 'lindon'),
  };
}

function fail(state: GroundsState, reason: GroundsRefusal, opts?: GroundsOptions): GroundsWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function scopedHouses(query?: GroundsQuery): GroundsHouseId[] {
  const visible = visibleGroundsHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(task: GroundsTask, todayIso: string): ListedGroundsTask {
  const timing = groundsTiming(task, todayIso);
  return {
    ...task,
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    houseLabel: HOUSE_LABEL[task.house],
    seasonLabel: SEASON_LABEL[task.season],
  };
}

export function listGroundsTasks(state: GroundsState | null | undefined, query?: GroundsQuery): ListedGroundsTask[] {
  const today = resolveGroundsToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const season = query?.season;
  return project(sanitizeGroundsState(state), query)
    .tasks.filter((task) => houses.has(task.house) && (!season || season === 'all' || task.season === season))
    .map((task) => decorate(task, today));
}

export function listGroundsLogs(state: GroundsState | null | undefined, query?: GroundsQuery): ListedGroundsLog[] {
  const houses = new Set(scopedHouses(query));
  const season = query?.season;
  return project(sanitizeGroundsState(state), query)
    .logs.filter((log) => houses.has(log.house) && (!season || season === 'all' || log.season === season))
    .map((log) => ({ ...log, houseLabel: HOUSE_LABEL[log.house], seasonLabel: SEASON_LABEL[log.season] }));
}

export function summarizeGrounds(state: GroundsState | null | undefined, query?: GroundsQuery): GroundsSummary {
  const tasks = listGroundsTasks(state, query);
  return {
    asOf: resolveGroundsToday(query?.todayIso),
    season: isoToGroundsSeason(query?.todayIso),
    partnerView: query?.hideLindon === true,
    total: tasks.length,
    current: tasks.filter((task) => task.status === 'current').length,
    dueSoon: tasks.filter((task) => task.status === 'due_soon').length,
    overdue: tasks.filter((task) => task.status === 'overdue').length,
    unlogged: tasks.filter((task) => task.status === 'unlogged').length,
  };
}

function taskById(state: GroundsState, id: string): GroundsTask | null {
  return state.tasks.find((task) => task.id === id) ?? null;
}

export function markGroundsTaskDone(
  state: GroundsState | null | undefined,
  id: string,
  opts?: GroundsOptions,
): GroundsWriteResult {
  const clean = sanitizeGroundsState(state);
  if (typeof id !== 'string' || !STARTER_BY_ID.has(id)) return fail(clean, 'not_found', opts);
  const house = STARTER_BY_ID.get(id)?.house;
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  const today = resolveGroundsToday(opts?.todayIso);
  const tasks = clean.tasks.map((task) => (task.id === id ? { ...task, lastCompletedIso: today } : task));
  const next = { tasks, logs: clean.logs };
  return { ok: true, state: project(next, opts), task: taskById(next, id), log: null };
}

export function updateGroundsTask(
  state: GroundsState | null | undefined,
  id: string,
  patch: GroundsTaskPatch,
  opts?: GroundsOptions,
): GroundsWriteResult {
  const clean = sanitizeGroundsState(state);
  if (typeof id !== 'string' || !STARTER_BY_ID.has(id)) return fail(clean, 'not_found', opts);
  const house = STARTER_BY_ID.get(id)?.house;
  if (!house) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  const existing = taskById(clean, id);
  if (!existing) return fail(clean, 'not_found', opts);
  let lastCompletedIso = existing.lastCompletedIso;
  if (patch.lastCompletedIso !== undefined) {
    const parsed = readDate(patch.lastCompletedIso);
    if (parsed === 'bad') return fail(clean, 'invalid', opts);
    lastCompletedIso = parsed;
  }
  const notes = patch.notes === undefined ? existing.notes : scrubGroundsText(patch.notes, { house, max: NOTE_LIMIT });
  const tasks = clean.tasks.map((task) => (task.id === id ? { ...task, lastCompletedIso, notes } : task));
  const next = { tasks, logs: clean.logs };
  return { ok: true, state: project(next, opts), task: taskById(next, id), log: null };
}

function allocateLogId(logs: readonly GroundsLog[], house: GroundsHouseId): string {
  const used = new Set(logs.map((log) => log.id));
  let n = 1;
  let id = `${house}:log-${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${house}:log-${n}`;
  }
  return id;
}

export function addGroundsLog(
  state: GroundsState | null | undefined,
  draft: GroundsLogDraft,
  opts?: GroundsOptions,
): GroundsWriteResult {
  const clean = sanitizeGroundsState(state);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isHouse(draft.house) || !isSeason(draft.season)) return fail(clean, 'invalid', opts);
  const original = typeof draft.label === 'string' ? draft.label : '';
  const label = scrubGroundsText(original, { house: draft.house, max: LABEL_LIMIT });
  if (!usableLabel(label)) {
    return fail(clean, matchesAny(original, AMENITY[draft.house]) ? 'amenity' : 'invalid', opts);
  }
  let completedIso: string | null;
  if (draft.completedIso === undefined || draft.completedIso == null || draft.completedIso.trim() === '') {
    completedIso = resolveGroundsToday(opts?.todayIso);
  } else if (!isGroundsIso(draft.completedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    completedIso = draft.completedIso.trim();
  }
  const log: GroundsLog = {
    id: allocateLogId(clean.logs, draft.house),
    house: draft.house,
    season: draft.season,
    label,
    completedIso,
    notes: scrubGroundsText(draft.notes, { house: draft.house, max: NOTE_LIMIT }),
  };
  const logs = [...clean.logs, log].sort(compareLogs);
  const next = { tasks: clean.tasks, logs };
  return { ok: true, state: project(next, opts), task: null, log };
}

export function deleteGroundsLog(
  state: GroundsState | null | undefined,
  id: string,
  opts?: GroundsOptions,
): GroundsWriteResult {
  const clean = sanitizeGroundsState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && (id.startsWith('lindon:') || clean.logs.some((log) => log.id === id && log.house === 'lindon'))) {
    return fail(clean, 'hidden', opts);
  }
  const existing = clean.logs.find((log) => log.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const next = { tasks: clean.tasks, logs: clean.logs.filter((log) => log.id !== id) };
  return { ok: true, state: project(next, opts), task: null, log: existing };
}

export function resetVisibleGrounds(state: GroundsState | null | undefined, opts?: GroundsOptions): GroundsState {
  const houses = new Set(visibleGroundsHouses(opts?.hideLindon === true));
  const clean = sanitizeGroundsState(state);
  const tasks = clean.tasks.map((task) => {
    if (!houses.has(task.house)) return task;
    const starter = STARTER_BY_ID.get(task.id);
    return starter ? copyStarter(starter) : task;
  });
  const logs = clean.logs.filter((log) => !houses.has(log.house));
  return project({ tasks, logs }, opts);
}

function joinHouseNames(houses: readonly GroundsHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

/** Plain-text Grounds & Snow-Watch Brief. Honors hideLindon. */
export function formatGroundsBriefText(state: GroundsState | null | undefined, query?: GroundsQuery): string {
  const summary = summarizeGrounds(state, query);
  const tasks = listGroundsTasks(state, query);
  const logs = listGroundsLogs(state, query);
  const houses = scopedHouses(query);
  const lines = [
    'Grounds & Snow-Watch Brief',
    `As of ${summary.asOf}`,
    `Detected season: ${SEASON_LABEL[summary.season]}`,
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Current: ${summary.current}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Unlogged: ${summary.unlogged}`,
    '',
  ];
  if (query?.season && query.season !== 'all' && isSeason(query.season)) {
    lines.splice(4, 0, `Season filter: ${SEASON_LABEL[query.season]}`);
  }
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    const rows = tasks.filter((task) => task.house === house);
    if (rows.length === 0) {
      lines.push('  No checkpoints for this filter.');
      lines.push('');
      continue;
    }
    for (const task of rows) {
      lines.push(`  ${task.seasonLabel} · ${task.zone}`);
      lines.push(`    ${task.label}`);
      lines.push(`    Status: ${task.statusLabel}`);
      lines.push(`    Cadence: ${task.cadenceDays} days`);
      lines.push(`    Last completed: ${task.lastCompletedIso ?? 'not recorded'}`);
      if (task.notes) lines.push(`    Notes: ${task.notes}`);
    }
    lines.push('');
  }
  lines.push('Service history');
  if (logs.length === 0) {
    lines.push('  No service logs recorded.');
  } else {
    for (const log of logs) {
      lines.push(`  ${log.houseLabel} · ${log.seasonLabel} · ${log.completedIso ?? 'date not recorded'}`);
      lines.push(`    ${log.label}`);
      if (log.notes) lines.push(`    Note: ${log.notes}`);
    }
  }
  lines.push('');
  lines.push('Dates stay blank until an owner records a real completion. Leave door codes, Wi-Fi passwords, phone numbers, and prices off this sheet.');
  return lines.join('\n');
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeGroundsCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportGroundsCsv(state: GroundsState | null | undefined, query?: GroundsQuery): string {
  const header = [
    'record',
    'id',
    'house',
    'house_label',
    'season',
    'season_label',
    'zone',
    'label',
    'cadence_days',
    'status',
    'days_since',
    'days_remaining',
    'last_completed',
    'notes',
  ];
  const lines = [header.join(',')];
  for (const task of listGroundsTasks(state, query)) {
    const row = [
      'checkpoint',
      task.id,
      task.house,
      task.houseLabel,
      task.season,
      task.seasonLabel,
      task.zone,
      task.label,
      String(task.cadenceDays),
      task.status,
      task.daysSince == null ? '' : String(task.daysSince),
      task.daysRemaining == null ? '' : String(task.daysRemaining),
      task.lastCompletedIso ?? '',
      task.notes,
    ];
    lines.push(row.map((cell) => escapeGroundsCsvCell(cell)).join(','));
  }
  for (const log of listGroundsLogs(state, query)) {
    const row = [
      'log',
      log.id,
      log.house,
      log.houseLabel,
      log.season,
      log.seasonLabel,
      'Service log',
      log.label,
      '',
      'logged',
      '',
      '',
      log.completedIso ?? '',
      log.notes,
    ];
    lines.push(row.map((cell) => escapeGroundsCsvCell(cell)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportGroundsJson(state: GroundsState | null | undefined, query?: GroundsQuery): string {
  const summary = summarizeGrounds(state, query);
  const tasks = listGroundsTasks(state, query).map((task) => ({
    record: 'checkpoint',
    id: task.id,
    house: task.house,
    houseLabel: task.houseLabel,
    season: task.season,
    seasonLabel: task.seasonLabel,
    zone: task.zone,
    label: task.label,
    cadenceDays: task.cadenceDays,
    status: task.status,
    statusLabel: task.statusLabel,
    daysSince: task.daysSince,
    daysRemaining: task.daysRemaining,
    lastCompletedIso: task.lastCompletedIso,
    notes: task.notes,
  }));
  const logs = listGroundsLogs(state, query).map((log) => ({
    record: 'log',
    id: log.id,
    house: log.house,
    houseLabel: log.houseLabel,
    season: log.season,
    seasonLabel: log.seasonLabel,
    label: log.label,
    completedIso: log.completedIso,
    notes: log.notes,
  }));
  return `${JSON.stringify(
    {
      version: GROUNDS_VERSION,
      title: 'Grounds & Snow-Watch Brief',
      asOf: summary.asOf,
      season: summary.season,
      partnerView: summary.partnerView,
      summary,
      tasks,
      logs,
    },
    null,
    2,
  )}\n`;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: GroundsStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(GROUNDS_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { tasks: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== GROUNDS_VERSION) return null;
    if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.logs)) return null;
    return { tasks: parsed.tasks, logs: parsed.logs };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[], house: GroundsHouseId): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== house) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadGroundsCare(store: GroundsStore, opts?: GroundsOptions): GroundsState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterGroundsState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterGroundsState(opts);
  const merged = sanitizeGroundsState({ tasks: stored.tasks, logs: stored.logs });
  return project(merged, opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon task
 * and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveGroundsCare(
  store: GroundsStore,
  state: GroundsState | null | undefined,
  opts?: GroundsOptions,
): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeGroundsState(state);
  if (!hide) {
    try {
      store.setItem(GROUNDS_STORAGE_KEY, JSON.stringify({ version: GROUNDS_VERSION, tasks: clean.tasks, logs: clean.logs }));
    } catch {
      /* This visit still shows the desk when storage is blocked. */
    }
    return;
  }
  const read = readRaw(store);
  if (!read.ok) return;
  let keptTasks: Record<string, unknown>[] = [];
  let keptLogs: Record<string, unknown>[] = [];
  if (read.raw != null && read.raw.trim() !== '') {
    const stored = parseStored(read.raw);
    if (!stored) return;
    keptTasks = rawHouseRows(stored.tasks, 'lindon');
    keptLogs = rawHouseRows(stored.logs, 'lindon');
  }
  const visible = project(clean, { hideLindon: true });
  const taskIds = new Set(keptTasks.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const tasks = [...visible.tasks.filter((task) => !taskIds.has(task.id)), ...keptTasks];
  const logs = [...visible.logs.filter((log) => !logIds.has(log.id)), ...keptLogs];
  try {
    store.setItem(GROUNDS_STORAGE_KEY, JSON.stringify({ version: GROUNDS_VERSION, tasks, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: GroundsHouseId): string {
  return GROUNDS_TASKS.filter((task) => task.house === house)
    .map((task) => `${task.zone}\n${task.label}`)
    .join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  for (const task of GROUNDS_TASKS) {
    if (seen.has(task.id)) throw new Error(`grounds duplicate ${task.id}`);
    seen.add(task.id);
    if (!task.id.startsWith(`${task.house}:`)) throw new Error(`grounds id house ${task.id}`);
    if (task.lastCompletedIso !== null || task.notes !== '') throw new Error(`grounds blank ${task.id}`);
    if (task.cadenceDays <= GROUNDS_DUE_SOON_DAYS) throw new Error(`grounds cadence ${task.id}`);
    if (task.label.length > LABEL_LIMIT || task.zone.length > LABEL_LIMIT) throw new Error(`grounds length ${task.id}`);
    if (scrubGroundsText(task.label, { house: task.house, max: LABEL_LIMIT }) !== task.label) throw new Error(`grounds scrub ${task.id}`);
    if (scrubGroundsText(task.zone, { house: task.house, max: LABEL_LIMIT }) !== task.zone) throw new Error(`grounds zone scrub ${task.id}`);
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(`${task.label} ${task.zone}`)) throw new Error(`grounds secret ${task.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(task.label)) throw new Error(`grounds date ${task.id}`);
  }
  for (const house of GROUNDS_HOUSES) {
    for (const season of GROUNDS_SEASONS) {
      if (!GROUNDS_TASKS.some((task) => task.house === house && task.season === season)) {
        throw new Error(`grounds missing ${house} ${season}`);
      }
    }
  }
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/.test(river) || !/Recreation Wing/.test(river)) throw new Error('river lodge');
  if (!/canyon drainage culverts/i.test(river) || !/hot tub/i.test(river) || !/barrel sauna/i.test(river)) throw new Error('river deck');
  if (!/heated game garage apron/i.test(river) || !/parking pad/i.test(river) || !/exterior ice-melt buckets/i.test(river)) {
    throw new Error('river apron');
  }
  if (/fenced yard|pool table|pool-table|arcade|sprinkler|blowout/i.test(river)) throw new Error('river amenity leak');
  if (!/fenced yard/i.test(ranch) || !/gate latch/i.test(ranch) || !/irrigation startup/i.test(ranch)) throw new Error('ranch yard');
  if (!/sprinkler blowout/i.test(ranch) || !/timber pergola/i.test(ranch) || !/hot tub/i.test(ranch)) throw new Error('ranch patio');
  if (!/detached casita/i.test(ranch) || !/foothill driveway/i.test(ranch) || !/ice-melt/i.test(ranch)) throw new Error('ranch winter');
  if (/sauna|septic|ev charger|riverfront|\briver\b/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/fenced yard/i.test(lindon) || !/irrigation startup/i.test(lindon) || !/sprinkler blowout/i.test(lindon)) throw new Error('lindon yard');
  if (!/covered porch/i.test(lindon) || !/barbecue grill/i.test(lindon) || !/sidewalk/i.test(lindon) || !/ice-melt/i.test(lindon)) {
    throw new Error('lindon porch');
  }
  if (!/\bgate\b/i.test(lindon)) throw new Error('lindon gate');
  if (/hot tub|sauna|septic|ev charger|game room/i.test(lindon)) throw new Error('lindon amenity leak');
  if (starterGroundsState().logs.length !== 0) throw new Error('grounds log not empty');
}

assertCatalog();
