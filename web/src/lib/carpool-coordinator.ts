/**
 * Group multi-vehicle carpool, winter AWD readiness, and EV-charger check
 * for the River House, the Ranch House, the Lindon House, and the
 * River + Ranch canyon compound.
 *
 * Overnight caps come from `SLEEPS` and `SLEEPS_TOGETHER`. Quiet hours come
 * from `quietHoursSentence`. Parking lines come from `houseStay`. The River
 * House EV charger count is the published catalog line. Ranch and Lindon
 * do not publish an on-site charger. Winter traction cites the River guest
 * guide and the UDOT canyon portal. Nothing here is a stall diagram, a
 * driveway measurement, a fare, or a live road report.
 *
 * Pure functions never touch the DOM. The roster goes through a
 * Storage-shaped adapter under `uml-carpool-coordinator-v1:<house>`.
 */

import { CANYON_LIVE_PORTALS } from './canyon-map';
import { houseProfile } from './house-catalog';
import { quietHoursSentence } from './house-rules';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import type { HouseId } from './market/types';

export const CARPOOL_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type CarpoolHouse = (typeof CARPOOL_HOUSES)[number];

export const CARPOOL_SEASONS = ['winter', 'warm'] as const;
export type CarpoolSeason = (typeof CARPOOL_SEASONS)[number];

export const DRIVETRAINS = ['awd_4wd', 'fwd_rwd', 'ev_awd', 'ev_2wd'] as const;
export type Drivetrain = (typeof DRIVETRAINS)[number];

export const CARPOOL_STORAGE_PREFIX = 'uml-carpool-coordinator-v1';
export const CARPOOL_STORAGE_VERSION = 1;
export const MAX_CARPOOL_CHARS = 20000;
export const MIN_SEATS = 1;
export const MAX_SEATS = 15;
export const DRIVER_LIMIT = 48;
export const VEHICLE_LIMIT = 48;
export const NOTE_LIMIT = 160;

export const PLAN_TITLE = 'Group Carpool & AWD Plan';
export const EMPTY_ROSTER_LINE =
  'No vehicles yet. Add only the cars this group is actually bringing.';
export const STALL_HONESTY =
  'The catalog does not publish a stall count. This plan does not add one.';
export const PLAN_CLOSING =
  'This Group Carpool & AWD Plan is for the family group chat. It quotes no price and does not place a reservation.';
export const ROAD_STATUS_LINE = 'This plan does not report live road status.';

export const CARPOOL_HOUSE_LABEL: Record<CarpoolHouse, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  together: 'The River House and the Ranch House',
};

export const HOUSE_CHIP: Record<CarpoolHouse, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'Together',
};

export const SEASON_LABEL: Record<CarpoolSeason, string> = {
  winter: 'Winter',
  warm: 'Warm',
};

export const DRIVETRAIN_LABEL: Record<Drivetrain, string> = {
  awd_4wd: 'AWD / 4WD',
  fwd_rwd: 'FWD / RWD',
  ev_awd: 'Electric AWD',
  ev_2wd: 'Electric 2WD',
};

/** Together is the Ranch and the River, the same pair as the published combined capacity. Lindon stays out. */
const TOGETHER_HOUSES = ['river', 'ranch'] as const satisfies readonly HouseId[];

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const DOLLAR = String.fromCharCode(36);
const AREA_CODES = ['801', '435'] as const;
const COUNT_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

export type CarpoolStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type CarpoolVehicle = {
  id: string;
  driverLabel: string;
  vehicleLabel: string;
  seats: number;
  drivetrain: Drivetrain;
  passengerNote: string;
};

export type CarpoolDraft = {
  v: typeof CARPOOL_STORAGE_VERSION;
  house: CarpoolHouse;
  partySize: number;
  season: CarpoolSeason;
  vehicles: readonly CarpoolVehicle[];
};

export type VehicleInput = {
  id?: unknown;
  driverLabel?: unknown;
  vehicleLabel?: unknown;
  seats?: unknown;
  drivetrain?: unknown;
  passengerNote?: unknown;
};

export type AddVehicleResult =
  | { ok: true; draft: CarpoolDraft }
  | { ok: false; reason: string };

export type EvChargingFact = {
  house: CarpoolHouse;
  onSiteChargers: number;
  chargerHouse: HouseId | null;
  reminder: string;
};

export type CarpoolReadiness = {
  house: CarpoolHouse;
  houseLabel: string;
  season: CarpoolSeason;
  seasonLabel: string;
  partySize: number;
  maxSleeps: number;
  vehicles: readonly CarpoolVehicle[];
  vehicleCount: number;
  totalSeats: number;
  seatsShortfall: number;
  seatSurplus: number;
  awdSeats: number;
  awdShortfall: number;
  winterAwdFlag: boolean;
  awdMessage: string;
  evCount: number;
  onSiteChargers: number;
  evReminder: string;
  parkingLines: readonly string[];
  tractionNote: string;
  sundanceLines: readonly string[];
  carpoolHint: string;
  quietHours: string;
  stallHonesty: string;
  text: string;
};

export function isCarpoolHouse(value: unknown): value is CarpoolHouse {
  return value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together';
}

export function isCarpoolSeason(value: unknown): value is CarpoolSeason {
  return value === 'winter' || value === 'warm';
}

export function isDrivetrain(value: unknown): value is Drivetrain {
  return value === 'awd_4wd' || value === 'fwd_rwd' || value === 'ev_awd' || value === 'ev_2wd';
}

export function carpoolHouses(house: CarpoolHouse): HouseId[] {
  if (house === 'together') return [...TOGETHER_HOUSES];
  return [house];
}

export function overnightCap(house: CarpoolHouse): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

/** November through April are the River House guest guide's winter-driving months. */
export function defaultCarpoolSeason(now: Date = new Date()): CarpoolSeason {
  const month = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', month: 'numeric' }).format(now),
  );
  if (month === 11 || month === 12 || month === 1 || month === 2 || month === 3 || month === 4) return 'winter';
  return 'warm';
}

export function carpoolStorageKey(house: CarpoolHouse): string {
  return `${CARPOOL_STORAGE_PREFIX}:${house}`;
}

function catalogBlob(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
  ].join('\n');
}

function riverEvCatalogLine(): string {
  const line = houseProfile('river')
    .amenityGroups.flatMap((group) => group.items)
    .map((item) => item.trim())
    .find((item) => item.toLowerCase() === 'three ev chargers');
  if (!line) throw new Error('River House catalog is missing the published EV charger line.');
  const story = houseProfile('river').story.join(' ');
  const word = line.split(/\s+/)[0] ?? '';
  if (!new RegExp(`\\b${word}\\b`, 'i').test(story) || !/\bEV chargers\b/i.test(story)) {
    throw new Error('River House story does not repeat the published EV charger line.');
  }
  return line;
}

function countFromEvLine(line: string): number {
  const first = line.trim().split(/\s+/)[0] ?? '';
  const fromWord = COUNT_WORDS[first.toLowerCase()];
  if (fromWord) return fromWord;
  if (isDigits(first)) {
    const count = Number(first);
    if (count >= 1 && count <= 12) return count;
  }
  throw new Error('River House EV charger line has no published count.');
}

function assertNoOnSiteCharger(house: HouseId): void {
  if (/\bEV chargers?\b/i.test(catalogBlob(house))) {
    throw new Error(`${HOUSE_NAME[house]} catalog now lists an EV charger. Revise the coordinator before shipping.`);
  }
}

function formatQuietClock(sentence: string): string {
  const match = sentence.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s+to\s+(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
  if (!match) return sentence.trim();
  const startHour = match[1];
  const startMeridiem = match[3];
  const endHour = match[4];
  const endMeridiem = match[6];
  if (!startHour || !startMeridiem || !endHour || !endMeridiem) return sentence.trim();
  const clock = (hour: string, minute: string | undefined, meridiem: string) =>
    `${Number(hour)}:${minute ?? '00'} ${meridiem.toUpperCase()}`;
  return `${clock(startHour, match[2], startMeridiem)} \u2013 ${clock(endHour, match[5], endMeridiem)}`;
}

function requireQuietClock(): string {
  const clocks = (['river', 'ranch', 'lindon'] as const).map((house) => formatQuietClock(quietHoursSentence(house)));
  if (clocks.some((clock) => clock.length === 0) || new Set(clocks).size !== 1) {
    throw new Error('Published quiet hours are missing or no longer match across the houses.');
  }
  return clocks[0] ?? '';
}

function requireWinterDrivingNote(): string {
  const place = houseStay('river').nearby.find((item) => item.name === 'Winter driving');
  const note = place?.note.trim() ?? '';
  if (!note || !/AWD or 4WD/i.test(note)) {
    throw new Error('River guest guide is missing the winter driving note.');
  }
  return note;
}

function requireUdotPortal(): { detail: string; href: string } {
  const portal = CANYON_LIVE_PORTALS.find((item) => item.id === 'udot-canyon');
  if (!portal?.href || !/traction/i.test(portal.detail)) {
    throw new Error('Canyon map is missing the UDOT traction portal.');
  }
  return { detail: portal.detail.trim(), href: portal.href };
}

export const RIVER_EV_CATALOG_LINE = riverEvCatalogLine();
export const RIVER_ON_SITE_CHARGERS = countFromEvLine(RIVER_EV_CATALOG_LINE);
export const QUIET_HOURS_CLOCK = requireQuietClock();
export const WINTER_DRIVING_NOTE = requireWinterDrivingNote();
const UDOT_PORTAL = requireUdotPortal();
export const UDOT_TRACTION_DETAIL = UDOT_PORTAL.detail;
export const UDOT_TRACTION_HREF = UDOT_PORTAL.href;

assertNoOnSiteCharger('ranch');
assertNoOnSiteCharger('lindon');

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

export function carpoolCopyViolations(text: string): string[] {
  const hits: string[] = [];
  if (text.includes(DOLLAR)) hits.push('dollar');
  for (const code of AREA_CODES) {
    if (text.includes(`${code}-`) || text.includes(`${code}.`) || text.includes(`(${code})`)) hits.push(`phone-${code}`);
  }
  if (/\b\d{3}[.\s-]\d{3}[.\s-]\d{4}\b/.test(text)) hits.push('phone');
  if (/\(\d{3}\)\s*\d{3}/.test(text)) hits.push('phone');
  if (text.includes('@')) hits.push('email');
  if (/door\s*codes?/i.test(text)) hits.push('door-code');
  if (/wi-?fi/i.test(text)) hits.push('wifi');
  if (/passwords?|passcodes?/i.test(text)) hits.push('password');
  if (/\bbook now\b/i.test(text)) hits.push('book-now');
  if (/\binstantly book\b/i.test(text)) hits.push('instantly-book');
  if (/\bpay now\b/i.test(text)) hits.push('pay-now');
  if (/\b\d+\s+(?:stalls?|bays?)\b/i.test(text)) hits.push('stall');
  if (/\b\d+(?:\.\d+)?\s*stars?\b/i.test(text) || /\brating\b/i.test(text)) hits.push('rating');
  if (/\b(?:ft|feet)\b/i.test(text)) hits.push('length');
  return hits;
}

function stripPlates(text: string): string {
  return text
    .replace(/\b(?:licen[cs]e|plate|tag)(?:\s*(?:plate|number|#|no\.?))?\s*[:#-]?\s*[A-Za-z0-9-]{2,8}\b/gi, ' ')
    .replace(/\b\d[A-Za-z]{3}\d{3}\b/g, ' ')
    .replace(/\b[A-Za-z]{3}\d{3,4}\b/g, ' ');
}

function stripPhones(text: string): string {
  let next = text
    .replace(/\(\d{3}\)\s*\d{3}[.\s-]?\d{4}\b/g, ' ')
    .replace(/\b\d{3}[.\s-]\d{3}[.\s-]\d{4}\b/g, ' ')
    .replace(/\b\d{3}[.\s-]\d{3}[.\s-]?\d{4}\b/g, ' ');
  for (const code of AREA_CODES) {
    next = next.replace(new RegExp(`\\b${code}\\d{7}\\b`, 'g'), ' ');
  }
  return next;
}

function stripMoney(text: string): string {
  const amount = new RegExp(`\\${DOLLAR}\\s*\\d[\\d,]*(?:\\.\\d{1,2})?`, 'g');
  const words = /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:dollars?|usd)\b/gi;
  return text.replace(amount, ' ').replace(words, ' ').split(DOLLAR).join(' ');
}

function stripBooking(text: string): string {
  return text
    .replace(/\binstantly\s+book\b/gi, ' ')
    .replace(/\bbook\s+now\b/gi, ' ')
    .replace(/\bpay\s+now\b/gi, ' ');
}

/** Guest-typed labels lose plates, phones, emails, secrets, prices, and booking phrases. */
export function scrubCarpoolText(raw: unknown, max = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  const limit = Number.isInteger(max) && max > 0 ? max : NOTE_LIMIT;
  let text = raw.replace(/[\u0000-\u001F\u007F]/g, ' ');
  text = text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, ' ');
  text = stripPhones(text);
  text = stripMoney(text);
  text = stripPlates(text);
  text = stripBooking(text);
  text = text.replace(/\s+/g, ' ').trim();
  if (!text || !/[A-Za-z0-9]/.test(text)) return '';
  if (/door\s*codes?|wi-?fi|passwords?|passcodes?/i.test(text)) return '';
  if (carpoolCopyViolations(text).length > 0) return '';
  return text.slice(0, limit);
}

export function clampPartySize(house: CarpoolHouse, value: unknown): number {
  const cap = overnightCap(house);
  const parsed = asInt(value);
  if (parsed === null) return 1;
  if (parsed < 1) return 1;
  if (parsed > cap) return cap;
  return parsed;
}

export function clampSeats(value: unknown): number {
  const parsed = asInt(value);
  if (parsed === null || parsed < MIN_SEATS) return MIN_SEATS;
  if (parsed > MAX_SEATS) return MAX_SEATS;
  return parsed;
}

function isDigits(value: string): boolean {
  return value.length > 0 && [...value].every((char) => char >= '0' && char <= '9');
}

function isSignedInt(value: string): boolean {
  const body = value.startsWith('-') ? value.slice(1) : value;
  return isDigits(body);
}

function asInt(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && isSignedInt(value.trim())) return Number(value.trim());
  return null;
}

export function emptyCarpool(house: CarpoolHouse, season: CarpoolSeason = defaultCarpoolSeason()): CarpoolDraft {
  const scope = isCarpoolHouse(house) ? house : 'river';
  const when = isCarpoolSeason(season) ? season : defaultCarpoolSeason();
  return { v: CARPOOL_STORAGE_VERSION, house: scope, partySize: 1, season: when, vehicles: [] };
}

function cleanId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const id = raw.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
  if (!id || !/[a-z0-9]/.test(id)) return null;
  return id;
}

function nextVehicleId(vehicles: readonly { id: string }[]): string {
  const used = new Set(vehicles.map((vehicle) => vehicle.id));
  let n = vehicles.length + 1;
  while (used.has(`car-${n}`)) n += 1;
  return `car-${n}`;
}

function vehicleFromInput(input: VehicleInput, existing: readonly CarpoolVehicle[]): CarpoolVehicle | null {
  if (!isDrivetrain(input.drivetrain)) return null;
  const driverLabel = scrubCarpoolText(input.driverLabel, DRIVER_LIMIT);
  const vehicleLabel = scrubCarpoolText(input.vehicleLabel, VEHICLE_LIMIT);
  const passengerNote = scrubCarpoolText(input.passengerNote, NOTE_LIMIT);
  if (!driverLabel && !vehicleLabel) return null;
  const requested = cleanId(input.id);
  const id = requested && !existing.some((vehicle) => vehicle.id === requested) ? requested : nextVehicleId(existing);
  return {
    id,
    driverLabel,
    vehicleLabel,
    seats: clampSeats(input.seats),
    drivetrain: input.drivetrain,
    passengerNote,
  };
}

export function withPartySize(draft: CarpoolDraft, partySize: unknown): CarpoolDraft {
  const house = isCarpoolHouse(draft.house) ? draft.house : 'river';
  return { ...draft, house, partySize: clampPartySize(house, partySize) };
}

export function withSeason(draft: CarpoolDraft, season: unknown): CarpoolDraft {
  if (!isCarpoolSeason(season)) return draft;
  return { ...draft, season };
}

export function addCarpoolVehicle(draft: CarpoolDraft, input: VehicleInput): AddVehicleResult {
  const house = isCarpoolHouse(draft.house) ? draft.house : 'river';
  const current = draft.house === house ? draft.vehicles : [];
  if (current.length >= overnightCap(house)) {
    return { ok: false, reason: 'This roster already has one vehicle for every overnight guest.' };
  }
  if (!isDrivetrain(input.drivetrain)) {
    return { ok: false, reason: 'Choose AWD, two-wheel drive, or an electric drivetrain.' };
  }
  const vehicle = vehicleFromInput(input, current);
  if (!vehicle) {
    return { ok: false, reason: 'Add a driver or a vehicle nickname. Plates, phones, and private details stay off this list.' };
  }
  return { ok: true, draft: { ...draft, house, vehicles: [...current, vehicle] } };
}

export function removeCarpoolVehicle(draft: CarpoolDraft, id: string): CarpoolDraft {
  return { ...draft, vehicles: draft.vehicles.filter((vehicle) => vehicle.id !== id) };
}

export function evChargingFact(house: CarpoolHouse): EvChargingFact {
  const count = RIVER_ON_SITE_CHARGERS;
  if (house === 'river') {
    return {
      house,
      onSiteChargers: count,
      chargerHouse: 'river',
      reminder: `The River House has ${count} on-site EV chargers. Remind EV drivers to rotate plugs cleanly.`,
    };
  }
  if (house === 'ranch') {
    return {
      house,
      onSiteChargers: 0,
      chargerHouse: null,
      reminder: 'The Ranch House has no on-site EV chargers. Plan Utah Valley fast-charge stops.',
    };
  }
  if (house === 'lindon') {
    return {
      house,
      onSiteChargers: 0,
      chargerHouse: null,
      reminder:
        'The Lindon House has no on-site EV chargers. Utah Valley fast-charge is an easy reach. Residential parking courtesy still applies.',
    };
  }
  return {
    house,
    onSiteChargers: count,
    chargerHouse: 'river',
    reminder: `The ${count} EV chargers are at the River House, not the Ranch House. Remind EV drivers to rotate plugs cleanly at the River House. The Ranch House has no on-site EV chargers.`,
  };
}

export function carpoolHintLine(): string {
  return `Consolidate vehicles when the party fits in fewer cars. Quiet hours are ${QUIET_HOURS_CLOCK}. Neighbor parking courtesy keeps the published driveway for the house and leaves the street clear.`;
}

function awdReadiness(season: CarpoolSeason, awdSeats: number, partySize: number): {
  awdShortfall: number;
  winterAwdFlag: boolean;
  awdMessage: string;
} {
  const awdShortfall = Math.max(0, partySize - awdSeats);
  if (season !== 'winter') {
    return {
      awdShortfall,
      winterAwdFlag: false,
      awdMessage:
        'Warm season does not raise the winter AWD flag. A canyon drive or a Sundance ski morning can still ice. Check UDOT before you go.',
    };
  }
  if (awdShortfall > 0) {
    return {
      awdShortfall,
      winterAwdFlag: true,
      awdMessage: `Winter AWD seats are short by ${awdShortfall}. Consolidate the group into AWD or 4WD vehicles for a UDOT traction-law canyon drive or a Sundance ski run.`,
    };
  }
  return {
    awdShortfall: 0,
    winterAwdFlag: false,
    awdMessage:
      'Winter AWD and 4WD seats cover this party. Check UDOT traction law before a canyon drive or a Sundance ski run.',
  };
}

function isAwd(drivetrain: Drivetrain): boolean {
  return drivetrain === 'awd_4wd' || drivetrain === 'ev_awd';
}

function isEv(drivetrain: Drivetrain): boolean {
  return drivetrain === 'ev_awd' || drivetrain === 'ev_2wd';
}

export function parkingLinesFor(house: CarpoolHouse): string[] {
  const lines: string[] = [];
  for (const id of carpoolHouses(house)) {
    const guide = houseStay(id).parking.trim();
    if (guide && carpoolCopyViolations(guide).length === 0) lines.push(`${HOUSE_NAME[id]}: ${guide}`);
    for (const group of houseProfile(id).amenityGroups) {
      const parkingGroup = group.title.trim().toLowerCase() === 'parking';
      for (const item of group.items) {
        const raw = item.trim();
        if (!raw) continue;
        if (!parkingGroup && !/\bparking\b/i.test(raw)) continue;
        if (carpoolCopyViolations(raw).length > 0) continue;
        if (/\b\d+\s*(?:stall|bay)s?\b/i.test(raw)) continue;
        const line = `${HOUSE_NAME[id]} catalog: ${raw}.`;
        if (!lines.includes(line)) lines.push(line);
      }
    }
  }
  return lines;
}

function sundanceLinesFor(house: CarpoolHouse): string[] {
  return carpoolHouses(house).map((id) => {
    const place = houseStay(id).nearby.find((item) => item.name === 'Sundance Mountain Resort');
    if (!place) throw new Error(`Guest guide is missing Sundance for ${id}.`);
    const area = place.area ? `${place.area}. ` : '';
    const line = `${HOUSE_NAME[id]}: ${place.name}. ${area}${place.note}`;
    if (carpoolCopyViolations(line).length > 0) {
      throw new Error(`Sundance line for ${id} is not guest-safe.`);
    }
    return line;
  });
}

function tractionNoteFor(house: CarpoolHouse): string {
  const bits = [WINTER_DRIVING_NOTE];
  if (carpoolHouses(house).includes('river')) {
    const arrival = houseStay('river').arrival.trim();
    if (/AWD|4WD/i.test(arrival) && carpoolCopyViolations(arrival).length === 0) {
      bits.push(`River House arrival: ${arrival}`);
    }
  } else if (house === 'ranch' || house === 'lindon') {
    const setting = houseProfile(house).setting.trim();
    if (setting && carpoolCopyViolations(setting).length === 0) bits.push(setting);
  }
  bits.push(UDOT_TRACTION_DETAIL, UDOT_TRACTION_HREF, ROAD_STATUS_LINE);
  return bits.join(' ');
}

function evReminderFor(house: CarpoolHouse, evCount: number): string {
  const fact = evChargingFact(house).reminder;
  if (evCount < 1) return fact;
  const listed = evCount === 1 ? 'This roster lists 1 electric vehicle.' : `This roster lists ${evCount} electric vehicles.`;
  return `${listed} ${fact}`;
}

function seatsSentence(partySize: number, totalSeats: number, seatsShortfall: number, seatSurplus: number): string {
  const base = `Total seats ${totalSeats}. Overnight party ${partySize}.`;
  if (seatsShortfall > 0) return `${base} Seats shortfall ${seatsShortfall}.`;
  if (seatSurplus > 0) return `${base} Seat surplus ${seatSurplus}.`;
  return `${base} Seats match the party.`;
}

function vehicleBlock(vehicle: CarpoolVehicle, index: number): string {
  const who = [vehicle.driverLabel, vehicle.vehicleLabel].filter((part) => part.length > 0).join(' · ');
  const lines = [`${index + 1}. ${who} · ${plural(vehicle.seats, 'seat')} · ${DRIVETRAIN_LABEL[vehicle.drivetrain]}`];
  if (vehicle.passengerNote) lines.push(`   Riders: ${vehicle.passengerNote}`);
  return lines.join('\n');
}

function formatPlan(readiness: Omit<CarpoolReadiness, 'text'>): string {
  const roster =
    readiness.vehicles.length === 0
      ? EMPTY_ROSTER_LINE
      : readiness.vehicles.map((vehicle, index) => vehicleBlock(vehicle, index)).join('\n');
  const sections = [
    [
      PLAN_TITLE,
      'For the family group chat. This plan quotes no price and does not place a reservation.',
      `House: ${readiness.houseLabel}`,
      `Season: ${readiness.seasonLabel}`,
      `Overnight party: ${readiness.partySize}`,
      `Published overnight capacity: ${readiness.maxSleeps}`,
      `Vehicles on the roster: ${readiness.vehicleCount}`,
    ].join('\n'),
    ['Vehicles', roster].join('\n'),
    [
      'Seats',
      seatsSentence(readiness.partySize, readiness.totalSeats, readiness.seatsShortfall, readiness.seatSurplus),
    ].join('\n'),
    [
      'AWD readiness',
      `AWD and 4WD seats: ${readiness.awdSeats}.`,
      readiness.awdMessage,
      WINTER_DRIVING_NOTE,
    ].join('\n'),
    ['Charging', `Electric vehicles on the roster: ${readiness.evCount}.`, readiness.evReminder].join('\n'),
    ['Parking', ...readiness.parkingLines, readiness.stallHonesty].join('\n'),
    ['Quiet hours', readiness.quietHours, readiness.carpoolHint].join('\n'),
    ['Traction', readiness.tractionNote].join('\n'),
    ['Sundance', ...readiness.sundanceLines].join('\n'),
    PLAN_CLOSING,
  ];
  return sections.join('\n\n');
}

export function assessCarpool(draft: CarpoolDraft): CarpoolReadiness {
  const house = isCarpoolHouse(draft?.house) ? draft.house : 'river';
  const season = isCarpoolSeason(draft?.season) ? draft.season : defaultCarpoolSeason();
  const partySize = clampPartySize(house, draft?.partySize);
  const vehicles = (Array.isArray(draft?.vehicles) ? draft.vehicles : []).flatMap((vehicle) => {
    if (!vehicle || !isDrivetrain(vehicle.drivetrain)) return [];
    const driverLabel = scrubCarpoolText(vehicle.driverLabel, DRIVER_LIMIT);
    const vehicleLabel = scrubCarpoolText(vehicle.vehicleLabel, VEHICLE_LIMIT);
    const passengerNote = scrubCarpoolText(vehicle.passengerNote, NOTE_LIMIT);
    if (!driverLabel && !vehicleLabel) return [];
    return [{ ...vehicle, driverLabel, vehicleLabel, passengerNote, seats: clampSeats(vehicle.seats) }];
  });
  const totalSeats = vehicles.reduce((sum, vehicle) => sum + vehicle.seats, 0);
  const seatsShortfall = Math.max(0, partySize - totalSeats);
  const seatSurplus = Math.max(0, totalSeats - partySize);
  const awdSeats = vehicles.reduce((sum, vehicle) => sum + (isAwd(vehicle.drivetrain) ? vehicle.seats : 0), 0);
  const evCount = vehicles.filter((vehicle) => isEv(vehicle.drivetrain)).length;
  const awd = awdReadiness(season, awdSeats, partySize);
  const charging = evChargingFact(house);
  const body: Omit<CarpoolReadiness, 'text'> = {
    house,
    houseLabel: CARPOOL_HOUSE_LABEL[house],
    season,
    seasonLabel: SEASON_LABEL[season],
    partySize,
    maxSleeps: overnightCap(house),
    vehicles,
    vehicleCount: vehicles.length,
    totalSeats,
    seatsShortfall,
    seatSurplus,
    awdSeats,
    awdShortfall: awd.awdShortfall,
    winterAwdFlag: awd.winterAwdFlag,
    awdMessage: awd.awdMessage,
    evCount,
    onSiteChargers: charging.onSiteChargers,
    evReminder: evReminderFor(house, evCount),
    parkingLines: parkingLinesFor(house),
    tractionNote: tractionNoteFor(house),
    sundanceLines: sundanceLinesFor(house),
    carpoolHint: carpoolHintLine(),
    quietHours: QUIET_HOURS_CLOCK,
    stallHonesty: STALL_HONESTY,
  };
  const text = formatPlan(body);
  const problems = carpoolCopyViolations(text);
  if (problems.length > 0) throw new Error(`Carpool plan for ${house} is not guest-safe: ${problems.join(', ')}`);
  return { ...body, text };
}

function normalizeStoredVehicles(value: unknown, house: CarpoolHouse): CarpoolVehicle[] {
  if (!Array.isArray(value)) return [];
  const cap = overnightCap(house);
  const vehicles: CarpoolVehicle[] = [];
  for (const item of value) {
    if (vehicles.length >= cap) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const row = item as VehicleInput;
    const vehicle = vehicleFromInput(row, vehicles);
    if (vehicle) vehicles.push(vehicle);
  }
  return vehicles;
}

function draftFromStored(house: CarpoolHouse, parsed: unknown): CarpoolDraft | null {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const row = parsed as Record<string, unknown>;
  if (row.v !== CARPOOL_STORAGE_VERSION || row.house !== house) return null;
  const season = isCarpoolSeason(row.season) ? row.season : defaultCarpoolSeason();
  return {
    v: CARPOOL_STORAGE_VERSION,
    house,
    partySize: clampPartySize(house, row.partySize),
    season,
    vehicles: normalizeStoredVehicles(row.vehicles, house),
  };
}

export function loadCarpool(storage: CarpoolStorage | null | undefined, house: CarpoolHouse): CarpoolDraft {
  const fallback = emptyCarpool(house);
  if (!storage || !isCarpoolHouse(house)) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(carpoolStorageKey(house));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > MAX_CARPOOL_CHARS) return fallback;
  try {
    return draftFromStored(house, JSON.parse(raw) as unknown) ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveCarpool(storage: CarpoolStorage | null | undefined, draft: CarpoolDraft): void {
  if (!storage || !isCarpoolHouse(draft?.house)) return;
  const house = draft.house;
  const payload = JSON.stringify({
    v: CARPOOL_STORAGE_VERSION,
    house,
    partySize: clampPartySize(house, draft.partySize),
    season: isCarpoolSeason(draft.season) ? draft.season : defaultCarpoolSeason(),
    vehicles: normalizeStoredVehicles(draft.vehicles, house),
  });
  if (payload.length > MAX_CARPOOL_CHARS) return;
  try {
    storage.setItem(carpoolStorageKey(house), payload);
  } catch {
    // The roster on screen still works when storage is blocked or full.
  }
}

export function resetCarpool(storage: CarpoolStorage | null | undefined, house: CarpoolHouse): CarpoolDraft {
  const fresh = emptyCarpool(isCarpoolHouse(house) ? house : 'river');
  if (!storage || !isCarpoolHouse(house)) return fresh;
  try {
    storage.removeItem(carpoolStorageKey(house));
  } catch {
    // A failed delete still returns a clean roster for the screen.
  }
  return fresh;
}

function assertGuestPlans(): void {
  for (const house of CARPOOL_HOUSES) {
    for (const season of CARPOOL_SEASONS) {
      assessCarpool(emptyCarpool(house, season));
    }
  }
}

assertGuestPlans();
