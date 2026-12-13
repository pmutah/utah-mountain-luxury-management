/**
 * Owner directory of vetted local concierge partners for the three houses.
 *
 * The directory starts empty. Owners add real businesses. This module does not
 * ship sample companies, phone numbers, emails, ratings, or referral totals.
 *
 * River — Provo Canyon River House, a riverfront canyon lodge near Sundance,
 * with a hot tub, a barrel sauna, and three EV chargers. No fenced yard.
 * Ranch — Utah Mountain Ranch, Lindon foothills, with a pergola hot tub, a
 * detached casita, a game room, and a fenced yard and lawn. No sauna, septic,
 * EV chargers, or riverfront.
 * Lindon — Lindon House, Utah Valley, with a stone fireplace, a fenced yard,
 * a porch and balcony, and a grill. No hot tub, sauna, septic, or EV chargers.
 *
 * A partner session passes hideLindon. Lindon-only partners drop out of the
 * view, and Lindon is removed from shared house badges. Saves under that flag
 * put those Lindon rows and Lindon house tags back on uml-partner-referrals-v1.
 *
 * Notes drop phone numbers, emails, account numbers, door codes, network
 * passwords, prices, star ratings, and booking-push phrases.
 */

export const PARTNER_STORAGE_KEY = 'uml-partner-referrals-v1';
export const PARTNER_DIRECTORY_VERSION = 1;

export const NAME_LIMIT = 80;
export const PERK_LIMIT = 320;
export const NOTE_LIMIT = 400;
export const MAX_PARTNERS = 200;
export const MAX_REFERRALS = 100_000;

export const PARTNER_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type PartnerHouseId = (typeof PARTNER_HOUSES)[number];

export const PARTNER_CATEGORIES = [
  'private_chef',
  'fly_fishing',
  'ski_delivery',
  'airport_shuttle',
  'grocery_stocking',
  'photographer',
  'baby_gear',
  'wellness_massage',
  'lake_paddle',
] as const;
export type PartnerCategory = (typeof PARTNER_CATEGORIES)[number];

export const PARTNER_SEASONS = ['year_round', 'winter', 'summer', 'shoulder'] as const;
export type PartnerSeason = (typeof PARTNER_SEASONS)[number];

export const PARTNER_STATUSES = ['active', 'vetting', 'seasonal_pause', 'retired'] as const;
export type PartnerStatus = (typeof PARTNER_STATUSES)[number];

export const TRAVEL_SEASONS = ['winter', 'summer', 'shoulder'] as const;
export type TravelSeason = (typeof TRAVEL_SEASONS)[number];

export const HOUSE_LABEL: Record<PartnerHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const CATEGORY_LABEL: Record<PartnerCategory, string> = {
  private_chef: 'Private chef',
  fly_fishing: 'Fly fishing',
  ski_delivery: 'Ski delivery',
  airport_shuttle: 'Airport shuttle',
  grocery_stocking: 'Grocery stocking',
  photographer: 'Photographer',
  baby_gear: 'Baby gear',
  wellness_massage: 'Wellness and massage',
  lake_paddle: 'Lake and paddle',
};

export const SEASON_LABEL: Record<PartnerSeason, string> = {
  year_round: 'Year round',
  winter: 'Winter',
  summer: 'Summer',
  shoulder: 'Shoulder',
};

export const STATUS_LABEL: Record<PartnerStatus, string> = {
  active: 'Active',
  vetting: 'Vetting',
  seasonal_pause: 'Seasonal pause',
  retired: 'Retired',
};

export type HouseFact = {
  label: string;
  place: string;
  offers: string;
  omits: string;
};

export const HOUSE_FACT: Record<PartnerHouseId, HouseFact> = {
  river: {
    label: HOUSE_LABEL.river,
    place: 'Riverfront canyon lodge near Sundance',
    offers: 'Hot tub, barrel sauna, and three EV chargers',
    omits: 'No fenced yard',
  },
  ranch: {
    label: HOUSE_LABEL.ranch,
    place: 'Lindon foothills',
    offers: 'Pergola hot tub, detached casita, game room, and a fenced yard and lawn',
    omits: 'No sauna, septic, EV chargers, or riverfront',
  },
  lindon: {
    label: HOUSE_LABEL.lindon,
    place: 'Utah Valley in Lindon',
    offers: 'Stone fireplace, fenced yard, porch and balcony, and a grill',
    omits: 'No hot tub, sauna, septic, or EV chargers',
  },
};

export type PartnerRecord = {
  id: string;
  name: string;
  category: PartnerCategory;
  houses: PartnerHouseId[];
  season: PartnerSeason;
  status: PartnerStatus;
  guestPerk: string;
  hostNote: string;
  referralCount: number;
  lastReferredIso: string | null;
  createdIso: string;
  updatedIso: string;
};

export type PartnerDirectory = {
  version: typeof PARTNER_DIRECTORY_VERSION;
  partners: PartnerRecord[];
};

export type PartnerDraft = {
  id?: string;
  name?: unknown;
  category?: unknown;
  houses?: unknown;
  season?: unknown;
  status?: unknown;
  guestPerk?: unknown;
  hostNote?: unknown;
};

export type PartnerOptions = {
  hideLindon?: boolean;
};

export type PartnerWriteOptions = PartnerOptions & {
  todayIso?: string;
};

export type PartnerQuery = PartnerOptions & {
  house?: PartnerHouseId | 'all';
  category?: PartnerCategory | 'all';
  season?: PartnerSeason | 'all';
  status?: PartnerStatus | 'all';
  search?: string;
};

export type PartnerSummary = {
  active: number;
  categoriesCovered: number;
  categoryTotal: number;
  loggedReferrals: number;
  vettingOrPaused: number;
  seasonalCovered: number;
  seasonTotal: number;
  byCategory: Record<PartnerCategory, number>;
  bySeason: Record<PartnerSeason, number>;
};

export type CategorySlot = {
  category: PartnerCategory;
  label: string;
  prompt: string;
};

export type PartnerRefusal =
  | 'name'
  | 'category'
  | 'house'
  | 'season'
  | 'status'
  | 'secret'
  | 'booking'
  | 'amenity'
  | 'hidden'
  | 'not_found'
  | 'full'
  | 'id';

export type PartnerWriteResult =
  | { ok: true; directory: PartnerDirectory; partner: PartnerRecord }
  | { ok: false; reason: PartnerRefusal; directory: PartnerDirectory };

export type PartnerStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

const STATUS_RANK: Record<PartnerStatus, number> = {
  active: 0,
  vetting: 1,
  seasonal_pause: 2,
  retired: 3,
};

const SECRET_SOURCES: readonly string[] = [
  '\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b',
  '(?:\\+?1[\\s.-])?\\(?\\d{3}\\)?[\\s.-]\\d{3}[\\s.-]\\d{4}',
  '\\b\\d{3}[.\\s-]\\d{2}[.\\s-]\\d{4}\\b',
  '\\b(?:\\d{4}[ -]){3}\\d{3,4}\\b',
  '\\b\\d{13,19}\\b',
  '\\b(?:bank\\s+)?(?:account|acct|routing)(?:\\s+number)?\\s*[:#]?\\s*\\d{4,17}\\b',
  '\\b(?:door|gate|entry|lockbox|garage|keypad)\\s*codes?\\s*(?:is|was|:|=|#)?\\s*#?\\d{3,8}\\b',
  '\\b(?:wi-?fi|wifi|wireless)(?:\\s+\\S+){0,6}\\s*(?:password|passcode|passphrase|pwd)\\s*(?:is|was|:|=)?\\s*\\S+',
  '\\b(?:password|passcode|passphrase|pwd)\\s*(?:is|was|:|=)\\s*\\S+',
  '\\$\\s?\\d[\\d,]*(?:\\.\\d{1,2})?',
  '\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*usd\\b',
  '\\b\\d(?:\\.\\d)?\\s*[- ]?stars?\\b',
  '\\b801-',
];

const BOOKING_SOURCES: readonly string[] = [
  '\\bbook\\s+now\\b',
  '\\binstantly\\s+book\\b',
  '\\bpay\\s+now\\b',
  '\\bwe\\s+will\\s+charge\\b',
];

const CLAIMS: readonly { source: string; allowed: readonly PartnerHouseId[] }[] = [
  { source: '\\bfenced\\s+(?:yard|lawn)s?(?:\\s+and\\s+(?:yard|lawn)s?)?', allowed: ['ranch', 'lindon'] },
  { source: '\\bsaunas?\\b', allowed: ['river'] },
  { source: '\\bseptic\\b', allowed: [] },
  { source: '\\b(?:ev|electric\\s+vehicle)\\s+chargers?\\b', allowed: ['river'] },
  { source: '\\briverfront\\b', allowed: ['river'] },
  { source: '\\briver\\s+frontage\\b', allowed: ['river'] },
  { source: '\\bhot\\s*tubs?\\b', allowed: ['river', 'ranch'] },
];

const CSV_HEADER = [
  'id',
  'name',
  'category',
  'category_label',
  'houses',
  'house_labels',
  'season',
  'season_label',
  'status',
  'status_label',
  'guest_perk',
  'host_note',
  'referral_count',
  'last_referred',
  'created',
  'updated',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isPartnerHouse(value: unknown): value is PartnerHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

export function isPartnerCategory(value: unknown): value is PartnerCategory {
  return (
    value === 'private_chef' ||
    value === 'fly_fishing' ||
    value === 'ski_delivery' ||
    value === 'airport_shuttle' ||
    value === 'grocery_stocking' ||
    value === 'photographer' ||
    value === 'baby_gear' ||
    value === 'wellness_massage' ||
    value === 'lake_paddle'
  );
}

export function isPartnerSeason(value: unknown): value is PartnerSeason {
  return value === 'year_round' || value === 'winter' || value === 'summer' || value === 'shoulder';
}

export function isPartnerStatus(value: unknown): value is PartnerStatus {
  return value === 'active' || value === 'vetting' || value === 'seasonal_pause' || value === 'retired';
}

function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isoFromDateUtc(now: Date): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function denverToday(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Denver',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  return `${read('year')}-${read('month')}-${read('day')}`;
}

export function resolvePartnerToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isIsoDate(todayIso)) return todayIso;
  const denver = denverToday(now);
  if (isIsoDate(denver)) return denver;
  return isoFromDateUtc(now);
}

export function seasonFromDate(iso: string): PartnerSeason {
  if (!isIsoDate(iso)) return 'year_round';
  const month = Number(iso.slice(5, 7));
  if (month === 12 || month <= 3) return 'winter';
  if (month >= 6 && month <= 9) return 'summer';
  return 'shoulder';
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/^[,\s.;:]+/, '')
    .replace(/[,\s.;:]+$/, '')
    .trim();
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  return tidy(text.slice(0, max));
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function matchesSource(source: string, text: string): boolean {
  return new RegExp(source, 'i').test(text);
}

export function containsPartnerSecret(text: string): boolean {
  return SECRET_SOURCES.some((source) => matchesSource(source, text));
}

export function containsBookingPush(text: string): boolean {
  return BOOKING_SOURCES.some((source) => matchesSource(source, text));
}

export function scrubPartnerText(raw: unknown, max = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let next = raw.replace(/[\u200B-\u200D\uFEFF]/g, '');
  const sources = [...SECRET_SOURCES, ...BOOKING_SOURCES];
  for (let pass = 0; pass < 3; pass += 1) {
    for (const source of sources) next = next.replace(new RegExp(source, 'gi'), ' ');
  }
  return clip(tidy(next), max);
}

function hasToken(text: string): boolean {
  return /[A-Za-z0-9]/.test(text);
}

function textConflicts(houses: readonly PartnerHouseId[], text: string): boolean {
  for (const claim of CLAIMS) {
    if (!matchesSource(claim.source, text)) continue;
    if (!houses.some((house) => claim.allowed.includes(house))) return true;
  }
  return false;
}

function claimBlocked(house: PartnerHouseId, text: string): boolean {
  return textConflicts([house], text);
}

export function perkForHouse(house: PartnerHouseId, perk: string): string {
  let next = scrubPartnerText(perk, PERK_LIMIT);
  for (const claim of CLAIMS) {
    if (claim.allowed.includes(house)) continue;
    next = next.replace(new RegExp(claim.source, 'gi'), ' ');
  }
  return tidy(next);
}

export function houseFact(house: PartnerHouseId): HouseFact {
  return HOUSE_FACT[house];
}

function assertHouseFacts(): void {
  if (PARTNER_CATEGORIES.length !== 9) throw new Error('category count');
  for (const house of PARTNER_HOUSES) {
    const fact = HOUSE_FACT[house];
    const positive = `${fact.place}. ${fact.offers}`;
    if (claimBlocked(house, positive)) throw new Error(`house fact ${house}`);
    if (containsPartnerSecret(positive) || containsBookingPush(`${positive} ${fact.omits}`)) {
      throw new Error(`house fact copy ${house}`);
    }
    if (/\d/.test(`${fact.place} ${fact.offers} ${fact.omits}`)) throw new Error(`house fact digit ${house}`);
  }
}

assertHouseFacts();

export function visiblePartnerHouses(hideLindon?: boolean): PartnerHouseId[] {
  if (hideLindon === true) return ['river', 'ranch'];
  return [...PARTNER_HOUSES];
}

export function nextPartnerStatus(status: PartnerStatus): PartnerStatus {
  const index = PARTNER_STATUSES.indexOf(status);
  return PARTNER_STATUSES[(index + 1) % PARTNER_STATUSES.length] ?? 'active';
}

export function partnerRefusalMessage(reason: PartnerRefusal): string {
  switch (reason) {
    case 'name':
      return 'Enter the real business name before saving.';
    case 'category':
      return 'Choose a concierge category.';
    case 'house':
      return 'Choose at least one house this partner serves.';
    case 'season':
      return 'Choose the season this partner serves.';
    case 'status':
      return 'Choose a partner status.';
    case 'secret':
      return 'Remove phone numbers, emails, prices, ratings, and access codes before saving.';
    case 'booking':
      return 'Leave booking and payment language out of the name and notes.';
    case 'amenity':
      return 'That note names something this house does not have.';
    case 'hidden':
      return 'That house is off this view.';
    case 'not_found':
      return 'That partner is not on this view.';
    case 'full':
      return 'The directory is full. Remove a partner before adding another.';
    case 'id':
      return 'That partner id is not valid.';
    default:
      return 'Check the partner fields and try again.';
  }
}

function sortHouses(houses: readonly PartnerHouseId[]): PartnerHouseId[] {
  return PARTNER_HOUSES.filter((house) => houses.includes(house));
}

function parseHouses(values: readonly string[], hideLindon?: boolean): PartnerHouseId[] | PartnerRefusal {
  if (values.length === 0) return 'house';
  const houses: PartnerHouseId[] = [];
  for (const value of values) {
    if (hideLindon === true && value === 'lindon') return 'hidden';
    if (!isPartnerHouse(value)) return 'house';
    if (!houses.includes(value)) houses.push(value);
  }
  if (houses.length === 0) return 'house';
  return sortHouses(houses);
}

function isHouseList(value: PartnerHouseId[] | PartnerRefusal): value is PartnerHouseId[] {
  return Array.isArray(value);
}

function normalizeId(value: string): string | null {
  const id = value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{2,79}$/.test(id)) return null;
  if (id.endsWith('-')) return null;
  return id;
}

function randomHex(bytes: number): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.getRandomValues) {
    const buffer = new Uint8Array(bytes);
    cryptoApi.getRandomValues(buffer);
    return Array.from(buffer, (value) => value.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}${Math.floor(Math.random() * 0xffff).toString(16)}`;
}

function createPartnerId(existing: readonly PartnerRecord[]): string {
  const taken = new Set(existing.map((partner) => partner.id));
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const id = `pr-${randomHex(8)}`;
    if (!taken.has(id)) return id;
  }
  let n = existing.length + 1;
  let id = `pr-${n.toString(16)}`;
  while (taken.has(id)) {
    n += 1;
    id = `pr-${n.toString(16)}`;
  }
  return id;
}

function parseCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return 0;
  if (value > MAX_REFERRALS) return MAX_REFERRALS;
  return value;
}

function parseIsoField(value: unknown): string | null {
  if (typeof value !== 'string' || !isIsoDate(value)) return null;
  return value;
}

function isLindonOnly(partner: PartnerRecord): boolean {
  return partner.houses.length > 0 && partner.houses.every((house) => house === 'lindon');
}

function clonePartner(partner: PartnerRecord): PartnerRecord {
  return { ...partner, houses: [...partner.houses] };
}

function comparePartners(a: PartnerRecord, b: PartnerRecord): number {
  const status = STATUS_RANK[a.status] - STATUS_RANK[b.status];
  if (status !== 0) return status;
  const name = a.name.localeCompare(b.name);
  if (name !== 0) return name;
  return a.id.localeCompare(b.id);
}

function sanitizePartner(row: unknown): PartnerRecord | null {
  if (!isRecord(row)) return null;
  if (typeof row.id !== 'string') return null;
  const id = normalizeId(row.id);
  if (!id) return null;
  if (!isPartnerCategory(row.category) || !isPartnerSeason(row.season) || !isPartnerStatus(row.status)) return null;
  if (!Array.isArray(row.houses)) return null;
  const houses = sortHouses(row.houses.filter((house): house is PartnerHouseId => isPartnerHouse(house)));
  if (houses.length === 0) return null;
  const name = scrubPartnerText(row.name, NAME_LIMIT);
  if (!hasToken(name)) return null;
  const created = parseIsoField(row.createdIso);
  const updated = parseIsoField(row.updatedIso);
  const createdIso = created ?? updated;
  const updatedIso = updated ?? created;
  if (!createdIso || !updatedIso) return null;
  return {
    id,
    name,
    category: row.category,
    houses,
    season: row.season,
    status: row.status,
    guestPerk: scrubPartnerText(row.guestPerk, PERK_LIMIT),
    hostNote: scrubPartnerText(row.hostNote, NOTE_LIMIT),
    referralCount: parseCount(row.referralCount),
    lastReferredIso: parseIsoField(row.lastReferredIso),
    createdIso,
    updatedIso,
  };
}

export function emptyPartnerDirectory(): PartnerDirectory {
  return { version: PARTNER_DIRECTORY_VERSION, partners: [] };
}

export function sanitizePartnerDirectory(input: { partners?: unknown } | null | undefined): PartnerDirectory {
  const partners: PartnerRecord[] = [];
  const seen = new Set<string>();
  const raw = Array.isArray(input?.partners) ? input.partners : [];
  for (const row of raw) {
    const partner = sanitizePartner(row);
    if (!partner || seen.has(partner.id)) continue;
    seen.add(partner.id);
    partners.push(partner);
    if (partners.length >= MAX_PARTNERS) break;
  }
  return { version: PARTNER_DIRECTORY_VERSION, partners };
}

export function projectPartnerDirectory(directory: PartnerDirectory, opts?: PartnerOptions): PartnerDirectory {
  const clean = sanitizePartnerDirectory(directory);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: PARTNER_DIRECTORY_VERSION,
    partners: clean.partners
      .filter((partner) => partner.houses.some((house) => house !== 'lindon'))
      .map((partner) => ({
        ...partner,
        houses: partner.houses.filter((house) => house !== 'lindon'),
      })),
  };
}

export function partnerDraftRefusal(draft: PartnerDraft, opts?: PartnerOptions): PartnerRefusal | null {
  const name = asText(draft.name);
  const perk = asText(draft.guestPerk);
  const note = asText(draft.hostNote);
  if (containsPartnerSecret(name) || containsPartnerSecret(perk) || containsPartnerSecret(note)) return 'secret';
  if (containsBookingPush(name) || containsBookingPush(perk) || containsBookingPush(note)) return 'booking';
  if (!hasToken(scrubPartnerText(name, NAME_LIMIT))) return 'name';
  if (!isPartnerCategory(draft.category)) return 'category';
  if (!Array.isArray(draft.houses) || draft.houses.some((house) => typeof house !== 'string')) return 'house';
  const houses = parseHouses(draft.houses.filter((house): house is string => typeof house === 'string'), opts?.hideLindon);
  if (!isHouseList(houses)) return houses;
  if (!isPartnerSeason(draft.season)) return 'season';
  if (draft.status != null && draft.status !== '' && !isPartnerStatus(draft.status)) return 'status';
  if (textConflicts(houses, `${name}\n${perk}\n${note}`)) return 'amenity';
  if (typeof draft.id === 'string' && draft.id.trim() !== '' && !normalizeId(draft.id)) return 'id';
  return null;
}

function fail(directory: PartnerDirectory, reason: PartnerRefusal, opts?: PartnerOptions): PartnerWriteResult {
  return { ok: false, reason, directory: projectPartnerDirectory(directory, opts) };
}

export function savePartner(
  directory: PartnerDirectory,
  draft: PartnerDraft,
  opts?: PartnerWriteOptions,
): PartnerWriteResult {
  const full = sanitizePartnerDirectory(directory);
  const issue = partnerDraftRefusal(draft, opts);
  if (issue) return fail(full, issue, opts);
  const houses = parseHouses(
    (Array.isArray(draft.houses) ? draft.houses : []).filter((house): house is string => typeof house === 'string'),
    opts?.hideLindon,
  );
  if (!isHouseList(houses) || !isPartnerCategory(draft.category) || !isPartnerSeason(draft.season)) {
    return fail(full, 'house', opts);
  }
  const status: PartnerStatus = isPartnerStatus(draft.status) ? draft.status : 'vetting';
  const requested = typeof draft.id === 'string' && draft.id.trim() !== '' ? normalizeId(draft.id) : '';
  if (typeof draft.id === 'string' && draft.id.trim() !== '' && !requested) return fail(full, 'id', opts);
  const existing = requested ? full.partners.find((partner) => partner.id === requested) : undefined;
  if (opts?.hideLindon === true && existing && isLindonOnly(existing)) return fail(full, 'hidden', opts);
  if (!existing && full.partners.length >= MAX_PARTNERS) return fail(full, 'full', opts);
  const today = resolvePartnerToday(opts?.todayIso);
  const nextHouses =
    opts?.hideLindon === true && existing?.houses.includes('lindon') ? sortHouses([...houses, 'lindon']) : houses;
  const id = existing?.id ?? (requested || createPartnerId(full.partners));
  const partner: PartnerRecord = {
    id,
    name: scrubPartnerText(asText(draft.name), NAME_LIMIT),
    category: draft.category,
    houses: nextHouses,
    season: draft.season,
    status,
    guestPerk: scrubPartnerText(asText(draft.guestPerk), PERK_LIMIT),
    hostNote: scrubPartnerText(asText(draft.hostNote), NOTE_LIMIT),
    referralCount: existing?.referralCount ?? 0,
    lastReferredIso: existing?.lastReferredIso ?? null,
    createdIso: existing?.createdIso ?? today,
    updatedIso: today,
  };
  const partners = existing
    ? full.partners.map((item) => (item.id === id ? partner : item))
    : [...full.partners, partner];
  const next = sanitizePartnerDirectory({ partners });
  const view = projectPartnerDirectory(next, opts);
  const shown = view.partners.find((item) => item.id === id);
  if (!shown) return fail(full, 'hidden', opts);
  return { ok: true, directory: view, partner: clonePartner(shown) };
}

export function logPartnerReferral(
  directory: PartnerDirectory,
  id: string,
  opts?: PartnerWriteOptions,
): PartnerWriteResult {
  const full = sanitizePartnerDirectory(directory);
  const existing = full.partners.find((partner) => partner.id === id);
  if (!existing) return fail(full, 'not_found', opts);
  if (opts?.hideLindon === true && isLindonOnly(existing)) return fail(full, 'hidden', opts);
  if (existing.referralCount >= MAX_REFERRALS) return fail(full, 'full', opts);
  const today = resolvePartnerToday(opts?.todayIso);
  const partner: PartnerRecord = {
    ...clonePartner(existing),
    referralCount: existing.referralCount + 1,
    lastReferredIso: today,
    updatedIso: today,
  };
  const next = sanitizePartnerDirectory({
    partners: full.partners.map((item) => (item.id === id ? partner : item)),
  });
  const view = projectPartnerDirectory(next, opts);
  const shown = view.partners.find((item) => item.id === id);
  if (!shown) return fail(full, 'hidden', opts);
  return { ok: true, directory: view, partner: clonePartner(shown) };
}

export function togglePartnerStatus(
  directory: PartnerDirectory,
  id: string,
  opts?: PartnerWriteOptions,
): PartnerWriteResult {
  const full = sanitizePartnerDirectory(directory);
  const existing = full.partners.find((partner) => partner.id === id);
  if (!existing) return fail(full, 'not_found', opts);
  if (opts?.hideLindon === true && isLindonOnly(existing)) return fail(full, 'hidden', opts);
  const today = resolvePartnerToday(opts?.todayIso);
  const partner: PartnerRecord = {
    ...clonePartner(existing),
    status: nextPartnerStatus(existing.status),
    updatedIso: today,
  };
  const next = sanitizePartnerDirectory({
    partners: full.partners.map((item) => (item.id === id ? partner : item)),
  });
  const view = projectPartnerDirectory(next, opts);
  const shown = view.partners.find((item) => item.id === id);
  if (!shown) return fail(full, 'hidden', opts);
  return { ok: true, directory: view, partner: clonePartner(shown) };
}

export function deletePartner(directory: PartnerDirectory, id: string, opts?: PartnerWriteOptions): PartnerWriteResult {
  const full = sanitizePartnerDirectory(directory);
  const existing = full.partners.find((partner) => partner.id === id);
  if (!existing) return fail(full, 'not_found', opts);
  if (opts?.hideLindon === true && isLindonOnly(existing)) return fail(full, 'hidden', opts);
  const next = sanitizePartnerDirectory({ partners: full.partners.filter((partner) => partner.id !== id) });
  const view = projectPartnerDirectory(next, opts);
  const shown = projectPartnerDirectory({ version: PARTNER_DIRECTORY_VERSION, partners: [existing] }, opts).partners[0];
  if (opts?.hideLindon === true && !shown) return fail(full, 'hidden', opts);
  return { ok: true, directory: view, partner: clonePartner(shown ?? existing) };
}

export function listPartners(directory: PartnerDirectory, query: PartnerQuery = {}): PartnerRecord[] {
  const house = query.house ?? 'all';
  if (query.hideLindon === true && house === 'lindon') return [];
  if (house !== 'all' && !isPartnerHouse(house)) return [];
  const projected = projectPartnerDirectory(directory, query);
  const needle = query.search?.trim().toLowerCase() ?? '';
  return projected.partners
    .filter((partner) => {
      if (house !== 'all' && !partner.houses.includes(house)) return false;
      if (query.category && query.category !== 'all' && partner.category !== query.category) return false;
      if (query.season && query.season !== 'all' && partner.season !== query.season) return false;
      if (query.status && query.status !== 'all' && partner.status !== query.status) return false;
      if (!needle) return true;
      const haystack = [
        partner.name,
        CATEGORY_LABEL[partner.category],
        partner.guestPerk,
        partner.hostNote,
        SEASON_LABEL[partner.season],
        STATUS_LABEL[partner.status],
        ...partner.houses.map((id) => HOUSE_LABEL[id]),
      ]
        .join('\n')
        .toLowerCase();
      return haystack.includes(needle);
    })
    .map(clonePartner)
    .sort(comparePartners);
}

function emptyCategoryCounts(): Record<PartnerCategory, number> {
  return {
    private_chef: 0,
    fly_fishing: 0,
    ski_delivery: 0,
    airport_shuttle: 0,
    grocery_stocking: 0,
    photographer: 0,
    baby_gear: 0,
    wellness_massage: 0,
    lake_paddle: 0,
  };
}

function emptySeasonCounts(): Record<PartnerSeason, number> {
  return { year_round: 0, winter: 0, summer: 0, shoulder: 0 };
}

export function summarizePartners(directory: PartnerDirectory, query: PartnerQuery = {}): PartnerSummary {
  const partners = listPartners(directory, {
    hideLindon: query.hideLindon,
    house: query.house ?? 'all',
  });
  const active = partners.filter((partner) => partner.status === 'active');
  const byCategory = emptyCategoryCounts();
  const bySeason = emptySeasonCounts();
  for (const partner of active) {
    byCategory[partner.category] += 1;
    bySeason[partner.season] += 1;
  }
  const seasonalCovered = TRAVEL_SEASONS.filter((season) =>
    active.some((partner) => partner.season === season || partner.season === 'year_round'),
  ).length;
  return {
    active: active.length,
    categoriesCovered: PARTNER_CATEGORIES.filter((category) => byCategory[category] > 0).length,
    categoryTotal: PARTNER_CATEGORIES.length,
    loggedReferrals: partners.reduce((sum, partner) => sum + partner.referralCount, 0),
    vettingOrPaused: partners.filter((partner) => partner.status === 'vetting' || partner.status === 'seasonal_pause').length,
    seasonalCovered,
    seasonTotal: TRAVEL_SEASONS.length,
    byCategory,
    bySeason,
  };
}

export function categoryStarterSlots(directory: PartnerDirectory, opts?: PartnerOptions): CategorySlot[] {
  const present = new Set(projectPartnerDirectory(directory, opts).partners.map((partner) => partner.category));
  return PARTNER_CATEGORIES.filter((category) => !present.has(category)).map((category) => ({
    category,
    label: CATEGORY_LABEL[category],
    prompt: 'Name the real business before saving.',
  }));
}

function seasonFits(partnerSeason: PartnerSeason, requested: PartnerSeason): boolean {
  if (partnerSeason === 'year_round') return true;
  return partnerSeason === requested;
}

export function buildGuestConciergeSnippet(
  partners: readonly PartnerRecord[],
  options: { house: string; season: string; hideLindon?: boolean },
): string {
  const house = options.house;
  const season = options.season;
  if (!isPartnerHouse(house) || !isPartnerSeason(season)) {
    return 'Choose a house and a season the guest is asking about.';
  }
  if (options.hideLindon === true && house === 'lindon') {
    return 'This view does not include that house.';
  }
  const fact = HOUSE_FACT[house];
  const visible = partners
    .map((partner) => sanitizePartner(partner))
    .filter((partner): partner is PartnerRecord => partner !== null)
    .filter((partner) => partner.status === 'active')
    .filter((partner) => partner.houses.includes(house))
    .filter((partner) => !(options.hideLindon === true && isLindonOnly(partner)))
    .filter((partner) => seasonFits(partner.season, season))
    .sort(comparePartners);
  const lines = [
    'Guest concierge notes',
    fact.label,
    `${fact.place}. ${fact.offers}.`,
    `${fact.omits}.`,
    `Season: ${SEASON_LABEL[season]}`,
    '',
    'Ask your host if you would like an introduction. These are recommendations only.',
    '',
  ];
  const seen = new Set<string>();
  let listed = 0;
  for (const partner of visible) {
    if (seen.has(partner.id)) continue;
    seen.add(partner.id);
    const name = scrubPartnerText(partner.name, NAME_LIMIT);
    if (!hasToken(name)) continue;
    const perk = perkForHouse(house, partner.guestPerk);
    const guestPerk = perk.length >= 4 ? perk : '';
    const category = CATEGORY_LABEL[partner.category];
    lines.push(guestPerk ? `- ${name} — ${category}. ${guestPerk}` : `- ${name} — ${category}.`);
    listed += 1;
  }
  if (listed === 0) {
    lines.push('No active partners for this house and season yet. The list stays empty until a real business is added.');
  }
  lines.push('', 'Nothing here takes a payment or holds a date.');
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function escapeCsvCell(value: unknown): string {
  const raw = typeof value === 'string' ? value : value == null ? '' : String(value);
  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(guarded)) return `"${guarded.replace(/"/g, '""')}"`;
  return guarded;
}

function partnerCsvCells(partner: PartnerRecord): string[] {
  return [
    partner.id,
    partner.name,
    partner.category,
    CATEGORY_LABEL[partner.category],
    partner.houses.join('|'),
    partner.houses.map((house) => HOUSE_LABEL[house]).join('|'),
    partner.season,
    SEASON_LABEL[partner.season],
    partner.status,
    STATUS_LABEL[partner.status],
    partner.guestPerk,
    partner.hostNote,
    String(partner.referralCount),
    partner.lastReferredIso ?? '',
    partner.createdIso,
    partner.updatedIso,
  ];
}

export function exportPartnersCsv(directory: PartnerDirectory, opts?: PartnerOptions): string {
  const rows = projectPartnerDirectory(directory, opts).partners.map((partner) =>
    partnerCsvCells(partner)
      .map((cell) => escapeCsvCell(cell))
      .join(','),
  );
  return [CSV_HEADER.join(','), ...rows].join('\n') + '\n';
}

export function exportPartnersJson(directory: PartnerDirectory, opts?: PartnerOptions): string {
  const projected = projectPartnerDirectory(directory, opts);
  const payload = {
    version: PARTNER_DIRECTORY_VERSION,
    partnerView: opts?.hideLindon === true,
    houses: visiblePartnerHouses(opts?.hideLindon),
    partners: projected.partners.map((partner) => ({
      id: partner.id,
      name: partner.name,
      category: partner.category,
      categoryLabel: CATEGORY_LABEL[partner.category],
      houses: [...partner.houses],
      houseLabels: partner.houses.map((house) => HOUSE_LABEL[house]),
      season: partner.season,
      seasonLabel: SEASON_LABEL[partner.season],
      status: partner.status,
      statusLabel: STATUS_LABEL[partner.status],
      guestPerk: partner.guestPerk,
      hostNote: partner.hostNote,
      referralCount: partner.referralCount,
      lastReferredIso: partner.lastReferredIso,
      createdIso: partner.createdIso,
      updatedIso: partner.updatedIso,
    })),
    summary: summarizePartners(projected),
  };
  return `${JSON.stringify(payload, null, 2)}\n`;
}

function parseStored(raw: string | null): PartnerDirectory | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== PARTNER_DIRECTORY_VERSION || !Array.isArray(parsed.partners)) return null;
    return sanitizePartnerDirectory({ partners: parsed.partners });
  } catch {
    return null;
  }
}

function mergePartnerSave(previous: PartnerDirectory, incoming: PartnerDirectory): PartnerDirectory {
  const prior = sanitizePartnerDirectory(previous);
  const next = sanitizePartnerDirectory(incoming);
  const priorById = new Map(prior.partners.map((partner) => [partner.id, partner]));
  const merged: PartnerRecord[] = [];
  const seen = new Set<string>();
  for (const partner of next.partners) {
    const old = priorById.get(partner.id);
    const houses =
      old?.houses.includes('lindon') && !partner.houses.includes('lindon')
        ? sortHouses([...partner.houses, 'lindon'])
        : sortHouses(partner.houses);
    if (!houses.some((house) => house !== 'lindon')) continue;
    merged.push({ ...partner, houses });
    seen.add(partner.id);
  }
  for (const old of prior.partners) {
    if (seen.has(old.id) || !isLindonOnly(old)) continue;
    merged.push(clonePartner(old));
  }
  return sanitizePartnerDirectory({ partners: merged });
}

export function loadPartnerDirectory(store: PartnerStore, opts?: PartnerOptions): PartnerDirectory {
  try {
    const parsed = parseStored(store.getItem(PARTNER_STORAGE_KEY));
    if (!parsed) return emptyPartnerDirectory();
    return projectPartnerDirectory(parsed, opts);
  } catch {
    return emptyPartnerDirectory();
  }
}

export function savePartnerDirectory(store: PartnerStore, directory: PartnerDirectory, opts?: PartnerOptions): void {
  try {
    const clean = sanitizePartnerDirectory(directory);
    if (opts?.hideLindon !== true) {
      store.setItem(PARTNER_STORAGE_KEY, JSON.stringify({ version: PARTNER_DIRECTORY_VERSION, partners: clean.partners }));
      return;
    }
    let raw: string | null = null;
    try {
      raw = store.getItem(PARTNER_STORAGE_KEY);
    } catch {
      return;
    }
    if (typeof raw === 'string' && raw.trim() !== '') {
      const previous = parseStored(raw);
      if (!previous) return;
      const merged = mergePartnerSave(previous, clean);
      store.setItem(
        PARTNER_STORAGE_KEY,
        JSON.stringify({ version: PARTNER_DIRECTORY_VERSION, partners: merged.partners }),
      );
      return;
    }
    const visible = projectPartnerDirectory(clean, { hideLindon: true });
    store.setItem(PARTNER_STORAGE_KEY, JSON.stringify({ version: PARTNER_DIRECTORY_VERSION, partners: visible.partners }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}
