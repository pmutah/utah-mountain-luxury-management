/**
 * Year-over-year occupancy, seasonality, and verified payout pace.
 *
 * Read-only. Confirmed reservations are split night by night across months and
 * years. Verified payout cents follow those nights by largest remainder so the
 * parts add back to the payout. A `channelPayoutPending` hold stays off received
 * cash. A missing payout is left unpriced. This module does not write a
 * reservation, a rate, or a payout, and it does not copy guest identity.
 *
 * `hideLindon` drops Lindon from houses, nights, occupancy, payout, the summary,
 * and the CSV.
 */
import type { Reservation } from './api';
import { houseRollingUpCombos } from './stay-properties';
import { addDays, denverToday, isRealDay } from './market/dates';

export const YOY_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type YoyHouseId = (typeof YOY_HOUSES)[number];
export type YoyHouseFilter = 'all' | YoyHouseId;

export const YOY_MIN_YEAR = 2000;
export const YOY_MAX_YEAR = 2100;

/** A stay longer than this is ignored whole, so cents are never cut short. */
const MAX_STAY_NIGHTS = 800;

export const YOY_HOUSE_LABEL: Record<YoyHouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const YOY_HOUSE_PILL: Record<YoyHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const YOY_MONTH_LABELS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const YOY_MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export const YOY_EMPTY_EITHER = 'No confirmed stays in either year.';
export const YOY_EMPTY_BASE = 'Base year has no confirmed stays.';
export const YOY_EMPTY_COMPARE = 'Compare year has no confirmed stays.';

export const YOY_CSV_HEADER = [
  'section',
  'month',
  'house',
  'base_nights',
  'compare_nights',
  'night_delta',
  'base_occupied_nights',
  'compare_occupied_nights',
  'base_available_nights',
  'compare_available_nights',
  'base_occupancy_bps',
  'compare_occupancy_bps',
  'occupancy_delta_bps',
  'base_verified_payout_cents',
  'compare_verified_payout_cents',
  'verified_payout_delta_cents',
  'base_pending_quoted_cents',
  'compare_pending_quoted_cents',
  'base_pending_nights',
  'compare_pending_nights',
  'base_unpriced_stays',
  'compare_unpriced_stays',
  'base_stays',
  'compare_stays',
  'base_pending_stays',
  'compare_pending_stays',
] as const;

const EXACT_EXCLUDED = new Set([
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

const PRIVATE_TEXT = /door\s*codes?|wi-?fi|passwords?|\b\d{3}[-.\s)]\d{3}[-.\s]\d{4}\b|@/i;

export type YoyMetrics = {
  /** Booked nights after the calendar split. Overlapping stays each count. */
  nights: number;
  /** Unique house-nights. Occupancy uses this, so a double booking counts once. */
  occupiedNights: number;
  availableNights: number;
  /** Occupied nights over available nights, in basis points. 10000 is 100.00%. */
  occupancyBps: number | null;
  verifiedPayoutCents: number;
  /** Quoted cents on pending holds. Listed apart from received payout. */
  pendingQuotedCents: number;
  pendingNights: number;
  pendingStays: number;
  /** Confirmed stays with no usable payout figure. No rate was filled in. */
  unpricedStays: number;
  stays: number;
};

export type YoyHouseMetrics = YoyMetrics & {
  house: YoyHouseId;
  houseName: string;
};

export type YoyPeriod = YoyMetrics & {
  year: number;
  houses: YoyHouseMetrics[];
};

export type YoyMonthRow = {
  month: number;
  label: string;
  shortLabel: string;
  base: YoyPeriod;
  compare: YoyPeriod;
  nightDelta: number;
  occupiedNightDelta: number;
  occupancyDeltaBps: number | null;
  verifiedPayoutDeltaCents: number;
};

export type YoyPaceReport = {
  baseYear: number;
  compareYear: number;
  hideLindon: boolean;
  house: YoyHouseFilter;
  houses: readonly YoyHouseId[];
  months: readonly YoyMonthRow[];
  base: YoyPeriod;
  compare: YoyPeriod;
  nightDelta: number;
  occupiedNightDelta: number;
  occupancyDeltaBps: number | null;
  verifiedPayoutDeltaCents: number;
  /** True when both years have zero confirmed stays in view. */
  empty: boolean;
  summary: string;
  csv: string;
};

export type YoyPaceInput = {
  reservations?: readonly Reservation[];
  hideLindon?: boolean;
  baseYear?: number;
  compareYear?: number;
  house?: YoyHouseFilter;
};

type Acc = {
  nights: number;
  occupied: Set<string>;
  verifiedCents: number;
  pendingQuotedCents: number;
  pendingNights: number;
  pendingStayIds: Set<string>;
  unpricedStayIds: Set<string>;
  stayIds: Set<string>;
};

type YearBuild = {
  year: number;
  total: Acc;
  months: Map<number, Acc>;
  houses: Map<YoyHouseId, Acc>;
  monthHouses: Map<string, Acc>;
};

type PaceDelta = {
  nightDelta: number;
  occupiedNightDelta: number;
  occupancyDeltaBps: number | null;
  verifiedPayoutDeltaCents: number;
};

type StayMoney = {
  pending: boolean;
  received: number | null;
  quote: number | null;
};

export function visibleYoyHouses(hideLindon = false): YoyHouseId[] {
  if (!hideLindon) return [...YOY_HOUSES];
  return YOY_HOUSES.filter((house) => house !== 'lindon');
}

/**
 * A blank status is a confirmed stay. Cancelled, blocked, declined, and open
 * requests stay off the pace. Prefixes such as "cancelled by guest" count as
 * cancelled.
 */
export function isConfirmedYoyStay(status: string | undefined | null): boolean {
  if (typeof status !== 'string') return true;
  const value = status.trim().toLowerCase();
  if (!value) return true;
  if (EXACT_EXCLUDED.has(value)) return false;
  if (value.startsWith('cancel') || value.startsWith('blocked') || value.startsWith('declin')) return false;
  return true;
}

/** Check-in inclusive, check-out exclusive. Null when the range is not a real stay. */
export function listStayNights(checkIn: string | null | undefined, checkOut: string | null | undefined): string[] | null {
  if (typeof checkIn !== 'string' || typeof checkOut !== 'string') return null;
  if (!isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) return null;
  const nights: string[] = [];
  let cursor = checkIn;
  while (cursor < checkOut) {
    nights.push(cursor);
    cursor = addDays(cursor, 1);
    if (nights.length > MAX_STAY_NIGHTS) return null;
  }
  return nights;
}

export function daysInYoyMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Hamilton largest remainder. Extra cents go to the largest fractional parts.
 * Equal remainders favor the earlier weight, which is the earlier month when
 * the weights follow the stay. The returned shares always sum to `totalCents`.
 */
export function allocateLargestRemainder(totalCents: number, weights: readonly number[]): number[] | null {
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) return null;
  if (weights.length === 0) return totalCents === 0 ? [] : null;
  const clean: number[] = [];
  for (const weight of weights) {
    if (!Number.isSafeInteger(weight) || weight < 0) return null;
    clean.push(weight);
  }
  const weightSum = clean.reduce((sum, weight) => sum + weight, 0);
  if (!Number.isSafeInteger(weightSum)) return null;
  if (weightSum === 0) return totalCents === 0 ? clean.map(() => 0) : null;

  const total = BigInt(totalCents);
  const denom = BigInt(weightSum);
  const shares: number[] = [];
  const ranked: { index: number; rem: bigint; weight: number }[] = [];
  for (let index = 0; index < clean.length; index += 1) {
    const weight = clean[index] ?? 0;
    const product = total * BigInt(weight);
    const floor = product / denom;
    if (floor > BigInt(Number.MAX_SAFE_INTEGER)) return null;
    shares.push(Number(floor));
    ranked.push({ index, rem: product % denom, weight });
  }

  let left = totalCents - shares.reduce((sum, share) => sum + share, 0);
  ranked.sort((a, b) => {
    if (a.rem > b.rem) return -1;
    if (a.rem < b.rem) return 1;
    return a.index - b.index;
  });
  for (const row of ranked) {
    if (left === 0) break;
    if (row.weight <= 0) continue;
    const current = shares[row.index] ?? 0;
    shares[row.index] = current + 1;
    left -= 1;
  }
  if (left !== 0) return null;
  const sum = shares.reduce((totalShare, share) => totalShare + share, 0);
  return sum === totalCents ? shares : null;
}

export function formatYoyCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, '0');
  return `${sign}$${dollars.toLocaleString('en-US')}.${rem}`;
}

export function formatSignedCents(cents: number): string {
  if (cents > 0) return `+${formatYoyCents(cents)}`;
  return formatYoyCents(cents);
}

export function formatSignedCount(value: number): string {
  if (value > 0) return `+${value}`;
  return String(value);
}

export function yoyCountLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function formatOccupancyBps(bps: number | null): string {
  if (bps == null) return 'n/a';
  const sign = bps < 0 ? '-' : '';
  const abs = Math.abs(bps);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${whole}.${frac}%`;
}

export function formatSignedOccupancyBps(bps: number | null): string {
  if (bps == null) return 'n/a';
  if (bps > 0) return `+${formatOccupancyBps(bps)}`;
  return formatOccupancyBps(bps);
}

export function yoyTextIsClean(text: string): boolean {
  return !PRIVATE_TEXT.test(text);
}

export function resolveYoyYears(
  baseYear?: number,
  compareYear?: number,
  now = new Date(),
): { baseYear: number; compareYear: number } {
  const compare = clampYear(compareYear, clockYear(now));
  const base = clampYear(baseYear, compare > YOY_MIN_YEAR ? compare - 1 : compare);
  return { baseYear: base, compareYear: compare };
}

export function yoyYearChoices(
  reservations: readonly Reservation[],
  baseYear: number,
  compareYear: number,
): number[] {
  const years = new Set<number>();
  const add = (year: number) => {
    if (Number.isInteger(year) && year >= YOY_MIN_YEAR && year <= YOY_MAX_YEAR) years.add(year);
  };
  add(baseYear);
  add(compareYear);
  for (const stay of reservations) {
    if (isRealDay(stay.checkIn)) add(Number(stay.checkIn.slice(0, 4)));
    if (isRealDay(stay.checkOut)) add(Number(stay.checkOut.slice(0, 4)));
  }
  const known = [...years].sort((left, right) => left - right);
  const first = known[0];
  const last = known[known.length - 1];
  if (first == null || last == null) return [baseYear, compareYear];
  if (last - first <= 15) {
    for (let year = first; year <= last; year += 1) add(year);
  }
  add(first - 1);
  add(last + 1);
  return [...years].sort((left, right) => left - right);
}

export function analyzeYoyPace(input: YoyPaceInput = {}): YoyPaceReport {
  const years = resolveYoyYears(input.baseYear, input.compareYear);
  const hideLindon = input.hideLindon === true;
  const scope = resolveHouse(hideLindon, input.house);
  const reservations = Array.isArray(input.reservations) ? input.reservations : [];
  const builds = new Map<number, YearBuild>();
  const ensure = (year: number): YearBuild => {
    const found = builds.get(year);
    if (found) return found;
    const created = createYearBuild(year);
    builds.set(year, created);
    return created;
  };
  ensure(years.baseYear);
  ensure(years.compareYear);

  reservations.forEach((stay, index) => {
    if (!stay || typeof stay !== 'object') return;
    if (!isConfirmedYoyStay(stay.status)) return;
    const house = asHouse(stay.propertyId);
    if (!house || !scope.houses.includes(house)) return;
    const nights = listStayNights(stay.checkIn, stay.checkOut);
    if (!nights) return;
    const groups = groupNights(nights);
    const weights = groups.map((group) => group.nights);
    const money = readStayMoney(stay);
    const placed = placeMoney(money, weights);
    const stayId = stayKey(stay, index);
    groups.forEach((group, groupIndex) => {
      if (group.year !== years.baseYear && group.year !== years.compareYear) return;
      applyGroup(
        ensure(group.year),
        house,
        group.month,
        group.isos,
        placed.verified?.[groupIndex] ?? 0,
        placed.quote?.[groupIndex] ?? 0,
        stayId,
        money.pending,
        placed.unpriced,
      );
    });
  });

  const baseBuild = ensure(years.baseYear);
  const compareBuild = ensure(years.compareYear);
  const months = YOY_MONTH_LABELS.map((_, index) => {
    const month = index + 1;
    const base = monthPeriod(baseBuild, scope.houses, month, daysInYoyMonth(years.baseYear, month));
    const compare = monthPeriod(compareBuild, scope.houses, month, daysInYoyMonth(years.compareYear, month));
    return {
      month,
      label: YOY_MONTH_LABELS[index] ?? 'Month',
      shortLabel: YOY_MONTH_SHORT[index] ?? 'Mon',
      base,
      compare,
      ...deltas(base, compare),
    } satisfies YoyMonthRow;
  });
  const base = yearPeriod(baseBuild, scope.houses);
  const compare = yearPeriod(compareBuild, scope.houses);
  const yearDelta = deltas(base, compare);
  const body: Omit<YoyPaceReport, 'summary' | 'csv'> = {
    baseYear: years.baseYear,
    compareYear: years.compareYear,
    hideLindon,
    house: scope.house,
    houses: scope.houses,
    months,
    base,
    compare,
    ...yearDelta,
    empty: base.stays === 0 && compare.stays === 0,
  };
  const summary = sealSummary(formatSummary(body));
  const csv = sealCsv(formatCsv(body));
  return { ...body, summary, csv };
}

function clockYear(now: Date): number {
  const year = Number(denverToday(now).slice(0, 4));
  return clampYear(year, 2026);
}

function clampYear(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) return fallback;
  if (value < YOY_MIN_YEAR || value > YOY_MAX_YEAR) return fallback;
  return value;
}

function resolveHouse(
  hideLindon: boolean,
  house: YoyHouseFilter | undefined,
): { house: YoyHouseFilter; houses: YoyHouseId[] } {
  const visible = visibleYoyHouses(hideLindon);
  if (house == null || house === 'all' || !visible.includes(house)) return { house: 'all', houses: visible };
  return { house, houses: [house] };
}

function asHouse(value: string | undefined | null): YoyHouseId | null {
  if (typeof value !== 'string') return null;
  const id = houseRollingUpCombos(value.trim().toLowerCase());
  if (id === 'river' || id === 'ranch' || id === 'lindon') return id;
  return null;
}

function emptyAcc(): Acc {
  return {
    nights: 0,
    occupied: new Set(),
    verifiedCents: 0,
    pendingQuotedCents: 0,
    pendingNights: 0,
    pendingStayIds: new Set(),
    unpricedStayIds: new Set(),
    stayIds: new Set(),
  };
}

function createYearBuild(year: number): YearBuild {
  return {
    year,
    total: emptyAcc(),
    months: new Map(),
    houses: new Map(),
    monthHouses: new Map(),
  };
}

function take<K>(map: Map<K, Acc>, key: K): Acc {
  const found = map.get(key);
  if (found) return found;
  const created = emptyAcc();
  map.set(key, created);
  return created;
}

function groupNights(isos: readonly string[]): { year: number; month: number; nights: number; isos: string[] }[] {
  const groups: { year: number; month: number; nights: number; isos: string[] }[] = [];
  for (const iso of isos) {
    const year = Number(iso.slice(0, 4));
    const month = Number(iso.slice(5, 7));
    const last = groups[groups.length - 1];
    if (last && last.year === year && last.month === month) {
      last.nights += 1;
      last.isos.push(iso);
    } else {
      groups.push({ year, month, nights: 1, isos: [iso] });
    }
  }
  return groups;
}

function integerCents(value: number | undefined): number | null {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return null;
  return value;
}

function dollarCents(value: number | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  const cents = Math.round((value + Number.EPSILON) * 100);
  if (!Number.isSafeInteger(cents) || cents < 0) return null;
  return cents;
}

/**
 * Statement cents win when a channel record is present. Pending holds keep the
 * figure as a quote. A missing figure stays null so no nightly rate is guessed.
 */
function readStayMoney(stay: Reservation): StayMoney {
  const pending = stay.channelPayoutPending === true;
  const known = integerCents(stay.channelPayout?.amountCents) ?? dollarCents(stay.payout);
  if (pending) return { pending: true, received: null, quote: known };
  return { pending: false, received: known, quote: null };
}

function placeMoney(
  money: StayMoney,
  weights: readonly number[],
): { verified: number[] | null; quote: number[] | null; unpriced: boolean } {
  if (money.pending) {
    if (money.quote == null) return { verified: null, quote: null, unpriced: true };
    const quote = allocateLargestRemainder(money.quote, weights);
    return { verified: null, quote, unpriced: quote == null };
  }
  if (money.received == null) return { verified: null, quote: null, unpriced: true };
  const verified = allocateLargestRemainder(money.received, weights);
  return { verified, quote: null, unpriced: verified == null };
}

function stayKey(stay: Reservation, index: number): string {
  const id = typeof stay.id === 'string' ? stay.id.trim() : '';
  return id ? `${id}#${index}` : `row-${index}`;
}

function applyGroup(
  build: YearBuild,
  house: YoyHouseId,
  month: number,
  isos: readonly string[],
  verified: number,
  quote: number,
  stayId: string,
  pending: boolean,
  unpriced: boolean,
): void {
  const targets = [
    build.total,
    take(build.months, month),
    take(build.houses, house),
    take(build.monthHouses, `${month}|${house}`),
  ];
  for (const acc of targets) {
    acc.nights += isos.length;
    for (const iso of isos) acc.occupied.add(`${house}|${iso}`);
    acc.verifiedCents += verified;
    acc.pendingQuotedCents += quote;
    acc.stayIds.add(stayId);
    if (pending) {
      acc.pendingNights += isos.length;
      acc.pendingStayIds.add(stayId);
    }
    if (unpriced) acc.unpricedStayIds.add(stayId);
  }
}

function toMetrics(acc: Acc, availableNights: number): YoyMetrics {
  const occupiedNights = acc.occupied.size;
  return {
    nights: acc.nights,
    occupiedNights,
    availableNights,
    occupancyBps: availableNights > 0 ? Math.round((occupiedNights * 10000) / availableNights) : null,
    verifiedPayoutCents: acc.verifiedCents,
    pendingQuotedCents: acc.pendingQuotedCents,
    pendingNights: acc.pendingNights,
    pendingStays: acc.pendingStayIds.size,
    unpricedStays: acc.unpricedStayIds.size,
    stays: acc.stayIds.size,
  };
}

function houseSlice(build: YearBuild, house: YoyHouseId, available: number, month?: number): YoyHouseMetrics {
  const acc =
    month == null ? (build.houses.get(house) ?? emptyAcc()) : (build.monthHouses.get(`${month}|${house}`) ?? emptyAcc());
  return {
    house,
    houseName: YOY_HOUSE_LABEL[house],
    ...toMetrics(acc, available),
  };
}

function monthPeriod(build: YearBuild, houses: readonly YoyHouseId[], month: number, days: number): YoyPeriod {
  const rows = houses.map((house) => houseSlice(build, house, days, month));
  return {
    year: build.year,
    ...toMetrics(build.months.get(month) ?? emptyAcc(), days * houses.length),
    houses: rows,
  };
}

function daysInYear(year: number): number {
  let days = 0;
  for (let month = 1; month <= 12; month += 1) days += daysInYoyMonth(year, month);
  return days;
}

function yearPeriod(build: YearBuild, houses: readonly YoyHouseId[]): YoyPeriod {
  const days = daysInYear(build.year);
  const rows = houses.map((house) => houseSlice(build, house, days));
  return {
    year: build.year,
    ...toMetrics(build.total, days * houses.length),
    houses: rows,
  };
}

function deltas(base: YoyMetrics, compare: YoyMetrics): PaceDelta {
  return {
    nightDelta: compare.nights - base.nights,
    occupiedNightDelta: compare.occupiedNights - base.occupiedNights,
    occupancyDeltaBps:
      base.occupancyBps == null || compare.occupancyBps == null ? null : compare.occupancyBps - base.occupancyBps,
    verifiedPayoutDeltaCents: compare.verifiedPayoutCents - base.verifiedPayoutCents,
  };
}

function emptyLine(report: Pick<YoyPaceReport, 'base' | 'compare'>): string | null {
  if (report.base.stays === 0 && report.compare.stays === 0) return YOY_EMPTY_EITHER;
  if (report.base.stays === 0) return YOY_EMPTY_BASE;
  if (report.compare.stays === 0) return YOY_EMPTY_COMPARE;
  return null;
}

function metricBlock(label: string, base: YoyMetrics, compare: YoyMetrics, delta: PaceDelta): string {
  return [
    label,
    `Base nights: ${base.nights}`,
    `Compare nights: ${compare.nights}`,
    `Night delta: ${formatSignedCount(delta.nightDelta)}`,
    `Base occupancy: ${formatOccupancyBps(base.occupancyBps)}`,
    `Compare occupancy: ${formatOccupancyBps(compare.occupancyBps)}`,
    `Occupancy delta: ${formatSignedOccupancyBps(delta.occupancyDeltaBps)}`,
    `Base verified payout: ${formatYoyCents(base.verifiedPayoutCents)}`,
    `Compare verified payout: ${formatYoyCents(compare.verifiedPayoutCents)}`,
    `Verified payout delta: ${formatSignedCents(delta.verifiedPayoutDeltaCents)}`,
  ].join('\n');
}

function formatSummary(report: Omit<YoyPaceReport, 'summary' | 'csv'>): string {
  const lines = [
    'YoY Pace Summary',
    `Base year: ${report.baseYear}`,
    `Compare year: ${report.compareYear}`,
    `Houses: ${report.houses.map((house) => YOY_HOUSE_LABEL[house]).join(', ')}`,
    'Deltas are compare minus base.',
    'Booked nights are split on the calendar, night by night, including a stay that crosses a month or a year.',
    'Occupancy counts each house night once. Available nights are the calendar days of the houses in this view.',
    'Verified payout is received cash in whole cents. Those cents follow the nights by largest remainder, and the parts add back to the payout.',
    'Pending channel holds are listed apart from received payout.',
    'A stay with no payout on file stays unpriced. No rate is invented.',
  ];
  const blank = emptyLine(report);
  if (blank) lines.push(blank);
  lines.push('');
  for (const row of report.months) {
    lines.push(metricBlock(row.label, row.base, row.compare, row));
    lines.push('');
  }
  lines.push(metricBlock('Full year', report.base, report.compare, report));
  lines.push('');
  lines.push('Full year by house');
  for (const house of report.houses) {
    const left = report.base.houses.find((row) => row.house === house);
    const right = report.compare.houses.find((row) => row.house === house);
    if (!left || !right) continue;
    lines.push(
      `${left.houseName}: base ${yoyCountLabel(left.nights, 'night', 'nights')}, ${formatYoyCents(left.verifiedPayoutCents)}; compare ${yoyCountLabel(right.nights, 'night', 'nights')}, ${formatYoyCents(right.verifiedPayoutCents)}`,
    );
  }
  lines.push('');
  lines.push('Pending payout holds are listed apart from received payout.');
  lines.push(
    `Base pending quoted: ${formatYoyCents(report.base.pendingQuotedCents)} across ${yoyCountLabel(report.base.pendingNights, 'night', 'nights')} (${yoyCountLabel(report.base.pendingStays, 'stay', 'stays')}).`,
  );
  lines.push(
    `Compare pending quoted: ${formatYoyCents(report.compare.pendingQuotedCents)} across ${yoyCountLabel(report.compare.pendingNights, 'night', 'nights')} (${yoyCountLabel(report.compare.pendingStays, 'stay', 'stays')}).`,
  );
  lines.push(
    `Confirmed stays with no payout on file: base ${report.base.unpricedStays}, compare ${report.compare.unpricedStays}. No rate is invented.`,
  );
  return `${lines.join('\n')}\n`;
}

function csvCell(value: string | number | null | undefined): string {
  if (value == null) return '';
  const text = String(value);
  if (!text) return '';
  if (/[",\n\r]/.test(text) || /^[=+@\t]/.test(text) || /^-(?!\d)/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

function csvLine(cells: readonly (string | number | null | undefined)[]): string {
  if (cells.length !== YOY_CSV_HEADER.length) {
    throw new Error('YoY CSV row does not match the header.');
  }
  return cells.map((cell) => csvCell(cell)).join(',');
}

function metaLine(field: string, value: string | number | null): string {
  const cells: (string | number | null)[] = YOY_CSV_HEADER.map(() => '');
  cells[0] = 'meta';
  cells[1] = field;
  cells[2] = value;
  return csvLine(cells);
}

function metricsLine(
  section: 'month' | 'year',
  month: string,
  house: string,
  base: YoyMetrics,
  compare: YoyMetrics,
  delta: PaceDelta,
): string {
  return csvLine([
    section,
    month,
    house,
    base.nights,
    compare.nights,
    delta.nightDelta,
    base.occupiedNights,
    compare.occupiedNights,
    base.availableNights,
    compare.availableNights,
    base.occupancyBps,
    compare.occupancyBps,
    delta.occupancyDeltaBps,
    base.verifiedPayoutCents,
    compare.verifiedPayoutCents,
    delta.verifiedPayoutDeltaCents,
    base.pendingQuotedCents,
    compare.pendingQuotedCents,
    base.pendingNights,
    compare.pendingNights,
    base.unpricedStays,
    compare.unpricedStays,
    base.stays,
    compare.stays,
    base.pendingStays,
    compare.pendingStays,
  ]);
}

function formatCsv(report: Omit<YoyPaceReport, 'summary' | 'csv'>): string {
  const lines = [
    YOY_CSV_HEADER.join(','),
    metaLine('base_year', report.baseYear),
    metaLine('compare_year', report.compareYear),
    metaLine('partner_view', report.hideLindon ? 'yes' : 'no'),
    metaLine('house_filter', report.house),
    metaLine('houses', report.houses.join('|')),
    metaLine('empty', report.empty ? 'yes' : 'no'),
    metaLine('night_delta', report.nightDelta),
    metaLine('occupied_night_delta', report.occupiedNightDelta),
    metaLine('occupancy_delta_bps', report.occupancyDeltaBps),
    metaLine('verified_payout_delta_cents', report.verifiedPayoutDeltaCents),
  ];
  const slots = [...report.houses, 'all' as const];
  for (const row of report.months) {
    for (const slot of slots) {
      if (slot === 'all') {
        lines.push(metricsLine('month', String(row.month), 'all', row.base, row.compare, row));
      } else {
        const base = row.base.houses.find((house) => house.house === slot);
        const compare = row.compare.houses.find((house) => house.house === slot);
        if (!base || !compare) continue;
        lines.push(metricsLine('month', String(row.month), slot, base, compare, deltas(base, compare)));
      }
    }
  }
  for (const slot of slots) {
    if (slot === 'all') {
      lines.push(metricsLine('year', '', 'all', report.base, report.compare, report));
    } else {
      const base = report.base.houses.find((house) => house.house === slot);
      const compare = report.compare.houses.find((house) => house.house === slot);
      if (!base || !compare) continue;
      lines.push(metricsLine('year', '', slot, base, compare, deltas(base, compare)));
    }
  }
  return `${lines.join('\n')}\n`;
}

function sealSummary(text: string): string {
  const sealed = text.endsWith('\n') ? text : `${text}\n`;
  if (yoyTextIsClean(sealed)) return sealed;
  return 'YoY Pace Summary\nThis summary was withheld because it failed the privacy check.\n';
}

function sealCsv(text: string): string {
  const sealed = text.endsWith('\n') ? text : `${text}\n`;
  if (yoyTextIsClean(sealed)) return sealed;
  return 'section,month,house\nmeta,withheld,privacy\n';
}
