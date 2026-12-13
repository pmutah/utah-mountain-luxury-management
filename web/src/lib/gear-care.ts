/**
 * Ski, wader, bike, and paddle staging for the Utah Mountain Luxury houses.
 *
 * Rooms, spa gear, septic, and the quiet-hours clock are read from the published
 * house catalog, stay guide, and house rules. Nothing here invents a boot dryer,
 * a ski locker, or a bike wash station.
 *
 * Pure functions never touch the DOM. The return checklist goes through a
 * Storage-shaped adapter under `uml-gear-care-v1:<house>`.
 */

import { formatQuietClock } from './gathering-layout';
import { houseProfile } from './house-catalog';
import { houseRules, quietHoursSentence } from './house-rules';
import { houseCheckout, houseStay } from './house-stay';
import type { HouseId } from './market/types';

export const GEAR_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type GearHouse = (typeof GEAR_HOUSES)[number];

export const GEAR_SPORTS = ['ski_snowboard', 'fly_fishing', 'mountain_bike', 'paddle_water'] as const;
export type GearSport = (typeof GEAR_SPORTS)[number];

export const GEAR_CARE_STORAGE_PREFIX = 'uml-gear-care-v1';
export const GEAR_CARE_STORAGE_VERSION = 1;
export const MAX_GEAR_CARE_CHARS = 8000;

export const GEAR_GUIDE_TITLE = 'Ski, Wader, Bike & Paddle';
export const COPY_ROUTINE_TITLE = 'Group Gear-Care & Entry Routine';

export const GEAR_HOUSE_LABEL: Record<GearHouse, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  together: 'River House & Ranch House',
};

export const GEAR_HOUSE_CHIP: Record<GearHouse, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
  together: 'Together',
};

export const GEAR_SPORT_LABEL: Record<GearSport, string> = {
  ski_snowboard: 'Ski & snowboard',
  fly_fishing: 'Fly fishing',
  mountain_bike: 'Mountain bike',
  paddle_water: 'Paddle & water',
};

export const GEAR_SPORT_DETAIL: Record<GearSport, string> = {
  ski_snowboard: 'Boots, boards, and wax',
  fly_fishing: 'Waders and rods',
  mountain_bike: 'Bikes and cleats',
  paddle_water: 'Boats and PFDs',
};

export const GEAR_TUNE_MAPS_QUERY = 'ski bike fly shop tune and rental Utah Valley Utah';
export const GEAR_MAPS_NOTE =
  'Nearby Utah Valley ski, bike, and fly-shop tuning and rentals. Map search only. No phone number and no price.';

export const WAX_RULE = 'No indoor ski waxing or scraping.';
export const FLOOR_RULE = 'No wet ski boots or muddy cleats on indoor floors or rugs.';
export const DRY_RULE = 'Dry waders and PFDs outdoors before storing them.';
export const SOAK_RINSE_RULE = 'Rinse off mud and sunscreen before soaking.';
export const NO_INVENTED_GEAR =
  'No house in this guide has a built-in boot dryer, a dedicated ski locker, or a bike wash station.';

export const RIVER_BOUNDARY =
  'The heated game garage is entry staging for boots, rods, and wet layers. The hot tub and the barrel sauna are outside. In winter, pre-condition on the 3 on-site EV chargers.';
export const RANCH_BOUNDARY =
  'The Ranch House has no barrel sauna, no septic, no EV chargers, and no Provo River frontage.';
export const LINDON_BOUNDARY =
  'The Lindon House has no hot tub, no barrel sauna, no septic, and no EV chargers.';
export const TOGETHER_BOUNDARY =
  'The heated game garage, the barrel sauna, and the 3 EV chargers stay at the River House. The pergola hot tub and the fenced lawn stay at the Ranch House. The Lindon House is not part of this canyon compound.';

const EXPECTED_QUIET_CLOCK = '10:00 PM \u2013 6:00 AM';

function publishedQuietClock(): string {
  const clocks = (['river', 'ranch', 'lindon'] as const).map((house) => formatQuietClock(quietHoursSentence(house)));
  if (clocks.some((clock) => clock !== EXPECTED_QUIET_CLOCK)) {
    throw new Error(`Quiet hours clock drifted: ${clocks.join(' | ')}`);
  }
  return EXPECTED_QUIET_CLOCK;
}

export const GEAR_QUIET_CLOCK = publishedQuietClock();

const QUIET_RULE = `Respect quiet hours ${GEAR_QUIET_CLOCK} for late-night gear unloading.`;

export type GearStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type GearCareLog = {
  v: typeof GEAR_CARE_STORAGE_VERSION;
  house: GearHouse;
  checkedIds: readonly string[];
};

export type GearCheckItem = {
  id: string;
  label: string;
  detail: string;
  houses: readonly HouseId[];
  sports: readonly GearSport[];
  togetherOnly?: boolean;
};

export type GearCheckView = GearCheckItem & {
  checked: boolean;
};

export type GearStation = {
  id: string;
  house: HouseId;
  kicker: string;
  title: string;
  citations: readonly string[];
  guidance: readonly string[];
};

export type GearCareQuery = {
  house?: GearHouse | HouseId | null;
  sport?: GearSport | null;
  checkedIds?: readonly string[] | null;
};

export type GearCareGuide = {
  title: typeof GEAR_GUIDE_TITLE;
  routineTitle: typeof COPY_ROUTINE_TITLE;
  house: GearHouse;
  houseLabel: string;
  sport: GearSport;
  sportLabel: string;
  quietClock: string;
  quietSentences: readonly string[];
  lead: string;
  boundary: string;
  stations: readonly GearStation[];
  sportCare: readonly string[];
  stewardship: readonly string[];
  checks: readonly GearCheckView[];
  checkedIds: readonly string[];
  mapsQuery: typeof GEAR_TUNE_MAPS_QUERY;
  mapsUrl: string;
  mapsNote: typeof GEAR_MAPS_NOTE;
  routine: string;
};

const DOLLAR = String.fromCharCode(36);
const UTAH_PREFIXES = ['801', '435'] as const;
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;

export function gearCopyViolations(text: string): string[] {
  const hits: string[] = [];
  if (text.includes(DOLLAR)) hits.push('price');
  if (UTAH_PREFIXES.some((prefix) => text.includes(`${prefix}-`)) || PHONE.test(text)) hits.push('phone');
  if (/\bdoor\s*code\b/i.test(text)) hits.push('door-code');
  if (/\bwi-?fi\b/i.test(text)) hits.push('wifi');
  if (/\bpassword\b/i.test(text)) hits.push('password');
  if (/\bbook now\b/i.test(text)) hits.push('book-now');
  if (/\binstantly book\b/i.test(text)) hits.push('instantly-book');
  if (/\bpay now\b/i.test(text)) hits.push('pay-now');
  if (/\brating\b/i.test(text)) hits.push('rating');
  if (/\b\d(?:\.\d)?\s*stars?\b/i.test(text)) hits.push('stars');
  if (/\bguaranteed?\b/i.test(text)) hits.push('guarantee');
  return hits;
}

function assertGearCopy(text: string, where: string): void {
  const hits = gearCopyViolations(text);
  if (hits.length > 0) throw new Error(`${where} failed guest copy rules: ${hits.join(', ')}`);
}

function catalogLines(house: HouseId): string[] {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
  ];
}

function requireExact(house: HouseId, line: string): string {
  const hit = catalogLines(house).find((item) => item === line);
  if (!hit) throw new Error(`house-catalog has no exact line for ${house}: ${line}`);
  return hit;
}

function requireNote(house: HouseId, title: string): string {
  const note = houseStay(house).notes.find((item) => item.title === title);
  if (!note) throw new Error(`${house} stay guide is missing the ${title} note`);
  return note.body;
}

function requireCheckout(house: HouseId, line: string): string {
  const hit = houseCheckout(house).find((item) => item === line);
  if (!hit) throw new Error(`${house} checkout is missing: ${line}`);
  return hit;
}

function requireRule(house: HouseId, id: string): string {
  const rule = houseRules(house).find((item) => item.id === id);
  if (!rule) throw new Error(`${house} is missing rule ${id}`);
  return rule.text;
}

function requireStorySlice(house: HouseId, pattern: RegExp): string {
  const story = houseProfile(house).story.find((line) => pattern.test(line));
  const hit = story?.match(pattern)?.[0];
  if (!hit) throw new Error(`${house} story is missing ${pattern}`);
  return hit;
}

function forbidAmenity(house: HouseId, pattern: RegExp): void {
  const hit = houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .find((line) => pattern.test(line));
  if (hit) throw new Error(`${house} now lists "${hit}". Revise the gear-care guide before shipping.`);
}

forbidAmenity('ranch', /sauna|septic|ev charger|provo river frontage|heated game garage/i);
forbidAmenity('lindon', /sauna|hot tub|septic|ev charger|heated game garage|pergola|barrel/i);
forbidAmenity('river', /pergola|stone fireplace|covered front porch|fenced yard/i);

const RIVER_GARAGE_TITLE = requireExact('river', 'A heated game garage');
const RIVER_GARAGE = requireExact('river', 'Heated game garage');
const RIVER_GARAGE_DETAIL = requireExact('river', 'About 850 sq ft of games and river gear.');
const RIVER_SPA_TITLE = requireExact('river', 'Hot tub and barrel sauna');
const RIVER_TUB = requireExact('river', 'Hot tub');
const RIVER_SAUNA = requireExact('river', 'Barrel sauna');
const RIVER_EV = requireExact('river', 'Three EV chargers');
const RIVER_FRONTAGE = requireExact('river', 'Provo River frontage');
const RIVER_SEPTIC = requireNote('river', 'Septic');
const RIVER_WATER = requireNote('river', 'The river');
const RANCH_YARD = requireExact('ranch', 'Fenced yard and lawn');
const RANCH_PERGOLA = requireExact('ranch', 'Hot tub under a pergola');
const RANCH_PERGOLA_DETAIL = requireExact('ranch', 'Under a timber pergola strung with lights, open year round.');
const RANCH_GAME_TITLE = requireExact('ranch', 'A game room for the group');
const RANCH_GAME_DETAIL = requireExact('ranch', 'Pool table, arcade cabinet, theater seating, and a bar downstairs.');
const RANCH_COVER = requireCheckout('ranch', 'Put the hot tub cover back on.');
const RANCH_TUB_RULE = requireRule('ranch', 'tub');
const LINDON_PORCH = requireExact('lindon', 'Covered front porch');
const LINDON_YARD = requireExact('lindon', 'Fenced yard');
const LINDON_FIRE = requireExact('lindon', 'Stone fireplace');
const LINDON_HEARTH = requireStorySlice('lindon', /stone fireplace in the living room/);

const RIVER_MUD = 'Never wash heavy river mud or sand into the drains, and never flush wipes.';
const RIVER_DRYER_LIMIT = 'This space is games and river gear. It is not a built-in boot dryer and not a dedicated ski locker.';
const RIVER_AIS = 'Clean-Drain-Dry waders, boots, and watercraft before they come inside. That is the Utah aquatic invasive species step. There is no separate wash station.';
const RIVER_EV_USE = 'In winter, pre-condition the car on one of the 3 on-site EV chargers before a cold start. The chargers do not dry boots.';
const RIVER_RINSE = 'Shower or rinse before the hot tub or the barrel sauna. Rinse off mud and sunscreen before soaking.';
const LINDON_HEARTH_RULE = 'Keep wet boots, gloves, and packs well back from the stone fireplace hearth.';

function assertLines(lines: readonly string[], where: string): void {
  for (const line of lines) assertGearCopy(line, where);
}

const RIVER_STATION: GearStation = {
  id: 'river-game-garage',
  house: 'river',
  kicker: 'River House entry',
  title: RIVER_GARAGE,
  citations: [
    RIVER_GARAGE_TITLE,
    RIVER_GARAGE,
    RIVER_GARAGE_DETAIL,
    RIVER_SPA_TITLE,
    RIVER_TUB,
    RIVER_SAUNA,
    RIVER_EV,
    RIVER_FRONTAGE,
    RIVER_SEPTIC,
    RIVER_WATER,
  ],
  guidance: [
    'Stage boots, rods, and wet layers in the heated game garage at the entry.',
    RIVER_DRYER_LIMIT,
    RIVER_RINSE,
    RIVER_MUD,
    RIVER_SEPTIC,
    RIVER_WATER,
    RIVER_AIS,
    RIVER_EV_USE,
  ],
};

const RANCH_STATION: GearStation = {
  id: 'ranch-entry-yard',
  house: 'ranch',
  kicker: 'Ranch House entry',
  title: 'Entry and fenced yard',
  citations: [RANCH_YARD, RANCH_PERGOLA, RANCH_PERGOLA_DETAIL, RANCH_GAME_TITLE, RANCH_GAME_DETAIL, RANCH_COVER, RANCH_TUB_RULE],
  guidance: [
    'Shake off at the entry and in the fenced yard before anyone crosses indoor floors or rugs.',
    'The game room stays dry. The pool table, arcade, theater seating, and bar are not a drying room.',
    'Rinse off mud and sunscreen before soaking in the hot tub under the pergola.',
    RANCH_COVER,
    RANCH_TUB_RULE,
  ],
};

const LINDON_STATION: GearStation = {
  id: 'lindon-porch-yard',
  house: 'lindon',
  kicker: 'Lindon House entry',
  title: 'Covered front porch and fenced yard',
  citations: [LINDON_PORCH, LINDON_YARD, LINDON_FIRE, LINDON_HEARTH],
  guidance: [
    'Shake off on the covered front porch and in the fenced yard.',
    LINDON_HEARTH_RULE,
    'For a ski, bike, or fly-shop tune or rental, use the Utah Valley map search. This card lists no phone number and no price.',
  ],
};

assertLines(RIVER_STATION.citations, 'river citations');
assertLines(RIVER_STATION.guidance, 'river guidance');
assertLines(RANCH_STATION.citations, 'ranch citations');
assertLines(RANCH_STATION.guidance, 'ranch guidance');
assertLines(LINDON_STATION.citations, 'lindon citations');
assertLines(LINDON_STATION.guidance, 'lindon guidance');
assertGearCopy(RIVER_BOUNDARY, 'river boundary');
assertGearCopy(RANCH_BOUNDARY, 'ranch boundary');
assertGearCopy(LINDON_BOUNDARY, 'lindon boundary');
assertGearCopy(TOGETHER_BOUNDARY, 'together boundary');

const STATIONS: Record<GearHouse, readonly GearStation[]> = {
  river: [RIVER_STATION],
  ranch: [RANCH_STATION],
  lindon: [LINDON_STATION],
  together: [RIVER_STATION, RANCH_STATION],
};

const BOUNDARY: Record<GearHouse, string> = {
  river: RIVER_BOUNDARY,
  ranch: RANCH_BOUNDARY,
  lindon: LINDON_BOUNDARY,
  together: TOGETHER_BOUNDARY,
};

const LEAD: Record<GearHouse, string> = {
  river: 'Stage boots, rods, and wet layers in the heated game garage before anyone crosses the floors.',
  ranch: 'Shake off at the entry and in the fenced yard. The game room stays dry. Rinse before the hot tub under the pergola, then put the cover back on.',
  lindon:
    'Shake off on the covered front porch and in the fenced yard. Keep wet boots, gloves, and packs well back from the stone fireplace. A tune or a rental is a Utah Valley map search.',
  together: TOGETHER_BOUNDARY,
};

for (const house of GEAR_HOUSES) assertGearCopy(LEAD[house], `${house} lead`);

const ALL_SPORTS: readonly GearSport[] = GEAR_SPORTS;
const WATER_SPORTS: readonly GearSport[] = ['fly_fishing', 'paddle_water'];
const ALL_HOUSES: readonly HouseId[] = ['river', 'ranch', 'lindon'];

export const GEAR_CHECKS: readonly GearCheckItem[] = [
  {
    id: 'quiet-unload',
    label: 'Keep late-night unloading inside quiet hours',
    detail: `Voices, tailgates, and gear bins stay down from ${GEAR_QUIET_CLOCK}.`,
    houses: ALL_HOUSES,
    sports: ALL_SPORTS,
  },
  {
    id: 'no-indoor-wax',
    label: 'No indoor ski waxing or scraping',
    detail: 'Wax, scrapers, and irons stay outside the living spaces, kitchens, and bedrooms.',
    houses: ALL_HOUSES,
    sports: ['ski_snowboard'],
  },
  {
    id: 'wet-boots-off-floors',
    label: 'Wet ski boots stay off indoor floors and rugs',
    detail: 'Leave them in the entry staging space until they are dry to the touch.',
    houses: ALL_HOUSES,
    sports: ['ski_snowboard'],
  },
  {
    id: 'muddy-cleats-off-floors',
    label: 'Muddy cleats stay off indoor floors and rugs',
    detail: 'Knock the mud off outside before anyone crosses a floor or a rug.',
    houses: ALL_HOUSES,
    sports: ['mountain_bike'],
  },
  {
    id: 'dry-waders',
    label: 'Dry waders outdoors before storing',
    detail: 'Hang them in the staging space until they are dry. Do not store them wet on a floor or a rug.',
    houses: ALL_HOUSES,
    sports: ['fly_fishing'],
  },
  {
    id: 'dry-pfds',
    label: 'Dry PFDs outdoors before storing',
    detail: 'Life jackets dry in the staging space before they go into a closet or a bin.',
    houses: ALL_HOUSES,
    sports: ['paddle_water'],
  },
  {
    id: 'river-stage',
    label: 'Stage boots, rods, and wet layers in the heated game garage',
    detail: RIVER_DRYER_LIMIT,
    houses: ['river'],
    sports: ALL_SPORTS,
  },
  {
    id: 'river-septic',
    label: 'Keep river mud, sand, and wipes out of the septic',
    detail: `${RIVER_MUD} ${RIVER_SEPTIC}`,
    houses: ['river'],
    sports: ALL_SPORTS,
  },
  {
    id: 'river-rinse-soak',
    label: 'Rinse mud and sunscreen before the hot tub or barrel sauna',
    detail: 'Shower or rinse first. Then soak. Mud and sunscreen stay out of the water.',
    houses: ['river'],
    sports: ALL_SPORTS,
  },
  {
    id: 'river-ais',
    label: 'Clean-Drain-Dry before river gear comes inside',
    detail: `${RIVER_WATER} ${RIVER_AIS}`,
    houses: ['river'],
    sports: WATER_SPORTS,
  },
  {
    id: 'river-ev',
    label: 'Pre-condition on an on-site EV charger when it is cold',
    detail: 'The 3 on-site EV chargers are for the car, not for boots.',
    houses: ['river'],
    sports: ALL_SPORTS,
  },
  {
    id: 'ranch-stage',
    label: 'Shake off at the entry and in the fenced yard',
    detail: 'Stage wet layers outside the living spaces. The fenced yard and the entry are the shake-off.',
    houses: ['ranch'],
    sports: ALL_SPORTS,
  },
  {
    id: 'ranch-game-dry',
    label: 'Keep the game room dry',
    detail: 'The pool table, arcade, theater seating, and bar stay dry. They are not a drying room.',
    houses: ['ranch'],
    sports: ALL_SPORTS,
  },
  {
    id: 'ranch-rinse-cover',
    label: 'Rinse before the pergola hot tub and put the cover back on',
    detail: `${SOAK_RINSE_RULE} ${RANCH_COVER}`,
    houses: ['ranch'],
    sports: ALL_SPORTS,
  },
  {
    id: 'ranch-day-water',
    label: 'Clean, Drain, and Dry day-trip water gear before it comes inside',
    detail: 'This yard has no wash station. If the day was on the water, Clean, Drain, and Dry before storing.',
    houses: ['ranch'],
    sports: WATER_SPORTS,
  },
  {
    id: 'lindon-stage',
    label: 'Shake off on the covered front porch and in the fenced yard',
    detail: 'Wet layers stay on the porch or in the fenced yard until the mud is off.',
    houses: ['lindon'],
    sports: ALL_SPORTS,
  },
  {
    id: 'lindon-hearth',
    label: 'Keep wet gear back from the stone fireplace',
    detail: LINDON_HEARTH_RULE,
    houses: ['lindon'],
    sports: ALL_SPORTS,
  },
  {
    id: 'lindon-day-water',
    label: 'Clean, Drain, and Dry day-trip water gear before it comes inside',
    detail: 'This house has no wash station. Dry waders and PFDs outdoors before storing.',
    houses: ['lindon'],
    sports: WATER_SPORTS,
  },
  {
    id: 'together-split',
    label: 'Leave each house gear care where it belongs',
    detail: TOGETHER_BOUNDARY,
    houses: [],
    sports: ALL_SPORTS,
    togetherOnly: true,
  },
];

function assertCheckIds(): void {
  const seen = new Set<string>();
  for (const item of GEAR_CHECKS) {
    if (!/^[a-z0-9-]+$/.test(item.id)) throw new Error(`Gear check id is not stable: ${item.id}`);
    if (seen.has(item.id)) throw new Error(`Gear check id repeats: ${item.id}`);
    seen.add(item.id);
    assertGearCopy(`${item.label} ${item.detail}`, item.id);
  }
}

assertCheckIds();

export function isGearHouse(value: unknown): value is GearHouse {
  return typeof value === 'string' && (GEAR_HOUSES as readonly string[]).includes(value);
}

export function isGearSport(value: unknown): value is GearSport {
  return typeof value === 'string' && (GEAR_SPORTS as readonly string[]).includes(value);
}

export function normalizeGearHouse(value: unknown): GearHouse {
  return isGearHouse(value) ? value : 'together';
}

export function normalizeGearSport(value: unknown): GearSport {
  return isGearSport(value) ? value : 'ski_snowboard';
}

/** Together is the River House and the Ranch House. The Lindon House stays out. */
export function gearHousesIn(house: GearHouse): HouseId[] {
  if (house === 'together') return ['river', 'ranch'];
  return [house];
}

export function gearCareStorageKey(house: GearHouse): string {
  return `${GEAR_CARE_STORAGE_PREFIX}:${house}`;
}

export function gearQuietSentences(house: GearHouse): string[] {
  const sentences = gearHousesIn(house)
    .map((id) => quietHoursSentence(id).trim())
    .filter((sentence) => sentence.length > 0 && gearCopyViolations(sentence).length === 0);
  return [...new Set(sentences)];
}

export function gearQuietClock(house: GearHouse): string {
  return gearQuietSentences(house).length > 0 ? GEAR_QUIET_CLOCK : '';
}

export function soakRinseApplies(house: GearHouse): boolean {
  return house === 'river' || house === 'ranch' || house === 'together';
}

export function gearStewardship(house: GearHouse): string[] {
  const lines = [WAX_RULE, FLOOR_RULE, DRY_RULE, QUIET_RULE, NO_INVENTED_GEAR];
  if (soakRinseApplies(house)) lines.push(SOAK_RINSE_RULE);
  return lines;
}

export function gearStations(house: GearHouse): readonly GearStation[] {
  return STATIONS[normalizeGearHouse(house)];
}

export function gearChecksFor(house: GearHouse, sport: GearSport): readonly GearCheckItem[] {
  const scope = normalizeGearHouse(house);
  const activity = normalizeGearSport(sport);
  return GEAR_CHECKS.filter((item) => {
    if (!item.sports.includes(activity)) return false;
    if (item.togetherOnly) return scope === 'together';
    if (scope === 'together') return item.houses.includes('river') || item.houses.includes('ranch');
    return item.houses.includes(scope);
  });
}

export function gearTuneMapsUrl(query: string = GEAR_TUNE_MAPS_QUERY): string {
  const clean = query.trim();
  if (!clean || gearCopyViolations(clean).length > 0) throw new Error('Gear tune map search is missing.');
  const params = new URLSearchParams({ api: '1', query: clean });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

function sportCare(house: GearHouse, sport: GearSport): string[] {
  const lines: string[] = [];
  const river = house === 'river' || house === 'together';
  const ranch = house === 'ranch' || house === 'together';
  const lindon = house === 'lindon';

  if (sport === 'ski_snowboard') {
    lines.push('No indoor ski waxing or scraping. Wet ski boots stay off indoor floors and rugs.');
    if (river) lines.push('At the River House, stage skis, boards, and boots in the heated game garage.');
    if (ranch) lines.push('At the Ranch House, knock snow off in the fenced yard. The game room stays dry.');
    if (lindon) {
      lines.push('At the Lindon House, leave wet boots on the covered front porch or in the fenced yard, well back from the stone fireplace.');
    }
  }

  if (sport === 'fly_fishing') {
    lines.push('Dry waders outdoors before storing them.');
    if (river) lines.push('At the River House, Clean-Drain-Dry waders and rods in the heated game garage. The Provo runs cold and fast.');
    if (ranch) {
      lines.push('At the Ranch House, dry waders in the fenced yard. If the day was on the water, Clean, Drain, and Dry before they come inside. The game room stays dry.');
    }
    if (lindon) {
      lines.push('At the Lindon House, dry waders on the covered front porch or in the fenced yard, well back from the stone fireplace.');
    }
  }

  if (sport === 'mountain_bike') {
    lines.push('Muddy cleats stay off indoor floors and rugs.');
    if (river) lines.push('At the River House, shake mud off before the heated game garage and keep heavy mud out of the drains.');
    if (ranch) lines.push('At the Ranch House, shake mud off in the fenced yard. The game room stays dry.');
    if (lindon) {
      lines.push('At the Lindon House, shake mud off on the covered front porch or in the fenced yard, and keep packs back from the stone fireplace.');
    }
  }

  if (sport === 'paddle_water') {
    lines.push('Dry PFDs outdoors before storing them.');
    if (river) lines.push('At the River House, Clean-Drain-Dry boats and life jackets before they come inside. Wear life jackets on the water.');
    if (ranch) lines.push('At the Ranch House, dry PFDs in the fenced yard. The game room stays dry.');
    if (lindon) {
      lines.push('At the Lindon House, dry PFDs on the covered front porch or in the fenced yard, well back from the stone fireplace.');
    }
  }

  assertLines(lines, `${house} ${sport} care`);
  return lines;
}

function allowedCheckIds(house: GearHouse): Set<string> {
  const ids = new Set<string>();
  for (const sport of GEAR_SPORTS) {
    for (const item of gearChecksFor(house, sport)) ids.add(item.id);
  }
  return ids;
}

export function emptyGearLog(house: GearHouse): GearCareLog {
  return { v: GEAR_CARE_STORAGE_VERSION, house, checkedIds: [] };
}

export function normalizeCheckedIds(house: GearHouse, value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = allowedCheckIds(house);
  const checked: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (!allowed.has(id) || checked.includes(id)) continue;
    checked.push(id);
  }
  return checked;
}

export function toggleGearCheck(log: GearCareLog, id: string): GearCareLog {
  const house = isGearHouse(log?.house) ? log.house : 'together';
  const current = normalizeCheckedIds(house, log?.checkedIds);
  if (!allowedCheckIds(house).has(id)) {
    return { v: GEAR_CARE_STORAGE_VERSION, house, checkedIds: current };
  }
  const checkedIds = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
  return { v: GEAR_CARE_STORAGE_VERSION, house, checkedIds };
}

function stationLines(station: GearStation): string[] {
  return [
    `${station.kicker} — ${station.title}`,
    `From the listing: ${station.citations.join(' | ')}`,
    ...station.guidance.map((line) => `- ${line}`),
  ];
}

function buildRoutine(guide: Omit<GearCareGuide, 'routine'>): string {
  const lines = [
    guide.routineTitle,
    '',
    `House: ${guide.houseLabel}`,
    `Sport: ${guide.sportLabel}`,
    `Quiet hours: ${guide.quietClock}`,
    ...guide.quietSentences,
    '',
    'Lead',
    guide.lead,
    '',
    'Boundary',
    guide.boundary,
    '',
    'Staging',
    ...guide.stations.flatMap((station) => ['', ...stationLines(station)]),
    '',
    'This sport',
    ...guide.sportCare.map((line) => `- ${line}`),
    '',
    'Stewardship',
    ...guide.stewardship.map((line) => `- ${line}`),
    '',
    'Return checklist',
    ...guide.checks.map((item) => `${item.checked ? '[x]' : '[ ]'} ${item.label} — ${item.detail}`),
    '',
    'Tune and rental search',
    guide.mapsNote,
    guide.mapsUrl,
    '',
    'Saved checks from other sports stay on this house list.',
  ];
  return lines.join('\n');
}

export function gearCareGuide(query: GearCareQuery = {}): GearCareGuide {
  const house = normalizeGearHouse(query.house);
  const sport = normalizeGearSport(query.sport);
  const stations = gearStations(house).map((station) => ({
    ...station,
    citations: [...station.citations],
    guidance: [...station.guidance],
  }));
  const care = sportCare(house, sport);
  const stewardship = gearStewardship(house);
  const visible = gearChecksFor(house, sport);
  const visibleIds = new Set(visible.map((item) => item.id));
  const checkedIds = normalizeCheckedIds(house, query.checkedIds).filter((id) => visibleIds.has(id));
  const checked = new Set(checkedIds);
  const checks = visible.map((item) => ({ ...item, checked: checked.has(item.id) }));
  const quietSentences = gearQuietSentences(house);
  const draft: Omit<GearCareGuide, 'routine'> = {
    title: GEAR_GUIDE_TITLE,
    routineTitle: COPY_ROUTINE_TITLE,
    house,
    houseLabel: GEAR_HOUSE_LABEL[house],
    sport,
    sportLabel: GEAR_SPORT_LABEL[sport],
    quietClock: gearQuietClock(house),
    quietSentences,
    lead: LEAD[house],
    boundary: BOUNDARY[house],
    stations,
    sportCare: care,
    stewardship,
    checks,
    checkedIds,
    mapsQuery: GEAR_TUNE_MAPS_QUERY,
    mapsUrl: gearTuneMapsUrl(),
    mapsNote: GEAR_MAPS_NOTE,
  };
  const routine = buildRoutine(draft);
  assertGearCopy(routine, `${house} ${sport} routine`);
  return { ...draft, routine };
}

export function loadGearCare(storage: GearStorage | null | undefined, house: GearHouse): GearCareLog {
  const scope = isGearHouse(house) ? house : 'together';
  const fallback = emptyGearLog(scope);
  if (!storage || !isGearHouse(house)) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(gearCareStorageKey(house));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || !raw.trim() || raw.length > MAX_GEAR_CARE_CHARS) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== GEAR_CARE_STORAGE_VERSION || record.house !== house) return fallback;
    return { v: GEAR_CARE_STORAGE_VERSION, house, checkedIds: normalizeCheckedIds(house, record.checkedIds) };
  } catch {
    return fallback;
  }
}

export function saveGearCare(storage: GearStorage | null | undefined, log: GearCareLog): void {
  if (!storage || !isGearHouse(log?.house)) return;
  const house = log.house;
  const payload = JSON.stringify({
    v: GEAR_CARE_STORAGE_VERSION,
    house,
    checkedIds: normalizeCheckedIds(house, log.checkedIds),
  });
  try {
    storage.setItem(gearCareStorageKey(house), payload);
  } catch {
    // The checklist on screen still works when storage is blocked or full.
  }
}

export function resetGearCare(storage: GearStorage | null | undefined, house: GearHouse): GearCareLog {
  const scope = isGearHouse(house) ? house : 'together';
  const fresh = emptyGearLog(scope);
  if (!storage || !isGearHouse(house)) return fresh;
  try {
    storage.removeItem(gearCareStorageKey(house));
  } catch {
    // A failed delete still returns a clean list for the screen.
  }
  return fresh;
}
