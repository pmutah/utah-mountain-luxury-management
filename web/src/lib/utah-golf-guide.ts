/**
 * Utah mountain golf, disc golf, and scenic-course planning for a stay.
 *
 * Player counts clamp to `SLEEPS` and `SLEEPS_TOGETHER`. Together is the River House
 * and the Ranch only. The Lindon House is not part of that compound.
 *
 * Course cards are Google Maps searches. This module does not invent a tee time,
 * a greens fee, a phone number, a street address, or a star rating.
 * Mountain open dates move with snowpack. Guests confirm the live season on the course site.
 *
 * Notes and shortlists go through a Storage-shaped adapter under `uml-utah-golf-v1:<house>`.
 * Corrupt JSON falls back to a clean draft. Reset clears one house key.
 */

import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';

export const GOLF_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type GolfHouseScope = (typeof GOLF_HOUSES)[number];

export const GOLF_SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type GolfSeason = (typeof GOLF_SEASONS)[number];

export const GOLF_SPORTS = ['golf', 'disc_golf', 'indoor'] as const;
export type GolfSport = (typeof GOLF_SPORTS)[number];

export const GOLF_SPORT_FILTERS = ['all', ...GOLF_SPORTS] as const;
export type GolfSportFilter = (typeof GOLF_SPORT_FILTERS)[number];

export type GolfExposure = 'alpine' | 'canyon' | 'valley' | 'indoor';

export const GOLF_STORAGE_PREFIX = 'uml-utah-golf-v1';
export const GOLF_STORAGE_VERSION = 1;
export const GOLF_STORAGE_LIMIT = 20000;
export const GOLF_NOTE_LIMIT = 400;

export const GOLF_GUIDE_EYEBROW = 'Scenic rounds';
export const GOLF_GUIDE_TITLE = 'Utah mountain golf and disc golf';
export const GOLF_GUIDE_LEDE =
  'Heber Valley alpine golf, Utah Valley public courses, canyon disc golf, and an indoor simulator backup for snowy days. Map searches only. Tee times and dress rules live on the course site.';

export const GOLF_HONESTY_TITLE = 'Course Season & Booking Honesty';
export const GOLF_HONESTY =
  "Mountain course open dates shift with Utah snowpack and aeration schedules. Verify live tee-time availability, cart rules, and dress policies directly on the course's official site via the map link.";

export const GOLF_COPY_LABEL = 'Copy Tee-Day Sheet';
export const GOLF_RESET_LABEL = 'Reset';
export const GOLF_MAP_LABEL = 'Map search';
export const GOLF_NOTE_LABEL = 'Group tee-day note';
export const GOLF_SHEET_LABEL = 'Tee-day sheet';
export const GOLF_NOTE_PLACEHOLDER = 'A short note for the group tee day.';
export const GOLF_SHEET_HEADING = 'Utah Mountain Golf Tee-Day Sheet';
export const GOLF_CART_NOTE = 'One cart for every two players. A group of three gets a second cart.';

export const GOLF_ALTITUDE_NOTES = [
  'Mountain air at Heber Valley and the Wasatch plays the ball about 8 to 10 percent farther.',
  'Plan two bottles of water per player and drink before the first tee.',
] as const;

export const GOLF_SEASON_LABEL: Record<GolfSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
};

export const GOLF_SEASON_NOTE: Record<GolfSeason, string> = {
  winter:
    'Mountain courses are often snow-covered from November through March. Use the indoor simulator search as the backup when alpine golf is under snow. Confirm the live season on the course site.',
  spring:
    'Valley courses tend to wake up first. Heber and Wasatch alpine courses usually wait until after snowmelt. Confirm the live season on the course site.',
  summer:
    'Peak alpine and valley play. In thin mountain air the ball flies about 8 to 10 percent farther. Take an early morning tee and bring water.',
  autumn: 'Crisp canyon foliage rounds, with a shorter sunset window. Confirm the live season on the course site.',
};

export const GOLF_SPORT_LABEL: Record<GolfSportFilter, string> = {
  all: 'All',
  golf: 'Golf',
  disc_golf: 'Disc golf',
  indoor: 'Indoor',
};

export const GOLF_HOUSE_LABEL: Record<GolfHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River + Ranch Together',
};

export type GolfStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type GolfStaging = {
  title: string;
  lines: readonly string[];
};

export type UtahGolfSpot = {
  id: string;
  sport: GolfSport;
  band: string;
  name: string;
  area: string;
  exposure: GolfExposure;
  detail: string;
  corridors: Readonly<Record<GolfHouseScope, string>>;
  query: string;
  url: string;
};

export type GolfDraftInput = {
  house?: unknown;
  month?: unknown;
  season?: unknown;
  sport?: unknown;
  players?: unknown;
  spotIds?: unknown;
  note?: unknown;
};

export type GolfDraft = {
  house: GolfHouseScope;
  season: GolfSeason;
  sport: GolfSportFilter;
  players: number;
  spotIds: readonly string[];
  note: string;
};

export type FoursomePlan = {
  house: GolfHouseScope;
  players: number;
  maxPlayers: number;
  groups: readonly number[];
  splitLabel: string;
  cartPairs: number;
  hydrationBottles: number;
  cartLabel: string;
  bottleLabel: string;
  cartNote: string;
  altitudeNotes: readonly string[];
};

const DOLLAR = String.fromCharCode(36);

const STAGING: Record<GolfHouseScope, GolfStaging> = {
  river: {
    title: 'Provo Canyon River House',
    lines: [
      'Stage golf bags and push carts inside the heated game garage. Keep the Main Lodge and the Rec Wing clear.',
      'After the round, recover in the hot tub or the barrel sauna.',
    ],
  },
  ranch: {
    title: 'Utah Mountain Ranch',
    lines: [
      'Utah Valley courses are an easy downhill roll from the Lindon foothills.',
      'Stage clubs neatly near the garage and casita entry.',
      'Unwind after the round at the pergola hot tub or in the game room with the pool table and arcade.',
    ],
  },
  lindon: {
    title: 'Lindon House',
    lines: [
      'Stage golf bags inside the entry and porch.',
      'Rinse shoes outdoors in the fenced yard.',
      'Grill post-round burgers on the barbecue grill.',
    ],
  },
  together: {
    title: 'River + Ranch Together',
    lines: [
      'River and Ranch only, as one stay.',
      'Split valley-course cars from the Ranch.',
      'Send Heber and Midway alpine-course cars up Provo Canyon from the River House.',
    ],
  },
};

const HOUSE_INTRO: Record<GolfHouseScope, string> = {
  river:
    'Provo Canyon River House. Alpine rounds continue up the canyon toward Midway. Valley and canyon rounds drive down into Utah Valley.',
  ranch:
    'Utah Mountain Ranch in the Lindon foothills. Utah Valley courses are an easy downhill roll, and Heber Valley is a scenic climb.',
  lindon:
    'Lindon House. Take a short valley drive for public golf and disc golf, or climb toward Heber Valley for an alpine round.',
  together:
    'River and Ranch together. Send valley-course cars from the Ranch, and send Heber and Midway alpine cars up Provo Canyon from the River House.',
};

const TO_MIDWAY = ways(
  'Continue up Provo Canyon toward Midway and Heber Valley.',
  'From the Lindon foothills, cross Utah Valley and climb to Midway.',
  'Cross Utah Valley and climb to Midway and Heber Valley.',
  'Send this alpine round up Provo Canyon from the River House.',
);

const TO_CANYON = ways(
  'Down Provo Canyon, then south to Springville Canyon and Hobble Creek.',
  'A valley drive south to Springville Canyon and Hobble Creek.',
  'South through Utah Valley to Springville Canyon and Hobble Creek.',
  'Send this canyon round from the Ranch.',
);

const TO_VALLEY = ways(
  'Down Provo Canyon into Utah Valley.',
  'An easy downhill roll into Utah Valley.',
  'A short drive across Utah Valley.',
  'Send this valley round from the Ranch.',
);

const TO_INDOOR = ways(
  'Down Provo Canyon into Utah Valley when the mountain courses are snow-covered.',
  'Stay in Utah Valley for an indoor simulator lounge when the mountain courses are snow-covered.',
  'Stay in Utah Valley for an indoor simulator lounge when the mountain courses are snow-covered.',
  'Use this indoor backup when the mountain courses are snow-covered.',
);

const MOUNTAIN_BAND = 'Mountain Championship & Resort Golf';
const VALLEY_BAND = 'Utah Valley Public Golf';
const DISC_BAND = 'Canyon & Valley Disc Golf';
const INDOOR_BAND = 'Winter / Off-Season Indoor Swing';

export const UTAH_GOLF_SPOTS: readonly UtahGolfSpot[] = [
  spot({
    id: 'soldier-hollow',
    sport: 'golf',
    band: MOUNTAIN_BAND,
    name: 'Soldier Hollow Golf Course',
    area: 'Midway, Heber Valley',
    exposure: 'alpine',
    detail: 'Alpine state-park golf above Midway, looking over Heber Valley.',
    corridors: TO_MIDWAY,
    query: 'Soldier Hollow Golf Course Midway Utah',
  }),
  spot({
    id: 'wasatch-mountain',
    sport: 'golf',
    band: MOUNTAIN_BAND,
    name: 'Wasatch Mountain State Park Golf Course',
    area: 'Midway, Heber Valley',
    exposure: 'alpine',
    detail: 'State-park golf in Midway, with the Lake layout and the Mountain layout.',
    corridors: TO_MIDWAY,
    query: 'Wasatch Mountain State Park Golf Course Midway Utah',
  }),
  spot({
    id: 'hobble-creek',
    sport: 'golf',
    band: MOUNTAIN_BAND,
    name: 'Hobble Creek Golf Course',
    area: 'Springville Canyon',
    exposure: 'canyon',
    detail: 'A canyon golf course in Springville Canyon, east of Utah Valley.',
    corridors: TO_CANYON,
    query: 'Hobble Creek Golf Course Springville Utah',
  }),
  spot({
    id: 'timpanogos',
    sport: 'golf',
    band: VALLEY_BAND,
    name: 'Timpanogos Golf Club',
    area: 'Provo',
    exposure: 'valley',
    detail: 'A public golf club in Provo, with the mountains on the skyline.',
    corridors: TO_VALLEY,
    query: 'Timpanogos Golf Club Provo Utah',
  }),
  spot({
    id: 'fox-hollow',
    sport: 'golf',
    band: VALLEY_BAND,
    name: 'Fox Hollow Golf Club',
    area: 'American Fork',
    exposure: 'valley',
    detail: 'A public golf club in American Fork, on the Utah Valley bench.',
    corridors: TO_VALLEY,
    query: 'Fox Hollow Golf Club American Fork Utah',
  }),
  spot({
    id: 'gladstan',
    sport: 'golf',
    band: VALLEY_BAND,
    name: 'Gladstan Golf Course',
    area: 'Payson foothills',
    exposure: 'valley',
    detail: 'A public golf course in the Payson foothills, at the south end of Utah Valley.',
    corridors: TO_VALLEY,
    query: 'Gladstan Golf Course Payson Utah',
  }),
  spot({
    id: 'jolleys-ranch',
    sport: 'disc_golf',
    band: DISC_BAND,
    name: "Jolley's Ranch Disc Golf",
    area: 'Hobble Creek Canyon',
    exposure: 'canyon',
    detail: "Disc golf at Jolley's Ranch in Hobble Creek Canyon.",
    corridors: TO_CANYON,
    query: "Jolley's Ranch Disc Golf Hobble Creek Canyon Utah",
  }),
  spot({
    id: 'art-dye',
    sport: 'disc_golf',
    band: DISC_BAND,
    name: 'Art Dye Park Disc Golf',
    area: 'American Fork',
    exposure: 'valley',
    detail: 'Disc golf at Art Dye Park in American Fork.',
    corridors: TO_VALLEY,
    query: 'Art Dye Park Disc Golf American Fork Utah',
  }),
  spot({
    id: 'bicentennial',
    sport: 'disc_golf',
    band: DISC_BAND,
    name: 'Bicentennial Park Disc Golf',
    area: 'Provo',
    exposure: 'valley',
    detail: 'Disc golf at Bicentennial Park in Provo.',
    corridors: TO_VALLEY,
    query: 'Bicentennial Park Disc Golf Provo Utah',
  }),
  spot({
    id: 'utah-valley-simulators',
    sport: 'indoor',
    band: INDOOR_BAND,
    name: 'Utah Valley indoor golf simulator lounges',
    area: 'Utah Valley',
    exposure: 'indoor',
    detail:
      'Utah Valley indoor golf simulator lounges. A winter and inclement-weather backup when mountain courses are snow-covered. This is a corridor search, not one reserved bay.',
    corridors: TO_INDOOR,
    query: 'Utah Valley indoor golf simulator lounge',
  }),
];

export function isGolfHouse(value: unknown): value is GolfHouseScope {
  return typeof value === 'string' && (GOLF_HOUSES as readonly string[]).includes(value);
}

export function isGolfSeason(value: unknown): value is GolfSeason {
  return typeof value === 'string' && (GOLF_SEASONS as readonly string[]).includes(value);
}

export function isGolfSportFilter(value: unknown): value is GolfSportFilter {
  return typeof value === 'string' && (GOLF_SPORT_FILTERS as readonly string[]).includes(value);
}

/**
 * Calendar month 1–12.
 * Winter is November through March. Spring is April and May.
 * Summer is June through August. Autumn is September and October.
 * A missing or out-of-range month falls back to summer.
 */
export function monthToGolfSeason(month?: number): GolfSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return 'summer';
  if (month === 11 || month === 12 || month <= 3) return 'winter';
  if (month === 4 || month === 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  return 'autumn';
}

export function golfStorageKey(house: GolfHouseScope): string {
  return `${GOLF_STORAGE_PREFIX}:${house}`;
}

export function golfSleeps(house: GolfHouseScope): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

export function golfSleepsLine(house: GolfHouseScope): string {
  return `Up to ${golfSleeps(house)} players, the published overnight count for this stay.`;
}

export function golfHouseIntro(house: GolfHouseScope): string {
  return HOUSE_INTRO[house];
}

export function golfStaging(house: unknown): GolfStaging {
  const scope = isGolfHouse(house) ? house : 'together';
  return STAGING[scope];
}

export function golfMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query: query.trim() });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function golfSpotsFor(sport: unknown): UtahGolfSpot[] {
  if (sport === 'golf' || sport === 'disc_golf' || sport === 'indoor') {
    return UTAH_GOLF_SPOTS.filter((item) => item.sport === sport);
  }
  return [...UTAH_GOLF_SPOTS];
}

export function spotSeasonNote(item: UtahGolfSpot, season: GolfSeason): string {
  if (item.sport === 'indoor' || item.exposure === 'indoor') {
    return 'Winter and inclement-weather backup when mountain courses are snow-covered. A corridor search, not a reserved bay.';
  }
  if (season === 'winter' && item.exposure !== 'valley') {
    return 'Often snow-covered in the mountain months. Confirm the live season, and keep the indoor simulator search as the backup.';
  }
  if (season === 'winter') {
    return 'Valley rounds can outlast the alpine courses. Confirm the live season on the course site.';
  }
  if (season === 'spring' && item.exposure === 'valley') {
    return 'Valley play tends to return before the Heber and Wasatch alpine courses.';
  }
  if (season === 'spring') {
    return 'Alpine and canyon rounds usually wait until after snowmelt.';
  }
  if (season === 'summer' && item.sport === 'golf' && item.exposure !== 'valley') {
    return 'Peak alpine play. The ball flies about 8 to 10 percent farther in thin mountain air. Bring water for an early morning tee.';
  }
  if (season === 'summer') {
    return 'Peak season play. Start early and bring water.';
  }
  return 'Crisp canyon foliage and a shorter sunset window.';
}

export function clampGolfPlayers(house: GolfHouseScope, players: unknown): number {
  const max = golfSleeps(house);
  const fallback = Math.min(4, max);
  const parsed = readCount(players);
  if (parsed === null) return fallback;
  if (parsed < 1) return 1;
  if (parsed > max) return max;
  return parsed;
}

/** Balanced groups of 2–4. A solo group exists only when the whole party is one player. */
export function buildFoursomePlan(house: unknown, players: unknown): FoursomePlan {
  const scope = isGolfHouse(house) ? house : 'together';
  const count = clampGolfPlayers(scope, players);
  const groups = splitGroups(count);
  const cartPairs = groups.reduce((sum, size) => sum + Math.ceil(size / 2), 0);
  const hydrationBottles = count * 2;
  return {
    house: scope,
    players: count,
    maxPlayers: golfSleeps(scope),
    groups,
    splitLabel: groups.join(' + '),
    cartPairs,
    hydrationBottles,
    cartLabel: plural(cartPairs, 'cart pair', 'cart pairs'),
    bottleLabel: plural(hydrationBottles, 'hydration bottle', 'hydration bottles'),
    cartNote: GOLF_CART_NOTE,
    altitudeNotes: [...GOLF_ALTITUDE_NOTES],
  };
}

export function golfCopyViolations(text: string): string[] {
  const hits: string[] = [];
  if (pricePattern().test(text)) hits.push('price');
  if (phonePattern().test(text)) hits.push('phone');
  if (secretPattern().test(text)) hits.push('secret');
  if (bookingPattern().test(text)) hits.push('booking');
  if (ratingPattern().test(text)) hits.push('rating');
  if (hoursPattern().test(text)) hits.push('hours');
  if (datePattern().test(text)) hits.push('date');
  if (addressPattern().test(text)) hits.push('address');
  return hits;
}

export function golfAmenityLeaks(house: GolfHouseScope, text: string): string[] {
  const found = text.match(amenityLeakPattern(house));
  if (!found || found[0] === undefined) return [];
  return [`amenity:${found[0].toLowerCase()}`];
}

export function golfHousePublicCopy(house: GolfHouseScope): string {
  const staging = golfStaging(house);
  return [
    golfSharedCopy(),
    GOLF_HOUSE_LABEL[house],
    golfHouseIntro(house),
    golfSleepsLine(house),
    staging.title,
    ...staging.lines,
    ...UTAH_GOLF_SPOTS.map((item) => item.corridors[house]),
    formatGolfDaySheet({
      house,
      month: 1,
      players: 4,
      spotIds: UTAH_GOLF_SPOTS.map((item) => item.id),
      note: 'Canyon day',
    }),
  ].join('\n');
}

export function scrubGolfNote(value: unknown, house: unknown): string {
  if (typeof value !== 'string') return '';
  const scope = isGolfHouse(house) ? house : 'together';
  let replaced = value.replace(/\r\n?/g, '\n');
  replaced = replaced.replace(pricePattern(), ' ');
  replaced = replaced.replace(phonePattern(), ' ');
  replaced = replaced.replace(secretPattern(), ' ');
  replaced = replaced.replace(bookingPattern(), ' ');
  replaced = replaced.replace(ratingPattern(), ' ');
  replaced = replaced.replace(amenityScrubPattern(scope), ' ');
  const ended = /\s$/.test(value);
  const text = replaced.replace(/\s+/g, ' ').trim();
  if (!/[A-Za-z]/.test(text)) return '';
  if (golfCopyViolations(text).length > 0 || golfAmenityLeaks(scope, text).length > 0) return '';
  if (text.length > GOLF_NOTE_LIMIT) return text.slice(0, GOLF_NOTE_LIMIT).trim();
  if (ended && text.length < GOLF_NOTE_LIMIT) return `${text} `;
  return text;
}

export function createGolfDraft(input: GolfDraftInput = {}): GolfDraft {
  const house = isGolfHouse(input.house) ? input.house : 'together';
  const season = isGolfSeason(input.season) ? input.season : monthToGolfSeason(readMonth(input.month));
  const sport = isGolfSportFilter(input.sport) ? input.sport : 'all';
  return {
    house,
    season,
    sport,
    players: clampGolfPlayers(house, input.players),
    spotIds: normalizeSpotIds(input.spotIds),
    note: scrubGolfNote(input.note, house),
  };
}

export function toggleGolfSpot(ids: readonly string[], id: string): string[] {
  const has = ids.includes(id);
  const next = has ? ids.filter((item) => item !== id) : [...ids, id];
  return normalizeSpotIds(next);
}

export function savedGolfSpots(ids: readonly string[]): UtahGolfSpot[] {
  const wanted = new Set(ids);
  return UTAH_GOLF_SPOTS.filter((item) => wanted.has(item.id));
}

export function loadGolfDraft(storage: GolfStorage | null | undefined, house: unknown, month?: number): GolfDraft {
  const scope = isGolfHouse(house) ? house : 'together';
  const fallback = createGolfDraft({ house: scope, month, players: 4 });
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(golfStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > GOLF_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== GOLF_STORAGE_VERSION || record.house !== scope) return fallback;
    return createGolfDraft({
      house: scope,
      month,
      season: record.season,
      sport: record.sport,
      players: record.players,
      spotIds: record.spotIds,
      note: record.note,
    });
  } catch {
    return fallback;
  }
}

export function saveGolfDraft(storage: GolfStorage | null | undefined, draft: GolfDraft): void {
  if (!storage || !isGolfHouse(draft.house)) return;
  const clean = createGolfDraft(draft);
  const payload = JSON.stringify({
    v: GOLF_STORAGE_VERSION,
    house: clean.house,
    season: clean.season,
    sport: clean.sport,
    players: clean.players,
    spotIds: clean.spotIds,
    note: clean.note.trim(),
  });
  try {
    storage.setItem(golfStorageKey(clean.house), payload);
  } catch {
    // The on-screen sheet still works when storage is full or blocked.
  }
}

export function resetGolfDraft(storage: GolfStorage | null | undefined, house: unknown, month?: number): GolfDraft {
  const scope = isGolfHouse(house) ? house : 'together';
  const fresh = createGolfDraft({ house: scope, month, players: 4 });
  if (!storage) return fresh;
  try {
    storage.removeItem(golfStorageKey(scope));
  } catch {
    // A blocked delete still returns a clean draft.
  }
  return fresh;
}

export function formatGolfDaySheet(input: GolfDraftInput = {}): string {
  const draft = createGolfDraft(input);
  const plan = buildFoursomePlan(draft.house, draft.players);
  const staging = golfStaging(draft.house);
  const spots = savedGolfSpots(draft.spotIds);
  const lines = [
    GOLF_SHEET_HEADING,
    `House: ${GOLF_HOUSE_LABEL[draft.house]}`,
    `Season: ${GOLF_SEASON_LABEL[draft.season]}`,
    GOLF_SEASON_NOTE[draft.season],
    golfSleepsLine(draft.house),
    `Players: ${plan.players}`,
    `Foursome split: ${plan.splitLabel}`,
    plan.cartLabel,
    plan.bottleLabel,
    plan.cartNote,
    ...plan.altitudeNotes,
    '',
    'Saved courses',
    ...(spots.length === 0
      ? ['None saved yet.']
      : spots.flatMap((item) => [item.band, item.name, item.area, item.corridors[draft.house], item.url, ''])),
    'House staging',
    staging.title,
    ...staging.lines,
    '',
    GOLF_HONESTY_TITLE,
    GOLF_HONESTY,
    '',
    'Group note',
    draft.note.trim() || 'None',
  ];
  return lines.join('\n');
}

function ways(river: string, ranch: string, lindon: string, together: string): Record<GolfHouseScope, string> {
  return { river, ranch, lindon, together };
}

function spot(seed: Omit<UtahGolfSpot, 'url'>): UtahGolfSpot {
  return { ...seed, url: golfMapsSearchUrl(seed.query) };
}

function plural(count: number, singular: string, pluralLabel: string): string {
  return `${count} ${count === 1 ? singular : pluralLabel}`;
}

function splitGroups(players: number): number[] {
  const count = Math.max(1, Math.trunc(players));
  const groups = Math.ceil(count / 4);
  const base = Math.floor(count / groups);
  const extra = count % groups;
  return Array.from({ length: groups }, (_, index) => base + (index < extra ? 1 : 0));
}

function normalizeSpotIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const wanted = new Set(value.filter((id): id is string => typeof id === 'string'));
  return UTAH_GOLF_SPOTS.filter((item) => wanted.has(item.id)).map((item) => item.id);
}

function readMonth(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 12) return undefined;
  return value;
}

function readCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number.parseInt(value.trim(), 10);
  return null;
}

function golfSharedCopy(): string {
  return [
    GOLF_GUIDE_EYEBROW,
    GOLF_GUIDE_TITLE,
    GOLF_GUIDE_LEDE,
    GOLF_HONESTY_TITLE,
    GOLF_HONESTY,
    GOLF_COPY_LABEL,
    GOLF_RESET_LABEL,
    GOLF_MAP_LABEL,
    GOLF_NOTE_LABEL,
    GOLF_SHEET_LABEL,
    GOLF_NOTE_PLACEHOLDER,
    GOLF_SHEET_HEADING,
    GOLF_CART_NOTE,
    ...GOLF_ALTITUDE_NOTES,
    ...GOLF_SEASONS.map((season) => `${GOLF_SEASON_LABEL[season]}\n${GOLF_SEASON_NOTE[season]}`),
    ...GOLF_SPORT_FILTERS.map((sport) => GOLF_SPORT_LABEL[sport]),
    ...UTAH_GOLF_SPOTS.flatMap((item) => [
      item.band,
      item.name,
      item.area,
      item.detail,
      item.query,
      item.url,
      ...GOLF_SEASONS.map((season) => spotSeasonNote(item, season)),
    ]),
  ].join('\n');
}

function amenityLeakSource(house: GolfHouseScope): string {
  if (house === 'river') {
    return '\\bfenced\\s+yards?\\b|\\bpool\\s+tables?\\b|\\barcades?\\b|\\bcasitas?\\b|\\bpergolas?\\b|\\bbarbecues?\\b|\\bgrills?\\b|\\blindon\\s+house\\b';
  }
  if (house === 'ranch') {
    return '\\bbarrel\\s+saunas?\\b|\\bsaunas?\\b|\\bseptics?\\b|\\bev\\s+chargers?\\b|\\briverfront\\b|\\briver\\s+frontage\\b|\\bgame\\s+garages?\\b|\\bmain\\s+lodge\\b|\\brec\\s+wing\\b';
  }
  if (house === 'lindon') {
    return '\\bbarrel\\s+saunas?\\b|\\bhot\\s+tubs?\\b|\\bsaunas?\\b|\\bseptics?\\b|\\bev\\s+chargers?\\b|\\bgame\\s+rooms?\\b|\\bpool\\s+tables?\\b|\\barcades?\\b|\\bgame\\s+garages?\\b|\\bcasitas?\\b|\\bpergolas?\\b|\\briverfront\\b|\\briver\\s+frontage\\b|\\bmain\\s+lodge\\b|\\brec\\s+wing\\b';
  }
  return '\\blindon\\s+house\\b|\\bbarbecues?\\b|\\bgrills?\\b';
}

function amenityLeakPattern(house: GolfHouseScope): RegExp {
  return new RegExp(amenityLeakSource(house), 'i');
}

function amenityScrubPattern(house: GolfHouseScope): RegExp {
  return new RegExp(amenityLeakSource(house), 'gi');
}

function pricePattern(): RegExp {
  const dollar = `\\${DOLLAR}`;
  return new RegExp(
    `${dollar}\\s?\\d[\\d,]*(?:\\.\\d{2})?|\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*(?:dollars|usd)\\b|\\busd\\s*\\d[\\d,]*(?:\\.\\d{2})?\\b|\\bgreens?\\s+fees?\\b(?:\\s*(?:of|is|are|:)?\\s*(?:${dollar}\\s*)?\\d[\\d,]*)?`,
    'gi',
  );
}

function phonePattern(): RegExp {
  return /(?:\+?1[\s.-]?)?(?:\(\s*)?(?:801|435|385)(?:\s*\))?(?:[\s.-]*\d){7}\b|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/gi;
}

function secretPattern(): RegExp {
  return /\b(?:door|gate|entry|pin)\s+codes?\b(?:\s*(?:is|:|#)?\s*[A-Za-z0-9-]{2,16})?|\bwi-?fi\b(?:\s+passwords?)?(?:\s*(?:is|:)?\s*\S+)?|\bpasswords?\b(?:\s*(?:is|:)?\s*\S+)?/gi;
}

function bookingPattern(): RegExp {
  return /\b(?:book\s+now|instantly\s+book|instant\s+booking|pay\s+now|we\s+will\s+charge)\b/gi;
}

function ratingPattern(): RegExp {
  return /\b(?:rated\s+)?\d(?:\.\d)?\s*stars?(?:\s+ratings?)?\b|\brated\s+\d(?:\.\d)?\b|\b\d(?:\.\d)?\s*\/\s*5\b|\bstar\s+ratings?\b/gi;
}

function hoursPattern(): RegExp {
  return /\b\d{1,2}:\d{2}\b|\b(?:a\.?m\.?|p\.?m\.?)\b|\bopen\s+(?:daily|at|from|until)\b|\b(?:opens|closes)\s+at\b/i;
}

function datePattern(): RegExp {
  return /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b|\b20\d{2}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/i;
}

function addressPattern(): RegExp {
  return /\b\d{1,6}\s+(?:[A-Za-z]+\s+){1,3}(?:street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|circle|cir|court|ct)\b/i;
}

function assertGolfCopy(): void {
  const ids = new Set<string>();
  for (const item of UTAH_GOLF_SPOTS) {
    if (ids.has(item.id)) throw new Error(`Duplicate golf spot ${item.id}`);
    ids.add(item.id);
    if (/\d/.test(item.query)) throw new Error(`Map query for ${item.id} includes a digit`);
    const parsed = new URL(item.url);
    if (`${parsed.origin}${parsed.pathname}` !== 'https://www.google.com/maps/search/') {
      throw new Error(`Map link for ${item.id} is not a Google Maps search`);
    }
    if (parsed.searchParams.get('api') !== '1' || parsed.searchParams.get('query') !== item.query) {
      throw new Error(`Map link for ${item.id} does not match its query`);
    }
  }
  const shared = golfSharedCopy();
  const sharedHits = golfCopyViolations(shared);
  if (sharedHits.length > 0) throw new Error(`Shared golf copy failed: ${sharedHits.join(', ')}`);
  for (const house of GOLF_HOUSES) {
    const sharedLeaks = golfAmenityLeaks(house, shared);
    if (sharedLeaks.length > 0) throw new Error(`Shared golf copy failed for ${house}: ${sharedLeaks.join(', ')}`);
    const text = golfHousePublicCopy(house);
    const hits = [...golfCopyViolations(text), ...golfAmenityLeaks(house, text)];
    if (hits.length > 0) throw new Error(`Utah golf guide copy failed for ${house}: ${hits.join(', ')}`);
  }
}

assertGolfCopy();
