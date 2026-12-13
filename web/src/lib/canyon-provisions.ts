/**
 * Coffee, bakery, grocery, and trail-picnic provisioning for the Ranch House,
 * the Lindon House, the River House, and a Ranch + River stay.
 *
 * Drive minutes are copied from `canyon-map.ts` pins or from spots already
 * published in `canyon-dining.ts`. This module does not invent a minute or a
 * price. House blurbs come from `house-catalog.ts`.
 *
 * The copied list is a shopping note for the group. It does not place an order.
 */

import { CANYON_PINS } from './canyon-map';
import { DINING_SPOTS } from './canyon-dining';
import { houseProfile } from './house-catalog';
import type { HouseId } from './market/types';

export const PROVISION_MISSIONS = [
  'morning-coffee',
  'full-house-groceries',
  'trail-picnic',
  'dietary-organic',
  'winter-cabin-stocking',
] as const;

export type ProvisionMission = (typeof PROVISION_MISSIONS)[number];

export const PARTY_SIZES = ['couple', 'family', 'large-reunion'] as const;

export type PartySize = (typeof PARTY_SIZES)[number];

export type ProvisionHouse = HouseId | 'together';

export const PROVISION_ANCHORS = [
  'river-house',
  'ranch-house',
  'lindon-house',
  'riverwoods',
  'orem',
  'heber',
] as const;

export type ProvisionAnchorId = (typeof PROVISION_ANCHORS)[number];

export const PROVISION_MISSION_LABEL: Record<ProvisionMission, string> = {
  'morning-coffee': 'Morning coffee',
  'full-house-groceries': 'Full-house groceries',
  'trail-picnic': 'Trail picnic',
  'dietary-organic': 'Dietary & organic',
  'winter-cabin-stocking': 'Winter cabin stocking',
};

export const PARTY_SIZE_LABEL: Record<PartySize, string> = {
  couple: 'Couple',
  family: 'Family',
  'large-reunion': 'Large reunion',
};

export const PROVISION_HOUSE_LABEL: Record<ProvisionHouse, string> = {
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  river: 'The River House',
  together: 'The Ranch House and the River House',
};

export const PROVISION_ANCHOR_LABEL: Record<ProvisionAnchorId, string> = {
  'river-house': 'River House',
  'ranch-house': 'Ranch House',
  'lindon-house': 'Lindon House',
  riverwoods: 'Riverwoods',
  orem: 'Orem',
  heber: 'Heber',
};

export const SUNDAY_HOURS_REMINDER =
  'Hours change seasonally and many Utah Valley shops close or shorten hours on Sundays — confirm before driving';

export const PROVISION_LIST_HEADING = 'House Stocking & Coffee Run List';

export const PROVISION_LIST_CLOSING =
  'This list does not place an order or hold a table. Planning drives are not live traffic.';

export const PROVISION_ANCHOR_LINE =
  'Planning drives use the River House, Ranch House, Lindon House, and Riverwoods pins on the canyon map. Orem and Heber use the published dining-guide minutes for Harmons and Smith\'s. This list has no store prices.';

export const PROVISION_STOPS_NOTE =
  'Stops are options. Pick the ones that fit the drive. This is not an instruction to shop every store.';

const CLOSEST_TIE_BREAK: readonly HouseId[] = ['ranch', 'lindon', 'river'];

const KITCHEN: Record<HouseId, string> = {
  ranch: 'The Ranch House listing includes a full kitchen, a coffee maker, and a dining table for the group.',
  lindon: 'The Lindon House listing includes a full kitchen and a coffee and tea station.',
  river:
    'The River House listing includes two kitchens and a dining table for the full group. There is no grocery at Vivian Park, so stock the house before the last drive up the canyon.',
};

type CanyonPinId = 'vivian' | 'ranch' | 'lindon' | 'riverwoods' | 'bridal' | 'deercreek' | 'sundance';

type DiningSpotId = 'eliane' | 'sundance-deli' | 'harmons-orem' | 'costco-lehi' | 'smiths-heber';

export type ProvisionMinuteSource =
  | { kind: 'pin'; pinId: 'vivian' | 'bridal' | 'deercreek' | 'riverwoods' }
  | { kind: 'dining'; spotId: DiningSpotId };

export type ProvisionPicks = Partial<Record<ProvisionMission, Partial<Record<PartySize, readonly string[]>>>>;

export type ProvisionPick = {
  mission: ProvisionMission;
  party: PartySize;
  items: readonly string[];
};

export type ProvisionStop = {
  id: string;
  name: string;
  area: string;
  address: string;
  mapsQuery: string;
  website?: string;
  minutes: Record<HouseId, number>;
  anchor: ProvisionAnchorId | null;
  source: ProvisionMinuteSource;
  driveAnchor: string;
  note: string;
  sundayNote: string;
  picks: ProvisionPicks;
};

export type ProvisionFilter = {
  house?: ProvisionHouse;
  mission?: ProvisionMission | 'all';
  party?: PartySize | 'all';
};

export type ProvisionList = {
  house: ProvisionHouse | null;
  mission: ProvisionMission | 'all';
  party: PartySize | 'all';
  setting: string | null;
  kitchen: string | null;
  stops: readonly ProvisionStop[];
  text: string;
  disclaimer: string;
  heading: string;
};

function requirePin(id: CanyonPinId) {
  const pin = CANYON_PINS.find((row) => row.id === id);
  if (!pin) throw new Error(`Canyon map is missing the ${id} pin.`);
  return pin;
}

function requireDining(id: DiningSpotId) {
  const spot = DINING_SPOTS.find((row) => row.id === id);
  if (!spot) throw new Error(`Dining guide is missing ${id}.`);
  return spot;
}

function minutesOf(row: { minutes: Record<HouseId, number> }): Record<HouseId, number> {
  return { ranch: row.minutes.ranch, lindon: row.minutes.lindon, river: row.minutes.river };
}

function sameMinutes(a: Record<HouseId, number>, b: Record<HouseId, number>): boolean {
  return a.ranch === b.ranch && a.lindon === b.lindon && a.river === b.river;
}

export function anchorMinutes(anchor: ProvisionAnchorId): Record<HouseId, number> {
  switch (anchor) {
    case 'river-house':
      return minutesOf(requirePin('vivian'));
    case 'ranch-house':
      return minutesOf(requirePin('ranch'));
    case 'lindon-house':
      return minutesOf(requirePin('lindon'));
    case 'riverwoods':
      return minutesOf(requirePin('riverwoods'));
    case 'orem':
      return minutesOf(requireDining('harmons-orem'));
    case 'heber':
      return minutesOf(requireDining('smiths-heber'));
    default: {
      const exhaustive: never = anchor;
      throw new Error(exhaustive);
    }
  }
}

function anchorFor(minutes: Record<HouseId, number>): ProvisionAnchorId | null {
  for (const anchor of PROVISION_ANCHORS) {
    if (sameMinutes(minutes, anchorMinutes(anchor))) return anchor;
  }
  return null;
}

function picks(rows: ReadonlyArray<readonly [ProvisionMission, PartySize, readonly string[]]>): ProvisionPicks {
  const out: ProvisionPicks = {};
  for (const [mission, party, items] of rows) {
    out[mission] = { ...out[mission], [party]: items };
  }
  return out;
}

function buildStop(draft: {
  id: string;
  name?: string;
  area?: string;
  source: ProvisionMinuteSource;
  extra: string;
  picks: ProvisionPicks;
}): ProvisionStop {
  const dining = draft.source.kind === 'dining' ? requireDining(draft.source.spotId) : null;
  const pin = draft.source.kind === 'pin' ? requirePin(draft.source.pinId) : null;
  if (!dining && !pin) throw new Error(`Provision stop ${draft.id} has no published source.`);
  const minutes = dining ? minutesOf(dining) : minutesOf(pin!);
  const sourcedNote = dining?.note ?? pin?.note ?? '';
  const website = dining?.website?.startsWith('https://') ? dining.website : undefined;
  return {
    id: draft.id,
    name: draft.name ?? dining?.name ?? pin?.name ?? draft.id,
    area: draft.area ?? dining?.area ?? pin?.corridor ?? '',
    address: dining?.address ?? pin?.mapsQuery ?? '',
    mapsQuery: dining?.mapsQuery ?? pin?.mapsQuery ?? '',
    website,
    minutes,
    anchor: anchorFor(minutes),
    source: draft.source,
    driveAnchor: dining?.driveAnchor ?? `${pin?.name ?? 'Canyon pin'} · ${pin?.corridor ?? ''}`,
    note: `${sourcedNote} ${draft.extra}`.trim(),
    sundayNote: SUNDAY_HOURS_REMINDER,
    picks: draft.picks,
  };
}

export const PROVISION_STOPS: readonly ProvisionStop[] = [
  buildStop({
    id: 'eliane',
    source: { kind: 'dining', spotId: 'eliane' },
    extra:
      'A couple or a family can take a few pastries. A large reunion stocks coffee at a grocery instead of emptying this case.',
    picks: picks([
      ['morning-coffee', 'couple', ['Two coffees', 'Two pastries', 'Fruit for the drive']],
      ['morning-coffee', 'family', ['Coffee for the car', 'A box of pastries', 'Fruit']],
      ['trail-picnic', 'couple', ['Pastries to share', 'Fruit', 'Water for the trail']],
      ['trail-picnic', 'family', ['A box of pastries', 'Fruit', 'Water for the trail']],
    ]),
  }),
  buildStop({
    id: 'sundance-deli',
    source: { kind: 'dining', spotId: 'sundance-deli' },
    extra: 'Take it to the trail or back to the house. This is a counter, not a table to hold.',
    picks: picks([
      ['morning-coffee', 'couple', ['Two coffees', 'Something small from the case']],
      ['morning-coffee', 'family', ['Coffee for the car', 'Pastries or breakfast sandwiches']],
      ['morning-coffee', 'large-reunion', ['Coffee for the drivers', 'Breakfast sandwiches', 'Water']],
      ['trail-picnic', 'family', ['Sandwiches', 'Water', 'Fruit if the case has it']],
      ['trail-picnic', 'large-reunion', ['Sandwiches for the group', 'Water', 'Fruit if the case has it']],
      ['winter-cabin-stocking', 'couple', ['Coffee', 'Soup or a hot sandwich if the case has it']],
      ['winter-cabin-stocking', 'family', ['Coffee', 'Soup or sandwiches', 'Water']],
      ['winter-cabin-stocking', 'large-reunion', ['Coffee for the drivers', 'Sandwiches', 'Water']],
    ]),
  }),
  buildStop({
    id: 'harmons-riverwoods',
    name: 'Harmons at Riverwoods',
    area: 'Shops at Riverwoods',
    source: { kind: 'pin', pinId: 'riverwoods' },
    extra:
      'This is the Riverwoods pin, separate from Harmons at 800 North in Orem. Stock here before the drive up the canyon.',
    picks: picks([
      ['morning-coffee', 'large-reunion', ['Coffee for the house', 'Milk', 'A bakery item if the aisle has one']],
      ['full-house-groceries', 'couple', ['Coffee', 'Milk', 'Eggs', 'Bread', 'Fruit', 'Dinner for two']],
      [
        'full-house-groceries',
        'family',
        ['Coffee', 'Milk', 'Eggs', 'Bread', 'Fruit', 'Breakfast for the table', 'Snacks for the kids', 'Dinner for the family'],
      ],
      [
        'full-house-groceries',
        'large-reunion',
        ['Coffee for the house', 'Milk', 'Eggs', 'Bread', 'Fruit', 'Breakfast for the dining table', 'Dinner for the group', 'Water'],
      ],
      ['dietary-organic', 'couple', ['Organic eggs', 'Greens', 'Fruit', 'Coffee']],
      ['dietary-organic', 'family', ['Organic eggs', 'Organic milk', 'Greens', 'Fruit', 'Coffee']],
      ['winter-cabin-stocking', 'couple', ['Coffee', 'Soup', 'Bread', 'Milk']],
      ['winter-cabin-stocking', 'family', ['Coffee', 'Oatmeal', 'Soup', 'Bread', 'Milk', 'Hot chocolate']],
      [
        'winter-cabin-stocking',
        'large-reunion',
        ['Coffee for the house', 'Oatmeal', 'Soup', 'Bread', 'Milk', 'Easy dinners for the house'],
      ],
    ]),
  }),
  buildStop({
    id: 'harmons-orem',
    source: { kind: 'dining', spotId: 'harmons-orem' },
    extra: 'Shop on the way to US-189, or on the way down. The group shops.',
    picks: picks([
      ['full-house-groceries', 'couple', ['Coffee', 'Milk', 'Eggs', 'Bread', 'Fruit', 'Dinner for two']],
      [
        'full-house-groceries',
        'family',
        ['Coffee', 'Milk', 'Eggs', 'Bread', 'Fruit', 'Breakfast for the table', 'Snacks for the kids', 'Dinner for the family'],
      ],
      [
        'full-house-groceries',
        'large-reunion',
        ['Coffee for the house', 'Milk', 'Eggs', 'Bread', 'Fruit', 'Breakfast for the dining table', 'Dinner for the group', 'Water'],
      ],
      ['dietary-organic', 'family', ['Organic eggs', 'Organic milk', 'Greens', 'Fruit', 'Coffee']],
      [
        'dietary-organic',
        'large-reunion',
        ['Organic eggs', 'Organic milk', 'Produce for the reunion table', 'Fruit', 'Coffee for the house'],
      ],
      ['winter-cabin-stocking', 'family', ['Coffee', 'Oatmeal', 'Soup', 'Bread', 'Milk', 'Hot chocolate']],
      [
        'winter-cabin-stocking',
        'large-reunion',
        ['Coffee for the house', 'Oatmeal', 'Soup', 'Bread', 'Milk', 'Easy dinners for the house', 'Water'],
      ],
    ]),
  }),
  buildStop({
    id: 'smiths-heber',
    source: { kind: 'dining', spotId: 'smiths-heber' },
    extra: 'Use this when the group is already past Deer Creek and would rather not drive down Provo Canyon for food.',
    picks: picks([
      [
        'full-house-groceries',
        'family',
        ['Coffee', 'Milk', 'Eggs', 'Bread', 'Fruit', 'Breakfast for the table', 'Dinner for the family'],
      ],
      [
        'full-house-groceries',
        'large-reunion',
        ['Coffee for the house', 'Milk', 'Eggs', 'Bread', 'Fruit', 'Breakfast for the dining table', 'Dinner for the group', 'Water'],
      ],
      ['winter-cabin-stocking', 'family', ['Coffee', 'Oatmeal', 'Soup', 'Bread', 'Milk', 'Hot chocolate']],
      [
        'winter-cabin-stocking',
        'large-reunion',
        ['Coffee for the house', 'Oatmeal', 'Soup', 'Bread', 'Milk', 'Easy dinners for the house', 'Water'],
      ],
    ]),
  }),
  buildStop({
    id: 'costco-lehi',
    source: { kind: 'dining', spotId: 'costco-lehi' },
    extra: 'A reunion stock-up. The membership is the group\'s own. A couple or a family uses Harmons or Smith\'s.',
    picks: picks([
      [
        'full-house-groceries',
        'large-reunion',
        ['Water', 'Coffee', 'Breakfast staples', 'Fruit', 'Dinner for the group', 'Paper goods'],
      ],
      [
        'winter-cabin-stocking',
        'large-reunion',
        ['Water', 'Coffee', 'Oatmeal', 'Soup', 'Breakfast staples', 'Easy dinners for the house'],
      ],
    ]),
  }),
  buildStop({
    id: 'bridal-veil',
    name: 'Bridal Veil Falls picnic',
    area: 'Provo River Parkway',
    source: { kind: 'pin', pinId: 'bridal' },
    extra: 'Pack the picnic before you arrive. There is no grocery at the falls.',
    picks: picks([
      ['trail-picnic', 'couple', ['Sandwiches packed before the falls', 'Water', 'A warm layer for the spray']],
      ['trail-picnic', 'family', ['Sandwiches packed before the falls', 'Water', 'Fruit', 'A warm layer for the spray']],
      ['trail-picnic', 'large-reunion', ['Sandwiches packed before the falls', 'Water', 'Fruit']],
    ]),
  }),
  buildStop({
    id: 'vivian-park',
    name: 'Vivian Park picnic',
    area: 'Provo River at the River House',
    source: { kind: 'pin', pinId: 'vivian' },
    extra: 'Picnic on the river. There is no grocery at Vivian Park, so the food comes from the valley or Heber.',
    picks: picks([
      ['trail-picnic', 'couple', ['Sandwiches packed at the house', 'Water', 'Fruit']],
      ['trail-picnic', 'family', ['Sandwiches packed at the house', 'Water', 'Fruit', 'A blanket from the house']],
      ['trail-picnic', 'large-reunion', ['Sandwiches packed at the house', 'Water', 'Fruit', 'A blanket from the house']],
    ]),
  }),
  buildStop({
    id: 'deer-creek',
    name: 'Deer Creek picnic',
    area: 'Deer Creek Reservoir',
    source: { kind: 'pin', pinId: 'deercreek' },
    extra: 'A beach picnic for a family or a reunion. Pack it before the reservoir. There is no grocery at the beach.',
    picks: picks([
      ['trail-picnic', 'family', ['Sandwiches packed before the reservoir', 'Water', 'Fruit', 'A blanket from the house']],
      ['trail-picnic', 'large-reunion', ['Sandwiches packed before the reservoir', 'Water', 'Fruit', 'A blanket from the house']],
    ]),
  }),
];

export function provisionStopById(id: string): ProvisionStop | undefined {
  return PROVISION_STOPS.find((stop) => stop.id === id);
}

export function planningMinutes(stop: ProvisionStop, house?: ProvisionHouse): number {
  if (!house) return Math.min(stop.minutes.ranch, stop.minutes.lindon, stop.minutes.river);
  if (house === 'together') return Math.min(stop.minutes.ranch, stop.minutes.river);
  return stop.minutes[house];
}

export function closestHouse(stop: ProvisionStop, scope: ProvisionHouse | 'all' = 'all'): HouseId {
  const pool: readonly HouseId[] =
    scope === 'together' ? ['ranch', 'river'] : scope === 'all' ? CLOSEST_TIE_BREAK : [scope];
  const first = pool[0];
  if (!first) throw new Error('Missing house pool.');
  return pool.reduce((best, house) => (stop.minutes[house] < stop.minutes[best] ? house : best), first);
}

export function sortProvisionStops(stops: readonly ProvisionStop[], house?: ProvisionHouse): ProvisionStop[] {
  return [...stops].sort((a, b) => {
    const gap = planningMinutes(a, house) - planningMinutes(b, house);
    if (gap !== 0) return gap;
    return a.name.localeCompare(b.name);
  });
}

export function provisionPicks(stop: ProvisionStop, filter: ProvisionFilter = {}): ProvisionPick[] {
  const mission = filter.mission ?? 'all';
  const party = filter.party ?? 'all';
  const missions = mission === 'all' ? PROVISION_MISSIONS : [mission];
  const parties = party === 'all' ? PARTY_SIZES : [party];
  const rows: ProvisionPick[] = [];
  for (const missionId of missions) {
    for (const partyId of parties) {
      const items = stop.picks[missionId]?.[partyId];
      if (!items || items.length === 0) continue;
      rows.push({ mission: missionId, party: partyId, items });
    }
  }
  return rows;
}

export function filterProvisionStops(filter: ProvisionFilter = {}): ProvisionStop[] {
  const rows = PROVISION_STOPS.filter((stop) => provisionPicks(stop, filter).length > 0);
  return sortProvisionStops(rows, filter.house);
}

export function provisionSortLine(house?: ProvisionHouse): string {
  if (house === 'together') return 'Sorted by the shorter planning drive of the Ranch House and the River House.';
  if (house) return `Sorted by the planning drive from ${PROVISION_HOUSE_LABEL[house]}.`;
  return 'Sorted by whichever house is closest.';
}

export function provisionSourceLabel(stop: ProvisionStop): string {
  if (stop.anchor === 'orem') return 'Published Orem minutes from the dining guide';
  if (stop.anchor === 'heber') return 'Published Heber minutes from the dining guide';
  if (stop.anchor) return `Published ${PROVISION_ANCHOR_LABEL[stop.anchor]} pin`;
  const source = stop.source;
  if (source.kind === 'pin') {
    const pin = CANYON_PINS.find((row) => row.id === source.pinId);
    return pin ? `Published canyon-map pin · ${pin.name}` : 'Published canyon-map pin';
  }
  const match = CANYON_PINS.find(
    (pin) =>
      pin.minutes.ranch === stop.minutes.ranch &&
      pin.minutes.lindon === stop.minutes.lindon &&
      pin.minutes.river === stop.minutes.river,
  );
  if (match) return `Published dining guide · same minutes as the ${match.name} pin`;
  return `Published dining guide · ${stop.name}`;
}

export function googleMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function kitchenLine(house: ProvisionHouse): string {
  if (house === 'together') return `${KITCHEN.ranch} ${KITCHEN.river}`;
  return KITCHEN[house];
}

function settingLine(house: ProvisionHouse): string {
  if (house === 'together') return `${houseProfile('ranch').setting} ${houseProfile('river').setting}`;
  return houseProfile(house).setting;
}

function originLine(house: ProvisionHouse | null): string {
  if (house === 'together') {
    const ranch = requirePin('ranch');
    const river = requirePin('vivian');
    return `Drives use the published canyon-map minutes from ${ranch.name} and ${river.name}.`;
  }
  if (house) {
    const pin = requirePin(house === 'river' ? 'vivian' : house);
    return `Drives use the published canyon-map minutes from ${pin.name} (${pin.corridor}).`;
  }
  return 'Drives use the published canyon-map minutes from whichever house is closest.';
}

function driveBlock(stop: ProvisionStop, house: ProvisionHouse | null): string[] {
  const globalClosest = closestHouse(stop);
  if (house === 'together') {
    const nearer = closestHouse(stop, 'together');
    return [
      `${stop.minutes.river} min planning drive from ${PROVISION_HOUSE_LABEL.river}`,
      `${stop.minutes.ranch} min planning drive from ${PROVISION_HOUSE_LABEL.ranch}`,
      `Nearer of those two: ${PROVISION_HOUSE_LABEL[nearer]}`,
    ];
  }
  if (house) {
    return [
      `${stop.minutes[house]} min planning drive from ${PROVISION_HOUSE_LABEL[house]}`,
      `Closest house: ${PROVISION_HOUSE_LABEL[globalClosest]} · ${stop.minutes[globalClosest]} min planning drive`,
    ];
  }
  return [
    `${stop.minutes[globalClosest]} min planning drive from ${PROVISION_HOUSE_LABEL[globalClosest]}, the closest house`,
  ];
}

function stopBlock(stop: ProvisionStop, filter: ProvisionFilter, house: ProvisionHouse | null): string[] {
  const lines = provisionPicks(stop, filter).flatMap((pick) => [
    `${PROVISION_MISSION_LABEL[pick.mission]} · ${PARTY_SIZE_LABEL[pick.party]}`,
    ...pick.items.map((item) => `- ${item}`),
  ]);
  return [
    stop.name,
    `${stop.area} · ${stop.address}`,
    ...driveBlock(stop, house),
    provisionSourceLabel(stop),
    stop.driveAnchor,
    stop.note,
    stop.sundayNote,
    ...lines,
    googleMapsSearchUrl(stop.mapsQuery),
  ];
}

export function buildProvisionList(filter: ProvisionFilter = {}): ProvisionList {
  const house = filter.house ?? null;
  const mission = filter.mission ?? 'all';
  const party = filter.party ?? 'all';
  const stops = filterProvisionStops(filter);
  const setting = house ? settingLine(house) : null;
  const kitchen = house ? kitchenLine(house) : null;
  const missionLabel = mission === 'all' ? 'All errands' : PROVISION_MISSION_LABEL[mission];
  const partyLabel = party === 'all' ? 'Any party' : PARTY_SIZE_LABEL[party];
  const houseLine = house
    ? `House: ${PROVISION_HOUSE_LABEL[house]}`
    : 'House: any — planning minutes use the closest house';
  const blocks = stops.flatMap((stop, index) => ['', `${index + 1}. ${stopBlock(stop, filter, house).join('\n')}`]);
  const text = [
    SUNDAY_HOURS_REMINDER,
    '',
    PROVISION_LIST_HEADING,
    houseLine,
    `Party: ${partyLabel}`,
    `Mission: ${missionLabel}`,
    ...(setting ? [setting] : []),
    ...(kitchen ? [kitchen] : []),
    originLine(house),
    provisionSortLine(house ?? undefined),
    PROVISION_ANCHOR_LINE,
    PROVISION_STOPS_NOTE,
    stops.length === 0 ? 'No stops match this filter.' : 'Stops in this filter.',
    ...blocks,
    '',
    SUNDAY_HOURS_REMINDER,
    PROVISION_LIST_CLOSING,
  ].join('\n');

  return {
    house,
    mission,
    party,
    setting,
    kitchen,
    stops,
    text,
    disclaimer: SUNDAY_HOURS_REMINDER,
    heading: PROVISION_LIST_HEADING,
  };
}
