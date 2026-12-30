/**
 * Owner seasonal HVAC, freeze-guard, and pre-arrival comfort schedule.
 *
 * Reads confirmed stays and publishes a 14-day advisory. It does not change
 * thermostats, and it does not invent kilowatt-hour or utility-dollar savings.
 * Guest identity, money figures, and entry secrets stay off the sheet.
 * Lindon is omitted entirely when `hideLindon` is set.
 *
 * Pure functions only — no DOM, no network, no storage.
 */
import { riverCombo } from './stay-properties';
import type { Reservation } from './api';
import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';
import { addDays, denverToday, isRealDay } from './market/dates';
import { RIVER_UNIT_DETAIL } from './river-units';

export const ENERGY_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type EnergyHouseId = (typeof ENERGY_HOUSES)[number];
export type EnergyHouseFilter = 'all' | EnergyHouseId;

export const ENERGY_SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;
export type EnergySeason = (typeof ENERGY_SEASONS)[number];

export const COMFORT_MODES = ['guest_occupied', 'pre_arrival_prep', 'vacant_eco_window', 'turnover_day'] as const;
export type ComfortMode = (typeof COMFORT_MODES)[number];

export const RIVER_WINGS = ['main', 'rec', 'garage'] as const;
export type RiverWing = (typeof RIVER_WINGS)[number];

export const ENERGY_LOOKAHEAD_DAYS = 14;
/** Interior freeze-protection floor. Vacant winter setbacks stay at or above this. */
export const FREEZE_GUARD_F = 55;

export const HOUSE_LABEL: Record<EnergyHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const SEASON_LABEL: Record<EnergySeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
};

export const MODE_LABEL: Record<ComfortMode, string> = {
  guest_occupied: 'Guest comfort',
  pre_arrival_prep: 'Pre-arrival prep',
  vacant_eco_window: 'Vacant eco window',
  turnover_day: 'Turnover day',
};

export const READ_ONLY_NOTE =
  'Read-only advisory. This desk does not remotely change thermostats and does not fabricate kilowatt-hour or utility-dollar savings.';

export type EnergyScheduleOptions = {
  todayIso?: string;
  season?: EnergySeason;
  hideLindon?: boolean;
  house?: EnergyHouseFilter;
};

/** Facts for one house or River wing on one calendar date. `vacantNights` is the eco-candidate run. */
export type ComfortDayFacts = {
  occupiedTonight: boolean;
  occupiedLastNight: boolean;
  checkoutToday: boolean;
  checkInToday: boolean;
  checkInTomorrow: boolean;
  /**
   * Length of the eco-candidate run that contains this date.
   * A night immediately before check-in is not a candidate. Occupied nights are not candidates.
   * A run shorter than 2 must not become an eco window.
   */
  vacantNights: number;
};

export type ComfortClassification = {
  mode: ComfortMode;
  /** True only when a vacant eco setback is long enough to recommend. */
  ecoSafe: boolean;
};

export type EnergyAction = {
  id: string;
  label: string;
};

export type RiverWingDay = {
  wing: RiverWing;
  label: string;
  mode: ComfortMode;
  ecoSafe: boolean;
};

export type EnergyDayPlan = {
  id: string;
  date: string;
  house: EnergyHouseId;
  label: string;
  mode: ComfortMode;
  ecoSafe: boolean;
  freezeGuard: boolean;
  /** True only when the whole property is in a vacant eco window. Never true while any wing is in use. */
  fullHouseShutdown: boolean;
  occupiedWings: readonly RiverWing[];
  vacantEcoWings: readonly RiverWing[];
  wings: readonly RiverWingDay[];
  actions: readonly EnergyAction[];
  headline: string;
};

export type HouseEnergyCard = {
  house: EnergyHouseId;
  label: string;
  place: string;
  todayMode: ComfortMode;
  todayHeadline: string;
  freezeGuard: boolean;
  fullHouseShutdown: boolean;
  modeCounts: Record<ComfortMode, number>;
  actions: readonly EnergyAction[];
  wings: readonly RiverWingDay[];
};

export type EnergyAlert = {
  id: string;
  tone: 'freeze' | 'prep' | 'partial' | 'turnover';
  house: EnergyHouseId;
  date: string;
  text: string;
};

export type EnergyCounts = {
  days: number;
  guestOccupied: number;
  preArrival: number;
  ecoWindows: number;
  turnovers: number;
  /** Visible houses only. Lindon is absent when `hideLindon` is set. */
  byHouse: Partial<Record<EnergyHouseId, number>>;
};

export type EnergySchedule = {
  todayIso: string;
  through: string;
  lookaheadDays: number;
  season: EnergySeason;
  hideLindon: boolean;
  house: EnergyHouseFilter;
  readOnly: true;
  changesThermostats: false;
  quotesUtilitySavings: false;
  freezeFloorF: number;
  readOnlyNote: string;
  freezeBanner: string;
  houses: readonly EnergyHouseId[];
  days: readonly EnergyDayPlan[];
  cards: readonly HouseEnergyCard[];
  alerts: readonly EnergyAlert[];
  counts: EnergyCounts;
  brief: string;
};

const EXCLUDED_STATUS = new Set(['cancelled', 'canceled', 'blocked', 'declined']);
const LEAK = /\$|door\s*code|wi-?fi|password|\bkwh\b|801-/i;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /\b\d{3}[-.\s)]\d{3}[-.\s]\d{4}\b/;
const NIGHT_CAP = 60;

type Occupancy = {
  house: EnergyHouseId;
  whole: boolean;
  wings: RiverWing[];
};

type StayRow = {
  checkIn: string;
  checkOut: string;
  occupancy: Occupancy;
};

type WingSnapshot = RiverWingDay & { sameDay: boolean };

type PartialNote = {
  busy: string;
  busyCount: number;
  quiet: string;
};

export function visibleEnergyHouses(hideLindon = false): EnergyHouseId[] {
  if (!hideLindon) return [...ENERGY_HOUSES];
  return ENERGY_HOUSES.filter((house) => house !== 'lindon');
}

/** Blank status is a confirmed stay. Cancelled, blocked, and declined stays stay off the desk. */
export function isEnergyStay(status: string | undefined | null): boolean {
  if (typeof status !== 'string') return true;
  const value = status.trim().toLowerCase();
  if (!value) return true;
  return !EXCLUDED_STATUS.has(value);
}

/** Meteorological season for a Denver calendar day. Invalid dates use today in Denver. */
export function inferEnergySeason(todayIso?: string): EnergySeason {
  const day = todayIso && isRealDay(todayIso) ? todayIso : denverToday();
  const month = Number(day.slice(5, 7));
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'fall';
}

/**
 * Comfort class for one date.
 *
 * Guest nights never eco-setback. Arrival today (after a vacant night) or tomorrow is prep.
 * A same-day turn holds comfort. Checkout into a run of 2+ eco-candidate nights can set back
 * after departure. A shorter gap cannot.
 */
export function classifyComfortDay(facts: ComfortDayFacts): ComfortClassification {
  const nights = facts.vacantNights > 0 ? facts.vacantNights : 0;
  const sameDayTurn = facts.checkoutToday && facts.checkInToday;
  const arrivalAfterVacancy = facts.checkInToday && !facts.occupiedLastNight && !sameDayTurn;
  if (sameDayTurn) return { mode: 'turnover_day', ecoSafe: false };
  if (arrivalAfterVacancy) return { mode: 'pre_arrival_prep', ecoSafe: false };
  if (facts.occupiedTonight) return { mode: 'guest_occupied', ecoSafe: false };
  if (facts.checkInTomorrow) return { mode: 'pre_arrival_prep', ecoSafe: false };
  if (facts.checkoutToday) return { mode: 'turnover_day', ecoSafe: nights >= 2 };
  if (nights >= 2) return { mode: 'vacant_eco_window', ecoSafe: true };
  return { mode: 'pre_arrival_prep', ecoSafe: false };
}

export function buildEnergySchedule(
  reservations: readonly Reservation[],
  options: EnergyScheduleOptions = {},
): EnergySchedule {
  const hideLindon = options.hideLindon === true;
  const todayIso = resolveToday(options.todayIso);
  const season = resolveSeason(options.season, todayIso);
  const house = resolveHouse(options.house, hideLindon);
  const through = addDays(todayIso, ENERGY_LOOKAHEAD_DAYS - 1);
  const houses = housesInView(house, hideLindon);
  const rows = liveRows(Array.isArray(reservations) ? reservations : [], hideLindon);
  const dates = Array.from({ length: ENERGY_LOOKAHEAD_DAYS }, (_, index) => addDays(todayIso, index));
  const days = houses.flatMap((id) => dates.map((date) => buildDay(rows, id, date, season)));
  const cards = houses.map((id) => buildCard(id, season, days.filter((day) => day.house === id)));
  const alerts = buildAlerts(days, todayIso, season);
  const counts = buildCounts(days, houses);
  const body = {
    todayIso,
    through,
    lookaheadDays: ENERGY_LOOKAHEAD_DAYS,
    season,
    hideLindon,
    house,
    readOnly: true as const,
    changesThermostats: false as const,
    quotesUtilitySavings: false as const,
    freezeFloorF: FREEZE_GUARD_F,
    readOnlyNote: READ_ONLY_NOTE,
    freezeBanner: freezeBanner(season, houses),
    houses,
    days,
    cards,
    alerts,
    counts,
  };
  return { ...body, brief: energyBrief(body) };
}

/** Copyable 14-day brief. Rebuilt from the schedule fields, then privacy-sealed. */
export function energyBrief(schedule: Omit<EnergySchedule, 'brief'>): string {
  const lines = [
    '14-DAY ECO & PRE-ARRIVAL READINESS BRIEF',
    `As of ${schedule.todayIso}. Through ${schedule.through}. ${schedule.lookaheadDays} days. Season ${SEASON_LABEL[schedule.season]}.`,
    schedule.readOnlyNote,
  ];
  if (schedule.freezeBanner) lines.push(schedule.freezeBanner);
  lines.push('');
  if (schedule.alerts.length === 0) {
    lines.push('Alerts: none.');
  } else {
    lines.push('Alerts:');
    for (const alert of schedule.alerts) lines.push(`- ${alert.text}`);
  }
  lines.push('');
  if (schedule.cards.length === 0) {
    lines.push('No houses in this view.');
  }
  for (const card of schedule.cards) {
    lines.push(`${card.label} · ${card.place}`);
    lines.push(`Today: ${MODE_LABEL[card.todayMode]}. ${card.todayHeadline}`);
    for (const action of card.actions) lines.push(`- ${action.label}`);
    lines.push('Day plan:');
    for (const day of schedule.days) {
      if (day.house !== card.house) continue;
      lines.push(`${day.date} · ${MODE_LABEL[day.mode]} · ${day.headline}`);
    }
    lines.push('');
  }
  const counts = schedule.counts;
  lines.push(
    `Counts: ${counts.days} days. Guest comfort ${counts.guestOccupied}. Pre-arrival ${counts.preArrival}. Eco windows ${counts.ecoWindows}. Turnovers ${counts.turnovers}.`,
  );
  return sealBrief(lines.join('\n'));
}

function leaks(text: string): boolean {
  return LEAK.test(text) || EMAIL.test(text) || PHONE.test(text);
}

function sealBrief(text: string): string {
  const sealed = text.endsWith('\n') ? text : `${text}\n`;
  if (!leaks(sealed)) return sealed;
  return '14-DAY ECO & PRE-ARRIVAL READINESS BRIEF\nThis brief was withheld because it failed the privacy check.\n';
}

function resolveToday(value: string | undefined): string {
  if (value && isRealDay(value)) return value;
  return denverToday();
}

function resolveSeason(season: EnergySeason | undefined, todayIso: string): EnergySeason {
  if (season === 'winter' || season === 'spring' || season === 'summer' || season === 'fall') return season;
  return inferEnergySeason(todayIso);
}

function resolveHouse(house: EnergyHouseFilter | undefined, hideLindon: boolean): EnergyHouseFilter {
  if (hideLindon && house === 'lindon') return 'all';
  if (house === 'river' || house === 'ranch' || house === 'lindon') return house;
  return 'all';
}

function housesInView(house: EnergyHouseFilter, hideLindon: boolean): EnergyHouseId[] {
  const visible = visibleEnergyHouses(hideLindon);
  if (house === 'all') return visible;
  if (!visible.includes(house)) return visible;
  return [house];
}

function houseOf(propertyId: string | undefined): EnergyHouseId | null {
  if (!propertyId) return null;
  const id = propertyId.trim().toLowerCase();
  if (id === 'lindon' || id.startsWith('lindon:') || id.startsWith('lindon-')) return 'lindon';
  if (id === 'ranch' || id.startsWith('ranch:') || id.startsWith('ranch-')) return 'ranch';
  if (id === 'river' || id.startsWith('river:') || id.startsWith('river-')) return 'river';
  return null;
}

function parseWing(raw: string): RiverWing | 'whole' | null {
  const value = raw.trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (!value) return null;
  if (value === 'main-lodge' || value === 'main' || value === 'lodge' || value === 'river-main') return 'main';
  if (
    value === 'recreation-wing' ||
    value === 'rec' ||
    value === 'recreation' ||
    value === 'rec-wing' ||
    value === 'river-rec'
  ) {
    return 'rec';
  }
  if (value === 'garage-suite' || value === 'garage' || value === 'river-garage') return 'garage';
  if (
    value === 'whole' ||
    value === 'whole-house' ||
    value === 'wholehouse' ||
    value === 'all' ||
    value === 'river' ||
    value === 'river-house'
  ) {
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
  const wings = new Set<RiverWing>();
  let explicitWhole = false;
  for (const token of readTokens(stay)) {
    const parsed = parseWing(token);
    if (parsed === 'whole') explicitWhole = true;
    else if (parsed) wings.add(parsed);
  }
  const ordered = RIVER_WINGS.filter((wing) => wings.has(wing));
  if (explicitWhole || ordered.length === 0 || ordered.length >= RIVER_WINGS.length) {
    return { house, whole: true, wings: [...RIVER_WINGS] };
  }
  return { house, whole: false, wings: ordered };
}

function liveRows(reservations: readonly Reservation[], hideLindon: boolean): StayRow[] {
  const rows: StayRow[] = [];
  for (const stay of reservations) {
    if (!stay || typeof stay !== 'object') continue;
    if (!isEnergyStay(stay.status)) continue;
    if (typeof stay.propertyId !== 'string') continue;
    if (typeof stay.checkIn !== 'string' || typeof stay.checkOut !== 'string') continue;
    if (!isRealDay(stay.checkIn) || !isRealDay(stay.checkOut) || !(stay.checkOut > stay.checkIn)) continue;
    const occupancy = occupancyOf(stay);
    if (!occupancy) continue;
    if (hideLindon && occupancy.house === 'lindon') continue;
    rows.push({ checkIn: stay.checkIn, checkOut: stay.checkOut, occupancy });
  }
  return rows;
}

function coversWing(occupancy: Occupancy, wing: RiverWing): boolean {
  return occupancy.whole || occupancy.wings.includes(wing);
}

function rowsFor(rows: readonly StayRow[], house: EnergyHouseId, wing: RiverWing | null): StayRow[] {
  return rows.filter((row) => row.occupancy.house === house && (wing === null || coversWing(row.occupancy, wing)));
}

function nightOccupied(rows: readonly StayRow[], night: string): boolean {
  return rows.some((row) => row.checkIn <= night && night < row.checkOut);
}

function arrivesOn(rows: readonly StayRow[], date: string): boolean {
  return rows.some((row) => row.checkIn === date);
}

function departsOn(rows: readonly StayRow[], date: string): boolean {
  return rows.some((row) => row.checkOut === date);
}

/** Nights that are empty and are not the night before a check-in. */
function isEcoCandidate(rows: readonly StayRow[], night: string): boolean {
  if (nightOccupied(rows, night)) return false;
  if (arrivesOn(rows, addDays(night, 1))) return false;
  return true;
}

/** Full run length, looking backward and forward, so the last night of a long gap still counts. */
function ecoRunLength(rows: readonly StayRow[], date: string): number {
  if (!isEcoCandidate(rows, date)) return 0;
  let start = date;
  let back = 0;
  while (back < NIGHT_CAP && isEcoCandidate(rows, addDays(start, -1))) {
    start = addDays(start, -1);
    back += 1;
  }
  let count = 0;
  let cursor = start;
  while (count < NIGHT_CAP && isEcoCandidate(rows, cursor)) {
    count += 1;
    cursor = addDays(cursor, 1);
  }
  return count;
}

function factsFor(rows: readonly StayRow[], date: string): ComfortDayFacts & { sameDay: boolean } {
  const occupiedTonight = nightOccupied(rows, date);
  const occupiedLastNight = nightOccupied(rows, addDays(date, -1));
  const checkoutToday = departsOn(rows, date);
  const checkInToday = arrivesOn(rows, date);
  const checkInTomorrow = arrivesOn(rows, addDays(date, 1));
  return {
    occupiedTonight,
    occupiedLastNight,
    checkoutToday,
    checkInToday,
    checkInTomorrow,
    vacantNights: occupiedTonight ? 0 : ecoRunLength(rows, date),
    sameDay: checkoutToday && checkInToday,
  };
}

function wingLabel(wing: RiverWing): string {
  const id = wing === 'main' ? 'main-lodge' : wing === 'rec' ? 'recreation-wing' : 'garage-suite';
  const unit = RIVER_UNIT_DETAIL.find((row) => row.id === id);
  const name = unit?.name.replace(/^River\s+/i, '').trim();
  return name || wing;
}

function joinAnd(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function blocksShutdown(wing: WingSnapshot): boolean {
  if (wing.mode === 'vacant_eco_window') return false;
  if (wing.mode === 'turnover_day' && wing.ecoSafe) return false;
  return true;
}

function rollupMode(modes: readonly ComfortMode[]): ComfortMode {
  if (modes.some((mode) => mode === 'guest_occupied')) return 'guest_occupied';
  if (modes.some((mode) => mode === 'turnover_day')) return 'turnover_day';
  if (modes.some((mode) => mode === 'pre_arrival_prep')) return 'pre_arrival_prep';
  return 'vacant_eco_window';
}

function amenityItem(house: EnergyHouseId, pattern: RegExp): string | null {
  for (const group of houseProfile(house).amenityGroups) {
    for (const item of group.items) {
      if (pattern.test(item) && !leaks(item)) return item;
    }
  }
  return null;
}

function lowerFirst(text: string): string {
  if (!text) return text;
  return `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
}

function checkPhrase(item: string): string {
  return `Check the ${lowerFirst(item)}.`;
}

function floorSentence(): string {
  return `Never let the interior fall below ${FREEZE_GUARD_F}°F.`;
}

function freezeCopy(house: EnergyHouseId): string {
  const floor = floorSentence();
  if (house === 'river') return `Freeze-guard: ${floor} Provo Canyon cold snaps can drop fast.`;
  if (house === 'ranch') return `Freeze-guard: ${floor} Canyon cold snaps and the winter driveway stay on the note.`;
  return `Freeze-guard: ${floor} Keep the valley furnace at that floor.`;
}

function freezeBanner(season: EnergySeason, houses: readonly EnergyHouseId[]): string {
  if (season !== 'winter') return '';
  const floor = `Never let pipes drop below ${FREEZE_GUARD_F}°F.`;
  const canyon = houses.filter((house) => house === 'river' || house === 'ranch').map((house) => HOUSE_LABEL[house]);
  if (canyon.length === 0) return `Winter freeze-guard. ${floor} Keep the valley furnace at that floor.`;
  const valley = houses.includes('lindon') ? ` ${HOUSE_LABEL.lindon} keeps the valley furnace at that floor.` : '';
  return `Utah canyon freeze-guard. ${floor} ${joinAnd(canyon)} note canyon cold snaps on vacant eco windows.${valley}`;
}

function prepLine(house: EnergyHouseId, season: EnergySeason): string {
  if (house === 'lindon' && season === 'summer' && amenityItem('lindon', /air conditioning/i)) {
    return 'Valley AC pre-cool before arrival.';
  }
  if (house === 'lindon' && season === 'winter') return 'Warm the valley house with the furnace before arrival.';
  if (season === 'winter') return 'Warm the house before arrival.';
  if (season === 'summer') return 'Pre-cool the house before arrival.';
  return 'Bring the house to comfort before arrival.';
}

function placeLabel(house: EnergyHouseId, season: EnergySeason): string {
  if (house === 'river') return 'Provo Canyon';
  if (house === 'ranch') {
    if (season === 'winter') return 'Canyon cold snaps';
    const tub = amenityItem('ranch', /hot tub/i);
    if (tub && /pergola/i.test(tub)) return 'Pergola hot tub';
    return 'Group house';
  }
  return 'Utah Valley';
}

function pushAction(list: EnergyAction[], action: EnergyAction) {
  if (list.some((item) => item.id === action.id)) return;
  const label = action.label.replace(/\s+/g, ' ').trim();
  if (!label || leaks(label)) return;
  list.push({ id: action.id, label });
}

function readinessActions(house: EnergyHouseId, season: EnergySeason): EnergyAction[] {
  const actions: EnergyAction[] = [];
  if (house === 'river') {
    const tub = amenityItem('river', /^hot tub$/i);
    const sauna = amenityItem('river', /^barrel sauna$/i);
    const ev = amenityItem('river', /ev charger/i);
    if (tub) pushAction(actions, { id: 'hot-tub', label: checkPhrase(tub) });
    if (sauna) pushAction(actions, { id: 'barrel-sauna', label: checkPhrase(sauna) });
    if (ev) pushAction(actions, { id: 'ev-chargers', label: checkPhrase(ev) });
    return actions;
  }
  if (house === 'ranch') {
    const tub = amenityItem('ranch', /hot tub/i);
    if (tub && /pergola/i.test(tub)) pushAction(actions, { id: 'pergola-hot-tub', label: checkPhrase(tub) });
    else if (tub) pushAction(actions, { id: 'hot-tub', label: checkPhrase(tub) });
    const driveway = amenityItem('ranch', /driveway/i);
      if (season === 'winter' && driveway) {
      pushAction(actions, {
        id: 'winter-driveway',
        label: 'Canyon cold snap: check the winter driveway before arrival.',
      });
    }
    return actions;
  }
  return actions;
}

function restLabel(): string | null {
  const items = [
    amenityItem('river', /^hot tub$/i),
    amenityItem('river', /^barrel sauna$/i),
    amenityItem('river', /ev charger/i),
  ].filter((item): item is string => Boolean(item));
  if (items.length === 0) return null;
  return `${joinAnd(items.map(lowerFirst))} can rest while every wing is vacant.`;
}

function standingActions(house: EnergyHouseId): EnergyAction[] {
  const actions: EnergyAction[] = [];
  if (house === 'river') {
    const septic = houseStay('river').notes.some((note) => /septic/i.test(`${note.title} ${note.body}`));
    if (septic) {
      pushAction(actions, {
        id: 'septic-wings',
        label: 'The River House is on septic. Wings stay independent: main lodge, recreation wing, and garage suite.',
      });
    }
  }
  if (house === 'ranch') {
    const tub = amenityItem('ranch', /hot tub/i);
    if (tub && /pergola/i.test(tub)) {
      pushAction(actions, { id: 'pergola-note', label: 'Pergola hot tub stays on the ranch plan.' });
    }
  }
  return actions;
}

function headlineFor(
  house: EnergyHouseId,
  season: EnergySeason,
  mode: ComfortMode,
  ecoSafe: boolean,
  sameDay: boolean,
  partial: PartialNote | null,
): string {
  if (partial) {
    const verb = partial.busyCount === 1 ? 'stays' : 'stay';
    const freeze =
      season === 'winter'
        ? ` Vacant wings stay at or above ${FREEZE_GUARD_F}°F for a Provo Canyon cold snap.`
        : '';
    return `Do not shut down the whole house. ${partial.busy} ${verb} on comfort. Eco setback only on ${partial.quiet}.${freeze}`;
  }
  if (mode === 'guest_occupied') return 'Guests are in the house. Hold full comfort. Do not use an eco setback.';
  if (mode === 'pre_arrival_prep') return `${prepLine(house, season)} Do not use an eco setback.`;
  if (mode === 'turnover_day' && ecoSafe) {
    const freeze = season === 'winter' ? ` ${floorSentence()}` : '';
    const canyon =
      season === 'winter' && house === 'river'
        ? ' Provo Canyon cold snaps stay on the note.'
        : season === 'winter' && house === 'ranch'
          ? ' Canyon cold snaps and the winter driveway stay on the note.'
          : '';
    return `Checkout day. After departure, a vacant eco window is open.${freeze}${canyon}`;
  }
  if (mode === 'turnover_day' && sameDay) return 'Quick turn. Hold full guest comfort. Do not use an eco setback.';
  if (mode === 'turnover_day') return 'Checkout day. The vacant gap is too short for an eco setback. Keep comfort up.';
  if (mode === 'vacant_eco_window' && season === 'winter' && house === 'river') {
    return `Vacant eco window. ${floorSentence()} Provo Canyon cold snaps stay on the note.`;
  }
  if (mode === 'vacant_eco_window' && season === 'winter' && house === 'ranch') {
    return `Vacant eco window. ${floorSentence()} Canyon cold snaps and the winter driveway stay on the note.`;
  }
  if (mode === 'vacant_eco_window' && season === 'winter') {
    return `Vacant eco window. Never let the valley interior fall below ${FREEZE_GUARD_F}°F.`;
  }
  return 'Vacant eco window. A seasonal setback is reasonable while the house is empty.';
}

function needsReadiness(mode: ComfortMode, ecoSafe: boolean): boolean {
  return mode === 'pre_arrival_prep' || (mode === 'turnover_day' && !ecoSafe);
}

function actionsFor(
  house: EnergyHouseId,
  season: EnergySeason,
  mode: ComfortMode,
  ecoSafe: boolean,
  freezeGuard: boolean,
  fullHouseShutdown: boolean,
  partial: PartialNote | null,
  readiness: boolean,
): EnergyAction[] {
  const actions: EnergyAction[] = [];
  if (partial) {
    const verb = partial.busyCount === 1 ? 'stays' : 'stay';
    pushAction(actions, {
      id: 'no-full-shutdown',
      label: `Do not shut down the whole house. ${partial.busy} ${verb} on comfort. Eco setback only on ${partial.quiet}.`,
    });
    pushAction(actions, {
      id: 'occupied-comfort',
      label: 'Hold full guest comfort on wings that have guests. Do not eco-setback an occupied wing.',
    });
  } else if (mode === 'guest_occupied') {
    pushAction(actions, {
      id: 'guest-comfort',
      label: 'Hold full guest comfort. Do not use an eco setback while guests are in the house.',
    });
  } else if (mode === 'pre_arrival_prep') {
    pushAction(actions, { id: 'prep-comfort', label: `${prepLine(house, season)} Do not use an eco setback.` });
  } else if (mode === 'turnover_day' && ecoSafe) {
    pushAction(actions, {
      id: 'eco-after-checkout',
      label: 'After departure, a vacant eco window is open. This desk does not remotely change thermostats.',
    });
  } else if (mode === 'turnover_day') {
    pushAction(actions, {
      id: 'short-turnover',
      label: 'Keep comfort up through this turnover. The gap is too short for an eco setback.',
    });
  } else {
    pushAction(actions, {
      id: 'eco-window',
      label: 'Recommend a vacant eco setback. This desk does not remotely change thermostats.',
    });
  }
  if (freezeGuard) pushAction(actions, { id: 'freeze-floor', label: freezeCopy(house) });
  if (readiness) {
    for (const action of readinessActions(house, season)) pushAction(actions, action);
  }
  if (house === 'river' && (fullHouseShutdown || (mode === 'turnover_day' && ecoSafe && !partial))) {
    const rest = restLabel();
    if (rest) pushAction(actions, { id: 'amenities-rest', label: rest });
  }
  return actions;
}

function buildWholeDay(rows: readonly StayRow[], house: EnergyHouseId, date: string, season: EnergySeason): EnergyDayPlan {
  const scoped = rowsFor(rows, house, null);
  const facts = factsFor(scoped, date);
  const classified = classifyComfortDay(facts);
  const freezeGuard = season === 'winter' && classified.ecoSafe;
  const fullHouseShutdown = classified.mode === 'vacant_eco_window';
  const headline = headlineFor(house, season, classified.mode, classified.ecoSafe, facts.sameDay, null);
  const actions = actionsFor(
    house,
    season,
    classified.mode,
    classified.ecoSafe,
    freezeGuard,
    fullHouseShutdown,
    null,
    needsReadiness(classified.mode, classified.ecoSafe),
  );
  return {
    id: `${date}-${house}`,
    date,
    house,
    label: HOUSE_LABEL[house],
    mode: classified.mode,
    ecoSafe: classified.ecoSafe,
    freezeGuard,
    fullHouseShutdown,
    occupiedWings: [],
    vacantEcoWings: [],
    wings: [],
    actions,
    headline,
  };
}

function buildRiverDay(rows: readonly StayRow[], date: string, season: EnergySeason): EnergyDayPlan {
  const wings: WingSnapshot[] = RIVER_WINGS.map((wing) => {
    const facts = factsFor(rowsFor(rows, 'river', wing), date);
    const classified = classifyComfortDay(facts);
    return { wing, label: wingLabel(wing), mode: classified.mode, ecoSafe: classified.ecoSafe, sameDay: facts.sameDay };
  });
  const blocking = wings.filter((wing) => blocksShutdown(wing));
  const quiet = wings.filter((wing) => !blocksShutdown(wing));
  const partial: PartialNote | null =
    blocking.length > 0 && quiet.length > 0
      ? { busy: joinAnd(blocking.map((wing) => wing.label)), busyCount: blocking.length, quiet: joinAnd(quiet.map((wing) => wing.label)) }
      : null;
  const mode = rollupMode(wings.map((wing) => wing.mode));
  const ecoSafe = wings.every((wing) => wing.ecoSafe);
  const freezeGuard = season === 'winter' && wings.some((wing) => wing.ecoSafe);
  const fullHouseShutdown = wings.every((wing) => wing.mode === 'vacant_eco_window');
  const sameDay = wings.some((wing) => wing.sameDay);
  const readiness = wings.some((wing) => needsReadiness(wing.mode, wing.ecoSafe));
  const headline = headlineFor('river', season, mode, ecoSafe, sameDay, partial);
  const actions = actionsFor('river', season, mode, ecoSafe, freezeGuard, fullHouseShutdown, partial, readiness);
  return {
    id: `${date}-river`,
    date,
    house: 'river',
    label: HOUSE_LABEL.river,
    mode,
    ecoSafe,
    freezeGuard,
    fullHouseShutdown,
    occupiedWings: blocking.map((wing) => wing.wing),
    vacantEcoWings: wings.filter((wing) => wing.mode === 'vacant_eco_window').map((wing) => wing.wing),
    wings: wings.map(({ wing, label, mode: wingMode, ecoSafe: wingEco }) => ({
      wing,
      label,
      mode: wingMode,
      ecoSafe: wingEco,
    })),
    actions,
    headline,
  };
}

function buildDay(rows: readonly StayRow[], house: EnergyHouseId, date: string, season: EnergySeason): EnergyDayPlan {
  if (house === 'river') return buildRiverDay(rows, date, season);
  return buildWholeDay(rows, house, date, season);
}

function emptyModeCounts(): Record<ComfortMode, number> {
  return { guest_occupied: 0, pre_arrival_prep: 0, vacant_eco_window: 0, turnover_day: 0 };
}

function buildCard(house: EnergyHouseId, season: EnergySeason, days: readonly EnergyDayPlan[]): HouseEnergyCard {
  const today = days[0];
  const actions: EnergyAction[] = [];
  for (const action of standingActions(house)) pushAction(actions, action);
  if (today) {
    for (const action of today.actions) pushAction(actions, action);
    const laterPrep = days.find((day) => day.date !== today.date && day.mode === 'pre_arrival_prep');
    const laterEco = today.mode === 'vacant_eco_window' ? undefined : days.find((day) => day.mode === 'vacant_eco_window');
    const laterTurn = days.find((day) => day.date !== today.date && day.mode === 'turnover_day');
    if (laterPrep) pushAction(actions, { id: 'upcoming-prep', label: `Pre-arrival prep on ${laterPrep.date}.` });
    if (laterEco) pushAction(actions, { id: 'upcoming-eco', label: `Vacant eco window opens ${laterEco.date}.` });
    if (laterTurn) pushAction(actions, { id: 'upcoming-turnover', label: `Turnover day on ${laterTurn.date}.` });
  }
  const modeCounts = emptyModeCounts();
  for (const day of days) modeCounts[day.mode] += 1;
  return {
    house,
    label: HOUSE_LABEL[house],
    place: placeLabel(house, season),
    todayMode: today?.mode ?? 'vacant_eco_window',
    todayHeadline: today?.headline ?? 'No days in this window.',
    freezeGuard: days.some((day) => day.freezeGuard),
    fullHouseShutdown: days.length > 0 && days.every((day) => day.fullHouseShutdown),
    modeCounts,
    actions,
    wings: today?.wings ?? [],
  };
}

function buildAlerts(days: readonly EnergyDayPlan[], todayIso: string, season: EnergySeason): EnergyAlert[] {
  const alerts: EnergyAlert[] = [];
  const tomorrow = addDays(todayIso, 1);
  if (season === 'winter') {
    for (const house of ENERGY_HOUSES) {
      const hit = days.find((day) => day.house === house && day.freezeGuard);
      if (!hit) continue;
      alerts.push({ id: `freeze-${house}`, tone: 'freeze', house, date: hit.date, text: freezeCopy(house) });
    }
  }
  const partial = days.find((day) => day.house === 'river' && day.occupiedWings.length > 0 && day.vacantEcoWings.length > 0);
  if (partial) {
    alerts.push({ id: 'river-partial', tone: 'partial', house: 'river', date: partial.date, text: partial.headline });
  }
  for (const day of days) {
    if (day.mode === 'pre_arrival_prep' && (day.date === todayIso || day.date === tomorrow)) {
      alerts.push({
        id: `prep-${day.house}-${day.date}`,
        tone: 'prep',
        house: day.house,
        date: day.date,
        text: `${day.label} pre-arrival prep on ${day.date}. ${day.headline}`,
      });
    }
    if (day.mode === 'turnover_day' && day.date === todayIso) {
      alerts.push({
        id: `turnover-${day.house}-${day.date}`,
        tone: 'turnover',
        house: day.house,
        date: day.date,
        text: `${day.label} turnover on ${day.date}. ${day.headline}`,
      });
    }
  }
  return alerts;
}

function buildCounts(days: readonly EnergyDayPlan[], houses: readonly EnergyHouseId[]): EnergyCounts {
  const byHouse: Partial<Record<EnergyHouseId, number>> = {};
  for (const house of houses) byHouse[house] = days.filter((day) => day.house === house).length;
  return {
    days: days.length,
    guestOccupied: days.filter((day) => day.mode === 'guest_occupied').length,
    preArrival: days.filter((day) => day.mode === 'pre_arrival_prep').length,
    ecoWindows: days.filter((day) => day.mode === 'vacant_eco_window').length,
    turnovers: days.filter((day) => day.mode === 'turnover_day').length,
    byHouse,
  };
}
