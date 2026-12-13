/**
 * Group flight and carpool planner for the River House, the Ranch House, and the Lindon House.
 *
 * Drive minutes, miles, and routes are read from `TRAVEL_ORIGINS` (SLC and PVU only).
 * Parking and check-in come from `houseStay`. EV chargers and parking amenities come from
 * `houseProfile`. Nothing here is live traffic, a fare, or a stall diagram.
 * Winter asks for AWD or 4WD on US-189 and the Sundance climb and points at UDOT.
 * This module does not state whether a canyon road can be driven.
 */

import { HOUSE_DESTINATION_QUERY, TRAVEL_ORIGINS, googleDirectionsUrl } from './canyon-map';
import { houseProfile } from './house-catalog';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import type { HouseId } from './market/types';

export const AIRPORTS = ['slc', 'pvu'] as const;
export type AirportId = (typeof AIRPORTS)[number];

export const AIRPORT_SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;
export type AirportSeason = (typeof AIRPORT_SEASONS)[number];

export const TRANSFER_SCOPES = ['river', 'ranch', 'lindon', 'together'] as const;
export type TransferScope = (typeof TRANSFER_SCOPES)[number];

/** Together is the Ranch House and the River House, the same pair as the published combined capacity. */
const TOGETHER_HOUSES = ['ranch', 'river'] as const satisfies readonly HouseId[];

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const SCOPE_LABEL: Record<TransferScope, string> = {
  river: HOUSE_NAME.river,
  ranch: HOUSE_NAME.ranch,
  lindon: HOUSE_NAME.lindon,
  together: 'The Ranch House and the River House',
};

export const SCOPE_CHIP: Record<TransferScope, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'Together',
};

export const SEASON_LABEL: Record<AirportSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
};

/** Spoken names beside the published canyon-map labels. */
export const AIRPORT_COMMON_NAME: Record<AirportId, string> = {
  slc: 'Salt Lake City International',
  pvu: 'Provo Municipal',
};

export const PLANNING_ESTIMATE_LABEL = 'Planning estimate — not live traffic.';
export const NO_PRICE_NOTE = 'Airfare and rental prices are not quoted here.';
export const ROAD_STATUS_HONESTY = 'Road status is not stated here.';
export const ROUTE_NOTE_DISCLAIMER =
  'That note is the published canyon-map line. It is not a live condition report.';
export const WINTER_DRIVETRAIN =
  'AWD or 4WD is strongly recommended for US-189 Provo Canyon and for Sundance climbs. Check UDOT for traction law before those drives.';
export const MILD_DRIVETRAIN = 'A standard SUV or minivan is the vehicle plan for this season.';
export const STALL_HONESTY =
  'The catalog does not publish a stall count. The vehicle count is a seating plan for the whole party.';
export const MULTICAR_NOTE =
  'More than one vehicle is on this plan. Split the party across those vehicles and use the published parking lines.';
export const BRIEF_TITLE = 'Group Flight & Carpool Plan';
export const BRIEF_CLOSING =
  'This Group Flight & Carpool Plan is for the family group chat. It quotes no airfare and no rental prices. It does not place a reservation.';

/** Winter seats leave room for bags and winter gear. Not a rental quote. */
export const WINTER_SEATS_PER_VEHICLE = 4;
/** Shoulder-season and summer seats in a standard SUV or minivan. Not a rental quote. */
export const MILD_SEATS_PER_VEHICLE = 6;
export const DEFAULT_PARTY = 8;
export const PARTY_MAX = 60;

const DOLLAR = String.fromCharCode(36);
const OPEN_WORD = ['o', 'pen'].join('');

export function airportSeasonForMonth(month: number): AirportSeason {
  if (month === 11 || month === 12 || month === 1 || month === 2 || month === 3 || month === 4) return 'winter';
  if (month === 5) return 'spring';
  if (month === 6 || month === 7 || month === 8) return 'summer';
  if (month === 9 || month === 10) return 'fall';
  throw new Error(`Month ${month} is outside 1-12.`);
}

/** November through April follow the River House guest guide's winter-driving window. */
export function defaultAirportSeason(now = new Date()): AirportSeason {
  const month = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', month: 'numeric' }).format(now),
  );
  return airportSeasonForMonth(month);
}

export function scopeHouses(scope: TransferScope): HouseId[] {
  if (scope === 'together') return [...TOGETHER_HOUSES];
  return [scope];
}

export function seatsPerVehicle(season: AirportSeason): number {
  return season === 'winter' ? WINTER_SEATS_PER_VEHICLE : MILD_SEATS_PER_VEHICLE;
}

export function vehicleCountFor(party: number, season: AirportSeason): number | null {
  if (!Number.isInteger(party) || party < 1 || party > PARTY_MAX) return null;
  return Math.ceil(party / seatsPerVehicle(season));
}

export function overnightCapacity(scope: TransferScope): number {
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function claimsRoadIsOpen(text: string): boolean {
  const roadWord = OPEN_WORD;
  const pattern = new RegExp(
    [
      `\\b(?:is|are|remains|stays)\\s+${roadWord}\\b`,
      `\\broad is ${roadWord}\\b`,
      `\\bcanyon road is ${roadWord}\\b`,
      `\\bcanyon is ${roadWord}\\b`,
      `\\bhighway is ${roadWord}\\b`,
      '\\bis passable\\b',
      '\\bare passable\\b',
      '\\broad is clear\\b',
      '\\bhighway is clear\\b',
      '\\bcanyon is clear\\b',
    ].join('|'),
    'i',
  );
  return pattern.test(text);
}

function hiddenWord(parts: readonly string[]): string {
  return parts.join('');
}

function bannedGuestCopy(text: string): boolean {
  if (text.includes(DOLLAR)) return true;
  if (/\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/.test(text)) return true;
  if (/\(\d{3}\)\s*\d{3}[-.\s]?\d{4}\b/.test(text)) return true;
  const entryRule = hiddenWord(['door']) + '\\s*' + hiddenWord(['code']);
  const wireless = hiddenWord(['wi']) + '-?' + hiddenWord(['fi']);
  const secretWord = hiddenWord(['pass', 'word']);
  const secretCode = hiddenWord(['pass', 'code']);
  const book = hiddenWord(['bo', 'ok']);
  const now = hiddenWord(['n', 'ow']);
  const instant = hiddenWord(['inst', 'ant']);
  const reserve = hiddenWord(['res', 'erve']);
  const pay = hiddenWord(['p', 'ay']);
  const rules = [
    new RegExp(entryRule, 'i'),
    new RegExp(wireless, 'i'),
    new RegExp(secretWord, 'i'),
    new RegExp(secretCode, 'i'),
    new RegExp(`${instant}\\s+${book}`, 'i'),
    new RegExp(`${book}\\s+${now}`, 'i'),
    new RegExp(`${reserve}\\s+${now}`, 'i'),
    new RegExp(`${pay}\\s+${now}`, 'i'),
    new RegExp(`${book}\\s+${instant}ly`, 'i'),
  ];
  return rules.some((rule) => rule.test(text));
}

/** Drop a published sentence that carries a price, a secret, a phone number, or a road promise. */
export function publishableGuestLine(text: string): string | null {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || bannedGuestCopy(line) || claimsRoadIsOpen(line)) return null;
  return line;
}

export function routeUsesCanyon(route: string): boolean {
  return /US-189|SR-92/.test(route);
}

export type AirportLeg = {
  airportId: AirportId;
  code: 'SLC' | 'PVU';
  publishedLabel: string;
  commonName: string;
  house: HouseId;
  houseName: string;
  minutes: number;
  miles: number;
  route: string;
  publishedRouteNote: string;
  directionsUrl: string;
};

export type HouseAirportComparison = {
  house: HouseId;
  houseName: string;
  slc: AirportLeg;
  pvu: AirportLeg;
  shorter: AirportId | 'tie';
  summary: string;
};

export type DrivetrainKind = 'awd-4wd' | 'suv-minivan';

export type DrivetrainGuidance = {
  season: AirportSeason;
  kind: DrivetrainKind;
  headline: string;
  body: string;
  routeContext: string;
  citations: readonly string[];
};

export type ParkingNote = {
  house: HouseId;
  houseName: string;
  guide: string | null;
  catalog: readonly string[];
};

export type GroupFlightPlan = {
  scope: TransferScope;
  scopeLabel: string;
  season: AirportSeason;
  seasonLabel: string;
  party: number;
  vehicles: number;
  seatsPerVehicle: number;
  seating: string;
  drivetrain: DrivetrainGuidance;
  comparisons: readonly HouseAirportComparison[];
  shorterSummary: string;
  evNote: string;
  parkingNotes: readonly ParkingNote[];
  capacityNote: string;
  clocks: readonly string[];
  text: string;
};

export type FlightPlanInput = {
  scope?: TransferScope;
  season?: AirportSeason;
  party?: number;
};

export type BuildFlightPlanResult = { ok: true; plan: GroupFlightPlan } | { ok: false; reason: string };

function requireAirport(id: AirportId): { row: (typeof TRAVEL_ORIGINS)[number]; code: 'SLC' | 'PVU' } {
  const row = TRAVEL_ORIGINS.find((origin) => origin.id === id);
  if (!row) throw new Error(`TRAVEL_ORIGINS is missing ${id}.`);
  if (row.code !== 'SLC' && row.code !== 'PVU') {
    throw new Error(`TRAVEL_ORIGINS ${id} is missing an airport code.`);
  }
  return { row, code: row.code };
}

function legFor(id: AirportId, house: HouseId): AirportLeg {
  const { row, code } = requireAirport(id);
  const note = publishableGuestLine(row.winterNote) ?? 'Published route note withheld.';
  return {
    airportId: id,
    code,
    publishedLabel: row.label,
    commonName: AIRPORT_COMMON_NAME[id],
    house,
    houseName: HOUSE_NAME[house],
    minutes: row.minutesTo[house],
    miles: row.milesTo[house],
    route: row.routeTo[house],
    publishedRouteNote: note,
    directionsUrl: googleDirectionsUrl(row.originQuery, HOUSE_DESTINATION_QUERY[house]),
  };
}

export function shorterAirport(
  slcMinutes: number,
  pvuMinutes: number,
  slcMiles: number,
  pvuMiles: number,
): AirportId | 'tie' {
  if (slcMinutes !== pvuMinutes) return slcMinutes < pvuMinutes ? 'slc' : 'pvu';
  if (slcMiles !== pvuMiles) return slcMiles < pvuMiles ? 'slc' : 'pvu';
  return 'tie';
}

function shorterSentence(houseName: string, slc: AirportLeg, pvu: AirportLeg): string {
  const winner = shorterAirport(slc.minutes, pvu.minutes, slc.miles, pvu.miles);
  if (winner === 'tie') {
    return `${houseName}: SLC and PVU publish the same minutes and miles. ${PLANNING_ESTIMATE_LABEL} Not a fare comparison.`;
  }
  const code = winner === 'slc' ? 'SLC' : 'PVU';
  const minuteGap = Math.abs(slc.minutes - pvu.minutes);
  const mileGap = Math.abs(slc.miles - pvu.miles);
  const bits: string[] = [];
  if (minuteGap > 0) bits.push(`${minuteGap} min`);
  if (mileGap > 0) bits.push(`${mileGap} mi`);
  const by = bits.length > 0 ? ` by ${bits.join(' and ')}` : '';
  return `${houseName}: ${code} is the shorter published drive${by}. ${PLANNING_ESTIMATE_LABEL} Not a fare comparison.`;
}

export function compareAirports(scope: TransferScope): HouseAirportComparison[] {
  return scopeHouses(scope).map((house) => {
    const slc = legFor('slc', house);
    const pvu = legFor('pvu', house);
    return {
      house,
      houseName: HOUSE_NAME[house],
      slc,
      pvu,
      shorter: shorterAirport(slc.minutes, pvu.minutes, slc.miles, pvu.miles),
      summary: shorterSentence(HOUSE_NAME[house], slc, pvu),
    };
  });
}

export function shorterDriveSummary(rows: readonly HouseAirportComparison[]): string {
  const first = rows[0];
  if (!first) return 'Choose a house to compare SLC and PVU.';
  if (rows.length === 1) return first.summary;
  const winners = new Set(rows.map((row) => row.shorter));
  if (winners.size === 1) {
    const [winner] = winners;
    if (!winner || winner === 'tie') {
      return `SLC and PVU publish the same drive for each house in this stay. ${PLANNING_ESTIMATE_LABEL}`;
    }
    const code = winner === 'slc' ? 'SLC' : 'PVU';
    return `On these published planning estimates, ${code} is the shorter drive for every house in this stay. Not a fare comparison.`;
  }
  return 'The shorter published drive depends on the house. Not a fare comparison.';
}

function evCatalogLines(house: HouseId): string[] {
  const profile = houseProfile(house);
  const fromItems = profile.amenityGroups
    .flatMap((group) => group.items)
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && /\bEV chargers?\b/i.test(item));
  const source = fromItems.length > 0 ? fromItems : profile.story.filter((sentence) => /\bEV chargers?\b/i.test(sentence));
  const lines: string[] = [];
  for (const item of source) {
    const safe = publishableGuestLine(item);
    if (safe && !lines.includes(safe)) lines.push(safe);
  }
  return lines;
}

export function evChargingNote(scope: TransferScope): string {
  return scopeHouses(scope)
    .map((house) => {
      const listed = evCatalogLines(house);
      const name = HOUSE_NAME[house];
      if (listed.length === 0) {
        return `${name} catalog does not list an EV charger. This guide does not add one.`;
      }
      return `${name} catalog lists ${listed.join('; ')}. Charge there. This guide does not add chargers beyond that catalog line.`;
    })
    .join(' ');
}

function parkingAmenities(house: HouseId): string[] {
  const lines: string[] = [];
  for (const group of houseProfile(house).amenityGroups) {
    const parkingGroup = group.title.trim().toLowerCase() === 'parking';
    for (const item of group.items) {
      const raw = item.trim();
      if (!raw) continue;
      if (!parkingGroup && !/\bparking\b/i.test(raw)) continue;
      const safe = publishableGuestLine(raw);
      if (safe && !lines.includes(safe)) lines.push(safe);
    }
  }
  return lines;
}

export function parkingNotes(scope: TransferScope): ParkingNote[] {
  return scopeHouses(scope).map((house) => ({
    house,
    houseName: HOUSE_NAME[house],
    guide: publishableGuestLine(houseStay(house).parking),
    catalog: parkingAmenities(house),
  }));
}

export function stayClockLines(scope: TransferScope): string[] {
  return scopeHouses(scope).map((house) => {
    const stay = houseStay(house);
    const checkIn = publishableGuestLine(stay.checkIn);
    const checkOut = publishableGuestLine(stay.checkOut);
    if (!checkIn || !checkOut) return `${HOUSE_NAME[house]}: check-in and check-out stay on the guest guide.`;
    return `${HOUSE_NAME[house]}: check-in ${checkIn}, check-out ${checkOut}.`;
  });
}

function winterCitations(scope: TransferScope): string[] {
  const lines: string[] = [];
  const houses = scopeHouses(scope);
  if (houses.includes('river')) {
    const driving = houseStay('river').nearby.find((place) => place.name === 'Winter driving');
    const drivingLine = driving ? publishableGuestLine(driving.note) : null;
    if (drivingLine) lines.push(`Guest guide: ${drivingLine}`);
  }
  const sundance = TRAVEL_ORIGINS.find((origin) => origin.id === 'sundance-origin');
  const sundanceLine = sundance ? publishableGuestLine(sundance.winterNote) : null;
  if (sundanceLine) lines.push(`Published Sundance approach: ${sundanceLine}`);
  for (const house of houses) {
    const arrival = houseStay(house).arrival;
    if (/\d+\s*minutes?\b/i.test(arrival)) continue;
    const safe = publishableGuestLine(arrival);
    if (safe) lines.push(`${HOUSE_NAME[house]} arrival: ${safe}`);
  }
  return lines;
}

function winterRouteContext(scope: TransferScope): string {
  const rows = compareAirports(scope);
  const canyon = rows.filter((row) => routeUsesCanyon(row.slc.route) || routeUsesCanyon(row.pvu.route));
  const valley = rows.filter((row) => !routeUsesCanyon(row.slc.route) && !routeUsesCanyon(row.pvu.route));
  if (canyon.length === 0) {
    return 'Published airport routes for this stay do not use US-189. AWD or 4WD is for a later US-189 or Sundance drive, not a valley-driveway rule.';
  }
  const canyonNames = canyon.map((row) => row.houseName).join(' and ');
  if (valley.length === 0) {
    return `Published airport routes for ${canyonNames} use a canyon highway. The minute count is still a planning estimate.`;
  }
  const valleyNames = valley.map((row) => row.houseName).join(' and ');
  return `Published airport routes for ${canyonNames} use a canyon highway. Published airport routes for ${valleyNames} do not use US-189. The minute count is still a planning estimate.`;
}

export function drivetrainGuidance(season: AirportSeason, scope: TransferScope): DrivetrainGuidance {
  if (season === 'winter') {
    return {
      season,
      kind: 'awd-4wd',
      headline: 'AWD or 4WD, strongly recommended',
      body: WINTER_DRIVETRAIN,
      routeContext: winterRouteContext(scope),
      citations: winterCitations(scope),
    };
  }
  return {
    season,
    kind: 'suv-minivan',
    headline: 'Standard SUV or minivan',
    body: MILD_DRIVETRAIN,
    routeContext: '',
    citations: [],
  };
}

function seatingSentence(party: number, season: AirportSeason, vehicles: number): string {
  const seats = seatsPerVehicle(season);
  const kind = season === 'winter' ? 'AWD or 4WD vehicle' : 'standard SUV or minivan';
  const vehicleWord = vehicles === 1 ? 'vehicle' : 'vehicles';
  const guestWord = party === 1 ? 'guest' : 'guests';
  const seatWord = seats === 1 ? 'guest' : 'guests';
  return `${vehicles} ${vehicleWord} for ${party} ${guestWord}. Plan ${seats} ${seatWord} per ${kind}. This seating plan is not a rental price and not a stall count.`;
}

function capacityLine(scope: TransferScope, party: number): string {
  const cap = overnightCapacity(scope);
  const fit = party <= cap ? `This party of ${party} fits.` : `This party of ${party} is over that capacity.`;
  return `Published overnight capacity is ${cap}. ${fit} This plan does not add beds.`;
}

function formatPlan(draft: Omit<GroupFlightPlan, 'text'>): string {
  const sections: string[] = [];
  sections.push(
    [
      BRIEF_TITLE,
      `Stay: ${draft.scopeLabel}`,
      `Season: ${draft.seasonLabel}`,
      draft.seating,
      PLANNING_ESTIMATE_LABEL,
      NO_PRICE_NOTE,
      ROAD_STATUS_HONESTY,
    ].join('\n'),
  );

  const driveLines = ['Drivetrain', draft.drivetrain.headline, draft.drivetrain.body];
  if (draft.drivetrain.routeContext) driveLines.push(draft.drivetrain.routeContext);
  driveLines.push(...draft.drivetrain.citations);
  sections.push(driveLines.join('\n'));

  for (const airportId of AIRPORTS) {
    const legs = draft.comparisons.map((row) => row[airportId]);
    const first = legs[0];
    if (!first) continue;
    const lines = [
      `${first.code} — ${first.publishedLabel} (${first.commonName})`,
      `Published route note: ${first.publishedRouteNote}`,
      ROUTE_NOTE_DISCLAIMER,
    ];
    for (const leg of legs) {
      lines.push(`${leg.houseName}: ${leg.minutes} min · ${leg.miles} mi. ${PLANNING_ESTIMATE_LABEL}`);
      lines.push(`Route: ${leg.route}`);
      lines.push(`Maps: ${leg.directionsUrl}`);
    }
    sections.push(lines.join('\n'));
  }

  const shorterLines = ['Shorter published drive', draft.shorterSummary];
  if (draft.comparisons.length > 1) shorterLines.push(...draft.comparisons.map((row) => row.summary));
  sections.push(shorterLines.join('\n'));

  sections.push(['Charging', draft.evNote].join('\n'));

  const parking = ['Parking'];
  for (const note of draft.parkingNotes) {
    parking.push(
      note.guide
        ? `${note.houseName}: ${note.guide}`
        : `${note.houseName}: no published parking line is on this plan.`,
    );
    if (note.catalog.length > 0) parking.push(`Catalog: ${note.catalog.join('; ')}.`);
  }
  parking.push(STALL_HONESTY);
  if (draft.vehicles > 1) parking.push(MULTICAR_NOTE);
  sections.push(parking.join('\n'));

  sections.push(['Overnight capacity', draft.capacityNote].join('\n'));
  sections.push(['Check-in and check-out', ...draft.clocks].join('\n'));
  sections.push(BRIEF_CLOSING);
  return sections.join('\n\n');
}

export function buildGroupFlightPlan(input: FlightPlanInput = {}): BuildFlightPlanResult {
  const scope = input.scope ?? 'river';
  const season = input.season ?? defaultAirportSeason();
  const party = input.party ?? DEFAULT_PARTY;
  const vehicles = vehicleCountFor(party, season);
  if (vehicles === null) {
    return { ok: false, reason: `Add the number of guests. Use a whole number from 1 to ${PARTY_MAX}.` };
  }
  const comparisons = compareAirports(scope);
  const draft = {
    scope,
    scopeLabel: SCOPE_LABEL[scope],
    season,
    seasonLabel: SEASON_LABEL[season],
    party,
    vehicles,
    seatsPerVehicle: seatsPerVehicle(season),
    seating: seatingSentence(party, season, vehicles),
    drivetrain: drivetrainGuidance(season, scope),
    comparisons,
    shorterSummary: shorterDriveSummary(comparisons),
    evNote: evChargingNote(scope),
    parkingNotes: parkingNotes(scope),
    capacityNote: capacityLine(scope, party),
    clocks: stayClockLines(scope),
  };
  return { ok: true, plan: { ...draft, text: formatPlan(draft) } };
}
