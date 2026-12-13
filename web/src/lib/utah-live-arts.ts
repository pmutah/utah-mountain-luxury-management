/**
 * Utah Mountain live music, theater, and summer amphitheater evenings.
 *
 * Sleep counts come only from `SLEEPS` and `SLEEPS_TOGETHER` in `house-stay`.
 * A canyon-pair stay is the River House plus the Ranch. Lindon is not included.
 *
 * Copy stays corridor-level: Google Maps search links, no telephone numbers,
 * no street addresses, no ticket prices, no show titles or curtain times, no
 * ratings, and no booking language. Pure functions never touch the DOM.
 * Saved plans use a Storage-shaped adapter under `uml-utah-live-arts-v1:<house>`.
 */

import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';

export const ARTS_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type ArtsHouseScope = (typeof ARTS_HOUSES)[number];

export const ARTS_SEASONS = ['summer', 'shoulder', 'winter'] as const;
export type ArtsSeason = (typeof ARTS_SEASONS)[number];

export const ARTS_SETTINGS = ['all', 'outdoor', 'indoor'] as const;
export type ArtsSetting = (typeof ARTS_SETTINGS)[number];

/** Used when a month is missing, fractional, or outside 1–12. Warm-month lawn nights are the useful default. */
export const ARTS_SEASON_FALLBACK: ArtsSeason = 'summer';

export const ARTS_STORAGE_PREFIX = 'uml-utah-live-arts-v1';
export const ARTS_STORAGE_VERSION = 1;
export const ARTS_STORAGE_LIMIT = 20000;
export const ARTS_NOTE_LIMIT = 800;
export const ARTS_DEFAULT_GUESTS = 4;
export const ARTS_GUESTS_PER_VEHICLE = 5;
export const ARTS_GUESTS_PER_BLANKET = 4;

export const ARTS_SHEET_TITLE = 'Utah Mountain Live Music, Theater & Summer Amphitheater Evenings';

export const ARTS_NOTICE_TITLE = 'Schedule, Tickets & Sunday Notice';

export const ARTS_SCHEDULE_NOTICE =
  'Utah Valley and canyon performance calendars change every season and most theaters have no Sunday performances. Check the venue\'s current calendar and seating rules via the map link before heading out.';

export const ARTS_HOUSE_LABEL: Record<ArtsHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River + Ranch Together',
};

export const ARTS_HOUSE_TITLE: Record<ArtsHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Utah Mountain Ranch',
};

export const ARTS_SETTING_LABEL: Record<ArtsSetting, string> = {
  all: 'All',
  outdoor: 'Outdoor Amphitheater',
  indoor: 'Indoor Stage & Music',
};

export type ArtsSeasonProfile = {
  label: string;
  span: string;
  summary: string;
};

export const ARTS_SEASON_PROFILE: Record<ArtsSeason, ArtsSeasonProfile> = {
  summer: {
    label: 'Summer',
    span: 'June through August',
    summary:
      'Summer highlights open-air canyon and lawn amphitheaters. Pack a cooling layer for the lawn and a warm dusk jacket, because mountain air cools sharply after sunset.',
  },
  shoulder: {
    label: 'Shoulder',
    span: 'April through May and September through October',
    summary:
      'Shoulder season mixes indoor theater with crisp late-season outdoor events. Evenings turn cold once the sun leaves the canyon and the valley.',
  },
  winter: {
    label: 'Winter',
    span: 'November through March',
    summary:
      'Winter evenings belong indoors: stages, concert halls, and acoustic rooms. Outdoor amphitheaters are closed for winter.',
  },
};

export type ArtsVenue = {
  id: string;
  name: string;
  area: string;
  corridor: string;
  setting: 'outdoor' | 'indoor';
  query: string;
  mapUrl: string;
};

export type ArtsReturn = {
  title: string;
  body: string;
  timing: string;
};

export type ArtsEveningKit = {
  house: ArtsHouseScope;
  houseLabel: string;
  houseTitle: string;
  guests: number;
  sleepCap: number;
  setting: ArtsSetting;
  settingLabel: string;
  lawnChairs: number;
  blankets: number;
  jackets: number;
  vehicles: number;
  packingCue: string;
  quietReturn: string;
};

export type ArtsStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type ArtsPlan = {
  v: typeof ARTS_STORAGE_VERSION;
  house: ArtsHouseScope;
  season: ArtsSeason;
  setting: ArtsSetting;
  guests: number;
  venueIds: string[];
  note: string;
};

export type ArtsPlanInput = {
  house?: unknown;
  month?: number;
  season?: unknown;
  setting?: unknown;
  guests?: unknown;
  venueIds?: unknown;
  note?: unknown;
};

export type LoadedArtsPlan = {
  saved: boolean;
  plan: ArtsPlan;
};

const OUTDOOR_PACKING =
  'Bring one low-back lawn chair per guest and share picnic blankets on the amphitheater lawn. Evening air cools quickly after sundown, so each guest needs a warm dusk jacket.';

const INDOOR_PACKING =
  'Indoor theaters and music rooms use the venue seats. Leave low-back lawn chairs and picnic blankets at the house. Each guest still needs a warm dusk jacket because evening air cools quickly after sundown.';

const ALL_PACKING = `${OUTDOOR_PACKING} On an indoor night, leave the lawn kit at the house and use the venue seats.`;

const ARTS_RETURNS: Record<ArtsHouseScope, ArtsReturn> = {
  river: {
    title: 'Evening return at the Provo Canyon River House',
    body: 'The Provo Canyon River House is a short hop down the canyon from Sundance. After you come back, observe canyon quiet hours outdoors after 10 PM. Unwind quietly inside the Main Lodge or the Rec Wing, or take a calm late soak in the hot tub before quiet cutoff.',
    timing: 'Outdoor canyon voices stop after 10 PM. A late hot tub soak ends before quiet cutoff.',
  },
  ranch: {
    title: 'Evening return at Utah Mountain Ranch',
    body: 'Utah Mountain Ranch is in the Lindon foothills, a quick drive up from Orem, the SCERA Shell, and Hale Center Theater. Keep foothill neighborhood outdoor spaces quiet late at night. Move post-show conversation inside the main house, the detached casita, or the game room with the pool table and arcade.',
    timing: 'Finish the outdoor conversation late at night, then stay inside the main house, the casita, or the game room.',
  },
  lindon: {
    title: 'Evening return at the Lindon House',
    body: 'The Lindon House is minutes from Orem\'s SCERA Shell and Hale Center Theater. Step straight in to the stone fireplace and the residential kitchen for late-night tea. Keep porch and fenced yard voices low after 10 PM.',
    timing: 'Porch and fenced yard voices stay low after 10 PM. Late-night tea waits inside by the stone fireplace.',
  },
  together: {
    title: 'Evening return for River and Ranch together',
    body: 'This compound is the Provo Canyon River House and Utah Mountain Ranch only. It excludes the Lindon House. Launch Sundance and Heber Valley evenings from the River House, and launch Orem and Provo theater nights from the Ranch. At the River House, unwind in the Main Lodge or the Rec Wing, or take a calm late soak in the hot tub before quiet cutoff. At the Ranch, keep foothill outdoor spaces quiet late at night and move the conversation into the main house, the detached casita, or the game room with the pool table and arcade.',
    timing: 'At the River House, outdoor canyon quiet hours begin after 10 PM. At the Ranch, foothill outdoor spaces stay quiet late at night.',
  },
};

/** Phrases that belong to another house. A guest note that names one is dropped. */
const AMENITY_PHRASES: Record<ArtsHouseScope, readonly string[]> = {
  river: [
    'fenced yard',
    'fenced lawn',
    'pool table',
    'arcade',
    'game room',
    'casita',
    'pergola',
    'stone fireplace',
    'residential kitchen',
  ],
  ranch: [
    'barrel sauna',
    'sauna',
    'septic',
    'ev charger',
    'ev chargers',
    'ev charging',
    'electric vehicle charger',
    'riverfront',
    'river frontage',
    'river front',
    'main lodge',
    'rec wing',
    'recreation wing',
    'stone fireplace',
    'residential kitchen',
  ],
  lindon: [
    'hot tub',
    'sauna',
    'barrel sauna',
    'septic',
    'ev charger',
    'ev chargers',
    'ev charging',
    'electric vehicle charger',
    'game room',
    'pool table',
    'arcade',
    'casita',
    'main lodge',
    'rec wing',
    'recreation wing',
    'riverfront',
    'river frontage',
    'river front',
    'pergola',
  ],
  together: ['lindon house', 'stone fireplace', 'residential kitchen', 'septic'],
};

export function normalizeArtsHouse(value: unknown): ArtsHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

function normalizeSetting(value: unknown): ArtsSetting {
  if (value === 'all' || value === 'outdoor' || value === 'indoor') return value;
  return 'all';
}

function isArtsSeason(value: unknown): value is ArtsSeason {
  return value === 'summer' || value === 'shoulder' || value === 'winter';
}

/**
 * Map a stay month onto the evening-arts calendar.
 * June–August summer, April–May and September–October shoulder, November–March winter.
 * An omitted month follows the current calendar month. Any other value uses the summer fallback.
 */
export function monthToArtsSeason(month?: number): ArtsSeason {
  const resolved = month === undefined ? new Date().getMonth() + 1 : month;
  if (typeof resolved !== 'number' || !Number.isInteger(resolved) || resolved < 1 || resolved > 12) {
    return ARTS_SEASON_FALLBACK;
  }
  if (resolved >= 6 && resolved <= 8) return 'summer';
  if ((resolved >= 4 && resolved <= 5) || (resolved >= 9 && resolved <= 10)) return 'shoulder';
  return 'winter';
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

function streetPattern(): RegExp {
  return /\b(?:street|avenue|road|drive|lane|circle|boulevard|court)\b/i;
}

function bookingPattern(): RegExp {
  const parts = [
    ['book', 'now'],
    ['instantly', 'book'],
    ['instant', 'book'],
    ['pay', 'now'],
    ['we', 'will', 'charge'],
    ["we'll", 'charge'],
  ].map((words) => words.join('\\s+'));
  return new RegExp(`\\b(?:${parts.join('|')})\\b`, 'i');
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b(?:\s*(?:is|was|:|#)?\s*[A-Za-z0-9-]{2,})?|\b(?:wi-?fi|wifi)\b(?:\s*(?:password|passcode|network|code))?(?:\s*(?:is|was|:|#)?\s*\S+)?|\b(?:passwords?|passcodes?|secrets?)\b(?:\s*(?:is|was|:|#)?\s*\S+)?/i;
}

/** Google Maps search only. Rejects phones, prices, street words, and digits so a link cannot smuggle an address. */
export function artsMapSearchUrl(query: string): string {
  const trimmed = query.trim().replace(/\s+/g, ' ');
  if (
    trimmed.length === 0 ||
    /\d/.test(trimmed) ||
    /https?:|@/i.test(trimmed) ||
    phonePattern().test(trimmed) ||
    pricePattern().test(trimmed) ||
    streetPattern().test(trimmed)
  ) {
    throw new Error('Arts map search is missing a clean place name');
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}

function venue(
  setting: 'outdoor' | 'indoor',
  id: string,
  name: string,
  area: string,
  corridor: string,
  query: string,
): ArtsVenue {
  return { id, name, area, corridor, setting, query, mapUrl: artsMapSearchUrl(query) };
}

export const UTAH_ARTS_VENUES: readonly ArtsVenue[] = [
  venue(
    'outdoor',
    'sundance-summer-theatre',
    'Sundance Summer Theatre & Mountain Music Corridor',
    'North Fork, Provo Canyon',
    'Open-air hillside amphitheater in the North Fork of Provo Canyon during the warm months. Summer musicals and mountain music sit under the sky, and the mountain air cools sharply after sunset.',
    'Sundance Summer Theatre Sundance Mountain Resort Utah',
  ),
  venue(
    'outdoor',
    'scera-shell',
    'SCERA Shell Outdoor Theatre',
    'Orem',
    'Beloved summer lawn-chair amphitheater in Orem, minutes downhill from Utah Mountain Ranch and the Lindon House. The evening is a lawn picnic under the shell.',
    'SCERA Shell Outdoor Theatre Orem Utah',
  ),
  venue(
    'indoor',
    'hale-center-orem',
    'Hale Center Theater Orem',
    'Orem',
    'Intimate indoor live stage productions through the year in Orem, a short drive from Utah Mountain Ranch and the Lindon House.',
    'Hale Center Theater Orem Utah',
  ),
  venue(
    'indoor',
    'covey-center',
    'Covey Center for the Arts',
    'Downtown Provo',
    'Concerts, symphony, dance, and touring shows indoors through the year in downtown Provo.',
    'Covey Center for the Arts Provo Utah',
  ),
  venue(
    'indoor',
    'velour',
    'Velour Live Music Gallery',
    'Downtown Provo',
    'Iconic local indie and acoustic live-music room in downtown Provo.',
    'Velour Live Music Gallery Provo Utah',
  ),
  venue(
    'indoor',
    'byu-performing-arts',
    'BYU Performing Arts & Concert Halls Corridor',
    'Provo',
    'Chamber, choral, jazz, and touring performances in Provo campus concert halls.',
    'BYU performing arts concert halls Provo Utah',
  ),
  venue(
    'outdoor',
    'heber-midway',
    'Heber Valley Concerts in the Park / Midway Music Corridor',
    'Wasatch Back',
    'Summer open-air valley evenings up Provo Canyon, across Heber Valley and Midway.',
    'Heber Valley concerts in the park Midway Utah',
  ),
];

export function venuesFor(setting: unknown): ArtsVenue[] {
  const mode = normalizeSetting(setting);
  if (mode === 'all') return [...UTAH_ARTS_VENUES];
  return UTAH_ARTS_VENUES.filter((item) => item.setting === mode);
}

export function venueById(id: string): ArtsVenue | undefined {
  return UTAH_ARTS_VENUES.find((item) => item.id === id);
}

export function venueSeasonNote(item: ArtsVenue, season: ArtsSeason): string {
  if (item.setting === 'outdoor' && season === 'winter') {
    return 'This open-air amphitheater is closed for winter. Indoor stages, concert halls, and acoustic rooms stay the evening plan until warm weather returns.';
  }
  if (item.setting === 'outdoor' && season === 'summer') {
    return 'Summer highlight: an open-air canyon or lawn amphitheater. Pack a cooling layer, then a warm dusk jacket. The air cools sharply after sunset.';
  }
  if (item.setting === 'outdoor' && season === 'shoulder') {
    return 'Crisp late-season outdoor evening. Confirm the calendar, and bring a warm layer for the lawn.';
  }
  if (season === 'winter') {
    return 'Winter highlight: an indoor stage, concert hall, or acoustic room while the outdoor amphitheaters are closed for winter.';
  }
  if (season === 'summer') {
    return 'Indoor stage and live music stay open all summer when the group wants seats off the lawn.';
  }
  return 'Shoulder season pairs this indoor room with crisp late-season outdoor events on another night.';
}

export function venueBadge(item: ArtsVenue, season: ArtsSeason): string {
  if (item.setting === 'outdoor' && season === 'winter') return 'Closed for winter';
  if (item.setting === 'outdoor' && season === 'summer') return 'Summer highlight';
  if (item.setting === 'outdoor') return 'Late-season outdoor';
  if (season === 'winter') return 'Winter highlight';
  return 'Indoor stage';
}

export function venueSettingLabel(setting: 'outdoor' | 'indoor'): string {
  return setting === 'outdoor' ? 'Outdoor amphitheater' : 'Indoor stage';
}

export function artsReturnFor(house: unknown): ArtsReturn {
  return ARTS_RETURNS[normalizeArtsHouse(house)];
}

export function artsReturnText(house: unknown): string {
  const cue = artsReturnFor(house);
  return [cue.title, cue.body, cue.timing].join('\n');
}

/** Published overnight cap. Together is River + Ranch only, so Lindon is not added. */
export function artsSleepCap(house: ArtsHouseScope): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

export function clampArtsGuests(house: ArtsHouseScope, guests: unknown): number {
  const cap = artsSleepCap(house);
  const count = asCount(guests);
  if (count === null) return Math.min(ARTS_DEFAULT_GUESTS, cap);
  const whole = Math.round(count);
  if (whole < 1) return 1;
  return Math.min(whole, cap);
}

function wantsLawn(setting: ArtsSetting): boolean {
  return setting !== 'indoor';
}

export function buildArtsEveningKit(house: unknown, guests: unknown, setting: unknown): ArtsEveningKit {
  const scope = normalizeArtsHouse(house);
  const mode = normalizeSetting(setting);
  const headcount = clampArtsGuests(scope, guests);
  const lawn = wantsLawn(mode);
  const cue = artsReturnFor(scope);
  return {
    house: scope,
    houseLabel: ARTS_HOUSE_LABEL[scope],
    houseTitle: ARTS_HOUSE_TITLE[scope],
    guests: headcount,
    sleepCap: artsSleepCap(scope),
    setting: mode,
    settingLabel: ARTS_SETTING_LABEL[mode],
    lawnChairs: lawn ? headcount : 0,
    blankets: lawn ? Math.max(1, Math.ceil(headcount / ARTS_GUESTS_PER_BLANKET)) : 0,
    jackets: headcount,
    vehicles: Math.max(1, Math.ceil(headcount / ARTS_GUESTS_PER_VEHICLE)),
    packingCue: mode === 'indoor' ? INDOOR_PACKING : mode === 'outdoor' ? OUTDOOR_PACKING : ALL_PACKING,
    quietReturn: cue.timing,
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^()|[\]\\{}]/g, (match) => `\\${match}`);
}

function amenityPattern(house: ArtsHouseScope): RegExp {
  const phrases = [...AMENITY_PHRASES[house]].sort((a, b) => b.length - a.length).map(escapeRegExp);
  return new RegExp(`\\b(?:${phrases.join('|')})\\b`, 'i');
}

function sentenceBlocked(sentence: string, house: ArtsHouseScope): boolean {
  return (
    amenityPattern(house).test(sentence) ||
    phonePattern().test(sentence) ||
    pricePattern().test(sentence) ||
    bookingPattern().test(sentence) ||
    secretPattern().test(sentence)
  );
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function tidy(text: string): string {
  return text.replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
}

/** Drop sentences that carry a phone, a price, a code, a password, a booking phrase, or a wrong-house amenity. */
export function scrubArtsNote(value: unknown, house?: unknown): string {
  const scope = normalizeArtsHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  return tidy(kept.join(' ')).slice(0, ARTS_NOTE_LIMIT);
}

function allowedIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return UTAH_ARTS_VENUES.map((item) => item.id).filter((id) => picked.has(id));
}

function resolveSeason(season: unknown, month: number | undefined): ArtsSeason {
  if (isArtsSeason(season)) return season;
  return monthToArtsSeason(month);
}

export function createArtsPlan(input: ArtsPlanInput = {}): ArtsPlan {
  const house = normalizeArtsHouse(input.house);
  return {
    v: ARTS_STORAGE_VERSION,
    house,
    season: resolveSeason(input.season, input.month),
    setting: normalizeSetting(input.setting),
    guests: clampArtsGuests(house, input.guests),
    venueIds: allowedIds(input.venueIds),
    note: scrubArtsNote(input.note, house),
  };
}

export function artsStorageKey(house: unknown): string {
  return `${ARTS_STORAGE_PREFIX}:${normalizeArtsHouse(house)}`;
}

export function loadArtsPlan(storage: ArtsStorage | null | undefined, house: unknown, month?: number): LoadedArtsPlan {
  const scope = normalizeArtsHouse(house);
  const fallback = (): LoadedArtsPlan => ({ saved: false, plan: createArtsPlan({ house: scope, month }) });
  if (!storage) return fallback();
  let raw: string | null;
  try {
    raw = storage.getItem(artsStorageKey(scope));
  } catch {
    return fallback();
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > ARTS_STORAGE_LIMIT) return fallback();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback();
    const record = parsed as Record<string, unknown>;
    if (record.v !== ARTS_STORAGE_VERSION || record.house !== scope) return fallback();
    return {
      saved: true,
      plan: createArtsPlan({
        house: scope,
        month,
        season: record.season,
        setting: record.setting,
        guests: record.guests,
        venueIds: record.venueIds,
        note: record.note,
      }),
    };
  } catch {
    return fallback();
  }
}

export function saveArtsPlan(storage: ArtsStorage | null | undefined, input: ArtsPlanInput): void {
  if (!storage) return;
  const plan = createArtsPlan(input);
  const payload = JSON.stringify(plan);
  if (payload.length > ARTS_STORAGE_LIMIT) return;
  try {
    storage.setItem(artsStorageKey(plan.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetArtsPlan(storage: ArtsStorage | null | undefined, house: unknown, month?: number): ArtsPlan {
  const scope = normalizeArtsHouse(house);
  if (storage) {
    try {
      storage.removeItem(artsStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createArtsPlan({ house: scope, month });
}

export function formatArtsEveningSheet(input: ArtsPlanInput = {}): string {
  const plan = createArtsPlan(input);
  const kit = buildArtsEveningKit(plan.house, plan.guests, plan.setting);
  const profile = ARTS_SEASON_PROFILE[plan.season];
  const home = artsReturnFor(plan.house);
  const lines: string[] = [
    ARTS_SHEET_TITLE,
    ARTS_NOTICE_TITLE,
    ARTS_SCHEDULE_NOTICE,
    '',
    kit.houseTitle,
    ...(kit.houseLabel === kit.houseTitle ? [] : [kit.houseLabel]),
    `Season: ${profile.label} (${profile.span})`,
    profile.summary,
    `Guests: ${kit.guests}`,
    `Published stay: ${kit.sleepCap}`,
    `Setting: ${kit.settingLabel}`,
    '',
    'Evening kit',
    `Low-back lawn chairs: ${kit.lawnChairs}`,
    `Picnic blankets: ${kit.blankets}`,
    `Warm dusk jackets: ${kit.jackets}`,
    `Carpool vehicles: ${kit.vehicles}`,
    kit.packingCue,
    kit.quietReturn,
    '',
    'Saved venues',
  ];
  if (plan.venueIds.length === 0) {
    lines.push('No venues saved yet.');
  } else {
    for (const id of plan.venueIds) {
      const item = venueById(id);
      if (!item) continue;
      lines.push(`${item.name} — ${item.area}`, item.corridor, venueSeasonNote(item, plan.season), `Map: ${item.mapUrl}`);
    }
  }
  lines.push('', 'Evening return', home.title, home.body, home.timing, '', 'Group note', plan.note || 'None yet.', '', ARTS_NOTICE_TITLE, ARTS_SCHEDULE_NOTICE);
  return lines.filter((line, index, all) => line !== '' || all[index - 1] !== '').join('\n').trim();
}

export function artsPublicCopy(): string {
  const houses = ARTS_HOUSES.flatMap((house) => {
    const outdoor = buildArtsEveningKit(house, ARTS_DEFAULT_GUESTS, 'outdoor');
    const indoor = buildArtsEveningKit(house, ARTS_DEFAULT_GUESTS, 'indoor');
    return [artsReturnText(house), outdoor.packingCue, indoor.packingCue, outdoor.quietReturn, indoor.quietReturn];
  });
  const seasons = ARTS_SEASONS.flatMap((season) => {
    const profile = ARTS_SEASON_PROFILE[season];
    return [profile.label, profile.span, profile.summary];
  });
  const venues = UTAH_ARTS_VENUES.flatMap((item) => [
    item.name,
    item.area,
    item.corridor,
    item.query,
    item.mapUrl,
    ...ARTS_SEASONS.map((season) => venueSeasonNote(item, season)),
    venueBadge(item, 'summer'),
    venueSettingLabel(item.setting),
  ]);
  return [
    ARTS_SHEET_TITLE,
    ARTS_NOTICE_TITLE,
    ARTS_SCHEDULE_NOTICE,
    ...Object.values(ARTS_HOUSE_LABEL),
    ...Object.values(ARTS_HOUSE_TITLE),
    ...Object.values(ARTS_SETTING_LABEL),
    ...seasons,
    ...venues,
    ...houses,
    OUTDOOR_PACKING,
    INDOOR_PACKING,
    ALL_PACKING,
  ].join('\n');
}
