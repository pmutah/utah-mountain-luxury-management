/**
 * Owner housekeeping dispatch for the next departures.
 *
 * Reads confirmed reservations and builds a crew sheet: date, house, wing, urgency,
 * next-stay headcount, and the amenity checklist. Guest names, email, phone, payouts,
 * door codes, and Wi-Fi passwords are never copied. Lindon is omitted entirely when
 * `hideLindon` is set. This module does not write reservations.
 */
import { riverCombo } from './stay-properties';
import type { Reservation } from './api';
import { houseFacts, houseProfile } from './house-catalog';
import { houseRules } from './house-rules';
import { addDays, denverToday, isRealDay } from './market/dates';
import type { HouseId } from './market/types';
import { noteGuestCount } from './note-party';
import { RIVER_UNIT_DETAIL } from './river-units';

export const HOUSEKEEPING_LOOKAHEADS = [7, 14, 30] as const;
export type HousekeepingLookahead = (typeof HOUSEKEEPING_LOOKAHEADS)[number];
export const DEFAULT_HOUSEKEEPING_LOOKAHEAD: HousekeepingLookahead = 30;

export const DISPATCH_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type DispatchHouseId = (typeof DISPATCH_HOUSES)[number];
export type DispatchHouseFilter = 'all' | DispatchHouseId;

export const RIVER_DISPATCH_WINGS = ['main', 'rec', 'garage'] as const;
export type RiverDispatchWing = (typeof RIVER_DISPATCH_WINGS)[number];

export type DispatchScope = 'whole' | RiverDispatchWing | 'mixed';
export type TurnUrgency = 'same-day-turn' | 'next-day-turn' | 'standard-turn';

export type DispatchCheck = {
  id: string;
  label: string;
};

export type HousekeepingTurn = {
  id: string;
  checkout: string;
  house: DispatchHouseId;
  houseLabel: string;
  scope: DispatchScope;
  scopeLabel: string;
  urgency: TurnUrgency;
  /** Nights empty after checkout. Null when no confirmed stay follows on this scope. */
  openNights: number | null;
  nextCheckIn: string | null;
  /** Party size from the next stay's note. Null when that note does not say. */
  nextHeadcount: number | null;
  checklist: readonly DispatchCheck[];
  priorityLine: string;
};

export type HousekeepingCounts = {
  turns: number;
  sameDay: number;
  nextDay: number;
  standard: number;
  /** Visible houses only. Lindon is absent when `hideLindon` is set. */
  byHouse: Partial<Record<DispatchHouseId, number>>;
};

export type HousekeepingDispatch = {
  todayIso: string;
  lookaheadDays: number;
  through: string;
  hideLindon: boolean;
  house: DispatchHouseFilter;
  turns: readonly HousekeepingTurn[];
  counts: HousekeepingCounts;
};

export type HousekeepingOptions = {
  todayIso?: string;
  lookaheadDays?: number;
  hideLindon?: boolean;
  house?: DispatchHouseFilter;
};

const HOUSE_LABEL: Record<DispatchHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const URGENCY_LABEL: Record<TurnUrgency, string> = {
  'same-day-turn': 'Same-day turn',
  'next-day-turn': 'Next-day turn',
  'standard-turn': 'Standard turn',
};

const EXCLUDED_STATUS = new Set(['cancelled', 'canceled', 'blocked', 'declined']);
const LEAK = /\$|door\s*code|wi-?fi|password/i;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /\b\d{3}[-.\s)]\d{3}[-.\s]\d{4}\b/;
const NIGHT_GUARD = 400;

type Occupancy = {
  house: DispatchHouseId;
  whole: boolean;
  wings: RiverDispatchWing[];
};

type StayRow = {
  stay: Reservation;
  occupancy: Occupancy;
};

export function visibleDispatchHouses(hideLindon = false): DispatchHouseId[] {
  if (!hideLindon) return [...DISPATCH_HOUSES];
  return DISPATCH_HOUSES.filter((house) => house !== 'lindon');
}

export function urgencyLabel(urgency: TurnUrgency): string {
  return URGENCY_LABEL[urgency];
}

/** Blank status is a confirmed stay. Cancelled, blocked, and declined stays stay off the sheet. */
export function isDispatchStay(status: string | undefined | null): boolean {
  if (typeof status !== 'string') return true;
  const value = status.trim().toLowerCase();
  if (!value) return true;
  return !EXCLUDED_STATUS.has(value);
}

/** Zero nights is a same-day turn. One night is next-day. Two or more, or no next stay, is standard. */
export function classifyTurnUrgency(openNights: number | null): TurnUrgency {
  if (openNights === 0) return 'same-day-turn';
  if (openNights === 1) return 'next-day-turn';
  return 'standard-turn';
}

export function normalizeLookahead(days: number | undefined): number {
  if (days === 7 || days === 14 || days === 30) return days;
  if (typeof days === 'number' && Number.isInteger(days) && days >= 1 && days <= 90) return days;
  return DEFAULT_HOUSEKEEPING_LOOKAHEAD;
}

function leaks(text: string): boolean {
  return LEAK.test(text) || EMAIL.test(text) || PHONE.test(text);
}

function houseOf(propertyId: string | undefined): DispatchHouseId | null {
  if (!propertyId) return null;
  const id = propertyId.trim().toLowerCase();
  if (id === 'lindon' || id.startsWith('lindon:') || id.startsWith('lindon-')) return 'lindon';
  if (id === 'ranch' || id.startsWith('ranch:') || id.startsWith('ranch-')) return 'ranch';
  if (id === 'river' || id.startsWith('river:') || id.startsWith('river-')) return 'river';
  return null;
}

function parseWing(raw: string): RiverDispatchWing | 'whole' | null {
  const value = raw.trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (!value) return null;
  if (value === 'main-lodge' || value === 'main' || value === 'lodge' || value === 'river-main') return 'main';
  if (value === 'recreation-wing' || value === 'rec' || value === 'recreation' || value === 'rec-wing' || value === 'river-rec') {
    return 'rec';
  }
  if (value === 'garage-suite' || value === 'garage' || value === 'river-garage') return 'garage';
  if (value === 'whole' || value === 'whole-house' || value === 'wholehouse' || value === 'all' || value === 'river' || value === 'river-house') {
    return 'whole';
  }
  return null;
}

function readTokens(stay: Reservation): string[] {
  const tokens: string[] = [];
  const id = stay.propertyId.trim().toLowerCase();
  const combo = riverCombo(id);
  if (combo) return [...combo.units];
  if (id.startsWith('river:')) {
    const suffix = id.slice('river:'.length).trim();
    if (suffix) tokens.push(suffix);
  } else if (id.startsWith('river-') && id !== 'river-house') {
    tokens.push(id.slice('river-'.length));
  }
  if (Array.isArray(stay.units)) {
    for (const unit of stay.units) {
      if (typeof unit === 'string' && unit.trim()) tokens.push(unit);
    }
  }
  return tokens;
}

function occupancyOf(stay: Reservation): Occupancy | null {
  const house = houseOf(stay.propertyId);
  if (!house) return null;
  if (house !== 'river') return { house, whole: true, wings: [] };
  const wings = new Set<RiverDispatchWing>();
  let explicitWhole = false;
  const tokens = readTokens(stay);
  for (const token of tokens) {
    const parsed = parseWing(token);
    if (parsed === 'whole') explicitWhole = true;
    else if (parsed) wings.add(parsed);
  }
  const ordered = RIVER_DISPATCH_WINGS.filter((wing) => wings.has(wing));
  if (explicitWhole || ordered.length === 0 || ordered.length >= RIVER_DISPATCH_WINGS.length) {
    return { house, whole: true, wings: [...RIVER_DISPATCH_WINGS] };
  }
  return { house, whole: false, wings: ordered };
}

function overlaps(left: Occupancy, right: Occupancy): boolean {
  if (left.house !== right.house) return false;
  if (left.house !== 'river') return true;
  if (left.whole || right.whole) return true;
  return left.wings.some((wing) => right.wings.includes(wing));
}

function nightsBetween(from: string, to: string): number {
  if (!isRealDay(from) || !isRealDay(to) || to < from) return 0;
  let count = 0;
  let cursor = from;
  while (cursor < to && count < NIGHT_GUARD) {
    cursor = addDays(cursor, 1);
    count += 1;
  }
  return count;
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function unitForWing(wing: RiverDispatchWing) {
  const id = wing === 'main' ? 'main-lodge' : wing === 'rec' ? 'recreation-wing' : 'garage-suite';
  const unit = RIVER_UNIT_DETAIL.find((row) => row.id === id);
  if (!unit) throw new Error(`Missing River unit ${id}`);
  return unit;
}

function shortUnitName(name: string): string {
  const short = name.replace(/^River\s+/i, '').trim();
  return short || name;
}

function scopeOf(occupancy: Occupancy): DispatchScope {
  if (occupancy.house !== 'river' || occupancy.whole) return 'whole';
  if (occupancy.wings.length === 1) return occupancy.wings[0] ?? 'whole';
  return 'mixed';
}

function scopeLabel(occupancy: Occupancy): string {
  if (occupancy.house !== 'river' || occupancy.whole) return 'Whole house';
  return occupancy.wings.map((wing) => shortUnitName(unitForWing(wing).name)).join(' + ');
}

function hasPublishedAmenity(house: HouseId, pattern: RegExp): boolean {
  const profile = houseProfile(house);
  for (const group of profile.amenityGroups) {
    if (group.items.some((item) => pattern.test(item) && !leaks(item))) return true;
  }
  for (const highlight of profile.highlights) {
    const line = `${highlight.title}. ${highlight.detail}`;
    if (pattern.test(line) && !leaks(line)) return true;
  }
  return false;
}

function hotTubCoverLine(house: HouseId): string {
  const text = houseRules(house).find((rule) => rule.id === 'tub')?.text ?? '';
  const sentence = text
    .split(/(?<=\.)\s+/)
    .map((part) => part.trim())
    .find((part) => /cover/i.test(part));
  if (!sentence || leaks(sentence)) return '';
  return sentence.replace(/\.$/, '').trim();
}

function clock(house: HouseId, label: 'Check-in' | 'Check-out'): string {
  const value = houseFacts(house).find((fact) => fact.label === label)?.value?.trim() ?? '';
  if (!value || leaks(value)) return '';
  return value;
}

function pushCheck(list: DispatchCheck[], id: string, label: string) {
  if (!label.trim() || leaks(label)) return;
  list.push({ id, label });
}

function linenCheck(occupancy: Occupancy): DispatchCheck {
  if (occupancy.house === 'river') {
    const units = occupancy.whole ? [...RIVER_UNIT_DETAIL] : occupancy.wings.map((wing) => unitForWing(wing));
    const bedrooms = units.reduce((sum, unit) => sum + unit.bedrooms, 0);
    const beds = units.reduce((sum, unit) => sum + unit.beds, 0);
    const baths = units.reduce((sum, unit) => sum + unit.baths, 0);
    const names = units.map((unit) => shortUnitName(unit.name)).join(', ');
    const where = occupancy.whole ? `whole house — ${names}` : names;
    return {
      id: 'linen',
      label: `Linen reset — ${where} — ${plural(bedrooms, 'bedroom')}, ${plural(beds, 'bed')}, ${plural(baths, 'bath')}`,
    };
  }
  const facts = houseFacts(occupancy.house);
  const bedrooms = facts.find((fact) => fact.label === 'Bedrooms')?.value ?? '';
  const baths = facts.find((fact) => fact.label === 'Baths')?.value ?? '';
  const detail = [bedrooms ? `${bedrooms} bedrooms` : '', baths ? `${baths} baths` : ''].filter(Boolean).join(', ');
  return { id: 'linen', label: detail ? `Linen reset — ${detail}` : 'Linen reset' };
}

/** House-accurate turnover checks for the scope being cleaned. */
export function turnoverChecklist(occupancy: Occupancy): DispatchCheck[] {
  const checks: DispatchCheck[] = [];
  const linen = linenCheck(occupancy);
  if (!leaks(linen.label)) checks.push(linen);
  const house = occupancy.house;

  if (house === 'river' && (occupancy.whole || occupancy.wings.includes('main'))) {
    if (hasPublishedAmenity('river', /hot tub/i)) pushCheck(checks, 'hot-tub-water', 'Hot tub water check');
    if (hasPublishedAmenity('river', /sauna/i)) pushCheck(checks, 'barrel-sauna', 'Barrel sauna reset');
    if (RIVER_UNIT_DETAIL.length > 1) pushCheck(checks, 'wing-divider', 'Wing divider check');
    return checks;
  }

  if (house === 'river') return checks;

  if (house === 'ranch') {
    if (hasPublishedAmenity('ranch', /pergola/i) && hasPublishedAmenity('ranch', /hot tub/i)) {
      const cover = hotTubCoverLine('ranch');
      pushCheck(checks, 'pergola-hot-tub', cover ? `Pergola hot tub check. ${cover}` : 'Pergola hot tub check');
    }
    if (hasPublishedAmenity('ranch', /game room/i)) pushCheck(checks, 'game-room', 'Game room reset');
    return checks;
  }

  if (hasPublishedAmenity('lindon', /stone fireplace/i)) pushCheck(checks, 'stone-fireplace', 'Stone fireplace reset');
  const outside = houseProfile('lindon').amenityGroups.find((group) => /outside/i.test(group.title));
  if (outside?.items.some((item) => /balcony|porch|yard/i.test(item) && !leaks(item))) {
    pushCheck(checks, 'patio', 'Patio reset');
  }
  return checks;
}

function priorityLine(house: DispatchHouseId, urgency: TurnUrgency, openNights: number | null): string {
  if (urgency === 'same-day-turn') {
    const checkOut = clock(house, 'Check-out');
    const checkIn = clock(house, 'Check-in');
    if (checkOut && checkIn) return `High priority between ${checkOut} checkout and ${checkIn} check-in.`;
    return 'High priority between checkout and check-in.';
  }
  if (urgency === 'next-day-turn') return 'Next-day turn. One night open after checkout.';
  if (openNights === null) return 'Standard turn. No next confirmed stay.';
  return `Standard turn. ${plural(openNights, 'night')} open after checkout.`;
}

function resolveToday(value: string | undefined): string {
  if (value && isRealDay(value)) return value;
  return denverToday();
}

function resolveHouse(house: DispatchHouseFilter | undefined, hideLindon: boolean): DispatchHouseFilter {
  if (hideLindon && house === 'lindon') return 'all';
  if (house === 'river' || house === 'ranch' || house === 'lindon') return house;
  return 'all';
}

function liveRows(reservations: readonly Reservation[], hideLindon: boolean): StayRow[] {
  const rows: StayRow[] = [];
  for (const stay of reservations) {
    if (!isDispatchStay(stay.status)) continue;
    if (!isRealDay(stay.checkIn) || !isRealDay(stay.checkOut) || !(stay.checkOut > stay.checkIn)) continue;
    const occupancy = occupancyOf(stay);
    if (!occupancy) continue;
    if (hideLindon && occupancy.house === 'lindon') continue;
    rows.push({ stay, occupancy });
  }
  return rows;
}

function nextRow(rows: readonly StayRow[], current: StayRow): StayRow | undefined {
  return rows
    .filter((other) => other.stay.id !== current.stay.id)
    .filter((other) => overlaps(current.occupancy, other.occupancy))
    .filter((other) => other.stay.checkIn >= current.stay.checkOut)
    .sort((a, b) => a.stay.checkIn.localeCompare(b.stay.checkIn) || a.stay.id.localeCompare(b.stay.id))[0];
}

function countHouses(turns: readonly HousekeepingTurn[], houses: readonly DispatchHouseId[]): Partial<Record<DispatchHouseId, number>> {
  const byHouse: Partial<Record<DispatchHouseId, number>> = {};
  for (const house of houses) byHouse[house] = turns.filter((turn) => turn.house === house).length;
  return byHouse;
}

export function buildHousekeepingDispatch(
  reservations: readonly Reservation[],
  options: HousekeepingOptions = {},
): HousekeepingDispatch {
  const hideLindon = options.hideLindon === true;
  const todayIso = resolveToday(options.todayIso);
  const lookaheadDays = normalizeLookahead(options.lookaheadDays);
  const through = addDays(todayIso, lookaheadDays);
  const house = resolveHouse(options.house, hideLindon);
  const rows = liveRows(reservations, hideLindon);
  const seen = new Map<string, number>();
  const turns: HousekeepingTurn[] = [];

  for (const row of rows) {
    if (row.stay.checkOut < todayIso || row.stay.checkOut > through) continue;
    if (house !== 'all' && row.occupancy.house !== house) continue;
    const next = nextRow(rows, row);
    const openNights = next ? nightsBetween(row.stay.checkOut, next.stay.checkIn) : null;
    const urgency = classifyTurnUrgency(openNights);
    const scope = scopeOf(row.occupancy);
    const base = `hk-${row.stay.checkOut}-${row.occupancy.house}-${scope}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    turns.push({
      id: n === 1 ? base : `${base}-${n}`,
      checkout: row.stay.checkOut,
      house: row.occupancy.house,
      houseLabel: HOUSE_LABEL[row.occupancy.house],
      scope,
      scopeLabel: scopeLabel(row.occupancy),
      urgency,
      openNights,
      nextCheckIn: next?.stay.checkIn ?? null,
      nextHeadcount: next ? noteGuestCount(next.stay.note) : null,
      checklist: turnoverChecklist(row.occupancy),
      priorityLine: priorityLine(row.occupancy.house, urgency, openNights),
    });
  }

  const houseOrder = new Map(DISPATCH_HOUSES.map((id, index) => [id, index]));
  const scopeOrder = new Map<DispatchScope, number>([
    ['whole', 0],
    ['main', 1],
    ['rec', 2],
    ['garage', 3],
    ['mixed', 4],
  ]);
  turns.sort(
    (a, b) =>
      a.checkout.localeCompare(b.checkout) ||
      (houseOrder.get(a.house) ?? 0) - (houseOrder.get(b.house) ?? 0) ||
      (scopeOrder.get(a.scope) ?? 0) - (scopeOrder.get(b.scope) ?? 0) ||
      a.id.localeCompare(b.id),
  );

  const countedHouses = (house === 'all' ? visibleDispatchHouses(hideLindon) : [house]).filter(
    (id) => !(hideLindon && id === 'lindon'),
  );

  return {
    todayIso,
    lookaheadDays,
    through,
    hideLindon,
    house,
    turns,
    counts: {
      turns: turns.length,
      sameDay: turns.filter((turn) => turn.urgency === 'same-day-turn').length,
      nextDay: turns.filter((turn) => turn.urgency === 'next-day-turn').length,
      standard: turns.filter((turn) => turn.urgency === 'standard-turn').length,
      byHouse: countHouses(turns, countedHouses),
    },
  };
}

function turnBlock(turn: HousekeepingTurn): string[] {
  const next = turn.nextCheckIn
    ? `Next stay ${turn.nextCheckIn}. ${turn.nextHeadcount === null ? 'Headcount not on the booking.' : `Headcount ${turn.nextHeadcount}.`}`
    : 'No next confirmed stay.';
  return [
    `${turn.checkout} · ${turn.houseLabel} · ${turn.scopeLabel} · ${urgencyLabel(turn.urgency)}`,
    next,
    turn.priorityLine,
    'Checklist:',
    ...turn.checklist.map((item) => `- ${item.label}`),
  ];
}

function textLeaks(text: string): boolean {
  return leaks(text);
}

function sealBrief(text: string): string {
  const sealed = text.endsWith('\n') ? text : `${text}\n`;
  if (!textLeaks(sealed)) return sealed;
  return 'HOUSEKEEPING DISPATCH BRIEF\nThis brief was withheld because it failed the privacy check.\n';
}

function sealCsv(text: string): string {
  const sealed = text.endsWith('\n') ? text : `${text}\n`;
  if (!textLeaks(sealed)) return sealed;
  return 'checkout,house,scope,urgency,next_check_in,open_nights,next_headcount,checklist\n';
}

/** Mobile crew brief. Dates, house, wing, urgency, headcount, and the checklist only. */
export function housekeepingBrief(report: HousekeepingDispatch): string {
  const lines = [
    'HOUSEKEEPING DISPATCH BRIEF',
    `As of ${report.todayIso}. Departures through ${report.through} (${plural(report.lookaheadDays, 'day')}).`,
    `${plural(report.counts.turns, 'turn')}. ${report.counts.sameDay} same-day. ${report.counts.nextDay} next-day. ${report.counts.standard} standard.`,
    'Crew sheet: dates, house, wing, urgency, next-stay headcount, and the amenity checklist.',
    '',
  ];
  if (report.turns.length === 0) {
    lines.push('No departures in this window.');
  } else {
    report.turns.forEach((turn, index) => {
      if (index > 0) lines.push('');
      lines.push(...turnBlock(turn));
    });
  }
  return sealBrief(lines.join('\n'));
}

function csvCell(value: string): string {
  const guarded = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${guarded.replace(/"/g, '""')}"`;
}

/** Spreadsheet of the same crew fields. One row per turn. */
export function housekeepingCsv(report: HousekeepingDispatch): string {
  const header = ['checkout', 'house', 'scope', 'urgency', 'next_check_in', 'open_nights', 'next_headcount', 'checklist'];
  const rows = [header.map(csvCell).join(',')];
  for (const turn of report.turns) {
    rows.push(
      [
        turn.checkout,
        turn.houseLabel,
        turn.scopeLabel,
        turn.urgency,
        turn.nextCheckIn ?? '',
        turn.openNights === null ? '' : String(turn.openNights),
        turn.nextHeadcount === null ? '' : String(turn.nextHeadcount),
        turn.checklist.map((item) => item.label).join(' | '),
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return sealCsv(rows.join('\n'));
}
