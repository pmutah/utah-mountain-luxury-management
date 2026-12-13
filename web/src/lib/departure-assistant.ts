import { houseFacts, houseProfile } from './house-catalog';
import { houseRules } from './house-rules';
import { houseCheckout, houseStay } from './house-stay';
import type { HouseId } from './market/types';

/**
 * Checkout-morning companion for one stay.
 *
 * Steps come from the published checkout list (`houseCheckout`) and, when that list
 * does not already name the amenity, from a cover or off check for a hot tub or
 * barrel sauna the house catalog actually publishes. Quiet hours, pets, and other
 * stay rules stay off the list. Entry secrets, network logins, phone numbers, and prices stay off.
 */

export const DEPARTURE_STORAGE_KEY = 'uml-departure-checklist-v1';

export const DEPARTURE_WINGS = ['whole', 'main', 'rec', 'garage'] as const;
export type DepartureWing = (typeof DEPARTURE_WINGS)[number];

/** Personal reminders. They are not published chores and do not count toward leaving. */
export const DEPARTURE_FORGOT = [
  { id: 'chargers', label: 'Chargers' },
  { id: 'ski-passes', label: 'Ski passes' },
  { id: 'kids-items', label: "Kids' items" },
] as const;

export type DepartureSource = 'stay-guide' | 'house-rule' | 'amenity';

export type DepartureItem = {
  id: string;
  label: string;
  source: DepartureSource;
  /** The checkout sentence, house-rule sentence, or catalog amenity this step is taken from. */
  published: string;
};

export type DepartureProgress = {
  completedCount: number;
  totalCount: number;
  percent: number;
  readyToDepart: boolean;
};

export type DeparturePlan = {
  house: HouseId;
  wing: DepartureWing | null;
  placeName: string;
  checkOutClock: string;
  checkOutDate: string | null;
  checkOutDateLabel: string | null;
  guestName: string | null;
  stayKey: string;
  items: DepartureItem[];
  reminders: typeof DEPARTURE_FORGOT;
};

export type DepartureInput = {
  house: HouseId;
  wing?: string | null;
  checkOutDate?: string | null;
  guestName?: string | null;
};

export type DepartureStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const WING_NAME: Record<DepartureWing, string> = {
  whole: 'Whole house',
  main: 'Main Lodge',
  rec: 'Recreation Wing',
  garage: 'Garage Suite',
};

const SECRET = /door\s*code|wi-?fi|password/i;
const PHONE = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b|\b\d{3}-\d{3}-\d{4}\b/;

/** A line safe to show a guest or to hand to Nora. */
export function isDeparturePublic(text: string): boolean {
  const line = text.trim();
  if (!line || line.includes('$') || SECRET.test(line) || PHONE.test(line)) return false;
  return true;
}

export function resolveDepartureWing(house: HouseId, wing: string | null | undefined): DepartureWing | null {
  if (house !== 'river') return null;
  if (wing === 'whole' || wing === 'main' || wing === 'rec' || wing === 'garage') return wing;
  return 'whole';
}

function slug(label: string): string {
  const id = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return id || 'step';
}

function uniqueIds(items: DepartureItem[]): DepartureItem[] {
  const seen = new Set<string>();
  return items.map((item) => {
    let id = item.id;
    let n = 2;
    while (seen.has(id)) {
      id = `${item.id}-${n}`;
      n += 1;
    }
    seen.add(id);
    return id === item.id ? item : { ...item, id };
  });
}

function sentences(text: string): string[] {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line) return [];
  return line
    .split(/(?<=\.)\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function catalogAmenity(house: HouseId, pattern: RegExp): string | null {
  for (const group of houseProfile(house).amenityGroups) {
    for (const item of group.items) {
      const name = item.trim();
      if (pattern.test(name) && isDeparturePublic(name)) return name;
    }
  }
  return null;
}

/**
 * Outdoor hot tub and sauna checks belong on a whole-house or main-lodge departure.
 * The recreation wing and the garage suite do not publish those amenities.
 * Ranch and Lindon are one place, so the catalog — not a wing — decides.
 */
function spaOnDeparture(house: HouseId, wing: DepartureWing | null): boolean {
  if (house !== 'river') return true;
  return wing === 'whole' || wing === 'main';
}

function ruleDepartureSentence(house: HouseId, pattern: RegExp): string | null {
  for (const rule of houseRules(house)) {
    for (const part of sentences(rule.text)) {
      if (!pattern.test(part) || !/cover|turn off|switch off|shut off/i.test(part)) continue;
      const line = part.endsWith('.') ? part : `${part}.`;
      if (isDeparturePublic(line)) return line;
    }
  }
  return null;
}

function checkOutClock(house: HouseId): string {
  const catalog = houseFacts(house).find((row) => row.label === 'Check-out')?.value.trim() ?? '';
  const stay = houseStay(house).checkOut.trim();
  const clock = isDeparturePublic(catalog) ? catalog : stay;
  return isDeparturePublic(clock) ? clock : '';
}

function safeDate(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return value;
}

function dateLabel(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day)).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function safeGuest(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const text = value.replace(/\s+/g, ' ').trim();
  if (!text || text.length > 80 || !/[A-Za-z]/.test(text) || !isDeparturePublic(text)) return null;
  return text;
}

function stayGuideItems(house: HouseId): DepartureItem[] {
  const items: DepartureItem[] = [];
  for (const step of houseCheckout(house)) {
    const label = step.trim();
    if (!isDeparturePublic(label)) continue;
    items.push({ id: slug(label), label, source: 'stay-guide', published: label });
  }
  return items;
}

function amenityDepartureItems(house: HouseId, wing: DepartureWing | null): DepartureItem[] {
  if (!spaOnDeparture(house, wing)) return [];
  const checkout = houseCheckout(house);
  const items: DepartureItem[] = [];
  const tubName = catalogAmenity(house, /\bhot tub\b/i);
  if (tubName && !checkout.some((step) => /\bhot tub\b/i.test(step))) {
    const fromRule = ruleDepartureSentence(house, /\bhot tub\b/i);
    const label = fromRule ?? 'Cover the hot tub.';
    items.push({
      id: slug(label),
      label,
      source: fromRule ? 'house-rule' : 'amenity',
      published: fromRule ?? tubName,
    });
  }
  const saunaName = catalogAmenity(house, /\bsauna\b/i);
  if (saunaName && !checkout.some((step) => /\bsauna\b/i.test(step))) {
    const fromRule = ruleDepartureSentence(house, /\bsauna\b/i);
    const label = fromRule ?? (/\bbarrel\b/i.test(saunaName) ? 'Turn the barrel sauna off.' : 'Turn the sauna off.');
    items.push({
      id: slug(label),
      label,
      source: fromRule ? 'house-rule' : 'amenity',
      published: fromRule ?? saunaName,
    });
  }
  return items.filter((item) => isDeparturePublic(item.label));
}

export function departureStayKey(input: {
  house: HouseId;
  wing: DepartureWing | null;
  checkOutDate: string | null;
  guestName: string | null;
}): string {
  const guest = input.guestName ? slug(input.guestName) || 'guest' : 'guest';
  return [input.house, input.wing ?? 'house', input.checkOutDate ?? 'undated', guest].join(':');
}

export function buildDeparturePlan(input: DepartureInput): DeparturePlan {
  const house = input.house;
  const wing = resolveDepartureWing(house, input.wing);
  const checkOutDate = safeDate(input.checkOutDate);
  const guestName = safeGuest(input.guestName);
  const placeName = wing ? `${HOUSE_NAME[house]} — ${WING_NAME[wing]}` : HOUSE_NAME[house];
  return {
    house,
    wing,
    placeName,
    checkOutClock: checkOutClock(house),
    checkOutDate,
    checkOutDateLabel: checkOutDate ? dateLabel(checkOutDate) : null,
    guestName,
    stayKey: departureStayKey({ house, wing, checkOutDate, guestName }),
    items: uniqueIds([...stayGuideItems(house), ...amenityDepartureItems(house, wing)]),
    reminders: DEPARTURE_FORGOT,
  };
}

/** Which published spa amenities this departure actually asks the guest to close. */
export function departureSpaKinds(house: HouseId, wing?: string | null): Array<'hot-tub' | 'sauna'> {
  const text = buildDeparturePlan({ house, wing }).items.map((item) => item.label).join('\n');
  const kinds: Array<'hot-tub' | 'sauna'> = [];
  if (/\bhot tub\b/i.test(text)) kinds.push('hot-tub');
  if (/\bsauna\b/i.test(text)) kinds.push('sauna');
  return kinds;
}

export function departureProgress(items: readonly { id: string }[], completedIds: readonly string[]): DepartureProgress {
  const totalCount = items.length;
  const have = new Set(completedIds);
  const completedCount = items.filter((item) => have.has(item.id)).length;
  const percent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
  return {
    completedCount,
    totalCount,
    percent,
    readyToDepart: totalCount > 0 && completedCount === totalCount,
  };
}

export function toggleDepartureCheck(ids: readonly string[], id: string): string[] {
  const key = id.trim();
  if (!key) return [...ids];
  return ids.includes(key) ? ids.filter((item) => item !== key) : [...ids, key];
}

function cleanIds(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const ids = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return [...new Set(ids)];
}

function readBlob(storage: DepartureStorage | null | undefined): Record<string, string[]> {
  if (!storage) return {};
  let raw: string | null;
  try {
    raw = storage.getItem(DEPARTURE_STORAGE_KEY);
  } catch {
    return {};
  }
  if (typeof raw !== 'string' || !raw.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const ids = cleanIds(value);
      if (!key || !ids) continue;
      out[key] = ids;
    }
    return out;
  } catch {
    return {};
  }
}

export function loadDepartureChecks(storage: DepartureStorage | null | undefined, stayKey: string): string[] {
  const key = stayKey.trim();
  if (!key) return [];
  return readBlob(storage)[key] ?? [];
}

export function saveDepartureChecks(
  storage: DepartureStorage | null | undefined,
  stayKey: string,
  ids: readonly string[],
): void {
  const key = stayKey.trim();
  if (!storage || !key) return;
  const blob = readBlob(storage);
  blob[key] = cleanIds([...ids]) ?? [];
  try {
    storage.setItem(DEPARTURE_STORAGE_KEY, JSON.stringify(blob));
  } catch {
    // The list on screen still works when storage is blocked or full.
  }
}

export function checkoutConfirmationNote(plan: DeparturePlan, completedIds: readonly string[]): string {
  const progress = departureProgress(plan.items, completedIds);
  const have = new Set(completedIds);
  const doneLabels = plan.items.filter((item) => have.has(item.id)).map((item) => item.label);
  const openLabels = plan.items.filter((item) => !have.has(item.id)).map((item) => item.label);
  const lines: string[] = ['Checkout confirmation for Nora', plan.placeName];
  if (plan.guestName) lines.push(`Guest: ${plan.guestName}`);
  if (plan.checkOutDateLabel) lines.push(`Checkout date: ${plan.checkOutDateLabel}`);
  if (plan.checkOutClock) lines.push(`Checkout is ${plan.checkOutClock}.`);
  lines.push('');
  if (progress.readyToDepart) {
    lines.push("We've checked out.");
    lines.push(`Departure list: ${progress.completedCount} of ${progress.totalCount} complete.`);
    lines.push('Housekeeping can start the turnaround if the family left ahead of schedule.');
    if (doneLabels.length > 0) {
      lines.push('');
      lines.push('Done before leaving:');
      for (const label of doneLabels) lines.push(`- ${label}`);
    }
  } else {
    lines.push('Checkout is still in progress.');
    lines.push(`Departure list: ${progress.completedCount} of ${progress.totalCount} complete.`);
    lines.push('The house is not ready for turnaround yet.');
    if (openLabels.length > 0) {
      lines.push('');
      lines.push('Still open:');
      for (const label of openLabels) lines.push(`- ${label}`);
    }
  }
  lines.push('');
  lines.push('Late checkout requests depend on same-day turnaround availability.');
  lines.push('This note does not book a later leave.');
  return lines
    .filter((line) => line === '' || isDeparturePublic(line.replace(/^- /, '')))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
