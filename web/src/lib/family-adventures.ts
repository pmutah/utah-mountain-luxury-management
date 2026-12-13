import { CANYON_LIVE_PORTALS, CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';
import { venueById } from './venue-matrix';

/**
 * Age-grouped Utah days for a multi-generational stay.
 *
 * Drive minutes come from the canyon pins and the published travel rows.
 * Timpanogos Cave has no pin of its own, so its minute is the venue catalog's
 * composed American Fork figure. Evenings exist only when this house's
 * published amenities include them.
 */

export const AGE_GROUPS = ['toddlers', 'kids', 'teens', 'adults', 'grandparents'] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export const FAMILY_SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;
export type FamilySeason = (typeof FAMILY_SEASONS)[number];

export const EXERTIONS = ['stroll', 'easy', 'moderate', 'active'] as const;
export type Exertion = (typeof EXERTIONS)[number];

export type AdventureKind = 'outing' | 'at-home';
export type DaySlot = 'morning' | 'afternoon' | 'evening';

export const AGE_LABEL: Record<AgeGroup, string> = {
  toddlers: 'Toddlers',
  kids: 'Kids',
  teens: 'Teens',
  adults: 'Adults',
  grandparents: 'Grandparents',
};

export const SEASON_LABEL: Record<FamilySeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
};

export const EXERTION_LABEL: Record<Exertion, string> = {
  stroll: 'Stroll',
  easy: 'Easy',
  moderate: 'Moderate',
  active: 'Active',
};

export const FAMILY_PLAN_NOTE =
  'Typical planning drives, not live traffic. Confirm the season, tickets, and weather before you go.';

const HOUSE_NAME: Record<HouseId, string> = {
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  river: 'The River House',
};

const ALL_AGES = AGE_GROUPS;
const WARM: readonly FamilySeason[] = ['spring', 'summer', 'fall'];
const HOME_ORDER = [
  'hot-tub',
  'fire-pit',
  'sauna',
  'game-room',
  'game-garage',
  'grill',
  'fireplace',
  'balcony',
  'fenced-yard',
] as const;

const EXERTION_RANK: Record<Exertion, number> = { stroll: 0, easy: 1, moderate: 2, active: 3 };
const SLOT_RANK: Record<DaySlot, number> = { morning: 0, afternoon: 1, evening: 2 };

export type FamilyAdventure = {
  id: string;
  title: string;
  summary: string;
  kind: AdventureKind;
  ages: readonly AgeGroup[];
  favorites: readonly AgeGroup[];
  seasons: readonly FamilySeason[];
  exertion: Exertion;
  driveMinutes: number;
  driveLabel: string;
};

export type FamilyBlock = {
  slot: DaySlot;
  id: string;
  title: string;
  summary: string;
  driveLabel: string;
  driveMinutes: number;
  exertion: Exertion;
  kind: AdventureKind;
  favorites: readonly AgeGroup[];
};

export type FamilyDay = {
  day: 1 | 2 | 3;
  heading: string;
  blocks: readonly FamilyBlock[];
};

export type FamilySchedule = {
  house: HouseId;
  houseName: string;
  season: FamilySeason;
  ages: readonly AgeGroup[];
  days: readonly FamilyDay[];
  favoriteOuting: Partial<Record<AgeGroup, string>>;
};

export type FamilyAdventureQuery = {
  house: HouseId;
  season: FamilySeason;
  ages: readonly AgeGroup[];
};

export type PublishedAmenityFlags = {
  gameRoom: boolean;
  gameGarage: boolean;
  hotTub: boolean;
  sauna: boolean;
  firePit: boolean;
  fireplace: boolean;
  fencedYard: boolean;
  grill: boolean;
  balcony: boolean;
  packNPlay: boolean;
  highChair: boolean;
};

export function defaultFamilySeason(month = new Date().getMonth()): FamilySeason {
  if (month <= 1 || month === 11) return 'winter';
  if (month <= 4) return 'spring';
  if (month <= 7) return 'summer';
  return 'fall';
}

export function publishedAmenityFlags(house: HouseId): PublishedAmenityFlags {
  const text = catalogText(house);
  return {
    gameRoom: /pool table|stand-up arcade|theater seating/i.test(text),
    gameGarage: /game garage/i.test(text),
    hotTub: /hot tub/i.test(text),
    sauna: /\bsauna\b/i.test(text),
    firePit: /fire pit/i.test(text),
    fireplace: /fireplace/i.test(text),
    fencedYard: /fenced yard/i.test(text),
    grill: /barbecue grill/i.test(text),
    balcony: /\bbalcony\b/i.test(text),
    packNPlay: /pack .n play/i.test(text),
    highChair: /high chair/i.test(text),
  };
}

export function listFamilyAdventures(query: FamilyAdventureQuery): FamilyAdventure[] {
  const ages = normalizeAges(query.ages);
  if (ages.length === 0) return [];
  return catalog(query.house)
    .filter((adventure) => adventure.seasons.includes(query.season) && sharesAge(adventure.ages, ages))
    .sort(compareCards);
}

export function buildFamilySchedule(query: FamilyAdventureQuery): FamilySchedule {
  const ages = normalizeAges(query.ages);
  const houseName = HOUSE_NAME[query.house];
  if (ages.length === 0) {
    return { house: query.house, houseName, season: query.season, ages, days: [], favoriteOuting: {} };
  }

  const available = listFamilyAdventures({ ...query, ages });
  const outings = available.filter((adventure) => adventure.kind === 'outing');
  const homes = orderHomes(available.filter((adventure) => adventure.kind === 'at-home'));
  const chosen: FamilyAdventure[] = [];
  while (chosen.length < 3) {
    const next = pickCover(outings, chosen, ages, query.house, query.season) ?? pickFiller(outings, chosen, ages);
    if (!next) break;
    chosen.push(next);
  }
  if (chosen.length < 3) {
    throw new Error(
      `Need 3 outings for ${query.house} in ${query.season} (${ages.join(', ')}); found ${chosen.map((item) => item.id).join(', ') || 'none'}.`,
    );
  }

  const mornings = [...chosen].sort(comparePace);
  const evenings = padThree(homes);
  const overflow = homes.slice(3);
  const days: WorkingDay[] = ([1, 2, 3] as const).map((day) => ({ day, heading: `Day ${day}`, blocks: [] }));

  mornings.slice(0, 3).forEach((adventure, index) => {
    days[index]?.blocks.push(toBlock(adventure, 'morning', ages));
  });
  overflow.forEach((adventure, index) => {
    const day = days[index];
    if (day) day.blocks.push(toBlock(adventure, 'afternoon', ages));
  });
  evenings.forEach((adventure, index) => {
    const day = days[index];
    if (adventure && day) day.blocks.push(toBlock(adventure, 'evening', ages));
  });

  for (const day of days) {
    const morning = day.blocks.find((block) => block.slot === 'morning');
    day.heading = morning ? `Day ${day.day} — ${morning.title}` : `Day ${day.day}`;
    day.blocks.sort((a, b) => SLOT_RANK[a.slot] - SLOT_RANK[b.slot]);
  }

  const favoriteOuting: Partial<Record<AgeGroup, string>> = {};
  const morningBlocks = days.flatMap((day) => day.blocks).filter((block) => block.kind === 'outing');
  for (const age of ages) {
    const title = favoriteTitle(age, morningBlocks);
    if (title) favoriteOuting[age] = title;
  }

  return { house: query.house, houseName, season: query.season, ages, days, favoriteOuting };
}

export function formatFamilyGroupChat(schedule: FamilySchedule): string {
  if (schedule.ages.length === 0 || schedule.days.length === 0) {
    return 'Choose at least one age group to build the 3-day plan.';
  }
  const lines = [
    `${schedule.houseName} · ${SEASON_LABEL[schedule.season]}`,
    `Ages: ${schedule.ages.map((age) => AGE_LABEL[age]).join(', ')}`,
    '',
  ];
  for (const day of schedule.days) {
    lines.push(day.heading);
    for (const block of day.blocks) {
      lines.push(
        `${slotLabel(block.slot)} · ${block.title} · ${block.driveLabel} · ${EXERTION_LABEL[block.exertion]}`,
      );
      lines.push(block.summary);
    }
    lines.push('');
  }
  lines.push('Favorite outing for each age:');
  for (const age of schedule.ages) {
    lines.push(`${AGE_LABEL[age]}: ${schedule.favoriteOuting[age] ?? 'Still open'}`);
  }
  lines.push('');
  lines.push(FAMILY_PLAN_NOTE);
  return lines.join('\n');
}

type WorkingDay = { day: 1 | 2 | 3; heading: string; blocks: FamilyBlock[] };

type Rank = {
  boost: number;
  gain: number;
  gentleFit: number;
  activeFit: number;
  drive: number;
  id: string;
};

function catalogText(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
  ].join('\n');
}

function normalizeAges(ages: readonly AgeGroup[]): AgeGroup[] {
  return AGE_GROUPS.filter((age) => ages.includes(age));
}

function sharesAge(left: readonly AgeGroup[], right: readonly AgeGroup[]): boolean {
  return left.some((age) => right.includes(age));
}

function pin(id: string) {
  const found = CANYON_PINS.find((row) => row.id === id);
  if (!found) throw new Error(`Missing canyon pin ${id}`);
  return found;
}

function originRow(id: string) {
  const found = TRAVEL_ORIGINS.find((row) => row.id === id);
  if (!found) throw new Error(`Missing travel origin ${id}`);
  return found;
}

function nearbyNote(house: HouseId, pattern: RegExp): string {
  const place = houseStay(house).nearby.find((item) => pattern.test(item.name));
  if (!place?.note) throw new Error(`Missing nearby note for ${house}`);
  return place.note;
}

function amenityLine(house: HouseId, pattern: RegExp): string | null {
  for (const group of houseProfile(house).amenityGroups) {
    const line = group.items.find((item) => pattern.test(item));
    if (line) return line;
  }
  return null;
}

function highlightCopy(house: HouseId, pattern: RegExp): { title: string; detail: string } | null {
  return houseProfile(house).highlights.find((item) => pattern.test(`${item.title} ${item.detail}`)) ?? null;
}

function minutesLabel(minutes: number, atZero: string): string {
  if (minutes === 0) return atZero;
  return `${minutes} min planning drive`;
}

function caveMinutes(house: HouseId): number {
  const venue = venueById('timpanogos-cave');
  if (!venue) throw new Error('Missing Timpanogos Cave planning drive');
  return venue.drives[house].minutes;
}

function outing(
  input: Omit<FamilyAdventure, 'kind'>,
): FamilyAdventure {
  for (const age of input.favorites) {
    if (!input.ages.includes(age)) throw new Error(`${input.id} favorite ${age} is outside its ages`);
  }
  return { ...input, kind: 'outing' };
}

function atHome(input: Omit<FamilyAdventure, 'kind' | 'driveMinutes' | 'driveLabel'>): FamilyAdventure {
  for (const age of input.favorites) {
    if (!input.ages.includes(age)) throw new Error(`${input.id} favorite ${age} is outside its ages`);
  }
  return { ...input, kind: 'at-home', driveMinutes: 0, driveLabel: 'At the house' };
}

function outingsFor(house: HouseId): FamilyAdventure[] {
  const bridal = pin('bridal');
  const vivian = pin('vivian');
  const deer = pin('deercreek');
  const sundance = pin('sundance');
  const lindonPin = pin('lindon');
  const point = originRow('siliconslopes');
  const winterRoad = originRow('sundance-origin').winterNote;
  const alpine = CANYON_LIVE_PORTALS.find((item) => item.id === 'alpine-loop')?.detail ?? '';
  const ice = nearbyNote('river', /winter driving/i);
  const rail = nearbyNote('river', /heber valley railroad/i);
  const fish = nearbyNote('river', /fly fishing/i);
  const floatNote = nearbyNote('river', /tubing and rafting/i);
  const riverCaution = houseStay('river').notes.find((item) => /river/i.test(item.title))?.body ?? '';
  const cave = nearbyNote('lindon', /timpanogos/i);
  const museums = nearbyNote('lindon', /thanksgiving/i);
  const skiNote = nearbyNote(house, /sundance/i);
  const caveDrive = caveMinutes(house);
  const aquatic = highlightCopy('lindon', /aquatic/i);
  const aquaticDetail = aquatic?.detail ?? 'Lazy river, slides, and a FlowRider.';
  const aquaticSummary =
    house === 'lindon'
      ? `${aquaticDetail} Confirm the center's posted season.`
      : `${aquaticDetail.split(', a ')[0] ?? aquaticDetail}. Confirm the center's posted season.`;

  return [
    outing({
      id: 'bridal-veil',
      title: 'Bridal Veil Falls paved path',
      summary: bridal.note,
      ages: ALL_AGES,
      favorites: ['toddlers', 'grandparents'],
      seasons: WARM,
      exertion: 'stroll',
      driveMinutes: bridal.minutes[house],
      driveLabel: minutesLabel(bridal.minutes[house], 'At Bridal Veil Falls'),
    }),
    outing({
      id: 'bridal-veil-winter',
      title: 'Bridal Veil Falls winter look',
      summary: `${bridal.note} ${ice}`,
      ages: ['kids', 'teens', 'adults', 'grandparents'],
      favorites: ['adults'],
      seasons: ['winter'],
      exertion: 'stroll',
      driveMinutes: bridal.minutes[house],
      driveLabel: minutesLabel(bridal.minutes[house], 'At Bridal Veil Falls'),
    }),
    outing({
      id: 'vivian-rail',
      title: 'Vivian Park & Heber Valley Railroad',
      summary: `${vivian.note} ${rail}`,
      ages: ALL_AGES,
      favorites: ['kids', 'grandparents'],
      seasons: FAMILY_SEASONS,
      exertion: 'stroll',
      driveMinutes: vivian.minutes[house],
      driveLabel: minutesLabel(vivian.minutes[house], 'At Vivian Park, beside the house'),
    }),
    outing({
      id: 'sundance-ski-school',
      title: 'Sundance Ski School',
      summary: `${skiNote} ${winterRoad}`,
      ages: ['kids', 'teens', 'adults'],
      favorites: ['kids', 'teens', 'adults'],
      seasons: ['winter'],
      exertion: 'active',
      driveMinutes: sundance.minutes[house],
      driveLabel: minutesLabel(sundance.minutes[house], 'At Sundance'),
    }),
    outing({
      id: 'sundance-winter-look',
      title: 'Sundance scenic stop',
      summary: `A scenic stop at ${sundance.name} for anyone staying off the skis. ${winterRoad}`,
      ages: ['toddlers', 'kids', 'adults', 'grandparents'],
      favorites: ['toddlers', 'grandparents'],
      seasons: ['winter'],
      exertion: 'stroll',
      driveMinutes: sundance.minutes[house],
      driveLabel: minutesLabel(sundance.minutes[house], 'At Sundance'),
    }),
    outing({
      id: 'sundance-ziptour',
      title: 'Sundance ZipTour',
      summary: 'Sundance ZipTour for teens and adults. Confirm the resort\'s posted season and riding rules before you go.',
      ages: ['teens', 'adults'],
      favorites: ['teens'],
      seasons: ['summer'],
      exertion: 'active',
      driveMinutes: sundance.minutes[house],
      driveLabel: minutesLabel(sundance.minutes[house], 'At Sundance'),
    }),
    outing({
      id: 'sundance-summer-lift',
      title: 'Sundance summer lift',
      summary: `Summer lift rides at ${sundance.name}, the warm-weather way up the mountain beside the Nordic trails.`,
      ages: ALL_AGES,
      favorites: ['toddlers', 'grandparents'],
      seasons: ['summer'],
      exertion: 'easy',
      driveMinutes: sundance.minutes[house],
      driveLabel: minutesLabel(sundance.minutes[house], 'At Sundance'),
    }),
    outing({
      id: 'sundance-fall-color',
      title: 'Sundance fall color',
      summary: `Fall color on the drive to ${sundance.name}. ${alpine}`,
      ages: ALL_AGES,
      favorites: ['adults', 'grandparents'],
      seasons: ['fall'],
      exertion: 'easy',
      driveMinutes: sundance.minutes[house],
      driveLabel: minutesLabel(sundance.minutes[house], 'At Sundance'),
    }),
    outing({
      id: 'provo-float',
      title: 'Provo River float',
      summary: `${floatNote} ${riverCaution}`.trim(),
      ages: ['kids', 'teens', 'adults'],
      favorites: ['kids', 'teens'],
      seasons: ['summer'],
      exertion: 'active',
      driveMinutes: vivian.minutes[house],
      driveLabel: minutesLabel(vivian.minutes[house], 'Finishes at Vivian Park, beside the house'),
    }),
    outing({
      id: 'provo-fly',
      title: 'Provo River fly fishing',
      summary: house === 'river' ? fish : `Up the canyon at Vivian Park. ${fish}`,
      ages: ['teens', 'adults', 'grandparents'],
      favorites: ['teens', 'adults', 'grandparents'],
      seasons: WARM,
      exertion: 'moderate',
      driveMinutes: vivian.minutes[house],
      driveLabel: minutesLabel(vivian.minutes[house], 'Right outside'),
    }),
    outing({
      id: 'deer-creek-paddle',
      title: 'Deer Creek paddleboarding',
      summary: deer.note,
      ages: ['kids', 'teens', 'adults', 'grandparents'],
      favorites: ['teens', 'adults'],
      seasons: ['summer'],
      exertion: 'moderate',
      driveMinutes: deer.minutes[house],
      driveLabel: minutesLabel(deer.minutes[house], 'At Deer Creek'),
    }),
    outing({
      id: 'lindon-aquatics',
      title: 'Lindon Aquatics Center',
      summary: aquaticSummary,
      ages: ALL_AGES,
      favorites: ['toddlers', 'kids', 'grandparents'],
      seasons: ['spring', 'summer'],
      exertion: 'easy',
      driveMinutes: lindonPin.minutes[house],
      driveLabel: minutesLabel(lindonPin.minutes[house], 'Across the street'),
    }),
    outing({
      id: 'thanksgiving-point',
      title: 'Thanksgiving Point museums & gardens',
      summary: museums,
      ages: ALL_AGES,
      favorites: ['toddlers', 'kids', 'grandparents'],
      seasons: FAMILY_SEASONS,
      exertion: 'easy',
      driveMinutes: point.minutesTo[house],
      driveLabel: minutesLabel(point.minutesTo[house], 'At Thanksgiving Point'),
    }),
    outing({
      id: 'timpanogos-cave',
      title: 'Timpanogos Cave',
      summary: `American Fork Canyon. ${cave}`,
      ages: ['kids', 'teens', 'adults'],
      favorites: ['kids', 'teens'],
      seasons: ['summer'],
      exertion: 'active',
      driveMinutes: caveDrive,
      driveLabel: minutesLabel(caveDrive, 'At the cave'),
    }),
  ];
}

function atHomeFor(house: HouseId): FamilyAdventure[] {
  const flags = publishedAmenityFlags(house);
  const nights: FamilyAdventure[] = [];
  const tub = highlightCopy(house, /hot tub/i);
  const tubNote = houseStay(house).notes.find((item) => /hot tub/i.test(item.title))?.body;
  const games = highlightCopy(house, /game room|pool table|arcade/i);
  const garage = highlightCopy(house, /game garage/i);
  const saunaLine = amenityLine(house, /\bsauna\b/i);
  const saunaDetail = highlightCopy(house, /sauna/i)?.detail;

  if (flags.hotTub) {
    nights.push(
      atHome({
        id: 'hot-tub',
        title: amenityLine(house, /hot tub/i) ?? 'Hot tub',
        summary: [tub?.detail, tubNote].filter(Boolean).join(' '),
        ages: ['kids', 'teens', 'adults', 'grandparents'],
        favorites: ['adults', 'grandparents'],
        seasons: FAMILY_SEASONS,
        exertion: 'easy',
      }),
    );
  }
  if (flags.firePit) {
    nights.push(
      atHome({
        id: 'fire-pit',
        title: amenityLine(house, /fire pit/i) ?? 'Fire pit',
        summary: 'Evening around the fire pit at the house.',
        ages: ALL_AGES,
        favorites: ['grandparents', 'adults'],
        seasons: FAMILY_SEASONS,
        exertion: 'stroll',
      }),
    );
  }
  if (flags.sauna) {
    nights.push(
      atHome({
        id: 'sauna',
        title: saunaLine ?? 'Barrel sauna',
        summary: [saunaLine, saunaDetail].filter(Boolean).join('. '),
        ages: ['teens', 'adults', 'grandparents'],
        favorites: ['adults'],
        seasons: FAMILY_SEASONS,
        exertion: 'easy',
      }),
    );
  }
  if (flags.gameRoom && games) {
    nights.push(
      atHome({
        id: 'game-room',
        title: 'Game room for the group',
        summary: games.detail,
        ages: ALL_AGES,
        favorites: ['kids', 'teens'],
        seasons: FAMILY_SEASONS,
        exertion: 'easy',
      }),
    );
  }
  if (flags.gameGarage && garage) {
    nights.push(
      atHome({
        id: 'game-garage',
        title: 'Heated game garage',
        summary: garage.detail,
        ages: ['kids', 'teens', 'adults', 'grandparents'],
        favorites: ['kids', 'teens'],
        seasons: FAMILY_SEASONS,
        exertion: 'easy',
      }),
    );
  }
  if (flags.grill) {
    nights.push(
      atHome({
        id: 'grill',
        title: amenityLine(house, /barbecue grill/i) ?? 'Barbecue grill',
        summary: 'Cook out on the barbecue grill.',
        ages: ['kids', 'teens', 'adults', 'grandparents'],
        favorites: ['adults'],
        seasons: WARM,
        exertion: 'easy',
      }),
    );
  }
  if (flags.fireplace) {
    nights.push(
      atHome({
        id: 'fireplace',
        title: fireplaceTitle(house),
        summary: fireplaceSummary(house),
        ages: ALL_AGES,
        favorites: ['grandparents', 'toddlers'],
        seasons: FAMILY_SEASONS,
        exertion: 'stroll',
      }),
    );
  }
  if (flags.balcony) {
    const porch = amenityLine(house, /porch/i);
    const balcony = amenityLine(house, /balcony/i);
    nights.push(
      atHome({
        id: 'balcony',
        title: 'Balcony and covered porch',
        summary: [balcony, porch].filter(Boolean).join('. '),
        ages: ['adults', 'grandparents'],
        favorites: ['grandparents'],
        seasons: FAMILY_SEASONS,
        exertion: 'stroll',
      }),
    );
  }
  if (flags.fencedYard) {
    nights.push(
      atHome({
        id: 'fenced-yard',
        title: 'Fenced yard',
        summary: amenityLine(house, /fenced yard/i) ?? 'Fenced yard time for the little ones.',
        ages: ['toddlers', 'kids', 'adults'],
        favorites: ['toddlers'],
        seasons: WARM,
        exertion: 'easy',
      }),
    );
  }
  return nights;
}

function fireplaceTitle(house: HouseId): string {
  if (house === 'lindon') return 'Stone fireplace';
  if (house === 'ranch') return 'Brick fireplace';
  return 'Great room fireplace';
}

function fireplaceSummary(house: HouseId): string {
  const story = houseProfile(house).story.find((sentence) => /fireplace/i.test(sentence));
  const part = story?.split(/(?<=\.)\s+/).find((sentence) => /fireplace/i.test(sentence));
  if (part) return part;
  return amenityLine(house, /fireplace/i) ?? 'An evening by the fireplace.';
}

function catalog(house: HouseId): FamilyAdventure[] {
  return [...outingsFor(house), ...atHomeFor(house)];
}

function compareCards(a: FamilyAdventure, b: FamilyAdventure): number {
  if (a.kind !== b.kind) return a.kind === 'outing' ? -1 : 1;
  return comparePace(a, b);
}

function comparePace(a: FamilyAdventure, b: FamilyAdventure): number {
  const rank = EXERTION_RANK[a.exertion] - EXERTION_RANK[b.exertion];
  if (rank !== 0) return rank;
  if (a.driveMinutes !== b.driveMinutes) return a.driveMinutes - b.driveMinutes;
  return a.id.localeCompare(b.id);
}

function orderHomes(homes: readonly FamilyAdventure[]): FamilyAdventure[] {
  return HOME_ORDER.flatMap((id) => {
    const found = homes.find((item) => item.id === id);
    return found ? [found] : [];
  });
}

function signatureBoost(house: HouseId, id: string, season: FamilySeason, ages: readonly AgeGroup[]): number {
  let score = 0;
  if (season === 'spring' && id === 'bridal-veil') score += 5;
  if (house === 'lindon' && id === 'lindon-aquatics') score += 5;
  if (house === 'river' && id === 'sundance-ski-school') score += 4;
  if (
    house === 'river' &&
    (id === 'provo-float' || id === 'provo-fly' || id === 'sundance-summer-lift' || id === 'sundance-ziptour')
  ) {
    score += 4;
  }
  if (house === 'river' && id === 'vivian-rail') score += 2;
  if (season === 'fall' && id === 'sundance-fall-color') score += 3;
  const teenTrip = ages.includes('teens') && !ages.includes('kids') && !ages.includes('toddlers');
  if (teenTrip && id === 'sundance-ziptour') score += 3;
  return score;
}

function better(candidate: Rank, current: Rank): boolean {
  if (candidate.boost !== current.boost) return candidate.boost > current.boost;
  if (candidate.gain !== current.gain) return candidate.gain > current.gain;
  if (candidate.gentleFit !== current.gentleFit) return candidate.gentleFit > current.gentleFit;
  if (candidate.activeFit !== current.activeFit) return candidate.activeFit > current.activeFit;
  if (candidate.drive !== current.drive) return candidate.drive < current.drive;
  return candidate.id < current.id;
}

function pickCover(
  outings: readonly FamilyAdventure[],
  chosen: readonly FamilyAdventure[],
  ages: readonly AgeGroup[],
  house: HouseId,
  season: FamilySeason,
): FamilyAdventure | null {
  const need = ages.filter((age) => !chosen.some((item) => item.favorites.includes(age)));
  if (need.length === 0) return null;
  const wantsGentle = need.some((age) => age === 'toddlers' || age === 'grandparents');
  const wantsActive = need.some((age) => age === 'teens' || age === 'kids' || age === 'adults');
  let best: FamilyAdventure | null = null;
  let bestRank: Rank | null = null;
  for (const adventure of outings) {
    if (chosen.some((item) => item.id === adventure.id)) continue;
    const gain = need.filter((age) => adventure.favorites.includes(age)).length;
    if (gain === 0) continue;
    const rank: Rank = {
      boost: signatureBoost(house, adventure.id, season, ages),
      gain,
      gentleFit: wantsGentle && (adventure.exertion === 'stroll' || adventure.exertion === 'easy') ? 1 : 0,
      activeFit: wantsActive && (adventure.exertion === 'active' || adventure.exertion === 'moderate') ? 1 : 0,
      drive: adventure.driveMinutes,
      id: adventure.id,
    };
    if (!best || !bestRank || better(rank, bestRank)) {
      best = adventure;
      bestRank = rank;
    }
  }
  return best;
}

function pickFiller(
  outings: readonly FamilyAdventure[],
  chosen: readonly FamilyAdventure[],
  ages: readonly AgeGroup[],
): FamilyAdventure | null {
  const options = outings.filter((item) => !chosen.some((picked) => picked.id === item.id) && sharesAge(item.ages, ages));
  if (options.length === 0) return null;
  const needActive =
    (ages.includes('teens') || ages.includes('kids')) && !chosen.some((item) => item.exertion === 'active');
  const active = options.filter((item) => item.exertion === 'active');
  const pool = needActive && active.length > 0 ? active : options;
  const preferGentle = !needActive;
  return (
    [...pool].sort((a, b) => {
      if (preferGentle) {
        const aGentle = a.exertion === 'stroll' || a.exertion === 'easy' ? 0 : 1;
        const bGentle = b.exertion === 'stroll' || b.exertion === 'easy' ? 0 : 1;
        if (aGentle !== bGentle) return aGentle - bGentle;
      }
      if (a.driveMinutes !== b.driveMinutes) return a.driveMinutes - b.driveMinutes;
      return a.id.localeCompare(b.id);
    })[0] ?? null
  );
}

function padThree(homes: readonly FamilyAdventure[]): FamilyAdventure[] {
  if (homes.length === 0) return [];
  const picked = homes.slice(0, 3);
  const result = [...picked];
  while (result.length < 3) {
    const next = homes[result.length % homes.length];
    if (!next) break;
    result.push(next);
  }
  return result;
}

function toBlock(adventure: FamilyAdventure, slot: DaySlot, ages: readonly AgeGroup[]): FamilyBlock {
  return {
    slot,
    id: adventure.id,
    title: adventure.title,
    summary: withCompany(adventure, ages),
    driveLabel: adventure.driveLabel,
    driveMinutes: adventure.driveMinutes,
    exertion: adventure.exertion,
    kind: adventure.kind,
    favorites: adventure.favorites,
  };
}

function withCompany(adventure: FamilyAdventure, ages: readonly AgeGroup[]): string {
  if (adventure.kind !== 'outing' || adventure.exertion !== 'active') return adventure.summary;
  const aside = ages.filter((age) => !adventure.ages.includes(age));
  if (aside.length === 0) return adventure.summary;
  const names = nameList(aside);
  const sentence = `${names.charAt(0).toUpperCase()}${names.slice(1)} have a gentler favorite on another day.`;
  return `${adventure.summary} ${sentence}`;
}

function nameList(ages: readonly AgeGroup[]): string {
  const names = ages.map((age) => AGE_LABEL[age].toLowerCase());
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

function favoriteTitle(age: AgeGroup, blocks: readonly FamilyBlock[]): string | null {
  const hits = blocks.filter((block) => block.favorites.includes(age));
  if (hits.length === 0) return null;
  const wantsActive = age === 'teens' || age === 'kids' || age === 'adults';
  const ranked = [...hits].sort((a, b) => {
    if (wantsActive && a.exertion !== b.exertion) return EXERTION_RANK[b.exertion] - EXERTION_RANK[a.exertion];
    if (!wantsActive && a.exertion !== b.exertion) return EXERTION_RANK[a.exertion] - EXERTION_RANK[b.exertion];
    if (a.favorites.length !== b.favorites.length) return a.favorites.length - b.favorites.length;
    if (a.driveMinutes !== b.driveMinutes) return a.driveMinutes - b.driveMinutes;
    return a.id.localeCompare(b.id);
  });
  return ranked[0]?.title ?? null;
}

function slotLabel(slot: DaySlot): string {
  if (slot === 'morning') return 'Morning';
  if (slot === 'afternoon') return 'Afternoon';
  return 'Evening';
}
