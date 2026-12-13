/**
 * Owner trash, recycling, wildlife-safe bins, and heavy-checkout overflow haul-out.
 *
 * Pickup weekday and recycling cadence start unset. Bin counts start at zero.
 * Nothing here guesses a municipal pickup day, a hauler, a fee, or a phone number.
 *
 * River is the Provo Canyon lodge: wildlife latch, Main Lodge, Recreation Wing,
 * heated game garage, and a winter snow berm at the driveway approach.
 * The Ranch is the Lindon foothills house: Main House, detached casita, and pergola patio.
 * Lindon is the Utah Valley house: kitchen and coffee station, grill, and porch.
 *
 * A session with hideLindon omits Lindon from the desk, the counts, the guest card,
 * and exports. Those saves leave Lindon schedules and haul-out rows already in Storage.
 */
import type { Reservation } from './api';
import { isConfirmedPacingStay } from './booking-pacing';
import { SLEEPS } from './house-stay';
import { addDays, eachNight, isRealDay, weekdayIndex } from './market/dates';
import { listStayNights } from './yoy-pace';

export const TRASH_STORAGE_KEY = 'uml-trash-curbside-v1';
export const TRASH_STATE_VERSION = 1;
export const TRASH_WINDOW_DAYS = 14;
export const TRASH_CHART_DAYS = 7;
/** A heavy checkout is this many nights or more. */
export const OVERFLOW_MIN_NIGHTS = 3;
/** Overflow watch starts when the next pickup is more than this many days away. */
export const OVERFLOW_GAP_DAYS = 2;

export const TRASH_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type TrashHouseId = (typeof TRASH_HOUSES)[number];

/** Sunday-first, matching Date.getUTCDay. */
export const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
export type WeekdayId = (typeof WEEKDAYS)[number];

export const RECYCLING_CADENCES = ['weekly', 'biweekly_even', 'biweekly_odd', 'none', 'unconfigured'] as const;
export type RecyclingCadence = (typeof RECYCLING_CADENCES)[number];

export const HAUL_KINDS = ['curbside_set_out', 'bins_pulled_back', 'overflow_extra_run', 'wildlife_latch_check'] as const;
export type HaulKind = (typeof HAUL_KINDS)[number];

export const PICKUP_UNCONFIGURED_LINE = 'Check host check-in message for pickup day';

export const HOUSE_LABEL: Record<TrashHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<TrashHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const WEEKDAY_LABEL: Record<WeekdayId, string> = {
  sun: 'Sunday',
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
};

export const WEEKDAY_SHORT: Record<WeekdayId, string> = {
  sun: 'Sun',
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
};

export const RECYCLING_LABEL: Record<RecyclingCadence, string> = {
  weekly: 'Weekly',
  biweekly_even: 'Even ISO weeks',
  biweekly_odd: 'Odd ISO weeks',
  none: 'No recycling bin',
  unconfigured: 'Not set',
};

export const HAUL_LABEL: Record<HaulKind, string> = {
  curbside_set_out: 'Bins set out',
  bins_pulled_back: 'Bins pulled back',
  overflow_extra_run: 'Overflow run',
  wildlife_latch_check: 'Latch checked',
};

const HOUSE_GUIDANCE: Record<TrashHouseId, string> = {
  river:
    'Latch every lid. Canyon wildlife can open an unlatched lid, so keep the wildlife latch on for the Provo Canyon set-out. Pull bins from the Main Lodge, the Recreation Wing, and the heated game garage. In winter, clear the snow berm near the driveway approach before the bins go out.',
  ranch:
    'Stage bins on the Lindon foothills curb. Pull bins from the Main House and the detached casita, and sweep the pergola patio before checkout. A reunion checkout can need an extra overflow bin when bags will sit until the next configured pickup.',
  lindon:
    'Stage garbage and recycling on the Utah Valley residential curb. Sweep bags from the kitchen and coffee station and from the grill and porch before checkout.',
};

const HOUSE_AREA: Record<TrashHouseId, string> = {
  river: 'Provo Canyon. Main Lodge, Recreation Wing, and heated game garage.',
  ranch: 'Lindon foothills. Main House, detached casita, and pergola patio.',
  lindon: 'Utah Valley. Kitchen and coffee station, grill, and porch.',
};

const NOTE_LIMIT = 280;
const MAX_LOG = 400;
const BIN_MAX = 10;

export type HouseBinSchedule = {
  house: TrashHouseId;
  pickupDay: WeekdayId | null;
  recyclingCadence: RecyclingCadence;
  trashBinCount: number;
  recyclingBinCount: number;
  wildlifeLatchRequired: boolean;
  placementNote: string;
  winterBermNote: string;
};

export type HaulLogEntry = {
  id: string;
  house: TrashHouseId;
  kind: HaulKind;
  dateIso: string;
  note: string;
};

export type TrashState = {
  version: typeof TRASH_STATE_VERSION;
  schedules: HouseBinSchedule[];
  log: HaulLogEntry[];
};

export type SchedulePatch = {
  pickupDay?: WeekdayId | null;
  recyclingCadence?: RecyclingCadence;
  trashBinCount?: number;
  recyclingBinCount?: number;
  wildlifeLatchRequired?: boolean;
  placementNote?: string;
  winterBermNote?: string;
};

export type HaulDraft = {
  house: TrashHouseId;
  kind: HaulKind;
  dateIso: string;
  note?: string;
};

export type TrashRefusal = 'hidden' | 'invalid';

export type TrashWriteResult =
  | { ok: true; state: TrashState }
  | { ok: false; reason: TrashRefusal; state: TrashState };

export type HaulWriteResult =
  | { ok: true; state: TrashState; id: string }
  | { ok: false; reason: TrashRefusal; state: TrashState };

export type CheckoutTiming = 'before' | 'after' | 'on' | 'unconfigured';

export type CheckoutLoadRow = {
  stayId: string;
  house: TrashHouseId;
  checkIn: string;
  checkOut: string;
  nights: number;
  pickupDay: WeekdayId | null;
  daysUntilPickup: number | null;
  nextPickup: string | null;
  timing: CheckoutTiming;
  overflowWatch: boolean;
};

export type HouseCheckoutCount = {
  house: TrashHouseId;
  label: string;
  checkouts: number;
  overflow: number;
};

export type CheckoutLoadReport = {
  todayIso: string;
  throughIso: string;
  windowDays: typeof TRASH_WINDOW_DAYS;
  hideLindon: boolean;
  rows: CheckoutLoadRow[];
  overflow: CheckoutLoadRow[];
  counts: HouseCheckoutCount[];
};

export type CurbsideBar = {
  iso: string;
  weekday: WeekdayId;
  short: string;
  checkouts: number;
  overflow: number;
  pickup: boolean;
  recycling: boolean;
};

/** A Storage object. The desk passes the browser store. Tests pass an in-memory store. */
export type TrashStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type TrashViewOptions = {
  hideLindon?: boolean;
  todayIso?: string;
  reservations?: readonly Reservation[];
};

const RECYCLING_SENTENCE: Record<RecyclingCadence, (day: string) => string> = {
  unconfigured: () => 'Recycling cadence is not on file yet.',
  none: () => 'No recycling bin is on file for this house.',
  weekly: (day) => `Recycling cadence on file: every week, on ${day}.`,
  biweekly_even: (day) => `Recycling cadence on file: even ISO weeks, on ${day}.`,
  biweekly_odd: (day) => `Recycling cadence on file: odd ISO weeks, on ${day}.`,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isHouse(value: unknown): value is TrashHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isWeekday(value: unknown): value is WeekdayId {
  return typeof value === 'string' && (WEEKDAYS as readonly string[]).includes(value);
}

function isCadence(value: unknown): value is RecyclingCadence {
  return typeof value === 'string' && (RECYCLING_CADENCES as readonly string[]).includes(value);
}

function isHaulKind(value: unknown): value is HaulKind {
  return typeof value === 'string' && (HAUL_KINDS as readonly string[]).includes(value);
}

function isLindonRecord(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && value.house === 'lindon';
}

export function visibleTrashHouses(hideLindon = false): TrashHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...TRASH_HOUSES];
}

export function publishedSleeps(house: TrashHouseId): number {
  return SLEEPS[house];
}

export function houseAreaLine(house: TrashHouseId): string {
  return isHouse(house) ? HOUSE_AREA[house] : '';
}

export function defaultSchedule(house: TrashHouseId): HouseBinSchedule {
  return {
    house,
    pickupDay: null,
    recyclingCadence: 'unconfigured',
    trashBinCount: 0,
    recyclingBinCount: 0,
    wildlifeLatchRequired: house === 'river',
    placementNote: '',
    winterBermNote: '',
  };
}

export function emptyTrashState(): TrashState {
  return {
    version: TRASH_STATE_VERSION,
    schedules: TRASH_HOUSES.map((house) => defaultSchedule(house)),
    log: [],
  };
}

function tidy(text: string, limit: number): string {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= limit) return collapsed;
  return collapsed.slice(0, limit).trim();
}

function usableNote(text: string): boolean {
  if (/^[=+\-@]/.test(text)) return true;
  return text.length >= 3 && /[A-Za-z]/.test(text);
}

function stripSecrets(raw: string): string {
  const patterns = [
    /\binstantly\s+book\b/gi,
    /\bbook\s+now\b/gi,
    /\bpay\s+now\b/gi,
    /\bwe\s+will\s+charge\b/gi,
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    /\b(?:\d{4}[ -]?){3}\d{4}\b/g,
    /\b\d{13,19}\b/g,
    /\b\d{3}-\d{2}-\d{4}\b/g,
    /\b801[-.\s]?\d{3}[-.\s]?\d{4}\b/g,
    /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
    /\b\d[\d,]*(?:\.\d{2})?\s*dollars\b/gi,
    /\b(?:usd|dollars)\s*\$?\s*\d[\d,]*/gi,
    /\bfees?\b/gi,
    /\b(?:door|lock|gate|entry|lockbox|garage|keypad)\s+(?:codes?|pins?|passcodes?)\s*(?:is|of|:|=|#)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{1,24}/gi,
    /\bpin\s*(?:is|:|=|#)?\s*\d{3,12}\b/gi,
    /\b(?:wi-?fi|wifi|wireless)\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
    /\$/g,
  ];
  let next = raw;
  for (const pattern of patterns) next = next.replace(pattern, ' ');
  return next;
}

function stripFalseAmenities(house: TrashHouseId, text: string): string {
  let next = text;
  if (house === 'river') next = next.replace(/\bfenced yards?\b/gi, ' ');
  if (house !== 'river') next = next.replace(/\bcanyon wildlife\b/gi, ' ');
  if (house === 'ranch' || house === 'lindon') {
    next = next.replace(/\bsaunas?\b/gi, ' ');
    next = next.replace(/\bseptic\b/gi, ' ');
    next = next.replace(/\bev chargers?\b/gi, ' ');
  }
  if (house === 'ranch') next = next.replace(/\briver ?frontage\b|\briverfront\b/gi, ' ');
  if (house === 'lindon') next = next.replace(/\bhot tubs?\b/gi, ' ');
  if (house !== 'ranch') next = next.replace(/\bcasitas?\b/gi, ' ');
  if (house !== 'lindon') next = next.replace(/\bcoffee stations?\b/gi, ' ');
  return next;
}

/** Drop door codes, Wi-Fi passwords, gate PINs, SSNs, cards, phones, emails, fees, and booking lines. */
export function scrubTrashNote(raw: string, house?: TrashHouseId, limit = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let next = stripSecrets(raw.slice(0, 4000));
  if (house && isHouse(house)) next = stripFalseAmenities(house, next);
  const text = tidy(next, limit);
  return usableNote(text) ? text : '';
}

export function trashCopyIsClean(text: string): boolean {
  if (typeof text !== 'string' || text.trim() === '') return false;
  if (text.includes('$') || text.includes('@')) return false;
  if (/\b801[-.\s]?\d{3}/.test(text)) return false;
  if (/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(text)) return false;
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(text)) return false;
  if (/\b(?:door|gate)\s+(?:code|pin)\b/i.test(text)) return false;
  if (/\b(?:wi-?fi|wifi)\s+password\b/i.test(text)) return false;
  if (/\b(?:book now|instantly book|pay now|we will charge)\b/i.test(text)) return false;
  if (/\b\d{4}(?:\s+\d{4}){3}\b/.test(text)) return false;
  return true;
}

function textForbidden(house: TrashHouseId, text: string): boolean {
  if (!trashCopyIsClean(text)) return true;
  if (house === 'river' && /\bfenced yards?\b/i.test(text)) return true;
  if (house === 'ranch' && /\b(?:sauna|septic|riverfront)\b/i.test(text)) return true;
  if (house === 'ranch' && /\briver ?frontage\b/i.test(text)) return true;
  if ((house === 'ranch' || house === 'lindon') && /\bev chargers?\b/i.test(text)) return true;
  if (house === 'lindon' && /\b(?:sauna|septic|hot tub)\b/i.test(text)) return true;
  if (house !== 'river' && /\bcanyon wildlife\b/i.test(text)) return true;
  if (house !== 'ranch' && /\bcasitas?\b/i.test(text)) return true;
  if (house !== 'lindon' && /\bcoffee stations?\b/i.test(text)) return true;
  return false;
}

function parseWeekday(value: unknown): WeekdayId | null {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') return null;
  const token = value.trim().toLowerCase();
  if (token === '' || token === 'unconfigured' || token === 'unset') return null;
  if (isWeekday(token)) return token;
  const byLabel = WEEKDAYS.find((day) => WEEKDAY_LABEL[day].toLowerCase() === token);
  return byLabel ?? null;
}

function binOrZero(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > BIN_MAX) return 0;
  return value;
}

function validBin(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= BIN_MAX;
}

function parseSchedule(value: unknown): HouseBinSchedule | null {
  if (!isRecord(value) || !isHouse(value.house)) return null;
  const house = value.house;
  const pickupRaw = value.pickupDay;
  const pickupDay = pickupRaw == null || pickupRaw === '' ? null : parseWeekday(pickupRaw);
  return {
    house,
    pickupDay,
    recyclingCadence: isCadence(value.recyclingCadence) ? value.recyclingCadence : 'unconfigured',
    trashBinCount: binOrZero(value.trashBinCount),
    recyclingBinCount: binOrZero(value.recyclingBinCount),
    wildlifeLatchRequired: typeof value.wildlifeLatchRequired === 'boolean' ? value.wildlifeLatchRequired : house === 'river',
    placementNote: scrubTrashNote(typeof value.placementNote === 'string' ? value.placementNote : '', house),
    winterBermNote: scrubTrashNote(typeof value.winterBermNote === 'string' ? value.winterBermNote : '', house),
  };
}

function parseLog(value: unknown): HaulLogEntry | null {
  if (!isRecord(value) || !isHouse(value.house) || !isHaulKind(value.kind)) return null;
  const dateIso = typeof value.dateIso === 'string' ? value.dateIso.trim() : '';
  if (!isRealDay(dateIso)) return null;
  const id = typeof value.id === 'string' ? value.id.trim() : '';
  if (!/^[a-z0-9][a-z0-9:_-]{0,80}$/.test(id) || !id.startsWith(`${value.house}:`)) return null;
  return {
    id,
    house: value.house,
    kind: value.kind,
    dateIso,
    note: scrubTrashNote(typeof value.note === 'string' ? value.note : '', value.house),
  };
}

function compareLog(a: HaulLogEntry, b: HaulLogEntry): number {
  if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function sanitizeTrashState(input: unknown): TrashState {
  const record = isRecord(input) ? input : {};
  const schedules = new Map<TrashHouseId, HouseBinSchedule>();
  const rawSchedules = Array.isArray(record.schedules) ? record.schedules : [];
  for (const entry of rawSchedules) {
    const schedule = parseSchedule(entry);
    if (schedule) schedules.set(schedule.house, schedule);
  }
  const seen = new Set<string>();
  const log: HaulLogEntry[] = [];
  const rawLog = Array.isArray(record.log) ? record.log : [];
  for (const entry of rawLog) {
    const row = parseLog(entry);
    if (!row || seen.has(row.id)) continue;
    seen.add(row.id);
    log.push(row);
  }
  log.sort(compareLog);
  return {
    version: TRASH_STATE_VERSION,
    schedules: TRASH_HOUSES.map((house) => schedules.get(house) ?? defaultSchedule(house)),
    log: log.slice(-MAX_LOG),
  };
}

export function projectTrashState(state: TrashState | null | undefined, opts?: { hideLindon?: boolean }): TrashState {
  const clean = sanitizeTrashState(state ?? emptyTrashState());
  if (opts?.hideLindon !== true) return clean;
  return {
    version: TRASH_STATE_VERSION,
    schedules: clean.schedules.filter((row) => row.house !== 'lindon'),
    log: clean.log.filter((row) => row.house !== 'lindon'),
  };
}

function failWrite(state: TrashState, reason: TrashRefusal, opts?: { hideLindon?: boolean }): TrashWriteResult {
  return { ok: false, reason, state: projectTrashState(state, opts) };
}

export function updateSchedule(
  state: TrashState,
  house: TrashHouseId,
  patch: SchedulePatch,
  opts?: { hideLindon?: boolean },
): TrashWriteResult {
  const clean = sanitizeTrashState(state);
  if (!isHouse(house)) return failWrite(clean, 'invalid', opts);
  if (opts?.hideLindon === true && house === 'lindon') return failWrite(clean, 'hidden', opts);
  const current = clean.schedules.find((row) => row.house === house) ?? defaultSchedule(house);
  const next: HouseBinSchedule = { ...current };
  if (patch.pickupDay !== undefined) {
    if (patch.pickupDay !== null && !isWeekday(patch.pickupDay)) return failWrite(clean, 'invalid', opts);
    next.pickupDay = patch.pickupDay;
  }
  if (patch.recyclingCadence !== undefined) {
    if (!isCadence(patch.recyclingCadence)) return failWrite(clean, 'invalid', opts);
    next.recyclingCadence = patch.recyclingCadence;
  }
  if (patch.trashBinCount !== undefined) {
    if (!validBin(patch.trashBinCount)) return failWrite(clean, 'invalid', opts);
    next.trashBinCount = patch.trashBinCount;
  }
  if (patch.recyclingBinCount !== undefined) {
    if (!validBin(patch.recyclingBinCount)) return failWrite(clean, 'invalid', opts);
    next.recyclingBinCount = patch.recyclingBinCount;
  }
  if (patch.wildlifeLatchRequired !== undefined) {
    if (typeof patch.wildlifeLatchRequired !== 'boolean') return failWrite(clean, 'invalid', opts);
    next.wildlifeLatchRequired = patch.wildlifeLatchRequired;
  }
  if (patch.placementNote !== undefined) next.placementNote = scrubTrashNote(patch.placementNote, house);
  if (patch.winterBermNote !== undefined) next.winterBermNote = scrubTrashNote(patch.winterBermNote, house);
  const schedules = clean.schedules.map((row) => (row.house === house ? next : row));
  return { ok: true, state: projectTrashState({ version: TRASH_STATE_VERSION, schedules, log: clean.log }, opts) };
}

function nextLogId(log: readonly HaulLogEntry[], house: TrashHouseId, kind: HaulKind, dateIso: string): string {
  const base = `${house}:${kind}:${dateIso}`;
  const taken = new Set(log.map((row) => row.id));
  let n = 1;
  while (taken.has(`${base}:${n}`)) n += 1;
  return `${base}:${n}`;
}

export function logHaul(state: TrashState, draft: HaulDraft, opts?: { hideLindon?: boolean }): HaulWriteResult {
  const clean = sanitizeTrashState(state);
  if (!isHouse(draft.house) || !isHaulKind(draft.kind) || !isRealDay(draft.dateIso)) {
    return { ok: false, reason: 'invalid', state: projectTrashState(clean, opts) };
  }
  if (opts?.hideLindon === true && draft.house === 'lindon') {
    return { ok: false, reason: 'hidden', state: projectTrashState(clean, opts) };
  }
  const id = nextLogId(clean.log, draft.house, draft.kind, draft.dateIso);
  const entry: HaulLogEntry = {
    id,
    house: draft.house,
    kind: draft.kind,
    dateIso: draft.dateIso,
    note: scrubTrashNote(draft.note ?? '', draft.house),
  };
  const log = [...clean.log, entry].sort(compareLog).slice(-MAX_LOG);
  const next = projectTrashState({ version: TRASH_STATE_VERSION, schedules: clean.schedules, log }, opts);
  return { ok: true, state: next, id };
}

function joinList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

export function trashDeskLead(hideLindon = false): string {
  const names = visibleTrashHouses(hideLindon).map((house) => `${HOUSE_LABEL[house]} (sleeps ${publishedSleeps(house)})`);
  return `Curbside trash, recycling, wildlife-safe bins, and overflow haul-out for ${joinList(names)}. Pickup weekday and recycling cadence stay unset until you enter the real schedule. Bin counts stay at zero until you enter them.`;
}

function pickupSentence(schedule: HouseBinSchedule): string {
  if (schedule.pickupDay == null) return `${PICKUP_UNCONFIGURED_LINE}.`;
  return `Pickup weekday on file: ${WEEKDAY_LABEL[schedule.pickupDay]}.`;
}

function binSentence(schedule: HouseBinSchedule): string {
  const trash = schedule.trashBinCount === 0 ? 'Trash bin count is not entered yet.' : `Trash bins on file: ${schedule.trashBinCount}.`;
  const recycling =
    schedule.recyclingBinCount === 0 ? 'Recycling bin count is not entered yet.' : `Recycling bins on file: ${schedule.recyclingBinCount}.`;
  return `${trash} ${recycling}`;
}

function safeCard(house: TrashHouseId, schedule: HouseBinSchedule): string {
  const day = schedule.pickupDay ? WEEKDAY_LABEL[schedule.pickupDay] : 'the pickup weekday';
  return [
    `${HOUSE_LABEL[house]}.`,
    `Published sleep count: ${publishedSleeps(house)}.`,
    pickupSentence(schedule),
    RECYCLING_SENTENCE[schedule.recyclingCadence](day),
    binSentence(schedule),
    HOUSE_GUIDANCE[house],
  ].join('\n');
}

export function buildGuestTrashCard(
  house: TrashHouseId,
  config: HouseBinSchedule,
  opts?: { hideLindon?: boolean },
): string {
  if (!isHouse(house)) return '';
  if (opts?.hideLindon === true && house === 'lindon') return '';
  const schedule = parseSchedule(config) ?? defaultSchedule(house);
  const aligned = schedule.house === house ? schedule : defaultSchedule(house);
  const base = safeCard(house, aligned);
  const notes = [aligned.placementNote, aligned.winterBermNote].filter((note) => note.length > 0);
  const full = notes.length > 0 ? `${base}\n${notes.join('\n')}` : base;
  if (textForbidden(house, full)) return base;
  return full;
}

function daysUntilWeekday(iso: string, pickup: WeekdayId): number {
  const from = weekdayIndex(iso);
  const to = WEEKDAYS.indexOf(pickup);
  return (to - from + 7) % 7;
}

function timingFor(checkoutIso: string, pickup: WeekdayId | null): Pick<CheckoutLoadRow, 'timing' | 'daysUntilPickup' | 'nextPickup'> {
  if (pickup == null) return { timing: 'unconfigured', daysUntilPickup: null, nextPickup: null };
  const daysUntilPickup = daysUntilWeekday(checkoutIso, pickup);
  const nextPickup = addDays(checkoutIso, daysUntilPickup);
  if (daysUntilPickup === 0) return { timing: 'on', daysUntilPickup, nextPickup };
  const before = weekdayIndex(checkoutIso) < WEEKDAYS.indexOf(pickup);
  return { timing: before ? 'before' : 'after', daysUntilPickup, nextPickup };
}

function scheduleFor(state: TrashState, house: TrashHouseId): HouseBinSchedule {
  return state.schedules.find((row) => row.house === house) ?? defaultSchedule(house);
}

function asHouse(value: unknown): TrashHouseId | null {
  if (typeof value !== 'string') return null;
  const id = value.trim().toLowerCase();
  return isHouse(id) ? id : null;
}

function cleanStayId(value: unknown, fallback: string): string {
  if (typeof value === 'string' && /^[A-Za-z0-9:_-]{1,80}$/.test(value.trim())) return value.trim();
  return fallback;
}

function emptyReport(todayIso: string, hideLindon: boolean): CheckoutLoadReport {
  const today = isRealDay(todayIso) ? todayIso : '';
  return {
    todayIso: today,
    throughIso: today ? addDays(today, TRASH_WINDOW_DAYS) : '',
    windowDays: TRASH_WINDOW_DAYS,
    hideLindon,
    rows: [],
    overflow: [],
    counts: visibleTrashHouses(hideLindon).map((house) => ({
      house,
      label: HOUSE_LABEL[house],
      checkouts: 0,
      overflow: 0,
    })),
  };
}

export function checkoutLoad(
  state: TrashState,
  reservations?: readonly Reservation[],
  opts?: { hideLindon?: boolean; todayIso?: string },
): CheckoutLoadReport {
  const hideLindon = opts?.hideLindon === true;
  const todayIso = opts?.todayIso ?? '';
  if (!isRealDay(todayIso)) return emptyReport(todayIso, hideLindon);
  const throughIso = addDays(todayIso, TRASH_WINDOW_DAYS);
  const view = projectTrashState(state, { hideLindon });
  const visible = new Set(visibleTrashHouses(hideLindon));
  const rows: CheckoutLoadRow[] = [];
  for (const candidate of Array.isArray(reservations) ? reservations : []) {
    if (!isRecord(candidate)) continue;
    if (candidate.status != null && typeof candidate.status !== 'string') continue;
    const status = typeof candidate.status === 'string' ? candidate.status : undefined;
    if (!isConfirmedPacingStay(status)) continue;
    const house = asHouse(candidate.propertyId);
    if (!house || !visible.has(house)) continue;
    const checkIn = typeof candidate.checkIn === 'string' ? candidate.checkIn : '';
    const checkOut = typeof candidate.checkOut === 'string' ? candidate.checkOut : '';
    const nights = listStayNights(checkIn, checkOut);
    if (!nights) continue;
    if (checkOut < todayIso || checkOut > throughIso) continue;
    const pickupDay = scheduleFor(view, house).pickupDay;
    const timing = timingFor(checkOut, pickupDay);
    const overflowWatch =
      pickupDay != null && nights.length >= OVERFLOW_MIN_NIGHTS && (timing.daysUntilPickup ?? 0) > OVERFLOW_GAP_DAYS;
    rows.push({
      stayId: cleanStayId(candidate.id, `stay:${house}:${checkIn}:${checkOut}`),
      house,
      checkIn,
      checkOut,
      nights: nights.length,
      pickupDay,
      daysUntilPickup: timing.daysUntilPickup,
      nextPickup: timing.nextPickup,
      timing: timing.timing,
      overflowWatch,
    });
  }
  rows.sort((a, b) => {
    if (a.checkOut !== b.checkOut) return a.checkOut < b.checkOut ? -1 : 1;
    const houseDelta = TRASH_HOUSES.indexOf(a.house) - TRASH_HOUSES.indexOf(b.house);
    if (houseDelta !== 0) return houseDelta;
    return a.stayId < b.stayId ? -1 : a.stayId > b.stayId ? 1 : 0;
  });
  const overflow = rows.filter((row) => row.overflowWatch);
  const counts = visibleTrashHouses(hideLindon).map((house) => ({
    house,
    label: HOUSE_LABEL[house],
    checkouts: rows.filter((row) => row.house === house).length,
    overflow: rows.filter((row) => row.house === house && row.overflowWatch).length,
  }));
  return { todayIso, throughIso, windowDays: TRASH_WINDOW_DAYS, hideLindon, rows, overflow, counts };
}

export function checkoutLoadLine(row: CheckoutLoadRow): string {
  const who = HOUSE_PILL[row.house];
  if (row.timing === 'unconfigured' || row.daysUntilPickup == null || row.pickupDay == null) {
    return `${who} checkout ${row.checkOut} is ${row.nights} nights. Pickup weekday is not set, so this desk does not call an overflow haul.`;
  }
  if (row.timing === 'on') {
    return `${who} checkout ${row.checkOut} falls on the ${WEEKDAY_LABEL[row.pickupDay]} pickup.`;
  }
  const side = row.timing === 'before' ? 'before' : 'after';
  const watch = row.overflowWatch ? ' Overflow haul watch.' : '';
  return `${who} checkout ${row.checkOut} falls ${side} the ${WEEKDAY_LABEL[row.pickupDay]} pickup and is ${row.daysUntilPickup} days before the next pickup.${watch}`;
}

function isoWeekNumber(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const dayNr = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNr + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const firstDay = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDay + 3);
  return 1 + Math.round((date.getTime() - firstThursday.getTime()) / 604800000);
}

function recyclingOn(schedule: HouseBinSchedule, iso: string): boolean {
  if (schedule.pickupDay == null) return false;
  if (weekdayIndex(iso) !== WEEKDAYS.indexOf(schedule.pickupDay)) return false;
  if (schedule.recyclingCadence === 'weekly') return true;
  if (schedule.recyclingCadence === 'biweekly_even') return isoWeekNumber(iso) % 2 === 0;
  if (schedule.recyclingCadence === 'biweekly_odd') return isoWeekNumber(iso) % 2 === 1;
  return false;
}

export function curbsideWeek(input: {
  state: TrashState;
  reservations?: readonly Reservation[];
  house: TrashHouseId;
  todayIso: string;
  hideLindon?: boolean;
}): CurbsideBar[] {
  if (!isHouse(input.house) || !isRealDay(input.todayIso)) return [];
  if (input.hideLindon === true && input.house === 'lindon') return [];
  const report = checkoutLoad(input.state, input.reservations, {
    hideLindon: input.hideLindon,
    todayIso: input.todayIso,
  });
  const schedule = scheduleFor(projectTrashState(input.state, { hideLindon: input.hideLindon }), input.house);
  return eachNight(input.todayIso, TRASH_CHART_DAYS).map((iso) => {
    const weekday = WEEKDAYS[weekdayIndex(iso)] ?? 'sun';
    const dayRows = report.rows.filter((row) => row.house === input.house && row.checkOut === iso);
    return {
      iso,
      weekday,
      short: WEEKDAY_SHORT[weekday],
      checkouts: dayRows.length,
      overflow: dayRows.filter((row) => row.overflowWatch).length,
      pickup: schedule.pickupDay === weekday,
      recycling: recyclingOn(schedule, iso),
    };
  });
}

export function escapeTrashCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportTrashLogCsv(state: TrashState, opts?: { hideLindon?: boolean }): string {
  const view = projectTrashState(state, opts);
  const lines = ['house,date,kind,note'];
  for (const row of view.log) {
    lines.push([row.house, row.dateIso, row.kind, row.note].map((cell) => escapeTrashCsvCell(cell)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportTrashStateJson(state: TrashState, opts?: TrashViewOptions): string {
  const hideLindon = opts?.hideLindon === true;
  const view = projectTrashState(state, { hideLindon });
  const today = opts?.todayIso && isRealDay(opts.todayIso) ? opts.todayIso : null;
  const load = today ? checkoutLoad(view, opts?.reservations, { hideLindon, todayIso: today }) : null;
  const body = {
    version: TRASH_STATE_VERSION,
    partnerView: hideLindon,
    today,
    schedules: view.schedules.map((row) => ({
      house: row.house,
      label: HOUSE_LABEL[row.house],
      sleeps: publishedSleeps(row.house),
      pickupDay: row.pickupDay,
      recyclingCadence: row.recyclingCadence,
      trashBinCount: row.trashBinCount,
      recyclingBinCount: row.recyclingBinCount,
      wildlifeLatchRequired: row.wildlifeLatchRequired,
      placementNote: row.placementNote,
      winterBermNote: row.winterBermNote,
    })),
    log: view.log.map((row) => ({
      id: row.id,
      house: row.house,
      kind: row.kind,
      dateIso: row.dateIso,
      note: row.note,
    })),
    checkoutLoad: load
      ? {
          todayIso: load.todayIso,
          throughIso: load.throughIso,
          windowDays: load.windowDays,
          counts: load.counts,
          overflow: load.overflow,
          rows: load.rows,
        }
      : null,
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

function readRaw(store: TrashStore): string | null {
  try {
    const value = store.getItem(TRASH_STORAGE_KEY);
    return typeof value === 'string' ? value : null;
  } catch {
    return null;
  }
}

function parseStored(raw: string | null): TrashState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    return sanitizeTrashState(parsed);
  } catch {
    return null;
  }
}

function rawLindonParts(raw: string | null): { schedules: Record<string, unknown>[]; log: Record<string, unknown>[] } {
  if (!raw) return { schedules: [], log: [] };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return { schedules: [], log: [] };
    const schedules = Array.isArray(parsed.schedules) ? parsed.schedules.filter(isLindonRecord).map((row) => ({ ...row })) : [];
    const log = Array.isArray(parsed.log) ? parsed.log.filter(isLindonRecord).map((row) => ({ ...row })) : [];
    return { schedules, log };
  } catch {
    return { schedules: [], log: [] };
  }
}

export function loadTrashState(store: TrashStore, opts?: { hideLindon?: boolean }): TrashState {
  return projectTrashState(parseStored(readRaw(store)) ?? emptyTrashState(), opts);
}

export function saveTrashState(store: TrashStore, state: TrashState, opts?: { hideLindon?: boolean }): void {
  const hide = opts?.hideLindon === true;
  const clean = projectTrashState(state, { hideLindon: hide });
  const hidden = hide ? rawLindonParts(readRaw(store)) : { schedules: [], log: [] };
  const payload = {
    version: TRASH_STATE_VERSION,
    schedules: hide ? [...clean.schedules, ...hidden.schedules] : clean.schedules,
    log: hide ? [...clean.log, ...hidden.log] : clean.log,
  };
  try {
    store.setItem(TRASH_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}

function assertTrashDeskHonest(): void {
  if (WEEKDAYS.join() !== 'sun,mon,tue,wed,thu,fri,sat') throw new Error('weekday order');
  const state = emptyTrashState();
  if (state.log.length !== 0) throw new Error('haul log must start empty');
  for (const house of TRASH_HOUSES) {
    const schedule = state.schedules.find((row) => row.house === house);
    if (!schedule) throw new Error(`missing ${house}`);
    if (schedule.pickupDay !== null) throw new Error(`invented pickup ${house}`);
    if (schedule.recyclingCadence !== 'unconfigured') throw new Error(`invented cadence ${house}`);
    if (schedule.trashBinCount !== 0 || schedule.recyclingBinCount !== 0) throw new Error(`invented bins ${house}`);
    if (schedule.placementNote !== '' || schedule.winterBermNote !== '') throw new Error(`invented note ${house}`);
    if (schedule.wildlifeLatchRequired !== (house === 'river')) throw new Error(`latch default ${house}`);
    if (publishedSleeps(house) !== SLEEPS[house]) throw new Error(`sleeps ${house}`);
    const card = buildGuestTrashCard(house, schedule);
    const area = houseAreaLine(house);
    if (!card.includes(PICKUP_UNCONFIGURED_LINE)) throw new Error(`pickup line ${house}`);
    if (!card.includes(String(SLEEPS[house]))) throw new Error(`sleeps line ${house}`);
    if (textForbidden(house, card) || !trashCopyIsClean(card)) throw new Error(`copy ${house}`);
    if (textForbidden(house, area)) throw new Error(`area ${house}`);
    if (/\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/.test(card)) throw new Error(`weekday ${house}`);
  }
  const river = buildGuestTrashCard('river', scheduleOrThrow(state, 'river'));
  if (!/Main Lodge/.test(river) || !/Recreation Wing/.test(river) || !/game garage/i.test(river) || !/snow berm/i.test(river)) {
    throw new Error('river guidance');
  }
  if (/fenced yard/i.test(river)) throw new Error('river yard');
  const ranch = buildGuestTrashCard('ranch', scheduleOrThrow(state, 'ranch'));
  if (!/casita/i.test(ranch) || !/pergola/i.test(ranch) || !/Lindon foothills/.test(ranch)) throw new Error('ranch guidance');
  if (/\b(?:sauna|septic|riverfront|ev charger)\b/i.test(ranch)) throw new Error('ranch amenity');
  const lindon = buildGuestTrashCard('lindon', scheduleOrThrow(state, 'lindon'));
  if (!/coffee station/i.test(lindon) || !/grill/i.test(lindon) || !/porch/i.test(lindon)) throw new Error('lindon guidance');
  if (/\b(?:hot tub|sauna|septic|ev charger)\b/i.test(lindon)) throw new Error('lindon amenity');
}

function scheduleOrThrow(state: TrashState, house: TrashHouseId): HouseBinSchedule {
  const schedule = state.schedules.find((row) => row.house === house);
  if (!schedule) throw new Error(`missing ${house}`);
  return schedule;
}

assertTrashDeskHonest();
