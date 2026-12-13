import { houseProfile, type HouseProfile, type HouseRoom } from './house-catalog';
import { houseStay, SLEEPS, type HouseStay } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

/**
 * Floor-level and family-fit notes for a multi-generational stay.
 *
 * Every room, bath, yard, and parking line is copied from `houseProfile` or `houseStay`.
 * River wing cards are walked from `RIVER_UNIT_DETAIL` so a wing cannot drift off the unit table.
 * Sleep counts are `SLEEPS` and each unit's own `sleeps` field. Nothing here certifies access,
 * and nothing here adds a lift, a slope, or a vehicle count the listing does not publish.
 */
export const MOBILITY_DISCLAIMER =
  'Published floor-level & family-fit guide — contact us to confirm exact step counts or doorway widths for specific mobility needs.';

export const PARKING_COUNT_LIMIT = 'A vehicle count is not published.';

export const MOBILITY_CAVEATS = {
  bathOpen: 'The listing does not say this room opens into a bath.',
  gameLevel: 'This room is on the same level as the published game space.',
  bunk: 'Bunk guardrails and ladder details are not published. The listing does not describe these bunks as toddler beds.',
  streetPool:
    'The aquatics center is across the street, not a pool in the yard. Little kids need an adult to cross.',
  noMainKing: 'The published room list does not itemize a king bedroom on the main floor.',
  overGarage: 'The Garage Suite is published as over the garage, so it is not shown as a main-floor room.',
  steps: 'Exact step counts and doorway widths are not published.',
  upperQuiet:
    'Upper-level bedrooms are away from the lower-level game room. The listing places them upstairs, so this lens does not treat them as main-floor rooms.',
  lowerGames: 'Lower-level bedrooms share a level with the game room, so they are not highlighted for this lens.',
  noPack: 'A pack ’n play is not on the published amenity list.',
  noChair: 'A high chair is not on the published amenity list.',
  noFence: 'A fenced yard is not on the published amenity list.',
  noGameInside:
    'No in-house game room is on the published amenity list. The hangout on this list is off the property.',
  noWifi: 'Wi-Fi is not named on the published amenity list.',
  noOffice: 'A dedicated office or workspace is not named on the published amenity list.',
  noEv: 'EV charging is not on the published amenity list.',
} as const;

export const MOBILITY_HOUSES = ['ranch', 'river', 'lindon'] as const satisfies readonly HouseId[];

export const MOBILITY_HOUSE_NAME: Record<HouseId, string> = {
  ranch: 'The Ranch House',
  river: 'The River House',
  lindon: 'The Lindon House',
};

export const MOBILITY_LENSES = [
  {
    id: 'grandparents',
    label: 'Grandparents & Older Adults',
    focus:
      'Main-floor bedrooms with a king when the listing says so, baths on that level when they are published, and quiet rooms away from the game space.',
  },
  {
    id: 'toddlers',
    label: 'Toddlers & Little Kids',
    focus:
      'Gear, yards, and bunks the listing names, plus supervision lines the guest guide already writes for water, the hot tub, or a street crossing.',
  },
  {
    id: 'teens-kids',
    label: 'Teens & Active Crew',
    focus:
      'Hangouts the listing already describes, including an off-property pool only when that house publishes the walk.',
  },
  {
    id: 'remote-work',
    label: 'Remote Work & Arrival',
    focus: 'Workspace, Wi-Fi, EV charging, and parking, only where the listing or the guest guide publishes them.',
  },
] as const;

export type MobilityLens = (typeof MOBILITY_LENSES)[number]['id'];
export type ZoneKind = 'quiet' | 'social' | 'outdoor';

export type MobilityZone = {
  id: string;
  house: HouseId;
  level: string;
  kind: ZoneKind;
  title: string;
  detail: string;
  lenses: MobilityLens[];
  /** Shown in place of the kind name when the listing gives no floor. */
  kicker?: string;
};

export type LensBrief = {
  lens: MobilityLens;
  label: string;
  points: string[];
  unpublished: string[];
};

export type MobilityBand = {
  level: string;
  quiet: MobilityZone[];
  social: MobilityZone[];
  outdoor: MobilityZone[];
};

export type MobilityGuide = {
  house: HouseId;
  name: string;
  sleeps: number;
  disclaimer: string;
  parking: string;
  parkingNote: string;
  arrival: string;
  bedroomsLine: string | null;
  zones: MobilityZone[];
  bands: MobilityBand[];
  lenses: LensBrief[];
};

const LEVEL_ORDER = [
  'Main level',
  'Main floor',
  'Main Lodge',
  'Upper level',
  'Lower level',
  'Recreation wing',
  'Game garage',
  'Over the garage',
  'Detached',
  'Listed in the house',
  'Nearby',
  'Outdoor & arrival',
];

const KIND_ORDER: ZoneKind[] = ['quiet', 'social', 'outdoor'];

const BUNK = /bunk/i;
const KING = /king/i;
const FENCED = /fenced yard/i;
const PACK = /pack\s*.?\s*n play/i;
const CHAIR = /high chair/i;
const GAME = /pool table|arcade|theater|game garage|game room|recreation room|\bbar\b/i;
const WIFI = /wi-?fi/i;
const OFFICE = /office|workspace/i;
const EV = /ev charger/i;
const PARKING_ITEM = /parking|driveway|\bgarage\b/i;
const RIVER_EDGE = /river frontage|provo river/i;
const POOL = /aquatic|flowrider|lazy river/i;
const HOT_TUB = /hot tub/i;
const LISTED_KICKER = 'On the amenity list';

function ended(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function levelFor(where: string): string | null {
  const w = where.toLowerCase();
  if (w.includes('all three') || w.includes('whole')) return null;
  if (w.includes('one per level') || w.includes('main, upper')) return null;
  if (w.includes('detached')) return 'Detached';
  if (w.includes('over the garage')) return 'Over the garage';
  if (w.includes('recreation')) return 'Recreation wing';
  if (w.includes('main house')) return 'Main Lodge';
  if (w.includes('upper')) return 'Upper level';
  if (w.includes('lower') || w.includes('downstairs') || w.includes('basement')) return 'Lower level';
  if (w.includes('main')) return 'Main level';
  return where;
}

function isBath(room: HouseRoom): boolean {
  return /^baths$/i.test(room.name.trim());
}

function isWhole(room: HouseRoom): boolean {
  return /whole house/i.test(room.name);
}

function makeZone(
  house: HouseId,
  level: string,
  kind: ZoneKind,
  title: string,
  detail: string,
  lenses: MobilityLens[],
  kicker?: string,
): MobilityZone {
  return {
    id: `${house}-${slug(level)}-${slug(title)}`,
    house,
    level,
    kind,
    title,
    detail: detail.replace(/\s+/g, ' ').trim(),
    lenses: [...new Set(lenses)],
    kicker,
  };
}

function addLens(zone: MobilityZone, lens: MobilityLens) {
  if (!zone.lenses.includes(lens)) zone.lenses.push(lens);
}

function roomLenses(house: HouseId, room: HouseRoom, level: string): MobilityLens[] {
  const lenses: MobilityLens[] = [];
  const text = `${room.name} ${room.beds} ${room.note ?? ''}`;
  if (BUNK.test(text)) lenses.push('toddlers');
  const mainBedroom = level === 'Main level' && /bedroom|master/i.test(room.name);
  const casita = /casita/i.test(room.name);
  const mainLodge = house === 'river' && level === 'Main Lodge';
  if (mainBedroom || casita || (mainLodge && !BUNK.test(text))) lenses.push('grandparents');
  return lenses;
}

function itemLenses(item: string, level: string): MobilityLens[] {
  const lenses: MobilityLens[] = [];
  if (PACK.test(item) || CHAIR.test(item) || FENCED.test(item) || HOT_TUB.test(item) || RIVER_EDGE.test(item)) {
    lenses.push('toddlers');
  }
  if (GAME.test(item) || POOL.test(item)) lenses.push('teens-kids');
  if ((WIFI.test(item) || OFFICE.test(item) || EV.test(item)) && !/recreation room/i.test(item)) {
    lenses.push('remote-work');
  }
  if (level === 'Main level' && /kitchen|dining|living/i.test(item)) lenses.push('grandparents');
  return lenses;
}

function mobilityItem(item: string): boolean {
  return /pack|high chair|fenced|pool table|arcade|theater|game|recreation|wi-?fi|office|workspace|\bden\b|ev charger|parking|driveway|garage|river frontage|aquatic|flowrider|lazy river|hot tub|sauna|fire pit|kitchen|dining|fireplace|porch|balcony|grill|pergola|\bbar\b/i.test(
    item,
  );
}

function isParkingItem(item: string): boolean {
  if (/game garage|ev charger/i.test(item)) return false;
  return PARKING_ITEM.test(item);
}

function sentencesOf(profile: HouseProfile): string[] {
  return profile.story.flatMap((paragraph) => paragraph.split(/(?<=\.)\s+/));
}

function covered(zones: MobilityZone[], item: string): boolean {
  const needle = item.toLowerCase();
  const hay = (zone: MobilityZone) => `${zone.title} ${zone.detail}`.toLowerCase();
  if (zones.some((zone) => hay(zone).includes(needle))) return true;
  if (/game garage/i.test(item) && zones.some((zone) => /game garage/i.test(hay(zone)))) return true;
  if (POOL.test(item) && zones.some((zone) => POOL.test(hay(zone)))) return true;
  if (/^two kitchens$/i.test(item) && zones.some((zone) => /kitchen/i.test(zone.detail))) return true;
  if (
    /pool table|arcade|theater|\bbar\b/i.test(item) &&
    zones.some((zone) => /game room/i.test(zone.title) && /pool table/i.test(zone.detail))
  ) {
    return true;
  }
  return false;
}

function roomZones(house: HouseId, profile: HouseProfile): MobilityZone[] {
  const rooms =
    house === 'river'
      ? RIVER_UNIT_DETAIL.flatMap((unit) => {
          const room = profile.rooms.find((entry) => entry.name === unit.name.replace(/^River /, ''));
          return room ? [room] : [];
        })
      : profile.rooms.filter((room) => !isBath(room) && !isWhole(room));

  const zones: MobilityZone[] = [];
  for (const room of rooms) {
    if (isBath(room) || isWhole(room)) continue;
    const level = levelFor(room.where);
    if (!level) continue;
    const living = /living room/i.test(room.name);
    const detail = ended([room.beds, room.note].filter(Boolean).join(' — '));
    zones.push(
      makeZone(
        house,
        level,
        living ? 'social' : 'quiet',
        room.name,
        detail,
        living ? ['grandparents'] : roomLenses(house, room, level),
      ),
    );
  }
  return zones;
}

function storyZones(house: HouseId, profile: HouseProfile): MobilityZone[] {
  const zones: MobilityZone[] = [];
  for (const sentence of sentencesOf(profile)) {
    if (/main floor holds the kitchen|main floor is one open room/i.test(sentence)) {
      zones.push(makeZone(house, house === 'river' ? 'Main floor' : 'Main level', 'social', 'Main floor', sentence, ['grandparents']));
    }
    if (/second kitchen/i.test(sentence)) {
      zones.push(makeZone(house, 'Recreation wing', 'social', 'Second kitchen', sentence, ['teens-kids']));
    }
  }
  return zones;
}

function highlightZones(house: HouseId, profile: HouseProfile): MobilityZone[] {
  const zones: MobilityZone[] = [];
  for (const highlight of profile.highlights) {
    const text = `${highlight.title} ${highlight.detail}`;
    if (/game room|game garage/i.test(text) || (GAME.test(text) && !POOL.test(text))) {
      const level = /downstairs|lower/i.test(text) ? 'Lower level' : /garage/i.test(text) ? 'Game garage' : 'Listed in the house';
      zones.push(makeZone(house, level, 'social', highlight.title, highlight.detail, ['teens-kids']));
    }
    if (POOL.test(text)) {
      zones.push(
        makeZone(house, 'Nearby', 'outdoor', highlight.title, `${highlight.detail} ${MOBILITY_CAVEATS.streetPool}`, [
          'teens-kids',
          'toddlers',
        ]),
      );
    }
  }
  return zones;
}

function bunkSentence(profile: HouseProfile): string | null {
  return sentencesOf(profile).find((sentence) => BUNK.test(sentence)) ?? null;
}

function amenityZones(
  house: HouseId,
  profile: HouseProfile,
  zones: MobilityZone[],
): { zones: MobilityZone[]; parkingItems: string[] } {
  const next = zones.map((zone) => ({ ...zone, lenses: [...zone.lenses] }));
  const parkingItems: string[] = [];
  for (const group of profile.amenityGroups) {
    for (const item of group.items) {
      if (!mobilityItem(item)) continue;
      if (isParkingItem(item)) {
        parkingItems.push(item);
        continue;
      }
      if (covered(next, item)) continue;
      if (/fireplace/i.test(item)) {
        const living = next.find((zone) => /living/i.test(zone.title));
        if (living && !living.detail.toLowerCase().includes(item.toLowerCase())) {
          living.detail = `${ended(living.detail)} Also listed: ${item}.`;
          continue;
        }
      }
      if (/kitchen|dining/i.test(item)) {
        const host = next.find((zone) => zone.kind === 'social' && /kitchen/i.test(`${zone.title} ${zone.detail}`));
        if (host && !host.detail.toLowerCase().includes(item.toLowerCase())) {
          host.detail = `${ended(host.detail)} Also listed: ${item}.`;
          for (const lens of itemLenses(item, host.level)) addLens(host, lens);
          continue;
        }
      }
      const level =
        house === 'river' && /recreation room/i.test(item)
          ? 'Recreation wing'
          : house === 'river' && /game garage/i.test(item)
            ? 'Game garage'
            : FENCED.test(item) || HOT_TUB.test(item) || RIVER_EDGE.test(item) || EV.test(item) || /sauna|fire pit|porch|balcony|grill|pergola/i.test(item)
              ? 'Outdoor & arrival'
              : house === 'ranch' && /kitchen|dining/i.test(item)
                ? 'Main level'
                : 'Listed in the house';
      const kind: ZoneKind = level === 'Outdoor & arrival' ? 'outdoor' : 'social';
      const listed = level === 'Listed in the house';
      next.push(
        makeZone(
          house,
          level,
          kind,
          item,
          `${group.title}. ${item}.`,
          itemLenses(item, level),
          listed || WIFI.test(item) || OFFICE.test(item) || PACK.test(item) || CHAIR.test(item) ? LISTED_KICKER : undefined,
        ),
      );
    }
  }
  return { zones: next, parkingItems };
}

function applyNotes(zones: MobilityZone[], stay: HouseStay): MobilityZone[] {
  const next = zones.map((zone) => ({ ...zone, lenses: [...zone.lenses] }));
  for (const note of stay.notes) {
    const title = note.title.toLowerCase();
    const host = next.find((zone) => {
      const hay = `${zone.title} ${zone.detail}`.toLowerCase();
      if (title === 'the river') return zone.kind === 'outdoor' && /river frontage|provo river/.test(hay);
      return hay.includes(title);
    });
    if (!host) continue;
    if (!host.detail.includes(note.body)) host.detail = `${host.detail} ${note.body}`;
    if (/kid|child|adult|bank|life jacket/i.test(note.body)) addLens(host, 'toddlers');
  }
  return next;
}

function annotate(zones: MobilityZone[], profile: HouseProfile): MobilityZone[] {
  const bath = profile.rooms.find((room) => isBath(room));
  const gameLevels = new Set(
    zones.filter((zone) => zone.kind === 'social' && GAME.test(`${zone.title} ${zone.detail}`)).map((zone) => zone.level),
  );
  return zones.map((zone) => {
    let detail = zone.detail;
    if (zone.kind === 'quiet' && BUNK.test(`${zone.title} ${detail}`) && !detail.includes(MOBILITY_CAVEATS.bunk)) {
      detail = `${detail} ${MOBILITY_CAVEATS.bunk}`;
    }
    if (zone.kind === 'quiet' && bath && !/own bath/i.test(detail)) {
      const where = bath.where.toLowerCase();
      const covers =
        /per level|each level/.test(where) ||
        (zone.level === 'Main level' && where.includes('main')) ||
        (zone.level === 'Upper level' && where.includes('upper')) ||
        (zone.level === 'Lower level' && where.includes('lower'));
      if (covers && !detail.includes(MOBILITY_CAVEATS.bathOpen)) {
        detail = `${ended(detail)} Baths are published as ${bath.beds} (${bath.where}). ${MOBILITY_CAVEATS.bathOpen}`;
      }
    }
    if (zone.kind === 'quiet' && gameLevels.has(zone.level) && !detail.includes(MOBILITY_CAVEATS.gameLevel)) {
      detail = `${detail} ${MOBILITY_CAVEATS.gameLevel}`;
    }
    return { ...zone, detail: detail.replace(/\s+/g, ' ').trim() };
  });
}

function listed(profile: HouseProfile, pattern: RegExp): boolean {
  const hay = [
    ...profile.amenityGroups.flatMap((group) => group.items),
    ...profile.highlights.flatMap((highlight) => [highlight.title, highlight.detail]),
    ...profile.story,
  ].join('\n');
  return pattern.test(hay);
}

function lensBriefs(house: HouseId, profile: HouseProfile, zones: MobilityZone[]): LensBrief[] {
  return MOBILITY_LENSES.map((entry) => {
    const points = zones
      .filter((zone) => zone.lenses.includes(entry.id))
      .map((zone) => `${zone.level} — ${zone.title}. ${zone.detail}`);
    const unpublished: string[] = [];
    if (entry.id === 'grandparents') {
      unpublished.push(MOBILITY_CAVEATS.steps);
      if (!profile.rooms.some((room) => levelFor(room.where) === 'Main level' && KING.test(room.beds) && /bedroom|master/i.test(room.name))) {
        unpublished.push(MOBILITY_CAVEATS.noMainKing);
      }
      if (house === 'river') unpublished.push(MOBILITY_CAVEATS.overGarage);
      if (
        zones.some((zone) => zone.level === 'Upper level') &&
        zones.some((zone) => zone.level === 'Lower level' && zone.kind === 'social' && GAME.test(`${zone.title} ${zone.detail}`))
      ) {
        points.push(MOBILITY_CAVEATS.upperQuiet);
      }
      if (zones.some((zone) => zone.kind === 'quiet' && zone.level === 'Lower level' && zone.detail.includes(MOBILITY_CAVEATS.gameLevel))) {
        points.push(MOBILITY_CAVEATS.lowerGames);
      }
      const bath = profile.rooms.find((room) => isBath(room));
      if (bath) points.push(`Baths on the listing: ${bath.beds} (${bath.where}). A room has its own bath only when that room note says so.`);
    }
    if (entry.id === 'toddlers') {
      if (!listed(profile, PACK)) unpublished.push(MOBILITY_CAVEATS.noPack);
      if (!listed(profile, CHAIR)) unpublished.push(MOBILITY_CAVEATS.noChair);
      if (!listed(profile, FENCED)) unpublished.push(MOBILITY_CAVEATS.noFence);
    }
    if (entry.id === 'teens-kids') {
      const inHouse = profile.amenityGroups.some(
        (group) => !/nearby/i.test(group.title) && group.items.some((item) => GAME.test(item)),
      ) || profile.highlights.some((highlight) => /game garage|game room/i.test(`${highlight.title} ${highlight.detail}`));
      if (!inHouse) unpublished.push(MOBILITY_CAVEATS.noGameInside);
    }
    if (entry.id === 'remote-work') {
      if (!listed(profile, WIFI)) unpublished.push(MOBILITY_CAVEATS.noWifi);
      if (!listed(profile, OFFICE)) unpublished.push(MOBILITY_CAVEATS.noOffice);
      if (!listed(profile, EV)) unpublished.push(MOBILITY_CAVEATS.noEv);
    }
    return { lens: entry.id, label: entry.label, points, unpublished };
  });
}

export function mobilityBands(zones: readonly MobilityZone[]): MobilityBand[] {
  const levels = [...new Set(zones.map((zone) => zone.level))];
  levels.sort((a, b) => {
    const ai = LEVEL_ORDER.indexOf(a);
    const bi = LEVEL_ORDER.indexOf(b);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
  return levels.map((level) => {
    const onLevel = zones.filter((zone) => zone.level === level);
    return {
      level,
      quiet: onLevel.filter((zone) => zone.kind === 'quiet'),
      social: onLevel.filter((zone) => zone.kind === 'social'),
      outdoor: onLevel.filter((zone) => zone.kind === 'outdoor'),
    };
  });
}

export function mobilityGuide(house: HouseId): MobilityGuide {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  const seeded = [...roomZones(house, profile), ...storyZones(house, profile), ...highlightZones(house, profile)];
  const storyBunk = bunkSentence(profile);
  if (storyBunk && !seeded.some((zone) => BUNK.test(`${zone.title} ${zone.detail}`))) {
    seeded.push(
      makeZone(house, 'Listed in the house', 'quiet', 'Bunks', `${storyBunk} ${MOBILITY_CAVEATS.bunk}`, ['toddlers'], LISTED_KICKER),
    );
  }
  const { zones: withAmenities, parkingItems } = amenityZones(house, profile, seeded);
  const parkingDetail = [parkingItems.map((item) => ended(item)).join(' '), stay.parking, stay.arrival, PARKING_COUNT_LIMIT]
    .filter((part) => part.trim().length > 0)
    .join(' ');
  const zones = annotate(
    applyNotes(
      [
        ...withAmenities,
        makeZone(house, 'Outdoor & arrival', 'outdoor', 'Parking', parkingDetail, ['remote-work']),
      ],
      stay,
    ),
    profile,
  );
  const unique = new Map<string, MobilityZone>();
  for (const zone of zones) {
    if (!unique.has(zone.id)) unique.set(zone.id, zone);
  }
  const list = [...unique.values()].sort((a, b) => {
    const level = LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level);
    if (level !== 0) return level;
    return KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind);
  });
  return {
    house,
    name: MOBILITY_HOUSE_NAME[house],
    sleeps: SLEEPS[house],
    disclaimer: MOBILITY_DISCLAIMER,
    parking: stay.parking,
    parkingNote: PARKING_COUNT_LIMIT,
    arrival: stay.arrival,
    bedroomsLine: stay.bedrooms,
    zones: list,
    bands: mobilityBands(list),
    lenses: lensBriefs(house, profile, list),
  };
}

export function mobilityQuestion(house: HouseId, lens: MobilityLens): string {
  const name = MOBILITY_HOUSE_NAME[house];
  if (lens === 'grandparents') {
    return `For ${name}, which bedrooms are on the main floor, is a bath published on that same level, and which sleep spaces are away from the game rooms? Please confirm step counts and doorway widths.`;
  }
  if (lens === 'toddlers') {
    return `For toddlers at ${name}, what does the listing say about a pack ’n play, a high chair, a fenced yard, bunks, and supervision near water or a street crossing?`;
  }
  if (lens === 'teens-kids') {
    return `Where can teens and older kids hang out at ${name} so the quiet bedrooms stay quiet?`;
  }
  return `What workspace, Wi-Fi, EV charging, and parking does the published guide for ${name} list?`;
}
