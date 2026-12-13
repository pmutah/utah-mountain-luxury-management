/**
 * Rainy-day and shoulder-season indoor backup outings for a Utah Mountain Luxury stay.
 *
 * River House is the Provo Canyon floor at Vivian Park. Utah Mountain Ranch is the
 * Lindon foothills. Lindon House is the valley doorstep. Together is the River House
 * and the Ranch only.
 *
 * Amenity words stay on the house that actually has them. Map links are searches so
 * guests confirm live hours and admission themselves. This module does not quote a
 * price, a phone number, a clock time, a rating, or a street address.
 *
 * Pure functions never touch the DOM. Persistence takes a Storage-shaped adapter
 * and swallows quota and privacy errors. Corrupt JSON loads as an empty shortlist.
 */

import type { HouseId } from './market/types';

export const INDOOR_STORAGE_PREFIX = 'uml-indoor-outings-v1';

export const INDOOR_NOTE_LIMIT = 240;

export const INDOOR_SHEET_HEADING = 'Group Rainy-Day Plan B Sheet';

export const INDOOR_SHEET_TOP = 5;

export const SUNDAY_HOURS_REMINDER =
  'Many Utah Valley museums, studios, and local shops close or run limited hours on Sunday. Confirm the live listing before you drive. This guide does not promise hours.';

export const INDOOR_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export type IndoorHouse = (typeof INDOOR_HOUSES)[number];

export const WEATHER_TRIGGERS = [
  'rainstorm',
  'canyon_snow_hold',
  'shoulder_mud_season',
  'summer_heat_or_smoke',
] as const;

export type WeatherTrigger = (typeof WEATHER_TRIGGERS)[number];

export const WEATHER_TRIGGER_LABEL: Record<WeatherTrigger, string> = {
  rainstorm: 'Rainstorm',
  canyon_snow_hold: 'Canyon Snow Hold',
  shoulder_mud_season: 'April / Nov Shoulder',
  summer_heat_or_smoke: 'Heat / Smoke Break',
};

export const OUTING_MOODS = [
  'all',
  'arts_and_culture',
  'kids_hands_on',
  'warm_and_cozy',
  'active_indoor',
] as const;

export type OutingMood = (typeof OUTING_MOODS)[number];

export type SpecificMood = Exclude<OutingMood, 'all'>;

export const OUTING_MOOD_LABEL: Record<OutingMood, string> = {
  all: 'All moods',
  arts_and_culture: 'Arts & culture',
  kids_hands_on: 'Kids hands-on',
  warm_and_cozy: 'Warm & cozy',
  active_indoor: 'Active indoor',
};

/** January–March and December hold the canyon. April and November are mud season. July and August are heat or smoke. The other months default to a rainstorm day. */
export const MONTH_TRIGGER: Record<number, WeatherTrigger> = {
  1: 'canyon_snow_hold',
  2: 'canyon_snow_hold',
  3: 'canyon_snow_hold',
  4: 'shoulder_mud_season',
  5: 'rainstorm',
  6: 'rainstorm',
  7: 'summer_heat_or_smoke',
  8: 'summer_heat_or_smoke',
  9: 'rainstorm',
  10: 'rainstorm',
  11: 'shoulder_mud_season',
  12: 'canyon_snow_hold',
};

export type CorridorId = 'valley' | 'canyon_midway';

export type SundayLean = 'friendlier' | 'often_limited';

export type IndoorStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type IndoorPlan = {
  version: 1;
  house: IndoorHouse;
  starred: readonly string[];
  note: string;
};

export type IndoorLeg = {
  house: HouseId;
  houseLabel: string;
  min: number;
  max: number;
  label: string;
  route: string;
};

export type IndoorOutingCard = {
  id: string;
  name: string;
  corridor: CorridorId;
  corridorLabel: string;
  area: string;
  moods: readonly SpecificMood[];
  driveLabel: string;
  driveMin: number;
  driveMax: number;
  legs: readonly IndoorLeg[];
  familyAccess: string;
  sundayLean: SundayLean;
  sundayNote: string;
  mapsQuery: string;
  mapsUrl: string;
};

export type DriveBandRow = {
  id: string;
  corridor: CorridorId;
  title: string;
  label: string;
  min: number;
  max: number;
};

export type DriveBandSummary = {
  valleyLabel: string;
  valleyMin: number;
  valleyMax: number;
  valleyCount: number;
  canyonLabel: string;
  canyonMin: number;
  canyonMax: number;
  canyonCount: number;
  caption: string;
  rows: readonly DriveBandRow[];
};

export type IndoorGuide = {
  house: IndoorHouse;
  houseLabel: string;
  month: number | null;
  trigger: WeatherTrigger;
  triggerLabel: string;
  mood: OutingMood;
  moodLabel: string;
  isSunday: boolean;
  showSundayBadge: boolean;
  sundayCaution: string;
  advisory: string;
  geography: string;
  homeBase: string;
  outings: readonly IndoorOutingCard[];
  bands: DriveBandSummary;
  sheet: string;
  starred: readonly string[];
  note: string;
};

export type IndoorGuideInput = {
  house?: unknown;
  month?: unknown;
  trigger?: unknown;
  mood?: unknown;
  isSunday?: unknown;
  starred?: unknown;
  note?: unknown;
};

type DriveSpan = {
  min: number;
  max: number;
  label: string;
  route: string;
};

type OutingSeed = {
  id: string;
  name: string;
  corridor: CorridorId;
  area: string;
  moods: readonly SpecificMood[];
  mapsQuery: string;
  familyAccess: string;
  sundayLean: SundayLean;
  fit: Record<WeatherTrigger, number>;
  drive: Record<HouseId, DriveSpan>;
};

const HOUSE_LABEL: Record<IndoorHouse, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River House + Utah Mountain Ranch',
};

const LEG_LABEL: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const HOME_BASE = {
  river:
    'Stay-in fallback at the Provo Canyon River House: the heated game garage, the barrel sauna, and the hot tub. No drive required.',
  ranch:
    'Stay-in fallback at the Utah Mountain Ranch on the Lindon foothills: the game room with the pool table and the arcade, and the hot tub under the pergola. No drive required.',
  lindon:
    'Stay-in fallback at the Lindon House: the living room with the stone fireplace and the coffee station. No drive required.',
  together:
    'Stay-in fallback for the two-house group. River House: the heated game garage, the barrel sauna, and the hot tub. Utah Mountain Ranch: the game room with the pool table and the arcade, and the hot tub under the pergola. No drive required.',
} as const satisfies Record<IndoorHouse, string>;

const GEOGRAPHY = {
  river:
    'The Provo Canyon River House is at Vivian Park on the canyon floor. Up US-189 is a quick hop to Sundance or on to Heber and Midway. Down US-189 leads into Orem, Provo, and Lehi.',
  ranch:
    'The Utah Mountain Ranch is on the Lindon foothills. Orem, Provo, Pleasant Grove, and Lehi, including Thanksgiving Point, are the fast valley hop. Provo Canyon is the jump up to Sundance or Midway.',
  lindon:
    'The Lindon House is the Utah Valley doorstep, closest to museums, studios, and cafes in Orem, Provo, Pleasant Grove, and Lehi. Sundance and Midway are the longer drive up Provo Canyon.',
  together:
    'A two-house Plan B for the River House and the Utah Mountain Ranch. The River House is at Vivian Park on the Provo Canyon floor: up US-189 to Sundance or Heber and Midway, or down US-189 into Orem, Provo, and Lehi. The Utah Mountain Ranch is on the valley foothills: a fast hop into Orem, Provo, Pleasant Grove, and Lehi, and a canyon drive up to Sundance or Midway.',
} as const satisfies Record<IndoorHouse, string>;

const TRIGGER_LINE = {
  rainstorm:
    'Rainstorm Plan B. Wet pavement is a reason to keep the outing indoors and to prefer the shorter hop. This guide does not report live road conditions.',
  canyon_snow_hold:
    'Canyon snow hold. US-189 can be snowy or muddy. If you drive the canyon, AWD is the practical choice. Staying in is the cleaner Plan B. This guide does not report live road conditions.',
  shoulder_mud_season:
    'April and November shoulder mud season. Canyon roads can be soft and messy. If you drive US-189, AWD is the practical choice. Valley indoor stops are the simpler outing. This guide does not report live road conditions.',
  summer_heat_or_smoke:
    'Heat or smoke break. Spend the day in indoor halls, a library, or a climbing gym, and confirm air quality yourself. This guide does not publish an index.',
} as const satisfies Record<WeatherTrigger, string>;

const PUBLIC_CHECKS: readonly { id: string; pattern: RegExp }[] = [
  { id: 'price', pattern: /\$/ },
  { id: 'phone', pattern: /\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/ },
  { id: 'area-code', pattern: /\b(?:801|435)[-.]/ },
  { id: 'door-code', pattern: /\bdoor\s*codes?\b/i },
  { id: 'wifi', pattern: /\bwi-?fi\b|\bwifi\b/i },
  { id: 'password', pattern: /\bpasswords?\b/i },
  { id: 'book-now', pattern: /\bbook\s+now\b/i },
  { id: 'instantly-book', pattern: /\binstantly\s+book\b/i },
  { id: 'instant-book', pattern: /\binstant\s+book\b/i },
  { id: 'pay-now', pattern: /\bpay\s+now\b/i },
  { id: 'charge', pattern: /\bwe\s+will\s+charge\b/i },
  { id: 'clock', pattern: /\b\d{1,2}:\d{2}\b/ },
  { id: 'ampm', pattern: /\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)\b/i },
  { id: 'stars', pattern: /\b\d(?:\.\d)?\s*stars?\b/i },
  { id: 'rated', pattern: /\brated\s+\d/i },
];

const SCRUB_SOURCES: readonly string[] = [
  '\\bwe\\s+will\\s+charge\\b',
  '\\binstantly\\s+book\\b',
  '\\binstant\\s+book\\b',
  '\\bbook\\s+now\\b',
  '\\bpay\\s+now\\b',
  '\\bdoor\\s*codes?\\b(?:\\s+is)?(?:\\s+\\d{3,8})?',
  '\\b(?:wi-?fi|wifi)\\b(?:\\s+password)?(?:\\s+is)?(?:\\s+\\S+)?',
  '\\bpasswords?\\b(?:\\s+is)?(?:\\s+\\S+)?',
  '\\b\\d(?:\\.\\d)?\\s*stars?\\b',
  '\\brated\\s+\\d(?:\\.\\d)?\\b',
  '\\b\\d{1,2}:\\d{2}\\s*(?:a\\.?m\\.?|p\\.?m\\.?)?',
  '\\b\\d{1,2}\\s*(?:a\\.?m\\.?|p\\.?m\\.?)\\b',
  '\\(\\d{3}\\)\\s*\\d{3}[-.\\s]\\d{4}',
  '\\b\\d{3}[-.)\\s]\\d{3}[-.\\s]\\d{4}\\b',
  '\\b(?:801|435)[-.]\\d*',
  '\\$\\s*\\d[\\d,]*(?:\\.\\d+)?',
  '\\$',
];

function span(min: number, max: number, route: string): DriveSpan {
  return { min, max, label: `about ${min}\u2013${max} min`, route };
}

function drives(
  river: readonly [number, number, string],
  ranch: readonly [number, number, string],
  lindon: readonly [number, number, string],
): Record<HouseId, DriveSpan> {
  return {
    river: span(river[0], river[1], river[2]),
    ranch: span(ranch[0], ranch[1], ranch[2]),
    lindon: span(lindon[0], lindon[1], lindon[2]),
  };
}

function fit(rainstorm: number, canyonSnow: number, mud: number, heat: number): Record<WeatherTrigger, number> {
  return {
    rainstorm,
    canyon_snow_hold: canyonSnow,
    shoulder_mud_season: mud,
    summer_heat_or_smoke: heat,
  };
}

const OUTINGS: readonly OutingSeed[] = [
  {
    id: 'sundance-art-studio',
    name: 'Sundance Art Studio',
    corridor: 'canyon_midway',
    area: 'Sundance',
    moods: ['arts_and_culture', 'warm_and_cozy'],
    mapsQuery: 'Sundance Art Studio Utah',
    familyAccess:
      'A mountain art studio at Sundance for a slow indoor hour. Confirm class access, parking, and step-free routes on the live listing.',
    sundayLean: 'often_limited',
    fit: fit(5, 1, 2, 3),
    drive: drives(
      [10, 15, 'up US-189'],
      [25, 35, 'up Provo Canyon'],
      [25, 35, 'up Provo Canyon'],
    ),
  },
  {
    id: 'byu-museum-of-art',
    name: 'BYU Museum of Art',
    corridor: 'valley',
    area: 'Provo',
    moods: ['arts_and_culture'],
    mapsQuery: 'BYU Museum of Art Provo Utah',
    familyAccess:
      'Galleries and indoor walking on the Provo campus. Strollers are common. Confirm step-free routes on the live listing.',
    sundayLean: 'often_limited',
    fit: fit(5, 5, 5, 5),
    drive: drives(
      [20, 30, 'down US-189 into Provo'],
      [15, 20, 'into Provo'],
      [10, 15, 'into Provo'],
    ),
  },
  {
    id: 'byu-bean-museum',
    name: 'BYU Bean Life Science Museum',
    corridor: 'valley',
    area: 'Provo',
    moods: ['kids_hands_on', 'arts_and_culture'],
    mapsQuery: 'BYU Bean Life Science Museum Provo Utah',
    familyAccess:
      'Hands-on natural history halls on the Provo campus. Confirm stroller routes and step-free access on the live listing.',
    sundayLean: 'often_limited',
    fit: fit(5, 5, 5, 5),
    drive: drives(
      [20, 30, 'down US-189 into Provo'],
      [15, 20, 'into Provo'],
      [10, 15, 'into Provo'],
    ),
  },
  {
    id: 'thanksgiving-ancient-life',
    name: 'Thanksgiving Point Museum of Ancient Life',
    corridor: 'valley',
    area: 'Lehi',
    moods: ['kids_hands_on'],
    mapsQuery: 'Thanksgiving Point Museum of Ancient Life Lehi Utah',
    familyAccess:
      'Dinosaur halls in Lehi for a hands-on family afternoon. Confirm stroller routes and step-free access on the live listing.',
    sundayLean: 'friendlier',
    fit: fit(5, 5, 5, 5),
    drive: drives(
      [35, 45, 'down US-189 toward Lehi'],
      [15, 25, 'toward Lehi'],
      [10, 20, 'toward Lehi'],
    ),
  },
  {
    id: 'thanksgiving-butterfly',
    name: 'Thanksgiving Point Butterfly Biosphere',
    corridor: 'valley',
    area: 'Lehi',
    moods: ['kids_hands_on', 'warm_and_cozy'],
    mapsQuery: 'Thanksgiving Point Butterfly Biosphere Lehi Utah',
    familyAccess:
      'A warm indoor garden walk in Lehi. Confirm sensory notes and step-free access on the live listing.',
    sundayLean: 'friendlier',
    fit: fit(5, 5, 5, 5),
    drive: drives(
      [35, 45, 'down US-189 toward Lehi'],
      [15, 25, 'toward Lehi'],
      [10, 20, 'toward Lehi'],
    ),
  },
  {
    id: 'homestead-crater',
    name: 'Homestead Crater',
    corridor: 'canyon_midway',
    area: 'Midway',
    moods: ['warm_and_cozy'],
    mapsQuery: 'Homestead Crater Midway Utah',
    familyAccess:
      'A warm mineral soak inside the Midway crater. Confirm age guidance and step-free access on the live listing.',
    sundayLean: 'friendlier',
    fit: fit(4, 1, 2, 2),
    drive: drives(
      [25, 35, 'up US-189 toward Midway'],
      [40, 50, 'via Provo Canyon to Midway'],
      [35, 45, 'via Provo Canyon to Midway'],
    ),
  },
  {
    id: 'heber-artisan-cheese',
    name: 'Heber Valley Artisan Cheese',
    corridor: 'canyon_midway',
    area: 'Heber',
    moods: ['warm_and_cozy'],
    mapsQuery: 'Heber Valley Artisan Cheese Heber Utah',
    familyAccess:
      'A Heber Valley creamery tasting room. Confirm dietary notes and step-free access on the live listing.',
    sundayLean: 'often_limited',
    fit: fit(3, 1, 2, 3),
    drive: drives(
      [25, 35, 'up US-189 into Heber Valley'],
      [40, 50, 'via Provo Canyon into Heber Valley'],
      [35, 45, 'via Provo Canyon into Heber Valley'],
    ),
  },
  {
    id: 'provo-orem-climbing',
    name: 'Provo and Orem indoor climbing gyms',
    corridor: 'valley',
    area: 'Orem / Provo',
    moods: ['active_indoor'],
    mapsQuery: 'indoor climbing gym Provo Orem Utah',
    familyAccess:
      'Indoor climbing in Provo and Orem. Confirm youth policies and step-free access on the live listing.',
    sundayLean: 'friendlier',
    fit: fit(5, 5, 5, 5),
    drive: drives(
      [20, 30, 'down US-189 into Provo or Orem'],
      [10, 15, 'into Orem or Provo'],
      [10, 15, 'into Orem or Provo'],
    ),
  },
  {
    id: 'provo-orem-bowling',
    name: 'Provo and Orem bowling centers',
    corridor: 'valley',
    area: 'Orem / Provo',
    moods: ['active_indoor', 'kids_hands_on'],
    mapsQuery: 'bowling center Provo Orem Utah',
    familyAccess:
      'Indoor bowling in Provo and Orem. Confirm youth policies and step-free access on the live listing.',
    sundayLean: 'friendlier',
    fit: fit(5, 5, 5, 4),
    drive: drives(
      [20, 30, 'down US-189 into the valley'],
      [10, 20, 'into the valley'],
      [10, 15, 'into the valley'],
    ),
  },
  {
    id: 'provo-city-library',
    name: 'Provo City Library',
    corridor: 'valley',
    area: 'Provo',
    moods: ['warm_and_cozy', 'kids_hands_on'],
    mapsQuery: 'Provo City Library Utah',
    familyAccess:
      'A quiet reading room in Provo for a wet or smoky day. Confirm story time and step-free access on the live listing.',
    sundayLean: 'often_limited',
    fit: fit(5, 5, 5, 5),
    drive: drives(
      [20, 30, 'down US-189 into Provo'],
      [15, 20, 'into Provo'],
      [10, 20, 'into Provo'],
    ),
  },
  {
    id: 'provo-orem-bookshops',
    name: 'Provo and Orem bookshop cafes',
    corridor: 'valley',
    area: 'Provo / Orem',
    moods: ['warm_and_cozy', 'arts_and_culture'],
    mapsQuery: 'bookshop cafe Provo Orem Utah',
    familyAccess:
      'Bookshop cafes in Provo and Orem for a warm drink and a long browse. Confirm seating and step-free access on the live listing.',
    sundayLean: 'often_limited',
    fit: fit(5, 5, 5, 4),
    drive: drives(
      [20, 30, 'down US-189 into Provo or Orem'],
      [10, 20, 'into Provo or Orem'],
      [10, 15, 'into Provo or Orem'],
    ),
  },
];

const OUTING_IDS = new Set(OUTINGS.map((item) => item.id));

function rangeLabel(min: number, max: number): string {
  return `${min}\u2013${max} min`;
}

function corridorLabel(corridor: CorridorId): string {
  return corridor === 'valley' ? 'Valley' : 'Canyon / Midway';
}

function sundayNote(lean: SundayLean): string {
  if (lean === 'friendlier') {
    return 'Sunday-friendlier. Often a seven-day indoor option. Confirm the live listing before you drive. This guide does not promise Sunday hours.';
  }
  return 'Sunday caution. Often closed or limited on Sunday. Confirm the live listing before you drive. This guide does not promise Sunday hours.';
}

function readMonth(month: unknown): number | null {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return null;
  return month;
}

function scopeIds(house: IndoorHouse): readonly HouseId[] {
  return house === 'together' ? ['river', 'ranch'] : [house];
}

function legsFor(seed: OutingSeed, house: IndoorHouse): readonly IndoorLeg[] {
  return scopeIds(house).map((id) => {
    const drive = seed.drive[id];
    return {
      house: id,
      houseLabel: LEG_LABEL[id],
      min: drive.min,
      max: drive.max,
      label: drive.label,
      route: drive.route,
    };
  });
}

function driveLabelFor(legs: readonly IndoorLeg[]): string {
  return legs.map((leg) => `${leg.houseLabel} ${leg.label} ${leg.route}`).join(' · ');
}

function driveMax(seed: OutingSeed, house: IndoorHouse): number {
  return Math.max(...legsFor(seed, house).map((leg) => leg.max));
}

function toCard(seed: OutingSeed, house: IndoorHouse): IndoorOutingCard {
  const legs = legsFor(seed, house);
  return {
    id: seed.id,
    name: seed.name,
    corridor: seed.corridor,
    corridorLabel: corridorLabel(seed.corridor),
    area: seed.area,
    moods: seed.moods,
    driveLabel: driveLabelFor(legs),
    driveMin: Math.min(...legs.map((leg) => leg.min)),
    driveMax: Math.max(...legs.map((leg) => leg.max)),
    legs,
    familyAccess: seed.familyAccess,
    sundayLean: seed.sundayLean,
    sundayNote: sundayNote(seed.sundayLean),
    mapsQuery: seed.mapsQuery,
    mapsUrl: indoorMapsSearchUrl(seed.mapsQuery),
  };
}

function scoreOf(seed: OutingSeed, trigger: WeatherTrigger, isSunday: boolean): number {
  const sunday = isSunday && seed.sundayLean === 'friendlier' ? 100 : 0;
  return sunday + seed.fit[trigger] * 10;
}

function spanOf(house: HouseId, corridor: CorridorId): { min: number; max: number; count: number } {
  const rows = OUTINGS.filter((item) => item.corridor === corridor);
  if (rows.length === 0) return { min: 0, max: 0, count: 0 };
  return {
    min: Math.min(...rows.map((item) => item.drive[house].min)),
    max: Math.max(...rows.map((item) => item.drive[house].max)),
    count: rows.length,
  };
}

function bandRow(id: string, corridor: CorridorId, title: string, min: number, max: number): DriveBandRow {
  return { id, corridor, title, label: rangeLabel(min, max), min, max };
}

function bandsFor(house: IndoorHouse): DriveBandSummary {
  if (house === 'together') {
    const riverValley = spanOf('river', 'valley');
    const ranchValley = spanOf('ranch', 'valley');
    const riverCanyon = spanOf('river', 'canyon_midway');
    const ranchCanyon = spanOf('ranch', 'canyon_midway');
    const valleyLabel = `River ${rangeLabel(riverValley.min, riverValley.max)} · Ranch ${rangeLabel(ranchValley.min, ranchValley.max)}`;
    const canyonLabel = `River ${rangeLabel(riverCanyon.min, riverCanyon.max)} · Ranch ${rangeLabel(ranchCanyon.min, ranchCanyon.max)}`;
    return {
      valleyLabel,
      valleyMin: Math.min(riverValley.min, ranchValley.min),
      valleyMax: Math.max(riverValley.max, ranchValley.max),
      valleyCount: riverValley.count,
      canyonLabel,
      canyonMin: Math.min(riverCanyon.min, ranchCanyon.min),
      canyonMax: Math.max(riverCanyon.max, ranchCanyon.max),
      canyonCount: riverCanyon.count,
      caption: `Valley indoor picks ${valleyLabel}. Canyon and Midway indoor picks ${canyonLabel}. River House and the Utah Mountain Ranch are both on the chart.`,
      rows: [
        bandRow('river-valley', 'valley', 'River valley', riverValley.min, riverValley.max),
        bandRow('ranch-valley', 'valley', 'Ranch valley', ranchValley.min, ranchValley.max),
        bandRow('river-canyon', 'canyon_midway', 'River canyon', riverCanyon.min, riverCanyon.max),
        bandRow('ranch-canyon', 'canyon_midway', 'Ranch canyon', ranchCanyon.min, ranchCanyon.max),
      ],
    };
  }
  const valley = spanOf(house, 'valley');
  const canyon = spanOf(house, 'canyon_midway');
  const valleyLabel = rangeLabel(valley.min, valley.max);
  const canyonLabel = rangeLabel(canyon.min, canyon.max);
  const place =
    house === 'river'
      ? 'From Vivian Park, Sundance is the short hop up US-189, and Lehi is the longer drive down the canyon.'
      : house === 'ranch'
        ? 'From the Lindon foothills, the valley is the short hop and Sundance, Heber, and Midway are the longer canyon drive.'
        : 'This is the closest valley doorstep. Sundance, Heber, and Midway are the longer canyon drive.';
  return {
    valleyLabel,
    valleyMin: valley.min,
    valleyMax: valley.max,
    valleyCount: valley.count,
    canyonLabel,
    canyonMin: canyon.min,
    canyonMax: canyon.max,
    canyonCount: canyon.count,
    caption: `Valley indoor picks ${valleyLabel}. Canyon and Midway indoor picks ${canyonLabel}. ${place}`,
    rows: [
      bandRow('valley', 'valley', 'Valley', valley.min, valley.max),
      bandRow('canyon', 'canyon_midway', 'Canyon / Midway', canyon.min, canyon.max),
    ],
  };
}

function sheetLines(cards: readonly IndoorOutingCard[]): string[] {
  const lines: string[] = [];
  cards.forEach((card, index) => {
    lines.push(`${index + 1}. ${card.name}`);
    lines.push(`Area: ${card.area}`);
    lines.push(`Corridor: ${card.corridorLabel}`);
    for (const leg of card.legs) {
      lines.push(`Drive: ${leg.houseLabel} ${leg.label} ${leg.route}`);
    }
    lines.push(`Sunday: ${card.sundayNote}`);
    lines.push(`Family: ${card.familyAccess}`);
    lines.push(`Map: ${card.mapsUrl}`);
    lines.push('');
  });
  return lines;
}

function sanitizeStarred(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !OUTING_IDS.has(item) || ids.includes(item)) continue;
    ids.push(item);
  }
  return ids;
}

export function normalizeIndoorHouse(value: unknown): IndoorHouse {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'river';
}

export function normalizeWeatherTrigger(value: unknown): WeatherTrigger | null {
  return WEATHER_TRIGGERS.find((item) => item === value) ?? null;
}

export function normalizeOutingMood(value: unknown): OutingMood {
  return OUTING_MOODS.find((item) => item === value) ?? 'all';
}

export function defaultTriggerForMonth(month: unknown): WeatherTrigger {
  const value = readMonth(month);
  if (value === null) return 'rainstorm';
  return MONTH_TRIGGER[value] ?? 'rainstorm';
}

export function indoorScopeHouses(house: IndoorHouse): readonly HouseId[] {
  return scopeIds(normalizeIndoorHouse(house));
}

export function indoorStorageKey(house: IndoorHouse): string {
  return `${INDOOR_STORAGE_PREFIX}:${normalizeIndoorHouse(house)}`;
}

export function indoorMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function indoorHomeBase(house: IndoorHouse): string {
  return HOME_BASE[normalizeIndoorHouse(house)];
}

export function indoorGeography(house: IndoorHouse): string {
  return GEOGRAPHY[normalizeIndoorHouse(house)];
}

export function indoorDrivingAdvisory(house: IndoorHouse, trigger: WeatherTrigger): string {
  const id = normalizeIndoorHouse(house);
  const weather = normalizeWeatherTrigger(trigger) ?? 'rainstorm';
  return `${TRIGGER_LINE[weather]} ${GEOGRAPHY[id]}`;
}

export function listIndoorOutings(): readonly IndoorOutingCard[] {
  return OUTINGS.map((seed) => toCard(seed, 'river'));
}

export function isIndoorOutingId(value: unknown): value is string {
  return typeof value === 'string' && OUTING_IDS.has(value);
}

export function scrubIndoorNote(value: unknown): string {
  const raw = typeof value === 'string' ? value : '';
  let stripped = raw;
  for (const source of SCRUB_SOURCES) {
    stripped = stripped.replace(new RegExp(source, 'gi'), ' ');
  }
  stripped = stripped.replace(/[\u0000-\u001F\u007F]/g, ' ');
  const trailing = /\s$/.test(stripped);
  let core = stripped.replace(/\s+/g, ' ');
  if (core.startsWith(' ')) core = core.slice(1);
  if (core.length > INDOOR_NOTE_LIMIT) core = core.slice(0, INDOOR_NOTE_LIMIT);
  if (!core.trim()) return '';
  if (trailing && !core.endsWith(' ') && core.length < INDOOR_NOTE_LIMIT) return `${core} `;
  return core;
}

export function indoorPublicViolations(text: string): string[] {
  return PUBLIC_CHECKS.filter((check) => check.pattern.test(text)).map((check) => check.id);
}

export function emptyIndoorPlan(house: IndoorHouse): IndoorPlan {
  return { version: 1, house: normalizeIndoorHouse(house), starred: [], note: '' };
}

export function toggleIndoorStar(starred: readonly string[], id: string): string[] {
  const clean = sanitizeStarred(starred);
  if (!isIndoorOutingId(id)) return clean;
  return clean.includes(id) ? clean.filter((item) => item !== id) : [...clean, id];
}

function readPlan(raw: string, house: IndoorHouse): IndoorPlan | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (record.house !== undefined && record.house !== house) return null;
    return {
      version: 1,
      house,
      starred: sanitizeStarred(record.starred),
      note: scrubIndoorNote(record.note),
    };
  } catch {
    return null;
  }
}

export function loadIndoorPlan(store: IndoorStore | null | undefined, house: IndoorHouse): IndoorPlan {
  const id = normalizeIndoorHouse(house);
  if (!store) return emptyIndoorPlan(id);
  try {
    const raw = store.getItem(indoorStorageKey(id));
    if (!raw) return emptyIndoorPlan(id);
    return readPlan(raw, id) ?? emptyIndoorPlan(id);
  } catch {
    return emptyIndoorPlan(id);
  }
}

export function saveIndoorPlan(store: IndoorStore | null | undefined, plan: IndoorPlan): boolean {
  if (!store) return false;
  const clean: IndoorPlan = {
    version: 1,
    house: normalizeIndoorHouse(plan.house),
    starred: sanitizeStarred(plan.starred),
    note: scrubIndoorNote(plan.note),
  };
  try {
    store.setItem(indoorStorageKey(clean.house), JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function resetIndoorPlan(store: IndoorStore | null | undefined, house: IndoorHouse): IndoorPlan {
  const id = normalizeIndoorHouse(house);
  if (store) {
    try {
      store.removeItem(indoorStorageKey(id));
    } catch {
      // A blocked store still clears the in-memory shortlist.
    }
  }
  return emptyIndoorPlan(id);
}

export function buildIndoorGuide(input: IndoorGuideInput = {}): IndoorGuide {
  const house = normalizeIndoorHouse(input.house);
  const month = readMonth(input.month);
  const trigger = normalizeWeatherTrigger(input.trigger) ?? defaultTriggerForMonth(month);
  const mood = normalizeOutingMood(input.mood);
  const isSunday = input.isSunday === true;
  const note = scrubIndoorNote(input.note);
  const starred = sanitizeStarred(input.starred);
  const ranked = OUTINGS.filter((seed) => mood === 'all' || seed.moods.includes(mood as SpecificMood))
    .map((seed, index) => ({ seed, index, score: scoreOf(seed, trigger, isSunday) }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const drive = driveMax(a.seed, house) - driveMax(b.seed, house);
      if (drive !== 0) return drive;
      return a.index - b.index;
    })
    .map((item) => toCard(item.seed, house));
  const starredCards = starred
    .map((id) => OUTINGS.find((seed) => seed.id === id))
    .filter((seed): seed is OutingSeed => seed !== undefined)
    .map((seed) => toCard(seed, house));
  const sheetCards = starredCards.length > 0 ? starredCards : ranked.slice(0, INDOOR_SHEET_TOP);
  const guideBase = {
    house,
    houseLabel: HOUSE_LABEL[house],
    month,
    trigger,
    triggerLabel: WEATHER_TRIGGER_LABEL[trigger],
    mood,
    moodLabel: OUTING_MOOD_LABEL[mood],
    isSunday,
    showSundayBadge: isSunday,
    sundayCaution: SUNDAY_HOURS_REMINDER,
    advisory: indoorDrivingAdvisory(house, trigger),
    geography: indoorGeography(house),
    homeBase: indoorHomeBase(house),
    outings: ranked,
    bands: bandsFor(house),
    starred,
    note,
  };
  const lines = [
    INDOOR_SHEET_HEADING,
    guideBase.houseLabel,
    `Trigger: ${guideBase.triggerLabel}`,
    `Mood: ${guideBase.moodLabel}`,
    isSunday ? 'Sunday check: on' : 'Sunday check: off',
    '',
    guideBase.sundayCaution,
    '',
    'Driving',
    guideBase.advisory,
    '',
    'Where you are',
    guideBase.geography,
    '',
    'Stay-in fallback',
    guideBase.homeBase,
    '',
    sheetCards.length > 0 ? 'Indoor picks' : 'Indoor picks',
    ...sheetLines(sheetCards),
    'Group note',
    note.trim() ? note.trim() : 'No group note yet.',
  ];
  return { ...guideBase, sheet: lines.join('\n').trim() };
}
