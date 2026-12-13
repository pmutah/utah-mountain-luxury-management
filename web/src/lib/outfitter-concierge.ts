import { houseStay } from './house-stay';
import type { HouseId } from './market/types';

/**
 * Concierge planning wish list for Provo Canyon, Sundance, Deer Creek, and Utah Valley.
 * Partners confirm dates after an inquiry. This module never quotes a price or holds a time.
 */

export const OUTFITTER_CONCIERGE_EVENT = 'uml:open-concierge';

export const OUTFITTER_MAX_NIGHTS = 28;

/** Used only when the house name is not Ranch, River, or Lindon. */
export const OUTFITTER_UNSCOPED_GUEST_CAP = 40;

export const OUTFITTER_HONESTY =
  'This is a concierge planning wish list. Nora coordinates it with local Utah Valley, Provo Canyon, and Sundance partners after your dates are confirmed. Nothing on this list holds a time, and this page does not take payment.';

export const GROCERY_RATES = {
  eggsPerGuestNight: 2,
  fruitPerGuestNight: 1,
  yogurtPerGuestNight: 1,
  breadSlicesPerGuestNight: 2,
  barsPerGuestNight: 1,
  trailHandfulsPerGuestNight: 1,
  waterBottlesPerGuest: 1,
  coffeeCupsPerGuestNight: 2,
  creamSplashesPerGuestNight: 1,
  proteinPerGuestGrillNight: 1,
  bunsPerGuestGrillNight: 1,
  saladPerGuestGrillNight: 1,
  grahamPerGuestSmoresNight: 2,
  marshmallowsPerGuestSmoresNight: 2,
  chocolatePerGuestSmoresNight: 1,
  coffeeCupsPerBag: 16,
  slicesPerLoaf: 16,
  handfulsPerBag: 8,
  splashesPerCarton: 12,
  eggsPerDozen: 12,
} as const;

export type OutfitterCategory = 'culinary' | 'winter' | 'water' | 'mountain';

export type OutfitterTab = OutfitterCategory | 'all' | 'grocery';

export type OutfitterExperience = {
  id: string;
  category: OutfitterCategory;
  title: string;
  area: string;
  summary: string;
  coordination: string;
};

export type GroceryGroup = 'breakfast' | 'snacks' | 'coffee' | 'grill' | 'smores';

export type GroceryLine = {
  id: string;
  group: GroceryGroup;
  label: string;
  count: number;
  unit: string;
  pack: string | null;
  detail: string;
};

export type GroceryPlan = {
  house: HouseId | null;
  guests: number;
  nights: number;
  sleeps: number | null;
  clamped: boolean;
  clampNote: string | null;
  intro: string;
  fireNote: string;
  lines: GroceryLine[];
};

export type OutfitterBriefOptions = {
  /** When set, only these grocery line ids are included, in plan order. */
  groceryIds?: readonly string[];
};

export const OUTFITTER_CATEGORY_LABEL: Record<OutfitterCategory, string> = {
  culinary: 'Chef and kitchen',
  winter: 'Winter',
  water: 'Water',
  mountain: 'Mountain',
};

export const GROCERY_GROUP_LABEL: Record<GroceryGroup, string> = {
  breakfast: 'Breakfasts',
  snacks: 'Snacks',
  coffee: 'Coffee',
  grill: 'Grill nights',
  smores: "S'mores",
};

export const OUTFITTER_TABS: readonly { id: OutfitterTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'culinary', label: 'Chef and kitchen' },
  { id: 'winter', label: 'Winter' },
  { id: 'water', label: 'Water' },
  { id: 'mountain', label: 'Mountain' },
  { id: 'grocery', label: 'Grocery list' },
];

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const GROUP_ORDER: Record<HouseId, readonly GroceryGroup[]> = {
  river: ['coffee', 'breakfast', 'snacks', 'smores', 'grill'],
  ranch: ['grill', 'smores', 'breakfast', 'snacks', 'coffee'],
  lindon: ['snacks', 'breakfast', 'coffee', 'grill', 'smores'],
};

const NEUTRAL_GROUPS: readonly GroceryGroup[] = ['breakfast', 'snacks', 'coffee', 'grill', 'smores'];

export const OUTFITTER_CATALOG: readonly OutfitterExperience[] = [
  {
    id: 'private-chef',
    category: 'culinary',
    title: 'Private Chef Dinner',
    area: 'Utah Valley and Provo Canyon',
    summary: 'A private chef dinner at the house, planned around your party and any foods you avoid.',
    coordination:
      'Nora asks a local chef after your dates are confirmed. The chef confirms the menu and the evening with you. This wish list does not hold a date.',
  },
  {
    id: 'harmons-grocery',
    category: 'culinary',
    title: 'Harmons Grocery Pre-Stocking Checklist',
    area: 'Harmons at Riverwoods, or Orem',
    summary:
      'A practical shopping list for breakfasts, snacks, coffee, grill nights, and s\'mores, sized to your party and your nights.',
    coordination:
      'After your dates are confirmed, take this list to Harmons. You choose who shops. This page does not place a grocery order.',
  },
  {
    id: 'espresso-pastry',
    category: 'culinary',
    title: 'Morning Espresso & Pastry Drop',
    area: 'Lindon and Provo bakeries',
    summary:
      'A first-morning request for espresso and pastries, often from a Lindon bakery such as Eliane when they are open.',
    coordination: 'The shop confirms the morning after Nora asks. This is a wish, not a standing order.',
  },
  {
    id: 'pergola-bbq',
    category: 'culinary',
    title: 'Pergola BBQ Night',
    area: 'The Ranch House',
    summary:
      'A grill night under the Ranch pergola. The grocery list sizes proteins, buns, and salad for the nights you want the grill.',
    coordination:
      'After your dates are confirmed, this is the Ranch grill, using the house grill when it is free for your party. It does not hire a caterer unless you also add Private Chef Dinner.',
  },
  {
    id: 'family-game-night',
    category: 'culinary',
    title: 'Family Game Night',
    area: 'The Ranch House',
    summary: 'A stay-in evening after supper, with games at the table instead of a drive down the canyon.',
    coordination:
      'After your dates are confirmed, Nora can say which games are already at the house and which ones to pack. Nothing is delivered unless you ask and someone confirms.',
  },
  {
    id: 'sundance-ski-fit',
    category: 'winter',
    title: 'Sundance Ski & Snowboard Fitting',
    area: 'Sundance Mountain Resort',
    summary: 'A fitting for skis or snowboards at Sundance, the home mountain above Provo Canyon.',
    coordination:
      'After your dates are confirmed, Nora can ask what the rental shop is running. The resort confirms any fitting on its own calendar.',
  },
  {
    id: 'backcountry-snowshoe',
    category: 'winter',
    title: 'Guided Backcountry/Snowshoeing',
    area: 'Provo Canyon and Sundance',
    summary: 'A guided snowshoe or mellow winter walk. Weather and terrain decide the day.',
    coordination: 'A local guide confirms the route only after your dates are set. No trail is promised in advance.',
  },
  {
    id: 'sauna-cold-plunge',
    category: 'winter',
    title: 'Après-Ski Sauna & Cold-Plunge Ritual',
    area: 'River House barrel sauna',
    summary:
      'The River House has a barrel sauna on site. A cold plunge is a separate idea and is never assumed, because the Provo River runs cold and fast.',
    coordination:
      'After your dates are confirmed, Nora notes the sauna wish. From the Ranch or the Lindon House this is a canyon wish, not an amenity at those houses.',
  },
  {
    id: 'provo-fly-fishing',
    category: 'water',
    title: 'Provo River Guided Fly-Fishing',
    area: 'Provo River',
    summary:
      'Time with a fly-fishing guide on the Provo River. The river passes the River House and is a drive up the canyon from Lindon and the Ranch.',
    coordination:
      'A Utah fishing license is required. The guide and the license are arranged after dates are confirmed. Water conditions can change the day.',
  },
  {
    id: 'vivian-rafting',
    category: 'water',
    title: 'Vivian Park Rafting & Tubing',
    area: 'Vivian Park, Provo Canyon',
    summary:
      'Seasonal tubing and rafting that finishes at Vivian Park. High Country Adventure is the local operator named in the house guide.',
    coordination:
      'Spring runoff can close tubing. Nora asks the operator only after your dates are confirmed. The operator decides the day.',
  },
  {
    id: 'deer-creek-charter',
    category: 'water',
    title: 'Deer Creek Wake-Surf / Pontoon Charter',
    area: 'Deer Creek Reservoir',
    summary:
      'A summer wish for a wake-surf session or a pontoon on Deer Creek. It is a short drive above the River House and a longer drive from Lindon and the Ranch.',
    coordination:
      'After your dates are confirmed, a charter operator can say whether a boat and the weather line up. This list does not hold a boat.',
  },
  {
    id: 'lindon-aquatics',
    category: 'water',
    title: 'Lindon Aquatics Day Pass Planning',
    area: 'Lindon Aquatics Center',
    summary: 'A plan for a public swim day at the Lindon Aquatics Center, closest to the Lindon House and an easy hop from the Ranch.',
    coordination:
      'After your dates are confirmed, Nora can look up the public schedule with you. The city sets hours and pass rules. Passes come from the city, not from this page.',
  },
  {
    id: 'utah-lake',
    category: 'water',
    title: 'Utah Lake Paddle Plan',
    area: 'Utah Lake',
    summary: 'A shoreline walk or a paddle on Utah Lake, a short drive from the Lindon House. Afternoon wind is common.',
    coordination:
      'Gear, if you want it, is confirmed by a shore outfitter after you inquire. This list does not hold equipment.',
  },
  {
    id: 'parkway-ebikes',
    category: 'mountain',
    title: 'Provo River Parkway E-Bikes',
    area: 'Provo River Parkway',
    summary:
      'E-bikes for the paved parkway. It starts at Vivian Park for the River House and runs toward Utah Lake for a valley start.',
    coordination: 'A local shop confirms how many bikes it can spare after you inquire. Counts are not held by this list.',
  },
  {
    id: 'sundance-zipline',
    category: 'mountain',
    title: 'Sundance Zipline & Scenic Lift',
    area: 'Sundance Mountain Resort',
    summary: 'The zipline and the scenic lift at Sundance, when the resort is running them.',
    coordination: 'The resort sets the days. Nora asks what is operating after your dates are confirmed.',
  },
  {
    id: 'alpine-loop-photo',
    category: 'mountain',
    title: 'Alpine Loop Guided Photo Tour',
    area: 'Alpine Loop',
    summary: 'A guided photo drive over the Alpine Loop while the road is open. The loop closes in winter.',
    coordination:
      'A guide or photographer confirms the outing only after dates are set. A closed road means a different plan.',
  },
  {
    id: 'horseback',
    category: 'mountain',
    title: 'Horseback Riding',
    area: 'Utah Valley and Sundance',
    summary: 'A horseback outing with a local stable for riders who want an hour in the hills.',
    coordination:
      'The stable confirms horses and rider counts after Nora sends your dates. Rider counts have to match the party you list.',
  },
];

/** Lower index leads the wish list for that house. */
const HOUSE_ORDER: Record<HouseId, readonly string[]> = {
  river: [
    'provo-fly-fishing',
    'sauna-cold-plunge',
    'parkway-ebikes',
    'vivian-rafting',
    'sundance-ski-fit',
    'backcountry-snowshoe',
    'deer-creek-charter',
    'sundance-zipline',
    'harmons-grocery',
    'private-chef',
    'espresso-pastry',
    'alpine-loop-photo',
    'horseback',
    'pergola-bbq',
    'family-game-night',
    'utah-lake',
    'lindon-aquatics',
  ],
  ranch: [
    'pergola-bbq',
    'family-game-night',
    'harmons-grocery',
    'private-chef',
    'espresso-pastry',
    'horseback',
    'alpine-loop-photo',
    'sundance-ski-fit',
    'sundance-zipline',
    'parkway-ebikes',
    'deer-creek-charter',
    'backcountry-snowshoe',
    'vivian-rafting',
    'provo-fly-fishing',
    'sauna-cold-plunge',
    'lindon-aquatics',
    'utah-lake',
  ],
  lindon: [
    'lindon-aquatics',
    'utah-lake',
    'harmons-grocery',
    'private-chef',
    'espresso-pastry',
    'family-game-night',
    'horseback',
    'alpine-loop-photo',
    'parkway-ebikes',
    'deer-creek-charter',
    'sundance-ski-fit',
    'sundance-zipline',
    'pergola-bbq',
    'backcountry-snowshoe',
    'vivian-rafting',
    'provo-fly-fishing',
    'sauna-cold-plunge',
  ],
};

const DOLLAR = String.fromCharCode(36);
const BOOK_NOW = new RegExp(['book', 'now'].join('\\s+'), 'i');
const INSTANTLY_BOOK = new RegExp(['instantly', 'book'].join('\\s+'), 'i');
const PAY_NOW = new RegExp(['pay', 'now'].join('\\s+'), 'i');

type GroceryParty = {
  house: HouseId | null;
  guests: number;
  nights: number;
  grillNights: number;
  smoresNights: number;
};

type GroceryTemplate = {
  id: string;
  group: GroceryGroup;
  label: string;
  unit: string;
  detail: (party: GroceryParty) => string;
  count: (party: GroceryParty) => number;
  pack: (count: number) => string | null;
};

export function houseLabel(house: HouseId): string {
  return HOUSE_LABEL[house];
}

export function resolveOutfitterHouse(houseName: string): HouseId | null {
  const text = houseName.trim().toLowerCase();
  if (text.includes('ranch')) return 'ranch';
  if (text.includes('lindon')) return 'lindon';
  if (text.includes('river house') || text === 'river' || /\briver\b/.test(text)) {
    if (text.includes('riverwood')) return null;
    return 'river';
  }
  return null;
}

export function filterExperiences(
  house: HouseId,
  category: OutfitterCategory | 'all' = 'all',
): OutfitterExperience[] {
  const order = HOUSE_ORDER[house];
  return OUTFITTER_CATALOG.filter((item) => category === 'all' || item.category === category)
    .slice()
    .sort((a, b) => orderIndex(order, a.id) - orderIndex(order, b.id));
}

export function plannedGrillNights(house: HouseId, nights: number): number {
  const safe = safeNights(nights);
  if (house === 'ranch') return safe;
  if (house === 'river') return Math.max(1, Math.ceil(safe / 2));
  return Math.max(1, Math.ceil(safe / 3));
}

export function plannedSmoresNights(house: HouseId, nights: number): number {
  const safe = safeNights(nights);
  if (house === 'lindon') return Math.max(1, Math.ceil(safe / 4));
  return Math.max(1, Math.ceil(safe / 2));
}

export function groceryList(house: HouseId, guests: number, nights: number): GroceryPlan {
  return buildGrocery(house, guests, nights);
}

export function formatOutfitterBrief(
  houseName: string,
  selectedIds: readonly string[],
  guests: number,
  nights: number,
  options?: OutfitterBriefOptions,
): string {
  const name = houseName.trim() || 'Your house';
  const house = resolveOutfitterHouse(name);
  const plan = buildGrocery(house, guests, nights);
  const picked = selectedExperiences(house, selectedIds);
  const lines: string[] = ['Concierge wish list', `House: ${name}`, partySentence(plan)];
  if (house) {
    const stay = houseStay(house);
    lines.push(`Arrive ${stay.checkIn}. Depart ${stay.checkOut}.`);
  }
  lines.push(plan.intro, '', OUTFITTER_HONESTY, '', 'Experiences');
  if (picked.length === 0) {
    lines.push('No experiences selected yet.');
  } else {
    for (const item of picked) {
      lines.push(`- ${item.title}. ${item.summary} ${item.coordination}`);
    }
  }
  lines.push('', 'Harmons grocery list', plan.fireNote);
  const grocery = selectGrocery(plan.lines, options?.groceryIds);
  if (grocery.length === 0) {
    lines.push('No grocery lines kept.');
  } else {
    let group: GroceryGroup | null = null;
    for (const line of grocery) {
      if (line.group !== group) {
        group = line.group;
        lines.push(GROCERY_GROUP_LABEL[line.group]);
      }
      lines.push(`- ${line.label}: ${amountText(line)}. ${line.detail}`);
    }
  }
  lines.push('', 'Paste this into your reserve note or a family group text.');
  return lines.join('\n');
}

export function outfitterNoraPrompt(
  houseName: string,
  selectedIds: readonly string[],
  guests: number,
  nights: number,
  options?: OutfitterBriefOptions,
): string {
  return [
    'Please help plan this wish list with local Utah Valley, Provo Canyon, and Sundance partners after dates are confirmed. Do not invent prices or claim a time is held.',
    '',
    formatOutfitterBrief(houseName, selectedIds, guests, nights, options),
  ].join('\n');
}

export function outfitterConciergeEvent(prompt: string): CustomEvent<{ prompt: string }> {
  return new CustomEvent(OUTFITTER_CONCIERGE_EVENT, { detail: { prompt } });
}

export function outfitterViolations(text: string): string[] {
  const found: string[] = [];
  if (hasPriceMark(text)) found.push('dollar');
  if (BOOK_NOW.test(text)) found.push('book-now');
  if (INSTANTLY_BOOK.test(text)) found.push('instantly-book');
  if (PAY_NOW.test(text)) found.push('pay-now');
  if (hasPhoneNumber(text)) found.push('phone');
  if (hasSecret(text)) found.push('secret');
  return found;
}

export function outfitterPublicCopy(): string {
  const chunks: string[] = [OUTFITTER_HONESTY];
  for (const item of OUTFITTER_CATALOG) {
    chunks.push(item.title, item.area, item.summary, item.coordination, item.category);
  }
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const label = houseLabel(house);
    chunks.push(label);
    for (const nights of [1, 5]) {
      for (const guestCount of [1, 6]) {
        const plan = groceryList(house, guestCount, nights);
        chunks.push(plan.intro, plan.fireNote, plan.clampNote ?? '');
        for (const line of plan.lines) {
          chunks.push(line.label, line.unit, line.detail, line.pack ?? '', String(line.count), amountText(line));
        }
      }
    }
    const ids = OUTFITTER_CATALOG.map((item) => item.id);
    chunks.push(formatOutfitterBrief(label, ids, 6, 4));
    chunks.push(outfitterNoraPrompt(label, ['private-chef'], 6, 4));
  }
  chunks.push(formatOutfitterBrief('Somewhere else', ['horseback'], 3, 2));
  chunks.push(formatOutfitterBrief('The Lindon House', [], 80, 90));
  return chunks.join('\n');
}

export function amountText(line: Pick<GroceryLine, 'count' | 'unit' | 'pack'>): string {
  const base = `${line.count} ${line.unit}`;
  return line.pack ? `${base} (${line.pack})` : base;
}

function orderIndex(order: readonly string[], id: string): number {
  const index = order.indexOf(id);
  return index === -1 ? order.length + 1 : index;
}

function safeNights(nights: number): number {
  if (!Number.isFinite(nights)) return 1;
  return Math.min(OUTFITTER_MAX_NIGHTS, Math.max(1, Math.round(nights)));
}

function selectedExperiences(house: HouseId | null, selectedIds: readonly string[]): OutfitterExperience[] {
  const wanted = new Set(selectedIds);
  const ordered = house ? filterExperiences(house, 'all') : [...OUTFITTER_CATALOG];
  return ordered.filter((item) => wanted.has(item.id));
}

function selectGrocery(lines: readonly GroceryLine[], ids: readonly string[] | undefined): GroceryLine[] {
  if (!ids) return [...lines];
  const wanted = new Set(ids);
  return lines.filter((line) => wanted.has(line.id));
}

function partySentence(plan: GroceryPlan): string {
  const guestWord = plan.guests === 1 ? 'guest' : 'guests';
  const nightWord = plan.nights === 1 ? 'night' : 'nights';
  const base = `Party: ${plan.guests} ${guestWord}, ${plan.nights} ${nightWord}.`;
  return plan.clampNote ? `${base} ${plan.clampNote}` : base;
}

/** A template placeholder is not a price. Any other dollar mark is. */
function hasPriceMark(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] !== DOLLAR) continue;
    if (text[i + 1] === '{') continue;
    return true;
  }
  return false;
}

function hasPhoneNumber(text: string): boolean {
  const chunks = text.match(/\d[\d().\-\s]{8,}\d/g);
  if (!chunks) return false;
  return chunks.some((chunk) => chunk.replace(/\D/g, '').length >= 10);
}

function hasSecret(text: string): boolean {
  const compact = text.toLowerCase();
  const needles = [
    ['pass', 'word'].join(''),
    ['pass', 'code'].join(''),
    ['door', 'code'].join(' '),
    ['door', 'code'].join(''),
    ['wi', 'fi'].join(''),
    ['wi-', 'fi'].join(''),
  ];
  return needles.some((needle) => compact.includes(needle));
}

function pluralPack(count: number, size: number, singular: string, pluralForm: string): string {
  const packs = Math.max(1, Math.ceil(count / size));
  return `${packs} ${packs === 1 ? singular : pluralForm}`;
}

function eggPack(count: number): string | null {
  if (count < GROCERY_RATES.eggsPerDozen) return null;
  const dozen = Math.floor(count / GROCERY_RATES.eggsPerDozen);
  const extra = count % GROCERY_RATES.eggsPerDozen;
  if (extra === 0) return `${dozen} dozen`;
  return `${dozen} dozen plus ${extra} eggs`;
}

function arrivalSentence(house: HouseId): string {
  const arrival = houseStay(house).arrival.trim();
  return outfitterViolations(arrival).length === 0 ? arrival : '';
}

function groceryIntro(house: HouseId | null): string {
  const shop = 'Shop Harmons at Riverwoods in Provo, or a full grocery in Orem.';
  if (house === null) {
    return `The house name is not one of our houses, so this list is not tied to a published sleep count. ${shop}`;
  }
  const arrival = arrivalSentence(house);
  if (house === 'river') {
    return `${shop} Buy it before the canyon drive. ${arrival}`.trim();
  }
  if (house === 'ranch') {
    return `${shop} Grill nights assume the Ranch pergola. ${arrival}`.trim();
  }
  return `${shop} The Lindon House is in town, so the canyon kit stays lighter. ${arrival}`.trim();
}

function fireSentence(house: HouseId | null): string {
  if (house === null) return "S'mores are picnic sweets unless you have a legal, safe fire.";
  if (house === 'lindon') {
    return "S'mores are picnic sweets unless you have a legal, safe fire. Do not assume a fire pit at the Lindon House.";
  }
  return 'Ask Nora whether the fire pit and wood bin are ready for your dates. Do not assume a wood delivery.';
}

function clampParty(
  rawGuests: number,
  rawNights: number,
  maxGuests: number,
  sleeps: number | null,
): { guests: number; nights: number; clampNote: string | null } {
  const roundedGuests = Number.isFinite(rawGuests) ? Math.round(rawGuests) : null;
  const roundedNights = Number.isFinite(rawNights) ? Math.round(rawNights) : null;
  const guests = Math.min(maxGuests, Math.max(1, roundedGuests ?? 1));
  const nights = Math.min(OUTFITTER_MAX_NIGHTS, Math.max(1, roundedNights ?? 1));
  const guestChanged = roundedGuests === null || roundedGuests !== guests;
  const nightChanged = roundedNights === null || roundedNights !== nights;
  if (!guestChanged && !nightChanged) return { guests, nights, clampNote: null };
  const bits: string[] = [];
  if (guestChanged && sleeps !== null) {
    bits.push(
      `Requested guests were brought in line with what this house sleeps (${sleeps}), so the list uses ${guests}.`,
    );
  } else if (guestChanged) {
    bits.push(`Guest count was adjusted to ${guests} for this list.`);
  }
  if (nightChanged) bits.push(`Nights were adjusted to ${nights}.`);
  return { guests, nights, clampNote: bits.join(' ') };
}

const GROCERY_TEMPLATES: readonly GroceryTemplate[] = [
  {
    id: 'eggs',
    group: 'breakfast',
    label: 'Eggs',
    unit: 'eggs',
    detail: () => 'Two eggs per guest each morning.',
    count: (party) => party.guests * party.nights * GROCERY_RATES.eggsPerGuestNight,
    pack: eggPack,
  },
  {
    id: 'fruit',
    group: 'breakfast',
    label: 'Fruit',
    unit: 'pieces',
    detail: () => 'One piece of fruit per guest each morning.',
    count: (party) => party.guests * party.nights * GROCERY_RATES.fruitPerGuestNight,
    pack: () => null,
  },
  {
    id: 'yogurt',
    group: 'breakfast',
    label: 'Yogurt',
    unit: 'cups',
    detail: () => 'One cup per guest each morning.',
    count: (party) => party.guests * party.nights * GROCERY_RATES.yogurtPerGuestNight,
    pack: () => null,
  },
  {
    id: 'bread',
    group: 'breakfast',
    label: 'Bread',
    unit: 'slices',
    detail: () => 'Toast or sandwiches, two slices per guest each day.',
    count: (party) => party.guests * party.nights * GROCERY_RATES.breadSlicesPerGuestNight,
    pack: (count) => pluralPack(count, GROCERY_RATES.slicesPerLoaf, 'loaf', 'loaves'),
  },
  {
    id: 'bars',
    group: 'snacks',
    label: 'Granola bars',
    unit: 'bars',
    detail: () => 'One bar per guest each day for the car, the parkway, or the pool bag.',
    count: (party) => party.guests * party.nights * GROCERY_RATES.barsPerGuestNight,
    pack: () => null,
  },
  {
    id: 'trail-mix',
    group: 'snacks',
    label: 'Trail mix',
    unit: 'handfuls',
    detail: () => 'One handful per guest each day.',
    count: (party) => party.guests * party.nights * GROCERY_RATES.trailHandfulsPerGuestNight,
    pack: (count) => pluralPack(count, GROCERY_RATES.handfulsPerBag, 'bag', 'bags'),
  },
  {
    id: 'water',
    group: 'snacks',
    label: 'Extra water bottles',
    unit: 'bottles',
    detail: (party) =>
      party.house === 'river'
        ? 'Optional. Vivian Park has little shopping, so buy these in the valley only if you want bottles beyond the tap.'
        : 'Optional bottles if you want them beyond the house tap.',
    count: (party) => party.guests * GROCERY_RATES.waterBottlesPerGuest,
    pack: () => null,
  },
  {
    id: 'coffee',
    group: 'coffee',
    label: 'Coffee',
    unit: 'cups',
    detail: () => 'Two cups per guest each day. Bags are a shopping hint, not a brand.',
    count: (party) => party.guests * party.nights * GROCERY_RATES.coffeeCupsPerGuestNight,
    pack: (count) => pluralPack(count, GROCERY_RATES.coffeeCupsPerBag, 'bag', 'bags'),
  },
  {
    id: 'cream',
    group: 'coffee',
    label: 'Cream or oat milk',
    unit: 'splashes',
    detail: () => 'One splash per guest each day for coffee.',
    count: (party) => party.guests * party.nights * GROCERY_RATES.creamSplashesPerGuestNight,
    pack: (count) => pluralPack(count, GROCERY_RATES.splashesPerCarton, 'carton', 'cartons'),
  },
  {
    id: 'grill-protein',
    group: 'grill',
    label: 'Grill protein',
    unit: 'portions',
    detail: (party) =>
      party.house === 'ranch'
        ? 'One portion per guest for each night, sized for the pergola grill.'
        : 'One portion per guest for each planned grill night.',
    count: (party) => party.guests * party.grillNights * GROCERY_RATES.proteinPerGuestGrillNight,
    pack: () => null,
  },
  {
    id: 'buns',
    group: 'grill',
    label: 'Buns',
    unit: 'buns',
    detail: () => 'One bun per grill portion.',
    count: (party) => party.guests * party.grillNights * GROCERY_RATES.bunsPerGuestGrillNight,
    pack: () => null,
  },
  {
    id: 'salad',
    group: 'grill',
    label: 'Grill salad',
    unit: 'servings',
    detail: () => 'One salad serving per guest on each grill night.',
    count: (party) => party.guests * party.grillNights * GROCERY_RATES.saladPerGuestGrillNight,
    pack: () => null,
  },
  {
    id: 'graham',
    group: 'smores',
    label: 'Graham crackers',
    unit: 'crackers',
    detail: () => "Two crackers per guest on each s'mores night.",
    count: (party) => party.guests * party.smoresNights * GROCERY_RATES.grahamPerGuestSmoresNight,
    pack: () => null,
  },
  {
    id: 'marshmallow',
    group: 'smores',
    label: 'Marshmallows',
    unit: 'marshmallows',
    detail: () => "Two marshmallows per guest on each s'mores night.",
    count: (party) => party.guests * party.smoresNights * GROCERY_RATES.marshmallowsPerGuestSmoresNight,
    pack: () => null,
  },
  {
    id: 'chocolate',
    group: 'smores',
    label: 'Chocolate',
    unit: 'squares',
    detail: () => "One square per guest on each s'mores night.",
    count: (party) => party.guests * party.smoresNights * GROCERY_RATES.chocolatePerGuestSmoresNight,
    pack: () => null,
  },
];

function looseGrillNights(nights: number): number {
  return Math.max(1, Math.ceil(safeNights(nights) / 3));
}

function looseSmoresNights(nights: number): number {
  return Math.max(1, Math.ceil(safeNights(nights) / 2));
}

function buildGrocery(house: HouseId | null, rawGuests: number, rawNights: number): GroceryPlan {
  const sleeps = house ? houseStay(house).sleeps : null;
  const maxGuests = sleeps ?? OUTFITTER_UNSCOPED_GUEST_CAP;
  const clamped = clampParty(rawGuests, rawNights, maxGuests, sleeps);
  const grillNights = house ? plannedGrillNights(house, clamped.nights) : looseGrillNights(clamped.nights);
  const smoresNights = house ? plannedSmoresNights(house, clamped.nights) : looseSmoresNights(clamped.nights);
  const party: GroceryParty = {
    house,
    guests: clamped.guests,
    nights: clamped.nights,
    grillNights,
    smoresNights,
  };
  const order = house ? GROUP_ORDER[house] : NEUTRAL_GROUPS;
  const lines = GROCERY_TEMPLATES.map((template) => {
    const count = template.count(party);
    return {
      id: template.id,
      group: template.group,
      label: template.label,
      count,
      unit: template.unit,
      pack: template.pack(count),
      detail: template.detail(party),
    };
  }).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || templateIndex(a.id) - templateIndex(b.id));

  return {
    house,
    guests: clamped.guests,
    nights: clamped.nights,
    sleeps,
    clamped: clamped.clampNote !== null,
    clampNote: clamped.clampNote,
    intro: groceryIntro(house),
    fireNote: fireSentence(house),
    lines,
  };
}

function templateIndex(id: string): number {
  return GROCERY_TEMPLATES.findIndex((template) => template.id === id);
}
