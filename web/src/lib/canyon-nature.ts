/**
 * Four-season Wasatch field guide for the Utah Mountain Luxury houses.
 *
 * Elevations, planning minutes, and place names come from the canyon map and
 * `mountain-terrain.ts`. House sentences come from `house-catalog.ts`.
 * Cascade Springs has no published drive minute. The upper Alpine Loop closes
 * in winter. This module does not report live road status, quote a discharge,
 * or promise a sighting.
 *
 * Pure functions never touch the DOM. The spotting log goes through a
 * Storage-shaped adapter under `uml-canyon-nature-v1:<house>`.
 */

import { CANYON_LIVE_PORTALS, CANYON_PINS } from './canyon-map';
import { houseProfile } from './house-catalog';
import type { HouseId } from './market/types';
import {
  SUNDANCE_PEAK_ELEVATION_FT,
  TIMPANOGOS_ELEVATION_FT,
  UTAH_LAKE_ELEVATION_FT,
  formatFeet,
} from './mountain-terrain';

export const NATURE_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type NatureHouse = (typeof NATURE_HOUSES)[number];

export const NATURE_SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type NatureSeason = (typeof NATURE_SEASONS)[number];

export const NATURE_CATEGORIES = ['wildlife', 'birds', 'flora', 'foliage'] as const;
export type NatureCategory = (typeof NATURE_CATEGORIES)[number];

export const NATURE_STORAGE_PREFIX = 'uml-canyon-nature-v1';
export const NATURE_STORAGE_VERSION = 1;
export const MAX_NATURE_LOG_CHARS = 8000;

export const FIELD_NOTES_TITLE = 'Family Nature Field Walk Notes';
export const FIELD_NOTES_AUDIENCE = 'For the family on a field walk. A sighting is never promised.';

/** Used when month is omitted and no clock is passed. The function does not read the clock itself. */
export const DEFAULT_NATURE_SEASON: NatureSeason = 'autumn';

export const SEASON_LABEL: Record<NatureSeason, string> = {
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
};

export const CATEGORY_LABEL: Record<NatureCategory, string> = {
  wildlife: 'Wildlife',
  birds: 'Birds',
  flora: 'Flora',
  foliage: 'Foliage',
};

export const NATURE_HOUSE_LABEL: Record<NatureHouse, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  together: 'River House & Ranch House',
};

export const PLANNING_MINUTE_NOTE =
  'Planning minutes come from the canyon map, not live traffic. This guide does not report live road status.';

export type NatureStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type NatureLog = {
  v: typeof NATURE_STORAGE_VERSION;
  house: NatureHouse;
  checkedIds: readonly string[];
};

export type NatureSighting = {
  id: string;
  commonName: string;
  category: NatureCategory;
  seasons: readonly NatureSeason[];
  houses: readonly NatureHouse[];
  where: Readonly<Record<NatureHouse, string | null>>;
  look: string;
  ethic: string;
};

export type NatureChapter = {
  house: NatureHouse;
  season: NatureSeason;
  seasonLabel: string;
  title: string;
  place: string;
  window: string;
  honesty: string;
  places: readonly string[];
  paragraphs: readonly string[];
};

export type FieldNotesQuery = {
  house?: NatureHouse | HouseId | null;
  month?: number | null;
  season?: NatureSeason | null;
  category?: NatureCategory | 'all' | null;
  checkedIds?: readonly string[] | null;
  /** Used only when `month` and `season` are both omitted. */
  clock?: Date | null;
};

export type FieldNotes = {
  title: typeof FIELD_NOTES_TITLE;
  house: NatureHouse;
  houseLabel: string;
  season: NatureSeason;
  seasonLabel: string;
  category: NatureCategory | 'all';
  chapter: NatureChapter;
  sightings: readonly NatureSighting[];
  checkedIds: readonly string[];
  stewardship: readonly string[];
  text: string;
};

type HouseNote = Partial<Record<HouseId, string>>;

type SightingSeed = {
  id: string;
  commonName: string;
  category: NatureCategory;
  seasons: readonly NatureSeason[];
  look: string;
  ethic: string;
  notes: HouseNote;
};

const COPY_RULES: ReadonlyArray<{ id: string; pattern: RegExp }> = [
  { id: 'price', pattern: /\$/ },
  { id: 'phone-801', pattern: /801-/ },
  { id: 'phone-435', pattern: /435-/ },
  { id: 'phone', pattern: /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/ },
  { id: 'door-code', pattern: /\bdoor\s*code\b/i },
  { id: 'wifi', pattern: /\bwi-?fi\b/i },
  { id: 'password', pattern: /\bpassword\b/i },
  { id: 'book-now', pattern: /\bbook now\b/i },
  { id: 'instantly-book', pattern: /\binstantly book\b/i },
  { id: 'pay-now', pattern: /\bpay now\b/i },
  { id: 'guaranteed', pattern: /\bguaranteed\b/i },
  { id: 'guarantee', pattern: /\bguarantee\b/i },
  { id: 'you-will-see', pattern: /\byou will see\b/i },
  { id: 'always-see', pattern: /\balways see\b/i },
  { id: 'rating', pattern: /\brating\b/i },
  { id: 'stars', pattern: /\b\d(?:\.\d)?\s*stars?\b/i },
];

const ALL_SEASONS: readonly NatureSeason[] = NATURE_SEASONS;
const WARM_SEASONS: readonly NatureSeason[] = ['spring', 'summer', 'autumn'];

function requirePin(id: string) {
  const pin = CANYON_PINS.find((item) => item.id === id);
  if (!pin) throw new Error(`Canyon map is missing the ${id} pin.`);
  return pin;
}

function requirePortal(id: string) {
  const portal = CANYON_LIVE_PORTALS.find((item) => item.id === id);
  if (!portal) throw new Error(`Canyon map is missing the ${id} portal.`);
  return portal;
}

function catalogLines(house: HouseId): string[] {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
  ];
}

function requireLine(house: HouseId, pattern: RegExp): string {
  const hit = catalogLines(house).find((line) => pattern.test(line));
  if (!hit) throw new Error(`house-catalog has no line for ${house} matching ${pattern}`);
  return hit;
}

function requireExact(house: HouseId, line: string): string {
  const hit = catalogLines(house).find((item) => item === line);
  if (!hit) throw new Error(`house-catalog has no exact line for ${house}: ${line}`);
  return hit;
}

function forbidAmenity(house: HouseId, pattern: RegExp): void {
  const hit = houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .find((line) => pattern.test(line));
  if (hit) throw new Error(`${house} now lists "${hit}". Revise the nature guide before shipping.`);
}

function matched(line: string, pattern: RegExp): string {
  const hit = line.match(pattern);
  if (!hit?.[0]) throw new Error(`Published line did not match ${pattern}`);
  return hit[0];
}

const vivian = requirePin('vivian');
const ranchPin = requirePin('ranch');
const lindonPin = requirePin('lindon');
const bridal = requirePin('bridal');
const sundance = requirePin('sundance');
const alpinePortal = requirePortal('alpine-loop');
const udotPortal = requirePortal('udot-canyon');

const riverLodgeLine = requireLine('river', /riverside lodge/i);
const riverBankLine = requireLine('river', /River frontage at Vivian Park/);
const ranchScaleLine = requireLine('ranch', /half-acre lot/);
const ranchYardLine = requireExact('ranch', 'Fenced yard and lawn');
const ranchMouthLine = requireLine('ranch', /Provo Canyon mouth/);
const lindonPeakLine = requireLine('lindon', /Mount Timpanogos fills the kitchen window/);
const lindonAquaticsLine = requireLine('lindon', /Lindon Aquatics Center/);

forbidAmenity('lindon', /hot tub|sauna|river frontage/i);
forbidAmenity('ranch', /river frontage/i);

const riverPlaceFact = matched(riverLodgeLine, /riverside lodge on the Provo River at Vivian Park/i);
const ranchLotFact = matched(ranchScaleLine, /half-acre lot/i);
const ranchMouthFact = matched(ranchMouthLine, /Provo Canyon mouth/);
const lindonAquaticsFact = matched(lindonAquaticsLine, /Lindon Aquatics Center/);

export const ALPINE_LOOP_SEASONAL_URL = alpinePortal.href;
export const UDOT_CANYON_URL = udotPortal.href;

export const ROAD_STATUS_LINE = `This guide does not report live road status. Check UDOT for US-189 and SR-92 before you drive: ${UDOT_CANYON_URL}`;

export const STEWARDSHIP_LINES = [
  'Dusk and dawn are when mule deer and moose step onto US-189 and SR-92. Slow down and use your headlights.',
  'Give a moose a wide space. Never approach or corner one against a car, a fence, or the bank.',
  'In warm weather, Great Basin rattlesnakes use sunny rocks on the canyon and the foothills. Watch a hand and a foot, and do not handle a snake.',
  'Secure food and trash. Never feed wildlife.',
  'Leave No Trace. Never pick wildflowers.',
] as const;

const FLOWER_ETHIC = 'Leave No Trace. Never pick wildflowers. Photograph the plant and leave it.';
const MOOSE_ETHIC = 'Give a moose a wide space. Never approach or corner one.';
const BABY_ETHIC = 'A still fawn, calf, or poult is not abandoned. Stay back and leave.';
const TRACK_ETHIC = 'Read tracks from an established trail. Do not follow them into willow cover.';
const BIRD_ETHIC = 'Watch from the path or the bank. Do not wade closer, and do not flush a bird off the water.';
const FISH_ETHIC = 'This card does not cover fishing rules. Watch from the bank.';

const SIGHTING_SEEDS: readonly SightingSeed[] = [
  {
    id: 'mule-deer',
    commonName: 'Mule deer',
    category: 'wildlife',
    seasons: ALL_SEASONS,
    look: 'Canyon and foothill mule deer feed at the edge of cover and cross roads at dusk and dawn.',
    ethic: 'Slow down at dusk and dawn. Do not approach a deer on the shoulder.',
    notes: {
      river: 'Canyon mule deer move between the Provo River bottom and the slopes above Vivian Park.',
      ranch: 'Mule deer use the oak-maple foothills and the edge of the meadow.',
      lindon: 'Mule deer use the Utah Valley foothills and the Bonneville Shoreline bench.',
    },
  },
  {
    id: 'wild-turkey',
    commonName: 'Wild turkey',
    category: 'wildlife',
    seasons: ALL_SEASONS,
    look: 'Wild turkeys work oak mast and the edges of foothill meadows. Some winters the flock stays low, and some winters it does not.',
    ethic: 'Never feed turkeys. A fed flock ends up in the road.',
    notes: {
      ranch: 'Wild turkeys use the oak-maple foothills beside the meadow.',
    },
  },
  {
    id: 'canyon-moose',
    commonName: 'Moose',
    category: 'wildlife',
    seasons: ['autumn', 'winter'],
    look: 'Moose use willow corridors as snow pushes them down-canyon. They are not curious livestock.',
    ethic: MOOSE_ETHIC,
    notes: {
      river: 'Moose use willow corridors along the Provo River in the cold months.',
      ranch: 'Moose use willow corridors in the nearby Provo Canyon in the cold months. This is a canyon drive, not the Center Street meadow.',
    },
  },
  {
    id: 'canyon-elk',
    commonName: 'Elk',
    category: 'wildlife',
    seasons: ['winter'],
    look: 'Elk winter in willow corridors and on windblown canyon slopes.',
    ethic: 'Watch from a distance and keep the trail. Never crowd an elk toward the road.',
    notes: {
      river: 'Elk winter in the canyon willow corridors along the Provo River.',
      ranch: 'Elk winter along willow corridors in the nearby canyon. The meadow is not an elk pasture.',
    },
  },
  {
    id: 'river-trout',
    commonName: 'River trout',
    category: 'wildlife',
    seasons: ALL_SEASONS,
    look: 'Trout hold in the Provo River. Rises and hunting birds mark the water. This is a wildlife note.',
    ethic: FISH_ETHIC,
    notes: {
      river: 'Trout hold in the Provo River at Vivian Park.',
      ranch: 'Trout hold in the nearby Provo River corridor. They are not in the meadow.',
    },
  },
  {
    id: 'young-wildlife',
    commonName: 'Young wildlife',
    category: 'wildlife',
    seasons: ['spring'],
    look: 'Spring is when fawns, calves, and poults lie still near cover. Still does not mean abandoned.',
    ethic: BABY_ETHIC,
    notes: {
      river: 'A fawn or calf may lie still near the river willows. View from the path.',
      ranch: 'A fawn or a turkey poult may lie still in the oak edge of the meadow.',
      lindon: 'A fawn may lie still on the foothill bench above the valley.',
    },
  },
  {
    id: 'snowshoe-tracks',
    commonName: 'Snowshoe tracks',
    category: 'wildlife',
    seasons: ['winter'],
    look: 'New snow holds a night of tracks. The walk is the reading of them, on an established trail.',
    ethic: TRACK_ETHIC,
    notes: {
      river: 'Quiet snowshoe tracks on established trails above Vivian Park.',
      ranch: 'Quiet snowshoe tracks on established trails in the nearby canyon.',
    },
  },
  {
    id: 'american-dipper',
    commonName: 'American dipper',
    category: 'birds',
    seasons: ALL_SEASONS,
    look: 'A small gray bird that walks underwater on river rocks, including where winter water stays open.',
    ethic: BIRD_ETHIC,
    notes: {
      river: 'American dippers walk the Provo River rocks at Vivian Park.',
      ranch: 'American dippers walk the nearby Provo River, including the Vivian Park corridor. They are not a meadow bird.',
    },
  },
  {
    id: 'osprey',
    commonName: 'Osprey',
    category: 'birds',
    seasons: ['spring', 'summer'],
    look: 'Osprey fish open river water in the warm months. A quiet week is a normal week.',
    ethic: BIRD_ETHIC,
    notes: {
      river: 'Osprey fish the Provo River at Vivian Park in the warm months.',
      ranch: 'Osprey fish the nearby Provo River in the warm months. Look on a canyon drive, not over the meadow.',
    },
  },
  {
    id: 'red-tailed-hawk',
    commonName: 'Red-tailed hawk',
    category: 'birds',
    seasons: ALL_SEASONS,
    look: 'Red-tailed hawks circle foothill and canyon thermals and perch on bare cottonwoods and oaks.',
    ethic: 'Keep the binoculars up and the distance long. Do not approach a nest tree.',
    notes: {
      river: 'Red-tailed hawks circle the canyon slopes above the river.',
      ranch: 'Red-tailed hawks circle the oak-maple foothills and the meadow.',
      lindon: 'Red-tailed hawks circle the valley and the Timpanogos foothills.',
    },
  },
  {
    id: 'bald-eagle-river',
    commonName: 'Bald eagle, Provo River',
    category: 'birds',
    seasons: ['winter'],
    look: 'Bald eagles hunt unfrozen river stretches where fish stay available. A hard freeze moves them.',
    ethic: BIRD_ETHIC,
    notes: {
      river: 'Bald eagles hunt unfrozen stretches of the Provo River at Vivian Park.',
      ranch: 'Bald eagles hunt unfrozen stretches of the nearby Provo River. The Center Street meadow is not open water.',
    },
  },
  {
    id: 'bald-eagle-lake',
    commonName: 'Bald eagle, Utah Lake',
    category: 'birds',
    seasons: ['winter'],
    look: 'Bald eagles use Utah Lake when the shore stays open. A frozen week moves them.',
    ethic: 'Stay on the public shore. Do not walk out on ice to get closer.',
    notes: {
      lindon: 'Bald eagles use Utah Lake when the shore stays open. The lake sets the day.',
    },
  },
  {
    id: 'spring-songbirds',
    commonName: 'Spring songbirds',
    category: 'birds',
    seasons: ['spring'],
    look: 'Migrating songbirds stop in cottonwoods, oaks, and valley trees. The mix changes with the weather.',
    ethic: 'Listen first. Do not play calls at a bird, and do not leave the path to flush one.',
    notes: {
      river: 'Migrating songbirds use the canyon cottonwoods along the Provo River.',
      ranch: 'Migrating songbirds use the foothill oaks beside the meadow.',
      lindon: 'Migrating songbirds use valley trees and the Bonneville Shoreline bench.',
    },
  },
  {
    id: 'utah-lake-shorebirds',
    commonName: 'Utah Lake shorebirds',
    category: 'birds',
    seasons: WARM_SEASONS,
    look: 'Shorebirds such as avocets and black-necked stilts are often reported on Utah Lake mudflats. Water level and the week decide the flock.',
    ethic: 'Stay off the mud if you would sink or flush the flock. This is not a rarity list.',
    notes: {
      lindon: 'Utah Lake is the shorebird reach from the valley house. Avocets and black-necked stilts are the usual reports.',
    },
  },
  {
    id: 'lupine',
    commonName: 'Lupine',
    category: 'flora',
    seasons: ['summer'],
    look: 'Lupine is often an early summer wave on Timpanogos benches and around Sundance.',
    ethic: FLOWER_ETHIC,
    notes: {
      river: 'Lupine on the Sundance benches and the Timpanogos slopes, a canyon drive from Vivian Park.',
      ranch: 'Lupine on the Timpanogos slopes and around Sundance, a canyon drive from the foothills.',
      lindon: 'Lupine on the Timpanogos slopes above the valley.',
    },
  },
  {
    id: 'indian-paintbrush',
    commonName: 'Indian paintbrush',
    category: 'flora',
    seasons: ['summer'],
    look: 'Indian paintbrush often opens with the lupine on the same benches.',
    ethic: FLOWER_ETHIC,
    notes: {
      river: 'Indian paintbrush on the Sundance benches and the Timpanogos slopes above Vivian Park.',
      ranch: 'Indian paintbrush on the nearby canyon benches and the Timpanogos slopes.',
      lindon: 'Indian paintbrush on the Timpanogos slopes above the valley.',
    },
  },
  {
    id: 'columbine',
    commonName: 'Columbine',
    category: 'flora',
    seasons: ['summer'],
    look: 'Columbine holds in seep shade and aspen shade after the first meadow wave.',
    ethic: FLOWER_ETHIC,
    notes: {
      river: 'Columbine in seep and aspen shade, including Cascade Springs when the upper Alpine Loop is open.',
      ranch: 'Columbine in nearby canyon seep shade and at Cascade Springs when the seasonal road is open.',
      lindon: 'Columbine in Timpanogos seep shade, and at Cascade Springs when the seasonal road is open.',
    },
  },
  {
    id: 'fireweed',
    commonName: 'Fireweed',
    category: 'flora',
    seasons: ['summer'],
    look: 'Fireweed follows later in summer on higher meadows and disturbed canyon slopes.',
    ethic: FLOWER_ETHIC,
    notes: {
      river: 'Fireweed on the higher Sundance and Timpanogos meadows later in summer.',
      ranch: 'Fireweed on the higher nearby canyon meadows later in summer.',
      lindon: 'Fireweed on the higher Timpanogos meadows later in summer.',
    },
  },
  {
    id: 'gambel-oak',
    commonName: 'Gambel oak',
    category: 'flora',
    seasons: WARM_SEASONS,
    look: 'Gambel oak clothes the Wasatch foothills. It is the oak in the oak-maple bands.',
    ethic: FLOWER_ETHIC,
    notes: {
      ranch: 'Gambel oak clothes the foothills beside the meadow.',
      lindon: 'Gambel oak clothes the Bonneville Shoreline bench above the valley.',
    },
  },
  {
    id: 'quaking-aspen',
    commonName: 'Quaking aspen',
    category: 'foliage',
    seasons: ['autumn'],
    look: 'Quaking aspen turns gold on the Alpine Loop and the Sundance benches. High benches often turn before the canyon bottom.',
    ethic: 'Leave every stem. Elevation and frost still pick the week.',
    notes: {
      river: 'Quaking aspen on the Alpine Loop and the Sundance benches above Vivian Park.',
      ranch: 'Quaking aspen on the nearby canyon ridges and the Alpine Loop. The ridge carries the color.',
      lindon: 'Quaking aspen on the Timpanogos slopes and on an Alpine Loop drive.',
    },
  },
  {
    id: 'bigtooth-maple',
    commonName: 'Bigtooth maple',
    category: 'foliage',
    seasons: ['autumn'],
    look: 'Bigtooth maple turns red and orange along Provo Canyon and the lower Alpine Loop. Mid-September to mid-October is the typical span.',
    ethic: 'Leave every stem. Frost at the benches moves the exact days.',
    notes: {
      river: 'Bigtooth maple along Provo Canyon and the lower Alpine Loop above the river.',
      ranch: 'Bigtooth maple on the oak-maple foothills and up the nearby canyon.',
      lindon: 'Bigtooth maple and oak on the Bonneville Shoreline bench, with more color on an Alpine Loop drive.',
    },
  },
];

function composeTogether(notes: HouseNote): string | null {
  const parts: string[] = [];
  if (notes.river) parts.push(`From the River House: ${notes.river}`);
  if (notes.ranch) parts.push(`From the Ranch House: ${notes.ranch}`);
  return parts.length > 0 ? parts.join(' ') : null;
}

function housesFor(where: Record<NatureHouse, string | null>): NatureHouse[] {
  return NATURE_HOUSES.filter((house) => where[house] !== null);
}

export function natureCopyViolations(text: string): string[] {
  return COPY_RULES.filter((rule) => rule.pattern.test(text)).map((rule) => rule.id);
}

function assertHouseCopy(house: NatureHouse, text: string, label: string): void {
  const hits = natureCopyViolations(text);
  if (hits.length > 0) throw new Error(`${label} failed the guest copy guard: ${hits.join(', ')}`);
  if (house === 'ranch' && /river frontage|hot tub|sauna/i.test(text)) {
    throw new Error(`${label} claims river frontage or a tub on the Ranch House.`);
  }
  if (house === 'lindon' && /river frontage|hot tub|sauna|vivian park/i.test(text)) {
    throw new Error(`${label} claims canyon riverfront or a tub on the Lindon House.`);
  }
  if (house === 'together' && /Lindon House|Harcliff|Aquatics|Utah Lake|Bonneville/.test(text)) {
    throw new Error(`${label} includes the Lindon House in the two-house compound.`);
  }
}

function buildSightings(): NatureSighting[] {
  const rows = SIGHTING_SEEDS.map((seed) => {
    const where: Record<NatureHouse, string | null> = {
      river: seed.notes.river ?? null,
      ranch: seed.notes.ranch ?? null,
      lindon: seed.notes.lindon ?? null,
      together: composeTogether(seed.notes),
    };
    for (const house of NATURE_HOUSES) {
      const line = where[house];
      if (line) assertHouseCopy(house, `${seed.look} ${line} ${seed.ethic}`, seed.id);
    }
    return {
      id: seed.id,
      commonName: seed.commonName,
      category: seed.category,
      seasons: seed.seasons,
      houses: housesFor(where),
      where,
      look: seed.look,
      ethic: seed.ethic,
    };
  });
  const ids = rows.map((row) => row.id);
  if (new Set(ids).size !== ids.length) throw new Error('Nature sighting ids must be unique.');
  return rows;
}

export const NATURE_SIGHTINGS: readonly NatureSighting[] = buildSightings();

const NEARBY_RIVER_IDS = [
  'american-dipper',
  'osprey',
  'river-trout',
  'bald-eagle-river',
  'canyon-moose',
  'canyon-elk',
  'snowshoe-tracks',
] as const;

for (const id of NEARBY_RIVER_IDS) {
  const row = NATURE_SIGHTINGS.find((item) => item.id === id);
  if (!row?.where.ranch || !/nearby/i.test(row.where.ranch)) {
    throw new Error(`${id} must describe the Ranch House reach as nearby canyon or river, not yard frontage.`);
  }
}

function feet(elevationFt: number): string {
  return formatFeet(elevationFt);
}

function alpineParagraph(house: NatureHouse): string {
  const drive =
    house === 'together'
      ? `Sundance is ${sundance.minutes.river} planning minutes from the River House and ${sundance.minutes.ranch} planning minutes from the Ranch House.`
      : house === 'lindon'
        ? `Sundance is ${sundance.minutes.lindon} planning minutes from the Lindon House.`
        : house === 'ranch'
          ? `Sundance is ${sundance.minutes.ranch} planning minutes from the Ranch House.`
          : `Sundance is ${sundance.minutes.river} planning minutes from the River House.`;
  return [
    alpinePortal.detail,
    'Cascade Springs sits on the upper SR-92 Alpine Loop past Sundance, toward American Fork Canyon.',
    drive,
    'The canyon map does not publish a separate Cascade Springs drive time.',
    PLANNING_MINUTE_NOTE,
    ALPINE_LOOP_SEASONAL_URL,
  ].join(' ');
}

function placeFor(house: NatureHouse): string {
  if (house === 'river') {
    return `The River House is a ${riverPlaceFact}. ${riverBankLine} Vivian Park sits at ${feet(vivian.elevationFt)}. ${vivian.note}`;
  }
  if (house === 'ranch') {
    return `The Ranch House is a ${ranchLotFact} on Center Street in the Lindon foothills at ${feet(ranchPin.elevationFt)}. The listing calls the grounds a ${ranchYardLine.toLowerCase()}, the meadow for this guide. ${ranchPin.note} The listing also places the house a short drive from the ${ranchMouthFact}. Oak and maple on the nearby canyon foothills carry the ridge color. The nearby Provo River is the canyon corridor.`;
  }
  if (house === 'lindon') {
    return `The Lindon House is the valley house at ${feet(lindonPin.elevationFt)}. ${lindonPeakLine} ${lindonPin.note} The listing names ${lindonAquaticsFact} across the street. Utah Lake, at ${feet(UTAH_LAKE_ELEVATION_FT)}, is the shorebird reach. The Bonneville Shoreline bench is the foothill walk above the valley. Mount Timpanogos rises to ${feet(TIMPANOGOS_ELEVATION_FT)}.`;
  }
  return `The two-house Provo Canyon compound pairs the River House, a ${riverPlaceFact}, with the Ranch House, a ${ranchLotFact} on Center Street in the Lindon foothills at ${feet(ranchPin.elevationFt)}. ${riverBankLine} ${ranchPin.note} Field walks stay on those two houses and the canyon between them.`;
}

const CHAPTER_TITLE: Record<NatureSeason, string> = {
  spring: 'Snowmelt, songbirds, and a long viewing distance',
  summer: 'Wildflower waves and river birding',
  autumn: 'Aspen and bigtooth maple',
  winter: 'Open water, willows, and tracks in snow',
};

const CHAPTER_WINDOW: Record<NatureSeason, string> = {
  autumn: `Mid-September to mid-October is the typical foliage window for aspen and bigtooth maple on the Alpine Loop (SR-92) and in Provo Canyon. Elevation and frost shift the exact peak days. Color often starts near the Sundance benches at ${feet(sundance.elevationFt)} and the resort peak at ${feet(SUNDANCE_PEAK_ELEVATION_FT)}, then walks downhill. Mount Timpanogos rises to ${feet(TIMPANOGOS_ELEVATION_FT)}. This guide does not name a peak day.`,
  summer:
    'Summer bloom comes in waves at Cascade Springs, Sundance, and on Mount Timpanogos. Lupine and Indian paintbrush often open first. Columbine holds in seep and aspen shade. Fireweed follows on the higher meadows later in summer. Snowpack and the last frost move every wave. River birding follows the same warm months where the water is open. This guide does not promise a flower or a bird.',
  spring: `Late spring brings peak snowmelt runoff at Bridal Veil Falls, migrating songbirds, and young wildlife that should be viewed from a distance. The canyon map calls Bridal Veil Falls a ${bridal.note} This guide does not quote discharge. Never approach a fawn, a calf, or a poult. A still baby is not abandoned.`,
  winter:
    'Winter wildlife follows unfrozen water and willow cover. Bald eagles hunt where water stays open. Elk and moose use canyon willow corridors. Quiet snowshoe tracks on an established trail are a record of the night. Do not follow tracks into cover. Freeze and thaw move the animals. A sighting is never promised.',
};

const CHAPTER_HONESTY: Record<NatureSeason, string> = {
  autumn: 'Elevation and frost shift the exact peak days. A warm September holds green longer. An early frost at the high benches moves color downhill. This guide does not name a peak day.',
  summer: 'Snowpack and frost move each bloom wave. A dry June shortens the show. A flower or a bird on a given morning is never promised.',
  spring: 'Runoff, migrants, and young animals follow the weather. This guide does not quote a discharge and does not promise a fawn, a songbird, or a full falls.',
  winter: 'Freeze and thaw move eagles, elk, and moose. Tracks in new snow are a record, not an appointment. A sighting is never promised.',
};

const CHAPTER_PLACES: Record<NatureSeason, Record<NatureHouse, readonly string[]>> = {
  autumn: {
    river: ['Alpine Loop (SR-92)', 'Provo Canyon', 'Sundance aspen benches', 'Vivian Park'],
    ranch: ['Oak-maple foothills', 'Alpine Loop (SR-92)', 'Provo Canyon ridges'],
    lindon: ['Mount Timpanogos', 'Bonneville Shoreline bench', 'Alpine Loop (SR-92)'],
    together: ['Alpine Loop (SR-92)', 'Provo Canyon', 'Sundance aspen benches', 'Vivian Park', 'Oak-maple foothills'],
  },
  summer: {
    river: ['Cascade Springs', 'Sundance', 'Mount Timpanogos', 'Provo River at Vivian Park'],
    ranch: ['Cascade Springs', 'Sundance', 'Mount Timpanogos', 'Nearby Provo River'],
    lindon: ['Mount Timpanogos', 'Cascade Springs', 'Sundance', 'Utah Lake'],
    together: ['Cascade Springs', 'Sundance', 'Mount Timpanogos', 'Provo River at Vivian Park', 'Oak-maple foothills'],
  },
  spring: {
    river: ['Bridal Veil Falls', 'Provo River Parkway', 'Vivian Park'],
    ranch: ['Bridal Veil Falls', 'Foothill oaks', 'Nearby Provo Canyon'],
    lindon: ['Utah Lake', 'Bonneville Shoreline bench', 'Bridal Veil Falls'],
    together: ['Bridal Veil Falls', 'Provo River Parkway', 'Vivian Park', 'Foothill oaks'],
  },
  winter: {
    river: ['Unfrozen Provo River', 'Canyon willow corridors', 'Established snowshoe trails'],
    ranch: ['Nearby unfrozen Provo River', 'Nearby canyon willows', 'Foothill roads at dusk'],
    lindon: ['Utah Lake', 'Utah Valley foothills'],
    together: ['Unfrozen Provo River', 'Canyon willow corridors', 'Established snowshoe trails', 'Foothill roads at dusk'],
  },
};

function seasonParagraphs(house: NatureHouse, season: NatureSeason): string[] {
  const bridalDrive =
    house === 'together'
      ? `Bridal Veil Falls is ${bridal.minutes.river} planning minutes from the River House and ${bridal.minutes.ranch} planning minutes from the Ranch House.`
      : house === 'lindon'
        ? `Bridal Veil Falls is ${bridal.minutes.lindon} planning minutes from the Lindon House when the family wants the snowmelt.`
        : house === 'ranch'
          ? `Bridal Veil Falls is ${bridal.minutes.ranch} planning minutes from the Ranch House.`
          : `Bridal Veil Falls is ${bridal.minutes.river} planning minutes from the River House.`;

  if (season === 'autumn') {
    if (house === 'river') {
      return [
        `From Vivian Park at ${feet(vivian.elevationFt)}, bigtooth maple along Provo Canyon and aspen on the benches above the river are the close color. The upper loop is a separate seasonal drive.`,
        alpineParagraph(house),
      ];
    }
    if (house === 'ranch') {
      return [
        `The meadow and the oak-maple foothills turn on their own schedule at ${feet(ranchPin.elevationFt)}. Crisp ridge color is the nearby canyon, up Provo Canyon and the Alpine Loop, not a dye date for the lawn.`,
        alpineParagraph(house),
      ];
    }
    if (house === 'lindon') {
      return [
        `From the valley floor at ${feet(lindonPin.elevationFt)}, the house color is the Timpanogos slopes and the oak-maple Bonneville Shoreline bench. The Alpine Loop is a foliage drive from the valley.`,
        alpineParagraph(house),
      ];
    }
    return [
      `Split the color walk. The River House has canyon maple and aspen above Vivian Park at ${feet(vivian.elevationFt)}. The Ranch House has oak-maple foothills at ${feet(ranchPin.elevationFt)} and the ridges up the nearby canyon.`,
      alpineParagraph(house),
    ];
  }

  if (season === 'summer') {
    if (house === 'lindon') {
      return [
        'The Lindon House flower walk is the Timpanogos slopes: lupine, Indian paintbrush, columbine, and later fireweed. Cascade Springs and Sundance are a seasonal canyon day when the upper loop is open.',
        'River birding, dippers, and trout belong to the Provo River corridor on that canyon day. The valley list is hawks over the foothills and shorebirds at Utah Lake.',
        alpineParagraph(house),
      ];
    }
    if (house === 'ranch') {
      return [
        'Look for lupine, Indian paintbrush, columbine, and fireweed on a drive to Sundance, Cascade Springs, and the Timpanogos benches. The meadow itself is turf and oak edge, not an alpine garden.',
        'River birding is the nearby Provo River corridor: dippers, osprey in the warm months, and trout. Hawks, turkeys, and mule deer are the foothill list.',
        alpineParagraph(house),
      ];
    }
    if (house === 'river') {
      return [
        `River birding at Vivian Park is the summer water list: American dippers on the rocks, osprey when fish are up, and trout in the Provo River. A quiet hour is still a true hour.`,
        'The flower drive is Cascade Springs, the Sundance benches, and the Timpanogos slopes, in the same order the snow leaves them: lupine, Indian paintbrush, columbine, then fireweed.',
        alpineParagraph(house),
      ];
    }
    return [
      'From the River House, summer water is dippers, osprey, and trout at Vivian Park. From the Ranch House, the foothill list is hawks, wild turkeys, and mule deer, with river birding on the nearby Provo River.',
      'Both houses share the flower drive: Cascade Springs, Sundance, and Mount Timpanogos, with lupine, Indian paintbrush, columbine, and fireweed in waves.',
      alpineParagraph(house),
    ];
  }

  if (season === 'spring') {
    if (house === 'lindon') {
      return [
        `${bridalDrive} The house walk is migrating songbirds in the valley trees and on the Bonneville Shoreline bench, plus shorebirds at Utah Lake.`,
        'Young deer on the bench get a long viewing distance. Do not walk up to a still fawn.',
        alpineParagraph(house),
      ];
    }
    if (house === 'ranch') {
      return [
        `${bridalDrive} The falls are a canyon drive for snowmelt. Songbirds use the foothill oaks beside the meadow.`,
        'A fawn or a turkey poult in the oak edge is viewed from the path. The meadow is not a petting yard.',
        alpineParagraph(house),
      ];
    }
    if (house === 'river') {
      return [
        `${bridalDrive} Peak snowmelt usually swells the falls in late spring. The River House walk for migrants is the canyon cottonwoods.`,
        'Give fawns and calves near the willows the full path width. Never pose anyone closer for a picture.',
        alpineParagraph(house),
      ];
    }
    return [
      `${bridalDrive} Songbirds use the canyon cottonwoods at the River House and the foothill oaks at the Ranch House.`,
      'Young wildlife at either house is a distance subject. Never approach, and never treat a still fawn as abandoned.',
      alpineParagraph(house),
    ];
  }

  if (house === 'lindon') {
    return [
      'From the Lindon House, winter bald eagles are a Utah Lake walk when the shore stays open. Mule deer use the foothills at dusk.',
      'Elk and moose winter in canyon willow corridors on a US-189 drive. A canyon snowshoe is that same drive, on an established trail. They are not a loop around the yard.',
      alpineParagraph(house),
    ];
  }
  if (house === 'ranch') {
    return [
      'Bald eagles hunt unfrozen stretches of the nearby Provo River, a canyon drive, not the Center Street meadow. Deer still cross the foothill roads at dusk.',
      'Elk and moose use nearby canyon willow corridors. Snowshoe established trails in that canyon and leave the willows alone. Wild turkeys may stay in the oak band, and some winters they do not.',
      alpineParagraph(house),
    ];
  }
  if (house === 'river') {
    return [
      `At Vivian Park, look for bald eagles along unfrozen stretches of the Provo River. Elk and moose use the willow corridors along that water.`,
      'Snowshoe established canyon trails. Tracks in the snow are a record of the night. Following them into the willows is how a person corners a moose.',
      alpineParagraph(house),
    ];
  }
  return [
    'From the River House, winter is bald eagles on unfrozen Provo River water at Vivian Park, plus elk and moose in the willow corridors. Snowshoe the established trails and stop at the willows.',
    'From the Ranch House, those eagles and willows are the nearby canyon, and mule deer are the dusk foothill crossing. Wild turkeys may hold in the oak-maple band.',
    alpineParagraph(house),
  ];
}

export function isNatureHouse(value: unknown): value is NatureHouse {
  return typeof value === 'string' && (NATURE_HOUSES as readonly string[]).includes(value);
}

export function isNatureSeason(value: unknown): value is NatureSeason {
  return typeof value === 'string' && (NATURE_SEASONS as readonly string[]).includes(value);
}

export function isNatureCategory(value: unknown): value is NatureCategory {
  return typeof value === 'string' && (NATURE_CATEGORIES as readonly string[]).includes(value);
}

export function natureStorageKey(house: NatureHouse): string {
  return `${NATURE_STORAGE_PREFIX}:${house}`;
}

function seasonFromMonthNumber(month: number): NatureSeason | null {
  if (!Number.isInteger(month)) return null;
  if (month === 12 || month === 1 || month === 2) return 'winter';
  if (month === 3 || month === 4 || month === 5) return 'spring';
  if (month === 6 || month === 7 || month === 8) return 'summer';
  if (month === 9 || month === 10 || month === 11) return 'autumn';
  return null;
}

/**
 * Month is the calendar month, 1 through 12.
 * An omitted month uses `clock` when one is passed, then the autumn default.
 * An out-of-range month stays on the autumn default and ignores the clock.
 */
export function natureSeasonForMonth(month?: number | null, clock?: Date | null): NatureSeason {
  if (month !== undefined && month !== null) {
    return seasonFromMonthNumber(month) ?? DEFAULT_NATURE_SEASON;
  }
  if (clock instanceof Date && !Number.isNaN(clock.getTime())) {
    return seasonFromMonthNumber(clock.getMonth() + 1) ?? DEFAULT_NATURE_SEASON;
  }
  return DEFAULT_NATURE_SEASON;
}

export function natureChapter(house: NatureHouse, season: NatureSeason): NatureChapter {
  const chapter: NatureChapter = {
    house,
    season,
    seasonLabel: SEASON_LABEL[season],
    title: CHAPTER_TITLE[season],
    place: placeFor(house),
    window: CHAPTER_WINDOW[season],
    honesty: CHAPTER_HONESTY[season],
    places: CHAPTER_PLACES[season][house],
    paragraphs: seasonParagraphs(house, season),
  };
  assertHouseCopy(house, chapterText(chapter), `${house} ${season} chapter`);
  return chapter;
}

function chapterText(chapter: NatureChapter): string {
  return [chapter.place, chapter.window, chapter.honesty, chapter.title, ...chapter.places, ...chapter.paragraphs].join('\n');
}

function categoryRank(category: NatureCategory): number {
  return NATURE_CATEGORIES.indexOf(category);
}

function compareSightings(a: NatureSighting, b: NatureSighting): number {
  const gap = categoryRank(a.category) - categoryRank(b.category);
  if (gap !== 0) return gap;
  return a.commonName.localeCompare(b.commonName);
}

export function sightingById(id: string): NatureSighting | undefined {
  return NATURE_SIGHTINGS.find((row) => row.id === id);
}

export function filterSightings(query: {
  house?: NatureHouse | null;
  season?: NatureSeason | null;
  category?: NatureCategory | 'all' | null;
} = {}): NatureSighting[] {
  const house = query.house && isNatureHouse(query.house) ? query.house : null;
  const season = query.season && isNatureSeason(query.season) ? query.season : null;
  const category = query.category && query.category !== 'all' && isNatureCategory(query.category) ? query.category : null;
  return NATURE_SIGHTINGS.filter((row) => {
    if (house && !row.houses.includes(house)) return false;
    if (season && !row.seasons.includes(season)) return false;
    if (category && row.category !== category) return false;
    return true;
  }).sort(compareSightings);
}

export function emptyNatureLog(house: NatureHouse): NatureLog {
  return { v: NATURE_STORAGE_VERSION, house, checkedIds: [] };
}

export function normalizeCheckedIds(house: NatureHouse, value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set(filterSightings({ house }).map((row) => row.id));
  const checked: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (!allowed.has(id) || checked.includes(id)) continue;
    checked.push(id);
  }
  return checked;
}

export function toggleNatureSighting(log: NatureLog, id: string): NatureLog {
  const house = isNatureHouse(log?.house) ? log.house : 'together';
  const current = normalizeCheckedIds(house, log?.checkedIds);
  if (!filterSightings({ house }).some((row) => row.id === id)) {
    return { v: NATURE_STORAGE_VERSION, house, checkedIds: current };
  }
  const checkedIds = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
  return { v: NATURE_STORAGE_VERSION, house, checkedIds };
}

function resolveHouse(house?: NatureHouse | HouseId | null): NatureHouse {
  return isNatureHouse(house) ? house : 'together';
}

function resolveSeason(query: FieldNotesQuery): NatureSeason {
  if (isNatureSeason(query.season)) return query.season;
  return natureSeasonForMonth(query.month, query.clock);
}

function resolveCategory(category?: NatureCategory | 'all' | null): NatureCategory | 'all' {
  if (category === 'all' || category == null) return 'all';
  return isNatureCategory(category) ? category : 'all';
}

function sightingBlock(house: NatureHouse, row: NatureSighting, checked: boolean): string {
  const where = row.where[house] ?? '';
  return [`${checked ? '[x]' : '[ ]'} ${row.commonName} — ${CATEGORY_LABEL[row.category]}`, row.look, where, row.ethic].join('\n');
}

export function buildFieldNotes(query: FieldNotesQuery = {}): FieldNotes {
  const house = resolveHouse(query.house);
  const season = resolveSeason(query);
  const category = resolveCategory(query.category);
  const chapter = natureChapter(house, season);
  const sightings = filterSightings({ house, season, category });
  const checkedIds = normalizeCheckedIds(house, query.checkedIds).filter((id) => sightings.some((row) => row.id === id));
  const checked = new Set(checkedIds);
  const categoryLine = category === 'all' ? 'All categories' : CATEGORY_LABEL[category];
  const blocks = sightings.map((row) => sightingBlock(house, row, checked.has(row.id)));
  const listLead =
    sightings.length === 0
      ? 'Nothing in this filter is on the spotting list.'
      : `Checked ${checkedIds.length} of ${sightings.length} in this view.`;
  const text = [
    FIELD_NOTES_TITLE,
    FIELD_NOTES_AUDIENCE,
    '',
    `House: ${NATURE_HOUSE_LABEL[house]}`,
    `Season: ${SEASON_LABEL[season]}`,
    `Category: ${categoryLine}`,
    '',
    'Place',
    chapter.place,
    '',
    'Window',
    chapter.window,
    '',
    `Chapter: ${chapter.title}`,
    ...chapter.paragraphs,
    '',
    'Places',
    ...chapter.places.map((place) => `- ${place}`),
    '',
    'Honesty',
    chapter.honesty,
    '',
    'Stewardship',
    ...STEWARDSHIP_LINES.map((line) => `- ${line}`),
    `- ${ROAD_STATUS_LINE}`,
    '',
    'Spotting list',
    listLead,
    ...blocks.flatMap((block) => ['', block]),
    '',
    'Saved checks from other seasons stay on this house log.',
    PLANNING_MINUTE_NOTE,
  ].join('\n');

  assertHouseCopy(house, text, `${house} ${season} field notes`);

  return {
    title: FIELD_NOTES_TITLE,
    house,
    houseLabel: NATURE_HOUSE_LABEL[house],
    season,
    seasonLabel: SEASON_LABEL[season],
    category,
    chapter,
    sightings,
    checkedIds,
    stewardship: [...STEWARDSHIP_LINES, ROAD_STATUS_LINE],
    text,
  };
}

export function loadNatureLog(storage: NatureStorage | null | undefined, house: NatureHouse): NatureLog {
  const fallback = emptyNatureLog(house);
  if (!storage || !isNatureHouse(house)) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(natureStorageKey(house));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || !raw.trim() || raw.length > MAX_NATURE_LOG_CHARS) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== NATURE_STORAGE_VERSION || record.house !== house) return fallback;
    return { v: NATURE_STORAGE_VERSION, house, checkedIds: normalizeCheckedIds(house, record.checkedIds) };
  } catch {
    return fallback;
  }
}

export function saveNatureLog(storage: NatureStorage | null | undefined, log: NatureLog): void {
  if (!storage || !isNatureHouse(log?.house)) return;
  const house = log.house;
  const payload = JSON.stringify({
    v: NATURE_STORAGE_VERSION,
    house,
    checkedIds: normalizeCheckedIds(house, log.checkedIds),
  });
  try {
    storage.setItem(natureStorageKey(house), payload);
  } catch {
    // The list on screen still works when storage is blocked or full.
  }
}

export function resetNatureLog(storage: NatureStorage | null | undefined, house: NatureHouse): NatureLog {
  const fresh = emptyNatureLog(house);
  if (!storage || !isNatureHouse(house)) return fresh;
  try {
    storage.removeItem(natureStorageKey(house));
  } catch {
    // A failed delete still returns a clean log for the screen.
  }
  return fresh;
}
