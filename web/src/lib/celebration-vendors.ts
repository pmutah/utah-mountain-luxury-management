/**
 * Cake, florist, catering, grocery-delivery, and photographer sourcing for a stay.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. Quiet hours come from
 * `quietHoursSentence` and render through `formatQuietClock`. The Sunday line is
 * `SUNDAY_HOURS_REMINDER` itself. Map links use `googleMapsSearchUrl`. House lines
 * are citations of the listing, the canyon pins, and the published US-189 winter
 * note. Together is the River House and the Ranch House. The Lindon House stays out.
 *
 * Searches are map queries. This module does not name a vendor, a phone number, a
 * price, or a score. The sheet is a coordination note for the group or for Nora.
 * It does not book a vendor or send a request. Pure functions never touch the DOM.
 * Persistence goes through a Storage-shaped adapter and swallows quota and privacy errors.
 */

import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { googleMapsSearchUrl, kitchenLine, PROVISION_HOUSE_LABEL, SUNDAY_HOURS_REMINDER } from './canyon-provisions';
import { formatQuietClock } from './gathering-layout';
import { houseProfile } from './house-catalog';
import { eventHoldLine, quietHoursSentence } from './house-rules';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

export const VENDOR_STORAGE_PREFIX = 'uml-celebration-vendors-v1';

export const VENDOR_STORAGE_CHAR_LIMIT = 20000;

export const VENDOR_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export type VendorHouse = (typeof VENDOR_HOUSES)[number];

export const VENDOR_OCCASIONS = ['wedding_weekend', 'family_reunion', 'milestone_birthday', 'corporate_offsite'] as const;

export type VendorOccasion = (typeof VENDOR_OCCASIONS)[number];

export const VENDOR_CATEGORIES = [
  'bakery_cake',
  'florals',
  'catering_chef',
  'photography',
  'grocery_delivery',
  'decor_supplies',
] as const;

export type VendorCategory = (typeof VENDOR_CATEGORIES)[number];

export const VENDOR_STATUSES = ['to_source', 'contacted', 'confirmed'] as const;

export type VendorStatus = (typeof VENDOR_STATUSES)[number];

export const VENDOR_OCCASION_LABEL: Record<VendorOccasion, string> = {
  wedding_weekend: 'Wedding weekend',
  family_reunion: 'Family reunion',
  milestone_birthday: 'Milestone birthday',
  corporate_offsite: 'Corporate offsite',
};

export const VENDOR_CATEGORY_LABEL: Record<VendorCategory, string> = {
  bakery_cake: 'Cake and bakery',
  florals: 'Florist',
  catering_chef: 'Catering and private chef',
  photography: 'Photographer',
  grocery_delivery: 'Grocery delivery',
  decor_supplies: 'Decor and supplies',
};

export const VENDOR_STATUS_LABEL: Record<VendorStatus, string> = {
  to_source: 'To source',
  contacted: 'Contacted',
  confirmed: 'Confirmed',
};

export const VENDOR_CATEGORY_DETAIL: Record<VendorCategory, string> = {
  bakery_cake:
    'Search bakeries for a celebration cake. Confirm the order window on the live listing before you count on a Sunday pickup.',
  florals: 'Search florists for arrangements and delivery timing. Confirm Sunday hours on the live listing.',
  catering_chef:
    'Search caterers and private chefs for a drop-off or an on-site meal. An on-site visit still needs Nora before arrival.',
  photography:
    'Search photographers for the occasion. Confirm availability on the live listing. A photographer on site is a day visitor.',
  grocery_delivery:
    'Search grocery delivery that serves the valley. Confirm the delivery window and Sunday hours on the live listing.',
  decor_supplies: 'Search shops for celebration decor and table supplies. Confirm Sunday hours before a pickup.',
};

export const VENDOR_OCCASION_DETAIL: Record<VendorOccasion, string> = {
  wedding_weekend:
    'A wedding weekend starts with every sourcing category turned on. Toggle off anything the group is bringing. The house rules on parties and events still apply.',
  family_reunion:
    'A family reunion starts with a cake, catering, grocery delivery, and decor. Florals and a photographer stay off until you turn them on.',
  milestone_birthday:
    'A milestone birthday starts with a cake, florals, catering, a photographer, and decor. Grocery delivery stays off until you turn it on.',
  corporate_offsite:
    'A corporate offsite starts with catering, a photographer, and grocery delivery. Confirm day visitors with Nora before arrival.',
};

export const VENDOR_OCCASION_NEEDED: Record<VendorOccasion, readonly VendorCategory[]> = {
  wedding_weekend: [...VENDOR_CATEGORIES],
  family_reunion: ['bakery_cake', 'catering_chef', 'grocery_delivery', 'decor_supplies'],
  milestone_birthday: ['bakery_cake', 'florals', 'catering_chef', 'photography', 'decor_supplies'],
  corporate_offsite: ['catering_chef', 'photography', 'grocery_delivery'],
};

export const VENDOR_PLACE_ANCHORS = ['Orem', 'Provo', 'Lindon', 'Sundance', 'Heber Valley'] as const;

export const VENDOR_NOTE_LIMIT = 180;

export const VENDOR_NORA_LINE =
  'Confirm on-site vendors, catering drop-offs, or day visitors with Nora before arrival.';

export const VENDOR_SUNDAY_SHOPS = 'Local bakeries, florists, and specialty shops often close on Sundays.';

export const VENDOR_VERIFY_LINE =
  'Open the map search and confirm live hours, reviews, and availability. This guide does not publish a phone number, a price, or a score.';

export const VENDOR_DAY_VISITOR_LINE = 'Day visitors and vendor crews sit outside the published overnight count.';

export const VENDOR_QUIET_CREW_LINE = 'Vendor crews on site follow those quiet hours.';

export const VENDOR_SHEET_HEADING = 'Celebration Vendor Coordination Sheet';

export const VENDOR_SHEET_CLOSING = 'This sheet does not book a vendor, place an order, or send a request.';

export const VENDOR_SHEET_SHARE = 'Paste it into the family text or send it to Nora.';

export const VENDOR_COPY_LABEL = 'Copy Celebration Vendor Coordination Sheet';

export const VENDOR_RESET_LABEL = 'Reset shortlist';

const STORAGE_VERSION = 1;
const DOLLAR = String.fromCharCode(36);
const UTAH_PREFIXES = ['801', '435'] as const;

const SEARCH_TERM: Record<VendorCategory, string> = {
  bakery_cake: 'bakery cake',
  florals: 'florist',
  catering_chef: 'catering chef',
  photography: 'photographer',
  grocery_delivery: 'grocery delivery',
  decor_supplies: 'party decor supplies',
};

const HOUSE_FOCUS: Record<VendorHouse, string> = {
  river: 'Provo Canyon Vivian Park',
  ranch: 'Lindon foothills',
  lindon: 'Utah Valley',
  together: 'Provo Canyon Vivian Park Lindon foothills',
};

const BOOKING = /\b(?:book now|instantly book|instant book|instant-book|pay now)\b/gi;
const EMAIL = /\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g;
const PHONE = /\b\d{3}[-.)\s]+\d{3}[-.\s]+\d{4}\b/g;
const RATING = /\b\d(?:\.\d)?\s*\/\s*5\b|\b\d(?:\.\d)?\s*-?\s*stars?\b|\bstar ratings?\b|\brated\s+\d(?:\.\d)?\b/gi;
const SECRET_CLAUSE = /\b(?:door\s*codes?|wi-?fi|wifi|passwords?)\b[^.]*\.?\s*/gi;

export type VendorLine = {
  category: VendorCategory;
  needed: boolean;
  status: VendorStatus;
  note: string;
};

export type VendorPlan = {
  house: VendorHouse;
  occasion: VendorOccasion;
  lines: readonly VendorLine[];
};

export type VendorInput = {
  house?: unknown;
  occasion?: unknown;
  lines?: unknown;
};

/** `Storage` satisfies this. The desk passes its own storage object in. */
export type VendorStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type VendorEntry = {
  category: VendorCategory;
  label: string;
  detail: string;
  mapsQuery: string;
  mapsUrl: string;
};

export type VendorDesk = {
  plan: VendorPlan;
  label: string;
  sleeps: number;
  clock: string;
  guard: string;
  sundayShops: string;
  sundayReminder: string;
  staging: string;
  kitchen: string;
  setting: string;
  occasionLabel: string;
  occasionDetail: string;
  directory: readonly VendorEntry[];
  sheet: string;
};

export function isVendorHouse(value: unknown): value is VendorHouse {
  return typeof value === 'string' && (VENDOR_HOUSES as readonly string[]).includes(value);
}

export function isVendorOccasion(value: unknown): value is VendorOccasion {
  return typeof value === 'string' && (VENDOR_OCCASIONS as readonly string[]).includes(value);
}

export function isVendorCategory(value: unknown): value is VendorCategory {
  return typeof value === 'string' && (VENDOR_CATEGORIES as readonly string[]).includes(value);
}

export function isVendorStatus(value: unknown): value is VendorStatus {
  return typeof value === 'string' && (VENDOR_STATUSES as readonly string[]).includes(value);
}

export function vendorHouseLabel(house: VendorHouse): string {
  return PROVISION_HOUSE_LABEL[house];
}

/** Together is the River House and the Ranch House. The Lindon House stays out of that scope. */
export function vendorHousesIn(house: VendorHouse): HouseId[] {
  if (house === 'together') return ['river', 'ranch'];
  return [house];
}

/** Published overnight count. Together is the Ranch plus the River, never a third copy of the sum. */
export function vendorSleeps(house: VendorHouse): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

export function vendorStorageKey(house: VendorHouse): string {
  return `${VENDOR_STORAGE_PREFIX}:${house}`;
}

export function vendorOccasionNeeds(occasion: VendorOccasion, category: VendorCategory): boolean {
  return VENDOR_OCCASION_NEEDED[occasion].includes(category);
}

export function vendorTextViolations(text: string): string[] {
  const hits: string[] = [];
  if (text.includes(DOLLAR)) hits.push('price');
  if (UTAH_PREFIXES.some((prefix) => text.includes(`${prefix}-`)) || /\b\d{3}[-.)\s]+\d{3}[-.\s]+\d{4}\b/.test(text)) {
    hits.push('phone');
  }
  if (/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/.test(text)) hits.push('email');
  if (/door\s*code/i.test(text)) hits.push('door-code');
  if (/wi-?fi|\bwifi\b/i.test(text)) hits.push('wifi');
  if (/password/i.test(text)) hits.push('password');
  if (/\b(?:book now|instantly book|instant book|instant-book|pay now)\b/i.test(text)) hits.push('booking');
  if (/\b\d(?:\.\d)?\s*\/\s*5\b|\b\d(?:\.\d)?\s*-?\s*stars?\b|\bstar ratings?\b|\brated\s+\d(?:\.\d)?\b/i.test(text)) {
    hits.push('rating');
  }
  return hits;
}

export function scrubVendorNote(value: unknown, max = VENDOR_NOTE_LIMIT): string {
  if (typeof value !== 'string') return '';
  let text = value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/[\u2010-\u2015]/g, '-');
  text = text.replace(new RegExp(EMAIL.source, 'gi'), ' ');
  text = text.replace(new RegExp(PHONE.source, 'g'), ' ');
  text = text.replace(prefixPhonePattern(), ' ');
  for (const prefix of UTAH_PREFIXES) text = text.split(`${prefix}-`).join(' ');
  text = text.split(DOLLAR).join(' ');
  text = text.replace(new RegExp(BOOKING.source, 'gi'), ' ');
  text = text.replace(new RegExp(RATING.source, 'gi'), ' ');
  text = text.replace(new RegExp(SECRET_CLAUSE.source, 'gi'), ' ');
  const limit = Number.isInteger(max) && max > 0 ? max : 0;
  text = text
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:])/g, (gap) => gap.trim())
    .trim()
    .slice(0, limit);
  if (!text || vendorTextViolations(text).length > 0) return '';
  return text;
}

export function vendorQuietClock(house: VendorHouse): string {
  const rows = vendorHousesIn(house).map((id) => ({
    label: vendorHouseLabel(id),
    clock: formatQuietClock(quietHoursSentence(id)).trim(),
  }));
  const clocks = rows.map((row) => row.clock).filter((clock) => clock.length > 0);
  const unique = [...new Set(clocks)];
  if (unique.length === 1) return unique[0] ?? '';
  return rows
    .filter((row) => row.clock.length > 0)
    .map((row) => `${row.label} ${row.clock}`)
    .join('; ');
}

export function vendorCapacityLine(house: VendorHouse): string {
  const sleeps = vendorSleeps(house);
  const label = vendorHouseLabel(house);
  if (house === 'together') return `${label} sleep ${sleeps} overnight.`;
  return `${label} sleeps ${sleeps} overnight.`;
}

export function vendorArrivalGuard(house: VendorHouse): string {
  const clock = vendorQuietClock(house);
  return requireClean(
    joinSentences([
      VENDOR_NORA_LINE,
      vendorCapacityLine(house),
      clock ? `Quiet hours ${clock}.` : '',
      VENDOR_QUIET_CREW_LINE,
      VENDOR_DAY_VISITOR_LINE,
      ...vendorHousesIn(house).map((id) => eventHoldLine(id)),
    ]),
    `guard-${house}`,
  );
}

export function vendorSetting(house: VendorHouse): string {
  const text =
    house === 'together'
      ? `${houseProfile('ranch').setting} ${houseProfile('river').setting}`
      : houseProfile(house).setting;
  return requireClean(text.trim(), `setting-${house}`);
}

export function vendorKitchen(house: VendorHouse): string {
  return requireClean(kitchenLine(house), `kitchen-${house}`);
}

export function vendorStaging(house: VendorHouse): string {
  if (house === 'together') return togetherStaging();
  if (house === 'river') return riverStaging();
  if (house === 'ranch') return ranchStaging();
  return lindonStaging();
}

export function vendorMapsQuery(category: VendorCategory, house: VendorHouse): string {
  return [SEARCH_TERM[category], HOUSE_FOCUS[house], ...VENDOR_PLACE_ANCHORS, 'Utah'].join(' ');
}

export function vendorMapsUrl(category: VendorCategory, house: VendorHouse): string {
  return googleMapsSearchUrl(vendorMapsQuery(category, house));
}

export function vendorDirectory(house: VendorHouse): VendorEntry[] {
  return VENDOR_CATEGORIES.map((category) => {
    const mapsQuery = vendorMapsQuery(category, house);
    const detail = requireClean(VENDOR_CATEGORY_DETAIL[category], category);
    return {
      category,
      label: VENDOR_CATEGORY_LABEL[category],
      detail,
      mapsQuery,
      mapsUrl: googleMapsSearchUrl(mapsQuery),
    };
  });
}

export function createVendorPlan(input: VendorInput = {}): VendorPlan {
  const house = isVendorHouse(input.house) ? input.house : 'river';
  const occasion = isVendorOccasion(input.occasion) ? input.occasion : 'wedding_weekend';
  return {
    house,
    occasion,
    lines: VENDOR_CATEGORIES.map((category) => normalizeLine(category, lineSource(input.lines, category), occasion)),
  };
}

export function setVendorOccasion(plan: VendorPlan, occasion: unknown): VendorPlan {
  if (!isVendorOccasion(occasion) || occasion === plan.occasion) return createVendorPlan(plan);
  return createVendorPlan({
    house: plan.house,
    occasion,
    lines: plan.lines.map((line) => ({ ...line, needed: vendorOccasionNeeds(occasion, line.category) })),
  });
}

export function setVendorNeeded(plan: VendorPlan, category: unknown, needed: boolean): VendorPlan {
  if (!isVendorCategory(category)) return createVendorPlan(plan);
  return createVendorPlan({
    ...plan,
    lines: plan.lines.map((line) => (line.category === category ? { ...line, needed } : line)),
  });
}

export function setVendorStatus(plan: VendorPlan, category: unknown, status: unknown): VendorPlan {
  if (!isVendorCategory(category) || !isVendorStatus(status)) return createVendorPlan(plan);
  return createVendorPlan({
    ...plan,
    lines: plan.lines.map((line) => (line.category === category ? { ...line, status } : line)),
  });
}

export function setVendorNote(plan: VendorPlan, category: unknown, note: unknown): VendorPlan {
  if (!isVendorCategory(category)) return createVendorPlan(plan);
  return createVendorPlan({
    ...plan,
    lines: plan.lines.map((line) => (line.category === category ? { ...line, note: scrubVendorNote(note) } : line)),
  });
}

export function vendorDesk(input: VendorInput = {}): VendorDesk {
  const plan = createVendorPlan(input);
  const directory = vendorDirectory(plan.house);
  const draft = {
    plan,
    label: vendorHouseLabel(plan.house),
    sleeps: vendorSleeps(plan.house),
    clock: vendorQuietClock(plan.house),
    guard: vendorArrivalGuard(plan.house),
    sundayShops: requireClean(VENDOR_SUNDAY_SHOPS, 'sunday-shops'),
    sundayReminder: SUNDAY_HOURS_REMINDER,
    staging: vendorStaging(plan.house),
    kitchen: vendorKitchen(plan.house),
    setting: vendorSetting(plan.house),
    occasionLabel: VENDOR_OCCASION_LABEL[plan.occasion],
    occasionDetail: requireClean(VENDOR_OCCASION_DETAIL[plan.occasion], plan.occasion),
    directory,
  };
  const sheet = requireClean(renderSheet(draft), 'sheet');
  return { ...draft, sheet };
}

export function vendorSheet(input: VendorInput = {}): string {
  return vendorDesk(input).sheet;
}

export function loadVendorPlan(storage: VendorStore | null | undefined, house: VendorHouse): VendorPlan {
  const fallback = createVendorPlan({ house });
  if (!storage || !isVendorHouse(house)) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(vendorStorageKey(house));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || raw.trim().length === 0 || raw.length > VENDOR_STORAGE_CHAR_LIMIT) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return fallback;
    if (parsed.v !== STORAGE_VERSION || parsed.house !== house) return fallback;
    return createVendorPlan({ house, occasion: parsed.occasion, lines: parsed.lines });
  } catch {
    return fallback;
  }
}

export function saveVendorPlan(storage: VendorStore | null | undefined, plan: VendorPlan): void {
  if (!storage || !isVendorHouse(plan.house)) return;
  const clean = createVendorPlan(plan);
  const payload = JSON.stringify({
    v: STORAGE_VERSION,
    house: clean.house,
    occasion: clean.occasion,
    lines: clean.lines.map((line) => ({
      category: line.category,
      needed: line.needed,
      status: line.status,
      note: line.note,
    })),
  });
  if (payload.length > VENDOR_STORAGE_CHAR_LIMIT) return;
  try {
    storage.setItem(vendorStorageKey(clean.house), payload);
  } catch {
    // The shortlist on screen still works when storage is blocked or full.
  }
}

export function resetVendorPlan(storage: VendorStore | null | undefined, house: VendorHouse): VendorPlan {
  const fresh = createVendorPlan({ house });
  if (!storage || !isVendorHouse(house)) return fresh;
  try {
    storage.removeItem(vendorStorageKey(house));
  } catch {
    // A failed delete still returns the clean shortlist for the screen.
  }
  return fresh;
}

function renderSheet(desk: Omit<VendorDesk, 'sheet'>): string {
  const lines: string[] = [
    VENDOR_SHEET_HEADING,
    '',
    `House: ${desk.label}`,
    `Occasion: ${desk.occasionLabel}`,
    desk.occasionDetail,
    '',
    desk.guard,
    '',
    'Sunday',
    desk.sundayShops,
    desk.sundayReminder,
    '',
    'Staging',
    desk.staging,
    '',
    'Kitchen',
    desk.kitchen,
    '',
    'Setting',
    desk.setting,
    '',
    'Vendors',
    VENDOR_VERIFY_LINE,
  ];
  for (const entry of desk.directory) {
    const line = desk.plan.lines.find((row) => row.category === entry.category);
    lines.push(
      '',
      entry.label,
      `Needed: ${line?.needed ? 'yes' : 'no'}`,
      `Status: ${VENDOR_STATUS_LABEL[line?.status ?? 'to_source']}`,
      `Note: ${line?.note ? line.note : 'none'}`,
      entry.detail,
      entry.mapsUrl,
    );
  }
  lines.push('', VENDOR_SHEET_CLOSING, VENDOR_SHEET_SHARE);
  return lines.join('\n');
}

function normalizeLine(category: VendorCategory, raw: Record<string, unknown>, occasion: VendorOccasion): VendorLine {
  return {
    category,
    needed: typeof raw.needed === 'boolean' ? raw.needed : vendorOccasionNeeds(occasion, category),
    status: isVendorStatus(raw.status) ? raw.status : 'to_source',
    note: scrubVendorNote(raw.note),
  };
}

function lineSource(lines: unknown, category: VendorCategory): Record<string, unknown> {
  if (!Array.isArray(lines)) return {};
  for (const row of lines) {
    if (!isRecord(row) || row.category !== category) continue;
    return row;
  }
  return {};
}

function prefixPhonePattern(): RegExp {
  return new RegExp(`(?:${UTAH_PREFIXES.join('|')})-\\d{3}-\\d{4}`, 'g');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sentence(text: string): string {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function joinSentences(parts: readonly string[]): string {
  return parts.map(sentence).filter((part) => part.length > 0).join(' ');
}

function requireClean(text: string, where: string): string {
  const hits = vendorTextViolations(text);
  if (hits.length > 0) throw new Error(`Celebration vendors refused unsafe copy (${where}: ${hits.join(', ')}).`);
  return text;
}

function requirePin(id: string) {
  const pin = CANYON_PINS.find((row) => row.id === id);
  if (!pin) throw new Error(`Celebration vendors missing the ${id} pin.`);
  return pin;
}

function requireAmenity(house: HouseId, pattern: RegExp): string {
  for (const group of houseProfile(house).amenityGroups) {
    const hit = group.items.find((item) => pattern.test(item));
    if (hit && vendorTextViolations(hit).length === 0) return hit.trim();
  }
  throw new Error(`Celebration vendors missing a published amenity for ${house}.`);
}

function requireHighlightDetail(house: HouseId, pattern: RegExp): string {
  const hit = houseProfile(house).highlights.find((item) => pattern.test(item.detail));
  if (!hit || vendorTextViolations(hit.detail).length > 0) {
    throw new Error(`Celebration vendors missing a published highlight for ${house}.`);
  }
  return hit.detail.trim();
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

function us189WinterNote(): string {
  const origin = TRAVEL_ORIGINS.find((row) => row.routeTo.river.includes('US-189') && row.winterNote.includes('US-189'));
  if (!origin) throw new Error('Celebration vendors missing the US-189 winter note.');
  return origin.winterNote.trim();
}

function riverStaging(): string {
  const vivian = requirePin('vivian');
  if (!/\bUS-189\b/.test(vivian.corridor)) throw new Error('Vivian Park corridor lost US-189.');
  const wings = joinNames(RIVER_UNIT_DETAIL.map((unit) => unit.name));
  const text = joinSentences([
    houseProfile('river').setting,
    `The canyon map places Vivian Park on ${vivian.corridor}`,
    'Caterers and florists driving from Orem or Provo should plan that canyon drive and check winter US-189 road conditions before a delivery',
    us189WinterNote(),
    'This guide does not report a live road status',
    `On a partial-wing stay, ${wings} are separate bookings and share the grounds. Shared grounds are not private to one wing, and other guests may be in the rest of the house`,
  ]);
  if (!/Vivian Park/.test(text) || !/\bUS-189\b/.test(text) || !/partial-wing/.test(text) || !/shared grounds/i.test(text)) {
    throw new Error('River staging lost a required canyon line.');
  }
  if (/stone fireplace|Fenced yard and lawn|half-acre|Aquatics|The Lindon House|The Ranch House/i.test(text)) {
    throw new Error('River staging included another house.');
  }
  for (const unit of RIVER_UNIT_DETAIL) {
    if (!text.includes(unit.name)) throw new Error(`River staging lost ${unit.name}.`);
  }
  return requireClean(text, 'staging-river');
}

function ranchStaging(): string {
  const ranch = requirePin('ranch');
  if (!/Foothills/i.test(ranch.corridor)) throw new Error('Ranch corridor lost the foothills.');
  const yard = requireAmenity('ranch', /^Fenced yard and lawn$/i);
  const pergola = requireHighlightDetail('ranch', /pergola/i);
  const text = joinSentences([
    houseProfile('ranch').scale,
    `The canyon map places the house on ${ranch.corridor}`,
    ranch.note,
    'Deliveries to the Ranch House from Orem and Lindon stay on valley streets',
    `Outdoor staging: ${yard}`,
    pergola,
  ]);
  if (!/half-acre/i.test(text) || !/Lindon Foothills/.test(text) || !text.includes(yard) || !/pergola/i.test(text)) {
    throw new Error('Ranch staging lost a published yard line.');
  }
  if (/sauna|river frontage|Vivian Park|\bUS-189\b|shared grounds|partial-wing/i.test(text)) {
    throw new Error('Ranch staging claimed the wrong grounds.');
  }
  return requireClean(text, 'staging-ranch');
}

function lindonStaging(): string {
  const yard = requireAmenity('lindon', /^Fenced yard$/i);
  const hearth = requireAmenity('lindon', /^Stone fireplace$/i);
  const text = joinSentences([
    houseProfile('lindon').setting,
    'Pickup and delivery from Lindon, Orem, and Provo is the valley reach for this house',
    `Inside: ${hearth}`,
    `Outside: ${yard}`,
  ]);
  if (!text.includes(yard) || !text.includes(hearth) || !/Orem/.test(text) || !/Provo/.test(text)) {
    throw new Error('Lindon staging lost the valley reach.');
  }
  if (/sauna|hot tub|pergola|\bUS-189\b|Vivian Park|shared grounds|half-acre/i.test(text)) {
    throw new Error('Lindon staging claimed the wrong grounds.');
  }
  return requireClean(text, 'staging-lindon');
}

function togetherStaging(): string {
  const text = joinSentences([
    'This canyon compound is the River House and the Ranch House',
    riverStaging(),
    ranchStaging(),
    'The Lindon House is not part of this compound',
  ]);
  if (!/The Lindon House is not part of this compound/.test(text)) {
    throw new Error('Together staging lost the Lindon exclusion.');
  }
  if (/stone fireplace|Harcliff|Aquatics|coffee and tea station/i.test(text)) {
    throw new Error('Together staging included the Lindon House.');
  }
  if ((text.match(/The Lindon House/g) ?? []).length !== 1) {
    throw new Error('Together staging mentioned the Lindon House more than once.');
  }
  return requireClean(text, 'staging-together');
}
