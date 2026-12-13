import { SLEEPS_TOGETHER } from './house-stay';
import { addDays, denverToday, isRealDay, isWeekendNight, weekdayIndex } from './market/dates';
import { eventNameOn, NAMED_EVENTS } from './market/events';
import type { YearPace } from './market/fill';
import type { QuotedSheetNight } from './market/rate-sheet';
import { nightAsk } from './market/rates';
import type { HouseId } from './market/types';
import { directNight, quoteStay } from './quote';
import { shortestStay } from './shortest-stay';
import { checkoutCrosses, monthLabel, shiftMonth } from './stay-calendar';

/**
 * A real calendar of nights a guest can ask for.
 * Prices come only from `directNight` (the approved sheet or the published card).
 * When the calendar is not live, no night is marked open.
 */

export const HEATMAP_FOOTER =
  'Selecting dates fills the reserve card. It does not hold dates and nothing is charged until a request is sent and confirmed.';

export const HEATMAP_LOADING_NOTE = 'The calendar is still loading. No night is marked open.';

export const HEATMAP_OFF_NOTE = 'The calendar is not loaded. No night is marked open.';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const GRID_WEEKS = 6;
const GRID_DAYS = WEEKDAYS.length * GRID_WEEKS;
const OPEN_STATUSES: readonly HeatNightStatus[] = ['value', 'open', 'peak', 'event'];

export type HeatmapCalendar = 'loading' | 'live' | 'off';
export type HeatmapHorizon = 6 | 12;
export type HeatmapFilter = 'all' | 'value' | 'weekends' | 'events' | 'compound';
export type HeatmapFocus = HouseId | 'compound';
export type HeatNightStatus =
  | 'unread'
  | 'past'
  | 'closed'
  | 'booked'
  | 'held'
  | 'too-short'
  | 'value'
  | 'open'
  | 'peak'
  | 'event';

export type HeatHighlightKind = 'value' | 'weekend' | 'event' | 'compound';

export type HeatmapSource = {
  calendar: HeatmapCalendar;
  taken: Record<HouseId, readonly string[]>;
  closed: Record<HouseId, readonly string[]>;
  held?: Record<HouseId, readonly string[]>;
  approved?: Record<HouseId, readonly QuotedSheetNight[]>;
  pace?: Record<HouseId, YearPace>;
  asOf?: string;
  horizon?: HeatmapHorizon;
  showPrices?: boolean;
};

export type HeatmapInput = HeatmapSource & {
  house: HouseId | 'all';
  focus?: HeatmapFocus;
  filter?: HeatmapFilter;
  /** Compound view, same as the River + Ranch filter. */
  mode?: 'house' | 'compound';
};

export type HeatCell = {
  iso: string;
  inMonth: boolean;
  status: HeatNightStatus;
  weekday: number;
  weekdayName: string;
  season: string | null;
  eventName: string | null;
  minNights: number;
  /** Shortest stay that can start this night. Null when it cannot start one. */
  startNights: number | null;
  /** Checkout morning for that shortest stay. */
  pickCheckOut: string | null;
  /** Direct nightly rate. Null when prices are hidden, the calendar is not live, or the night is not a rate night. */
  direct: number | null;
  promo: boolean;
  approved: boolean;
  pickable: boolean;
  /** A together stay can start this night. River and Ranch are both free, and the shortest shared stay crosses nothing. */
  compoundOpen: boolean;
};

export type HeatMonth = {
  yearMonth: string;
  label: string;
  cells: HeatCell[];
};

export type HeatHighlight = {
  kind: HeatHighlightKind;
  house: HouseId | 'compound';
  /** House id the reserve card should fill. Compound windows use the River House, matching the together calendar. */
  pickHouse: HouseId;
  checkIn: string;
  checkOut: string;
  nights: number;
  title: string;
  label: string;
  eventName: string | null;
  promo: boolean;
  /** Check-in night's direct rate, when prices may be shown. */
  direct: number | null;
  /** Sum of direct nights in the stay, when prices may be shown. Cleaning is not included. */
  lodging: number | null;
};

export type HeatmapCounts = {
  pickable: number;
  value: number;
  weekend: number;
  event: number;
  compound: number;
};

export type HeatmapModel = {
  calendar: HeatmapCalendar;
  live: boolean;
  unreadNote: string | null;
  asOf: string;
  horizon: HeatmapHorizon;
  focus: HeatmapFocus;
  filter: HeatmapFilter;
  showPrices: boolean;
  sleepsTogether: number;
  months: HeatMonth[];
  nights: HeatCell[];
  highlights: HeatHighlight[];
  counts: HeatmapCounts;
};

type NightFacts = Omit<HeatCell, 'inMonth'> & { rate: number };

type Bands = {
  taken: Record<HouseId, readonly string[]>;
  closed: Record<HouseId, readonly string[]>;
  held: Record<HouseId, readonly string[]>;
  blocked: Record<HouseId, readonly string[]>;
  sheet: Record<HouseId, readonly QuotedSheetNight[]>;
  pace: Record<HouseId, YearPace>;
};

type Compiled = {
  live: boolean;
  unreadNote: string | null;
  asOf: string;
  horizon: HeatmapHorizon;
  showPrices: boolean;
  horizonStart: string;
  horizonEnd: string;
  bands: Bands;
  houses: Record<HouseId, Map<string, NightFacts>>;
  compound: Map<string, NightFacts>;
};

export function isHeatmapOpen(status: HeatNightStatus): boolean {
  return OPEN_STATUSES.includes(status);
}

/** Quiet tones are never a green open cell. */
export function heatmapTone(status: HeatNightStatus): 'quiet' | 'value' | 'open' | 'peak' | 'event' {
  if (status === 'value') return 'value';
  if (status === 'open') return 'open';
  if (status === 'peak') return 'peak';
  if (status === 'event') return 'event';
  return 'quiet';
}

export function heatmapUnreadNote(calendar: HeatmapCalendar): string | null {
  if (calendar === 'live') return null;
  if (calendar === 'loading') return HEATMAP_LOADING_NOTE;
  return HEATMAP_OFF_NOTE;
}

export function resolveHeatmapFocus(input: {
  house: HouseId | 'all';
  focus?: HeatmapFocus;
  filter?: HeatmapFilter;
  mode?: 'house' | 'compound';
}): HeatmapFocus {
  if (input.mode === 'compound' || input.filter === 'compound' || input.focus === 'compound') return 'compound';
  if (input.focus === 'river' || input.focus === 'ranch' || input.focus === 'lindon') return input.focus;
  if (input.house === 'all') return 'river';
  return input.house;
}

export function cellMatchesFilter(cell: HeatCell, filter: HeatmapFilter): boolean {
  if (!cell.inMonth || cell.status === 'unread') return false;
  if (filter === 'all') return true;
  if (!isHeatmapOpen(cell.status)) return false;
  if (filter === 'value') return cell.status === 'value' || cell.promo;
  if (filter === 'weekends') return cell.weekday === 5 || cell.weekday === 6;
  if (filter === 'events') return cell.status === 'event';
  return cell.compoundOpen;
}

export function heatmapLongDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function buildAvailabilityHeatmap(input: HeatmapInput): HeatmapModel {
  const filter = input.filter ?? 'all';
  const focus = resolveHeatmapFocus(input);
  const compiled = compile(input);
  const showPrices = compiled.showPrices;
  const index = focus === 'compound' ? compiled.compound : compiled.houses[focus];
  const months = monthGrids(index, compiled.horizonStart.slice(0, 7), compiled.horizon);
  const nights = horizonNights(index, compiled.horizonStart, compiled.horizonEnd);
  const raw = compiled.live ? highlightsFor(compiled, focus, filter) : [];
  return {
    calendar: input.calendar,
    live: compiled.live,
    unreadNote: compiled.unreadNote,
    asOf: compiled.asOf,
    horizon: compiled.horizon,
    focus,
    filter,
    showPrices,
    sleepsTogether: SLEEPS_TOGETHER,
    months,
    nights,
    highlights: raw,
    counts: countNights(nights),
  };
}

export function findHeatmapHighlights(
  input: HeatmapSource & { house: HouseId | 'compound'; includeCompound?: boolean },
): HeatHighlight[] {
  const compiled = compile(input);
  if (!compiled.live) return [];
  const show = compiled.showPrices;
  if (input.house === 'compound') return collect(compiled.compound, 'compound', show, compiled);
  const own = collect(compiled.houses[input.house], input.house, show, compiled);
  if (input.includeCompound === false) return own;
  return [...own, ...collect(compiled.compound, 'compound', show, compiled)];
}

function compile(input: HeatmapSource): Compiled {
  const horizon: HeatmapHorizon = input.horizon === 12 ? 12 : 6;
  const asOf = input.asOf && isRealDay(input.asOf) ? input.asOf : denverToday();
  const unreadNote = heatmapUnreadNote(input.calendar);
  const horizonStart = `${asOf.slice(0, 7)}-01`;
  const horizonEnd = `${shiftMonth(asOf.slice(0, 7), horizon)}-01`;
  const showPrices = input.showPrices !== false && input.calendar === 'live';
  const bands = normalizeBands(input);
  const span = indexSpan(horizonStart, horizon);
  if (unreadNote) {
    const empty = emptyIndex(span);
    return {
      live: false,
      unreadNote,
      asOf,
      horizon,
      showPrices: false,
      horizonStart,
      horizonEnd,
      bands,
      houses: { river: empty, ranch: new Map(empty), lindon: new Map(empty) },
      compound: new Map(empty),
    };
  }
  const houses = {
    river: buildHouseIndex('river', span, asOf, showPrices, bands),
    ranch: buildHouseIndex('ranch', span, asOf, showPrices, bands),
    lindon: buildHouseIndex('lindon', span, asOf, showPrices, bands),
  };
  const compound = buildCompoundIndex(houses.river, houses.ranch, span, asOf, showPrices, bands);
  for (const [iso, row] of compound) {
    if (!row.compoundOpen) continue;
    const river = houses.river.get(iso);
    const ranch = houses.ranch.get(iso);
    if (river) river.compoundOpen = true;
    if (ranch) ranch.compoundOpen = true;
  }
  return {
    live: true,
    unreadNote: null,
    asOf,
    horizon,
    showPrices,
    horizonStart,
    horizonEnd,
    bands,
    houses,
    compound,
  };
}

function normalizeBands(input: HeatmapSource): Bands {
  const list = (row: readonly string[] | undefined) => row ?? [];
  const taken = {
    river: list(input.taken?.river),
    ranch: list(input.taken?.ranch),
    lindon: list(input.taken?.lindon),
  };
  const closed = {
    river: list(input.closed?.river),
    ranch: list(input.closed?.ranch),
    lindon: list(input.closed?.lindon),
  };
  const held = {
    river: list(input.held?.river),
    ranch: list(input.held?.ranch),
    lindon: list(input.held?.lindon),
  };
  const blocked = {
    river: [...new Set([...closed.river, ...held.river])],
    ranch: [...new Set([...closed.ranch, ...held.ranch])],
    lindon: [...new Set([...closed.lindon, ...held.lindon])],
  };
  return {
    taken,
    closed,
    held,
    blocked,
    sheet: {
      river: input.approved?.river ?? [],
      ranch: input.approved?.ranch ?? [],
      lindon: input.approved?.lindon ?? [],
    },
    pace: {
      river: input.pace?.river ?? 'unknown',
      ranch: input.pace?.ranch ?? 'unknown',
      lindon: input.pace?.lindon ?? 'unknown',
    },
  };
}

function indexSpan(horizonStart: string, horizon: HeatmapHorizon): { from: string; to: string } {
  const lastMonth = shiftMonth(horizonStart.slice(0, 7), horizon - 1);
  const lastGrid = addDays(`${lastMonth}-01`, -weekdayIndex(`${lastMonth}-01`));
  return {
    from: addDays(horizonStart, -weekdayIndex(horizonStart)),
    to: addDays(lastGrid, GRID_DAYS),
  };
}

function emptyIndex(span: { from: string; to: string }): Map<string, NightFacts> {
  const map = new Map<string, NightFacts>();
  let cursor = span.from;
  while (cursor < span.to) {
    map.set(cursor, unreadFacts(cursor));
    cursor = addDays(cursor, 1);
  }
  return map;
}

function unreadFacts(iso: string): NightFacts {
  const weekday = weekdayIndex(iso);
  return {
    iso,
    status: 'unread',
    weekday,
    weekdayName: WEEKDAYS[weekday] ?? 'Sunday',
    season: null,
    eventName: null,
    minNights: 0,
    startNights: null,
    pickCheckOut: null,
    direct: null,
    rate: 0,
    promo: false,
    approved: false,
    pickable: false,
    compoundOpen: false,
  };
}

function buildHouseIndex(
  house: HouseId,
  span: { from: string; to: string },
  asOf: string,
  showPrices: boolean,
  bands: Bands,
): Map<string, NightFacts> {
  const taken = new Set(bands.taken[house]);
  const closed = new Set(bands.closed[house]);
  const held = new Set(bands.held[house]);
  const medians = seasonMedians(house, span, asOf);
  const map = new Map<string, NightFacts>();
  let cursor = span.from;
  while (cursor < span.to) {
    map.set(cursor, classifyHouseNight(house, cursor, asOf, showPrices, bands, taken, closed, held, medians));
    cursor = addDays(cursor, 1);
  }
  return map;
}

function seasonMedians(house: HouseId, span: { from: string; to: string }, asOf: string): Map<string, number> {
  const samples = new Map<string, number[]>();
  let cursor = asOf > span.from ? asOf : span.from;
  while (cursor < span.to) {
    const ask = nightAsk(house, cursor);
    if (!ask.closed && cursor >= asOf) {
      const key = ask.season ?? 'published';
      const bucket = samples.get(key);
      if (bucket) bucket.push(ask.host);
      else samples.set(key, [ask.host]);
    }
    cursor = addDays(cursor, 1);
  }
  const medians = new Map<string, number>();
  for (const [key, values] of samples) {
    const mid = median(values);
    if (mid != null) medians.set(key, mid);
  }
  return medians;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
  return sorted[mid] ?? null;
}

function classifyHouseNight(
  house: HouseId,
  iso: string,
  asOf: string,
  showPrices: boolean,
  bands: Bands,
  taken: Set<string>,
  closed: Set<string>,
  held: Set<string>,
  medians: Map<string, number>,
): NightFacts {
  const weekday = weekdayIndex(iso);
  const ask = nightAsk(house, iso);
  const eventName = eventNameOn(iso);
  const shell = (status: HeatNightStatus, extra?: Partial<NightFacts>): NightFacts => ({
    iso,
    status,
    weekday,
    weekdayName: WEEKDAYS[weekday] ?? 'Sunday',
    season: ask.season,
    eventName,
    minNights: ask.minNights,
    startNights: null,
    pickCheckOut: null,
    direct: null,
    rate: 0,
    promo: false,
    approved: false,
    pickable: false,
    compoundOpen: false,
    ...extra,
  });

  if (iso < asOf) return shell('past');
  if (ask.closed || closed.has(iso)) return shell('closed');
  if (held.has(iso)) return shell('held');
  if (taken.has(iso)) return shell('booked');

  const start = shortestStay(house, iso, bands.taken[house], asOf, bands.pace[house], undefined, bands.blocked[house]);
  const priced = directNight(house, iso, bands.taken[house], asOf, bands.pace[house], bands.sheet[house]);
  const direct = showPrices ? priced.direct : null;
  if (!start) {
    return shell('too-short', {
      direct,
      rate: priced.direct,
      approved: priced.approved === true,
      season: priced.season,
    });
  }

  const weekend = isWeekendNight(iso);
  const promo = priced.promotionPercent === 20;
  const seasonMedian = medians.get(priced.season ?? 'published') ?? null;
  const below = seasonMedian != null && priced.direct < seasonMedian;
  let status: HeatNightStatus;
  if (eventName) status = 'event';
  else if (promo || (!weekend && !ask.lock && below)) status = 'value';
  else if (weekend || ask.lock || (seasonMedian != null && priced.direct > seasonMedian)) status = 'peak';
  else status = 'open';

  return shell(status, {
    startNights: start.nights,
    pickCheckOut: start.checkOut,
    direct,
    rate: priced.direct,
    promo,
    approved: priced.approved === true,
    pickable: true,
    season: priced.season,
  });
}

function buildCompoundIndex(
  river: Map<string, NightFacts>,
  ranch: Map<string, NightFacts>,
  span: { from: string; to: string },
  asOf: string,
  showPrices: boolean,
  bands: Bands,
): Map<string, NightFacts> {
  const map = new Map<string, NightFacts>();
  let cursor = span.from;
  while (cursor < span.to) {
    const left = river.get(cursor) ?? unreadFacts(cursor);
    const right = ranch.get(cursor) ?? unreadFacts(cursor);
    map.set(cursor, mergeCompound(cursor, left, right, asOf, showPrices, bands));
    cursor = addDays(cursor, 1);
  }
  return map;
}

function mergeCompound(
  iso: string,
  river: NightFacts,
  ranch: NightFacts,
  asOf: string,
  showPrices: boolean,
  bands: Bands,
): NightFacts {
  const blocked = worseBlock(river.status, ranch.status);
  const base: NightFacts = {
    iso,
    status: blocked ?? 'too-short',
    weekday: river.weekday,
    weekdayName: river.weekdayName,
    season: river.season ?? ranch.season,
    eventName: river.eventName ?? ranch.eventName,
    minNights: Math.max(river.minNights, ranch.minNights),
    startNights: null,
    pickCheckOut: null,
    direct: null,
    rate: 0,
    promo: false,
    approved: false,
    pickable: false,
    compoundOpen: false,
  };
  if (blocked) return base;
  const rate = river.rate + ranch.rate;
  const direct = showPrices ? rate : null;
  const approved = river.approved || ranch.approved;
  if (river.startNights == null || ranch.startNights == null) {
    return { ...base, direct, rate, approved };
  }
  const nights = Math.max(river.startNights, ranch.startNights);
  const checkOut = addDays(iso, nights);
  const riverOk = sharedStayOk('river', iso, checkOut, nights, river.startNights, asOf, bands);
  const ranchOk = sharedStayOk('ranch', iso, checkOut, nights, ranch.startNights, asOf, bands);
  if (!riverOk || !ranchOk) return { ...base, direct, rate, approved };
  const promo = river.promo || ranch.promo;
  const eventName = river.eventName ?? ranch.eventName;
  let status: HeatNightStatus = 'open';
  if (eventName) status = 'event';
  else if (promo || river.status === 'value' || ranch.status === 'value') status = 'value';
  else if (river.status === 'peak' || ranch.status === 'peak') status = 'peak';
  return {
    ...base,
    status,
    eventName,
    startNights: nights,
    pickCheckOut: checkOut,
    direct,
    rate,
    promo,
    approved,
    pickable: true,
    compoundOpen: true,
  };
}

function sharedStayOk(
  house: HouseId,
  checkIn: string,
  checkOut: string,
  nights: number,
  ownStart: number,
  asOf: string,
  bands: Bands,
): boolean {
  if (checkoutCrosses(checkIn, checkOut, house, bands.taken[house], bands.blocked[house])) return false;
  if (nights === ownStart) return true;
  return quoteStay(house, checkIn, checkOut, bands.taken[house], {
    asOf,
    pace: bands.pace[house],
    closed: bands.blocked[house],
    sheet: bands.sheet[house],
  }).ok;
}

function worseBlock(left: HeatNightStatus, right: HeatNightStatus): HeatNightStatus | null {
  const rank = (status: HeatNightStatus) =>
    status === 'past' ? 4 : status === 'closed' ? 3 : status === 'held' ? 2 : status === 'booked' ? 1 : 0;
  const score = Math.max(rank(left), rank(right));
  if (score === 4) return 'past';
  if (score === 3) return 'closed';
  if (score === 2) return 'held';
  if (score === 1) return 'booked';
  return null;
}

function monthGrids(index: Map<string, NightFacts>, startMonth: string, horizon: HeatmapHorizon): HeatMonth[] {
  const months: HeatMonth[] = [];
  for (let offset = 0; offset < horizon; offset += 1) {
    const yearMonth = shiftMonth(startMonth, offset);
    const gridStart = addDays(`${yearMonth}-01`, -weekdayIndex(`${yearMonth}-01`));
    const cells: HeatCell[] = [];
    for (let day = 0; day < GRID_DAYS; day += 1) {
      const iso = addDays(gridStart, day);
      const facts = index.get(iso) ?? unreadFacts(iso);
      cells.push(toCell(facts, iso.slice(0, 7) === yearMonth));
    }
    months.push({ yearMonth, label: monthLabel(yearMonth), cells });
  }
  return months;
}

function horizonNights(index: Map<string, NightFacts>, start: string, end: string): HeatCell[] {
  const nights: HeatCell[] = [];
  let cursor = start;
  while (cursor < end) {
    const facts = index.get(cursor);
    if (facts) nights.push(toCell(facts, true));
    cursor = addDays(cursor, 1);
  }
  return nights;
}

function toCell(facts: NightFacts, inMonth: boolean): HeatCell {
  return {
    iso: facts.iso,
    inMonth,
    status: facts.status,
    weekday: facts.weekday,
    weekdayName: facts.weekdayName,
    season: facts.season,
    eventName: facts.eventName,
    minNights: facts.minNights,
    startNights: facts.startNights,
    pickCheckOut: facts.pickCheckOut,
    direct: facts.direct,
    promo: facts.promo,
    approved: facts.approved,
    pickable: facts.pickable,
    compoundOpen: facts.compoundOpen,
  };
}

function countNights(nights: readonly HeatCell[]): HeatmapCounts {
  const counts: HeatmapCounts = { pickable: 0, value: 0, weekend: 0, event: 0, compound: 0 };
  for (const night of nights) {
    if (night.pickable) counts.pickable += 1;
    if (night.pickable && (night.status === 'value' || night.promo)) counts.value += 1;
    if (night.pickable && (night.weekday === 5 || night.weekday === 6)) counts.weekend += 1;
    if (night.pickable && night.status === 'event') counts.event += 1;
    if (night.compoundOpen) counts.compound += 1;
  }
  return counts;
}

function highlightsFor(compiled: Compiled, focus: HeatmapFocus, filter: HeatmapFilter): HeatHighlight[] {
  const show = compiled.showPrices;
  if (focus === 'compound') return curate(collect(compiled.compound, 'compound', show, compiled), filter, 'compound');
  const own = collect(compiled.houses[focus], focus, show, compiled);
  const withCompound = filter === 'all' ? [...own, ...collect(compiled.compound, 'compound', show, compiled)] : own;
  return curate(withCompound, filter, focus);
}

function curate(list: readonly HeatHighlight[], filter: HeatmapFilter, focus: HeatmapFocus): HeatHighlight[] {
  if (filter === 'weekends') return list.filter((row) => row.kind === 'weekend' && row.house === focus).slice(0, 4);
  if (filter === 'value') return list.filter((row) => row.kind === 'value' && row.house === focus).slice(0, 4);
  if (filter === 'events') return list.filter((row) => row.kind === 'event' && row.house === focus).slice(0, 4);
  if (filter === 'compound') return list.filter((row) => row.house === 'compound').slice(0, 4);
  const picked: HeatHighlight[] = [];
  const seen = new Set<string>();
  const take = (match: (row: HeatHighlight) => boolean) => {
    const found = list.find((row) => match(row) && !seen.has(`${row.house}|${row.checkIn}|${row.checkOut}`));
    if (!found) return;
    seen.add(`${found.house}|${found.checkIn}|${found.checkOut}`);
    picked.push(found);
  };
  if (focus === 'compound') {
    take((row) => row.house === 'compound' && row.kind === 'compound');
    take((row) => row.house === 'compound' && row.kind === 'weekend');
    take((row) => row.house === 'compound' && row.kind === 'value');
    take((row) => row.house === 'compound' && row.kind === 'event');
    return picked;
  }
  take((row) => row.house === focus && row.kind === 'weekend');
  take((row) => row.house === focus && row.kind === 'value');
  take((row) => row.house === focus && row.kind === 'event');
  take((row) => row.house === 'compound');
  return picked;
}

function collect(
  index: Map<string, NightFacts>,
  house: HouseId | 'compound',
  showPrices: boolean,
  compiled: Compiled,
): HeatHighlight[] {
  const rows = [...index.values()]
    .filter((row) => row.iso >= compiled.horizonStart && row.iso < compiled.horizonEnd)
    .sort((a, b) => a.iso.localeCompare(b.iso));
  const weekends = pickKind(rows, index, house, 'weekend', showPrices);
  const values = pickKind(rows, index, house, 'value', showPrices);
  const events = pickEvents(rows, index, house, showPrices);
  if (house !== 'compound') return [...weekends, ...values, ...events];
  const next = rows.find((row) => row.pickable && row.pickCheckOut && windowIntact(index, row.iso, row.pickCheckOut));
  const featured = next ? toHighlight(next, index, house, 'compound', showPrices, null) : null;
  return featured ? [featured, ...weekends, ...values, ...events] : [...weekends, ...values, ...events];
}

function pickKind(
  rows: readonly NightFacts[],
  index: Map<string, NightFacts>,
  house: HouseId | 'compound',
  kind: 'weekend' | 'value',
  showPrices: boolean,
): HeatHighlight[] {
  const matches = rows.filter((row) => {
    if (!row.pickable || !row.pickCheckOut) return false;
    if (!windowIntact(index, row.iso, row.pickCheckOut)) return false;
    if (kind === 'weekend') return row.weekday === 5;
    return row.status === 'value' || row.promo;
  });
  if (kind === 'value') {
    matches.sort((a, b) => {
      const promo = promoCount(index, b.iso, b.pickCheckOut!) - promoCount(index, a.iso, a.pickCheckOut!);
      if (promo !== 0) return promo;
      const price = stayRate(index, a.iso, a.pickCheckOut!) - stayRate(index, b.iso, b.pickCheckOut!);
      if (price !== 0) return price;
      return a.iso.localeCompare(b.iso);
    });
  }
  const picked: HeatHighlight[] = [];
  for (const row of matches) {
    if (picked.length >= 4) break;
    const checkOut = row.pickCheckOut!;
    if (picked.some((stay) => row.iso < stay.checkOut && stay.checkIn < checkOut)) continue;
    const eventName = eventOnStay(row.iso, checkOut);
    picked.push(toHighlight(row, index, house, kind, showPrices, eventName));
  }
  return picked;
}

function pickEvents(
  rows: readonly NightFacts[],
  index: Map<string, NightFacts>,
  house: HouseId | 'compound',
  showPrices: boolean,
): HeatHighlight[] {
  const picked: HeatHighlight[] = [];
  const seen = new Set<string>();
  for (const event of NAMED_EVENTS) {
    if (picked.length >= 4) break;
    const row = rows.find((night) => {
      if (!night.pickable || !night.pickCheckOut || seen.has(night.iso)) return false;
      if (!windowIntact(index, night.iso, night.pickCheckOut)) return false;
      return night.iso < event.end && event.start < night.pickCheckOut;
    });
    if (!row?.pickCheckOut) continue;
    seen.add(row.iso);
    picked.push(toHighlight(row, index, house, 'event', showPrices, event.name));
  }
  return picked;
}

function toHighlight(
  row: NightFacts,
  index: Map<string, NightFacts>,
  house: HouseId | 'compound',
  kind: HeatHighlightKind,
  showPrices: boolean,
  eventName: string | null,
): HeatHighlight {
  const checkOut = row.pickCheckOut ?? row.iso;
  const named = eventName ?? eventOnStay(row.iso, checkOut);
  const promo = promoCount(index, row.iso, checkOut) > 0;
  const lodging = stayRate(index, row.iso, checkOut);
  return {
    kind,
    house,
    pickHouse: house === 'compound' ? 'river' : house,
    checkIn: row.iso,
    checkOut,
    nights: spanNights(row.iso, checkOut),
    title: highlightTitle(kind, house, promo, named),
    label: `${shortWhen(row.iso)} – ${shortWhen(checkOut)}`,
    eventName: named,
    promo,
    direct: showPrices ? row.direct : null,
    lodging: showPrices ? lodging : null,
  };
}

function highlightTitle(kind: HeatHighlightKind, house: HouseId | 'compound', promo: boolean, eventName: string | null): string {
  if (kind === 'compound') return 'Next River + Ranch compound window';
  if (kind === 'weekend') return house === 'compound' ? 'Next River + Ranch weekend' : 'Next open weekend';
  if (kind === 'event') return eventName ?? 'Named event opening';
  if (promo) return house === 'compound' ? 'Best River + Ranch 20% off window' : 'Best 20% off value window';
  return house === 'compound' ? 'Best River + Ranch value window' : 'Best value open stay';
}

function windowIntact(index: Map<string, NightFacts>, checkIn: string, checkOut: string): boolean {
  if (checkOut <= checkIn) return false;
  let cursor = checkIn;
  let nights = 0;
  while (cursor < checkOut) {
    const row = index.get(cursor);
    if (!row) return false;
    if (cursor === checkIn && !row.pickable) return false;
    if (row.status === 'past' || row.status === 'closed' || row.status === 'booked' || row.status === 'held' || row.status === 'unread') {
      return false;
    }
    cursor = addDays(cursor, 1);
    nights += 1;
    if (nights > 28) return false;
  }
  return nights > 0;
}

function promoCount(index: Map<string, NightFacts>, checkIn: string, checkOut: string): number {
  let count = 0;
  let cursor = checkIn;
  while (cursor < checkOut) {
    if (index.get(cursor)?.promo) count += 1;
    cursor = addDays(cursor, 1);
  }
  return count;
}

function stayRate(index: Map<string, NightFacts>, checkIn: string, checkOut: string): number {
  let sum = 0;
  let cursor = checkIn;
  while (cursor < checkOut) {
    sum += index.get(cursor)?.rate ?? 0;
    cursor = addDays(cursor, 1);
  }
  return sum;
}

function eventOnStay(checkIn: string, checkOut: string): string | null {
  let cursor = checkIn;
  while (cursor < checkOut) {
    const name = eventNameOn(cursor);
    if (name) return name;
    cursor = addDays(cursor, 1);
  }
  return null;
}

function spanNights(checkIn: string, checkOut: string): number {
  let count = 0;
  let cursor = checkIn;
  while (cursor < checkOut && count <= 28) {
    count += 1;
    cursor = addDays(cursor, 1);
  }
  return count;
}

function shortWhen(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
