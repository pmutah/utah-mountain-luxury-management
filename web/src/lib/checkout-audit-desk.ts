/**
 * Owner guest check-out inspection, utility reset, and clean-departure sign-off.
 *
 * River House is the Provo Canyon lodge: Main Lodge and Rec Wing windows,
 * a hot tub, a barrel sauna, a heated game garage, 3 EV chargers, and a canyon
 * bear-safe trash bin. It has no fenced yard, pool table, or arcade.
 * Ranch House is the foothill house: a detached casita, a pergola hot tub, a
 * game room with a pool table and arcade, a brick fireplace, and a fenced yard.
 * It has no barrel sauna, septic, EV charger, or direct riverbank.
 * Lindon House is Brandon's house: a covered porch, a stone fireplace, a
 * kitchen coffee station, and a fenced yard. It has no hot tub, barrel sauna,
 * game room, septic, or EV charger.
 *
 * The inspection log starts empty. Departures come only from reservations
 * passed in. Cancelled stays stay off the queue. Day math is whole UTC days:
 * the last 14 days and the next 7 days. A checkout 0–3 days ago with no clean
 * sign-off is claim-window urgent. A partner session passes hideLindon.
 * Saves and resets in that mode put existing Lindon rows back unchanged and
 * refuse edits aimed at that house. This desk does not split partner money.
 *
 * Persistence uses a Storage adapter under `uml-checkout-audit-v1`.
 */
import type { Reservation } from './api';
import { isRealDay } from './market/dates';

export const CHECKOUT_STORAGE_KEY = 'uml-checkout-audit-v1';
export const CHECKOUT_VERSION = 1;
export const CHECKOUT_PAST_DAYS = 14;
export const CHECKOUT_FUTURE_DAYS = 7;
export const CHECKOUT_URGENT_DAYS = 3;
export const CHECKOUT_BRIEF_TITLE = 'Post-Checkout Sign-Off Brief';
export const CHECKOUT_PRIVACY_LINE =
  'Leave door codes, lockbox PINs, Wi-Fi passwords, phone numbers, and prices out of notes.';

const NOTE_LIMIT = 400;
const GUEST_LIMIT = 80;
const SOURCE_LIMIT = 40;
const MAX_INSPECTIONS = 200;
const MS_PER_DAY = 86_400_000;

export const CHECKOUT_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type CheckoutHouseId = (typeof CHECKOUT_HOUSES)[number];
export type CheckoutHouseFilter = 'all' | CheckoutHouseId;

export const DISPOSITIONS = ['in_progress', 'clean_signoff', 'hold_open_evidence'] as const;
export type CheckoutDisposition = (typeof DISPOSITIONS)[number];
export type CheckoutOrigin = 'reservation' | 'manual';

export const HOUSE_LABEL: Record<CheckoutHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<CheckoutHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const DISPOSITION_LABEL: Record<CheckoutDisposition, string> = {
  in_progress: 'In progress',
  clean_signoff: 'Clean sign-off',
  hold_open_evidence: 'Hold open for evidence',
};

const ID_RE = /^[a-z0-9][a-z0-9:-]{0,80}$/;

const EXCLUDED_STATUS = new Set([
  'cancelled',
  'canceled',
  'blocked',
  'declined',
  'inquiry',
  'requested',
  'request',
  'pending',
  'hold',
  'held',
  'expired',
  'draft',
]);

export type CheckoutItem = {
  id: string;
  label: string;
  detail: string;
};

export type InspectionLog = {
  id: string;
  house: CheckoutHouseId;
  origin: CheckoutOrigin;
  reservationId: string;
  guestLabel: string;
  checkOut: string;
  disposition: CheckoutDisposition;
  checks: string[];
  note: string;
  recordedOn: string;
};

export type CheckoutState = {
  version: 1;
  inspections: InspectionLog[];
};

export type StartAuditInput = {
  id?: string;
  reservationId?: string;
};

export type ManualWalkoffInput = {
  id?: string;
  house?: string;
  checkOut?: string;
  note?: string;
};

export type CheckoutRefusal =
  | 'hidden'
  | 'house'
  | 'date'
  | 'disposition'
  | 'item'
  | 'full'
  | 'not_found'
  | 'window'
  | 'status';

export type CheckoutWriteResult =
  | { ok: true; state: CheckoutState; id: string }
  | { ok: false; reason: CheckoutRefusal; state: CheckoutState };

export type CheckoutOptions = {
  hideLindon?: boolean;
  todayIso?: string;
  reservations?: readonly Reservation[] | null;
};

export type CheckoutQuery = CheckoutOptions & {
  house?: CheckoutHouseFilter;
};

export type CheckoutStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type PresentedItem = CheckoutItem & { token: string };

export type PresentedHouse = {
  house: CheckoutHouseId;
  token: string;
  label: string;
  setting: string;
  items: readonly PresentedItem[];
};

export type PresentedDeparture = {
  id: string;
  token: string;
  house: CheckoutHouseId;
  houseLabel: string;
  setting: string;
  guestLabel: string;
  source: string;
  checkIn: string;
  checkOut: string;
  daysSince: number;
  dayLabel: string;
  claimWindowUrgent: boolean;
  signedOff: boolean;
};

export type PresentedCheck = {
  id: string;
  token: string;
  label: string;
  done: boolean;
};

export type PresentedInspection = {
  id: string;
  token: string;
  house: CheckoutHouseId;
  houseLabel: string;
  setting: string;
  origin: CheckoutOrigin;
  reservationId: string;
  guestLabel: string;
  checkOut: string;
  disposition: CheckoutDisposition;
  dispositionLabel: string;
  note: string;
  recordedOn: string;
  checks: readonly PresentedCheck[];
  doneCount: number;
  itemCount: number;
};

export type CheckoutSummary = {
  departures: number;
  urgent: number;
  inspections: number;
  signoffs: number;
  holds: number;
  items: number;
};

export type CheckoutView = {
  asOf: string;
  partnerView: boolean;
  house: CheckoutHouseFilter;
  houses: CheckoutHouseId[];
  summary: CheckoutSummary;
  departures: PresentedDeparture[];
  walkthroughs: PresentedHouse[];
  inspections: PresentedInspection[];
  brief: string;
};

function item(id: string, label: string, detail: string): CheckoutItem {
  return Object.freeze({ id, label, detail });
}

function houseItems(rows: readonly CheckoutItem[]): readonly CheckoutItem[] {
  return Object.freeze(rows.map((row) => Object.freeze({ ...row })));
}

const CATALOG: Record<CheckoutHouseId, readonly CheckoutItem[]> = {
  river: houseItems([
    item(
      'river-doors',
      'Exterior doors and Main Lodge/Rec Wing windows locked',
      'Lock the exterior doors and confirm the Main Lodge and Rec Wing windows are locked.',
    ),
    item('river-thermo', 'Thermostat setback verified', 'Verify the thermostat setback after departure.'),
    item(
      'river-tub',
      'Hot tub cover latched and clarity checked',
      'Latch the hot tub cover and check water clarity.',
    ),
    item('river-sauna', 'Barrel sauna heater switched off', 'Switch the barrel sauna heater off.'),
    item('river-ev', '3 EV chargers holstered', 'Holster the 3 EV charger cables.'),
    item(
      'river-garage',
      'Heated game garage bay doors closed and clear',
      'Close the heated game garage bay doors and leave the bay clear.',
    ),
    item(
      'river-trash',
      'Trash and canyon bear-safe bin secured',
      'Secure the trash and the canyon bear-safe bin.',
    ),
    item('river-keys', 'Keys and remotes accounted for', 'Account for keys and remotes before the next arrival.'),
  ]),
  ranch: houseItems([
    item(
      'ranch-doors',
      'Main House and detached casita exterior doors locked',
      'Lock the Main House and detached casita exterior doors.',
    ),
    item('ranch-thermo', 'Thermostat setback verified', 'Verify the thermostat setback after departure.'),
    item(
      'ranch-tub',
      'Pergola hot tub cover latched and water checked',
      'Latch the pergola hot tub cover and check the water.',
    ),
    item(
      'ranch-game',
      'Game room powered down with pool table and arcade intact',
      'Power down the game room and confirm the pool table and arcade are intact.',
    ),
    item(
      'ranch-fire',
      'Brick fireplace switched off and hearth clear',
      'Switch the brick fireplace off and leave the hearth clear.',
    ),
    item('ranch-yard', 'Fenced yard gates latched', 'Latch the fenced yard gates.'),
    item('ranch-keys', 'Keys and remotes accounted for', 'Account for keys and remotes before the next arrival.'),
  ]),
  lindon: houseItems([
    item(
      'lindon-doors',
      'Exterior doors and covered porch cleared and locked',
      'Lock the exterior doors and leave the covered porch cleared.',
    ),
    item('lindon-thermo', 'Thermostat setback verified', 'Verify the thermostat setback after departure.'),
    item(
      'lindon-fire',
      'Stone fireplace off and hearth clear',
      'Switch the stone fireplace off and leave the hearth clear.',
    ),
    item('lindon-yard', 'Fenced yard gates latched', 'Latch the fenced yard gates.'),
    item(
      'lindon-kitchen',
      'Kitchen and coffee station powered off and clear',
      'Power off the kitchen and coffee station and leave them clear.',
    ),
    item('lindon-keys', 'Keys and remotes accounted for', 'Account for keys and remotes before the next arrival.'),
  ]),
};

let idSeq = 0;

function makeId(kind: 'audit'): string {
  idSeq += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${kind}-${idSeq.toString(36)}-${rand}`;
}

function isHouse(value: unknown): value is CheckoutHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isDisposition(value: unknown): value is CheckoutDisposition {
  return value === 'in_progress' || value === 'clean_signoff' || value === 'hold_open_evidence';
}

function isOrigin(value: unknown): value is CheckoutOrigin {
  return value === 'reservation' || value === 'manual';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function visibleCheckoutHouses(hideLindon = false): CheckoutHouseId[] {
  if (!hideLindon) return [...CHECKOUT_HOUSES];
  return CHECKOUT_HOUSES.filter((house) => house !== 'lindon');
}

/** Strictly factual post-checkout walkthrough for one house. */
export function checkoutItemsForHouse(house: CheckoutHouseId): readonly CheckoutItem[] {
  return CATALOG[house];
}

/** Where the house sits. Partner copy never uses the hidden house name. */
export function houseSetting(house: CheckoutHouseId, hideLindon = false): string {
  if (house === 'river') return 'Provo Canyon';
  if (house === 'ranch') return hideLindon ? 'Utah foothills' : 'Lindon foothills';
  if (hideLindon) return '';
  return "Brandon's house";
}

export function checkoutDeskLead(hideLindon = false): string {
  const span =
    'Departures in the last 14 days and the next 7 days are listed. A checkout 0 to 3 days ago without a clean sign-off is marked claim window urgent.';
  if (hideLindon) {
    return `Post-checkout walkthrough and clean-departure sign-off for River House in Provo Canyon and Ranch House in the Utah foothills. Checklists follow each house as it is. The inspection log starts empty until a turnover lead records a real departure. ${span}`;
  }
  return `Post-checkout walkthrough and clean-departure sign-off for River House in Provo Canyon, Ranch House in the Lindon foothills, and Lindon House. Checklists follow each house as it is. The inspection log starts empty until a turnover lead records a real departure. ${span}`;
}

export function resolveCheckoutToday(todayIso?: string | null, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isRealDay(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Whole UTC days from checkout through today. Positive means the guest already left. */
export function checkoutDaysSince(checkOutIso: string, todayIso: string): number | null {
  if (!isRealDay(checkOutIso) || !isRealDay(todayIso)) return null;
  const checkOut = Date.parse(`${checkOutIso}T00:00:00.000Z`);
  const today = Date.parse(`${todayIso}T00:00:00.000Z`);
  if (!Number.isFinite(checkOut) || !Number.isFinite(today)) return null;
  return Math.round((today - checkOut) / MS_PER_DAY);
}

export function formatDepartureOffset(daysSince: number): string {
  if (daysSince === 0) return 'Departed today';
  if (daysSince === 1) return '1 day ago';
  if (daysSince > 1) return `${daysSince} days ago`;
  if (daysSince === -1) return 'Departs tomorrow';
  return `Departs in ${-daysSince} days`;
}

function inDepartureSpan(daysSince: number): boolean {
  return daysSince >= -CHECKOUT_FUTURE_DAYS && daysSince <= CHECKOUT_PAST_DAYS;
}

/** Blank status is confirmed. Cancelled, blocked, declined, and open requests stay off the queue. */
export function isConfirmedDeparture(status: string | undefined | null): boolean {
  if (typeof status !== 'string') return true;
  const value = status.trim().toLowerCase();
  if (!value) return true;
  if (EXCLUDED_STATUS.has(value)) return false;
  if (value.startsWith('cancel') || value.startsWith('blocked') || value.startsWith('declin')) return false;
  if (/\bcancell?ed\b/.test(value)) return false;
  return true;
}

export function checkoutRefusalMessage(reason: CheckoutRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'house') return 'Choose a house on this desk.';
  if (reason === 'date') return 'Use a real checkout date as YYYY-MM-DD.';
  if (reason === 'disposition') return 'Choose a sign-off disposition.';
  if (reason === 'item') return 'That checklist item is not on this house.';
  if (reason === 'window') return 'That departure is outside the sign-off list.';
  if (reason === 'status') return 'That stay is not a confirmed departure.';
  if (reason === 'full') return 'The inspection log is full. Remove a row before adding another.';
  return 'That row is not on this desk.';
}

export function emptyCheckoutState(): CheckoutState {
  return { version: CHECKOUT_VERSION, inspections: [] };
}

function secretPatterns(): RegExp[] {
  return [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
    /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
    /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
    /\b801[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
    /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\b\d{10,11}\b/g,
    /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?(?:[A-Za-z]*\d)[A-Za-z0-9]{2,12}\b/gi,
    /\b(?:door|gate|lockbox)\s+codes?\s*[#*]?\d{3,8}\b/gi,
    /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
    /\b(?:lockbox|lock-box)\s*(?:pin|code)?\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
    /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
    /\b(?:wi-?fi|wifi|wireless|ssid|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
  ];
}

function amenityPatterns(house: CheckoutHouseId): RegExp[] {
  const riverOnly = [
    /\bheated\s+game\s+garages?\b/gi,
    /\bmain\s+lodge\b/gi,
    /\brec\s+wing\b/gi,
    /\bbear-safe\b/gi,
    /\bbarrel\s+saunas?\b/gi,
    /\bsaunas?\b/gi,
    /\belectric\s+vehicle\s+chargers?\b/gi,
    /\bev\s+chargers?\b/gi,
    /\bev\s+charging\b/gi,
  ];
  const ranchOnly = [
    /\bdetached\s+casitas?\b/gi,
    /\bpergolas?\b/gi,
    /\bbrick\s+fireplaces?\b/gi,
    /\bgame\s+rooms?\b/gi,
    /\bpool[\s-]?tables?\b/gi,
    /\bpooltables?\b/gi,
    /\barcades?\b/gi,
  ];
  const lindonOnly = [/\bcovered\s+porches?\b/gi, /\bstone\s+fireplaces?\b/gi, /\bcoffee\s+stations?\b/gi];
  const septic = [/\bseptic(?:\s+tanks?|\s+systems?)?\b/gi];
  const riverbank = [/\briver\s*banks?\b/gi, /\briverfronts?\b/gi, /\briver\s+fronts?\b/gi];
  const yard = [/\bfenced\s+yards?\b/gi];
  const tub = [/\bhot[\s-]?tubs?\b/gi, /\bhottubs?\b/gi];
  if (house === 'river') return [...yard, ...ranchOnly, ...lindonOnly, ...septic];
  if (house === 'ranch') return [...riverOnly, ...lindonOnly, ...septic, ...riverbank];
  return [...tub, ...riverOnly, ...ranchOnly, ...septic, ...riverbank];
}

function tidy(text: string, limit: number): string {
  const collapsed = text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (collapsed.length <= limit) return collapsed;
  return collapsed.slice(0, limit).trim();
}

/** Strip phones, emails, prices, door codes, lockbox PINs, Wi-Fi passwords, and amenities the house does not have. */
export function scrubCheckoutText(raw: unknown, house?: CheckoutHouseId | null, limit = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let text = raw.replace(/[\u200B-\u200D\uFEFF]/g, '');
  for (let pass = 0; pass < 3; pass += 1) {
    for (const pattern of secretPatterns()) text = text.replace(pattern, ' ');
  }
  text = text.replace(/\$/g, ' ');
  if (house && isHouse(house)) {
    for (const pattern of amenityPatterns(house)) text = text.replace(pattern, ' ');
  }
  const cap = Number.isInteger(limit) && limit > 0 ? limit : NOTE_LIMIT;
  return tidy(text, cap);
}

function presentText(text: string, partner: boolean, limit = NOTE_LIMIT): string {
  if (!partner || !/lindon/i.test(text)) return text;
  return tidy(text.replace(/\blindon(?:['’]s)?\b/gi, ' '), limit);
}

function domId(id: string, partner: boolean): string {
  if (!partner || !/lindon/i.test(id)) return id;
  const cleaned = id
    .replace(/lindon/gi, '')
    .replace(/[^A-Za-z0-9:_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'row';
}

function parseHouse(value: unknown): CheckoutHouseId | null {
  if (typeof value !== 'string') return null;
  const house = value.trim().toLowerCase();
  return isHouse(house) ? house : null;
}

function parseDisposition(value: unknown): CheckoutDisposition | null {
  if (typeof value !== 'string') return null;
  const disposition = value.trim().toLowerCase();
  return isDisposition(disposition) ? disposition : null;
}

function parseDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const day = value.trim();
  return isRealDay(day) ? day : null;
}

function hasWord(text: string): boolean {
  return /[A-Za-z0-9]/.test(text);
}

function takeId(requested: unknown, used: Set<string>): string {
  if (typeof requested === 'string' && ID_RE.test(requested) && !used.has(requested)) return requested;
  for (let i = 0; i < 10; i += 1) {
    const id = makeId('audit');
    if (!used.has(id) && ID_RE.test(id)) return id;
  }
  const fallback = makeId('audit');
  return ID_RE.test(fallback) ? fallback : 'audit-row';
}

function stayKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim();
  if (!id || id.length > 80) return null;
  if (/[\u0000-\u001F\u007F]/.test(id)) return null;
  return id;
}

function project(state: CheckoutState, opts?: CheckoutOptions): CheckoutState {
  if (opts?.hideLindon !== true) return state;
  return {
    version: CHECKOUT_VERSION,
    inspections: state.inspections.filter((row) => row.house !== 'lindon'),
  };
}

function fail(state: CheckoutState, reason: CheckoutRefusal, opts?: CheckoutOptions): CheckoutWriteResult {
  return { ok: false, reason, state: project(sanitizeCheckoutState(state), opts) };
}

function allowedChecks(house: CheckoutHouseId): Set<string> {
  return new Set(checkoutItemsForHouse(house).map((row) => row.id));
}

function sanitizeChecks(house: CheckoutHouseId, value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = allowedChecks(house);
  const kept: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string' || !allowed.has(entry) || kept.includes(entry)) continue;
    kept.push(entry);
  }
  kept.sort();
  return kept;
}

function sanitizeInspection(value: unknown): InspectionLog | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== 'string' || !ID_RE.test(value.id)) return null;
  if (!isHouse(value.house) || !isOrigin(value.origin) || !isDisposition(value.disposition)) return null;
  if (typeof value.checkOut !== 'string' || !isRealDay(value.checkOut)) return null;
  if (typeof value.recordedOn !== 'string' || !isRealDay(value.recordedOn)) return null;
  let reservationId = '';
  if (value.origin === 'reservation') {
    const key = stayKey(value.reservationId);
    if (!key) return null;
    reservationId = key;
  }
  return {
    id: value.id,
    house: value.house,
    origin: value.origin,
    reservationId,
    guestLabel: scrubCheckoutText(value.guestLabel, value.house, GUEST_LIMIT),
    checkOut: value.checkOut,
    disposition: value.disposition,
    checks: sanitizeChecks(value.house, value.checks),
    note: scrubCheckoutText(value.note, value.house),
    recordedOn: value.recordedOn,
  };
}

export function sanitizeCheckoutState(state: unknown): CheckoutState {
  if (!isRecord(state)) return emptyCheckoutState();
  const inspections: InspectionLog[] = [];
  const seen = new Set<string>();
  if (Array.isArray(state.inspections)) {
    for (const row of state.inspections) {
      const inspection = sanitizeInspection(row);
      if (!inspection || seen.has(inspection.id)) continue;
      seen.add(inspection.id);
      inspections.push(inspection);
      if (inspections.length >= MAX_INSPECTIONS) break;
    }
  }
  inspections.sort(
    (a, b) => a.checkOut.localeCompare(b.checkOut) || a.recordedOn.localeCompare(b.recordedOn) || a.id.localeCompare(b.id),
  );
  return { version: CHECKOUT_VERSION, inspections };
}

function replaceInspection(
  state: CheckoutState | null | undefined,
  id: string,
  opts: CheckoutOptions | undefined,
  reason: CheckoutRefusal,
  change: (row: InspectionLog) => InspectionLog | null,
): CheckoutWriteResult {
  const clean = sanitizeCheckoutState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'not_found', opts);
  const existing = clean.inspections.find((row) => row.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const updated = change(existing);
  if (!updated) return fail(clean, reason, opts);
  const inspections = clean.inspections.map((row) => (row.id === id ? updated : row));
  const next = sanitizeCheckoutState({ version: CHECKOUT_VERSION, inspections });
  return { ok: true, state: project(next, opts), id };
}

export function startCheckoutAudit(
  state: CheckoutState | null | undefined,
  input: StartAuditInput,
  opts?: CheckoutOptions,
): CheckoutWriteResult {
  const clean = sanitizeCheckoutState(state);
  const reservationId = stayKey(input.reservationId);
  if (!reservationId) return fail(clean, 'not_found', opts);
  const reservations = Array.isArray(opts?.reservations) ? opts.reservations : [];
  const stay = reservations.find((row) => row && stayKey(row.id) === reservationId);
  if (!stay) return fail(clean, 'not_found', opts);
  const house = parseHouse(stay.propertyId);
  if (!house) return fail(clean, 'house', opts);
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isConfirmedDeparture(stay.status)) return fail(clean, 'status', opts);
  const checkIn = parseDay(stay.checkIn);
  const checkOut = parseDay(stay.checkOut);
  if (!checkIn || !checkOut || checkOut <= checkIn) return fail(clean, 'date', opts);
  const today = resolveCheckoutToday(opts?.todayIso);
  const daysSince = checkoutDaysSince(checkOut, today);
  if (daysSince == null || !inDepartureSpan(daysSince)) return fail(clean, 'window', opts);
  const existing = clean.inspections.find((row) => row.origin === 'reservation' && row.reservationId === reservationId);
  if (existing) {
    if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
    return { ok: true, state: project(clean, opts), id: existing.id };
  }
  if (clean.inspections.length >= MAX_INSPECTIONS) return fail(clean, 'full', opts);
  const id = takeId(input.id, new Set(clean.inspections.map((row) => row.id)));
  const entry: InspectionLog = {
    id,
    house,
    origin: 'reservation',
    reservationId,
    guestLabel: scrubCheckoutText(stay.guestName, house, GUEST_LIMIT),
    checkOut,
    disposition: 'in_progress',
    checks: [],
    note: '',
    recordedOn: today,
  };
  const next = sanitizeCheckoutState({ version: CHECKOUT_VERSION, inspections: [...clean.inspections, entry] });
  return { ok: true, state: project(next, opts), id };
}

export function logManualWalkoff(
  state: CheckoutState | null | undefined,
  input: ManualWalkoffInput,
  opts?: CheckoutOptions,
): CheckoutWriteResult {
  const clean = sanitizeCheckoutState(state);
  const house = parseHouse(input.house);
  if (!house) return fail(clean, 'house', opts);
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  const checkOut = parseDay(input.checkOut);
  if (!checkOut) return fail(clean, 'date', opts);
  if (clean.inspections.length >= MAX_INSPECTIONS) return fail(clean, 'full', opts);
  const id = takeId(input.id, new Set(clean.inspections.map((row) => row.id)));
  const entry: InspectionLog = {
    id,
    house,
    origin: 'manual',
    reservationId: '',
    guestLabel: '',
    checkOut,
    disposition: 'in_progress',
    checks: [],
    note: scrubCheckoutText(input.note, house),
    recordedOn: resolveCheckoutToday(opts?.todayIso),
  };
  const next = sanitizeCheckoutState({ version: CHECKOUT_VERSION, inspections: [...clean.inspections, entry] });
  return { ok: true, state: project(next, opts), id };
}

export function toggleCheckoutItem(
  state: CheckoutState | null | undefined,
  id: string,
  itemId: string,
  opts?: CheckoutOptions,
): CheckoutWriteResult {
  return replaceInspection(state, id, opts, 'item', (row) => {
    if (!allowedChecks(row.house).has(itemId)) return null;
    const checks = row.checks.includes(itemId)
      ? row.checks.filter((entry) => entry !== itemId)
      : [...row.checks, itemId].sort();
    return { ...row, checks };
  });
}

export function setCheckoutDisposition(
  state: CheckoutState | null | undefined,
  id: string,
  disposition: string,
  opts?: CheckoutOptions,
): CheckoutWriteResult {
  const nextDisposition = parseDisposition(disposition);
  return replaceInspection(state, id, opts, 'disposition', (row) => {
    if (!nextDisposition) return null;
    return { ...row, disposition: nextDisposition };
  });
}

export function setCheckoutNote(
  state: CheckoutState | null | undefined,
  id: string,
  note: string,
  opts?: CheckoutOptions,
): CheckoutWriteResult {
  return replaceInspection(state, id, opts, 'not_found', (row) => ({
    ...row,
    note: scrubCheckoutText(note, row.house),
  }));
}

export function deleteCheckoutRecord(
  state: CheckoutState | null | undefined,
  id: string,
  opts?: CheckoutOptions,
): CheckoutWriteResult {
  const clean = sanitizeCheckoutState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'not_found', opts);
  const existing = clean.inspections.find((row) => row.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const next: CheckoutState = {
    version: CHECKOUT_VERSION,
    inspections: clean.inspections.filter((row) => row.id !== id),
  };
  return { ok: true, state: project(next, opts), id };
}

export function resetVisibleCheckout(state: CheckoutState | null | undefined, opts?: CheckoutOptions): CheckoutState {
  const clean = sanitizeCheckoutState(state);
  if (opts?.hideLindon !== true) return emptyCheckoutState();
  return project(
    {
      version: CHECKOUT_VERSION,
      inspections: clean.inspections.filter((row) => row.house === 'lindon'),
    },
    opts,
  );
}

function scopedHouses(query?: CheckoutQuery): CheckoutHouseId[] {
  const visible = visibleCheckoutHouses(query?.hideLindon === true);
  const house = query?.house;
  if (house == null || house === 'all') return visible;
  return visible.includes(house) ? [house] : [];
}

function guestLabel(name: unknown, house: CheckoutHouseId, partner: boolean): string {
  const scrubbed = scrubCheckoutText(name, house, GUEST_LIMIT);
  const shown = presentText(scrubbed, partner, GUEST_LIMIT);
  return hasWord(shown) ? shown : 'Guest';
}

function sourceLabel(source: unknown, house: CheckoutHouseId, partner: boolean): string {
  const scrubbed = scrubCheckoutText(source, house, SOURCE_LIMIT);
  const shown = presentText(scrubbed, partner, SOURCE_LIMIT);
  return hasWord(shown) ? shown : '';
}

function inspectionGuest(row: InspectionLog, partner: boolean): string {
  const scrubbed = scrubCheckoutText(row.guestLabel, row.house, GUEST_LIMIT);
  const shown = presentText(scrubbed, partner, GUEST_LIMIT);
  if (hasWord(shown)) return shown;
  return row.origin === 'manual' ? 'Walk-off' : 'Guest';
}

function departureSignedOff(logs: readonly InspectionLog[], house: CheckoutHouseId, reservationId: string, checkOut: string): boolean {
  return logs.some((row) => {
    if (row.disposition !== 'clean_signoff' || row.house !== house) return false;
    if (row.origin === 'reservation' && row.reservationId === reservationId) return true;
    return row.origin === 'manual' && row.checkOut === checkOut;
  });
}

export function listDepartures(
  reservations: readonly Reservation[] | null | undefined,
  state: CheckoutState | null | undefined,
  query?: CheckoutQuery,
): PresentedDeparture[] {
  const partner = query?.hideLindon === true;
  const today = resolveCheckoutToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const logs = project(sanitizeCheckoutState(state), { hideLindon: partner }).inspections;
  const rows: PresentedDeparture[] = [];
  if (!Array.isArray(reservations)) return rows;
  for (const stay of reservations) {
    if (!stay || typeof stay !== 'object') continue;
    const house = parseHouse(stay.propertyId);
    if (!house || !houses.has(house)) continue;
    if (!isConfirmedDeparture(stay.status)) continue;
    const checkIn = typeof stay.checkIn === 'string' ? stay.checkIn.trim() : '';
    const checkOut = typeof stay.checkOut === 'string' ? stay.checkOut.trim() : '';
    if (!isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) continue;
    const daysSince = checkoutDaysSince(checkOut, today);
    if (daysSince == null || !inDepartureSpan(daysSince)) continue;
    const id = stayKey(stay.id);
    if (!id) continue;
    const signedOff = departureSignedOff(logs, house, id, checkOut);
    const claimWindowUrgent = daysSince >= 0 && daysSince <= CHECKOUT_URGENT_DAYS && !signedOff;
    rows.push({
      id,
      token: domId(id, partner),
      house,
      houseLabel: presentText(HOUSE_LABEL[house], partner),
      setting: presentText(houseSetting(house, partner), partner),
      guestLabel: guestLabel(stay.guestName, house, partner),
      source: sourceLabel(stay.source, house, partner),
      checkIn,
      checkOut,
      daysSince,
      dayLabel: formatDepartureOffset(daysSince),
      claimWindowUrgent,
      signedOff,
    });
  }
  rows.sort((a, b) => a.checkOut.localeCompare(b.checkOut) || a.id.localeCompare(b.id));
  return rows;
}

function presentHouse(house: CheckoutHouseId, partner: boolean): PresentedHouse {
  const items = checkoutItemsForHouse(house).map((row) =>
    Object.freeze({
      ...row,
      token: domId(row.id, partner),
      label: presentText(row.label, partner),
      detail: presentText(row.detail, partner),
    }),
  );
  return {
    house,
    token: domId(house, partner),
    label: presentText(HOUSE_LABEL[house], partner),
    setting: presentText(houseSetting(house, partner), partner),
    items,
  };
}

function presentInspection(row: InspectionLog, partner: boolean): PresentedInspection {
  const catalog = checkoutItemsForHouse(row.house);
  const checks = catalog.map((entry) => ({
    id: entry.id,
    token: domId(entry.id, partner),
    label: presentText(entry.label, partner),
    done: row.checks.includes(entry.id),
  }));
  return {
    id: row.id,
    token: domId(row.id, partner),
    house: row.house,
    houseLabel: presentText(HOUSE_LABEL[row.house], partner),
    setting: presentText(houseSetting(row.house, partner), partner),
    origin: row.origin,
    reservationId: presentText(row.reservationId, partner, 80),
    guestLabel: inspectionGuest(row, partner),
    checkOut: row.checkOut,
    disposition: row.disposition,
    dispositionLabel: DISPOSITION_LABEL[row.disposition],
    note: presentText(row.note, partner),
    recordedOn: row.recordedOn,
    checks,
    doneCount: checks.filter((entry) => entry.done).length,
    itemCount: checks.length,
  };
}

function renderBrief(view: Omit<CheckoutView, 'brief'>): string {
  const lines: string[] = [
    CHECKOUT_BRIEF_TITLE,
    `As of ${view.asOf}`,
    checkoutDeskLead(view.partnerView),
    '',
    `Departures on the desk: ${view.summary.departures}. Claim window urgent: ${view.summary.urgent}. Inspections: ${view.summary.inspections}. Clean sign-offs: ${view.summary.signoffs}. Evidence holds: ${view.summary.holds}.`,
    '',
    'Departures',
  ];
  if (view.departures.length === 0) lines.push('No departures in this window.');
  for (const row of view.departures) {
    const urgent = row.claimWindowUrgent ? ' · Claim window urgent' : '';
    const source = row.source ? ` · ${row.source}` : '';
    lines.push(
      `- ${row.guestLabel} · ${row.houseLabel} · ${row.setting} · ${row.checkIn} to ${row.checkOut} · ${row.dayLabel}${source}${urgent}`,
    );
  }
  lines.push('', 'Walkthrough');
  if (view.walkthroughs.length === 0) lines.push('No houses are on this desk.');
  for (const house of view.walkthroughs) {
    lines.push(`${house.label} — ${house.setting}`);
    for (const entry of house.items) lines.push(`- ${entry.label}`, `  ${entry.detail}`);
  }
  lines.push('', 'Inspections');
  if (view.inspections.length === 0) lines.push('No checkout inspections logged.');
  for (const row of view.inspections) {
    const origin = row.origin === 'manual' ? 'Manual walk-off' : 'Reservation audit';
    lines.push(
      `- ${row.guestLabel} · ${row.houseLabel} · ${row.setting} · ${row.checkOut} · ${row.dispositionLabel} · ${row.doneCount}/${row.itemCount} checked · ${origin}`,
    );
    if (row.note) lines.push(`  Note: ${row.note}`);
    const done = row.checks.filter((entry) => entry.done);
    if (done.length === 0) lines.push('  Checked: none yet');
    for (const entry of done) lines.push(`  Checked: ${entry.label}`);
    lines.push(`  Logged ${row.recordedOn}`);
  }
  lines.push('', CHECKOUT_PRIVACY_LINE);
  return `${lines.join('\n')}\n`;
}

function sealPartner(text: string, partner: boolean): string {
  if (!partner || !/lindon/i.test(text)) return text;
  return `${CHECKOUT_BRIEF_TITLE}\nWithheld.\n`;
}

function assembleCheckout(state: CheckoutState | null | undefined, query?: CheckoutQuery): CheckoutView {
  const partner = query?.hideLindon === true;
  const today = resolveCheckoutToday(query?.todayIso);
  const houses = scopedHouses(query);
  const houseSet = new Set(houses);
  const filterHouse: CheckoutHouseFilter = query?.house && query.house !== 'all' && houseSet.has(query.house) ? query.house : 'all';
  const visible = project(sanitizeCheckoutState(state), { hideLindon: partner });
  const departures = listDepartures(query?.reservations, visible, query);
  const walkthroughs = houses.map((house) => presentHouse(house, partner));
  const inspections = visible.inspections.filter((row) => houseSet.has(row.house)).map((row) => presentInspection(row, partner));
  const summary: CheckoutSummary = {
    departures: departures.length,
    urgent: departures.filter((row) => row.claimWindowUrgent).length,
    inspections: inspections.length,
    signoffs: inspections.filter((row) => row.disposition === 'clean_signoff').length,
    holds: inspections.filter((row) => row.disposition === 'hold_open_evidence').length,
    items: walkthroughs.reduce((sum, house) => sum + house.items.length, 0),
  };
  const core: Omit<CheckoutView, 'brief'> = {
    asOf: today,
    partnerView: partner,
    house: filterHouse,
    houses,
    summary,
    departures,
    walkthroughs,
    inspections,
  };
  return { ...core, brief: sealPartner(renderBrief(core), partner) };
}

export function buildCheckoutView(state: CheckoutState | null | undefined, query?: CheckoutQuery): CheckoutView {
  return assembleCheckout(state, query);
}

export function formatSignOffBrief(state: CheckoutState | null | undefined, query?: CheckoutQuery): string {
  return assembleCheckout(state, query).brief;
}

/** Quote commas and quotes. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeCheckoutCsvCell(value: string): string {
  let cell = value.replace(/[\r\n]+/g, ' ');
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

const CSV_HEADER = [
  'section',
  'house',
  'house_label',
  'setting',
  'guest',
  'check_in',
  'check_out',
  'days_since',
  'claim_window_urgent',
  'disposition',
  'item',
  'detail',
  'note',
  'recorded_on',
  'origin',
] as const;

function csvRow(cells: readonly string[]): string {
  return cells.map((cell) => escapeCheckoutCsvCell(cell)).join(',');
}

export function exportCheckoutCsv(state: CheckoutState | null | undefined, query?: CheckoutQuery): string {
  const view = assembleCheckout(state, query);
  const lines = [CSV_HEADER.join(',')];
  for (const row of view.departures) {
    lines.push(
      csvRow([
        'departure',
        row.house,
        row.houseLabel,
        row.setting,
        row.guestLabel,
        row.checkIn,
        row.checkOut,
        String(row.daysSince),
        row.claimWindowUrgent ? 'yes' : 'no',
        '',
        '',
        '',
        '',
        '',
        row.source,
      ]),
    );
  }
  for (const house of view.walkthroughs) {
    for (const entry of house.items) {
      lines.push(
        csvRow([
          'checklist',
          house.house,
          house.label,
          house.setting,
          '',
          '',
          '',
          '',
          '',
          '',
          entry.label,
          entry.detail,
          '',
          '',
          '',
        ]),
      );
    }
  }
  for (const row of view.inspections) {
    lines.push(
      csvRow([
        'inspection',
        row.house,
        row.houseLabel,
        row.setting,
        row.guestLabel,
        '',
        row.checkOut,
        '',
        '',
        row.disposition,
        '',
        '',
        row.note,
        row.recordedOn,
        row.origin,
      ]),
    );
  }
  const body = `${lines.join('\n')}\n`;
  if (view.partnerView && /lindon/i.test(body)) return 'section,note\nwithheld,hidden house\n';
  return body;
}

export function exportCheckoutJson(state: CheckoutState | null | undefined, query?: CheckoutQuery): string {
  const view = assembleCheckout(state, query);
  const payload = {
    desk: 'checkout-audit',
    asOf: view.asOf,
    partnerView: view.partnerView,
    summary: view.summary,
    houses: view.walkthroughs.map((house) => ({
      id: house.token,
      label: house.label,
      setting: house.setting,
      items: house.items.map((entry) => ({ id: entry.token, label: entry.label, detail: entry.detail })),
    })),
    departures: view.departures.map((row) => ({
      id: row.token,
      house: row.house,
      houseLabel: row.houseLabel,
      setting: row.setting,
      guest: row.guestLabel,
      source: row.source,
      checkIn: row.checkIn,
      checkOut: row.checkOut,
      daysSince: row.daysSince,
      dayLabel: row.dayLabel,
      claimWindowUrgent: row.claimWindowUrgent,
      signedOff: row.signedOff,
    })),
    inspections: view.inspections.map((row) => ({
      id: row.token,
      house: row.house,
      houseLabel: row.houseLabel,
      setting: row.setting,
      origin: row.origin,
      guest: row.guestLabel,
      checkOut: row.checkOut,
      disposition: row.disposition,
      dispositionLabel: row.dispositionLabel,
      note: row.note,
      recordedOn: row.recordedOn,
      doneCount: row.doneCount,
      itemCount: row.itemCount,
      checks: row.checks.map((entry) => ({ id: entry.token, label: entry.label, done: entry.done })),
    })),
  };
  const body = `${JSON.stringify(payload)}\n`;
  if (view.partnerView && /lindon/i.test(body)) {
    return `${JSON.stringify({ desk: 'checkout-audit', withheld: true, asOf: view.asOf })}\n`;
  }
  return body;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: CheckoutStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(CHECKOUT_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { inspections: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== CHECKOUT_VERSION) return null;
    if (!Array.isArray(parsed.inspections)) return null;
    return { inspections: parsed.inspections };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[]): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== 'lindon') continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadCheckoutDesk(store: CheckoutStore, opts?: CheckoutOptions): CheckoutState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return emptyCheckoutState();
  const stored = parseStored(read.raw);
  if (!stored) return emptyCheckoutState();
  return project(sanitizeCheckoutState({ version: CHECKOUT_VERSION, inspections: stored.inspections }), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon rows
 * back unchanged. Unreadable storage is left alone.
 */
export function saveCheckoutDesk(store: CheckoutStore, state: CheckoutState | null | undefined, opts?: CheckoutOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeCheckoutState(state);
  if (!hide) {
    try {
      store.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify({ version: CHECKOUT_VERSION, inspections: clean.inspections }));
    } catch {
      /* This visit still shows the desk when storage is blocked. */
    }
    return;
  }
  const read = readRaw(store);
  if (!read.ok) return;
  let kept: Record<string, unknown>[] = [];
  if (read.raw != null && read.raw.trim() !== '') {
    const stored = parseStored(read.raw);
    if (!stored) return;
    kept = rawHouseRows(stored.inspections);
  }
  const visible = project(clean, { hideLindon: true });
  const keptIds = new Set(kept.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const inspections = [...visible.inspections.filter((row) => !keptIds.has(row.id)), ...kept];
  try {
    store.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify({ version: CHECKOUT_VERSION, inspections }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: CheckoutHouseId): string {
  return checkoutItemsForHouse(house)
    .flatMap((entry) => [entry.label, entry.detail])
    .join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  const counts: Record<CheckoutHouseId, number> = { river: 0, ranch: 0, lindon: 0 };
  for (const house of CHECKOUT_HOUSES) {
    for (const entry of checkoutItemsForHouse(house)) {
      counts[house] += 1;
      if (seen.has(entry.id)) throw new Error(`checkout duplicate ${entry.id}`);
      seen.add(entry.id);
      if (!entry.id.startsWith(`${house}-`)) throw new Error(`checkout id ${entry.id}`);
      for (const line of [entry.label, entry.detail]) {
        const scrubbed = scrubCheckoutText(line, house, 500);
        if (scrubbed !== line) throw new Error(`checkout scrub ${house}: ${line} => ${scrubbed}`);
        if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(line)) throw new Error(`checkout secret ${house}`);
      }
    }
  }
  if (counts.river !== 8 || counts.ranch !== 7 || counts.lindon !== 6) throw new Error('checkout item counts');
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/.test(river) || !/Rec Wing/.test(river) || !/bear-safe/i.test(river)) throw new Error('river lodge');
  if (!/hot tub/i.test(river) || !/barrel sauna/i.test(river) || !/heated game garage/i.test(river) || !/3 EV chargers/.test(river)) {
    throw new Error('river amenities');
  }
  if (/fenced yard|pool table|arcade/i.test(river)) throw new Error('river amenity leak');
  if (!/detached casita/i.test(ranch) || !/pergola hot tub/i.test(ranch) || !/brick fireplace/i.test(ranch)) throw new Error('ranch rooms');
  if (!/game room/i.test(ranch) || !/pool table/i.test(ranch) || !/arcade/i.test(ranch) || !/fenced yard/i.test(ranch)) {
    throw new Error('ranch game yard');
  }
  if (/sauna|septic|ev charger|riverbank|river front|riverfront/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/covered porch/i.test(lindon) || !/stone fireplace/i.test(lindon) || !/coffee station/i.test(lindon) || !/fenced yard/i.test(lindon)) {
    throw new Error('lindon rooms');
  }
  if (/hot tub|sauna|game room|septic|ev charger|pool table|arcade/i.test(lindon)) throw new Error('lindon amenity leak');
  if (/lindon/i.test(checkoutDeskLead(true)) || /lindon/i.test(houseSetting('ranch', true))) throw new Error('partner lead');
  if (!/Lindon House/.test(checkoutDeskLead(false)) || !/Lindon foothills/.test(checkoutDeskLead(false))) throw new Error('owner lead');
  const partnerBrief = formatSignOffBrief(emptyCheckoutState(), { hideLindon: true, todayIso: '2026-12-12' });
  const ownerBrief = formatSignOffBrief(emptyCheckoutState(), { hideLindon: false, todayIso: '2026-12-12' });
  if (/lindon/i.test(partnerBrief)) throw new Error('partner brief');
  if (!/3 EV chargers/.test(partnerBrief) || !/barrel sauna/i.test(partnerBrief) || !/pergola hot tub/i.test(partnerBrief)) {
    throw new Error('partner facts');
  }
  if (/covered porch|stone fireplace|coffee station/i.test(partnerBrief)) throw new Error('partner house leak');
  if (!/Lindon House/.test(ownerBrief) || !/covered porch/i.test(ownerBrief) || !/Post-Checkout Sign-Off Brief/.test(ownerBrief)) {
    throw new Error('owner brief');
  }
  if (!/No departures in this window/.test(ownerBrief) || !/No checkout inspections logged/.test(ownerBrief)) throw new Error('empty copy');
  if (emptyCheckoutState().inspections.length !== 0) throw new Error('starter');
  for (const reason of ['hidden', 'house', 'date', 'disposition', 'item', 'full', 'not_found', 'window', 'status'] as const) {
    if (/lindon/i.test(checkoutRefusalMessage(reason))) throw new Error(`refusal ${reason}`);
  }
}

assertCatalog();
