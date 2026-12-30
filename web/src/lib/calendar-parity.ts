/**
 * Read-only calendar parity for Ranch, River, and Lindon.
 *
 * Confirmed stays and stays with a blank status are active. Cancelled, declined,
 * and blocked non-guest rows are ignored. Checkout morning is free: sharing that
 * date is a same-day turnaround, not a double-booking. On the River House, main,
 * rec, and garage may sell the same night; a whole-house stay occupies every wing.
 * Lindon drops out of the risks and the alert brief when hideLindon is set.
 * The brief never carries rates, entry details, or contact numbers.
 */
import { riverCombo } from './stay-properties';
import type { Reservation } from './api';
import { addDays, isRealDay } from './market/dates';

export const CALENDAR_HOUSES = ['ranch', 'river', 'lindon'] as const;
export type CalendarHouse = (typeof CALENDAR_HOUSES)[number];

export const RIVER_WINGS = ['main', 'rec', 'garage'] as const;
export type RiverWing = (typeof RIVER_WINGS)[number];

export const CALENDAR_HOUSE_LABEL: Record<CalendarHouse, string> = {
  ranch: 'Ranch House',
  river: 'River House',
  lindon: 'Lindon House',
};

export const RIVER_WING_LABEL: Record<RiverWing, string> = {
  main: 'Main lodge',
  rec: 'Rec wing',
  garage: 'Garage suite',
};

/** A stay longer than this many nights is a date anomaly. Thirty nights is still ordinary. */
export const LONG_STAY_NIGHTS = 30;

export const CALENDAR_PARITY_BRIEF_TITLE = 'Calendar Parity & Turnaround Alert Brief';

export type HouseFilter = 'all' | CalendarHouse;
export type RiskTiming = 'past' | 'today' | 'upcoming';
export type SpaAlert = 'hot-tub-sauna' | 'hot-tub' | 'none';
export type AnomalyKind = 'date-order' | 'long-stay' | 'missing-channel';

export type CalendarParityOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type StaySnapshot = {
  id: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  channel: string;
  wholeHouse: boolean;
  wings: RiverWing[];
};

export type OverlapCollision = {
  id: string;
  severity: 'P0';
  kind: 'overlap';
  house: CalendarHouse;
  wings: RiverWing[];
  wholeVersusWing: boolean;
  nights: number;
  firstNight: string;
  lastNight: string;
  left: StaySnapshot;
  right: StaySnapshot;
  timing: RiskTiming | null;
  summary: string;
};

export type TightTurnaround = {
  id: string;
  severity: 'P1';
  kind: 'turnaround';
  house: CalendarHouse;
  wings: RiverWing[];
  wholeHouse: boolean;
  date: string;
  departing: StaySnapshot;
  arriving: StaySnapshot;
  spa: SpaAlert;
  timing: RiskTiming | null;
  summary: string;
};

export type DateAnomaly = {
  id: string;
  severity: 'P2';
  kind: AnomalyKind;
  house: CalendarHouse;
  stay: StaySnapshot;
  nights: number | null;
  timing: RiskTiming | null;
  summary: string;
};

export type CalendarParityReport = {
  hideLindon: boolean;
  todayIso: string | null;
  houses: CalendarHouse[];
  scanned: number;
  scannedByHouse: Record<CalendarHouse, number>;
  collisions: OverlapCollision[];
  turnarounds: TightTurnaround[];
  anomalies: DateAnomaly[];
  counts: { p0: number; p1: number; p2: number };
  healthLabel: string;
  /** True when there is no P0 double-booking and no P1 same-day turnaround. */
  allClear: boolean;
  riskFree: boolean;
  brief: string;
};

const INACTIVE_STATUS = new Set([
  'cancelled',
  'canceled',
  'declined',
  'rejected',
  'blocked',
  'block',
  'owner-block',
  'maintenance',
  'unavailable',
  'closed',
  'inquiry',
  'requested',
  'request',
  'pending',
  'hold',
  'held',
  'expired',
  'draft',
]);

const BLOCK_STATUS = new Set([
  'blocked',
  'block',
  'owner-block',
  'maintenance',
  'unavailable',
  'closed',
]);

const BLOCK_SOURCE = new Set([...BLOCK_STATUS, 'calendar', 'ical', 'icalendar', 'owner']);

const WING_ALIAS: Record<string, RiverWing | 'whole'> = {
  main: 'main',
  'main-lodge': 'main',
  mainlodge: 'main',
  'river-main-lodge': 'main',
  rivermainlodge: 'main',
  rec: 'rec',
  recreation: 'rec',
  'recreation-wing': 'rec',
  recreationwing: 'rec',
  'river-recreation-wing': 'rec',
  riverrecreationwing: 'rec',
  'rec-wing': 'rec',
  recwing: 'rec',
  garage: 'garage',
  'garage-suite': 'garage',
  garagesuite: 'garage',
  'river-garage-suite': 'garage',
  rivergaragesuite: 'garage',
  whole: 'whole',
  'whole-house': 'whole',
  wholehouse: 'whole',
  entire: 'whole',
  all: 'whole',
  house: 'whole',
  river: 'whole',
};

const LEAK =
  /door\s*codes?|wi-?fi|passwords?|passcodes?|\$|(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}|\b\d{3}[-.]\d{3}[-.]\d{4}\b/i;

const KIND_ORDER: Record<AnomalyKind, number> = {
  'date-order': 0,
  'long-stay': 1,
  'missing-channel': 2,
};

type ActiveStay = {
  id: string;
  house: CalendarHouse;
  guestName: string;
  channel: string;
  checkIn: string;
  checkOut: string;
  checkInLabel: string;
  checkOutLabel: string;
  nights: number | null;
  whole: boolean;
  wings: RiverWing[];
};

export function visibleCalendarHouses(hideLindon?: boolean): CalendarHouse[] {
  if (hideLindon === true) return ['ranch', 'river'];
  return [...CALENDAR_HOUSES];
}

export function calendarHousePills(hideLindon?: boolean): Array<{ id: HouseFilter; label: string }> {
  const houses = visibleCalendarHouses(hideLindon);
  return [
    { id: 'all', label: 'All' },
    ...houses.map((id) => ({
      id,
      label: id === 'ranch' ? 'Ranch' : id === 'river' ? 'River' : 'Lindon',
    })),
  ];
}

export function calendarDeskLead(hideLindon?: boolean): string {
  if (hideLindon === true) {
    return 'Overlaps, same-day turnarounds, and date notes for the Ranch and the River. A same-day checkout and check-in alerts housekeeping, plus the hot tub or sauna when that stay uses one.';
  }
  return 'Overlaps, same-day turnarounds, and date notes for the Ranch, the River, and Lindon. A same-day checkout and check-in alerts housekeeping, plus the hot tub or sauna when that stay uses one.';
}

export function calendarHealthLabel(counts: { p0: number; p1: number }): string {
  if (counts.p0 === 0 && counts.p1 === 0) return 'All Clear';
  const parts: string[] = [];
  if (counts.p0 > 0) parts.push(`${counts.p0} P0`);
  if (counts.p1 > 0) parts.push(`${counts.p1} P1`);
  return parts.join(' · ');
}

export function isActiveCalendarStay(stay: Reservation): boolean {
  if (isBlockedNonGuest(stay)) return false;
  const status = statusKey(stay.status);
  if (!status) return true;
  return !INACTIVE_STATUS.has(status);
}

export function analyzeCalendarParity(
  reservations: readonly Reservation[],
  options: CalendarParityOptions = {},
): CalendarParityReport {
  const hideLindon = options.hideLindon === true;
  const todayIso = cleanToday(options.todayIso);
  const houses = visibleCalendarHouses(hideLindon);
  const active = collectActive(reservations, hideLindon);
  const scannedByHouse = emptyCounts();
  for (const stay of active) scannedByHouse[stay.house] += 1;
  const collisions = houses.flatMap((house) =>
    collisionsFor(
      active.filter((stay) => stay.house === house),
      todayIso,
    ),
  );
  const turnarounds = houses.flatMap((house) =>
    turnaroundsFor(
      active.filter((stay) => stay.house === house),
      todayIso,
    ),
  );
  const anomalies = active.flatMap((stay) => anomaliesFor(stay, todayIso));
  return buildReport({
    hideLindon,
    todayIso,
    houses,
    scannedByHouse,
    collisions,
    turnarounds,
    anomalies,
  });
}

export function focusCalendarParity(report: CalendarParityReport, house: HouseFilter): CalendarParityReport {
  if (house === 'all') return report;
  if (house === 'lindon' && report.hideLindon) {
    return buildReport({
      hideLindon: true,
      todayIso: report.todayIso,
      houses: [],
      scannedByHouse: emptyCounts(),
      collisions: [],
      turnarounds: [],
      anomalies: [],
    });
  }
  const houses = report.houses.includes(house) ? [house] : [];
  return buildReport({
    hideLindon: report.hideLindon,
    todayIso: report.todayIso,
    houses,
    scannedByHouse: report.scannedByHouse,
    collisions: report.collisions.filter((row) => row.house === house),
    turnarounds: report.turnarounds.filter((row) => row.house === house),
    anomalies: report.anomalies.filter((row) => row.house === house),
  });
}

function buildReport(input: {
  hideLindon: boolean;
  todayIso: string | null;
  houses: readonly CalendarHouse[];
  scannedByHouse: Record<CalendarHouse, number>;
  collisions: readonly OverlapCollision[];
  turnarounds: readonly TightTurnaround[];
  anomalies: readonly DateAnomaly[];
}): CalendarParityReport {
  const collisions = [...input.collisions].sort(
    (a, b) => a.firstNight.localeCompare(b.firstNight) || a.id.localeCompare(b.id),
  );
  const turnarounds = [...input.turnarounds].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const anomalies = [...input.anomalies].sort(
    (a, b) =>
      a.stay.checkIn.localeCompare(b.stay.checkIn) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.id.localeCompare(b.id),
  );
  const counts = { p0: collisions.length, p1: turnarounds.length, p2: anomalies.length };
  const healthLabel = calendarHealthLabel(counts);
  const scanned = input.houses.reduce((sum, house) => sum + input.scannedByHouse[house], 0);
  const report: CalendarParityReport = {
    hideLindon: input.hideLindon,
    todayIso: input.todayIso,
    houses: [...input.houses],
    scanned,
    scannedByHouse: { ...input.scannedByHouse },
    collisions,
    turnarounds,
    anomalies,
    counts,
    healthLabel,
    allClear: counts.p0 === 0 && counts.p1 === 0,
    riskFree: counts.p0 === 0 && counts.p1 === 0 && counts.p2 === 0,
    brief: '',
  };
  report.brief = sealBrief(renderBrief(report));
  return report;
}

function renderBrief(report: CalendarParityReport): string {
  const lines: string[] = [CALENDAR_PARITY_BRIEF_TITLE, 'Utah Mountain Luxury'];
  if (report.todayIso) lines.push(`As of ${report.todayIso}`);
  lines.push('');
  lines.push(`Health: ${report.healthLabel}`);
  if (report.counts.p2 > 0) lines.push(`Date and channel notes: ${report.counts.p2}`);
  lines.push(`Active stays scanned: ${report.scanned}`);
  if (report.houses.length > 0) {
    lines.push(`Houses: ${joinWords(report.houses.map((house) => CALENDAR_HOUSE_LABEL[house]))}`);
  }
  lines.push('');
  lines.push(...section('P0 DOUBLE-BOOKING', report.collisions));
  lines.push(...section('P1 SAME-DAY TURNAROUND', report.turnarounds));
  lines.push(...section('P2 DATE AND CHANNEL NOTES', report.anomalies));
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function section(title: string, rows: readonly { summary: string }[]): string[] {
  const bullets = rows.length > 0 ? rows.map((row) => `- ${row.summary}`) : ['None.'];
  return [title, ...bullets, ''];
}

function collectActive(reservations: readonly Reservation[], hideLindon: boolean): ActiveStay[] {
  const rows = Array.isArray(reservations) ? reservations : [];
  const seen = new Set<string>();
  const active: ActiveStay[] = [];
  rows.forEach((stay, index) => {
    const id = textOf(stay?.id).trim();
    if (id && seen.has(id)) return;
    const house = houseOf(stay?.propertyId);
    if (!house || (hideLindon && house === 'lindon')) return;
    if (!stay || !isActiveCalendarStay(stay)) return;
    if (id) seen.add(id);
    active.push(toActive(stay, id || `row-${index}`, house));
  });
  return active;
}

function toActive(stay: Reservation, id: string, house: CalendarHouse): ActiveStay {
  const checkIn = textOf(stay.checkIn).trim();
  const checkOut = textOf(stay.checkOut).trim();
  const occupancy = house === 'river' ? resolveRiverOccupancy([...(riverCombo(stay.propertyId)?.units ?? stay.units ?? [])]) : { whole: false, wings: [] as RiverWing[] };
  return {
    id,
    house,
    guestName: publicGuest(stay.guestName),
    channel: publicChannel(stay.source),
    checkIn,
    checkOut,
    checkInLabel: publicDate(checkIn),
    checkOutLabel: publicDate(checkOut),
    nights: spanNights(checkIn, checkOut),
    whole: occupancy.whole,
    wings: occupancy.wings,
  };
}

function collisionsFor(stays: readonly ActiveStay[], todayIso: string | null): OverlapCollision[] {
  const valid = stays.filter((stay) => stay.nights !== null).sort(compareStay);
  const found: OverlapCollision[] = [];
  for (let i = 0; i < valid.length; i += 1) {
    for (let j = i + 1; j < valid.length; j += 1) {
      const left = valid[i]!;
      const right = valid[j]!;
      if (left.house !== right.house) continue;
      const shared = left.house === 'river' ? sharedWings(left, right) : [];
      if (left.house === 'river' && shared.length === 0) continue;
      const window = overlapWindow(left.checkIn, left.checkOut, right.checkIn, right.checkOut);
      if (!window) continue;
      found.push(makeCollision(left, right, shared, window, todayIso));
    }
  }
  return found;
}

function makeCollision(
  left: ActiveStay,
  right: ActiveStay,
  shared: RiverWing[],
  window: { first: string; last: string; nights: number },
  todayIso: string | null,
): OverlapCollision {
  const wholeVersusWing = left.house === 'river' && left.whole !== right.whole;
  const timing = timingForRange(window.first, window.last, todayIso);
  const pair = [left.id, right.id].sort().join('::');
  const wingKey = shared.length > 0 ? shared.join('+') : 'house';
  const row: OverlapCollision = {
    id: `p0:${left.house}:${pair}:${wingKey}`,
    severity: 'P0',
    kind: 'overlap',
    house: left.house,
    wings: shared,
    wholeVersusWing,
    nights: window.nights,
    firstNight: window.first,
    lastNight: window.last,
    left: snapshot(left),
    right: snapshot(right),
    timing,
    summary: '',
  };
  row.summary = overlapSummary(row);
  return row;
}

function overlapSummary(row: OverlapCollision): string {
  const nightLabel = row.nights === 1 ? '1 night' : `${row.nights} nights`;
  const span = row.firstNight === row.lastNight ? row.firstNight : `${row.firstNight} through ${row.lastNight}`;
  const place =
    row.house !== 'river'
      ? CALENDAR_HOUSE_LABEL[row.house]
      : row.wholeVersusWing
        ? CALENDAR_HOUSE_LABEL.river
        : placeLabel(row.house, row.wings, row.wings.length === RIVER_WINGS.length);
  let body: string;
  if (row.wholeVersusWing) {
    const whole = row.left.wholeHouse ? row.left : row.right;
    const part = row.left.wholeHouse ? row.right : row.left;
    const partName = joinWords(part.wings.map((wing) => RIVER_WING_LABEL[wing]));
    body = `whole-house stay ${stayPhrase(whole)} collides with ${partName} stay ${stayPhrase(part)}`;
  } else {
    body = `${stayPhrase(row.left)} overlaps ${stayPhrase(row.right)}`;
  }
  return `P0 double-booking on ${place}: ${body} for ${nightLabel}, ${span}.${timingSuffix(row.timing, 'overlap')}`;
}

function turnaroundsFor(stays: readonly ActiveStay[], todayIso: string | null): TightTurnaround[] {
  const merged = new Map<string, { departing: ActiveStay; arriving: ActiveStay; wings: RiverWing[] }>();
  for (const [slot, group] of slotsOf(stays)) {
    for (const pair of successorPairs(group)) {
      const key = `${pair.departing.id}::${pair.arriving.id}`;
      const existing = merged.get(key);
      const wings = existing?.wings ?? [];
      if (slot !== 'house' && isRiverWing(slot) && !wings.includes(slot)) wings.push(slot);
      merged.set(key, { departing: pair.departing, arriving: pair.arriving, wings });
    }
  }
  const found: TightTurnaround[] = [];
  for (const row of merged.values()) {
    const house = row.departing.house;
    const wings = RIVER_WINGS.filter((wing) => row.wings.includes(wing));
    const wholeHouse = house === 'river' && (wings.length === RIVER_WINGS.length || (row.departing.whole && row.arriving.whole));
    const spa = turnSpa(house, row.departing, row.arriving, wings);
    const timing = timingForDay(row.departing.checkOut, todayIso);
    const wingKey = wings.length > 0 ? wings.join('+') : 'house';
    const turn: TightTurnaround = {
      id: `p1:${house}:${row.departing.id}::${row.arriving.id}:${wingKey}`,
      severity: 'P1',
      kind: 'turnaround',
      house,
      wings,
      wholeHouse,
      date: row.departing.checkOut,
      departing: snapshot(row.departing),
      arriving: snapshot(row.arriving),
      spa,
      timing,
      summary: '',
    };
    turn.summary = turnSummary(turn);
    found.push(turn);
  }
  return found;
}

function successorPairs(stays: readonly ActiveStay[]): Array<{ departing: ActiveStay; arriving: ActiveStay }> {
  const valid = stays.filter((stay) => stay.nights !== null).sort(compareStay);
  const pairs: Array<{ departing: ActiveStay; arriving: ActiveStay }> = [];
  for (let i = 0; i < valid.length; i += 1) {
    const departing = valid[i]!;
    for (let j = i + 1; j < valid.length; j += 1) {
      const arriving = valid[j]!;
      if (arriving.checkIn < departing.checkOut) continue;
      if (arriving.checkIn === departing.checkOut) pairs.push({ departing, arriving });
      break;
    }
  }
  return pairs;
}

function turnSummary(row: TightTurnaround): string {
  const place = placeLabel(row.house, row.wings, row.wholeHouse);
  let relation = `${row.departing.guestName} checks out ${row.date} and ${row.arriving.guestName} checks in the same day.`;
  if (row.house === 'river' && row.departing.wholeHouse && !row.arriving.wholeHouse) {
    const wing = joinWords(row.arriving.wings.map((item) => RIVER_WING_LABEL[item]));
    relation = `Whole-house stay ${row.departing.guestName} checks out ${row.date} and ${wing} stay ${row.arriving.guestName} checks in the same day.`;
  } else if (row.house === 'river' && row.arriving.wholeHouse && !row.departing.wholeHouse) {
    const wing = joinWords(row.departing.wings.map((item) => RIVER_WING_LABEL[item]));
    relation = `${wing} stay ${row.departing.guestName} checks out ${row.date} and whole-house stay ${row.arriving.guestName} checks in the same day.`;
  }
  return `P1 same-day turnaround on ${place}: ${relation} ${alertTeam(row.spa)}${timingSuffix(row.timing, 'turn')}`;
}

function anomaliesFor(stay: ActiveStay, todayIso: string | null): DateAnomaly[] {
  const found: DateAnomaly[] = [];
  if (stay.nights === null) {
    found.push(makeAnomaly(stay, 'date-order', null, dateOrderSummary(stay), todayIso));
  } else if (stay.nights > LONG_STAY_NIGHTS) {
    found.push(makeAnomaly(stay, 'long-stay', stay.nights, longStaySummary(stay), todayIso));
  }
  if (!stay.channel) {
    found.push(makeAnomaly(stay, 'missing-channel', stay.nights, missingChannelSummary(stay), todayIso));
  }
  return found;
}

function makeAnomaly(
  stay: ActiveStay,
  kind: AnomalyKind,
  nights: number | null,
  summary: string,
  todayIso: string | null,
): DateAnomaly {
  const anchor = isRealDay(stay.checkIn) ? stay.checkIn : isRealDay(stay.checkOut) ? stay.checkOut : '';
  return {
    id: `p2:${kind}:${stay.id}`,
    severity: 'P2',
    kind,
    house: stay.house,
    stay: snapshot(stay),
    nights,
    timing: anchor ? timingForDay(anchor, todayIso) : null,
    summary,
  };
}

function dateOrderSummary(stay: ActiveStay): string {
  const place = placeLabel(stay.house, stay.wings, stay.whole);
  if (stay.checkInLabel === 'unknown date' || stay.checkOutLabel === 'unknown date') {
    return `P2 date anomaly on ${place}: ${stay.guestName} has a checkout that is not after check-in.`;
  }
  return `P2 date anomaly on ${place}: ${stay.guestName} checkout ${stay.checkOutLabel} is not after check-in ${stay.checkInLabel}.`;
}

function longStaySummary(stay: ActiveStay): string {
  const place = placeLabel(stay.house, stay.wings, stay.whole);
  return `P2 long stay on ${place}: ${stay.guestName} runs ${stay.nights} nights (${stay.checkInLabel} to ${stay.checkOutLabel}), past the ${LONG_STAY_NIGHTS}-night mark.`;
}

function missingChannelSummary(stay: ActiveStay): string {
  const place = placeLabel(stay.house, stay.wings, stay.whole);
  return `P2 missing channel on ${place}: ${stay.guestName} (${stay.checkInLabel} to ${stay.checkOutLabel}) has no channel label.`;
}

function snapshot(stay: ActiveStay): StaySnapshot {
  return {
    id: stay.id,
    guestName: stay.guestName,
    checkIn: stay.checkInLabel,
    checkOut: stay.checkOutLabel,
    channel: stay.channel,
    wholeHouse: stay.whole,
    wings: stay.wings,
  };
}

function stayPhrase(stay: StaySnapshot): string {
  const channel = stay.channel ? `, ${stay.channel}` : '';
  return `${stay.guestName} (${stay.checkIn} to ${stay.checkOut}${channel})`;
}

function slotsOf(stays: readonly ActiveStay[]): Map<string, ActiveStay[]> {
  const slots = new Map<string, ActiveStay[]>();
  for (const stay of stays) {
    const keys = stay.house === 'river' ? stay.wings : ['house'];
    for (const key of keys) {
      const group = slots.get(key);
      if (group) group.push(stay);
      else slots.set(key, [stay]);
    }
  }
  return slots;
}

function sharedWings(left: ActiveStay, right: ActiveStay): RiverWing[] {
  const rightSet = new Set(right.wings);
  return RIVER_WINGS.filter((wing) => left.wings.includes(wing) && rightSet.has(wing));
}

function resolveRiverOccupancy(units: Reservation['units']): { whole: boolean; wings: RiverWing[] } {
  const list = Array.isArray(units) ? units : [];
  const picked = new Set<RiverWing>();
  let sawToken = false;
  let wholeToken = false;
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const token = raw.trim();
    if (!token) continue;
    sawToken = true;
    const parsed = wingToken(token);
    if (parsed === 'whole') wholeToken = true;
    else if (parsed) picked.add(parsed);
  }
  if (!sawToken || wholeToken || picked.size === 0 || picked.size === RIVER_WINGS.length) {
    return { whole: true, wings: [...RIVER_WINGS] };
  }
  return { whole: false, wings: RIVER_WINGS.filter((wing) => picked.has(wing)) };
}

function wingToken(raw: string): RiverWing | 'whole' | null {
  const lower = raw.trim().toLowerCase();
  if (!lower) return null;
  const hyphen = lower.replace(/[\s_]+/g, '-');
  const squash = lower.replace(/[^a-z]/g, '');
  return WING_ALIAS[lower] ?? WING_ALIAS[hyphen] ?? WING_ALIAS[squash] ?? null;
}

function isRiverWing(value: string): value is RiverWing {
  return (RIVER_WINGS as readonly string[]).includes(value);
}

function houseOf(propertyId: unknown): CalendarHouse | null {
  if (typeof propertyId !== 'string') return null;
  const value = propertyId.trim().toLowerCase();
  if (value === 'ranch' || value === 'river' || value === 'lindon') return value;
  const token = value.replace(/[^a-z]/g, '');
  if (token === 'ranchhouse' || token === 'theranchhouse' || token === 'theranch') return 'ranch';
  if (token === 'riverhouse' || token === 'theriverhouse' || token === 'theriver' || token === 'provoriverhouse') return 'river';
  if (token === 'lindonhouse' || token === 'thelindonhouse' || token === 'thelindon') return 'lindon';
  if (value.includes('ranch')) return 'ranch';
  if (value.includes('river')) return 'river';
  if (value.includes('lindon')) return 'lindon';
  return null;
}

function isBlockedNonGuest(stay: Reservation): boolean {
  const status = statusKey(stay.status);
  if (BLOCK_STATUS.has(status)) return true;
  const source = statusKey(stay.source);
  const guest = textOf(stay.guestName).trim().toLowerCase();
  const guestIsBlock = guest.length === 0 || BLOCK_STATUS.has(statusKey(guest)) || /^(owner|maintenance|blocked|block|not available)$/.test(guest);
  return BLOCK_SOURCE.has(source) && guestIsBlock;
}

function statusKey(status: unknown): string {
  if (typeof status !== 'string') return '';
  return status.trim().toLowerCase().replace(/[\s_]+/g, '-');
}

function spanNights(checkIn: string, checkOut: string): number | null {
  if (!isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) return null;
  const ms = Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`);
  const nights = Math.round(ms / 86_400_000);
  return nights > 0 ? nights : null;
}

function overlapWindow(
  aIn: string,
  aOut: string,
  bIn: string,
  bOut: string,
): { first: string; last: string; nights: number } | null {
  const first = aIn > bIn ? aIn : bIn;
  const end = aOut < bOut ? aOut : bOut;
  if (!(first < end)) return null;
  const nights = spanNights(first, end);
  if (!nights) return null;
  return { first, last: addDays(end, -1), nights };
}

function compareStay(a: ActiveStay, b: ActiveStay): number {
  return a.checkIn.localeCompare(b.checkIn) || a.checkOut.localeCompare(b.checkOut) || a.id.localeCompare(b.id);
}

function timingForRange(start: string, endInclusive: string, today: string | null): RiskTiming | null {
  if (!today) return null;
  if (endInclusive < today) return 'past';
  if (start > today) return 'upcoming';
  return 'today';
}

function timingForDay(day: string, today: string | null): RiskTiming | null {
  if (!today || !isRealDay(day)) return null;
  if (day < today) return 'past';
  if (day > today) return 'upcoming';
  return 'today';
}

function timingSuffix(timing: RiskTiming | null, kind: 'overlap' | 'turn'): string {
  if (!timing) return '';
  if (kind === 'overlap') {
    if (timing === 'today') return ' Today falls inside this overlap.';
    if (timing === 'upcoming') return ' This overlap is still ahead.';
    return ' This overlap is already past.';
  }
  if (timing === 'today') return ' This turnover is today.';
  if (timing === 'upcoming') return ' This turnover is still ahead.';
  return ' This turnover is already past.';
}

function turnSpa(house: CalendarHouse, departing: ActiveStay, arriving: ActiveStay, wings: readonly RiverWing[]): SpaAlert {
  if (house === 'lindon') return 'none';
  if (house === 'ranch') return 'hot-tub';
  const usesMain =
    departing.whole || arriving.whole || departing.wings.includes('main') || arriving.wings.includes('main') || wings.includes('main');
  return usesMain ? 'hot-tub-sauna' : 'none';
}

function alertTeam(spa: SpaAlert): string {
  if (spa === 'hot-tub-sauna') return 'Alert housekeeping and the hot-tub/sauna turnaround team.';
  if (spa === 'hot-tub') return 'Alert housekeeping and the hot-tub turnaround team.';
  return 'Alert housekeeping.';
}

function placeLabel(house: CalendarHouse, wings: readonly RiverWing[], whole: boolean): string {
  if (house !== 'river') return CALENDAR_HOUSE_LABEL[house];
  if (whole || wings.length === 0 || wings.length === RIVER_WINGS.length) return `${CALENDAR_HOUSE_LABEL.river} — whole house`;
  return `${CALENDAR_HOUSE_LABEL.river} — ${joinWords(wings.map((wing) => RIVER_WING_LABEL[wing]))}`;
}

function joinWords(labels: readonly string[]): string {
  if (labels.length <= 1) return labels[0] ?? '';
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')}, and ${labels[labels.length - 1]}`;
}

function emptyCounts(): Record<CalendarHouse, number> {
  return { ranch: 0, river: 0, lindon: 0 };
}

function cleanToday(value: string | undefined): string | null {
  if (typeof value !== 'string') return null;
  const iso = value.trim();
  return isRealDay(iso) ? iso : null;
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function publicDate(raw: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw) && !LEAK.test(raw)) return raw;
  return 'unknown date';
}

function publicGuest(raw: unknown): string {
  const text = textOf(raw).replace(/\s+/g, ' ').trim();
  if (!text || LEAK.test(text)) return 'Guest';
  return text.length > 80 ? `${text.slice(0, 79).trim()}…` : text;
}

function publicChannel(raw: unknown): string {
  const text = textOf(raw).replace(/\s+/g, ' ').trim();
  if (!text) return '';
  const stripped = text
    .replace(/\$\s*\d[\d,]*(?:\.\d+)?/g, ' ')
    .replace(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}/g, ' ')
    .replace(/\b(?:door\s*codes?|wi-?fi|passwords?|passcodes?)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped || LEAK.test(stripped)) return '';
  return stripped.length > 40 ? `${stripped.slice(0, 39).trim()}…` : stripped;
}

function sealBrief(text: string): string {
  const cleaned = LEAK.test(text)
    ? text
        .replace(/\$\s*\d[\d,]*(?:\.\d+)?/g, '')
        .replace(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}/g, '')
        .replace(/\b(?:door\s*codes?|wi-?fi|passwords?|passcodes?)\b/gi, '')
        .replace(/[ \t]{2,}/g, ' ')
        .trim()
    : text.trim();
  return cleaned.endsWith('\n') ? cleaned : `${cleaned}\n`;
}
