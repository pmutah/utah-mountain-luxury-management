/**
 * Owner par-stock and restock list for River, Ranch, and Lindon.
 *
 * Pars are refill levels, not a count of what is on the shelf and not a price.
 * On hand stays null until the owner counts it. Hot tub and sauna supplies follow
 * the published house text: River has both, Ranch has the pergola hot tub only,
 * and Lindon has neither.
 *
 * A partner session passes `hideLindon`. Those saves leave Lindon rows on disk
 * in `uml-restock-inventory-v1` and omit them from counts, the supply run list,
 * and exports.
 */
import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';

export const RESTOCK_STORAGE_KEY = 'uml-restock-inventory-v1';

export const RESTOCK_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type RestockHouseId = (typeof RESTOCK_HOUSES)[number];

export const RESTOCK_CATEGORIES = [
  'kitchen_coffee',
  'bath_linens',
  'paper_cleaning',
  'safety_batteries',
  'spa_water',
  'seasonal_entry',
] as const;
export type RestockCategory = (typeof RESTOCK_CATEGORIES)[number];

export const STOCK_STATUSES = ['uncounted', 'out', 'low', 'stocked'] as const;
export type StockStatus = (typeof STOCK_STATUSES)[number];

export const STATUS_FILTERS = ['all', 'needs_restock', 'out', 'low', 'uncounted', 'stocked'] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export const HOUSE_LABEL: Record<RestockHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<RestockHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const CATEGORY_LABEL: Record<RestockCategory, string> = {
  kitchen_coffee: 'Kitchen and coffee',
  bath_linens: 'Bath and linens',
  paper_cleaning: 'Paper and cleaning',
  safety_batteries: 'Safety batteries',
  spa_water: 'Spa water',
  seasonal_entry: 'Seasonal entry',
};

export const STATUS_LABEL: Record<StockStatus, string> = {
  uncounted: 'Uncounted',
  out: 'Out',
  low: 'Low',
  stocked: 'Stocked',
};

export const FILTER_LABEL: Record<StatusFilter, string> = {
  all: 'All',
  needs_restock: 'Needs restock',
  out: 'Out',
  low: 'Low',
  uncounted: 'Uncounted',
  stocked: 'Stocked',
};

export type RestockItem = {
  id: string;
  house: RestockHouseId;
  category: RestockCategory;
  name: string;
  unit: string;
  parQty: number;
  onHand: number | null;
  note: string;
  custom: boolean;
  grounds: string;
};

export type RestockState = {
  version: 1;
  items: RestockItem[];
};

export type RestockRow = {
  id: string;
  house: RestockHouseId;
  houseLabel: string;
  category: RestockCategory;
  categoryLabel: string;
  name: string;
  unit: string;
  parQty: number;
  onHand: number | null;
  needed: number | null;
  status: StockStatus;
  note: string;
  custom: boolean;
  grounds: string;
};

export type RestockQuery = {
  hideLindon?: boolean;
  house?: RestockHouseId | 'all';
  category?: RestockCategory | 'all';
  status?: StatusFilter;
};

export type RestockCounts = {
  items: number;
  uncounted: number;
  out: number;
  low: number;
  stocked: number;
  needsRestock: number;
  unitsNeeded: number;
};

/** `window.localStorage` satisfies this. Tests can pass an in-memory store. */
export type RestockStore = Pick<Storage, 'getItem' | 'setItem'>;

export type RestockRefusal = 'hidden' | 'not_applicable' | 'not_custom' | 'missing' | 'invalid';

export type RestockResult =
  | { ok: true; state: RestockState; id: string }
  | { ok: false; reason: RestockRefusal; state: RestockState };

export type CustomItemInput = {
  house: RestockHouseId;
  category: RestockCategory;
  name: string;
  unit?: string;
  parQty: number;
  note?: string;
};

type AmenityFlags = { hotTub: boolean; sauna: boolean; linens: boolean };

type SpaKind = 'hot_tub' | 'sauna';
type SeasonKind = 'canyon' | 'valley';

type Seed = {
  slug: string;
  category: RestockCategory;
  name: string;
  unit: string;
  par: Record<RestockHouseId, number>;
  grounds: Record<RestockHouseId, string>;
  spa?: SpaKind;
  season?: SeasonKind;
  linens?: boolean;
};

const NOTE_SCAN = 600;
const NOTE_LIMIT = 280;
const NAME_LIMIT = 80;
const UNIT_LIMIT = 24;
const PAR_MAX = 99;
const ON_HAND_MAX = 500;
const DASH = ' \u2014 ';

const HOUSE_INDEX: Record<RestockHouseId, number> = { river: 0, ranch: 1, lindon: 2 };

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b(?:801|435)-\d{3}-\d{4}\b/g,
  /\b\d{3}[.\s-]\d{2}[.\s-]\d{4}\b/g,
  /\b(?:door|lock|gate|entry)\s*codes?\s*(?:is|of|:|=)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{2,16}\b/gi,
  /\b(?:wi-?fi|wifi|wireless)(?:\s+[a-z0-9_-]+){0,3}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode)\s*(?:is|:|=)\s*\S+/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\$/g,
];

/**
 * Editorial pars. A zero means the supply is not stocked at that house.
 * These are refill targets. They are not on-hand counts and they are not prices.
 */
const SEEDS: readonly Seed[] = [
  {
    slug: 'coffee-beans',
    category: 'kitchen_coffee',
    name: 'Coffee beans',
    unit: 'bag',
    par: { river: 4, ranch: 2, lindon: 2 },
    grounds: {
      river: 'Two kitchens.',
      ranch: 'Coffee maker.',
      lindon: 'Coffee and tea station.',
    },
  },
  {
    slug: 'coffee-filters',
    category: 'kitchen_coffee',
    name: 'Coffee filters',
    unit: 'box',
    par: { river: 2, ranch: 1, lindon: 1 },
    grounds: {
      river: 'Two kitchens.',
      ranch: 'Coffee maker.',
      lindon: 'Coffee and tea station.',
    },
  },
  {
    slug: 'dish-pods',
    category: 'kitchen_coffee',
    name: 'Dish pods',
    unit: 'box',
    par: { river: 2, ranch: 1, lindon: 1 },
    grounds: {
      river: 'Two kitchens.',
      ranch: 'Dishwasher.',
      lindon: 'Full kitchen.',
    },
  },
  {
    slug: 'hand-soap',
    category: 'bath_linens',
    name: 'Luxury hand soap refills',
    unit: 'bottle',
    par: { river: 4, ranch: 3, lindon: 2 },
    grounds: {
      river: 'Soap for the baths.',
      ranch: 'Soap for the baths.',
      lindon: 'Soap for the baths.',
    },
  },
  {
    slug: 'body-soap',
    category: 'bath_linens',
    name: 'Luxury body soap refills',
    unit: 'bottle',
    par: { river: 4, ranch: 3, lindon: 2 },
    grounds: {
      river: 'Soap for the baths.',
      ranch: 'Soap for the baths.',
      lindon: 'Soap for the baths.',
    },
  },
  {
    slug: 'bath-towels',
    category: 'bath_linens',
    name: 'Bath towel sets',
    unit: 'set',
    par: { river: 8, ranch: 6, lindon: 0 },
    linens: true,
    grounds: {
      river: 'Linens and towels.',
      ranch: 'Linens and towels.',
      lindon: '',
    },
  },
  {
    slug: 'trash-bags',
    category: 'paper_cleaning',
    name: 'Trash bags',
    unit: 'box',
    par: { river: 3, ranch: 2, lindon: 1 },
    grounds: {
      river: 'Take kitchen trash to the outside bins.',
      ranch: 'Take kitchen trash to the outside bins.',
      lindon: 'Take kitchen trash to the outside bins.',
    },
  },
  {
    slug: 'paper-towels',
    category: 'paper_cleaning',
    name: 'Paper towels',
    unit: 'roll',
    par: { river: 12, ranch: 8, lindon: 6 },
    grounds: {
      river: 'Paper towels for the kitchens and baths.',
      ranch: 'Paper towels for the kitchen and baths.',
      lindon: 'Paper towels for the kitchen and baths.',
    },
  },
  {
    slug: 'bath-tissue',
    category: 'paper_cleaning',
    name: 'Bath tissue',
    unit: 'roll',
    par: { river: 24, ranch: 16, lindon: 8 },
    grounds: {
      river: 'Only toilet paper goes in the toilets.',
      ranch: 'Bath tissue for the house.',
      lindon: 'Bath tissue for the house.',
    },
  },
  {
    slug: 'laundry-detergent',
    category: 'paper_cleaning',
    name: 'Laundry detergent',
    unit: 'bottle',
    par: { river: 2, ranch: 1, lindon: 1 },
    grounds: {
      river: 'Washer and dryer.',
      ranch: 'Washer and dryer.',
      lindon: 'Washer and dryer.',
    },
  },
  {
    slug: 'aa-batteries',
    category: 'safety_batteries',
    name: 'AA batteries for smart locks',
    unit: 'cell',
    par: { river: 16, ranch: 8, lindon: 8 },
    grounds: {
      river: 'The lock resets for the next guests.',
      ranch: 'The lock resets for the next guests.',
      lindon: 'The lock resets for the next guests.',
    },
  },
  {
    slug: 'nine-volt-batteries',
    category: 'safety_batteries',
    name: '9V batteries for smoke and CO detectors',
    unit: 'cell',
    par: { river: 6, ranch: 4, lindon: 2 },
    grounds: {
      river: 'Smoke and carbon monoxide detectors.',
      ranch: 'Smoke and carbon monoxide detectors.',
      lindon: 'Smoke and carbon monoxide detectors.',
    },
  },
  {
    slug: 'hot-tub-test-strips',
    category: 'spa_water',
    name: 'Hot tub test strips',
    unit: 'bottle',
    par: { river: 1, ranch: 1, lindon: 0 },
    spa: 'hot_tub',
    grounds: {
      river: 'Hot tub.',
      ranch: 'Hot tub under a pergola.',
      lindon: '',
    },
  },
  {
    slug: 'hot-tub-sanitizer',
    category: 'spa_water',
    name: 'Hot tub sanitizer',
    unit: 'bottle',
    par: { river: 1, ranch: 1, lindon: 0 },
    spa: 'hot_tub',
    grounds: {
      river: 'Hot tub.',
      ranch: 'Hot tub under a pergola.',
      lindon: '',
    },
  },
  {
    slug: 'sauna-cedar',
    category: 'spa_water',
    name: 'Barrel sauna cedar',
    unit: 'pack',
    par: { river: 1, ranch: 0, lindon: 0 },
    spa: 'sauna',
    grounds: {
      river: 'Barrel sauna.',
      ranch: '',
      lindon: '',
    },
  },
  {
    slug: 'sauna-thermometer',
    category: 'spa_water',
    name: 'Barrel sauna thermometer',
    unit: 'each',
    par: { river: 1, ranch: 0, lindon: 0 },
    spa: 'sauna',
    grounds: {
      river: 'Barrel sauna.',
      ranch: '',
      lindon: '',
    },
  },
  {
    slug: 'canyon-ice-melt',
    category: 'seasonal_entry',
    name: 'Canyon ice melt',
    unit: 'bag',
    par: { river: 2, ranch: 1, lindon: 0 },
    season: 'canyon',
    grounds: {
      river: 'The canyon road can ice up at night.',
      ranch: 'A short drive to the Provo Canyon mouth.',
      lindon: '',
    },
  },
  {
    slug: 'boot-tray-care',
    category: 'seasonal_entry',
    name: 'Boot tray care',
    unit: 'set',
    par: { river: 2, ranch: 1, lindon: 0 },
    season: 'canyon',
    grounds: {
      river: 'Winter arrivals on the canyon road.',
      ranch: 'Boot trays for winter canyon arrivals.',
      lindon: '',
    },
  },
  {
    slug: 'sidewalk-ice-melt',
    category: 'seasonal_entry',
    name: 'Sidewalk ice melt',
    unit: 'bag',
    par: { river: 0, ranch: 0, lindon: 1 },
    season: 'valley',
    grounds: {
      river: '',
      ranch: '',
      lindon: 'Valley sidewalks in Lindon.',
    },
  },
  {
    slug: 'patio-yard-care',
    category: 'seasonal_entry',
    name: 'Patio and yard care',
    unit: 'kit',
    par: { river: 0, ranch: 0, lindon: 1 },
    season: 'valley',
    grounds: {
      river: '',
      ranch: '',
      lindon: 'Fenced yard.',
    },
  },
];

const SLUG_ORDER = SEEDS.map((seed) => seed.slug);
const SEED_BY_SLUG = new Map(SEEDS.map((seed) => [seed.slug, seed]));

function isHouse(value: unknown): value is RestockHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isCategory(value: unknown): value is RestockCategory {
  return (
    value === 'kitchen_coffee' ||
    value === 'bath_linens' ||
    value === 'paper_cleaning' ||
    value === 'safety_batteries' ||
    value === 'spa_water' ||
    value === 'seasonal_entry'
  );
}

function isFilter(value: unknown): value is StatusFilter {
  return (
    value === 'all' ||
    value === 'needs_restock' ||
    value === 'out' ||
    value === 'low' ||
    value === 'uncounted' ||
    value === 'stocked'
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Published listing and stay-guide text. City names in the arrival line are not amenities. */
function publishedBlob(house: RestockHouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.checkout,
  ]
    .join('\n')
    .toLowerCase();
}

function amenityFlags(house: RestockHouseId): AmenityFlags {
  const blob = publishedBlob(house);
  return {
    hotTub: /\bhot tub\b/.test(blob),
    sauna: /\bsauna\b/.test(blob),
    linens: /\blinens\b/.test(blob),
  };
}

const PUBLISHED: Record<RestockHouseId, AmenityFlags> = {
  river: amenityFlags('river'),
  ranch: amenityFlags('ranch'),
  lindon: amenityFlags('lindon'),
};

export function publishesHotTub(house: RestockHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].hotTub;
}

export function publishesSauna(house: RestockHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].sauna;
}

export function publishesLinens(house: RestockHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].linens;
}

export function visibleHouses(hideLindon = false): RestockHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...RESTOCK_HOUSES];
}

export function categoryApplies(house: RestockHouseId, category: RestockCategory): boolean {
  if (!isHouse(house) || !isCategory(category)) return false;
  if (category === 'spa_water') return PUBLISHED[house].hotTub || PUBLISHED[house].sauna;
  return true;
}

function seedApplies(house: RestockHouseId, seed: Seed): boolean {
  if (!Number.isInteger(seed.par[house]) || seed.par[house] < 1) return false;
  if (seed.spa === 'hot_tub' && !PUBLISHED[house].hotTub) return false;
  if (seed.spa === 'sauna' && !PUBLISHED[house].sauna) return false;
  if (seed.linens && !PUBLISHED[house].linens) return false;
  if (seed.season === 'canyon' && house === 'lindon') return false;
  if (seed.season === 'valley' && house !== 'lindon') return false;
  if (seed.category === 'spa_water' && !categoryApplies(house, 'spa_water')) return false;
  return true;
}

function mentionsSauna(text: string): boolean {
  return /\bsaunas?\b/i.test(text);
}

function mentionsHotTub(text: string): boolean {
  return /\bhot tubs?\b/i.test(text);
}

function amenityForbidden(house: RestockHouseId, text: string): boolean {
  if (!publishesSauna(house) && mentionsSauna(text)) return true;
  if (!publishesHotTub(house) && mentionsHotTub(text)) return true;
  return false;
}

function tidy(text: string, limit: number): string {
  return text
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, (_match, punct: string) => punct)
    .trim()
    .slice(0, limit);
}

/** Drop door codes, Wi-Fi passwords, SSNs, 801- and 435- numbers, and dollar amounts. */
export function scrubRestockNote(raw: string, house?: RestockHouseId, limit = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  const flat = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NOTE_SCAN);
  if (!flat) return '';
  let next = flat;
  for (const pattern of SECRET_PATTERNS) next = next.replace(pattern, '[removed]');
  if (house && isHouse(house)) {
    if (!publishesSauna(house)) next = next.replace(/\bsaunas?\b/gi, '[removed]');
    if (!publishesHotTub(house)) next = next.replace(/\bhot tubs?\b/gi, '[removed]');
  }
  return tidy(next, limit);
}

export function restockCopyIsClean(text: string): boolean {
  if (typeof text !== 'string' || text.includes('$')) return false;
  if (/\b(?:801|435)-\d{3}-\d{4}\b/.test(text)) return false;
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(text)) return false;
  if (/\bdoor\s*codes?\b/i.test(text)) return false;
  if (/\b(?:wi-?fi|wifi)\s+password\b/i.test(text)) return false;
  if (/\bpassword\s*(?:is|:|=)/i.test(text)) return false;
  return true;
}

function integerIn(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) return null;
  return value;
}

function houseOfId(id: string): RestockHouseId | null {
  const custom = /^custom-(river|ranch|lindon)-\d+$/.exec(id);
  const customHouse = custom?.[1];
  if (isHouse(customHouse)) return customHouse;
  const catalog = /^(river|ranch|lindon):[a-z0-9-]+$/.exec(id);
  const catalogHouse = catalog?.[1];
  if (isHouse(catalogHouse)) return catalogHouse;
  return null;
}

function catalogId(house: RestockHouseId, slug: string): string {
  return `${house}:${slug}`;
}

function itemRank(item: RestockItem): number {
  if (item.custom) return 10_000;
  const slug = item.id.startsWith(`${item.house}:`) ? item.id.slice(item.house.length + 1) : '';
  const index = SLUG_ORDER.indexOf(slug);
  return index < 0 ? 9_000 : index;
}

/** null is uncounted and buys nothing. Zero is out for the full par. */
export function stockStatus(onHand: number | null, parQty: number): StockStatus {
  if (onHand == null) return 'uncounted';
  if (onHand === 0) return 'out';
  if (onHand < parQty) return 'low';
  return 'stocked';
}

/** null when the shelf has not been counted. Otherwise the units still needed to reach par. */
export function qtyNeeded(onHand: number | null, parQty: number): number | null {
  if (onHand == null) return null;
  if (onHand <= 0) return parQty;
  if (onHand < parQty) return parQty - onHand;
  return 0;
}

function blankCatalogItem(house: RestockHouseId, seed: Seed): RestockItem {
  return {
    id: catalogId(house, seed.slug),
    house,
    category: seed.category,
    name: seed.name,
    unit: seed.unit,
    parQty: seed.par[house],
    onHand: null,
    note: '',
    custom: false,
    grounds: seed.grounds[house],
  };
}

function parseOnHand(value: unknown): number | null {
  if (value == null) return null;
  return integerIn(value, 0, ON_HAND_MAX);
}

function parseOverride(value: unknown): { id: string; parQty: number; onHand: number | null; note: string } | null {
  if (!isRecord(value) || value.custom === true || typeof value.id !== 'string') return null;
  const house = houseOfId(value.id);
  if (!house || !value.id.startsWith(`${house}:`)) return null;
  const slug = value.id.slice(house.length + 1);
  const seed = SEED_BY_SLUG.get(slug);
  if (!seed || !seedApplies(house, seed)) return null;
  const parQty = integerIn(value.parQty, 1, PAR_MAX) ?? seed.par[house];
  const onHand = parseOnHand(value.onHand);
  const note = typeof value.note === 'string' ? scrubRestockNote(value.note, house) : '';
  return { id: value.id, parQty, onHand, note };
}

function parseCustom(value: unknown): RestockItem | null {
  if (!isRecord(value) || value.custom !== true) return null;
  if (typeof value.id !== 'string' || !isHouse(value.house) || !isCategory(value.category)) return null;
  if (houseOfId(value.id) !== value.house) return null;
  if (!categoryApplies(value.house, value.category)) return null;
  const name = typeof value.name === 'string' ? scrubRestockNote(value.name, value.house, NAME_LIMIT) : '';
  const unit = typeof value.unit === 'string' ? scrubRestockNote(value.unit, value.house, UNIT_LIMIT) : '';
  const grounds = typeof value.grounds === 'string' ? scrubRestockNote(value.grounds, value.house) : '';
  const note = typeof value.note === 'string' ? scrubRestockNote(value.note, value.house) : '';
  const parQty = integerIn(value.parQty, 1, PAR_MAX);
  if (!name || name.length < 2 || !unit || parQty == null) return null;
  if (amenityForbidden(value.house, `${name} ${unit} ${grounds}`)) return null;
  return {
    id: value.id,
    house: value.house,
    category: value.category,
    name,
    unit,
    parQty,
    onHand: parseOnHand(value.onHand),
    note,
    custom: true,
    grounds: grounds || 'Custom supply.',
  };
}

function overlayItem(item: RestockItem, over: { parQty: number; onHand: number | null; note: string } | undefined): RestockItem {
  if (!over) return item;
  return { ...item, parQty: over.parQty, onHand: over.onHand, note: over.note };
}

export function projectInventory(state: RestockState, opts?: { hideLindon?: boolean }): RestockState {
  const houses = new Set(visibleHouses(opts?.hideLindon === true));
  const overrides = new Map<string, { parQty: number; onHand: number | null; note: string }>();
  const customs: RestockItem[] = [];
  const seenCustom = new Set<string>();
  for (const entry of state.items ?? []) {
    const custom = parseCustom(entry);
    if (custom) {
      if (seenCustom.has(custom.id)) continue;
      seenCustom.add(custom.id);
      customs.push(custom);
      continue;
    }
    const over = parseOverride(entry);
    if (over) overrides.set(over.id, over);
  }
  const items: RestockItem[] = [];
  for (const house of RESTOCK_HOUSES) {
    if (!houses.has(house)) continue;
    for (const seed of SEEDS) {
      if (!seedApplies(house, seed)) continue;
      const id = catalogId(house, seed.slug);
      items.push(overlayItem(blankCatalogItem(house, seed), overrides.get(id)));
    }
    for (const custom of customs) {
      if (custom.house === house) items.push(custom);
    }
  }
  items.sort(
    (a, b) =>
      HOUSE_INDEX[a.house] - HOUSE_INDEX[b.house] ||
      RESTOCK_CATEGORIES.indexOf(a.category) - RESTOCK_CATEGORIES.indexOf(b.category) ||
      itemRank(a) - itemRank(b) ||
      a.name.localeCompare(b.name),
  );
  return { version: 1, items };
}

export function emptyInventory(): RestockState {
  return projectInventory({ version: 1, items: [] });
}

export function catalogItems(opts?: { hideLindon?: boolean }): RestockItem[] {
  return emptyInventory().items.filter((item) => !item.custom && (opts?.hideLindon !== true || item.house !== 'lindon'));
}

function fail(state: RestockState, reason: RestockRefusal): RestockResult {
  return { ok: false, reason, state };
}

function hiddenHouse(id: string, opts?: { hideLindon?: boolean }): boolean {
  return opts?.hideLindon === true && houseOfId(id) === 'lindon';
}

function updateItem(
  state: RestockState,
  id: string,
  opts: { hideLindon?: boolean } | undefined,
  change: (item: RestockItem) => RestockItem | RestockRefusal,
): RestockResult {
  if (hiddenHouse(id, opts)) return fail(state, 'hidden');
  const base = projectInventory(state, { hideLindon: opts?.hideLindon === true });
  const current = base.items.find((item) => item.id === id);
  if (!current) return fail(state, 'missing');
  const changed = change(current);
  if (typeof changed === 'string') return fail(state, changed);
  return {
    ok: true,
    id,
    state: { version: 1, items: base.items.map((item) => (item.id === id ? changed : item)) },
  };
}

export function setOnHand(
  state: RestockState,
  id: string,
  onHand: number | null,
  opts?: { hideLindon?: boolean },
): RestockResult {
  if (onHand != null && integerIn(onHand, 0, ON_HAND_MAX) == null) return fail(state, 'invalid');
  return updateItem(state, id, opts, (item) => ({ ...item, onHand }));
}

export function adjustOnHand(
  state: RestockState,
  id: string,
  delta: number,
  opts?: { hideLindon?: boolean },
): RestockResult {
  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > ON_HAND_MAX) return fail(state, 'invalid');
  if (hiddenHouse(id, opts)) return fail(state, 'hidden');
  const base = projectInventory(state, { hideLindon: opts?.hideLindon === true });
  const current = base.items.find((item) => item.id === id);
  if (!current) return fail(state, 'missing');
  const counted = current.onHand == null ? (delta > 0 ? delta : 0) : current.onHand + delta;
  const onHand = Math.min(ON_HAND_MAX, Math.max(0, counted));
  return {
    ok: true,
    id,
    state: { version: 1, items: base.items.map((item) => (item.id === id ? { ...item, onHand } : item)) },
  };
}

export function setParQty(
  state: RestockState,
  id: string,
  parQty: number,
  opts?: { hideLindon?: boolean },
): RestockResult {
  if (integerIn(parQty, 1, PAR_MAX) == null) return fail(state, 'invalid');
  return updateItem(state, id, opts, (item) => ({ ...item, parQty }));
}

export function setItemNote(
  state: RestockState,
  id: string,
  note: string,
  opts?: { hideLindon?: boolean },
): RestockResult {
  return updateItem(state, id, opts, (item) => ({ ...item, note: scrubRestockNote(note, item.house) }));
}

export function restockToPar(state: RestockState, id: string, opts?: { hideLindon?: boolean }): RestockResult {
  return updateItem(state, id, opts, (item) => ({ ...item, onHand: item.parQty }));
}

function nextCustomId(items: readonly RestockItem[], house: RestockHouseId): string {
  const used = new Set(items.map((item) => item.id));
  let n = 1;
  while (used.has(`custom-${house}-${n}`)) n += 1;
  return `custom-${house}-${n}`;
}

export function addCustomItem(
  state: RestockState,
  input: CustomItemInput,
  opts?: { hideLindon?: boolean },
): RestockResult {
  if (!isHouse(input.house) || !isCategory(input.category)) return fail(state, 'invalid');
  if (opts?.hideLindon === true && input.house === 'lindon') return fail(state, 'hidden');
  if (!categoryApplies(input.house, input.category)) return fail(state, 'not_applicable');
  const rawName = typeof input.name === 'string' ? input.name : '';
  const rawUnit = typeof input.unit === 'string' && input.unit.trim() ? input.unit : 'each';
  if (amenityForbidden(input.house, `${rawName} ${rawUnit}`)) return fail(state, 'not_applicable');
  const name = scrubRestockNote(rawName, input.house, NAME_LIMIT);
  const unit = scrubRestockNote(rawUnit, input.house, UNIT_LIMIT);
  const note = scrubRestockNote(input.note ?? '', input.house);
  if (name.length < 2 || unit.length < 1) return fail(state, 'invalid');
  if (integerIn(input.parQty, 1, PAR_MAX) == null) return fail(state, 'invalid');
  if (amenityForbidden(input.house, `${name} ${unit}`)) return fail(state, 'not_applicable');
  const base = projectInventory(state, { hideLindon: opts?.hideLindon === true });
  const id = nextCustomId(base.items, input.house);
  const item: RestockItem = {
    id,
    house: input.house,
    category: input.category,
    name,
    unit,
    parQty: input.parQty,
    onHand: null,
    note,
    custom: true,
    grounds: 'Custom supply.',
  };
  return { ok: true, id, state: projectInventory({ version: 1, items: [...base.items, item] }, opts) };
}

export function removeCustomItem(state: RestockState, id: string, opts?: { hideLindon?: boolean }): RestockResult {
  if (hiddenHouse(id, opts)) return fail(state, 'hidden');
  const base = projectInventory(state, { hideLindon: opts?.hideLindon === true });
  const current = base.items.find((item) => item.id === id);
  if (!current) return fail(state, 'missing');
  if (!current.custom) return fail(state, 'not_custom');
  return { ok: true, id, state: { version: 1, items: base.items.filter((item) => item.id !== id) } };
}

function selectedHouse(query: RestockQuery): RestockHouseId | 'all' | 'none' {
  if (query.hideLindon === true && query.house === 'lindon') return 'none';
  if (!query.house || query.house === 'all') return 'all';
  if (!isHouse(query.house)) return 'all';
  return query.house;
}

function selectedCategory(query: RestockQuery): RestockCategory | 'all' {
  if (!query.category || query.category === 'all') return 'all';
  if (!isCategory(query.category)) return 'all';
  return query.category;
}

function selectedStatus(query: RestockQuery): StatusFilter {
  if (!query.status || !isFilter(query.status)) return 'all';
  return query.status;
}

function statusMatches(status: StockStatus, filter: StatusFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'needs_restock') return status === 'out' || status === 'low';
  return status === filter;
}

function toRow(item: RestockItem): RestockRow {
  const needed = qtyNeeded(item.onHand, item.parQty);
  return {
    id: item.id,
    house: item.house,
    houseLabel: HOUSE_LABEL[item.house],
    category: item.category,
    categoryLabel: CATEGORY_LABEL[item.category],
    name: item.name,
    unit: item.unit,
    parQty: item.parQty,
    onHand: item.onHand,
    needed,
    status: stockStatus(item.onHand, item.parQty),
    note: item.note,
    custom: item.custom,
    grounds: item.grounds,
  };
}

export function restockRows(state: RestockState, query: RestockQuery = {}): RestockRow[] {
  const picked = selectedHouse(query);
  if (picked === 'none') return [];
  const category = selectedCategory(query);
  const status = selectedStatus(query);
  const houses = new Set(visibleHouses(query.hideLindon === true));
  const rows: RestockRow[] = [];
  for (const item of projectInventory(state, { hideLindon: query.hideLindon === true }).items) {
    if (!houses.has(item.house)) continue;
    if (picked !== 'all' && item.house !== picked) continue;
    if (category !== 'all' && item.category !== category) continue;
    const row = toRow(item);
    if (!statusMatches(row.status, status)) continue;
    rows.push(row);
  }
  return rows;
}

export function restockCounts(rows: readonly RestockRow[]): RestockCounts {
  const counts: RestockCounts = {
    items: rows.length,
    uncounted: 0,
    out: 0,
    low: 0,
    stocked: 0,
    needsRestock: 0,
    unitsNeeded: 0,
  };
  for (const row of rows) {
    counts[row.status] += 1;
    if (row.needed != null && row.needed > 0) {
      counts.needsRestock += 1;
      counts.unitsNeeded += row.needed;
    }
  }
  return counts;
}

function withUnit(qty: number, unit: string): string {
  const clean = unit.trim() || 'each';
  if (clean.toLowerCase() === 'each') return `${qty} each`;
  if (qty === 1) return `${qty} ${clean}`;
  if (/(?:s|x|z|ch|sh)$/i.test(clean)) return `${qty} ${clean}es`;
  return `${qty} ${clean}s`;
}

/**
 * Shopping list for the selected houses and categories.
 * The status chip is ignored: the list is every counted item still under par,
 * with the exact units to buy. Uncounted rows stay off the list.
 */
export function supplyRunList(state: RestockState, query: RestockQuery = {}): string {
  const scope: RestockQuery = {
    hideLindon: query.hideLindon,
    house: query.house,
    category: query.category,
    status: 'all',
  };
  const buy = restockRows(state, { ...scope, status: 'needs_restock' });
  const counts = restockCounts(restockRows(state, scope));
  const lines = ['Utah Mountain Luxury', 'Supply Run List', ''];
  if (buy.length === 0) {
    lines.push('Nothing is below par in this view.');
  } else {
    let lastHouse: RestockHouseId | null = null;
    let lastCategory: RestockCategory | null = null;
    for (const row of buy) {
      if (row.house !== lastHouse) {
        if (lastHouse) lines.push('');
        lines.push(row.houseLabel);
        lastHouse = row.house;
        lastCategory = null;
      }
      if (row.category !== lastCategory) {
        lines.push(row.categoryLabel);
        lastCategory = row.category;
      }
      lines.push(`${row.name}${DASH}${withUnit(row.needed ?? 0, row.unit)}`);
    }
  }
  lines.push('');
  lines.push(`Out: ${counts.out}`);
  lines.push(`Low: ${counts.low}`);
  lines.push(`Uncounted: ${counts.uncounted}`);
  lines.push(`Units to buy: ${counts.unitsNeeded}`);
  return `${lines.join('\n')}\n`;
}

function csvCell(value: string): string {
  const risky = /^[=+\-@\t\r]/.test(value);
  const text = risky ? `'${value}` : value;
  if (risky || /[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function exportRestockCsv(state: RestockState, query: RestockQuery = {}): string {
  const lines = ['house,category,name,unit,par_qty,on_hand,needed,status,custom,note'];
  for (const row of restockRows(state, query)) {
    lines.push(
      [
        row.house,
        row.category,
        row.name,
        row.unit,
        String(row.parQty),
        row.onHand == null ? '' : String(row.onHand),
        row.needed == null ? '' : String(row.needed),
        row.status,
        row.custom ? 'yes' : 'no',
        row.note,
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return `${lines.join('\n')}\n`;
}

export function exportRestockJson(state: RestockState, query: RestockQuery = {}): string {
  const rows = restockRows(state, query);
  const picked = selectedHouse(query);
  const body = {
    version: 1 as const,
    partnerView: query.hideLindon === true,
    house: picked === 'none' || picked === 'all' ? 'all' : picked,
    category: selectedCategory(query),
    status: selectedStatus(query),
    counts: restockCounts(rows),
    rows,
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

function parseState(raw: string | null): RestockState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.items)) return null;
    const items: RestockItem[] = [];
    for (const entry of parsed.items) {
      const custom = parseCustom(entry);
      if (custom) {
        items.push(custom);
        continue;
      }
      const over = parseOverride(entry);
      if (!over || !isRecord(entry) || !isHouse(entry.house)) continue;
      const seedSlug = over.id.slice(entry.house.length + 1);
      const seed = SEED_BY_SLUG.get(seedSlug);
      if (!seed) continue;
      items.push(overlayItem(blankCatalogItem(entry.house, seed), over));
    }
    return { version: 1, items };
  } catch {
    return null;
  }
}

function readRaw(store: RestockStore): string | null {
  try {
    return store.getItem(RESTOCK_STORAGE_KEY);
  } catch {
    return null;
  }
}

function isLindonRow(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && value.house === 'lindon';
}

/** Lindon objects copied from disk as stored, including extra keys the owner file already had. */
function rawLindonItems(raw: string | null): Record<string, unknown>[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.items)) return [];
    return parsed.items.filter(isLindonRow).map((row) => ({ ...row }));
  } catch {
    return [];
  }
}

export function loadInventory(store: RestockStore, opts?: { hideLindon?: boolean }): RestockState {
  return projectInventory(parseState(readRaw(store)) ?? { version: 1, items: [] }, opts);
}

export function saveInventory(store: RestockStore, state: RestockState, opts?: { hideLindon?: boolean }): void {
  const hide = opts?.hideLindon === true;
  const filled = projectInventory(state, { hideLindon: hide });
  const items: unknown[] = hide ? [...filled.items, ...rawLindonItems(readRaw(store))] : filled.items;
  try {
    store.setItem(RESTOCK_STORAGE_KEY, JSON.stringify({ version: 1, items }));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}

function assertCatalogHonest(): void {
  for (const item of emptyInventory().items) {
    const text = `${item.name}\n${item.grounds}\n${item.unit}\n${item.note}`;
    if (!restockCopyIsClean(text)) throw new Error(`restock catalog copy is not clean for ${item.id}`);
    if (item.onHand !== null) throw new Error(`restock catalog invented a count for ${item.id}`);
    if (!Number.isInteger(item.parQty) || item.parQty < 1) throw new Error(`restock catalog par for ${item.id}`);
    if (item.house === 'lindon' && (item.category === 'spa_water' || /\b(?:sauna|hot tub)\b/i.test(text))) {
      throw new Error('lindon spa supply leak');
    }
    if (item.house === 'ranch' && /\bsauna\b/i.test(text)) throw new Error('ranch sauna supply leak');
    if (item.house !== 'lindon' && item.category === 'seasonal_entry' && /\bsidewalk\b/i.test(item.name)) {
      throw new Error('valley sidewalk supply leaked onto a canyon house');
    }
    if (item.house === 'lindon' && item.category === 'seasonal_entry' && /\bcanyon\b/i.test(text)) {
      throw new Error('canyon entry supply leaked onto lindon');
    }
  }
}

assertCatalogHonest();
