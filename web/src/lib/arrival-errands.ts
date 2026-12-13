/**
 * Arrival-day grocery, pharmacy, gear, and errand run for the River House,
 * the Ranch House, the Lindon House, and a Ranch + River stay.
 *
 * Highway lines come from `TRAVEL_ORIGINS`. The Sunday line is `SUNDAY_HOURS_REMINDER`.
 * Map links use `googleMapsSearchUrl`. On-site charging comes from `houseProfile`.
 * The Vivian Park grocery line comes from `houseStay`. Harmons and Riverwoods
 * searches come from the published dining guide and canyon map.
 *
 * Pharmacy, liquor, charging, and gear stops are city searches in Orem, Lindon,
 * or Provo. This module does not invent a shop hour, a phone number, or a price,
 * and it does not say whether a canyon road can be driven.
 *
 * Pure functions never touch the DOM. Persistence uses a Storage-shaped adapter
 * and swallows quota and privacy errors.
 */

import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { DINING_SPOTS } from './canyon-dining';
import { PROVISION_HOUSE_LABEL, SUNDAY_HOURS_REMINDER, googleMapsSearchUrl } from './canyon-provisions';
import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';

export const ARRIVAL_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type ArrivalHouse = (typeof ARRIVAL_HOUSES)[number];

export const ARRIVAL_CORRIDORS = ['from_slc_north', 'from_pvu_south', 'local_valley'] as const;
export type ArrivalCorridor = (typeof ARRIVAL_CORRIDORS)[number];

export const ARRIVAL_DAYS = ['mon_sat', 'sunday_arrival'] as const;
export type ArrivalDay = (typeof ARRIVAL_DAYS)[number];

export const ARRIVAL_SEASONS = ['winter', 'warm'] as const;
export type ArrivalSeason = (typeof ARRIVAL_SEASONS)[number];

export const ERRAND_CATEGORIES = [
  'bulk_grocery',
  'specialty_market',
  'pharmacy_essentials',
  'gear_rentals',
  'wine_spirits',
  'ev_fuel_topoff',
] as const;
export type ErrandCategory = (typeof ERRAND_CATEGORIES)[number];

export const ERRAND_ANCHORS = ['Orem', 'Lindon', 'Provo'] as const;
export type ErrandAnchor = (typeof ERRAND_ANCHORS)[number];

export const ERRAND_CATEGORY_LABEL: Record<ErrandCategory, string> = {
  bulk_grocery: 'Bulk grocery',
  specialty_market: 'Specialty market',
  pharmacy_essentials: 'Pharmacy and essentials',
  gear_rentals: 'Gear rentals',
  wine_spirits: 'Wine and spirits',
  ev_fuel_topoff: 'EV and fuel top-off',
};

export const CORRIDOR_LABEL: Record<ArrivalCorridor, string> = {
  from_slc_north: 'From SLC on I-15',
  from_pvu_south: 'From Provo Airport',
  local_valley: 'Utah Valley',
};

export const DAY_LABEL: Record<ArrivalDay, string> = {
  mon_sat: 'Monday to Saturday',
  sunday_arrival: 'Sunday arrival',
};

export const SEASON_LABEL: Record<ArrivalSeason, string> = {
  winter: 'Winter',
  warm: 'Warm months',
};

export const ARRIVAL_ERRAND_STORAGE_PREFIX = 'uml-arrival-errands-v1';
export const ARRIVAL_ERRAND_STORAGE_LIMIT = 20000;
export const CAR_LABEL_LIMIT = 40;

export const SHEET_HEADING = 'Arrival Errand Plan';
export const SHEET_CLOSING = 'This plan does not place an order.';

export const DABS_SUNDAY_ALERT =
  'Utah DABS state liquor stores are closed Sundays and state holidays. Plan wine and spirits pickup on Saturday or earlier.';

export const CANYON_GROCERY_GAP =
  'Provo Canyon has no big-box grocery store once you climb past the canyon mouth.';

export const LINDON_VALLEY_GROCERY =
  'The Lindon House sits in Utah Valley, minutes from valley groceries.';

export const VALLEY_FINISH = 'Finish the run in Orem, Lindon, or Provo before US-189.';

const STORAGE_VERSION = 1;
const DOLLAR = String.fromCharCode(36);

export type StopAssignment = {
  stopId: string;
  checked: boolean;
  carLabel: string;
};

export type ArrivalErrandPlan = {
  house: ArrivalHouse;
  corridor: ArrivalCorridor;
  day: ArrivalDay;
  season: ArrivalSeason;
  assignments: StopAssignment[];
};

export type ArrivalErrandStop = {
  id: string;
  category: ErrandCategory;
  title: string;
  anchor: ErrandAnchor;
  query: string;
  mapsUrl: string;
  detail: string;
};

export type ArrivalErrandInput = {
  house?: unknown;
  corridor?: unknown;
  day?: unknown;
  season?: unknown;
  assignments?: unknown;
  now?: Date;
};

export type ArrivalErrandBrief = {
  plan: ArrivalErrandPlan;
  stops: readonly ArrivalErrandStop[];
  setting: string;
  geography: string;
  evNote: string;
  corridorLine: string;
  sundayHours: string | null;
  dabsAlert: string | null;
  sheet: string;
};

/** `local` adapters and the browser storage object both satisfy this. */
export type ArrivalErrandStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function isArrivalHouse(value: unknown): value is ArrivalHouse {
  return typeof value === 'string' && (ARRIVAL_HOUSES as readonly string[]).includes(value);
}

export function isArrivalCorridor(value: unknown): value is ArrivalCorridor {
  return typeof value === 'string' && (ARRIVAL_CORRIDORS as readonly string[]).includes(value);
}

export function isArrivalDay(value: unknown): value is ArrivalDay {
  return typeof value === 'string' && (ARRIVAL_DAYS as readonly string[]).includes(value);
}

export function isArrivalSeason(value: unknown): value is ArrivalSeason {
  return typeof value === 'string' && (ARRIVAL_SEASONS as readonly string[]).includes(value);
}

export function isErrandAnchor(value: unknown): value is ErrandAnchor {
  return typeof value === 'string' && (ERRAND_ANCHORS as readonly string[]).includes(value);
}

export function arrivalHouseLabel(house: ArrivalHouse): string {
  return PROVISION_HOUSE_LABEL[house];
}

export function arrivalHouses(house: ArrivalHouse): HouseId[] {
  if (house === 'together') return ['ranch', 'river'];
  return [house];
}

export function arrivalErrandStorageKey(house: ArrivalHouse): string {
  return `${ARRIVAL_ERRAND_STORAGE_PREFIX}:${house}`;
}

/** November through April match the guest guide winter-driving season. May through October are warm. */
export function defaultArrivalSeason(now = new Date()): ArrivalSeason {
  let month = 0;
  try {
    month = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', month: 'numeric' }).format(now));
  } catch {
    return 'winter';
  }
  if (month === 11 || month === 12 || month === 1 || month === 2 || month === 3 || month === 4) return 'winter';
  if (month >= 5 && month <= 10) return 'warm';
  return 'winter';
}

export function arrivalErrandViolations(text: string): string[] {
  const hits: string[] = [];
  if (text.includes(DOLLAR)) hits.push('price');
  if (/\b\d{3}[-.) \t]\d{3}[-. \t]\d{4}\b/.test(text)) hits.push('phone');
  if (/\(\d{3}\)[ \t]*\d{3}[-. \t]?\d{4}\b/.test(text)) hits.push('phone');
  if (/door[ \t]*code/i.test(text)) hits.push('door-code');
  if (/pass[ \t]*code/i.test(text)) hits.push('passcode');
  if (/password/i.test(text)) hits.push('password');
  if (/wi-?fi|\bwifi\b/i.test(text)) hits.push('wifi');
  if (/book now|instantly book|pay now/i.test(text)) hits.push('booking');
  if (/\b\d+(?:\.\d+)?[ \t]*-?[ \t]*stars?\b/i.test(text)) hits.push('rating');
  if (/\b(?:is|are|remains|stays)[ \t]+open\b/i.test(text)) hits.push('road-open');
  if (/\bis passable\b|\broad is clear\b|\bcanyon is clear\b|\bhighway is clear\b/i.test(text)) hits.push('road-open');
  return hits;
}

export function publicCarLabel(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text || arrivalErrandViolations(text).length > 0) return '';
  const sliced = text.slice(0, CAR_LABEL_LIMIT).trim();
  if (!sliced || arrivalErrandViolations(sliced).length > 0) return '';
  return sliced;
}

function publishedLine(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || arrivalErrandViolations(line).length > 0) return '';
  return line;
}

function joinPublic(parts: readonly string[]): string {
  return parts
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter((part) => part.length > 0 && arrivalErrandViolations(part).length === 0)
    .join(' ');
}

function requirePin(id: string) {
  const pin = CANYON_PINS.find((row) => row.id === id);
  if (!pin) throw new Error(`Canyon map is missing the ${id} pin.`);
  return pin;
}

function requireDining(id: string) {
  const spot = DINING_SPOTS.find((row) => row.id === id);
  if (!spot) throw new Error(`Dining guide is missing ${id}.`);
  return spot;
}

function originId(corridor: ArrivalCorridor): 'slc' | 'pvu' | 'byu' {
  switch (corridor) {
    case 'from_slc_north':
      return 'slc';
    case 'from_pvu_south':
      return 'pvu';
    case 'local_valley':
      return 'byu';
    default: {
      const exhaustive: never = corridor;
      throw new Error(exhaustive);
    }
  }
}

function travelOrigin(corridor: ArrivalCorridor) {
  const id = originId(corridor);
  const origin = TRAVEL_ORIGINS.find((row) => row.id === id);
  if (!origin) throw new Error(`Missing published origin ${id}.`);
  return origin;
}

function approachLabel(corridor: ArrivalCorridor): string {
  switch (corridor) {
    case 'from_slc_north':
      return 'I-15 south from Salt Lake City Airport.';
    case 'from_pvu_south':
      return 'Provo Airport and south Utah Valley.';
    case 'local_valley':
      return 'Orem, Lindon, and Provo valley approach.';
    default: {
      const exhaustive: never = corridor;
      throw new Error(exhaustive);
    }
  }
}

export function arrivalSetting(house: ArrivalHouse): string {
  return joinPublic(arrivalHouses(house).map((id) => publishedLine(houseProfile(id).setting)));
}

export function groceryGeography(house: ArrivalHouse): string {
  const grocery = publishedLine(houseStay('river').nearby.find((place) => place.name === 'Groceries')?.note ?? '');
  const ranchNote = publishedLine(requirePin('ranch').note);
  const lindonNote = publishedLine(requirePin('lindon').note);
  if (house === 'lindon') return joinPublic([LINDON_VALLEY_GROCERY, lindonNote]);
  if (house === 'ranch') return joinPublic([ranchNote, CANYON_GROCERY_GAP, VALLEY_FINISH]);
  if (house === 'river') return joinPublic([CANYON_GROCERY_GAP, grocery, VALLEY_FINISH]);
  return joinPublic([ranchNote, CANYON_GROCERY_GAP, grocery, VALLEY_FINISH]);
}

function catalogEvLines(house: HouseId): string[] {
  const profile = houseProfile(house);
  const items = profile.amenityGroups
    .flatMap((group) => group.items)
    .map((item) => publishedLine(item))
    .filter((item) => item.length > 0 && /\bEV chargers?\b/i.test(item));
  if (items.length > 0) return items;
  return profile.story
    .map((sentence) => publishedLine(sentence))
    .filter((sentence) => sentence.length > 0 && /\bEV chargers?\b/i.test(sentence));
}

export function evChargingHonesty(house: ArrivalHouse): string {
  return arrivalHouses(house)
    .map((id) => {
      const listed = catalogEvLines(id);
      const label = arrivalHouseLabel(id);
      if (listed.length === 0) {
        return `${label} does not publish an on-site EV charger. Plan a Utah Valley fast-charge stop if you are arriving low.`;
      }
      const three = listed.some((line) => /\bthree EV chargers\b/i.test(line));
      const owned = three ? `${label} has 3 EV chargers on site.` : `${label} lists ${listed.join('; ')} on site.`;
      return `${owned} Listing: ${listed.join('; ')}. A valley top-off is only for a low arrival. This sheet does not add chargers beyond the listing.`;
    })
    .join(' ');
}

/** The published canyon-map highway line for one house. Not a live drive time. */
export function corridorRoute(corridor: ArrivalCorridor, house: HouseId): string {
  return travelOrigin(corridor).routeTo[house];
}

export function corridorRouteLine(house: ArrivalHouse, corridor: ArrivalCorridor): string {
  const origin = travelOrigin(corridor);
  const routes = arrivalHouses(house).map((id) => `${arrivalHouseLabel(id)}: ${origin.routeTo[id]}`);
  return joinPublic([
    approachLabel(corridor),
    `${origin.label}.`,
    ...routes,
    'Errand stops stay in Orem, Lindon, or Provo before US-189.',
    'Published highway lines, not live traffic.',
  ]);
}

function valleyQuery(query: string, id: string, anchor: ErrandAnchor): string {
  const cleaned = query.replace(/\s+/g, ' ').trim();
  if (!cleaned) throw new Error(`Errand stop ${id} has no map query.`);
  if (!cleaned.includes(anchor)) throw new Error(`Errand stop ${id} is not anchored on ${anchor}.`);
  if (/Vivian Park|Heber/i.test(cleaned)) throw new Error(`Errand stop ${id} is not a valley search.`);
  if (arrivalErrandViolations(cleaned).length > 0) throw new Error(`Errand stop ${id} query is not public.`);
  return cleaned;
}

function makeStop(draft: {
  id: string;
  category: ErrandCategory;
  title: string;
  anchor: ErrandAnchor;
  query: string;
  detail: string;
}): ArrivalErrandStop {
  const query = valleyQuery(draft.query, draft.id, draft.anchor);
  const title = publishedLine(draft.title);
  const detail = publishedLine(draft.detail);
  if (!title || !detail) throw new Error(`Errand stop ${draft.id} is not public.`);
  return {
    id: draft.id,
    category: draft.category,
    title,
    anchor: draft.anchor,
    query,
    mapsUrl: googleMapsSearchUrl(query),
    detail,
  };
}

function gearStop(season: ArrivalSeason): ArrivalErrandStop {
  if (season === 'winter') {
    return makeStop({
      id: 'gear-rentals',
      category: 'gear_rentals',
      title: 'Ski and snowboard rental',
      anchor: 'Orem',
      query: 'ski and snowboard rental Orem UT',
      detail:
        'Winter errand in Orem: ski and snowboard rental, cold-weather washer fluid, and chain prep before US-189. Check UDOT before the canyon. This sheet does not know if a traction sign is posted.',
    });
  }
  return makeStop({
    id: 'gear-rentals',
    category: 'gear_rentals',
    title: 'Cooler, ice, and river-float gear',
    anchor: 'Provo',
    query: 'river float gear rental Provo UT',
    detail: 'Warm-month errand in Provo: cooler, ice, and river-float gear. Pack it in the valley before the canyon.',
  });
}

export function arrivalErrandStops(season: ArrivalSeason): ArrivalErrandStop[] {
  const harmons = requireDining('harmons-orem');
  const riverwoods = requirePin('riverwoods');
  const bulkDetail =
    publishedLine(harmons.note) || 'Full grocery in Orem, on the way to US-189. The group shops.';
  const specialtyDetail = joinPublic([
    publishedLine(riverwoods.note),
    'This is the canyon mouth in Provo, before the climb past the canyon mouth.',
  ]);
  const stops = [
    makeStop({
      id: 'bulk-grocery',
      category: 'bulk_grocery',
      title: harmons.name,
      anchor: 'Orem',
      query: harmons.mapsQuery,
      detail: bulkDetail,
    }),
    makeStop({
      id: 'specialty-market',
      category: 'specialty_market',
      title: riverwoods.name,
      anchor: 'Provo',
      query: riverwoods.mapsQuery,
      detail: specialtyDetail,
    }),
    makeStop({
      id: 'pharmacy-essentials',
      category: 'pharmacy_essentials',
      title: 'Pharmacy and essentials',
      anchor: 'Lindon',
      query: 'pharmacy Lindon UT',
      detail:
        'Pharmacy and essentials in Lindon, on the valley floor, before any canyon drive. This sheet does not list store hours.',
    }),
    gearStop(season),
    makeStop({
      id: 'wine-spirits',
      category: 'wine_spirits',
      title: 'Wine and spirits',
      anchor: 'Orem',
      query: 'Utah DABS state liquor store Orem UT',
      detail: `${DABS_SUNDAY_ALERT} The lookup is an Orem search. This sheet does not list store hours.`,
    }),
    makeStop({
      id: 'ev-fuel-topoff',
      category: 'ev_fuel_topoff',
      title: 'EV and fuel top-off',
      anchor: 'Orem',
      query: 'EV fast charging station Orem UT',
      detail:
        'Valley fast-charge or fuel top-off in Orem, before US-189. The house charging note is the listing. This search does not name a network or a stall count.',
    }),
  ];
  if (stops.map((stop) => stop.category).join('|') !== ERRAND_CATEGORIES.join('|')) {
    throw new Error('Errand stops drifted from the category list.');
  }
  return stops;
}

function alignAssignments(raw: unknown, stops: readonly ArrivalErrandStop[]): StopAssignment[] {
  const rows = Array.isArray(raw) ? raw : [];
  return stops.map((stop) => {
    const found = rows.find((row) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) return false;
      return (row as Record<string, unknown>).stopId === stop.id;
    });
    if (!found || typeof found !== 'object' || Array.isArray(found)) {
      return { stopId: stop.id, checked: false, carLabel: '' };
    }
    const record = found as Record<string, unknown>;
    return {
      stopId: stop.id,
      checked: record.checked === true,
      carLabel: publicCarLabel(record.carLabel),
    };
  });
}

function normalizeSeason(value: unknown, now?: Date): ArrivalSeason {
  if (isArrivalSeason(value)) return value;
  if (value == null) return defaultArrivalSeason(now);
  return 'winter';
}

export function createArrivalErrands(input: ArrivalErrandInput = {}): ArrivalErrandPlan {
  const house = isArrivalHouse(input.house) ? input.house : 'river';
  const corridor = isArrivalCorridor(input.corridor) ? input.corridor : 'from_slc_north';
  const day = isArrivalDay(input.day) ? input.day : 'mon_sat';
  const season = normalizeSeason(input.season, input.now);
  return {
    house,
    corridor,
    day,
    season,
    assignments: alignAssignments(input.assignments, arrivalErrandStops(season)),
  };
}

export function setArrivalCorridor(plan: ArrivalErrandPlan, corridor: ArrivalCorridor): ArrivalErrandPlan {
  return createArrivalErrands({ ...plan, corridor });
}

export function setArrivalDay(plan: ArrivalErrandPlan, day: ArrivalDay): ArrivalErrandPlan {
  return createArrivalErrands({ ...plan, day });
}

export function setArrivalSeason(plan: ArrivalErrandPlan, season: ArrivalSeason): ArrivalErrandPlan {
  return createArrivalErrands({ ...plan, season });
}

export function setStopChecked(plan: ArrivalErrandPlan, stopId: string, checked: boolean): ArrivalErrandPlan {
  const assignments = plan.assignments.map((row) =>
    row.stopId === stopId ? { ...row, checked: checked === true } : row,
  );
  return createArrivalErrands({ ...plan, assignments });
}

export function setCarLabel(plan: ArrivalErrandPlan, stopId: string, label: unknown): ArrivalErrandPlan {
  const assignments = plan.assignments.map((row) =>
    row.stopId === stopId ? { ...row, carLabel: publicCarLabel(label) } : row,
  );
  return createArrivalErrands({ ...plan, assignments });
}

function scrubSheet(text: string): string {
  const trimmed = text.replace(/\n{3,}/g, '\n\n').trim();
  if (arrivalErrandViolations(trimmed).length === 0) return trimmed;
  return trimmed
    .split('\n')
    .filter((line) => line === '' || arrivalErrandViolations(line).length === 0)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function arrivalErrandSheet(input: ArrivalErrandInput = {}): string {
  const plan = createArrivalErrands(input);
  const stops = arrivalErrandStops(plan.season);
  const checked = plan.assignments.filter((row) => row.checked).length;
  const lines: string[] = [
    SHEET_HEADING,
    `House: ${arrivalHouseLabel(plan.house)}`,
    `Setting: ${arrivalSetting(plan.house)}`,
    `Corridor: ${CORRIDOR_LABEL[plan.corridor]}`,
    corridorRouteLine(plan.house, plan.corridor),
    `Arrival day: ${DAY_LABEL[plan.day]}`,
    `Season: ${SEASON_LABEL[plan.season]}`,
    '',
    'Where to shop',
    groceryGeography(plan.house),
    '',
    'Charging',
    evChargingHonesty(plan.house),
  ];
  if (plan.day === 'sunday_arrival') {
    lines.push('', 'Sunday hours', SUNDAY_HOURS_REMINDER, '', 'Liquor stores', DABS_SUNDAY_ALERT);
  }
  lines.push('', 'Stops', `Checked: ${checked} of ${stops.length}`);
  stops.forEach((stop, index) => {
    const assignment = plan.assignments.find((row) => row.stopId === stop.id);
    const mark = assignment?.checked === true ? 'Checked' : 'Not checked';
    const car = assignment?.carLabel ? assignment.carLabel : 'Unassigned';
    lines.push(
      `${index + 1}. ${stop.title}`,
      `${ERRAND_CATEGORY_LABEL[stop.category]} · ${stop.anchor}`,
      mark,
      `Car: ${car}`,
      stop.detail,
      stop.mapsUrl,
      '',
    );
  });
  lines.push(SHEET_CLOSING);
  return scrubSheet(lines.join('\n'));
}

export function describeArrivalErrands(input: ArrivalErrandInput = {}): ArrivalErrandBrief {
  const plan = createArrivalErrands(input);
  const sunday = plan.day === 'sunday_arrival';
  return {
    plan,
    stops: arrivalErrandStops(plan.season),
    setting: arrivalSetting(plan.house),
    geography: groceryGeography(plan.house),
    evNote: evChargingHonesty(plan.house),
    corridorLine: corridorRouteLine(plan.house, plan.corridor),
    sundayHours: sunday ? SUNDAY_HOURS_REMINDER : null,
    dabsAlert: sunday ? DABS_SUNDAY_ALERT : null,
    sheet: arrivalErrandSheet(plan),
  };
}

export function loadArrivalErrands(storage: ArrivalErrandStorage | null | undefined, house: ArrivalHouse): ArrivalErrandPlan {
  const fallback = createArrivalErrands({ house: isArrivalHouse(house) ? house : 'river' });
  if (!storage || !isArrivalHouse(house)) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(arrivalErrandStorageKey(house));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || !raw.trim() || raw.length > ARRIVAL_ERRAND_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== STORAGE_VERSION || record.house !== house) return fallback;
    return createArrivalErrands({
      house,
      corridor: record.corridor,
      day: record.day,
      season: record.season,
      assignments: record.assignments,
    });
  } catch {
    return fallback;
  }
}

export function saveArrivalErrands(storage: ArrivalErrandStorage | null | undefined, plan: ArrivalErrandPlan): void {
  if (!storage || !isArrivalHouse(plan.house)) return;
  const clean = createArrivalErrands(plan);
  const payload = JSON.stringify({
    v: STORAGE_VERSION,
    house: clean.house,
    corridor: clean.corridor,
    day: clean.day,
    season: clean.season,
    assignments: clean.assignments,
  });
  if (payload.length > ARRIVAL_ERRAND_STORAGE_LIMIT) return;
  try {
    storage.setItem(arrivalErrandStorageKey(clean.house), payload);
  } catch {
    // The plan on screen still works when storage is blocked or full.
  }
}

export function resetArrivalErrands(storage: ArrivalErrandStorage | null | undefined, house: ArrivalHouse): ArrivalErrandPlan {
  const fresh = createArrivalErrands({ house: isArrivalHouse(house) ? house : 'river' });
  if (!storage || !isArrivalHouse(house)) return fresh;
  try {
    storage.removeItem(arrivalErrandStorageKey(house));
  } catch {
    // A failed delete still returns a clean plan.
  }
  return fresh;
}
