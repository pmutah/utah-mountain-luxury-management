import { CANYON_PINS, TRAVEL_ORIGINS, type MapPinKind } from './canyon-map';
import { houseProfile, type AmenityGroup } from './house-catalog';
import { houseGallery, type GalleryPhoto } from './house-photos';
import { SLEEPS } from './house-stay';
import type { HouseId } from './market/types';

/**
 * Editorial amenity chapters and a drive-time radar for one house.
 *
 * A chapter may only repeat an amenity, highlight, or story sentence already in `houseProfile`.
 * Photographs keep the caption `houseGallery` already published. Drive minutes are the planning
 * figures on `CANYON_PINS` and `TRAVEL_ORIGINS` — typical planning times, not live traffic.
 */

export const AMENITY_TABS = [
  { id: 'all', label: 'All' },
  { id: 'wellness', label: 'Wellness & Outdoors' },
  { id: 'culinary', label: 'Culinary & Dining' },
  { id: 'recreation', label: 'Play & Recreation' },
  { id: 'tech-arrival', label: 'Work, Tech & Parking' },
] as const;

export type AmenityFilter = (typeof AMENITY_TABS)[number]['id'];
export type AmenityChapterId = Exclude<AmenityFilter, 'all'>;

const CHAPTER_IDS: readonly AmenityChapterId[] = ['wellness', 'culinary', 'recreation', 'tech-arrival'];

export type DriveRingId = 'close' | 'short' | 'mid' | 'long';

/** Labeled planning bands. Minutes that fall between them stay unlabeled rather than being snapped. */
export const DRIVE_RINGS: readonly {
  id: DriveRingId;
  label: string;
  minMinutes: number;
  maxMinutes: number;
}[] = [
  { id: 'close', label: '5\u201310 min', minMinutes: 5, maxMinutes: 10 },
  { id: 'short', label: '15\u201320 min', minMinutes: 15, maxMinutes: 20 },
  { id: 'mid', label: '25\u201335 min', minMinutes: 25, maxMinutes: 35 },
  { id: 'long', label: '45\u201360 min', minMinutes: 45, maxMinutes: 60 },
];

export const DRIVE_TIME_DISCLAIMER =
  'Typical planning drive times. These figures are published planning estimates, not live traffic.';

export type ShowcasePhoto = {
  src: string;
  caption: string;
  room: GalleryPhoto['room'];
};

export type AmenityChapter = {
  id: AmenityChapterId;
  tab: string;
  title: string;
  /** A sentence copied from the house profile, when the listing already says it. */
  publishedLine: string | null;
  items: string[];
  photos: ShowcasePhoto[];
};

export type RadarBlip = {
  id: string;
  name: string;
  minutes: number;
  miles: number | null;
  elevationFt: number | null;
  corridor: string;
  note: string;
  ringId: DriveRingId | null;
  ringLabel: string | null;
  /** Degrees clockwise from north. */
  angleDeg: number;
  /** Share of the 60-minute planning scale. The outer ring is 1. */
  radius: number;
  kind: MapPinKind | 'origin';
};

export type AmenityShowcase = {
  house: HouseId;
  houseName: string;
  sleeps: number;
  setting: string;
  chapters: AmenityChapter[];
  checklist: AmenityGroup[];
  radar: {
    disclaimer: string;
    rings: typeof DRIVE_RINGS;
    blips: RadarBlip[];
  };
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

/** Exact amenity strings from `houseProfile`. Order is editorial; membership is checked. */
const WANTED: Record<HouseId, Record<AmenityChapterId, readonly string[]>> = {
  river: {
    wellness: ['Hot tub', 'Barrel sauna', 'Fire pit'],
    culinary: ['Two kitchens', 'Dining for the full group'],
    recreation: ['Heated game garage', 'Recreation room and den', 'Provo River frontage', 'Provo River Parkway trail'],
    'tech-arrival': ['Dedicated workspace', 'Fast Wi-Fi', 'Three EV chargers', 'Parking for a crowd'],
  },
  ranch: {
    wellness: ['Hot tub under a pergola', 'Gas fire pit with seating', 'Garden beds', 'Patio furniture'],
    culinary: ['Full kitchen with a wide island', 'Stainless appliances', 'Dining table for the group', 'Coffee maker', 'Dishwasher'],
    recreation: ['Pool table', 'Stand-up arcade', 'Theater seating and a bar', 'Fenced yard and lawn', 'Smart TVs'],
    'tech-arrival': ['Fast Wi-Fi', 'Large driveway', 'Off-street parking for a group', 'Garage'],
  },
  lindon: {
    wellness: ['Stone fireplace', 'Private balcony with bistro seating', 'Covered front porch', 'Fenced yard'],
    culinary: ['Full kitchen', 'Coffee and tea station', 'Barbecue grill'],
    recreation: ['Lindon Aquatics Center next door', 'Utah Lake minutes away'],
    'tech-arrival': ['Off-street parking', 'Air conditioning'],
  },
};

/** Titles are highlight titles or amenity items, checked against the same profile. */
const TITLE: Record<HouseId, Record<AmenityChapterId, string>> = {
  river: {
    wellness: 'Hot tub and barrel sauna',
    culinary: 'Two kitchens',
    recreation: 'A heated game garage',
    'tech-arrival': 'Dedicated workspace',
  },
  ranch: {
    wellness: 'Hot tub and fire pit',
    culinary: 'Full kitchen with a wide island',
    recreation: 'A game room for the group',
    'tech-arrival': 'Large driveway',
  },
  lindon: {
    wellness: 'Stone fireplace',
    culinary: 'Full kitchen',
    recreation: 'Across from the aquatics center',
    'tech-arrival': 'Off-street parking',
  },
};

/** Sentences copied character-for-character from highlights or the house story. */
const LINE: Record<HouseId, Partial<Record<AmenityChapterId, string>>> = {
  river: {
    wellness: 'Outside, with the river running past.',
    culinary: 'A main kitchen with a long island, plus a second in the recreation wing.',
    recreation: 'About 850 sq ft of games and river gear.',
  },
  ranch: {
    wellness: 'Under a timber pergola strung with lights, open year round.',
    recreation: 'Pool table, arcade cabinet, theater seating, and a bar downstairs.',
  },
  lindon: {
    culinary:
      'The Lindon House is the quiet one. It is a 1950s home that has been taken back to the studs and rebuilt, with a stone fireplace in the living room and a mountain view out the kitchen window.',
    recreation: 'Lazy river, slides, and a FlowRider, a 30-second walk away.',
  },
};

const PHOTO_LIMIT = 4;

/** Caption tests. A photograph is paired only when its published caption already says so. */
const PHOTO_PATTERNS: Record<HouseId, Record<AmenityChapterId, readonly RegExp[]>> = {
  river: {
    wellness: [/barrel sauna|hot tub|\bsauna\b/i],
    culinary: [/kitchen|dining table|two kitchen/i],
    recreation: [/game room|game garage|heated game/i],
    'tech-arrival': [/workspace|ev charger|wi-fi|wifi|parking for/i],
  },
  ranch: {
    wellness: [/hot tub|fire pit|pergola|garden bed/i],
    culinary: [/kitchen|dining|island|stainless/i],
    recreation: [/pool table|theater|arcade|\bbar\b/i],
    'tech-arrival': [/driveway|garage|parking|wi-fi|wifi/i],
  },
  lindon: {
    wellness: [/fireplace|balcony|porch|bistro/i],
    culinary: [/kitchen|dining/i],
    recreation: [/aquatics|utah lake/i],
    'tech-arrival': [/air condition|off-street|parking/i],
  },
};

export function ringForDriveMinutes(minutes: number): (typeof DRIVE_RINGS)[number] | null {
  return DRIVE_RINGS.find((ring) => minutes >= ring.minMinutes && minutes <= ring.maxMinutes) ?? null;
}

/** Polar position. 0° is north, matching the minute labels on the radar. */
export function radarPoint(angleDeg: number, radius: number, cx: number, cy: number, maxR: number): { x: number; y: number } {
  const reach = radius * maxR;
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + reach * Math.cos(rad),
    y: cy + reach * Math.sin(rad),
  };
}

function publishedCorpus(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((highlight) => [highlight.title, highlight.detail]),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
  ].join('\n');
}

function requirePublished(house: HouseId, corpus: string, phrase: string): void {
  if (!corpus.toLowerCase().includes(phrase.toLowerCase())) {
    throw new Error(`${house} showcase phrase is not in the published profile: ${phrase}`);
  }
}

function itemsFor(house: HouseId, id: AmenityChapterId): string[] {
  const wanted = WANTED[house][id];
  const published = new Set(houseProfile(house).amenityGroups.flatMap((group) => group.items));
  const missing = wanted.filter((item) => !published.has(item));
  if (missing.length > 0) {
    throw new Error(`${house} ${id} is not published: ${missing.join(', ')}`);
  }
  return [...wanted];
}

function tabLabel(id: AmenityChapterId): string {
  for (const tab of AMENITY_TABS) {
    if (tab.id === id) return tab.label;
  }
  return id;
}

function captionOk(caption: string): boolean {
  const text = caption.trim();
  return text.length > 0 && text !== 'Listing photo';
}

function pickChapterPhotos(house: HouseId): Record<AmenityChapterId, GalleryPhoto[]> {
  const gallery = houseGallery(house).filter((photo) => captionOk(photo.caption));
  const used = new Set<string>();
  const chosen = {} as Record<AmenityChapterId, GalleryPhoto[]>;
  for (const id of CHAPTER_IDS) {
    const patterns = PHOTO_PATTERNS[house][id];
    const photos: GalleryPhoto[] = [];
    for (const photo of gallery) {
      if (photos.length >= PHOTO_LIMIT) break;
      if (used.has(photo.src)) continue;
      if (!patterns.some((pattern) => pattern.test(photo.caption))) continue;
      photos.push(photo);
      used.add(photo.src);
    }
    chosen[id] = photos;
  }
  return chosen;
}

function samePlace(pinName: string, originLabel: string): boolean {
  const pin = pinName.toLowerCase();
  const origin = originLabel.toLowerCase();
  return pin.includes('sundance') && origin.includes('sundance');
}

function radarFor(house: HouseId): AmenityShowcase['radar'] {
  const drafted: Array<Omit<RadarBlip, 'ringId' | 'ringLabel' | 'angleDeg' | 'radius'>> = [];

  for (const pin of CANYON_PINS) {
    const minutes = pin.minutes[house];
    if (minutes <= 0) continue;
    drafted.push({
      id: `pin-${pin.id}`,
      name: pin.name,
      minutes,
      miles: null,
      elevationFt: pin.elevationFt,
      corridor: pin.corridor,
      note: pin.note,
      kind: pin.kind,
    });
  }

  for (const origin of TRAVEL_ORIGINS) {
    const minutes = origin.minutesTo[house];
    const repeatsPin = drafted.some(
      (blip) => blip.kind !== 'origin' && blip.minutes === minutes && samePlace(blip.name, origin.label),
    );
    if (repeatsPin) continue;
    drafted.push({
      id: `origin-${origin.id}`,
      name: origin.label,
      minutes,
      miles: origin.milesTo[house],
      elevationFt: null,
      corridor: origin.routeTo[house],
      note: origin.winterNote,
      kind: 'origin',
    });
  }

  drafted.sort((a, b) => a.minutes - b.minutes || a.name.localeCompare(b.name));
  const count = drafted.length;

  return {
    disclaimer: DRIVE_TIME_DISCLAIMER,
    rings: DRIVE_RINGS,
    blips: drafted.map((blip, index) => {
      const ring = ringForDriveMinutes(blip.minutes);
      return {
        ...blip,
        ringId: ring?.id ?? null,
        ringLabel: ring?.label ?? null,
        angleDeg: count === 0 ? 0 : ((index + 0.5) / count) * 360,
        radius: Math.min(1, blip.minutes / 60),
      };
    }),
  };
}

/** The magazine chapters, the full published checklist, and the planning radar for one house. */
export function amenityShowcase(house: HouseId): AmenityShowcase {
  const profile = houseProfile(house);
  const corpus = publishedCorpus(house);
  requirePublished(house, corpus, HOUSE_NAME[house]);
  const photos = pickChapterPhotos(house);

  const chapters = CHAPTER_IDS.map((id) => {
    const title = TITLE[house][id];
    const publishedLine = LINE[house][id] ?? null;
    requirePublished(house, corpus, title);
    if (publishedLine) requirePublished(house, corpus, publishedLine);
    const items = itemsFor(house, id);
    for (const item of items) requirePublished(house, corpus, item);
    return {
      id,
      tab: tabLabel(id),
      title,
      publishedLine,
      items,
      photos: photos[id].map((photo) => ({
        src: photo.src,
        caption: photo.caption,
        room: photo.room,
      })),
    };
  });

  return {
    house,
    houseName: HOUSE_NAME[house],
    sleeps: SLEEPS[house],
    setting: profile.setting,
    chapters,
    checklist: profile.amenityGroups.map((group) => ({
      title: group.title,
      items: [...group.items],
    })),
    radar: radarFor(house),
  };
}
