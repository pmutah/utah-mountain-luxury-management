/**
 * Read-only rate-guardrail audit for the owner desk.
 *
 * Prices come from `nightAsk`, the published River part table, and the rows the caller supplies.
 * An empty calendar stays empty. This module never posts, approves, or stores a rate.
 */

import { calendarAheadLine } from './booked-nights';
import { houseFacts, houseProfile } from './house-catalog';
import { addDays, isRealDay, isWeekendNight } from './market/dates';
import { eventNameOn } from './market/events';
import { arrivalMinNights, nightAsk } from './market/rates';
import { riverHolidayNights, riverSeasonOn } from './market/seasons';
import type { HouseId } from './market/types';
import type { RateWeekCalendar } from './rate-week';
import { PUBLISHED_UNIT_RATES } from './river-unit-rates';
import { RIVER_UNIT_DETAIL } from './river-units';

export const RATE_GUARDRAIL_SUMMARY_TITLE = 'Rate Guardrails Audit Summary';

export const NO_LIVE_RATE_CALENDAR = 'No live rate calendar loaded';

const READ_ONLY_LINE = 'Read-only. Nothing is raised. Nothing is posted.';

const LOADED_NOTE = 'Rate calendar loaded.';

/** Arrival dates in `market/rates.ts` (`PLAYOFF_TWO_NIGHT_ARRIVALS` and the Christmas window). */
const PLAYOFF_ARRIVALS = ['2026-12-17', '2026-12-18'] as const;

const CHRISTMAS_ARRIVAL = '2026-12-19';

/** June 15 sits in the June and July band in `riverSeasonOn`, outside the holiday windows. */
const JUNE_PEAK_DAY = '2026-06-15';

/** First night the River card is offered. Used only to read the floor when the caller named no River date. */
const RIVER_OPEN = '2026-11-01';

const HOUSE_ORDER = ['river', 'ranch', 'lindon'] as const;

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export type RiverWingKey = 'main' | 'rec' | 'garage';

const WING_KEYS = ['main', 'rec', 'garage'] as const;

const WING_UNIT = {
  main: 'main-lodge',
  rec: 'recreation-wing',
  garage: 'garage-suite',
} as const;

export type GuardrailAsk = {
  house: HouseId;
  date: string;
  /** Guest nightly in dollars. */
  guest: number;
  wing?: RiverWingKey | 'whole';
  /** Proposed stay length, when the caller knows it. */
  stayNights?: number;
};

export type RateGuardrailAuditInput = {
  calendar?: RateWeekCalendar | null;
  hideLindon?: boolean;
  /** Proposed or observed guest nightlies. Omitted rows are not filled in from other nights. */
  asks?: readonly GuardrailAsk[] | null;
  /** Observed wing guest nightlies. A null wing is unset, not zero. */
  wingNightly?: Partial<Record<RiverWingKey, number | null>> | null;
  /** Observed whole-house guest nightly. Omit to use the published card on supplied River nights. */
  wholeGuest?: number | null;
};

export type GuardrailStatus = 'clear' | 'floor' | 'minimum' | 'no-nights';

export type GuardrailAlert = {
  id: string;
  house: HouseId;
  severity: 'floor' | 'hierarchy' | 'minimum' | 'closed' | 'invalid';
  date: string | null;
  message: string;
};

export type HouseGuardrail = {
  house: HouseId;
  label: string;
  tagline: string;
  sleeps: string;
  status: GuardrailStatus;
  statusLabel: string;
  bookedLine: string;
  spreadRatio: number | null;
  spreadLabel: string;
  floorLine: string;
  floorViolations: number;
  alerts: GuardrailAlert[];
  reminders: string[];
};

export type WingQuote = {
  key: RiverWingKey;
  name: string;
  nightly: number | null;
  source: 'published' | 'supplied' | 'unset';
};

export type WingStatus = 'holds' | 'short' | 'unset' | 'no-whole-ask' | 'no-calendar';

export type WingSanity = {
  status: WingStatus;
  statusLabel: string;
  wings: WingQuote[];
  sum: number | null;
  wholeGuest: number | null;
  floorGuest: number | null;
  wholeSource: 'published' | 'supplied' | 'none';
  wholeDate: string | null;
  message: string;
};

export type PeakReminder = {
  id: string;
  name: string;
  kind: 'holiday' | 'peak' | 'playoff';
  minNights: number;
  onCalendar: boolean;
  detail: string;
};

export type RateGuardrailAudit = {
  hideLindon: boolean;
  empty: boolean;
  note: string;
  houses: HouseGuardrail[];
  alerts: GuardrailAlert[];
  wings: WingSanity;
  peaks: PeakReminder[];
  summary: string;
};

type PricedNight = {
  date: string;
  guest: number;
  floorGuest: number;
  source: 'proposed' | 'published';
  weekend: boolean;
  holds: boolean;
};

type WholeQuote = {
  guest: number | null;
  source: 'published' | 'supplied' | 'none';
  origin: 'override' | 'asks' | 'published' | 'none';
  date: string | null;
};

type HouseDraft = {
  house: HouseId;
  priced: PricedNight[];
  alerts: GuardrailAlert[];
  reminders: string[];
  taken: string[];
  closed: string[];
};

const STATUS_LABEL: Record<GuardrailStatus, string> = {
  clear: 'Holds the floor',
  floor: 'Below the floor',
  minimum: 'Shorter than the minimum',
  'no-nights': 'No nights to audit',
};

const WING_STATUS_LABEL: Record<WingStatus, string> = {
  holds: 'Whole house holds the wings',
  short: 'Whole house is short of the wings or the floor',
  unset: 'A wing nightly is unset',
  'no-whole-ask': 'No whole-house ask to compare',
  'no-calendar': NO_LIVE_RATE_CALENDAR,
};

export function visibleGuardrailHouses(hideLindon?: boolean): HouseId[] {
  if (hideLindon === true) return ['river', 'ranch'];
  return [...HOUSE_ORDER];
}

function dollars(value: number): string {
  return `$${Math.round(value)}`;
}

function positiveInt(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (rounded < 1 || rounded > 100_000) return null;
  return rounded;
}

function stayLength(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (rounded < 1 || rounded > 366) return null;
  return rounded;
}

function isWing(value: unknown): value is RiverWingKey {
  return value === 'main' || value === 'rec' || value === 'garage';
}

function uniqueDays(values: readonly string[] | undefined): string[] {
  const seen = new Set<string>();
  for (const value of values ?? []) {
    if (typeof value === 'string' && isRealDay(value)) seen.add(value);
  }
  return [...seen].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function listFor(
  calendar: RateWeekCalendar | null | undefined,
  field: 'taken' | 'closed',
  house: HouseId,
): string[] {
  if (!calendar) return [];
  const bag = calendar[field];
  if (!bag || typeof bag !== 'object') return [];
  const list = bag[house];
  return Array.isArray(list) ? uniqueDays(list) : [];
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

function mentionsLindon(text: string): boolean {
  return /lindon/i.test(text);
}

function scrubSummary(summary: string, hideLindon: boolean): string {
  if (!hideLindon) return summary;
  return summary
    .split('\n')
    .filter((line) => !mentionsLindon(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

function normalizeAsks(asks: readonly GuardrailAsk[] | null | undefined, houses: readonly HouseId[]): GuardrailAsk[] {
  if (!asks) return [];
  const visible = new Set<HouseId>(houses);
  const out: GuardrailAsk[] = [];
  for (const row of asks) {
    if (!row || typeof row !== 'object') continue;
    if (!visible.has(row.house) || !isRealDay(row.date)) continue;
    if (row.wing != null && row.wing !== 'whole' && !isWing(row.wing)) continue;
    const nights = stayLength(row.stayNights);
    out.push({
      house: row.house,
      date: row.date,
      guest: row.guest,
      ...(row.wing === 'whole' || isWing(row.wing) ? { wing: row.wing } : {}),
      ...(nights != null ? { stayNights: nights } : {}),
    });
  }
  return out;
}

function isWholeAsk(row: GuardrailAsk): boolean {
  return row.wing == null || row.wing === 'whole';
}

function wingName(key: RiverWingKey): string {
  const id = WING_UNIT[key];
  return RIVER_UNIT_DETAIL.find((unit) => unit.id === id)?.name ?? id;
}

function houseSleeps(house: HouseId): string {
  return houseFacts(house).find((fact) => fact.label === 'Guests')?.value ?? '';
}

function nightsOfStay(checkIn: string, count: number): string[] {
  const dates: string[] = [];
  let cursor = checkIn;
  for (let index = 0; index < count; index += 1) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

function markWindow(detail: string, onCalendar: boolean): string {
  if (!onCalendar) return detail;
  return `${detail} This calendar includes that window.`;
}

function configuredPeaks(dates: readonly string[]): PeakReminder[] {
  const peaks: PeakReminder[] = [];
  for (const holiday of riverHolidayNights()) {
    const onCalendar = dates.some((iso) => {
      const season = riverSeasonOn(iso);
      return season.holiday && season.name === holiday.name;
    });
    peaks.push({
      id: `holiday:${holiday.name}`,
      name: holiday.name,
      kind: 'holiday',
      minNights: holiday.nights,
      onCalendar,
      detail: markWindow(`${holiday.name}: ${holiday.nights}-night minimum on the published rate card.`, onCalendar),
    });
  }
  const june = riverSeasonOn(JUNE_PEAK_DAY);
  const juneOn = dates.some((iso) => riverSeasonOn(iso).name === june.name);
  peaks.push({
    id: `peak:${june.name}`,
    name: june.name,
    kind: 'peak',
    minNights: june.minWeekend,
    onCalendar: juneOn,
    detail: markWindow(
      `${june.name}: ${june.minWeekend}-night weekend minimum and ${june.minWeekday}-night midweek minimum on the published rate card.`,
      juneOn,
    ),
  });
  const playoffNights = arrivalMinNights('river', PLAYOFF_ARRIVALS[0], [PLAYOFF_ARRIVALS[0]]);
  const holidayNights = arrivalMinNights('river', CHRISTMAS_ARRIVAL, [CHRISTMAS_ARRIVAL]);
  const playoffOn = dates.some((iso) => iso === PLAYOFF_ARRIVALS[0] || iso === PLAYOFF_ARRIVALS[1]);
  peaks.push({
    id: 'playoff:river',
    name: 'Playoff weekend',
    kind: 'playoff',
    minNights: playoffNights,
    onCalendar: playoffOn,
    detail: markWindow(
      `River arrivals on ${PLAYOFF_ARRIVALS[0]} and ${PLAYOFF_ARRIVALS[1]}: ${playoffNights}-night minimum on the published rate card. An arrival on ${CHRISTMAS_ARRIVAL} keeps a ${holidayNights}-night minimum.`,
      playoffOn,
    ),
  });
  return peaks;
}

function seasonReminders(house: HouseId, label: string, dates: readonly string[]): { lines: string[]; names: string[] } {
  if (house !== 'river') {
    const lines: string[] = [];
    for (const date of dates) {
      const card = nightAsk(house, date);
      if (card.closed || (card.minNights <= 1 && !card.lock)) continue;
      const holiday = card.lock ? ' The holiday rate stays.' : '';
      lines.push(`${label} ${date}: ${card.minNights}-night minimum.${holiday}`);
    }
    return { lines, names: [] };
  }
  const buckets = new Map<string, { holiday: boolean; minWeekend: number; minWeekday: number }>();
  for (const date of dates) {
    if (nightAsk(house, date).closed) continue;
    const season = riverSeasonOn(date);
    if (!buckets.has(season.name)) {
      buckets.set(season.name, {
        holiday: season.holiday,
        minWeekend: season.minWeekend,
        minWeekday: season.minWeekday,
      });
    }
  }
  const lines: string[] = [];
  const names: string[] = [];
  for (const [name, bucket] of buckets) {
    names.push(name);
    const holiday = bucket.holiday ? ' The holiday rate stays.' : '';
    lines.push(
      `${label}: ${name} on this calendar keeps a ${bucket.minWeekend}-night weekend minimum and a ${bucket.minWeekday}-night midweek minimum.${holiday}`,
    );
  }
  return { lines, names };
}

function eventReminder(label: string, dates: readonly string[], seasonNames: readonly string[]): string | null {
  const names: string[] = [];
  for (const date of dates) {
    const name = eventNameOn(date);
    if (!name || seasonNames.includes(name) || names.includes(name)) continue;
    names.push(name);
  }
  if (names.length === 0) return null;
  return `${label}: named events on this calendar are ${joinNames(names)}. Nothing extra is added for an event.`;
}

function spreadOf(priced: readonly PricedNight[]): { ratio: number | null; label: string } {
  if (priced.length === 0) {
    return { ratio: null, label: 'No nightly asks were on this calendar for a weekend and midweek comparison.' };
  }
  const weekend = priced.filter((row) => row.weekend).map((row) => row.guest);
  const weekday = priced.filter((row) => !row.weekend).map((row) => row.guest);
  if (weekend.length === 0 || weekday.length === 0) {
    return {
      ratio: null,
      label: 'Weekend versus midweek spread needs both kinds of nights on this calendar. The missing side was not filled in.',
    };
  }
  const weekendGuest = weekend.reduce((total, value) => total + value, 0) / weekend.length;
  const weekdayGuest = weekday.reduce((total, value) => total + value, 0) / weekday.length;
  if (weekdayGuest <= 0) {
    return {
      ratio: null,
      label: 'Weekend versus midweek spread needs both kinds of nights on this calendar. The missing side was not filled in.',
    };
  }
  const ratio = Math.round((weekendGuest / weekdayGuest) * 100) / 100;
  return {
    ratio,
    label: `Weekend versus midweek spread is ${ratio.toFixed(2)}. Weekend guest averages ${dollars(weekendGuest)} and midweek guest averages ${dollars(weekdayGuest)}, from nights on this calendar.`,
  };
}

function floorLine(violations: number, priced: number): string {
  if (violations === 1) return '1 ask is below the published floor.';
  if (violations > 1) return `${violations} asks are below the published floor.`;
  if (priced === 0) return 'No nightly ask was on this calendar to compare with the floor.';
  return 'Every ask on this calendar holds the published floor.';
}

function statusFor(alerts: readonly GuardrailAlert[], priced: number): GuardrailStatus {
  if (alerts.some((alert) => alert.severity === 'floor')) return 'floor';
  if (alerts.some((alert) => alert.severity === 'minimum')) return 'minimum';
  if (priced === 0) return 'no-nights';
  return 'clear';
}

function bookedLine(taken: readonly string[], closed: readonly string[], calendarPresent: boolean): string {
  if (!calendarPresent) return 'No occupancy calendar was supplied for this house.';
  if (taken.length === 0 && closed.length === 0) return 'No occupancy dates were supplied for this house.';
  return calendarAheadLine(taken, closed);
}

function buildDraft(house: HouseId, taken: readonly string[], closed: readonly string[], asks: readonly GuardrailAsk[]): HouseDraft {
  const label = HOUSE_LABEL[house];
  const alerts: GuardrailAlert[] = [];
  const occupancy = uniqueDays([...taken, ...closed]);
  const watched = uniqueDays([...occupancy, ...asks.map((row) => row.date)]);
  const wholeAsks = asks.filter(isWholeAsk);
  const priced: PricedNight[] = [];

  const pushInvalid = (date: string) => {
    alerts.push({
      id: `invalid:${house}:${date}:${alerts.length}`,
      house,
      severity: 'invalid',
      date,
      message: `${label} ${date}: that figure is not a nightly ask, so it was not compared with the floor.`,
    });
  };

  if (wholeAsks.length > 0) {
    for (const row of wholeAsks) {
      const guest = positiveInt(row.guest);
      if (guest == null) {
        pushInvalid(row.date);
        continue;
      }
      const card = nightAsk(house, row.date);
      priced.push({
        date: row.date,
        guest,
        floorGuest: card.floorGuest,
        source: 'proposed',
        weekend: isWeekendNight(row.date),
        holds: guest >= card.floorGuest,
      });
      const nights = stayLength(row.stayNights);
      if (nights != null) {
        const minimum = arrivalMinNights(house, row.date, nightsOfStay(row.date, nights));
        if (nights < minimum) {
          alerts.push({
            id: `minimum:${house}:${row.date}:${alerts.length}`,
            house,
            severity: 'minimum',
            date: row.date,
            message: `${label} ${row.date}: a ${nights}-night stay is shorter than the ${minimum}-night minimum.`,
          });
        }
      }
    }
  } else {
    for (const date of occupancy) {
      const card = nightAsk(house, date);
      if (card.closed) continue;
      priced.push({
        date,
        guest: card.guest,
        floorGuest: card.floorGuest,
        source: 'published',
        weekend: isWeekendNight(date),
        holds: card.guest >= card.floorGuest,
      });
    }
  }

  for (const row of asks) {
    if (isWholeAsk(row)) continue;
    if (positiveInt(row.guest) == null) pushInvalid(row.date);
  }

  for (const row of priced) {
    if (row.holds) continue;
    alerts.push({
      id: `floor:${house}:${row.date}:${row.guest}:${alerts.length}`,
      house,
      severity: 'floor',
      date: row.date,
      message: `${label} ${row.date}: ${row.source} guest ${dollars(row.guest)} is below the published floor of ${dollars(row.floorGuest)}.`,
    });
  }

  for (const date of watched) {
    if (!nightAsk(house, date).closed) continue;
    alerts.push({
      id: `closed:${house}:${date}`,
      house,
      severity: 'closed',
      date,
      message: `${label} ${date}: the rate card does not offer this night yet.`,
    });
  }

  const season = seasonReminders(house, label, watched);
  const eventLine = eventReminder(label, watched, season.names);
  const reminders = eventLine ? [...season.lines, eventLine] : season.lines;

  return { house, priced, alerts, reminders, taken: [...taken], closed: [...closed] };
}

function wingOverride(
  map: RateGuardrailAuditInput['wingNightly'],
  key: RiverWingKey,
): { present: boolean; value: number | null } {
  if (!map || typeof map !== 'object' || !Object.hasOwn(map, key)) return { present: false, value: null };
  return { present: true, value: positiveInt(map[key]) };
}

function resolveWing(key: RiverWingKey, map: RateGuardrailAuditInput['wingNightly'], asks: readonly GuardrailAsk[]): WingQuote {
  const name = wingName(key);
  const override = wingOverride(map, key);
  if (override.present) {
    return { key, name, nightly: override.value, source: override.value == null ? 'unset' : 'supplied' };
  }
  const rows = asks.filter((row) => row.house === 'river' && row.wing === key);
  if (rows.length > 0) {
    const supplied = rows.map((row) => positiveInt(row.guest)).filter((value): value is number => value != null);
    if (supplied.length === 0) return { key, name, nightly: null, source: 'unset' };
    return { key, name, nightly: Math.min(...supplied), source: 'supplied' };
  }
  const published = positiveInt(PUBLISHED_UNIT_RATES[WING_UNIT[key]].nightly);
  return { key, name, nightly: published, source: published == null ? 'unset' : 'published' };
}

function sumWings(wings: readonly WingQuote[]): number | null {
  let total = 0;
  for (const wing of wings) {
    if (wing.nightly == null) return null;
    total += wing.nightly;
  }
  return total;
}

function riverFloorGuest(dates: readonly string[]): number {
  const open = dates.find((iso) => isRealDay(iso) && !nightAsk('river', iso).closed);
  const any = open ?? dates.find((iso) => isRealDay(iso)) ?? RIVER_OPEN;
  return nightAsk('river', any).floorGuest;
}

function resolveWhole(override: number | null, rows: readonly PricedNight[]): WholeQuote {
  if (override != null) return { guest: override, source: 'supplied', origin: 'override', date: null };
  if (rows.length === 0) return { guest: null, source: 'none', origin: 'none', date: null };
  const lowest = rows.reduce((best, row) => (row.guest < best.guest ? row : best));
  if (lowest.source === 'published') {
    return { guest: lowest.guest, source: 'published', origin: 'published', date: lowest.date };
  }
  return { guest: lowest.guest, source: 'supplied', origin: 'asks', date: lowest.date };
}

function wingVerdict(whole: WholeQuote, sum: number, floor: number): string {
  const guest = whole.guest ?? 0;
  const ask = `Whole-house guest ${dollars(guest)} (${whole.source})`;
  const when =
    whole.origin === 'published' && whole.date
      ? ` Lowest open night on this calendar: ${whole.date}.`
      : whole.origin === 'asks' && whole.date
        ? ` Lowest supplied night: ${whole.date}.`
        : '';
  if (guest < sum && guest < floor) {
    return `${ask} is below the wing sum of ${dollars(sum)} and the published floor of ${dollars(floor)}.${when}`;
  }
  if (guest < sum) {
    return `${ask} is below the wing sum of ${dollars(sum)}. The published floor of ${dollars(floor)} holds.${when}`;
  }
  if (guest < floor) {
    return `${ask} is at or above the wing sum of ${dollars(sum)} and below the published floor of ${dollars(floor)}.${when}`;
  }
  return `${ask} holds the wing sum of ${dollars(sum)} and the published floor of ${dollars(floor)}.${when}`;
}

function buildWings(
  map: RateGuardrailAuditInput['wingNightly'],
  asks: readonly GuardrailAsk[],
  riverRows: readonly PricedNight[],
  riverDates: readonly string[],
  override: number | null,
): WingSanity {
  const wings = WING_KEYS.map((key) => resolveWing(key, map, asks));
  const sum = sumWings(wings);
  const floorGuest = riverFloorGuest(riverDates);
  const whole = resolveWhole(override, riverRows);
  let status: WingStatus;
  let message: string;
  if (wings.some((wing) => wing.nightly == null)) {
    status = 'unset';
    message = 'A River wing has no nightly, so the wing sum was not invented and the whole house was not judged against the parts.';
  } else if (whole.guest == null || sum == null) {
    status = 'no-whole-ask';
    message =
      sum == null
        ? 'No River whole-house ask was supplied, so it was not compared.'
        : `The wing sum is ${dollars(sum)}. The published floor is ${dollars(floorGuest)}. No River whole-house ask was supplied, so it was not compared.`;
  } else if (whole.guest < sum || whole.guest < floorGuest) {
    status = 'short';
    message = wingVerdict(whole, sum, floorGuest);
  } else {
    status = 'holds';
    message = wingVerdict(whole, sum, floorGuest);
  }
  return {
    status,
    statusLabel: WING_STATUS_LABEL[status],
    wings,
    sum: status === 'unset' ? null : sum,
    wholeGuest: whole.guest,
    floorGuest,
    wholeSource: whole.source,
    wholeDate: whole.date,
    message,
  };
}

function finalizeHouse(draft: HouseDraft, calendarPresent: boolean): HouseGuardrail {
  const violations = draft.alerts.filter((alert) => alert.severity === 'floor').length;
  const status = statusFor(draft.alerts, draft.priced.length);
  const spread = spreadOf(draft.priced);
  return {
    house: draft.house,
    label: HOUSE_LABEL[draft.house],
    tagline: houseProfile(draft.house).tagline,
    sleeps: houseSleeps(draft.house),
    status,
    statusLabel: STATUS_LABEL[status],
    bookedLine: bookedLine(draft.taken, draft.closed, calendarPresent),
    spreadRatio: spread.ratio,
    spreadLabel: spread.label,
    floorLine: floorLine(violations, draft.priced.length),
    floorViolations: violations,
    alerts: draft.alerts,
    reminders: draft.reminders,
  };
}

function emptyWings(): WingSanity {
  return {
    status: 'no-calendar',
    statusLabel: WING_STATUS_LABEL['no-calendar'],
    wings: [],
    sum: null,
    wholeGuest: null,
    floorGuest: null,
    wholeSource: 'none',
    wholeDate: null,
    message: NO_LIVE_RATE_CALENDAR,
  };
}

function formatEmpty(peaks: readonly PeakReminder[]): string {
  return [
    RATE_GUARDRAIL_SUMMARY_TITLE,
    READ_ONLY_LINE,
    '',
    NO_LIVE_RATE_CALENDAR,
    '',
    'Configured peak minimums stay on the published rate card. They are not a live calendar.',
    ...peaks.map((peak) => `- ${peak.detail}`),
  ].join('\n');
}

function formatLoaded(houses: readonly HouseGuardrail[], wings: WingSanity, peaks: readonly PeakReminder[]): string {
  const lines = [
    RATE_GUARDRAIL_SUMMARY_TITLE,
    READ_ONLY_LINE,
    LOADED_NOTE,
    '',
    `Houses: ${joinNames(houses.map((house) => house.label))}.`,
    '',
  ];
  for (const house of houses) {
    lines.push(`${house.label} — ${house.statusLabel}`);
    if (house.tagline) lines.push(house.tagline);
    if (house.sleeps) lines.push(house.sleeps);
    lines.push(house.bookedLine);
    lines.push(house.spreadLabel);
    lines.push(house.floorLine);
    for (const alert of house.alerts) {
      if (alert.severity === 'hierarchy') continue;
      lines.push(`- ${alert.message}`);
    }
    for (const reminder of house.reminders) lines.push(`- ${reminder}`);
    lines.push('');
  }
  lines.push('River whole house and wings');
  for (const wing of wings.wings) {
    lines.push(wing.nightly == null ? `${wing.name}: unset.` : `${wing.name}: ${dollars(wing.nightly)} (${wing.source}).`);
  }
  lines.push(wings.message);
  lines.push('');
  lines.push('Peak and holiday minimums');
  for (const peak of peaks) lines.push(`- ${peak.detail}`);
  return lines.join('\n').replace(/\n+$/g, '');
}

function emptyAudit(hideLindon: boolean): RateGuardrailAudit {
  const peaks = configuredPeaks([]);
  return {
    hideLindon,
    empty: true,
    note: NO_LIVE_RATE_CALENDAR,
    houses: [],
    alerts: [],
    wings: emptyWings(),
    peaks,
    summary: scrubSummary(formatEmpty(peaks), hideLindon),
  };
}

/**
 * Audit supplied occupancy, proposed asks, and the published rate card.
 * Returns the honest empty note when nothing real was supplied. Does not mutate the input.
 */
export function auditRateGuardrails(input: RateGuardrailAuditInput = {}): RateGuardrailAudit {
  const hideLindon = input.hideLindon === true;
  const houses = visibleGuardrailHouses(hideLindon);
  const asks = normalizeAsks(input.asks, houses);
  const taken = new Map<HouseId, string[]>();
  const closed = new Map<HouseId, string[]>();
  for (const house of houses) {
    taken.set(house, listFor(input.calendar, 'taken', house));
    closed.set(house, listFor(input.calendar, 'closed', house));
  }
  const override = positiveInt(input.wholeGuest);
  const anyDate = houses.some((house) => (taken.get(house)?.length ?? 0) + (closed.get(house)?.length ?? 0) > 0);
  if (!anyDate && asks.length === 0 && override == null) return emptyAudit(hideLindon);

  const drafts = houses.map((house) =>
    buildDraft(
      house,
      taken.get(house) ?? [],
      closed.get(house) ?? [],
      asks.filter((row) => row.house === house),
    ),
  );
  const river = drafts.find((draft) => draft.house === 'river');
  const riverDates = uniqueDays([
    ...(taken.get('river') ?? []),
    ...(closed.get('river') ?? []),
    ...asks.filter((row) => row.house === 'river').map((row) => row.date),
  ]);
  const wings = buildWings(input.wingNightly, asks, river?.priced ?? [], riverDates, override);
  if (river && override != null && wings.floorGuest != null && override < wings.floorGuest) {
    river.alerts.push({
      id: 'floor:river:whole',
      house: 'river',
      severity: 'floor',
      date: null,
      message: `${HOUSE_LABEL.river} whole-house guest ${dollars(override)} is below the published floor of ${dollars(wings.floorGuest)}.`,
    });
  }
  if (river && wings.status === 'short') {
    river.alerts.push({
      id: 'hierarchy:river',
      house: 'river',
      severity: 'hierarchy',
      date: wings.wholeDate,
      message: wings.message,
    });
  }
  const calendarPresent = input.calendar != null;
  const houseRows = drafts.map((draft) => finalizeHouse(draft, calendarPresent));
  const peaks = configuredPeaks(riverDates);
  const summary = scrubSummary(formatLoaded(houseRows, wings, peaks), hideLindon);
  return {
    hideLindon,
    empty: false,
    note: LOADED_NOTE,
    houses: houseRows,
    alerts: houseRows.flatMap((house) => house.alerts),
    wings,
    peaks,
    summary,
  };
}
