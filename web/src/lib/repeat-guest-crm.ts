/**
 * Repeat-guest and annual reunion re-engagement for the owner desk.
 *
 * The roster starts empty. Nothing here invents a guest, an email, a phone
 * number, or a past-stay dollar amount. Notes drop door codes, network
 * passwords, phone numbers, card numbers, and typed discounts before they are
 * stored, shown, or copied.
 *
 * `hideLindon` drops the Lindon House from lists, counts, drafts, and exports.
 * A save in that mode leaves Lindon rows already in `uml-repeat-guest-crm-v1`
 * untouched. River and Ranch together stay visible. This desk does not track
 * construction spend.
 *
 * Re-booking status, first match, against `todayIso`:
 * 1. recently_contacted — last outreach is a real day on or before today, and
 *    the span is 0 through 90 days.
 * 2. winback — last checkout is a real day on or before today, and that day is
 *    strictly more than 14 calendar months ago. A missing target month does
 *    not hide a lapsed checkout.
 * 3. unscheduled — the target month is missing, or the last checkout is not a
 *    real day on or before today.
 * 4. reach_out_now — the target month is this month or up to 5 months ahead.
 *    The planning band is 2–5 months. This month and next month stay in the
 *    same action because that band has opened and nobody was reached in 90 days.
 * 5. upcoming — the target month is 6 or more months ahead (through 11).
 *    The look-ahead band is 6–8 months. Nine, ten, and eleven stay on that
 *    side so the desk does not ask for a note before the reach-out window opens.
 *
 * Pure functions take a getItem/setItem bag. They never touch the page.
 */

import { propertyShareUrl } from '../content/properties';
import { houseProfile } from './house-catalog';
import { denverToday, isRealDay } from './market/dates';
import { HONESTY_LINE, houseDisplayName, sleepsLine, togetherLine } from './vip-loyalty';

export const CRM_STORAGE_KEY = 'uml-repeat-guest-crm-v1';
export const CRM_VERSION = 1;

export const OUTREACH_RECENT_DAYS = 90;
export const WINBACK_AFTER_MONTHS = 14;
export const REACH_OUT_MAX_AHEAD = 5;
export const UPCOMING_MIN_AHEAD = 6;
export const MAX_TYPICAL_GUESTS = 60;
export const MAX_LABEL = 80;
export const MAX_NOTES = 600;

export const REPEAT_HOUSES = ['river', 'ranch', 'together', 'lindon'] as const;
export type RepeatHouseId = (typeof REPEAT_HOUSES)[number];

export const STAY_TYPES = [
  'reunion',
  'ski_week',
  'wedding_family',
  'corporate_retreat',
  'fishing_trip',
  'other',
] as const;
export type StayType = (typeof STAY_TYPES)[number];

export const CONTACT_CHANNELS = ['email', 'sms', 'in_app', 'other'] as const;
export type ContactChannel = (typeof CONTACT_CHANNELS)[number];

export const REBOOKING_STATUSES = [
  'reach_out_now',
  'upcoming',
  'recently_contacted',
  'winback',
  'unscheduled',
] as const;
export type RebookingStatus = (typeof REBOOKING_STATUSES)[number];

export const REPEAT_REFUSALS = [
  'hidden',
  'house',
  'stay_type',
  'label',
  'month',
  'date',
  'guests',
  'channel',
  'missing',
  'unsafe',
] as const;
export type RepeatRefusal = (typeof REPEAT_REFUSALS)[number];

export const HOUSE_LABEL: Record<RepeatHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  together: 'River House and Ranch House',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<RepeatHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  together: 'River + Ranch',
  lindon: 'Lindon',
};

export const STAY_LABEL: Record<StayType, string> = {
  reunion: 'Reunion',
  ski_week: 'Ski week',
  wedding_family: 'Wedding family',
  corporate_retreat: 'Corporate retreat',
  fishing_trip: 'Fishing trip',
  other: 'Other',
};

export const STATUS_LABEL: Record<RebookingStatus, string> = {
  reach_out_now: 'Reach out now',
  upcoming: 'Upcoming',
  recently_contacted: 'Recently contacted',
  winback: 'Win back',
  unscheduled: 'Unscheduled',
};

export const CHANNEL_LABEL: Record<ContactChannel, string> = {
  email: 'Email',
  sms: 'Text',
  in_app: 'In app',
  other: 'Other',
};

export const MONTH_CHOICES = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
] as const;

const HOUSE_RANK: Record<RepeatHouseId, number> = { river: 0, ranch: 1, together: 2, lindon: 3 };
const STATUS_RANK: Record<RebookingStatus, number> = {
  reach_out_now: 0,
  winback: 1,
  upcoming: 2,
  recently_contacted: 3,
  unscheduled: 4,
};

const SINGLE_HOUSES = ['river', 'ranch', 'lindon'] as const;
type SingleHouseId = (typeof SINGLE_HOUSES)[number];

const FALLBACK_NAME: Record<SingleHouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const ISO_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

const SECRET_SOURCES = [
  String.raw`\b(?:door|gate|entry|lockbox|garage|access|keypad|alarm)\s*codes?\b(?:\s*(?:is|was|of|:|=|#))?(?:\s*[#*]?\d[\w#*._@+-]*){0,3}`,
  String.raw`\b(?:pins?|passcodes?)\b(?:\s*(?:is|was|code|:|=|#))?\s*[#*]?\d{3,8}\b`,
  String.raw`\b\d{3,8}\s*(?:pins?|passcodes?)\b`,
  String.raw`\b(?:wi-?fi|wifi|wireless)(?:\s+(?:network|password|passcode|pass|key|code|ssid)s?){0,3}(?:\s*(?:is|was|:|=))?(?:\s+[A-Za-z0-9#*._@+-]+){0,3}`,
  String.raw`\b(?:passwords?|passcodes?)\b(?:\s*(?:is|was|:|=))?(?:\s+[A-Za-z0-9#*._@+-]+){0,3}`,
  String.raw`(?:\+?1[\s.-])?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b`,
  String.raw`\+\d{10,15}\b`,
  String.raw`\b\d{10}\b`,
  String.raw`\b\d{4}(?:[ -]\d{4}){3}\b`,
  String.raw`\b\d{4}(?:[ -]\d{4}){2}[ -]\d{3}\b`,
  String.raw`\b\d{4}[ -]\d{6}[ -]\d{5}\b`,
  String.raw`\b\d{13,19}\b`,
  String.raw`\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b`,
  String.raw`\$\s?\d[\d,]*(?:\.\d{2})?`,
  String.raw`\b\d+(?:\.\d+)?\s*%`,
  String.raw`\b\d+\s*percent\b`,
  String.raw`\bpercent\s+off\b`,
] as const;

const CSV_HEADER = [
  'group_label',
  'house',
  'house_label',
  'stay_type',
  'stay_type_label',
  'target_month',
  'last_checkout',
  'last_outreach',
  'typical_guests',
  'contact_channel',
  'rebooking_status',
  'months_ahead',
  'days_since_outreach',
  'months_since_checkout',
  'gallery_urls',
  'reinvite_subject',
  'notes',
  'updated_at',
];

const DIRECT_CLOSE = [
  'A direct stay has no third-party platform fee.',
  HONESTY_LINE,
  'A request can hold dates for 30 minutes, and no card is taken up front.',
  'You reach Brandon, Stephanie, and Nora directly.',
  'The house page quotes the nights from the live calendar.',
  'A note does not confirm the stay.',
].join(' ');

export type RepeatGroup = {
  id: string;
  groupLabel: string;
  house: RepeatHouseId;
  stayType: StayType;
  targetMonth: number | null;
  lastCheckoutIso: string;
  lastOutreachIso: string;
  typicalGuests: number | null;
  contactChannel: ContactChannel;
  notes: string;
  updatedAt: string;
};

export type RepeatRoster = {
  version: typeof CRM_VERSION;
  groups: RepeatGroup[];
};

export type RepeatDraft = {
  id?: string;
  groupLabel?: string;
  house?: string;
  stayType?: string;
  targetMonth?: number | string | null;
  lastCheckoutIso?: string | null;
  lastOutreachIso?: string | null;
  typicalGuests?: number | string | null;
  contactChannel?: string;
  notes?: string;
};

export type RepeatOptions = {
  hideLindon?: boolean;
  todayIso?: string;
  at?: string;
};

export type RepeatQuery = RepeatOptions & {
  house?: RepeatHouseId | 'all';
  stayType?: StayType | 'all';
  status?: RebookingStatus | 'all';
};

export type RepeatGroupView = RepeatGroup & {
  status: RebookingStatus;
  statusLabel: string;
  houseLabel: string;
  stayTypeLabel: string;
  channelLabel: string;
  monthLabel: string;
  monthsAhead: number | null;
  daysSinceOutreach: number | null;
  monthsSinceCheckout: number | null;
  galleryUrls: readonly string[];
};

export type RebookingSummary = {
  asOf: string;
  total: number;
  reach_out_now: number;
  upcoming: number;
  recently_contacted: number;
  winback: number;
  unscheduled: number;
};

export type ReinviteDraft = {
  id: string;
  groupLabel: string;
  house: RepeatHouseId;
  stayType: StayType;
  subject: string;
  body: string;
  galleryUrls: readonly string[];
  contactChannel: ContactChannel;
  status: RebookingStatus;
  statusLabel: string;
};

export type RepeatWriteResult =
  | { ok: true; roster: RepeatRoster; group: RepeatGroup }
  | { ok: false; reason: RepeatRefusal; roster: RepeatRoster };

/** A getItem/setItem bag. The desk passes the browser store. */
export type RepeatStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function isRepeatHouse(value: unknown): value is RepeatHouseId {
  return typeof value === 'string' && (REPEAT_HOUSES as readonly string[]).includes(value);
}

export function isStayType(value: unknown): value is StayType {
  return typeof value === 'string' && (STAY_TYPES as readonly string[]).includes(value);
}

export function isContactChannel(value: unknown): value is ContactChannel {
  return typeof value === 'string' && (CONTACT_CHANNELS as readonly string[]).includes(value);
}

export function isRebookingStatus(value: unknown): value is RebookingStatus {
  return typeof value === 'string' && (REBOOKING_STATUSES as readonly string[]).includes(value);
}

export function visibleRepeatHouses(hideLindon?: boolean): RepeatHouseId[] {
  if (hideLindon === true) return ['river', 'ranch', 'together'];
  return ['river', 'ranch', 'together', 'lindon'];
}

export function monthLabel(month: number | null): string {
  if (month === null) return '';
  return MONTH_CHOICES.find((item) => item.value === month)?.label ?? '';
}

export function refusalMessage(reason: RepeatRefusal): string {
  switch (reason) {
    case 'hidden':
      return 'The Lindon House stays on the owner desk.';
    case 'house':
      return 'Choose River, Ranch, Lindon, or River and Ranch together.';
    case 'stay_type':
      return 'Choose a stay type.';
    case 'label':
      return 'Add the family or group name.';
    case 'month':
      return 'Choose a month from January through December, or leave it blank.';
    case 'date':
      return 'Use a real date on or before today, or leave it blank.';
    case 'guests':
      return 'Enter the group size, or leave it blank.';
    case 'channel':
      return 'Choose email, text, in-app, or other.';
    case 'missing':
      return 'That group is not on this desk.';
    case 'unsafe':
      return 'That re-invite needs a cleaner group name.';
    default: {
      const exhaustive: never = reason;
      return exhaustive;
    }
  }
}

export function emptyRoster(): RepeatRoster {
  return { version: CRM_VERSION, groups: [] };
}

export function resolveCrmToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isRealDay(todayIso.trim())) return todayIso.trim();
  return denverToday(now);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function tidyLine(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, (full: string) => full.trim())
    .replace(/([,.;:])\1+/g, (full: string) => full[0] ?? full)
    .replace(/^(?:[\s.,;:])+/, '')
    .replace(/(?:[\s,;:])+$/, '')
    .replace(/\.+$/, '.')
    .trim();
}

function clip(text: string, max: number): string {
  const clean = tidyLine(text);
  if (clean.length <= max) return clean;
  return tidyLine(clean.slice(0, max));
}

export function stripRepeatSecrets(text: string): string {
  let out = text;
  for (let pass = 0; pass < 4; pass += 1) {
    for (const source of SECRET_SOURCES) {
      out = out.replace(new RegExp(source, 'gi'), ' ');
    }
  }
  return tidyLine(out);
}

function cleanFreeText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return clip(stripRepeatSecrets(value), max);
}

function token(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function dateField(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function safeId(value: string | undefined): string {
  if (!value) return '';
  const id = value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)) return '';
  return id;
}

function stamp(at: string | undefined): string {
  if (at && ISO_STAMP.test(at)) return at;
  return new Date().toISOString();
}

function daysBetween(start: string, end: string): number | null {
  if (!isRealDay(start) || !isRealDay(end)) return null;
  const from = Date.parse(`${start}T00:00:00.000Z`);
  const to = Date.parse(`${end}T00:00:00.000Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  return Math.round((to - from) / 86_400_000);
}

function addCalendarMonths(iso: string, months: number): string | null {
  if (!isRealDay(iso) || !Number.isInteger(months)) return null;
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const index = year * 12 + (month - 1) + months;
  const nextYear = Math.floor(index / 12);
  const nextMonthIndex = index % 12;
  const nextMonth = nextMonthIndex + 1;
  const lastDay = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
  const nextDay = Math.min(day, lastDay);
  const result = `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`;
  return isRealDay(result) ? result : null;
}

function monthsUntilTarget(today: string, targetMonth: number): number | null {
  if (!isRealDay(today) || targetMonth < 1 || targetMonth > 12) return null;
  const current = Number(today.slice(5, 7));
  let ahead = targetMonth - current;
  if (ahead < 0) ahead += 12;
  return ahead;
}

function monthsSince(checkout: string, today: string): number | null {
  if (!isRealDay(checkout) || !isRealDay(today) || checkout > today) return null;
  let span =
    (Number(today.slice(0, 4)) - Number(checkout.slice(0, 4))) * 12 +
    (Number(today.slice(5, 7)) - Number(checkout.slice(5, 7)));
  if (Number(today.slice(8, 10)) < Number(checkout.slice(8, 10))) span -= 1;
  return span < 0 ? 0 : span;
}

function normalizeMonth(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 12) return null;
  return value;
}

function usableOnOrBefore(iso: string, today: string): string {
  if (!isRealDay(iso) || iso > today) return '';
  return iso;
}

function isWinback(checkout: string, today: string): boolean {
  const boundary = addCalendarMonths(checkout, WINBACK_AFTER_MONTHS);
  if (!boundary) return false;
  return today > boundary;
}

export function rebookingStatus(
  group: Pick<RepeatGroup, 'targetMonth' | 'lastCheckoutIso' | 'lastOutreachIso'>,
  todayIso?: string,
): RebookingStatus {
  const today = resolveCrmToday(todayIso);
  const outreach = dateField(group.lastOutreachIso);
  const age = usableOnOrBefore(outreach, today) ? daysBetween(outreach, today) : null;
  if (age !== null && age >= 0 && age <= OUTREACH_RECENT_DAYS) return 'recently_contacted';
  const checkout = usableOnOrBefore(dateField(group.lastCheckoutIso), today);
  if (checkout && isWinback(checkout, today)) return 'winback';
  const month = normalizeMonth(group.targetMonth);
  if (month === null || !checkout) return 'unscheduled';
  const ahead = monthsUntilTarget(today, month);
  if (ahead === null) return 'unscheduled';
  if (ahead <= REACH_OUT_MAX_AHEAD) return 'reach_out_now';
  if (ahead >= UPCOMING_MIN_AHEAD) return 'upcoming';
  return 'unscheduled';
}

function readMonth(value: unknown): { ok: true; month: number | null } | { ok: false } {
  if (value === null || value === undefined) return { ok: true, month: null };
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) return { ok: false };
    if (value < 1 || value > 12) return { ok: false };
    return { ok: true, month: value };
  }
  if (typeof value !== 'string') return { ok: false };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, month: null };
  if (!/^\d{1,2}$/.test(trimmed)) return { ok: false };
  const month = Number(trimmed);
  if (month < 1 || month > 12) return { ok: false };
  return { ok: true, month };
}

function readDate(value: unknown, today: string): { ok: true; date: string } | { ok: false } {
  if (value === null || value === undefined) return { ok: true, date: '' };
  if (typeof value !== 'string') return { ok: false };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, date: '' };
  if (!isRealDay(trimmed) || trimmed > today) return { ok: false };
  return { ok: true, date: trimmed };
}

function readGuests(value: unknown): { ok: true; guests: number | null } | { ok: false } {
  if (value === null || value === undefined || value === '') return { ok: true, guests: null };
  if (typeof value === 'number') {
    if (!Number.isInteger(value) || value < 1 || value > MAX_TYPICAL_GUESTS) return { ok: false };
    return { ok: true, guests: value };
  }
  if (typeof value !== 'string') return { ok: false };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, guests: null };
  if (!/^\d{1,2}$/.test(trimmed)) return { ok: false };
  const guests = Number(trimmed);
  if (guests < 1 || guests > MAX_TYPICAL_GUESTS) return { ok: false };
  return { ok: true, guests };
}

function readChannel(value: unknown): ContactChannel | null {
  if (value === undefined || value === null || value === '') return 'email';
  const next = token(value);
  if (isContactChannel(next)) return next;
  return null;
}

function mintId(groups: readonly { id: string }[], house: RepeatHouseId): string {
  const taken = new Set(groups.map((group) => group.id));
  let n = 1;
  let id = `repeat-${house}-${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `repeat-${house}-${n}`;
  }
  return id;
}

function sortStored(groups: readonly RepeatGroup[]): RepeatGroup[] {
  return [...groups].sort((a, b) => {
    const house = HOUSE_RANK[a.house] - HOUSE_RANK[b.house];
    if (house !== 0) return house;
    const label = a.groupLabel.localeCompare(b.groupLabel);
    if (label !== 0) return label;
    return a.id.localeCompare(b.id);
  });
}

function parseGroup(value: unknown): RepeatGroup | null {
  const record = asRecord(value);
  if (!record || !isRepeatHouse(token(record.house)) || !isStayType(token(record.stayType))) return null;
  const id = safeId(typeof record.id === 'string' ? record.id : undefined);
  if (!id) return null;
  const groupLabel = cleanFreeText(record.groupLabel, MAX_LABEL);
  if (!/[A-Za-z0-9]/.test(groupLabel)) return null;
  const month = readMonth(record.targetMonth);
  const channel = readChannel(record.contactChannel);
  const guests = readGuests(record.typicalGuests);
  const checkout = dateField(record.lastCheckoutIso);
  const outreach = dateField(record.lastOutreachIso);
  return {
    id,
    groupLabel,
    house: token(record.house) as RepeatHouseId,
    stayType: token(record.stayType) as StayType,
    targetMonth: month.ok ? month.month : null,
    lastCheckoutIso: isRealDay(checkout) ? checkout : '',
    lastOutreachIso: isRealDay(outreach) ? outreach : '',
    typicalGuests: guests.ok ? guests.guests : null,
    contactChannel: channel ?? 'other',
    notes: cleanFreeText(record.notes, MAX_NOTES),
    updatedAt: typeof record.updatedAt === 'string' && ISO_STAMP.test(record.updatedAt) ? record.updatedAt : '',
  };
}

export function sanitizeRoster(input: RepeatRoster | null | undefined): RepeatRoster {
  if (!input || !Array.isArray(input.groups)) return emptyRoster();
  const byId = new Map<string, RepeatGroup>();
  for (const row of input.groups) {
    const parsed = parseGroup(row);
    if (parsed) byId.set(parsed.id, parsed);
  }
  return { version: CRM_VERSION, groups: sortStored([...byId.values()]) };
}

export function projectRoster(roster: RepeatRoster, opts?: RepeatOptions): RepeatRoster {
  const clean = sanitizeRoster(roster);
  if (opts?.hideLindon !== true) return clean;
  return { version: CRM_VERSION, groups: clean.groups.filter((group) => group.house !== 'lindon') };
}

export function upsertGroup(roster: RepeatRoster, draft: RepeatDraft, opts?: RepeatOptions): RepeatWriteResult {
  const fail = (reason: RepeatRefusal): RepeatWriteResult => ({
    ok: false,
    reason,
    roster: projectRoster(roster, opts),
  });
  const today = resolveCrmToday(opts?.todayIso);
  const base = sanitizeRoster(roster);
  const houseToken = token(draft.house);
  if (!isRepeatHouse(houseToken)) return fail('house');
  const requestedId = safeId(typeof draft.id === 'string' ? draft.id : undefined);
  const existing = requestedId ? base.groups.find((group) => group.id === requestedId) : undefined;
  if (opts?.hideLindon === true && (houseToken === 'lindon' || existing?.house === 'lindon')) return fail('hidden');
  const stayToken = token(draft.stayType);
  if (!isStayType(stayToken)) return fail('stay_type');
  const month = readMonth(draft.targetMonth);
  if (!month.ok) return fail('month');
  const checkout = readDate(draft.lastCheckoutIso, today);
  if (!checkout.ok) return fail('date');
  const outreach = readDate(draft.lastOutreachIso, today);
  if (!outreach.ok) return fail('date');
  const guests = readGuests(draft.typicalGuests);
  if (!guests.ok) return fail('guests');
  const channel = readChannel(draft.contactChannel);
  if (!channel) return fail('channel');
  const groupLabel = cleanFreeText(draft.groupLabel, MAX_LABEL);
  if (!/[A-Za-z0-9]/.test(groupLabel)) return fail('label');
  const id = existing?.id ?? (requestedId || mintId(base.groups, houseToken));
  const group: RepeatGroup = {
    id,
    groupLabel,
    house: houseToken,
    stayType: stayToken,
    targetMonth: month.month,
    lastCheckoutIso: checkout.date,
    lastOutreachIso: outreach.date,
    typicalGuests: guests.guests,
    contactChannel: channel,
    notes: cleanFreeText(draft.notes, MAX_NOTES),
    updatedAt: stamp(opts?.at),
  };
  const next = sanitizeRoster({
    version: CRM_VERSION,
    groups: [...base.groups.filter((row) => row.id !== group.id), group],
  });
  const saved = next.groups.find((row) => row.id === group.id);
  if (!saved) return fail('label');
  return { ok: true, roster: projectRoster(next, opts), group: saved };
}

export function removeGroup(roster: RepeatRoster, id: string, opts?: RepeatOptions): RepeatRoster {
  const clean = sanitizeRoster(roster);
  const existing = clean.groups.find((group) => group.id === id);
  if (!existing || (opts?.hideLindon === true && existing.house === 'lindon')) return projectRoster(clean, opts);
  return projectRoster(
    { version: CRM_VERSION, groups: clean.groups.filter((group) => group.id !== id) },
    opts,
  );
}

export function markOutreachSent(roster: RepeatRoster, id: string, opts?: RepeatOptions): RepeatWriteResult {
  const fail = (reason: RepeatRefusal): RepeatWriteResult => ({
    ok: false,
    reason,
    roster: projectRoster(roster, opts),
  });
  const base = sanitizeRoster(roster);
  const key = safeId(id);
  const existing = key ? base.groups.find((group) => group.id === key) : undefined;
  if (!existing) return fail('missing');
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail('hidden');
  const today = resolveCrmToday(opts?.todayIso);
  const group: RepeatGroup = {
    ...existing,
    lastOutreachIso: today,
    notes: cleanFreeText(existing.notes, MAX_NOTES),
    groupLabel: cleanFreeText(existing.groupLabel, MAX_LABEL),
    updatedAt: stamp(opts?.at),
  };
  const next = sanitizeRoster({
    version: CRM_VERSION,
    groups: base.groups.map((row) => (row.id === group.id ? group : row)),
  });
  const saved = next.groups.find((row) => row.id === group.id);
  if (!saved) return fail('missing');
  return { ok: true, roster: projectRoster(next, opts), group: saved };
}

function toView(group: RepeatGroup, today: string, hideLindon: boolean): RepeatGroupView {
  const month = normalizeMonth(group.targetMonth);
  const outreach = usableOnOrBefore(group.lastOutreachIso, today);
  const checkout = usableOnOrBefore(group.lastCheckoutIso, today);
  const status = rebookingStatus(group, today);
  return {
    ...group,
    status,
    statusLabel: STATUS_LABEL[status],
    houseLabel: HOUSE_LABEL[group.house],
    stayTypeLabel: STAY_LABEL[group.stayType],
    channelLabel: CHANNEL_LABEL[group.contactChannel],
    monthLabel: monthLabel(month),
    monthsAhead: month === null ? null : monthsUntilTarget(today, month),
    daysSinceOutreach: outreach ? daysBetween(outreach, today) : null,
    monthsSinceCheckout: checkout ? monthsSince(checkout, today) : null,
    galleryUrls: repeatGalleryUrls(group.house, { hideLindon }),
  };
}

function compareViews(a: RepeatGroupView, b: RepeatGroupView): number {
  const status = STATUS_RANK[a.status] - STATUS_RANK[b.status];
  if (status !== 0) return status;
  const house = HOUSE_RANK[a.house] - HOUSE_RANK[b.house];
  if (house !== 0) return house;
  const label = a.groupLabel.localeCompare(b.groupLabel);
  if (label !== 0) return label;
  return a.id.localeCompare(b.id);
}

export function listGroups(roster: RepeatRoster, query: RepeatQuery = {}): RepeatGroupView[] {
  const today = resolveCrmToday(query.todayIso);
  const hideLindon = query.hideLindon === true;
  if (query.house && query.house !== 'all' && !isRepeatHouse(query.house)) return [];
  if (query.stayType && query.stayType !== 'all' && !isStayType(query.stayType)) return [];
  if (query.status && query.status !== 'all' && !isRebookingStatus(query.status)) return [];
  if (hideLindon && query.house === 'lindon') return [];
  const houseFilter = query.house && query.house !== 'all' ? query.house : 'all';
  const stayFilter = query.stayType && query.stayType !== 'all' ? query.stayType : 'all';
  const statusFilter = query.status && query.status !== 'all' ? query.status : 'all';
  const views = projectRoster(roster, { hideLindon })
    .groups.filter((group) => {
      if (houseFilter !== 'all' && group.house !== houseFilter) return false;
      if (stayFilter !== 'all' && group.stayType !== stayFilter) return false;
      return true;
    })
    .map((group) => toView(group, today, hideLindon));
  const filtered = statusFilter === 'all' ? views : views.filter((view) => view.status === statusFilter);
  return filtered.sort(compareViews);
}

export function rebookingSummary(roster: RepeatRoster, query: RepeatQuery = {}): RebookingSummary {
  const summary: RebookingSummary = {
    asOf: resolveCrmToday(query.todayIso),
    total: 0,
    reach_out_now: 0,
    upcoming: 0,
    recently_contacted: 0,
    winback: 0,
    unscheduled: 0,
  };
  const rows = listGroups(roster, { ...query, status: 'all' });
  summary.total = rows.length;
  for (const row of rows) summary[row.status] += 1;
  return summary;
}

function galleryUrl(house: SingleHouseId): string {
  const canonical = `https://wilhite-portfolio.pages.dev/properties/${house}/`;
  const published = propertyShareUrl(house);
  if (published === canonical) return published;
  return canonical;
}

export function repeatGalleryUrls(house: RepeatHouseId, opts?: { hideLindon?: boolean }): string[] {
  if (!isRepeatHouse(house)) return [];
  if (opts?.hideLindon === true && house === 'lindon') return [];
  if (house === 'together') return [galleryUrl('river'), galleryUrl('ranch')];
  return [galleryUrl(house)];
}

const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\(\d{3}\)\s*\d{3}[-.\s]?\d{4}|\b801\b/;
const LEDGER = new RegExp(String.raw`\b(?:50\s*/\s*50|partner\s+contribution)\b`, 'i');
const BOOKING = /\bbook\s+now\b|\binstantly\s+book\b|\bpay\s+now\b/i;
const SECRET = /\bdoor\s*codes?\b|\bwi-?fi\b|\bpasswords?\b/i;

export function reinviteSafetyIssues(text: string): string[] {
  const issues: string[] = [];
  if (text.includes('$') || text.includes('%')) issues.push('price');
  if (text.includes('@')) issues.push('email');
  if (PHONE.test(text)) issues.push('phone');
  if (SECRET.test(text)) issues.push('secret');
  if (BOOKING.test(text)) issues.push('booking-claim');
  if (/utahmountainluxury\.com\/properties/i.test(text)) issues.push('bad-host');
  if (/\/properties\/river-house\//i.test(text)) issues.push('bad-path');
  if (LEDGER.test(text)) issues.push('ledger');
  if (/\b\d{13,19}\b/.test(text)) issues.push('card');
  return issues;
}

function safeSentence(text: string): string {
  const line = tidyLine(text);
  if (!line || reinviteSafetyIssues(line).length > 0) return '';
  return line;
}

function guestHouseName(house: RepeatHouseId): string {
  if (house === 'together') return `${guestHouseName('river')} and ${guestHouseName('ranch')}`;
  return houseDisplayName(house) ?? FALLBACK_NAME[house];
}

function sundanceLine(house: SingleHouseId): string {
  const profile = houseProfile(house);
  const fromSetting = profile.setting
    .split(/(?<=\.)\s+/)
    .map((sentence) => sentence.trim())
    .find((sentence) => /Sundance/.test(sentence));
  if (fromSetting && safeSentence(fromSetting)) return safeSentence(fromSetting);
  const amenity = profile.amenityGroups.flatMap((group) => group.items).find((item) => /Sundance/.test(item));
  return amenity ? safeSentence(amenity) : '';
}

function portrait(house: RepeatHouseId, stay: StayType): string {
  const parts: string[] = [];
  if (house === 'together') {
    parts.push(togetherLine() ?? '', houseProfile('river').tagline, houseProfile('ranch').tagline);
    if (stay === 'ski_week') parts.push(sundanceLine('river'), sundanceLine('ranch'));
  } else {
    parts.push(houseProfile(house).tagline, sleepsLine(house) ?? '');
    if (stay === 'ski_week') parts.push(sundanceLine(house));
  }
  const kept: string[] = [];
  for (const part of parts) {
    const line = safeSentence(part);
    if (line && !kept.includes(line)) kept.push(line);
  }
  return kept.join(' ');
}

function staySentence(stay: StayType): string {
  switch (stay) {
    case 'reunion':
      return 'Another reunion is worth putting on the calendar early.';
    case 'ski_week':
      return 'Another ski week is worth putting on the calendar early.';
    case 'wedding_family':
      return 'If the family is gathering for a wedding, the nights can be requested.';
    case 'corporate_retreat':
      return 'If the team wants another retreat, the nights can be requested.';
    case 'fishing_trip':
      return 'If you want another fishing trip, the nights can be requested.';
    case 'other':
      return 'If you want to come back, the nights can be requested.';
    default: {
      const exhaustive: never = stay;
      return exhaustive;
    }
  }
}

function subjectFor(stay: StayType, houseName: string): string {
  switch (stay) {
    case 'reunion':
      return `Another reunion at ${houseName}`;
    case 'ski_week':
      return `Another ski week at ${houseName}`;
    case 'wedding_family':
      return `Wedding family lodging at ${houseName}`;
    case 'corporate_retreat':
      return `Another retreat at ${houseName}`;
    case 'fishing_trip':
      return `Another fishing trip at ${houseName}`;
    case 'other':
      return `Coming back to ${houseName}`;
    default: {
      const exhaustive: never = stay;
      return exhaustive;
    }
  }
}

function planSentence(group: RepeatGroup, houseName: string): string {
  const month = monthLabel(normalizeMonth(group.targetMonth));
  const checkout = isRealDay(group.lastCheckoutIso) ? group.lastCheckoutIso : '';
  const bits: string[] = [];
  if (month) bits.push(`${month} is the month on the note for a return to ${houseName}.`);
  if (checkout) bits.push(`The last checkout on the note is ${checkout}.`);
  if (bits.length === 0) bits.push(`When you want to look at dates at ${houseName}, the gallery is below.`);
  return bits.join(' ');
}

function safeGreetingName(label: string): string {
  const clean = cleanFreeText(label, MAX_LABEL);
  if (!/[A-Za-z0-9]/.test(clean)) return '';
  if (/^[=+\-@]/.test(clean)) return '';
  if (/https?:|www\./i.test(clean)) return '';
  if (reinviteSafetyIssues(clean).length > 0) return '';
  return clean;
}

function joinParagraphs(parts: readonly string[]): string {
  return parts
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .join('\n\n');
}

function assemble(group: RepeatGroup, greeting: string, urls: readonly string[], today: string): ReinviteDraft {
  const houseName = guestHouseName(group.house);
  const status = rebookingStatus(group, today);
  const hello = greeting ? `Hello, ${greeting}.` : 'Hello.';
  const gallery = urls.length > 1 ? `Galleries:\n${urls.join('\n')}` : `Gallery:\n${urls[0] ?? ''}`;
  const body = joinParagraphs([
    hello,
    planSentence(group, houseName),
    staySentence(group.stayType),
    portrait(group.house, group.stayType),
    gallery,
    DIRECT_CLOSE,
    'Utah Mountain Luxury',
  ]);
  return {
    id: group.id,
    groupLabel: group.groupLabel,
    house: group.house,
    stayType: group.stayType,
    subject: subjectFor(group.stayType, houseName),
    body,
    galleryUrls: urls,
    contactChannel: group.contactChannel,
    status,
    statusLabel: STATUS_LABEL[status],
  };
}

export function composeReinvite(group: RepeatGroup, opts?: RepeatOptions): ReinviteDraft | null {
  if (!isRepeatHouse(group.house) || !isStayType(group.stayType)) return null;
  if (opts?.hideLindon === true && group.house === 'lindon') return null;
  const urls = repeatGalleryUrls(group.house, opts);
  if (urls.length === 0) return null;
  const today = resolveCrmToday(opts?.todayIso);
  const first = assemble(group, safeGreetingName(group.groupLabel), urls, today);
  if (reinviteSafetyIssues(`${first.subject}\n${first.body}`).length === 0) return first;
  const second = assemble(group, '', urls, today);
  if (reinviteSafetyIssues(`${second.subject}\n${second.body}`).length === 0) return second;
  return null;
}

export function formatReinvite(draft: ReinviteDraft): string {
  return [`Subject: ${draft.subject}`, '', draft.body].join('\n');
}

function csvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function subjectOrBlank(group: RepeatGroup, opts: RepeatQuery | undefined, today: string): string {
  return composeReinvite(group, { hideLindon: opts?.hideLindon, todayIso: today })?.subject ?? '';
}

export function rosterToCsv(roster: RepeatRoster, query: RepeatQuery = {}): string {
  const today = resolveCrmToday(query.todayIso);
  const lines = [CSV_HEADER.join(',')];
  for (const view of listGroups(roster, { ...query, status: 'all', house: query.house, stayType: query.stayType })) {
    if (query.status && query.status !== 'all' && view.status !== query.status) continue;
    lines.push(
      [
        view.groupLabel,
        view.house,
        view.houseLabel,
        view.stayType,
        view.stayTypeLabel,
        view.targetMonth === null ? '' : String(view.targetMonth),
        view.lastCheckoutIso,
        view.lastOutreachIso,
        view.typicalGuests === null ? '' : String(view.typicalGuests),
        view.contactChannel,
        view.status,
        view.monthsAhead === null ? '' : String(view.monthsAhead),
        view.daysSinceOutreach === null ? '' : String(view.daysSinceOutreach),
        view.monthsSinceCheckout === null ? '' : String(view.monthsSinceCheckout),
        view.galleryUrls.join(' '),
        subjectOrBlank(view, query, today),
        view.notes,
        view.updatedAt,
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return lines.join('\n');
}

export function rosterToJson(roster: RepeatRoster, query: RepeatQuery = {}): string {
  const today = resolveCrmToday(query.todayIso);
  const scope: RepeatQuery = { ...query, status: query.status ?? 'all' };
  const groups = listGroups(roster, scope).map((view) => ({
    id: view.id,
    groupLabel: view.groupLabel,
    house: view.house,
    houseLabel: view.houseLabel,
    stayType: view.stayType,
    stayTypeLabel: view.stayTypeLabel,
    targetMonth: view.targetMonth,
    monthLabel: view.monthLabel,
    lastCheckoutIso: view.lastCheckoutIso,
    lastOutreachIso: view.lastOutreachIso,
    typicalGuests: view.typicalGuests,
    contactChannel: view.contactChannel,
    channelLabel: view.channelLabel,
    notes: view.notes,
    status: view.status,
    statusLabel: view.statusLabel,
    monthsAhead: view.monthsAhead,
    daysSinceOutreach: view.daysSinceOutreach,
    monthsSinceCheckout: view.monthsSinceCheckout,
    galleryUrls: view.galleryUrls,
    reinviteSubject: subjectOrBlank(view, scope, today),
    updatedAt: view.updatedAt,
  }));
  return JSON.stringify(
    {
      version: CRM_VERSION,
      asOf: today,
      summary: rebookingSummary(roster, { ...query, status: 'all' }),
      groups,
    },
    null,
    2,
  );
}

function parseStored(raw: string | null): RepeatRoster | null {
  if (!raw) return null;
  try {
    const parsed = asRecord(JSON.parse(raw));
    if (!parsed || !Array.isArray(parsed.groups)) return null;
    return sanitizeRoster({ version: CRM_VERSION, groups: parsed.groups as RepeatGroup[] });
  } catch {
    return null;
  }
}

export function loadRoster(store: RepeatStore, opts?: RepeatOptions): RepeatRoster {
  try {
    return projectRoster(parseStored(store.getItem(CRM_STORAGE_KEY)) ?? emptyRoster(), opts);
  } catch {
    return emptyRoster();
  }
}

function readRawLindon(store: RepeatStore): unknown[] {
  try {
    const raw = store.getItem(CRM_STORAGE_KEY);
    if (!raw) return [];
    const parsed = asRecord(JSON.parse(raw));
    if (!parsed || !Array.isArray(parsed.groups)) return [];
    return parsed.groups.filter((row) => asRecord(row)?.house === 'lindon');
  } catch {
    return [];
  }
}

function detachIds(visible: readonly RepeatGroup[], hidden: readonly unknown[]): RepeatGroup[] {
  const taken = new Set<string>();
  for (const row of hidden) {
    const id = asRecord(row)?.id;
    if (typeof id === 'string' && id) taken.add(id);
  }
  return visible.map((group) => {
    if (!taken.has(group.id)) {
      taken.add(group.id);
      return group;
    }
    const id = mintId(
      [...taken].map((takenId) => ({ id: takenId })),
      group.house,
    );
    taken.add(id);
    return { ...group, id };
  });
}

export function saveRoster(store: RepeatStore, roster: RepeatRoster, opts?: RepeatOptions): void {
  try {
    const clean = sanitizeRoster(roster);
    if (opts?.hideLindon === true) {
      const hidden = readRawLindon(store);
      const visible = detachIds(
        clean.groups.filter((group) => group.house !== 'lindon'),
        hidden,
      );
      store.setItem(CRM_STORAGE_KEY, JSON.stringify({ version: CRM_VERSION, groups: [...visible, ...hidden] }));
      return;
    }
    store.setItem(CRM_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}
