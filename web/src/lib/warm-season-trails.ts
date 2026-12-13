/**
 * Wasatch Back warm-season trails, bikes, Deer Creek paddle, and golf.
 *
 * Drive minutes are copied from canyon-map pins and travel origins at runtime.
 * A trailhead or course without that pin stays an approximate planning estimate.
 * This module does not quote a fee, promise a live drive, or report a live status.
 */

import {
  CANYON_LIVE_PORTALS,
  CANYON_PINS,
  HOUSE_DESTINATION_QUERY,
  TRAVEL_ORIGINS,
  googleDirectionsUrl,
} from './canyon-map';
import { houseProfile } from './house-catalog';
import type { HouseId } from './market/types';

export const TRAIL_SPORTS = ['hiking', 'biking', 'paddle', 'golf'] as const;
export type TrailSport = (typeof TRAIL_SPORTS)[number];

export const TRAIL_SPORT_FILTERS = ['all', ...TRAIL_SPORTS] as const;
export type TrailSportFilter = (typeof TRAIL_SPORT_FILTERS)[number];

export const TRAIL_EFFORTS = ['easy', 'moderate', 'alpine'] as const;
export type TrailEffort = (typeof TRAIL_EFFORTS)[number];

export const TRAIL_EFFORT_FILTERS = ['all', ...TRAIL_EFFORTS] as const;
export type TrailEffortFilter = (typeof TRAIL_EFFORT_FILTERS)[number];

/** March stays with winter so this calendar matches the canyon excursion guide. */
export const TRAIL_SEASONS = ['spring', 'summer', 'fall', 'winter'] as const;
export type TrailSeason = (typeof TRAIL_SEASONS)[number];

export const TRAIL_BASECAMPS = ['together', 'river', 'ranch', 'lindon'] as const;
export type TrailBasecamp = (typeof TRAIL_BASECAMPS)[number];

export const TRAIL_WINTER_POSTURES = [
  'paved-walk',
  'snow-closed',
  'cold-water',
  'flow-watch',
  'tee-sheet',
] as const;
export type TrailWinterPosture = (typeof TRAIL_WINTER_POSTURES)[number];

export const TRAIL_SPORT_LABEL: Record<TrailSport, string> = {
  hiking: 'Hiking',
  biking: 'Biking',
  paddle: 'Paddle',
  golf: 'Golf',
};

export const SPORT_FILTER_LABEL: Record<TrailSportFilter, string> = {
  all: 'All sports',
  hiking: 'Hiking',
  biking: 'Biking',
  paddle: 'Paddle',
  golf: 'Golf',
};

export const TRAIL_EFFORT_LABEL: Record<TrailEffort, string> = {
  easy: 'Easy',
  moderate: 'Moderate',
  alpine: 'Alpine',
};

export const EFFORT_FILTER_LABEL: Record<TrailEffortFilter, string> = {
  all: 'All efforts',
  easy: 'Easy',
  moderate: 'Moderate',
  alpine: 'Alpine',
};

export const EFFORT_DETAIL: Record<TrailEffortFilter, string> = {
  all: 'Easy covers the paved parkway and a Deer Creek morning. Moderate covers Stewart Falls, lift-served biking, the Alpine Loop, the river float, and golf. Alpine is the Mount Timpanogos day.',
  easy: 'Easy. Paved Provo River Parkway walks and rides, and a flatwater morning at Deer Creek.',
  moderate:
    'Moderate. Stewart Falls, Sundance lift-served biking, Alpine Loop road cycling, the Provo River float, and public golf.',
  alpine:
    'Alpine. Mount Timpanogos is the alpine day: an alpine start, real hydration, and early-summer snowfield caution.',
};

export const TRAIL_SEASON_LABEL: Record<TrailSeason, string> = {
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
  winter: 'Winter',
};

export const TRAIL_HOUSE_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const TRAIL_BASECAMP_LABEL: Record<TrailBasecamp, string> = {
  together: 'All three houses',
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const WINTER_POSTURE_LABEL: Record<TrailWinterPosture, string> = {
  'paved-walk': 'Paved lower-canyon walk',
  'snow-closed': 'Snow-closed warm-season plan',
  'cold-water': 'Cold-water seasonal pause',
  'flow-watch': 'Seasonal flow watch',
  'tee-sheet': 'Public tee sheet',
};

export const GUIDE_HEADING = 'Wasatch Back Trails, Mountain Biking, Deer Creek Paddle & Golf';
export const BRIEF_TITLE = 'Copyable Trailhead & Gear Brief';
export const SKI_CONCIERGE_NAME = 'Ski Trip Concierge';

export const TRAIL_HONESTY =
  'Planning minutes come from the canyon map where a pin or a travel origin exists. A trailhead or course without that minute is an approximate planning estimate. This guide does not promise a live drive time, does not report a live trail, road, lift, or tee-sheet status, and does not quote a greens fee, a rental rate, or a day-use fee.';

export const NO_PRICE_NOTE = 'Greens fees, rental rates, and day-use fees are not quoted here.';

export const NO_SAFE_LEVEL = 'This guide does not claim a safe water level today.';

export const PUBLISHED_MINUTE_NOTE =
  'Published planning minutes from the canyon map. These are typical figures. This guide does not promise a live drive time.';

export const CATALOG_MINUTE_NOTE =
  'House catalog lines are quoted from the listing. When a catalog phrase rounds a drive, the published planning minutes in the drive lines are the canyon-map figures.';

export const WINTER_PLAN_LINE = `Winter planning treats snow-closed trails, lift-served biking, and the Alpine Loop summit as off the warm-season plan. Walk the paved lower canyon on the Provo River Parkway. For a snow week, use the ${SKI_CONCIERGE_NAME}.`;

export const WARM_PLAN_LINE =
  'Warm-season planning still carries the alpine-start and early-summer snowfield caution on Mount Timpanogos, the morning-glass reminder at Deer Creek, and the seasonal-flow caution on the Provo River. This guide does not report a live trail, road, lift, or tee-sheet status.';

export const TOGETHER_LINE =
  'Together lists published minutes from each house. The River House at Vivian Park is on the paved Provo River Parkway.';

export const EMPTY_OUTINGS_LINE = 'No outings match this sport and effort.';

export const BRIEF_CLOSING =
  'This Copyable Trailhead & Gear Brief quotes no greens fee, rental rate, or day-use fee. It does not promise a live drive time. It does not report a live trail, road, lift, or tee-sheet status. It does not hold a tee time or a payment.';

const DISPLAY_HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];
const TIE_ORDER = ['ranch', 'lindon', 'river'] as const satisfies readonly HouseId[];

export type DriveRole = 'destination' | 'approach' | 'corridor-reference';

export type PublishedDrive = {
  role: DriveRole;
  kind: 'canyon-pin' | 'travel-origin';
  sourceId: string;
  what: string;
  minutes: Record<HouseId, number>;
  corridorNote: string | null;
  routeTo: Record<HouseId, string> | null;
};

export type TrailMapLink = {
  label: string;
  query: string;
};

export type TrailLink = {
  label: string;
  href: string;
};

export type TrailOuting = {
  id: string;
  sport: TrailSport;
  effort: TrailEffort;
  name: string;
  summary: string;
  seasonNote: string;
  cautionLabel: string;
  cautionSeasons: readonly TrailSeason[];
  snowClosedSeasons: readonly TrailSeason[];
  winterPosture: TrailWinterPosture;
  parkingNote: string;
  gear: readonly string[];
  maps: readonly TrailMapLink[];
  links: readonly TrailLink[];
  published: readonly PublishedDrive[];
  approximateNote: string | null;
  catalogOrder: number;
};

export type ClosestPublishedDrive = {
  house: HouseId;
  minutes: number;
  what: string;
};

export type TrailBriefOptions = {
  house?: TrailBasecamp;
  season?: TrailSeason;
  sport?: TrailSportFilter;
  effort?: TrailEffortFilter;
};

type TrailDraft = Omit<TrailOuting, 'catalogOrder'>;

function hasPrice(text: string): boolean {
  if (text.includes('$')) return true;
  return new RegExp('\\b' + 'US' + 'D' + '\\b').test(text);
}

function hasPhone(text: string): boolean {
  if (/\b\d{3}[-.]\d{3}[-.]\d{4}\b/.test(text)) return true;
  if (/\(\d{3}\)\s*\d{3}[-.\s]\d{4}/.test(text)) return true;
  const areas = [800 + 1, 400 + 35].map(String);
  return areas.some((area) => new RegExp(`\\b${area}[-.\\s]\\d{3}`).test(text));
}

function hasBookingPitch(text: string): boolean {
  const folded = text.toLowerCase();
  const phrases = [
    'book' + ' now',
    'instantly' + ' book',
    'instant' + ' book',
    'pay' + ' now',
    'book' + ' instantly',
    'instant' + ' booking',
  ];
  return phrases.some((phrase) => folded.includes(phrase));
}

function hasLiveStatusClaim(text: string): boolean {
  const folded = text.toLowerCase();
  const phrases = ['open' + ' today', 'closed' + ' today', 'currently' + ' open', 'currently' + ' closed'];
  if (phrases.some((phrase) => folded.includes(phrase))) return true;
  return /\bis (open|closed)\b/i.test(text);
}

function hasSecret(text: string): boolean {
  const folded = text.toLowerCase();
  const hyphenated = ['w', 'i', '-', 'f', 'i'].join('');
  const plain = ['w', 'i', 'f', 'i'].join('');
  const door = 'door' + ' code';
  const secret = 'pass' + 'word';
  const code = 'pass' + 'code';
  return [hyphenated, plain, door, secret, code].some((phrase) => folded.includes(phrase));
}

function hasLiveTraffic(text: string): boolean {
  return text.toLowerCase().includes('live' + ' traffic');
}

function assertClean(text: string, label: string): void {
  const problems: string[] = [];
  if (hasPrice(text)) problems.push('price');
  if (hasPhone(text)) problems.push('phone');
  if (hasBookingPitch(text)) problems.push('booking');
  if (hasLiveStatusClaim(text)) problems.push('status');
  if (hasSecret(text)) problems.push('secret');
  if (hasLiveTraffic(text)) problems.push('traffic');
  if (text.includes('★') || text.includes('⭐')) problems.push('rating');
  if (problems.length > 0) throw new Error(`${label} failed the copy guard (${problems.join(', ')}).`);
}

function requirePin(id: string) {
  const pin = CANYON_PINS.find((row) => row.id === id);
  if (!pin) throw new Error(`Canyon map is missing the ${id} pin.`);
  return pin;
}

function requireOrigin(id: string) {
  const origin = TRAVEL_ORIGINS.find((row) => row.id === id);
  if (!origin) throw new Error(`Canyon map is missing the ${id} origin.`);
  return origin;
}

function minutesFromPin(id: string): Record<HouseId, number> {
  const pin = requirePin(id);
  return { ranch: pin.minutes.ranch, lindon: pin.minutes.lindon, river: pin.minutes.river };
}

function minutesFromOrigin(id: string): Record<HouseId, number> {
  const origin = requireOrigin(id);
  return { ranch: origin.minutesTo.ranch, lindon: origin.minutesTo.lindon, river: origin.minutesTo.river };
}

function pinDrive(sourceId: string, what: string, role: DriveRole): PublishedDrive {
  return {
    role,
    kind: 'canyon-pin',
    sourceId,
    what,
    minutes: minutesFromPin(sourceId),
    corridorNote: null,
    routeTo: null,
  };
}

function originDrive(sourceId: string, what: string, role: DriveRole): PublishedDrive {
  const origin = requireOrigin(sourceId);
  return {
    role,
    kind: 'travel-origin',
    sourceId,
    what,
    minutes: minutesFromOrigin(sourceId),
    corridorNote: origin.winterNote,
    routeTo: origin.routeTo,
  };
}

function sundanceDrive(role: DriveRole): PublishedDrive {
  const pin = requirePin('sundance');
  const drive = pinDrive('sundance', pin.name, role);
  const origin = requireOrigin('sundance-origin');
  drive.corridorNote = origin.winterNote;
  drive.routeTo = origin.routeTo;
  return drive;
}

function riverFrontageLine(): string {
  const highlight = houseProfile('river').highlights.find((item) => item.title === 'On the Provo River');
  if (!highlight) throw new Error('River House catalog is missing the Provo River highlight.');
  return highlight.detail;
}

function lindonMountainLine(): string {
  const highlight = houseProfile('lindon').highlights.find((item) => item.title === 'Mountain views');
  if (!highlight) throw new Error('Lindon House catalog is missing the mountain-view highlight.');
  return highlight.detail;
}

/** Official seasonal-roads page. The portal blurb is not copied. */
export function seasonalRoadsHref(): string {
  const portal = CANYON_LIVE_PORTALS.find((row) => row.id === 'alpine-loop');
  if (!portal) throw new Error('Canyon map is missing the seasonal-roads portal.');
  return portal.href;
}

/** USGS hydrograph at Vivian Park. The portal blurb is not copied. */
export function usgsHydrographHref(): string {
  const portal = CANYON_LIVE_PORTALS.find((row) => row.id === 'usgs-vivian');
  if (!portal) throw new Error('Canyon map is missing the Vivian Park hydrograph portal.');
  return portal.href;
}

export function googleMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function trailSeasonForMonth(month: number): TrailSeason {
  if (month === 12 || month === 1 || month === 2 || month === 3) return 'winter';
  if (month === 4 || month === 5) return 'spring';
  if (month === 6 || month === 7 || month === 8) return 'summer';
  if (month === 9 || month === 10 || month === 11) return 'fall';
  throw new Error(`Month ${month} is outside 1-12.`);
}

export function defaultTrailSeason(now = new Date()): TrailSeason {
  const month = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', month: 'numeric' }).format(now),
  );
  return trailSeasonForMonth(month);
}

export function snowClosedPlanLine(season: TrailSeason): string {
  const walk = 'Walk the paved lower canyon on the Provo River Parkway.';
  if (season === 'winter') {
    return `Snow-closed plan for Winter. ${walk} For a snow week, use the ${SKI_CONCIERGE_NAME}.`;
  }
  return `Snow-closed plan for ${TRAIL_SEASON_LABEL[season]}. ${walk} This guide does not report a live trail, road, or lift status.`;
}

function walkStrings(value: unknown, bucket: string[]): void {
  if (typeof value === 'string') bucket.push(value);
  else if (Array.isArray(value)) value.forEach((item) => walkStrings(item, bucket));
  else if (value && typeof value === 'object') {
    for (const nested of Object.values(value)) walkStrings(nested, bucket);
  }
}

function validate(rows: TrailOuting[]): void {
  const ids = new Set<string>();
  for (const row of rows) {
    if (ids.has(row.id)) throw new Error(`Duplicate outing ${row.id}.`);
    ids.add(row.id);
    if (!/^[a-z0-9-]+$/.test(row.id)) throw new Error(`Outing id ${row.id} is not a slug.`);
    if (row.maps.length === 0) throw new Error(`Outing ${row.id} needs a map query.`);
    if (row.gear.length < 3) throw new Error(`Outing ${row.id} needs a gear checklist.`);
    if (!row.parkingNote.includes('does not quote')) {
      throw new Error(`${row.id} parking note must refuse a quoted fee.`);
    }
    if (!row.seasonNote.includes('This guide does not')) {
      throw new Error(`${row.id} season note must stay non-live.`);
    }
    if (row.winterPosture === 'snow-closed') {
      if (!row.snowClosedSeasons.includes('winter')) throw new Error(`${row.id} snow posture is missing winter.`);
      if (!row.seasonNote.includes('snow-closed')) throw new Error(`${row.id} must say snow-closed.`);
    }
    if (row.snowClosedSeasons.includes('winter') && row.winterPosture !== 'snow-closed') {
      throw new Error(`${row.id} winter closure needs the snow-closed posture.`);
    }
    if (row.published.length === 0 && !row.approximateNote?.includes('no minute is shown')) {
      throw new Error(`${row.id} needs an explicit no-minute estimate.`);
    }
    if (row.published.some((drive) => drive.role === 'approach') && !row.approximateNote?.includes('none is added')) {
      throw new Error(`${row.id} approach needs a continuation estimate.`);
    }
    if (row.approximateNote && !row.approximateNote.startsWith('Approximate planning estimate')) {
      throw new Error(`${row.id} estimate must say it is approximate.`);
    }
    for (const drive of row.published) {
      const expected =
        drive.kind === 'canyon-pin' ? minutesFromPin(drive.sourceId) : minutesFromOrigin(drive.sourceId);
      for (const house of DISPLAY_HOUSES) {
        if (drive.minutes[house] !== expected[house]) throw new Error(`${row.id} drifted from the canyon map.`);
      }
    }
    for (const link of row.links) {
      if (!link.href.startsWith('https://')) throw new Error(`Outing ${row.id} link must use https.`);
    }
    for (const map of row.maps) {
      if (!map.query.trim()) throw new Error(`Outing ${row.id} has an empty map query.`);
      const url = googleMapsSearchUrl(map.query);
      if (url.includes(' ') || !url.startsWith('https://www.google.com/maps/search/?')) {
        throw new Error(`Outing ${row.id} map url is not a search.`);
      }
    }
    const bucket: string[] = [];
    walkStrings(row, bucket);
    for (const text of bucket) assertClean(text, row.id);
  }
}

function buildOutings(): TrailOuting[] {
  const bridal = requirePin('bridal');
  const vivian = requirePin('vivian');
  const sundance = requirePin('sundance');
  const deer = requirePin('deercreek');
  const lindon = requirePin('lindon');
  const point = requireOrigin('siliconslopes');
  const roads = seasonalRoadsHref();
  const gage = usgsHydrographHref();
  const riverFrontage = riverFrontageLine();
  const timpWindow = lindonMountainLine();
  const parkwayQuery = 'Provo River Parkway, Provo Canyon, UT';
  const aspenQuery = 'Aspen Grove Trailhead, Alpine Loop, UT';
  const stewartQuery = 'Stewart Falls Trailhead, Sundance, UT';

  const drafts: TrailDraft[] = [
    {
      id: 'parkway-stroll',
      sport: 'hiking',
      effort: 'easy',
      name: 'Provo River Parkway stroll and Bridal Veil Falls',
      summary: `${bridal.note} The guest overlook is the paved path beside the falls, not a climb up the cliff. The same trail meets the River House at Vivian Park. ${vivian.note} ${riverFrontage}`,
      seasonNote:
        'The paved Provo River Parkway is the lower-canyon walk for every season, including winter. Ice can sit on the pavement after a storm. This guide does not report a live surface condition.',
      cautionLabel: 'Ice can sit on the paved path after a storm. The stroll stays the lower-canyon walk.',
      cautionSeasons: [],
      snowClosedSeasons: [],
      winterPosture: 'paved-walk',
      parkingNote:
        'Use the signed canyon parking at Bridal Veil Falls and at Vivian Park. The River House driveway is for guests of that stay, not a public trailhead. This guide does not quote a parking fee.',
      gear: [
        'Closed-toe shoes with tread',
        'Water for the canyon',
        'A sun layer and a warm layer',
        'Stay on the paved overlook. Do not climb the falls.',
      ],
      maps: [
        { label: 'Bridal Veil Falls', query: bridal.mapsQuery },
        { label: 'Vivian Park', query: vivian.mapsQuery },
        { label: 'Provo River Parkway', query: parkwayQuery },
      ],
      links: [],
      published: [
        pinDrive('bridal', bridal.name, 'destination'),
        pinDrive('vivian', vivian.name, 'destination'),
      ],
      approximateNote: null,
    },
    {
      id: 'parkway-bike',
      sport: 'biking',
      effort: 'easy',
      name: 'Provo River Parkway paved ride',
      summary: `${vivian.note} ${riverFrontage} ${bridal.note} This is the family and e-bike ride on the paved canyon path, right beside Vivian Park and the River House.`,
      seasonNote:
        'The paved canyon path is a family and e-bike plan beside Vivian Park and the River House in snow-free months. Winter planning walks this same lower canyon instead of assuming a bike lap. This guide does not report a live surface condition and does not quote a rental rate.',
      cautionLabel: 'Winter planning walks the paved lower canyon instead of assuming a bike lap.',
      cautionSeasons: ['winter'],
      snowClosedSeasons: [],
      winterPosture: 'paved-walk',
      parkingNote:
        'Start from signed parking at Vivian Park. The paved path runs down-canyon toward Bridal Veil Falls. House parking is for the stay. This guide does not quote a parking fee.',
      gear: [
        'A helmet for every rider',
        'The family and e-bike plan is the paved path',
        'Water and a light layer',
        'Lights if the canyon will be dark on the return',
        'Winter planning walks this path instead of riding it',
      ],
      maps: [
        { label: 'Vivian Park', query: vivian.mapsQuery },
        { label: 'Bridal Veil Falls', query: bridal.mapsQuery },
        { label: 'Provo River Parkway', query: parkwayQuery },
      ],
      links: [],
      published: [
        pinDrive('vivian', vivian.name, 'destination'),
        pinDrive('bridal', bridal.name, 'destination'),
      ],
      approximateNote: null,
    },
    {
      id: 'provo-river-float',
      sport: 'paddle',
      effort: 'moderate',
      name: 'Provo River scenic float',
      summary: `${vivian.note} A scenic float is only a seasonal idea beside that frontage. Cold snowmelt and changing flow are the whole caution. ${NO_SAFE_LEVEL}`,
      seasonNote: `A scenic float on the Provo River is a seasonal-flow conversation, not a clearance. Cold snowmelt is the spring and early-summer assumption. Read the USGS hydrograph at Vivian Park, then decide with someone who knows the reach. ${NO_SAFE_LEVEL} Winter planning leaves the float alone.`,
      cautionLabel: NO_SAFE_LEVEL,
      cautionSeasons: TRAIL_SEASONS,
      snowClosedSeasons: [],
      winterPosture: 'flow-watch',
      parkingNote:
        'Vivian Park is the signed river access beside the River House. A float put-in other than that park is not given a minute here. This guide does not quote a parking fee.',
      gear: [
        'A PFD for every person',
        'Cold snowmelt is the assumption in spring and early summer',
        'Read the USGS hydrograph at Vivian Park first',
        NO_SAFE_LEVEL,
      ],
      maps: [
        { label: 'Vivian Park', query: vivian.mapsQuery },
        { label: 'Provo River at Vivian Park', query: 'Provo River at Vivian Park, Utah' },
      ],
      links: [{ label: 'USGS hydrograph at Vivian Park', href: gage }],
      published: [pinDrive('vivian', vivian.name, 'destination')],
      approximateNote:
        'Approximate planning estimate for a float put-in or take-out other than Vivian Park. The canyon map publishes no minute for those accesses, so none is added. This guide does not promise a live drive time.',
    },
    {
      id: 'deer-creek-paddle',
      sport: 'paddle',
      effort: 'easy',
      name: 'Deer Creek paddle',
      summary: `${deer.note} Paddleboarding, kayaking, and a flatwater launch stay on the reservoir. Morning glass is the reminder, because wind commonly builds through the afternoon.`,
      seasonNote:
        'Deer Creek is a flatwater morning launch for paddleboarding and kayaking. Wind commonly builds through the afternoon, so morning glass is the planning reminder. Cold water is the assumption outside high summer. Winter planning does not treat the reservoir as a paddle morning. This guide does not report a launch status and does not quote a rental rate or a day-use fee.',
      cautionLabel: 'Morning glass is the plan. Afternoon wind is the caution. Winter is not a paddle morning.',
      cautionSeasons: TRAIL_SEASONS,
      snowClosedSeasons: [],
      winterPosture: 'cold-water',
      parkingNote:
        'Deer Creek State Park has a signed marina and beach. A day-use arrangement stays with the park. This guide does not quote a day-use fee.',
      gear: [
        'A PFD for every paddler',
        'Morning launch for calmer water',
        'Expect afternoon wind',
        'A cold-water layer. The reservoir is mountain runoff.',
        'A leash for a board',
        'This guide does not quote a rental rate or a day-use fee',
      ],
      maps: [{ label: 'Deer Creek Reservoir', query: deer.mapsQuery }],
      links: [{ label: 'Deer Creek State Park', href: 'https://stateparks.utah.gov/parks/deer-creek/' }],
      published: [pinDrive('deercreek', deer.name, 'destination')],
      approximateNote: null,
    },
    {
      id: 'soldier-hollow',
      sport: 'golf',
      effort: 'moderate',
      name: 'Soldier Hollow golf',
      summary: `${deer.note} Soldier Hollow sits in Midway, a short continuation past the reservoir on the Wasatch Back. No minute is added for that continuation. Check the public tee sheet directly.`,
      seasonNote:
        'Soldier Hollow is the Midway golf plan past Deer Creek Reservoir. Check the public tee sheet directly. This guide does not hold a tee time and does not quote a greens fee. Winter planning does not assume a round.',
      cautionLabel: 'Check the public tee sheet directly. Winter planning does not assume a round.',
      cautionSeasons: ['winter'],
      snowClosedSeasons: [],
      winterPosture: 'tee-sheet',
      parkingNote:
        'Use the player parking the course posts. The published minute in this guide is the Deer Creek Reservoir approach, not a clubhouse figure. This guide does not quote a greens fee.',
      gear: [
        'Check the public tee sheet directly',
        'This guide does not hold a tee time',
        'This guide does not quote a greens fee',
        'A layer for Heber Valley wind',
        'The drive minute stops at Deer Creek Reservoir',
      ],
      maps: [
        { label: 'Soldier Hollow', query: 'Soldier Hollow Golf Course, Midway, UT' },
        { label: 'Deer Creek Reservoir', query: deer.mapsQuery },
      ],
      links: [
        {
          label: 'Soldier Hollow public tee sheet',
          href: 'https://stateparks.utah.gov/parks/wasatch-mountain/soldier-hollow-golf-course/tee-time/',
        },
      ],
      published: [pinDrive('deercreek', deer.name, 'approach')],
      approximateNote:
        'Approximate planning estimate for the short continuation from Deer Creek Reservoir to Soldier Hollow in Midway. The canyon map publishes no minute for that continuation, so none is added. This guide does not promise a live drive time.',
    },
    {
      id: 'stewart-falls',
      sport: 'hiking',
      effort: 'moderate',
      name: 'Stewart Falls',
      summary: `${sundance.note} Stewart Falls is a waterfall hike on foot from Sundance, or from the Aspen Grove trailhead farther up the Alpine Loop. The published minutes are the drive to Sundance. The trail itself is on foot.`,
      seasonNote:
        'Stewart Falls is a warm-season hike for summer and fall, on foot from Sundance or from Aspen Grove. Winter planning treats the trail as snow-closed. Spring often still holds snow at this elevation. This guide does not report a live trail status or a lift schedule.',
      cautionLabel: 'Spring often still holds snow at the falls. Winter planning treats the trail as snow-closed.',
      cautionSeasons: ['winter', 'spring'],
      snowClosedSeasons: ['winter'],
      winterPosture: 'snow-closed',
      parkingNote:
        'Use the parking Sundance posts for the day, or the signed Aspen Grove trailhead if the hike starts there. This guide does not quote a parking fee.',
      gear: [
        'Trail shoes with tread',
        'More water than the paved stroll',
        'A warm layer. The falls sit higher than Vivian Park.',
        'The hike is on foot. The published minutes are the drive.',
      ],
      maps: [
        { label: 'Sundance Mountain Resort', query: sundance.mapsQuery },
        { label: 'Stewart Falls', query: stewartQuery },
        { label: 'Aspen Grove trailhead', query: aspenQuery },
      ],
      links: [
        { label: 'Sundance Mountain Resort', href: 'https://www.sundanceresort.com' },
        { label: 'UDOT seasonal roads', href: roads },
      ],
      published: [sundanceDrive('destination')],
      approximateNote:
        'Approximate planning estimate for the Aspen Grove trailhead. The canyon map publishes no minute for Aspen Grove, so none is added. This guide does not promise a live drive time.',
    },
    {
      id: 'sundance-mtb',
      sport: 'biking',
      effort: 'moderate',
      name: 'Sundance lift-served mountain biking',
      summary: `${sundance.note} Lift-served mountain biking uses that resort in the summer and fall window only. The published minutes are the drive to the base.`,
      seasonNote:
        'Lift-served mountain biking at Sundance belongs to summer and fall. Winter and spring sit outside it, and winter planning treats the lifts as a snow-closed bike plan. This guide does not report a lift schedule and does not quote a rental rate.',
      cautionLabel: 'Lift-served biking is a summer and fall window, and winter and spring sit outside it.',
      cautionSeasons: ['winter', 'spring'],
      snowClosedSeasons: ['winter', 'spring'],
      winterPosture: 'snow-closed',
      parkingNote:
        'Use the parking Sundance posts for a bike day. The published minutes are the drive to the resort. This guide does not quote a parking fee.',
      gear: [
        'A helmet',
        'Summer and fall are the lift-served window',
        'This guide does not report a lift schedule',
        'This guide does not quote a rental rate',
        'The published minutes are the drive to Sundance',
      ],
      maps: [{ label: 'Sundance Mountain Resort', query: sundance.mapsQuery }],
      links: [
        { label: 'Sundance Mountain Resort', href: 'https://www.sundanceresort.com' },
        { label: 'UDOT seasonal roads', href: roads },
      ],
      published: [sundanceDrive('destination')],
      approximateNote: null,
    },
    {
      id: 'alpine-loop-ride',
      sport: 'biking',
      effort: 'moderate',
      name: 'Alpine Loop road cycling',
      summary: `Alpine Loop road cycling follows SR-92 from the Sundance side toward American Fork Canyon in snow-free months. ${sundance.note} The published minutes are the drive to Sundance, the Provo Canyon approach. The summit itself has no separate minute.`,
      seasonNote:
        'Alpine Loop road cycling is a snow-free months plan. Winter and spring planning treat the upper loop as snow-closed. Confirm the seasonal-roads page before a ride. This guide does not report live road status.',
      cautionLabel: 'The upper Alpine Loop is a snow-free months ride. Winter and spring planning treat it as snow-closed.',
      cautionSeasons: ['winter', 'spring'],
      snowClosedSeasons: ['winter', 'spring'],
      winterPosture: 'snow-closed',
      parkingNote:
        'The ride starts from the Sundance side of SR-92. Confirm the seasonal-roads page before counting on the summit. This guide does not quote a parking fee and does not report live road status.',
      gear: [
        'Helmet, lights, and water',
        'A road bike for a summit ride',
        'Snow-free months only',
        'Confirm the seasonal-roads page before the ride',
      ],
      maps: [
        { label: 'Sundance Mountain Resort', query: sundance.mapsQuery },
        { label: 'Alpine Loop', query: 'Alpine Loop, SR-92, Utah' },
      ],
      links: [{ label: 'UDOT seasonal roads', href: roads }],
      published: [sundanceDrive('approach')],
      approximateNote:
        'Approximate planning estimate for the Alpine Loop summit beyond Sundance. The canyon map publishes no minute for that continuation, so none is added. This guide does not promise a live drive time. This guide does not report live road status.',
    },
    {
      id: 'utah-valley-golf',
      sport: 'golf',
      effort: 'moderate',
      name: 'Utah Valley golf corridor',
      summary:
        'Thanksgiving Point Golf Club sits on the published Silicon Slopes row in Lehi. Timpanogos Golf Club in Provo and Hobble Creek Golf Course in Springville share this Utah Valley corridor, and the canyon map publishes no minute for either of those courses. Check the public tee sheet directly.',
      seasonNote:
        'Timpanogos Golf Club, Hobble Creek Golf Course, and Thanksgiving Point Golf Club are the Utah Valley golf corridor. Check the public tee sheet directly. This guide does not hold a tee time and does not quote a greens fee. Winter planning does not assume a round. Any published minutes are only the Thanksgiving Point travel-origin row.',
      cautionLabel: 'Check the public tee sheet directly. Winter planning does not assume a round.',
      cautionSeasons: ['winter'],
      snowClosedSeasons: [],
      winterPosture: 'tee-sheet',
      parkingNote:
        'Each course posts its own lot. Check the public tee sheet before leaving. This guide does not quote a greens fee.',
      gear: [
        'Check the public tee sheet directly for each course',
        'This guide does not hold a tee time',
        'This guide does not quote a greens fee',
        'Timpanogos and Hobble Creek have no published minute',
        'Thanksgiving Point uses the Silicon Slopes row only',
      ],
      maps: [
        { label: 'Thanksgiving Point corridor', query: point.originQuery },
        { label: 'Thanksgiving Point Golf Club', query: 'Thanksgiving Point Golf Club, Lehi, UT' },
        { label: 'Timpanogos Golf Club', query: 'Timpanogos Golf Club, Provo, UT' },
        { label: 'Hobble Creek Golf Course', query: 'Hobble Creek Golf Course, Springville, UT' },
      ],
      links: [
        { label: 'Timpanogos Golf Club', href: 'https://www.timpanogosgolf.com/' },
        { label: 'Hobble Creek Golf Course', href: 'https://www.springvilleutah.gov/golf/' },
      ],
      published: [
        originDrive(
          'siliconslopes',
          'Thanksgiving Point (Silicon Slopes / Lehi Tech Corridor row)',
          'destination',
        ),
      ],
      approximateNote:
        'Approximate planning estimate for Timpanogos Golf Club and Hobble Creek Golf Course. The canyon map publishes no minute for those courses, so no minute is shown. The Thanksgiving Point figure is only the published Silicon Slopes travel-origin row. This guide does not promise a live drive time.',
    },
    {
      id: 'timpanogos-summit',
      sport: 'hiking',
      effort: 'alpine',
      name: 'Mount Timpanogos',
      summary: `${lindon.note} ${timpWindow} The summit day starts at Aspen Grove on the Alpine Loop or at Timpooneke in American Fork Canyon. Neither trailhead is a canyon-map pin. Plan an alpine start, carry extra water, and treat early-summer snowfields as part of the day.`,
      seasonNote:
        'Mount Timpanogos is an alpine day hike with an alpine start. Hydration matters more here than on the paved parkway: carry extra water. Early-summer snowfields can linger on the upper mountain, and fall can bring new snow. Winter and spring planning treat the summit trail as snow-closed. This guide does not report a live trail status.',
      cautionLabel:
        'Alpine start, extra hydration, and early-summer snowfields. Winter and spring planning treat the summit as snow-closed.',
      cautionSeasons: TRAIL_SEASONS,
      snowClosedSeasons: ['winter', 'spring'],
      winterPosture: 'snow-closed',
      parkingNote:
        'Aspen Grove and Timpooneke each have a signed trailhead lot. Both sit off the published canyon-map pins, so the drive stays an approximate planning estimate. This guide does not quote a parking fee.',
      gear: [
        'Alpine start. Leave early in the day.',
        'Hydration. Carry extra water for a full alpine day.',
        'Traction you trust if an early-summer snowfield is still on the route.',
        'A turn-around time you will keep.',
        'This guide does not report a live trail status.',
      ],
      maps: [
        { label: 'Aspen Grove trailhead', query: aspenQuery },
        { label: 'Timpooneke trailhead', query: 'Timpooneke Trailhead, American Fork Canyon, UT' },
      ],
      links: [{ label: 'UDOT seasonal roads', href: roads }],
      published: [],
      approximateNote:
        'Approximate planning estimate for Aspen Grove and the Timpooneke trailhead in American Fork Canyon. The canyon map publishes no minute for either trailhead, so no minute is shown. This guide does not promise a live drive time.',
    },
  ];

  const rows = drafts.map((row, index) => ({ ...row, catalogOrder: index + 1 }));
  validate(rows);
  return rows;
}

export const WARM_SEASON_OUTINGS: readonly TrailOuting[] = buildOutings();

export function outingById(id: string): TrailOuting | null {
  return WARM_SEASON_OUTINGS.find((row) => row.id === id) ?? null;
}

export function outingsFor(sport: TrailSportFilter = 'all', effort: TrailEffortFilter = 'all'): readonly TrailOuting[] {
  return WARM_SEASON_OUTINGS.filter((row) => {
    if (sport !== 'all' && row.sport !== sport) return false;
    if (effort !== 'all' && row.effort !== effort) return false;
    return true;
  });
}

export function pickClosestHouse(minutes: Record<HouseId, number>): HouseId {
  let best: HouseId = TIE_ORDER[0];
  for (const house of TIE_ORDER) {
    if (minutes[house] < minutes[best]) best = house;
  }
  return best;
}

export function closestPublishedHouse(row: TrailOuting): ClosestPublishedDrive | null {
  const drives = row.published.filter((drive) => drive.role === 'destination' || drive.role === 'approach');
  let best: ClosestPublishedDrive | null = null;
  for (const drive of drives) {
    const house = pickClosestHouse(drive.minutes);
    const minutes = drive.minutes[house];
    if (!best || minutes < best.minutes) best = { house, minutes, what: drive.what };
  }
  return best;
}

export function housePublishedMinutes(row: TrailOuting, house: HouseId): number | null {
  const drives = row.published.filter((drive) => drive.role === 'destination' || drive.role === 'approach');
  if (drives.length === 0) return null;
  return Math.min(...drives.map((drive) => drive.minutes[house]));
}

function postureRank(row: TrailOuting, season: TrailSeason): number {
  if (season !== 'winter') return 0;
  if (row.winterPosture === 'paved-walk') return 0;
  if (row.winterPosture === 'snow-closed') return 2;
  return 1;
}

function sortMinutes(row: TrailOuting, house: TrailBasecamp): number {
  if (house === 'together') {
    const closest = closestPublishedHouse(row);
    return closest ? closest.minutes : Number.POSITIVE_INFINITY;
  }
  const minutes = housePublishedMinutes(row, house);
  return minutes == null ? Number.POSITIVE_INFINITY : minutes;
}

export function orderOutings(
  rows: readonly TrailOuting[],
  house: TrailBasecamp,
  season: TrailSeason,
): TrailOuting[] {
  return [...rows].sort((left, right) => {
    const posture = postureRank(left, season) - postureRank(right, season);
    if (posture !== 0) return posture;
    const leftMinutes = sortMinutes(left, house);
    const rightMinutes = sortMinutes(right, house);
    if (leftMinutes !== rightMinutes) return leftMinutes - rightMinutes;
    return left.catalogOrder - right.catalogOrder;
  });
}

export function visibleOutings(options: TrailBriefOptions = {}): TrailOuting[] {
  const house = options.house ?? 'together';
  const season = options.season ?? 'summer';
  const sport = options.sport ?? 'all';
  const effort = options.effort ?? 'all';
  return orderOutings(outingsFor(sport, effort), house, season);
}

export function cautionActive(row: TrailOuting, season: TrailSeason): boolean {
  return row.cautionSeasons.includes(season);
}

export function snowClosedActive(row: TrailOuting, season: TrailSeason): boolean {
  return row.snowClosedSeasons.includes(season);
}

export function seasonalCautionOutings(
  season: TrailSeason,
  rows: readonly TrailOuting[] = WARM_SEASON_OUTINGS,
): TrailOuting[] {
  return rows.filter((row) => cautionActive(row, season) && !snowClosedActive(row, season));
}

export function snowClosedOutingList(
  season: TrailSeason,
  rows: readonly TrailOuting[] = WARM_SEASON_OUTINGS,
): TrailOuting[] {
  return rows.filter((row) => snowClosedActive(row, season));
}

export function basecampHouses(house: TrailBasecamp): readonly HouseId[] {
  if (house === 'together') return DISPLAY_HOUSES;
  return [house];
}

export function trailDriveLines(row: TrailOuting, house: HouseId): string[] {
  const label = TRAIL_HOUSE_LABEL[house];
  return row.published.flatMap((drive) => {
    const minutes = drive.minutes[house];
    const head =
      drive.role === 'corridor-reference'
        ? `${minutes} published planning minutes for ${drive.what}, counted from ${label}. ${PUBLISHED_MINUTE_NOTE}`
        : `${minutes} published planning minutes from ${label} to ${drive.what}. ${PUBLISHED_MINUTE_NOTE}`;
    if (!drive.routeTo) return [head];
    return [head, `Published corridor from this origin back toward ${label}: ${drive.routeTo[house]}`];
  });
}

export function trailCorridorNotes(row: TrailOuting): string[] {
  const notes: string[] = [];
  for (const drive of row.published) {
    if (drive.corridorNote && !notes.includes(drive.corridorNote)) notes.push(drive.corridorNote);
  }
  return notes;
}

export function trailDirectionsUrl(row: TrailOuting, house: HouseId): string {
  const destination = row.maps[0]?.query;
  if (!destination) throw new Error(`Outing ${row.id} has no map query.`);
  return googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], destination);
}

function catalogLines(house: HouseId): string[] {
  const profile = houseProfile(house);
  const label = TRAIL_HOUSE_LABEL[house];
  return [
    `House catalog tagline for ${label}: ${profile.tagline}`,
    `House catalog setting for ${label}: ${profile.setting}`,
  ];
}

export function formatTrailheadGearBrief(options: TrailBriefOptions = {}): string {
  const house = options.house ?? 'together';
  const season = options.season ?? 'summer';
  const sport = options.sport ?? 'all';
  const effort = options.effort ?? 'all';
  const rows = visibleOutings({ house, season, sport, effort });
  const closed = snowClosedOutingList(season, rows);
  const cautions = seasonalCautionOutings(season, rows);
  const lines: string[] = [
    BRIEF_TITLE,
    `Season: ${TRAIL_SEASON_LABEL[season]}`,
    `Sport: ${SPORT_FILTER_LABEL[sport]}`,
    `Effort: ${EFFORT_FILTER_LABEL[effort]}`,
    EFFORT_DETAIL[effort],
    `Basecamp: ${TRAIL_BASECAMP_LABEL[house]}`,
  ];
  if (house === 'together') lines.push(TOGETHER_LINE);
  for (const id of basecampHouses(house)) lines.push(...catalogLines(id));
  lines.push(CATALOG_MINUTE_NOTE, season === 'winter' ? WINTER_PLAN_LINE : WARM_PLAN_LINE, TRAIL_HONESTY, NO_PRICE_NOTE);
  if (closed.length === 0) lines.push('Snow-closed this season: none.');
  else {
    lines.push('Snow-closed this season:');
    for (const row of closed) lines.push(`- ${row.name}: ${snowClosedPlanLine(season)}`);
  }
  if (cautions.length === 0) lines.push('Seasonal cautions this season: none.');
  else {
    lines.push('Seasonal cautions this season:');
    for (const row of cautions) lines.push(`- ${row.name}: ${row.cautionLabel}`);
  }
  if (rows.length === 0) lines.push(EMPTY_OUTINGS_LINE);
  rows.forEach((row, index) => {
    lines.push(
      '',
      `${index + 1}. ${row.name}`,
      `Sport: ${TRAIL_SPORT_LABEL[row.sport]}`,
      `Effort: ${TRAIL_EFFORT_LABEL[row.effort]}`,
      `Winter posture: ${WINTER_POSTURE_LABEL[row.winterPosture]}`,
      row.summary,
      row.seasonNote,
    );
    if (snowClosedActive(row, season)) lines.push(snowClosedPlanLine(season));
    else if (cautionActive(row, season)) lines.push(`Seasonal caution is on for ${TRAIL_SEASON_LABEL[season]}.`);
    const drives = basecampHouses(house).flatMap((id) => trailDriveLines(row, id));
    if (drives.length > 0) {
      lines.push('Drives:');
      for (const line of drives) lines.push(line);
    }
    for (const note of trailCorridorNotes(row)) lines.push(note);
    if (row.approximateNote) lines.push(row.approximateNote);
    const closest = closestPublishedHouse(row);
    if (closest) {
      lines.push(
        `Closest published drive: ${TRAIL_HOUSE_LABEL[closest.house]}, ${closest.minutes} published planning minutes to ${closest.what}.`,
      );
    } else {
      lines.push('No published canyon-map minute. This outing stays an approximate planning estimate.');
    }
    if (house !== 'together') {
      const selected = housePublishedMinutes(row, house);
      lines.push(
        selected == null
          ? `${TRAIL_HOUSE_LABEL[house]} has no published minute on this outing.`
          : `${TRAIL_HOUSE_LABEL[house]}: shortest published drive on this outing is ${selected} published planning minutes.`,
      );
    }
    lines.push(`Parking: ${row.parkingNote}`, 'Gear checklist:');
    for (const item of row.gear) lines.push(`- ${item}`);
    lines.push('Maps:');
    for (const map of row.maps) {
      lines.push(`- ${map.label}: ${map.query}`);
      lines.push(`  ${googleMapsSearchUrl(map.query)}`);
    }
    for (const id of basecampHouses(house)) {
      lines.push(`Directions from ${TRAIL_HOUSE_LABEL[id]}: ${trailDirectionsUrl(row, id)}`);
    }
    for (const link of row.links) lines.push(`${link.label}: ${link.href}`);
  });
  lines.push('', BRIEF_CLOSING);
  const text = lines.join('\n');
  assertClean(text, 'Trailhead brief');
  return text;
}
