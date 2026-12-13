/**
 * Utah Mountain farmers markets, orchards, and u-pick harvest guide.
 *
 * Sleep counts come only from `SLEEPS` and `SLEEPS_TOGETHER` in `house-stay`.
 * `HouseId` is not re-exported there, so this module publishes `HarvestHouseScope`
 * (the three houses plus the River + Ranch compound).
 *
 * Copy stays corridor-level: map search links, no telephone numbers, no street
 * addresses, no prices, no clock times, no star ratings, and no booking language.
 * A canyon-pair stay is the River House and the Ranch. The Lindon House is separate.
 * Pure functions never touch the DOM. Saved plans use a Storage-shaped adapter
 * under `uml-utah-harvest-v1:<house>`.
 */

import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';

export const HARVEST_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type HarvestHouseScope = (typeof HARVEST_HOUSES)[number];

export const HARVEST_SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type HarvestSeason = (typeof HARVEST_SEASONS)[number];

/** Used when a month is missing or outside 1–12. Peak fruit-belt weeks are the useful default. */
export const HARVEST_SEASON_FALLBACK: HarvestSeason = 'summer';

export const HARVEST_STORAGE_PREFIX = 'uml-utah-harvest-v1';
export const HARVEST_STORAGE_VERSION = 1;
export const HARVEST_STORAGE_LIMIT = 20000;
export const HARVEST_NOTE_LIMIT = 800;
export const HARVEST_DEFAULT_GUESTS = 4;

export const HARVEST_SHEET_TITLE = 'Utah Mountain Harvest Run Sheet';

export const HARVEST_WASH_TIP = 'Wash fruit right before eating so cherries and berries keep crisp.';

export const HARVEST_HOURS_NOTICE =
  'Seasonal & Sunday Hours Notice: Utah u-pick ripeness shifts week to week with mountain weather, and many Utah Valley orchards, farm stands, and markets close on Sundays. Confirm same-day picking conditions and open hours on the map link before driving.';

export const HARVEST_HOUSE_LABEL: Record<HarvestHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River + Ranch Together',
};

export const HARVEST_HOUSE_TITLE: Record<HarvestHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Utah Mountain Ranch',
};

const SEASON_LABEL: Record<HarvestSeason, string> = {
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
};

const SEASON_SPAN: Record<HarvestSeason, string> = {
  spring: 'April through June',
  summer: 'July through August',
  autumn: 'September through November',
  winter: 'December through March',
};

export type HarvestCalendarSeason = {
  id: HarvestSeason;
  label: string;
  span: string;
  summary: string;
};

export const HARVEST_CALENDAR: readonly HarvestCalendarSeason[] = [
  {
    id: 'spring',
    label: SEASON_LABEL.spring,
    span: SEASON_SPAN.spring,
    summary:
      'Asparagus, greenhouse greens, early strawberries, June sweet cherries, early market bake stands, and mountain honey.',
  },
  {
    id: 'summer',
    label: SEASON_LABEL.summer,
    span: SEASON_SPAN.summer,
    summary:
      'Tart and sweet cherries, apricots, Utah peaches, sweet corn, heirloom tomatoes, raspberries, and open-air valley and canyon markets.',
  },
  {
    id: 'autumn',
    label: SEASON_LABEL.autumn,
    span: SEASON_SPAN.autumn,
    summary:
      'Honeycrisp and Jonathan apples, Bartlett pears, pumpkins, squash, apple cider, cider donuts, and fall orchard loops.',
  },
  {
    id: 'winter',
    label: SEASON_LABEL.winter,
    span: SEASON_SPAN.winter,
    summary:
      'Indoor winter markets, Utah raw mountain honey, local cheese and creamery stops, and bakery bread and jam. U-pick orchards are closed for winter dormancy.',
  },
];

export type HarvestGood = {
  id: string;
  label: string;
  detail: string;
  seasons: readonly HarvestSeason[];
};

export const HARVEST_GOODS: readonly HarvestGood[] = [
  {
    id: 'asparagus',
    label: 'Asparagus',
    detail: 'Early spears from valley growers and greenhouses.',
    seasons: ['spring'],
  },
  {
    id: 'greenhouse-greens',
    label: 'Greenhouse greens',
    detail: 'Tender greens while the benches are still cool.',
    seasons: ['spring'],
  },
  {
    id: 'strawberries',
    label: 'Early strawberries',
    detail: 'The first berry flats of the warm season.',
    seasons: ['spring'],
  },
  {
    id: 'sweet-cherries',
    label: 'Sweet cherries',
    detail: 'June opens the sweet cherries, and the trees keep giving into summer.',
    seasons: ['spring', 'summer'],
  },
  {
    id: 'bake-stands',
    label: 'Market bake stands',
    detail: 'Pies, breads, and cookies at the early market stands.',
    seasons: ['spring', 'summer', 'autumn'],
  },
  {
    id: 'honey',
    label: 'Utah raw mountain honey',
    detail: 'A jar that keeps, including at winter markets.',
    seasons: ['spring', 'summer', 'autumn', 'winter'],
  },
  {
    id: 'tart-cherries',
    label: 'Tart cherries',
    detail: 'Pie cherries once the sweet crop is underway. Chill them the same day.',
    seasons: ['summer'],
  },
  {
    id: 'apricots',
    label: 'Apricots',
    detail: 'A short, fragrant stretch. Eat or chill them the same day.',
    seasons: ['summer'],
  },
  {
    id: 'peaches',
    label: 'Utah peaches',
    detail: 'The fruit-belt peach weeks. Handle the flat gently and chill it.',
    seasons: ['summer'],
  },
  {
    id: 'sweet-corn',
    label: 'Sweet corn',
    detail: 'Valley corn. Cook it soon after it comes into the kitchen.',
    seasons: ['summer'],
  },
  {
    id: 'tomatoes',
    label: 'Heirloom tomatoes',
    detail: 'Market tomatoes for the house table.',
    seasons: ['summer'],
  },
  {
    id: 'raspberries',
    label: 'Raspberries',
    detail: 'Soft fruit. Keep them cold and wash them right before eating.',
    seasons: ['summer'],
  },
  {
    id: 'honeycrisp',
    label: 'Honeycrisp apples',
    detail: 'Crisp eating apples on the fall orchard loops.',
    seasons: ['autumn'],
  },
  {
    id: 'jonathan',
    label: 'Jonathan apples',
    detail: 'A classic Utah pie and sauce apple.',
    seasons: ['autumn'],
  },
  {
    id: 'pears',
    label: 'Bartlett pears',
    detail: 'Pick pears firm, then let them finish on the counter.',
    seasons: ['autumn'],
  },
  {
    id: 'pumpkins',
    label: 'Pumpkins',
    detail: 'Pumpkins from the fall farm stands.',
    seasons: ['autumn'],
  },
  {
    id: 'squash',
    label: 'Squash',
    detail: 'Winter squash to keep in a cool kitchen.',
    seasons: ['autumn'],
  },
  {
    id: 'cider',
    label: 'Apple cider',
    detail: 'Fresh cider rides home in the cooler.',
    seasons: ['autumn'],
  },
  {
    id: 'cider-donuts',
    label: 'Cider donuts',
    detail: 'A fall orchard treat. Eat them the day you bring them home.',
    seasons: ['autumn'],
  },
  {
    id: 'cheese',
    label: 'Local cheese',
    detail: 'Creamery and artisan cheese, especially in Heber Valley and Midway.',
    seasons: ['spring', 'summer', 'autumn', 'winter'],
  },
  {
    id: 'bread',
    label: 'Bakery bread',
    detail: 'Market and bakery loaves for the house table.',
    seasons: ['spring', 'winter'],
  },
  {
    id: 'jam',
    label: 'Jam',
    detail: 'A jar of local jam for the breakfast table.',
    seasons: ['summer', 'autumn', 'winter'],
  },
];

export type HarvestCorridorKind = 'market' | 'u-pick';

export type HarvestCorridor = {
  id: string;
  name: string;
  area: string;
  drive: string;
  kind: HarvestCorridorKind;
  seasons: readonly HarvestSeason[];
  winterNote: string;
  query: string;
  mapUrl: string;
};

export type HarvestStaging = {
  title: string;
  intro: string;
  cues: readonly string[];
};

export const HARVEST_STAGING: Record<HarvestHouseScope, HarvestStaging> = {
  river: {
    title: 'River House kitchen and wildlife',
    intro:
      'You are at the Provo Canyon River House. Valley markets are a drive down the canyon, and Heber Valley is the mountain run farther up.',
    cues: [
      'Wash fruit and stage coolers in the Main Lodge full kitchen and the Recreation Wing kitchenette.',
      'Keep produce scraps and fruit boxes sealed indoors overnight. Canyon wildlife is active after dark.',
    ],
  },
  ranch: {
    title: 'Ranch kitchen and lawn',
    intro:
      'You are at Utah Mountain Ranch in the Lindon foothills. Fruit stands in Lindon and Orem are a quick downhill jump.',
    cues: [
      'Rinse and chill orchard hauls in the main kitchen and the detached casita kitchenette.',
      'The fenced lawn is the outdoor family tasting spot.',
      'Lindon and Orem fruit stands are a quick downhill jump from the foothills.',
    ],
  },
  lindon: {
    title: 'Lindon House kitchen and yard',
    intro: 'You are at the Lindon House, in the historic Lindon orchard foothills.',
    cues: [
      'Use the bright residential kitchen, the covered porch, and the barbecue grill for rinsing, chilling, and tasting.',
      'The fenced yard sits in the historic Lindon orchard foothills, a short hop from the fruit stands on the bench.',
    ],
  },
  together: {
    title: 'River House and Ranch compound',
    intro:
      'You are splitting the stay between the Provo Canyon River House and Utah Mountain Ranch. The Lindon House is not part of this stay.',
    cues: [
      'Split the day: valley orchard runs stage from the Ranch, and mountain or Heber market runs stage from the River House.',
      'At the River House, wash fruit in the Main Lodge full kitchen and the Recreation Wing kitchenette. Keep produce scraps and fruit boxes sealed indoors overnight. Canyon wildlife is active after dark.',
      'At the Ranch, rinse and chill hauls in the main kitchen and the detached casita kitchenette, and use the fenced lawn for outdoor family tasting.',
    ],
  },
};

export type HarvestHaulRatio = {
  guestsPerBasket: number;
  guestsPerCooler: number;
  icePacksPerCooler: number;
  guestsPerBox: number;
};

/** Practical car-and-kitchen sizing. One basket is a flat or a handled carrier, shared across the group. */
export const HARVEST_HAUL_RATIOS: Record<HarvestSeason, HarvestHaulRatio> = {
  spring: { guestsPerBasket: 3, guestsPerCooler: 8, icePacksPerCooler: 2, guestsPerBox: 6 },
  summer: { guestsPerBasket: 2, guestsPerCooler: 6, icePacksPerCooler: 2, guestsPerBox: 4 },
  autumn: { guestsPerBasket: 3, guestsPerCooler: 8, icePacksPerCooler: 1, guestsPerBox: 4 },
  winter: { guestsPerBasket: 6, guestsPerCooler: 10, icePacksPerCooler: 1, guestsPerBox: 8 },
};

const SEASON_PREP: Record<HarvestSeason, string> = {
  spring: `Keep asparagus and early berries in the cooler until you eat them. ${HARVEST_WASH_TIP}`,
  summer: `Cherries, berries, and peaches bruise in a hot car. Bring the cooler into the kitchen as soon as you are back. ${HARVEST_WASH_TIP}`,
  autumn: `Apples and pears can rest in a cool kitchen. Keep cider in the cooler. ${HARVEST_WASH_TIP}`,
  winter: `U-pick orchards are closed for winter dormancy. Provision honey, cheese, bread, and jam, and keep creamery items cold. ${HARVEST_WASH_TIP}`,
};

const BASKET_LABEL: Record<HarvestSeason, string> = {
  spring: 'U-pick baskets or flats',
  summer: 'U-pick baskets or flats',
  autumn: 'U-pick baskets or flats',
  winter: 'Market totes',
};

export type HarvestStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type HarvestDraft = {
  v: typeof HARVEST_STORAGE_VERSION;
  house: HarvestHouseScope;
  season: HarvestSeason;
  guests: number;
  stopIds: string[];
  checkedIds: string[];
  note: string;
};

export type HarvestDraftInput = {
  house?: unknown;
  month?: number | null;
  season?: unknown;
  guests?: unknown;
  stopIds?: unknown;
  checkedIds?: unknown;
  note?: unknown;
};

export type LoadedHarvestDraft = {
  saved: boolean;
  draft: HarvestDraft;
};

export type HarvestHaulPlan = {
  house: HarvestHouseScope;
  houseLabel: string;
  houseTitle: string;
  season: HarvestSeason;
  seasonLabel: string;
  seasonSpan: string;
  guests: number;
  sleepCap: number;
  baskets: number;
  basketLabel: string;
  coolers: number;
  icePacks: number;
  boxes: number;
  prep: string;
  staging: HarvestStaging;
  notice: typeof HARVEST_HOURS_NOTICE;
};

const AMENITY_PHRASES: Record<HarvestHouseScope, readonly string[]> = {
  river: [
    'fenced yard',
    'fenced lawn',
    'pool table',
    'arcade',
    'game room',
    'casita',
    'barbecue',
    'covered porch',
    'pergola',
    'lindon house',
    'utah mountain ranch',
    'septic',
    'riverfront',
    'river frontage',
    'river front',
  ],
  ranch: [
    'sauna',
    'septic',
    'riverfront',
    'river frontage',
    'river front',
    'provo river',
    'pool table',
    'arcade',
    'game room',
    'hot tub',
    'main lodge',
    'recreation wing',
    'barbecue',
    'covered porch',
    'lindon house',
    'river house',
  ],
  lindon: [
    'hot tub',
    'sauna',
    'septic',
    'game room',
    'kitchenette',
    'casita',
    'pool table',
    'arcade',
    'main lodge',
    'recreation wing',
    'pergola',
    'riverfront',
    'river frontage',
    'river front',
    'provo river',
    'river house',
    'utah mountain ranch',
  ],
  together: [
    'sauna',
    'septic',
    'riverfront',
    'river frontage',
    'river front',
    'pool table',
    'arcade',
    'game room',
    'hot tub',
    'barbecue',
    'covered porch',
    'lindon house',
  ],
};

export function harvestMapSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function withMapSearch(stop: Omit<HarvestCorridor, 'mapUrl'>): HarvestCorridor {
  return { ...stop, mapUrl: harvestMapSearchUrl(stop.query) };
}

export const HARVEST_CORRIDORS: readonly HarvestCorridor[] = [
  withMapSearch({
    id: 'provo-farmers-market',
    name: 'Provo Farmers Market corridor',
    area: 'Pioneer Park, Provo',
    drive:
      'A valley market run into downtown Provo. Pioneer Park is the long-running green for the Provo farmers market. Confirm on the map link before you drive.',
    kind: 'market',
    seasons: ['spring', 'summer', 'autumn'],
    winterNote:
      'In winter, use the map link for an indoor valley market. U-pick orchards are closed for winter dormancy.',
    query: 'Provo Farmers Market Pioneer Park Provo Utah',
  }),
  withMapSearch({
    id: 'lindon-orem-orchards',
    name: 'Lindon and Orem foothill orchard stands',
    area: 'Lindon and Orem bench',
    drive:
      'Foothill fruit stands on the bench above the valley floor. A short hop among the Lindon and Orem orchards, and a valley errand once you have left the canyon.',
    kind: 'u-pick',
    seasons: ['spring', 'summer', 'autumn'],
    winterNote:
      'U-pick orchards on this bench are closed for winter dormancy. Confirm any farm store on the map link before you drive.',
    query: 'Lindon Orem foothill fruit stands orchards Utah',
  }),
  withMapSearch({
    id: 'provo-canyon-sundance',
    name: 'Provo Canyon and Sundance seasonal market corridor',
    area: 'Provo Canyon and Sundance',
    drive:
      'The mountain-side market corridor through Provo Canyon toward Sundance. Confirm on the map whether a seasonal stand is meeting before you climb.',
    kind: 'market',
    seasons: ['spring', 'summer', 'autumn'],
    winterNote:
      'In winter, treat this as a village or indoor market search. U-pick orchards are closed for winter dormancy.',
    query: 'Provo Canyon Sundance seasonal market Utah',
  }),
  withMapSearch({
    id: 'heber-midway',
    name: 'Heber Valley and Midway artisan cheese and market corridor',
    area: 'Heber and Midway',
    drive:
      'Artisan cheese, creamery, and market towns in Heber Valley and Midway. From Provo Canyon, continue toward Heber. From the valley bench, plan it as a longer mountain day.',
    kind: 'market',
    seasons: ['spring', 'summer', 'autumn', 'winter'],
    winterNote:
      'Creamery and indoor market stops are the practical winter plan here. U-pick orchards are closed for winter dormancy. Confirm on the map link before you drive.',
    query: 'Heber Valley Midway artisan cheese creamery market Utah',
  }),
  withMapSearch({
    id: 'fruit-way',
    name: 'Payson and Santaquin Utah Fruit Way u-pick corridor',
    area: 'Payson and Santaquin',
    drive:
      'The south-county u-pick belt along Utah Fruit Way, through Payson and Santaquin. A longer valley drive. Ripeness shifts week to week with mountain weather.',
    kind: 'u-pick',
    seasons: ['spring', 'summer', 'autumn'],
    winterNote: 'U-pick orchards along Utah Fruit Way are closed for winter dormancy.',
    query: 'Payson Santaquin Utah Fruit Way u-pick orchards Utah',
  }),
];

export function normalizeHarvestHouse(value: unknown): HarvestHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

export function isHarvestSeason(value: unknown): value is HarvestSeason {
  return value === 'spring' || value === 'summer' || value === 'autumn' || value === 'winter';
}

/**
 * Map a stay month onto the fruit-belt calendar.
 * April–June spring, July–August summer, September–November autumn, December–March winter.
 * An omitted month follows the current calendar month. Any other value uses the summer fallback.
 */
export function monthToHarvestSeason(month?: number | null): HarvestSeason {
  const resolved = month === undefined ? new Date().getMonth() + 1 : month;
  if (typeof resolved !== 'number' || !Number.isInteger(resolved) || resolved < 1 || resolved > 12) {
    return HARVEST_SEASON_FALLBACK;
  }
  if (resolved >= 4 && resolved <= 6) return 'spring';
  if (resolved >= 7 && resolved <= 8) return 'summer';
  if (resolved >= 9 && resolved <= 11) return 'autumn';
  return 'winter';
}

export function harvestSleepCap(house: HarvestHouseScope): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

export function harvestStorageKey(house: HarvestHouseScope): string {
  return `${HARVEST_STORAGE_PREFIX}:${house}`;
}

export function goodsForSeason(season: HarvestSeason): readonly HarvestGood[] {
  return HARVEST_GOODS.filter((good) => good.seasons.includes(season));
}

export function calendarSeason(season: HarvestSeason): HarvestCalendarSeason {
  for (const item of HARVEST_CALENDAR) {
    if (item.id === season) return item;
  }
  for (const item of HARVEST_CALENDAR) {
    if (item.id === HARVEST_SEASON_FALLBACK) return item;
  }
  return HARVEST_CALENDAR[0];
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

export function clampHarvestGuests(house: HarvestHouseScope, guests: unknown): number {
  const cap = harvestSleepCap(house);
  const count = asCount(guests);
  if (count === null) return Math.min(HARVEST_DEFAULT_GUESTS, cap);
  const whole = Math.round(count);
  if (whole < 1) return 1;
  return Math.min(whole, cap);
}

function sized(guests: number, perGuest: number): number {
  return Math.max(1, Math.ceil(guests / perGuest));
}

export function buildHarvestHaulPlan(house: unknown, guests: unknown, season: unknown): HarvestHaulPlan {
  const scope = normalizeHarvestHouse(house);
  const picked = isHarvestSeason(season) ? season : HARVEST_SEASON_FALLBACK;
  const headcount = clampHarvestGuests(scope, guests);
  const ratio = HARVEST_HAUL_RATIOS[picked];
  const coolers = sized(headcount, ratio.guestsPerCooler);
  const profile = calendarSeason(picked);
  return {
    house: scope,
    houseLabel: HARVEST_HOUSE_LABEL[scope],
    houseTitle: HARVEST_HOUSE_TITLE[scope],
    season: picked,
    seasonLabel: profile.label,
    seasonSpan: profile.span,
    guests: headcount,
    sleepCap: harvestSleepCap(scope),
    baskets: sized(headcount, ratio.guestsPerBasket),
    basketLabel: BASKET_LABEL[picked],
    coolers,
    icePacks: coolers * ratio.icePacksPerCooler,
    boxes: sized(headcount, ratio.guestsPerBox),
    prep: SEASON_PREP[picked],
    staging: HARVEST_STAGING[scope],
    notice: HARVEST_HOURS_NOTICE,
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^()|[\]\\{}]/g, (match) => `\\${match}`);
}

function amenityPattern(house: HarvestHouseScope): RegExp {
  const phrases = AMENITY_PHRASES[house].map(escapeRegExp).join('|');
  return new RegExp(`\\b(?:${phrases})\\b|\\bEVs?\\b(?:\\s+charg(?:er|ers|ing))?`, 'i');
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
    ["we'll", 'charge'],
  ].map((words) => words.join('\\s+'));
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

function sentenceBlocked(sentence: string, house: HarvestHouseScope): boolean {
  return (
    amenityPattern(house).test(sentence) ||
    phonePattern().test(sentence) ||
    pricePattern().test(sentence) ||
    bookingPattern().test(sentence) ||
    secretPattern().test(sentence) ||
    clockPattern().test(sentence) ||
    datePattern().test(sentence)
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

/** Drop sentences that carry a phone, a price, a secret, a booking phrase, or a wrong-house amenity. */
export function scrubHarvestNote(value: unknown, house?: unknown): string {
  const scope = normalizeHarvestHouse(house);
  const source = typeof value === 'string' ? value.replace(/\u0000/g, '') : '';
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  return tidy(kept.join(' ')).slice(0, HARVEST_NOTE_LIMIT);
}

function allowedIds(value: unknown, allowed: readonly string[]): string[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set<string>();
  for (const id of value) {
    if (typeof id === 'string') picked.add(id);
  }
  return allowed.filter((id) => picked.has(id));
}

export function createHarvestDraft(input: HarvestDraftInput = {}): HarvestDraft {
  const house = normalizeHarvestHouse(input.house);
  const season = isHarvestSeason(input.season)
    ? input.season
    : input.season === undefined
      ? monthToHarvestSeason(input.month)
      : HARVEST_SEASON_FALLBACK;
  const guests = input.guests === undefined ? clampHarvestGuests(house, HARVEST_DEFAULT_GUESTS) : clampHarvestGuests(house, input.guests);
  return {
    v: HARVEST_STORAGE_VERSION,
    house,
    season,
    guests,
    stopIds: allowedIds(input.stopIds, HARVEST_CORRIDORS.map((stop) => stop.id)),
    checkedIds: allowedIds(input.checkedIds, HARVEST_GOODS.map((good) => good.id)),
    note: scrubHarvestNote(input.note, house),
  };
}

function toggleListed(current: readonly string[], id: string, allowed: readonly string[]): string[] {
  if (!allowed.includes(id)) return allowed.filter((item) => current.includes(item));
  const selected = new Set(current);
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  return allowed.filter((item) => selected.has(item));
}

export function toggleHarvestStop(draft: HarvestDraft, id: string): HarvestDraft {
  return { ...draft, stopIds: toggleListed(draft.stopIds, id, HARVEST_CORRIDORS.map((stop) => stop.id)) };
}

export function toggleHarvestGood(draft: HarvestDraft, id: string): HarvestDraft {
  return { ...draft, checkedIds: toggleListed(draft.checkedIds, id, HARVEST_GOODS.map((good) => good.id)) };
}

function emptyDraft(house: HarvestHouseScope, month?: number | null): LoadedHarvestDraft {
  return { saved: false, draft: createHarvestDraft({ house, month }) };
}

export function loadHarvestDraft(
  storage: HarvestStorage | null | undefined,
  house: unknown,
  month?: number | null,
): LoadedHarvestDraft {
  const scope = normalizeHarvestHouse(house);
  const fallback = emptyDraft(scope, month);
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(harvestStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > HARVEST_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== HARVEST_STORAGE_VERSION || record.house !== scope) return fallback;
    return {
      saved: true,
      draft: createHarvestDraft({
        house: scope,
        season: record.season,
        guests: record.guests,
        stopIds: record.stopIds,
        checkedIds: record.checkedIds,
        note: record.note,
      }),
    };
  } catch {
    return fallback;
  }
}

export function saveHarvestDraft(storage: HarvestStorage | null | undefined, draft: HarvestDraft): void {
  if (!storage) return;
  const clean = createHarvestDraft(draft);
  const payload = JSON.stringify(clean);
  if (payload.length > HARVEST_STORAGE_LIMIT) return;
  try {
    storage.setItem(harvestStorageKey(clean.house), payload);
  } catch {
    // A full or private store still leaves the on-screen plan usable.
  }
}

export function resetHarvestDraft(
  storage: HarvestStorage | null | undefined,
  house: unknown,
  month?: number | null,
): HarvestDraft {
  const scope = normalizeHarvestHouse(house);
  if (storage) {
    try {
      storage.removeItem(harvestStorageKey(scope));
    } catch {
      // A blocked delete still returns a clean plan.
    }
  }
  return createHarvestDraft({ house: scope, month });
}

function corridorById(id: string): HarvestCorridor | undefined {
  return HARVEST_CORRIDORS.find((stop) => stop.id === id);
}

export function formatHarvestRunSheet(input: HarvestDraftInput = {}): string {
  const draft = createHarvestDraft(input);
  const plan = buildHarvestHaulPlan(draft.house, draft.guests, draft.season);
  const profile = calendarSeason(draft.season);
  const lines: string[] = [
    HARVEST_SHEET_TITLE,
    plan.notice,
    '',
    plan.houseTitle,
    plan.staging.intro,
    `Season: ${plan.seasonLabel} (${plan.seasonSpan})`,
    profile.summary,
    `Guests: ${plan.guests}`,
    `Published beds: ${plan.sleepCap}`,
    '',
    'Haul',
    `${plan.basketLabel}: ${plan.baskets}`,
    `Coolers: ${plan.coolers}`,
    `Ice packs: ${plan.icePacks}`,
    `Collapsible boxes: ${plan.boxes}`,
    plan.prep,
    '',
    'Stops',
  ];
  if (draft.stopIds.length === 0) {
    lines.push('No corridor stops saved yet.');
  } else {
    for (const id of draft.stopIds) {
      const stop = corridorById(id);
      if (!stop) continue;
      lines.push(`${stop.name} — ${stop.area}`, stop.drive, `Map: ${stop.mapUrl}`);
      if (draft.season === 'winter') lines.push(stop.winterNote);
    }
  }
  lines.push('', 'In season');
  const goods = goodsForSeason(draft.season);
  if (goods.length === 0) lines.push('No checklist items for this season.');
  for (const good of goods) {
    const mark = draft.checkedIds.includes(good.id) ? '[x]' : '[ ]';
    lines.push(`${mark} ${good.label}`);
  }
  lines.push('', plan.staging.title);
  for (const cue of plan.staging.cues) lines.push(cue);
  lines.push('', 'Group note', draft.note || 'None yet.', '', plan.notice);
  return lines.join('\n').trim();
}

export function harvestCatalogText(): string {
  const staging = HARVEST_HOUSES.flatMap((house) => {
    const block = HARVEST_STAGING[house];
    return [block.title, block.intro, ...block.cues];
  });
  return [
    HARVEST_HOURS_NOTICE,
    HARVEST_WASH_TIP,
    HARVEST_SHEET_TITLE,
    ...Object.values(HARVEST_HOUSE_LABEL),
    ...Object.values(HARVEST_HOUSE_TITLE),
    ...HARVEST_CALENDAR.flatMap((season) => [season.label, season.span, season.summary]),
    ...HARVEST_GOODS.flatMap((good) => [good.label, good.detail]),
    ...HARVEST_CORRIDORS.flatMap((stop) => [stop.name, stop.area, stop.drive, stop.winterNote, stop.query, stop.mapUrl]),
    ...staging,
    ...HARVEST_SEASONS.map((season) => SEASON_PREP[season]),
    ...HARVEST_SEASONS.map((season) => BASKET_LABEL[season]),
  ].join('\n');
}
