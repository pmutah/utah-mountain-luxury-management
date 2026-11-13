/**
 * The checkout calendar on the cleaner's link.
 *
 * Days come from the same turnover list as the 14-day job list, looked at 60 days out. A day with no
 * checkout stays blank. Guest names are not copied onto a day, because this page never shows who is leaving.
 */
import { addDays, isRealDay, weekdayIndex } from './market/dates';
import type { HouseId } from './market/types';

export const CLEAN_CALENDAR_DAYS = 60;

const HOUSES = new Set<HouseId>(['ranch', 'lindon', 'river']);

export type CalendarCheckout = {
  house: HouseId;
  checkout: string;
};

export type CalendarCell = {
  iso: string;
  /** False for a day of the month that sits outside the 60-day window. Those days stay blank. */
  inWindow: boolean;
  houses: HouseId[];
};

export type CalendarMonth = {
  /** YYYY-MM */
  month: string;
  weeks: Array<Array<CalendarCell | null>>;
};

function isHouse(value: string): value is HouseId {
  return HOUSES.has(value as HouseId);
}

/**
 * Checkout days from a turnover list. The list is whatever `buildTurnovers` already built. This only
 * keeps the house and the day, and only inside the window.
 */
export function upcomingCheckouts(
  turns: readonly { house: string; checkout: string }[],
  from: string,
  days = CLEAN_CALENDAR_DAYS,
): CalendarCheckout[] {
  if (!isRealDay(from) || days < 1) return [];
  const until = addDays(from, days);
  const seen = new Set<string>();
  const out: CalendarCheckout[] = [];
  for (const turn of turns) {
    if (!isHouse(turn.house) || !isRealDay(turn.checkout)) continue;
    if (turn.checkout < from || turn.checkout > until) continue;
    const key = `${turn.house}:${turn.checkout}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ house: turn.house, checkout: turn.checkout });
  }
  return out.sort((a, b) => a.checkout.localeCompare(b.checkout) || a.house.localeCompare(b.house));
}

function monthAfter(month: string): string {
  const [year, raw] = month.split('-').map(Number);
  if (!year || !raw) return month;
  return raw === 12 ? `${year + 1}-01` : `${year}-${String(raw + 1).padStart(2, '0')}`;
}

function daysInMonth(month: string): number {
  const [year, raw] = month.split('-').map(Number);
  return new Date(Date.UTC(year!, raw!, 0)).getUTCDate();
}

/**
 * A month grid for the window. Days outside the window, and days with no checkout, have no houses.
 * Padding cells are null so the first of the month sits on its weekday.
 */
export function calendarMonths(
  from: string,
  days: number,
  marks: readonly CalendarCheckout[],
): CalendarMonth[] {
  if (!isRealDay(from) || days < 1) return [];
  const until = addDays(from, days);
  const byDay = new Map<string, HouseId[]>();
  for (const mark of marks) {
    if (mark.checkout < from || mark.checkout > until) continue;
    const list = byDay.get(mark.checkout) ?? [];
    if (!list.includes(mark.house)) list.push(mark.house);
    list.sort();
    byDay.set(mark.checkout, list);
  }
  const months: string[] = [];
  let cursor = from.slice(0, 7);
  const last = until.slice(0, 7);
  while (cursor <= last && months.length < 4) {
    months.push(cursor);
    cursor = monthAfter(cursor);
  }
  return months.map((month) => {
    const count = daysInMonth(month);
    const cells: Array<CalendarCell | null> = Array.from({ length: weekdayIndex(`${month}-01`) }, () => null);
    for (let day = 1; day <= count; day += 1) {
      const iso = `${month}-${String(day).padStart(2, '0')}`;
      const inWindow = iso >= from && iso <= until;
      cells.push({ iso, inWindow, houses: inWindow ? (byDay.get(iso) ?? []) : [] });
    }
    while (cells.length % 7 !== 0) cells.push(null);
    const weeks: Array<Array<CalendarCell | null>> = [];
    for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
    return { month, weeks };
  });
}
