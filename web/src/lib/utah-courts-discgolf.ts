/**
 * Utah Valley and Wasatch Back pickleball, tennis, and mountain disc golf.
 *
 * Overnight caps come from `SLEEPS` and `SLEEPS_TOGETHER`. Together is the
 * River House plus the Ranch House. The Lindon House is a separate stay.
 * Check-in and check-out are the published `houseStay` clocks. Quiet hours are
 * the published `quietHoursSentence`.
 *
 * Map links are Google search URLs. Copy does not invent a court fee, a light
 * curfew clock, a league start, a phone, a street address, or a star rating.
 * Saved plans use a Storage-shaped adapter under `uml-utah-courts-discgolf-v1:<house>`.
 */

import type { HouseId } from './market/types';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import { quietHoursSentence } from './house-rules';

export type CourtsHouseScope = HouseId | 'together';

export const COURT_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export const COURT_SEASONS = [
  'winter_indoor_pickleball_priority',
  'spring_valley_courts_and_foothills',
  'summer_early_morning_and_alpine_disc',
  'autumn_crisp_courts_and_canyon_disc',
] as const;
export type CourtSeason = (typeof COURT_SEASONS)[number];

export const COURT_SPORTS = ['pickleball_outdoor', 'pickleball_indoor', 'tennis_courts', 'disc_golf'] as const;
export type CourtSport = (typeof COURT_SPORTS)[number];

/** A missing or out-of-range month stays on the summer alpine window. The etiquette notice still names winter snowpack. */
export const COURT_SEASON_FALLBACK: CourtSeason = 'summer_early_morning_and_alpine_disc';

export const COURTS_STORAGE_PREFIX = 'uml-utah-courts-discgolf-v1';
export const COURTS_STORAGE_VERSION = 1;
export const COURTS_STORAGE_LIMIT = 12000;
export const COURTS_NOTE_LIMIT = 800;
export const COURTS_DEFAULT_PLAYERS = 4;
export const COURTS_DOUBLES_SIDE = 4;

export const COURTS_SHEET_TITLE = 'Pickleball, Courts & Disc Golf Sheet';

export const COURTS_ETIQUETTE_NOTICE =
  'Court Etiquette, Altitude Sun and Seasonal Play: public municipal pickleball and tennis courts follow local paddle-rack rotation etiquette and city light curfews; the dry mountain air in Utah and the high-elevation UV dehydrate players fast (carry extra water, sunglasses, and non-marking court shoes); mountain disc-golf courses close under winter snowpack — verify live course and indoor-club hours directly before driving.';

export const COURTS_HOUSE_LABEL: Record<CourtsHouseScope, string> = {
  river: 'River House, Provo Canyon',
  ranch: 'Ranch House, Lindon foothills',
  lindon: 'Lindon House, Lindon',
  together: 'River House and Ranch House',
};

export const COURT_SPORT_LABEL: Record<CourtSport, string> = {
  pickleball_outdoor: 'Outdoor pickleball',
  pickleball_indoor: 'Indoor pickleball',
  tennis_courts: 'Tennis courts',
  disc_golf: 'Disc golf',
};

export const COURT_SPORT_NOTE: Record<CourtSport, string> = {
  pickleball_outdoor:
    'Outdoor municipal pickleball. Follow paddle-rack rotation etiquette and city light curfews. Verify the courts before you drive.',
  pickleball_indoor:
    'Indoor pickleball for a cold snap, midday heat, or a rainy afternoon. Verify operator court booking and guest rules directly before you drive.',
  tennis_courts:
    'Outdoor tennis on public courts. Non-marking court shoes. Shared courts still follow local rotation etiquette and city light curfews. Verify the courts before you drive.',
  disc_golf:
    'Scenic disc golf. Mountain courses close under winter snowpack. Sturdy trail shoes and extra water. Verify the live course before you drive.',
};

export type CourtSeasonGuide = {
  id: CourtSeason;
  label: string;
  span: string;
  summary: string;
};

export const COURT_SEASON_GUIDE: Record<CourtSeason, CourtSeasonGuide> = {
  winter_indoor_pickleball_priority: {
    id: 'winter_indoor_pickleball_priority',
    label: 'Winter',
    span: 'November through March',
    summary:
      'Indoor pickleball in Orem is the winter priority. Sundance and Solitude alpine disc golf is closed under winter snowpack, and foothill and canyon disc golf is closed under that same snowpack until a live check says the course is clear. Outdoor municipal courts can still host a short rally when the pavement is dry. Verify live course and indoor-club hours directly before driving.',
  },
  spring_valley_courts_and_foothills: {
    id: 'spring_valley_courts_and_foothills',
    label: 'Spring',
    span: 'April and May',
    summary:
      'Valley courts and foothill parks are the easy outing as snow pulls back. Hobble Creek canyon disc still needs a seasonal snow check. High-country alpine disc golf stays closed outside the summer snowmelt window. Confirm resort open dates. Indoor pickleball in Orem covers a cold or rainy afternoon.',
  },
  summer_early_morning_and_alpine_disc: {
    id: 'summer_early_morning_and_alpine_disc',
    label: 'Summer',
    span: 'June through August',
    summary:
      'Start outdoor courts early, before midday heat and high-elevation UV build. Alpine disc golf is in its seasonal snowmelt window. Confirm resort open dates before you drive. A clear course is not guaranteed. Shaded canyon disc and valley courts are the other summer choices. Indoor pickleball in Orem covers a hot or rainy afternoon.',
  },
  autumn_crisp_courts_and_canyon_disc: {
    id: 'autumn_crisp_courts_and_canyon_disc',
    label: 'Autumn',
    span: 'September and October',
    summary:
      'Crisp valley courts and shaded canyon disc are the sweet window. Foothill rounds stay scenic while the bench is clear of snow. Treat Sundance and Solitude as closed until the resort confirms open dates. Indoor pickleball in Orem is the weather backup.',
  },
};

export type CourtVenue = {
  id: string;
  name: string;
  sports: readonly CourtSport[];
  weatherProof: boolean;
  summerOnly: boolean;
  snowpack: boolean;
  summary: string;
  note: string;
  query: string;
  mapUrl: string;
};

export type CourtLaunch = {
  title: string;
  intro: string;
  cues: readonly string[];
};

export type CourtsStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type CourtsDraft = {
  v: typeof COURTS_STORAGE_VERSION;
  house: CourtsHouseScope;
  season: CourtSeason;
  sport: CourtSport;
  weatherProof: boolean;
  players: number;
  venueIds: string[];
  note: string;
};

export type CourtsDraftInput = {
  house?: unknown;
  month?: unknown;
  season?: unknown;
  sport?: unknown;
  weatherProof?: unknown;
  players?: unknown;
  venueIds?: unknown;
  note?: unknown;
};

export type LoadedCourtsDraft = {
  saved: boolean;
  draft: CourtsDraft;
};

export type CourtKit = {
  house: CourtsHouseScope;
  houseLabel: string;
  players: number;
  sleepCap: number;
  sport: CourtSport;
  sportLabel: string;
  includesSwimwear: boolean;
  includesHotTub: boolean;
  includesSauna: boolean;
  items: readonly string[];
};

export type DoublesPlan = {
  players: number;
  sport: CourtSport;
  sideSize: typeof COURTS_DOUBLES_SIDE;
  groups: number;
  playing: number;
  waiting: number;
  summary: string;
};

export function courtsMapSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function venue(seed: Omit<CourtVenue, 'mapUrl'>): CourtVenue {
  return { ...seed, mapUrl: courtsMapSearchUrl(seed.query) };
}

export const COURT_VENUES: readonly CourtVenue[] = [
  venue({
    id: 'lindon-city-fryer',
    name: 'Lindon City Park & Fryer Park Pickleball / Tennis Courts (Lindon)',
    sports: ['pickleball_outdoor', 'tennis_courts'],
    weatherProof: false,
    summerOnly: false,
    snowpack: false,
    summary:
      'Close neighborhood pickleball and tennis courts in Lindon, a short hop from the Lindon foothills and from downtown Lindon.',
    note: 'Public municipal courts. Follow paddle-rack rotation etiquette and city light curfews. Verify the courts before you drive.',
    query: 'Lindon City Park Fryer Park pickleball tennis Lindon Utah',
  }),
  venue({
    id: 'club-pickleball-orem',
    name: 'Club Pickleball USA — Orem (Indoor Weather Backup)',
    sports: ['pickleball_indoor'],
    weatherProof: true,
    summerOnly: false,
    snowpack: false,
    summary:
      'Climate-controlled indoor courts in Orem for a winter cold snap, summer midday heat, or a rainy afternoon.',
    note: 'Verify operator court booking and guest rules directly before you drive.',
    query: 'Club Pickleball USA Orem Utah',
  }),
  venue({
    id: 'rock-canyon-bicentennial',
    name: 'Rock Canyon Park & Bicentennial Park (Provo)',
    sports: ['pickleball_outdoor', 'tennis_courts'],
    weatherProof: false,
    summerOnly: false,
    snowpack: false,
    summary: 'Classic valley and foothill park play in Provo, right near the mouth of Provo Canyon.',
    note: 'A public park setting for an outdoor rally. Verify which courts are open before you drive.',
    query: 'Rock Canyon Park Bicentennial Park Provo Utah',
  }),
  venue({
    id: 'slate-canyon-disc',
    name: 'Slate Canyon Park Disc Golf Course (Provo Foothills)',
    sports: ['disc_golf'],
    weatherProof: false,
    summerOnly: false,
    snowpack: true,
    summary: 'Scenic benchland disc-golf course overlooking Utah Valley.',
    note: 'Sturdy trail shoes and water recommended. Verify the live course before you drive.',
    query: 'Slate Canyon Park Disc Golf Course Provo Utah',
  }),
  venue({
    id: 'jolleys-ranch-disc',
    name: "Jolley's Ranch Disc Golf Course (Hobble Creek Canyon, Springville)",
    sports: ['disc_golf'],
    weatherProof: false,
    summerOnly: false,
    snowpack: true,
    summary: 'Shaded wooded mountain-canyon disc-golf course in Hobble Creek Canyon above Springville.',
    note: 'Seasonal canyon snow check in winter. Verify the live course before you drive.',
    query: 'Jolleys Ranch Disc Golf Course Hobble Creek Canyon Springville Utah',
  }),
  venue({
    id: 'sundance-solitude-alpine',
    name: 'Sundance / Solitude Mountain Alpine Disc Golf (Wasatch High Country — Summer Only)',
    sports: ['disc_golf'],
    weatherProof: false,
    summerOnly: true,
    snowpack: true,
    summary: 'Dramatic ski-slope mountain disc golf in the Wasatch high country.',
    note: 'Seasonal snowmelt operation only. Confirm resort open dates before you drive.',
    query: 'Sundance Solitude Mountain alpine disc golf Utah',
  }),
];

const SEASON_NOTES: Record<string, Record<CourtSeason, string>> = {
  'lindon-city-fryer': {
    winter_indoor_pickleball_priority:
      'Outdoor neighborhood courts. A cold snap is a better fit for indoor pickleball in Orem. City light curfews still apply. Verify the courts before you drive.',
    spring_valley_courts_and_foothills:
      'Valley courts as the snow pulls back. Paddle-rack rotation etiquette still applies. Verify the courts before you drive.',
    summer_early_morning_and_alpine_disc:
      'Play early. Midday heat and high-elevation UV are strong. Indoor pickleball in Orem is the midday backup.',
    autumn_crisp_courts_and_canyon_disc:
      'Crisp outdoor courts. Pack a layer, sunglasses, and extra water. Verify the courts before you drive.',
  },
  'club-pickleball-orem': {
    winter_indoor_pickleball_priority:
      'Indoor weather backup and the winter priority when a cold snap would make outdoor courts a poor plan. Verify operator court booking and guest rules directly.',
    spring_valley_courts_and_foothills:
      'Indoor backup for a cold or rainy afternoon while valley courts wake up. Verify operator court booking and guest rules directly.',
    summer_early_morning_and_alpine_disc:
      'Indoor backup for midday heat or a rainy afternoon. Verify operator court booking and guest rules directly.',
    autumn_crisp_courts_and_canyon_disc:
      'Indoor weather backup when a storm rolls through. Verify operator court booking and guest rules directly.',
  },
  'rock-canyon-bicentennial': {
    winter_indoor_pickleball_priority:
      'Valley and foothill park play near the mouth of Provo Canyon. Cold snaps and snow favor indoor pickleball in Orem. Verify the courts before you drive.',
    spring_valley_courts_and_foothills:
      'Foothill park play as snow pulls off the canyon mouth. Verify the courts before you drive.',
    summer_early_morning_and_alpine_disc:
      'Early morning rally near the mouth of Provo Canyon. Midday heat favors a shorter visit or the indoor Orem backup.',
    autumn_crisp_courts_and_canyon_disc:
      'Crisp park play near the canyon mouth. Verify the courts before you drive.',
  },
  'slate-canyon-disc': {
    winter_indoor_pickleball_priority:
      'Closed under winter snowpack. This foothill bench course stays off the plan until a live check says it is clear. Verify the live course before you drive.',
    spring_valley_courts_and_foothills:
      'Foothill benchland as valley snow melts. Sturdy trail shoes and water. Verify the live course before you drive.',
    summer_early_morning_and_alpine_disc:
      'Scenic benchland round overlooking Utah Valley. Start early and carry water. Sturdy trail shoes help.',
    autumn_crisp_courts_and_canyon_disc:
      'Crisp foothill round. Early snow can return. Verify the live course before you drive.',
  },
  'jolleys-ranch-disc': {
    winter_indoor_pickleball_priority:
      'Closed under winter snowpack. Seasonal canyon snow check. Do not plan this Hobble Creek round until a live check says the course is clear.',
    spring_valley_courts_and_foothills:
      'Shaded canyon snow can linger into spring. Verify the live course before you drive.',
    summer_early_morning_and_alpine_disc:
      'Shaded wooded canyon round. Still carry water. Verify the live course before you drive.',
    autumn_crisp_courts_and_canyon_disc:
      'Crisp canyon round. Check for seasonal snow after a storm. Verify the live course before you drive.',
  },
  'sundance-solitude-alpine': {
    winter_indoor_pickleball_priority:
      'Closed under winter snowpack. This high-country course is summer only. Confirm resort open dates. Do not plan this round in winter.',
    spring_valley_courts_and_foothills:
      'Closed outside the summer snowmelt window. Confirm resort open dates. Treat this high-country course as closed until the resort confirms it.',
    summer_early_morning_and_alpine_disc:
      'Seasonal snowmelt window. Dramatic ski-slope disc golf. Confirm resort open dates before you drive. A clear course is not guaranteed.',
    autumn_crisp_courts_and_canyon_disc:
      'Treat Sundance and Solitude as closed until the resort confirms open dates. High-country snow can return after summer.',
  },
};

export const COURT_LAUNCH: Record<CourtsHouseScope, CourtLaunch> = {
  river: {
    title: 'River House staging and post-match recovery',
    intro: 'You are at the River House in Provo Canyon, with a canyon disc round or a valley rally a short drive down the grade.',
    cues: [
      'Grab paddle bags and disc-golf packs smoothly out of the heated game garage.',
      'Ease tired shoulders after a canyon round in the hot tub or the barrel sauna.',
      'Respect published canyon quiet hours.',
    ],
  },
  ranch: {
    title: 'Ranch House staging and post-match recovery',
    intro:
      'You are at the Ranch House in the Lindon foothills, just minutes from the public pickleball and tennis courts in Lindon.',
    cues: [
      'Keep the friendly tournament energy going in the game room with the pool table and arcade, or in the fenced yard.',
      'Soak in the pergola hot tub.',
      'Gather by the brick fireplace or in the detached casita.',
    ],
  },
  lindon: {
    title: 'Lindon House staging and post-match recovery',
    intro: 'You are at the Lindon House in Lindon, right down the road from Lindon City Park and Fryer Park courts.',
    cues: [
      'Fuel up at the kitchen and coffee station.',
      'Cool down on the covered porch overlooking the fenced yard.',
      'Relax by the stone fireplace.',
    ],
  },
  together: {
    title: 'River House and Ranch House staging and post-match recovery',
    intro: 'You are using the River House and the Ranch House together. This stay leaves the Lindon House out.',
    cues: [
      'From the River House, grab paddle bags and disc-golf packs smoothly out of the heated game garage, then ease tired shoulders in the hot tub or the barrel sauna.',
      'From the Ranch House, keep the friendly tournament energy going in the game room with the pool table and arcade or in the fenced yard, soak in the pergola hot tub, and gather by the brick fireplace or in the detached casita.',
    ],
  },
};

type AmenityBan = { id: string; pattern: RegExp };

const AMENITY_BANS: Record<CourtsHouseScope, readonly AmenityBan[]> = {
  river: [
    { id: 'fenced-yard', pattern: /\bfenced\s+(?:yard|lawn)\b/i },
    { id: 'pool-table', pattern: /\bpool\s+tables?\b/i },
    { id: 'arcade', pattern: /\barcades?\b/i },
    { id: 'game-room', pattern: /\bgame\s+rooms?\b/i },
    { id: 'casita', pattern: /\bcasitas?\b/i },
    { id: 'pergola', pattern: /\bpergolas?\b/i },
    { id: 'covered-porch', pattern: /\bcovered\s+porch\b/i },
    { id: 'stone-fireplace', pattern: /\bstone\s+fireplace\b/i },
    { id: 'brick-fireplace', pattern: /\bbrick\s+fireplace\b/i },
    { id: 'coffee-station', pattern: /\bcoffee\s+station\b/i },
    { id: 'lindon-house', pattern: /\blindon\s+house\b/i },
  ],
  ranch: [
    { id: 'sauna', pattern: /\bsaunas?\b/i },
    { id: 'riverbank', pattern: /\briver\s*banks?\b|\briverfront\b|\briver\s+frontage\b/i },
    { id: 'game-garage', pattern: /\bheated\s+game\s+garage\b/i },
    { id: 'covered-porch', pattern: /\bcovered\s+porch\b/i },
    { id: 'stone-fireplace', pattern: /\bstone\s+fireplace\b/i },
    { id: 'coffee-station', pattern: /\bcoffee\s+station\b/i },
    { id: 'lindon-house', pattern: /\blindon\s+house\b/i },
  ],
  lindon: [
    { id: 'hot-tub', pattern: /\bhot\s*tubs?\b/i },
    { id: 'sauna', pattern: /\bsaunas?\b/i },
    { id: 'swimwear', pattern: /\bswimwear\b|\bswimsuits?\b|\bbathing\s+suits?\b/i },
    { id: 'game-room', pattern: /\bgame\s+rooms?\b/i },
    { id: 'pool-table', pattern: /\bpool\s+tables?\b/i },
    { id: 'arcade', pattern: /\barcades?\b/i },
    { id: 'riverbank', pattern: /\briver\s*banks?\b|\briverfront\b|\briver\s+frontage\b/i },
    { id: 'game-garage', pattern: /\bheated\s+game\s+garage\b/i },
    { id: 'pergola', pattern: /\bpergolas?\b/i },
    { id: 'casita', pattern: /\bcasitas?\b/i },
    { id: 'brick-fireplace', pattern: /\bbrick\s+fireplace\b/i },
  ],
  together: [
    { id: 'covered-porch', pattern: /\bcovered\s+porch\b/i },
    { id: 'stone-fireplace', pattern: /\bstone\s+fireplace\b/i },
    { id: 'coffee-station', pattern: /\bcoffee\s+station\b/i },
    { id: 'lindon-house', pattern: /\blindon\s+house\b/i },
  ],
};

const TOGETHER_EXCLUSION = /leaves the Lindon House out/i;

function isListed<T extends string>(value: unknown, list: readonly T[]): value is T {
  return typeof value === 'string' && list.some((item) => item === value);
}

export function normalizeCourtsHouse(value: unknown): CourtsHouseScope {
  if (isListed(value, COURT_HOUSES)) return value;
  return 'together';
}

export function normalizeCourtSeason(value: unknown): CourtSeason | null {
  if (isListed(value, COURT_SEASONS)) return value;
  return null;
}

export function normalizeCourtSport(value: unknown): CourtSport | null {
  if (isListed(value, COURT_SPORTS)) return value;
  return null;
}

export function defaultSportForSeason(season: CourtSeason): CourtSport {
  if (season === 'winter_indoor_pickleball_priority') return 'pickleball_indoor';
  if (season === 'summer_early_morning_and_alpine_disc') return 'disc_golf';
  return 'pickleball_outdoor';
}

/** November–March winter, April–May spring, June–August summer, September–October autumn. */
export function monthToCourtSeason(month?: number | null): CourtSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return COURT_SEASON_FALLBACK;
  if (month === 11 || month === 12 || month <= 3) return 'winter_indoor_pickleball_priority';
  if (month === 4 || month === 5) return 'spring_valley_courts_and_foothills';
  if (month >= 6 && month <= 8) return 'summer_early_morning_and_alpine_disc';
  return 'autumn_crisp_courts_and_canyon_disc';
}

export function courtsSleepCap(house: unknown): number {
  const scope = normalizeCourtsHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampPlayers(house: unknown, players: unknown): number {
  const cap = courtsSleepCap(house);
  if (typeof players !== 'number' || !Number.isFinite(players)) return 1;
  const whole = Math.trunc(players);
  if (whole < 1) return 1;
  if (whole > cap) return cap;
  return whole;
}

function resolvePlayers(house: CourtsHouseScope, players: unknown): number {
  if (players === undefined || players === null) return clampPlayers(house, COURTS_DEFAULT_PLAYERS);
  return clampPlayers(house, players);
}

function readMonth(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}

function clocksFor(id: HouseId): string {
  const stay = houseStay(id);
  return `Check-in ${stay.checkIn}. Check-out ${stay.checkOut}. ${quietHoursSentence(id)}`;
}

function withQuietCue(scope: CourtsHouseScope, clocks: string): string {
  if (scope === 'river') {
    return `${clocks} Respect published canyon quiet hours. On a departure morning, finish before the published check-out.`;
  }
  if (scope === 'together') {
    return `${clocks} Respect published canyon quiet hours at the River House. Slip out quietly during published quiet hours. On a departure morning, finish before the published check-out.`;
  }
  return `${clocks} Slip out quietly during published quiet hours. On a departure morning, finish before the published check-out.`;
}

export function courtsStayLine(house: unknown): string {
  const scope = normalizeCourtsHouse(house);
  if (scope === 'together') {
    const river = clocksFor('river');
    const ranch = clocksFor('ranch');
    const shared = river === ranch ? river : `River House: ${river} Ranch House: ${ranch}`;
    return `${withQuietCue(scope, shared)} The River House and the Ranch House share these published clocks.`;
  }
  return withQuietCue(scope, clocksFor(scope));
}

export function courtsLaunchText(house: unknown): string {
  const scope = normalizeCourtsHouse(house);
  const block = COURT_LAUNCH[scope];
  return [block.title, block.intro, courtsStayLine(scope), ...block.cues].join('\n');
}

export function courtsStorageKey(house: unknown): string {
  return `${COURTS_STORAGE_PREFIX}:${normalizeCourtsHouse(house)}`;
}

function allowedVenueIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return COURT_VENUES.map((item) => item.id).filter((id) => picked.has(id));
}

export function venuesForSport(sport: unknown, weatherProof?: unknown): CourtVenue[] {
  const filter = normalizeCourtSport(sport) ?? 'pickleball_outdoor';
  const indoorOnly = weatherProof === true;
  return COURT_VENUES.filter((item) => {
    if (!item.sports.includes(filter)) return false;
    if (indoorOnly && !item.weatherProof) return false;
    return true;
  });
}

export function courtClosed(item: CourtVenue, season: CourtSeason): boolean {
  if (item.summerOnly) return season !== 'summer_early_morning_and_alpine_disc';
  if (item.snowpack) return season === 'winter_indoor_pickleball_priority';
  return false;
}

export function venueSeasonNote(item: CourtVenue, season: CourtSeason): string {
  return SEASON_NOTES[item.id]?.[season] ?? 'Verify the live course or indoor-club rules directly before you drive.';
}

function countLabel(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function sportGear(sport: CourtSport, count: number): readonly string[] {
  if (sport === 'disc_golf') {
    return [
      countLabel(count, 'disc-golf disc', 'disc-golf discs'),
      'Sturdy trail shoes and extra water for a benchland or canyon round.',
    ];
  }
  if (sport === 'tennis_courts') {
    return [countLabel(count, 'tennis racket', 'tennis rackets'), 'Non-marking court shoes.'];
  }
  return [countLabel(count, 'pickleball paddle', 'pickleball paddles'), 'Non-marking court shoes.'];
}

function recoveryItems(house: CourtsHouseScope, count: number): readonly string[] {
  const towels = countLabel(count, 'towel', 'towels');
  if (house === 'river') {
    return [
      'Grab paddle bags and disc-golf packs smoothly out of the heated game garage.',
      `${towels} for the hot tub and the barrel sauna.`,
      'Swimwear for the hot tub and the barrel sauna.',
    ];
  }
  if (house === 'ranch') {
    return [
      'Keep the friendly tournament energy going in the game room with the pool table and arcade, or in the fenced yard.',
      `${towels} for the pergola hot tub.`,
      'Gather by the brick fireplace or in the detached casita.',
      'Swimwear for the pergola hot tub.',
    ];
  }
  if (house === 'lindon') {
    return [
      'Fuel up at the kitchen and coffee station.',
      'Cool down on the covered porch overlooking the fenced yard.',
      'Relax by the stone fireplace.',
    ];
  }
  return [
    'Grab paddle bags and disc-golf packs smoothly out of the heated game garage.',
    `${towels} for the River House hot tub and barrel sauna.`,
    'Swimwear for the River House hot tub and barrel sauna.',
    'Keep the friendly tournament energy going in the Ranch House game room with the pool table and arcade, or in the fenced yard.',
    `${towels} for the pergola hot tub.`,
    'Gather by the brick fireplace or in the detached casita.',
    'This stay leaves the Lindon House out.',
  ];
}

export function buildCourtKit(house: unknown, players: unknown, sport?: unknown, season?: unknown): CourtKit {
  const scope = normalizeCourtsHouse(house);
  const count = resolvePlayers(scope, players);
  const seasonId = normalizeCourtSeason(season) ?? COURT_SEASON_FALLBACK;
  const sportId = normalizeCourtSport(sport) ?? defaultSportForSeason(seasonId);
  const items = [
    countLabel(count, 'water bottle', 'water bottles') + ' for dry mountain air and high-elevation UV',
    countLabel(count, 'pair of sunglasses', 'pairs of sunglasses'),
    ...sportGear(sportId, count),
    ...recoveryItems(scope, count),
  ];
  return {
    house: scope,
    houseLabel: COURTS_HOUSE_LABEL[scope],
    players: count,
    sleepCap: courtsSleepCap(scope),
    sport: sportId,
    sportLabel: COURT_SPORT_LABEL[sportId],
    includesSwimwear: scope !== 'lindon',
    includesHotTub: scope !== 'lindon',
    includesSauna: scope === 'river' || scope === 'together',
    items,
  };
}

export function doublesPlan(house: unknown, players: unknown, sport: unknown): DoublesPlan {
  const scope = normalizeCourtsHouse(house);
  const count = resolvePlayers(scope, players);
  const sportId = normalizeCourtSport(sport) ?? 'pickleball_outdoor';
  const groups = Math.ceil(count / COURTS_DOUBLES_SIDE);
  const playing = Math.min(COURTS_DOUBLES_SIDE, count);
  const waiting = Math.max(0, count - COURTS_DOUBLES_SIDE);
  const summary =
    sportId === 'disc_golf'
      ? `${count} players. Split into ${groups} disc-golf ${groups === 1 ? 'card' : 'cards'} of up to ${COURTS_DOUBLES_SIDE}. One card means ${playing} throwing and ${waiting} waiting for the next card.`
      : `${count} players. Doubles is ${COURTS_DOUBLES_SIDE} to a court. ${groups} ${groups === 1 ? 'court lets' : 'courts let'} the group play at once. One court means ${playing} on and ${waiting} waiting the next game.`;
  return {
    players: count,
    sport: sportId,
    sideSize: COURTS_DOUBLES_SIDE,
    groups,
    playing,
    waiting,
    summary,
  };
}

function phonePattern(): RegExp {
  return /(?:\+?1[\s.-]?)?(?:\(\s*)?(?:801|435|385)(?:\s*\))?[\s.-]*\d{3}[\s.-]*\d{4}\b|\b\d{3}[\s.-]\d{3}[\s.-]\d{4}\b|\b\d{10}\b|\b801[-.\s]/;
}

function emailPattern(): RegExp {
  return /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
}

function pricePattern(): RegExp {
  return /\$\s*\d|\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b|\busd\s*\d|\bday[-\s]*pass(?:es)?\b|\bbucks\b/i;
}

function feePattern(): RegExp {
  return /\bfees?\b/i;
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b|\b(?:wi-?fi|wifi)\b|\bpasswords?\b/i;
}

function bookingPattern(): RegExp {
  return /\b(?:book\s+now|instantly\s+book(?:ed)?|instant(?:ly)?\s+book|pay\s+now|we\s+will\s+charge|we'll\s+charge|we’ll\s+charge)\b/i;
}

function ratingPattern(): RegExp {
  return /\b\d(?:\.\d)?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d|\b[0-5](?:\.\d)?\s*\/\s*5\b/i;
}

function addressPattern(): RegExp {
  return /\b\d{1,5}\s+(?:[A-Za-z0-9.'-]+\s+){1,4}(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Circle|Cir|Court|Ct|Way|Boulevard|Blvd)\b/;
}

function datePattern(): RegExp {
  return /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b|\b20\d{2}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
}

function hoursPattern(): RegExp {
  return /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b|\b(?:a\.m\.|p\.m\.)\b|\bopen\s+(?:daily|at|from|until)\b|\b(?:opens|closes)\s+at\b|\bhours\s+of\s+operation\b/i;
}

function publishedClockPhrases(): readonly string[] {
  const found = new Set<string>();
  for (const id of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(id);
    found.add(stay.checkIn);
    found.add(stay.checkOut);
    const quiet = quietHoursSentence(id);
    if (quiet) found.add(quiet);
  }
  return [...found].filter((phrase) => phrase.length >= 3).sort((a, b) => b.length - a.length);
}

function withoutPublishedClocks(text: string): string {
  let next = text;
  for (const phrase of publishedClockPhrases()) next = next.split(phrase).join(' ');
  return next;
}

export function courtsCopyIssues(text: string): string[] {
  const hits: string[] = [];
  if (phonePattern().test(text)) hits.push('phone');
  if (emailPattern().test(text)) hits.push('email');
  if (pricePattern().test(text)) hits.push('price');
  if (feePattern().test(text)) hits.push('fee');
  if (secretPattern().test(text)) hits.push('secret');
  if (bookingPattern().test(text)) hits.push('booking');
  if (ratingPattern().test(text)) hits.push('rating');
  if (addressPattern().test(text)) hits.push('address');
  if (datePattern().test(text)) hits.push('date');
  if (hoursPattern().test(withoutPublishedClocks(text))) hits.push('hours');
  return hits;
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function courtsAmenityLeaks(house: unknown, text: string): string[] {
  const scope = normalizeCourtsHouse(house);
  const leaks: string[] = [];
  for (const sentence of splitSentences(text)) {
    if (scope === 'together' && TOGETHER_EXCLUSION.test(sentence)) continue;
    for (const ban of AMENITY_BANS[scope]) {
      if (ban.pattern.test(sentence) && !leaks.includes(ban.id)) leaks.push(ban.id);
    }
  }
  return leaks;
}

function tidy(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.!?])/g, '$1')
    .trim();
}

/** Drop sentences that carry a secret, a phone, an email, a price, a booking push, or a wrong-house amenity. */
export function scrubCourtNote(value: unknown, house?: unknown): string {
  const scope = normalizeCourtsHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => {
    if (courtsCopyIssues(sentence).length > 0) return false;
    if (courtsAmenityLeaks(scope, sentence).length > 0) return false;
    return true;
  });
  return tidy(kept.join(' ')).slice(0, COURTS_NOTE_LIMIT);
}

export function createCourtsDraft(input: CourtsDraftInput = {}): CourtsDraft {
  const house = normalizeCourtsHouse(input.house);
  const season = normalizeCourtSeason(input.season) ?? monthToCourtSeason(readMonth(input.month));
  const sport = normalizeCourtSport(input.sport) ?? defaultSportForSeason(season);
  return {
    v: COURTS_STORAGE_VERSION,
    house,
    season,
    sport,
    weatherProof: input.weatherProof === true,
    players: resolvePlayers(house, input.players),
    venueIds: allowedVenueIds(input.venueIds),
    note: scrubCourtNote(input.note, house),
  };
}

export function toggleCourtVenue(draft: CourtsDraft, id: string): CourtsDraft {
  const allowed = COURT_VENUES.map((item) => item.id);
  if (!allowed.includes(id)) return draft;
  const selected = new Set(draft.venueIds);
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  return { ...draft, venueIds: allowed.filter((item) => selected.has(item)) };
}

function emptyDraft(house: CourtsHouseScope, month?: number | null): LoadedCourtsDraft {
  return { saved: false, draft: createCourtsDraft({ house, month }) };
}

export function loadCourtsPlan(
  storage: CourtsStorage | null | undefined,
  house: unknown,
  month?: number | null,
): LoadedCourtsDraft {
  const scope = normalizeCourtsHouse(house);
  const fallback = emptyDraft(scope, month);
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(courtsStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > COURTS_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== COURTS_STORAGE_VERSION || record.house !== scope) return fallback;
    return {
      saved: true,
      draft: createCourtsDraft({
        house: scope,
        month,
        season: record.season,
        sport: record.sport,
        weatherProof: record.weatherProof,
        players: record.players,
        venueIds: record.venueIds,
        note: record.note,
      }),
    };
  } catch {
    return fallback;
  }
}

export function saveCourtsPlan(storage: CourtsStorage | null | undefined, draft: CourtsDraft): void {
  if (!storage) return;
  const clean = createCourtsDraft(draft);
  const payload = JSON.stringify(clean);
  if (payload.length > COURTS_STORAGE_LIMIT) return;
  try {
    storage.setItem(courtsStorageKey(clean.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetCourtsPlan(
  storage: CourtsStorage | null | undefined,
  house: unknown,
  month?: number | null,
): CourtsDraft {
  const scope = normalizeCourtsHouse(house);
  if (storage) {
    try {
      storage.removeItem(courtsStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createCourtsDraft({ house: scope, month });
}

export function formatCourtsSheet(input: CourtsDraftInput = {}): string {
  const draft = createCourtsDraft(input);
  const kit = buildCourtKit(draft.house, draft.players, draft.sport, draft.season);
  const rotation = doublesPlan(draft.house, draft.players, draft.sport);
  const season = COURT_SEASON_GUIDE[draft.season];
  const lines: string[] = [
    COURTS_SHEET_TITLE,
    COURTS_HOUSE_LABEL[draft.house],
    '',
    COURTS_ETIQUETTE_NOTICE,
    '',
    `Season: ${season.label} (${season.span})`,
    season.summary,
    `Sport: ${COURT_SPORT_LABEL[draft.sport]}`,
    COURT_SPORT_NOTE[draft.sport],
    `Weather-proof only: ${draft.weatherProof ? 'yes' : 'no'}`,
    `Players: ${draft.players}`,
    `Published overnight count: ${kit.sleepCap}`,
    '',
    'Doubles rotation',
    rotation.summary,
    '',
    'Gear',
    ...kit.items,
    '',
    'Courts and courses',
  ];
  if (draft.venueIds.length === 0) {
    lines.push('No courts or courses saved yet.');
  } else {
    for (const id of draft.venueIds) {
      const item = COURT_VENUES.find((venueItem) => venueItem.id === id);
      if (!item) continue;
      lines.push(
        item.name,
        item.summary,
        item.note,
        venueSeasonNote(item, draft.season),
        courtClosed(item, draft.season) ? 'Closed for this season until a live check says otherwise.' : 'In season for a live check. Still verify before you drive.',
        `Map: ${item.mapUrl}`,
        '',
      );
    }
  }
  lines.push('', courtsLaunchText(draft.house), '', 'Outing note', draft.note || 'None yet.');
  return lines.join('\n').trim();
}

export function courtsPublishedText(): string {
  const seasons = COURT_SEASONS.flatMap((season) => {
    const guide = COURT_SEASON_GUIDE[season];
    return [guide.label, guide.span, guide.summary, ...COURT_VENUES.map((item) => venueSeasonNote(item, season))];
  });
  const kits = COURT_HOUSES.flatMap((house) =>
    COURT_SPORTS.map((sport) => buildCourtKit(house, COURTS_DEFAULT_PLAYERS, sport).items.join('\n')),
  );
  const rotations = COURT_SPORTS.map((sport) => doublesPlan('together', COURTS_DEFAULT_PLAYERS, sport).summary);
  return [
    COURTS_ETIQUETTE_NOTICE,
    COURTS_SHEET_TITLE,
    ...Object.values(COURTS_HOUSE_LABEL),
    ...Object.values(COURT_SPORT_LABEL),
    ...Object.values(COURT_SPORT_NOTE),
    ...seasons,
    ...COURT_VENUES.flatMap((item) => [item.name, item.summary, item.note, item.query, item.mapUrl]),
    ...COURT_HOUSES.map((house) => courtsLaunchText(house)),
    ...kits,
    ...rotations,
    ...COURT_HOUSES.map((house) =>
      formatCourtsSheet({
        house,
        month: 1,
        players: COURTS_DEFAULT_PLAYERS,
        venueIds: COURT_VENUES.map((item) => item.id),
      }),
    ),
  ].join('\n');
}
