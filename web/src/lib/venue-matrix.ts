/**
 * Utah wedding, ski, sports, and reunion venue matrix.
 *
 * Minutes and miles are read from `CANYON_PINS` and `TRAVEL_ORIGINS`.
 * A place that is not its own row says so. Its figure is built from those
 * tables plus a published house fact, and it is still a typical planning drive.
 * Sleep counts are read from `SLEEPS` and `SLEEPS_TOGETHER`.
 */

import {
  CANYON_PINS,
  googleDirectionsUrl,
  HOUSE_DESTINATION_QUERY,
  TRAVEL_ORIGINS,
  type MapPin,
  type TravelOrigin,
} from './canyon-map';
import { cardAmenities, houseProfile } from './house-catalog';
import { houseGallery } from './house-photos';
import { houseStay, partyFits, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import { HOLD_REASSURANCE } from './luxury-ux-flow';
import type { HouseId } from './market/types';

export const PLANNING_DISCLAIMER = 'Typical planning drive times. Not live traffic.';

const UNSAFE = /door\s*code|wi-?fi|password|\$\s?\d|\b801\b|book now|instantly book|confirm booking|pay now|we will charge/i;

const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

/**
 * Published Lindon House guide: about 10 minutes to UVU.
 * The BYU row is the matching campus figure. The gap between them is applied
 * to the Ranch and the River so those houses stay on the same corridor.
 */
const LINDON_UVU_MINUTES = 10;

/**
 * Planning allowance from the Lindon House up American Fork Canyon to the
 * Timpanogos Cave visitor center. SR-92 is about a mile from that house
 * (`canyon-cams`). Ranch and River then add the published drive to the house.
 * This is not a canyon-table row.
 */
const TIMPANOGOS_CAVE_FROM_LINDON_MINUTES = 24;

/**
 * BYU places Aspen Grove 2.5 miles above Sundance on SR-92.
 * The extra climb is a planning allowance on the resort row, rounded up.
 */
const ASPEN_GROVE_BEYOND_SUNDANCE_MINUTES = 7;
const ASPEN_GROVE_BEYOND_SUNDANCE_MILES = 3;

export type VenueCategory = 'wedding' | 'ski' | 'sports_campus' | 'water_trails' | 'airports';
export type VenueFilter = VenueCategory | 'all';
export type VenueProvenance = 'canyon-pin' | 'travel-origin' | 'composed';
export type VenueCluster = 'canyon' | 'valley' | 'heber' | 'airport';

export type VenueDrive = {
  minutes: number;
  miles: number | null;
  route: string;
  mapsUrl: string;
  timeLabel: string;
};

export type Venue = {
  id: string;
  name: string;
  categories: readonly VenueCategory[];
  cluster: VenueCluster;
  summary: string;
  winterNote: string;
  provenance: VenueProvenance;
  provenanceNote: string;
  mapsQuery: string;
  drives: Record<HouseId, VenueDrive>;
  /** When two houses share the shortest time, this house leads the shuttle. */
  tieBreak?: HouseId;
};

export type HouseVenueRank = {
  house: HouseId;
  houseName: string;
  minutes: number;
  miles: number | null;
  route: string;
  mapsUrl: string;
  timeLabel: string;
  closest: boolean;
  sleeps: number;
  exploreHref: string;
  holdHref: string;
};

export type VenueItineraryLeg = {
  venueId: string;
  name: string;
  minutes: number;
  miles: number | null;
  timeLabel: string;
  cluster: VenueCluster;
  mapsUrl: string;
  closest: boolean;
};

export type VenueItinerary = {
  house: HouseId;
  houseName: string;
  sleeps: number;
  sleepsTogether: number;
  partyFits: boolean | null;
  partyNote: string;
  disclaimer: string;
  legs: VenueItineraryLeg[];
  shuttleSummary: string;
  shareText: string;
};

export type LookbookSeason = 'winter' | 'spring' | 'summer' | 'fall';

export type LookbookStat = { label: string; value: string };

export const LOOKBOOK_SEASONS = ['winter', 'spring', 'summer', 'fall'] as const satisfies readonly LookbookSeason[];

export const VENUE_HOUSES: readonly { id: HouseId; name: string; place: string }[] = [
  { id: 'river', name: HOUSE_NAME.river, place: 'Vivian Park' },
  { id: 'ranch', name: HOUSE_NAME.ranch, place: 'Lindon foothills' },
  { id: 'lindon', name: HOUSE_NAME.lindon, place: 'Harcliff Circle' },
];

export const VENUE_CATEGORIES: readonly { id: VenueFilter; label: string; blurb: string }[] = [
  {
    id: 'all',
    label: 'All venues',
    blurb: 'Every published planning drive, side by side, for a wedding weekend, a ski day, a game, or a reunion.',
  },
  {
    id: 'wedding',
    label: 'Weddings',
    blurb: 'Ceremony drives and portrait stops. Times are typical planning figures.',
  },
  {
    id: 'ski',
    label: 'Ski',
    blurb: 'Sundance and Park City / Deer Valley from each house.',
  },
  {
    id: 'sports_campus',
    label: 'Sports and campus',
    blurb: 'LaVell Edwards Stadium, BYU, and UVU.',
  },
  {
    id: 'water_trails',
    label: 'Water and trails',
    blurb: 'The river, the reservoir, the cave, the trailheads, and the aquatics center.',
  },
  {
    id: 'airports',
    label: 'Airports',
    blurb: 'Salt Lake International and Provo Airport.',
  },
];

const CLUSTER_NAME: Record<VenueCluster, string> = {
  canyon: 'Provo Canyon loop',
  valley: 'Utah Valley loop',
  heber: 'Heber Valley leg',
  airport: 'Airport leg',
};

function safeLine(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || UNSAFE.test(line)) return '';
  return line;
}

function requirePin(id: string): MapPin {
  const pin = CANYON_PINS.find((item) => item.id === id);
  if (!pin) throw new Error(`Missing canyon pin ${id}`);
  return pin;
}

function requireOrigin(id: string): TravelOrigin {
  const origin = TRAVEL_ORIGINS.find((item) => item.id === id);
  if (!origin) throw new Error(`Missing travel origin ${id}`);
  return origin;
}

function assertSameMinutes(pinId: string, originId: string): void {
  const pin = requirePin(pinId);
  const origin = requireOrigin(originId);
  for (const house of HOUSES) {
    if (pin.minutes[house] !== origin.minutesTo[house]) {
      throw new Error(`Planning minutes disagree for ${pinId} and ${originId} (${house}).`);
    }
  }
}

assertSameMinutes('sundance', 'sundance-origin');

export function houseLabel(house: HouseId): string {
  return HOUSE_NAME[house];
}

export function houseExploreHref(house: HouseId): string {
  return `/houses/${house}/`;
}

export function houseHoldHref(house: HouseId): string {
  return `${houseExploreHref(house)}#reserve`;
}

function timeLabel(minutes: number, atDoor: string | undefined): string {
  if (minutes === 0) return atDoor ?? 'At the door';
  return `${minutes} min`;
}

function makeDrive(
  house: HouseId,
  minutes: number,
  miles: number | null,
  route: string,
  mapsQuery: string,
  atDoor?: string,
): VenueDrive {
  return {
    minutes,
    miles,
    route: safeLine(route) || 'Typical planning route on the published roads.',
    mapsUrl: googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], mapsQuery),
    timeLabel: timeLabel(minutes, atDoor),
  };
}

function drivesFor(
  mapsQuery: string,
  spec: (house: HouseId) => { minutes: number; miles: number | null; route: string; atDoor?: string },
): Record<HouseId, VenueDrive> {
  const drives = {} as Record<HouseId, VenueDrive>;
  for (const house of HOUSES) {
    const row = spec(house);
    drives[house] = makeDrive(house, row.minutes, row.miles, row.route, mapsQuery, row.atDoor);
  }
  return drives;
}

function pinSpec(pinId: string, originId?: string, atDoor?: Partial<Record<HouseId, string>>) {
  const pin = requirePin(pinId);
  const origin = originId ? requireOrigin(originId) : undefined;
  return (house: HouseId) => ({
    minutes: pin.minutes[house],
    miles: origin ? origin.milesTo[house] : null,
    route: origin ? origin.routeTo[house] : `${pin.corridor}. ${pin.note}`,
    atDoor: atDoor?.[house],
  });
}

function originSpec(originId: string) {
  const origin = requireOrigin(originId);
  return (house: HouseId) => ({
    minutes: origin.minutesTo[house],
    miles: origin.milesTo[house],
    route: origin.routeTo[house],
  });
}

function aspenSpec(house: HouseId) {
  const pin = requirePin('sundance');
  const origin = requireOrigin('sundance-origin');
  return {
    minutes: pin.minutes[house] + ASPEN_GROVE_BEYOND_SUNDANCE_MINUTES,
    miles: origin.milesTo[house] + ASPEN_GROVE_BEYOND_SUNDANCE_MILES,
    route: `${origin.routeTo[house]} Continue on SR-92 about 2.5 miles above the resort to the Aspen Grove trailhead.`,
  };
}

function uvuSpec(house: HouseId) {
  const byu = requireOrigin('byu');
  const gap = Math.max(0, byu.minutesTo.lindon - LINDON_UVU_MINUTES);
  return {
    minutes: byu.minutesTo[house] - gap,
    miles: null,
    route: `${byu.routeTo[house]} UVU uses the published ${LINDON_UVU_MINUTES}-minute figure from the Lindon House, ${gap} planning minutes closer than the BYU row on this corridor.`,
  };
}

function timpSpec(house: HouseId) {
  const lindonPin = requirePin('lindon');
  const minutes = TIMPANOGOS_CAVE_FROM_LINDON_MINUTES + lindonPin.minutes[house];
  const route =
    house === 'lindon'
      ? 'SR-92, the Timpanogos Highway, is about a mile from this house, then up American Fork Canyon to the visitor center.'
      : house === 'ranch'
        ? 'North to SR-92 and up American Fork Canyon. The figure adds the published drive from the Ranch House to the Lindon House, then the cave climb.'
        : 'Down US-189 into the valley, then north into American Fork Canyon. The figure adds the published drive to the Lindon House, then the cave climb. This is the year-round canyon approach, not the Alpine Loop.';
  return { minutes, miles: null, route };
}

function venue(row: {
  id: string;
  name: string;
  categories: readonly VenueCategory[];
  cluster: VenueCluster;
  summary: string;
  winterNote: string;
  provenance: VenueProvenance;
  provenanceNote: string;
  mapsQuery: string;
  spec: (house: HouseId) => { minutes: number; miles: number | null; route: string; atDoor?: string };
  tieBreak?: HouseId;
}): Venue {
  return {
    id: row.id,
    name: row.name,
    categories: row.categories,
    cluster: row.cluster,
    summary: safeLine(row.summary),
    winterNote: safeLine(row.winterNote),
    provenance: row.provenance,
    provenanceNote: safeLine(row.provenanceNote),
    mapsQuery: row.mapsQuery,
    drives: drivesFor(row.mapsQuery, row.spec),
    ...(row.tieBreak ? { tieBreak: row.tieBreak } : {}),
  };
}

const sundancePin = requirePin('sundance');
const sundanceOrigin = requireOrigin('sundance-origin');
const bridalPin = requirePin('bridal');
const deerPin = requirePin('deercreek');
const vivianPin = requirePin('vivian');
const lindonPin = requirePin('lindon');
const parkOrigin = requireOrigin('parkcity');
const slcOrigin = requireOrigin('slc');
const pvuOrigin = requireOrigin('pvu');
const pointOrigin = requireOrigin('siliconslopes');

function buildCatalog(): Venue[] {
  return [
    venue({
      id: 'sundance',
      name: 'Sundance Mountain Resort',
      categories: ['ski', 'wedding'],
      cluster: 'canyon',
      summary: sundancePin.note,
      winterNote: sundanceOrigin.winterNote,
      provenance: 'canyon-pin',
      provenanceNote: 'Minutes and miles are the published Sundance row on the canyon drive table.',
      mapsQuery: sundancePin.mapsQuery,
      spec: pinSpec('sundance', 'sundance-origin'),
    }),
    venue({
      id: 'lavell-edwards',
      name: 'LaVell Edwards Stadium / BYU',
      categories: ['sports_campus'],
      cluster: 'valley',
      summary: 'Games, museums, and the campus in Provo. The Ranch and Lindon houses share one published planning time.',
      winterNote: 'Game days crowd the streets near LaVell Edwards Stadium. US-189 bypasses downtown Provo. The minutes stay a typical planning figure.',
      provenance: 'travel-origin',
      provenanceNote: 'Minutes, miles, and the route are the published BYU campus and stadium row.',
      mapsQuery: 'LaVell Edwards Stadium, Provo, UT',
      spec: originSpec('byu'),
      tieBreak: 'lindon',
    }),
    venue({
      id: 'bridal-veil',
      name: 'Bridal Veil Falls',
      categories: ['water_trails', 'wedding'],
      cluster: 'canyon',
      summary: bridalPin.note,
      winterNote: 'The falls sit on US-189 in lower Provo Canyon. The highway is plowed; the walk from the lot is short and can be icy.',
      provenance: 'canyon-pin',
      provenanceNote: 'Minutes are the Bridal Veil Falls pin on the canyon drive table. Miles are not on that row.',
      mapsQuery: bridalPin.mapsQuery,
      spec: pinSpec('bridal'),
    }),
    venue({
      id: 'deer-creek',
      name: 'Deer Creek Reservoir',
      categories: ['water_trails'],
      cluster: 'canyon',
      summary: deerPin.note,
      winterNote: 'The reservoir is upstream of Vivian Park on US-189. Winter visits are a scenic drive; boating is a summer plan.',
      provenance: 'canyon-pin',
      provenanceNote: 'Minutes are the Deer Creek pin on the canyon drive table. Miles are not on that row.',
      mapsQuery: deerPin.mapsQuery,
      spec: pinSpec('deercreek'),
    }),
    venue({
      id: 'park-city',
      name: 'Park City / Deer Valley',
      categories: ['ski'],
      cluster: 'heber',
      summary: 'Main Street and Deer Valley, reached through Heber Valley and along Deer Creek. No mountain pass on this route.',
      winterNote: parkOrigin.winterNote,
      provenance: 'travel-origin',
      provenanceNote: 'Minutes, miles, and the route are the published Park City row.',
      mapsQuery: parkOrigin.originQuery,
      spec: originSpec('parkcity'),
    }),
    venue({
      id: 'slc-airport',
      name: 'Salt Lake International Airport',
      categories: ['airports'],
      cluster: 'airport',
      summary: 'The main arrival airport for a destination wedding, a reunion, or a ski week.',
      winterNote: slcOrigin.winterNote,
      provenance: 'travel-origin',
      provenanceNote: 'Minutes, miles, and the route are the published Salt Lake airport row.',
      mapsQuery: slcOrigin.originQuery,
      spec: originSpec('slc'),
    }),
    venue({
      id: 'pvu-airport',
      name: 'Provo Airport',
      categories: ['airports'],
      cluster: 'airport',
      summary: 'The closer valley airport when a guest can fly here and skip the Point of the Mountain freeway.',
      winterNote: pvuOrigin.winterNote,
      provenance: 'travel-origin',
      provenanceNote: 'Minutes, miles, and the route are the published Provo Airport row.',
      mapsQuery: pvuOrigin.originQuery,
      spec: originSpec('pvu'),
    }),
    venue({
      id: 'timpanogos-cave',
      name: 'Timpanogos Cave',
      categories: ['water_trails'],
      cluster: 'valley',
      summary: 'Guided cave tours in American Fork Canyon during the summer season. Tours are reserved ahead because they sell out.',
      winterNote: 'Use American Fork Canyon. The Alpine Loop from Sundance is longer, and the summit toward American Fork Canyon closes in winter.',
      provenance: 'composed',
      provenanceNote: `Composed planning figure. The Lindon House allows ${TIMPANOGOS_CAVE_FROM_LINDON_MINUTES} minutes for the climb past SR-92. The Ranch and the River add the published drive to that house. This is not a canyon-table row.`,
      mapsQuery: 'Timpanogos Cave National Monument, American Fork Canyon, UT',
      spec: timpSpec,
    }),
    venue({
      id: 'aspen-grove',
      name: 'Aspen Grove',
      categories: ['water_trails'],
      cluster: 'canyon',
      summary: 'The Timpanogos trailhead on SR-92, about 2.5 miles above Sundance. The summit is a hike, not a driveway.',
      winterNote: 'SR-92 above US-189 is steep in storms. The published canyon note keeps the road open to Sundance year-round and closes the upper Alpine Loop summit toward American Fork Canyon in winter. Check UDOT before a winter hike.',
      provenance: 'composed',
      provenanceNote: `Sundance canyon-table minutes, plus ${ASPEN_GROVE_BEYOND_SUNDANCE_MINUTES} planning minutes for the climb above the resort. Miles add ${ASPEN_GROVE_BEYOND_SUNDANCE_MILES} to the published Sundance miles.`,
      mapsQuery: 'Aspen Grove Trailhead, Utah',
      spec: aspenSpec,
    }),
    venue({
      id: 'uvu',
      name: 'Utah Valley University',
      categories: ['sports_campus'],
      cluster: 'valley',
      summary: 'UVU in Orem. The Lindon House guide is the published campus figure, and the other houses keep that same gap from the BYU row.',
      winterNote: 'Valley streets. Game days crowd the campus roads. The minutes stay a typical planning figure.',
      provenance: 'composed',
      provenanceNote: `The Lindon House guide publishes about ${LINDON_UVU_MINUTES} minutes to UVU. Ranch and River keep the gap between that figure and the BYU planning row.`,
      mapsQuery: 'Utah Valley University, Orem, UT',
      spec: uvuSpec,
      tieBreak: 'lindon',
    }),
    venue({
      id: 'thanksgiving-point',
      name: 'Thanksgiving Point',
      categories: ['wedding'],
      cluster: 'valley',
      summary: 'Ashton Gardens, the museums, and the farm in Lehi. A wedding garden and a reunion day trip from the valley houses.',
      winterNote: pointOrigin.winterNote,
      provenance: 'travel-origin',
      provenanceNote: 'Minutes, miles, and the route are the published Silicon Slopes row, whose origin is Thanksgiving Point.',
      mapsQuery: pointOrigin.originQuery,
      spec: originSpec('siliconslopes'),
    }),
    venue({
      id: 'provo-canyon-trailheads',
      name: 'Provo Canyon Trailheads',
      categories: ['water_trails'],
      cluster: 'canyon',
      summary: vivianPin.note,
      winterNote: 'US-189 up Provo Canyon is a divided highway kept plowed by UDOT. The paved parkway can ice even when the road is clear.',
      provenance: 'canyon-pin',
      provenanceNote: 'Minutes are the Vivian Park pin. The paved Provo River Parkway meets the canyon there. Miles are not on that row.',
      mapsQuery: vivianPin.mapsQuery,
      spec: pinSpec('vivian', undefined, { river: 'At the trailhead' }),
    }),
    venue({
      id: 'lindon-aquatics',
      name: 'Lindon Aquatics Center',
      categories: ['water_trails'],
      cluster: 'valley',
      summary: `${lindonPin.note} Lazy river, slides, and a FlowRider. From the Lindon House it is a walk across the street.`,
      winterNote: 'The center is a valley address across from the Lindon House. A canyon storm does not change that walk.',
      provenance: 'canyon-pin',
      provenanceNote: 'Minutes are the Lindon pin. The center is across the street from that house, a short hop from the Ranch, and a canyon drive from the River.',
      mapsQuery: 'Lindon Aquatics Center, Lindon, UT',
      spec: pinSpec('lindon', undefined, { lindon: 'Across the street' }),
    }),
  ];
}

export const VENUE_CATALOG: readonly Venue[] = buildCatalog();

export function venueById(id: string): Venue | null {
  return VENUE_CATALOG.find((item) => item.id === id) ?? null;
}

export function venuesForCategory(category: VenueFilter): Venue[] {
  if (category === 'all') return [...VENUE_CATALOG];
  return VENUE_CATALOG.filter((item) => item.categories.includes(category));
}

export function rankHousesForVenue(venueId: string): HouseVenueRank[] {
  const row = venueById(venueId);
  if (!row) return [];
  const ranked = HOUSES.map((house) => {
    const drive = row.drives[house];
    return {
      house,
      houseName: HOUSE_NAME[house],
      minutes: drive.minutes,
      miles: drive.miles,
      route: drive.route,
      mapsUrl: drive.mapsUrl,
      timeLabel: drive.timeLabel,
      closest: false,
      sleeps: SLEEPS[house],
      exploreHref: houseExploreHref(house),
      holdHref: houseHoldHref(house),
    };
  }).sort((a, b) => {
    if (a.minutes !== b.minutes) return a.minutes - b.minutes;
    if (row.tieBreak === a.house) return -1;
    if (row.tieBreak === b.house) return 1;
    return HOUSES.indexOf(a.house) - HOUSES.indexOf(b.house);
  });
  const best = ranked[0]?.minutes;
  return ranked.map((item) => ({ ...item, closest: item.minutes === best }));
}

export function bestHouseForVenue(venueId: string): HouseId | null {
  return rankHousesForVenue(venueId)[0]?.house ?? null;
}

export function bestBaseHouse(venueIds: readonly string[]): HouseId {
  let best: HouseId = 'river';
  let bestSum = Number.POSITIVE_INFINITY;
  for (const house of HOUSES) {
    let sum = 0;
    let count = 0;
    for (const id of venueIds) {
      const row = venueById(id);
      if (!row) continue;
      sum += row.drives[house].minutes;
      count += 1;
    }
    if (count === 0) continue;
    if (sum < bestSum) {
      bestSum = sum;
      best = house;
    }
  }
  return best;
}

function capacityCopy(house: HouseId, guests: number | undefined): { partyFits: boolean | null; partyNote: string } {
  const sleeps = SLEEPS[house];
  const base = `${HOUSE_NAME[house]} sleeps ${sleeps}.`;
  const together =
    house === 'lindon' ? '' : ` The River House and the Ranch House together sleep ${SLEEPS_TOGETHER}.`;
  if (guests === undefined) return { partyFits: null, partyNote: `${base}${together}`.trim() };
  if (!Number.isInteger(guests) || guests < 1) {
    return { partyFits: false, partyNote: 'Add the number of overnight guests.' };
  }
  const fit = partyFits(house, guests);
  if (fit.ok) return { partyFits: true, partyNote: `${base} This party fits.${together}`.trim() };
  const compound =
    guests <= SLEEPS_TOGETHER
      ? ` The River House and the Ranch House together sleep ${SLEEPS_TOGETHER}.`
      : ` The River House and the Ranch House together sleep ${SLEEPS_TOGETHER}, which is still short of this party.`;
  return { partyFits: false, partyNote: `${fit.reason ?? base}${compound}`.trim() };
}

export function buildShareableItinerary(input: {
  house?: HouseId;
  venueIds?: readonly string[];
  guests?: number;
} = {}): VenueItinerary {
  const ids = input.venueIds && input.venueIds.length > 0 ? input.venueIds : VENUE_CATALOG.map((item) => item.id);
  const venues = ids.map((id) => venueById(id)).filter((item): item is Venue => item !== null);
  const house = input.house && HOUSES.includes(input.house) ? input.house : bestBaseHouse(venues.map((item) => item.id));
  const legs: VenueItineraryLeg[] = venues
    .map((item) => {
      const drive = item.drives[house];
      const closest = rankHousesForVenue(item.id).some((rank) => rank.house === house && rank.closest);
      return {
        venueId: item.id,
        name: item.name,
        minutes: drive.minutes,
        miles: drive.miles,
        timeLabel: drive.timeLabel,
        cluster: item.cluster,
        mapsUrl: drive.mapsUrl,
        closest,
      };
    })
    .sort((a, b) => a.minutes - b.minutes || a.name.localeCompare(b.name));

  const groups: { cluster: VenueCluster; legs: VenueItineraryLeg[] }[] = [];
  for (const leg of legs) {
    const group = groups.find((item) => item.cluster === leg.cluster);
    if (group) group.legs.push(leg);
    else groups.push({ cluster: leg.cluster, legs: [leg] });
  }
  const clusterSentence = groups
    .map((group) => {
      const stops = group.legs.map((leg) => `${leg.name} (${leg.timeLabel})`).join(', ');
      return `${CLUSTER_NAME[group.cluster]}: ${stops}`;
    })
    .join('. ');
  const shuttleSummary = `Shuttle plan from ${HOUSE_NAME[house]}: run each area as its own loop, nearest stop first. ${clusterSentence}. ${PLANNING_DISCLAIMER}`;
  const capacity = capacityCopy(house, input.guests);
  const lines = [
    `${HOUSE_NAME[house]} · Utah venue shuttle plan`,
    PLANNING_DISCLAIMER,
    capacity.partyNote,
    '',
    'Nearest first:',
    ...legs.map((leg) => {
      const miles = leg.miles === null ? '' : ` · ${leg.miles} mi`;
      const mark = leg.closest ? ' — closest house' : '';
      return `- ${leg.name} — ${leg.timeLabel}${miles}${mark}`;
    }),
    '',
    shuttleSummary,
    HOLD_REASSURANCE,
  ];
  return {
    house,
    houseName: HOUSE_NAME[house],
    sleeps: SLEEPS[house],
    sleepsTogether: SLEEPS_TOGETHER,
    partyFits: capacity.partyFits,
    partyNote: capacity.partyNote,
    disclaimer: PLANNING_DISCLAIMER,
    legs,
    shuttleSummary,
    shareText: lines.join('\n'),
  };
}

const DRAWING = /rendering|floor plan|site plan/i;
const GENERIC_CAPTION = /^listing photo$/i;

export function lookbookHero(house: HouseId): { src: string; caption: string; drawing: boolean } {
  const gallery = houseGallery(house);
  const specific = gallery.find((photo) => photo.src && !DRAWING.test(photo.caption) && !GENERIC_CAPTION.test(photo.caption.trim()));
  const plain = gallery.find((photo) => photo.src && !DRAWING.test(photo.caption));
  const photo = specific ?? plain ?? gallery[0];
  if (!photo?.src) return { src: '', caption: '', drawing: false };
  return { src: photo.src, caption: safeLine(photo.caption), drawing: DRAWING.test(photo.caption) };
}

export const RIVER_RENDERING_NOTE =
  'Some River House pictures are architectural renderings and floor plans. Those frames stay labeled as drawings.';

export function lookbookRenderingNote(house: HouseId): string {
  return house === 'river' ? RIVER_RENDERING_NOTE : '';
}

export function lookbookIntro(house: HouseId): { name: string; tagline: string; scale: string } {
  const profile = houseProfile(house);
  return {
    name: HOUSE_NAME[house],
    tagline: safeLine(profile.tagline),
    scale: safeLine(profile.scale),
  };
}

export function lookbookStats(house: HouseId): LookbookStat[] {
  const stay = houseStay(house);
  const intro = lookbookIntro(house);
  const stats: LookbookStat[] = [
    { label: 'Overnight', value: `Sleeps ${SLEEPS[house]}` },
    { label: 'Layout', value: stay.bedrooms ?? intro.scale },
    { label: 'Check-in', value: stay.checkIn },
    { label: 'Check-out', value: stay.checkOut },
    { label: 'Scale', value: intro.scale },
  ];
  if (house === 'river' || house === 'ranch') {
    stats.push({ label: 'River and Ranch together', value: `${SLEEPS_TOGETHER} overnight` });
  }
  return stats.map((stat) => ({ label: stat.label, value: safeLine(stat.value) })).filter((stat) => stat.value);
}

export function lookbookChips(house: HouseId): string[] {
  return cardAmenities(house).map((item) => safeLine(item)).filter((item) => item.length > 0);
}

function drivePhrase(id: string, house: HouseId): string {
  const row = venueById(id);
  if (!row) return 'a typical planning drive';
  const drive = row.drives[house];
  if (drive.minutes === 0) return drive.timeLabel.toLowerCase();
  return `a ${drive.minutes}-minute typical planning drive`;
}

export function lookbookSeasonForMonth(month: number): LookbookSeason {
  if (month === 12 || (month >= 1 && month <= 3)) return 'winter';
  if (month >= 4 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  return 'fall';
}

const SEASON_COPY: Record<HouseId, Record<LookbookSeason, () => { title: string; body: string }>> = {
  river: {
    winter: () => ({
      title: 'Winter powder above Vivian Park',
      body: `Sundance Mountain Resort is ${drivePhrase('sundance', 'river')} up SR-92. The hot tub and barrel sauna are at the house. Take AWD or 4WD when the canyon road ices.`,
    }),
    spring: () => ({
      title: 'Spring runoff on the Provo',
      body: `Bridal Veil Falls is ${drivePhrase('bridal-veil', 'river')} down the canyon, a 607-foot double cataract on the paved parkway. The river runs cold and fast. Stay on the bank.`,
    }),
    summer: () => ({
      title: 'Summer on the river',
      body: `Deer Creek Reservoir is ${drivePhrase('deer-creek', 'river')} upstream for boats and paddleboards. The house is on the water at Vivian Park, with a hot tub and barrel sauna for the evening.`,
    }),
    fall: () => ({
      title: 'Fall color above the river',
      body: `Aspen Grove is ${drivePhrase('aspen-grove', 'river')} past Sundance on SR-92. The upper Alpine Loop toward American Fork Canyon is seasonal. Check UDOT before the summit.`,
    }),
  },
  ranch: {
    winter: () => ({
      title: 'Winter under the pergola',
      body: `The hot tub under the pergola stays the evening plan. Sundance is ${drivePhrase('sundance', 'ranch')}. SR-92 is steep in storms, so use AWD, 4WD, or winter tires.`,
    }),
    spring: () => ({
      title: 'Spring between campus and the canyon',
      body: `LaVell Edwards Stadium is ${drivePhrase('lavell-edwards', 'ranch')}. Bridal Veil Falls is ${drivePhrase('bridal-veil', 'ranch')} up Provo Canyon when the water is high.`,
    }),
    summer: () => ({
      title: 'Summer yard, then the canyon',
      body: `The fire pit and the fenced yard hold the evening. Deer Creek is ${drivePhrase('deer-creek', 'ranch')}. The Lindon Aquatics Center is ${drivePhrase('lindon-aquatics', 'ranch')}.`,
    }),
    fall: () => ({
      title: 'Fall light on the foothills',
      body: `Thanksgiving Point is ${drivePhrase('thanksgiving-point', 'ranch')} north. A color drive toward Sundance is ${drivePhrase('sundance', 'ranch')}. The upper Alpine Loop is seasonal.`,
    }),
  },
  lindon: {
    winter: () => ({
      title: 'Winter across from the pool',
      body: `Mount Timpanogos fills the kitchen window. Sundance is ${drivePhrase('sundance', 'lindon')}. The Lindon Aquatics Center is ${drivePhrase('lindon-aquatics', 'lindon')}.`,
    }),
    spring: () => ({
      title: 'Spring campus days',
      body: `UVU is ${drivePhrase('uvu', 'lindon')}. LaVell Edwards Stadium and BYU are ${drivePhrase('lavell-edwards', 'lindon')}. Both figures follow the published campus guide.`,
    }),
    summer: () => ({
      title: 'Summer at the aquatics center',
      body: `The lazy river, slides, and FlowRider are ${drivePhrase('lindon-aquatics', 'lindon')}. Deer Creek is ${drivePhrase('deer-creek', 'lindon')} when the day calls for a reservoir.`,
    }),
    fall: () => ({
      title: 'Fall light on the valley',
      body: `The aquatics center is ${drivePhrase('lindon-aquatics', 'lindon')} after the leaves turn. A color drive toward Sundance is ${drivePhrase('sundance', 'lindon')}. Check UDOT before the upper Alpine Loop.`,
    }),
  },
};

export function lookbookSeasonLine(house: HouseId, season: LookbookSeason): { title: string; body: string } {
  const line = SEASON_COPY[house][season]();
  return { title: safeLine(line.title), body: safeLine(line.body) };
}

/** Every guest-facing sentence this module can emit, for the copy guard. */
export function venueMatrixPublicCopy(): string {
  const chunks: string[] = [PLANNING_DISCLAIMER, RIVER_RENDERING_NOTE, HOLD_REASSURANCE];
  for (const category of VENUE_CATEGORIES) chunks.push(category.label, category.blurb);
  for (const row of VENUE_CATALOG) {
    chunks.push(row.name, row.summary, row.winterNote, row.provenanceNote, row.mapsQuery);
    for (const house of HOUSES) {
      const drive = row.drives[house];
      chunks.push(drive.route, drive.timeLabel, drive.mapsUrl);
    }
  }
  for (const house of HOUSES) {
    const intro = lookbookIntro(house);
    chunks.push(intro.name, intro.tagline, intro.scale, lookbookRenderingNote(house), lookbookHero(house).caption);
    for (const stat of lookbookStats(house)) chunks.push(stat.label, stat.value);
    for (const chip of lookbookChips(house)) chunks.push(chip);
    for (const season of LOOKBOOK_SEASONS) {
      const line = lookbookSeasonLine(house, season);
      chunks.push(line.title, line.body);
    }
    const trip = buildShareableItinerary({ house, guests: SLEEPS[house] });
    chunks.push(trip.shareText, trip.shuttleSummary, trip.partyNote);
  }
  const overflow = buildShareableItinerary({ house: 'lindon', guests: SLEEPS.lindon + 1, venueIds: ['lindon-aquatics'] });
  chunks.push(overflow.shareText);
  return chunks.join('\n');
}
