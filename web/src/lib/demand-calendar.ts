/**
 * Utah seasonal demand, orphan gap nights, and open peak weekends.
 *
 * Reads confirmed reservations and the five recurring Provo Canyon / Utah Valley /
 * Wasatch seasons. It does not write a reservation, a rate, or a price. Payout,
 * guest name, phone, email, confirmation code, and notes are never copied forward.
 * A wing stay holds the whole house night so a campaign does not call the house
 * open while part of it is sold.
 */

import type { Reservation } from './api';
import { addDays, denverToday, isRealDay, weekdayIndex } from './market/dates';

export const DEMAND_HORIZON_DAYS = 180;
export const DEMAND_HORIZON_MAX_DAYS = 366;
export const ORPHAN_MIN_NIGHTS = 1;
export const ORPHAN_MAX_NIGHTS = 3;

export const DEMAND_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type DemandHouseId = (typeof DEMAND_HOUSES)[number];
export type DemandHouseFilter = 'all' | DemandHouseId;

export const DEMAND_HOUSE_LABEL: Record<DemandHouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const DEMAND_HOUSE_PILL: Record<DemandHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

const NOT_CONFIRMED = new Set([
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

/**
 * Sort bands, not prices. Peak wedges outrank open peak weekends, which outrank
 * off-season wedges, no matter how soon the weaker item is.
 */
const OFF_PEAK_PRESSURE = 12;
const PEAK_ORPHAN_BAND = 1000;
const PEAK_WEEKEND_BAND = 500;
const PEAK_ORPHAN_WEIGHT = 10;
const PEAK_WEEKEND_WEIGHT = 8;
const TIGHT_NIGHT_WEIGHT = 8;
const LIST_NIGHT_GUARD = 800;

export const RECURRING_DEMAND_WINDOWS = [
  {
    id: 'winter-ski-sundance',
    name: 'Winter Ski & Sundance',
    monthsLabel: 'Jan-Feb',
    months: [1, 2],
    place: 'Provo Canyon and the Wasatch',
    audience: 'Ski weeks and Sundance travelers who want a house',
    pressure: 50,
  },
  {
    id: 'spring-ski-break',
    name: 'Spring Ski/Break',
    monthsLabel: 'Mar-Apr',
    months: [3, 4],
    place: 'Provo Canyon',
    audience: 'Spring break and late-season ski groups',
    pressure: 40,
  },
  {
    id: 'byu-graduation-summer',
    name: 'BYU Graduation & Summer Canyon Reunions',
    monthsLabel: 'Jun-Aug',
    months: [6, 7, 8],
    place: 'Utah Valley and Provo Canyon',
    audience: 'Graduation parties and summer canyon reunions',
    pressure: 46,
  },
  {
    id: 'provo-canyon-fall-foliage',
    name: 'Provo Canyon Fall Foliage',
    monthsLabel: 'Sep-Oct',
    months: [9, 10],
    place: 'Provo Canyon',
    audience: 'Fall foliage weekends along the canyon',
    pressure: 36,
  },
  {
    id: 'holiday-ski-weeks',
    name: 'Holiday Ski Weeks',
    monthsLabel: 'Nov-Dec',
    months: [11, 12],
    place: 'Wasatch and Provo Canyon',
    audience: 'Holiday ski weeks and family gatherings',
    pressure: 48,
  },
] as const;

export type DemandWindow = (typeof RECURRING_DEMAND_WINDOWS)[number];

export type HouseOccupancy = {
  house: DemandHouseId;
  houseName: string;
  horizonNights: number;
  bookedNights: number;
  openNights: number;
  peakNights: number;
  peakBookedNights: number;
  peakOpenNights: number;
};

export type DemandWindowHouse = {
  house: DemandHouseId;
  houseName: string;
  bookedNights: number;
  openNights: number;
};

export type DemandWindowOccupancy = {
  id: DemandWindow['id'];
  name: string;
  monthsLabel: string;
  place: string;
  audience: string;
  /** Calendar nights in the horizon that fall in this season. Same for every house. */
  nights: number;
  houses: DemandWindowHouse[];
};

export type OrphanGap = {
  id: string;
  house: DemandHouseId;
  houseName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  nightsIso: readonly string[];
  windowId: string | null;
  windowName: string | null;
  /** Sort key only. Never a price, and never printed on the brief. */
  score: number;
  coversPeakWeekend: boolean;
  reason: string;
  action: string;
};

export type OpenPeakWeekend = {
  id: string;
  house: DemandHouseId;
  houseName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  nightsIso: readonly string[];
  windowId: string;
  windowName: string;
  score: number;
  coversPeakWeekend: true;
  coveredByOrphan: boolean;
  reason: string;
  action: string;
};

export type DemandOpportunity = {
  id: string;
  kind: 'orphan-gap' | 'open-peak-weekend';
  house: DemandHouseId;
  houseName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  nightsIso: readonly string[];
  windowId: string | null;
  windowName: string | null;
  score: number;
  coversPeakWeekend: boolean;
  reason: string;
  action: string;
};

export type DemandCalendarReport = {
  today: string;
  horizonDays: number;
  /** First night after the horizon. Nights in view are [today, horizonEnd). */
  horizonEnd: string;
  lastNight: string;
  hideLindon: boolean;
  houses: readonly DemandHouseId[];
  windows: readonly DemandWindowOccupancy[];
  occupancy: readonly HouseOccupancy[];
  orphanGaps: readonly OrphanGap[];
  openPeakWeekends: readonly OpenPeakWeekend[];
  opportunities: readonly DemandOpportunity[];
  brief: string;
};

export type DemandCalendarInput = {
  reservations: readonly Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
  horizonDays?: number;
};

export type DemandCalendarView = {
  house: DemandHouseFilter;
  houses: readonly DemandHouseId[];
  windows: readonly DemandWindowOccupancy[];
  occupancy: readonly HouseOccupancy[];
  orphanGaps: readonly OrphanGap[];
  openPeakWeekends: readonly OpenPeakWeekend[];
  opportunities: readonly DemandOpportunity[];
  brief: string;
};

type StaySpan = {
  house: DemandHouseId;
  checkIn: string;
  checkOut: string;
};

const ORPHAN_ACTION =
  'Shoulder promotion for Apex: offer these open nights beside the stays already on the calendar. Dates only. The owner sets any price.';

const WEEKEND_ACTION =
  'Peak weekend for Muse: feature these open nights in the seasonal window. Dates only. This desk does not set a price.';

const INVENTED_MONEY = /\$\s?\d|\bUSD\b|\bdollars?\b/i;
const PRIVATE_SECRET = /door\s*codes?|wi-?fi|passwords?|\b\d{3}[-.\s)]\d{3}[-.\s]\d{4}\b/i;

export function visibleDemandHouses(hideLindon = false): DemandHouseId[] {
  if (!hideLindon) return [...DEMAND_HOUSES];
  return DEMAND_HOUSES.filter((house) => house !== 'lindon');
}

/** A blank status is a confirmed stay. Cancelled, blocked, and declined nights stay off the calendar. */
export function isConfirmedReservation(status: string | undefined | null): boolean {
  if (!status) return true;
  return !NOT_CONFIRMED.has(status.trim().toLowerCase());
}

export function recurringWindowForNight(iso: string): DemandWindow | null {
  if (!isRealDay(iso)) return null;
  const month = Number(iso.slice(5, 7));
  return RECURRING_DEMAND_WINDOWS.find((season) => season.months.some((item) => item === month)) ?? null;
}

export function campaignTextIsClean(text: string): boolean {
  return !INVENTED_MONEY.test(text) && !PRIVATE_SECRET.test(text);
}

export function sealCampaignBrief(text: string): string {
  const sealed = text.endsWith('\n') ? text : `${text}\n`;
  if (campaignTextIsClean(sealed)) return sealed;
  return 'APEX DEMAND BRIEF\nThis brief was withheld because it failed the privacy check.\nPrices are not included.\n';
}

export function analyzeDemandCalendar(input: DemandCalendarInput): DemandCalendarReport {
  const today = resolveToday(input.todayIso);
  const horizonDays = clampHorizon(input.horizonDays);
  const horizonEnd = addDays(today, horizonDays);
  const lastNight = addDays(today, horizonDays - 1);
  const hideLindon = input.hideLindon === true;
  const houses = visibleDemandHouses(hideLindon);
  const spans = readSpans(input.reservations ?? [], houses);
  const horizon = listHorizon(today, horizonDays);
  const bookedByHouse = new Map<DemandHouseId, Set<string>>();
  for (const house of houses) {
    bookedByHouse.set(house, bookedNights(spans, house, today, horizonEnd));
  }

  const windows = RECURRING_DEMAND_WINDOWS.map((season) => {
    const nights = horizon.filter((night) => season.months.some((month) => month === Number(night.slice(5, 7))));
    return {
      id: season.id,
      name: season.name,
      monthsLabel: season.monthsLabel,
      place: season.place,
      audience: season.audience,
      nights: nights.length,
      houses: houses.map((house) => {
        const booked = nights.filter((night) => bookedByHouse.get(house)?.has(night)).length;
        return {
          house,
          houseName: DEMAND_HOUSE_LABEL[house],
          bookedNights: booked,
          openNights: nights.length - booked,
        };
      }),
    } satisfies DemandWindowOccupancy;
  });

  const occupancy = houses.map((house) => {
    const bookedSet = bookedByHouse.get(house) ?? new Set<string>();
    let peakNights = 0;
    let peakBookedNights = 0;
    for (const night of horizon) {
      if (!recurringWindowForNight(night)) continue;
      peakNights += 1;
      if (bookedSet.has(night)) peakBookedNights += 1;
    }
    return {
      house,
      houseName: DEMAND_HOUSE_LABEL[house],
      horizonNights: horizon.length,
      bookedNights: bookedSet.size,
      openNights: horizon.length - bookedSet.size,
      peakNights,
      peakBookedNights,
      peakOpenNights: peakNights - peakBookedNights,
    } satisfies HouseOccupancy;
  });

  const orphanGaps = houses
    .flatMap((house) => findOrphanGaps(spans, house, today, horizonEnd, horizonDays))
    .sort(byCheckIn);
  const openPeakWeekends = houses
    .flatMap((house) => findOpenPeakWeekends(bookedByHouse.get(house) ?? new Set<string>(), orphanGaps, house, today, horizonEnd, horizonDays))
    .sort(byCheckIn);
  const opportunities = rankOpportunities(orphanGaps, openPeakWeekends);

  const report: DemandCalendarReport = {
    today,
    horizonDays,
    horizonEnd,
    lastNight,
    hideLindon,
    houses,
    windows,
    occupancy,
    orphanGaps,
    openPeakWeekends,
    opportunities,
    brief: '',
  };
  return { ...report, brief: formatApexDemandBrief(report) };
}

export function viewDemandCalendar(report: DemandCalendarReport, house: DemandHouseFilter = 'all'): DemandCalendarView {
  const houses = selectedHouses(report, house);
  const focus: DemandHouseFilter = house !== 'all' && houses.length === 1 && houses[0] === house ? house : 'all';
  const keep = <T extends { house: DemandHouseId }>(rows: readonly T[]): T[] => rows.filter((row) => houses.includes(row.house));
  return {
    house: focus,
    houses,
    windows: report.windows.map((season) => ({ ...season, houses: keep(season.houses) })),
    occupancy: keep(report.occupancy),
    orphanGaps: keep(report.orphanGaps),
    openPeakWeekends: keep(report.openPeakWeekends),
    opportunities: keep(report.opportunities),
    brief: formatApexDemandBrief(report, focus),
  };
}

export function formatApexDemandBrief(report: DemandCalendarReport, house: DemandHouseFilter = 'all'): string {
  const houses = selectedHouses(report, house);
  const houseSet = new Set(houses);
  const lines = [
    'APEX DEMAND BRIEF',
    'Utah Mountain Luxury',
    `As of: ${report.today}`,
    `Horizon: ${report.horizonDays} nights, ${report.today} through ${report.lastNight}`,
    `Scope: ${houses.map((id) => DEMAND_HOUSE_LABEL[id]).join(' · ')}`,
    'Prices are not included. Nothing here changes a reservation.',
    '',
    'DEMAND WINDOWS',
  ];

  for (const season of report.windows) {
    lines.push(`${season.name} (${season.monthsLabel})`);
    if (season.nights === 0) {
      lines.push('  No nights in this horizon.');
      lines.push('');
      continue;
    }
    lines.push(`  ${season.place}. ${season.audience}.`);
    for (const row of season.houses) {
      if (!houseSet.has(row.house)) continue;
      lines.push(`  ${row.houseName}: ${season.nights} nights in view, ${row.bookedNights} booked, ${row.openNights} open`);
    }
    lines.push('');
  }

  lines.push('HOUSE OCCUPANCY');
  for (const row of report.occupancy) {
    if (!houseSet.has(row.house)) continue;
    lines.push(
      `${row.houseName}: ${row.bookedNights} booked, ${row.openNights} open across ${row.horizonNights} nights. Peak seasons: ${row.peakBookedNights} booked, ${row.peakOpenNights} open.`,
    );
  }
  lines.push('');
  lines.push('ORPHAN GAP NIGHTS');
  const gaps = report.orphanGaps.filter((gap) => houseSet.has(gap.house)).sort(byScore);
  if (gaps.length === 0) {
    lines.push('None. Open nights are not wedged between confirmed stays.');
  } else {
    lines.push('Highest leverage first.');
    for (const gap of gaps) {
      lines.push(opportunityLine(gap.houseName, gap.nights, gap.checkIn, gap.checkOut, gap.windowName));
      lines.push(`  ${gap.action}`);
    }
  }
  lines.push('');
  lines.push('OPEN PEAK WEEKENDS');
  const weekends = report.openPeakWeekends.filter((weekend) => houseSet.has(weekend.house)).sort(byScore);
  if (weekends.length === 0) {
    lines.push('None in this horizon.');
  } else {
    lines.push('Highest leverage first.');
    for (const weekend of weekends) {
      lines.push(opportunityLine(weekend.houseName, weekend.nights, weekend.checkIn, weekend.checkOut, weekend.windowName));
      lines.push(`  ${weekend.action}`);
      if (weekend.coveredByOrphan) lines.push('  Already listed as an orphan gap. One promotion, not two.');
    }
  }
  lines.push('');
  lines.push('Shoulder promotions for Apex and Muse name these dates. The owner sets any price.');
  lines.push('');
  return sealCampaignBrief(lines.join('\n'));
}

function opportunityLine(houseName: string, nights: number, checkIn: string, checkOut: string, windowName: string | null): string {
  return `- ${houseName} · ${nightWord(nights)} · ${checkIn} to ${checkOut} · ${windowName ?? 'Outside the recurring peaks'}`;
}

function resolveToday(value: string | undefined): string {
  if (value && isRealDay(value)) return value;
  return denverToday();
}

function clampHorizon(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return DEMAND_HORIZON_DAYS;
  const rounded = Math.round(value);
  if (rounded < 1) return DEMAND_HORIZON_DAYS;
  if (rounded > DEMAND_HORIZON_MAX_DAYS) return DEMAND_HORIZON_MAX_DAYS;
  return rounded;
}

function houseOf(propertyId: string | undefined): DemandHouseId | null {
  if (!propertyId) return null;
  const id = propertyId.trim().toLowerCase();
  if (id === 'lindon' || id.startsWith('lindon:') || id.startsWith('lindon-')) return 'lindon';
  if (id === 'ranch' || id.startsWith('ranch:') || id.startsWith('ranch-')) return 'ranch';
  if (id === 'river' || id.startsWith('river:') || id.startsWith('river-')) return 'river';
  return null;
}

function houseOrder(house: DemandHouseId): number {
  return DEMAND_HOUSES.indexOf(house);
}

function nightWord(count: number): string {
  return count === 1 ? '1 night' : `${count} nights`;
}

function listNights(checkIn: string, checkOut: string): string[] {
  if (!isRealDay(checkIn) || !isRealDay(checkOut) || !(checkOut > checkIn)) return [];
  const nights: string[] = [];
  let cursor = checkIn;
  while (cursor < checkOut && nights.length < LIST_NIGHT_GUARD) {
    nights.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return nights;
}

function listHorizon(today: string, horizonDays: number): string[] {
  const nights: string[] = [];
  for (let offset = 0; offset < horizonDays; offset += 1) nights.push(addDays(today, offset));
  return nights;
}

function daysUntil(today: string, iso: string): number {
  if (iso <= today) return 0;
  return listNights(today, iso).length;
}

function readSpans(reservations: readonly Reservation[], houses: readonly DemandHouseId[]): StaySpan[] {
  const allowed = new Set(houses);
  const spans: StaySpan[] = [];
  for (const reservation of reservations) {
    const house = houseOf(reservation.propertyId);
    if (!house || !allowed.has(house)) continue;
    if (!isConfirmedReservation(reservation.status)) continue;
    if (!isRealDay(reservation.checkIn) || !isRealDay(reservation.checkOut)) continue;
    if (!(reservation.checkOut > reservation.checkIn)) continue;
    spans.push({ house, checkIn: reservation.checkIn, checkOut: reservation.checkOut });
  }
  return spans;
}

function mergeSpans(spans: readonly StaySpan[]): StaySpan[] {
  const sorted = [...spans].sort((a, b) => a.checkIn.localeCompare(b.checkIn) || a.checkOut.localeCompare(b.checkOut));
  const merged: StaySpan[] = [];
  for (const span of sorted) {
    const last = merged[merged.length - 1];
    if (!last || span.checkIn > last.checkOut) {
      merged.push({ ...span });
      continue;
    }
    if (span.checkOut > last.checkOut) last.checkOut = span.checkOut;
  }
  return merged;
}

function bookedNights(spans: readonly StaySpan[], house: DemandHouseId, today: string, horizonEnd: string): Set<string> {
  const booked = new Set<string>();
  for (const span of spans) {
    if (span.house !== house) continue;
    const start = span.checkIn > today ? span.checkIn : today;
    const end = span.checkOut < horizonEnd ? span.checkOut : horizonEnd;
    for (const night of listNights(start, end)) booked.add(night);
  }
  return booked;
}

function findOrphanGaps(
  spans: readonly StaySpan[],
  house: DemandHouseId,
  today: string,
  horizonEnd: string,
  horizonDays: number,
): OrphanGap[] {
  const merged = mergeSpans(spans.filter((span) => span.house === house));
  const gaps: OrphanGap[] = [];
  for (let index = 0; index < merged.length - 1; index += 1) {
    const previous = merged[index];
    const next = merged[index + 1];
    if (!previous || !next) continue;
    const nightsIso = listNights(previous.checkOut, next.checkIn);
    if (nightsIso.length < ORPHAN_MIN_NIGHTS || nightsIso.length > ORPHAN_MAX_NIGHTS) continue;
    if (nightsIso.some((night) => night < today || night >= horizonEnd)) continue;
    const season = seasonForNights(nightsIso);
    const checkIn = nightsIso[0] ?? previous.checkOut;
    const pressure = season?.pressure ?? OFF_PEAK_PRESSURE;
    gaps.push({
      id: `orphan:${house}:${checkIn}`,
      house,
      houseName: DEMAND_HOUSE_LABEL[house],
      checkIn,
      checkOut: next.checkIn,
      nights: nightsIso.length,
      nightsIso,
      windowId: season?.id ?? null,
      windowName: season?.name ?? null,
      score: orphanScore(pressure, daysUntil(today, checkIn), nightsIso.length, horizonDays),
      coversPeakWeekend: coversFridayAndSaturday(nightsIso),
      reason: season
        ? `${nightWord(nightsIso.length)} open between confirmed stays during ${season.name}.`
        : `${nightWord(nightsIso.length)} open between confirmed stays, outside the recurring peaks.`,
      action: ORPHAN_ACTION,
    });
  }
  return gaps;
}

function findOpenPeakWeekends(
  booked: ReadonlySet<string>,
  orphanGaps: readonly OrphanGap[],
  house: DemandHouseId,
  today: string,
  horizonEnd: string,
  horizonDays: number,
): OpenPeakWeekend[] {
  const weekends: OpenPeakWeekend[] = [];
  let cursor = today;
  while (cursor < horizonEnd) {
    if (weekdayIndex(cursor) === 5) {
      const saturday = addDays(cursor, 1);
      const season = seasonForNights([cursor, saturday]);
      if (saturday < horizonEnd && season && !booked.has(cursor) && !booked.has(saturday)) {
        const nightsIso = [cursor, saturday];
        weekends.push({
          id: `weekend:${house}:${cursor}`,
          house,
          houseName: DEMAND_HOUSE_LABEL[house],
          checkIn: cursor,
          checkOut: addDays(cursor, 2),
          nights: 2,
          nightsIso,
          windowId: season.id,
          windowName: season.name,
          score: weekendScore(season.pressure, daysUntil(today, cursor), horizonDays),
          coversPeakWeekend: true,
          coveredByOrphan: orphanGaps.some(
            (gap) => gap.house === house && gap.nightsIso.includes(cursor) && gap.nightsIso.includes(saturday),
          ),
          reason: `Open Friday and Saturday during ${season.name}.`,
          action: WEEKEND_ACTION,
        });
      }
    }
    cursor = addDays(cursor, 1);
  }
  return weekends;
}

function rankOpportunities(orphanGaps: readonly OrphanGap[], weekends: readonly OpenPeakWeekend[]): DemandOpportunity[] {
  const fromOrphans: DemandOpportunity[] = orphanGaps.map((gap) => ({
    id: gap.id,
    kind: 'orphan-gap',
    house: gap.house,
    houseName: gap.houseName,
    checkIn: gap.checkIn,
    checkOut: gap.checkOut,
    nights: gap.nights,
    nightsIso: gap.nightsIso,
    windowId: gap.windowId,
    windowName: gap.windowName,
    score: gap.score,
    coversPeakWeekend: gap.coversPeakWeekend,
    reason: gap.reason,
    action: gap.action,
  }));
  const fromWeekends: DemandOpportunity[] = weekends
    .filter((weekend) => !weekend.coveredByOrphan)
    .map((weekend) => ({
      id: weekend.id,
      kind: 'open-peak-weekend',
      house: weekend.house,
      houseName: weekend.houseName,
      checkIn: weekend.checkIn,
      checkOut: weekend.checkOut,
      nights: weekend.nights,
      nightsIso: weekend.nightsIso,
      windowId: weekend.windowId,
      windowName: weekend.windowName,
      score: weekend.score,
      coversPeakWeekend: true,
      reason: weekend.reason,
      action: weekend.action,
    }));
  return [...fromOrphans, ...fromWeekends].sort(compareOpportunities);
}

function seasonForNights(nights: readonly string[]): DemandWindow | null {
  const counts = new Map<string, { season: DemandWindow; count: number }>();
  for (const night of nights) {
    const season = recurringWindowForNight(night);
    if (!season) continue;
    const row = counts.get(season.id);
    if (row) row.count += 1;
    else counts.set(season.id, { season, count: 1 });
  }
  let best: { season: DemandWindow; count: number } | null = null;
  for (const row of counts.values()) {
    if (!best || row.count > best.count || (row.count === best.count && row.season.pressure > best.season.pressure)) {
      best = row;
    }
  }
  return best?.season ?? null;
}

function coversFridayAndSaturday(nights: readonly string[]): boolean {
  const have = new Set(nights);
  return nights.some((night) => weekdayIndex(night) === 5 && have.has(addDays(night, 1)));
}

function orphanScore(pressure: number, daysOut: number, nights: number, horizonDays: number): number {
  const soon = Math.max(0, horizonDays - daysOut);
  const tight = (ORPHAN_MAX_NIGHTS + 1 - nights) * TIGHT_NIGHT_WEIGHT;
  const band = pressure > OFF_PEAK_PRESSURE ? PEAK_ORPHAN_BAND : 0;
  return band + pressure * PEAK_ORPHAN_WEIGHT + soon + tight;
}

function weekendScore(pressure: number, daysOut: number, horizonDays: number): number {
  const soon = Math.max(0, horizonDays - daysOut);
  return PEAK_WEEKEND_BAND + pressure * PEAK_WEEKEND_WEIGHT + soon;
}

function byCheckIn<T extends { checkIn: string; house: DemandHouseId }>(a: T, b: T): number {
  if (a.checkIn !== b.checkIn) return a.checkIn < b.checkIn ? -1 : 1;
  return houseOrder(a.house) - houseOrder(b.house);
}

function byScore<T extends { score: number; checkIn: string; house: DemandHouseId }>(a: T, b: T): number {
  if (b.score !== a.score) return b.score - a.score;
  return byCheckIn(a, b);
}

function compareOpportunities(a: DemandOpportunity, b: DemandOpportunity): number {
  const scored = byScore(a, b);
  if (scored !== 0) return scored;
  if (a.kind !== b.kind) return a.kind === 'orphan-gap' ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function selectedHouses(report: DemandCalendarReport, house: DemandHouseFilter): DemandHouseId[] {
  if (house !== 'all' && report.houses.includes(house)) return [house];
  return [...report.houses];
}
