/**
 * Multi-day Utah mountain itinerary.
 *
 * Drive minutes are read from `canyon-map.ts` pins and travel origins and from
 * `canyon-dining.ts` spots at call time. This module does not invent a drive time.
 * The River House keeps the barrel sauna, three EV chargers, and the Provo River
 * at Vivian Park. The Ranch House keeps the private hot tub on the Lindon foothills.
 * The Lindon House keeps the fenced yard and central Utah Valley access.
 * Pure planning only. The caller passes Storage. No DOM.
 */

import { DINING_SPOTS, googleMapsSearchUrl } from './canyon-dining';
import { CANYON_LIVE_PORTALS, CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { SUNDAY_HOURS_REMINDER } from './canyon-provisions';
import type { HouseId } from './market/types';

export const ITINERARY_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type ItineraryHouse = (typeof ITINERARY_HOUSES)[number];

export const ITINERARY_SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;
export type ItinerarySeason = (typeof ITINERARY_SEASONS)[number];

export const ITINERARY_VIBES = [
  'ski_powder',
  'family_reunion',
  'fly_fishing',
  'wellness_hearth',
  'wedding_celebration',
] as const;
export type ItineraryVibe = (typeof ITINERARY_VIBES)[number];

export const ITINERARY_DAY_COUNTS = [2, 3, 4, 5, 6, 7] as const;
export type ItineraryDayCount = (typeof ITINERARY_DAY_COUNTS)[number];

export const SLOT_KINDS = ['morning', 'afternoon', 'evening'] as const;
export type SlotKind = (typeof SLOT_KINDS)[number];

export const PACING_TAGS = ['Easy', 'Active', 'Signature'] as const;
export type PacingTag = (typeof PACING_TAGS)[number];

export const TRIP_ITINERARY_STORAGE_PREFIX = 'uml-trip-itinerary:';

export const SCHEDULE_BRAND = 'Utah Mountain Luxury';
export const SCHEDULE_TITLE = 'Group schedule';

export const ITINERARY_HONESTY =
  'Planning drives come from the canyon map and the dining guide. They are not live traffic. This schedule does not hold a table, place an order, or take a payment.';

export const SCHEDULE_CLOSING = 'Paste this into the family chat. Planning drives are not live traffic.';

export const SKI_OFF_SEASON_NOTE = 'Ski days are a winter plan. This season does not schedule a ski day.';

export const AT_THE_HOUSE = 'At the house';

const NAMED_HOUSE: Record<HouseId, string> = {
  river: 'At the River House',
  ranch: 'At the Ranch House',
  lindon: 'At the Lindon House',
};

const HOUSE_ORDER = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];
const ALL_SEASONS: readonly ItinerarySeason[] = ITINERARY_SEASONS;
const ALL_VIBES: readonly ItineraryVibe[] = ITINERARY_VIBES;
const WINTER: readonly ItinerarySeason[] = ['winter'];
const SUMMER: readonly ItinerarySeason[] = ['summer'];
const FALL: readonly ItinerarySeason[] = ['fall'];
const WARM_MONTHS: readonly ItinerarySeason[] = ['spring', 'summer'];
const LOOP_SEASONS: readonly ItinerarySeason[] = ['summer', 'fall'];

export const HOUSE_LABEL: Record<ItineraryHouse, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  together: 'All three houses',
};

export const SEASON_LABEL: Record<ItinerarySeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
};

export const VIBE_LABEL: Record<ItineraryVibe, string> = {
  ski_powder: 'Ski powder',
  family_reunion: 'Family reunion',
  fly_fishing: 'Fly fishing',
  wellness_hearth: 'Wellness hearth',
  wedding_celebration: 'Wedding celebration',
};

export const SLOT_LABEL: Record<SlotKind, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
};

export const HOUSE_LINES: Record<ItineraryHouse, string> = {
  river: 'The River House is on the Provo River at Vivian Park, with a barrel sauna and three EV chargers.',
  ranch:
    'The Ranch House is a half-acre foothill estate in Lindon, with a private hot tub under the pergola and foothill seclusion minutes from the Provo Canyon mouth.',
  lindon:
    'The Lindon House has a fenced yard and central Utah Valley access, across the street from the Lindon Aquatics Center.',
  together:
    'The River House is on the Provo River at Vivian Park, with a barrel sauna and three EV chargers. The Ranch House is a half-acre foothill estate in Lindon, with a private hot tub under the pergola and foothill seclusion minutes from the Provo Canyon mouth. The Lindon House has a fenced yard and central Utah Valley access, across the street from the Lindon Aquatics Center.',
};

export const FLY_SEASON_NOTE: Record<ItinerarySeason, string> = {
  winter:
    'Provo River blue-ribbon fly fishing is a year-round plan. Winter is a bank day unless a live gauge is prime. A Utah fishing license is required.',
  spring:
    'Provo River blue-ribbon fly fishing is a year-round plan. Spring runoff is the conservative plan, so the wade waits on a live gauge. A Utah fishing license is required.',
  summer:
    'Provo River blue-ribbon fly fishing is a year-round plan. Summer is a careful wade when a live gauge is prime. A Utah fishing license is required.',
  fall: 'Provo River blue-ribbon fly fishing is a year-round plan. Fall stays on the Vivian Park stretch. A Utah fishing license is required, and a live gauge still decides the day.',
};

const alpinePortal = CANYON_LIVE_PORTALS.find((portal) => portal.id === 'alpine-loop');
if (!alpinePortal) throw new Error('Canyon map is missing the Alpine Loop seasonal page.');

export type MinuteSource =
  | { kind: 'at-house' }
  | { kind: 'pin'; pinId: string }
  | { kind: 'dining'; spotId: string }
  | { kind: 'origin'; originId: string };

export type ActivityBlock = {
  id: string;
  title: string;
  detail: string;
  slot: SlotKind;
  seasons: readonly ItinerarySeason[];
  vibes: readonly ItineraryVibe[];
  primaryVibe: ItineraryVibe | null;
  rank: number;
  pacing: PacingTag;
  amenityHouses: readonly HouseId[];
  minuteSource: MinuteSource;
  mapsQuery: string | null;
  sundayErrand: boolean;
  seasonalNotes: Partial<Record<ItinerarySeason, string>>;
  sourceNote: string | null;
};

export type ItineraryQuery = {
  house?: ItineraryHouse;
  season?: ItinerarySeason;
  vibe?: ItineraryVibe;
  days?: ItineraryDayCount;
};

export type DriveBadge = {
  label: string;
  minutes: number | null;
  byHouse: Readonly<Record<HouseId, number>> | null;
  source: string;
};

export type ScheduledSlot = {
  block: ActivityBlock;
  detail: string;
  badge: DriveBadge;
  mapsUrl: string | null;
  locked: boolean;
  starred: boolean;
  sundayReminder: string | null;
};

export type ItineraryDay = {
  day: number;
  note: string;
  slots: Record<SlotKind, ScheduledSlot>;
};

export type ItineraryDraft = {
  house: ItineraryHouse;
  season: ItinerarySeason;
  vibe: ItineraryVibe;
  days: ItineraryDayCount;
  houseLabel: string;
  seasonLabel: string;
  vibeLabel: string;
  houseLine: string;
  vibeNote: string | null;
  honesty: typeof ITINERARY_HONESTY;
  daysPlan: readonly ItineraryDay[];
  sundayReminder: string | null;
  text: string;
};

export type PersistedItinerary = {
  v: 1;
  house: ItineraryHouse;
  season: ItinerarySeason;
  vibe: ItineraryVibe;
  days: ItineraryDayCount;
  picks: Array<{ day: number; slot: SlotKind; blockId: string; locked: boolean; starred: boolean }>;
  notes: Array<{ day: number; note: string }>;
};

type ResolvedQuery = {
  house: ItineraryHouse;
  season: ItinerarySeason;
  vibe: ItineraryVibe;
  days: ItineraryDayCount;
};

type SlotPick = { blockId: string; locked: boolean; starred: boolean };
type DayPick = { note: string; slots: Record<SlotKind, SlotPick> };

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

function requireOrigin(id: string) {
  const origin = TRAVEL_ORIGINS.find((row) => row.id === id);
  if (!origin) throw new Error(`Canyon map is missing the ${id} origin.`);
  return origin;
}

function baseBlock(input: {
  id: string;
  title: string;
  detail: string;
  slot: SlotKind;
  seasons: readonly ItinerarySeason[];
  primaryVibe: ItineraryVibe | null;
  rank: number;
  pacing: PacingTag;
  amenityHouses: readonly HouseId[];
  minuteSource: MinuteSource;
  mapsQuery: string | null;
  sundayErrand?: boolean;
  seasonalNotes?: Partial<Record<ItinerarySeason, string>>;
  sourceNote?: string | null;
}): ActivityBlock {
  return {
    id: input.id,
    title: input.title,
    detail: input.detail.trim(),
    slot: input.slot,
    seasons: input.seasons,
    vibes: ALL_VIBES,
    primaryVibe: input.primaryVibe,
    rank: input.rank,
    pacing: input.pacing,
    amenityHouses: input.amenityHouses,
    minuteSource: input.minuteSource,
    mapsQuery: input.mapsQuery,
    sundayErrand: input.sundayErrand ?? false,
    seasonalNotes: input.seasonalNotes ?? {},
    sourceNote: input.sourceNote ?? null,
  };
}

function pinActivity(input: {
  id: string;
  title: string;
  detail: string;
  slot: SlotKind;
  seasons: readonly ItinerarySeason[];
  primaryVibe: ItineraryVibe | null;
  rank: number;
  pacing: PacingTag;
  pinId: string;
  mapsQuery?: string;
  sourceNote?: string;
  seasonalNotes?: Partial<Record<ItinerarySeason, string>>;
  includePinNote?: boolean;
  sundayErrand?: boolean;
}): ActivityBlock {
  const pin = requirePin(input.pinId);
  const detail = input.includePinNote === false ? input.detail : `${input.detail} ${pin.note}`;
  return baseBlock({
    ...input,
    detail,
    amenityHouses: [],
    minuteSource: { kind: 'pin', pinId: input.pinId },
    mapsQuery: input.mapsQuery ?? pin.mapsQuery,
  });
}

function originActivity(input: {
  id: string;
  title: string;
  detail: string;
  slot: SlotKind;
  seasons: readonly ItinerarySeason[];
  primaryVibe: ItineraryVibe | null;
  rank: number;
  pacing: PacingTag;
  originId: string;
}): ActivityBlock {
  const origin = requireOrigin(input.originId);
  return baseBlock({
    ...input,
    detail: `${input.detail} ${origin.winterNote}`,
    seasons: input.seasons,
    amenityHouses: [],
    minuteSource: { kind: 'origin', originId: input.originId },
    mapsQuery: origin.originQuery,
  });
}

function diningActivity(input: {
  id: string;
  spotId: string;
  slot: SlotKind;
  primaryVibe: ItineraryVibe | null;
  rank: number;
  pacing: PacingTag;
  sundayErrand?: boolean;
}): ActivityBlock {
  const spot = requireDining(input.spotId);
  return baseBlock({
    id: input.id,
    title: spot.name,
    detail: `${spot.note} ${spot.sundayNote} This schedule does not hold a table.`,
    slot: input.slot,
    seasons: ALL_SEASONS,
    primaryVibe: input.primaryVibe,
    rank: input.rank,
    pacing: input.pacing,
    amenityHouses: [],
    minuteSource: { kind: 'dining', spotId: input.spotId },
    mapsQuery: spot.mapsQuery,
    sundayErrand: input.sundayErrand,
  });
}

function stayActivity(input: {
  id: string;
  title: string;
  detail: string;
  slot: SlotKind;
  primaryVibe: ItineraryVibe | null;
  rank: number;
  pacing: PacingTag;
  amenityHouses: readonly HouseId[];
}): ActivityBlock {
  return baseBlock({
    ...input,
    seasons: ALL_SEASONS,
    minuteSource: { kind: 'at-house' },
    mapsQuery: null,
  });
}

export const ACTIVITY_BLOCKS: readonly ActivityBlock[] = [
  stayActivity({
    id: 'kitchen-morning',
    title: 'Breakfast at the house',
    detail: 'Breakfast at the house before the first drive. This block stays on the property.',
    slot: 'morning',
    primaryVibe: null,
    rank: 4,
    pacing: 'Easy',
    amenityHouses: [],
  }),
  pinActivity({
    id: 'provo-fly-fishing',
    title: 'Provo River fly fishing',
    detail:
      'Fly fishing on the Provo River at Vivian Park. Shops at Riverwoods is the canyon-mouth outfitter stop. This schedule does not quote a shop or a guide.',
    slot: 'morning',
    seasons: ALL_SEASONS,
    primaryVibe: 'fly_fishing',
    rank: 0,
    pacing: 'Active',
    pinId: 'vivian',
    includePinNote: false,
    seasonalNotes: FLY_SEASON_NOTE,
  }),
  pinActivity({
    id: 'bridal-veil-walk',
    title: 'Bridal Veil Falls',
    detail: 'A paved overlook on the Provo River Parkway. The walk stays on the path.',
    slot: 'morning',
    seasons: ALL_SEASONS,
    primaryVibe: null,
    rank: 3,
    pacing: 'Easy',
    pinId: 'bridal',
  }),
  diningActivity({
    id: 'eliane-morning',
    spotId: 'eliane',
    slot: 'morning',
    primaryVibe: 'family_reunion',
    rank: 1,
    pacing: 'Easy',
    sundayErrand: true,
  }),
  diningActivity({
    id: 'harmons-stock',
    spotId: 'harmons-orem',
    slot: 'morning',
    primaryVibe: null,
    rank: 6,
    pacing: 'Easy',
    sundayErrand: true,
  }),
  diningActivity({
    id: 'sundance-deli',
    spotId: 'sundance-deli',
    slot: 'morning',
    primaryVibe: null,
    rank: 5,
    pacing: 'Easy',
    sundayErrand: true,
  }),
  stayActivity({
    id: 'river-ev-morning',
    title: 'Three EV chargers',
    detail:
      'Three EV chargers at the River House. Plug in before a canyon day. The listing publishes three EV chargers.',
    slot: 'morning',
    primaryVibe: null,
    rank: 30,
    pacing: 'Easy',
    amenityHouses: ['river'],
  }),
  pinActivity({
    id: 'sundance-ski',
    title: 'Sundance ski day',
    detail: 'Sundance ski day on SR-92. Ski days are scheduled only in winter.',
    slot: 'morning',
    seasons: WINTER,
    primaryVibe: 'ski_powder',
    rank: 0,
    pacing: 'Active',
    pinId: 'sundance',
  }),
  originActivity({
    id: 'park-city-ski',
    title: 'Park City and Deer Valley day',
    detail: 'A winter ski day toward Park City and Deer Valley. Ski days are scheduled only in winter.',
    slot: 'morning',
    seasons: WINTER,
    primaryVibe: 'ski_powder',
    rank: 1,
    pacing: 'Active',
    originId: 'parkcity',
  }),
  pinActivity({
    id: 'sundance-nordic',
    title: 'Sundance Nordic trails',
    detail: 'Nordic trails at Sundance Mountain Resort. This is a winter plan, and it is not a separate snowshoe center.',
    slot: 'morning',
    seasons: WINTER,
    primaryVibe: 'ski_powder',
    rank: 2,
    pacing: 'Easy',
    pinId: 'sundance',
    includePinNote: false,
  }),
  pinActivity({
    id: 'sundance-summer-lift',
    title: 'Sundance summer lift',
    detail: 'Summer lift rides at Sundance Mountain Resort. This is not a ski day. Ski days stay in winter.',
    slot: 'morning',
    seasons: SUMMER,
    primaryVibe: 'family_reunion',
    rank: 1,
    pacing: 'Easy',
    pinId: 'sundance',
    includePinNote: false,
  }),
  originActivity({
    id: 'slc-arrival',
    title: 'Salt Lake City airport drive',
    detail: 'Arrival drive from Salt Lake City International Airport. Planning time only.',
    slot: 'morning',
    seasons: ALL_SEASONS,
    primaryVibe: null,
    rank: 40,
    pacing: 'Easy',
    originId: 'slc',
  }),
  originActivity({
    id: 'pvu-arrival',
    title: 'Provo airport drive',
    detail: 'Arrival drive from Provo Airport. Planning time only.',
    slot: 'morning',
    seasons: ALL_SEASONS,
    primaryVibe: null,
    rank: 41,
    pacing: 'Easy',
    originId: 'pvu',
  }),
  pinActivity({
    id: 'vivian-shoreline',
    title: 'Vivian Park shoreline',
    detail: 'Time on the Provo River shoreline at Vivian Park. Feet stay on the paved path.',
    slot: 'afternoon',
    seasons: ALL_SEASONS,
    primaryVibe: 'fly_fishing',
    rank: 1,
    pacing: 'Easy',
    pinId: 'vivian',
  }),
  pinActivity({
    id: 'parkway-walk',
    title: 'Provo River Parkway',
    detail: 'A paved walk on the Provo River Parkway toward Bridal Veil Falls.',
    slot: 'afternoon',
    seasons: ALL_SEASONS,
    primaryVibe: 'wellness_hearth',
    rank: 2,
    pacing: 'Easy',
    pinId: 'bridal',
  }),
  pinActivity({
    id: 'deer-creek',
    title: 'Deer Creek Reservoir',
    detail: 'Deer Creek Reservoir on US-189. Use the canyon-map note for what the reservoir publishes.',
    slot: 'afternoon',
    seasons: ALL_SEASONS,
    primaryVibe: null,
    rank: 5,
    pacing: 'Active',
    pinId: 'deercreek',
    seasonalNotes: {
      winter: 'A winter stop is the drive beside the reservoir, not a claim that boats are launching.',
      spring: 'Spring uses the published shoreline. Confirm the season before a boat day.',
      fall: 'Fall keeps the reservoir on the drive table. Confirm the season before a boat day.',
    },
  }),
  pinActivity({
    id: 'alpine-loop',
    title: 'Alpine Loop scenic drive',
    detail: `Upper Alpine Loop scenic drive on SR-92 past Sundance. It is not scheduled in winter snow. ${alpinePortal.detail} It often stays closed into spring, so this schedule leaves it off winter and spring days. Planning minutes are the published Sundance pin, not a separate live drive time. This schedule does not report live road status. ${alpinePortal.href}`,
    slot: 'afternoon',
    seasons: LOOP_SEASONS,
    primaryVibe: 'family_reunion',
    rank: 0,
    pacing: 'Signature',
    pinId: 'sundance',
    mapsQuery: 'Alpine Loop Scenic Drive, SR-92, American Fork Canyon, UT',
    includePinNote: false,
    sourceNote:
      'Sundance Mountain Resort pin on the canyon map. Alpine Loop planning minutes are that pin, not a separate drive time.',
  }),
  pinActivity({
    id: 'riverwoods-stop',
    title: 'Shops at Riverwoods',
    detail: 'A canyon-mouth stop for dining, groceries, or an outfitter. The group shops.',
    slot: 'afternoon',
    seasons: ALL_SEASONS,
    primaryVibe: null,
    rank: 8,
    pacing: 'Easy',
    pinId: 'riverwoods',
    sundayErrand: true,
  }),
  diningActivity({
    id: 'costco-run',
    spotId: 'costco-lehi',
    slot: 'afternoon',
    primaryVibe: null,
    rank: 9,
    pacing: 'Easy',
    sundayErrand: true,
  }),
  diningActivity({
    id: 'smiths-heber',
    spotId: 'smiths-heber',
    slot: 'afternoon',
    primaryVibe: null,
    rank: 9,
    pacing: 'Easy',
    sundayErrand: true,
  }),
  diningActivity({
    id: 'foundry-lunch',
    spotId: 'foundry-grill',
    slot: 'afternoon',
    primaryVibe: null,
    rank: 4,
    pacing: 'Easy',
  }),
  diningActivity({
    id: 'slackwater-lunch',
    spotId: 'slackwater',
    slot: 'afternoon',
    primaryVibe: 'family_reunion',
    rank: 3,
    pacing: 'Easy',
  }),
  originActivity({
    id: 'byu-campus',
    title: 'BYU and the venue corridor',
    detail:
      'Central Utah Valley access. The Ranch House listing names Walker Farms, Wadley Farms, and BYU as a short drive. This badge uses the published BYU minutes only.',
    slot: 'afternoon',
    seasons: ALL_SEASONS,
    primaryVibe: 'wedding_celebration',
    rank: 2,
    pacing: 'Easy',
    originId: 'byu',
  }),
  originActivity({
    id: 'thanksgiving-point',
    title: 'Thanksgiving Point corridor',
    detail: 'The Thanksgiving Point corridor in Lehi. Planning time only. This schedule does not quote admission.',
    slot: 'afternoon',
    seasons: ALL_SEASONS,
    primaryVibe: 'family_reunion',
    rank: 7,
    pacing: 'Easy',
    originId: 'siliconslopes',
  }),
  pinActivity({
    id: 'lindon-aquatics',
    title: 'Lindon Aquatics Center',
    detail:
      'The Lindon Aquatics Center is across the street from the Lindon House. Lazy river, slides, and a FlowRider, a short walk from that house. This schedule does not quote admission.',
    slot: 'afternoon',
    seasons: WARM_MONTHS,
    primaryVibe: 'family_reunion',
    rank: 2,
    pacing: 'Easy',
    pinId: 'lindon',
    includePinNote: false,
  }),
  stayActivity({
    id: 'ranch-game-room',
    title: 'Game room for the group',
    detail: 'Pool table, arcade cabinet, theater seating, and a bar downstairs at the Ranch House.',
    slot: 'afternoon',
    primaryVibe: 'family_reunion',
    rank: 2,
    pacing: 'Easy',
    amenityHouses: ['ranch'],
  }),
  stayActivity({
    id: 'river-game-garage',
    title: 'Heated game garage',
    detail: 'The heated game garage at the River House, with games and river gear.',
    slot: 'afternoon',
    primaryVibe: 'family_reunion',
    rank: 2,
    pacing: 'Easy',
    amenityHouses: ['river'],
  }),
  stayActivity({
    id: 'lindon-fenced-yard',
    title: 'Fenced yard',
    detail:
      'Fenced yard at the Lindon House. The listing publishes a fenced yard, a covered front porch, and a barbecue grill. Central Utah Valley access is why this house sits on the valley floor.',
    slot: 'afternoon',
    primaryVibe: 'family_reunion',
    rank: 1,
    pacing: 'Easy',
    amenityHouses: ['lindon'],
  }),
  pinActivity({
    id: 'sundance-fall-color',
    title: 'Sundance fall color',
    detail: 'Fall color on the drive to Sundance Mountain Resort. Aspens and the canyon rim. Planning minutes are the Sundance pin.',
    slot: 'afternoon',
    seasons: FALL,
    primaryVibe: 'family_reunion',
    rank: 4,
    pacing: 'Easy',
    pinId: 'sundance',
    includePinNote: false,
  }),
  diningActivity({
    id: 'block-lunch',
    spotId: 'block',
    slot: 'afternoon',
    primaryVibe: null,
    rank: 10,
    pacing: 'Easy',
  }),
  diningActivity({
    id: 'foundry-dinner',
    spotId: 'foundry-grill',
    slot: 'evening',
    primaryVibe: 'ski_powder',
    rank: 1,
    pacing: 'Signature',
  }),
  diningActivity({
    id: 'tree-room',
    spotId: 'tree-room',
    slot: 'evening',
    primaryVibe: 'wedding_celebration',
    rank: 0,
    pacing: 'Signature',
  }),
  diningActivity({
    id: 'owl-bar',
    spotId: 'owl-bar',
    slot: 'evening',
    primaryVibe: 'ski_powder',
    rank: 2,
    pacing: 'Easy',
  }),
  diningActivity({
    id: 'communal-dinner',
    spotId: 'communal',
    slot: 'evening',
    primaryVibe: 'wedding_celebration',
    rank: 2,
    pacing: 'Signature',
  }),
  diningActivity({
    id: 'midway-mercantile',
    spotId: 'midway-mercantile',
    slot: 'evening',
    primaryVibe: null,
    rank: 3,
    pacing: 'Signature',
  }),
  diningActivity({
    id: 'blue-boar',
    spotId: 'blue-boar',
    slot: 'evening',
    primaryVibe: 'wedding_celebration',
    rank: 1,
    pacing: 'Signature',
  }),
  diningActivity({
    id: 'back-40',
    spotId: 'back-40',
    slot: 'evening',
    primaryVibe: null,
    rank: 4,
    pacing: 'Easy',
  }),
  diningActivity({
    id: 'pizzeria-712',
    spotId: 'pizzeria-712',
    slot: 'evening',
    primaryVibe: 'family_reunion',
    rank: 1,
    pacing: 'Easy',
  }),
  diningActivity({
    id: 'rockwell-scoop',
    spotId: 'rockwell',
    slot: 'evening',
    primaryVibe: null,
    rank: 8,
    pacing: 'Easy',
    sundayErrand: true,
  }),
  stayActivity({
    id: 'river-sauna',
    title: 'Barrel sauna',
    detail:
      'Barrel sauna at the River House. The listing publishes a barrel sauna on the Provo River at Vivian Park.',
    slot: 'evening',
    primaryVibe: 'wellness_hearth',
    rank: 0,
    pacing: 'Signature',
    amenityHouses: ['river'],
  }),
  stayActivity({
    id: 'ranch-hot-tub',
    title: 'Private hot tub',
    detail:
      'Private hot tub under the pergola at the Ranch House. The listing publishes a hot tub under a pergola, open year round, on the half-acre Lindon foothill estate. The canyon map places the house minutes from the Provo Canyon mouth.',
    slot: 'evening',
    primaryVibe: 'wellness_hearth',
    rank: 0,
    pacing: 'Signature',
    amenityHouses: ['ranch'],
  }),
  stayActivity({
    id: 'lindon-hearth',
    title: 'Stone hearth',
    detail: 'Stone hearth at the Lindon House. The house has a stone fireplace in the living room.',
    slot: 'evening',
    primaryVibe: 'wellness_hearth',
    rank: 0,
    pacing: 'Easy',
    amenityHouses: ['lindon'],
  }),
];

const BLOCKS_BY_ID = new Map(ACTIVITY_BLOCKS.map((block) => [block.id, block]));

export function suggestedItinerarySeason(month = new Date().getMonth()): ItinerarySeason {
  if (month <= 1 || month === 11) return 'winter';
  if (month <= 4) return 'spring';
  if (month <= 7) return 'summer';
  return 'fall';
}

export function blockById(id: string): ActivityBlock | undefined {
  return BLOCKS_BY_ID.get(id);
}

export function publishedMinutes(source: MinuteSource): Record<HouseId, number> | null {
  if (source.kind === 'at-house') return null;
  if (source.kind === 'pin') {
    const pin = requirePin(source.pinId);
    return { ranch: pin.minutes.ranch, lindon: pin.minutes.lindon, river: pin.minutes.river };
  }
  if (source.kind === 'dining') {
    const spot = requireDining(source.spotId);
    return { ranch: spot.minutes.ranch, lindon: spot.minutes.lindon, river: spot.minutes.river };
  }
  const origin = requireOrigin(source.originId);
  return { ranch: origin.minutesTo.ranch, lindon: origin.minutesTo.lindon, river: origin.minutesTo.river };
}

export function blockDetail(block: ActivityBlock, season: ItinerarySeason): string {
  const extra = block.seasonalNotes[season];
  return extra ? `${block.detail} ${extra}` : block.detail;
}

export function blockFits(
  block: ActivityBlock,
  query: { house: ItineraryHouse; season: ItinerarySeason; slot: SlotKind },
): boolean {
  if (block.slot !== query.slot) return false;
  if (!block.seasons.includes(query.season)) return false;
  if (query.house !== 'together' && block.amenityHouses.length > 0 && !block.amenityHouses.includes(query.house)) {
    return false;
  }
  return true;
}

export function alternativesFor(query: {
  house: ItineraryHouse;
  season: ItinerarySeason;
  slot: SlotKind;
}): ActivityBlock[] {
  return ACTIVITY_BLOCKS.filter((block) => blockFits(block, query)).sort((a, b) => a.id.localeCompare(b.id));
}

function sourceLabel(block: ActivityBlock): string {
  if (block.sourceNote) return block.sourceNote;
  const source = block.minuteSource;
  if (source.kind === 'at-house') return AT_THE_HOUSE;
  if (source.kind === 'pin') return `${requirePin(source.pinId).name} pin on the canyon map`;
  if (source.kind === 'dining') return `${requireDining(source.spotId).name} in the dining guide`;
  return `${requireOrigin(source.originId).label} on the canyon map`;
}

function minuteChip(house: HouseId, minutes: number): string {
  const name = house === 'river' ? 'River' : house === 'ranch' ? 'Ranch' : 'Lindon';
  return minutes === 0 ? `${name} at the house` : `${name} ${minutes} min`;
}

export function driveBadgeFor(block: ActivityBlock, house: ItineraryHouse): DriveBadge {
  const source = sourceLabel(block);
  const mins = publishedMinutes(block.minuteSource);
  if (!mins) {
    const label = block.amenityHouses.length === 1 ? NAMED_HOUSE[block.amenityHouses[0]] : AT_THE_HOUSE;
    return { label, minutes: null, byHouse: null, source };
  }
  if (house === 'together') {
    return {
      label: HOUSE_ORDER.map((id) => minuteChip(id, mins[id])).join(' · '),
      minutes: null,
      byHouse: mins,
      source,
    };
  }
  const minutes = mins[house];
  return {
    label: minutes === 0 ? AT_THE_HOUSE : `${minutes} min`,
    minutes,
    byHouse: mins,
    source,
  };
}

export function blockMapsUrl(block: ActivityBlock): string | null {
  if (block.minuteSource.kind === 'at-house' || !block.mapsQuery) return null;
  return googleMapsSearchUrl(block.mapsQuery);
}

export function itineraryStorageKey(house: ItineraryHouse): string {
  return `${TRIP_ITINERARY_STORAGE_PREFIX}${house}`;
}

export function sanitizeGroupNote(raw: string): string {
  let text = raw.replace(/[\r\n\t]+/g, ' ').trim();
  text = text.replace(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g, '');
  text = text.replace(/\$\s?\d[\d,]*(?:\.\d{1,2})?/g, '');
  text = text.replace(/\$/g, '');
  text = text.replace(/instantly\s+book/gi, '');
  text = text.replace(/book\s+now/gi, '');
  text = text.replace(/pay\s+now/gi, '');
  text = text.replace(/door\s*codes?\b[^.]*/gi, '');
  text = text.replace(/wi-?fi\b[^.]*/gi, '');
  text = text.replace(/passwords?\b[^.]*/gi, '');
  return text.replace(/\s{2,}/g, ' ').trim().slice(0, 240);
}

function isHouse(value: unknown): value is ItineraryHouse {
  return value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together';
}

function isSeason(value: unknown): value is ItinerarySeason {
  return value === 'winter' || value === 'spring' || value === 'summer' || value === 'fall';
}

function isVibe(value: unknown): value is ItineraryVibe {
  return (
    value === 'ski_powder' ||
    value === 'family_reunion' ||
    value === 'fly_fishing' ||
    value === 'wellness_hearth' ||
    value === 'wedding_celebration'
  );
}

function isDayCount(value: unknown): value is ItineraryDayCount {
  return value === 2 || value === 3 || value === 4 || value === 5 || value === 6 || value === 7;
}

function isSlot(value: unknown): value is SlotKind {
  return value === 'morning' || value === 'afternoon' || value === 'evening';
}

function normalizeQuery(query: ItineraryQuery = {}): ResolvedQuery {
  const house = query.house ?? 'together';
  const season = query.season ?? suggestedItinerarySeason();
  const vibe = query.vibe ?? 'family_reunion';
  const days = query.days ?? 3;
  if (!isHouse(house) || !isSeason(season) || !isVibe(vibe) || !isDayCount(days)) {
    throw new Error('Trip itinerary query is not valid.');
  }
  return { house, season, vibe, days };
}

function queryFromDraft(draft: ItineraryDraft): ResolvedQuery {
  return { house: draft.house, season: draft.season, vibe: draft.vibe, days: draft.days };
}

function mustBlock(id: string): ActivityBlock {
  const block = blockById(id);
  if (!block) throw new Error(`Unknown itinerary block ${id}.`);
  return block;
}

function vibeNoteFor(vibe: ItineraryVibe, season: ItinerarySeason): string | null {
  if (vibe === 'ski_powder' && season !== 'winter') return SKI_OFF_SEASON_NOTE;
  if (vibe === 'fly_fishing') return FLY_SEASON_NOTE[season];
  return null;
}

function scoreBlock(block: ActivityBlock, vibe: ItineraryVibe): number {
  let score = block.vibes.includes(vibe) ? 40 : 0;
  if (block.primaryVibe === vibe) score += 200;
  if (block.pacing === 'Signature' && block.vibes.includes(vibe)) score += 8;
  return score;
}

function blankPick(blockId: string): SlotPick {
  return { blockId, locked: false, starred: false };
}

function hasBlock(days: readonly DayPick[], id: string): boolean {
  return days.some((day) => SLOT_KINDS.some((slot) => day.slots[slot].blockId === id));
}

function placeIfMissing(days: DayPick[], query: ResolvedQuery, blockId: string, dayIndex: number, slot: SlotKind): string | null {
  const block = mustBlock(blockId);
  if (!blockFits(block, { house: query.house, season: query.season, slot })) return null;
  if (hasBlock(days, blockId)) return null;
  const day = days[dayIndex];
  if (!day) return null;
  const displaced = day.slots[slot].blockId;
  day.slots[slot] = blankPick(blockId);
  return displaced;
}

function placeAvoiding(
  days: DayPick[],
  query: ResolvedQuery,
  blockId: string,
  slot: SlotKind,
  avoidId: string,
): void {
  const block = mustBlock(blockId);
  if (!blockFits(block, { house: query.house, season: query.season, slot })) return;
  if (hasBlock(days, blockId)) return;
  for (let index = days.length - 1; index >= 0; index -= 1) {
    if (days[index].slots[slot].blockId === avoidId) continue;
    days[index].slots[slot] = blankPick(blockId);
    return;
  }
}

function applyHouseAnchors(days: DayPick[], query: ResolvedQuery): void {
  const last = days.length - 1;
  if (query.house === 'river') {
    placeIfMissing(days, query, 'river-sauna', last, 'evening');
    placeIfMissing(days, query, 'river-ev-morning', last, 'morning');
    const displaced = placeIfMissing(days, query, 'vivian-shoreline', 0, 'afternoon');
    if (displaced === 'alpine-loop') placeIfMissing(days, query, 'alpine-loop', 1, 'afternoon');
  } else if (query.house === 'ranch') {
    placeIfMissing(days, query, 'ranch-hot-tub', last, 'evening');
  } else if (query.house === 'lindon') {
    placeIfMissing(days, query, 'lindon-fenced-yard', 0, 'afternoon');
    placeAvoiding(days, query, 'byu-campus', 'afternoon', 'lindon-fenced-yard');
  }
}

function templatePicks(query: ResolvedQuery): DayPick[] {
  const used = new Set<string>();
  const days: DayPick[] = [];
  for (let index = 0; index < query.days; index += 1) {
    const slots = {} as Record<SlotKind, SlotPick>;
    for (const slot of SLOT_KINDS) {
      const ranked = alternativesFor({ house: query.house, season: query.season, slot }).sort((a, b) => {
        const gap = scoreBlock(b, query.vibe) - scoreBlock(a, query.vibe);
        if (gap !== 0) return gap;
        if (a.rank !== b.rank) return a.rank - b.rank;
        return a.id.localeCompare(b.id);
      });
      const pick = ranked.find((block) => !used.has(block.id)) ?? ranked[0];
      if (!pick) throw new Error(`No ${slot} block for ${query.house} in ${query.season}.`);
      used.add(pick.id);
      slots[slot] = blankPick(pick.id);
    }
    days.push({ note: '', slots });
  }
  applyHouseAnchors(days, query);
  return days;
}

function picksFromDraft(draft: ItineraryDraft): DayPick[] {
  return draft.daysPlan.map((day) => ({
    note: day.note,
    slots: {
      morning: {
        blockId: day.slots.morning.block.id,
        locked: day.slots.morning.locked,
        starred: day.slots.morning.starred,
      },
      afternoon: {
        blockId: day.slots.afternoon.block.id,
        locked: day.slots.afternoon.locked,
        starred: day.slots.afternoon.starred,
      },
      evening: {
        blockId: day.slots.evening.block.id,
        locked: day.slots.evening.locked,
        starred: day.slots.evening.starred,
      },
    },
  }));
}

function toScheduled(query: ResolvedQuery, dayNumber: number, pick: DayPick): ItineraryDay {
  const slots = {} as Record<SlotKind, ScheduledSlot>;
  for (const slot of SLOT_KINDS) {
    const choice = pick.slots[slot];
    const block = mustBlock(choice.blockId);
    slots[slot] = {
      block,
      detail: blockDetail(block, query.season),
      badge: driveBadgeFor(block, query.house),
      mapsUrl: blockMapsUrl(block),
      locked: choice.locked,
      starred: choice.starred,
      sundayReminder: block.sundayErrand ? SUNDAY_HOURS_REMINDER : null,
    };
  }
  return { day: dayNumber, note: sanitizeGroupNote(pick.note), slots };
}

export function formatGroupSchedule(draft: ItineraryDraft): string {
  const lines: string[] = [
    SCHEDULE_BRAND,
    SCHEDULE_TITLE,
    `${draft.houseLabel} · ${draft.seasonLabel} · ${draft.vibeLabel} · ${draft.days} days`,
    draft.houseLine,
  ];
  if (draft.vibeNote) lines.push(draft.vibeNote);
  lines.push(draft.honesty, '');
  for (const day of draft.daysPlan) {
    lines.push(`Day ${day.day}`);
    for (const slot of SLOT_KINDS) {
      const row = day.slots[slot];
      lines.push(`${SLOT_LABEL[slot]} — ${row.block.title}`);
      lines.push(`${row.block.pacing} · ${row.badge.label}`);
      lines.push(row.badge.source);
      lines.push(row.detail);
      if (row.starred) lines.push('Starred');
      if (row.locked) lines.push('Locked');
      if (row.mapsUrl) lines.push(row.mapsUrl);
      lines.push('');
    }
    if (day.note) lines.push(`Group note: ${day.note}`, '');
  }
  if (draft.sundayReminder) lines.push(draft.sundayReminder, '');
  lines.push(SCHEDULE_CLOSING);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

function materialize(query: ResolvedQuery, picks: readonly DayPick[]): ItineraryDraft {
  const daysPlan = picks.map((pick, index) => toScheduled(query, index + 1, pick));
  const sunday = daysPlan.some((day) => SLOT_KINDS.some((slot) => day.slots[slot].block.sundayErrand));
  const draft: ItineraryDraft = {
    house: query.house,
    season: query.season,
    vibe: query.vibe,
    days: query.days,
    houseLabel: HOUSE_LABEL[query.house],
    seasonLabel: SEASON_LABEL[query.season],
    vibeLabel: VIBE_LABEL[query.vibe],
    houseLine: HOUSE_LINES[query.house],
    vibeNote: vibeNoteFor(query.vibe, query.season),
    honesty: ITINERARY_HONESTY,
    daysPlan,
    sundayReminder: sunday ? SUNDAY_HOURS_REMINDER : null,
    text: '',
  };
  draft.text = formatGroupSchedule(draft);
  return draft;
}

export function buildItinerary(query: ItineraryQuery = {}): ItineraryDraft {
  const resolved = normalizeQuery(query);
  return materialize(resolved, templatePicks(resolved));
}

export function resetItinerary(query: ItineraryQuery = {}): ItineraryDraft {
  return buildItinerary(query);
}

function withPicks(draft: ItineraryDraft, picks: readonly DayPick[]): ItineraryDraft {
  return materialize(queryFromDraft(draft), picks);
}

export function swapItinerarySlot(draft: ItineraryDraft, day: number, slot: SlotKind): ItineraryDraft {
  const picks = picksFromDraft(draft);
  const row = picks[day - 1];
  if (!row || row.slots[slot].locked) return draft;
  const options = alternativesFor({ house: draft.house, season: draft.season, slot });
  if (options.length < 2) return draft;
  const index = options.findIndex((block) => block.id === row.slots[slot].blockId);
  const next = options[(index < 0 ? 0 : index + 1) % options.length];
  if (!next) return draft;
  row.slots[slot] = { ...row.slots[slot], blockId: next.id };
  return withPicks(draft, picks);
}

export function toggleItineraryLock(draft: ItineraryDraft, day: number, slot: SlotKind): ItineraryDraft {
  const picks = picksFromDraft(draft);
  const row = picks[day - 1];
  if (!row) return draft;
  row.slots[slot] = { ...row.slots[slot], locked: !row.slots[slot].locked };
  return withPicks(draft, picks);
}

export function toggleItineraryStar(draft: ItineraryDraft, day: number, slot: SlotKind): ItineraryDraft {
  const picks = picksFromDraft(draft);
  const row = picks[day - 1];
  if (!row) return draft;
  row.slots[slot] = { ...row.slots[slot], starred: !row.slots[slot].starred };
  return withPicks(draft, picks);
}

export function setItineraryNote(draft: ItineraryDraft, day: number, note: string): ItineraryDraft {
  const picks = picksFromDraft(draft);
  const row = picks[day - 1];
  if (!row) return draft;
  row.note = sanitizeGroupNote(note);
  return withPicks(draft, picks);
}

export function placeItineraryBlock(draft: ItineraryDraft, day: number, slot: SlotKind, blockId: string): ItineraryDraft {
  const block = blockById(blockId);
  if (!block || !blockFits(block, { house: draft.house, season: draft.season, slot })) {
    throw new Error(`Block ${blockId} does not fit ${draft.house} ${draft.season} ${slot}.`);
  }
  const picks = picksFromDraft(draft);
  const row = picks[day - 1];
  if (!row) throw new Error(`Day ${day} is outside this itinerary.`);
  row.slots[slot] = { ...row.slots[slot], blockId };
  return withPicks(draft, picks);
}

export function retargetItinerary(
  current: ItineraryDraft,
  patch: Partial<Pick<ItineraryQuery, 'season' | 'vibe' | 'days'>>,
): ItineraryDraft {
  const next = normalizeQuery({
    house: current.house,
    season: patch.season ?? current.season,
    vibe: patch.vibe ?? current.vibe,
    days: patch.days ?? current.days,
  });
  const fresh = templatePicks(next);
  const old = picksFromDraft(current);
  for (let index = 0; index < fresh.length; index += 1) {
    const prev = old[index];
    if (!prev) continue;
    fresh[index].note = sanitizeGroupNote(prev.note);
    for (const slot of SLOT_KINDS) {
      const choice = prev.slots[slot];
      const block = blockById(choice.blockId);
      if (!block || !blockFits(block, { house: next.house, season: next.season, slot })) continue;
      fresh[index].slots[slot] = { blockId: block.id, locked: choice.locked, starred: choice.starred };
    }
  }
  return materialize(next, fresh);
}

function persistedFromDraft(draft: ItineraryDraft): PersistedItinerary {
  const picks: PersistedItinerary['picks'] = [];
  const notes: PersistedItinerary['notes'] = [];
  for (const day of draft.daysPlan) {
    if (day.note) notes.push({ day: day.day, note: day.note });
    for (const slot of SLOT_KINDS) {
      const row = day.slots[slot];
      picks.push({
        day: day.day,
        slot,
        blockId: row.block.id,
        locked: row.locked,
        starred: row.starred,
      });
    }
  }
  return { v: 1, house: draft.house, season: draft.season, vibe: draft.vibe, days: draft.days, picks, notes };
}

export function saveItinerary(draft: ItineraryDraft, storage: Pick<Storage, 'setItem'> | null | undefined): void {
  if (!storage) return;
  try {
    storage.setItem(itineraryStorageKey(draft.house), JSON.stringify(persistedFromDraft(draft)));
  } catch {
    // Storage disabled or full. The in-memory draft still stands.
  }
}

export function loadItinerary(
  house: ItineraryHouse,
  storage: Pick<Storage, 'getItem'> | null | undefined,
): ItineraryDraft | null {
  if (!storage) return null;
  let raw: string | null;
  try {
    raw = storage.getItem(itineraryStorageKey(house));
  } catch {
    return null;
  }
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const row = parsed as Record<string, unknown>;
  if (row.v !== 1 || row.house !== house || !isSeason(row.season) || !isVibe(row.vibe) || !isDayCount(row.days)) {
    return null;
  }
  let draft = buildItinerary({ house, season: row.season, vibe: row.vibe, days: row.days });
  if (Array.isArray(row.notes)) {
    for (const note of row.notes) {
      if (!note || typeof note !== 'object') continue;
      const item = note as Record<string, unknown>;
      if (typeof item.day !== 'number' || typeof item.note !== 'string') continue;
      draft = setItineraryNote(draft, item.day, item.note);
    }
  }
  if (Array.isArray(row.picks)) {
    for (const pick of row.picks) {
      if (!pick || typeof pick !== 'object') continue;
      const item = pick as Record<string, unknown>;
      if (typeof item.day !== 'number' || !isSlot(item.slot) || typeof item.blockId !== 'string') continue;
      const block = blockById(item.blockId);
      if (!block || !blockFits(block, { house, season: row.season, slot: item.slot })) continue;
      try {
        draft = placeItineraryBlock(draft, item.day, item.slot, item.blockId);
      } catch {
        continue;
      }
      const placed = draft.daysPlan[item.day - 1]?.slots[item.slot];
      if (item.locked === true && placed && !placed.locked) draft = toggleItineraryLock(draft, item.day, item.slot);
      const stared = draft.daysPlan[item.day - 1]?.slots[item.slot];
      if (item.starred === true && stared && !stared.starred) draft = toggleItineraryStar(draft, item.day, item.slot);
    }
  }
  return draft;
}

function blockBlob(block: ActivityBlock): string {
  const notes = ITINERARY_SEASONS.map((season) => block.seasonalNotes[season] ?? '');
  return [block.title, block.detail, block.sourceNote ?? '', ...notes].join('\n');
}

function assertAmenity(id: string, blob: string, houses: readonly HouseId[]): void {
  const only = houses.length === 1 ? houses[0] : null;
  if (/hot tub/i.test(blob) && only !== 'ranch') throw new Error(`${id} leaks a hot tub.`);
  if (/sauna/i.test(blob) && only !== 'river') throw new Error(`${id} leaks a sauna.`);
  if (/EV charger/i.test(blob) && only !== 'river') throw new Error(`${id} leaks an EV charger.`);
  if (/fenced yard/i.test(blob) && only !== 'lindon') throw new Error(`${id} leaks a fenced yard.`);
}

function assertCopySafety(): void {
  const banned = /\$|book now|instantly book|pay now|door\s*code|wi-?fi|password|\b801\b/i;
  const ids = ACTIVITY_BLOCKS.map((block) => block.id);
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate itinerary block id.');
  for (const block of ACTIVITY_BLOCKS) {
    const blob = blockBlob(block);
    if (banned.test(blob)) throw new Error(`Itinerary block ${block.id} has blocked copy.`);
    assertAmenity(block.id, blob, block.amenityHouses);
    if (block.minuteSource.kind !== 'at-house') publishedMinutes(block.minuteSource);
  }
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    if (banned.test(HOUSE_LINES[house])) throw new Error(`House line ${house} has blocked copy.`);
    assertAmenity(`house-line-${house}`, HOUSE_LINES[house], [house]);
  }
  const sharedCopy = [HOUSE_LINES.together, ITINERARY_HONESTY, SKI_OFF_SEASON_NOTE, SCHEDULE_CLOSING, SUNDAY_HOURS_REMINDER];
  for (const line of sharedCopy) {
    if (banned.test(line)) throw new Error('Itinerary copy has blocked language.');
  }
  for (const season of ITINERARY_SEASONS) {
    if (banned.test(FLY_SEASON_NOTE[season])) throw new Error('Fly note has blocked language.');
  }
  for (const house of ITINERARY_HOUSES) {
    for (const season of ITINERARY_SEASONS) {
      for (const slot of SLOT_KINDS) {
        if (alternativesFor({ house, season, slot }).length < 2) {
          throw new Error(`Need at least two ${slot} blocks for ${house} in ${season}.`);
        }
      }
    }
  }
}

assertCopySafety();
