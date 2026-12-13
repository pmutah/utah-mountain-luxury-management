import { houseProfile } from './house-catalog';
import { houseRules } from './house-rules';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';

/**
 * Family grocery, gear, and carpool list.
 *
 * "Already waiting" rows are amenity lines copied from `house-catalog`. Care notes and canyon
 * sentences are copied from `house-rules` and the guest guide in `house-stay` (arrival, notes,
 * nearby). A house that does not publish a piece of gear does not grow one here.
 *
 * The plan stays in a `gc1` hash. Nothing is written to a server.
 */

const LEAK_SOURCE = [
  'door\\s*codes?',
  'wi-?fi',
  'passwords?',
  '\\b\\d{3}[-.\\s]?\\d{3}[-.\\s]?\\d{4}\\b',
  'book\\s+now',
  'instantly\\s+book',
  'pay\\s+now',
  '\\$\\s?\\d+',
].join('|');

const MAX_CUSTOM = 16;
const MAX_SEGMENTS = 80;
const NAME_MAX = 32;
const LABEL_MAX = 72;

export type ChecklistSeason = 'winter' | 'spring' | 'summer' | 'fall';
export type ChecklistHouse = HouseId | 'together';
export type ChecklistCategory = 'already-at-house' | 'groceries' | 'mountain-gear' | 'carpool';
export type ChecklistFilterId = ChecklistCategory | 'all';

export type ChecklistItem = {
  id: string;
  label: string;
  category: ChecklistCategory;
  note: string;
  claimedBy: string;
  claimed: boolean;
  packed: boolean;
  custom: boolean;
  /** Exact amenity line. Set only for gear the house publishes. */
  source?: string;
  /** House that published the amenity, when the row is house-specific. */
  atHouse?: HouseId;
};

export type ChecklistState = {
  version: 1;
  house: ChecklistHouse;
  season: ChecklistSeason;
  category: ChecklistFilterId;
  items: ChecklistItem[];
};

export type ChecklistCounts = {
  total: number;
  claimed: number;
  packed: number;
  open: number;
};

type BringCategory = Exclude<ChecklistCategory, 'already-at-house'>;

type GearRule = {
  id: string;
  match: RegExp;
};

const GEAR: readonly GearRule[] = [
  { id: 'pack-n-play', match: /pack\s*['\u2019]?\s*n\s*play/i },
  { id: 'high-chair', match: /\bhigh chair\b/i },
  { id: 'linens', match: /\blinens and towels\b/i },
  { id: 'laundry', match: /\bwasher and dryer\b/i },
  { id: 'hot-tub', match: /\bhot tub\b/i },
  { id: 'sauna', match: /\bsauna\b/i },
  { id: 'ev', match: /\bev chargers?\b/i },
  { id: 'fire-pit', match: /\bfire pit\b/i },
  { id: 'fireplace', match: /\bfireplace\b/i },
  { id: 'pool', match: /\bpool table\b/i },
  { id: 'arcade', match: /\barcade\b/i },
  { id: 'theater', match: /\btheater seating\b/i },
  { id: 'coffee', match: /\bcoffee\b/i },
  { id: 'grill', match: /\bbarbecue grill\b/i },
  { id: 'game-garage', match: /\bgame garage\b/i },
  { id: 'yard', match: /\bfenced yard\b/i },
  { id: 'patio', match: /\bpatio furniture\b/i },
  { id: 'kitchen', match: /\bkitchens?\b/i },
  { id: 'dining', match: /\bdining\b/i },
];

const HOUSE_CODE: Record<ChecklistHouse, string> = {
  river: 'r',
  ranch: 'a',
  lindon: 'l',
  together: 't',
};

const SEASON_CODE: Record<ChecklistSeason, string> = {
  winter: 'w',
  spring: 'p',
  summer: 'u',
  fall: 'f',
};

const FILTER_CODE: Record<ChecklistFilterId, string> = {
  all: 'a',
  'already-at-house': 'h',
  groceries: 'g',
  'mountain-gear': 'm',
  carpool: 'o',
};

const BRING_CODE: Record<BringCategory, string> = {
  groceries: 'g',
  'mountain-gear': 'm',
  carpool: 'o',
};

export const CHECKLIST_HOUSE_OPTIONS: readonly { id: ChecklistHouse; label: string }[] = [
  { id: 'together', label: 'Ranch + River' },
  { id: 'river', label: 'River House' },
  { id: 'ranch', label: 'Ranch House' },
  { id: 'lindon', label: 'Lindon House' },
];

export const CHECKLIST_SEASON_OPTIONS: readonly { id: ChecklistSeason; label: string }[] = [
  { id: 'winter', label: 'Winter' },
  { id: 'spring', label: 'Spring' },
  { id: 'summer', label: 'Summer' },
  { id: 'fall', label: 'Fall' },
];

export const CHECKLIST_CATEGORY_OPTIONS: readonly { id: ChecklistFilterId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'already-at-house', label: 'Already at the house' },
  { id: 'groceries', label: 'Groceries' },
  { id: 'mountain-gear', label: 'Mountain gear' },
  { id: 'carpool', label: 'Carpool' },
];

function leakPattern(flags: string): RegExp {
  return new RegExp(LEAK_SOURCE, flags);
}

function leaks(text: string): boolean {
  return leakPattern('i').test(text);
}

function houseName(house: HouseId): string {
  if (house === 'ranch') return 'The Ranch House';
  if (house === 'lindon') return 'The Lindon House';
  return 'The River House';
}

function houseLabel(house: ChecklistHouse): string {
  if (house === 'together') return 'Ranch House and River House';
  return houseName(house);
}

function seasonLabel(season: ChecklistSeason): string {
  return CHECKLIST_SEASON_OPTIONS.find((option) => option.id === season)?.label ?? 'Winter';
}

export function sanitizeChecklistText(raw: string, max = LABEL_MAX): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    .replace(/[\u0000-\u001f]/g, ' ')
    .replace(leakPattern('gi'), ' ')
    .replace(/\$/g, ' ')
    .replace(/\b\d{4,8}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return [...cleaned].slice(0, max).join('');
}

function asHouse(value: unknown): ChecklistHouse {
  if (value === 'ranch' || value === 'lindon' || value === 'river' || value === 'together') return value;
  return 'river';
}

function asSeason(value: unknown): ChecklistSeason {
  if (value === 'winter' || value === 'spring' || value === 'summer' || value === 'fall') return value;
  return 'winter';
}

function asFilter(value: unknown): ChecklistFilterId {
  if (
    value === 'all' ||
    value === 'already-at-house' ||
    value === 'groceries' ||
    value === 'mountain-gear' ||
    value === 'carpool'
  ) {
    return value;
  }
  return 'all';
}

function isBringCategory(value: unknown): value is BringCategory {
  return value === 'groceries' || value === 'mountain-gear' || value === 'carpool';
}

function scopeOf(house: ChecklistHouse): HouseId[] {
  if (house === 'together') return ['ranch', 'river'];
  return [house];
}

function amenityItems(house: HouseId): string[] {
  return houseProfile(house).amenityGroups.flatMap((group) =>
    group.items.map((item) => item.trim()).filter((item) => item.length > 0 && !leaks(item)),
  );
}

function cleanAmenity(house: HouseId, match: RegExp): string | null {
  return amenityItems(house).find((item) => match.test(item)) ?? null;
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=\.)\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

function publishedSentences(house: HouseId): string[] {
  const stay = houseStay(house);
  const chunks = [
    stay.arrival,
    stay.parking,
    ...stay.notes.map((note) => note.body),
    ...stay.nearby.flatMap((place) => [place.name, place.note]),
    ...houseRules(house).map((rule) => rule.text),
  ];
  return chunks.flatMap((chunk) => sentences(chunk)).filter((sentence) => !leaks(sentence));
}

function bestGuideSentence(
  scope: readonly HouseId[],
  match: RegExp,
  prefer?: RegExp,
): { house: HouseId; sentence: string } | null {
  for (const house of scope) {
    const hits = publishedSentences(house).filter((sentence) => match.test(sentence));
    if (hits.length === 0) continue;
    const sentence = (prefer ? hits.find((hit) => prefer.test(hit)) : undefined) ?? hits[0];
    if (!sentence) continue;
    return { house, sentence };
  }
  return null;
}

function guideNote(house: HouseId, sentence: string): string {
  return `${houseName(house)} guide: ${sentence}`;
}

function listedNotes(scope: readonly HouseId[], match: RegExp): string {
  const bits: string[] = [];
  for (const house of scope) {
    const line = cleanAmenity(house, match);
    if (line) bits.push(`${houseName(house)} lists ${line}.`);
  }
  return bits.join(' ');
}

function careNote(house: HouseId, match: RegExp): string {
  const rule = houseRules(house).find((entry) => match.test(entry.text) && !leaks(entry.text));
  if (!rule) return '';
  return guideNote(house, rule.text.trim());
}

function blankBring(input: {
  id: string;
  label: string;
  category: BringCategory;
  note?: string;
  atHouse?: HouseId;
}): ChecklistItem {
  return {
    id: input.id,
    label: input.label,
    category: input.category,
    note: input.note ?? '',
    claimedBy: '',
    claimed: false,
    packed: false,
    custom: false,
    ...(input.atHouse ? { atHouse: input.atHouse } : {}),
  };
}

function waitingItems(house: HouseId): ChecklistItem[] {
  const used = new Set<string>();
  const items: ChecklistItem[] = [];
  for (const gear of GEAR) {
    const line = amenityItems(house).find((item) => !used.has(item) && gear.match.test(item));
    if (!line) continue;
    used.add(line);
    items.push({
      id: `wait-${house}-${gear.id}`,
      label: line,
      category: 'already-at-house',
      note: careNote(house, gear.match),
      source: line,
      atHouse: house,
      claimedBy: '',
      claimed: false,
      packed: false,
      custom: false,
    });
  }
  return items;
}

/** Published amenity rows for one house, or for Ranch and River when the stay is together. */
export function alreadyAtHouse(house: ChecklistHouse): ChecklistItem[] {
  return scopeOf(asHouse(house)).flatMap((id) => waitingItems(id));
}

function parkingAmenity(house: HouseId): string | null {
  const items = amenityItems(house).filter((item) => /\bparking\b|\bdriveway\b/i.test(item));
  return items.find((item) => /\bparking\b/i.test(item)) ?? items[0] ?? null;
}

function bringItems(scope: readonly HouseId[], season: ChecklistSeason): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  const add = (item: ChecklistItem) => {
    if (!item.label || leaks(item.label) || leaks(item.note)) return;
    items.push(item);
  };

  add(blankBring({ id: 'bring-breakfast', category: 'groceries', label: 'Breakfast for the first morning', note: 'Bring food for the first morning.' }));
  add(
    blankBring({
      id: 'bring-dinner',
      category: 'groceries',
      label: 'Dinner for the first night',
      note: ['Bring ingredients for the first night.', listedNotes(scope, /\bkitchens?\b/i)].filter(Boolean).join(' '),
    }),
  );
  add(blankBring({ id: 'bring-snacks', category: 'groceries', label: 'Snacks for the drive', note: 'Pack snacks for the drive.' }));

  const coffeeListed = listedNotes(scope, /\bcoffee\b/i);
  add(
    blankBring({
      id: 'bring-coffee',
      category: 'groceries',
      label: 'Coffee and tea',
      note: [coffeeListed, 'Bring the coffee.'].filter(Boolean).join(' '),
    }),
  );

  if (season === 'winter') {
    add(blankBring({ id: 'bring-cocoa', category: 'groceries', label: 'Hot cocoa and soup', note: 'Warm food for a cold day.' }));
  }
  if (season === 'spring' || season === 'summer') {
    add(blankBring({ id: 'bring-picnic', category: 'groceries', label: 'Picnic lunch', note: 'An easy lunch for the trail or the yard.' }));
  }
  if (season === 'summer') {
    add(blankBring({ id: 'bring-fruit', category: 'groceries', label: 'Fruit and cold sides', note: 'Cold food for a warm afternoon.' }));
    const grill = listedNotes(scope, /\bbarbecue grill\b/i);
    if (grill) {
      add(blankBring({ id: 'bring-grill', category: 'groceries', label: 'Food for the barbecue', note: grill }));
    }
  }
  if (season === 'fall') {
    add(blankBring({ id: 'bring-cider', category: 'groceries', label: 'Cider and a one-pot dinner', note: 'A fall supper the kitchen can finish.' }));
  }

  const stock = bestGuideSentence(scope, /stock up on groceries/i);
  if (stock) {
    add(
      blankBring({
        id: 'bring-canyon-stock',
        category: 'groceries',
        label: 'Groceries before the canyon',
        note: guideNote(stock.house, stock.sentence),
        atHouse: stock.house,
      }),
    );
  }

  const linens = listedNotes(scope, /\blinens and towels\b/i);
  add(
    blankBring({
      id: 'bring-toiletries',
      category: 'mountain-gear',
      label: 'Soap and toothbrushes',
      note: [linens, 'Bring soap and toothbrushes.'].filter(Boolean).join(' '),
    }),
  );

  if (season === 'winter') {
    add(blankBring({ id: 'bring-base', category: 'mountain-gear', label: 'Base layers', note: 'For a winter canyon day.' }));
    add(blankBring({ id: 'bring-coat', category: 'mountain-gear', label: 'Insulated coat', note: 'An insulated coat for canyon weather.' }));
    add(blankBring({ id: 'bring-gloves', category: 'mountain-gear', label: 'Gloves and a warm hat', note: 'Hands and ears for the canyon.' }));
    add(blankBring({ id: 'bring-socks', category: 'mountain-gear', label: 'Wool socks', note: 'A dry pair for the day and a dry pair for the house.' }));
    const ice = bestGuideSentence(scope, /ice up at night/i);
    if (ice) {
      add(
        blankBring({
          id: 'bring-traction',
          category: 'mountain-gear',
          label: 'Shoes with traction',
          note: guideNote(ice.house, ice.sentence),
          atHouse: ice.house,
        }),
      );
    }
  }
  if (season === 'spring' || season === 'fall') {
    add(blankBring({ id: 'bring-shell', category: 'mountain-gear', label: 'Rain shell', note: 'A shell for canyon storms.' }));
    add(blankBring({ id: 'bring-fleece', category: 'mountain-gear', label: 'Fleece layer', note: 'A midlayer for cool mornings.' }));
  }
  if (season === 'spring' || season === 'summer' || season === 'fall') {
    add(blankBring({ id: 'bring-shoes', category: 'mountain-gear', label: 'Broken-in walking shoes', note: 'Shoes that have already been walked in.' }));
  }
  if (season === 'summer') {
    add(blankBring({ id: 'bring-sun', category: 'mountain-gear', label: 'Sun hat and sunscreen', note: 'Sun protection for the afternoon.' }));
  }
  if (season === 'summer' || season === 'fall') {
    add(blankBring({ id: 'bring-water', category: 'mountain-gear', label: 'Refillable water bottles', note: 'One bottle per person for the day.' }));
  }

  const soak = scope.some((house) => cleanAmenity(house, /\bhot tub\b|\bsauna\b/i));
  const swimBits = scope.flatMap((house) => {
    const lines = [
      cleanAmenity(house, /\bhot tub\b/i),
      cleanAmenity(house, /\bsauna\b/i),
      cleanAmenity(house, /\briver frontage\b/i),
      cleanAmenity(house, /aquatics center/i),
    ].filter((line): line is string => Boolean(line));
    const unique = [...new Set(lines)];
    return unique.length > 0 ? [`${houseName(house)} lists ${unique.join(', ')}.`] : [];
  });
  if (swimBits.length > 0 && (soak || season === 'summer')) {
    add(
      blankBring({
        id: 'bring-swim',
        category: 'mountain-gear',
        label: 'Swimwear',
        note: ['Bring swimwear.', ...swimBits].join(' '),
      }),
    );
  }

  const jacketHouse = scope.find((house) => houseRules(house).some((rule) => /\blife jackets\b/i.test(rule.text) && !leaks(rule.text)));
  if (jacketHouse) {
    const rule = houseRules(jacketHouse).find((entry) => /\blife jackets\b/i.test(entry.text) && !leaks(entry.text));
    if (rule) {
      add(
        blankBring({
          id: 'bring-jackets',
          category: 'mountain-gear',
          label: 'Life jackets',
          note: guideNote(jacketHouse, rule.text.trim()),
          atHouse: jacketHouse,
        }),
      );
    }
  }

  add(blankBring({ id: 'bring-drivers', category: 'carpool', label: 'Name the drivers', note: 'Claim this row with the driver for each car.' }));
  add(blankBring({ id: 'bring-seats', category: 'carpool', label: 'Seats and car seats', note: 'Count every rider, including car seats.' }));
  add(blankBring({ id: 'bring-meet', category: 'carpool', label: 'Meeting point and departure time', note: 'Agree on where the cars meet and when they leave.' }));
  add(blankBring({ id: 'bring-cooler', category: 'carpool', label: 'Cooler for the groceries', note: 'One cooler for the shared food.' }));

  if (season === 'winter') {
    const awd = bestGuideSentence(scope, /AWD or 4WD/i, /good tires/i);
    if (awd) {
      add(
        blankBring({
          id: 'bring-awd',
          category: 'carpool',
          label: 'One canyon car with AWD or 4WD',
          note: guideNote(awd.house, awd.sentence),
          atHouse: awd.house,
        }),
      );
    }
  }

  for (const house of scope) {
    const line = parkingAmenity(house);
    if (!line) continue;
    add(
      blankBring({
        id: `bring-park-${house}`,
        category: 'carpool',
        label: `Parking at ${houseName(house)}`,
        note: line,
        atHouse: house,
      }),
    );
  }

  return items;
}

export function buildChecklist(input?: {
  house?: ChecklistHouse;
  season?: ChecklistSeason;
  category?: ChecklistFilterId;
}): ChecklistState {
  const house = asHouse(input?.house);
  const season = asSeason(input?.season);
  const category = asFilter(input?.category);
  return {
    version: 1,
    house,
    season,
    category,
    items: [...alreadyAtHouse(house), ...bringItems(scopeOf(house), season)],
  };
}

export function emptyChecklist(): ChecklistState {
  return buildChecklist({ house: 'river', season: 'winter' });
}

function copyClaim(item: ChecklistItem, prior: ChecklistItem | undefined): ChecklistItem {
  if (!prior) return item;
  const claimedBy = sanitizeChecklistText(prior.claimedBy, NAME_MAX);
  return {
    ...item,
    claimedBy,
    claimed: Boolean(prior.claimed) && claimedBy.length > 0,
    packed: Boolean(prior.packed),
  };
}

export function withChecklistScope(state: ChecklistState, house: ChecklistHouse, season: ChecklistSeason): ChecklistState {
  const nextHouse = asHouse(house);
  const nextSeason = asSeason(season);
  if (state.house === nextHouse && state.season === nextSeason) return state;
  const rebuilt = buildChecklist({ house: nextHouse, season: nextSeason, category: state.category });
  const prior = new Map(state.items.map((item) => [item.id, item]));
  const items = rebuilt.items.map((item) => copyClaim(item, prior.get(item.id)));
  const extras = state.items.filter((item) => item.custom && !items.some((row) => row.id === item.id));
  return { ...rebuilt, items: [...items, ...extras] };
}

export function setChecklistCategory(state: ChecklistState, category: ChecklistFilterId): ChecklistState {
  const next = asFilter(category);
  if (state.category === next) return state;
  return { ...state, category: next };
}

export function filterChecklist(
  state: ChecklistState,
  filter: { house?: ChecklistHouse; season?: ChecklistSeason; category?: ChecklistFilterId } = {},
): ChecklistItem[] {
  const house = filter.house ?? state.house;
  const season = filter.season ?? state.season;
  const scoped = house === state.house && season === state.season ? state : withChecklistScope(state, house, season);
  const category = filter.category ?? state.category;
  if (category === 'all') return scoped.items;
  return scoped.items.filter((item) => item.category === category);
}

export function visibleItems(state: ChecklistState): ChecklistItem[] {
  return filterChecklist(state, { category: state.category });
}

export function checklistCounts(state: ChecklistState): ChecklistCounts {
  const items = visibleItems(state);
  let claimed = 0;
  let packed = 0;
  for (const item of items) {
    if (item.claimed) claimed += 1;
    if (item.packed) packed += 1;
  }
  return { total: items.length, claimed, packed, open: items.length - claimed };
}

export function claimItem(state: ChecklistState, itemId: string, household: string): ChecklistState {
  const name = sanitizeChecklistText(household, NAME_MAX);
  if (!name) return state;
  let changed = false;
  const items = state.items.map((item) => {
    if (item.id !== itemId) return item;
    if (item.claimed && item.claimedBy === name) return item;
    changed = true;
    return { ...item, claimedBy: name, claimed: true };
  });
  return changed ? { ...state, items } : state;
}

export function togglePacked(state: ChecklistState, itemId: string): ChecklistState {
  let changed = false;
  const items = state.items.map((item) => {
    if (item.id !== itemId) return item;
    changed = true;
    return { ...item, packed: !item.packed };
  });
  return changed ? { ...state, items } : state;
}

export function toggleClaimed(state: ChecklistState, itemId: string): ChecklistState {
  let changed = false;
  const items = state.items.map((item) => {
    if (item.id !== itemId || (!item.claimed && !item.claimedBy)) return item;
    changed = true;
    return { ...item, claimed: !item.claimed };
  });
  return changed ? { ...state, items } : state;
}

function nextCustomId(items: readonly ChecklistItem[]): string {
  const used = new Set(items.map((item) => item.id));
  for (let n = 1; n < 1000; n += 1) {
    const id = `x${n.toString(36)}`;
    if (!used.has(id)) return id;
  }
  return 'x0';
}

export function addChecklistItem(
  state: ChecklistState,
  input: { label: string; category: ChecklistCategory; household?: string },
): ChecklistState {
  if (!isBringCategory(input.category)) return state;
  if (typeof input.label !== 'string' || leaks(input.label) || input.label.includes('$')) return state;
  const label = sanitizeChecklistText(input.label, LABEL_MAX);
  if (!label) return state;
  if (state.items.filter((item) => item.custom).length >= MAX_CUSTOM) return state;
  const claimedBy = sanitizeChecklistText(input.household ?? '', NAME_MAX);
  const item: ChecklistItem = {
    id: nextCustomId(state.items),
    label,
    category: input.category,
    note: '',
    claimedBy,
    claimed: claimedBy.length > 0,
    packed: false,
    custom: true,
  };
  return { ...state, items: [...state.items, item] };
}

export function removeChecklistItem(state: ChecklistState, itemId: string): ChecklistState {
  const target = state.items.find((item) => item.id === itemId);
  if (!target?.custom) return state;
  return { ...state, items: state.items.filter((item) => item.id !== itemId) };
}

function summaryLine(item: ChecklistItem): string {
  const note = item.note ? ` ${item.note}` : '';
  if (item.category === 'already-at-house') {
    const where = item.atHouse ? houseName(item.atHouse) : 'The house';
    const who = item.claimed && item.claimedBy ? ` · ${item.claimedBy}` : '';
    return `- ${item.label} — ${where}, already waiting${who}.${note}`;
  }
  const who = item.claimed && item.claimedBy ? item.claimedBy : 'open';
  const packed = item.packed ? ', packed' : '';
  return `- ${item.label} — ${who}${packed}.${note}`;
}

function keepLine(line: string): string | null {
  if (line === '') return '';
  if (leaks(line) || line.includes('$')) return null;
  return line;
}

/** Plain-text note for a family thread. No prices, codes, Wi-Fi, phone numbers, or booking language. */
export function formatGroupSummary(state: ChecklistState): string {
  const current = normalizeState(state);
  const lines = [`${houseLabel(current.house)} · ${seasonLabel(current.season)}`, 'Group grocery, gear, and carpool list', ''];
  const groups: readonly { id: ChecklistCategory; title: string }[] = [
    { id: 'already-at-house', title: 'Already waiting at the house' },
    { id: 'groceries', title: 'Groceries' },
    { id: 'mountain-gear', title: 'Mountain gear' },
    { id: 'carpool', title: 'Carpool' },
  ];
  for (const group of groups) {
    const rows = current.items.filter((item) => item.category === group.id);
    if (rows.length === 0) continue;
    lines.push(group.title);
    for (const item of rows) lines.push(summaryLine(item));
    lines.push('');
  }
  lines.push('Pass this note in the family thread.');
  return lines.map((line) => keepLine(line)).filter((line): line is string => line !== null).join('\n');
}

function flagOf(item: { packed: boolean; claimed: boolean }): string {
  if (item.packed && item.claimed) return 'b';
  if (item.packed) return 'p';
  if (item.claimed) return 'c';
  return '0';
}

function isDelta(item: ChecklistItem): boolean {
  return item.packed || item.claimed || item.claimedBy.length > 0;
}

function encodeToken(value: string): string {
  return encodeURIComponent(value).replaceAll('~', '%7E').replaceAll('*', '%2A');
}

function decodeToken(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function normalizeState(state: ChecklistState): ChecklistState {
  const base = buildChecklist({
    house: asHouse(state?.house),
    season: asSeason(state?.season),
    category: asFilter(state?.category),
  });
  const incoming = Array.isArray(state?.items) ? state.items : [];
  const prior = new Map(incoming.map((item) => [item?.id, item]));
  const items = base.items.map((item) => copyClaim(item, prior.get(item.id)));
  const extras: ChecklistItem[] = [];
  for (const item of incoming) {
    if (!item?.custom || !isBringCategory(item.category)) continue;
    if (typeof item.id !== 'string' || !/^x[0-9a-z]{1,8}$/.test(item.id)) continue;
    if (typeof item.label !== 'string' || leaks(item.label) || item.label.includes('$')) continue;
    const label = sanitizeChecklistText(item.label, LABEL_MAX);
    if (!label) continue;
    if (extras.some((row) => row.id === item.id) || extras.length >= MAX_CUSTOM) continue;
    const claimedBy = sanitizeChecklistText(item.claimedBy, NAME_MAX);
    extras.push({
      id: item.id,
      label,
      category: item.category,
      note: '',
      claimedBy,
      claimed: Boolean(item.claimed) && claimedBy.length > 0,
      packed: Boolean(item.packed),
      custom: true,
    });
  }
  return { version: 1, house: base.house, season: base.season, category: base.category, items: [...items, ...extras] };
}

/** Hash fragment without the leading `#`. */
export function encodeChecklistHash(state: ChecklistState): string {
  const current = normalizeState(state);
  const parts = [
    `h=${HOUSE_CODE[current.house]}`,
    `s=${SEASON_CODE[current.season]}`,
    `f=${FILTER_CODE[current.category]}`,
  ];
  const known = current.items
    .filter((item) => !item.custom && isDelta(item))
    .map((item) => `${item.id}*${flagOf(item)}*${encodeToken(item.claimedBy)}`)
    .join('~');
  if (known) parts.push(`k=${known}`);
  const extras = current.items
    .filter((item): item is ChecklistItem & { category: BringCategory } => item.custom && isBringCategory(item.category))
    .map((item) => `${item.id}*${BRING_CODE[item.category]}*${encodeToken(item.label)}*${flagOf(item)}*${encodeToken(item.claimedBy)}`)
    .join('~');
  if (extras) parts.push(`x=${extras}`);
  return `gc1.${parts.join('&')}`;
}

function decodeHouse(code: string | undefined): ChecklistHouse | null {
  if (code === 'r') return 'river';
  if (code === 'a') return 'ranch';
  if (code === 'l') return 'lindon';
  if (code === 't') return 'together';
  return null;
}

function decodeSeason(code: string | undefined): ChecklistSeason | null {
  if (code === 'w') return 'winter';
  if (code === 'p') return 'spring';
  if (code === 'u') return 'summer';
  if (code === 'f') return 'fall';
  return null;
}

function decodeFilter(code: string | undefined): ChecklistFilterId | null {
  if (code == null || code === '' || code === 'a') return 'all';
  if (code === 'h') return 'already-at-house';
  if (code === 'g') return 'groceries';
  if (code === 'm') return 'mountain-gear';
  if (code === 'o') return 'carpool';
  return null;
}

function parseFlag(flag: string): { packed: boolean; claimed: boolean } | null {
  if (flag === '0') return { packed: false, claimed: false };
  if (flag === 'p') return { packed: true, claimed: false };
  if (flag === 'c') return { packed: false, claimed: true };
  if (flag === 'b') return { packed: true, claimed: true };
  return null;
}

function applyKnown(state: ChecklistState, raw: string | undefined): ChecklistState {
  if (!raw) return state;
  const updates = new Map<string, { packed: boolean; claimed: boolean; claimedBy: string }>();
  for (const segment of raw.split('~').slice(0, MAX_SEGMENTS)) {
    if (!segment) continue;
    const parts = segment.split('*');
    if (parts.length !== 3) continue;
    const [id, flag, who] = parts;
    const parsed = parseFlag(flag ?? '');
    if (!id || !parsed) continue;
    const claimedBy = sanitizeChecklistText(decodeToken(who ?? '') ?? '', NAME_MAX);
    updates.set(id, { packed: parsed.packed, claimed: parsed.claimed && claimedBy.length > 0, claimedBy });
  }
  if (updates.size === 0) return state;
  return {
    ...state,
    items: state.items.map((item) => {
      const update = updates.get(item.id);
      if (!update || item.custom) return item;
      return { ...item, ...update };
    }),
  };
}

function applyExtras(state: ChecklistState, raw: string | undefined): ChecklistState {
  if (!raw) return state;
  const extras: ChecklistItem[] = [];
  const seen = new Set(state.items.map((item) => item.id));
  for (const segment of raw.split('~').slice(0, MAX_SEGMENTS)) {
    if (!segment || extras.length >= MAX_CUSTOM) continue;
    const parts = segment.split('*');
    if (parts.length !== 5) continue;
    const [id, code, labelRaw, flag, who] = parts;
    if (!id || seen.has(id) || !/^x[0-9a-z]{1,8}$/.test(id)) continue;
    const category = code === 'g' ? 'groceries' : code === 'm' ? 'mountain-gear' : code === 'o' ? 'carpool' : null;
    const parsed = parseFlag(flag ?? '');
    if (!category || !parsed) continue;
    const decodedLabel = decodeToken(labelRaw ?? '');
    if (decodedLabel == null || leaks(decodedLabel) || decodedLabel.includes('$')) continue;
    const label = sanitizeChecklistText(decodedLabel, LABEL_MAX);
    if (!label) continue;
    const claimedBy = sanitizeChecklistText(decodeToken(who ?? '') ?? '', NAME_MAX);
    seen.add(id);
    extras.push({
      id,
      label,
      category,
      note: '',
      claimedBy,
      claimed: parsed.claimed && claimedBy.length > 0,
      packed: parsed.packed,
      custom: true,
    });
  }
  if (extras.length === 0) return state;
  return { ...state, items: [...state.items, ...extras] };
}

export function isChecklistHash(fragment: string): boolean {
  if (typeof fragment !== 'string') return false;
  const hash = fragment.trim().replace(/^#/, '');
  return hash === 'gc1' || hash.startsWith('gc1.');
}

/** Accepts a raw fragment or a full `#gc1...` hash. Malformed input returns a River House winter list. */
export function decodeChecklistHash(fragment: string): ChecklistState {
  if (typeof fragment !== 'string') return emptyChecklist();
  const hash = fragment.trim().replace(/^#/, '');
  if (hash !== 'gc1' && !hash.startsWith('gc1.')) return emptyChecklist();
  try {
    const body = hash.startsWith('gc1.') ? hash.slice(4) : '';
    if (!body) return emptyChecklist();
    const fields = new Map<string, string>();
    for (const pair of body.split('&')) {
      if (!pair) return emptyChecklist();
      const index = pair.indexOf('=');
      if (index <= 0) return emptyChecklist();
      const key = pair.slice(0, index);
      if (!/^[hsfkx]$/.test(key) || fields.has(key)) return emptyChecklist();
      fields.set(key, pair.slice(index + 1));
    }
    let state = buildChecklist({
      house: decodeHouse(fields.get('h')) ?? 'river',
      season: decodeSeason(fields.get('s')) ?? 'winter',
      category: decodeFilter(fields.get('f')) ?? 'all',
    });
    state = applyKnown(state, fields.get('k'));
    state = applyExtras(state, fields.get('x'));
    return state;
  } catch {
    return emptyChecklist();
  }
}

export function checklistShareUrl(state: ChecklistState, pageHref = 'https://utahmountainluxury.com/'): string {
  const base = pageHref.split('#')[0] || 'https://utahmountainluxury.com/';
  return `${base}#${encodeChecklistHash(state)}`;
}
