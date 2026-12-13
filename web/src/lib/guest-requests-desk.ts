/**
 * Owner guest concierge ledger for pre-arrival requests and special occasions.
 *
 * The ledger starts empty. Nothing here invents a guest, a stay date, a fee,
 * or a phone number. Early check-in collides when another booked stay at the
 * same house checks out that arrival morning. Late checkout collides when
 * another booked stay checks in that departure day. EV charger orientation is
 * River House only (three chargers). Tandem stays are River and Ranch only.
 *
 * A partner session passes `hideLindon` and never sees that house. Those saves
 * put the previous Lindon rows back unchanged under `uml-guest-requests-v1`.
 * This desk does not split partner contributions.
 */
import type { Reservation } from './api';
import { addDays, denverToday, isRealDay } from './market/dates';

export const GUEST_REQUESTS_STORAGE_KEY = 'uml-guest-requests-v1';
export const GUEST_REQUESTS_VERSION = 1;
export const GUEST_REQUEST_MAX = 240;
export const NOTE_LIMIT = 400;
export const GUEST_LABEL_LIMIT = 80;
export const GUEST_REQUESTS_BRIEF_TITLE = 'Pre-Arrival Fulfillment & Turnover Brief';

export const GUEST_REQUEST_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type GuestRequestHouseId = (typeof GUEST_REQUEST_HOUSES)[number];

export const GUEST_REQUEST_CATEGORIES = [
  'early_checkin',
  'late_checkout',
  'baby_mobility_staging',
  'celebration_note',
  'ev_charger_orientation',
  'tandem_river_ranch',
  'general_concierge',
] as const;
export type GuestRequestCategory = (typeof GUEST_REQUEST_CATEGORIES)[number];

export const GUEST_REQUEST_STATUSES = ['open', 'owner_approved', 'staged', 'declined', 'completed'] as const;
export type GuestRequestStatus = (typeof GUEST_REQUEST_STATUSES)[number];

/**
 * Booked stay passed from the owner hub (`Reservation` in `api.ts`).
 * Payout, email, and phone may ride along on the live row and are never shown.
 */
export type GuestRequestReservation = {
  id: string;
  guestName: string;
  propertyId: string;
  checkIn: string;
  checkOut: string;
  status?: string;
  source?: string;
  note?: string;
  confirmationCode?: string;
  units?: readonly string[];
  guestEmail?: string;
  guestPhone?: string;
  payout?: number;
  guestTotal?: number;
};

/** AgentsHub reservations stay assignable to this desk. */
export function asGuestReservations(rows: readonly Reservation[]): readonly GuestRequestReservation[] {
  return rows;
}

export const HOUSE_LABEL: Record<GuestRequestHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<GuestRequestHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const CATEGORY_LABEL: Record<GuestRequestCategory, string> = {
  early_checkin: 'Early check-in',
  late_checkout: 'Late checkout',
  baby_mobility_staging: 'Baby gear staging',
  celebration_note: 'Celebration note',
  ev_charger_orientation: 'EV charger orientation',
  tandem_river_ranch: 'River and Ranch tandem',
  general_concierge: 'General concierge',
};

export const CATEGORY_HINT: Record<GuestRequestCategory, string> = {
  early_checkin: 'Flagged when another booked stay at this house checks out on the arrival date.',
  late_checkout: 'Flagged when another booked stay at this house checks in on the departure date.',
  baby_mobility_staging: 'Stage baby gear before arrival. Leave door codes and prices out of the note.',
  celebration_note: 'Milestone or celebration for this stay. Leave door codes and prices out of the note.',
  ev_charger_orientation: 'River House has three EV chargers. Walk through the connector, holster, and winter cord stow.',
  tandem_river_ranch: 'Together stay pairing the Provo Canyon River House with Utah Mountain Ranch.',
  general_concierge: 'Other pre-arrival ask for this stay.',
};

export const STATUS_LABEL: Record<GuestRequestStatus, string> = {
  open: 'Open',
  owner_approved: 'Owner approved',
  staged: 'Staged',
  declined: 'Declined',
  completed: 'Completed',
};

export type GuestRequest = {
  id: string;
  house: GuestRequestHouseId;
  category: GuestRequestCategory;
  status: GuestRequestStatus;
  reservationId: string | null;
  guestLabel: string;
  checkIn: string;
  checkOut: string;
  fulfillmentNote: string;
  createdIso: string;
  updatedIso: string;
};

export type GuestRequestState = {
  version: typeof GUEST_REQUESTS_VERSION;
  requests: GuestRequest[];
};

export type GuestRequestOptions = {
  hideLindon?: boolean;
  todayIso?: string;
  reservations?: readonly GuestRequestReservation[] | null;
};

export type GuestRequestQuery = GuestRequestOptions & {
  house?: GuestRequestHouseId | 'all';
  status?: GuestRequestStatus | 'all';
  category?: GuestRequestCategory | 'all';
};

export type GuestRequestDraft = {
  house?: string;
  category?: string;
  status?: string | null;
  reservationId?: string | null;
  guestLabel?: string | null;
  checkIn?: string | null;
  checkOut?: string | null;
  fulfillmentNote?: string | null;
};

export type GuestRequestRefusal = 'hidden' | 'category' | 'date' | 'reservation' | 'full' | 'invalid' | 'not_found';

export type GuestRequestWriteResult =
  | { ok: true; state: GuestRequestState; request: GuestRequest | null }
  | { ok: false; reason: GuestRequestRefusal; state: GuestRequestState };

export type TurnoverHit = {
  turnoverConflict: boolean;
  collisionDate: string | null;
  againstReservationId: string | null;
};

export type ListedGuestRequest = GuestRequest & {
  houseLabel: string;
  categoryLabel: string;
  statusLabel: string;
  turnoverConflict: boolean;
  collisionDate: string | null;
  againstReservationId: string | null;
};

export type ListedGuestStay = {
  id: string;
  house: GuestRequestHouseId;
  houseLabel: string;
  checkIn: string;
  checkOut: string;
  guestLabel: string;
};

export type GuestRequestSummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  open: number;
  ownerApproved: number;
  staged: number;
  declined: number;
  completed: number;
  turnoverConflicts: number;
};

export type GuestRequestStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<GuestRequestHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const STATUS_RANK: Record<GuestRequestStatus, number> = {
  open: 0,
  owner_approved: 1,
  staged: 2,
  declined: 3,
  completed: 4,
};
const ACTIONABLE: ReadonlySet<GuestRequestStatus> = new Set(['open', 'owner_approved', 'staged']);
const BLOCKED_STATUS = new Set([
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
const ID_RE = /^[a-z0-9][a-z0-9:_-]{0,96}$/;
const MAX_NIGHTS = 366;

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
  /\blindon\b/gi,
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
  /\blindon\b/gi,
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
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\bprovo\s+river\b/gi,
];

const AMENITY: Record<GuestRequestHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

const EMPTY_HIT: TurnoverHit = { turnoverConflict: false, collisionDate: null, againstReservationId: null };

type StaySlot = {
  id: string;
  house: GuestRequestHouseId;
  checkIn: string;
  checkOut: string;
  guestName: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isGuestRequestHouse(value: unknown): value is GuestRequestHouseId {
  return typeof value === 'string' && (GUEST_REQUEST_HOUSES as readonly string[]).includes(value);
}

export function isGuestRequestCategory(value: unknown): value is GuestRequestCategory {
  return typeof value === 'string' && (GUEST_REQUEST_CATEGORIES as readonly string[]).includes(value);
}

export function isGuestRequestStatus(value: unknown): value is GuestRequestStatus {
  return typeof value === 'string' && (GUEST_REQUEST_STATUSES as readonly string[]).includes(value);
}

export function visibleGuestRequestHouses(hideLindon = false): GuestRequestHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

/**
 * EV charger orientation is the Provo Canyon River House only.
 * Tandem stays are River House and Ranch House only.
 */
export function requestCategoryAllowed(house: unknown, category: unknown): boolean {
  if (!isGuestRequestHouse(house) || !isGuestRequestCategory(category)) return false;
  if (category === 'ev_charger_orientation') return house === 'river';
  if (category === 'tandem_river_ranch') return house === 'river' || house === 'ranch';
  return true;
}

export function categoriesForHouse(house: unknown, opts?: { hideLindon?: boolean }): GuestRequestCategory[] {
  if (!isGuestRequestHouse(house)) return [];
  if (opts?.hideLindon === true && house === 'lindon') return [];
  return GUEST_REQUEST_CATEGORIES.filter((category) => requestCategoryAllowed(house, category));
}

/** Blank status is a booked stay. Cancelled, blocked, declined, inquiry, and pending stays do not hold the house. */
export function isBookedGuestStay(status: string | null | undefined): boolean {
  if (typeof status !== 'string') return true;
  const value = status.trim().toLowerCase();
  if (!value) return true;
  if (BLOCKED_STATUS.has(value)) return false;
  if (value.startsWith('cancel') || value.startsWith('blocked') || value.startsWith('declin')) return false;
  return true;
}

export function reservationHouseId(propertyId: string | null | undefined): GuestRequestHouseId | null {
  if (typeof propertyId !== 'string') return null;
  const id = propertyId.trim().toLowerCase();
  if (!id) return null;
  if (id === 'lindon' || id.startsWith('lindon:') || id.startsWith('lindon-')) return 'lindon';
  if (id === 'ranch' || id.startsWith('ranch:') || id.startsWith('ranch-')) return 'ranch';
  if (id === 'river' || id.startsWith('river:') || id.startsWith('river-')) return 'river';
  return null;
}

export function resolveGuestRequestToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isRealDay(todayIso.trim())) return todayIso.trim();
  return denverToday(now);
}

export function guestRequestsDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Pre-arrival fulfillment for the Provo Canyon River House and Utah Mountain Ranch. Early check-in and late checkout are checked against same-day turnovers. EV charger orientation stays on River House, which has three EV chargers. Tandem stays pair River House with Ranch House. The ledger starts empty.';
  }
  return 'Pre-arrival fulfillment for the Provo Canyon River House, Utah Mountain Ranch, and Lindon House. Early check-in and late checkout are checked against same-day turnovers. EV charger orientation stays on River House, which has three EV chargers. Tandem stays pair River House with Ranch House. The ledger starts empty.';
}

export function guestRequestRefusalMessage(reason: GuestRequestRefusal, category?: string): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'category' && category === 'ev_charger_orientation') {
    return 'EV charger orientation is only at the Provo Canyon River House.';
  }
  if (reason === 'category' && category === 'tandem_river_ranch') {
    return 'Tandem stays are River House and Ranch House only.';
  }
  if (reason === 'category') return 'That request does not belong on this house.';
  if (reason === 'date') return 'Check the stay dates. Check-out is the morning after the last night.';
  if (reason === 'reservation') return 'Choose a visible booked stay, or enter the stay dates.';
  if (reason === 'full') return 'The request ledger is full.';
  if (reason === 'not_found') return 'That request is not on this desk.';
  return 'Check the house, the category, and the stay dates.';
}

export function emptyGuestRequests(): GuestRequestState {
  return { version: GUEST_REQUESTS_VERSION, requests: [] };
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

/** Strip phones, emails, prices, door codes, lockbox PINs, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubGuestRequestText(raw: unknown, house?: GuestRequestHouseId | string | null, max = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let text = replaceAll(raw, SECRET_PATTERNS);
  if (isGuestRequestHouse(house)) text = replaceAll(text, AMENITY[house]);
  const cleaned = tidy(text);
  const limit = Number.isInteger(max) && max > 0 ? max : NOTE_LIMIT;
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

function sealField(text: string, hideLindon: boolean): string {
  if (!hideLindon || !text) return text;
  return tidy(text.replace(/lindon/gi, ' '));
}

function sealDocument(text: string, hideLindon: boolean): string {
  if (!hideLindon) return text;
  return text.replace(/lindon/gi, '');
}

function readDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return isRealDay(trimmed) ? trimmed : null;
}

function stayRangeOk(checkIn: string, checkOut: string): boolean {
  if (!isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) return false;
  let cursor = checkIn;
  let nights = 0;
  while (cursor < checkOut) {
    cursor = addDays(cursor, 1);
    nights += 1;
    if (nights > MAX_NIGHTS) return false;
  }
  return nights >= 1;
}

function cleanLinkId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!trimmed || trimmed.length > 80) return null;
  return trimmed;
}

function displayLink(id: string | null, hideLindon: boolean): string | null {
  if (!id) return null;
  const cleaned = sealField(scrubGuestRequestText(id, undefined, 80), hideLindon);
  return cleaned || null;
}

function staySlots(
  reservations: readonly GuestRequestReservation[] | null | undefined,
  opts?: { hideLindon?: boolean },
): StaySlot[] {
  if (!Array.isArray(reservations)) return [];
  const hide = opts?.hideLindon === true;
  const slots: StaySlot[] = [];
  const seen = new Set<string>();
  for (const row of reservations) {
    if (!row || typeof row !== 'object') continue;
    if (typeof row.id !== 'string' || !row.id.trim()) continue;
    if (!isBookedGuestStay(row.status)) continue;
    const house = reservationHouseId(row.propertyId);
    if (!house) continue;
    if (hide && house === 'lindon') continue;
    const checkIn = readDay(row.checkIn);
    const checkOut = readDay(row.checkOut);
    if (!checkIn || !checkOut || !stayRangeOk(checkIn, checkOut)) continue;
    const id = row.id.trim();
    if (seen.has(id)) continue;
    seen.add(id);
    const guestName = typeof row.guestName === 'string' ? row.guestName : '';
    slots.push({ id, house, checkIn, checkOut, guestName });
  }
  slots.sort((a, b) => a.checkIn.localeCompare(b.checkIn) || HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house] || a.id.localeCompare(b.id));
  return slots;
}

/**
 * Early check-in collides with another booked checkout on that arrival date.
 * Late checkout collides with another booked check-in on that departure date.
 * The linked stay is not compared with itself. Other categories do not flag.
 */
export function detectTurnoverConflict(
  request:
    | {
        house?: string | null;
        category?: string | null;
        checkIn?: string | null;
        checkOut?: string | null;
        reservationId?: string | null;
      }
    | null
    | undefined,
  reservations?: readonly GuestRequestReservation[] | null,
  opts?: { hideLindon?: boolean },
): TurnoverHit {
  if (!request || !isGuestRequestHouse(request.house) || !isGuestRequestCategory(request.category)) return EMPTY_HIT;
  if (opts?.hideLindon === true && request.house === 'lindon') return EMPTY_HIT;
  if (request.category !== 'early_checkin' && request.category !== 'late_checkout') return EMPTY_HIT;
  const checkIn = readDay(request.checkIn);
  const checkOut = readDay(request.checkOut);
  if (!checkIn || !checkOut) return EMPTY_HIT;
  const self = typeof request.reservationId === 'string' ? request.reservationId.trim() : '';
  const others = staySlots(reservations, opts).filter((slot) => slot.house === request.house && slot.id !== self);
  if (request.category === 'early_checkin') {
    const hit = others.find((slot) => slot.checkOut === checkIn);
    if (!hit) return EMPTY_HIT;
    return { turnoverConflict: true, collisionDate: checkIn, againstReservationId: hit.id };
  }
  const hit = others.find((slot) => slot.checkIn === checkOut);
  if (!hit) return EMPTY_HIT;
  return { turnoverConflict: true, collisionDate: checkOut, againstReservationId: hit.id };
}

export function listVisibleReservations(
  reservations?: readonly GuestRequestReservation[] | null,
  opts?: { hideLindon?: boolean },
): ListedGuestStay[] {
  const hide = opts?.hideLindon === true;
  return staySlots(reservations, opts).map((slot) => {
    const scrubbed = sealField(scrubGuestRequestText(slot.guestName, slot.house, GUEST_LABEL_LIMIT), hide);
    return {
      id: slot.id,
      house: slot.house,
      houseLabel: sealField(HOUSE_LABEL[slot.house], hide),
      checkIn: slot.checkIn,
      checkOut: slot.checkOut,
      guestLabel: scrubbed || 'Booked stay',
    };
  });
}

function parseRequest(value: unknown): GuestRequest | null {
  if (!isRecord(value) || !isGuestRequestHouse(value.house) || !isGuestRequestCategory(value.category)) return null;
  if (!isGuestRequestStatus(value.status) || !requestCategoryAllowed(value.house, value.category)) return null;
  if (typeof value.id !== 'string') return null;
  const id = value.id.trim().toLowerCase();
  if (!ID_RE.test(id)) return null;
  const checkIn = readDay(value.checkIn);
  const checkOut = readDay(value.checkOut);
  if (!checkIn || !checkOut || !stayRangeOk(checkIn, checkOut)) return null;
  const createdIso = readDay(value.createdIso) ?? checkIn;
  const updatedIso = readDay(value.updatedIso) ?? createdIso;
  return {
    id,
    house: value.house,
    category: value.category,
    status: value.status,
    reservationId: cleanLinkId(value.reservationId),
    guestLabel: scrubGuestRequestText(value.guestLabel, value.house, GUEST_LABEL_LIMIT),
    checkIn,
    checkOut,
    fulfillmentNote: scrubGuestRequestText(value.fulfillmentNote, value.house, NOTE_LIMIT),
    createdIso,
    updatedIso,
  };
}

export function sanitizeGuestRequestState(state: unknown): GuestRequestState {
  const rows = isRecord(state) && Array.isArray(state.requests) ? state.requests : [];
  const requests: GuestRequest[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const parsed = parseRequest(row);
    if (!parsed || seen.has(parsed.id)) continue;
    seen.add(parsed.id);
    requests.push(parsed);
    if (requests.length >= GUEST_REQUEST_MAX) break;
  }
  return { version: GUEST_REQUESTS_VERSION, requests };
}

function projectGuestRequests(state: unknown, opts?: { hideLindon?: boolean }): GuestRequestState {
  const clean = sanitizeGuestRequestState(state);
  if (opts?.hideLindon !== true) return clean;
  return { version: GUEST_REQUESTS_VERSION, requests: clean.requests.filter((row) => row.house !== 'lindon') };
}

function mintId(requests: readonly { id: string }[], house: GuestRequestHouseId, category: GuestRequestCategory, checkIn: string): string {
  const root = `${house}-${category}-${checkIn}`.slice(0, 72);
  const taken = new Set(requests.map((row) => row.id));
  if (!taken.has(root)) return root;
  let n = 2;
  let next = `${root}-${n}`.slice(0, 96);
  while (taken.has(next)) {
    n += 1;
    next = `${root}-${n}`.slice(0, 96);
  }
  return next;
}

function refuse(state: GuestRequestState, reason: GuestRequestRefusal): GuestRequestWriteResult {
  return { ok: false, reason, state };
}

export function addGuestRequest(
  state: GuestRequestState | null | undefined,
  draft: GuestRequestDraft,
  opts?: GuestRequestOptions,
): GuestRequestWriteResult {
  const base = sanitizeGuestRequestState(state);
  if (base.requests.length >= GUEST_REQUEST_MAX) return refuse(base, 'full');
  if (!isGuestRequestHouse(draft.house)) return refuse(base, 'invalid');
  if (opts?.hideLindon === true && draft.house === 'lindon') return refuse(base, 'hidden');
  if (!isGuestRequestCategory(draft.category)) return refuse(base, 'invalid');
  if (!requestCategoryAllowed(draft.house, draft.category)) return refuse(base, 'category');
  const status = draft.status == null || draft.status === '' ? 'open' : draft.status;
  if (!isGuestRequestStatus(status)) return refuse(base, 'invalid');
  const today = resolveGuestRequestToday(opts?.todayIso);
  const link = cleanLinkId(draft.reservationId);
  let checkIn = readDay(draft.checkIn);
  let checkOut = readDay(draft.checkOut);
  if (link) {
    const stay = staySlots(opts?.reservations, opts).find((slot) => slot.id === link);
    if (!stay || stay.house !== draft.house) return refuse(base, 'reservation');
    checkIn = stay.checkIn;
    checkOut = stay.checkOut;
  }
  if (!checkIn || !checkOut || !stayRangeOk(checkIn, checkOut)) return refuse(base, 'date');
  const request: GuestRequest = {
    id: mintId(base.requests, draft.house, draft.category, checkIn),
    house: draft.house,
    category: draft.category,
    status,
    reservationId: link,
    guestLabel: scrubGuestRequestText(draft.guestLabel, draft.house, GUEST_LABEL_LIMIT),
    checkIn,
    checkOut,
    fulfillmentNote: scrubGuestRequestText(draft.fulfillmentNote, draft.house, NOTE_LIMIT),
    createdIso: today,
    updatedIso: today,
  };
  return { ok: true, state: { version: GUEST_REQUESTS_VERSION, requests: [...base.requests, request] }, request };
}

function withRequest(
  state: GuestRequestState | null | undefined,
  id: string,
  opts: GuestRequestOptions | undefined,
  change: (row: GuestRequest) => GuestRequest | 'drop' | GuestRequestRefusal,
): GuestRequestWriteResult {
  const base = sanitizeGuestRequestState(state);
  const key = typeof id === 'string' ? id.trim().toLowerCase() : '';
  const index = base.requests.findIndex((row) => row.id === key);
  if (index < 0) return refuse(base, 'not_found');
  const current = base.requests[index];
  if (!current) return refuse(base, 'not_found');
  if (opts?.hideLindon === true && current.house === 'lindon') return refuse(base, 'hidden');
  const changed = change(current);
  if (typeof changed === 'string') {
    if (changed === 'drop') {
      const requests = base.requests.slice();
      requests.splice(index, 1);
      return { ok: true, state: { version: GUEST_REQUESTS_VERSION, requests }, request: null };
    }
    return refuse(base, changed);
  }
  const requests = base.requests.slice();
  requests[index] = changed;
  return { ok: true, state: { version: GUEST_REQUESTS_VERSION, requests }, request: changed };
}

export function updateGuestRequestStatus(
  state: GuestRequestState | null | undefined,
  id: string,
  status: string,
  opts?: GuestRequestOptions,
): GuestRequestWriteResult {
  if (!isGuestRequestStatus(status)) return refuse(sanitizeGuestRequestState(state), 'invalid');
  const today = resolveGuestRequestToday(opts?.todayIso);
  return withRequest(state, id, opts, (row) => ({ ...row, status, updatedIso: today }));
}

export function updateGuestRequestNote(
  state: GuestRequestState | null | undefined,
  id: string,
  note: unknown,
  opts?: GuestRequestOptions,
): GuestRequestWriteResult {
  const today = resolveGuestRequestToday(opts?.todayIso);
  return withRequest(state, id, opts, (row) => ({
    ...row,
    fulfillmentNote: scrubGuestRequestText(note, row.house, NOTE_LIMIT),
    updatedIso: today,
  }));
}

export function deleteGuestRequest(
  state: GuestRequestState | null | undefined,
  id: string,
  opts?: GuestRequestOptions,
): GuestRequestWriteResult {
  return withRequest(state, id, opts, () => 'drop');
}

export function resetVisibleGuestRequests(state: GuestRequestState | null | undefined, opts?: GuestRequestOptions): GuestRequestState {
  const base = sanitizeGuestRequestState(state);
  if (opts?.hideLindon === true) {
    return { version: GUEST_REQUESTS_VERSION, requests: base.requests.filter((row) => row.house === 'lindon') };
  }
  return emptyGuestRequests();
}

function selectedHouse(query?: GuestRequestQuery): GuestRequestHouseId | 'all' {
  if (!query?.house || query.house === 'all' || !isGuestRequestHouse(query.house)) return 'all';
  return query.house;
}

function selectedStatus(query?: GuestRequestQuery): GuestRequestStatus | 'all' {
  if (!query?.status || query.status === 'all' || !isGuestRequestStatus(query.status)) return 'all';
  return query.status;
}

function selectedCategory(query?: GuestRequestQuery): GuestRequestCategory | 'all' {
  if (!query?.category || query.category === 'all' || !isGuestRequestCategory(query.category)) return 'all';
  return query.category;
}

function toListed(row: GuestRequest, query?: GuestRequestQuery): ListedGuestRequest {
  const hide = query?.hideLindon === true;
  const hit = detectTurnoverConflict(row, query?.reservations, { hideLindon: hide });
  return {
    ...row,
    guestLabel: sealField(row.guestLabel, hide),
    fulfillmentNote: sealField(row.fulfillmentNote, hide),
    reservationId: displayLink(row.reservationId, hide),
    houseLabel: sealField(HOUSE_LABEL[row.house], hide),
    categoryLabel: CATEGORY_LABEL[row.category],
    statusLabel: STATUS_LABEL[row.status],
    turnoverConflict: hit.turnoverConflict,
    collisionDate: hit.collisionDate,
    againstReservationId: displayLink(hit.againstReservationId, hide),
  };
}

function compareRequests(a: ListedGuestRequest, b: ListedGuestRequest): number {
  if (a.turnoverConflict !== b.turnoverConflict) return a.turnoverConflict ? -1 : 1;
  const statusDelta = STATUS_RANK[a.status] - STATUS_RANK[b.status];
  if (statusDelta !== 0) return statusDelta;
  if (a.checkIn !== b.checkIn) return a.checkIn < b.checkIn ? -1 : 1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function listGuestRequests(state: GuestRequestState | null | undefined, query?: GuestRequestQuery): ListedGuestRequest[] {
  if (query?.hideLindon === true && query.house === 'lindon') return [];
  const house = selectedHouse(query);
  const status = selectedStatus(query);
  const category = selectedCategory(query);
  const base = projectGuestRequests(state, { hideLindon: query?.hideLindon === true });
  return base.requests
    .filter((row) => house === 'all' || row.house === house)
    .filter((row) => status === 'all' || row.status === status)
    .filter((row) => category === 'all' || row.category === category)
    .map((row) => toListed(row, query))
    .sort(compareRequests);
}

export function listTurnoverAlerts(state: GuestRequestState | null | undefined, query?: GuestRequestQuery): ListedGuestRequest[] {
  return listGuestRequests(state, { ...query, status: 'all', category: 'all' }).filter(
    (row) => row.turnoverConflict && ACTIONABLE.has(row.status),
  );
}

export function summarizeGuestRequests(state: GuestRequestState | null | undefined, query?: GuestRequestQuery): GuestRequestSummary {
  const rows = listGuestRequests(state, { ...query, status: 'all', category: 'all' });
  return {
    asOf: resolveGuestRequestToday(query?.todayIso),
    partnerView: query?.hideLindon === true,
    total: rows.length,
    open: rows.filter((row) => row.status === 'open').length,
    ownerApproved: rows.filter((row) => row.status === 'owner_approved').length,
    staged: rows.filter((row) => row.status === 'staged').length,
    declined: rows.filter((row) => row.status === 'declined').length,
    completed: rows.filter((row) => row.status === 'completed').length,
    turnoverConflicts: rows.filter((row) => row.turnoverConflict && ACTIONABLE.has(row.status)).length,
  };
}

function staysForBrief(query?: GuestRequestQuery): ListedGuestStay[] {
  const stays = listVisibleReservations(query?.reservations, { hideLindon: query?.hideLindon === true });
  const house = selectedHouse(query);
  if (query?.hideLindon === true && query.house === 'lindon') return [];
  if (house === 'all') return stays;
  return stays.filter((stay) => stay.house === house);
}

function turnoverSentence(row: ListedGuestRequest): string | null {
  if (!row.turnoverConflict || !row.collisionDate) return null;
  if (row.category === 'early_checkin') return `another stay checks out on ${row.collisionDate}`;
  if (row.category === 'late_checkout') return `another stay checks in on ${row.collisionDate}`;
  return null;
}

export function formatGuestRequestsBrief(state: GuestRequestState | null | undefined, query?: GuestRequestQuery): string {
  const hide = query?.hideLindon === true;
  const summary = summarizeGuestRequests(state, query);
  const rows = listGuestRequests(state, { ...query, status: 'all', category: 'all' });
  const stays = staysForBrief(query);
  const alerts = rows.filter((row) => row.turnoverConflict && ACTIONABLE.has(row.status));
  const lines = [
    GUEST_REQUESTS_BRIEF_TITLE,
    `As of ${summary.asOf}`,
    guestRequestsDeskLead(hide),
    '',
    `Open ${summary.open}. Owner approved ${summary.ownerApproved}. Staged ${summary.staged}. Declined ${summary.declined}. Completed ${summary.completed}.`,
    '',
    'Booked stays in view',
  ];
  if (stays.length === 0) lines.push('  No booked stays in view.');
  else {
    for (const stay of stays) lines.push(`  ${stay.houseLabel} · ${stay.checkIn} to ${stay.checkOut}`);
  }
  lines.push('', 'Turnover collisions');
  if (alerts.length === 0) lines.push('  No same-day turnover collisions.');
  else {
    for (const row of alerts) {
      const sentence = turnoverSentence(row);
      lines.push(`  ${row.houseLabel} · ${row.categoryLabel} · ${row.checkIn} to ${row.checkOut} · ${sentence ?? 'same-day turnover'}.`);
    }
  }
  lines.push('', 'Requests');
  if (rows.length === 0) lines.push('  No pre-arrival requests recorded.');
  else {
    for (const row of rows) {
      lines.push(`  ${row.houseLabel} · ${row.categoryLabel} · ${row.statusLabel}`);
      lines.push(`    Stay ${row.checkIn} to ${row.checkOut}`);
      if (row.reservationId) lines.push(`    Linked stay ${row.reservationId}`);
      if (row.guestLabel) lines.push(`    Label: ${row.guestLabel}`);
      if (row.fulfillmentNote) lines.push(`    Note: ${row.fulfillmentNote}`);
      lines.push(`    Turnover collision: ${row.turnoverConflict ? 'yes' : 'no'}`);
    }
  }
  lines.push('', 'Leave door codes, lockbox PINs, Wi-Fi passwords, phone numbers, and prices off this sheet.');
  return sealDocument(lines.join('\n'), hide);
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeGuestRequestCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function csvLine(cells: readonly string[]): string {
  return cells.map((cell) => escapeGuestRequestCsvCell(cell)).join(',');
}

export function exportGuestRequestsCsv(state: GuestRequestState | null | undefined, query?: GuestRequestQuery): string {
  const header = [
    'id',
    'house',
    'house_label',
    'category',
    'category_label',
    'status',
    'status_label',
    'reservation_id',
    'check_in',
    'check_out',
    'guest_label',
    'fulfillment_note',
    'turnover_conflict',
    'collision_date',
    'against_reservation_id',
    'created',
    'updated',
  ];
  const lines = [header.join(',')];
  for (const row of listGuestRequests(state, { ...query, status: 'all', category: 'all' })) {
    lines.push(
      csvLine([
        row.id,
        row.house,
        row.houseLabel,
        row.category,
        row.categoryLabel,
        row.status,
        row.statusLabel,
        row.reservationId ?? '',
        row.checkIn,
        row.checkOut,
        row.guestLabel,
        row.fulfillmentNote,
        row.turnoverConflict ? 'yes' : 'no',
        row.collisionDate ?? '',
        row.againstReservationId ?? '',
        row.createdIso,
        row.updatedIso,
      ]),
    );
  }
  return sealDocument(`${lines.join('\n')}\n`, query?.hideLindon === true);
}

export function exportGuestRequestsJson(state: GuestRequestState | null | undefined, query?: GuestRequestQuery): string {
  const summary = summarizeGuestRequests(state, query);
  const requests = listGuestRequests(state, { ...query, status: 'all', category: 'all' }).map((row) => ({
    id: row.id,
    house: row.house,
    houseLabel: row.houseLabel,
    category: row.category,
    categoryLabel: row.categoryLabel,
    status: row.status,
    statusLabel: row.statusLabel,
    reservationId: row.reservationId,
    checkIn: row.checkIn,
    checkOut: row.checkOut,
    guestLabel: row.guestLabel,
    fulfillmentNote: row.fulfillmentNote,
    turnoverConflict: row.turnoverConflict,
    collisionDate: row.collisionDate,
    againstReservationId: row.againstReservationId,
    createdIso: row.createdIso,
    updatedIso: row.updatedIso,
  }));
  const body = JSON.stringify(
    {
      version: GUEST_REQUESTS_VERSION,
      title: GUEST_REQUESTS_BRIEF_TITLE,
      asOf: summary.asOf,
      partnerView: summary.partnerView,
      summary,
      requests,
    },
    null,
    2,
  );
  return sealDocument(`${body}\n`, query?.hideLindon === true);
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: GuestRequestStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(GUEST_REQUESTS_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { requests: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return { requests: parsed };
    if (!isRecord(parsed) || parsed.version !== GUEST_REQUESTS_VERSION || !Array.isArray(parsed.requests)) return null;
    return { requests: parsed.requests };
  } catch {
    return null;
  }
}

function isLindonRaw(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && value.house === 'lindon';
}

export function loadGuestRequests(store: GuestRequestStore, opts?: GuestRequestOptions): GuestRequestState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return emptyGuestRequests();
  const stored = parseStored(read.raw);
  if (!stored) return emptyGuestRequests();
  return projectGuestRequests({ version: GUEST_REQUESTS_VERSION, requests: stored.requests }, opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon rows
 * back unchanged. Unreadable storage is left alone.
 */
export function saveGuestRequests(store: GuestRequestStore, state: GuestRequestState | null | undefined, opts?: GuestRequestOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeGuestRequestState(state);
  if (!hide) {
    try {
      store.setItem(GUEST_REQUESTS_STORAGE_KEY, JSON.stringify({ version: GUEST_REQUESTS_VERSION, requests: clean.requests }));
    } catch {
      /* This visit still shows the desk when storage is blocked. */
    }
    return;
  }
  const read = readRaw(store);
  if (!read.ok) return;
  let hidden: Record<string, unknown>[] = [];
  if (read.raw != null && read.raw.trim() !== '') {
    const stored = parseStored(read.raw);
    if (!stored) return;
    hidden = stored.requests.filter(isLindonRaw);
  }
  const hiddenIds = new Set(hidden.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const visible = clean.requests.filter((row) => row.house !== 'lindon' && !hiddenIds.has(row.id));
  try {
    store.setItem(
      GUEST_REQUESTS_STORAGE_KEY,
      JSON.stringify({ version: GUEST_REQUESTS_VERSION, requests: [...visible, ...hidden] }),
    );
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function assertGuestRequestRules(): void {
  if (GUEST_REQUESTS_STORAGE_KEY !== 'uml-guest-requests-v1') throw new Error('guest request storage key');
  if (!requestCategoryAllowed('river', 'ev_charger_orientation')) throw new Error('river ev');
  if (requestCategoryAllowed('ranch', 'ev_charger_orientation') || requestCategoryAllowed('lindon', 'ev_charger_orientation')) {
    throw new Error('ev house');
  }
  if (!requestCategoryAllowed('river', 'tandem_river_ranch') || !requestCategoryAllowed('ranch', 'tandem_river_ranch')) {
    throw new Error('tandem house');
  }
  if (requestCategoryAllowed('lindon', 'tandem_river_ranch')) throw new Error('tandem lindon');
  if (emptyGuestRequests().requests.length !== 0) throw new Error('guest request starter');
  for (const house of GUEST_REQUEST_HOUSES) {
    for (const category of GUEST_REQUEST_CATEGORIES) {
      if (category === 'ev_charger_orientation' || category === 'tandem_river_ranch') continue;
      if (!requestCategoryAllowed(house, category)) throw new Error(`${house} ${category}`);
    }
  }
}

assertGuestRequestRules();
