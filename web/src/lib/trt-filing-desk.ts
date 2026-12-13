/**
 * Owner compliance calendar for Utah transient room tax, Utah TAP lodging
 * filings, and municipal or county short-term rental license renewals.
 *
 * River is the Provo Canyon / Utah County corridor. Ranch is the foothill
 * house. The residential house is Brandon's. Starter rows stay unlogged:
 * no rate, permit number, account id, phone, or filing date is filled in.
 * The remittance log starts empty. A partner session passes `hideLindon`
 * and cannot see or change that house. Saves under that flag put the
 * previous residential rows back unchanged under `uml-trt-filing-desk-v1`.
 *
 * Tracking aid only. Confirm live rates and filing rules with Utah TAP,
 * the local office, and a CPA.
 */
import type { Reservation } from './api';

export const TRT_STORAGE_KEY = 'uml-trt-filing-desk-v1';
export const TRT_VERSION = 1;
export const TRT_DUE_SOON_DAYS = 21;
export const NOTE_LIMIT = 400;
export const PERIOD_LIMIT = 80;
export const REF_LIMIT = 160;

export const TRT_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type TrtHouseId = (typeof TRT_HOUSES)[number];

export const TRT_CATEGORIES = ['utah_tap_trt', 'municipal_license', 'county_permit', 'marketplace_reconcile'] as const;
export type TrtCategory = (typeof TRT_CATEGORIES)[number];

export const TRT_CADENCES = ['monthly', 'quarterly', 'annual'] as const;
export type TrtCadence = (typeof TRT_CADENCES)[number];

export const TRT_DUE_STATUSES = ['unscheduled', 'current', 'due_soon', 'overdue'] as const;
export type TrtDueStatus = (typeof TRT_DUE_STATUSES)[number];

export const TRT_LANES = ['direct', 'marketplace', 'other'] as const;
export type TrtStayLane = (typeof TRT_LANES)[number];

export const HOUSE_LABEL: Record<TrtHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<TrtHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_AREA: Record<TrtHouseId, string> = {
  river:
    'Provo Canyon and the Utah County corridor. County short-term rental permit renewal and Utah TAP lodging and transient room tax filing checkpoints.',
  ranch:
    'Foothill house. Municipal and county short-term rental business-license renewal and Utah TAP lodging and transient room tax filing checkpoints.',
  lindon:
    'Lindon House. Municipal business-license renewal and Utah TAP lodging and transient room tax filing checkpoints.',
};

export const CATEGORY_LABEL: Record<TrtCategory, string> = {
  utah_tap_trt: 'Utah TAP / TRT',
  municipal_license: 'Municipal license',
  county_permit: 'County permit',
  marketplace_reconcile: 'Marketplace reconcile',
};

export const CADENCE_LABEL: Record<TrtCadence, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annual: 'Annual',
};

export const STATUS_LABEL: Record<TrtDueStatus, string> = {
  unscheduled: 'Unlogged',
  current: 'Current',
  due_soon: 'Due soon',
  overdue: 'Overdue',
};

export const LANE_LABEL: Record<TrtStayLane, string> = {
  direct: 'Direct',
  marketplace: 'Marketplace / OTA',
  other: 'Other channel',
};

export const TRT_BRIEF_TITLE = 'CPA / TAP Filing Checklist';

export const TRT_CPA_NOTICE =
  'CPA and Utah TAP verification notice: verify live sales tax, county and municipal transient room tax rates, marketplace-facilitator reporting rules, and filing frequency directly with Utah Taxpayer Access Point (tap.utah.gov), the local municipality or county office, and your CPA. This desk is a tracking aid only and is not tax or legal advice.';

export const TRT_LANE_NOTE =
  'Direct stays typically require the owner to remit transient room tax. Airbnb and Vrbo stays are marketplace stays. Confirm with your CPA whether the facilitator already collected the tax and whether Utah TAP still expects a zero-due or informational return.';

export type TrtObligation = {
  id: string;
  house: TrtHouseId;
  category: TrtCategory;
  label: string;
  detail: string;
  cadence: TrtCadence | null;
  /** Blank until an owner records a real filing. */
  lastFiledIso: string | null;
  /** Empty until an owner records a real next due date. */
  nextDueIso: string;
  confirmationRef: string;
};

export type TrtRemittance = {
  id: string;
  house: TrtHouseId;
  obligationId: string | null;
  category: TrtCategory;
  periodLabel: string;
  filedIso: string | null;
  directReconciled: boolean;
  otaReconciled: boolean;
  /** Null until the owner types an amount. Zero means the owner entered zero. */
  remittedUsd: number | null;
  confirmationNote: string;
};

export type TrtState = {
  obligations: TrtObligation[];
  remittances: TrtRemittance[];
};

export type TrtOptions = {
  hideLindon?: boolean;
  todayIso?: string;
  house?: TrtHouseId | 'all';
};

export type TrtQuery = TrtOptions & {
  category?: TrtCategory | 'all';
  reservations?: readonly Reservation[] | null;
};

export type TrtObligationPatch = {
  cadence?: TrtCadence | null;
  nextDueIso?: string | null;
  lastFiledIso?: string | null;
  confirmationRef?: string | null;
};

export type TrtFilingDraft = {
  house: string;
  category: string;
  obligationId?: string | null;
  periodLabel?: string | null;
  filedIso?: string | null;
  directReconciled?: boolean | null;
  otaReconciled?: boolean | null;
  remittedUsd?: number | string | null;
  confirmationNote?: string | null;
  /** When true, the next due date moves forward from the filing date by the cadence the owner set. */
  advanceDue?: boolean | null;
};

export type TrtRefusal = 'hidden' | 'invalid' | 'not_found' | 'amount';

export type TrtWriteResult =
  | { ok: true; state: TrtState; obligation: TrtObligation | null; remittance: TrtRemittance | null }
  | { ok: false; reason: TrtRefusal; state: TrtState };

export type TrtTiming = {
  status: TrtDueStatus;
  daysRemaining: number | null;
  nextDueIso: string | null;
};

export type ListedTrtObligation = TrtObligation & {
  status: TrtDueStatus;
  statusLabel: string;
  daysRemaining: number | null;
  houseLabel: string;
  categoryLabel: string;
  cadenceLabel: string;
};

export type ListedTrtRemittance = TrtRemittance & {
  houseLabel: string;
  categoryLabel: string;
  obligationLabel: string | null;
};

export type TrtHouseKpi = {
  house: TrtHouseId;
  houseLabel: string;
  total: number;
  unscheduled: number;
  current: number;
  dueSoon: number;
  overdue: number;
};

export type TrtSummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  unscheduled: number;
  current: number;
  dueSoon: number;
  overdue: number;
  houses: TrtHouseKpi[];
};

export type TrtYearSplit = {
  house: TrtHouseId;
  houseLabel: string;
  year: number;
  directStays: number;
  marketplaceStays: number;
  otherStays: number;
  directNights: number;
  marketplaceNights: number;
  otherNights: number;
};

export type TrtStaySummary = {
  directStays: number;
  marketplaceStays: number;
  otherStays: number;
  cancelledSkipped: number;
  rows: TrtYearSplit[];
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type TrtStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<TrtHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<TrtCategory, number> = {
  utah_tap_trt: 0,
  municipal_license: 1,
  county_permit: 2,
  marketplace_reconcile: 3,
};
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const OFFSET_STAMP = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const ID_RE = /^[a-z0-9][a-z0-9:-]{0,80}$/;
const MAX_REMITTANCES = 400;
const MAX_USD = 999_999.99;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\b\d{3}-\d{2}-\d{4}\b/g,
  /\b\d{2}-\d{7}\b/g,
  /\b801[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b(?:door|lock|gate|lockbox|keypad|entry)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9-]{3,24}\b/gi,
  /\bkeypad\s*(?:pin|code)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|ssid|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:portal|account|tap)\s+pass(?:word|code)\s*(?:is|:|=)?\s*\S+/gi,
  /\bpass(?:word|code|phrase)\s*(?:is|:|=)\s*\S+/gi,
];

const RIVER_AMENITY: readonly RegExp[] = [/\bfenced\s+yards?\b/gi, /\bpool[\s-]?tables?\b/gi, /\barcades?\b/gi];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\bprovo\s+river\b/gi,
  /\briver\b/gi,
  /\bhot[\s-]?tubs?\b/gi,
  /\bgame\s+rooms?\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bsoaking\b/gi,
  /\bsoaks?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bgame\s+rooms?\b/gi,
];

const AMENITY: Record<TrtHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

const TAP_DETAIL =
  'Utah TAP lodging and transient room tax filing checkpoint. Confirm the live rate, the account, and the filing frequency at tap.utah.gov with your CPA. Nothing on this row is prefilled.';

const MARKET_DETAIL =
  'Compare direct stays with Airbnb and Vrbo marketplace-facilitator reporting. Confirm with your CPA whether the period is owner-remitted, zero-due, or informational on Utah TAP. No amount is filled in until you enter a remittance.';

function obligation(
  id: string,
  house: TrtHouseId,
  category: TrtCategory,
  label: string,
  detail: string,
): TrtObligation {
  return Object.freeze({
    id,
    house,
    category,
    label,
    detail,
    cadence: null,
    lastFiledIso: null,
    nextDueIso: '',
    confirmationRef: '',
  });
}

export const TRT_OBLIGATIONS: readonly TrtObligation[] = Object.freeze([
  obligation('river:utah_tap_trt:filing', 'river', 'utah_tap_trt', 'Utah TAP lodging and transient room tax filing', TAP_DETAIL),
  obligation(
    'river:county_permit:str',
    'river',
    'county_permit',
    'Utah County short-term rental permit renewal',
    'Utah County short-term rental permit renewal for the Provo Canyon corridor. Enter the renewal date from the county. This row starts unlogged.',
  ),
  obligation(
    'river:marketplace_reconcile:ota',
    'river',
    'marketplace_reconcile',
    'Marketplace facilitator reconciliation',
    MARKET_DETAIL,
  ),
  obligation('ranch:utah_tap_trt:filing', 'ranch', 'utah_tap_trt', 'Utah TAP lodging and transient room tax filing', TAP_DETAIL),
  obligation(
    'ranch:municipal_license:str',
    'ranch',
    'municipal_license',
    'Municipal short-term rental business-license renewal',
    'Municipal short-term rental business-license renewal for the foothill house. Enter the renewal date from the city. This row starts unlogged.',
  ),
  obligation(
    'ranch:county_permit:str',
    'ranch',
    'county_permit',
    'County short-term rental business-license renewal',
    'County short-term rental business-license renewal for the foothill house. Enter the renewal date from the county. This row starts unlogged.',
  ),
  obligation(
    'ranch:marketplace_reconcile:ota',
    'ranch',
    'marketplace_reconcile',
    'Marketplace facilitator reconciliation',
    MARKET_DETAIL,
  ),
  obligation('lindon:utah_tap_trt:filing', 'lindon', 'utah_tap_trt', 'Utah TAP lodging and transient room tax filing', TAP_DETAIL),
  obligation(
    'lindon:municipal_license:business',
    'lindon',
    'municipal_license',
    'Municipal business-license renewal',
    'Municipal business-license renewal for the Lindon House. Enter the renewal date from the city. This row starts unlogged.',
  ),
  obligation(
    'lindon:marketplace_reconcile:ota',
    'lindon',
    'marketplace_reconcile',
    'Marketplace facilitator reconciliation',
    MARKET_DETAIL,
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, TrtObligation> = new Map(TRT_OBLIGATIONS.map((row) => [row.id, row]));

function isHouse(value: unknown): value is TrtHouseId {
  return typeof value === 'string' && (TRT_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is TrtCategory {
  return typeof value === 'string' && (TRT_CATEGORIES as readonly string[]).includes(value);
}

function isCadence(value: unknown): value is TrtCadence {
  return typeof value === 'string' && (TRT_CADENCES as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isTrtIso(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/**
 * UTC calendar day.
 * `YYYY-MM-DD` is that day. A timestamp must carry `Z` or a numeric offset.
 * Zoneless clock times are rejected so the desk does not depend on the machine zone.
 */
export function utcCalendarDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text) return null;
  if (isTrtIso(text)) return text;
  const match = OFFSET_STAMP.exec(text);
  if (!match) return null;
  const dayPart = match[1] ?? '';
  if (!isTrtIso(dayPart)) return null;
  const hour = Number(match[2]);
  const minute = Number(match[3]);
  const second = Number(match[4] ?? '0');
  if (hour > 23 || minute > 59 || second > 59) return null;
  const zone = match[5] ?? 'Z';
  let utc = Date.UTC(
    Number(dayPart.slice(0, 4)),
    Number(dayPart.slice(5, 7)) - 1,
    Number(dayPart.slice(8, 10)),
    hour,
    minute,
    second,
  );
  if (zone !== 'Z') {
    const sign = zone.startsWith('+') ? 1 : -1;
    const zoneHour = Number(zone.slice(1, 3));
    const zoneMinute = Number(zone.slice(4, 6));
    if (zoneHour > 23 || zoneMinute > 59) return null;
    utc -= sign * (zoneHour * 60 + zoneMinute) * 60_000;
  }
  if (!Number.isFinite(utc)) return null;
  const iso = new Date(utc).toISOString().slice(0, 10);
  return isTrtIso(iso) ? iso : null;
}

function utcDayNumber(iso: string): number {
  const match = ISO_DAY.exec(iso);
  if (!match) return 0;
  return Math.round(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000);
}

/** Add a whole number of UTC days. Invalid dates return null. */
export function addUtcDays(iso: string, days: number): string | null {
  if (!isTrtIso(iso) || !Number.isInteger(days)) return null;
  const utc = Date.parse(`${iso}T00:00:00.000Z`);
  if (Number.isNaN(utc)) return null;
  const next = new Date(utc + days * 86_400_000).toISOString().slice(0, 10);
  return isTrtIso(next) ? next : null;
}

/** Add calendar months in UTC, clamping the day to the last real day of the target month. */
export function addUtcMonths(iso: string, months: number): string | null {
  if (!isTrtIso(iso) || !Number.isInteger(months)) return null;
  const match = ISO_DAY.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const total = monthIndex + months;
  const nextYear = year + Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(nextYear, nextMonth + 1, 0)).getUTCDate();
  const nextDay = Math.min(day, lastDay);
  const stamped = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`;
  return isTrtIso(stamped) ? stamped : null;
}

/** Move a filing date forward by the cadence the owner selected. */
export function advanceTrtDue(iso: string, cadence: TrtCadence): string | null {
  const months = cadence === 'monthly' ? 1 : cadence === 'quarterly' ? 3 : 12;
  return addUtcMonths(iso, months);
}

export function resolveTrtToday(todayIso?: string, now: Date = new Date()): string {
  const parsed = utcCalendarDay(todayIso);
  if (parsed) return parsed;
  return now.toISOString().slice(0, 10);
}

function hideFrom(opts?: { hideLindon?: boolean } | boolean): boolean {
  if (typeof opts === 'boolean') return opts;
  return opts?.hideLindon === true;
}

export function visibleTrtHouses(hideLindonOrOpts: boolean | TrtOptions = false): TrtHouseId[] {
  if (hideFrom(hideLindonOrOpts)) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function categoriesOnHouse(house: TrtHouseId): TrtCategory[] {
  const present = new Set(TRT_OBLIGATIONS.filter((row) => row.house === house).map((row) => row.category));
  return TRT_CATEGORIES.filter((category) => present.has(category));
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

type ScrubOpts = { house?: TrtHouseId; max?: number };

function readScrubOpts(houseOrOpts?: TrtHouseId | ScrubOpts): ScrubOpts {
  if (typeof houseOrOpts === 'string' && isHouse(houseOrOpts)) return { house: houseOrOpts };
  if (houseOrOpts && typeof houseOrOpts === 'object') return houseOrOpts;
  return {};
}

/** Strip SSNs, EINs, portal passwords, door codes, Wi-Fi passwords, phones, emails, and amenities that do not belong on the house. */
export function scrubTrtText(raw: unknown, houseOrOpts?: TrtHouseId | ScrubOpts): string {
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

/**
 * Due status against a UTC day.
 * Empty or unreal dates are unscheduled. A date after today is overdue.
 * A date today through 21 days ahead is due soon. Farther out is current.
 */
export function trtTiming(row: { nextDueIso?: string | null } | null | undefined, todayIso?: string): TrtTiming {
  const due = typeof row?.nextDueIso === 'string' ? row.nextDueIso.trim() : '';
  if (!due || !isTrtIso(due)) return { status: 'unscheduled', daysRemaining: null, nextDueIso: null };
  const today = resolveTrtToday(todayIso);
  const daysRemaining = utcDayNumber(due) - utcDayNumber(today);
  if (daysRemaining < 0) return { status: 'overdue', daysRemaining, nextDueIso: due };
  if (daysRemaining <= TRT_DUE_SOON_DAYS) return { status: 'due_soon', daysRemaining, nextDueIso: due };
  return { status: 'current', daysRemaining, nextDueIso: due };
}

export function evaluateTrtDue(
  row: { nextDueIso?: string | null } | null | undefined,
  todayIso?: string,
): TrtDueStatus {
  return trtTiming(row, todayIso).status;
}

function copyStarter(row: TrtObligation): TrtObligation {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    label: row.label,
    detail: row.detail,
    cadence: null,
    lastFiledIso: null,
    nextDueIso: '',
    confirmationRef: '',
  };
}

export function starterTrtState(opts?: TrtOptions): TrtState {
  const hide = opts?.hideLindon === true;
  return {
    obligations: TRT_OBLIGATIONS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    remittances: [],
  };
}

export function trtDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Compliance calendar and remittance ledger for Utah transient room tax, Utah TAP lodging filings, direct bookings versus marketplace stays, and municipal or county short-term rental license renewals at the Provo Canyon River House and Utah Mountain Ranch. Starter obligations stay unlogged until an owner records a real filing. Rates, permit numbers, and account identifiers stay blank until you enter them from Utah TAP, the local office, or your CPA.';
  }
  return 'Compliance calendar and remittance ledger for Utah transient room tax, Utah TAP lodging filings, direct bookings versus marketplace stays, and municipal or county short-term rental license renewals at the Provo Canyon River House, Utah Mountain Ranch, and the Lindon House. Starter obligations stay unlogged until an owner records a real filing. Rates, permit numbers, and account identifiers stay blank until you enter them from Utah TAP, the local office, or your CPA.';
}

export function trtRefusalMessage(reason: TrtRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'not_found') return 'That obligation is not on this desk.';
  if (reason === 'amount') return 'Enter a remittance amount only when you know it, using dollars and cents, or leave it blank.';
  return 'Check the house, the period, the filing date, and the cadence.';
}

function isCancelledStatus(status: unknown): boolean {
  if (typeof status !== 'string') return false;
  const text = status.trim().toLowerCase().replace(/[_-]+/g, ' ');
  return /\bcancel(?:ed|led)\b/.test(text);
}

/** Airbnb and Vrbo (including HomeAway) are marketplace stays. Explicit direct, website, owner, and UML sources are direct. */
export function classifyTrtChannel(source: string | null | undefined): TrtStayLane {
  if (typeof source !== 'string') return 'other';
  const label = source.trim();
  if (!label) return 'other';
  if (/\bairbnb\b/i.test(label)) return 'marketplace';
  if (/\b(?:vrbo|homeaway|home\s*away)\b/i.test(label)) return 'marketplace';
  if (/\bdirect\b/i.test(label)) return 'direct';
  if (/^(?:website|owner|uml|own\s*site)$/i.test(label)) return 'direct';
  return 'other';
}

function stayNights(checkIn: string, checkOut: string | null): number {
  if (!checkOut || !isTrtIso(checkIn) || !isTrtIso(checkOut)) return 0;
  const nights = utcDayNumber(checkOut) - utcDayNumber(checkIn);
  if (!Number.isFinite(nights) || nights <= 0) return 0;
  return nights;
}

function scopedHouses(query?: TrtOptions): TrtHouseId[] {
  const visible = visibleTrtHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

/**
 * Count stays by house and UTC check-in year.
 * Cancelled rows are skipped. Nights are check-in inclusive and check-out exclusive.
 * An empty list is all zeros. No booking is invented.
 */
export function summarizeTrtStays(
  reservations: readonly Reservation[] | null | undefined,
  opts?: TrtOptions,
): TrtStaySummary {
  const visible = new Set(scopedHouses(opts));
  const hide = opts?.hideLindon === true;
  const buckets = new Map<string, TrtYearSplit>();
  let directStays = 0;
  let marketplaceStays = 0;
  let otherStays = 0;
  let cancelledSkipped = 0;
  const list = Array.isArray(reservations) ? reservations : [];
  for (const stay of list) {
    if (!stay || typeof stay !== 'object') continue;
    const house = stay.propertyId;
    if (!isHouse(house) || !visible.has(house)) continue;
    if (isCancelledStatus(stay.status)) {
      cancelledSkipped += 1;
      continue;
    }
    const day = utcCalendarDay(stay.checkIn);
    if (!day) continue;
    const year = Number(day.slice(0, 4));
    const lane = classifyTrtChannel(stay.source);
    const nights = stayNights(day, utcCalendarDay(stay.checkOut));
    const key = `${house}:${year}`;
    let row = buckets.get(key);
    if (!row) {
      row = {
        house,
        houseLabel: presentText(HOUSE_LABEL[house], hide),
        year,
        directStays: 0,
        marketplaceStays: 0,
        otherStays: 0,
        directNights: 0,
        marketplaceNights: 0,
        otherNights: 0,
      };
      buckets.set(key, row);
    }
    if (lane === 'direct') {
      row.directStays += 1;
      row.directNights += nights;
      directStays += 1;
    } else if (lane === 'marketplace') {
      row.marketplaceStays += 1;
      row.marketplaceNights += nights;
      marketplaceStays += 1;
    } else {
      row.otherStays += 1;
      row.otherNights += nights;
      otherStays += 1;
    }
  }
  const rows = [...buckets.values()].sort(
    (a, b) => b.year - a.year || HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house],
  );
  return { directStays, marketplaceStays, otherStays, cancelledSkipped, rows };
}

function readDate(value: unknown): string | null | 'bad' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isTrtIso(trimmed)) return 'bad';
  return trimmed;
}

function readDue(value: unknown): string | 'bad' {
  if (value == null) return '';
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (!isTrtIso(trimmed)) return 'bad';
  return trimmed;
}

function readUsd(value: unknown): number | null | 'bad' {
  if (value == null) return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > MAX_USD) return 'bad';
    return Math.round(value * 100) / 100;
  }
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(/[$,\s]/g, '');
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return 'bad';
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed > MAX_USD) return 'bad';
  return Math.round(parsed * 100) / 100;
}

function readFlag(value: unknown): boolean | 'bad' {
  if (value == null || value === false) return false;
  if (value === true) return true;
  return 'bad';
}

function overlayFrom(row: unknown): {
  id: string;
  cadence: TrtCadence | null;
  lastFiledIso: string | null;
  nextDueIso: string;
  confirmationRef: string;
} | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  if (row.category != null && row.category !== starter.category) return null;
  let cadence: TrtCadence | null = null;
  if (row.cadence != null && row.cadence !== '') {
    if (!isCadence(row.cadence)) cadence = null;
    else cadence = row.cadence;
  }
  const lastFiledIso = readDate(row.lastFiledIso);
  const nextDueIso = readDue(row.nextDueIso);
  return {
    id: starter.id,
    cadence,
    lastFiledIso: lastFiledIso === 'bad' ? null : lastFiledIso,
    nextDueIso: nextDueIso === 'bad' ? '' : nextDueIso,
    confirmationRef: scrubTrtText(row.confirmationRef, { house: starter.house, max: REF_LIMIT }),
  };
}

function sanitizeRemittance(value: unknown): TrtRemittance | null {
  if (!isRecord(value) || !isHouse(value.house) || !isCategory(value.category)) return null;
  if (!categoriesOnHouse(value.house).includes(value.category)) return null;
  if (typeof value.id !== 'string' || !ID_RE.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  const filed = readDate(value.filedIso);
  if (filed === 'bad') return null;
  const periodLabel = scrubTrtText(value.periodLabel, { house: value.house, max: PERIOD_LIMIT });
  if (!periodLabel) return null;
  let obligationId: string | null = null;
  if (value.obligationId != null && value.obligationId !== '') {
    if (typeof value.obligationId !== 'string') return null;
    const starter = STARTER_BY_ID.get(value.obligationId);
    if (!starter || starter.house !== value.house || starter.category !== value.category) return null;
    obligationId = starter.id;
  }
  const remittedUsd = readUsd(value.remittedUsd);
  if (remittedUsd === 'bad') return null;
  return {
    id: value.id,
    house: value.house,
    obligationId,
    category: value.category,
    periodLabel,
    filedIso: filed,
    directReconciled: value.directReconciled === true,
    otaReconciled: value.otaReconciled === true,
    remittedUsd,
    confirmationNote: scrubTrtText(value.confirmationNote, { house: value.house, max: NOTE_LIMIT }),
  };
}

function compareRemittances(a: TrtRemittance, b: TrtRemittance): number {
  const aIso = a.filedIso ?? '';
  const bIso = b.filedIso ?? '';
  if (aIso !== bIso) return aIso < bIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
  if (categoryDelta !== 0) return categoryDelta;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function sanitizeTrtState(state: unknown): TrtState {
  const obligationsIn = isRecord(state) && Array.isArray(state.obligations) ? state.obligations : [];
  const remittancesIn = isRecord(state) && Array.isArray(state.remittances) ? state.remittances : [];
  const overlays = new Map<
    string,
    { cadence: TrtCadence | null; lastFiledIso: string | null; nextDueIso: string; confirmationRef: string }
  >();
  for (const row of obligationsIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const obligations = TRT_OBLIGATIONS.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return {
      ...copyStarter(starter),
      cadence: overlay.cadence,
      lastFiledIso: overlay.lastFiledIso,
      nextDueIso: overlay.nextDueIso,
      confirmationRef: overlay.confirmationRef,
    };
  });
  const seen = new Set<string>();
  const remittances: TrtRemittance[] = [];
  for (const row of remittancesIn) {
    const remittance = sanitizeRemittance(row);
    if (!remittance || seen.has(remittance.id)) continue;
    seen.add(remittance.id);
    remittances.push(remittance);
  }
  remittances.sort(compareRemittances);
  return { obligations, remittances: remittances.slice(0, MAX_REMITTANCES) };
}

function project(state: TrtState, opts?: { hideLindon?: boolean }): TrtState {
  if (opts?.hideLindon !== true) return state;
  return {
    obligations: state.obligations.filter((row) => row.house !== 'lindon'),
    remittances: state.remittances.filter((row) => row.house !== 'lindon'),
  };
}

function fail(state: TrtState, reason: TrtRefusal, opts?: TrtOptions): TrtWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function presentText(text: string, hide: boolean): string {
  if (!hide || !/lindon/i.test(text)) return text;
  const cleaned = tidy(text.replace(/\blindon(?:\s+house)?\b/gi, ' '));
  return /[A-Za-z0-9]/.test(cleaned) ? cleaned : '';
}

function omitHiddenHouseName(text: string, hide: boolean): string {
  if (!hide || !/lindon/i.test(text)) return text;
  return text.replace(/\blindon(?:\s+house)?\b/gi, '');
}

function decorate(row: TrtObligation, todayIso: string, hide: boolean): ListedTrtObligation {
  const timing = trtTiming(row, todayIso);
  return {
    ...row,
    label: presentText(row.label, hide),
    detail: presentText(row.detail, hide),
    confirmationRef: presentText(row.confirmationRef, hide),
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    daysRemaining: timing.daysRemaining,
    nextDueIso: timing.nextDueIso ?? '',
    houseLabel: presentText(HOUSE_LABEL[row.house], hide),
    categoryLabel: CATEGORY_LABEL[row.category],
    cadenceLabel: row.cadence ? CADENCE_LABEL[row.cadence] : 'Not set',
  };
}

export function listTrtObligations(state: TrtState | null | undefined, query?: TrtQuery): ListedTrtObligation[] {
  const today = resolveTrtToday(query?.todayIso);
  const hide = query?.hideLindon === true;
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return project(sanitizeTrtState(state), query)
    .obligations.filter((row) => houses.has(row.house) && (!category || category === 'all' || row.category === category))
    .map((row) => decorate(row, today, hide));
}

export function listTrtRemittances(state: TrtState | null | undefined, query?: TrtQuery): ListedTrtRemittance[] {
  const hide = query?.hideLindon === true;
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return project(sanitizeTrtState(state), query)
    .remittances.filter((row) => houses.has(row.house) && (!category || category === 'all' || row.category === category))
    .map((row) => {
      const starter = row.obligationId ? STARTER_BY_ID.get(row.obligationId) : undefined;
      return {
        ...row,
        periodLabel: presentText(row.periodLabel, hide),
        confirmationNote: presentText(row.confirmationNote, hide),
        houseLabel: presentText(HOUSE_LABEL[row.house], hide),
        categoryLabel: CATEGORY_LABEL[row.category],
        obligationLabel: starter ? presentText(starter.label, hide) : null,
      };
    });
}

function countStatus(rows: readonly { status: TrtDueStatus }[], status: TrtDueStatus): number {
  return rows.filter((row) => row.status === status).length;
}

export function summarizeTrt(state: TrtState | null | undefined, query?: TrtQuery): TrtSummary {
  const obligations = listTrtObligations(state, query);
  const hide = query?.hideLindon === true;
  const houses = scopedHouses(query).map((house) => {
    const rows = obligations.filter((row) => row.house === house);
    return {
      house,
      houseLabel: presentText(HOUSE_LABEL[house], hide),
      total: rows.length,
      unscheduled: countStatus(rows, 'unscheduled'),
      current: countStatus(rows, 'current'),
      dueSoon: countStatus(rows, 'due_soon'),
      overdue: countStatus(rows, 'overdue'),
    };
  });
  return {
    asOf: resolveTrtToday(query?.todayIso),
    partnerView: hide,
    total: obligations.length,
    unscheduled: countStatus(obligations, 'unscheduled'),
    current: countStatus(obligations, 'current'),
    dueSoon: countStatus(obligations, 'due_soon'),
    overdue: countStatus(obligations, 'overdue'),
    houses,
  };
}

function obligationById(state: TrtState, id: string): TrtObligation | null {
  return state.obligations.find((row) => row.id === id) ?? null;
}

function hiddenTarget(id: string, opts?: TrtOptions): boolean {
  if (opts?.hideLindon !== true) return false;
  if (id.startsWith('lindon:')) return true;
  return STARTER_BY_ID.get(id)?.house === 'lindon';
}

export function updateTrtObligation(
  state: TrtState | null | undefined,
  id: string,
  patch: TrtObligationPatch,
  opts?: TrtOptions,
): TrtWriteResult {
  const clean = sanitizeTrtState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (hiddenTarget(id, opts)) return fail(clean, 'hidden', opts);
  const starter = STARTER_BY_ID.get(id);
  if (!starter) return fail(clean, 'not_found', opts);
  const existing = obligationById(clean, id);
  if (!existing) return fail(clean, 'not_found', opts);
  let cadence = existing.cadence;
  if (patch.cadence !== undefined) {
    if (patch.cadence === null) cadence = null;
    else if (!isCadence(patch.cadence)) return fail(clean, 'invalid', opts);
    else cadence = patch.cadence;
  }
  let nextDueIso = existing.nextDueIso;
  if (patch.nextDueIso !== undefined) {
    const parsed = readDue(patch.nextDueIso);
    if (parsed === 'bad') return fail(clean, 'invalid', opts);
    nextDueIso = parsed;
  }
  let lastFiledIso = existing.lastFiledIso;
  if (patch.lastFiledIso !== undefined) {
    const parsed = readDate(patch.lastFiledIso);
    if (parsed === 'bad') return fail(clean, 'invalid', opts);
    lastFiledIso = parsed;
  }
  const confirmationRef =
    patch.confirmationRef === undefined
      ? existing.confirmationRef
      : scrubTrtText(patch.confirmationRef, { house: starter.house, max: REF_LIMIT });
  const obligations = clean.obligations.map((row) =>
    row.id === id ? { ...row, cadence, nextDueIso, lastFiledIso, confirmationRef } : row,
  );
  const next = { obligations, remittances: clean.remittances };
  return { ok: true, state: project(next, opts), obligation: obligationById(next, id), remittance: null };
}

function allocateRemittanceId(remittances: readonly TrtRemittance[], house: TrtHouseId): string {
  const used = new Set(remittances.map((row) => row.id));
  let n = 1;
  let id = `${house}:remit-${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${house}:remit-${n}`;
  }
  return id;
}

export function addTrtRemittance(
  state: TrtState | null | undefined,
  draft: TrtFilingDraft,
  opts?: TrtOptions,
): TrtWriteResult {
  const clean = sanitizeTrtState(state);
  if (!draft || typeof draft !== 'object') return fail(clean, 'invalid', opts);
  const obligationKey = typeof draft.obligationId === 'string' ? draft.obligationId.trim() : '';
  if (opts?.hideLindon === true && (draft.house === 'lindon' || obligationKey.startsWith('lindon:'))) {
    return fail(clean, 'hidden', opts);
  }
  if (!isHouse(draft.house) || !isCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!categoriesOnHouse(draft.house).includes(draft.category)) return fail(clean, 'invalid', opts);
  if (!obligationKey) return fail(clean, 'invalid', opts);
  const starter = STARTER_BY_ID.get(obligationKey);
  if (!starter) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && starter.house === 'lindon') return fail(clean, 'hidden', opts);
  if (starter.house !== draft.house || starter.category !== draft.category) return fail(clean, 'invalid', opts);
  const periodLabel = scrubTrtText(draft.periodLabel, { house: draft.house, max: PERIOD_LIMIT });
  if (!periodLabel) return fail(clean, 'invalid', opts);
  const filed = readDate(draft.filedIso);
  if (filed == null || filed === 'bad') return fail(clean, 'invalid', opts);
  const directReconciled = readFlag(draft.directReconciled);
  const otaReconciled = readFlag(draft.otaReconciled);
  if (directReconciled === 'bad' || otaReconciled === 'bad') return fail(clean, 'invalid', opts);
  const remittedUsd = readUsd(draft.remittedUsd);
  if (remittedUsd === 'bad') return fail(clean, 'amount', opts);
  const existing = obligationById(clean, starter.id);
  if (!existing) return fail(clean, 'not_found', opts);
  let nextDueIso = existing.nextDueIso;
  if (draft.advanceDue === true) {
    if (!existing.cadence) return fail(clean, 'invalid', opts);
    const advanced = advanceTrtDue(filed, existing.cadence);
    if (!advanced) return fail(clean, 'invalid', opts);
    nextDueIso = advanced;
  } else if (draft.advanceDue != null && draft.advanceDue !== false) {
    return fail(clean, 'invalid', opts);
  }
  const remittance: TrtRemittance = {
    id: allocateRemittanceId(clean.remittances, draft.house),
    house: draft.house,
    obligationId: starter.id,
    category: draft.category,
    periodLabel,
    filedIso: filed,
    directReconciled,
    otaReconciled,
    remittedUsd,
    confirmationNote: scrubTrtText(draft.confirmationNote, { house: draft.house, max: NOTE_LIMIT }),
  };
  const obligations = clean.obligations.map((row) =>
    row.id === starter.id ? { ...row, lastFiledIso: filed, nextDueIso } : row,
  );
  const remittances = [...clean.remittances, remittance].sort(compareRemittances).slice(0, MAX_REMITTANCES);
  const next = { obligations, remittances };
  return { ok: true, state: project(next, opts), obligation: obligationById(next, starter.id), remittance };
}

export function deleteTrtRemittance(
  state: TrtState | null | undefined,
  id: string,
  opts?: TrtOptions,
): TrtWriteResult {
  const clean = sanitizeTrtState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && id.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  const existing = clean.remittances.find((row) => row.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const next = { obligations: clean.obligations, remittances: clean.remittances.filter((row) => row.id !== id) };
  return { ok: true, state: project(next, opts), obligation: null, remittance: existing };
}

export function resetVisibleTrt(state: TrtState | null | undefined, opts?: TrtOptions): TrtState {
  const houses = new Set(visibleTrtHouses(opts?.hideLindon === true));
  const clean = sanitizeTrtState(state);
  const obligations = clean.obligations.map((row) => {
    if (!houses.has(row.house)) return row;
    const starter = STARTER_BY_ID.get(row.id);
    return starter ? copyStarter(starter) : row;
  });
  const remittances = clean.remittances.filter((row) => !houses.has(row.house));
  return project({ obligations, remittances }, opts);
}

function joinHouseNames(houses: readonly TrtHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

function formatUsd(value: number | null): string {
  if (value == null) return '';
  return value.toFixed(2);
}

/** Plain-text CPA / TAP filing checklist. Honors hideLindon. */
export function formatTrtBriefText(state: TrtState | null | undefined, query?: TrtQuery): string {
  const hide = query?.hideLindon === true;
  const summary = summarizeTrt(state, query);
  const stays = summarizeTrtStays(query?.reservations, query);
  const obligations = listTrtObligations(state, query);
  const remittances = listTrtRemittances(state, query);
  const houses = scopedHouses(query);
  const lines = [
    TRT_BRIEF_TITLE,
    TRT_CPA_NOTICE,
    `As of ${summary.asOf}`,
    `Houses: ${joinHouseNames(houses)}`,
    '',
    TRT_LANE_NOTE,
    `Direct stays: ${stays.directStays}`,
    `Marketplace stays: ${stays.marketplaceStays}`,
    `Other channel stays: ${stays.otherStays}`,
    `Cancelled stays excluded: ${stays.cancelledSkipped}`,
  ];
  if (stays.rows.length === 0) {
    lines.push('No counted stays are in this reservation list.');
  } else {
    for (const row of stays.rows) {
      lines.push(
        `${row.year} ${row.houseLabel}: direct ${row.directStays} (${row.directNights} nights), marketplace ${row.marketplaceStays} (${row.marketplaceNights} nights), other ${row.otherStays} (${row.otherNights} nights)`,
      );
    }
  }
  lines.push('');
  lines.push(`Obligations: ${summary.total}`);
  lines.push(`Unlogged: ${summary.unscheduled}`);
  lines.push(`Current: ${summary.current}`);
  lines.push(`Due soon: ${summary.dueSoon}`);
  lines.push(`Overdue: ${summary.overdue}`);
  lines.push('');
  for (const house of houses) {
    lines.push(presentText(HOUSE_LABEL[house], hide));
    lines.push(`  ${presentText(HOUSE_AREA[house], hide)}`);
    const rows = obligations.filter((row) => row.house === house);
    if (rows.length === 0) {
      lines.push('  No obligations for this filter.');
      lines.push('');
      continue;
    }
    for (const row of rows) {
      lines.push(`  ${row.categoryLabel}: ${row.label}`);
      lines.push(`    ${row.detail}`);
      lines.push(`    Status: ${row.statusLabel}`);
      lines.push(`    Cadence: ${row.cadenceLabel}`);
      lines.push(`    Last filed: ${row.lastFiledIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${row.nextDueIso || 'not scheduled'}`);
      if (row.confirmationRef) lines.push(`    Confirmation: ${row.confirmationRef}`);
    }
    lines.push('');
  }
  lines.push('Remittance log');
  if (remittances.length === 0) {
    lines.push('  No remittances logged.');
  } else {
    for (const row of remittances) {
      const amount = row.remittedUsd == null ? 'amount not entered' : `${formatUsd(row.remittedUsd)} USD entered by owner`;
      lines.push(
        `  ${row.houseLabel} · ${row.categoryLabel} · ${row.periodLabel} · filed ${row.filedIso ?? 'date not recorded'} · ${amount}`,
      );
      lines.push(
        `    Direct reconciled: ${row.directReconciled ? 'yes' : 'no'} · OTA reconciled: ${row.otaReconciled ? 'yes' : 'no'}`,
      );
      if (row.confirmationNote) lines.push(`    Note: ${row.confirmationNote}`);
    }
  }
  lines.push('');
  lines.push(
    'Stays and nights are grouped by the UTC check-in year. Leave SSNs, EINs, portal passwords, door codes, Wi-Fi passwords, and phone numbers off this sheet.',
  );
  lines.push(TRT_CPA_NOTICE);
  return omitHiddenHouseName(lines.join('\n'), hide);
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeTrtCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function csvLine(cells: readonly string[]): string {
  return cells.map((cell) => escapeTrtCsvCell(cell)).join(',');
}

export function exportTrtCsv(state: TrtState | null | undefined, query?: TrtQuery): string {
  const header = [
    'record',
    'id',
    'house',
    'house_label',
    'category',
    'category_label',
    'label',
    'detail',
    'cadence',
    'status',
    'days_remaining',
    'last_filed',
    'next_due',
    'confirmation_ref',
    'period_label',
    'filed',
    'direct_reconciled',
    'ota_reconciled',
    'remitted_usd',
    'confirmation_note',
    'year',
    'direct_stays',
    'marketplace_stays',
    'other_stays',
    'direct_nights',
    'marketplace_nights',
    'other_nights',
    'cancelled_excluded',
  ];
  const lines = [header.join(',')];
  const stays = summarizeTrtStays(query?.reservations, query);
  for (const row of stays.rows) {
    lines.push(
      csvLine([
        'stay',
        `${row.house}:${row.year}`,
        row.house,
        row.houseLabel,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        String(row.year),
        String(row.directStays),
        String(row.marketplaceStays),
        String(row.otherStays),
        String(row.directNights),
        String(row.marketplaceNights),
        String(row.otherNights),
        String(stays.cancelledSkipped),
      ]),
    );
  }
  for (const row of listTrtObligations(state, query)) {
    lines.push(
      csvLine([
        'obligation',
        row.id,
        row.house,
        row.houseLabel,
        row.category,
        row.categoryLabel,
        row.label,
        row.detail,
        row.cadence ?? '',
        row.status,
        row.daysRemaining == null ? '' : String(row.daysRemaining),
        row.lastFiledIso ?? '',
        row.nextDueIso,
        row.confirmationRef,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
      ]),
    );
  }
  for (const row of listTrtRemittances(state, query)) {
    lines.push(
      csvLine([
        'remittance',
        row.id,
        row.house,
        row.houseLabel,
        row.category,
        row.categoryLabel,
        row.obligationLabel ?? '',
        '',
        '',
        'logged',
        '',
        '',
        '',
        '',
        row.periodLabel,
        row.filedIso ?? '',
        row.directReconciled ? 'yes' : 'no',
        row.otaReconciled ? 'yes' : 'no',
        formatUsd(row.remittedUsd),
        row.confirmationNote,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
      ]),
    );
  }
  lines.push(csvLine(['notice', '', '', '', '', '', TRT_CPA_NOTICE, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']));
  return omitHiddenHouseName(`${lines.join('\n')}\n`, query?.hideLindon === true);
}

export function exportTrtJson(state: TrtState | null | undefined, query?: TrtQuery): string {
  const summary = summarizeTrt(state, query);
  const stays = summarizeTrtStays(query?.reservations, query);
  const body = JSON.stringify(
    {
      version: TRT_VERSION,
      title: TRT_BRIEF_TITLE,
      notice: TRT_CPA_NOTICE,
      laneNote: TRT_LANE_NOTE,
      asOf: summary.asOf,
      partnerView: summary.partnerView,
      summary,
      stays,
      obligations: listTrtObligations(state, query).map((row) => ({
        record: 'obligation',
        id: row.id,
        house: row.house,
        houseLabel: row.houseLabel,
        category: row.category,
        categoryLabel: row.categoryLabel,
        label: row.label,
        detail: row.detail,
        cadence: row.cadence,
        cadenceLabel: row.cadenceLabel,
        status: row.status,
        statusLabel: row.statusLabel,
        daysRemaining: row.daysRemaining,
        lastFiledIso: row.lastFiledIso,
        nextDueIso: row.nextDueIso,
        confirmationRef: row.confirmationRef,
      })),
      remittances: listTrtRemittances(state, query).map((row) => ({
        record: 'remittance',
        id: row.id,
        house: row.house,
        houseLabel: row.houseLabel,
        category: row.category,
        categoryLabel: row.categoryLabel,
        obligationId: row.obligationId,
        obligationLabel: row.obligationLabel,
        periodLabel: row.periodLabel,
        filedIso: row.filedIso,
        directReconciled: row.directReconciled,
        otaReconciled: row.otaReconciled,
        remittedUsd: row.remittedUsd,
        confirmationNote: row.confirmationNote,
      })),
    },
    null,
    2,
  );
  return omitHiddenHouseName(`${body}\n`, query?.hideLindon === true);
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: TrtStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(TRT_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { obligations: unknown[]; remittances: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== TRT_VERSION) return null;
    if (!Array.isArray(parsed.obligations) || !Array.isArray(parsed.remittances)) return null;
    return { obligations: parsed.obligations, remittances: parsed.remittances };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[], house: TrtHouseId): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== house) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadTrtDesk(store: TrtStore, opts?: TrtOptions): TrtState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterTrtState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterTrtState(opts);
  return project(sanitizeTrtState({ obligations: stored.obligations, remittances: stored.remittances }), opts);
}

/**
 * Partner saves write the visible houses, then put the previous residential
 * obligation and remittance rows back unchanged. Unreadable storage is left alone.
 */
export function saveTrtDesk(store: TrtStore, state: TrtState | null | undefined, opts?: TrtOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeTrtState(state);
  if (!hide) {
    try {
      store.setItem(
        TRT_STORAGE_KEY,
        JSON.stringify({ version: TRT_VERSION, obligations: clean.obligations, remittances: clean.remittances }),
      );
    } catch {
      /* This visit still shows the desk when storage is blocked. */
    }
    return;
  }
  const read = readRaw(store);
  if (!read.ok) return;
  let keptObligations: Record<string, unknown>[] = [];
  let keptRemittances: Record<string, unknown>[] = [];
  if (read.raw != null && read.raw.trim() !== '') {
    const stored = parseStored(read.raw);
    if (!stored) return;
    keptObligations = rawHouseRows(stored.obligations, 'lindon');
    keptRemittances = rawHouseRows(stored.remittances, 'lindon');
  }
  const visible = {
    obligations: clean.obligations.filter((row) => row.house !== 'lindon'),
    remittances: clean.remittances.filter((row) => row.house !== 'lindon'),
  };
  try {
    store.setItem(
      TRT_STORAGE_KEY,
      JSON.stringify({
        version: TRT_VERSION,
        obligations: [...visible.obligations, ...keptObligations],
        remittances: [...visible.remittances, ...keptRemittances],
      }),
    );
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: TrtHouseId): string {
  return TRT_OBLIGATIONS.filter((row) => row.house === house)
    .map((row) => `${row.label}\n${row.detail}`)
    .join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  for (const row of TRT_OBLIGATIONS) {
    if (seen.has(row.id)) throw new Error(`trt duplicate ${row.id}`);
    seen.add(row.id);
    if (!row.id.startsWith(`${row.house}:${row.category}:`)) throw new Error(`trt id ${row.id}`);
    if (row.cadence !== null || row.lastFiledIso !== null || row.nextDueIso !== '' || row.confirmationRef !== '') {
      throw new Error(`trt blank ${row.id}`);
    }
    if (!categoriesOnHouse(row.house).includes(row.category)) throw new Error(`trt category ${row.id}`);
    if (scrubTrtText(row.label, { house: row.house, max: NOTE_LIMIT }) !== row.label) throw new Error(`trt scrub ${row.id}`);
    if (scrubTrtText(row.detail, { house: row.house, max: NOTE_LIMIT }) !== row.detail) throw new Error(`trt detail ${row.id}`);
    const blob = `${row.label} ${row.detail}`;
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(blob)) throw new Error(`trt secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(blob)) throw new Error(`trt date ${row.id}`);
    if (/\d+(?:\.\d+)?%/.test(blob)) throw new Error(`trt rate ${row.id}`);
    if (/\b\d{2}-\d{7}\b/.test(blob) || /\b\d{3}-\d{2}-\d{4}\b/.test(blob)) throw new Error(`trt id number ${row.id}`);
  }
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Provo Canyon/.test(river) || !/Utah County/.test(river)) throw new Error('river jurisdiction');
  if (!/Utah TAP/.test(river) || !/marketplace-facilitator/i.test(river)) throw new Error('river tap');
  if (/municipal business-license/i.test(river)) throw new Error('river municipal');
  if (/lindon/i.test(river) || /lindon/i.test(HOUSE_AREA.river) || /lindon/i.test(HOUSE_LABEL.river)) throw new Error('river name');
  if (!/foothill house/i.test(ranch) || !/Municipal/.test(ranch) || !/County/.test(ranch)) throw new Error('ranch jurisdiction');
  if (/lindon/i.test(ranch) || /lindon/i.test(HOUSE_AREA.ranch) || /lindon/i.test(HOUSE_LABEL.ranch)) throw new Error('ranch name');
  if (/\briver\b/i.test(ranch)) throw new Error('ranch river word');
  if (!/Lindon House/.test(lindon) || !/Municipal business-license/.test(lindon)) throw new Error('lindon jurisdiction');
  if (/county short-term rental permit/i.test(lindon)) throw new Error('lindon county');
  if (starterTrtState().remittances.length !== 0) throw new Error('trt log not empty');
  if (starterTrtState().obligations.some((row) => row.lastFiledIso !== null || row.nextDueIso !== '' || row.cadence !== null)) {
    throw new Error('trt starter dated');
  }
  if (/lindon/i.test(trtDeskLead(true)) || /lindon/i.test(TRT_CPA_NOTICE) || /lindon/i.test(TRT_LANE_NOTE)) {
    throw new Error('partner lead');
  }
  if (!/Lindon House/.test(trtDeskLead(false))) throw new Error('owner lead');
  if (!/tap\.utah\.gov/.test(TRT_CPA_NOTICE) || !/not tax or legal advice/i.test(TRT_CPA_NOTICE)) throw new Error('notice');
  const partnerBrief = formatTrtBriefText(starterTrtState(), { hideLindon: true });
  if (/lindon/i.test(partnerBrief)) throw new Error('partner brief');
  if (!/tap\.utah\.gov/.test(partnerBrief)) throw new Error('partner notice');
}

assertCatalog();
