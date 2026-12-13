/**
 * Culinary and grocery directory for the Ranch House, the Lindon House, and the River House.
 *
 * Every spot is a published kitchen or store around Provo Canyon, Sundance, Midway, Heber,
 * and Utah Valley. Drive minutes are planning figures anchored to pins in `canyon-map.ts`
 * and to the house setting in `house-catalog.ts`. They are not live traffic.
 *
 * The pasted plan is a Nora wish list. It does not hold a table or place an order.
 */

import { CANYON_PINS, HOUSE_DESTINATION_QUERY, googleDirectionsUrl } from './canyon-map';
import { houseProfile } from './house-catalog';
import type { HouseId } from './market/types';

export const DINING_CATEGORIES = [
  'sundance_resort',
  'midway_heber',
  'valley_favorites',
  'coffee_bakery',
  'grocery_provisions',
] as const;

export type DiningCategory = (typeof DINING_CATEGORIES)[number];

export const DINING_VIBES = [
  'date_night',
  'large_group',
  'family_kids',
  'apres_ski',
  'private_catering',
] as const;

export type DiningVibe = (typeof DINING_VIBES)[number];

/** Ties on the closest-house badge go to the Ranch House, then Lindon, then the River House. */
const CLOSEST_TIE_BREAK: readonly HouseId[] = ['ranch', 'lindon', 'river'];

export const DINING_HOUSE_LABEL: Record<HouseId, { name: string; short: string }> = {
  ranch: { name: 'The Ranch House', short: 'the Ranch House' },
  lindon: { name: 'The Lindon House', short: 'the Lindon House' },
  river: { name: 'The River House', short: 'the River House' },
};

export const DINING_CATEGORY_LABEL: Record<DiningCategory, string> = {
  sundance_resort: 'Sundance Resort',
  midway_heber: 'Midway & Heber',
  valley_favorites: 'Valley favorites',
  coffee_bakery: 'Coffee & bakery',
  grocery_provisions: 'Grocery & provisions',
};

export const DINING_VIBE_LABEL: Record<DiningVibe, string> = {
  date_night: 'Date night',
  large_group: 'Large group',
  family_kids: 'Family & kids',
  apres_ski: 'Après-ski',
  private_catering: 'Private catering',
};

export const HOURS_DISCLAIMER =
  'Hours and seasonal menus change — especially on Sundays — confirm before driving';

export const NORA_WISH_HEADING = 'Nora reservation wish list';

export const DINING_PLAN_CLOSING =
  'This guide does not hold a table, place an order, or confirm a reservation.';

export type DiningSpot = {
  id: string;
  name: string;
  category: DiningCategory;
  vibes: readonly DiningVibe[];
  area: string;
  address: string;
  mapsQuery: string;
  website?: string;
  /** Typical non-rush minutes from each house. Not a live drive time. */
  minutes: Record<HouseId, number>;
  /** Which canyon-map corridor these planning minutes follow. */
  driveAnchor: string;
  note: string;
  sundayNote: string;
  noraWish: string;
};

export type DiningFilter = {
  house?: HouseId;
  category?: DiningCategory | 'all';
  vibe?: DiningVibe | 'all';
};

export type DiningPlan = {
  house: HouseId | null;
  setting: string | null;
  spots: readonly DiningSpot[];
  text: string;
  noraWishList: string;
  disclaimer: string;
};

function pinMinutes(id: string): Record<HouseId, number> {
  const pin = CANYON_PINS.find((row) => row.id === id);
  if (!pin) throw new Error(`Canyon map is missing the ${id} pin.`);
  return { ranch: pin.minutes.ranch, lindon: pin.minutes.lindon, river: pin.minutes.river };
}

/** Minutes past a canyon-map pin, added on each house's side of the drive. */
function pastPin(id: string, extra: Record<HouseId, number>): Record<HouseId, number> {
  const base = pinMinutes(id);
  return {
    ranch: base.ranch + extra.ranch,
    lindon: base.lindon + extra.lindon,
    river: base.river + extra.river,
  };
}

const sundanceMinutes = pinMinutes('sundance');
const riverwoodsMinutes = pinMinutes('riverwoods');
const lindonPin = pinMinutes('lindon');

/**
 * Eliane sits on State Street in Lindon, a few minutes from either valley house.
 * The canyon time from the River House is the Lindon pin itself.
 */
const elianeMinutes: Record<HouseId, number> = {
  ranch: lindonPin.ranch + 2,
  lindon: lindonPin.lindon + 5,
  river: lindonPin.river,
};

const hold = 'This wish does not hold a table.';
const noOrder = 'This wish does not place an order.';

export const DINING_SPOTS: readonly DiningSpot[] = [
  {
    id: 'tree-room',
    name: 'Tree Room',
    category: 'sundance_resort',
    vibes: ['date_night', 'private_catering'],
    area: 'Sundance Mountain Resort',
    address: '8841 N Alpine Loop Rd, Sundance, UT 84604',
    mapsQuery: 'Tree Room, Sundance Mountain Resort, 8841 N Alpine Loop Rd, Sundance, UT 84604',
    website: 'https://www.sundanceresort.com/dining/tree-room/',
    minutes: sundanceMinutes,
    driveAnchor: 'Sundance pin on the canyon map, up SR-92 from the River House.',
    note: 'The house guide describes fine dining among the resort art collection, and not every night. Ask the resort for a table, or about a private one.',
    sundayNote: 'Sunday is the night to double-check at Tree Room. Confirm before you drive.',
    noraWish: `Ask Nora to request a Tree Room dinner, or a private table if the group wants the room. ${hold}`,
  },
  {
    id: 'foundry-grill',
    name: 'Foundry Grill',
    category: 'sundance_resort',
    vibes: ['family_kids', 'large_group', 'apres_ski'],
    area: 'Sundance Mountain Resort',
    address: '8841 N Alpine Loop Rd, Sundance, UT 84604',
    mapsQuery: 'Foundry Grill, Sundance Mountain Resort, 8841 N Alpine Loop Rd, Sundance, UT 84604',
    website: 'https://www.sundanceresort.com/dining/foundry-grill/',
    minutes: sundanceMinutes,
    driveAnchor: 'Sundance pin on the canyon map, up SR-92 from the River House.',
    note: 'The house guide describes breakfast, lunch, and dinner by the hearth. Sunday brunch has been a reason to go. It is the practical table for a family or a group after skiing.',
    sundayNote: 'Sunday brunch has been on the Foundry calendar. Confirm before you drive.',
    noraWish: `Ask Nora to request a Foundry Grill table for the group. ${hold}`,
  },
  {
    id: 'owl-bar',
    name: 'Owl Bar',
    category: 'sundance_resort',
    vibes: ['date_night', 'large_group', 'apres_ski'],
    area: 'Sundance Mountain Resort',
    address: '8841 N Alpine Loop Rd, Sundance, UT 84604',
    mapsQuery: 'Owl Bar, Sundance Mountain Resort, 8841 N Alpine Loop Rd, Sundance, UT 84604',
    website: 'https://www.sundanceresort.com/dining/owl-bar/',
    minutes: sundanceMinutes,
    driveAnchor: 'Sundance pin on the canyon map, up SR-92 from the River House.',
    note: 'Historic village bar with live music and bar food. The house guide says first come, first served. This is the après stop when the lifts spin down.',
    sundayNote: 'Sunday hours at the Owl Bar move with the season. Confirm before you drive.',
    noraWish: `Ask Nora to note the Owl Bar for après. Seats are first come. ${hold}`,
  },
  {
    id: 'midway-mercantile',
    name: 'Midway Mercantile',
    category: 'midway_heber',
    vibes: ['date_night', 'large_group', 'family_kids', 'private_catering'],
    area: 'Main Street, Midway',
    address: '99 E Main Street, Midway, UT 84049',
    mapsQuery: 'Midway Mercantile, 99 E Main Street, Midway, UT 84049',
    website: 'https://www.midwaymercantile.com/',
    minutes: pastPin('deercreek', { ranch: 12, lindon: 12, river: 13 }),
    driveAnchor: 'Past the Deer Creek pin, then into Midway on Main Street.',
    note: 'New American cooking in a historic building on Main Street. The restaurant publishes a dining room and private occasions. A family can eat here, and so can a date.',
    sundayNote: 'A valley listing has shown Sunday dinner without Sunday lunch. Confirm before you drive.',
    noraWish: `Ask Nora to request a Midway Mercantile table, and to ask about a private occasion only if the group wants one. ${hold}`,
  },
  {
    id: 'blue-boar',
    name: 'Blue Boar Inn',
    category: 'midway_heber',
    vibes: ['date_night', 'private_catering'],
    area: 'Warm Springs Road, Midway',
    address: '1235 Warm Springs Rd, Midway, UT 84049',
    mapsQuery: 'Blue Boar Inn, 1235 Warm Springs Rd, Midway, UT 84049',
    website: 'https://theblueboarinn.com/',
    minutes: pastPin('deercreek', { ranch: 10, lindon: 10, river: 11 }),
    driveAnchor: 'Past the Deer Creek pin, on the Warm Springs side of Midway near the Homestead.',
    note: 'Inn restaurant in Midway, by the Homestead and Soldier Hollow corridor. A quiet dinner. Ask the inn if a private table is possible.',
    sundayNote: 'Inn dining hours change with the season, and Sunday is the day that moves. Confirm before you drive.',
    noraWish: `Ask Nora to request dinner at the Blue Boar Inn, and to ask about a private table. ${hold}`,
  },
  {
    id: 'back-40',
    name: 'Back 40 Ranch House Grill',
    category: 'midway_heber',
    vibes: ['family_kids', 'large_group', 'apres_ski'],
    area: 'US-40, Heber City',
    address: '1223 N Highway 40, Heber City, UT 84032',
    mapsQuery: 'Back 40 Ranch House Grill, 1223 N Highway 40, Heber City, UT 84032',
    website: 'https://www.back40utah.com/',
    minutes: pastPin('deercreek', { ranch: 17, lindon: 17, river: 17 }),
    driveAnchor: 'Past the Deer Creek pin, then north on US-40 in Heber.',
    note: 'Ranch-house grill using Heber Valley beef and cheese. A practical family table on the way between the canyon and Park City. They publish reservations for larger parties and may close early on a slow night.',
    sundayNote: 'Back 40 publishes a Sunday brunch and says a slow day can end early. Confirm before you drive.',
    noraWish: `Ask Nora to request a Back 40 table for a larger party. Smaller parties are walk-in. ${hold}`,
  },
  {
    id: 'block',
    name: 'Block Restaurant',
    category: 'valley_favorites',
    vibes: ['date_night', 'large_group'],
    area: 'North University Avenue, Provo',
    address: '3330 N University Ave, Provo, UT 84604',
    mapsQuery: 'Block Restaurant, 3330 N University Ave, Provo, UT 84604',
    website: 'https://blockrestaurantgroup.com/',
    minutes: pastPin('riverwoods', { ranch: 2, lindon: 2, river: 2 }),
    driveAnchor: 'Just south of the Riverwoods pin, on University Avenue toward the canyon mouth.',
    note: 'American cooking on north University Avenue, a couple of minutes south of the Shops at Riverwoods. A table for a celebration near the mouth of Provo Canyon.',
    sundayNote: 'Block posts hours that have shifted by the day of the week. Confirm Sunday before you drive.',
    noraWish: `Ask Nora to request a Block Restaurant table. ${hold}`,
  },
  {
    id: 'communal',
    name: 'Communal',
    category: 'valley_favorites',
    vibes: ['date_night', 'large_group'],
    area: 'Downtown Provo',
    address: '102 N University Ave, Provo, UT 84601',
    mapsQuery: 'Communal, 102 N University Ave, Provo, UT 84601',
    website: 'https://www.communalrestaurant.com/',
    minutes: pastPin('riverwoods', { ranch: 8, lindon: 6, river: 8 }),
    driveAnchor: 'Down University Avenue from the Riverwoods pin into downtown Provo.',
    note: 'Seasonal, shared plates in downtown Provo. The house guide says to reserve ahead. It is a date-night and group dinner, not a quick stop at the canyon mouth.',
    sundayNote: 'Communal has published Sunday brunch and dinner on other nights. Confirm which meal is open before you drive.',
    noraWish: `Ask Nora to request a Communal table. The kitchen confirms it. ${hold}`,
  },
  {
    id: 'pizzeria-712',
    name: 'Pizzeria 712',
    category: 'valley_favorites',
    vibes: ['family_kids', 'large_group'],
    area: 'State Street, Orem',
    address: '320 S State St #185, Orem, UT 84058',
    mapsQuery: 'Pizzeria 712, 320 S State St #185, Orem, UT 84058',
    website: 'https://www.pizzeria712.com/',
    minutes: { ranch: 12, lindon: 10, river: 24 },
    driveAnchor: 'State Street in Orem, on the valley floor between the Lindon houses and downtown Provo.',
    note: 'Wood-fired pizza in Orem. The house guide says a reservation helps. The Orem page has listed Sunday closed, so treat that as a pattern to check, not as today.',
    sundayNote: 'The Orem page has listed Sunday closed. Confirm before you drive.',
    noraWish: `Ask Nora to request a Pizzeria 712 table and to check Sunday before anyone drives. ${hold}`,
  },
  {
    id: 'red-iguana',
    name: 'Red Iguana',
    category: 'valley_favorites',
    vibes: ['family_kids', 'large_group', 'private_catering'],
    area: 'North Temple, Salt Lake City',
    address: '736 W North Temple St, Salt Lake City, UT 84116',
    mapsQuery: 'Red Iguana, 736 W North Temple St, Salt Lake City, UT 84116',
    website: 'https://www.rediguana.com/locations/red-iguana/',
    minutes: { ranch: 42, lindon: 43, river: 55 },
    driveAnchor: 'I-15 north to North Temple. Inside the Salt Lake airport planning time on the canyon map, and still a freeway drive.',
    note: 'The original Red Iguana on North Temple. Mexican cooking, including mole, plus a published catering note. This is a Salt Lake drive, not a canyon neighbor.',
    sundayNote: 'The original location has published Sunday hours. Confirm before you drive.',
    noraWish: `Ask Nora to request a Red Iguana table, or to ask about catering for a house meal. ${hold} ${noOrder}`,
  },
  {
    id: 'slackwater',
    name: 'Slackwater',
    category: 'valley_favorites',
    vibes: ['family_kids', 'large_group'],
    area: 'Shops at Riverwoods, Provo',
    address: 'Shops at Riverwoods, 4801 N University Ave, Provo, UT',
    mapsQuery: 'Slackwater, Shops at Riverwoods, 4801 N University Ave, Provo, UT',
    minutes: riverwoodsMinutes,
    driveAnchor: 'Riverwoods pin at the mouth of Provo Canyon.',
    note: 'Pizza and a patio at the Shops at Riverwoods, where the canyon road meets University Avenue. The house guide lists it as the easy group meal before the drive up.',
    sundayNote: 'Patio and kitchen hours move on Sunday, and with the weather. Confirm before you drive.',
    noraWish: `Ask Nora to request a Slackwater table when the group wants the patio. ${hold}`,
  },
  {
    id: 'sundance-deli',
    name: 'Sundance Deli',
    category: 'coffee_bakery',
    vibes: ['family_kids', 'apres_ski'],
    area: 'Sundance Mountain Resort',
    address: '8841 N Alpine Loop Rd, Sundance, UT 84604',
    mapsQuery: 'Sundance Deli, Sundance Mountain Resort, 8841 N Alpine Loop Rd, Sundance, UT 84604',
    website: 'https://www.sundanceresort.com/',
    minutes: sundanceMinutes,
    driveAnchor: 'Sundance pin on the canyon map, in the resort village.',
    note: 'Coffee, sandwiches, and something to take on a hike or the lift. The house guide lists it as the takeaway stop in the village. Nothing here is a dinner reservation.',
    sundayNote: 'A resort listing has shown the deli closed on Sunday. Confirm before you drive.',
    noraWish: `Note the Sundance Deli as a coffee and sandwich stop. Nothing to reserve. ${hold}`,
  },
  {
    id: 'eliane',
    name: 'Eliane French Bakery',
    category: 'coffee_bakery',
    vibes: ['family_kids'],
    area: 'State Street, Lindon',
    address: '139 S State St #7, Lindon, UT 84042',
    mapsQuery: 'Eliane French Bakery, 139 S State St #7, Lindon, UT 84042',
    minutes: elianeMinutes,
    driveAnchor: 'State Street in Lindon, a few minutes from the Ranch House and the Lindon House. Canyon time matches the Lindon pin.',
    note: 'Croissants, tarts, and take-home food in Lindon. The house guide says to go early. Published hours often skip a day, so check the door before a Sunday morning.',
    sundayNote: 'Published hours for this Lindon bakery often skip Sunday. Confirm before you drive.',
    noraWish: `Ask Nora to remind the group to stop at Eliane while the case is open. ${noOrder}`,
  },
  {
    id: 'rockwell',
    name: 'Rockwell Ice Cream',
    category: 'coffee_bakery',
    vibes: ['family_kids'],
    area: 'Downtown Provo',
    address: 'Provo, UT',
    mapsQuery: 'Rockwell Ice Cream, Provo, UT',
    minutes: pastPin('riverwoods', { ranch: 8, lindon: 6, river: 8 }),
    driveAnchor: 'Downtown Provo, the same planning drive as Communal, a block off Center Street.',
    note: 'Small-batch ice cream a block off Center Street, as the house guide describes it. A dessert stop after downtown dinner, not a table to hold.',
    sundayNote: 'Sunday hours at a downtown scoop shop move with the season. Confirm before you drive.',
    noraWish: `Note Rockwell for ice cream after dinner. Nothing to reserve. ${hold}`,
  },
  {
    id: 'harmons-orem',
    name: 'Harmons — Orem',
    category: 'grocery_provisions',
    vibes: ['family_kids', 'large_group'],
    area: '800 North, Orem',
    address: '870 E 800 N, Orem, UT 84097',
    mapsQuery: 'Harmons Grocery, 870 E 800 N, Orem, UT 84097',
    website: 'https://www.harmonsgrocery.com/locations',
    minutes: { ranch: 10, lindon: 8, river: 24 },
    driveAnchor: '800 North in Orem, the freeway exit the canyon route uses on the way to US-189.',
    note: 'Full grocery at 800 North in Orem. There is no grocery at Vivian Park, so stock the house before the last drive up the canyon. The group shops.',
    sundayNote: 'Grocery hours move on Sundays and holidays. Confirm before you drive.',
    noraWish: `Note Harmons in Orem as the provisions stop. ${noOrder}`,
  },
  {
    id: 'costco-lehi',
    name: 'Costco — Lehi',
    category: 'grocery_provisions',
    vibes: ['family_kids', 'large_group'],
    area: 'East Lehi',
    address: '198 N 1200 E, Lehi, UT 84043',
    mapsQuery: 'Costco Wholesale, 198 N 1200 E, Lehi, UT 84043',
    website: 'https://www.costco.com/w/-/ut/lehi/733',
    minutes: { ranch: 16, lindon: 14, river: 38 },
    driveAnchor: 'East Lehi, north of the Lindon houses toward the Thanksgiving Point corridor on the canyon map.',
    note: 'Warehouse club in east Lehi for a bulk provisions run before the canyon. Bring a membership. The group shops.',
    sundayNote: 'Warehouse hours move on Sundays. Confirm before you drive.',
    noraWish: `Note Costco in Lehi for bulk provisions. Membership is the guest's. ${noOrder}`,
  },
  {
    id: 'smiths-heber',
    name: "Smith's — Heber",
    category: 'grocery_provisions',
    vibes: ['family_kids', 'large_group'],
    area: 'Main Street, Heber City',
    address: '744 N Main Street, Heber City, UT 84032',
    mapsQuery: "Smith's Marketplace, 744 N Main Street, Heber City, UT 84032",
    minutes: pastPin('deercreek', { ranch: 16, lindon: 16, river: 16 }),
    driveAnchor: 'Past the Deer Creek pin, on Main Street in Heber, short of Back 40 on US-40.',
    note: "Full grocery on Main Street in Heber. Use it when the group would rather not drive down Provo Canyon for food. There is no grocery at Vivian Park.",
    sundayNote: 'Grocery hours move on Sundays and holidays. Confirm before you drive.',
    noraWish: `Note Smith's in Heber as the up-canyon grocery. ${noOrder}`,
  },
];

export function diningSpotById(id: string): DiningSpot | undefined {
  return DINING_SPOTS.find((spot) => spot.id === id);
}

export function closestHouse(spot: DiningSpot): HouseId {
  return CLOSEST_TIE_BREAK.reduce((best, house) => (spot.minutes[house] < spot.minutes[best] ? house : best));
}

function proximityKey(spot: DiningSpot, house?: HouseId): number {
  if (house) return spot.minutes[house];
  return Math.min(spot.minutes.ranch, spot.minutes.lindon, spot.minutes.river);
}

export function sortDiningSpots(spots: readonly DiningSpot[], house?: HouseId): DiningSpot[] {
  return [...spots].sort((a, b) => {
    const gap = proximityKey(a, house) - proximityKey(b, house);
    if (gap !== 0) return gap;
    return a.name.localeCompare(b.name);
  });
}

export function filterDiningSpots(filter: DiningFilter = {}): DiningSpot[] {
  const category = filter.category ?? 'all';
  const vibe = filter.vibe ?? 'all';
  const rows = DINING_SPOTS.filter((spot) => {
    if (category !== 'all' && spot.category !== category) return false;
    if (vibe !== 'all' && !spot.vibes.includes(vibe)) return false;
    return true;
  });
  return sortDiningSpots(rows, filter.house);
}

export function googleMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function diningDirectionsUrl(house: HouseId, spot: DiningSpot): string {
  return googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], spot.mapsQuery);
}

export function noraReservationWishList(spots: readonly DiningSpot[]): string {
  const lines = spots.map((spot) => `- ${spot.name} — ${spot.noraWish}`);
  return [NORA_WISH_HEADING, ...(lines.length > 0 ? lines : ['None yet.'])].join('\n');
}

function spotBlock(spot: DiningSpot, house: HouseId | null): string[] {
  const closest = closestHouse(spot);
  const fromHouse =
    house === null
      ? `${spot.minutes[closest]} min planning drive from ${DINING_HOUSE_LABEL[closest].name}, the closest house`
      : `${spot.minutes[house]} min planning drive from ${DINING_HOUSE_LABEL[house].name}`;
  return [
    spot.name,
    `${spot.area} · ${spot.address}`,
    fromHouse,
    `Closest house: ${DINING_HOUSE_LABEL[closest].name} · ${spot.minutes[closest]} min planning drive`,
    spot.driveAnchor,
    spot.note,
    spot.sundayNote,
    `Nora: ${spot.noraWish}`,
    googleMapsSearchUrl(spot.mapsQuery),
  ];
}

export function buildDiningPlan(filter: DiningFilter & { selectedIds?: readonly string[] } = {}): DiningPlan {
  const house = filter.house ?? null;
  const setting = house ? houseProfile(house).setting : null;
  const visible = filterDiningSpots(filter);
  const selectedIds = filter.selectedIds;
  const spots = selectedIds === undefined ? visible : visible.filter((spot) => selectedIds.includes(spot.id));
  const noraWishList = noraReservationWishList(spots);
  const categoryLabel =
    filter.category && filter.category !== 'all' ? DINING_CATEGORY_LABEL[filter.category] : 'All tables';
  const vibeLabel = filter.vibe && filter.vibe !== 'all' ? DINING_VIBE_LABEL[filter.vibe] : 'Any vibe';
  const houseLine = house
    ? `House: ${DINING_HOUSE_LABEL[house].name}`
    : 'House: any — planning minutes use the closest house';
  const selectionLine =
    spots.length === 0
      ? 'No tables are on this plan.'
      : selectedIds === undefined
        ? 'Every spot in this filter is listed. Check tables in the guide for a shorter plan.'
        : 'The group checked these tables.';
  const blocks = spots.flatMap((spot, index) => ['', `${index + 1}. ${spotBlock(spot, house).join('\n')}`]);
  const text = [
    HOURS_DISCLAIMER,
    '',
    'Dining plan for the group',
    houseLine,
    ...(setting ? [setting] : []),
    `Showing: ${categoryLabel} · ${vibeLabel}`,
    selectionLine,
    'Planning drives, not live traffic. Add time in a storm or when US-189 is slow.',
    ...blocks,
    '',
    noraWishList,
    '',
    HOURS_DISCLAIMER,
    DINING_PLAN_CLOSING,
  ].join('\n');

  return {
    house,
    setting,
    spots,
    text,
    noraWishList,
    disclaimer: HOURS_DISCLAIMER,
  };
}
