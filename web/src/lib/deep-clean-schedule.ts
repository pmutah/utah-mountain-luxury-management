/**
 * Owner periodic deep-clean schedule for the Provo Canyon River House,
 * Utah Mountain Ranch, and the Lindon House.
 *
 * The schedule starts empty. A starter pack is added only when the owner loads
 * it, and every pack row begins with a blank completion date and a blank budget.
 * River keeps the heated game garage, the barrel sauna, and the hot tub.
 * Ranch keeps the game room, the detached casita, and the pergola hot tub.
 * Lindon keeps the stone fireplace, the coffee station, the porch, and the grill.
 *
 * A partner session passes `hideLindon`. Those saves leave Lindon rows on disk
 * under `uml-deep-clean-v1` and omit them from counts, the crew brief, and exports.
 * Task text drops door codes, network passwords, phone numbers, and booking language.
 * Whole-dollar estimates stay blank until the owner enters one.
 */

export const DEEP_CLEAN_STORAGE_KEY = 'uml-deep-clean-v1';
export const DEEP_CLEAN_VERSION = 1;
export const DEEP_CLEAN_DUE_SOON_DAYS = 21;
export const LABEL_LIMIT = 140;
export const NOTE_LIMIT = 400;
export const CADENCE_MAX = 3650;
export const MONEY_MAX = 1_000_000;

export const DEEP_CLEAN_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type DeepCleanHouseId = (typeof DEEP_CLEAN_HOUSES)[number];

export const DEEP_CLEAN_CATEGORIES = [
  'glass_windows',
  'kitchen_appliances',
  'carpets_upholstery',
  'spa_sauna_purge',
  'exterior_patio',
  'detail_surfaces',
] as const;
export type DeepCleanCategory = (typeof DEEP_CLEAN_CATEGORIES)[number];

export const DEEP_CLEAN_STATUSES = ['unrecorded', 'overdue', 'due_soon', 'fresh'] as const;
export type DeepCleanStatus = (typeof DEEP_CLEAN_STATUSES)[number];

export const HOUSE_LABEL: Record<DeepCleanHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const CATEGORY_LABEL: Record<DeepCleanCategory, string> = {
  glass_windows: 'Glass and windows',
  kitchen_appliances: 'Kitchen appliances',
  carpets_upholstery: 'Carpets and upholstery',
  spa_sauna_purge: 'Spa purge',
  exterior_patio: 'Exterior and patio',
  detail_surfaces: 'Detail surfaces',
};

export const STATUS_LABEL: Record<DeepCleanStatus, string> = {
  unrecorded: 'Unrecorded',
  overdue: 'Overdue',
  due_soon: 'Due within 21 days',
  fresh: 'Fresh',
};

export type DeepCleanTask = {
  id: string;
  house: DeepCleanHouseId;
  category: DeepCleanCategory;
  label: string;
  cadenceDays: number;
  /** Blank until the owner records a completion. */
  lastCompletedIso: string;
  /** Blank until the owner enters a whole-dollar amount. */
  estimatedUsd: number | null;
  roomNote: string;
  crewNote: string;
  packId: string | null;
};

export type DeepCleanState = DeepCleanTask[];

export type DeepCleanOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type DeepCleanQuery = DeepCleanOptions & {
  house?: DeepCleanHouseId | 'all';
  category?: DeepCleanCategory | 'all';
  status?: DeepCleanStatus | 'all';
};

export type DeepCleanTaskDraft = {
  id?: string;
  house: string;
  category: string;
  label: string;
  cadenceDays: number | string;
  lastCompletedIso?: string | null;
  estimatedUsd?: number | string | null;
  roomNote?: string | null;
  crewNote?: string | null;
};

export type DeepCleanRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity';

export type DeepCleanWriteResult =
  | { ok: true; state: DeepCleanState; task: DeepCleanTask | null; added: number }
  | { ok: false; reason: DeepCleanRefusal; state: DeepCleanState };

export type DeepCleanTiming = {
  status: DeepCleanStatus;
  daysSince: number | null;
  daysRemaining: number | null;
};

export type ListedDeepCleanTask = DeepCleanTask & {
  status: DeepCleanStatus;
  daysSince: number | null;
  daysRemaining: number | null;
  houseLabel: string;
  categoryLabel: string;
  statusLabel: string;
};

export type DeepCleanHouseReadiness = {
  house: DeepCleanHouseId;
  label: string;
  total: number;
  overdue: number;
  dueSoon: number;
  unrecorded: number;
  fresh: number;
};

export type DeepCleanSummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  overdue: number;
  dueSoon: number;
  unrecorded: number;
  fresh: number;
  /** Sum of owner-entered whole dollars. Zero when nothing has been entered. */
  budgetUsd: number;
  priced: number;
  unpriced: number;
  houses: DeepCleanHouseReadiness[];
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type DeepCleanStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<DeepCleanHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<DeepCleanCategory, number> = {
  glass_windows: 0,
  kitchen_appliances: 1,
  carpets_upholstery: 2,
  spa_sauna_purge: 3,
  exterior_patio: 4,
  detail_surfaces: 5,
};

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const TASK_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\b(?:\d{4}[ -]){3}\d{1,4}\b/g,
  /\b\d{13,19}\b/g,
  /\b\d{3}-\d{2}-\d{4}\b/g,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{10,11}\b/g,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9]{3,12}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
  /\bbook\s+now\b/gi,
  /\binstantly\s+book\b/gi,
  /\bpay\s+now\b/gi,
  /\bwe\s+will\s+charge\b/gi,
];

function packTask(
  id: string,
  house: DeepCleanHouseId,
  category: DeepCleanCategory,
  cadenceDays: number,
  label: string,
): DeepCleanTask {
  return {
    id,
    house,
    category,
    label,
    cadenceDays,
    lastCompletedIso: '',
    estimatedUsd: null,
    roomNote: '',
    crewNote: '',
    packId: id,
  };
}

const STARTERS: Record<DeepCleanHouseId, readonly DeepCleanTask[]> = {
  river: [
    packTask('river:canyon-glass', 'river', 'glass_windows', 180, 'High canyon glass and interior/exterior window wash'),
    packTask(
      'river:lodge-kitchens',
      'river',
      'kitchen_appliances',
      90,
      'Main Lodge and Recreation Wing kitchen appliance, oven, and coil deep-clean',
    ),
    packTask('river:textiles', 'river', 'carpets_upholstery', 180, 'Upholstery and rug hot-water extraction'),
    packTask('river:game-garage', 'river', 'detail_surfaces', 90, 'Heated game garage floor wash and gear-rack sanitize'),
    packTask('river:barrel-sauna', 'river', 'spa_sauna_purge', 90, 'Barrel sauna cedar scrub and bench refresh'),
    packTask('river:hot-tub', 'river', 'spa_sauna_purge', 90, 'Hot tub full drain, line purge, and cover condition'),
  ],
  ranch: [
    packTask('ranch:windows', 'ranch', 'glass_windows', 180, 'Exterior windows and screens wash'),
    packTask('ranch:hearth-textiles', 'ranch', 'carpets_upholstery', 180, 'Brick fireplace hearth and living room textile extraction'),
    packTask('ranch:kitchens', 'ranch', 'kitchen_appliances', 90, 'Main kitchen and detached casita deep-clean'),
    packTask(
      'ranch:game-room',
      'ranch',
      'detail_surfaces',
      90,
      'Game room pool-table felt brush, arcade, and theater seating detail',
    ),
    packTask('ranch:pergola-tub', 'ranch', 'spa_sauna_purge', 90, 'Pergola timber rinse and pergola hot tub full drain and purge'),
    packTask('ranch:patio', 'ranch', 'exterior_patio', 180, 'Patio and porch wash'),
  ],
  lindon: [
    packTask('lindon:windows', 'lindon', 'glass_windows', 180, 'Exterior windows and screens wash'),
    packTask(
      'lindon:hearth-carpet',
      'lindon',
      'carpets_upholstery',
      180,
      'Stone fireplace hearth and living room carpet and rug extraction',
    ),
    packTask('lindon:kitchen-coffee', 'lindon', 'kitchen_appliances', 90, 'Kitchen and coffee station descale and appliance deep-clean'),
    packTask('lindon:porch-grill', 'lindon', 'exterior_patio', 90, 'Covered front porch wash and barbecue grill deep-degrease'),
    packTask('lindon:baseboards', 'lindon', 'detail_surfaces', 180, 'Baseboards, vents, and blinds detail'),
  ],
};

function isHouse(value: unknown): value is DeepCleanHouseId {
  return typeof value === 'string' && (DEEP_CLEAN_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is DeepCleanCategory {
  return typeof value === 'string' && (DEEP_CLEAN_CATEGORIES as readonly string[]).includes(value);
}

function isStatus(value: unknown): value is DeepCleanStatus {
  return typeof value === 'string' && (DEEP_CLEAN_STATUSES as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isDeepCleanIso(value: string): boolean {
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

export function resolveDeepCleanToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isDeepCleanIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** Drop door codes, Wi-Fi passwords, lock PINs, SSNs, cards, phones, emails, and booking language. */
export function scrubDeepCleanText(raw: unknown, max = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let text = raw;
  for (let pass = 0; pass < 3; pass += 1) {
    for (const pattern of SECRET_PATTERNS) {
      text = text.replace(new RegExp(pattern.source, pattern.flags), ' ');
    }
  }
  const cleaned = tidy(text);
  const limit = Number.isInteger(max) && max > 0 ? max : NOTE_LIMIT;
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

function mentionsSauna(text: string): boolean {
  return /\bsaunas?\b/i.test(text);
}

function mentionsHotTub(text: string): boolean {
  return /\bhottubs?\b/i.test(text) || /\bhot[\s-]+tubs?\b/i.test(text);
}

function amenityBlocked(house: DeepCleanHouseId, category: DeepCleanCategory, text: string): boolean {
  if (house === 'lindon' && category === 'spa_sauna_purge') return true;
  if ((house === 'ranch' || house === 'lindon') && mentionsSauna(text)) return true;
  if (house === 'lindon' && mentionsHotTub(text)) return true;
  return false;
}

function taskProse(label: string, roomNote: string, crewNote: string): string {
  return `${label}\n${roomNote}\n${crewNote}`;
}

function usableLabel(label: string): boolean {
  return label.length >= 3 && /[A-Za-z]/.test(label);
}

function parseCadence(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= CADENCE_MAX) return value;
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    if (parsed >= 1 && parsed <= CADENCE_MAX) return parsed;
  }
  return null;
}

function parseMoney(value: unknown): number | null | 'bad' {
  if (value == null || value === '') return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (!/^\d+$/.test(trimmed)) return 'bad';
    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed) || parsed > MONEY_MAX) return 'bad';
    return parsed;
  }
  if (typeof value === 'number') {
    if (!Number.isInteger(value) || value < 0 || value > MONEY_MAX) return 'bad';
    return value;
  }
  return 'bad';
}

function compareTasks(a: DeepCleanTask, b: DeepCleanTask): number {
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
  if (categoryDelta !== 0) return categoryDelta;
  const labelDelta = a.label.localeCompare(b.label);
  if (labelDelta !== 0) return labelDelta;
  return a.id.localeCompare(b.id);
}

function sanitizeTask(value: unknown): DeepCleanTask | null {
  if (!isRecord(value) || !isHouse(value.house) || !isCategory(value.category)) return null;
  if (typeof value.id !== 'string' || !TASK_ID.test(value.id)) return null;
  const cadenceDays = parseCadence(value.cadenceDays);
  if (cadenceDays == null) return null;
  const label = scrubDeepCleanText(value.label, LABEL_LIMIT);
  if (!usableLabel(label)) return null;
  const roomNote = scrubDeepCleanText(value.roomNote, NOTE_LIMIT);
  const crewNote = scrubDeepCleanText(value.crewNote, NOTE_LIMIT);
  if (amenityBlocked(value.house, value.category, taskProse(label, roomNote, crewNote))) return null;
  let lastCompletedIso = '';
  if (typeof value.lastCompletedIso === 'string' && value.lastCompletedIso.trim()) {
    const iso = value.lastCompletedIso.trim();
    if (!isDeepCleanIso(iso)) return null;
    lastCompletedIso = iso;
  }
  const estimatedUsd = parseMoney(value.estimatedUsd);
  const money = estimatedUsd === 'bad' ? null : estimatedUsd;
  const packId = typeof value.packId === 'string' && value.packId === value.id ? value.id : null;
  return {
    id: value.id,
    house: value.house,
    category: value.category,
    label,
    cadenceDays,
    lastCompletedIso,
    estimatedUsd: money,
    roomNote,
    crewNote,
    packId,
  };
}

function sanitizeState(state: readonly unknown[] | null | undefined): DeepCleanState {
  const seen = new Set<string>();
  const tasks: DeepCleanTask[] = [];
  if (!Array.isArray(state)) return tasks;
  for (const row of state) {
    const task = sanitizeTask(row);
    if (!task || seen.has(task.id)) continue;
    seen.add(task.id);
    tasks.push(task);
  }
  tasks.sort(compareTasks);
  return tasks;
}

function fail(state: DeepCleanState, reason: DeepCleanRefusal): DeepCleanWriteResult {
  return { ok: false, reason, state };
}

export function emptyDeepCleanSchedule(): DeepCleanState {
  return [];
}

export function visibleDeepCleanHouses(hideLindon = false): DeepCleanHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function deepCleanStarterTasks(house: string, opts?: DeepCleanOptions): DeepCleanTask[] {
  if (!isHouse(house)) return [];
  if (opts?.hideLindon === true && house === 'lindon') return [];
  return STARTERS[house].map((task) => ({ ...task }));
}

export function deepCleanDeskLead(hideLindon = false): string {
  const names = visibleDeepCleanHouses(hideLindon).map((house) => HOUSE_LABEL[house]);
  const list = names.length === 2 ? `${names[0]} and ${names[1]}` : `${names[0]}, ${names[1]}, and ${names[2]}`;
  return `Periodic deep-clean schedule for ${list}. The desk starts empty. Load a starter pack for a visible house, then record a completion when the crew finishes. Budget estimates stay blank until you enter a whole-dollar amount.`;
}

export function deepCleanRefusalMessage(reason: DeepCleanRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'amenity') return 'That task does not belong on this house.';
  if (reason === 'not_found') return 'That task is not on this desk.';
  return 'Check the house, the cadence, and the task name.';
}

export function deepCleanTiming(
  task: Pick<DeepCleanTask, 'lastCompletedIso' | 'cadenceDays'>,
  todayIso?: string,
): DeepCleanTiming {
  const today = resolveDeepCleanToday(todayIso);
  const last = typeof task.lastCompletedIso === 'string' ? task.lastCompletedIso.trim() : '';
  if (!last || !isDeepCleanIso(last) || !Number.isInteger(task.cadenceDays) || task.cadenceDays < 1) {
    return { status: 'unrecorded', daysSince: null, daysRemaining: null };
  }
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = task.cadenceDays - daysSince;
  if (daysSince > task.cadenceDays) return { status: 'overdue', daysSince, daysRemaining };
  if (daysRemaining <= DEEP_CLEAN_DUE_SOON_DAYS) return { status: 'due_soon', daysSince, daysRemaining };
  return { status: 'fresh', daysSince, daysRemaining };
}

function present(state: readonly unknown[] | null | undefined, opts?: DeepCleanOptions): DeepCleanState {
  const hide = opts?.hideLindon === true;
  return sanitizeState(state).filter((task) => !(hide && task.house === 'lindon'));
}

function scopedHouses(query?: DeepCleanQuery): DeepCleanHouseId[] {
  const visible = visibleDeepCleanHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(task: DeepCleanTask, todayIso: string): ListedDeepCleanTask {
  const timing = deepCleanTiming(task, todayIso);
  return {
    ...task,
    status: timing.status,
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    houseLabel: HOUSE_LABEL[task.house],
    categoryLabel: CATEGORY_LABEL[task.category],
    statusLabel: STATUS_LABEL[timing.status],
  };
}

export function listDeepCleanTasks(state: readonly unknown[] | null | undefined, query?: DeepCleanQuery): ListedDeepCleanTask[] {
  const today = resolveDeepCleanToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  let tasks = present(state, query).filter((task) => houses.has(task.house));
  if (query?.category && query.category !== 'all' && isCategory(query.category)) {
    const category = query.category;
    tasks = tasks.filter((task) => task.category === category);
  }
  const listed = tasks.map((task) => decorate(task, today));
  if (query?.status && query.status !== 'all' && isStatus(query.status)) {
    const status = query.status;
    return listed.filter((task) => task.status === status);
  }
  return listed;
}

export function summarizeDeepClean(state: readonly unknown[] | null | undefined, query?: DeepCleanQuery): DeepCleanSummary {
  const today = resolveDeepCleanToday(query?.todayIso);
  const listed = listDeepCleanTasks(state, query);
  const houses = scopedHouses(query).map((house) => {
    const rows = listed.filter((task) => task.house === house);
    return {
      house,
      label: HOUSE_LABEL[house],
      total: rows.length,
      overdue: rows.filter((task) => task.status === 'overdue').length,
      dueSoon: rows.filter((task) => task.status === 'due_soon').length,
      unrecorded: rows.filter((task) => task.status === 'unrecorded').length,
      fresh: rows.filter((task) => task.status === 'fresh').length,
    };
  });
  let budgetUsd = 0;
  let priced = 0;
  let unpriced = 0;
  for (const task of listed) {
    if (task.estimatedUsd == null) unpriced += 1;
    else {
      priced += 1;
      budgetUsd += task.estimatedUsd;
    }
  }
  return {
    asOf: today,
    partnerView: query?.hideLindon === true,
    total: listed.length,
    overdue: listed.filter((task) => task.status === 'overdue').length,
    dueSoon: listed.filter((task) => task.status === 'due_soon').length,
    unrecorded: listed.filter((task) => task.status === 'unrecorded').length,
    fresh: listed.filter((task) => task.status === 'fresh').length,
    budgetUsd,
    priced,
    unpriced,
    houses,
  };
}

function allocateId(tasks: readonly DeepCleanTask[], house: DeepCleanHouseId): string {
  const used = new Set(tasks.map((task) => task.id));
  let n = 1;
  let id = `${house}:custom-${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${house}:custom-${n}`;
  }
  return id;
}

export function applyDeepCleanPack(state: readonly unknown[] | null | undefined, house: string, opts?: DeepCleanOptions): DeepCleanWriteResult {
  const clean = present(state, { hideLindon: false });
  if (!isHouse(house)) return fail(clean, 'invalid');
  if (opts?.hideLindon === true && house === 'lindon') return fail(present(clean, opts), 'hidden');
  const have = new Set(clean.map((task) => task.id));
  const next = [...clean];
  let added = 0;
  for (const item of STARTERS[house]) {
    if (have.has(item.id)) continue;
    next.push({ ...item });
    added += 1;
  }
  const visible = present(next, opts);
  return { ok: true, state: visible, task: null, added };
}

export function saveDeepCleanTask(
  state: readonly unknown[] | null | undefined,
  draft: DeepCleanTaskDraft,
  opts?: DeepCleanOptions,
): DeepCleanWriteResult {
  const clean = sanitizeState(state);
  const requestedId = typeof draft.id === 'string' ? draft.id.trim() : '';
  const existing = requestedId ? (clean.find((task) => task.id === requestedId) ?? null) : null;
  if (requestedId && !existing) return fail(present(clean, opts), 'not_found');
  if (opts?.hideLindon === true && existing?.house === 'lindon') return fail(present(clean, opts), 'hidden');
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(present(clean, opts), 'hidden');
  if (!isHouse(draft.house) || !isCategory(draft.category)) return fail(present(clean, opts), 'invalid');
  const cadenceDays = parseCadence(draft.cadenceDays);
  const label = scrubDeepCleanText(draft.label, LABEL_LIMIT);
  if (cadenceDays == null || !usableLabel(label)) return fail(present(clean, opts), 'invalid');
  const roomNote = draft.roomNote == null && existing ? existing.roomNote : scrubDeepCleanText(draft.roomNote, NOTE_LIMIT);
  const crewNote = draft.crewNote == null && existing ? existing.crewNote : scrubDeepCleanText(draft.crewNote, NOTE_LIMIT);
  if (amenityBlocked(draft.house, draft.category, taskProse(label, roomNote, crewNote))) {
    return fail(present(clean, opts), 'amenity');
  }
  const hasMoney = Object.prototype.hasOwnProperty.call(draft, 'estimatedUsd');
  const estimatedUsd = hasMoney ? parseMoney(draft.estimatedUsd) : (existing?.estimatedUsd ?? null);
  if (estimatedUsd === 'bad') return fail(present(clean, opts), 'invalid');
  let lastCompletedIso = existing?.lastCompletedIso ?? '';
  if (draft.lastCompletedIso != null) {
    const trimmed = draft.lastCompletedIso.trim();
    if (!trimmed) lastCompletedIso = '';
    else if (!isDeepCleanIso(trimmed)) return fail(present(clean, opts), 'invalid');
    else lastCompletedIso = trimmed;
  }
  const task: DeepCleanTask = {
    id: existing?.id ?? allocateId(clean, draft.house),
    house: draft.house,
    category: draft.category,
    label,
    cadenceDays,
    lastCompletedIso,
    estimatedUsd,
    roomNote,
    crewNote,
    packId: existing?.packId ?? null,
  };
  const next = existing ? clean.map((item) => (item.id === existing.id ? task : item)) : [...clean, task];
  next.sort(compareTasks);
  return { ok: true, state: present(next, opts), task, added: existing ? 0 : 1 };
}

export function markDeepCleanedToday(
  state: readonly unknown[] | null | undefined,
  id: string,
  todayIso?: string,
  opts?: DeepCleanOptions,
): DeepCleanWriteResult {
  const clean = sanitizeState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(present(clean, opts), 'invalid');
  const existing = clean.find((task) => task.id === id);
  if (!existing) return fail(present(clean, opts), 'not_found');
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(present(clean, opts), 'hidden');
  const today = resolveDeepCleanToday(todayIso ?? opts?.todayIso);
  const task: DeepCleanTask = { ...existing, lastCompletedIso: today };
  const next = clean.map((item) => (item.id === id ? task : item));
  return { ok: true, state: present(next, opts), task, added: 0 };
}

export function removeDeepCleanTask(
  state: readonly unknown[] | null | undefined,
  id: string,
  opts?: DeepCleanOptions,
): DeepCleanWriteResult {
  const clean = sanitizeState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(present(clean, opts), 'invalid');
  const existing = clean.find((task) => task.id === id);
  if (!existing) return fail(present(clean, opts), 'not_found');
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(present(clean, opts), 'hidden');
  const next = clean.filter((task) => task.id !== id);
  return { ok: true, state: present(next, opts), task: existing, added: 0 };
}

function joinHouseNames(houses: readonly DeepCleanHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

export function buildDeepCleanCrewBrief(state: readonly unknown[] | null | undefined, query?: DeepCleanQuery): string {
  const summary = summarizeDeepClean(state, query);
  const tasks = listDeepCleanTasks(state, query);
  const houses = summary.houses.map((house) => house.house);
  const lines = [
    'Deep-clean crew scope',
    `As of ${summary.asOf}`,
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Tasks: ${summary.total}`,
    `Overdue: ${summary.overdue}`,
    `Due within ${DEEP_CLEAN_DUE_SOON_DAYS} days: ${summary.dueSoon}`,
    `Unrecorded: ${summary.unrecorded}`,
    `Fresh: ${summary.fresh}`,
    summary.priced > 0
      ? `Owner estimates entered: ${summary.budgetUsd} USD across ${summary.priced} tasks`
      : 'Owner estimates entered: none',
    `Unpriced tasks: ${summary.unpriced}`,
    '',
  ];
  for (const house of summary.houses) {
    lines.push(house.label);
    const rows = tasks.filter((task) => task.house === house.house);
    if (rows.length === 0) {
      lines.push('  No deep-clean tasks recorded.');
      lines.push('');
      continue;
    }
    for (const task of rows) {
      lines.push(`  ${task.label}`);
      lines.push(`    Category: ${task.categoryLabel}`);
      lines.push(`    Cadence: ${task.cadenceDays} days`);
      lines.push(`    Status: ${task.statusLabel}`);
      lines.push(`    Last completed: ${task.lastCompletedIso || 'not recorded'}`);
      if (task.roomNote) lines.push(`    Room note: ${task.roomNote}`);
      if (task.crewNote) lines.push(`    Crew note: ${task.crewNote}`);
      if (task.estimatedUsd != null) lines.push(`    Owner estimate: ${task.estimatedUsd} USD`);
    }
    lines.push('');
  }
  lines.push('Crew scope only. Leave door codes, network passwords, and phone numbers off this sheet.');
  return lines.join('\n');
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeDeepCleanCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportDeepCleanCsv(state: readonly unknown[] | null | undefined, query?: DeepCleanQuery): string {
  const header = [
    'id',
    'house',
    'house_label',
    'category',
    'category_label',
    'label',
    'cadence_days',
    'status',
    'days_remaining',
    'last_completed',
    'estimated_usd',
    'room_note',
    'crew_note',
  ];
  const lines = [header.join(',')];
  for (const task of listDeepCleanTasks(state, query)) {
    const row = [
      task.id,
      task.house,
      task.houseLabel,
      task.category,
      task.categoryLabel,
      task.label,
      String(task.cadenceDays),
      task.status,
      task.daysRemaining == null ? '' : String(task.daysRemaining),
      task.lastCompletedIso,
      task.estimatedUsd == null ? '' : String(task.estimatedUsd),
      task.roomNote,
      task.crewNote,
    ];
    lines.push(row.map((cell) => escapeDeepCleanCsvCell(cell)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportDeepCleanJson(state: readonly unknown[] | null | undefined, query?: DeepCleanQuery): string {
  const summary = summarizeDeepClean(state, query);
  const tasks = listDeepCleanTasks(state, query).map((task) => ({
    id: task.id,
    house: task.house,
    houseLabel: task.houseLabel,
    category: task.category,
    categoryLabel: task.categoryLabel,
    label: task.label,
    cadenceDays: task.cadenceDays,
    status: task.status,
    statusLabel: task.statusLabel,
    daysSince: task.daysSince,
    daysRemaining: task.daysRemaining,
    lastCompletedIso: task.lastCompletedIso,
    estimatedUsd: task.estimatedUsd,
    roomNote: task.roomNote,
    crewNote: task.crewNote,
    packId: task.packId,
  }));
  return `${JSON.stringify(
    {
      version: DEEP_CLEAN_VERSION,
      title: 'Deep-clean crew scope',
      asOf: summary.asOf,
      partnerView: summary.partnerView,
      summary,
      tasks,
    },
    null,
    2,
  )}\n`;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: DeepCleanStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(DEEP_CLEAN_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function readTaskArray(raw: string | null): unknown[] | null {
  if (raw == null) return [];
  if (raw.trim() === '') return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (isRecord(parsed) && Array.isArray(parsed.tasks)) {
      if (parsed.version != null && parsed.version !== DEEP_CLEAN_VERSION) return null;
      return parsed.tasks;
    }
    return null;
  } catch {
    return null;
  }
}

function rawLindonRows(tasks: readonly unknown[]): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = [];
  for (const row of tasks) {
    if (isRecord(row) && row.house === 'lindon') rows.push({ ...row });
  }
  return rows;
}

export function loadDeepCleanSchedule(store: DeepCleanStore, opts?: DeepCleanOptions): DeepCleanState {
  const read = readRaw(store);
  if (!read.ok) return emptyDeepCleanSchedule();
  const tasks = readTaskArray(read.raw);
  if (!tasks) return emptyDeepCleanSchedule();
  return present(tasks, opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon rows
 * back unchanged. Unreadable storage is left alone so that session cannot wipe it.
 */
export function saveDeepCleanSchedule(store: DeepCleanStore, state: readonly unknown[] | null | undefined, opts?: DeepCleanOptions): void {
  const hide = opts?.hideLindon === true;
  const visible = present(state, { hideLindon: hide });
  let tasks: unknown[] = visible;
  if (hide) {
    const read = readRaw(store);
    if (!read.ok) return;
    const stored = readTaskArray(read.raw);
    if (!stored) return;
    const kept = rawLindonRows(stored);
    const keptIds = new Set(kept.map((row) => (typeof row.id === 'string' ? row.id : '')));
    tasks = [...visible.filter((task) => !keptIds.has(task.id)), ...kept];
  }
  try {
    store.setItem(DEEP_CLEAN_STORAGE_KEY, JSON.stringify({ version: DEEP_CLEAN_VERSION, tasks }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function assertPacks(): void {
  const seen = new Set<string>();
  for (const house of DEEP_CLEAN_HOUSES) {
    const tasks = STARTERS[house];
    if (tasks.length === 0) throw new Error(`deep-clean pack empty ${house}`);
    for (const task of tasks) {
      if (seen.has(task.id)) throw new Error(`deep-clean duplicate ${task.id}`);
      seen.add(task.id);
      if (task.house !== house || task.packId !== task.id) throw new Error(`deep-clean pack id ${task.id}`);
      if (task.lastCompletedIso !== '' || task.estimatedUsd !== null || task.roomNote !== '' || task.crewNote !== '') {
        throw new Error(`deep-clean pack blank ${task.id}`);
      }
      if (task.cadenceDays !== 90 && task.cadenceDays !== 180) throw new Error(`deep-clean cadence ${task.id}`);
      if (scrubDeepCleanText(task.label, LABEL_LIMIT) !== task.label) throw new Error(`deep-clean scrub ${task.id}`);
      if (amenityBlocked(task.house, task.category, task.label)) throw new Error(`deep-clean amenity ${task.id}`);
    }
  }
  const river = STARTERS.river.map((task) => task.label).join('\n');
  const ranch = STARTERS.ranch.map((task) => task.label).join('\n');
  const lindon = STARTERS.lindon.map((task) => task.label).join('\n');
  if (!/high canyon glass/i.test(river) || !/interior\/exterior window/i.test(river)) throw new Error('river glass');
  if (!/Main Lodge/.test(river) || !/Recreation Wing/.test(river) || !/oven/.test(river) || !/coil/.test(river)) {
    throw new Error('river kitchen');
  }
  if (!/hot-water extraction/i.test(river) || !/heated game garage/i.test(river) || !/gear-rack/i.test(river)) {
    throw new Error('river textiles or garage');
  }
  if (!/barrel sauna/i.test(river) || !/cedar/i.test(river) || !/hot tub/i.test(river) || !/line purge/i.test(river)) {
    throw new Error('river spa');
  }
  if (/fenced yard|pool table|pool-table|arcade/i.test(river)) throw new Error('river extra amenity');
  if (!/brick fireplace/i.test(ranch) || !/detached casita/i.test(ranch) || !/pool-table/i.test(ranch)) throw new Error('ranch rooms');
  if (!/arcade/i.test(ranch) || !/theater seating/i.test(ranch) || !/pergola/i.test(ranch) || !/hot tub/i.test(ranch)) {
    throw new Error('ranch game or spa');
  }
  if (!/patio and porch wash/i.test(ranch)) throw new Error('ranch patio');
  if (/\bsauna\b|septic|ev charger|river ?front/i.test(ranch)) throw new Error('ranch extra amenity');
  if (!/stone fireplace/i.test(lindon) || !/coffee station/i.test(lindon) || !/barbecue grill/i.test(lindon)) {
    throw new Error('lindon rooms');
  }
  if (!/covered front porch/i.test(lindon) || !/baseboards/i.test(lindon) || !/vents/i.test(lindon) || !/blinds/i.test(lindon)) {
    throw new Error('lindon detail');
  }
  if (/\bhot tub\b|\bsauna\b|septic|ev charger|game room/i.test(lindon)) throw new Error('lindon extra amenity');
  if (STARTERS.lindon.some((task) => task.category === 'spa_sauna_purge')) throw new Error('lindon spa category');
  if (!STARTERS.river.some((task) => task.category === 'spa_sauna_purge' && /sauna/i.test(task.label))) throw new Error('river sauna task');
  if (!STARTERS.ranch.some((task) => task.category === 'spa_sauna_purge' && /hot tub/i.test(task.label))) throw new Error('ranch tub task');
}

assertPacks();
