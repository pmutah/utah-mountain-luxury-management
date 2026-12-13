/**
 * Owner linen, bedding, and spa-towel triple-par lifecycle.
 *
 * The ledger starts empty. Starter batches name the published rooms and wings.
 * Par is three sets in rotation (in use, in the wash, in the closet) times the
 * published bed, bath, kitchen, or spa count. On-hand stays null until someone
 * logs a count. Nothing here is a thread count or a price.
 *
 * River has a hot tub and a barrel sauna. The Ranch has a hot tub under the
 * pergola. Lindon has neither, so spa towels and sauna wording are refused there.
 *
 * A session with `hideLindon` omits Lindon from the desk, the brief, and exports.
 * Those saves leave any Lindon batches already in Storage on disk.
 */
import { houseProfile } from './house-catalog';
import { SLEEPS, houseStay } from './house-stay';
import { addDays, isRealDay } from './market/dates';
import { RIVER_UNIT_DETAIL } from './river-units';

export const LINEN_STORAGE_KEY = 'uml-linen-lifecycle-v1';
export const LINEN_LEDGER_VERSION = 1;
/** One in use, one in the wash, one in the closet. */
export const TRIPLE_PAR = 3;
/** A counted batch with no inspection inside this many days is audit-due. */
export const AUDIT_WINDOW_DAYS = 90;

export const LINEN_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type LinenHouseId = (typeof LINEN_HOUSES)[number];

export const LINEN_CATEGORIES = ['sheets', 'duvets', 'protectors', 'bath_towels', 'spa_towels', 'kitchen_linens'] as const;
export type LinenCategory = (typeof LINEN_CATEGORIES)[number];

export const LINEN_CONDITIONS = ['uninspected', 'crisp', 'watch_wear', 'retire_now'] as const;
export type LinenCondition = (typeof LINEN_CONDITIONS)[number];

export const LINEN_STATUSES = ['uncounted', 'below_par', 'retire_action', 'audit_due', 'ready'] as const;
export type LinenStatus = (typeof LINEN_STATUSES)[number];

export const STATUS_FILTERS = ['all', 'uncounted', 'below_par', 'retire_action', 'audit_due', 'ready'] as const;
export type LinenStatusFilter = (typeof STATUS_FILTERS)[number];

export const HOUSE_LABEL: Record<LinenHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<LinenHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const CATEGORY_LABEL: Record<LinenCategory, string> = {
  sheets: 'Sheet sets',
  duvets: 'Duvet covers',
  protectors: 'Mattress protectors',
  bath_towels: 'Bath towel sets',
  spa_towels: 'Spa towels',
  kitchen_linens: 'Kitchen linens',
};

export const CONDITION_LABEL: Record<LinenCondition, string> = {
  uninspected: 'Uninspected',
  crisp: 'Crisp',
  watch_wear: 'Watch wear',
  retire_now: 'Retire now',
};

export const STATUS_LABEL: Record<LinenStatus, string> = {
  uncounted: 'Uncounted',
  below_par: 'Below par',
  retire_action: 'Retire action',
  audit_due: 'Audit due',
  ready: 'Ready',
};

export const FILTER_LABEL: Record<LinenStatusFilter, string> = {
  all: 'All',
  uncounted: 'Uncounted',
  below_par: 'Below par',
  retire_action: 'Retire action',
  audit_due: 'Audit due',
  ready: 'Ready',
};

export type LinenBatch = {
  id: string;
  house: LinenHouseId;
  category: LinenCategory;
  label: string;
  parTargetSets: number;
  activeGoodSets: number | null;
  retiredSets: number;
  condition: LinenCondition;
  lastInspectedIso: string | null;
  notes: string;
};

export type LinenLedger = {
  version: typeof LINEN_LEDGER_VERSION;
  batches: LinenBatch[];
};

export type LinenQuery = {
  hideLindon?: boolean;
  house?: LinenHouseId | 'all';
  category?: LinenCategory | 'all';
  status?: LinenStatusFilter;
  todayIso?: string;
};

export type LinenCounts = {
  batches: number;
  uncounted: number;
  below_par: number;
  retire_action: number;
  audit_due: number;
  ready: number;
  retiredSets: number;
  setsShort: number;
};

export type LinenRow = LinenBatch & {
  houseLabel: string;
  pill: string;
  categoryLabel: string;
  conditionLabel: string;
  status: LinenStatus;
  statusLabel: string;
  grounds: string;
  shortfall: number | null;
  guidance: string;
};

/** A Storage object. The desk passes the browser store. Tests pass an in-memory store. */
export type LinenStore = Pick<Storage, 'getItem' | 'setItem'>;

export type LinenRefusal = 'hidden' | 'amenity' | 'missing' | 'invalid' | 'uncounted';

export type LinenWriteOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type LinenResult =
  | { ok: true; ledger: LinenLedger; id: string }
  | { ok: false; reason: LinenRefusal; ledger: LinenLedger };

export type LinenStarterResult =
  | { ok: true; ledger: LinenLedger; id: string; added: number }
  | { ok: false; reason: LinenRefusal; ledger: LinenLedger; added: 0 };

export type LinenDraft = {
  id?: string;
  house: LinenHouseId;
  category: LinenCategory;
  label: string;
  parTargetSets: number;
  notes?: string;
  condition?: LinenCondition;
  activeGoodSets?: number | null;
  retiredSets?: number;
  lastInspectedIso?: string | null;
};

const NOTE_LIMIT = 280;
const LABEL_LIMIT = 140;
const PAR_MAX = 999;
const COUNT_MAX = 500;
const RETIRED_MAX = 9999;
const MAX_BATCHES = 300;

const HOUSE_INDEX: Record<LinenHouseId, number> = { river: 0, ranch: 1, lindon: 2 };

const RIVER_PLACE_ORDER = [
  'main-lodge',
  'recreation-wing',
  'garage-suite',
] as const;

type AmenityFlags = { hotTub: boolean; sauna: boolean };

function isHouse(value: unknown): value is LinenHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isCategory(value: unknown): value is LinenCategory {
  return (
    value === 'sheets' ||
    value === 'duvets' ||
    value === 'protectors' ||
    value === 'bath_towels' ||
    value === 'spa_towels' ||
    value === 'kitchen_linens'
  );
}

function isCondition(value: unknown): value is LinenCondition {
  return value === 'uninspected' || value === 'crisp' || value === 'watch_wear' || value === 'retire_now';
}

function isStatusFilter(value: unknown): value is LinenStatusFilter {
  return (
    value === 'all' ||
    value === 'uncounted' ||
    value === 'below_par' ||
    value === 'retire_action' ||
    value === 'audit_due' ||
    value === 'ready'
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isIsoDate(value: string): boolean {
  return isRealDay(value);
}

function integerIn(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) return null;
  return value;
}

function joinList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

/** Published listing and stay-guide text. Arrival city names are not amenities. */
function publishedBlob(house: LinenHouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.checkout,
  ]
    .join('\n')
    .toLowerCase();
}

function amenityFlags(house: LinenHouseId): AmenityFlags {
  const blob = publishedBlob(house);
  return { hotTub: /\bhot tub\b/.test(blob), sauna: /\bsauna\b/.test(blob) };
}

const PUBLISHED: Record<LinenHouseId, AmenityFlags> = {
  river: amenityFlags('river'),
  ranch: amenityFlags('ranch'),
  lindon: amenityFlags('lindon'),
};

export function publishesHotTub(house: LinenHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].hotTub;
}

export function publishesSauna(house: LinenHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].sauna;
}

export function visibleLinenHouses(hideLindon = false): LinenHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...LINEN_HOUSES];
}

export function categoryApplies(house: LinenHouseId, category: LinenCategory): boolean {
  if (!isHouse(house) || !isCategory(category)) return false;
  if (category === 'spa_towels') return publishesHotTub(house) || publishesSauna(house);
  return true;
}

/**
 * Mattresses in a published room line.
 * A twin bunk is a twin-over-twin: two sheet sets. Bath lines are not beds.
 */
export function listingBedCount(beds: string): number {
  const text = beds.toLowerCase();
  if (/\bbaths?\b/.test(text) && !/\b(?:king|queen|futon|sofa|bunk|twin)\b/.test(text)) return 0;
  const bunk = /(\d+)\s+twin bunks?\b/.exec(text);
  if (bunk) return Number(bunk[1]) * 2;
  let count = 0;
  for (const piece of text.split(/\band\b/)) {
    const match = /(\d+)\s+(?:king|queen|full|twin|sofa|futon)\b/.exec(piece);
    if (match) count += Number(match[1]);
  }
  return count;
}

export function publishedBedCount(house: LinenHouseId): number {
  if (!isHouse(house)) return 0;
  if (house === 'river') return RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.beds, 0);
  return houseProfile(house).rooms.reduce((sum, room) => {
    if (/bath/i.test(room.name)) return sum;
    return sum + listingBedCount(room.beds);
  }, 0);
}

export function publishedBathCount(house: LinenHouseId): number {
  if (!isHouse(house)) return 0;
  if (house === 'river') return RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.baths, 0);
  const room = houseProfile(house).rooms.find((entry) => /^baths?$/i.test(entry.name));
  const match = /(\d+)\s+full baths?\b/i.exec(room?.beds ?? '');
  return match ? Number(match[1]) : 0;
}

export function publishedKitchenCount(house: LinenHouseId): number {
  if (!isHouse(house)) return 0;
  const blob = publishedBlob(house);
  if (/\btwo kitchens\b/.test(blob) || /\bsecond kitchen\b/.test(blob)) return 2;
  const kitchenette = /\bkitchenette\b/.test(blob);
  const kitchen = /\bkitchen\b/.test(blob);
  if (kitchen && kitchenette) return 2;
  if (kitchen || kitchenette) return 1;
  return 0;
}

export function publishedSpaStacks(house: LinenHouseId): number {
  if (!isHouse(house)) return 0;
  return (publishesHotTub(house) ? 1 : 0) + (publishesSauna(house) ? 1 : 0);
}

function scaleFor(house: LinenHouseId, category: LinenCategory): number {
  if (category === 'sheets' || category === 'duvets' || category === 'protectors') return publishedBedCount(house);
  if (category === 'bath_towels') return publishedBathCount(house);
  if (category === 'spa_towels') return publishedSpaStacks(house);
  return publishedKitchenCount(house);
}

/** Triple-par target for a house category, or null when that linen does not belong there. */
export function starterPar(house: LinenHouseId, category: LinenCategory): number | null {
  if (!categoryApplies(house, category)) return null;
  const scale = scaleFor(house, category);
  if (!Number.isInteger(scale) || scale < 1) return null;
  return scale * TRIPLE_PAR;
}

function riverPlaces(): string {
  const names = RIVER_PLACE_ORDER.map((id) => {
    const unit = RIVER_UNIT_DETAIL.find((row) => row.id === id);
    return unit ? unit.name.replace(/^River\s+/, '') : '';
  }).filter((name) => name.length > 0);
  return joinList(names);
}

function sheetPlace(house: LinenHouseId): string {
  if (house === 'river') return riverPlaces();
  const casita = houseProfile(house).rooms.some((room) => /casita/i.test(room.name));
  if (casita) return 'Main House and detached casita';
  return 'Bedroom';
}

function spaPhrases(house: LinenHouseId): string[] {
  return houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .filter((item) => {
      const lower = item.toLowerCase();
      if (/\bhot tub\b/.test(lower) && publishesHotTub(house)) return true;
      if (/\bsauna\b/.test(lower) && publishesSauna(house)) return true;
      return false;
    });
}

function spaLabel(house: LinenHouseId): string {
  const hotTub = publishesHotTub(house);
  const sauna = publishesSauna(house);
  if (hotTub && sauna) {
    const titled = houseProfile(house).highlights.find((item) => /\bhot tub\b/i.test(item.title) && /\bsauna\b/i.test(item.title));
    if (titled) return `${titled.title} oversized towels`;
    const phrases = spaPhrases(house);
    if (phrases.length > 0) return `${phrases.join(' and ')} oversized towels`;
  }
  if (hotTub && !sauna) {
    const pergola = houseProfile(house)
      .amenityGroups.flatMap((group) => group.items)
      .some((item) => /\bpergola\b/i.test(item) && /\bhot tub\b/i.test(item));
    if (pergola) return 'Pergola hot tub towels';
    return 'Hot tub towels';
  }
  if (sauna) return 'Barrel sauna oversized towels';
  return '';
}

function starterLabel(house: LinenHouseId, category: LinenCategory): string {
  const place = sheetPlace(house);
  if (category === 'sheets') return `${place} sheet sets`;
  if (category === 'duvets') return `${place} duvet covers`;
  if (category === 'protectors') return `${place} mattress protectors`;
  if (category === 'bath_towels') return 'Bath towel sets';
  if (category === 'kitchen_linens') return 'Kitchen linens';
  return spaLabel(house);
}

function sheetGrounds(house: LinenHouseId): string {
  if (house === 'river') return `${riverPlaces()}. One set per published bed, in a triple par.`;
  if (house === 'ranch') return 'Main house and the detached casita. One set per published bed, in a triple par.';
  return 'Bedrooms, the downstairs suite, and the living-room futon. One set per published sleeping surface, in a triple par.';
}

function kitchenGrounds(house: LinenHouseId): string {
  const kitchens = publishedKitchenCount(house);
  if (kitchens >= 2 && house === 'river') return 'Two kitchens. One linen set per kitchen, in a triple par.';
  if (kitchens >= 2 && house === 'ranch') return 'The main kitchen and the casita kitchenette. One linen set per kitchen, in a triple par.';
  return 'The full kitchen. One linen set, in a triple par.';
}

function spaGrounds(house: LinenHouseId): string {
  const phrases = spaPhrases(house);
  if (phrases.length === 0) return '';
  const stack = phrases.length > 1 ? 'One oversized-towel stack per spa, in a triple par.' : 'One oversized-towel stack, in a triple par.';
  return `${phrases.join('. ')}. ${stack}`;
}

export function batchGrounds(house: LinenHouseId, category: LinenCategory): string {
  if (!categoryApplies(house, category)) return '';
  if (category === 'sheets' || category === 'duvets' || category === 'protectors') return sheetGrounds(house);
  if (category === 'bath_towels') return 'One bath towel set per published full bath, in a triple par.';
  if (category === 'kitchen_linens') return kitchenGrounds(house);
  return spaGrounds(house);
}

function textForbidden(house: LinenHouseId, text: string): boolean {
  if (!isHouse(house)) return true;
  if (!publishesSauna(house) && /\bsaunas?\b/i.test(text)) return true;
  if (!publishesHotTub(house) && /\bhot\s+tubs?\b/i.test(text)) return true;
  return false;
}

function tidy(text: string, limit: number): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, (_match, punct: string) => punct)
    .replace(/^(?:[\s.,;:])+/, '')
    .replace(/(?:\s*\[removed\]\s*){2,}/g, ' [removed] ')
    .trim()
    .slice(0, limit);
}

function stripSecrets(raw: string): string {
  const patterns = [
    /\b(?:\+?1[-.\s]?)?\(?(?:801|435)\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\b(?:801|435)\d{7}\b/g,
    /\b\d{3}[.\s-]\d{2}[.\s-]\d{4}\b/g,
    /\b(?:door|lock|gate|entry|lockbox|garage|keypad)\s*codes?\s*(?:is|of|:|=)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{2,20}/gi,
    /\b(?:wi-?fi|wifi|wireless)(?:\s+\S+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
    /\b(?:price|priced)\s*(?:is|of|:|=)?\s*\$?\s*\d[\d,]*(?:\.\d{1,2})?/gi,
    /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
    /\b\d[\d,]*(?:\.\d{2})\s*dollars\b/gi,
    /\b(?:dollars|usd)\s*\$?\s*\d[\d,]*(?:\.\d{2})?/gi,
    /\$/g,
  ];
  let next = raw;
  for (const pattern of patterns) next = next.replace(pattern, ' [removed] ');
  return next;
}

function stripUnpublished(house: LinenHouseId, text: string): string {
  let next = text;
  if (!publishesSauna(house)) {
    next = next.replace(/\bbarrel\s+saunas?\b/gi, ' ');
    next = next.replace(/\bsaunas?\b/gi, ' ');
  }
  if (!publishesHotTub(house)) next = next.replace(/\bhot\s+tubs?\b/gi, ' ');
  return next;
}

/** Drop door codes, Wi-Fi passwords, phone numbers, SSNs, prices, and unpublished spa wording. */
export function scrubLinenNote(raw: string, house?: LinenHouseId, limit = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  const secrets = stripSecrets(raw);
  const amenity = house && isHouse(house) ? stripUnpublished(house, secrets) : secrets;
  return tidy(amenity, limit);
}

export function linenCopyIsClean(text: string): boolean {
  if (typeof text !== 'string' || text.includes('$')) return false;
  if (/\b(?:801|435)-\d{3}-\d{4}\b/.test(text)) return false;
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(text)) return false;
  if (/\bdoor\s*codes?\b/i.test(text)) return false;
  if (/\b(?:wi-?fi|wifi)\s+password\b/i.test(text)) return false;
  if (/\bpassword\s*(?:is|:|=)/i.test(text)) return false;
  if (/\b\d[\d,]*(?:\.\d{2})\s*dollars\b/i.test(text)) return false;
  return true;
}

function usableText(text: string): boolean {
  const body = text.replace(/\[removed\]/g, '').trim();
  return body.length >= 2 && /[\p{L}\p{N}]/u.test(body);
}

function buildStarter(house: LinenHouseId, category: LinenCategory): LinenBatch | null {
  if (!categoryApplies(house, category)) return null;
  const parTargetSets = starterPar(house, category);
  if (parTargetSets == null) return null;
  const label = starterLabel(house, category);
  if (!usableText(label) || textForbidden(house, label) || !linenCopyIsClean(label)) return null;
  const grounds = batchGrounds(house, category);
  if (textForbidden(house, grounds) || !linenCopyIsClean(grounds)) return null;
  return {
    id: `${house}:${category}`,
    house,
    category,
    label,
    parTargetSets,
    activeGoodSets: null,
    retiredSets: 0,
    condition: 'uninspected',
    lastInspectedIso: null,
    notes: '',
  };
}

export function starterPlan(opts?: { hideLindon?: boolean }): LinenBatch[] {
  const houses = new Set(visibleLinenHouses(opts?.hideLindon === true));
  const batches: LinenBatch[] = [];
  for (const house of LINEN_HOUSES) {
    if (!houses.has(house)) continue;
    for (const category of LINEN_CATEGORIES) {
      const batch = buildStarter(house, category);
      if (batch) batches.push(batch);
    }
  }
  return batches;
}

export function emptyLedger(): LinenLedger {
  return { version: LINEN_LEDGER_VERSION, batches: [] };
}

export function linenDeskLead(hideLindon = false): string {
  const names = visibleLinenHouses(hideLindon).map((house) => `${HOUSE_LABEL[house]} (sleeps ${SLEEPS[house]})`);
  return `Triple-par linen, bedding, and towels for ${joinList(names)}. One set in use, one in the wash, and one in the closet, for each published bed, bath, kitchen, or spa. The ledger starts empty. Starter batches follow the published rooms and stay uncounted until you log them.`;
}

export function linenRefusalMessage(reason: LinenRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'amenity') return 'That linen does not belong on this house.';
  if (reason === 'missing') return 'That batch is not on this desk.';
  if (reason === 'uncounted') return 'Log a good-set count before retiring one.';
  return 'Enter a whole number of sets.';
}

function cloneBatch(batch: LinenBatch): LinenBatch {
  return { ...batch };
}

function safeId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9:_-]{0,78}$/.test(id) ? id : null;
}

function houseFromId(id: string): LinenHouseId | null {
  const match = /^(river|ranch|lindon):/.exec(id);
  return match && isHouse(match[1]) ? match[1] : null;
}

function compareBatches(a: LinenBatch, b: LinenBatch): number {
  const houseDelta = HOUSE_INDEX[a.house] - HOUSE_INDEX[b.house];
  if (houseDelta !== 0) return houseDelta;
  const categoryDelta = LINEN_CATEGORIES.indexOf(a.category) - LINEN_CATEGORIES.indexOf(b.category);
  if (categoryDelta !== 0) return categoryDelta;
  return a.label.localeCompare(b.label);
}

function capBatches(batches: LinenBatch[]): LinenBatch[] {
  if (batches.length <= MAX_BATCHES) return batches;
  const lindon = batches.filter((batch) => batch.house === 'lindon');
  const rest = batches.filter((batch) => batch.house !== 'lindon');
  const room = Math.max(0, MAX_BATCHES - lindon.length);
  return [...rest.slice(0, room), ...lindon].slice(0, MAX_BATCHES);
}

function parseBatch(value: unknown): LinenBatch | null {
  if (!isRecord(value) || !isHouse(value.house) || !isCategory(value.category)) return null;
  if (!categoryApplies(value.house, value.category)) return null;
  const id = safeId(value.id);
  if (!id || houseFromId(id) !== value.house) return null;
  const label = scrubLinenNote(typeof value.label === 'string' ? value.label : '', value.house, LABEL_LIMIT);
  if (!usableText(label)) return null;
  const parTargetSets = integerIn(value.parTargetSets, 1, PAR_MAX);
  if (parTargetSets == null) return null;
  let activeGoodSets: number | null = null;
  if (value.activeGoodSets != null) {
    activeGoodSets = integerIn(value.activeGoodSets, 0, COUNT_MAX);
  }
  const retiredSets = integerIn(value.retiredSets, 0, RETIRED_MAX) ?? 0;
  const condition = isCondition(value.condition) ? value.condition : 'uninspected';
  const inspected = typeof value.lastInspectedIso === 'string' ? value.lastInspectedIso.trim() : '';
  const lastInspectedIso = inspected && isIsoDate(inspected) ? inspected : null;
  const notes = scrubLinenNote(typeof value.notes === 'string' ? value.notes : '', value.house);
  return {
    id,
    house: value.house,
    category: value.category,
    label,
    parTargetSets,
    activeGoodSets,
    retiredSets,
    condition,
    lastInspectedIso,
    notes,
  };
}

export function sanitizeLedger(input: LinenLedger | null | undefined): LinenLedger {
  const map = new Map<string, LinenBatch>();
  const raw = Array.isArray(input?.batches) ? input.batches : [];
  for (const entry of raw) {
    const batch = parseBatch(entry);
    if (batch) map.set(batch.id, batch);
  }
  const batches = capBatches([...map.values()]).sort(compareBatches).map(cloneBatch);
  return { version: LINEN_LEDGER_VERSION, batches };
}

export function projectLedger(ledger: LinenLedger | null | undefined, opts?: { hideLindon?: boolean }): LinenLedger {
  const clean = sanitizeLedger(ledger);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: LINEN_LEDGER_VERSION,
    batches: clean.batches.filter((batch) => batch.house !== 'lindon').map(cloneBatch),
  };
}

function fail(ledger: LinenLedger, reason: LinenRefusal, opts?: LinenWriteOptions): LinenResult {
  return { ok: false, reason, ledger: projectLedger(ledger, opts) };
}

function failStarter(ledger: LinenLedger, reason: LinenRefusal, opts?: LinenWriteOptions): LinenStarterResult {
  return { ok: false, reason, ledger: projectLedger(ledger, opts), added: 0 };
}

function mapBatch(
  ledger: LinenLedger,
  batchId: string,
  opts: LinenWriteOptions | undefined,
  change: (batch: LinenBatch) => LinenBatch | LinenRefusal,
): LinenResult {
  const clean = sanitizeLedger(ledger);
  const id = safeId(batchId);
  const current = id ? clean.batches.find((batch) => batch.id === id) : undefined;
  if (!current) return fail(clean, 'missing', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  const changed = change(current);
  if (typeof changed === 'string') return fail(clean, changed, opts);
  const batches = clean.batches.map((batch) => (batch.id === current.id ? changed : batch));
  return { ok: true, id: current.id, ledger: projectLedger({ version: LINEN_LEDGER_VERSION, batches }, opts) };
}

export function addHouseStarters(ledger: LinenLedger, house: LinenHouseId, opts?: LinenWriteOptions): LinenStarterResult {
  const clean = sanitizeLedger(ledger);
  if (!isHouse(house)) return failStarter(clean, 'invalid', opts);
  if (opts?.hideLindon === true && house === 'lindon') return failStarter(clean, 'hidden', opts);
  const existing = new Set(clean.batches.map((batch) => batch.id));
  const additions: LinenBatch[] = [];
  for (const category of LINEN_CATEGORIES) {
    const batch = buildStarter(house, category);
    if (!batch || existing.has(batch.id)) continue;
    additions.push(batch);
  }
  return {
    ok: true,
    id: house,
    added: additions.length,
    ledger: projectLedger({ version: LINEN_LEDGER_VERSION, batches: [...clean.batches, ...additions] }, opts),
  };
}

export function upsertBatch(ledger: LinenLedger, draft: LinenDraft, opts?: LinenWriteOptions): LinenResult {
  const clean = sanitizeLedger(ledger);
  if (!isHouse(draft.house) || !isCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!categoryApplies(draft.house, draft.category)) return fail(clean, 'amenity', opts);
  const labelRaw = typeof draft.label === 'string' ? draft.label : '';
  if (draft.notes !== undefined && typeof draft.notes !== 'string') return fail(clean, 'invalid', opts);
  const notesRaw = typeof draft.notes === 'string' ? draft.notes : null;
  if (textForbidden(draft.house, labelRaw)) return fail(clean, 'amenity', opts);
  if (notesRaw !== null && textForbidden(draft.house, notesRaw)) return fail(clean, 'amenity', opts);
  const label = scrubLinenNote(labelRaw, draft.house, LABEL_LIMIT);
  if (!usableText(label)) return fail(clean, 'invalid', opts);
  const parTargetSets = integerIn(draft.parTargetSets, 1, PAR_MAX);
  if (parTargetSets == null) return fail(clean, 'invalid', opts);
  const requested = draft.id ? safeId(draft.id) : `${draft.house}:${draft.category}`;
  if (!requested || houseFromId(requested) !== draft.house) return fail(clean, 'invalid', opts);
  const existing = clean.batches.find((batch) => batch.id === requested);
  if (existing && opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  let condition: LinenCondition = existing?.condition ?? 'uninspected';
  if (draft.condition !== undefined) {
    if (!isCondition(draft.condition)) return fail(clean, 'invalid', opts);
    condition = draft.condition;
  }
  let activeGoodSets = existing?.activeGoodSets ?? null;
  if (draft.activeGoodSets !== undefined) {
    if (draft.activeGoodSets === null) activeGoodSets = null;
    else {
      const parsed = integerIn(draft.activeGoodSets, 0, COUNT_MAX);
      if (parsed == null) return fail(clean, 'invalid', opts);
      activeGoodSets = parsed;
    }
  }
  let retiredSets = existing?.retiredSets ?? 0;
  if (draft.retiredSets !== undefined) {
    const parsed = integerIn(draft.retiredSets, 0, RETIRED_MAX);
    if (parsed == null) return fail(clean, 'invalid', opts);
    retiredSets = parsed;
  }
  let lastInspectedIso = existing?.lastInspectedIso ?? null;
  if (draft.lastInspectedIso !== undefined) {
    if (draft.lastInspectedIso === null) lastInspectedIso = null;
    else if (!isIsoDate(draft.lastInspectedIso)) return fail(clean, 'invalid', opts);
    else lastInspectedIso = draft.lastInspectedIso;
  }
  const notes = scrubLinenNote(notesRaw ?? existing?.notes ?? '', draft.house);
  const next: LinenBatch = {
    id: requested,
    house: draft.house,
    category: draft.category,
    label,
    parTargetSets,
    activeGoodSets,
    retiredSets,
    condition,
    lastInspectedIso,
    notes,
  };
  const batches = existing ? clean.batches.map((batch) => (batch.id === next.id ? next : batch)) : [...clean.batches, next];
  return { ok: true, id: next.id, ledger: projectLedger({ version: LINEN_LEDGER_VERSION, batches }, opts) };
}

export function logCountAudit(ledger: LinenLedger, id: string, activeGoodSets: number, opts?: LinenWriteOptions): LinenResult {
  const today = opts?.todayIso;
  if (!today || !isIsoDate(today)) return fail(sanitizeLedger(ledger), 'invalid', opts);
  if (integerIn(activeGoodSets, 0, COUNT_MAX) == null) return fail(sanitizeLedger(ledger), 'invalid', opts);
  return mapBatch(ledger, id, opts, (batch) => ({ ...batch, activeGoodSets, lastInspectedIso: today }));
}

export function retireOneSet(ledger: LinenLedger, id: string, opts?: LinenWriteOptions): LinenResult {
  return mapBatch(ledger, id, opts, (batch) => {
    if (batch.activeGoodSets == null) return 'uncounted';
    if (batch.activeGoodSets <= 0 || batch.retiredSets >= RETIRED_MAX) return 'invalid';
    return { ...batch, activeGoodSets: batch.activeGoodSets - 1, retiredSets: batch.retiredSets + 1 };
  });
}

export function setCondition(ledger: LinenLedger, id: string, condition: LinenCondition, opts?: LinenWriteOptions): LinenResult {
  if (!isCondition(condition)) return fail(sanitizeLedger(ledger), 'invalid', opts);
  return mapBatch(ledger, id, opts, (batch) => ({ ...batch, condition }));
}

export function setBatchNotes(ledger: LinenLedger, id: string, notes: string, opts?: LinenWriteOptions): LinenResult {
  if (typeof notes !== 'string') return fail(sanitizeLedger(ledger), 'invalid', opts);
  return mapBatch(ledger, id, opts, (batch) => {
    if (textForbidden(batch.house, notes)) return 'amenity';
    return { ...batch, notes: scrubLinenNote(notes, batch.house) };
  });
}

/**
 * First match wins: retire now, then an uncounted shelf, then a short count,
 * then a missing or stale inspection, then ready.
 * Exactly 90 days is still current. The next day is audit-due.
 */
export function linenReadiness(
  batch: Pick<LinenBatch, 'activeGoodSets' | 'parTargetSets' | 'condition' | 'lastInspectedIso'>,
  todayIso: string,
): LinenStatus {
  if (batch.condition === 'retire_now') return 'retire_action';
  if (batch.activeGoodSets == null) return 'uncounted';
  if (batch.activeGoodSets < batch.parTargetSets) return 'below_par';
  if (inspectionIsStale(batch.lastInspectedIso, todayIso)) return 'audit_due';
  return 'ready';
}

function inspectionIsStale(last: string | null, todayIso: string): boolean {
  if (!last || !isIsoDate(last)) return true;
  if (!isIsoDate(todayIso)) return false;
  return addDays(last, AUDIT_WINDOW_DAYS) < todayIso;
}

function shortfallOf(batch: LinenBatch): number | null {
  if (batch.activeGoodSets == null) return null;
  return Math.max(0, batch.parTargetSets - batch.activeGoodSets);
}

function guidanceFor(batch: LinenBatch, status: LinenStatus): string {
  if (status === 'retire_action') return 'Retire the worn sets before they go back on a bed.';
  if (status === 'uncounted') return 'Good sets are uncounted. Par is a target, not a count.';
  if (status === 'below_par') {
    const short = batch.parTargetSets - (batch.activeGoodSets ?? 0);
    const noun = short === 1 ? 'set' : 'sets';
    return `Short ${short} ${noun} of the triple par. Replace them before the next arrival.`;
  }
  if (status === 'audit_due') {
    if (!batch.lastInspectedIso) return 'No inspection date is on file.';
    return `Last inspection ${batch.lastInspectedIso} is more than ${AUDIT_WINDOW_DAYS} days old.`;
  }
  return 'At triple par, with a current inspection.';
}

function toRow(batch: LinenBatch, todayIso: string): LinenRow {
  const status = linenReadiness(batch, todayIso);
  return {
    ...cloneBatch(batch),
    houseLabel: HOUSE_LABEL[batch.house],
    pill: HOUSE_PILL[batch.house],
    categoryLabel: CATEGORY_LABEL[batch.category],
    conditionLabel: CONDITION_LABEL[batch.condition],
    status,
    statusLabel: STATUS_LABEL[status],
    grounds: batchGrounds(batch.house, batch.category),
    shortfall: shortfallOf(batch),
    guidance: guidanceFor(batch, status),
  };
}

function selectedHouse(query: LinenQuery): LinenHouseId | 'all' | 'none' {
  if (query.hideLindon === true && query.house === 'lindon') return 'none';
  if (!query.house || query.house === 'all') return 'all';
  return isHouse(query.house) ? query.house : 'all';
}

function selectedCategory(query: LinenQuery): LinenCategory | 'all' {
  if (!query.category || query.category === 'all') return 'all';
  return isCategory(query.category) ? query.category : 'all';
}

function selectedStatus(query: LinenQuery): LinenStatusFilter {
  if (!query.status || !isStatusFilter(query.status)) return 'all';
  return query.status;
}

export function linenRows(ledger: LinenLedger, query: LinenQuery = {}): LinenRow[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  const category = selectedCategory(query);
  const status = selectedStatus(query);
  const today = query.todayIso && isIsoDate(query.todayIso) ? query.todayIso : '';
  const rows: LinenRow[] = [];
  for (const batch of projectLedger(ledger, { hideLindon: query.hideLindon === true }).batches) {
    if (house !== 'all' && batch.house !== house) continue;
    if (category !== 'all' && batch.category !== category) continue;
    const row = toRow(batch, today);
    if (status !== 'all' && row.status !== status) continue;
    rows.push(row);
  }
  return rows;
}

export function linenCounts(rows: readonly LinenRow[]): LinenCounts {
  const counts: LinenCounts = {
    batches: rows.length,
    uncounted: 0,
    below_par: 0,
    retire_action: 0,
    audit_due: 0,
    ready: 0,
    retiredSets: 0,
    setsShort: 0,
  };
  for (const row of rows) {
    counts[row.status] += 1;
    counts.retiredSets += row.retiredSets;
    if (row.status === 'below_par' && row.shortfall) counts.setsShort += row.shortfall;
  }
  return counts;
}

function scopeLine(query: LinenQuery): string {
  const picked = selectedHouse(query);
  if (picked === 'none') return 'No house is in this view.';
  const houses = picked === 'all' ? visibleLinenHouses(query.hideLindon === true) : [picked];
  const names = houses.map((house) => `${HOUSE_LABEL[house]} (sleeps ${SLEEPS[house]})`);
  return `Triple-par linen for ${joinList(names)}. One set in use, one in the wash, and one in the closet. Counts stay blank until logged.`;
}

export function linenBrief(ledger: LinenLedger, query: LinenQuery = {}): string {
  const rows = linenRows(ledger, query);
  const counts = linenCounts(rows);
  const lines = ['Utah Mountain Luxury', 'Housekeeping Linen Audit & Replacement Brief', '', scopeLine(query), ''];
  if (rows.length === 0) {
    lines.push('No linen batches are in this view.');
  } else {
    let lastHouse: LinenHouseId | null = null;
    for (const row of rows) {
      if (row.house !== lastHouse) {
        if (lastHouse) lines.push('');
        lines.push(`${row.houseLabel} · sleeps ${SLEEPS[row.house]}`);
        lastHouse = row.house;
      }
      lines.push(row.categoryLabel);
      lines.push(row.label);
      const counted = row.activeGoodSets == null ? 'uncounted' : String(row.activeGoodSets);
      lines.push(`Par ${row.parTargetSets}. Good sets: ${counted}. Retired: ${row.retiredSets}.`);
      lines.push(`Condition: ${row.conditionLabel}. Readiness: ${row.statusLabel}.`);
      lines.push(row.guidance);
      if (row.grounds) lines.push(row.grounds);
      if (row.notes) lines.push(`Notes: ${row.notes}`);
    }
  }
  lines.push('');
  lines.push(`Batches: ${counts.batches}`);
  lines.push(`Uncounted: ${counts.uncounted}`);
  lines.push(`Below par: ${counts.below_par}`);
  lines.push(`Sets short: ${counts.setsShort}`);
  lines.push(`Retire action: ${counts.retire_action}`);
  lines.push(`Audit due: ${counts.audit_due}`);
  lines.push(`Ready: ${counts.ready}`);
  lines.push(`Retired sets: ${counts.retiredSets}`);
  return `${lines.join('\n')}\n`;
}

export function escapeLinenCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportLinenCsv(ledger: LinenLedger, query: LinenQuery = {}): string {
  const lines = ['house,category,label,par_target_sets,active_good_sets,shortfall,retired_sets,condition,last_inspected,status,notes'];
  for (const row of linenRows(ledger, query)) {
    lines.push(
      [
        row.house,
        row.category,
        row.label,
        String(row.parTargetSets),
        row.activeGoodSets == null ? '' : String(row.activeGoodSets),
        row.shortfall == null ? '' : String(row.shortfall),
        String(row.retiredSets),
        row.condition,
        row.lastInspectedIso ?? '',
        row.status,
        row.notes,
      ]
        .map(escapeLinenCsvCell)
        .join(','),
    );
  }
  return `${lines.join('\n')}\n`;
}

export function exportLinenJson(ledger: LinenLedger, query: LinenQuery = {}): string {
  const rows = linenRows(ledger, query);
  const picked = selectedHouse(query);
  const body = {
    version: LINEN_LEDGER_VERSION,
    partnerView: query.hideLindon === true,
    today: query.todayIso && isIsoDate(query.todayIso) ? query.todayIso : null,
    house: picked === 'none' ? 'all' : picked,
    category: selectedCategory(query),
    status: selectedStatus(query),
    counts: linenCounts(rows),
    rows: rows.map((row) => ({
      id: row.id,
      house: row.house,
      houseLabel: row.houseLabel,
      category: row.category,
      categoryLabel: row.categoryLabel,
      label: row.label,
      parTargetSets: row.parTargetSets,
      activeGoodSets: row.activeGoodSets,
      shortfall: row.shortfall,
      retiredSets: row.retiredSets,
      condition: row.condition,
      conditionLabel: row.conditionLabel,
      lastInspectedIso: row.lastInspectedIso,
      status: row.status,
      statusLabel: row.statusLabel,
      grounds: row.grounds,
      guidance: row.guidance,
      notes: row.notes,
    })),
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

function parseStored(raw: string | null): LinenLedger | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return sanitizeLedger({ version: LINEN_LEDGER_VERSION, batches: parsed as LinenBatch[] });
    if (!isRecord(parsed) || !Array.isArray(parsed.batches)) return null;
    return sanitizeLedger({ version: LINEN_LEDGER_VERSION, batches: parsed.batches as LinenBatch[] });
  } catch {
    return null;
  }
}

function readRaw(store: LinenStore): string | null {
  try {
    return store.getItem(LINEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function isLindonRow(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && value.house === 'lindon';
}

function rawLindonBatches(raw: string | null, taken: ReadonlySet<string>): Record<string, unknown>[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.batches)) return [];
    return parsed.batches.filter(isLindonRow).map((row) => ({ ...row })).filter((row) => {
      const id = typeof row.id === 'string' ? row.id : '';
      return id.length === 0 || !taken.has(id);
    });
  } catch {
    return [];
  }
}

export function loadLedger(store: LinenStore, opts?: { hideLindon?: boolean }): LinenLedger {
  return projectLedger(parseStored(readRaw(store)) ?? emptyLedger(), opts);
}

export function saveLedger(store: LinenStore, ledger: LinenLedger, opts?: { hideLindon?: boolean }): void {
  const hide = opts?.hideLindon === true;
  const clean = projectLedger(ledger, { hideLindon: hide });
  const taken = new Set(clean.batches.map((batch) => batch.id));
  const batches: unknown[] = hide ? [...clean.batches, ...rawLindonBatches(readRaw(store), taken)] : clean.batches;
  try {
    store.setItem(LINEN_STORAGE_KEY, JSON.stringify({ version: LINEN_LEDGER_VERSION, batches }));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}

function assertStartersHonest(): void {
  const plan = starterPlan();
  const ids = new Set<string>();
  if (plan.length === 0) throw new Error('linen starters are empty');
  for (const house of LINEN_HOUSES) {
    for (const category of LINEN_CATEGORIES) {
      const found = plan.some((batch) => batch.house === house && batch.category === category);
      const should = buildStarter(house, category) != null;
      if (found !== should) throw new Error(`linen starter ${house} ${category}`);
    }
  }
  for (const batch of plan) {
    if (ids.has(batch.id)) throw new Error(`linen duplicate ${batch.id}`);
    ids.add(batch.id);
    if (batch.id !== `${batch.house}:${batch.category}`) throw new Error(`linen id ${batch.id}`);
    if (batch.activeGoodSets !== null) throw new Error(`linen invented a count for ${batch.id}`);
    if (batch.retiredSets !== 0 || batch.condition !== 'uninspected' || batch.lastInspectedIso !== null || batch.notes !== '') {
      throw new Error(`linen starter state ${batch.id}`);
    }
    if (!Number.isInteger(batch.parTargetSets) || batch.parTargetSets < 1) throw new Error(`linen par ${batch.id}`);
    if (batch.parTargetSets !== starterPar(batch.house, batch.category)) throw new Error(`linen par drift ${batch.id}`);
    const text = `${batch.label}\n${batchGrounds(batch.house, batch.category)}`;
    if (!linenCopyIsClean(text) || textForbidden(batch.house, text)) throw new Error(`linen copy ${batch.id}`);
    if (batch.house !== 'river' && /\bsauna\b/i.test(text)) throw new Error(`linen sauna leak ${batch.id}`);
    if (batch.house === 'lindon' && (batch.category === 'spa_towels' || /\bhot tub\b/i.test(text))) {
      throw new Error(`linen lindon spa leak ${batch.id}`);
    }
  }
  if (!plan.some((batch) => batch.house === 'river' && batch.category === 'spa_towels')) throw new Error('river spa towels missing');
  if (!plan.some((batch) => batch.house === 'ranch' && batch.category === 'spa_towels')) throw new Error('ranch spa towels missing');
  if (plan.some((batch) => batch.house === 'lindon' && batch.category === 'spa_towels')) throw new Error('lindon spa towels leaked');
}

assertStartersHonest();
