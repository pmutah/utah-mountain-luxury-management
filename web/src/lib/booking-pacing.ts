/**
 * Owner booking pace: length of stay, lead time, weekday turns, and channel mix.
 *
 * Read-only. Confirmed stays are the same rows year-over-year pace keeps.
 * Cancelled, declined, blocked, and open requests stay out. Night counts use
 * the same check-in-inclusive, check-out-exclusive calendar as that module.
 *
 * A lead time exists only when the stay already carries a booking or created
 * stamp that parses to a UTC calendar day on or before check-in. Otherwise the
 * stay is Unrecorded. This module does not invent a date, a stay, or revenue.
 *
 * `hideLindon` drops Lindon from houses, counts, shares, the brief, and the CSV.
 */
import type { Reservation } from './api';
import { isRealDay, weekdayIndex } from './market/dates';
import { houseRollingUpCombos } from './stay-properties';
import { allocateLargestRemainder, isConfirmedYoyStay, listStayNights } from './yoy-pace';

export const PACE_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type PaceHouseId = (typeof PACE_HOUSES)[number];
export type PaceHouseFilter = 'all' | PaceHouseId;
export type PaceYearFilter = 'all' | number;

export const PACE_HOUSE_LABEL: Record<PaceHouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const PACE_HOUSE_PILL: Record<PaceHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const LOS_BUCKETS = ['short_1_2', 'weekend_3_4', 'week_5_7', 'extended_8_plus'] as const;
export type LosBucketId = (typeof LOS_BUCKETS)[number];

export const LEAD_BUCKETS = ['last_minute_0_14', 'near_15_30', 'mid_31_90', 'advance_91_plus', 'unrecorded'] as const;
export type LeadBucketId = (typeof LEAD_BUCKETS)[number];

export const PACE_CHANNELS = ['direct', 'airbnb', 'vrbo', 'other'] as const;
export type PaceChannel = (typeof PACE_CHANNELS)[number];

export const PACE_WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type PaceWeekdayId = (typeof PACE_WEEKDAYS)[number];

/** First match wins. A later created stamp is not a backup for a real booking day. */
export const BOOKING_STAMP_KEYS = ['bookedAt', 'bookedOn', 'bookingDate', 'reservedAt', 'createdAt', 'created'] as const;

export const PACING_EMPTY = 'No confirmed stays match this view.';

export const PACING_CSV_HEADER = ['section', 'key', 'label', 'stays', 'nights', 'share_bps', 'arrivals', 'departures'] as const;

const LOS_META: Record<LosBucketId, { label: string; shortLabel: string }> = {
  short_1_2: { label: '1-2 nights', shortLabel: '1-2' },
  weekend_3_4: { label: '3-4 nights', shortLabel: '3-4' },
  week_5_7: { label: '5-7 nights', shortLabel: '5-7' },
  extended_8_plus: { label: '8+ nights', shortLabel: '8+' },
};

const LEAD_META: Record<LeadBucketId, { label: string; shortLabel: string }> = {
  last_minute_0_14: { label: '0-14 days', shortLabel: '0-14' },
  near_15_30: { label: '15-30 days', shortLabel: '15-30' },
  mid_31_90: { label: '31-90 days', shortLabel: '31-90' },
  advance_91_plus: { label: '91+ days', shortLabel: '91+' },
  unrecorded: { label: 'Unrecorded', shortLabel: 'No date' },
};

const CHANNEL_META: Record<PaceChannel, { label: string; shortLabel: string }> = {
  direct: { label: 'Direct', shortLabel: 'Direct' },
  airbnb: { label: 'Airbnb', shortLabel: 'Airbnb' },
  vrbo: { label: 'VRBO', shortLabel: 'VRBO' },
  other: { label: 'Other', shortLabel: 'Other' },
};

const WEEKDAY_META: Record<PaceWeekdayId, { label: string; shortLabel: string }> = {
  mon: { label: 'Monday', shortLabel: 'Mon' },
  tue: { label: 'Tuesday', shortLabel: 'Tue' },
  wed: { label: 'Wednesday', shortLabel: 'Wed' },
  thu: { label: 'Thursday', shortLabel: 'Thu' },
  fri: { label: 'Friday', shortLabel: 'Fri' },
  sat: { label: 'Saturday', shortLabel: 'Sat' },
  sun: { label: 'Sunday', shortLabel: 'Sun' },
};

const WEEKDAY_FROM_UTC = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

const LEAD_NOTE =
  'Lead time is the UTC calendar days from a recorded booking date to check-in. A missing or unusable date stays Unrecorded.';
const CHANNEL_NOTE = 'Blank and unrecognized sources stay in Other.';
const FOOTER = 'Counts are stays and nights. This desk does not state revenue.';
const EMPTY_SHARES =
  'Length of stay, lead time, weekday, and channel shares are not stated because there are no confirmed stays.';

const PRIVATE_TEXT = /door\s*codes?|wi-?fi|passwords?|\b\d{3}[-.\s)]\d{3}[-.\s]\d{4}\b|@/i;

const STAMP =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:\d{2})$/;

export type PaceCountRow = {
  id: string;
  label: string;
  shortLabel: string;
  stays: number;
  nights: number;
  /** Share of confirmed stays, in basis points. 10000 is 100.00%. Null when no stays are in view. */
  shareBps: number | null;
};

export type PaceWeekdayRow = {
  id: PaceWeekdayId;
  label: string;
  shortLabel: string;
  arrivals: number;
  departures: number;
};

export type BookingPacingReport = {
  hideLindon: boolean;
  year: PaceYearFilter;
  house: PaceHouseFilter;
  houses: readonly PaceHouseId[];
  /** Arrival years present after the house filter and before the year filter. */
  years: readonly number[];
  empty: boolean;
  stays: number;
  nights: number;
  meanNights: number | null;
  medianNights: number | null;
  directShareBps: number | null;
  los: readonly PaceCountRow[];
  lead: readonly PaceCountRow[];
  weekdays: readonly PaceWeekdayRow[];
  channels: readonly PaceCountRow[];
  peakArrivalLine: string | null;
  peakDepartureLine: string | null;
  brief: string;
  csv: string;
};

export type BookingPacingInput = {
  reservations?: readonly Reservation[];
  hideLindon?: boolean;
  year?: PaceYearFilter;
  house?: PaceHouseFilter;
};

type CountedStay = {
  house: PaceHouseId;
  year: number;
  nights: number;
  los: LosBucketId;
  lead: LeadBucketId;
  channel: PaceChannel;
  arrival: PaceWeekdayId;
  departure: PaceWeekdayId;
};

export function visiblePacingHouses(hideLindon = false): PaceHouseId[] {
  if (!hideLindon) return [...PACE_HOUSES];
  return PACE_HOUSES.filter((house) => house !== 'lindon');
}

/** Blank status is confirmed. The excluded set matches year-over-year pace. */
export function isConfirmedPacingStay(status: string | undefined | null): boolean {
  return isConfirmedYoyStay(status);
}

export function losBucketId(nights: number): LosBucketId | null {
  if (!Number.isSafeInteger(nights) || nights < 1) return null;
  if (nights <= 2) return 'short_1_2';
  if (nights <= 4) return 'weekend_3_4';
  if (nights <= 7) return 'week_5_7';
  return 'extended_8_plus';
}

export function leadBucketId(days: number | null): LeadBucketId {
  if (days == null || !Number.isSafeInteger(days) || days < 0) return 'unrecorded';
  if (days <= 14) return 'last_minute_0_14';
  if (days <= 30) return 'near_15_30';
  if (days <= 90) return 'mid_31_90';
  return 'advance_91_plus';
}

/**
 * UTC weekday for a `YYYY-MM-DD` stay date. Monday is `mon`.
 * A pattern that is not a real calendar day returns null.
 */
export function paceWeekdayId(iso: string): PaceWeekdayId | null {
  if (!isRealDay(iso)) return null;
  const index = weekdayIndex(iso);
  return WEEKDAY_FROM_UTC[index] ?? null;
}

/**
 * Booking channel from the stay source.
 * Airbnb and VRBO (including HomeAway) are named. Direct is only an explicit direct,
 * website, owner, or UML source. Blank and everything else stay Other.
 */
export function normalizePacingChannel(source: string | undefined | null): PaceChannel {
  if (typeof source !== 'string') return 'other';
  const label = source.trim();
  if (!label) return 'other';
  if (/\bairbnb\b/i.test(label)) return 'airbnb';
  if (/\b(?:vrbo|homeaway|home\s*away)\b/i.test(label)) return 'vrbo';
  if (/\bdirect\b/i.test(label)) return 'direct';
  if (/^(?:website|owner|uml)$/i.test(label)) return 'direct';
  return 'other';
}

/**
 * UTC calendar day for a booking stamp.
 * `YYYY-MM-DD` is that day. A timestamp must carry `Z` or a numeric offset.
 * Zoneless clock times are rejected so the desk does not depend on the machine zone.
 */
export function utcCalendarDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text) return null;
  if (isRealDay(text)) return text;
  const match = STAMP.exec(text);
  if (!match) return null;
  if (!isRealDay(text.slice(0, 10))) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? '0');
  if (hour > 23 || minute > 59 || second > 59) return null;
  const fraction = match[7] ?? '';
  const ms = fraction === '' ? 0 : Number(fraction.padEnd(3, '0').slice(0, 3));
  if (!Number.isInteger(ms) || ms < 0 || ms > 999) return null;
  let utc = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  const zone = match[8] ?? 'Z';
  if (zone !== 'Z') {
    const sign = zone.startsWith('+') ? 1 : -1;
    const zoneHour = Number(zone.slice(1, 3));
    const zoneMinute = Number(zone.slice(4, 6));
    if (zoneHour > 23 || zoneMinute > 59) return null;
    utc -= sign * (zoneHour * 60 + zoneMinute) * 60_000;
  }
  if (!Number.isFinite(utc)) return null;
  const stamped = new Date(utc);
  if (Number.isNaN(stamped.getTime())) return null;
  const iso = stamped.toISOString().slice(0, 10);
  return isRealDay(iso) ? iso : null;
}

/** Signed UTC calendar days from `fromDay` to `toDay`. Null when either day is not real. */
export function utcDaySpan(fromDay: string, toDay: string): number | null {
  if (!isRealDay(fromDay) || !isRealDay(toDay)) return null;
  const from = Date.parse(`${fromDay}T00:00:00.000Z`);
  const to = Date.parse(`${toDay}T00:00:00.000Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  const diff = Math.round((to - from) / 86_400_000);
  return Number.isSafeInteger(diff) ? diff : null;
}

/** First valid booking or created day on the stay, in `BOOKING_STAMP_KEYS` order. */
export function bookingDayFromStay(stay: Reservation): string | null {
  const record = stay as unknown as Record<string, unknown>;
  for (const key of BOOKING_STAMP_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) continue;
    const day = utcCalendarDay(record[key]);
    if (day) return day;
  }
  return null;
}

/**
 * Whole UTC days from the recorded booking day to check-in.
 * Null when the stamp is missing, unparsable, or later than check-in.
 */
export function leadDaysForStay(stay: Reservation): number | null {
  const booked = bookingDayFromStay(stay);
  if (!booked || typeof stay.checkIn !== 'string') return null;
  const span = utcDaySpan(booked, stay.checkIn);
  if (span == null || span < 0) return null;
  return span;
}

export function formatPaceNights(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return 'n/a';
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  if (Object.is(rounded, -0)) return '0';
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

/** 10000 basis points is 100.00%. Null stays `n/a`. */
export function formatPaceShare(bps: number | null): string {
  if (bps == null || !Number.isFinite(bps)) return 'n/a';
  const sign = bps < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(bps));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${whole}.${frac}%`;
}

export function pacingTextIsClean(text: string): boolean {
  return !PRIVATE_TEXT.test(text);
}

/** Quote formula prefixes and cells that contain commas, quotes, or line breaks. */
export function escapePacingCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function pacingCsvLine(cells: readonly (string | number | null | undefined)[]): string {
  if (cells.length !== PACING_CSV_HEADER.length) {
    throw new Error('Booking pacing CSV row does not match the header.');
  }
  return cells
    .map((cell) => {
      if (typeof cell === 'number') return Number.isFinite(cell) ? String(cell) : '';
      if (cell == null) return '';
      return escapePacingCsvCell(cell);
    })
    .join(',');
}

export function analyzeBookingPacing(input: BookingPacingInput = {}): BookingPacingReport {
  const hideLindon = input.hideLindon === true;
  const scope = resolveHouse(hideLindon, input.house);
  const year = normalizeYear(input.year);
  const reservations = Array.isArray(input.reservations) ? input.reservations : [];
  const collected = collectStays(reservations, hideLindon);
  const houseRows = collected.filter((row) => scope.houses.includes(row.house));
  const years = [...new Set(houseRows.map((row) => row.year))].sort((left, right) => left - right);
  const viewRows = rowsForYear(houseRows, year);
  const stays = viewRows.length;
  const nights = viewRows.reduce((sum, row) => sum + row.nights, 0);
  const los = tally(LOS_BUCKETS, LOS_META, viewRows, (row) => row.los);
  const lead = tally(LEAD_BUCKETS, LEAD_META, viewRows, (row) => row.lead);
  const channels = tally(PACE_CHANNELS, CHANNEL_META, viewRows, (row) => row.channel);
  const weekdays = tallyWeekdays(viewRows);
  const direct = channels.find((row) => row.id === 'direct');
  const directShareBps = stays === 0 ? null : (direct?.shareBps ?? null);
  const peakArrivalLine = peakLine(weekdays, 'arrivals', 'check-in');
  const peakDepartureLine = peakLine(weekdays, 'departures', 'checkout');
  const body: Omit<BookingPacingReport, 'brief' | 'csv'> = {
    hideLindon,
    year,
    house: scope.house,
    houses: scope.houses,
    years,
    empty: stays === 0,
    stays,
    nights,
    meanNights: stays === 0 ? null : nights / stays,
    medianNights: median(viewRows.map((row) => row.nights)),
    directShareBps,
    los,
    lead,
    weekdays,
    channels,
    peakArrivalLine,
    peakDepartureLine,
  };
  return {
    ...body,
    brief: sealBrief(formatBrief(body)),
    csv: sealCsv(formatCsv(body)),
  };
}

function resolveHouse(hideLindon: boolean, house: PaceHouseFilter | undefined): { house: PaceHouseFilter; houses: PaceHouseId[] } {
  const visible = visiblePacingHouses(hideLindon);
  if (house == null || house === 'all' || !visible.some((id) => id === house)) {
    return { house: 'all', houses: visible };
  }
  return { house, houses: [house] };
}

function normalizeYear(year: PaceYearFilter | undefined): PaceYearFilter {
  if (year == null || year === 'all') return 'all';
  if (typeof year === 'number' && Number.isInteger(year)) return year;
  return Number.NaN;
}

function rowsForYear(rows: readonly CountedStay[], year: PaceYearFilter): CountedStay[] {
  if (year === 'all') return [...rows];
  if (typeof year !== 'number' || !Number.isInteger(year)) return [];
  return rows.filter((row) => row.year === year);
}

function asHouse(value: unknown): PaceHouseId | null {
  if (typeof value !== 'string') return null;
  const id = houseRollingUpCombos(value.trim().toLowerCase());
  if (id === 'river' || id === 'ranch' || id === 'lindon') return id;
  return null;
}

function isStayRecord(value: unknown): value is Reservation {
  return typeof value === 'object' && value !== null;
}

function collectStays(reservations: readonly Reservation[], hideLindon: boolean): CountedStay[] {
  const visible = new Set(visiblePacingHouses(hideLindon));
  const rows: CountedStay[] = [];
  for (const candidate of reservations) {
    if (!isStayRecord(candidate)) continue;
    if (!isConfirmedPacingStay(candidate.status)) continue;
    const house = asHouse(candidate.propertyId);
    if (!house || !visible.has(house)) continue;
    const nights = listStayNights(candidate.checkIn, candidate.checkOut);
    if (!nights) continue;
    const los = losBucketId(nights.length);
    const arrival = paceWeekdayId(candidate.checkIn);
    const departure = paceWeekdayId(candidate.checkOut);
    if (!los || !arrival || !departure) continue;
    rows.push({
      house,
      year: Number(candidate.checkIn.slice(0, 4)),
      nights: nights.length,
      los,
      lead: leadBucketId(leadDaysForStay(candidate)),
      channel: normalizePacingChannel(candidate.source),
      arrival,
      departure,
    });
  }
  return rows;
}

function tally<Id extends string>(
  ids: readonly Id[],
  meta: Record<Id, { label: string; shortLabel: string }>,
  rows: readonly CountedStay[],
  bucket: (row: CountedStay) => Id,
): PaceCountRow[] {
  const stays = new Map<Id, number>(ids.map((id) => [id, 0]));
  const nights = new Map<Id, number>(ids.map((id) => [id, 0]));
  for (const row of rows) {
    const id = bucket(row);
    stays.set(id, (stays.get(id) ?? 0) + 1);
    nights.set(id, (nights.get(id) ?? 0) + row.nights);
  }
  const draft = ids.map((id) => {
    const copy = meta[id];
    return {
      id,
      label: copy.label,
      shortLabel: copy.shortLabel,
      stays: stays.get(id) ?? 0,
      nights: nights.get(id) ?? 0,
    };
  });
  const shares = shareBps(draft.map((row) => row.stays));
  return draft.map((row, index) => ({ ...row, shareBps: shares ? (shares[index] ?? null) : null }));
}

function shareBps(weights: readonly number[]): number[] | null {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total === 0) return null;
  return allocateLargestRemainder(10000, weights);
}

function tallyWeekdays(rows: readonly CountedStay[]): PaceWeekdayRow[] {
  const arrivals = new Map<PaceWeekdayId, number>(PACE_WEEKDAYS.map((id) => [id, 0]));
  const departures = new Map<PaceWeekdayId, number>(PACE_WEEKDAYS.map((id) => [id, 0]));
  for (const row of rows) {
    arrivals.set(row.arrival, (arrivals.get(row.arrival) ?? 0) + 1);
    departures.set(row.departure, (departures.get(row.departure) ?? 0) + 1);
  }
  return PACE_WEEKDAYS.map((id) => ({
    id,
    label: WEEKDAY_META[id].label,
    shortLabel: WEEKDAY_META[id].shortLabel,
    arrivals: arrivals.get(id) ?? 0,
    departures: departures.get(id) ?? 0,
  }));
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? null;
  const left = sorted[mid - 1];
  const right = sorted[mid];
  if (left == null || right == null) return null;
  return (left + right) / 2;
}

function peakLine(rows: readonly PaceWeekdayRow[], field: 'arrivals' | 'departures', noun: 'check-in' | 'checkout'): string | null {
  let max = 0;
  for (const row of rows) max = Math.max(max, row[field]);
  if (max === 0) return null;
  const names = rows.filter((row) => row[field] === max).map((row) => row.label);
  return `Busiest ${noun}: ${joinNames(names)} (${max}).`;
}

function peakIds(rows: readonly PaceWeekdayRow[], field: 'arrivals' | 'departures'): string {
  let max = 0;
  for (const row of rows) max = Math.max(max, row[field]);
  if (max === 0) return '';
  return rows
    .filter((row) => row[field] === max)
    .map((row) => row.id)
    .join('|');
}

function joinNames(names: readonly string[]): string {
  if (names.length === 0) return 'No houses in view';
  if (names.length === 1) return names[0] ?? 'No houses in view';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

function countWord(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function yearLabel(year: PaceYearFilter): string {
  if (year === 'all') return 'all';
  if (typeof year === 'number' && Number.isInteger(year)) return String(year);
  return 'n/a';
}

function countSection(title: string, rows: readonly PaceCountRow[]): string[] {
  return [
    title,
    ...rows.map(
      (row) =>
        `${row.label}: ${countWord(row.stays, 'stay', 'stays')}, ${countWord(row.nights, 'night', 'nights')}, ${formatPaceShare(row.shareBps)}`,
    ),
  ];
}

function formatBrief(report: Omit<BookingPacingReport, 'brief' | 'csv'>): string {
  const lines = [
    'Booking pacing brief',
    `Houses: ${joinNames(report.houses.map((house) => PACE_HOUSE_LABEL[house]))}`,
    `Arrival year: ${yearLabel(report.year)}`,
    `House filter: ${report.house}`,
  ];
  if (report.empty) {
    lines.push(
      PACING_EMPTY,
      `Mean length of stay: ${formatPaceNights(null)}`,
      `Median length of stay: ${formatPaceNights(null)}`,
      `Direct share: ${formatPaceShare(null)}`,
      EMPTY_SHARES,
      LEAD_NOTE,
      FOOTER,
    );
    return `${lines.join('\n')}\n`;
  }
  lines.push(
    `Confirmed stays: ${report.stays}`,
    `Booked nights: ${report.nights}`,
    `Mean length of stay: ${formatPaceNights(report.meanNights)} nights`,
    `Median length of stay: ${formatPaceNights(report.medianNights)} nights`,
    `Direct share: ${formatPaceShare(report.directShareBps)}`,
    '',
    ...countSection('Length of stay', report.los),
    '',
    ...countSection('Lead time', report.lead),
    LEAD_NOTE,
    '',
    'Weekday pattern',
  );
  for (const row of report.weekdays) {
    lines.push(
      `${row.label}: ${countWord(row.arrivals, 'arrival', 'arrivals')}, ${countWord(row.departures, 'departure', 'departures')}`,
    );
  }
  if (report.peakArrivalLine) lines.push(report.peakArrivalLine);
  if (report.peakDepartureLine) lines.push(report.peakDepartureLine);
  lines.push('', ...countSection('Channel share', report.channels), CHANNEL_NOTE, '', FOOTER);
  return `${lines.join('\n')}\n`;
}

function metaLine(
  key: string,
  fields: { label?: string | number | null; stays?: number | null; nights?: number | null; share?: number | null } = {},
): string {
  return pacingCsvLine(['meta', key, fields.label ?? '', fields.stays ?? '', fields.nights ?? '', fields.share ?? '', '', '']);
}

function formatCsv(report: Omit<BookingPacingReport, 'brief' | 'csv'>): string {
  const lines = [
    PACING_CSV_HEADER.join(','),
    metaLine('partner_view', { label: report.hideLindon ? 'yes' : 'no' }),
    metaLine('year', { label: yearLabel(report.year) }),
    metaLine('house', { label: report.house }),
    metaLine('houses', { label: report.houses.join('|') }),
    metaLine('empty', { label: report.empty ? 'yes' : 'no' }),
    metaLine('confirmed_stays', { stays: report.stays }),
    metaLine('booked_nights', { nights: report.nights }),
    metaLine('mean_nights', { label: report.meanNights == null ? '' : formatPaceNights(report.meanNights) }),
    metaLine('median_nights', { label: report.medianNights == null ? '' : formatPaceNights(report.medianNights) }),
    metaLine('direct_share_bps', { share: report.directShareBps }),
    metaLine('peak_arrival', { label: peakIds(report.weekdays, 'arrivals') }),
    metaLine('peak_departure', { label: peakIds(report.weekdays, 'departures') }),
  ];
  for (const row of report.los) lines.push(pacingCsvLine(['los', row.id, row.label, row.stays, row.nights, row.shareBps, '', '']));
  for (const row of report.lead) lines.push(pacingCsvLine(['lead', row.id, row.label, row.stays, row.nights, row.shareBps, '', '']));
  for (const row of report.weekdays) {
    lines.push(pacingCsvLine(['weekday', row.id, row.label, '', '', '', row.arrivals, row.departures]));
  }
  for (const row of report.channels) {
    lines.push(pacingCsvLine(['channel', row.id, row.label, row.stays, row.nights, row.shareBps, '', '']));
  }
  return `${lines.join('\n')}\n`;
}

function sealBrief(text: string): string {
  const sealed = text.endsWith('\n') ? text : `${text}\n`;
  if (pacingTextIsClean(sealed)) return sealed;
  return 'Booking pacing brief\nThis brief was withheld because it failed the privacy check.\n';
}

function sealCsv(text: string): string {
  const sealed = text.endsWith('\n') ? text : `${text}\n`;
  if (pacingTextIsClean(sealed)) return sealed;
  return `${PACING_CSV_HEADER.join(',')}\n${pacingCsvLine(['meta', 'withheld', 'privacy', '', '', '', '', ''])}\n`;
}
