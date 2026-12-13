/**
 * Teen and young-adult hangout, thrill, and canyon planner.
 *
 * House amenities are citations of `houseProfile`, `houseRules`, and `houseStay`.
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. Quiet hours come from
 * `quietHoursSentence` through `formatQuietClock`. The Sunday line is
 * `SUNDAY_HOURS_REMINDER`. Map links use `googleMapsSearchUrl`.
 *
 * Together is the River House and Utah Mountain Ranch. It does not speak for
 * the Lindon House. Pure functions never touch the DOM. Crew votes go through
 * a Storage-shaped adapter under `uml-teen-adventure-v1:<house>`.
 */

import { googleMapsSearchUrl, SUNDAY_HOURS_REMINDER } from './canyon-provisions';
import { formatQuietClock } from './gathering-layout';
import { houseProfile } from './house-catalog';
import { houseRules, quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export const TEEN_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type TeenHouse = (typeof TEEN_HOUSES)[number];

export const TEEN_SEASONS = ['winter_snow', 'summer_canyon', 'shoulder'] as const;
export type TeenSeason = (typeof TEEN_SEASONS)[number];

export const TEEN_VIBES = ['adrenaline', 'water_and_trails', 'house_hangout', 'valley_food_and_soda'] as const;
export type TeenCrewVibe = (typeof TEEN_VIBES)[number];
export const TEEN_VIBE_FILTERS = ['all', ...TEEN_VIBES] as const;
export type TeenVibe = (typeof TEEN_VIBE_FILTERS)[number];

export const TEEN_STORAGE_PREFIX = 'uml-teen-adventure-v1';
export const TEEN_STORAGE_VERSION = 1;
export const MAX_CREW_VOTES = 20;
export const MAX_CREW_NOTE = 280;
export const MAX_TEEN_STORAGE_CHARS = 12000;

export const CREW_PLAN_TITLE = 'Teen & Young-Adult Crew Plan';
export const COPY_CREW_PLAN_LABEL = 'Copy Crew Plan';
export const RESET_CREW_VOTES_LABEL = 'Reset Crew Votes';
export const TEEN_SUNDAY_NOTICE = SUNDAY_HOURS_REMINDER;
export const TEEN_CONFIRM_LINE =
  'Confirm live hours, waivers, and seasonal openings on the map search before you drive.';

export const TEEN_SEASON_LABEL: Record<TeenSeason, string> = {
  winter_snow: 'Winter Snow',
  summer_canyon: 'Summer Canyon',
  shoulder: 'Spring / Fall Shoulder',
};

export const TEEN_VIBE_LABEL: Record<TeenVibe, string> = {
  all: 'All',
  adrenaline: 'Adrenaline',
  water_and_trails: 'Water & Trails',
  house_hangout: 'House Hangout',
  valley_food_and_soda: 'Valley Food & Soda',
};

export const TEEN_HOUSE_LABEL: Record<TeenHouse, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River House + Utah Mountain Ranch',
};

const EXPECTED_QUIET_CLOCK = '10:00 PM \u2013 6:00 AM';

function assertQuietClock(): string {
  const clocks = (['river', 'ranch', 'lindon'] as const).map((id) => formatQuietClock(quietHoursSentence(id)));
  if (clocks.some((clock) => clock !== EXPECTED_QUIET_CLOCK)) {
    throw new Error('Published quiet hours clock drifted.');
  }
  return EXPECTED_QUIET_CLOCK;
}

export const TEEN_QUIET_CLOCK = assertQuietClock();

const SEASON_BY_MONTH: Readonly<Record<number, TeenSeason>> = {
  1: 'winter_snow',
  2: 'winter_snow',
  3: 'winter_snow',
  4: 'shoulder',
  5: 'shoulder',
  6: 'summer_canyon',
  7: 'summer_canyon',
  8: 'summer_canyon',
  9: 'shoulder',
  10: 'shoulder',
  11: 'shoulder',
  12: 'winter_snow',
};

const ALL_SEASONS: readonly TeenSeason[] = TEEN_SEASONS;
const EVERY_HOUSE: readonly HouseId[] = ['river', 'ranch', 'lindon'];

export type TeenStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type CrewVoteLog = {
  v: typeof TEEN_STORAGE_VERSION;
  house: TeenHouse;
  votes: Record<string, number>;
  mustDo: string[];
  note: string;
};

export type TeenPick = {
  id: string;
  title: string;
  vibe: TeenCrewVibe;
  seasons: readonly TeenSeason[];
  houses: readonly HouseId[];
  detail: string;
  lines: Partial<Record<TeenHouse, string>>;
  mapsQuery: string;
  mapsUrl: string;
};

export type TeenPickView = {
  id: string;
  title: string;
  vibe: TeenCrewVibe;
  vibeLabel: string;
  seasonLabel: string;
  blurb: string;
  mapsUrl: string;
  mapsQuery: string;
  votes: number;
  mustDo: boolean;
  inHouse: boolean;
};

export type VibeMixSegment = {
  vibe: TeenCrewVibe;
  label: string;
  count: number;
  votes: number;
  weight: number;
  width: number;
  tone: 'gold' | 'glacier';
};

export type TeenSummary = {
  shown: number;
  voteTotal: number;
  mustDoCount: number;
  topTitle: string | null;
  sleepLine: string;
  quietClock: string;
};

export type TeenGuideModel = {
  house: TeenHouse;
  houseLabel: string;
  season: TeenSeason;
  seasonLabel: string;
  vibe: TeenVibe;
  vibeLabel: string;
  sleeps: number;
  sleepLine: string;
  hangoutZone: string;
  safeUse: string | null;
  quietClock: string;
  quietReminder: string;
  sundayNotice: string;
  confirmLine: string;
  picks: readonly TeenPickView[];
  shortlist: readonly TeenPickView[];
  summary: TeenSummary;
  mix: readonly VibeMixSegment[];
  mixTitle: string;
  note: string;
  plan: string;
};

type PickSeed = Omit<TeenPick, 'mapsUrl'>;

type CrewLogInput = {
  house?: unknown;
  votes?: unknown;
  mustDo?: unknown;
  note?: unknown;
} | null | undefined;

type GuideInput = {
  house?: unknown;
  month?: number;
  season?: unknown;
  vibe?: unknown;
  log?: CrewVoteLog | null;
};

function mustAmenity(house: HouseId, pattern: RegExp): string {
  for (const group of houseProfile(house).amenityGroups) {
    const hit = group.items.find((item) => pattern.test(item));
    if (hit) return hit;
  }
  throw new Error(`${house} amenity missing.`);
}

function mustHighlight(house: HouseId, pattern: RegExp): string {
  const hit = houseProfile(house).highlights.find((item) => pattern.test(`${item.title}. ${item.detail}`));
  if (!hit) throw new Error(`${house} highlight missing.`);
  return `${hit.title}. ${hit.detail}`;
}

function mustNearby(name: string, pattern: RegExp): void {
  const hit = houseStay('river').nearby.find((place) => place.name === name);
  if (!hit || !pattern.test(`${hit.name} ${hit.note}`)) {
    throw new Error(`Published nearby note missing for ${name}.`);
  }
}

function ranchTubRule(): string {
  const text = houseRules('ranch').find((rule) => rule.id === 'tub')?.text.trim() ?? '';
  if (!/hot tub cover/i.test(text) || /\b(?:AM|PM)\b/.test(text) || text.includes(dollar())) {
    throw new Error('Ranch hot tub rule is missing or no longer guest-safe.');
  }
  return text;
}

function dollar(): string {
  return String.fromCharCode(36);
}

/** Regex source for a literal dollar sign. A raw `$` is an end anchor. */
function dollarSource(): string {
  return `\\${dollar()}`;
}

function listed(item: string): string {
  return `Listed: ${item}.`;
}

function canyonHop(noun: string): Partial<Record<TeenHouse, string>> {
  return {
    river: `A quick hop from the Vivian Park doorstep at the Provo Canyon River House for ${noun}.`,
    ranch: `A fast hop into Provo Canyon from Utah Mountain Ranch for ${noun}.`,
    lindon: `A canyon drive from the Lindon House for ${noun}. Confirm it is open before you leave.`,
    together: `A canyon hop from the River House at Vivian Park or from Utah Mountain Ranch for ${noun}.`,
  };
}

function valleyHop(noun: string): Partial<Record<TeenHouse, string>> {
  return {
    river: `A valley run down the canyon from the Provo Canyon River House for ${noun}.`,
    ranch: `A fast hop into Utah Valley from Utah Mountain Ranch for ${noun}.`,
    lindon: `The Lindon House is the closest Utah Valley doorstep for ${noun}.`,
    together: `A valley hop from the River House or from Utah Mountain Ranch for ${noun}.`,
  };
}

function makePick(seed: PickSeed): TeenPick {
  return { ...seed, mapsUrl: googleMapsSearchUrl(seed.mapsQuery) };
}

function buildTeenPicks(): readonly TeenPick[] {
  mustNearby('Sundance Mountain Resort', /Sundance Mountain Resort/);
  mustNearby('Provo River tubing and rafting', /High Country Adventure/);
  mustNearby('Provo River tubing and rafting', /Spring runoff can close tubing/i);
  mustNearby('Provo River Parkway', /Paved trail/);
  mustNearby('Stewart Falls', /Easy-moderate hike/i);
  mustNearby('Deer Creek Reservoir', /paddle boards/i);

  const riverFrontage = mustAmenity('river', /^Provo River frontage$/);
  const riverTub = mustAmenity('river', /^Hot tub$/);
  const riverSauna = mustAmenity('river', /^Barrel sauna$/);
  const riverGarage = mustAmenity('river', /^Heated game garage$/);
  const recWing = mustHighlight('river', /recreation wing/i);
  const garageHighlight = mustHighlight('river', /heated game garage/i);
  const soakHighlight = mustHighlight('river', /barrel sauna/i);
  const frontageHighlight = mustHighlight('river', /river frontage/i);
  const ranchGames = mustHighlight('ranch', /arcade cabinet/i);
  const ranchPergola = mustHighlight('ranch', /pergola/i);
  const ranchPool = mustAmenity('ranch', /^Pool table$/);
  const ranchArcade = mustAmenity('ranch', /Stand-up arcade/);
  const ranchTheater = mustAmenity('ranch', /Theater seating and a bar/);
  const ranchTubItem = mustAmenity('ranch', /Hot tub under a pergola/);
  const ranchYard = mustAmenity('ranch', /Fenced yard and lawn/);
  const lindonFire = mustAmenity('lindon', /^Stone fireplace$/);
  const lindonKitchen = mustAmenity('lindon', /^Full kitchen$/);
  const lindonCoffee = mustAmenity('lindon', /Coffee and tea station/);
  const lindonYard = mustAmenity('lindon', /^Fenced yard$/);
  const tubRule = ranchTubRule();
  const clock = TEEN_QUIET_CLOCK;

  const seeds: PickSeed[] = [
    {
      id: 'sundance-skiing',
      title: 'Sundance skiing',
      vibe: 'adrenaline',
      seasons: ['winter_snow'],
      houses: EVERY_HOUSE,
      mapsQuery: 'Sundance Mountain Resort Utah',
      detail: 'Sundance Mountain Resort skiing. Confirm the resort calendar, waivers, and seasonal opening before you drive.',
      lines: canyonHop('Sundance skiing'),
    },
    {
      id: 'sundance-night-skiing',
      title: 'Sundance night skiing',
      vibe: 'adrenaline',
      seasons: ['winter_snow'],
      houses: EVERY_HOUSE,
      mapsQuery: 'Sundance Mountain Resort night skiing Utah',
      detail: 'Sundance night skiing, when the resort posts a night session. Confirm the live calendar before you drive.',
      lines: canyonHop('Sundance night skiing'),
    },
    {
      id: 'sundance-ziptour',
      title: 'Sundance ZipTour',
      vibe: 'adrenaline',
      seasons: ['summer_canyon', 'shoulder'],
      houses: EVERY_HOUSE,
      mapsQuery: 'Sundance ZipTour Utah',
      detail: 'Sundance ZipTour. Seasonal. Confirm age rules, waivers, and whether the course is running before you drive.',
      lines: canyonHop('Sundance ZipTour'),
    },
    {
      id: 'sundance-lift-mtb',
      title: 'Sundance lift mountain biking',
      vibe: 'adrenaline',
      seasons: ['summer_canyon'],
      houses: EVERY_HOUSE,
      mapsQuery: 'Sundance Mountain Resort mountain biking Utah',
      detail: 'Sundance lift-served mountain biking. Seasonal. Confirm the bike park calendar before you drive.',
      lines: canyonHop('Sundance lift mountain biking'),
    },
    {
      id: 'provo-river-parkway',
      title: 'Provo River Parkway',
      vibe: 'water_and_trails',
      seasons: ['summer_canyon', 'shoulder'],
      houses: EVERY_HOUSE,
      mapsQuery: 'Provo River Parkway Utah',
      detail: 'Paved Provo River Parkway for bikes and walks. Confirm trail conditions before you drive.',
      lines: canyonHop('the paved Provo River Parkway'),
    },
    {
      id: 'provo-river-tubing',
      title: 'Provo River floating',
      vibe: 'water_and_trails',
      seasons: ['summer_canyon'],
      houses: EVERY_HOUSE,
      mapsQuery: 'High Country Adventure Provo River tubing Utah',
      detail:
        'Provo River floating and tubing with High Country Adventure. Spring runoff can close the float. Confirm with the outfitter before you drive.',
      lines: {
        river:
          'Tubes can finish at Vivian Park, a quick hop from the doorstep at the Provo Canyon River House. Spring runoff can close the float.',
        ranch:
          'A fast hop into Provo Canyon from Utah Mountain Ranch for Provo River floating. Spring runoff can close the float. Confirm the outfitter is running.',
        lindon:
          'A canyon drive from the Lindon House for Provo River floating. Spring runoff can close the float. Confirm the outfitter is running.',
        together:
          'Tubes can finish at Vivian Park near the River House, and Utah Mountain Ranch is a canyon hop away. Spring runoff can close the float.',
      },
    },
    {
      id: 'deer-creek-paddle',
      title: 'Deer Creek paddleboarding',
      vibe: 'water_and_trails',
      seasons: ['summer_canyon'],
      houses: EVERY_HOUSE,
      mapsQuery: 'Deer Creek Reservoir Utah',
      detail:
        'Deer Creek paddleboarding on the reservoir up Provo Canyon. Confirm seasonal rentals and water access before you drive.',
      lines: canyonHop('Deer Creek paddleboarding'),
    },
    {
      id: 'alpine-loop',
      title: 'Alpine Loop scenic overlook',
      vibe: 'water_and_trails',
      seasons: ['summer_canyon', 'shoulder'],
      houses: EVERY_HOUSE,
      mapsQuery: 'Alpine Loop scenic overlook Utah',
      detail: 'Alpine Loop scenic overlook. The mountain road is seasonal. Confirm it is open before you drive.',
      lines: canyonHop('the Alpine Loop scenic overlook'),
    },
    {
      id: 'stewart-falls',
      title: 'Stewart Falls hike',
      vibe: 'water_and_trails',
      seasons: ['summer_canyon', 'shoulder'],
      houses: EVERY_HOUSE,
      mapsQuery: 'Stewart Falls Sundance Utah',
      detail:
        'Stewart Falls hike near Sundance, an easy-moderate walk to a two-tier waterfall. Confirm trail conditions before you drive.',
      lines: canyonHop('the Stewart Falls hike'),
    },
    {
      id: 'utah-valley-climbing',
      title: 'Utah Valley indoor climbing',
      vibe: 'adrenaline',
      seasons: ALL_SEASONS,
      houses: EVERY_HOUSE,
      mapsQuery: 'indoor climbing gym Orem Provo Utah',
      detail: 'Utah Valley indoor climbing gyms in Orem and Provo. Confirm waivers and age rules at the gym before you drive.',
      lines: valleyHop('indoor climbing in Orem and Provo'),
    },
    {
      id: 'utah-valley-bowling',
      title: 'Utah Valley bowling',
      vibe: 'valley_food_and_soda',
      seasons: ALL_SEASONS,
      houses: EVERY_HOUSE,
      mapsQuery: 'bowling alley Orem Provo Utah',
      detail: 'Bowling in Orem and Provo. Confirm lane availability before you drive.',
      lines: valleyHop('bowling in Orem and Provo'),
    },
    {
      id: 'utah-craft-soda',
      title: 'Craft soda and taco run',
      vibe: 'valley_food_and_soda',
      seasons: ALL_SEASONS,
      houses: EVERY_HOUSE,
      mapsQuery: 'craft soda Utah Valley',
      detail: 'Utah craft-soda drive-thrus and taco runs in Utah Valley. Confirm the shop is open before you drive.',
      lines: valleyHop('Utah craft-soda drive-thrus and taco runs'),
    },
    {
      id: 'provo-center-cafes',
      title: 'BYU and Center Street cafes',
      vibe: 'valley_food_and_soda',
      seasons: ALL_SEASONS,
      houses: EVERY_HOUSE,
      mapsQuery: 'Provo Center Street cafes Utah',
      detail: 'BYU and Provo Center Street cafes. Confirm the cafe is open before you leave.',
      lines: valleyHop('BYU and Provo Center Street cafes'),
    },
    {
      id: 'river-rec-wing',
      title: 'Recreation Wing',
      vibe: 'house_hangout',
      seasons: ALL_SEASONS,
      houses: ['river'],
      mapsQuery: 'Vivian Park Provo Canyon Utah',
      detail: `Recreation Wing (Rec Wing) hangout space at the Provo Canyon River House. ${recWing}`,
      lines: {
        river: `${listed(riverGarage)} The Recreation Wing is the indoor teen hangout, separate from the heated game garage.`,
        together: `River House Recreation Wing (Rec Wing) for the reunion crew. ${recWing}`,
      },
    },
    {
      id: 'river-game-garage',
      title: 'Heated game garage',
      vibe: 'house_hangout',
      seasons: ALL_SEASONS,
      houses: ['river'],
      mapsQuery: 'Vivian Park Provo Canyon Utah',
      detail: `Heated game garage for games and river gear. ${garageHighlight}`,
      lines: {
        river: listed(riverGarage),
        together: `River House heated game garage at the Vivian Park doorstep. ${listed(riverGarage)}`,
      },
    },
    {
      id: 'river-soak',
      title: 'Hot tub and barrel sauna',
      vibe: 'house_hangout',
      seasons: ALL_SEASONS,
      houses: ['river'],
      mapsQuery: 'Vivian Park Provo Canyon Utah',
      detail: `Hot tub and barrel sauna outside at the Provo Canyon River House. ${soakHighlight} Adults stay with the crew. Keep the hot tub cover on when nobody is in the water. Give the barrel sauna time to warm, keep the door closed while it heats, sit on a towel, drink water, and step out while you still feel well. Quiet hours ${clock}.`,
      lines: {
        river: `${listed(riverTub)} ${listed(riverSauna)} ${listed(riverFrontage)} ${frontageHighlight}`,
        together: `River House hot tub and barrel sauna at the Vivian Park doorstep. ${listed(riverTub)} ${listed(riverSauna)} ${listed(riverFrontage)}`,
      },
    },
    {
      id: 'ranch-game-room',
      title: 'Game room',
      vibe: 'house_hangout',
      seasons: ALL_SEASONS,
      houses: ['ranch'],
      mapsQuery: 'Utah Mountain Ranch Utah',
      detail: `Dedicated game room with a pool table, arcade cabinet, theater seating, and a bar. ${ranchGames}`,
      lines: {
        ranch: `${listed(ranchPool)} ${listed(ranchArcade)} ${listed(ranchTheater)}`,
        together: `Utah Mountain Ranch game room with a pool table, arcade cabinet, theater seating, and a bar. ${ranchGames}`,
      },
    },
    {
      id: 'ranch-yard',
      title: 'Fenced yard lawn games',
      vibe: 'house_hangout',
      seasons: ALL_SEASONS,
      houses: ['ranch'],
      mapsQuery: 'Utah Mountain Ranch Utah',
      detail: 'Fenced yard and lawn for lawn games. Close the gate when the crew heads out.',
      lines: {
        ranch: listed(ranchYard),
        together: `Utah Mountain Ranch fenced yard and lawn for lawn games. ${listed(ranchYard)}`,
      },
    },
    {
      id: 'ranch-pergola',
      title: 'Pergola hot tub',
      vibe: 'house_hangout',
      seasons: ALL_SEASONS,
      houses: ['ranch'],
      mapsQuery: 'Utah Mountain Ranch Utah',
      detail: `Pergola hot tub at Utah Mountain Ranch. ${ranchPergola} ${tubRule} Quiet hours ${clock}.`,
      lines: {
        ranch: listed(ranchTubItem),
        together: `Utah Mountain Ranch pergola hot tub. ${listed(ranchTubItem)} ${tubRule}`,
      },
    },
    {
      id: 'lindon-hearth',
      title: 'Stone-fireplace living room',
      vibe: 'house_hangout',
      seasons: ALL_SEASONS,
      houses: ['lindon'],
      mapsQuery: 'Lindon Utah',
      detail: 'Stone-fireplace living room hangout at the Lindon House.',
      lines: {
        lindon: listed(lindonFire),
      },
    },
    {
      id: 'lindon-kitchen',
      title: 'Kitchen and coffee station',
      vibe: 'house_hangout',
      seasons: ALL_SEASONS,
      houses: ['lindon'],
      mapsQuery: 'Lindon Utah',
      detail: 'Kitchen and coffee station for late snacks and a morning mug.',
      lines: {
        lindon: `${listed(lindonKitchen)} ${listed(lindonCoffee)}`,
      },
    },
    {
      id: 'lindon-yard',
      title: 'Fenced yard',
      vibe: 'house_hangout',
      seasons: ALL_SEASONS,
      houses: ['lindon'],
      mapsQuery: 'Lindon Utah',
      detail: 'Fenced yard hangout. Close the gate when the crew heads out.',
      lines: {
        lindon: listed(lindonYard),
      },
    },
  ];

  return seeds.map(makePick);
}

export const TEEN_PICKS: readonly TeenPick[] = buildTeenPicks();

export function isTeenHouse(value: unknown): value is TeenHouse {
  return typeof value === 'string' && (TEEN_HOUSES as readonly string[]).includes(value);
}

export function resolveTeenHouse(value: unknown): TeenHouse {
  return isTeenHouse(value) ? value : 'together';
}

/** December through March are winter snow. June through August are summer canyon. April, May, and September through November are shoulder. Anything else is shoulder. */
export function seasonFromMonth(month?: number): TeenSeason {
  if (typeof month !== 'number' || !Number.isInteger(month)) return 'shoulder';
  return SEASON_BY_MONTH[month] ?? 'shoulder';
}

export function resolveTeenSeason(value: unknown, month?: number): TeenSeason {
  if (value === 'winter_snow' || value === 'summer_canyon' || value === 'shoulder') return value;
  return seasonFromMonth(month);
}

export function resolveTeenVibe(value: unknown): TeenVibe {
  if (
    value === 'all' ||
    value === 'adrenaline' ||
    value === 'water_and_trails' ||
    value === 'house_hangout' ||
    value === 'valley_food_and_soda'
  ) {
    return value;
  }
  return 'all';
}

export function teenSleeps(house: TeenHouse): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

export function teenSleepLine(house: TeenHouse): string {
  const count = teenSleeps(house);
  if (house === 'together') {
    return `The reunion basecamp sleeps ${count} across the River House and Utah Mountain Ranch.`;
  }
  return `${TEEN_HOUSE_LABEL[house]} sleeps ${count}.`;
}

export function teenQuietClock(house: TeenHouse): string {
  const ids: readonly HouseId[] = house === 'together' ? ['river', 'ranch'] : [house];
  const clocks = [...new Set(ids.map((id) => formatQuietClock(quietHoursSentence(id))).filter((clock) => clock.length > 0))];
  if (clocks.length === 1) return clocks[0] ?? TEEN_QUIET_CLOCK;
  if (clocks.length === 0) return TEEN_QUIET_CLOCK;
  return clocks.join('; ');
}

export function teenQuietReminder(house: TeenHouse): string {
  return `Quiet hours ${teenQuietClock(house)}. Keep voices down in the hangout and on the grounds.`;
}

export function teenSafeUse(house: TeenHouse): string | null {
  const clock = teenQuietClock(house);
  const rule = ranchTubRule();
  if (house === 'lindon') return null;
  if (house === 'river') {
    return `Adults stay with the crew at the hot tub and barrel sauna. Keep the hot tub cover on when nobody is in the water. Give the barrel sauna time to warm, keep the door closed while it heats, sit on a towel, drink water, and step out while you still feel well. Quiet hours ${clock}.`;
  }
  if (house === 'ranch') {
    return `Adults stay with the crew at the pergola hot tub. ${rule} Quiet hours ${clock}.`;
  }
  return `River House: adults stay with the crew at the hot tub and barrel sauna. Keep the cover on when nobody is in the water, give the barrel sauna time to warm, sit on a towel, and step out while you still feel well. Utah Mountain Ranch: pergola hot tub. ${rule} Quiet hours ${clock}.`;
}

export function teenHangoutZone(house: TeenHouse): string {
  const riverFrontage = mustAmenity('river', /^Provo River frontage$/);
  if (house === 'river') {
    return `Teen hangout basecamp at the Provo Canyon River House: Recreation Wing (Rec Wing) at the Vivian Park doorstep on the Provo River, heated game garage, hot tub, and barrel sauna. ${listed(riverFrontage)}`;
  }
  if (house === 'ranch') {
    return 'Teen hangout basecamp at Utah Mountain Ranch: game room with a pool table, arcade cabinet, theater seating, and a bar, fenced yard and lawn for lawn games, and a pergola hot tub.';
  }
  if (house === 'lindon') {
    return 'Teen hangout basecamp at the Lindon House: stone-fireplace living room, kitchen and coffee station, and fenced yard.';
  }
  return `Dual-house reunion teen basecamp for the River House and Utah Mountain Ranch. Recreation Wing (Rec Wing), heated game garage, hot tub, and barrel sauna at the Vivian Park doorstep, with Provo River frontage at the River House. Utah Mountain Ranch adds a game room with a pool table, arcade cabinet, theater seating, and a bar, a fenced yard and lawn for lawn games, and a pergola hot tub.`;
}

export function teenStorageKey(house: TeenHouse): string {
  return `${TEEN_STORAGE_PREFIX}:${house}`;
}

export function picksForHouse(house: TeenHouse): TeenPick[] {
  const resolved = resolveTeenHouse(house);
  return TEEN_PICKS.filter((pick) => {
    if (resolved === 'together') return pick.houses.includes('river') || pick.houses.includes('ranch');
    return pick.houses.includes(resolved);
  });
}

export function picksFor(query?: { house?: unknown; season?: unknown; vibe?: unknown; month?: number }): TeenPick[] {
  const house = resolveTeenHouse(query?.house);
  const season = query?.season == null ? seasonFromMonth(query?.month) : resolveTeenSeason(query.season, query?.month);
  const vibe = resolveTeenVibe(query?.vibe);
  return picksForHouse(house).filter((pick) => {
    if (!pick.seasons.includes(season)) return false;
    if (vibe !== 'all' && pick.vibe !== vibe) return false;
    return true;
  });
}

export function teenPickBlurb(pick: TeenPick, house: TeenHouse): string {
  const line = pick.lines[house] ?? '';
  return [pick.detail, line].filter((part) => part.trim().length > 0).join(' ');
}

export function teenSeasonBadge(seasons: readonly TeenSeason[]): string {
  if (seasons.length === TEEN_SEASONS.length) return 'All seasons';
  return seasons.map((season) => TEEN_SEASON_LABEL[season]).join(' · ');
}

export function teenVoteLabel(votes: number): string {
  const count = clampVote(votes);
  return count === 1 ? '1 vote' : `${count} votes`;
}

export function clampVote(value: unknown): number {
  const numeric =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(numeric)) return 0;
  return Math.min(MAX_CREW_VOTES, Math.max(0, Math.trunc(numeric)));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function scrubPattern(source: string, flags: string): RegExp {
  return new RegExp(source, flags);
}

export function scrubCrewNote(input: unknown): string {
  if (typeof input !== 'string') return '';
  let text = input.replace(/[\u0000-\u001F\u007F]/g, ' ');
  const money = dollarSource();
  const patterns = [
    scrubPattern('[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}', 'gi'),
    scrubPattern('\\(\\s*\\d{3}\\s*\\)\\s*\\d{3}[-.\\s]\\d{4}', 'g'),
    scrubPattern('\\b\\d{3}[-.\\s]\\d{3}[-.\\s]\\d{4}\\b', 'g'),
    scrubPattern('\\b801\\d{7}\\b', 'g'),
    scrubPattern(`${money}\\s?\\d[\\d,]*(?:\\.\\d{2})?`, 'g'),
    scrubPattern(money, 'g'),
    scrubPattern('\\b(?:wi-?fi|wifi)\\s+passwords?\\s*(?:is|:)?\\s*\\S+', 'gi'),
    scrubPattern('\\b(?:wi-?fi|wifi)\\b', 'gi'),
    scrubPattern('\\bpasswords?\\s*(?:is|:)?\\s*\\S+', 'gi'),
    scrubPattern('\\bdoor\\s*codes?\\s*(?:is|:)?\\s*\\S+', 'gi'),
    scrubPattern('\\bcodes?\\s*[#:]?\\s*\\d{3,8}\\b', 'gi'),
    scrubPattern('\\b(?:book now|instantly book|instant book|pay now|we will charge)\\b', 'gi'),
  ];
  for (const pattern of patterns) text = text.replace(pattern, ' ');
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_CREW_NOTE);
}

export function emptyCrewLog(house: TeenHouse): CrewVoteLog {
  return { v: TEEN_STORAGE_VERSION, house: resolveTeenHouse(house), votes: {}, mustDo: [], note: '' };
}

function normalizeLog(house: TeenHouse, log: CrewLogInput): CrewVoteLog {
  const resolved = resolveTeenHouse(house);
  if (log && log.house !== undefined && log.house !== resolved) return emptyCrewLog(resolved);
  const allowed = new Set(picksForHouse(resolved).map((pick) => pick.id));
  const votes: Record<string, number> = {};
  if (isPlainObject(log?.votes)) {
    for (const [id, value] of Object.entries(log.votes)) {
      if (!allowed.has(id)) continue;
      const next = clampVote(value);
      if (next > 0) votes[id] = next;
    }
  }
  const mustDo: string[] = [];
  const rawMust = Array.isArray(log?.mustDo) ? log.mustDo : [];
  for (const item of rawMust) {
    if (typeof item !== 'string' || !allowed.has(item) || mustDo.includes(item)) continue;
    mustDo.push(item);
  }
  return {
    v: TEEN_STORAGE_VERSION,
    house: resolved,
    votes,
    mustDo,
    note: scrubCrewNote(log?.note),
  };
}

export function applyCrewVote(log: CrewVoteLog, id: string, value: unknown): CrewVoteLog {
  const house = resolveTeenHouse(log?.house);
  const normalized = normalizeLog(house, log);
  if (!picksForHouse(house).some((pick) => pick.id === id)) return normalized;
  const next = clampVote(value);
  const votes = { ...normalized.votes };
  if (next <= 0) delete votes[id];
  else votes[id] = next;
  return { ...normalized, votes };
}

export function upvotePick(log: CrewVoteLog, id: string): CrewVoteLog {
  const house = resolveTeenHouse(log?.house);
  const normalized = normalizeLog(house, log);
  const current = normalized.votes[id] ?? 0;
  if (current >= MAX_CREW_VOTES) return normalized;
  return applyCrewVote(normalized, id, current + 1);
}

export function toggleMustDo(log: CrewVoteLog, id: string): CrewVoteLog {
  const house = resolveTeenHouse(log?.house);
  const normalized = normalizeLog(house, log);
  if (!picksForHouse(house).some((pick) => pick.id === id)) return normalized;
  const mustDo = normalized.mustDo.includes(id)
    ? normalized.mustDo.filter((item) => item !== id)
    : [...normalized.mustDo, id];
  return { ...normalized, mustDo };
}

export function setCrewNote(log: CrewVoteLog, note: string): CrewVoteLog {
  const house = resolveTeenHouse(log?.house);
  const normalized = normalizeLog(house, log);
  return { ...normalized, note: scrubCrewNote(note) };
}

export function loadCrewLog(storage: TeenStorage | null | undefined, house: TeenHouse): CrewVoteLog {
  const resolved = resolveTeenHouse(house);
  const fallback = emptyCrewLog(resolved);
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(teenStorageKey(resolved));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > MAX_TEEN_STORAGE_CHARS) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return fallback;
    if (parsed.v !== TEEN_STORAGE_VERSION || parsed.house !== resolved) return fallback;
    return normalizeLog(resolved, {
      house: parsed.house,
      votes: parsed.votes,
      mustDo: parsed.mustDo,
      note: parsed.note,
    });
  } catch {
    return fallback;
  }
}

export function saveCrewLog(storage: TeenStorage | null | undefined, log: CrewVoteLog): void {
  if (!storage) return;
  const normalized = normalizeLog(resolveTeenHouse(log?.house), log);
  const payload = JSON.stringify({
    v: TEEN_STORAGE_VERSION,
    house: normalized.house,
    votes: normalized.votes,
    mustDo: normalized.mustDo,
    note: normalized.note,
  });
  try {
    storage.setItem(teenStorageKey(normalized.house), payload);
  } catch {
    // The on-screen shortlist still works when storage is blocked or full.
  }
}

export function resetCrewLog(storage: TeenStorage | null | undefined, house: TeenHouse): CrewVoteLog {
  const fresh = emptyCrewLog(house);
  if (!storage) return fresh;
  try {
    storage.removeItem(teenStorageKey(fresh.house));
  } catch {
    // A failed delete still clears the screen.
  }
  return fresh;
}

function toView(pick: TeenPick, house: TeenHouse, log: CrewVoteLog): TeenPickView {
  return {
    id: pick.id,
    title: pick.title,
    vibe: pick.vibe,
    vibeLabel: TEEN_VIBE_LABEL[pick.vibe],
    seasonLabel: teenSeasonBadge(pick.seasons),
    blurb: teenPickBlurb(pick, house),
    mapsUrl: pick.mapsUrl,
    mapsQuery: pick.mapsQuery,
    votes: log.votes[pick.id] ?? 0,
    mustDo: log.mustDo.includes(pick.id),
    inHouse: pick.vibe === 'house_hangout',
  };
}

export function vibeMix(house: TeenHouse, season: TeenSeason, log: CrewVoteLog): VibeMixSegment[] {
  const picks = picksFor({ house, season, vibe: 'all' });
  const rows = TEEN_VIBES.map((vibe) => {
    const mine = picks.filter((pick) => pick.vibe === vibe);
    const votes = mine.reduce((sum, pick) => sum + (log.votes[pick.id] ?? 0), 0);
    const tone: VibeMixSegment['tone'] = vibe === 'adrenaline' || vibe === 'house_hangout' ? 'gold' : 'glacier';
    return {
      vibe,
      label: TEEN_VIBE_LABEL[vibe],
      count: mine.length,
      votes,
      weight: mine.length + votes,
      width: 0,
      tone,
    };
  });
  const total = rows.reduce((sum, row) => sum + row.weight, 0);
  return rows.map((row) => ({ ...row, width: total > 0 ? (row.weight / total) * 100 : 0 }));
}

export function vibeMixTitle(segments: readonly VibeMixSegment[]): string {
  const parts = segments.map((segment) => `${segment.count} ${segment.label} (${segment.votes} votes)`);
  return `Crew vibe breakdown. ${parts.join(', ')}.`;
}

function shortlistFor(house: TeenHouse, log: CrewVoteLog): TeenPickView[] {
  return picksForHouse(house)
    .filter((pick) => (log.votes[pick.id] ?? 0) > 0 || log.mustDo.includes(pick.id))
    .sort((a, b) => {
      const aMust = log.mustDo.includes(a.id) ? 1 : 0;
      const bMust = log.mustDo.includes(b.id) ? 1 : 0;
      if (aMust !== bMust) return bMust - aMust;
      const aVotes = log.votes[a.id] ?? 0;
      const bVotes = log.votes[b.id] ?? 0;
      if (aVotes !== bVotes) return bVotes - aVotes;
      return a.title.localeCompare(b.title);
    })
    .map((pick) => toView(pick, house, log));
}

function renderPlan(model: Omit<TeenGuideModel, 'plan' | 'summary' | 'mix' | 'mixTitle'> & { summary: TeenSummary }): string {
  const lines = [
    CREW_PLAN_TITLE,
    model.houseLabel,
    model.sleepLine,
    `Season on screen: ${model.seasonLabel}`,
    `Vibe on screen: ${model.vibeLabel}`,
    '',
    'Hangout zone',
    model.hangoutZone,
  ];
  if (model.safeUse) lines.push('', 'Safe use', model.safeUse);
  lines.push('', 'Crew shortlist');
  if (model.shortlist.length === 0) {
    lines.push('No crew votes yet.');
  } else {
    for (const pick of model.shortlist) {
      const flag = pick.mustDo ? 'Must-do' : 'Voted';
      lines.push(`- ${flag} · ${teenVoteLabel(pick.votes)} · ${pick.title}`);
      lines.push(`  ${pick.vibeLabel} · ${pick.seasonLabel}`);
      lines.push(`  ${pick.blurb}`);
      lines.push(`  Map: ${pick.mapsUrl}`);
    }
  }
  if (model.note) lines.push('', 'Crew note', model.note);
  lines.push(
    '',
    'Before you drive',
    model.confirmLine,
    model.sundayNotice,
    '',
    model.quietReminder,
    '',
    `Crew votes: ${model.summary.voteTotal}. Must-dos: ${model.summary.mustDoCount}.`,
  );
  return lines.join('\n');
}

export function buildTeenGuide(input?: GuideInput): TeenGuideModel {
  const house = resolveTeenHouse(input?.house);
  const season = input?.season == null ? seasonFromMonth(input?.month) : resolveTeenSeason(input.season, input?.month);
  const vibe = resolveTeenVibe(input?.vibe);
  const log = normalizeLog(house, input?.log ?? emptyCrewLog(house));
  const visible = picksFor({ house, season, vibe }).map((pick) => toView(pick, house, log));
  const shortlist = shortlistFor(house, log);
  const summary: TeenSummary = {
    shown: visible.length,
    voteTotal: Object.values(log.votes).reduce((sum, count) => sum + count, 0),
    mustDoCount: log.mustDo.length,
    topTitle: shortlist[0]?.title ?? null,
    sleepLine: teenSleepLine(house),
    quietClock: teenQuietClock(house),
  };
  const mix = vibeMix(house, season, log);
  const draft = {
    house,
    houseLabel: TEEN_HOUSE_LABEL[house],
    season,
    seasonLabel: TEEN_SEASON_LABEL[season],
    vibe,
    vibeLabel: TEEN_VIBE_LABEL[vibe],
    sleeps: teenSleeps(house),
    sleepLine: summary.sleepLine,
    hangoutZone: teenHangoutZone(house),
    safeUse: teenSafeUse(house),
    quietClock: summary.quietClock,
    quietReminder: teenQuietReminder(house),
    sundayNotice: TEEN_SUNDAY_NOTICE,
    confirmLine: TEEN_CONFIRM_LINE,
    picks: visible,
    shortlist,
    summary,
    note: log.note,
  };
  return { ...draft, mix, mixTitle: vibeMixTitle(mix), plan: renderPlan(draft) };
}

export function formatCrewPlan(input?: GuideInput): { title: typeof CREW_PLAN_TITLE; text: string; picks: readonly TeenPickView[] } {
  const model = buildTeenGuide(input);
  return { title: CREW_PLAN_TITLE, text: model.plan, picks: model.shortlist };
}

function copyRules(): ReadonlyArray<{ id: string; pattern: RegExp }> {
  return [
    { id: 'price', pattern: scrubPattern(dollarSource(), '') },
    { id: 'phone-801', pattern: /801-/ },
    { id: 'phone-435', pattern: /435-/ },
    { id: 'phone', pattern: /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/ },
    { id: 'email', pattern: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i },
    { id: 'door-code', pattern: /\bdoor\s*codes?\b/i },
    { id: 'wifi', pattern: /\bwi-?fi\b/i },
    { id: 'password', pattern: /\bpassword\b/i },
    { id: 'book-now', pattern: /\bbook now\b/i },
    { id: 'instantly-book', pattern: /\binstantly book\b/i },
    { id: 'instant-book', pattern: /\binstant book\b/i },
    { id: 'pay-now', pattern: /\bpay now\b/i },
    { id: 'charge', pattern: /\bwe will charge\b/i },
    { id: 'star-rating', pattern: /\bstar rating\b/i },
    { id: 'stars', pattern: /\b\d(?:\.\d)?\s*stars?\b/i },
    { id: 'slash-rating', pattern: /\b\d(?:\.\d)?\s*\/\s*5\b/ },
    { id: 'rated', pattern: /\brated\b/i },
    { id: 'review-score', pattern: /\breview score\b/i },
    { id: 'fee', pattern: /\bfees?\b/i },
    { id: 'weight', pattern: /\b\d+\s*(?:lb|lbs|pounds|kg)\b/i },
    { id: 'age-number', pattern: /\b(?:ages?|minimum age)\s+\d+/i },
    {
      id: 'street-address',
      pattern: /\b\d{2,5}\s+[A-Za-z0-9.'-]+\s+(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Circle|Cir|Court|Ct|Way|Boulevard|Blvd)\b/,
    },
  ];
}

export function teenCopyViolations(text: string): string[] {
  return copyRules().filter((rule) => rule.pattern.test(text)).map((rule) => rule.id);
}

export function teenHoursLeaks(text: string): string[] {
  const stripped = text.split(TEEN_QUIET_CLOCK).join(' ');
  const leaks: string[] = [];
  if (/\b\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)\b/i.test(stripped)) leaks.push('clock');
  if (/\b(?:open daily|business hours|hours of operation)\b/i.test(stripped)) leaks.push('business-hours');
  if (/\b(?:monday|tuesday|wednesday|thursday|friday|saturday)\b/i.test(stripped)) leaks.push('weekday');
  return leaks;
}

export function teenAmenityLeaks(house: TeenHouse, text: string): string[] {
  const leaks: string[] = [];
  const check = (id: string, pattern: RegExp) => {
    if (pattern.test(text)) leaks.push(id);
  };
  check('ev', /\bEV\s+chargers?\b/i);
  check('off-brief', /harcliff|aquatics|flowrider|lazy river/i);
  if (house !== 'lindon') check('lindon', /\blindon\b/i);
  if (house === 'river') {
    check('fenced-yard', /fenced\s+yard/i);
    check('pool-table', /pool\s+table/i);
    check('arcade', /\barcade\b/i);
  }
  if (house === 'ranch' || house === 'lindon') {
    check('sauna', /\bsauna\b/i);
    check('riverfront', /river\s*frontage|riverfront/i);
    check('vivian', /Vivian Park/i);
  }
  if (house === 'lindon') {
    check('hot-tub', /hot\s+tub/i);
    check('pool-table', /pool\s+table/i);
    check('arcade', /\barcade\b/i);
  }
  return leaks;
}

export function teenRequiredGaps(house: TeenHouse, text: string): string[] {
  const gaps: string[] = [];
  const need = (id: string, pattern: RegExp) => {
    if (!pattern.test(text)) gaps.push(id);
  };
  if (!text.includes(TEEN_QUIET_CLOCK)) gaps.push('quiet-clock');
  if (!text.includes(TEEN_SUNDAY_NOTICE)) gaps.push('sunday');
  if (!text.includes(String(teenSleeps(house)))) gaps.push('sleeps');
  if (house === 'river' || house === 'together') {
    need('rec-wing', /Rec(?:reation)? Wing/);
    need('game-garage', /heated game garage/i);
    need('hot-tub', /hot tub/i);
    need('barrel-sauna', /barrel sauna/i);
    need('vivian', /Vivian Park/);
    need('frontage', /Provo River frontage/);
  }
  if (house === 'ranch' || house === 'together') {
    need('pool-table', /pool table/i);
    need('arcade', /arcade cabinet/i);
    need('pergola-tub', /pergola hot tub/i);
    need('fenced-yard', /fenced yard/i);
    need('lawn-games', /lawn games/i);
  }
  if (house === 'lindon') {
    need('fireplace', /stone-fireplace|stone fireplace/i);
    need('coffee', /coffee station/i);
    need('yard', /fenced yard/i);
    need('lindon-house', /Lindon House/);
  }
  if (house === 'together') need('dual-basecamp', /Dual-house reunion teen basecamp/);
  return gaps;
}

function votedLog(house: TeenHouse): CrewVoteLog {
  let log = emptyCrewLog(house);
  for (const pick of picksForHouse(house)) {
    log = toggleMustDo(applyCrewVote(log, pick.id, MAX_CREW_VOTES), pick.id);
  }
  return setCrewNote(log, 'Helmets and water bottles for the day.');
}

type TextChunk = { label: string; text: string };

function teenChunks(house: TeenHouse): TextChunk[] {
  const chunks: TextChunk[] = [
    { label: 'hangout', text: teenHangoutZone(house) },
    { label: 'sleep', text: teenSleepLine(house) },
    { label: 'quiet', text: teenQuietReminder(house) },
    { label: 'sunday', text: TEEN_SUNDAY_NOTICE },
    { label: 'confirm', text: TEEN_CONFIRM_LINE },
  ];
  const safe = teenSafeUse(house);
  if (safe) chunks.push({ label: 'safe-use', text: safe });
  for (const pick of picksForHouse(house)) {
    chunks.push({
      label: pick.id,
      text: [pick.title, teenPickBlurb(pick, house), pick.mapsQuery, pick.mapsUrl, teenSeasonBadge(pick.seasons)].join('\n'),
    });
  }
  const empty = emptyCrewLog(house);
  const voted = votedLog(house);
  for (const season of TEEN_SEASONS) {
    for (const vibe of TEEN_VIBE_FILTERS) {
      chunks.push({
        label: `${season}/${vibe}/empty-plan`,
        text: formatCrewPlan({ house, season, vibe, log: empty }).text,
      });
      chunks.push({
        label: `${season}/${vibe}/voted-plan`,
        text: formatCrewPlan({ house, season, vibe, log: voted }).text,
      });
    }
  }
  return chunks;
}

export function teenGuideViolations(house: TeenHouse): string[] {
  const resolved = resolveTeenHouse(house);
  const chunks = teenChunks(resolved);
  const hits: string[] = [];
  for (const chunk of chunks) {
    for (const id of teenCopyViolations(chunk.text)) hits.push(`${chunk.label}:copy:${id}`);
    for (const id of teenAmenityLeaks(resolved, chunk.text)) hits.push(`${chunk.label}:amenity:${id}`);
    for (const id of teenHoursLeaks(chunk.text)) hits.push(`${chunk.label}:hours:${id}`);
  }
  const all = chunks.map((chunk) => chunk.text).join('\n');
  for (const id of teenRequiredGaps(resolved, all)) hits.push(`missing:${id}`);
  return hits;
}

function assertTeenCatalog(): void {
  const ids = TEEN_PICKS.map((pick) => pick.id);
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate teen pick id.');
  for (const pick of TEEN_PICKS) {
    if (pick.seasons.length === 0 || pick.houses.length === 0) throw new Error(`${pick.id} is missing a season or house.`);
    if (!pick.mapsUrl.startsWith('https://www.google.com/maps/search/?api=1&query=')) {
      throw new Error(`${pick.id} map link is not a Google Maps search.`);
    }
    const audiences: TeenHouse[] = [...pick.houses];
    if ((pick.houses.includes('river') || pick.houses.includes('ranch')) && !audiences.includes('together')) {
      audiences.push('together');
    }
    for (const house of audiences) {
      if (!pick.lines[house]?.trim()) throw new Error(`${pick.id} is missing a ${house} line.`);
    }
  }
  for (const house of TEEN_HOUSES) {
    const hits = teenGuideViolations(house);
    if (hits.length > 0) throw new Error(`Teen adventure guide failed ${house}: ${hits.join(', ')}`);
  }
}

assertTeenCatalog();
