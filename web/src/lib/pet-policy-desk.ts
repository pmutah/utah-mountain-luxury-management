/**
 * Owner pet-stay screening, owner-entered fees, and post-checkout allergen reset.
 *
 * River (Provo Canyon): no fenced yard, leash on the grounds, canyon wildlife and
 * Provo River current, paw-wipe and muddy-towel drop in the heated game garage,
 * no pets in the hot tub or barrel sauna, Main Lodge and Recreation Wing HEPA
 * turnover. Never claim a fenced yard, pool table, or arcade.
 * Ranch (foothills): fenced yard, gate-latch check, lawn waste sweep, no pets in
 * the pergola hot tub, Main House, game room, and detached casita reset. No
 * barrel sauna, septic, EV charger, or direct riverbank.
 * Lindon: fenced yard, gate-latch check, lawn waste sweep, covered porch
 * paw-wipe, upholstery and stone fireplace rug HEPA reset. No hot tub, barrel
 * sauna, game room, septic, or EV charger.
 *
 * The stay ledger starts empty. No guest, pet, fee, date, or phone is invented.
 * A partner session passes `hideLindon` and cannot see or change Lindon rows.
 * Saves and resets under that flag put Lindon rows already in
 * `uml-pet-policy-desk-v1` back untouched.
 */
import type { Reservation } from './api';
import { denverToday, isRealDay } from './market/dates';

export const PET_POLICY_STORAGE_KEY = 'uml-pet-policy-desk-v1';
export const PET_POLICY_VERSION = 1;

const TEXT_LIMIT = 400;
const REF_LIMIT = 120;
const BOOKING_LIMIT = 80;
const MAX_STAYS = 300;

export const PET_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type PetHouseId = (typeof PET_HOUSES)[number];

export const PET_STAY_STATUSES = ['pending_screening', 'approved', 'post_clean_pending', 'cleared'] as const;
export type PetStayStatus = (typeof PET_STAY_STATUSES)[number];

export const PET_ANIMAL_KINDS = ['pet', 'service_animal'] as const;
export type PetAnimalKind = (typeof PET_ANIMAL_KINDS)[number];

export const PET_RESET_IDS = [
  'hepa_vacuum',
  'upholstery_lint_roll',
  'fresh_entry_rug',
  'paw_wash_towel',
  'fenced_yard_waste_sweep',
  'hottub_cover_deck_hair',
] as const;
export type PetResetId = (typeof PET_RESET_IDS)[number];

export const ADA_SERVICE_ANIMAL_NOTICE =
  'Verify ADA and Utah service-animal exemptions before screening. Never apply a standard pet fee to a qualifying service animal. Verify policy language with counsel. This desk does not invent a fixed fee schedule. An ordinary pet fee is recorded only when an owner enters it.';

export const HOUSE_LABEL: Record<PetHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<PetHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const STATUS_LABEL: Record<PetStayStatus, string> = {
  pending_screening: 'Pending screening',
  approved: 'Approved',
  post_clean_pending: 'Post-clean pending',
  cleared: 'Cleared',
};

export type PetResetItem = { id: PetResetId; label: string };

export type PetChecklist = Partial<Record<PetResetId, boolean>>;

export type PetHouseRule = {
  house: PetHouseId;
  label: string;
  chip: string;
  setting: string;
  hasFencedYard: boolean;
  hasHotTub: boolean;
  hasBarrelSauna: boolean;
  containment: string;
  pawStation: string;
  waterRule: string;
  turnover: string;
};

export type PetStayRecord = {
  id: string;
  house: PetHouseId;
  status: PetStayStatus;
  animalKind: PetAnimalKind;
  /** Whole dollars the owner typed. Null until then. Service animals stay null. */
  feeUsd: number | null;
  reservationId: string | null;
  bookingRef: string;
  guestRef: string;
  petRef: string;
  checkIn: string | null;
  checkOut: string | null;
  notes: string;
  checklist: PetChecklist;
  openedIso: string | null;
};

export type PetPolicyState = {
  version: number;
  stays: PetStayRecord[];
};

export type PetPolicyOptions = {
  hideLindon?: boolean;
  todayIso?: string;
  reservations?: readonly Reservation[];
};

export type PetPolicyQuery = PetPolicyOptions & {
  house?: PetHouseId | 'all';
  status?: PetStayStatus | 'all';
};

export type PetStayDraft = {
  house?: string;
  animalKind?: string;
  feeUsd?: number | null;
  reservationId?: string | null;
  bookingRef?: string | null;
  guestRef?: string | null;
  petRef?: string | null;
  checkIn?: string | null;
  checkOut?: string | null;
  notes?: string | null;
};

export type PetRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity' | 'workflow' | 'service_fee';

export type PetWriteResult =
  | { ok: true; state: PetPolicyState; stay: PetStayRecord }
  | { ok: false; reason: PetRefusal; state: PetPolicyState };

export type PetReservationPick = {
  reservationId: string;
  house: PetHouseId;
  houseLabel: string;
  guestRef: string;
  checkIn: string;
  checkOut: string;
  label: string;
};

export type ListedPetStay = PetStayRecord & {
  houseLabel: string;
  statusLabel: string;
  animalLabel: string;
  feeLabel: string;
  reset: readonly PetResetItem[];
  resetComplete: boolean;
};

export type PetPolicySummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  pendingScreening: number;
  approved: number;
  postCleanPending: number;
  cleared: number;
  serviceAnimals: number;
};

export type PetPolicyStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<PetHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const STATUS_ORDER: Record<PetStayStatus, number> = {
  pending_screening: 0,
  approved: 1,
  post_clean_pending: 2,
  cleared: 3,
};
const NEXT_STATUS: Record<PetStayStatus, PetStayStatus | null> = {
  pending_screening: 'approved',
  approved: 'post_clean_pending',
  post_clean_pending: null,
  cleared: null,
};
const STAY_ID = /^(river|ranch|lindon):pet:[1-9]\d*$/;
const RESERVATION_ID = /^[A-Za-z0-9:_-]{1,80}$/;

const HEPA: PetResetItem = Object.freeze({ id: 'hepa_vacuum', label: 'HEPA vacuum' });
const LINT: PetResetItem = Object.freeze({ id: 'upholstery_lint_roll', label: 'Upholstery lint roll' });
const RUG: PetResetItem = Object.freeze({ id: 'fresh_entry_rug', label: 'Fresh entry rug' });
const TOWEL: PetResetItem = Object.freeze({ id: 'paw_wash_towel', label: 'Paw-wash towel launder' });
const YARD: PetResetItem = Object.freeze({ id: 'fenced_yard_waste_sweep', label: 'Fenced-yard waste sweep' });
const TUB: PetResetItem = Object.freeze({ id: 'hottub_cover_deck_hair', label: 'Hot-tub cover and deck hair check' });
const COMMON_RESET: readonly PetResetItem[] = Object.freeze([HEPA, LINT, RUG, TOWEL]);

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9-]{3,24}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\blockbox(?:\s+(?:pin|code))?(?:\s*(?:is|:|#|=))?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
];

const GLOBAL_AMENITY: readonly RegExp[] = [
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bseptics?(?:\s+(?:tank|system|field))?s?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
];

const RIVER_AMENITY: readonly RegExp[] = [
  ...GLOBAL_AMENITY,
  /\bfenced[\s-]?yards?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bdetached\s+casitas?\b/gi,
  /\bcasitas?\b/gi,
  /\bpergolas?\b/gi,
  /\bcovered\s+porches?\b/gi,
  /\bstone\s+fireplaces?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  ...GLOBAL_AMENITY,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\briverbanks?\b/gi,
  /\briver\s*banks?\b/gi,
  /\bprovo\s+rivers?\b/gi,
  /\briver\s+currents?\b/gi,
  /\briversides?\b/gi,
  /\bmain\s+lodges?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\bheated\s+game\s+garages?\b/gi,
  /\bgame\s+garages?\b/gi,
  /\bcovered\s+porches?\b/gi,
  /\bstone\s+fireplaces?\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  ...GLOBAL_AMENITY,
  /\bhot\s*tubs?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bdetached\s+casitas?\b/gi,
  /\bcasitas?\b/gi,
  /\bpergolas?\b/gi,
  /\bmain\s+lodges?\b/gi,
  /\brecreation\s+wings?\b/gi,
  /\bheated\s+game\s+garages?\b/gi,
  /\bgame\s+garages?\b/gi,
  /\briverbanks?\b/gi,
  /\briver\s*banks?\b/gi,
  /\bprovo\s+rivers?\b/gi,
  /\briversides?\b/gi,
];

const AMENITY: Record<PetHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function ruleFor(house: PetHouseId): PetHouseRule {
  if (house === 'river') {
    return {
      house,
      label: HOUSE_LABEL.river,
      chip: HOUSE_CHIP.river,
      setting: 'Provo Canyon',
      hasFencedYard: false,
      hasHotTub: true,
      hasBarrelSauna: true,
      containment:
        'No fenced yard. Leash on the grounds is mandatory. Canyon wildlife awareness and Provo River current awareness.',
      pawStation: 'Paw-wipe and muddy-towel drop in the heated game garage.',
      waterRule: 'Strict no-pets-in-water rule for the hot tub and the barrel sauna.',
      turnover: 'Main Lodge and Recreation Wing HEPA and upholstery turnover sweep.',
    };
  }
  if (house === 'ranch') {
    return {
      house,
      label: HOUSE_LABEL.ranch,
      chip: HOUSE_CHIP.ranch,
      setting: 'Foothills',
      hasFencedYard: true,
      hasHotTub: true,
      hasBarrelSauna: false,
      containment:
        'Fenced yard with a gate-latch check pre-arrival and a complete lawn waste sweep post-checkout.',
      pawStation: 'Paw-wash towels are laundered at checkout after the yard gate-latch check.',
      waterRule: 'No pets in the pergola hot tub.',
      turnover: 'Main House, game room, and detached casita HEPA and upholstery turnover reset.',
    };
  }
  return {
    house,
    label: HOUSE_LABEL.lindon,
    chip: HOUSE_CHIP.lindon,
    setting: 'Utah Valley',
    hasFencedYard: true,
    hasHotTub: false,
    hasBarrelSauna: false,
    containment: 'Fenced yard with a gate-latch check and a checkout lawn waste sweep.',
    pawStation: 'Covered porch paw-wipe station.',
    waterRule: 'No spa water feature is on this house.',
    turnover: 'Upholstery and stone fireplace rug HEPA reset.',
  };
}

export const PET_HOUSE_RULES: readonly PetHouseRule[] = Object.freeze(PET_HOUSES.map((house) => Object.freeze(ruleFor(house))));

export function petHouseRule(house: PetHouseId): PetHouseRule {
  const rule = PET_HOUSE_RULES.find((row) => row.house === house);
  return rule ?? ruleFor(house);
}

export function requiredPetReset(house: PetHouseId): readonly PetResetItem[] {
  if (house === 'river') return Object.freeze([...COMMON_RESET, TUB]);
  if (house === 'ranch') return Object.freeze([...COMMON_RESET, YARD, TUB]);
  return Object.freeze([...COMMON_RESET, YARD]);
}

export function visiblePetHouses(hideLindonOrOpts: boolean | PetPolicyOptions = false): PetHouseId[] {
  const hide = typeof hideLindonOrOpts === 'boolean' ? hideLindonOrOpts : hideLindonOrOpts?.hideLindon === true;
  if (hide) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function isPetHouse(value: unknown): value is PetHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

export function resolvePetToday(todayIso?: string): string {
  if (typeof todayIso === 'string' && isRealDay(todayIso.trim())) return todayIso.trim();
  return denverToday();
}

export function petDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Pet-stay screening, owner-entered fees, and post-checkout allergen reset for the Provo Canyon River House and the Ranch House. The stay ledger starts empty. No fixed fee schedule is published here.';
  }
  return 'Pet-stay screening, owner-entered fees, and post-checkout allergen reset for the Provo Canyon River House, the Ranch House, and Lindon House. The stay ledger starts empty. No fixed fee schedule is published here.';
}

export function petRefusalMessage(reason: PetRefusal): string {
  if (reason === 'hidden') return 'That house is off this desk.';
  if (reason === 'service_fee') return 'A qualifying service animal is not charged a pet fee.';
  if (reason === 'amenity') return 'That reset item is not on this house.';
  if (reason === 'workflow') return 'That status change is not available yet.';
  if (reason === 'not_found') return 'That pet stay is not on this desk.';
  return 'Check the house, the dates, and the booking reference.';
}

export function starterPetPolicyState(): PetPolicyState {
  return { version: PET_POLICY_VERSION, stays: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isLindonHouse(house: unknown): boolean {
  return typeof house === 'string' && house.trim().toLowerCase() === 'lindon';
}

function isLindonId(id: unknown): boolean {
  return typeof id === 'string' && id.trim().toLowerCase().startsWith('lindon:');
}

function targetsHidden(opts: PetPolicyOptions | undefined, house?: unknown, id?: unknown): boolean {
  if (opts?.hideLindon !== true) return false;
  return isLindonHouse(house) || isLindonId(id);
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

type ScrubOpts = { house?: PetHouseId; max?: number };

function readScrubOpts(houseOrOpts?: PetHouseId | ScrubOpts): ScrubOpts {
  if (typeof houseOrOpts === 'string' && isPetHouse(houseOrOpts)) return { house: houseOrOpts };
  if (houseOrOpts && typeof houseOrOpts === 'object') return houseOrOpts;
  return {};
}

/** Strip phones, emails, door codes, lockbox PINs, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubPetText(raw: unknown, houseOrOpts?: PetHouseId | ScrubOpts): string {
  if (typeof raw !== 'string') return '';
  const opts = readScrubOpts(houseOrOpts);
  let text = replaceAll(raw, SECRET_PATTERNS);
  if (opts.house) text = replaceAll(text, AMENITY[opts.house]);
  const cleaned = tidy(text);
  const limit = typeof opts.max === 'number' && Number.isInteger(opts.max) && opts.max > 0 ? opts.max : TEXT_LIMIT;
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

function presentField(text: string, hide: boolean): string {
  if (!hide) return text;
  const cleaned = text.replace(/\blindon\b/gi, '').replace(/ {2,}/g, ' ').trim();
  return /[A-Za-z0-9]/.test(cleaned) ? cleaned : '';
}

function sealPartner(text: string, hide: boolean): string {
  if (!hide) return text;
  return text.replace(/\blindon\b/gi, '');
}

function normalizeFee(value: number): number | null {
  if (!Number.isFinite(value) || value < 0 || value > 10000) return null;
  const cents = Math.round((value + Number.EPSILON) * 100);
  const normalized = cents / 100;
  if (Math.abs(normalized - value) > 0.001) return null;
  return normalized;
}

function blankChecklist(house: PetHouseId): PetChecklist {
  const checklist: PetChecklist = {};
  for (const item of requiredPetReset(house)) checklist[item.id] = false;
  return checklist;
}

function readChecklist(value: unknown, house: PetHouseId): PetChecklist {
  const stored = isRecord(value) ? value : {};
  const checklist: PetChecklist = {};
  for (const item of requiredPetReset(house)) checklist[item.id] = stored[item.id] === true;
  return checklist;
}

function readIso(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return isRealDay(trimmed) ? trimmed : null;
}

function pairDates(checkIn: string | null, checkOut: string | null): { checkIn: string | null; checkOut: string | null } {
  if (checkIn && checkOut && checkOut > checkIn) return { checkIn, checkOut };
  return { checkIn: null, checkOut: null };
}

function readAnimal(value: unknown): PetAnimalKind | null {
  return value === 'pet' || value === 'service_animal' ? value : null;
}

function readStatus(value: unknown): PetStayStatus | null {
  return PET_STAY_STATUSES.includes(value as PetStayStatus) ? (value as PetStayStatus) : null;
}

function readReservationId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return RESERVATION_ID.test(trimmed) ? trimmed : null;
}

function feeLabelOf(stay: PetStayRecord): string {
  if (stay.animalKind === 'service_animal') return 'Not applied';
  if (stay.feeUsd == null) return 'Not entered';
  return String(stay.feeUsd);
}

function sanitizeStay(value: unknown): PetStayRecord | null {
  if (!isRecord(value) || !isPetHouse(value.house) || typeof value.id !== 'string' || !STAY_ID.test(value.id)) return null;
  if (!value.id.startsWith(`${value.house}:`)) return null;
  const status = readStatus(value.status);
  const animalKind = readAnimal(value.animalKind);
  if (!status || !animalKind) return null;
  const dates = pairDates(readIso(value.checkIn), readIso(value.checkOut));
  const feeUsd = animalKind === 'service_animal' || typeof value.feeUsd !== 'number' ? null : normalizeFee(value.feeUsd);
  return {
    id: value.id,
    house: value.house,
    status,
    animalKind,
    feeUsd,
    reservationId: readReservationId(value.reservationId),
    bookingRef: scrubPetText(value.bookingRef, { house: value.house, max: BOOKING_LIMIT }),
    guestRef: scrubPetText(value.guestRef, { house: value.house, max: REF_LIMIT }),
    petRef: scrubPetText(value.petRef, { house: value.house, max: REF_LIMIT }),
    checkIn: dates.checkIn,
    checkOut: dates.checkOut,
    notes: scrubPetText(value.notes, { house: value.house, max: TEXT_LIMIT }),
    checklist: readChecklist(value.checklist, value.house),
    openedIso: readIso(value.openedIso),
  };
}

function compareStays(a: PetStayRecord, b: PetStayRecord): number {
  const statusDelta = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
  if (statusDelta !== 0) return statusDelta;
  const aIn = a.checkIn ?? '';
  const bIn = b.checkIn ?? '';
  if (aIn !== bIn) return aIn < bIn ? -1 : 1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function sanitizePetPolicyState(state: unknown): PetPolicyState {
  const incoming = isRecord(state) && Array.isArray(state.stays) ? state.stays : [];
  const seen = new Set<string>();
  const stays: PetStayRecord[] = [];
  for (const row of incoming) {
    const stay = sanitizeStay(row);
    if (!stay || seen.has(stay.id)) continue;
    seen.add(stay.id);
    stays.push(stay);
    if (stays.length >= MAX_STAYS) break;
  }
  stays.sort(compareStays);
  return { version: PET_POLICY_VERSION, stays };
}

function project(state: PetPolicyState, opts?: PetPolicyOptions): PetPolicyState {
  if (opts?.hideLindon !== true) return state;
  return { version: PET_POLICY_VERSION, stays: state.stays.filter((stay) => stay.house !== 'lindon') };
}

function fail(state: PetPolicyState, reason: PetRefusal, opts?: PetPolicyOptions): PetWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function scopedHouses(query?: PetPolicyQuery): PetHouseId[] {
  const visible = visiblePetHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isPetHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(stay: PetStayRecord, hide: boolean): ListedPetStay {
  const reset = requiredPetReset(stay.house);
  return {
    ...stay,
    bookingRef: presentField(stay.bookingRef, hide),
    guestRef: presentField(stay.guestRef, hide),
    petRef: presentField(stay.petRef, hide),
    notes: presentField(stay.notes, hide),
    houseLabel: presentField(HOUSE_LABEL[stay.house], hide),
    statusLabel: STATUS_LABEL[stay.status],
    animalLabel: stay.animalKind === 'service_animal' ? 'Service animal' : 'Ordinary pet',
    feeLabel: feeLabelOf(stay),
    reset,
    resetComplete: reset.every((item) => stay.checklist[item.id] === true),
  };
}

export function listPetStays(state: PetPolicyState | null | undefined, query?: PetPolicyQuery): ListedPetStay[] {
  const houses = new Set(scopedHouses(query));
  const status = query?.status;
  const hide = query?.hideLindon === true;
  if (status && status !== 'all' && !readStatus(status)) return [];
  return project(sanitizePetPolicyState(state), query)
    .stays.filter((stay) => houses.has(stay.house) && (!status || status === 'all' || stay.status === status))
    .map((stay) => decorate(stay, hide));
}

export function summarizePetStays(state: PetPolicyState | null | undefined, query?: PetPolicyQuery): PetPolicySummary {
  const rows = listPetStays(state, query);
  return {
    asOf: resolvePetToday(query?.todayIso),
    partnerView: query?.hideLindon === true,
    total: rows.length,
    pendingScreening: rows.filter((stay) => stay.status === 'pending_screening').length,
    approved: rows.filter((stay) => stay.status === 'approved').length,
    postCleanPending: rows.filter((stay) => stay.status === 'post_clean_pending').length,
    cleared: rows.filter((stay) => stay.status === 'cleared').length,
    serviceAnimals: rows.filter((stay) => stay.animalKind === 'service_animal').length,
  };
}

function isConfirmedPetReservation(status: unknown): boolean {
  if (status == null) return true;
  if (typeof status !== 'string') return false;
  const value = status.trim().toLowerCase();
  if (!value) return true;
  if (value.startsWith('cancel') || value.startsWith('blocked') || value.startsWith('declin')) return false;
  return true;
}

function houseFromProperty(propertyId: unknown): PetHouseId | null {
  if (typeof propertyId !== 'string') return null;
  const id = propertyId.trim().toLowerCase();
  if (id === 'lindon' || id.startsWith('lindon:') || id.startsWith('lindon-')) return 'lindon';
  if (id === 'ranch' || id.startsWith('ranch:') || id.startsWith('ranch-')) return 'ranch';
  if (id === 'river' || id.startsWith('river:') || id.startsWith('river-')) return 'river';
  return null;
}

/** Upcoming confirmed stays. Cancelled stays are skipped. Lindon is omitted when `hideLindon` is set. */
export function listPetReservationPicks(
  reservations: readonly Reservation[] | null | undefined,
  opts?: PetPolicyOptions,
): PetReservationPick[] {
  const hide = opts?.hideLindon === true;
  const today = resolvePetToday(opts?.todayIso);
  const visible = new Set(visiblePetHouses(hide));
  const picks: PetReservationPick[] = [];
  const seen = new Set<string>();
  for (const candidate of Array.isArray(reservations) ? reservations : []) {
    if (!isRecord(candidate) || typeof candidate.id !== 'string' || !RESERVATION_ID.test(candidate.id.trim())) continue;
    if (!isConfirmedPetReservation(candidate.status)) continue;
    const house = houseFromProperty(candidate.propertyId);
    if (!house || !visible.has(house) || seen.has(candidate.id.trim())) continue;
    const checkIn = typeof candidate.checkIn === 'string' ? candidate.checkIn.trim() : '';
    const checkOut = typeof candidate.checkOut === 'string' ? candidate.checkOut.trim() : '';
    if (!isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn || checkOut < today) continue;
    const reservationId = candidate.id.trim();
    seen.add(reservationId);
    const guestSource = typeof candidate.guestName === 'string' ? candidate.guestName : '';
    const scrubbed = scrubPetText(guestSource, { house, max: REF_LIMIT });
    const guestRef = presentField(scrubbed || 'Confirmed stay', hide);
    const houseLabel = presentField(HOUSE_LABEL[house], hide);
    picks.push({
      reservationId,
      house,
      houseLabel,
      guestRef,
      checkIn,
      checkOut,
      label: `${HOUSE_CHIP[house]} · ${guestRef} · ${checkIn} to ${checkOut}`,
    });
  }
  picks.sort((a, b) => {
    if (a.checkIn !== b.checkIn) return a.checkIn < b.checkIn ? -1 : 1;
    const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
    if (houseDelta !== 0) return houseDelta;
    return a.reservationId < b.reservationId ? -1 : 1;
  });
  return picks;
}

function readDraftDate(value: unknown): string | null | 'bad' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  return isRealDay(trimmed) ? trimmed : 'bad';
}

function draftFee(value: unknown, kind: PetAnimalKind): number | null | 'bad' | 'service_fee' {
  if (value == null || value === '') return null;
  if (kind === 'service_animal') return 'service_fee';
  if (typeof value !== 'number') return 'bad';
  const normalized = normalizeFee(value);
  return normalized == null ? 'bad' : normalized;
}

function nextStayId(stays: readonly PetStayRecord[], house: PetHouseId): string {
  const matcher = new RegExp(`^${house}:pet:(\\d+)$`);
  let max = 0;
  for (const stay of stays) {
    const match = matcher.exec(stay.id);
    if (!match) continue;
    max = Math.max(max, Number(match[1]));
  }
  return `${house}:pet:${max + 1}`;
}

function replaceStay(state: PetPolicyState, next: PetStayRecord): PetPolicyState {
  return {
    version: PET_POLICY_VERSION,
    stays: state.stays.map((stay) => (stay.id === next.id ? next : stay)),
  };
}

export function logPetStay(
  state: PetPolicyState | null | undefined,
  draft: PetStayDraft,
  opts?: PetPolicyOptions,
): PetWriteResult {
  const clean = sanitizePetPolicyState(state);
  const draftRecord = isRecord(draft) ? draft : {};
  if (targetsHidden(opts, draftRecord.house, draftRecord.reservationId)) return fail(clean, 'hidden', opts);
  const animalKind = readAnimal(draftRecord.animalKind);
  if (!animalKind) return fail(clean, 'invalid', opts);
  const fee = draftFee(draftRecord.feeUsd, animalKind);
  if (fee === 'service_fee') return fail(clean, 'service_fee', opts);
  if (fee === 'bad') return fail(clean, 'invalid', opts);

  let house: PetHouseId | null = isPetHouse(draftRecord.house) ? draftRecord.house : null;
  let reservationId: string | null = null;
  let checkIn: string | null = null;
  let checkOut: string | null = null;
  let guestRef = '';
  let bookingRef = '';

  const requestedReservation = typeof draftRecord.reservationId === 'string' ? draftRecord.reservationId.trim() : '';
  if (requestedReservation) {
    const visiblePicks = listPetReservationPicks(opts?.reservations, opts);
    const pick = visiblePicks.find((row) => row.reservationId === requestedReservation);
    if (!pick) {
      if (opts?.hideLindon === true) {
        const ownerPicks = listPetReservationPicks(opts.reservations, { todayIso: opts.todayIso, hideLindon: false });
        const hiddenPick = ownerPicks.find((row) => row.reservationId === requestedReservation);
        if (hiddenPick && targetsHidden(opts, hiddenPick.house, requestedReservation)) return fail(clean, 'hidden', opts);
      }
      return fail(clean, 'invalid', opts);
    }
    if (house && house !== pick.house) return fail(clean, 'invalid', opts);
    if (clean.stays.some((stay) => stay.reservationId === pick.reservationId)) return fail(clean, 'invalid', opts);
    house = pick.house;
    reservationId = pick.reservationId;
    checkIn = pick.checkIn;
    checkOut = pick.checkOut;
    guestRef = pick.guestRef;
    const typedBooking = scrubPetText(draftRecord.bookingRef, { house, max: BOOKING_LIMIT });
    bookingRef = typedBooking.length >= 2 ? typedBooking : pick.reservationId;
  } else {
    if (!house) return fail(clean, 'invalid', opts);
    if (targetsHidden(opts, house)) return fail(clean, 'hidden', opts);
    const start = readDraftDate(draftRecord.checkIn);
    const end = readDraftDate(draftRecord.checkOut);
    if (start === 'bad' || end === 'bad') return fail(clean, 'invalid', opts);
    if ((start && !end) || (!start && end) || (start && end && end <= start)) return fail(clean, 'invalid', opts);
    checkIn = start;
    checkOut = end;
    bookingRef = scrubPetText(draftRecord.bookingRef, { house, max: BOOKING_LIMIT });
    guestRef = scrubPetText(draftRecord.guestRef, { house, max: REF_LIMIT });
    if (bookingRef.length < 2) return fail(clean, 'invalid', opts);
  }

  const stay: PetStayRecord = {
    id: nextStayId(clean.stays, house),
    house,
    status: 'pending_screening',
    animalKind,
    feeUsd: fee,
    reservationId,
    bookingRef,
    guestRef,
    petRef: scrubPetText(draftRecord.petRef, { house, max: REF_LIMIT }),
    checkIn,
    checkOut,
    notes: scrubPetText(draftRecord.notes, { house, max: TEXT_LIMIT }),
    checklist: blankChecklist(house),
    openedIso: resolvePetToday(opts?.todayIso),
  };
  const next = sanitizePetPolicyState({ version: PET_POLICY_VERSION, stays: [...clean.stays, stay] });
  const saved = next.stays.find((row) => row.id === stay.id);
  if (!saved) return fail(clean, 'invalid', opts);
  return { ok: true, state: project(next, opts), stay: saved };
}

function findStay(state: PetPolicyState, id: string): PetStayRecord | null {
  return state.stays.find((stay) => stay.id === id) ?? null;
}

export function advancePetStay(state: PetPolicyState | null | undefined, id: string, opts?: PetPolicyOptions): PetWriteResult {
  const clean = sanitizePetPolicyState(state);
  if (targetsHidden(opts, undefined, id)) return fail(clean, 'hidden', opts);
  const stay = typeof id === 'string' ? findStay(clean, id) : null;
  if (!stay) return fail(clean, 'not_found', opts);
  if (targetsHidden(opts, stay.house, stay.id)) return fail(clean, 'hidden', opts);
  const status = NEXT_STATUS[stay.status];
  if (!status) return fail(clean, 'workflow', opts);
  const nextStay: PetStayRecord = { ...stay, status };
  return { ok: true, state: project(replaceStay(clean, nextStay), opts), stay: nextStay };
}

export function setPetChecklist(
  state: PetPolicyState | null | undefined,
  id: string,
  key: string,
  done: boolean,
  opts?: PetPolicyOptions,
): PetWriteResult {
  const clean = sanitizePetPolicyState(state);
  if (targetsHidden(opts, undefined, id)) return fail(clean, 'hidden', opts);
  const stay = typeof id === 'string' ? findStay(clean, id) : null;
  if (!stay) return fail(clean, 'not_found', opts);
  if (targetsHidden(opts, stay.house, stay.id)) return fail(clean, 'hidden', opts);
  if (stay.status !== 'post_clean_pending') return fail(clean, 'workflow', opts);
  if (typeof done !== 'boolean' || !PET_RESET_IDS.includes(key as PetResetId)) return fail(clean, 'invalid', opts);
  const resetId = key as PetResetId;
  if (!requiredPetReset(stay.house).some((item) => item.id === resetId)) return fail(clean, 'amenity', opts);
  const nextStay: PetStayRecord = { ...stay, checklist: { ...stay.checklist, [resetId]: done } };
  return { ok: true, state: project(replaceStay(clean, nextStay), opts), stay: nextStay };
}

export function completePetReset(state: PetPolicyState | null | undefined, id: string, opts?: PetPolicyOptions): PetWriteResult {
  const clean = sanitizePetPolicyState(state);
  if (targetsHidden(opts, undefined, id)) return fail(clean, 'hidden', opts);
  const stay = typeof id === 'string' ? findStay(clean, id) : null;
  if (!stay) return fail(clean, 'not_found', opts);
  if (targetsHidden(opts, stay.house, stay.id)) return fail(clean, 'hidden', opts);
  if (stay.status !== 'post_clean_pending') return fail(clean, 'workflow', opts);
  const ready = requiredPetReset(stay.house).every((item) => stay.checklist[item.id] === true);
  if (!ready) return fail(clean, 'workflow', opts);
  const nextStay: PetStayRecord = { ...stay, status: 'cleared' };
  return { ok: true, state: project(replaceStay(clean, nextStay), opts), stay: nextStay };
}

export function deletePetStay(state: PetPolicyState | null | undefined, id: string, opts?: PetPolicyOptions): PetWriteResult {
  const clean = sanitizePetPolicyState(state);
  if (targetsHidden(opts, undefined, id)) return fail(clean, 'hidden', opts);
  const stay = typeof id === 'string' ? findStay(clean, id) : null;
  if (!stay) return fail(clean, 'not_found', opts);
  if (targetsHidden(opts, stay.house, stay.id)) return fail(clean, 'hidden', opts);
  const next = { version: PET_POLICY_VERSION, stays: clean.stays.filter((row) => row.id !== stay.id) };
  return { ok: true, state: project(next, opts), stay };
}

/**
 * Clears visible houses. A partner reset keeps Lindon rows already on the
 * state object untouched and does not scrub them.
 */
export function resetVisiblePetStays(state: PetPolicyState | null | undefined, opts?: PetPolicyOptions): PetPolicyState {
  if (opts?.hideLindon !== true) return starterPetPolicyState();
  const incoming = isRecord(state) && Array.isArray(state.stays) ? state.stays : [];
  const hidden: PetStayRecord[] = [];
  for (const row of incoming) {
    if (!isRecord(row) || !isLindonHouse(row.house)) continue;
    hidden.push({ ...row } as PetStayRecord);
  }
  return { version: PET_POLICY_VERSION, stays: hidden };
}

function ruleLines(rule: PetHouseRule): string[] {
  const lines = [
    rule.label,
    `Setting: ${rule.setting}`,
    `Containment: ${rule.containment}`,
    `Paw station: ${rule.pawStation}`,
  ];
  if (rule.waterRule) lines.push(`Water: ${rule.waterRule}`);
  lines.push(`Turnover: ${rule.turnover}`);
  lines.push('Post-checkout reset:');
  for (const item of requiredPetReset(rule.house)) lines.push(`- ${item.label}`);
  return lines;
}

/** Plain-text housekeeper pet-turnover alert. Honors hideLindon. */
export function formatPetTurnoverAlert(state: PetPolicyState | null | undefined, query?: PetPolicyQuery): string {
  const summary = summarizePetStays(state, query);
  const stays = listPetStays(state, query);
  const hide = query?.hideLindon === true;
  const lines = [
    'Housekeeper Pet-Turnover Alert',
    `As of ${summary.asOf}`,
    '',
    ADA_SERVICE_ANIMAL_NOTICE,
    '',
  ];
  for (const house of scopedHouses(query)) {
    lines.push(...ruleLines(petHouseRule(house)));
    lines.push('');
  }
  lines.push('Pet stays');
  if (stays.length === 0) {
    lines.push('No pet stays logged.');
  } else {
    for (const stay of stays) {
      const dates = stay.checkIn && stay.checkOut ? `${stay.checkIn} to ${stay.checkOut}` : 'dates not recorded';
      lines.push(`- ${stay.houseLabel} · ${stay.statusLabel} · ${stay.animalLabel} · ${dates} · ${stay.bookingRef || 'no booking ref'}`);
      if (stay.guestRef) lines.push(`  Guest ref: ${stay.guestRef}`);
      if (stay.petRef) lines.push(`  Pet ref: ${stay.petRef}`);
      lines.push(`  Fee: ${stay.feeLabel}`);
      const reset = stay.reset.map((item) => `${item.label} ${stay.checklist[item.id] === true ? 'done' : 'not done'}`).join('; ');
      lines.push(`  Reset: ${reset}`);
      if (stay.notes) lines.push(`  Notes: ${stay.notes}`);
    }
  }
  lines.push('');
  lines.push('Leave door codes, lockbox PINs, Wi-Fi passwords, and phone numbers off this sheet.');
  return sealPartner(`${lines.join('\n')}\n`, hide);
}

/** RFC-style cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapePetCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportPetCsv(state: PetPolicyState | null | undefined, query?: PetPolicyQuery): string {
  const header = [
    'stay',
    'id',
    'house',
    'house_label',
    'status',
    'animal_kind',
    'fee_usd',
    'reservation_id',
    'booking_ref',
    'guest_ref',
    'pet_ref',
    'check_in',
    'check_out',
    'checklist',
    'notes',
    'opened_iso',
  ];
  const lines = [header.join(',')];
  for (const stay of listPetStays(state, query)) {
    const checklist = stay.reset.map((item) => `${item.id}:${stay.checklist[item.id] === true ? 'yes' : 'no'}`).join('; ');
    const cells = [
      'stay',
      stay.id,
      stay.house,
      stay.houseLabel,
      stay.status,
      stay.animalKind,
      stay.feeUsd == null ? '' : String(stay.feeUsd),
      stay.reservationId ?? '',
      stay.bookingRef,
      stay.guestRef,
      stay.petRef,
      stay.checkIn ?? '',
      stay.checkOut ?? '',
      checklist,
      stay.notes,
      stay.openedIso ?? '',
    ];
    lines.push(cells.map((cell) => escapePetCsvCell(cell)).join(','));
  }
  return sealPartner(`${lines.join('\n')}\n`, query?.hideLindon === true);
}

export function exportPetJson(state: PetPolicyState | null | undefined, query?: PetPolicyQuery): string {
  const summary = summarizePetStays(state, query);
  const hide = query?.hideLindon === true;
  const payload = {
    storageKey: PET_POLICY_STORAGE_KEY,
    partnerView: summary.partnerView,
    asOf: summary.asOf,
    adaNotice: ADA_SERVICE_ANIMAL_NOTICE,
    rules: scopedHouses(query).map((house) => {
      const rule = petHouseRule(house);
      return {
        house: rule.house,
        label: presentField(rule.label, hide),
        setting: rule.setting,
        hasFencedYard: rule.hasFencedYard,
        hasHotTub: rule.hasHotTub,
        hasBarrelSauna: rule.hasBarrelSauna,
        containment: rule.containment,
        pawStation: rule.pawStation,
        waterRule: rule.waterRule,
        turnover: rule.turnover,
        reset: requiredPetReset(house).map((item) => ({ id: item.id, label: item.label })),
      };
    }),
    stays: listPetStays(state, query).map((stay) => ({
      id: stay.id,
      house: stay.house,
      houseLabel: stay.houseLabel,
      status: stay.status,
      statusLabel: stay.statusLabel,
      animalKind: stay.animalKind,
      animalLabel: stay.animalLabel,
      feeUsd: stay.feeUsd,
      feeLabel: stay.feeLabel,
      reservationId: stay.reservationId,
      bookingRef: stay.bookingRef,
      guestRef: stay.guestRef,
      petRef: stay.petRef,
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      notes: stay.notes,
      openedIso: stay.openedIso,
      resetComplete: stay.resetComplete,
      checklist: stay.reset.map((item) => ({
        id: item.id,
        label: item.label,
        done: stay.checklist[item.id] === true,
      })),
    })),
    summary,
  };
  return sealPartner(`${JSON.stringify(payload, null, 2)}\n`, hide);
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: PetPolicyStore): RawRead {
  try {
    const value = store.getItem(PET_POLICY_STORAGE_KEY);
    return { ok: true, raw: typeof value === 'string' ? value : null };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { stays: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== PET_POLICY_VERSION) return null;
    if (!Array.isArray(parsed.stays)) return null;
    return { stays: parsed.stays };
  } catch {
    return null;
  }
}

export function loadPetPolicyDesk(store: PetPolicyStore, opts?: PetPolicyOptions): PetPolicyState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterPetPolicyState();
  const stored = parseStored(read.raw);
  if (!stored) return starterPetPolicyState();
  return project(sanitizePetPolicyState({ version: PET_POLICY_VERSION, stays: stored.stays }), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon stay
 * rows back unchanged. Unreadable storage is left alone.
 */
export function savePetPolicyDesk(store: PetPolicyStore, state: PetPolicyState | null | undefined, opts?: PetPolicyOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizePetPolicyState(state);
  if (!hide) {
    try {
      store.setItem(PET_POLICY_STORAGE_KEY, JSON.stringify({ version: PET_POLICY_VERSION, stays: clean.stays }));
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
    for (const row of stored.stays) {
      if (!isRecord(row) || !isLindonHouse(row.house)) continue;
      kept.push({ ...row });
    }
  }
  const visible = project(clean, { hideLindon: true }).stays;
  const keptIds = new Set(kept.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const stays = [...visible.filter((stay) => !keptIds.has(stay.id)), ...kept];
  try {
    store.setItem(PET_POLICY_STORAGE_KEY, JSON.stringify({ version: PET_POLICY_VERSION, stays }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function ruleBlob(house: PetHouseId): string {
  const rule = petHouseRule(house);
  return [rule.containment, rule.pawStation, rule.waterRule, rule.turnover, ...requiredPetReset(house).map((item) => item.label)].join('\n');
}

function assertCatalog(): void {
  const river = petHouseRule('river');
  const ranch = petHouseRule('ranch');
  const lindon = petHouseRule('lindon');
  const riverBlob = ruleBlob('river');
  const ranchBlob = ruleBlob('ranch');
  const lindonBlob = ruleBlob('lindon');
  if (river.hasFencedYard || !river.hasHotTub || !river.hasBarrelSauna) throw new Error('river flags');
  if (!ranch.hasFencedYard || !ranch.hasHotTub || ranch.hasBarrelSauna) throw new Error('ranch flags');
  if (!lindon.hasFencedYard || lindon.hasHotTub || lindon.hasBarrelSauna) throw new Error('lindon flags');
  if (requiredPetReset('river').some((item) => item.id === 'fenced_yard_waste_sweep')) throw new Error('river yard sweep');
  if (!requiredPetReset('river').some((item) => item.id === 'hottub_cover_deck_hair')) throw new Error('river tub');
  if (!requiredPetReset('ranch').some((item) => item.id === 'fenced_yard_waste_sweep')) throw new Error('ranch yard');
  if (!requiredPetReset('ranch').some((item) => item.id === 'hottub_cover_deck_hair')) throw new Error('ranch tub');
  if (requiredPetReset('ranch').some((item) => /sauna/i.test(`${item.id} ${item.label}`))) throw new Error('ranch sauna check');
  if (!requiredPetReset('lindon').some((item) => item.id === 'fenced_yard_waste_sweep')) throw new Error('lindon yard');
  if (requiredPetReset('lindon').some((item) => item.id === 'hottub_cover_deck_hair' || /sauna|hot/i.test(item.label))) {
    throw new Error('lindon water check');
  }
  if (starterPetPolicyState().stays.length !== 0) throw new Error('starter not empty');
  if (!/No fenced yard/.test(river.containment) || !/Leash/.test(river.containment)) throw new Error('river leash');
  if (!/heated game garage/.test(river.pawStation) || !/barrel sauna/.test(river.waterRule)) throw new Error('river water');
  if (!/Main Lodge/.test(river.turnover) || !/Recreation Wing/.test(river.turnover)) throw new Error('river turnover');
  if (/pool table|arcade|detached casita|game room|covered porch|stone fireplace|Fenced-yard waste sweep/i.test(riverBlob)) {
    throw new Error('river amenity leak');
  }
  if (!/Fenced yard/.test(ranch.containment) || !/gate-latch/.test(ranch.containment)) throw new Error('ranch yard copy');
  if (!/pergola hot tub/.test(ranch.waterRule) || !/game room/.test(ranch.turnover) || !/detached casita/.test(ranch.turnover)) {
    throw new Error('ranch turnover');
  }
  if (/sauna|septic|ev charger|riverbank|\blindon\b|\briver\b/i.test(ranchBlob)) throw new Error('ranch amenity leak');
  if (!/Fenced yard/.test(lindon.containment) || !/Covered porch/.test(lindon.pawStation)) throw new Error('lindon porch');
  if (!/stone fireplace/.test(lindon.turnover)) throw new Error('lindon hearth');
  if (/hot tub|sauna|game room|septic|ev charger|\briver\b|casita|Main Lodge/i.test(lindonBlob)) throw new Error('lindon amenity leak');
  if (!ADA_SERVICE_ANIMAL_NOTICE.includes('ADA') || !ADA_SERVICE_ANIMAL_NOTICE.includes('counsel')) throw new Error('ada');
  if (!/qualifying service animal/.test(ADA_SERVICE_ANIMAL_NOTICE)) throw new Error('ada fee');
  const copy = `${ADA_SERVICE_ANIMAL_NOTICE}\n${riverBlob}\n${ranchBlob}\n${lindonBlob}`;
  if (copy.includes('$') || /\b\d{3}-\d{3}-\d{4}\b/.test(copy) || /\b50\s*\/\s*50\b/.test(copy)) throw new Error('copy hygiene');
  for (const house of PET_HOUSES) {
    for (const item of requiredPetReset(house)) {
      if (item.id === 'fenced_yard_waste_sweep' && house === 'river') throw new Error('yard on river');
      if (item.id === 'hottub_cover_deck_hair' && house === 'lindon') throw new Error('tub on lindon');
    }
  }
}

assertCatalog();
