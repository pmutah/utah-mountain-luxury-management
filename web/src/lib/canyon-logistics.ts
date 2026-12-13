/**
 * Arrival and ski-day planner for the River House, the Ranch House, and the Lindon House.
 *
 * Airport minutes, miles, and routes are read from `TRAVEL_ORIGINS`.
 * Sundance and house-to-house minutes are read from `CANYON_PINS`.
 * On-site charging is whatever `houseProfile` actually lists.
 * Check-in and the canyon grocery note are read from `houseStay`.
 * Grocery detours, the airport-exit buffer, boot-up, and the winter drive buffer are
 * planning estimates and are labeled as estimates. They are not live traffic.
 * This module never treats a canyon road as passable. UDOT has the live conditions.
 */

import {
  CANYON_LIVE_PORTALS,
  CANYON_PINS,
  HOUSE_DESTINATION_QUERY,
  TRAVEL_ORIGINS,
  googleDirectionsUrl,
} from './canyon-map';
import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';

/** Hours on a clock. Not a guest count. */
const CLOCK_DAY_HOURS = 24;
const CLOCK_HOUR = 60;
const CLOCK_HALF_DAY = CLOCK_DAY_HOURS / 2;
export const CLOCK_MINUTES_PER_DAY = CLOCK_DAY_HOURS * CLOCK_HOUR;

export const ESTIMATE_LABEL = 'Planning estimate — not live traffic.';
export const PUBLISHED_LABEL = 'Published planning time — not live traffic.';
export const ROAD_HONESTY =
  'This plan does not treat any canyon road as passable. Check UDOT before you drive US-189 or SR-92. A typical minute count is not today\'s conditions.';

export const LOGISTICS_HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];

export type ArrivalMode = 'slc' | 'pvu' | 'drive';
export type GroceryStopId = 'none' | 'harmons-orem' | 'costco-lehi' | 'smiths-heber' | 'trader-joes-orem';
export type LogisticsSource = 'published' | 'estimate' | 'guide' | 'catalog' | 'entered';
export type CheckInTiming = 'before' | 'after' | 'matches' | 'unknown';

export const SOURCE_LABEL: Record<LogisticsSource, string> = {
  published: 'Published',
  estimate: 'Estimate',
  guide: 'Guide',
  catalog: 'Catalog',
  entered: 'Your time',
};

export const ARRIVAL_MODES: readonly { id: ArrivalMode; label: string }[] = [
  { id: 'slc', label: 'SLC' },
  { id: 'pvu', label: 'PVU' },
  { id: 'drive', label: 'Drive' },
];

/** Deplane to curb, bag claim, or a rental counter. Not a canyon-map figure. */
export const AIRPORT_EXIT_MINUTES: Record<'slc' | 'pvu', number> = {
  slc: 45,
  pvu: 25,
};

/** Extra minutes on a ski drive when winter ski mode is on. Not a live delay. */
export const WINTER_DRIVE_BUFFER_MINUTES = 10;

/** Boot-up at the house. Rental boots stay at the resort. */
export const SKI_BOOT_MINUTES = {
  own: 25,
  rental: 10,
} as const;

/** Time at the base before the guest wants to be on snow. Not a lift schedule. */
export const SKI_LEAD_MINUTES = {
  own: 15,
  rental: 45,
} as const;

/**
 * One-way planning estimate from Vivian Park to Smith's in Heber.
 * Not a canyon pin. An airport detour adds this leg to the published
 * Vivian Park minutes and doubles it, because the I-15 route does not pass the store.
 */
export const HEBER_FROM_RIVER_MINUTES = 18;

export const WINTER_GEAR = [
  'AWD or 4WD, or winter tires, before US-189',
  'Chains in the trunk if the tires are not winter-rated',
  'Follow any traction sign UDOT has posted — this list does not know if a sign is up',
  'Ice scraper, snow brush, and cold-weather washer fluid',
  'Warm layer, gloves, and boots in the cabin',
  'Fuel and a charged phone before the canyon',
  'Food and water in the car — stock groceries before Vivian Park',
  'Leave the travel lane clear for plows',
] as const;

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const ROAD_PROMISE =
  /\bopen(?:s|ed|ing)?\b|\bis passable\b|\broad is clear\b|\bcanyon is clear\b|\bhighway is clear\b/i;

export type GroceryStop = {
  id: Exclude<GroceryStopId, 'none'>;
  name: string;
  place: string;
  dwellMinutes: number;
  /** Extra road minutes on top of the published airport drive. */
  extraDriveMinutes: Record<'slc' | 'pvu', Record<HouseId, number>>;
  /** One-way store-to-house minutes for Drive mode. */
  driveToHouseMinutes: Record<HouseId, number>;
  note: string;
};

export type LogisticsStep = {
  id: string;
  label: string;
  detail: string;
  source: LogisticsSource;
  durationMinutes: number;
  clock: string;
  minute: number;
  dayOffset: number;
};

export type LogisticsPortal = {
  id: string;
  title: string;
  provider: string;
  href: string;
};

export type EvChargingGuide = {
  house: HouseId;
  houseName: string;
  onSite: boolean;
  publishedAmenities: string[];
  publishedStory: string[];
  parking: string[];
  summary: string;
};

export type WinterAdvisory = {
  house: HouseId;
  headline: string;
  status: string;
  honesty: string;
  traction: string;
  localNote: string;
  airportNote: string;
  sundanceNote: string;
  groceryNote: string;
  gear: readonly string[];
  portals: LogisticsPortal[];
  udotHref: string;
};

export type SkiDrive = {
  house: HouseId;
  houseName: string;
  minutes: number;
  miles: number;
};

export type SkiDayInput = {
  house: HouseId;
  targetClock: string;
  renting: boolean;
  winter: boolean;
};

export type SkiDayPlan = {
  house: HouseId;
  houseName: string;
  resortName: string;
  corridor: string;
  resortNote: string;
  houseGuide: string | null;
  rentalGuide: string | null;
  miles: number;
  routeHome: string;
  morningNote: string;
  directionsUrl: string;
  resortReportUrl: string;
  publishedDriveMinutes: number;
  winterBufferMinutes: number;
  bootUpMinutes: number;
  leadMinutes: number;
  minutesBeforeOnSnow: number;
  renting: boolean;
  winter: boolean;
  targetClock: string;
  dressMinute: number;
  dressDayOffset: number;
  leaveMinute: number;
  leaveDayOffset: number;
  resortMinute: number;
  resortDayOffset: number;
  onSnowMinute: number;
  onSnowDayOffset: number;
  steps: LogisticsStep[];
  drives: readonly SkiDrive[];
};

export type ArrivalInput = {
  house: HouseId;
  mode: ArrivalMode;
  clock: string;
  grocery: GroceryStopId;
  winter: boolean;
  checkIn?: string;
};

export type ArrivalPlan = {
  house: HouseId;
  houseName: string;
  setting: string | null;
  mode: ArrivalMode;
  checkInDate: string | null;
  checkInClock: string;
  checkOutClock: string;
  checkInTiming: CheckInTiming;
  checkInSentence: string;
  etaKnown: boolean;
  groceryId: GroceryStopId;
  groceryName: string | null;
  steps: LogisticsStep[];
  arrivalMinute: number;
  arrivalDayOffset: number;
  arrivalLabel: string;
  directMinute: number | null;
  directDayOffset: number | null;
  directLabel: string | null;
  totalMinutes: number;
  publishedDriveMinutes: number | null;
  miles: number | null;
  route: string | null;
  directionsUrl: string | null;
  exitMinutes: number | null;
  arrivalGuide: string | null;
  parkingGuide: string | null;
  ev: EvChargingGuide;
  winter: WinterAdvisory | null;
  honesty: string;
};

export type ArrivalBuild = { ok: true; plan: ArrivalPlan } | { ok: false; reason: string };
export type SkiBuild = { ok: true; plan: SkiDayPlan } | { ok: false; reason: string };

function byHouse(ranch: number, lindon: number, river: number): Record<HouseId, number> {
  return { ranch, lindon, river };
}

function vivianPin() {
  const pin = CANYON_PINS.find((row) => row.id === 'vivian');
  if (!pin) throw new Error('Missing published Vivian Park pin');
  return pin;
}

function sundancePin() {
  const pin = CANYON_PINS.find((row) => row.id === 'sundance');
  if (!pin) throw new Error('Missing published Sundance pin');
  return pin;
}

function sundanceOrigin() {
  const origin = TRAVEL_ORIGINS.find((row) => row.id === 'sundance-origin');
  if (!origin) throw new Error('Missing published Sundance origin');
  return origin;
}

function smithsOneWay(): Record<HouseId, number> {
  const pin = vivianPin();
  return {
    ranch: pin.minutes.ranch + HEBER_FROM_RIVER_MINUTES,
    lindon: pin.minutes.lindon + HEBER_FROM_RIVER_MINUTES,
    river: pin.minutes.river + HEBER_FROM_RIVER_MINUTES,
  };
}

function doubled(minutes: Record<HouseId, number>): Record<HouseId, number> {
  return {
    ranch: minutes.ranch * 2,
    lindon: minutes.lindon * 2,
    river: minutes.river * 2,
  };
}

function buildGroceryStops(): readonly GroceryStop[] {
  const smithsOne = smithsOneWay();
  const smithsExtra = doubled(smithsOne);
  const estimate = ESTIMATE_LABEL;
  return [
    {
      id: 'harmons-orem',
      name: 'Harmons Orem',
      place: 'University Parkway, Orem',
      dwellMinutes: 25,
      extraDriveMinutes: {
        slc: byHouse(18, 17, 16),
        pvu: byHouse(11, 13, 9),
      },
      driveToHouseMinutes: byHouse(16, 15, 19),
      note: `${estimate} University Parkway in Orem. This is not the Riverwoods canyon-mouth pin.`,
    },
    {
      id: 'costco-lehi',
      name: 'Costco Lehi',
      place: 'Lehi, on I-15 north of Lindon',
      dwellMinutes: 35,
      extraDriveMinutes: {
        slc: byHouse(15, 15, 15),
        pvu: byHouse(27, 27, 32),
      },
      driveToHouseMinutes: byHouse(16, 17, 32),
      note: `${estimate} Lehi is on the way down I-15 from SLC and a backtrack north from PVU.`,
    },
    {
      id: 'smiths-heber',
      name: "Smith's Heber",
      place: 'Heber, past Deer Creek',
      dwellMinutes: 25,
      extraDriveMinutes: { slc: smithsExtra, pvu: smithsExtra },
      driveToHouseMinutes: smithsOne,
      note: `${estimate} Smith's in Heber sits past Deer Creek. The River House guide names Heber as a grocery town. Airport arrivals add a round trip on top of the published I-15 drive. Drive mode uses the one-way store-to-house estimate.`,
    },
    {
      id: 'trader-joes-orem',
      name: "Trader Joe's Orem",
      place: 'University Parkway, Orem',
      dwellMinutes: 18,
      extraDriveMinutes: {
        slc: byHouse(17, 17, 15),
        pvu: byHouse(11, 10, 9),
      },
      driveToHouseMinutes: byHouse(16, 15, 19),
      note: `${estimate} Orem, in the same University Parkway grocery district as Harmons. A separate stop from the Riverwoods pin.`,
    },
  ];
}

export const GROCERY_STOPS: readonly GroceryStop[] = buildGroceryStops();

export function claimsRoadIsOpen(text: string): boolean {
  return ROAD_PROMISE.test(text);
}

function bannedGuestCopy(text: string): boolean {
  if (text.includes(String.fromCharCode(36))) return true;
  const rules = [
    new RegExp(['door', 'code'].join('\\s*'), 'i'),
    new RegExp('wi-?fi', 'i'),
    new RegExp(['pass', 'word'].join(''), 'i'),
    new RegExp(['instant', 'book'].join('\\s+'), 'i'),
    new RegExp(['book', 'now'].join('\\s+'), 'i'),
    new RegExp(['reserve', 'now'].join('\\s+'), 'i'),
    new RegExp(['sleeps', '\\d+'].join('\\s+'), 'i'),
    /\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/,
  ];
  return rules.some((rule) => rule.test(text));
}

export function guestSafeLine(text: string): string | null {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || bannedGuestCopy(line)) return null;
  return line;
}

/** Drop a published sentence that promises a road is passable or carries a private detail. */
export function publishableLine(text: string): string | null {
  const line = guestSafeLine(text);
  if (!line || claimsRoadIsOpen(line)) return null;
  return line;
}

export function parseClock(value: string): number | null {
  const text = value.trim().toLowerCase().replace(/\./g, '');
  const match = /^(\d{1,2}):(\d{2})(?:\s*([ap]m))?$/.exec(text);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || minute < 0 || minute >= CLOCK_HOUR) return null;
  const suffix = match[3];
  if (suffix) {
    if (hour < 1 || hour > CLOCK_HALF_DAY) return null;
    if (suffix === 'pm' && hour !== CLOCK_HALF_DAY) hour += CLOCK_HALF_DAY;
    if (suffix === 'am' && hour === CLOCK_HALF_DAY) hour = 0;
  } else if (hour >= CLOCK_DAY_HOURS) {
    return null;
  }
  return hour * CLOCK_HOUR + minute;
}

export function formatClock(minuteOfDay: number): string {
  const minute = mod(minuteOfDay, CLOCK_MINUTES_PER_DAY);
  const rawHour = Math.floor(minute / CLOCK_HOUR);
  const mins = minute % CLOCK_HOUR;
  const suffix = rawHour >= CLOCK_HALF_DAY ? 'PM' : 'AM';
  const hourOnFace = rawHour % CLOCK_HALF_DAY;
  const hour = hourOnFace === 0 ? CLOCK_HALF_DAY : hourOnFace;
  return `${hour}:${String(mins).padStart(2, '0')} ${suffix}`;
}

export function clockLabel(minute: number, dayOffset: number): string {
  const clock = formatClock(minute);
  if (dayOffset === 0) return clock;
  if (dayOffset === 1) return `${clock} (next day)`;
  if (dayOffset === -1) return `${clock} (day before)`;
  const days = Math.abs(dayOffset);
  return dayOffset > 0 ? `${clock} (${days} days later)` : `${clock} (${days} days before)`;
}

function mod(value: number, span: number): number {
  return ((value % span) + span) % span;
}

function splitAbs(absMinute: number): { minute: number; dayOffset: number } {
  let minute = absMinute;
  let dayOffset = 0;
  while (minute < 0) {
    minute += CLOCK_MINUTES_PER_DAY;
    dayOffset -= 1;
  }
  while (minute >= CLOCK_MINUTES_PER_DAY) {
    minute -= CLOCK_MINUTES_PER_DAY;
    dayOffset += 1;
  }
  return { minute, dayOffset };
}

function stamp(absMinute: number): { minute: number; dayOffset: number; clock: string } {
  const split = splitAbs(absMinute);
  return { minute: split.minute, dayOffset: split.dayOffset, clock: clockLabel(split.minute, split.dayOffset) };
}

function makeStep(
  id: string,
  label: string,
  detail: string,
  source: LogisticsSource,
  durationMinutes: number,
  endAbs: number,
): LogisticsStep {
  const at = stamp(endAbs);
  return { id, label, detail, source, durationMinutes, ...at };
}

export function houseLogisticsName(house: HouseId): string {
  return HOUSE_NAME[house];
}

export function arrivalModeDetail(mode: ArrivalMode): string {
  if (mode === 'drive') return 'Already on the road. No airport leg.';
  return airportOrigin(mode).label;
}

function airportOrigin(mode: 'slc' | 'pvu') {
  const code = mode === 'slc' ? 'SLC' : 'PVU';
  const origin = TRAVEL_ORIGINS.find((row) => row.code === code);
  if (!origin) throw new Error(`Missing published origin ${code}`);
  return origin;
}

function publicPortal(id: string): LogisticsPortal {
  const row = CANYON_LIVE_PORTALS.find((portal) => portal.id === id);
  if (!row) throw new Error(`Missing published portal ${id}`);
  return { id: row.id, title: row.title, provider: row.provider, href: row.href };
}

function filled(lines: Array<string | null | undefined>): string[] {
  return lines.filter((line): line is string => Boolean(line));
}

function parkingLines(house: HouseId): string[] {
  const items = houseProfile(house).amenityGroups.flatMap((group) => group.items);
  const fromCatalog = items
    .map((item) => publishableLine(item))
    .filter((item): item is string => Boolean(item && (/parking|driveway/i.test(item) || item === 'Garage')));
  const stayLine = publishableLine(houseStay(house).parking);
  return stayLine ? [...fromCatalog, stayLine] : fromCatalog;
}

export function evChargingGuide(house: HouseId): EvChargingGuide {
  const profile = houseProfile(house);
  const publishedAmenities = profile.amenityGroups
    .flatMap((group) => group.items)
    .map((item) => publishableLine(item))
    .filter((item): item is string => Boolean(item && /EV charger/i.test(item)));
  const publishedStory = profile.story
    .map((sentence) => publishableLine(sentence))
    .filter((sentence): sentence is string => Boolean(sentence && /EV charger/i.test(sentence)));
  const parking = parkingLines(house);
  const onSite = publishedAmenities.length > 0 || publishedStory.length > 0;
  const name = HOUSE_NAME[house];
  const summary = onSite
    ? `${name} lists ${publishedAmenities.join(', ') || 'an EV charger'} in the published catalog. Charge at the house. This guide does not invent a public charger.`
    : `${name} catalog does not list an EV charger.${
        parking.length > 0 ? ` Published parking includes ${parking.join('; ')}.` : ''
      } If the battery is low, plan a valley charge before you arrive. This guide does not invent a public charger, a network, or a stall count.`;
  return { house, houseName: name, onSite, publishedAmenities, publishedStory, parking, summary };
}

export function winterCanyonAdvisory(house: HouseId, mode: ArrivalMode): WinterAdvisory {
  const stay = houseStay(house);
  const riverStay = houseStay('river');
  const winterPlace = riverStay.nearby.find((place) => place.name === 'Winter driving');
  const groceryPlace = riverStay.nearby.find((place) => place.name === 'Groceries');
  const citedArrival = publishableLine(stay.arrival);
  const citedParking = publishableLine(stay.parking);
  const citedWinter = publishableLine(winterPlace?.note ?? '');
  const citedGrocery = publishableLine(groceryPlace?.note ?? '');
  const airportQuote = mode === 'drive' ? null : publishableLine(airportOrigin(mode).winterNote);
  const sundanceQuote = publishableLine(sundanceOrigin().winterNote);
  const valley =
    house === 'river'
      ? null
      : `${HOUSE_NAME[house]} is in the valley in Lindon. Use the canyon list on a US-189 or SR-92 day. It does not describe the driveway.`;
  const winterLine = citedWinter ? (house === 'river' ? citedWinter : `River House guide, for the canyon: ${citedWinter}`) : null;
  const udot = publicPortal('udot-canyon');
  return {
    house,
    headline: 'Winter canyon advisory',
    status: 'Road status is unknown until you check UDOT.',
    honesty: ROAD_HONESTY,
    traction:
      'When UDOT posts a traction restriction, AWD, 4WD, winter tires, or chains are what the sign is for. This plan does not know if a restriction is posted today.',
    localNote: filled([valley, citedArrival, winterLine, citedParking]).join(' ') || ROAD_HONESTY,
    airportNote: airportQuote
      ? `Published route note: ${airportQuote} That sentence describes the highway. It is not today's conditions.`
      : 'Self-drive has no airport route note. The canyon list still applies if the day uses US-189 or SR-92.',
    sundanceNote: sundanceQuote
      ? `Published Sundance approach: ${sundanceQuote}`
      : 'SR-92 leaves US-189 for Sundance. Decide that climb after you check UDOT.',
    groceryNote: citedGrocery
      ? `River House guide: ${citedGrocery}`
      : 'Stock groceries before the canyon. Vivian Park has no grocery store.',
    gear: WINTER_GEAR,
    portals: [udot, publicPortal('sundance-cams'), publicPortal('alpine-loop')],
    udotHref: udot.href,
  };
}

function sundanceDrives(): readonly SkiDrive[] {
  const pin = sundancePin();
  const origin = sundanceOrigin();
  return LOGISTICS_HOUSES.map((house) => ({
    house,
    houseName: HOUSE_NAME[house],
    minutes: pin.minutes[house],
    miles: origin.milesTo[house],
  }));
}

function rentalGuideLine(): string | null {
  const note = houseStay('river').nearby.find((place) => place.name === 'Sundance Mountain Resort')?.note ?? '';
  if (!/rentals at the base/i.test(note)) return null;
  return 'River House guide: Lessons and rentals at the base.';
}

export function planSkiDay(input: SkiDayInput): SkiBuild {
  if (!isHouse(input.house)) return { ok: false, reason: 'Choose a house.' };
  const target = parseClock(input.targetClock);
  if (target === null) return { ok: false, reason: 'Enter a time to be on snow, such as 9:00 AM or 09:00.' };

  const house = input.house;
  const pin = sundancePin();
  const origin = sundanceOrigin();
  const boot = input.renting ? SKI_BOOT_MINUTES.rental : SKI_BOOT_MINUTES.own;
  const lead = input.renting ? SKI_LEAD_MINUTES.rental : SKI_LEAD_MINUTES.own;
  const buffer = input.winter ? WINTER_DRIVE_BUFFER_MINUTES : 0;
  const drive = pin.minutes[house];
  const before = boot + drive + buffer + lead;
  const dressAbs = target - before;
  const leaveAbs = dressAbs + boot;
  const afterDriveAbs = leaveAbs + drive;
  const resortAbs = afterDriveAbs + buffer;
  const snowAbs = resortAbs + lead;
  const dress = splitAbs(dressAbs);
  const leave = splitAbs(leaveAbs);
  const resort = splitAbs(resortAbs);
  const snow = splitAbs(snowAbs);
  const dressLabel = clockLabel(dress.minute, dress.dayOffset);
  const resortReport = publicPortal('sundance-cams');
  const houseGuide = publishableLine(
    houseStay(house).nearby.find((place) => place.name === 'Sundance Mountain Resort')?.note ?? '',
  );
  const steps: LogisticsStep[] = [
    makeStep(
      'boots',
      'Boot up',
      input.renting
        ? `${ESTIMATE_LABEL} Start at ${dressLabel}. Layers at the house. Boots are picked up at the base, not a published rental-shop schedule.`
        : `${ESTIMATE_LABEL} Start at ${dressLabel}. Boots on at the house before you leave.`,
      'estimate',
      boot,
      leaveAbs,
    ),
    makeStep(
      'canyon',
      'Drive to Sundance',
      `${PUBLISHED_LABEL} ${drive} min, ${origin.milesTo[house]} miles. ${pin.corridor}`,
      'published',
      drive,
      afterDriveAbs,
    ),
  ];
  if (buffer > 0) {
    steps.push(
      makeStep(
        'winter-buffer',
        'Winter drive buffer',
        `${ESTIMATE_LABEL} ${buffer} min for a storm, a plow, or a traction stop. This is not a live delay, and it does not change the published minute count.`,
        'estimate',
        buffer,
        resortAbs,
      ),
    );
  }
  steps.push(
    makeStep(
      'base',
      input.renting ? 'Rental lead' : 'Lift lead',
      input.renting
        ? `${ESTIMATE_LABEL} ${lead} min at the base for rental pickup before you want to be on snow. Not a published lift time.`
        : `${ESTIMATE_LABEL} ${lead} min to park and walk to the lift. Not a published lift time.`,
      'estimate',
      lead,
      snowAbs,
    ),
  );

  return {
    ok: true,
    plan: {
      house,
      houseName: HOUSE_NAME[house],
      resortName: pin.name,
      corridor: pin.corridor,
      resortNote: publishableLine(pin.note) ?? pin.name,
      houseGuide,
      rentalGuide: rentalGuideLine(),
      miles: origin.milesTo[house],
      routeHome: origin.routeTo[house],
      morningNote: 'The morning drive is the reverse of the published return route.',
      directionsUrl: googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], pin.mapsQuery),
      resortReportUrl: resortReport.href,
      publishedDriveMinutes: drive,
      winterBufferMinutes: buffer,
      bootUpMinutes: boot,
      leadMinutes: lead,
      minutesBeforeOnSnow: before,
      renting: input.renting,
      winter: input.winter,
      targetClock: formatClock(target),
      dressMinute: dress.minute,
      dressDayOffset: dress.dayOffset,
      leaveMinute: leave.minute,
      leaveDayOffset: leave.dayOffset,
      resortMinute: resort.minute,
      resortDayOffset: resort.dayOffset,
      onSnowMinute: snow.minute,
      onSnowDayOffset: snow.dayOffset,
      steps,
      drives: sundanceDrives(),
    },
  };
}

function isHouse(value: string): value is HouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isMode(value: string): value is ArrivalMode {
  return value === 'slc' || value === 'pvu' || value === 'drive';
}

function isGrocery(value: string): value is GroceryStopId {
  return value === 'none' || GROCERY_STOPS.some((stop) => stop.id === value);
}

function checkInDate(value: string | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return value;
}

function checkInSentence(timing: CheckInTiming, checkInClock: string): string {
  if (timing === 'before') {
    return `If this is your check-in day, planned arrival is before published check-in. Check-in stays ${checkInClock}. An earlier ETA does not move check-in earlier.`;
  }
  if (timing === 'after') {
    return `If this is your check-in day, planned arrival is after published check-in (${checkInClock}).`;
  }
  if (timing === 'matches') {
    return `If this is your check-in day, planned arrival matches published check-in (${checkInClock}).`;
  }
  return `Published check-in stays ${checkInClock}. This leave time is not an arrival ETA.`;
}

function timingFor(arrivalAbs: number, etaKnown: boolean, checkInMinute: number | null): CheckInTiming {
  if (!etaKnown || checkInMinute === null) return 'unknown';
  const day = Math.floor(arrivalAbs / CLOCK_MINUTES_PER_DAY);
  const minute = arrivalAbs - day * CLOCK_MINUTES_PER_DAY;
  if (day > 0 || minute > checkInMinute) return 'after';
  if (minute < checkInMinute) return 'before';
  return 'matches';
}

function groceryStop(id: GroceryStopId): GroceryStop | null {
  if (id === 'none') return null;
  return GROCERY_STOPS.find((stop) => stop.id === id) ?? null;
}

function groceryRoadDetail(stop: GroceryStop, house: HouseId): string {
  const base = `${ESTIMATE_LABEL} Extra road time on top of the published direct drive. ${stop.note}`;
  if (stop.id !== 'harmons-orem') return base;
  const pin = CANYON_PINS.find((row) => row.id === 'riverwoods');
  if (!pin) return base;
  return `${base} Published ${pin.name} is a different stop, ${pin.minutes[house]} min from this house.`;
}

export function buildArrivalPlan(input: ArrivalInput): ArrivalBuild {
  if (!isHouse(input.house)) return { ok: false, reason: 'Choose a house.' };
  if (!isMode(input.mode)) return { ok: false, reason: 'Choose SLC, PVU, or Drive.' };
  if (!isGrocery(input.grocery)) return { ok: false, reason: 'Choose a grocery stop.' };
  const start = parseClock(input.clock);
  if (start === null) return { ok: false, reason: 'Enter a landing time as 7:40 AM or 14:10.' };

  const house = input.house;
  const mode = input.mode;
  const stop = groceryStop(input.grocery);
  const stay = houseStay(house);
  const checkInMinute = parseClock(stay.checkIn);
  const profile = houseProfile(house);
  const steps: LogisticsStep[] = [];
  let cursor = start;
  let directAbs: number | null = null;
  let publishedDriveMinutes: number | null = null;
  let miles: number | null = null;
  let route: string | null = null;
  let directionsUrl: string | null = null;
  let exitMinutes: number | null = null;

  if (mode === 'drive') {
    steps.push(
      makeStep(
        stop ? 'at-store' : 'leave',
        stop ? `At ${stop.name}` : 'Leave time',
        stop
          ? `Time you entered at ${stop.name}. No airport leg.`
          : 'Time you entered. No airport leg. Duration depends on where you start, so this plan does not invent a city or a drive.',
        'entered',
        0,
        cursor,
      ),
    );
    if (stop) {
      cursor += stop.dwellMinutes;
      steps.push(
        makeStep(
          'grocery-shop',
          `Shop at ${stop.name}`,
          `${ESTIMATE_LABEL} ${stop.dwellMinutes} min in the store. Not a measured errand.`,
          'estimate',
          stop.dwellMinutes,
          cursor,
        ),
      );
      const toHouse = stop.driveToHouseMinutes[house];
      cursor += toHouse;
      steps.push(
        makeStep(
          'store-drive',
          `Drive to ${HOUSE_NAME[house]}`,
          `${ESTIMATE_LABEL} ${toHouse} min from ${stop.name} to the house. ${stop.note}`,
          'estimate',
          toHouse,
          cursor,
        ),
      );
    }
  } else {
    const origin = airportOrigin(mode);
    exitMinutes = AIRPORT_EXIT_MINUTES[mode];
    publishedDriveMinutes = origin.minutesTo[house];
    miles = origin.milesTo[house];
    route = origin.routeTo[house];
    directionsUrl = googleDirectionsUrl(origin.originQuery, HOUSE_DESTINATION_QUERY[house]);
    steps.push(
      makeStep('wheels', 'Wheels down', `Time you entered at ${origin.label}.`, 'entered', 0, cursor),
    );
    cursor += exitMinutes;
    steps.push(
      makeStep(
        'exit',
        'Airport exit',
        `${ESTIMATE_LABEL} ${exitMinutes} min from landing to the curb, bag claim, or a rental counter at ${origin.label}. Not a measured queue.`,
        'estimate',
        exitMinutes,
        cursor,
      ),
    );
    cursor += publishedDriveMinutes;
    directAbs = cursor;
    steps.push(
      makeStep(
        'drive',
        'Published drive',
        `${PUBLISHED_LABEL} ${publishedDriveMinutes} min, ${miles} miles. ${route}`,
        'published',
        publishedDriveMinutes,
        cursor,
      ),
    );
    if (stop) {
      const extra = stop.extraDriveMinutes[mode][house];
      cursor += extra;
      steps.push(
        makeStep('grocery-road', stop.name, groceryRoadDetail(stop, house), 'estimate', extra, cursor),
      );
      cursor += stop.dwellMinutes;
      steps.push(
        makeStep(
          'grocery-shop',
          `Shop at ${stop.name}`,
          `${ESTIMATE_LABEL} ${stop.dwellMinutes} min in the store. Not a measured errand.`,
          'estimate',
          stop.dwellMinutes,
          cursor,
        ),
      );
    }
  }

  const etaKnown = mode !== 'drive' || stop !== null;
  const arrival = stamp(cursor);
  const direct = directAbs === null ? null : stamp(directAbs);
  const timing = timingFor(cursor, etaKnown, checkInMinute);
  const totalMinutes = steps.reduce((sum, step) => sum + step.durationMinutes, 0);

  return {
    ok: true,
    plan: {
      house,
      houseName: HOUSE_NAME[house],
      setting: publishableLine(profile.setting),
      mode,
      checkInDate: checkInDate(input.checkIn),
      checkInClock: stay.checkIn,
      checkOutClock: stay.checkOut,
      checkInTiming: timing,
      checkInSentence: checkInSentence(timing, stay.checkIn),
      etaKnown,
      groceryId: input.grocery,
      groceryName: stop?.name ?? null,
      steps,
      arrivalMinute: arrival.minute,
      arrivalDayOffset: arrival.dayOffset,
      arrivalLabel: arrival.clock,
      directMinute: direct?.minute ?? null,
      directDayOffset: direct?.dayOffset ?? null,
      directLabel: direct?.clock ?? null,
      totalMinutes,
      publishedDriveMinutes,
      miles,
      route,
      directionsUrl,
      exitMinutes,
      arrivalGuide: publishableLine(stay.arrival),
      parkingGuide: publishableLine(stay.parking),
      ev: evChargingGuide(house),
      winter: input.winter ? winterCanyonAdvisory(house, mode) : null,
      honesty: ROAD_HONESTY,
    },
  };
}

function formatStep(step: LogisticsStep): string[] {
  return [`${step.clock}  ${step.label} (${SOURCE_LABEL[step.source]})`, step.detail];
}

export function formatGroupChat(plan: ArrivalPlan, ski: SkiDayPlan | null): string {
  const lines: string[] = [
    'Utah Mountain Luxury',
    `Arrival plan · ${plan.houseName}`,
  ];
  if (plan.checkInDate) lines.push(`Check-in date: ${plan.checkInDate}`);
  lines.push(`Published check-in: ${plan.checkInClock}`);
  lines.push(`Published check-out: ${plan.checkOutClock}`);
  lines.push(`How you arrive: ${arrivalModeDetail(plan.mode)}`);
  if (plan.setting) lines.push(plan.setting);
  lines.push('');
  for (const step of plan.steps) {
    lines.push(...formatStep(step), '');
  }
  lines.push(plan.etaKnown ? `Planned arrival: ${plan.arrivalLabel}` : `Leave time: ${plan.arrivalLabel}`);
  lines.push(plan.checkInSentence);
  if (plan.directLabel && plan.groceryId !== 'none') {
    lines.push(`Direct published arrival, no grocery stop: ${plan.directLabel}`);
  }
  if (plan.arrivalGuide) lines.push(`House guide: ${plan.arrivalGuide}`);
  if (plan.parkingGuide) lines.push(`Parking: ${plan.parkingGuide}`);
  lines.push('');
  lines.push('EV charging');
  lines.push(plan.ev.summary);
  for (const sentence of plan.ev.publishedStory) lines.push(sentence);
  if (plan.winter) {
    lines.push('');
    lines.push(plan.winter.headline);
    lines.push(plan.winter.status);
    lines.push(plan.winter.traction);
    lines.push(plan.winter.localNote);
    lines.push(plan.winter.airportNote);
    lines.push(plan.winter.sundanceNote);
    lines.push(plan.winter.groceryNote);
    lines.push('Packing list:');
    for (const item of plan.winter.gear) lines.push(`· ${item}`);
    for (const portal of plan.winter.portals) {
      lines.push(`${portal.provider}: ${portal.title}`);
      lines.push(portal.href);
    }
  }
  if (ski) {
    lines.push('');
    lines.push(`Sundance ski day · ${ski.resortName}`);
    lines.push(ski.corridor);
    lines.push(ski.resortNote);
    if (ski.houseGuide) lines.push(ski.houseGuide);
    if (ski.rentalGuide) lines.push(ski.rentalGuide);
    lines.push(`Target on snow: ${ski.targetClock}`);
    lines.push(
      `Published Sundance drives: ${ski.drives.map((drive) => `${drive.houseName} ${drive.minutes} min`).join(' · ')}`,
    );
    lines.push(`Published return route: ${ski.routeHome}`);
    lines.push(ski.morningNote);
    lines.push('');
    for (const step of ski.steps) lines.push(...formatStep(step), '');
    lines.push(ski.directionsUrl);
    lines.push(ski.resortReportUrl);
  }
  if (plan.directionsUrl) {
    lines.push('');
    lines.push('Published direct route:');
    lines.push(plan.directionsUrl);
  }
  lines.push('');
  lines.push(plan.honesty);

  const text = lines.join('\n');
  if (claimsRoadIsOpen(text) || bannedGuestCopy(text)) {
    return [
      'Utah Mountain Luxury',
      plan.houseName,
      `Published check-in stays ${plan.checkInClock}.`,
      ROAD_HONESTY,
      'Arrival plan withheld because a line claimed a road status or included a private detail.',
    ].join('\n');
  }
  return text;
}
