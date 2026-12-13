/**
 * Utah mountain craft breweries, alpine distilleries, zero-proof sips, and DABS planning.
 *
 * Guest counts clamp to `SLEEPS` and `SLEEPS_TOGETHER`. Together is the River House
 * and the Ranch House only. The Lindon House is not part of that paired stay.
 * Check-in and checkout come from `houseStay`. Quiet hours come from
 * `quietHoursSentence` — house rules keep that clock; house-stay does not export one.
 * HouseId is the stay id those modules use.
 *
 * Stop links are Google Maps searches. Copy does not invent a pour price, a flight
 * cost, an ABV, a phone number, a street address, a venue hour, or a star rating.
 * Plans persist under `uml-utah-drinks-tasting-v1:<house>`. Corrupt JSON falls back
 * to a clean draft. Reset clears one house key.
 */

import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import { quietHoursSentence } from './house-rules';
import type { HouseId } from './market/types';

export const DRINKS_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type DrinksHouseScope = HouseId | 'together';

export const DRINKS_SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type DrinksSeason = (typeof DRINKS_SEASONS)[number];

export const DRINKS_STYLES = ['mixed_zero_proof_friendly', 'zero_proof_only', 'twenty_one_plus_tasting'] as const;
export type DrinksGroupStyle = (typeof DRINKS_STYLES)[number];

export const DRINKS_CATEGORIES = [
  'zero_proof_sips',
  'craft_brewery',
  'alpine_distillery',
  'cider_orchard',
  'dabs_planning',
] as const;
export type DrinksCategory = (typeof DRINKS_CATEGORIES)[number];

export const DRINKS_CATEGORY_FILTERS = ['all', ...DRINKS_CATEGORIES] as const;
export type DrinksCategoryFilter = (typeof DRINKS_CATEGORY_FILTERS)[number];

export const DRINKS_AGE_ACCESS = ['zero_proof_family', 'verify_sections', 'twenty_one_plus_only'] as const;
export type DrinksAgeAccess = (typeof DRINKS_AGE_ACCESS)[number];

export const DRINKS_STORAGE_PREFIX = 'uml-utah-drinks-tasting-v1';
export const DRINKS_STORAGE_VERSION = 1;
export const DRINKS_STORAGE_LIMIT = 20000;
export const DRINKS_NOTE_LIMIT = 400;
export const DRINKS_DEFAULT_GUESTS = 4;

export const DRINKS_GUIDE_EYEBROW = 'Evening sips';
export const DRINKS_GUIDE_TITLE = 'Utah mountain craft sips and DABS';
export const DRINKS_GUIDE_LEDE =
  'A safety-first orientation for 21+ tasting travelers and alcohol-free or mixed-age family groups. Zero-proof cider, craft breweries, alpine distilleries, and Utah DABS planning. Map searches only. Confirm live venue rules before you drive.';

export const DRINKS_BAC_TITLE = 'Utah 0.05% BAC and designated driver';
export const DRINKS_BAC_NOTICE =
  'Utah enforces a strict 0.05% BAC limit. Always arrange a designated driver or rideshare before visiting breweries or distilleries, especially along Provo Canyon (US-189) and mountain highways.';

export const DRINKS_DABS_TITLE = 'Utah DABS state stores and physical ID';
export const DRINKS_DABS_NOTICE =
  'Carry a valid physical photo ID. Utah venues check ID strictly. Wine, spirits, and higher-ABV bottles are sold via Utah DABS state stores, which close on Sundays and state and federal holidays. Verify live store and venue hours, and 21+ versus family-dining sections, directly before driving.';

export const DRINKS_COPY_LABEL = 'Copy Evening Sips & DABS Sheet';
export const DRINKS_RESET_LABEL = 'Reset';
export const DRINKS_MAP_LABEL = 'Map search';
export const DRINKS_NOTE_LABEL = 'Evening note';
export const DRINKS_SHEET_LABEL = 'Evening sips sheet';
export const DRINKS_NOTE_PLACEHOLDER = 'A short note for the group evening.';
export const DRINKS_SHEET_HEADING = 'Evening Sips & DABS Sheet';

export const DRINKS_SEASON_LABEL: Record<DrinksSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
};

export const DRINKS_SEASON_NOTE: Record<DrinksSeason, string> = {
  winter:
    'Winter sips lean on spiced mulled cider and fireside cocoa, including zero-proof cups. Keep the evening indoors and respect quiet hours.',
  spring: 'Spring sips lean on bright herbal spritzers and early orchard cider, with zero-proof choices for mixed-age groups.',
  summer: 'Summer sips lean on chilled mountain spritzers and patio dining. Set a sober driver before canyon roads and valley hops.',
  autumn: 'Autumn sips lean on warm spiced cider and a slower canyon drive. Ask for zero-proof cider before you go.',
};

export const DRINKS_STYLE_LABEL: Record<DrinksGroupStyle, string> = {
  mixed_zero_proof_friendly: 'Mixed and zero-proof friendly',
  zero_proof_only: 'Zero-proof only',
  twenty_one_plus_tasting: '21+ tasting',
};

export const DRINKS_STYLE_NOTE: Record<DrinksGroupStyle, string> = {
  mixed_zero_proof_friendly:
    'Mixed groups see zero-proof stops and 21+ stops side by side. Read the 21+ line before anyone under 21 joins a stop.',
  zero_proof_only:
    'Zero-proof only hides 21+ tasting rooms, breweries, and distilleries. Family cider, mocktails, and stops that ask you to verify a dining room stay on the list.',
  twenty_one_plus_tasting:
    'A 21+ tasting plan still needs a designated driver, physical photo ID, and a Sunday check before any DABS run.',
};

export const DRINKS_CATEGORY_LABEL: Record<DrinksCategoryFilter, string> = {
  all: 'All',
  zero_proof_sips: 'Zero-proof sips',
  craft_brewery: 'Craft brewery',
  alpine_distillery: 'Alpine distillery',
  cider_orchard: 'Cider and orchard',
  dabs_planning: 'DABS planning',
};

export const DRINKS_AGE_LABEL: Record<DrinksAgeAccess, string> = {
  zero_proof_family: 'Zero-proof and family-friendly',
  verify_sections: 'Verify 21+ versus family sections before you go',
  twenty_one_plus_only: 'Plan as 21+ only',
};

export const DRINKS_HOUSE_LABEL: Record<DrinksHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River House and Ranch House',
};

export type DrinksStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type DrinksCheckId = 'driver' | 'physicalId' | 'sundayDabs' | 'unbreakableDrinkware';

export type DrinksChecks = {
  driver: boolean;
  physicalId: boolean;
  sundayDabs: boolean;
  unbreakableDrinkware: boolean;
};

export type DrinksCheckItem = {
  id: DrinksCheckId;
  label: string;
};

export type DrinksHosting = {
  title: string;
  lines: readonly string[];
};

export type DrinksStayFact = {
  house: HouseId;
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type UtahDrinksSpot = {
  id: string;
  category: DrinksCategory;
  ageAccess: DrinksAgeAccess;
  name: string;
  area: string;
  detail: string;
  query: string;
  url: string;
  corridors: Readonly<Record<DrinksHouseScope, string>>;
};

export type DrinksDraftInput = {
  house?: unknown;
  month?: unknown;
  season?: unknown;
  style?: unknown;
  category?: unknown;
  guests?: unknown;
  spotIds?: unknown;
  checks?: unknown;
  note?: unknown;
};

export type DrinksDraft = {
  house: DrinksHouseScope;
  season: DrinksSeason;
  style: DrinksGroupStyle;
  category: DrinksCategoryFilter;
  guests: number;
  spotIds: readonly string[];
  checks: DrinksChecks;
  note: string;
};

const STAY_NAME: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const BASE_CHECKS: readonly DrinksCheckItem[] = [
  {
    id: 'driver',
    label: 'Designated driver or rideshare is arranged before any brewery, distillery, or canyon drive.',
  },
  {
    id: 'physicalId',
    label: 'Valid physical photo IDs are packed. Utah venues check ID strictly.',
  },
  {
    id: 'sundayDabs',
    label: 'Sunday and state and federal holiday closures are checked before a Utah DABS state-store run.',
  },
];

const RIVER_TUB_CHECK: DrinksCheckItem = {
  id: 'unbreakableDrinkware',
  label: 'Unbreakable drinkware only near the hot tub and barrel sauna. No glass there.',
};

const RANCH_TUB_CHECK: DrinksCheckItem = {
  id: 'unbreakableDrinkware',
  label: 'Unbreakable drinkware only near the pergola hot tub. No glass there.',
};

const TOGETHER_TUB_CHECK: DrinksCheckItem = {
  id: 'unbreakableDrinkware',
  label:
    'Unbreakable drinkware only near the River House hot tub and barrel sauna, and near the Ranch House pergola hot tub. No glass there.',
};

const HOSTING: Record<DrinksHouseScope, DrinksHosting> = {
  river: {
    title: 'River House hosting',
    lines: [
      'The River House is in Provo Canyon. Set a zero-proof cider bar or an evening tasting on the Main Lodge and Rec Wing dining table.',
      'Plan a sober driver before anyone drives Provo Canyon on US-189.',
      'Keep glass away from the hot tub and the barrel sauna. Use unbreakable drinkware outside.',
      'Respect canyon quiet hours.',
    ],
  },
  ranch: {
    title: 'Ranch House hosting',
    lines: [
      'The Ranch House is in the Lindon foothills, close to Utah Valley brewpubs and dining.',
      'Pour fireside zero-proof sips or a tasting by the brick fireplace or in the detached casita.',
      'Keep glass away from the pergola hot tub. Use unbreakable drinkware there.',
      'Respect quiet hours.',
    ],
  },
  lindon: {
    title: 'Lindon House hosting',
    lines: [
      'The Lindon House is a valley launchpad near Lehi and Provo.',
      'Host evening mocktails or cider at the kitchen and coffee station, on the covered porch, or by the stone fireplace.',
      'Respect quiet hours.',
    ],
  },
  together: {
    title: 'River House and Ranch House hosting',
    lines: [
      'This paired stay is the River House and the Ranch House only.',
      'At the River House, use the Main Lodge and Rec Wing dining table. Plan a sober driver for Provo Canyon on US-189. Keep glass away from the hot tub and the barrel sauna.',
      'At the Ranch House, use the brick fireplace or the detached casita. Keep glass away from the pergola hot tub.',
      'Respect quiet hours at both houses.',
    ],
  },
};

const WRONG_AMENITY: Record<DrinksHouseScope, readonly string[]> = {
  river: [
    'fenced lawn',
    'fenced yard',
    'pool table',
    'arcade cabinet',
    'arcade',
    'detached casita',
    'casita',
    'timber pergola',
    'pergola',
    'covered front porch',
    'covered porch',
    'porch',
    'stone fireplace',
    'brick fireplace',
    'coffee station',
    'game room',
    'lindon house',
    'ranch house',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
    'river bank',
  ],
  ranch: [
    'barrel sauna',
    'sauna',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
    'river bank',
    'main lodge',
    'recreation wing',
    'rec wing',
    'fenced yard',
    'fenced lawn',
    'pool table',
    'arcade cabinet',
    'arcade',
    'stone fireplace',
    'coffee station',
    'covered front porch',
    'covered porch',
    'porch',
    'game room',
    'lindon house',
  ],
  lindon: [
    'hot tub',
    'barrel sauna',
    'sauna',
    'unbreakable drinkware',
    'no glass',
    'glass',
    'game room',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
    'river bank',
    'timber pergola',
    'pergola',
    'detached casita',
    'casita',
    'pool table',
    'arcade cabinet',
    'arcade',
    'main lodge',
    'recreation wing',
    'rec wing',
    'brick fireplace',
  ],
  together: [
    'lindon house',
    'fenced yard',
    'fenced lawn',
    'stone fireplace',
    'coffee station',
    'covered front porch',
    'covered porch',
    'porch',
    'pool table',
    'arcade cabinet',
    'arcade',
    'game room',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
    'river bank',
  ],
};

const TWENTY_ONE_BREWERY =
  'Plan this as a 21+ tasting stop unless the venue posts a family section. Verify before you drive.';

export const UTAH_DRINKS_SPOTS: readonly UtahDrinksSpot[] = [
  spot({
    id: 'strap-tank',
    category: 'craft_brewery',
    ageAccess: 'verify_sections',
    name: 'Strap Tank Brewing',
    area: 'Lehi and Springville',
    detail: 'Strap Tank Brewing in Lehi and Springville. Dining room and brewery. Verify age sections before you go.',
    query: 'Strap Tank Brewing Lehi Springville Utah',
    corridors: ways(
      'Drive down Provo Canyon from the River House toward Lehi or Springville. Set a sober driver before US-189.',
      'Short valley hop from the Ranch House toward Lehi or Springville. Set a designated driver.',
      'Short valley hop from the Lindon House toward Lehi or Springville. Set a designated driver.',
      'Utah Valley cars can leave from the Ranch House. Canyon cars leave from the River House only with a sober driver on US-189.',
    ),
  }),
  spot({
    id: 'heber-valley-brewing',
    category: 'craft_brewery',
    ageAccess: 'twenty_one_plus_only',
    name: 'Heber Valley Brewing',
    area: 'Heber City',
    detail: `Heber Valley Brewing in Heber City. ${TWENTY_ONE_BREWERY}`,
    query: 'Heber Valley Brewing Heber City Utah',
    corridors: ways(
      'Continue up Provo Canyon from the River House toward Heber City. Set a sober driver on US-189.',
      'From the Ranch House, climb to Heber City with a designated driver.',
      'From the Lindon House, climb to Heber City with a designated driver.',
      'Send Heber City cars up Provo Canyon from the River House with a sober driver, or across the valley from the Ranch House.',
    ),
  }),
  spot({
    id: 'high-west',
    category: 'alpine_distillery',
    ageAccess: 'twenty_one_plus_only',
    name: 'High West Distillery',
    area: 'Wanship and Park City',
    detail:
      'High West Distillery in Wanship and Park City. Plan the saloon as a 21+ stop. Verify 21+ saloon versus family dining rules before any mixed-age visit.',
    query: 'High West Distillery Wanship Park City Utah',
    corridors: ways(
      'From the River House, continue toward Wanship and Park City. Set a sober driver on US-189 and the mountain highway.',
      'From the Ranch House, climb toward Wanship and Park City with a designated driver.',
      'From the Lindon House, climb toward Wanship and Park City with a designated driver.',
      'Wanship and Park City cars leave from the River House up Provo Canyon with a sober driver, or from the Ranch House across the valley.',
    ),
  }),
  spot({
    id: 'park-city-brewing',
    category: 'craft_brewery',
    ageAccess: 'twenty_one_plus_only',
    name: 'Park City Brewing',
    area: 'Park City',
    detail: `Park City Brewing in Park City. ${TWENTY_ONE_BREWERY}`,
    query: 'Park City Brewing Park City Utah',
    corridors: ways(
      'From the River House, continue toward Park City. Set a sober driver on US-189 and the mountain highway.',
      'From the Ranch House, climb toward Park City with a designated driver.',
      'From the Lindon House, climb toward Park City with a designated driver.',
      'Park City cars leave from the River House up Provo Canyon with a sober driver, or from the Ranch House across the valley.',
    ),
  }),
  spot({
    id: 'offset-bier',
    category: 'craft_brewery',
    ageAccess: 'twenty_one_plus_only',
    name: 'Offset Bier',
    area: 'Park City',
    detail: `Offset Bier in Park City. ${TWENTY_ONE_BREWERY}`,
    query: 'Offset Bier Park City Utah',
    corridors: ways(
      'From the River House, continue toward Park City for Offset Bier. Set a sober driver on US-189 and the mountain highway.',
      'From the Ranch House, climb toward Park City for Offset Bier with a designated driver.',
      'From the Lindon House, climb toward Park City for Offset Bier with a designated driver.',
      'Offset Bier cars leave from the River House up Provo Canyon with a sober driver, or from the Ranch House across the valley.',
    ),
  }),
  spot({
    id: 'sundance-foundry-owl',
    category: 'zero_proof_sips',
    ageAccess: 'verify_sections',
    name: 'Sundance Foundry Grill and Owl Bar',
    area: 'Provo Canyon',
    detail:
      'Sundance Foundry Grill and Owl Bar in Provo Canyon. Verify dining versus 21+ bar policy and ask about zero-proof options before you go.',
    query: 'Sundance Foundry Grill Owl Bar Provo Canyon Utah',
    corridors: ways(
      'Foundry Grill and the Owl Bar are a short hop up Provo Canyon from the River House. Confirm dining versus the 21+ bar and ask about zero-proof options. Set a sober driver on US-189.',
      'From the Ranch House, drive up Provo Canyon to Sundance. Confirm dining versus the 21+ bar and ask about zero-proof options. Designated driver required.',
      'From the Lindon House, drive up Provo Canyon to Sundance. Confirm dining versus the 21+ bar and ask about zero-proof options. Designated driver required.',
      'Sundance is up Provo Canyon from the River House. Ranch House cars need a designated driver for the same climb. Confirm dining versus the 21+ bar and ask about zero-proof options.',
    ),
  }),
  spot({
    id: 'utah-county-cider-mocktail',
    category: 'cider_orchard',
    ageAccess: 'zero_proof_family',
    name: 'Utah County Orchard Cider and Craft Mocktail Stops',
    area: 'Provo, Orem, and Lindon',
    detail:
      'Utah County orchard cider and craft mocktail stops in Provo, Orem, and Lindon. Zero-proof and family-friendly. Confirm the pour is alcohol-free before kids drink.',
    query: 'Utah County orchard cider craft mocktail Provo Orem Lindon',
    corridors: ways(
      'Drive down Provo Canyon from the River House into the Provo and Orem valley for zero-proof cider and mocktails. Set a sober driver on US-189.',
      'From the Ranch House, Provo and Orem orchard stops are a short valley hop. Choose zero-proof pours for mixed-age groups.',
      'From the Lindon House, Provo and Orem orchard stops are a short valley hop for zero-proof cider and mocktails.',
      'Valley cider and mocktail stops are an easy hop from the Ranch House. River House guests drive down Provo Canyon with a sober driver.',
    ),
  }),
  spot({
    id: 'utah-dabs-lookup',
    category: 'dabs_planning',
    ageAccess: 'twenty_one_plus_only',
    name: 'Utah DABS State Wine and Liquor Store Lookup',
    area: 'Provo, Orem, Heber, and Park City',
    detail:
      'Utah DABS state wine and liquor store lookup for Provo, Orem, Heber, and Park City. Stores close on Sundays and state and federal holidays. Verify live hours before you drive.',
    query: 'Utah DABS state wine liquor store Provo Orem Heber Park City',
    corridors: ways(
      'Look up a Utah DABS state store toward Provo, Orem, Heber, or Park City. Stores close on Sundays and state and federal holidays. Set a sober driver on US-189.',
      'Look up a Utah DABS state store toward Provo, Orem, Heber, or Park City from the Ranch House. Stores close on Sundays and state and federal holidays.',
      'Look up a Utah DABS state store toward Provo, Orem, Heber, or Park City from the Lindon House. Stores close on Sundays and state and federal holidays.',
      'A DABS run can start from the Ranch House in the valley or from the River House toward Heber or Park City. Stores close on Sundays and state and federal holidays. Use a sober driver on mountain roads.',
    ),
  }),
];

const SPOT_IDS = new Set(UTAH_DRINKS_SPOTS.map((item) => item.id));

/**
 * Calendar month 1–12.
 * Winter is November through March. Spring is April and May.
 * Summer is June through August. Autumn is September and October.
 * A missing or out-of-range month falls back to summer.
 */
export function monthToDrinksSeason(month?: number): DrinksSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return 'summer';
  if (month === 11 || month === 12 || month <= 3) return 'winter';
  if (month === 4 || month === 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  return 'autumn';
}

export function isDrinksHouse(value: unknown): value is DrinksHouseScope {
  return value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together';
}

export function resolveDrinksHouse(value: unknown): DrinksHouseScope {
  return isDrinksHouse(value) ? value : 'together';
}

export function drinksStayHouses(house: unknown): readonly HouseId[] {
  const scope = resolveDrinksHouse(house);
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

export function drinksSleeps(house: unknown): number {
  const scope = resolveDrinksHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function drinksSleepsLine(house: unknown): string {
  const scope = resolveDrinksHouse(house);
  return `Up to ${drinksSleeps(scope)} guests, the published overnight count for this stay.`;
}

export function clampDrinksGuests(house: unknown, guests: unknown): number {
  const max = drinksSleeps(house);
  const fallback = Math.min(DRINKS_DEFAULT_GUESTS, max);
  const parsed = readCount(guests);
  if (parsed === null) return fallback;
  if (parsed < 1) return 1;
  if (parsed > max) return max;
  return parsed;
}

export function drinksStayFacts(house: unknown): readonly DrinksStayFact[] {
  return drinksStayHouses(house).map((id) => {
    const stay = houseStay(id);
    return {
      house: id,
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      quietHours: quietHoursSentence(id),
    };
  });
}

export function drinksStayRhythm(house: unknown): string {
  const facts = drinksStayFacts(house);
  const clocks = facts.map((fact) => `${STAY_NAME[fact.house]} check-in ${fact.checkIn}. Check-out ${fact.checkOut}.`);
  const quiet = facts
    .map((fact) => fact.quietHours)
    .filter((line, index, all) => line.length > 0 && all.indexOf(line) === index);
  return [...clocks, ...quiet].join(' ');
}

export function drinksHosting(house: unknown): DrinksHosting {
  return HOSTING[resolveDrinksHouse(house)];
}

export function drinksChecklistItems(house: unknown): readonly DrinksCheckItem[] {
  const scope = resolveDrinksHouse(house);
  if (scope === 'lindon') return BASE_CHECKS;
  if (scope === 'river') return [...BASE_CHECKS, RIVER_TUB_CHECK];
  if (scope === 'ranch') return [...BASE_CHECKS, RANCH_TUB_CHECK];
  return [...BASE_CHECKS, TOGETHER_TUB_CHECK];
}

export function drinksMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function resolveDrinksStyle(value: unknown): DrinksGroupStyle {
  if (value === 'mixed_zero_proof_friendly' || value === 'zero_proof_only' || value === 'twenty_one_plus_tasting') {
    return value;
  }
  return 'mixed_zero_proof_friendly';
}

export function resolveDrinksCategory(value: unknown): DrinksCategoryFilter {
  if (typeof value === 'string' && (DRINKS_CATEGORY_FILTERS as readonly string[]).includes(value)) {
    return value as DrinksCategoryFilter;
  }
  return 'all';
}

export function drinksSpotsFor(style: unknown, category: unknown): UtahDrinksSpot[] {
  const mode = resolveDrinksStyle(style);
  const filter = resolveDrinksCategory(category);
  return UTAH_DRINKS_SPOTS.filter((item) => {
    if (filter !== 'all' && item.category !== filter) return false;
    if (mode === 'zero_proof_only' && item.ageAccess === 'twenty_one_plus_only') return false;
    return true;
  });
}

export function drinksStorageKey(house: unknown): string {
  return `${DRINKS_STORAGE_PREFIX}:${resolveDrinksHouse(house)}`;
}

export function drinksCopyViolations(text: string): string[] {
  const scanned = withoutPublishedStayClocks(text);
  const hits: string[] = [];
  if (pricePattern().test(scanned)) hits.push('price');
  if (phonePattern().test(scanned)) hits.push('phone');
  if (secretPattern().test(scanned)) hits.push('secret');
  if (bookingPattern().test(scanned)) hits.push('booking');
  if (ratingPattern().test(scanned)) hits.push('rating');
  if (clockPattern().test(scanned)) hits.push('hours');
  if (addressPattern().test(scanned)) hits.push('address');
  if (abvPattern().test(scanned)) hits.push('abv');
  return hits;
}

export function drinksAmenityLeaks(house: DrinksHouseScope, text: string): string[] {
  const found = text.match(amenityPattern(house, 'i'));
  if (!found || found[0] === undefined) return [];
  return [`amenity:${found[0].toLowerCase()}`];
}

export function drinksHousePublicCopy(house: DrinksHouseScope): string {
  const hosting = drinksHosting(house);
  return [
    drinksSharedCopy(),
    DRINKS_HOUSE_LABEL[house],
    drinksSleepsLine(house),
    drinksStayRhythm(house),
    hosting.title,
    ...hosting.lines,
    ...drinksChecklistItems(house).map((item) => item.label),
    ...UTAH_DRINKS_SPOTS.map((item) => item.corridors[house]),
    formatDrinksSheet({
      house,
      month: 1,
      guests: DRINKS_DEFAULT_GUESTS,
      spotIds: UTAH_DRINKS_SPOTS.map((item) => item.id),
      note: 'Canyon evening',
    }),
  ].join('\n');
}

export function scrubDrinksNote(value: unknown, house: unknown): string {
  if (typeof value !== 'string') return '';
  const scope = resolveDrinksHouse(house);
  let replaced = value.replace(/\r\n?/g, '\n');
  replaced = replaced.replace(pricePattern(), ' ');
  replaced = replaced.replace(phonePattern(), ' ');
  replaced = replaced.replace(secretPattern(), ' ');
  replaced = replaced.replace(bookingPattern(), ' ');
  replaced = replaced.replace(ratingPattern(), ' ');
  replaced = replaced.replace(clockPattern(), ' ');
  replaced = replaced.replace(addressPattern(), ' ');
  replaced = replaced.replace(abvPattern(), ' ');
  replaced = replaced.replace(amenityPattern(scope, 'gi'), ' ');
  const text = replaced.replace(/\s+/g, ' ').trim();
  if (!/[A-Za-z]/.test(text)) return '';
  if (drinksCopyViolations(text).length > 0 || drinksAmenityLeaks(scope, text).length > 0) return '';
  if (text.length > DRINKS_NOTE_LIMIT) return text.slice(0, DRINKS_NOTE_LIMIT).trim();
  return text;
}

export function createDrinksDraft(input: DrinksDraftInput = {}): DrinksDraft {
  const house = resolveDrinksHouse(input.house);
  const season = isDrinksSeason(input.season) ? input.season : monthToDrinksSeason(readMonth(input.month));
  return {
    house,
    season,
    style: resolveDrinksStyle(input.style),
    category: resolveDrinksCategory(input.category),
    guests: clampDrinksGuests(house, input.guests),
    spotIds: normalizeSpotIds(input.spotIds),
    checks: normalizeChecks(house, input.checks),
    note: scrubDrinksNote(input.note, house),
  };
}

export function toggleDrinksSpot(ids: readonly string[], id: string): string[] {
  if (!SPOT_IDS.has(id)) return normalizeSpotIds(ids);
  const next = ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
  return normalizeSpotIds(next);
}

export function loadDrinksDraft(storage: DrinksStorage | null | undefined, house: unknown, month?: number): DrinksDraft {
  const scope = resolveDrinksHouse(house);
  const fallback = createDrinksDraft({ house: scope, month, guests: DRINKS_DEFAULT_GUESTS });
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(drinksStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > DRINKS_STORAGE_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== DRINKS_STORAGE_VERSION || record.house !== scope) return fallback;
    return createDrinksDraft({
      house: scope,
      month,
      season: record.season,
      style: record.style,
      category: record.category,
      guests: record.guests,
      spotIds: record.spotIds,
      checks: record.checks,
      note: record.note,
    });
  } catch {
    return fallback;
  }
}

export function saveDrinksDraft(storage: DrinksStorage | null | undefined, draft: DrinksDraft): void {
  if (!storage) return;
  const clean = createDrinksDraft(draft);
  const payload = JSON.stringify({
    v: DRINKS_STORAGE_VERSION,
    house: clean.house,
    season: clean.season,
    style: clean.style,
    category: clean.category,
    guests: clean.guests,
    spotIds: clean.spotIds,
    checks: clean.checks,
    note: clean.note.trim(),
  });
  if (payload.length > DRINKS_STORAGE_LIMIT) return;
  try {
    storage.setItem(drinksStorageKey(clean.house), payload);
  } catch {
    // The on-screen sheet still works when storage is full or blocked.
  }
}

export function resetDrinksDraft(storage: DrinksStorage | null | undefined, house: unknown, month?: number): DrinksDraft {
  const scope = resolveDrinksHouse(house);
  const fresh = createDrinksDraft({ house: scope, month, guests: DRINKS_DEFAULT_GUESTS });
  if (!storage) return fresh;
  try {
    storage.removeItem(drinksStorageKey(scope));
  } catch {
    // A blocked delete still returns a clean draft.
  }
  return fresh;
}

export function formatDrinksSheet(input: DrinksDraftInput = {}): string {
  const draft = createDrinksDraft(input);
  const hosting = drinksHosting(draft.house);
  const visible = savedVisibleSpots(draft);
  const lines = [
    DRINKS_SHEET_HEADING,
    `House: ${DRINKS_HOUSE_LABEL[draft.house]}`,
    `Stay: ${drinksStayRhythm(draft.house)}`,
    drinksSleepsLine(draft.house),
    `Season: ${DRINKS_SEASON_LABEL[draft.season]}`,
    DRINKS_SEASON_NOTE[draft.season],
    `Group style: ${DRINKS_STYLE_LABEL[draft.style]}`,
    DRINKS_STYLE_NOTE[draft.style],
    `Guests: ${draft.guests} of ${drinksSleeps(draft.house)}`,
    '',
    DRINKS_BAC_TITLE,
    DRINKS_BAC_NOTICE,
    '',
    DRINKS_DABS_TITLE,
    DRINKS_DABS_NOTICE,
    '',
    hosting.title,
    ...hosting.lines,
    '',
    'Checklist',
    ...drinksChecklistItems(draft.house).map((item) => `${draft.checks[item.id] ? 'Ready' : 'Still open'}: ${item.label}`),
    '',
    'Saved stops',
  ];
  if (draft.spotIds.length === 0) lines.push('None saved yet.');
  else if (visible.length === 0) lines.push('No saved stops in this filter.');
  else {
    for (const item of visible) {
      lines.push(item.name, item.area, item.detail, item.corridors[draft.house], item.url, '');
    }
  }
  lines.push('', 'Group note', draft.note.trim() || 'None');
  return lines.join('\n');
}

function ways(river: string, ranch: string, lindon: string, together: string): Record<DrinksHouseScope, string> {
  return { river, ranch, lindon, together };
}

function spot(seed: Omit<UtahDrinksSpot, 'url'>): UtahDrinksSpot {
  return { ...seed, url: drinksMapsSearchUrl(seed.query) };
}

function isDrinksSeason(value: unknown): value is DrinksSeason {
  return value === 'winter' || value === 'spring' || value === 'summer' || value === 'autumn';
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

function normalizeSpotIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const wanted = new Set(value.filter((id): id is string => typeof id === 'string'));
  return UTAH_DRINKS_SPOTS.filter((item) => wanted.has(item.id)).map((item) => item.id);
}

function normalizeChecks(house: DrinksHouseScope, value: unknown): DrinksChecks {
  const record = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  return {
    driver: record.driver === true,
    physicalId: record.physicalId === true,
    sundayDabs: record.sundayDabs === true,
    unbreakableDrinkware: house !== 'lindon' && record.unbreakableDrinkware === true,
  };
}

function savedVisibleSpots(draft: DrinksDraft): UtahDrinksSpot[] {
  const visible = new Set(drinksSpotsFor(draft.style, draft.category).map((item) => item.id));
  return UTAH_DRINKS_SPOTS.filter((item) => draft.spotIds.includes(item.id) && visible.has(item.id));
}

function drinksSharedCopy(): string {
  return [
    DRINKS_GUIDE_EYEBROW,
    DRINKS_GUIDE_TITLE,
    DRINKS_GUIDE_LEDE,
    DRINKS_BAC_TITLE,
    DRINKS_BAC_NOTICE,
    DRINKS_DABS_TITLE,
    DRINKS_DABS_NOTICE,
    DRINKS_COPY_LABEL,
    DRINKS_RESET_LABEL,
    DRINKS_MAP_LABEL,
    DRINKS_NOTE_LABEL,
    DRINKS_SHEET_LABEL,
    DRINKS_NOTE_PLACEHOLDER,
    DRINKS_SHEET_HEADING,
    ...DRINKS_SEASONS.map((season) => `${DRINKS_SEASON_LABEL[season]}\n${DRINKS_SEASON_NOTE[season]}`),
    ...DRINKS_STYLES.map((style) => `${DRINKS_STYLE_LABEL[style]}\n${DRINKS_STYLE_NOTE[style]}`),
    ...DRINKS_CATEGORY_FILTERS.map((category) => DRINKS_CATEGORY_LABEL[category]),
    ...DRINKS_AGE_ACCESS.map((age) => DRINKS_AGE_LABEL[age]),
    ...UTAH_DRINKS_SPOTS.flatMap((item) => [item.name, item.area, item.detail, item.query, item.url]),
  ].join('\n');
}

function withoutPublishedStayClocks(text: string): string {
  let next = text;
  for (const id of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(id);
    next = next.split(`${STAY_NAME[id]} check-in ${stay.checkIn}`).join(`${STAY_NAME[id]} check-in`);
    next = next.split(`Check-out ${stay.checkOut}`).join('Check-out');
    const quiet = quietHoursSentence(id);
    if (quiet) next = next.split(quiet).join(' ');
  }
  return next;
}

function amenityPhrases(house: DrinksHouseScope): string[] {
  return [...WRONG_AMENITY[house]].sort((left, right) => right.length - left.length);
}

function amenityPattern(house: DrinksHouseScope, flags: string): RegExp {
  const body = amenityPhrases(house).map(escapeRegExp).join('|');
  return new RegExp(`\\b(?:${body})\\b`, flags);
}

function escapeRegExp(phrase: string): string {
  return phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function pricePattern(): RegExp {
  const dollar = `\\${String.fromCharCode(36)}`;
  return new RegExp(
    `${dollar}\\s?\\d[\\d,]*(?:\\.\\d{2})?|\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*(?:dollars|usd)\\b|\\busd\\s*\\d[\\d,]*(?:\\.\\d{2})?\\b`,
    'gi',
  );
}

function phonePattern(): RegExp {
  return /(?:\+?1[\s.-]?)?(?:\(\s*)?(?:801|435|385)(?:\s*\))?(?:[\s.-]*\d){7}\b|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/gi;
}

function secretPattern(): RegExp {
  return /\b(?:door|gate|entry|pin)\s+codes?\b(?:\s*(?:is|:|#)?\s*[A-Za-z0-9-]{2,16})?|\bwi-?fi\b(?:\s+passwords?)?(?:\s*(?:is|:)?\s*\S+)?|\bpasswords?\b(?:\s*(?:is|:)?\s*\S+)?|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
}

function bookingPattern(): RegExp {
  return /\b(?:book\s+now|instantly\s+book|instant\s+booking|pay\s+now|we\s+will\s+charge)\b/gi;
}

function ratingPattern(): RegExp {
  return /\b(?:rated\s+)?\d(?:\.\d)?\s*stars?(?:\s+ratings?)?\b|\brated\s+\d(?:\.\d)?\b|\b\d(?:\.\d)?\s*\/\s*5\b|\bstar\s+ratings?\b/gi;
}

function clockPattern(): RegExp {
  return /\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)?\b|\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)\b|\b(?:opens|closes)\s+at\b|\bopen\s+(?:daily|at|from|until)\b/gi;
}

function addressPattern(): RegExp {
  return /\b\d{1,6}\s+(?:[A-Za-z]+\s+){1,3}(?:street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|circle|cir|court|ct)\b/gi;
}

function abvPattern(): RegExp {
  return /\b\d+(?:\.\d+)?%\s*ABV\b|\bABV\s*\d/gi;
}

function assertDrinksCopy(): void {
  const ids = new Set<string>();
  for (const item of UTAH_DRINKS_SPOTS) {
    if (ids.has(item.id)) throw new Error(`Duplicate drinks spot ${item.id}`);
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
  const shared = drinksSharedCopy();
  const sharedHits = drinksCopyViolations(shared);
  if (sharedHits.length > 0) throw new Error(`Shared drinks copy failed: ${sharedHits.join(', ')}`);
  for (const house of DRINKS_HOUSES) {
    const sharedLeaks = drinksAmenityLeaks(house, shared);
    if (sharedLeaks.length > 0) throw new Error(`Shared drinks copy failed for ${house}: ${sharedLeaks.join(', ')}`);
    const text = drinksHousePublicCopy(house);
    const hits = [...drinksCopyViolations(text), ...drinksAmenityLeaks(house, text)];
    if (hits.length > 0) throw new Error(`Utah drinks guide copy failed for ${house}: ${hits.join(', ')}`);
  }
  const zeroProof = drinksSpotsFor('zero_proof_only', 'all');
  if (zeroProof.some((item) => item.ageAccess === 'twenty_one_plus_only')) {
    throw new Error('Zero-proof list still includes a 21+ only stop');
  }
  if (!zeroProof.some((item) => item.id === 'strap-tank')) throw new Error('Strap Tank should stay on the zero-proof list');
  if (zeroProof.some((item) => item.id === 'high-west' || item.id === 'offset-bier' || item.id === 'heber-valley-brewing')) {
    throw new Error('21+ tasting stops leaked into zero-proof');
  }
}

assertDrinksCopy();
