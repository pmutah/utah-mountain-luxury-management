/**
 * Utah Valley and Provo Canyon youth sports, tournament weekends, and BYU game day.
 *
 * Overnight caps come from `SLEEPS` and `SLEEPS_TOGETHER`. Together is the River
 * House plus the Ranch House. The Lindon House is a separate stay. Check-in and
 * check-out come from `houseStay`. Quiet hours come from `quietHoursSentence`
 * (house rules keep that clock; house-stay does not export a second copy).
 *
 * Map links are Google search URLs. Copy does not invent a ticket price, a
 * parking fee, a kickoff clock, a phone, a street address, or a star rating.
 * Saved plans use a Storage-shaped adapter under `uml-utah-gameday-tournaments-v1:<house>`.
 */

import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import { quietHoursSentence } from './house-rules';
import type { HouseId } from './market/types';

export type GamedayHouseScope = HouseId | 'together';

export const GAMEDAY_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export const GAMEDAY_SEASONS = [
  'autumn_football_and_fall_tournaments',
  'winter_basketball_and_ice_rinks',
  'spring_soccer_track_and_graduations',
  'summer_allstar_tournaments_and_camps',
] as const;
export type GamedaySeason = (typeof GAMEDAY_SEASONS)[number];

export const GAMEDAY_VENUE_TYPES = ['college_stadium_arena', 'outdoor_tournament_fields', 'indoor_ice_rink'] as const;
export type GamedayVenueType = (typeof GAMEDAY_VENUE_TYPES)[number];

/** A missing or out-of-range month stays on the football-and-fall season. The traffic notice still applies. */
export const GAMEDAY_SEASON_FALLBACK: GamedaySeason = 'autumn_football_and_fall_tournaments';

export const GAMEDAY_STORAGE_PREFIX = 'uml-utah-gameday-tournaments-v1';
export const GAMEDAY_STORAGE_VERSION = 1;
export const GAMEDAY_STORAGE_LIMIT = 12000;
export const GAMEDAY_NOTE_LIMIT = 800;
export const GAMEDAY_DEFAULT_GROUP = 4;
/** One water jug covers this many people. The checklist count is at least one. */
export const GAMEDAY_JUG_PARTY = 4;
/** One cooler covers this many people. The checklist count is at least one. */
export const GAMEDAY_COOLER_PARTY = 8;

export const GAMEDAY_SHEET_TITLE = 'Game-Day & Tournament Logistics Sheet';

export const GAMEDAY_TRAFFIC_TITLE = 'Game-Day Traffic, Parking & Venue Policies';

export const GAMEDAY_TRAFFIC_BODY =
  'Expect heavy traffic on I-15, University Parkway, and Provo Canyon before and after BYU home games and multi-field tournaments; always confirm current clear-bag rules, prohibited items, parking permits, UTA transit/shuttle options, and live bracket or kickoff times directly with venue organizers before leaving the house.';

export const GAMEDAY_TRAFFIC_NOTICE = `${GAMEDAY_TRAFFIC_TITLE}\n${GAMEDAY_TRAFFIC_BODY}`;

export const GAMEDAY_INDOOR_LINE =
  'Indoor-only is on. Keep this plan to indoor arenas and the ice rink, and confirm clear-bag rules before you leave.';

export const GAMEDAY_HOUSE_LABEL: Record<GamedayHouseScope, string> = {
  river: 'River House, Provo Canyon',
  ranch: 'Ranch House, Lindon foothills',
  lindon: 'Lindon House, Lindon',
  together: 'River House and Ranch House',
};

export const GAMEDAY_VENUE_LABEL: Record<GamedayVenueType, string> = {
  college_stadium_arena: 'College stadium and arena',
  outdoor_tournament_fields: 'Outdoor tournament fields',
  indoor_ice_rink: 'Indoor ice rink',
};

export type GamedaySeasonGuide = {
  id: GamedaySeason;
  label: string;
  span: string;
  summary: string;
};

export const GAMEDAY_SEASON_GUIDE: Record<GamedaySeason, GamedaySeasonGuide> = {
  autumn_football_and_fall_tournaments: {
    id: 'autumn_football_and_fall_tournaments',
    label: 'Autumn football and fall tournaments',
    span: 'September through November',
    summary:
      'College football Saturdays, fall soccer and lacrosse tournaments, and the campus event corridor. Confirm live kickoff times and brackets with venue organizers before you leave the house.',
  },
  winter_basketball_and_ice_rinks: {
    id: 'winter_basketball_and_ice_rinks',
    label: 'Winter basketball and ice rinks',
    span: 'December through February',
    summary:
      'Indoor basketball, winter hoops, hockey tournaments, and figure-skating competitions. Pack warm rink layers and confirm the live start with the venue.',
  },
  spring_soccer_track_and_graduations: {
    id: 'spring_soccer_track_and_graduations',
    label: 'Spring soccer, track, and graduations',
    span: 'March through May',
    summary:
      'Spring soccer, track, and graduation weekends, plus multi-field tournaments and indoor commencement events. Confirm the live bracket or ceremony details with organizers.',
  },
  summer_allstar_tournaments_and_camps: {
    id: 'summer_allstar_tournaments_and_camps',
    label: 'Summer all-star tournaments and camps',
    span: 'June through August',
    summary:
      'All-star tournaments, camps, and long field days, with indoor ice still open. Start early, pack extra water, and confirm the live bracket with organizers.',
  },
};

export type GamedayVenue = {
  id: string;
  name: string;
  area: string;
  kind: GamedayVenueType;
  kindLabel: string;
  indoor: boolean;
  earlyStart: boolean;
  summary: string;
  note: string;
  query: string;
  mapUrl: string;
};

export type GamedayStaging = {
  title: string;
  intro: string;
  cues: readonly string[];
};

export type GamedayStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type GamedayDraft = {
  v: typeof GAMEDAY_STORAGE_VERSION;
  house: GamedayHouseScope;
  season: GamedaySeason;
  venueType: GamedayVenueType;
  earlyMorning: boolean;
  indoorOnly: boolean;
  groupSize: number;
  venueIds: string[];
  note: string;
};

export type GamedayDraftInput = {
  house?: unknown;
  month?: unknown;
  season?: unknown;
  venueType?: unknown;
  earlyMorning?: unknown;
  indoorOnly?: unknown;
  groupSize?: unknown;
  venueIds?: unknown;
  note?: unknown;
};

export type LoadedGamedayPlan = {
  saved: boolean;
  draft: GamedayDraft;
};

export type GamedayKitOptions = {
  earlyMorning?: unknown;
  indoorOnly?: unknown;
};

export type GamedaySupplyCounts = {
  chairs: number;
  jugs: number;
  coolers: number;
};

export type GamedayKit = {
  house: GamedayHouseScope;
  houseLabel: string;
  groupSize: number;
  sleepCap: number;
  earlyMorning: boolean;
  indoorOnly: boolean;
  includesSwimwear: boolean;
  includesHotTub: boolean;
  includesSauna: boolean;
  includesGameRoom: boolean;
  includesFencedYard: boolean;
  items: readonly string[];
};

export function gamedayMapSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function venue(seed: Omit<GamedayVenue, 'mapUrl' | 'kindLabel'>): GamedayVenue {
  return {
    ...seed,
    kindLabel: GAMEDAY_VENUE_LABEL[seed.kind],
    mapUrl: gamedayMapSearchUrl(seed.query),
  };
}

export const GAMEDAY_VENUES: readonly GamedayVenue[] = [
  venue({
    id: 'lavell-edwards-stadium',
    name: 'LaVell Edwards Stadium',
    area: 'Provo',
    kind: 'college_stadium_arena',
    indoor: false,
    earlyStart: false,
    summary: 'BYU football and the campus event corridor in Provo.',
    note: 'College football Saturdays and campus events. Confirm clear-bag rules, prohibited items, and the live kickoff with the venue before you leave.',
    query: 'LaVell Edwards Stadium BYU Provo Utah',
  }),
  venue({
    id: 'marriott-center',
    name: 'Marriott Center',
    area: 'Provo',
    kind: 'college_stadium_arena',
    indoor: true,
    earlyStart: false,
    summary: 'BYU basketball and commencements in an indoor Provo arena.',
    note: 'Indoor arena events and winter hoops. Confirm clear-bag rules and the live start with the venue before you leave.',
    query: 'Marriott Center BYU Provo Utah',
  }),
  venue({
    id: 'uccu-center',
    name: 'UCCU Center',
    area: 'Orem',
    kind: 'college_stadium_arena',
    indoor: true,
    earlyStart: false,
    summary: 'Utah Valley University athletics and concerts in an Orem arena.',
    note: 'A fast valley indoor arena for athletics and concerts. Confirm clear-bag rules and the live start with the venue before you leave.',
    query: 'UCCU Center Utah Valley University Orem Utah',
  }),
  venue({
    id: 'lakeside-sports-park',
    name: 'Lakeside Sports Park',
    area: 'Orem',
    kind: 'outdoor_tournament_fields',
    indoor: false,
    earlyStart: true,
    summary: 'Premier multi-field youth soccer and lacrosse tournament hub along Utah Lake in Orem.',
    note: 'Outdoor multi-field tournaments. Confirm the live bracket with organizers before you leave.',
    query: 'Lakeside Sports Park Orem Utah',
  }),
  venue({
    id: 'art-dye-park',
    name: 'Art Dye Park',
    area: 'American Fork',
    kind: 'outdoor_tournament_fields',
    indoor: false,
    earlyStart: true,
    summary: 'Regional youth baseball, softball, and soccer fields in American Fork.',
    note: 'Valley fields for baseball, softball, and soccer. Confirm the live bracket with organizers before you leave.',
    query: 'Art Dye Park American Fork Utah',
  }),
  venue({
    id: 'peaks-ice-arena',
    name: 'Peaks Ice Arena',
    area: 'Provo',
    kind: 'indoor_ice_rink',
    indoor: true,
    earlyStart: true,
    summary: 'Year-round hockey tournaments and figure-skating competitions in Provo.',
    note: 'Pack warm rink layers. Confirm the live bracket with organizers before you leave.',
    query: 'Peaks Ice Arena Provo Utah',
  }),
];

export const GAMEDAY_STAGING: Record<GamedayHouseScope, GamedayStaging> = {
  river: {
    title: 'River House staging and post-game recovery',
    intro: 'The River House in Provo Canyon stages the squad for BYU game day and tournament weekends.',
    cues: [
      'Stage team coolers, folding chairs, and damp turf gear in the heated game garage.',
      'Recover sore legs after doubleheaders in the hot tub or the barrel sauna.',
      'Respect published canyon quiet hours.',
    ],
  },
  ranch: {
    title: 'Ranch House staging and post-game recovery',
    intro:
      'The Ranch House in the Lindon foothills is a fast valley jump to Lakeside Sports Park in Orem, Utah Valley University, and BYU.',
    cues: [
      'Let kids toss a ball in the fenced yard.',
      'Unwind in the game room with the pool table and the arcade, or soak in the pergola hot tub.',
      'Spread coaches and families across the Main House and the detached casita beside the brick fireplace.',
    ],
  },
  lindon: {
    title: 'Lindon House staging and post-game recovery',
    intro:
      'The Lindon House in Lindon is a close valley base for Art Dye Park, Lakeside Sports Park, Utah Valley University, and BYU.',
    cues: [
      'Prep early-morning team breakfasts at the kitchen and coffee station.',
      'Air out cleats by the covered porch and the fenced yard.',
      'Wind down by the stone fireplace.',
    ],
  },
  together: {
    title: 'River House and Ranch House staging and post-game recovery',
    intro: 'This stay pairs the River House and the Ranch House and leaves the Lindon House out.',
    cues: [
      'At the River House, stage team coolers, folding chairs, and damp turf gear in the heated game garage, then recover sore legs in the hot tub or the barrel sauna.',
      'At the Ranch House, take the fast valley jump to Lakeside Sports Park, Utah Valley University, and BYU, let kids toss a ball in the fenced yard, unwind in the game room with the pool table and the arcade or the pergola hot tub, and spread coaches and families across the Main House and the detached casita beside the brick fireplace.',
    ],
  },
};

const TOGETHER_EXCLUSION = /leaves the Lindon House out/i;

const EARLY_SHARED =
  'Early-morning team logistics are on. Load folding chairs, water jugs, and coolers before the first car leaves.';

type AmenityBan = { id: string; pattern: RegExp };

const RIVERBANK_BAN: AmenityBan = {
  id: 'riverbank',
  pattern: /\briver\s*banks?\b|\briverfront\b|\briver\s+frontage\b/i,
};

const AMENITY_BANS: Record<GamedayHouseScope, readonly AmenityBan[]> = {
  river: [
    { id: 'fenced-yard', pattern: /\bfenced\s+(?:yard|lawn)\b/i },
    { id: 'pool-table', pattern: /\bpool\s+tables?\b/i },
    { id: 'arcade', pattern: /\barcades?\b/i },
    { id: 'game-room', pattern: /\bgame\s+rooms?\b/i },
    { id: 'casita', pattern: /\bcasitas?\b/i },
    { id: 'pergola', pattern: /\bpergolas?\b/i },
    { id: 'brick-fireplace', pattern: /\bbrick\s+fireplace\b/i },
    { id: 'covered-porch', pattern: /\bcovered\s+porch\b/i },
    { id: 'stone-fireplace', pattern: /\bstone\s+fireplace\b/i },
    { id: 'coffee-station', pattern: /\bcoffee\s+station\b/i },
    { id: 'lindon-house', pattern: /\blindon\s+house\b/i },
  ],
  ranch: [
    { id: 'sauna', pattern: /\bsaunas?\b/i },
    { id: 'barrel', pattern: /\bbarrels?\b/i },
    RIVERBANK_BAN,
    { id: 'game-garage', pattern: /\bheated\s+game\s+garage\b/i },
    { id: 'covered-porch', pattern: /\bcovered\s+porch\b/i },
    { id: 'stone-fireplace', pattern: /\bstone\s+fireplace\b/i },
    { id: 'coffee-station', pattern: /\bcoffee\s+station\b/i },
    { id: 'lindon-house', pattern: /\blindon\s+house\b/i },
  ],
  lindon: [
    { id: 'hot-tub', pattern: /\bhot\s*tubs?\b/i },
    { id: 'sauna', pattern: /\bsaunas?\b/i },
    { id: 'barrel', pattern: /\bbarrels?\b/i },
    { id: 'swimwear', pattern: /\bswimwear\b|\bswimsuits?\b|\bbathing\s+suits?\b/i },
    { id: 'game-room', pattern: /\bgame\s+rooms?\b/i },
    { id: 'pool-table', pattern: /\bpool\s+tables?\b/i },
    { id: 'arcade', pattern: /\barcades?\b/i },
    RIVERBANK_BAN,
    { id: 'game-garage', pattern: /\bheated\s+game\s+garage\b/i },
    { id: 'pergola', pattern: /\bpergolas?\b/i },
    { id: 'casita', pattern: /\bcasitas?\b/i },
    { id: 'brick-fireplace', pattern: /\bbrick\s+fireplace\b/i },
  ],
  together: [
    { id: 'covered-porch', pattern: /\bcovered\s+porch\b/i },
    { id: 'stone-fireplace', pattern: /\bstone\s+fireplace\b/i },
    { id: 'coffee-station', pattern: /\bcoffee\s+station\b/i },
    { id: 'lindon-house', pattern: /\blindon\s+house\b/i },
    RIVERBANK_BAN,
  ],
};

function isListed<T extends string>(value: unknown, list: readonly T[]): value is T {
  return typeof value === 'string' && list.some((item) => item === value);
}

export function normalizeGamedayHouse(value: unknown): GamedayHouseScope {
  if (isListed(value, GAMEDAY_HOUSES)) return value;
  return 'together';
}

export function normalizeGamedaySeason(value: unknown): GamedaySeason | null {
  if (isListed(value, GAMEDAY_SEASONS)) return value;
  return null;
}

export function normalizeVenueType(value: unknown): GamedayVenueType {
  if (isListed(value, GAMEDAY_VENUE_TYPES)) return value;
  return 'college_stadium_arena';
}

/** December–February winter hoops and ice, March–May spring, June–August summer, September–November football and fall tournaments. */
export function monthToGamedaySeason(month?: number | null): GamedaySeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return GAMEDAY_SEASON_FALLBACK;
  if (month === 12 || month <= 2) return 'winter_basketball_and_ice_rinks';
  if (month <= 5) return 'spring_soccer_track_and_graduations';
  if (month <= 8) return 'summer_allstar_tournaments_and_camps';
  return 'autumn_football_and_fall_tournaments';
}

export function gamedayHouseIds(house: unknown): readonly HouseId[] {
  const scope = normalizeGamedayHouse(house);
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

export function gamedaySleepCap(house: unknown): number {
  const scope = normalizeGamedayHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampGroupSize(house: unknown, groupSize: unknown): number {
  const cap = gamedaySleepCap(house);
  if (typeof groupSize !== 'number' || !Number.isFinite(groupSize)) return 1;
  const whole = Math.trunc(groupSize);
  if (whole < 1) return 1;
  if (whole > cap) return cap;
  return whole;
}

function resolveGroup(house: GamedayHouseScope, groupSize: unknown): number {
  if (groupSize === undefined || groupSize === null) return clampGroupSize(house, GAMEDAY_DEFAULT_GROUP);
  return clampGroupSize(house, groupSize);
}

function readMonth(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}

function clocksFor(id: HouseId): string {
  const stay = houseStay(id);
  return `Check-in ${stay.checkIn}. Check-out ${stay.checkOut}. ${quietHoursSentence(id)} Slip out quietly during published quiet hours, and finish a departure morning before the published check-out.`;
}

export function gamedayStayLine(house: unknown): string {
  const scope = normalizeGamedayHouse(house);
  const ids = gamedayHouseIds(scope);
  const parts = ids.map((id) => clocksFor(id));
  const body = new Set(parts).size === 1 ? (parts[0] ?? '') : ids.map((id, index) => `${id === 'river' ? 'River House' : 'Ranch House'}: ${parts[index] ?? ''}`).join(' ');
  const tail = scope === 'together' ? ' This stay leaves the Lindon House out.' : '';
  return `${body}${tail}`;
}

export function gamedayStaging(house: unknown): GamedayStaging {
  return GAMEDAY_STAGING[normalizeGamedayHouse(house)];
}

export function gamedayStagingText(house: unknown): string {
  const block = gamedayStaging(house);
  return [block.title, block.intro, ...block.cues].join('\n');
}

export function gamedayStorageKey(house: unknown): string {
  return `${GAMEDAY_STORAGE_PREFIX}:${normalizeGamedayHouse(house)}`;
}

function allowedVenueIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return GAMEDAY_VENUES.map((item) => item.id).filter((id) => picked.has(id));
}

export function venuesForPlan(venueType: unknown, earlyMorning: unknown, indoorOnly: unknown): GamedayVenue[] {
  const kind = normalizeVenueType(venueType);
  const early = earlyMorning === true;
  const indoor = indoorOnly === true;
  return GAMEDAY_VENUES.filter((item) => {
    if (item.kind !== kind) return false;
    if (early && !item.earlyStart) return false;
    if (indoor && !item.indoor) return false;
    return true;
  });
}

export function venueSeasonNote(item: GamedayVenue, season: GamedaySeason): string {
  if (season === 'autumn_football_and_fall_tournaments') {
    if (item.id === 'lavell-edwards-stadium') {
      return 'College football Saturdays and the campus event corridor are the autumn focus. Confirm the live kickoff with the venue.';
    }
    if (item.kind === 'outdoor_tournament_fields') {
      return 'Fall soccer and lacrosse tournaments use these fields. Confirm the live bracket with organizers.';
    }
    if (item.kind === 'indoor_ice_rink') return 'The rink stays open through football season. Pack warm rink layers.';
    return 'Indoor arena events continue through football season. Confirm the live start with the venue.';
  }
  if (season === 'winter_basketball_and_ice_rinks') {
    if (item.kind === 'indoor_ice_rink') {
      return 'Hockey tournaments and figure-skating competitions are the winter ice focus. Pack warm rink layers.';
    }
    if (item.indoor) return 'Winter hoops and indoor arena events. Confirm the live start and clear-bag rules with the venue.';
    if (item.id === 'lavell-edwards-stadium') {
      return 'The outdoor stadium is between football Saturdays. Confirm any campus event before you drive.';
    }
    return 'Outdoor fields are a cold-weather plan. Confirm the live bracket and dress for wind off the valley.';
  }
  if (season === 'spring_soccer_track_and_graduations') {
    if (item.id === 'marriott-center') {
      return 'Commencement weekends and indoor arena events share this building. Confirm ceremony details with the venue.';
    }
    if (item.kind === 'outdoor_tournament_fields') {
      return 'Spring soccer, baseball, and softball tournaments return to these fields. Confirm the live bracket with organizers.';
    }
    if (item.kind === 'indoor_ice_rink') return 'Ice competitions continue into spring. Pack warm rink layers.';
    return 'Track season and campus events share the valley. Confirm the live details with organizers.';
  }
  if (item.kind === 'outdoor_tournament_fields') {
    return 'All-star tournaments and camps fill these fields. Start early and pack extra water.';
  }
  if (item.kind === 'indoor_ice_rink') return 'Indoor ice stays open while the fields host camps. Pack warm rink layers.';
  if (item.id === 'lavell-edwards-stadium') {
    return 'Summer camps and campus events use the stadium corridor before football Saturdays return. Confirm the live event with the venue.';
  }
  return 'Indoor arenas host camps and off-season events. Confirm the live start with the venue.';
}

export function gamedaySupplyCounts(people: number): GamedaySupplyCounts {
  const count = Math.max(1, Math.trunc(Number.isFinite(people) ? people : 1));
  return {
    chairs: count,
    jugs: Math.max(1, Math.ceil(count / GAMEDAY_JUG_PARTY)),
    coolers: Math.max(1, Math.ceil(count / GAMEDAY_COOLER_PARTY)),
  };
}

function countNoun(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function swimwearLine(house: GamedayHouseScope): string {
  if (house === 'ranch') return 'Pack swimwear for the pergola hot tub.';
  if (house === 'together') {
    return 'Pack swimwear for the River House hot tub and barrel sauna, and for the Ranch House pergola hot tub.';
  }
  return 'Pack swimwear for the hot tub and the barrel sauna.';
}

function earlyLines(house: GamedayHouseScope): readonly string[] {
  if (house === 'river') return [EARLY_SHARED, 'Finish heated game garage staging before the Provo Canyon drive.'];
  if (house === 'ranch') return [EARLY_SHARED, 'Set the valley departure from the Main House and the detached casita.'];
  if (house === 'lindon') return [EARLY_SHARED, 'The kitchen and coffee station covers the early-morning team breakfast.'];
  return [
    EARLY_SHARED,
    'Finish River House heated game garage staging, then set the Ranch House departure from the Main House and the detached casita.',
  ];
}

export function buildGamedayKit(house: unknown, groupSize: unknown, options?: GamedayKitOptions): GamedayKit {
  const scope = normalizeGamedayHouse(house);
  const count = resolveGroup(scope, groupSize);
  const supplies = gamedaySupplyCounts(count);
  const earlyMorning = options?.earlyMorning === true;
  const indoorOnly = options?.indoorOnly === true;
  const items = [
    countNoun(supplies.chairs, 'folding chair', 'folding chairs'),
    countNoun(supplies.jugs, 'water jug', 'water jugs'),
    countNoun(supplies.coolers, 'cooler', 'coolers'),
  ];
  if (scope !== 'lindon') items.push(swimwearLine(scope));
  if (earlyMorning) items.push(...earlyLines(scope));
  if (indoorOnly) items.push(GAMEDAY_INDOOR_LINE);
  return {
    house: scope,
    houseLabel: GAMEDAY_HOUSE_LABEL[scope],
    groupSize: count,
    sleepCap: gamedaySleepCap(scope),
    earlyMorning,
    indoorOnly,
    includesSwimwear: scope !== 'lindon',
    includesHotTub: scope !== 'lindon',
    includesSauna: scope === 'river' || scope === 'together',
    includesGameRoom: scope === 'ranch' || scope === 'together',
    includesFencedYard: scope !== 'river',
    items,
  };
}

function phonePattern(): RegExp {
  return /(?:\+?1[\s.-]?)?(?:\(\s*)?(?:801|435|385)(?:\s*\))?[\s.-]*\d{3}[\s.-]*\d{4}\b|\b\d{3}[\s.-]\d{3}[\s.-]\d{4}\b|\b\d{10}\b/;
}

function emailPattern(): RegExp {
  return /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
}

function pricePattern(): RegExp {
  return /\$\s*\d|\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b|\busd\s*\d|\b(?:ticket|parking|admission)\s+fees?\b|\bticket\s+prices?\b|\bday[-\s]*pass(?:es)?\b/i;
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b|\b(?:wi-?fi|wifi)\b|\bpasswords?\b/i;
}

function bookingPattern(): RegExp {
  return /\b(?:book\s+now|instantly\s+book(?:ed)?|instant(?:ly)?\s+book|pay\s+now|we\s+will\s+charge|we'll\s+charge|we’ll\s+charge)\b/i;
}

function ratingPattern(): RegExp {
  return /\b\d(?:\.\d)?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d|\b[0-5](?:\.\d)?\s*\/\s*5\b/i;
}

function addressPattern(): RegExp {
  return /\b\d{1,5}\s+(?:[A-Za-z0-9.'-]+\s+){1,4}(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Circle|Cir|Court|Ct|Way|Boulevard|Blvd)\b/;
}

function datePattern(): RegExp {
  return /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b|\b20\d{2}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
}

function hoursPattern(): RegExp {
  return /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b|\b(?:a\.m\.|p\.m\.)\b|\bopen\s+(?:daily|at|from|until)\b|\b(?:opens|closes)\s+at\b|\bhours\s+of\s+operation\b/i;
}

function publishedClockPhrases(): readonly string[] {
  const found = new Set<string>();
  for (const id of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(id);
    found.add(stay.checkIn);
    found.add(stay.checkOut);
    const quiet = quietHoursSentence(id);
    if (quiet) found.add(quiet);
  }
  return [...found].filter((phrase) => phrase.length >= 3).sort((a, b) => b.length - a.length);
}

function withoutPublishedClocks(text: string): string {
  let next = text;
  for (const phrase of publishedClockPhrases()) next = next.split(phrase).join(' ');
  return next;
}

export function gamedayCopyIssues(text: string): string[] {
  const hits: string[] = [];
  if (phonePattern().test(text)) hits.push('phone');
  if (emailPattern().test(text)) hits.push('email');
  if (pricePattern().test(text)) hits.push('price');
  if (secretPattern().test(text)) hits.push('secret');
  if (bookingPattern().test(text)) hits.push('booking');
  if (ratingPattern().test(text)) hits.push('rating');
  if (addressPattern().test(text)) hits.push('address');
  if (datePattern().test(text)) hits.push('date');
  if (hoursPattern().test(withoutPublishedClocks(text))) hits.push('hours');
  return hits;
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function gamedayAmenityLeaks(house: unknown, text: string): string[] {
  const scope = normalizeGamedayHouse(house);
  const leaks: string[] = [];
  for (const sentence of splitSentences(text)) {
    const exclusion = scope === 'together' && TOGETHER_EXCLUSION.test(sentence);
    for (const ban of AMENITY_BANS[scope]) {
      if (exclusion && ban.id === 'lindon-house') continue;
      if (ban.pattern.test(sentence) && !leaks.includes(ban.id)) leaks.push(ban.id);
    }
  }
  return leaks;
}

function tidy(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.!?])/g, '$1')
    .trim();
}

/** Drop sentences that carry a secret, a phone, an email, a price, a booking push, or a wrong-house amenity. */
export function scrubGamedayNote(value: unknown, house?: unknown): string {
  const scope = normalizeGamedayHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => {
    if (gamedayCopyIssues(sentence).length > 0) return false;
    if (gamedayAmenityLeaks(scope, sentence).length > 0) return false;
    return true;
  });
  return tidy(kept.join(' ')).slice(0, GAMEDAY_NOTE_LIMIT);
}

export function createGamedayDraft(input: GamedayDraftInput = {}): GamedayDraft {
  const house = normalizeGamedayHouse(input.house);
  const season = normalizeGamedaySeason(input.season) ?? monthToGamedaySeason(readMonth(input.month));
  return {
    v: GAMEDAY_STORAGE_VERSION,
    house,
    season,
    venueType: normalizeVenueType(input.venueType),
    earlyMorning: input.earlyMorning === true,
    indoorOnly: input.indoorOnly === true,
    groupSize: resolveGroup(house, input.groupSize),
    venueIds: allowedVenueIds(input.venueIds),
    note: scrubGamedayNote(input.note, house),
  };
}

export function toggleGamedayVenue(draft: GamedayDraft, id: string): GamedayDraft {
  const allowed = GAMEDAY_VENUES.map((item) => item.id);
  if (!allowed.includes(id)) return draft;
  const selected = new Set(draft.venueIds);
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  return { ...draft, venueIds: allowed.filter((item) => selected.has(item)) };
}

function emptyDraft(house: GamedayHouseScope, month?: number | null): LoadedGamedayPlan {
  return { saved: false, draft: createGamedayDraft({ house, month }) };
}

export function loadGamedayPlan(
  storage: GamedayStorage | null | undefined,
  house: unknown,
  month?: number | null,
): LoadedGamedayPlan {
  const scope = normalizeGamedayHouse(house);
  const fallback = emptyDraft(scope, month);
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(gamedayStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > GAMEDAY_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== GAMEDAY_STORAGE_VERSION || record.house !== scope) return fallback;
    return {
      saved: true,
      draft: createGamedayDraft({
        house: scope,
        month,
        season: record.season,
        venueType: record.venueType,
        earlyMorning: record.earlyMorning,
        indoorOnly: record.indoorOnly,
        groupSize: record.groupSize,
        venueIds: record.venueIds,
        note: record.note,
      }),
    };
  } catch {
    return fallback;
  }
}

export function saveGamedayPlan(storage: GamedayStorage | null | undefined, draft: GamedayDraft): void {
  if (!storage) return;
  const clean = createGamedayDraft(draft);
  const payload = JSON.stringify(clean);
  if (payload.length > GAMEDAY_STORAGE_LIMIT) return;
  try {
    storage.setItem(gamedayStorageKey(clean.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetGamedayPlan(
  storage: GamedayStorage | null | undefined,
  house: unknown,
  month?: number | null,
): GamedayDraft {
  const scope = normalizeGamedayHouse(house);
  if (storage) {
    try {
      storage.removeItem(gamedayStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createGamedayDraft({ house: scope, month });
}

export function formatGamedaySheet(input: GamedayDraftInput = {}): string {
  const draft = createGamedayDraft(input);
  const kit = buildGamedayKit(draft.house, draft.groupSize, {
    earlyMorning: draft.earlyMorning,
    indoorOnly: draft.indoorOnly,
  });
  const season = GAMEDAY_SEASON_GUIDE[draft.season];
  const staging = gamedayStaging(draft.house);
  const lines: string[] = [
    GAMEDAY_SHEET_TITLE,
    GAMEDAY_HOUSE_LABEL[draft.house],
    '',
    GAMEDAY_TRAFFIC_TITLE,
    GAMEDAY_TRAFFIC_BODY,
    '',
    `Season: ${season.label} (${season.span})`,
    season.summary,
    `Venue type: ${GAMEDAY_VENUE_LABEL[draft.venueType]}`,
    `Early-morning team logistics: ${draft.earlyMorning ? 'on' : 'off'}`,
    `Indoor only: ${draft.indoorOnly ? 'on' : 'off'}`,
    `Group size: ${draft.groupSize}`,
    `Published overnight count: ${kit.sleepCap}`,
    '',
    'Packing checklist',
    ...kit.items,
    '',
    'House staging',
    staging.title,
    staging.intro,
    ...staging.cues,
    '',
    'Shortlist',
  ];
  if (draft.venueIds.length === 0) {
    lines.push('No venues saved on the shortlist yet.');
  } else {
    for (const id of draft.venueIds) {
      const item = GAMEDAY_VENUES.find((venueItem) => venueItem.id === id);
      if (!item) continue;
      lines.push(
        item.name,
        item.area,
        item.kindLabel,
        item.summary,
        item.note,
        venueSeasonNote(item, draft.season),
        `Map: ${item.mapUrl}`,
        '',
      );
    }
  }
  lines.push('', gamedayStayLine(draft.house), '', 'Note', draft.note || 'None yet.');
  return lines.join('\n').trim();
}

export function gamedayPublishedText(): string {
  const seasons = GAMEDAY_SEASONS.flatMap((season) => {
    const guide = GAMEDAY_SEASON_GUIDE[season];
    return [guide.label, guide.span, guide.summary, ...GAMEDAY_VENUES.map((item) => venueSeasonNote(item, season))];
  });
  const kits = GAMEDAY_HOUSES.flatMap((house) => [
    buildGamedayKit(house, GAMEDAY_DEFAULT_GROUP).items.join('\n'),
    buildGamedayKit(house, GAMEDAY_DEFAULT_GROUP, { earlyMorning: true, indoorOnly: true }).items.join('\n'),
    gamedayStagingText(house),
    gamedayStayLine(house),
  ]);
  const venueIds = GAMEDAY_VENUES.map((item) => item.id);
  return [
    GAMEDAY_TRAFFIC_NOTICE,
    GAMEDAY_SHEET_TITLE,
    GAMEDAY_INDOOR_LINE,
    EARLY_SHARED,
    ...Object.values(GAMEDAY_HOUSE_LABEL),
    ...Object.values(GAMEDAY_VENUE_LABEL),
    ...seasons,
    ...GAMEDAY_VENUES.flatMap((item) => [item.name, item.area, item.kindLabel, item.summary, item.note, item.query, item.mapUrl]),
    ...kits,
    ...GAMEDAY_HOUSES.map((house) =>
      formatGamedaySheet({
        house,
        month: 10,
        groupSize: GAMEDAY_DEFAULT_GROUP,
        venueIds,
        earlyMorning: true,
        indoorOnly: false,
      }),
    ),
  ].join('\n');
}
