/**
 * River House modular wing split, divider, and co-sell desk.
 *
 * The four bookable products are the whole house plus the three wings in `RIVER_UNIT_DETAIL`
 * (the same table `house-catalog.ts` uses for the River profile). Sleep counts are read from
 * that table. The whole-house count is the sum of the wings.
 *
 * A whole-house stay conflicts with every wing. Main, recreation, and garage can share a night
 * when the interior wing divider is locked. This module only reads reservations. It does not
 * write them, and it does not invent a rate. Stays on any other house are ignored.
 */
import { riverCombo } from './stay-properties';
import type { Reservation } from './api';
import { houseProfile } from './house-catalog';
import { addDays, denverToday, isRealDay } from './market/dates';
import { isRiverUnitId, RIVER_UNIT_DETAIL, type RiverUnit, type RiverUnitId } from './river-units';

export const RIVER_MODULAR_UNIT_IDS = ['river', 'main', 'rec', 'garage'] as const;
export type RiverModularUnitId = (typeof RIVER_MODULAR_UNIT_IDS)[number];

export const RIVER_MODULAR_WING_IDS = ['main', 'rec', 'garage'] as const;
export type RiverModularWingId = (typeof RIVER_MODULAR_WING_IDS)[number];

export const DEFAULT_MODULAR_HORIZON_DAYS = 90;

export type RiverModularUnit = {
  id: RiverModularUnitId;
  role: 'whole' | 'wing';
  catalogId: RiverUnitId | null;
  name: string;
  sleeps: number;
  bedrooms: number;
  beds: number;
  baths: number;
};

export type UnitOccupancy = {
  unit: RiverModularUnitId;
  name: string;
  nights: number;
  dates: readonly string[];
  reservationIds: readonly string[];
};

export type CoSellWindow = {
  from: string;
  until: string;
  nights: number;
  dates: readonly string[];
  booked: readonly RiverModularWingId[];
  open: readonly RiverModularWingId[];
  bookedNames: readonly string[];
  openNames: readonly string[];
  reservationIds: readonly string[];
  summary: string;
};

export type ModularAlertKind = 'whole_collision' | 'wing_share' | 'same_wing';

export type ModularAlert = {
  from: string;
  until: string;
  nights: number;
  dates: readonly string[];
  kind: ModularAlertKind;
  wings: readonly RiverModularWingId[];
  reservationIds: readonly string[];
  summary: string;
};

export type RiverModularReport = {
  propertyId: 'river';
  todayIso: string;
  from: string;
  until: string;
  lastNight: string;
  nightCount: number;
  place: string;
  wholeNights: number;
  wingSplitNights: number;
  coSellNights: number;
  alertNights: number;
  units: readonly RiverModularUnit[];
  occupancy: readonly UnitOccupancy[];
  opportunities: readonly CoSellWindow[];
  alerts: readonly ModularAlert[];
  brief: string;
};

export type RiverModularScanOptions = {
  todayIso?: string;
  from?: string;
  until?: string;
  horizonDays?: number;
};

type Hold = {
  id: string;
  guest: string;
};

type NightBucket = {
  whole: Hold[];
  wings: Record<RiverModularWingId, Hold[]>;
};

type OpportunityDraft = {
  date: string;
  booked: RiverModularWingId[];
  open: RiverModularWingId[];
  reservationIds: string[];
  guestLabels: string[];
};

type AlertDraft = {
  date: string;
  kind: ModularAlertKind;
  wings: RiverModularWingId[];
  reservationIds: string[];
  guestLabels: string[];
};

const DOLLAR = String.fromCharCode(36);

function leaks(value: string): boolean {
  return value.includes(DOLLAR) || value.includes('@') || /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(value);
}

function unique(values: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

function joinList(names: readonly string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

function nameList(labels: readonly string[]): string {
  const names = unique(labels.filter((label) => label !== 'Guest'));
  if (names.length === 0) return '';
  const shown = names.slice(0, 4);
  const extra = names.length - shown.length;
  const body = joinList(shown);
  return extra > 0 ? `${body} +${extra}` : body;
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function safeLabel(name: string | undefined): string {
  const trimmed = (name ?? '').replace(/\s+/g, ' ').trim();
  if (!trimmed || leaks(trimmed) || /\d{4,}/.test(trimmed)) return 'Guest';
  return trimmed.slice(0, 80);
}

function publicId(id: string): string {
  const trimmed = id.trim().slice(0, 64);
  if (!trimmed || leaks(trimmed)) return 'stay';
  return trimmed;
}

function publishIds(ids: Iterable<string>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    const next = publicId(id);
    if (seen.has(next)) continue;
    seen.add(next);
    out.push(next);
  }
  return out;
}

function scrubBrief(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .split(DOLLAR)
        .join('')
        .replace(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g, '')
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '')
        .replace(/[ \t]{2,}/g, ' ')
        .trimEnd(),
    )
    .join('\n')
    .trim();
}

function wingForUnit(id: RiverUnitId): RiverModularWingId {
  switch (id) {
    case 'main-lodge':
      return 'main';
    case 'recreation-wing':
      return 'rec';
    case 'garage-suite':
      return 'garage';
    default: {
      const unknown: never = id;
      throw new Error(`Unknown River unit ${String(unknown)}`);
    }
  }
}

function publishedUnit(wing: RiverModularWingId): RiverUnit {
  const unit = RIVER_UNIT_DETAIL.find((row) => wingForUnit(row.id) === wing);
  if (!unit) throw new Error('River wing is missing from the published unit table');
  return unit;
}

function publicName(unit: RiverUnit): string {
  const short = unit.name.replace(/^River\s+/i, '').trim();
  return short || unit.name;
}

function wingName(wing: RiverModularWingId): string {
  return publicName(publishedUnit(wing));
}

function sumUnits(pick: (unit: RiverUnit) => number): number {
  return RIVER_UNIT_DETAIL.reduce((total, unit) => total + pick(unit), 0);
}

function riverPlace(): string {
  const sentence = houseProfile('river').setting.split('.')[0]?.trim() ?? '';
  if (!sentence || leaks(sentence)) return 'Provo Canyon';
  return sentence;
}

function buildDividerNote(): string {
  const items = houseProfile('river').amenityGroups.flatMap((group) => group.items);
  const published = items.find((item) => /charger/i.test(item))?.trim() ?? '';
  if (!published || leaks(published)) {
    return 'Confirm the interior wing divider is locked. EV chargers are shared across the wings.';
  }
  return `Confirm the interior wing divider is locked. Shared charging: ${published}.`;
}

const PLACE = riverPlace();
const DIVIDER_NOTE = buildDividerNote();

function blankLists(): Record<RiverModularUnitId, string[]> {
  const out = {} as Record<RiverModularUnitId, string[]>;
  for (const id of RIVER_MODULAR_UNIT_IDS) out[id] = [];
  return out;
}

function blankSets(): Record<RiverModularUnitId, Set<string>> {
  const out = {} as Record<RiverModularUnitId, Set<string>>;
  for (const id of RIVER_MODULAR_UNIT_IDS) out[id] = new Set();
  return out;
}

function emptyBucket(): NightBucket {
  return {
    whole: [],
    wings: { main: [], rec: [], garage: [] },
  };
}

function pushHold(list: Hold[], hold: Hold) {
  if (list.some((row) => row.id === hold.id)) return;
  list.push(hold);
}

function isCancelled(status: string | undefined): boolean {
  if (typeof status !== 'string') return false;
  const value = status.trim().toLowerCase();
  return value === 'cancelled' || value === 'canceled';
}

function isRiverProperty(propertyId: string): boolean {
  const id = propertyId.trim().toLowerCase();
  return id === 'river' || id.startsWith('river:') || riverCombo(id) !== null;
}

function parseUnitToken(raw: string): RiverModularWingId | 'whole' | null {
  const value = raw.trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (!value) return null;
  if (isRiverUnitId(value)) return wingForUnit(value);
  if (
    value === 'whole' ||
    value === 'whole-house' ||
    value === 'wholehouse' ||
    value === 'river' ||
    value === 'river-house' ||
    value === 'all'
  ) {
    return 'whole';
  }
  if (value === 'main' || value === 'lodge' || value === 'river-main') return 'main';
  if (value === 'rec' || value === 'recreation' || value === 'rec-wing' || value === 'river-rec') return 'rec';
  if (value === 'garage' || value === 'river-garage') return 'garage';
  return null;
}

function readTokens(stay: Reservation): string[] {
  const tokens: string[] = [];
  const propertyId = stay.propertyId.trim().toLowerCase();
  const combo = riverCombo(propertyId);
  if (combo) return [...combo.units];
  if (propertyId.startsWith('river:')) {
    const suffix = propertyId.slice('river:'.length).trim();
    if (suffix) tokens.push(suffix);
  }
  if (Array.isArray(stay.units)) {
    for (const unit of stay.units) {
      if (typeof unit === 'string' && unit.trim()) tokens.push(unit);
    }
  }
  return tokens;
}

function classify(tokens: readonly string[]): { mode: 'whole' } | { mode: 'split'; wings: RiverModularWingId[] } {
  const wings = new Set<RiverModularWingId>();
  let explicitWhole = false;
  for (const token of tokens) {
    const parsed = parseUnitToken(token);
    if (parsed === 'whole') explicitWhole = true;
    else if (parsed) wings.add(parsed);
  }
  if (explicitWhole || wings.size === 0 || wings.size >= RIVER_MODULAR_WING_IDS.length) {
    return { mode: 'whole' };
  }
  return {
    mode: 'split',
    wings: RIVER_MODULAR_WING_IDS.filter((wing) => wings.has(wing)),
  };
}

function enumerateNights(from: string, until: string): string[] {
  const dates: string[] = [];
  let cursor = from;
  while (cursor < until) {
    dates.push(cursor);
    const next = addDays(cursor, 1);
    if (next <= cursor) break;
    cursor = next;
  }
  return dates;
}

function nightsInside(checkIn: string, checkOut: string, from: string, until: string): string[] {
  const start = checkIn > from ? checkIn : from;
  const stop = checkOut < until ? checkOut : until;
  if (start >= stop) return [];
  return enumerateNights(start, stop);
}

function normalizeHorizon(value: number | undefined): number {
  if (value == null || !Number.isFinite(value)) return DEFAULT_MODULAR_HORIZON_DAYS;
  const days = Math.floor(value);
  if (days < 1) return DEFAULT_MODULAR_HORIZON_DAYS;
  if (days > 3660) return 3660;
  return days;
}

function spanLabel(from: string, until: string): string {
  const last = addDays(until, -1);
  if (!from || from === last) return from;
  return `${from} to ${last}`;
}

function closeSpan(dates: readonly string[]): { from: string; until: string } {
  const from = dates[0] ?? '';
  const last = dates[dates.length - 1] ?? from;
  if (!from) return { from: '', until: '' };
  return { from, until: addDays(last, 1) };
}

function groupRuns<T extends { date: string }>(rows: readonly T[], key: (row: T) => string): T[][] {
  const buckets = new Map<string, T[]>();
  for (const row of rows) {
    const bucketKey = key(row);
    const list = buckets.get(bucketKey);
    if (list) list.push(row);
    else buckets.set(bucketKey, [row]);
  }
  const groups: T[][] = [];
  for (const list of buckets.values()) {
    list.sort((left, right) => left.date.localeCompare(right.date));
    let current: T[] = [];
    for (const row of list) {
      const prev = current[current.length - 1];
      if (prev && addDays(prev.date, 1) === row.date) current.push(row);
      else {
        if (current.length > 0) groups.push(current);
        current = [row];
      }
    }
    if (current.length > 0) groups.push(current);
  }
  groups.sort((left, right) => {
    const leftDate = left[0]?.date ?? '';
    const rightDate = right[0]?.date ?? '';
    if (leftDate !== rightDate) return leftDate.localeCompare(rightDate);
    const leftKey = left[0] ? key(left[0]) : '';
    const rightKey = right[0] ? key(right[0]) : '';
    return leftKey.localeCompare(rightKey);
  });
  return groups;
}

function holdIds(holds: readonly Hold[]): string[] {
  return holds.map((hold) => hold.id);
}

function holdGuests(holds: readonly Hold[]): string[] {
  return holds.map((hold) => hold.guest);
}

function wingIsOpen(wing: RiverModularWingId, bucket: NightBucket, booked: readonly RiverModularWingId[]): boolean {
  if (bucket.wings[wing].length > 0) return false;
  if (bucket.whole.length > 0 && modularUnitsConflict('river', wing)) return false;
  return booked.every((held) => !modularUnitsConflict(held, wing));
}

function coSellSummary(
  from: string,
  until: string,
  bookedNames: readonly string[],
  openNames: readonly string[],
  guests: readonly string[],
): string {
  const who = nameList(guests);
  const whoBit = who ? ` (${who})` : '';
  const verb = openNames.length === 1 ? 'is' : 'are';
  return `${spanLabel(from, until)}: ${joinList(bookedNames)} booked${whoBit} while ${joinList(openNames)} ${verb} free.`;
}

function alertSummary(
  kind: ModularAlertKind,
  from: string,
  until: string,
  wings: readonly RiverModularWingId[],
  guests: readonly string[],
): string {
  const span = spanLabel(from, until);
  const who = nameList(guests);
  const whoBit = who ? ` (${who})` : '';
  if (kind === 'whole_collision') {
    return `${span}: Whole house collides with ${joinList(wings.map(wingName))}${whoBit}. Those wings are not free. ${DIVIDER_NOTE}`;
  }
  if (kind === 'wing_share') {
    return `${span}: ${joinList(wings.map(wingName))} share the house${whoBit}. ${DIVIDER_NOTE}`;
  }
  const wing = wings[0];
  if (!wing) return `${span}: Whole house is on more than one stay${whoBit}. ${DIVIDER_NOTE}`;
  return `${span}: ${wingName(wing)} is on more than one stay${whoBit}. ${DIVIDER_NOTE}`;
}

function stayClause(count: number): string {
  if (count <= 0) return '';
  return ` across ${plural(count, 'stay')}`;
}

/** Whole house conflicts with every other product. The three wings do not conflict with each other. */
export function modularUnitsConflict(left: RiverModularUnitId, right: RiverModularUnitId): boolean {
  if (left === right) return false;
  return left === 'river' || right === 'river';
}

/** The four River products, with sleep counts taken from `RIVER_UNIT_DETAIL`. */
export function riverModularCatalog(): readonly RiverModularUnit[] {
  const wings = RIVER_MODULAR_WING_IDS.map((wing) => {
    const unit = publishedUnit(wing);
    return {
      id: wing,
      role: 'wing' as const,
      catalogId: unit.id,
      name: publicName(unit),
      sleeps: unit.sleeps,
      bedrooms: unit.bedrooms,
      beds: unit.beds,
      baths: unit.baths,
    };
  });
  return [
    {
      id: 'river',
      role: 'whole',
      catalogId: null,
      name: 'River House',
      sleeps: sumUnits((unit) => unit.sleeps),
      bedrooms: sumUnits((unit) => unit.bedrooms),
      beds: sumUnits((unit) => unit.beds),
      baths: sumUnits((unit) => unit.baths),
    },
    ...wings,
  ];
}

export function resolveModularWindow(options: RiverModularScanOptions = {}): { todayIso: string; from: string; until: string } {
  const todayIso = options.todayIso && isRealDay(options.todayIso) ? options.todayIso : denverToday();
  const from = options.from && isRealDay(options.from) ? options.from : todayIso;
  const until =
    options.until && isRealDay(options.until) && options.until > from
      ? options.until
      : addDays(from, normalizeHorizon(options.horizonDays));
  return { todayIso, from, until };
}

export function formatRiverModularBrief(report: Omit<RiverModularReport, 'brief'>): string {
  const lines = [
    'River Modular Ops Brief',
    `River House - ${report.place}`,
    `As of ${report.todayIso}.`,
    `Window ${report.from} to ${report.lastNight} (${plural(report.nightCount, 'night')}).`,
    'River stays only. No rates.',
    `Whole-house nights: ${report.wholeNights}. Wing-split nights: ${report.wingSplitNights}.`,
    `Open co-sell nights: ${report.coSellNights}. Overlap and divider nights: ${report.alertNights}.`,
    '',
    'Units',
  ];
  for (const unit of report.units) {
    const booked = report.occupancy.find((row) => row.unit === unit.id);
    const nights = booked?.nights ?? 0;
    const stays = booked?.reservationIds.length ?? 0;
    lines.push(
      `${unit.name} (${unit.id}) - sleeps ${unit.sleeps}, ${plural(unit.bedrooms, 'bedroom')}, ${plural(unit.beds, 'bed')}, ${plural(unit.baths, 'bath')}. Booked ${plural(nights, 'night')}${stayClause(stays)}.`,
    );
  }
  lines.push('', 'Open co-sell wings');
  if (report.opportunities.length === 0) lines.push('None.');
  else for (const window of report.opportunities) lines.push(window.summary);
  lines.push('', 'Divider and overlap checks');
  if (report.alerts.length === 0) lines.push('None.');
  else for (const alert of report.alerts) lines.push(alert.summary);
  lines.push(
    '',
    'The whole house conflicts with every wing. The three wings can share a night when the interior wing divider is locked.',
  );
  return scrubBrief(lines.join('\n'));
}

/**
 * Read River reservations inside a window.
 * Cancelled stays occupy nothing. Any other house is ignored. The input rows are not changed.
 */
export function scanRiverModular(
  reservations: readonly Reservation[],
  options: RiverModularScanOptions = {},
): RiverModularReport {
  const window = resolveModularWindow(options);
  const dates = enumerateNights(window.from, window.until);
  const lastNight = dates[dates.length - 1] ?? window.from;
  const units = riverModularCatalog();
  const buckets = new Map<string, NightBucket>();

  const ensure = (date: string): NightBucket => {
    const existing = buckets.get(date);
    if (existing) return existing;
    const created = emptyBucket();
    buckets.set(date, created);
    return created;
  };

  const seen = new Set<string>();
  const rows = Array.isArray(reservations) ? reservations : [];
  for (const stay of rows) {
    if (!stay || typeof stay.id !== 'string' || typeof stay.propertyId !== 'string') continue;
    const id = stay.id.trim();
    if (!id || seen.has(id)) continue;
    if (isCancelled(stay.status)) continue;
    if (!isRiverProperty(stay.propertyId)) continue;
    if (typeof stay.checkIn !== 'string' || typeof stay.checkOut !== 'string') continue;
    if (!isRealDay(stay.checkIn) || !isRealDay(stay.checkOut) || stay.checkOut <= stay.checkIn) continue;
    const nights = nightsInside(stay.checkIn, stay.checkOut, window.from, window.until);
    if (nights.length === 0) continue;
    seen.add(id);
    const classified = classify(readTokens(stay));
    const hold: Hold = { id, guest: safeLabel(stay.guestName) };
    for (const date of nights) {
      const bucket = ensure(date);
      if (classified.mode === 'whole') pushHold(bucket.whole, hold);
      else for (const wing of classified.wings) pushHold(bucket.wings[wing], hold);
    }
  }

  const datesByUnit = blankLists();
  const idsByUnit = blankSets();
  const opportunityDrafts: OpportunityDraft[] = [];
  const alertDrafts: AlertDraft[] = [];
  let wingSplitNights = 0;

  for (const date of dates) {
    const bucket = buckets.get(date) ?? emptyBucket();
    const booked = RIVER_MODULAR_WING_IDS.filter((wing) => bucket.wings[wing].length > 0);
    const open = RIVER_MODULAR_WING_IDS.filter((wing) => wingIsOpen(wing, bucket, booked));
    if (bucket.whole.length > 0) {
      datesByUnit.river.push(date);
      for (const hold of bucket.whole) idsByUnit.river.add(hold.id);
    }
    for (const wing of booked) {
      datesByUnit[wing].push(date);
      for (const hold of bucket.wings[wing]) idsByUnit[wing].add(hold.id);
    }
    if (booked.length > 0) wingSplitNights += 1;

    if (bucket.whole.length >= 2) {
      alertDrafts.push({
        date,
        kind: 'same_wing',
        wings: [],
        reservationIds: holdIds(bucket.whole),
        guestLabels: holdGuests(bucket.whole),
      });
    }
    if (bucket.whole.length > 0 && booked.some((wing) => modularUnitsConflict('river', wing))) {
      const wingHolds = booked.flatMap((wing) => bucket.wings[wing]);
      alertDrafts.push({
        date,
        kind: 'whole_collision',
        wings: [...booked],
        reservationIds: unique([...holdIds(bucket.whole), ...holdIds(wingHolds)]),
        guestLabels: unique([...holdGuests(bucket.whole), ...holdGuests(wingHolds)]),
      });
    }
    for (const wing of RIVER_MODULAR_WING_IDS) {
      if (bucket.wings[wing].length < 2) continue;
      alertDrafts.push({
        date,
        kind: 'same_wing',
        wings: [wing],
        reservationIds: holdIds(bucket.wings[wing]),
        guestLabels: holdGuests(bucket.wings[wing]),
      });
    }
    if (bucket.whole.length === 0 && booked.length >= 2 && booked.every((wing) => open.every((other) => !modularUnitsConflict(wing, other)))) {
      const wingHolds = booked.flatMap((wing) => bucket.wings[wing]);
      alertDrafts.push({
        date,
        kind: 'wing_share',
        wings: [...booked],
        reservationIds: unique(holdIds(wingHolds)),
        guestLabels: unique(holdGuests(wingHolds)),
      });
    }
    if (bucket.whole.length === 0 && booked.length > 0 && open.length > 0) {
      const wingHolds = booked.flatMap((wing) => bucket.wings[wing]);
      opportunityDrafts.push({
        date,
        booked: [...booked],
        open: [...open],
        reservationIds: unique(holdIds(wingHolds)),
        guestLabels: unique(holdGuests(wingHolds)),
      });
    }
  }

  const occupancy: UnitOccupancy[] = units.map((unit) => ({
    unit: unit.id,
    name: unit.name,
    nights: datesByUnit[unit.id].length,
    dates: datesByUnit[unit.id],
    reservationIds: publishIds(idsByUnit[unit.id]),
  }));

  const opportunities: CoSellWindow[] = groupRuns(
    opportunityDrafts,
    (row) => `${row.booked.join('+')}|${row.open.join('+')}`,
  ).map((group) => {
    const sample = group[0];
    const booked = sample?.booked ?? [];
    const open = sample?.open ?? [];
    const nightDates = group.map((row) => row.date);
    const span = closeSpan(nightDates);
    const bookedNames = booked.map(wingName);
    const openNames = open.map(wingName);
    const reservationIds = unique(group.flatMap((row) => row.reservationIds));
    const guestLabels = unique(group.flatMap((row) => row.guestLabels));
    return {
      from: span.from,
      until: span.until,
      nights: nightDates.length,
      dates: nightDates,
      booked,
      open,
      bookedNames,
      openNames,
      reservationIds: publishIds(reservationIds),
      summary: coSellSummary(span.from, span.until, bookedNames, openNames, guestLabels),
    };
  });

  const alerts: ModularAlert[] = groupRuns(alertDrafts, (row) => `${row.kind}|${row.wings.join('+')}`).map((group) => {
    const sample = group[0];
    const kind = sample?.kind ?? 'wing_share';
    const wings = sample?.wings ?? [];
    const nightDates = group.map((row) => row.date);
    const span = closeSpan(nightDates);
    const reservationIds = unique(group.flatMap((row) => row.reservationIds));
    const guestLabels = unique(group.flatMap((row) => row.guestLabels));
    return {
      from: span.from,
      until: span.until,
      nights: nightDates.length,
      dates: nightDates,
      kind,
      wings,
      reservationIds: publishIds(reservationIds),
      summary: alertSummary(kind, span.from, span.until, wings, guestLabels),
    };
  });

  const alertNights = new Set(alertDrafts.map((row) => row.date)).size;
  const draft: Omit<RiverModularReport, 'brief'> = {
    propertyId: 'river',
    todayIso: window.todayIso,
    from: window.from,
    until: window.until,
    lastNight,
    nightCount: dates.length,
    place: PLACE,
    wholeNights: datesByUnit.river.length,
    wingSplitNights,
    coSellNights: opportunityDrafts.length,
    alertNights,
    units,
    occupancy,
    opportunities,
    alerts,
  };
  return { ...draft, brief: formatRiverModularBrief(draft) };
}
