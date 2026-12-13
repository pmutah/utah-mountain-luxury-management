/**
 * Owner monthly utilities, property tax, and recurring bill calendar.
 *
 * The schedule starts empty. Templates name real house services and never
 * invent a utility dollar amount, a bank account, a routing number, or a
 * loan balance. The owner types whole dollars when they have them.
 *
 * River starters reflect the hot tub, barrel sauna, EV chargers, septic,
 * and canyon winter access. Ranch has the pergola hot tub and no sauna,
 * EV chargers, or septic. Lindon is municipal water, sewer, and trash,
 * with no hot tub, sauna, EV chargers, or septic.
 *
 * A partner session passes `hideLindon`. Those saves leave Lindon rows on
 * disk under `uml-recurring-bills-v1` and omit them from counts, briefs,
 * and exports.
 *
 * Last paid means caught up through the due date that payment is closest to.
 * Earlier dues in that stretch are settled. Overdue starts only after a
 * recorded payment, when a later due date has passed unmarked. A bill with
 * no payment on file is on the runway or scheduled. It is not an invented miss.
 *
 * Pure functions. No DOM.
 */
import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';
import { denverToday, isRealDay } from './market/dates';

export const BILLS_STORAGE_KEY = 'uml-recurring-bills-v1';
export const BILLS_VERSION = 1;

export const BILL_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type BillHouseId = (typeof BILL_HOUSES)[number];

export const BILL_CATEGORIES = [
  'utility',
  'internet',
  'spa_grounds',
  'snow_septic',
  'property_tax',
  'mortgage_hoa',
  'service',
] as const;
export type BillCategory = (typeof BILL_CATEGORIES)[number];

export const BILL_CADENCES = ['monthly', 'quarterly', 'semi_annual', 'annual'] as const;
export type BillCadence = (typeof BILL_CADENCES)[number];

export const BILL_STATUSES = ['paid_cycle', 'overdue', 'due_7d', 'due_30d', 'scheduled'] as const;
export type BillStatus = (typeof BILL_STATUSES)[number];

/** Whole dollars an owner may type. Larger figures are rejected so an account number cannot be stored as a price. */
export const MAX_ENTERED_USD = 1_000_000;

export const TITLE_LIMIT = 80;
export const NOTE_LIMIT = 400;
export const BILLS_REDACTION = '[removed]';
export const RUNWAY_DAYS = 30;
export const DUE_SOON_DAYS = 7;

export const BILLS_DISCLAIMER =
  'Amounts stay blank until you enter them. This desk does not invent utility bills, account numbers, routing numbers, or loan balances.';

export const HOUSE_LABEL: Record<BillHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const CATEGORY_LABEL: Record<BillCategory, string> = {
  utility: 'Utility',
  internet: 'Internet',
  spa_grounds: 'Spa and grounds',
  snow_septic: 'Snow and septic',
  property_tax: 'Property tax',
  mortgage_hoa: 'Mortgage',
  service: 'Service',
};

export const CADENCE_LABEL: Record<BillCadence, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  semi_annual: 'Twice a year',
  annual: 'Annual',
};

export const STATUS_LABEL: Record<BillStatus, string> = {
  paid_cycle: 'Paid this cycle',
  overdue: 'Overdue',
  due_7d: 'Due in 7 days',
  due_30d: 'Due in 30 days',
  scheduled: 'Scheduled',
};

export type RecurringBill = {
  id: string;
  house: BillHouseId;
  title: string;
  category: BillCategory;
  cadence: BillCadence;
  dueDay: number;
  dueMonth: number | null;
  autopay: boolean;
  amountUsd: number | null;
  lastPaidIso: string | null;
  notes: string;
  templateId: string | null;
};

export type BillSchedule = {
  version: 1;
  bills: RecurringBill[];
};

export type BillTemplate = {
  id: string;
  house: BillHouseId;
  title: string;
  category: BillCategory;
  cadence: BillCadence;
  dueDay: number;
  dueMonth: number | null;
  autopay: false;
  grounds: string;
  cadenceNote: string;
};

export type BillOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type BillFilter = BillOptions & {
  house?: BillHouseId | 'all';
  cadence?: BillCadence | 'all';
  status?: BillStatus | 'all';
  autopay?: boolean | 'all';
};

export type BillAssessment = RecurringBill & {
  status: BillStatus;
  focusDueIso: string;
  nextDueIso: string;
  previousDueIso: string | null;
  daysUntilDue: number;
  monthlyEquivalentUsd: number | null;
};

export type BillSummary = {
  partnerView: boolean;
  todayIso: string;
  house: BillHouseId | 'all' | 'none';
  houses: BillHouseId[];
  billCount: number;
  unpricedCount: number;
  pricedCount: number;
  /** Null when every bill in view is still unpriced. Entered rows only. */
  monthlyEquivalentUsd: number | null;
  overdueCount: number;
  dueWithin7Count: number;
  dueWithin30Count: number;
  paidCycleCount: number;
  scheduledCount: number;
  runwayCount: number;
  autopayCount: number;
  manualCount: number;
  byHouse: Partial<Record<BillHouseId, number>>;
  byStatus: Record<BillStatus, number>;
};

export type BillInput = {
  id?: string;
  house: BillHouseId;
  title: string;
  category: BillCategory;
  cadence: BillCadence;
  dueDay: number | string;
  dueMonth?: number | string | null;
  autopay?: boolean;
  amountUsd?: number | string | null;
  lastPaidIso?: string | null;
  notes?: string;
  templateId?: string | null;
};

export type BillRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity' | 'money' | 'date';

export type BillResult =
  | { ok: true; state: BillSchedule }
  | { ok: false; reason: BillRefusal; state: BillSchedule };

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type BillStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

type DueShape = {
  cadence: BillCadence;
  dueDay: number;
  dueMonth: number | null;
};

type TemplateCandidate = {
  id: string;
  house: BillHouseId;
  title: string;
  category: BillCategory;
  cadence: BillCadence;
  dueDay: number;
  dueMonth: number | null;
  cadenceNote: string;
  requires: readonly string[];
};

const RUNWAY_STATUS: ReadonlySet<BillStatus> = new Set(['overdue', 'due_7d', 'due_30d']);

const HARD_DENY: Record<BillHouseId, readonly RegExp[]> = {
  river: [],
  ranch: [/\bsaunas?\b/i, /\bev\s+chargers?\b/i, /\belectric\s+vehicle\s+chargers?\b/i, /\bseptic\b/i],
  lindon: [
    /\bsaunas?\b/i,
    /\bev\s+chargers?\b/i,
    /\belectric\s+vehicle\s+chargers?\b/i,
    /\bseptic\b/i,
    /\bhot[\s-]?tubs?\b/i,
  ],
};

const SECRET_SOURCES = [
  String.raw`\b\d{3}[.\s-]\d{2}[.\s-]\d{4}\b`,
  String.raw`\b\d{4}[-\s]\d{4}[-\s]\d{4}[-\s]\d{3,4}\b`,
  String.raw`\b(?:account|acct\.?|routing|aba|iban|card)(?:\s*(?:number|no\.?|#))?\s*[:#-]?\s*\d[\d\s-]{4,}\d`,
  String.raw`\b\d{13,19}\b`,
  String.raw`\b\d{8,12}\b`,
  String.raw`(?:\+?1[\s.-])?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b`,
  String.raw`\+\d{10,15}\b`,
  String.raw`\b\d{10}\b`,
  String.raw`\b(?:door|lock|gate|entry|lockbox|garage|access|keypad|alarm)\s*codes?\s*(?:is|of|:|=)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{2,16}\b`,
  String.raw`\b(?:wi-?fi|wifi|wireless)(?:\s+[a-z0-9_-]+){0,3}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+`,
  String.raw`\b(?:password|passcode)\s*(?:is|:|=)\s*\S+`,
] as const;

const CSV_HEADER = [
  'as_of',
  'id',
  'house',
  'title',
  'category',
  'cadence',
  'due_day',
  'due_month',
  'autopay',
  'amount_usd',
  'monthly_equivalent_usd',
  'last_paid',
  'status',
  'focus_due',
  'days_until_due',
  'notes',
  'template_id',
];

function isHouse(value: unknown): value is BillHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isCategory(value: unknown): value is BillCategory {
  return typeof value === 'string' && (BILL_CATEGORIES as readonly string[]).includes(value);
}

function isCadence(value: unknown): value is BillCadence {
  return value === 'monthly' || value === 'quarterly' || value === 'semi_annual' || value === 'annual';
}

function isStatus(value: unknown): value is BillStatus {
  return typeof value === 'string' && (BILL_STATUSES as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function publishedText(house: BillHouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.checkout,
    stay.arrival,
    stay.parking,
  ]
    .join('\n')
    .toLowerCase();
}

const PUBLISHED_TEXT: Record<BillHouseId, string> = {
  river: publishedText('river'),
  ranch: publishedText('ranch'),
  lindon: publishedText('lindon'),
};

function amenityForbidden(house: BillHouseId, text: string): boolean {
  return HARD_DENY[house].some((pattern) => pattern.test(text));
}

function tidy(text: string): string {
  return text
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, (gap) => gap.trim())
    .trim();
}

/** Drop SSNs, bank and card numbers, routing numbers, passwords, door codes, and phone numbers. */
export function scrubBillNote(raw: unknown, max = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  const flat = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2000);
  if (!flat) return '';
  let next = flat;
  for (let pass = 0; pass < 3; pass += 1) {
    for (const source of SECRET_SOURCES) {
      next = next.replace(new RegExp(source, 'gi'), ` ${BILLS_REDACTION} `);
    }
  }
  const limit = Number.isInteger(max) && max > 0 ? max : NOTE_LIMIT;
  return tidy(next).slice(0, limit);
}

export function parseBillUsd(value: unknown): number | null | 'invalid' {
  if (value == null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const normalized = trimmed.replace(/[$,\s]/g, '');
    if (!/^\d+$/.test(normalized)) return 'invalid';
    return finishUsd(Number(normalized));
  }
  if (typeof value === 'number') return finishUsd(value);
  return 'invalid';
}

function finishUsd(value: number): number | 'invalid' {
  if (!Number.isInteger(value) || value < 0 || value > MAX_ENTERED_USD) return 'invalid';
  return value;
}

export function parseDueDay(value: unknown): number | 'invalid' {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return 'invalid';
    return finishDay(Number(trimmed));
  }
  if (typeof value === 'number') return finishDay(value);
  return 'invalid';
}

function finishDay(value: number): number | 'invalid' {
  if (!Number.isInteger(value) || value < 1 || value > 31) return 'invalid';
  return value;
}

/** Blank becomes null. Months outside 1–12 are invalid. Monthly bills store null. */
export function parseDueMonth(value: unknown): number | null | 'invalid' {
  if (value == null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (!/^\d+$/.test(trimmed)) return 'invalid';
    return finishMonth(Number(trimmed));
  }
  if (typeof value === 'number') return finishMonth(value);
  return 'invalid';
}

function finishMonth(value: number): number | null | 'invalid' {
  if (!Number.isInteger(value) || value < 1 || value > 12) return 'invalid';
  return value;
}

export function resolveBillToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isRealDay(todayIso)) return todayIso;
  return denverToday(now);
}

export function formatEnteredUsd(value: number | null): string {
  if (value == null) return 'Unpriced';
  const negative = value < 0;
  const [whole, frac] = Math.abs(value).toFixed(2).split('.');
  const grouped = (whole ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const body = frac === '00' ? grouped : `${grouped}.${frac ?? '00'}`;
  return `USD ${negative ? '-' : ''}${body}`;
}

function cadenceDivisor(cadence: BillCadence): number {
  if (cadence === 'monthly') return 1;
  if (cadence === 'quarterly') return 3;
  if (cadence === 'semi_annual') return 6;
  return 12;
}

function equivalentCents(amountUsd: number, cadence: BillCadence): number {
  return Math.round((amountUsd * 100) / cadenceDivisor(cadence));
}

/** Owner-entered whole dollars, spread across a month. Unpriced amounts are not zero. */
export function monthlyEquivalentUsd(amountUsd: number, cadence: BillCadence): number {
  return Number((equivalentCents(amountUsd, cadence) / 100).toFixed(2));
}

export function duePhrase(status: BillStatus, days: number): string {
  if (status === 'paid_cycle') return 'Paid this cycle';
  if (status === 'overdue') {
    const late = Math.abs(days);
    if (late === 1) return 'Overdue by 1 day';
    return `Overdue by ${late} days`;
  }
  if (status === 'scheduled') return days === 1 ? 'Scheduled tomorrow' : `Scheduled in ${days} days`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}

function utcMs(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number);
  return Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1);
}

function daysBetween(from: string, to: string): number {
  return Math.round((utcMs(to) - utcMs(from)) / 86_400_000);
}

function lastDay(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function dueDate(year: number, month: number, dueDay: number): string {
  return isoDate(year, month, Math.min(dueDay, lastDay(year, month)));
}

function anchorMonths(cadence: BillCadence, dueMonth: number | null): number[] {
  if (cadence === 'monthly') return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const anchor = dueMonth ?? 1;
  const step = cadence === 'quarterly' ? 3 : cadence === 'semi_annual' ? 6 : 12;
  const months: number[] = [];
  for (let i = 0; i < 12 / step; i += 1) months.push(((anchor - 1 + i * step) % 12) + 1);
  return [...new Set(months)].sort((a, b) => a - b);
}

function collectDues(bill: DueShape, fromYear: number, toYear: number): string[] {
  const months = anchorMonths(bill.cadence, bill.dueMonth);
  const dates: string[] = [];
  for (let year = fromYear; year <= toYear; year += 1) {
    for (const month of months) dates.push(dueDate(year, month, bill.dueDay));
  }
  return dates;
}

function duesAround(bill: DueShape, iso: string): string[] {
  const year = Number(iso.slice(0, 4));
  return collectDues(bill, year - 6, year + 6);
}

function nextDueOnOrAfter(bill: DueShape, iso: string): string {
  const dues = duesAround(bill, iso);
  for (const due of dues) {
    if (due >= iso) return due;
  }
  return dues[dues.length - 1] ?? iso;
}

function previousDueBefore(bill: DueShape, iso: string): string | null {
  const dues = duesAround(bill, iso);
  let previous: string | null = null;
  for (const due of dues) {
    if (due < iso) previous = due;
    else break;
  }
  return previous;
}

/** The due this payment is closest to. A tie stays with the earlier due. */
export function coveredDueIso(bill: DueShape, lastPaidIso: string): string | null {
  if (!isRealDay(lastPaidIso)) return null;
  const upcoming = nextDueOnOrAfter(bill, lastPaidIso);
  if (upcoming === lastPaidIso) return upcoming;
  const previous = previousDueBefore(bill, lastPaidIso);
  if (!previous) return upcoming;
  const early = daysBetween(lastPaidIso, upcoming);
  const late = daysBetween(previous, lastPaidIso);
  if (early < late) return upcoming;
  return previous;
}

export function assessBill(bill: RecurringBill, todayIso?: string): BillAssessment {
  const today = resolveBillToday(todayIso);
  const upcoming = nextDueOnOrAfter(bill, today);
  const previous = previousDueBefore(bill, today);
  const paid = bill.lastPaidIso;
  const covered = paid && isRealDay(paid) && paid <= today ? coveredDueIso(bill, paid) : null;
  const monthly = bill.amountUsd == null ? null : monthlyEquivalentUsd(bill.amountUsd, bill.cadence);
  const base = {
    ...bill,
    nextDueIso: upcoming,
    previousDueIso: previous,
    monthlyEquivalentUsd: monthly,
  };
  if (covered && covered >= today) {
    return { ...base, status: 'paid_cycle', focusDueIso: covered, daysUntilDue: daysBetween(today, covered) };
  }
  if (covered && previous && previous > covered) {
    return { ...base, status: 'overdue', focusDueIso: previous, daysUntilDue: -daysBetween(previous, today) };
  }
  const days = daysBetween(today, upcoming);
  const status: BillStatus = days <= DUE_SOON_DAYS ? 'due_7d' : days <= RUNWAY_DAYS ? 'due_30d' : 'scheduled';
  return { ...base, status, focusDueIso: upcoming, daysUntilDue: days };
}

export function visibleBillHouses(hideLindon = false): BillHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...BILL_HOUSES];
}

export function emptySchedule(): BillSchedule {
  return { version: BILLS_VERSION, bills: [] };
}

function candidate(value: TemplateCandidate): TemplateCandidate {
  return value;
}

const CANDIDATES: readonly TemplateCandidate[] = [
  candidate({
    id: 'river-electric',
    house: 'river',
    title: 'Electric',
    category: 'utility',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'Power for the barrel sauna and the three EV chargers. Amount stays blank until you enter it.',
    requires: ['Barrel sauna', 'Three EV chargers'],
  }),
  candidate({
    id: 'river-propane',
    house: 'river',
    title: 'Propane or gas',
    category: 'utility',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'Canyon heat at Vivian Park. Amount stays blank until you enter it.',
    requires: ['Vivian Park, in Provo Canyon'],
  }),
  candidate({
    id: 'river-internet',
    house: 'river',
    title: 'Canyon internet',
    category: 'internet',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'Fast Wi-Fi for the canyon house. Amount stays blank until you enter it.',
    requires: ['Fast Wi-Fi'],
  }),
  candidate({
    id: 'river-hot-tub',
    house: 'river',
    title: 'Hot tub weekly service',
    category: 'spa_grounds',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'Weekly hot tub service, billed on this cadence. Amount stays blank until you enter it.',
    requires: ['Hot tub'],
  }),
  candidate({
    id: 'river-septic',
    house: 'river',
    title: 'Septic pumping',
    category: 'snow_septic',
    cadence: 'annual',
    dueDay: 1,
    dueMonth: 5,
    cadenceNote: 'The house is on septic. This is the pumping cadence. Amount stays blank until you enter it.',
    requires: ['The house is on septic.'],
  }),
  candidate({
    id: 'river-snow',
    house: 'river',
    title: 'Snow plow retainer',
    category: 'snow_septic',
    cadence: 'monthly',
    dueDay: 1,
    dueMonth: null,
    cadenceNote: 'Canyon winter access. Keep the road clear for plows. Amount stays blank until you enter it.',
    requires: ['Keep the canyon road clear for plows in winter.'],
  }),
  candidate({
    id: 'river-tax',
    house: 'river',
    title: 'Property tax',
    category: 'property_tax',
    cadence: 'annual',
    dueDay: 30,
    dueMonth: 11,
    cadenceNote: 'Annual property tax. Amount stays blank until you enter it.',
    requires: ['About 7,000 sq ft on the Provo River at Vivian Park'],
  }),
  candidate({
    id: 'river-mortgage',
    house: 'river',
    title: 'Mortgage or debt service',
    category: 'mortgage_hoa',
    cadence: 'monthly',
    dueDay: 1,
    dueMonth: null,
    cadenceNote: 'Debt service only. No balance is stored on this desk. Amount stays blank until you enter it.',
    requires: ['on the Provo River'],
  }),
  candidate({
    id: 'ranch-electric',
    house: 'ranch',
    title: 'Electric',
    category: 'utility',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'House electric service. Amount stays blank until you enter it.',
    requires: ['Air conditioning'],
  }),
  candidate({
    id: 'ranch-gas',
    house: 'ranch',
    title: 'Gas or propane',
    category: 'utility',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'Gas or propane service. Amount stays blank until you enter it.',
    requires: ['Gas fire pit with seating'],
  }),
  candidate({
    id: 'ranch-internet',
    house: 'ranch',
    title: 'Canyon internet',
    category: 'internet',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'Fast Wi-Fi. Amount stays blank until you enter it.',
    requires: ['Fast Wi-Fi'],
  }),
  candidate({
    id: 'ranch-hot-tub',
    house: 'ranch',
    title: 'Pergola hot tub weekly service',
    category: 'spa_grounds',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'Weekly service for the hot tub under the pergola. Amount stays blank until you enter it.',
    requires: ['Hot tub under a pergola'],
  }),
  candidate({
    id: 'ranch-snow',
    house: 'ranch',
    title: 'Snow plow retainer',
    category: 'service',
    cadence: 'monthly',
    dueDay: 1,
    dueMonth: null,
    cadenceNote: 'Snow plow retainer for the driveway. Amount stays blank until you enter it.',
    requires: ['Large driveway'],
  }),
  candidate({
    id: 'ranch-grounds',
    house: 'ranch',
    title: 'Grounds and lawn care',
    category: 'spa_grounds',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'Fenced yard and lawn care. Amount stays blank until you enter it.',
    requires: ['Fenced yard and lawn'],
  }),
  candidate({
    id: 'ranch-tax',
    house: 'ranch',
    title: 'Property tax',
    category: 'property_tax',
    cadence: 'annual',
    dueDay: 30,
    dueMonth: 11,
    cadenceNote: 'Annual property tax. Amount stays blank until you enter it.',
    requires: ['half-acre lot'],
  }),
  candidate({
    id: 'ranch-mortgage',
    house: 'ranch',
    title: 'Mortgage or debt service',
    category: 'mortgage_hoa',
    cadence: 'monthly',
    dueDay: 1,
    dueMonth: null,
    cadenceNote: 'Debt service only. No balance is stored on this desk. Amount stays blank until you enter it.',
    requires: ['brick fireplace'],
  }),
  candidate({
    id: 'lindon-water',
    house: 'lindon',
    title: 'Municipal water, sewer, and trash',
    category: 'utility',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'Municipal water, sewer, and trash. Amount stays blank until you enter it.',
    requires: ['Across the street from the Lindon Aquatics Center'],
  }),
  candidate({
    id: 'lindon-electric',
    house: 'lindon',
    title: 'Electric',
    category: 'utility',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'House electric service. Amount stays blank until you enter it.',
    requires: ['Air conditioning'],
  }),
  candidate({
    id: 'lindon-gas',
    house: 'lindon',
    title: 'Natural gas',
    category: 'utility',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'Natural gas service. Amount stays blank until you enter it.',
    requires: ['Stone fireplace'],
  }),
  candidate({
    id: 'lindon-internet',
    house: 'lindon',
    title: 'Fiber internet',
    category: 'internet',
    cadence: 'monthly',
    dueDay: 15,
    dueMonth: null,
    cadenceNote: 'Fiber internet. Amount stays blank until you enter it.',
    requires: ['Smart TVs'],
  }),
  candidate({
    id: 'lindon-yard',
    house: 'lindon',
    title: 'Yard and snow upkeep',
    category: 'service',
    cadence: 'monthly',
    dueDay: 1,
    dueMonth: null,
    cadenceNote: 'Yard and snow upkeep. Amount stays blank until you enter it.',
    requires: ['Fenced yard'],
  }),
  candidate({
    id: 'lindon-tax',
    house: 'lindon',
    title: 'Property tax',
    category: 'property_tax',
    cadence: 'annual',
    dueDay: 30,
    dueMonth: 11,
    cadenceNote: 'Annual property tax. Amount stays blank until you enter it.',
    requires: ['About 3,200 sq ft in Lindon'],
  }),
  candidate({
    id: 'lindon-mortgage',
    house: 'lindon',
    title: 'Mortgage payment',
    category: 'mortgage_hoa',
    cadence: 'monthly',
    dueDay: 1,
    dueMonth: null,
    cadenceNote: 'Mortgage payment only. No balance is stored on this desk. Amount stays blank until you enter it.',
    requires: ['taken back to the studs'],
  }),
];

function materialize(entry: TemplateCandidate): BillTemplate | null {
  const blob = PUBLISHED_TEXT[entry.house];
  if (!entry.requires.every((needle) => blob.includes(needle.toLowerCase()))) return null;
  const template: BillTemplate = {
    id: entry.id,
    house: entry.house,
    title: entry.title,
    category: entry.category,
    cadence: entry.cadence,
    dueDay: entry.dueDay,
    dueMonth: entry.dueMonth,
    autopay: false,
    grounds: entry.requires.join(' · '),
    cadenceNote: entry.cadenceNote,
  };
  const text = `${template.title}\n${template.cadenceNote}\n${template.grounds}`;
  if (amenityForbidden(template.house, text)) return null;
  return Object.freeze(template);
}

const TEMPLATES: readonly BillTemplate[] = Object.freeze(
  CANDIDATES.flatMap((entry) => {
    const template = materialize(entry);
    return template ? [template] : [];
  }),
);

export function billTemplates(opts?: { hideLindon?: boolean; house?: BillHouseId | 'all' }): BillTemplate[] {
  const hideLindon = opts?.hideLindon === true;
  const house = opts?.house;
  return TEMPLATES.filter((template) => {
    if (hideLindon && template.house === 'lindon') return false;
    if (house && house !== 'all' && template.house !== house) return false;
    return true;
  });
}

function nextBillId(bills: readonly { id: string }[]): string {
  const used = new Set(bills.map((bill) => bill.id));
  let n = 1;
  while (used.has(`bill-${n}`)) n += 1;
  return `bill-${n}`;
}

function meaningful(text: string): boolean {
  return text.replaceAll(BILLS_REDACTION, '').trim().length >= 3;
}

function cleanId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id)) return null;
  return id;
}

function fail(state: BillSchedule, reason: BillRefusal): BillResult {
  return { ok: false, reason, state };
}

function shell(state: BillSchedule | null | undefined): BillSchedule {
  if (!state || !Array.isArray(state.bills)) return emptySchedule();
  return state.version === BILLS_VERSION ? state : { version: BILLS_VERSION, bills: state.bills };
}

function parsePaid(value: unknown, today: string, enforceToday: boolean): string | null | 'invalid' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'invalid';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isRealDay(trimmed)) return 'invalid';
  if (enforceToday && trimmed > today) return 'invalid';
  return trimmed;
}

type Built = { ok: true; bill: RecurringBill } | { ok: false; reason: Exclude<BillRefusal, 'hidden' | 'not_found'> };

function buildBill(input: BillInput, id: string, today: string, enforceToday: boolean): Built {
  if (!isHouse(input.house) || !isCategory(input.category) || !isCadence(input.cadence)) {
    return { ok: false, reason: 'invalid' };
  }
  const title = scrubBillNote(input.title, TITLE_LIMIT);
  if (!meaningful(title)) return { ok: false, reason: 'invalid' };
  const notes = scrubBillNote(input.notes ?? '', NOTE_LIMIT);
  const dueDay = parseDueDay(input.dueDay);
  if (dueDay === 'invalid') return { ok: false, reason: 'date' };
  const dueMonthRaw = parseDueMonth(input.dueMonth === undefined ? null : input.dueMonth);
  if (dueMonthRaw === 'invalid') return { ok: false, reason: 'date' };
  const dueMonth = input.cadence === 'monthly' ? null : dueMonthRaw;
  const amountUsd = parseBillUsd(input.amountUsd === undefined ? null : input.amountUsd);
  if (amountUsd === 'invalid') return { ok: false, reason: 'money' };
  const lastPaidIso = parsePaid(input.lastPaidIso === undefined ? null : input.lastPaidIso, today, enforceToday);
  if (lastPaidIso === 'invalid') return { ok: false, reason: 'date' };
  if (amenityForbidden(input.house, `${title}\n${notes}`)) return { ok: false, reason: 'amenity' };
  return {
    ok: true,
    bill: {
      id,
      house: input.house,
      title,
      category: input.category,
      cadence: input.cadence,
      dueDay,
      dueMonth,
      autopay: input.autopay === true,
      amountUsd,
      lastPaidIso,
      notes,
      templateId: cleanId(input.templateId),
    },
  };
}

function parseBill(value: unknown): RecurringBill | null {
  if (!isRecord(value)) return null;
  const id = cleanId(value.id);
  if (!id || !isHouse(value.house) || !isCategory(value.category) || !isCadence(value.cadence)) return null;
  const built = buildBill(
    {
      house: value.house,
      title: typeof value.title === 'string' ? value.title : '',
      category: value.category,
      cadence: value.cadence,
      dueDay: value.dueDay as number | string,
      dueMonth: value.dueMonth == null ? null : (value.dueMonth as number | string),
      autopay: value.autopay === true,
      amountUsd: value.amountUsd == null ? null : (value.amountUsd as number | string),
      lastPaidIso: value.lastPaidIso == null ? null : typeof value.lastPaidIso === 'string' ? value.lastPaidIso : 'invalid',
      notes: typeof value.notes === 'string' ? value.notes : '',
      templateId: value.templateId == null ? null : typeof value.templateId === 'string' ? value.templateId : null,
    },
    id,
    '9999-12-31',
    false,
  );
  return built.ok ? built.bill : null;
}

function readBills(state: BillSchedule | null | undefined): RecurringBill[] {
  if (!state || !Array.isArray(state.bills)) return [];
  const bills: RecurringBill[] = [];
  const seen = new Set<string>();
  for (const entry of state.bills) {
    const bill = parseBill(entry);
    if (!bill || seen.has(bill.id)) continue;
    seen.add(bill.id);
    bills.push(bill);
  }
  return bills;
}

function todayOf(opts?: BillOptions): string {
  return resolveBillToday(opts?.todayIso);
}

export function addBill(state: BillSchedule, input: BillInput, opts?: BillOptions): BillResult {
  const current = shell(state);
  if (!input || typeof input !== 'object') return fail(current, 'invalid');
  if (opts?.hideLindon === true && input.house === 'lindon') return fail(current, 'hidden');
  const existing = readBills(current);
  const requested = cleanId(input.id);
  const id = requested ?? nextBillId(existing);
  if (existing.some((bill) => bill.id === id)) return fail(current, 'invalid');
  const built = buildBill(input, id, todayOf(opts), true);
  if (!built.ok) return fail(current, built.reason);
  return { ok: true, state: { version: BILLS_VERSION, bills: [...existing, built.bill] } };
}

export function updateBill(state: BillSchedule, id: string, input: BillInput, opts?: BillOptions): BillResult {
  const current = shell(state);
  const clean = cleanId(id);
  const existing = readBills(current);
  const previous = clean ? existing.find((bill) => bill.id === clean) : undefined;
  if (!previous || !clean) return fail(current, 'not_found');
  if (opts?.hideLindon === true && (previous.house === 'lindon' || input?.house === 'lindon')) return fail(current, 'hidden');
  const built = buildBill(
    {
      ...input,
      templateId: input.templateId === undefined ? previous.templateId : input.templateId,
      lastPaidIso: input.lastPaidIso === undefined ? previous.lastPaidIso : input.lastPaidIso,
      amountUsd: input.amountUsd === undefined ? previous.amountUsd : input.amountUsd,
      notes: input.notes === undefined ? previous.notes : input.notes,
      autopay: input.autopay === undefined ? previous.autopay : input.autopay,
      dueMonth: input.dueMonth === undefined ? previous.dueMonth : input.dueMonth,
    },
    clean,
    todayOf(opts),
    true,
  );
  if (!built.ok) return fail(current, built.reason);
  return {
    ok: true,
    state: { version: BILLS_VERSION, bills: existing.map((bill) => (bill.id === clean ? built.bill : bill)) },
  };
}

export function deleteBill(state: BillSchedule, id: string, opts?: BillOptions): BillResult {
  const current = shell(state);
  const clean = cleanId(id);
  const existing = readBills(current);
  const previous = clean ? existing.find((bill) => bill.id === clean) : undefined;
  if (!previous || !clean) return fail(current, 'not_found');
  if (opts?.hideLindon === true && previous.house === 'lindon') return fail(current, 'hidden');
  return { ok: true, state: { version: BILLS_VERSION, bills: existing.filter((bill) => bill.id !== clean) } };
}

export function applyBillTemplate(state: BillSchedule, templateId: string, opts?: BillOptions): BillResult {
  const template = TEMPLATES.find((entry) => entry.id === templateId);
  if (!template) return fail(shell(state), 'not_found');
  if (opts?.hideLindon === true && template.house === 'lindon') return fail(shell(state), 'hidden');
  return addBill(
    state,
    {
      house: template.house,
      title: template.title,
      category: template.category,
      cadence: template.cadence,
      dueDay: template.dueDay,
      dueMonth: template.dueMonth,
      autopay: false,
      amountUsd: null,
      lastPaidIso: null,
      notes: template.cadenceNote,
      templateId: template.id,
    },
    opts,
  );
}

export function markBillPaid(state: BillSchedule, id: string, opts?: BillOptions): BillResult {
  const current = shell(state);
  const clean = cleanId(id);
  const existing = readBills(current);
  const previous = clean ? existing.find((bill) => bill.id === clean) : undefined;
  if (!previous || !clean) return fail(current, 'not_found');
  if (opts?.hideLindon === true && previous.house === 'lindon') return fail(current, 'hidden');
  return updateBill(
    current,
    clean,
    {
      house: previous.house,
      title: previous.title,
      category: previous.category,
      cadence: previous.cadence,
      dueDay: previous.dueDay,
      dueMonth: previous.dueMonth,
      autopay: previous.autopay,
      amountUsd: previous.amountUsd,
      lastPaidIso: todayOf(opts),
      notes: previous.notes,
      templateId: previous.templateId,
    },
    opts,
  );
}

function housesInView(filter?: BillFilter): BillHouseId[] {
  const hideLindon = filter?.hideLindon === true;
  if (filter?.house && filter.house !== 'all') {
    if (!isHouse(filter.house) || (hideLindon && filter.house === 'lindon')) return [];
    return [filter.house];
  }
  return visibleBillHouses(hideLindon);
}

function pickedCadence(filter?: BillFilter): BillCadence | null | 'bad' {
  if (!filter?.cadence || filter.cadence === 'all') return null;
  return isCadence(filter.cadence) ? filter.cadence : 'bad';
}

function pickedStatus(filter?: BillFilter): BillStatus | null | 'bad' {
  if (!filter?.status || filter.status === 'all') return null;
  return isStatus(filter.status) ? filter.status : 'bad';
}

function compareBills(a: BillAssessment, b: BillAssessment): number {
  const houseDelta = BILL_HOUSES.indexOf(a.house) - BILL_HOUSES.indexOf(b.house);
  if (houseDelta !== 0) return houseDelta;
  const dueDelta = a.focusDueIso.localeCompare(b.focusDueIso);
  if (dueDelta !== 0) return dueDelta;
  const titleDelta = a.title.localeCompare(b.title);
  if (titleDelta !== 0) return titleDelta;
  return a.id.localeCompare(b.id);
}

export function listBills(state: BillSchedule, filter?: BillFilter): BillAssessment[] {
  const hideLindon = filter?.hideLindon === true;
  const houses = new Set(housesInView(filter));
  const cadence = pickedCadence(filter);
  const status = pickedStatus(filter);
  if (cadence === 'bad' || status === 'bad') return [];
  const today = resolveBillToday(filter?.todayIso);
  return readBills(state)
    .filter((bill) => {
      if (hideLindon && bill.house === 'lindon') return false;
      if (!houses.has(bill.house)) return false;
      if (cadence && bill.cadence !== cadence) return false;
      if (typeof filter?.autopay === 'boolean' && bill.autopay !== filter.autopay) return false;
      return true;
    })
    .map((bill) => assessBill(bill, today))
    .filter((bill) => (status ? bill.status === status : true))
    .sort(compareBills);
}

export function billRunway(state: BillSchedule, filter?: BillFilter): BillAssessment[] {
  return listBills(state, { ...filter, status: 'all' })
    .filter((bill) => RUNWAY_STATUS.has(bill.status))
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue || a.focusDueIso.localeCompare(b.focusDueIso) || a.id.localeCompare(b.id));
}

export function summarizeBills(state: BillSchedule, filter?: BillFilter): BillSummary {
  const bills = listBills(state, { ...filter, status: filter?.status });
  const houses = housesInView(filter);
  const byHouse: Partial<Record<BillHouseId, number>> = {};
  for (const house of houses) byHouse[house] = 0;
  const byStatus: Record<BillStatus, number> = {
    paid_cycle: 0,
    overdue: 0,
    due_7d: 0,
    due_30d: 0,
    scheduled: 0,
  };
  let cents = 0;
  let unpricedCount = 0;
  let pricedCount = 0;
  let autopayCount = 0;
  let manualCount = 0;
  for (const bill of bills) {
    byStatus[bill.status] += 1;
    byHouse[bill.house] = (byHouse[bill.house] ?? 0) + 1;
    if (bill.autopay) autopayCount += 1;
    else manualCount += 1;
    if (bill.amountUsd == null) unpricedCount += 1;
    else {
      pricedCount += 1;
      cents += equivalentCents(bill.amountUsd, bill.cadence);
    }
  }
  const house: BillSummary['house'] = houses.length === 0 ? 'none' : houses.length === 1 ? houses[0] : 'all';
  return {
    partnerView: filter?.hideLindon === true,
    todayIso: resolveBillToday(filter?.todayIso),
    house,
    houses,
    billCount: bills.length,
    unpricedCount,
    pricedCount,
    monthlyEquivalentUsd: pricedCount === 0 ? null : Number((cents / 100).toFixed(2)),
    overdueCount: byStatus.overdue,
    dueWithin7Count: byStatus.due_7d,
    dueWithin30Count: byStatus.due_30d,
    paidCycleCount: byStatus.paid_cycle,
    scheduledCount: byStatus.scheduled,
    runwayCount: byStatus.overdue + byStatus.due_7d + byStatus.due_30d,
    autopayCount,
    manualCount,
    byHouse,
    byStatus,
  };
}

function viewLine(filter: BillFilter | undefined, houses: readonly BillHouseId[]): string {
  const houseLabel = houses.length === 0 ? 'No houses in this view' : houses.length === 1 ? HOUSE_LABEL[houses[0]!] : 'All visible houses';
  const cadence = pickedCadence(filter);
  const status = pickedStatus(filter);
  const cadenceLabel = cadence && cadence !== 'bad' ? CADENCE_LABEL[cadence] : 'All cadences';
  const statusLabel = status && status !== 'bad' ? STATUS_LABEL[status] : 'All statuses';
  const payLabel = filter?.autopay === true ? 'Autopay' : filter?.autopay === false ? 'Manual' : 'Autopay and manual';
  return `View: ${houseLabel} · ${cadenceLabel} · ${statusLabel} · ${payLabel}`;
}

function billBlock(bill: BillAssessment): string[] {
  const mark = bill.status === 'paid_cycle' ? '[x]' : '[ ]';
  const pay = bill.autopay ? 'Autopay' : 'Manual';
  const lines = [
    `- ${mark} ${bill.title} — ${CADENCE_LABEL[bill.cadence]} — ${bill.focusDueIso} — ${duePhrase(bill.status, bill.daysUntilDue)} — ${pay} — ${formatEnteredUsd(bill.amountUsd)}`,
  ];
  if (bill.lastPaidIso) lines.push(`  Last paid: ${bill.lastPaidIso}`);
  if (bill.notes) lines.push(`  Note: ${bill.notes}`);
  return lines;
}

/** Plain-text check-off. Dollar figures appear only when the owner entered them. */
export function monthlyBillBrief(state: BillSchedule, filter?: BillFilter): string {
  const bills = listBills(state, filter);
  const summary = summarizeBills(state, filter);
  const runway = bills.filter((bill) => RUNWAY_STATUS.has(bill.status));
  const lines = [
    'Utah Mountain Luxury',
    'Monthly Bill Check-Off',
    'Utilities, property tax, and recurring bills',
    '',
    BILLS_DISCLAIMER,
    '',
    `As of ${summary.todayIso}`,
    viewLine(filter, summary.houses),
    '',
  ];
  if (summary.houses.length === 0) {
    lines.push('No houses in this view.');
    lines.push('');
  } else if (bills.length === 0) {
    lines.push('No bills in this view.');
    lines.push('');
  } else {
    let last: BillHouseId | null = null;
    for (const bill of bills) {
      if (bill.house !== last) {
        if (last) lines.push('');
        lines.push(HOUSE_LABEL[bill.house]);
        last = bill.house;
      }
      lines.push(...billBlock(bill));
    }
    lines.push('');
  }
  lines.push('30-day runway');
  if (runway.length === 0) lines.push('Nothing is overdue or due in the next 30 days.');
  else {
    for (const bill of [...runway].sort((a, b) => a.daysUntilDue - b.daysUntilDue || a.id.localeCompare(b.id))) {
      lines.push(
        `- ${HOUSE_LABEL[bill.house]} — ${bill.title} — ${bill.focusDueIso} — ${duePhrase(bill.status, bill.daysUntilDue)} — ${bill.autopay ? 'Autopay' : 'Manual'} — ${formatEnteredUsd(bill.amountUsd)}`,
      );
    }
  }
  lines.push('');
  lines.push('Check-off summary');
  lines.push(`Bills: ${summary.billCount}`);
  lines.push(`Monthly equivalent entered: ${summary.pricedCount === 0 ? 'Unpriced' : formatEnteredUsd(summary.monthlyEquivalentUsd)}`);
  lines.push(`Unpriced bills: ${summary.unpricedCount}`);
  lines.push(`Overdue: ${summary.overdueCount}`);
  lines.push(`Due within 7 days: ${summary.dueWithin7Count}`);
  lines.push(`Due within 30 days: ${summary.dueWithin30Count}`);
  lines.push(`Autopay: ${summary.autopayCount}`);
  lines.push(`Manual: ${summary.manualCount}`);
  lines.push('');
  lines.push('By house');
  if (summary.houses.length === 0) lines.push('None');
  for (const house of summary.houses) lines.push(`${HOUSE_LABEL[house]}: ${summary.byHouse[house] ?? 0}`);
  return `${lines.join('\n')}\n`;
}

/** RFC-style CSV cell. Formula prefixes are neutralized, then commas, quotes, and line breaks are quoted. */
export function escapeCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportBillsCsv(state: BillSchedule, filter?: BillFilter): string {
  const today = resolveBillToday(filter?.todayIso);
  const lines = [CSV_HEADER.join(',')];
  for (const bill of listBills(state, filter)) {
    const row = [
      today,
      bill.id,
      bill.house,
      bill.title,
      bill.category,
      bill.cadence,
      String(bill.dueDay),
      bill.dueMonth == null ? '' : String(bill.dueMonth),
      bill.autopay ? 'yes' : 'no',
      bill.amountUsd == null ? '' : String(bill.amountUsd),
      bill.monthlyEquivalentUsd == null ? '' : String(bill.monthlyEquivalentUsd),
      bill.lastPaidIso ?? '',
      bill.status,
      bill.focusDueIso,
      String(bill.daysUntilDue),
      bill.notes,
      bill.templateId ?? '',
    ];
    lines.push(row.map((cell) => escapeCsvCell(cell)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportBillsJson(state: BillSchedule, filter?: BillFilter): string {
  const bills = listBills(state, filter);
  const summary = summarizeBills(state, filter);
  const runway = billRunway(state, filter);
  return `${JSON.stringify(
    {
      version: BILLS_VERSION,
      partnerView: filter?.hideLindon === true,
      asOf: summary.todayIso,
      summary,
      runway,
      bills,
    },
    null,
    2,
  )}\n`;
}

function parseSchedule(raw: string | null): BillSchedule | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== BILLS_VERSION || !Array.isArray(parsed.bills)) return null;
    return { version: BILLS_VERSION, bills: readBills({ version: BILLS_VERSION, bills: parsed.bills as RecurringBill[] }) };
  } catch {
    return null;
  }
}

function rawLindonRows(raw: string): Record<string, unknown>[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== BILLS_VERSION || !Array.isArray(parsed.bills)) return null;
    const rows: Record<string, unknown>[] = [];
    for (const row of parsed.bills) {
      if (isRecord(row) && row.house === 'lindon') rows.push({ ...row });
    }
    return rows;
  } catch {
    return null;
  }
}

export function loadBills(store: BillStore, opts?: BillOptions): BillSchedule {
  try {
    const parsed = parseSchedule(store.getItem(BILLS_STORAGE_KEY));
    if (!parsed) return emptySchedule();
    const hideLindon = opts?.hideLindon === true;
    return {
      version: BILLS_VERSION,
      bills: parsed.bills.filter((bill) => !(hideLindon && bill.house === 'lindon')),
    };
  } catch {
    return emptySchedule();
  }
}

/**
 * Partner saves write the visible houses, then put the previous Lindon rows
 * back unchanged. Unreadable storage is left alone so that session cannot wipe it.
 */
export function saveBills(store: BillStore, state: BillSchedule, opts?: BillOptions): void {
  try {
    const hideLindon = opts?.hideLindon === true;
    const visible = readBills(state).filter((bill) => !(hideLindon && bill.house === 'lindon'));
    let bills: unknown[] = visible;
    if (hideLindon) {
      let raw: string | null = null;
      try {
        raw = store.getItem(BILLS_STORAGE_KEY);
      } catch {
        return;
      }
      if (typeof raw === 'string' && raw.trim() !== '') {
        const kept = rawLindonRows(raw);
        if (!kept) return;
        const keptIds = new Set(kept.map((row) => (typeof row.id === 'string' ? row.id : '')));
        bills = [...visible.filter((bill) => !keptIds.has(bill.id)), ...kept];
      }
    }
    store.setItem(BILLS_STORAGE_KEY, JSON.stringify({ version: BILLS_VERSION, bills }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}
