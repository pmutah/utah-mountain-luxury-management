/**
 * Utah mountain horseback rides, winter sleigh rides, and western evenings.
 *
 * Sleep counts come only from `SLEEPS` and `SLEEPS_TOGETHER` in `house-stay`.
 * Together is the River House plus the Ranch. The Lindon House is not included.
 * Copy stays corridor-level: map search links, no telephone numbers, no street
 * addresses, no prices, no clock times, no star ratings, and no booking language.
 * Pure functions never touch the DOM. Saved plans use a Storage-shaped adapter
 * under `uml-utah-trail-rides-v1:<house>`.
 */

import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';

export const RIDE_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type RideHouseScope = (typeof RIDE_HOUSES)[number];

export const RIDE_SEASONS = ['winter', 'summer', 'shoulder'] as const;
export type RideSeason = (typeof RIDE_SEASONS)[number];

export const RIDE_OUTING_KINDS = ['horseback', 'sleigh_wagon', 'western_evening'] as const;
export type RideOutingKind = (typeof RIDE_OUTING_KINDS)[number];
export type RideOutingFilter = RideOutingKind | 'all';

/** Unknown months, and November, stay in the transition season instead of inventing a fourth season name. */
export const RIDE_SEASON_FALLBACK: RideSeason = 'shoulder';

export const RIDE_STORAGE_PREFIX = 'uml-utah-trail-rides-v1';
export const RIDE_STORAGE_VERSION = 1;
export const RIDE_STORAGE_LIMIT = 20000;
export const RIDE_NOTE_LIMIT = 800;
export const RIDE_DEFAULT_RIDERS = 4;
/** Riders sharing one vehicle on a canyon or valley drive. */
export const RIDERS_PER_VEHICLE = 4;

export const RIDE_SHEET_TITLE = 'Utah Mountain Trail Ride Plan';

export const RIDE_OUTFITTER_NOTICE =
  'Outfitter Rules, Age/Weight & Sunday Notice: Every stable sets its own minimum rider age, weight limit, helmet policy, closed-toe boot rule, weather cancellation terms, and Sunday schedule. Verify current requirements directly with the outfitter via the map link before driving.';

export const RIDE_KID_NOTE =
  'Young riders: confirm age, height, and weight with the outfitter before a solo horseback seat. Many stables welcome younger children on a horse-drawn sleigh or a family wagon.';

export const RIDE_HOUSE_LABEL: Record<RideHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River + Ranch Together',
};

export const RIDE_HOUSE_TITLE: Record<RideHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Utah Mountain Ranch',
};

export const RIDE_OUTING_LABEL: Record<RideOutingFilter, string> = {
  all: 'All outings',
  horseback: 'Horseback',
  sleigh_wagon: 'Sleigh and wagon',
  western_evening: 'Western evening',
};

export const RIDE_OUTING_OPTIONS: readonly RideOutingFilter[] = ['all', 'horseback', 'sleigh_wagon', 'western_evening'];

const LAYERING_NOTE: Record<RideSeason, string> = {
  winter:
    'Pack insulated winter wool layers and a lap blanket for each rider. High-elevation horseback trails close under winter snow, so a horse-drawn sleigh is the fitting outing.',
  summer: 'Long pants and a sun-brim hat for every rider. Start in the morning before the canyon midday heat.',
  shoulder:
    'Long pants and a sun-brim hat for every rider. Shoulder season brings golden aspen and crisp valley mornings. Watch mud and snowmelt where the trail changes.',
};

export type RideCalendarSeason = {
  id: RideSeason;
  label: string;
  span: string;
  summary: string;
};

export const RIDE_CALENDAR: readonly RideCalendarSeason[] = [
  {
    id: 'winter',
    label: 'Winter',
    span: 'December through March',
    summary:
      'Horse-drawn sleigh rides and insulated layers. High-elevation horseback trails close under winter snow.',
  },
  {
    id: 'summer',
    label: 'Summer',
    span: 'June through August',
    summary:
      'Peak alpine horseback rides, family wagon evenings, and morning starts before canyon midday heat.',
  },
  {
    id: 'shoulder',
    label: 'Shoulder',
    span: 'April, May, September, and October',
    summary: 'Golden aspen autumn rides and crisp valley mornings. Watch mud and snowmelt on the trail.',
  },
];

export type RideStaging = {
  title: string;
  intro: string;
  cues: readonly string[];
};

export const RIDE_STAGING: Record<RideHouseScope, RideStaging> = {
  river: {
    title: 'Boot staging and recovery at the River House',
    intro:
      'The Provo Canyon River House is the closest launch pad to Sundance and the Midway and Heber Valley stables.',
    cues: [
      'Leave dusty boots and riding layers in the heated game garage so the Main Lodge and Rec Wing carpets stay clean.',
      'Warm up after a winter sleigh or a saddle-sore ride in the hot tub or the barrel sauna.',
    ],
  },
  ranch: {
    title: 'Boot staging and recovery at the Ranch',
    intro:
      'Utah Mountain Ranch sits in the Lindon foothills, an easy jump up Provo Canyon toward Midway and Heber or south toward Hobble Creek.',
    cues: [
      'Brush riding boots off outside by the fenced yard, and store jackets near the main entry and the casita.',
      'Relax afterward in the pergola hot tub or the game room, with the pool table and the arcade.',
    ],
  },
  lindon: {
    title: 'Boot staging and recovery at Lindon House',
    intro: 'The Lindon House is a quiet base in the Lindon foothills for a canyon or valley ride day.',
    cues: [
      'Brush dusty boots off on the covered porch or in the fenced yard before you step inside.',
      'After a chilly winter sleigh ride, gather around the stone fireplace.',
      'Cook dinner in the residential kitchen or on the barbecue grill.',
    ],
  },
  together: {
    title: 'Boot staging and recovery across the River and Ranch',
    intro:
      'This stay is the Provo Canyon River House and Utah Mountain Ranch together. The Lindon House is not part of this stay.',
    cues: [
      'Launch Midway and Sundance rides straight up the canyon from the River House, and launch valley and Hobble Creek outings from the Ranch.',
      'At the River House, leave dusty boots and riding layers in the heated game garage, and warm up in the hot tub or the barrel sauna.',
      'At the Ranch, brush boots off by the fenced yard, store jackets near the main entry and the casita, and relax in the pergola hot tub or the game room with the pool table and the arcade.',
    ],
  },
};

export type RideStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type RideDraft = {
  v: typeof RIDE_STORAGE_VERSION;
  house: RideHouseScope;
  season: RideSeason;
  riders: number;
  hasYoungKids: boolean;
  outing: RideOutingFilter;
  corridorIds: string[];
  note: string;
};

export type RideDraftInput = {
  house?: unknown;
  month?: number | null;
  season?: unknown;
  riders?: unknown;
  hasYoungKids?: unknown;
  outing?: unknown;
  corridorIds?: unknown;
  note?: unknown;
};

export type LoadedRideDraft = {
  saved: boolean;
  draft: RideDraft;
};

export type RideReadinessPlan = {
  house: RideHouseScope;
  houseLabel: string;
  houseTitle: string;
  season: RideSeason;
  seasonLabel: string;
  seasonSpan: string;
  summary: string;
  riders: number;
  sleepCap: number;
  hasYoungKids: boolean;
  closedToeBoots: number;
  longPants: number;
  sunBrimHats: number;
  woolLayers: number;
  lapBlankets: number;
  waterBottles: number;
  vehicles: number;
  layeringNote: string;
  kidNote: string | null;
  checklist: readonly string[];
  staging: RideStaging;
  notice: typeof RIDE_OUTFITTER_NOTICE;
};

export type RideCorridor = {
  id: string;
  name: string;
  area: string;
  drive: string;
  kind: RideOutingKind;
  seasons: readonly RideSeason[];
  seasonNotes: Partial<Record<RideSeason, string>>;
  offSeason: string;
  query: string;
  mapUrl: string;
};

function rideCorridor(input: Omit<RideCorridor, 'mapUrl'>): RideCorridor {
  return {
    ...input,
    mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(input.query)}`,
  };
}

export const UTAH_RIDE_CORRIDORS: readonly RideCorridor[] = [
  rideCorridor({
    id: 'sundance-north-fork',
    name: 'Sundance and North Fork Canyon Trail Ride Corridor',
    area: 'Provo Canyon',
    drive:
      'Forested alpine trails in the North Fork of Provo Canyon, climbing beneath Mount Timpanogos in the warm months.',
    kind: 'horseback',
    seasons: ['summer', 'shoulder'],
    seasonNotes: {
      summer: 'Peak alpine horseback weather. Start in the morning before canyon midday heat.',
      shoulder: 'Golden aspen and crisp mornings on the climb. Watch mud and snowmelt.',
    },
    offSeason:
      'High-elevation horseback trails close under winter snow. A horse-drawn sleigh is the winter outing. Confirm with the outfitter via the map link before driving.',
    query: 'Sundance North Fork Canyon horseback trail ride Mount Timpanogos Utah',
  }),
  rideCorridor({
    id: 'midway-soldier-hollow',
    name: 'Midway and Soldier Hollow Winter Sleigh-Ride Corridor',
    area: 'Heber Valley',
    drive:
      'Horse-drawn winter sleigh rides, plus warm-season carriage and meadow rides, around Midway and Soldier Hollow in the Heber Valley.',
    kind: 'sleigh_wagon',
    seasons: ['winter', 'summer', 'shoulder'],
    seasonNotes: {
      winter: 'Winter highlight: horse-drawn sleigh rides. Insulated layers and lap blankets belong on the seat.',
      summer: 'Warm months shift to carriage and meadow rides around Midway and Soldier Hollow.',
      shoulder: 'Carriage and meadow rides suit crisp valley mornings. Watch mud and snowmelt.',
    },
    offSeason: 'Confirm whether sleigh or carriage rides are running with the outfitter via the map link before driving.',
    query: 'Midway Soldier Hollow horse drawn sleigh ride Heber Valley Utah',
  }),
  rideCorridor({
    id: 'heber-wasatch',
    name: 'Heber Valley and Wasatch Mountain State Park Trail Rides',
    area: 'Heber and Midway',
    drive:
      'Guided horseback rides across the broad mountain valley and the aspen ridges of Wasatch Mountain State Park, near Heber and Midway.',
    kind: 'horseback',
    seasons: ['summer', 'shoulder'],
    seasonNotes: {
      summer: 'Broad valley and aspen-ridge horseback rides. Start in the morning before canyon midday heat.',
      shoulder: 'Aspen ridges and crisp valley mornings. Watch mud and snowmelt on the trail.',
    },
    offSeason:
      'High-elevation horseback trails close under winter snow. Confirm with the outfitter via the map link before driving.',
    query: 'Heber Valley Wasatch Mountain State Park horseback trail ride Utah',
  }),
  rideCorridor({
    id: 'hobble-creek-mapleton',
    name: 'Hobble Creek and Mapleton Foothill Trail Ride Corridor',
    area: 'South Utah County',
    drive:
      'Scenic canyon foothills and gentle beginner-friendly family rides in Hobble Creek and the Mapleton foothills of south Utah County.',
    kind: 'horseback',
    seasons: ['summer', 'shoulder'],
    seasonNotes: {
      summer: 'Gentle beginner-friendly family rides in the foothills. Start in the morning before midday heat.',
      shoulder: 'A milder foothill ride for crisp mornings. Watch mud and snowmelt in the canyon.',
    },
    offSeason:
      'Winter snow can close these canyon foothill trails. Confirm with the outfitter via the map link before driving.',
    query: 'Hobble Creek Mapleton foothill horseback trail ride Utah',
  }),
  rideCorridor({
    id: 'heber-chuckwagon',
    name: 'Heber Valley Western Chuckwagon and Summer Rodeo Corridor',
    area: 'Heber City',
    drive: 'Classic Utah western summer evenings in Heber City, with a chuckwagon supper mood and a summer rodeo season.',
    kind: 'western_evening',
    seasons: ['summer'],
    seasonNotes: {
      summer:
        'This corridor is strictly a summer season. Confirm the current summer season with the outfitter via the map link before driving.',
    },
    offSeason:
      'This corridor is strictly a summer season. Confirm the current summer season with the outfitter via the map link before driving.',
    query: 'Heber Valley western chuckwagon summer rodeo Utah',
  }),
];

const AMENITY_PHRASES: Record<RideHouseScope, readonly string[]> = {
  river: [
    'fenced yard',
    'pool table',
    'arcade',
    'game room',
    'casita',
    'pergola',
    'stone fireplace',
    'barbecue',
    'covered porch',
    'residential kitchen',
    'utah mountain ranch',
    'lindon house',
  ],
  ranch: [
    'barrel sauna',
    'sauna',
    'septic',
    'riverfront',
    'river frontage',
    'river front',
    'heated game garage',
    'main lodge',
    'rec wing',
    'recreation wing',
    'stone fireplace',
    'barbecue',
    'covered porch',
    'residential kitchen',
    'river house',
    'lindon house',
  ],
  lindon: [
    'hot tub',
    'barrel sauna',
    'sauna',
    'septic',
    'game room',
    'pool table',
    'arcade',
    'casita',
    'pergola',
    'heated game garage',
    'main lodge',
    'rec wing',
    'recreation wing',
    'river house',
    'utah mountain ranch',
  ],
  together: ['stone fireplace', 'barbecue', 'covered porch', 'residential kitchen', 'lindon house', 'septic'],
};

const EV_HOUSES = new Set<RideHouseScope>(['ranch', 'lindon', 'together']);

export function normalizeRideHouse(value: unknown): RideHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

export function isRideSeason(value: unknown): value is RideSeason {
  return value === 'winter' || value === 'summer' || value === 'shoulder';
}

export function normalizeOuting(value: unknown): RideOutingFilter {
  if (value === 'all' || value === 'horseback' || value === 'sleigh_wagon' || value === 'western_evening') return value;
  return 'all';
}

/**
 * Map a stay month onto the riding calendar.
 * December–March winter, June–August summer, April–May and September–October shoulder.
 * An omitted month follows the current calendar month. November and any other value use the shoulder fallback.
 */
export function monthToRideSeason(month?: number | null): RideSeason {
  const resolved = month === undefined ? new Date().getMonth() + 1 : month;
  if (typeof resolved !== 'number' || !Number.isInteger(resolved) || resolved < 1 || resolved > 12) {
    return RIDE_SEASON_FALLBACK;
  }
  if (resolved === 12 || resolved <= 3) return 'winter';
  if (resolved >= 6 && resolved <= 8) return 'summer';
  if (resolved === 4 || resolved === 5 || resolved === 9 || resolved === 10) return 'shoulder';
  return RIDE_SEASON_FALLBACK;
}

export function rideSleepCap(house: RideHouseScope): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

export function rideStorageKey(house: RideHouseScope): string {
  return `${RIDE_STORAGE_PREFIX}:${house}`;
}

export function calendarSeason(season: RideSeason): RideCalendarSeason {
  for (const item of RIDE_CALENDAR) {
    if (item.id === season) return item;
  }
  return RIDE_CALENDAR[0];
}

export function corridorsForOuting(outing: unknown): readonly RideCorridor[] {
  const filter = normalizeOuting(outing);
  if (filter === 'all') return UTAH_RIDE_CORRIDORS;
  return UTAH_RIDE_CORRIDORS.filter((corridor) => corridor.kind === filter);
}

export function corridorSeasonNote(corridor: RideCorridor, season: RideSeason): string {
  if (!corridor.seasons.includes(season)) return corridor.offSeason;
  return corridor.seasonNotes[season] ?? '';
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

export function clampRideRiders(house: RideHouseScope, riders: unknown): number {
  const cap = rideSleepCap(house);
  const count = asCount(riders);
  if (count === null) return Math.min(RIDE_DEFAULT_RIDERS, cap);
  const whole = Math.round(count);
  if (whole < 1) return 1;
  return Math.min(whole, cap);
}

function isWarmSeason(season: RideSeason): boolean {
  return season !== 'winter';
}

export function buildRideReadinessPlan(
  house: unknown,
  riders: unknown,
  season: unknown,
  hasYoungKids?: unknown,
): RideReadinessPlan {
  const scope = normalizeRideHouse(house);
  const picked = isRideSeason(season) ? season : RIDE_SEASON_FALLBACK;
  const headcount = clampRideRiders(scope, riders);
  const kids = hasYoungKids === true;
  const warm = isWarmSeason(picked);
  const profile = calendarSeason(picked);
  const closedToeBoots = headcount;
  const longPants = warm ? headcount : 0;
  const sunBrimHats = warm ? headcount : 0;
  const woolLayers = warm ? 0 : headcount;
  const lapBlankets = warm ? 0 : headcount;
  const waterBottles = headcount;
  const vehicles = Math.max(1, Math.ceil(headcount / RIDERS_PER_VEHICLE));
  const kidNote = kids ? RIDE_KID_NOTE : null;
  const checklist = [
    `Closed-toe boots or shoes: ${closedToeBoots}`,
    ...(warm
      ? [`Long pants: ${longPants}`, `Sun-brim hats: ${sunBrimHats}`]
      : [`Winter wool layers: ${woolLayers}`, `Lap blankets: ${lapBlankets}`]),
    `Drinking water bottles: ${waterBottles}`,
    `Carpool vehicles: ${vehicles}`,
  ];
  if (kidNote) checklist.push(kidNote);
  return {
    house: scope,
    houseLabel: RIDE_HOUSE_LABEL[scope],
    houseTitle: RIDE_HOUSE_TITLE[scope],
    season: picked,
    seasonLabel: profile.label,
    seasonSpan: profile.span,
    summary: profile.summary,
    riders: headcount,
    sleepCap: rideSleepCap(scope),
    hasYoungKids: kids,
    closedToeBoots,
    longPants,
    sunBrimHats,
    woolLayers,
    lapBlankets,
    waterBottles,
    vehicles,
    layeringNote: LAYERING_NOTE[picked],
    kidNote,
    checklist,
    staging: RIDE_STAGING[scope],
    notice: RIDE_OUTFITTER_NOTICE,
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^()|[\]\\{}]/g, (match) => `\\${match}`);
}

function amenityPattern(house: RideHouseScope): RegExp {
  const phrases = [...AMENITY_PHRASES[house]].sort((left, right) => right.length - left.length).map(escapeRegExp);
  const ev = EV_HOUSES.has(house) ? '|\\bEVs?\\b(?:\\s+charg(?:er|ers|ing))?' : '';
  return new RegExp(`\\b(?:${phrases.join('|')})\\b${ev}`, 'i');
}

function phonePattern(): RegExp {
  return /(?:\+?\d{1,2}[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}/;
}

function pricePattern(): RegExp {
  const dollar = `\\${String.fromCharCode(36)}`;
  return new RegExp(
    `(?:${dollar}\\s*\\d[\\d,]*(?:\\.\\d+)?|\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*(?:dollars|usd)\\b|${dollar})`,
    'i',
  );
}

function bookingPattern(): RegExp {
  const parts = [
    ['book', 'now'],
    ['instantly', 'book'],
    ['instant', 'book'],
    ['pay', 'now'],
    ['we', 'will', 'charge'],
  ].map((words) => words.join('\\s+'));
  parts.push("we['’]ll\\s+charge");
  return new RegExp(`\\b(?:${parts.join('|')})\\b`, 'i');
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b(?:\s*(?:is|was|:|#)?\s*[A-Za-z0-9-]{2,})?|\b(?:wi-?fi|wifi)\b(?:\s*(?:password|passcode|network|code))?(?:\s*(?:is|was|:|#)?\s*\S+)?|\b(?:passwords?|passcodes?|secrets?)\b(?:\s*(?:is|was|:|#)?\s*\S+)?/i;
}

function clockPattern(): RegExp {
  return /\b\d{1,2}:\d{2}\s*(?:a\.m\.|p\.m\.|am|pm)?\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b/i;
}

function datePattern(): RegExp {
  return /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
}

function ratingPattern(): RegExp {
  return /\b(?:rated|rating|reviews?)\b|\b\d(?:\.\d)?\s*-?\s*stars?\b/i;
}

function sentenceBlocked(sentence: string, house: RideHouseScope): boolean {
  return (
    amenityPattern(house).test(sentence) ||
    phonePattern().test(sentence) ||
    pricePattern().test(sentence) ||
    bookingPattern().test(sentence) ||
    secretPattern().test(sentence) ||
    clockPattern().test(sentence) ||
    datePattern().test(sentence) ||
    ratingPattern().test(sentence)
  );
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function tidy(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.!?])/g, (_space, mark: string) => mark)
    .trim();
}

/** Drop sentences that carry a phone, a price, a secret, a booking phrase, or a wrong-house amenity. */
export function scrubRideNote(value: unknown, house?: unknown): string {
  const scope = normalizeRideHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  return tidy(kept.join(' ')).slice(0, RIDE_NOTE_LIMIT);
}

function allowedIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return UTAH_RIDE_CORRIDORS.map((corridor) => corridor.id).filter((id) => picked.has(id));
}

export function createRideDraft(input: RideDraftInput = {}): RideDraft {
  const house = normalizeRideHouse(input.house);
  const season = isRideSeason(input.season)
    ? input.season
    : input.season === undefined
      ? monthToRideSeason(input.month)
      : RIDE_SEASON_FALLBACK;
  const riders = input.riders === undefined ? clampRideRiders(house, RIDE_DEFAULT_RIDERS) : clampRideRiders(house, input.riders);
  return {
    v: RIDE_STORAGE_VERSION,
    house,
    season,
    riders,
    hasYoungKids: input.hasYoungKids === true,
    outing: normalizeOuting(input.outing),
    corridorIds: allowedIds(input.corridorIds),
    note: scrubRideNote(input.note, house),
  };
}

function toggleListed(current: readonly string[], id: string): string[] {
  const allowed = UTAH_RIDE_CORRIDORS.map((corridor) => corridor.id);
  if (!allowed.includes(id)) return allowed.filter((item) => current.includes(item));
  const selected = new Set(current);
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  return allowed.filter((item) => selected.has(item));
}

export function toggleRideCorridor(draft: RideDraft, id: string): RideDraft {
  return { ...draft, corridorIds: toggleListed(draft.corridorIds, id) };
}

function emptyDraft(house: RideHouseScope, month?: number | null): LoadedRideDraft {
  return { saved: false, draft: createRideDraft({ house, month }) };
}

export function loadRideDraft(
  storage: RideStorage | null | undefined,
  house: unknown,
  month?: number | null,
): LoadedRideDraft {
  const scope = normalizeRideHouse(house);
  const fallback = emptyDraft(scope, month);
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(rideStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > RIDE_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== RIDE_STORAGE_VERSION || record.house !== scope) return fallback;
    return {
      saved: true,
      draft: createRideDraft({
        house: scope,
        month,
        season: record.season,
        riders: record.riders,
        hasYoungKids: record.hasYoungKids,
        outing: record.outing,
        corridorIds: record.corridorIds,
        note: record.note,
      }),
    };
  } catch {
    return fallback;
  }
}

export function saveRideDraft(storage: RideStorage | null | undefined, draft: RideDraft): void {
  if (!storage) return;
  const clean = createRideDraft(draft);
  const payload = JSON.stringify(clean);
  if (payload.length > RIDE_STORAGE_LIMIT) return;
  try {
    storage.setItem(rideStorageKey(clean.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetRideDraft(
  storage: RideStorage | null | undefined,
  house: unknown,
  month?: number | null,
): RideDraft {
  const scope = normalizeRideHouse(house);
  if (storage) {
    try {
      storage.removeItem(rideStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createRideDraft({ house: scope, month });
}

export function formatTrailRideSheet(input: RideDraftInput = {}): string {
  const draft = createRideDraft(input);
  const plan = buildRideReadinessPlan(draft.house, draft.riders, draft.season, draft.hasYoungKids);
  const lines: string[] = [
    RIDE_SHEET_TITLE,
    plan.notice,
    '',
    plan.houseTitle,
    plan.staging.intro,
    `Season: ${plan.seasonLabel} (${plan.seasonSpan})`,
    plan.summary,
    `Riders: ${plan.riders}`,
    `Young riders in the group: ${draft.hasYoungKids ? 'yes' : 'no'}`,
    `Published beds: ${plan.sleepCap}`,
    `Outing filter: ${RIDE_OUTING_LABEL[draft.outing]}`,
    '',
    'Readiness',
    ...plan.checklist,
    plan.layeringNote,
    '',
    'Corridors',
  ];
  if (draft.corridorIds.length === 0) {
    lines.push('No corridors saved yet.');
  } else {
    for (const id of draft.corridorIds) {
      const corridor = UTAH_RIDE_CORRIDORS.find((item) => item.id === id);
      if (!corridor) continue;
      lines.push(`${corridor.name} — ${corridor.area}`, corridor.drive);
      const note = corridorSeasonNote(corridor, draft.season);
      if (note) lines.push(note);
      lines.push(`Map: ${corridor.mapUrl}`);
    }
  }
  lines.push('', plan.staging.title);
  for (const cue of plan.staging.cues) lines.push(cue);
  lines.push('', 'Group note', draft.note || 'None yet.', '', plan.notice);
  return lines.join('\n').trim();
}

export function rideCatalogText(): string {
  const staging = RIDE_HOUSES.flatMap((house) => {
    const block = RIDE_STAGING[house];
    return [block.title, block.intro, ...block.cues];
  });
  const notes = UTAH_RIDE_CORRIDORS.flatMap((corridor) => [
    corridor.name,
    corridor.area,
    corridor.drive,
    corridor.offSeason,
    corridor.query,
    corridor.mapUrl,
    ...RIDE_SEASONS.map((season) => corridor.seasonNotes[season] ?? ''),
  ]);
  return [
    RIDE_OUTFITTER_NOTICE,
    RIDE_SHEET_TITLE,
    RIDE_KID_NOTE,
    ...Object.values(RIDE_HOUSE_LABEL),
    ...Object.values(RIDE_HOUSE_TITLE),
    ...RIDE_CALENDAR.flatMap((season) => [season.label, season.span, season.summary]),
    ...RIDE_SEASONS.map((season) => LAYERING_NOTE[season]),
    ...Object.values(RIDE_OUTING_LABEL),
    ...notes,
    ...staging,
  ].join('\n');
}
