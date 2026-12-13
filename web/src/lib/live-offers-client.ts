/**
 * Public offer cards for GET /api/public/offers.
 *
 * The list envelope is `{ ok: true, offers: DynamicOfferPage[] }`.
 * A slug lookup is `{ ok: true, offer: DynamicOfferPage }`.
 * A miss is `{ ok: false, error }` and a desk failure is `{ ok: true, offers: [] }`.
 *
 * This module only normalizes that payload. An empty list, a bad body, or a
 * network failure stays an empty array. It does not invent a window or a discount.
 */

import { denverToday, isRealDay } from './market/dates';
import type { HouseId } from './market/types';
import { isRiverUnitId, RIVER_UNIT_DETAIL } from './river-units';

export const HOLD_DATES_CTA = 'Hold these dates · No card upfront';

export const PUBLIC_OFFERS_PATH = '/api/public/offers';

export const OFFER_HOUSE_LABEL: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const HOUSE_RANK = { river: 0, ranch: 1, lindon: 2 } as const satisfies Record<HouseId, number>;

const UTAH_AREA = '801';

export type OfferHouseFilter = HouseId | 'all';

/** Fields the public route copies from a DynamicOfferPage. Extra keys are ignored. */
export type PublicOfferRecord = {
  slug: string;
  propertyId: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  eventContext: string;
  targetCheckIn: string;
  targetCheckOut: string;
  highlights: string[];
  promoLabel: string;
  active: boolean;
  createdAt: string;
};

export type PublicOffersListResponse = {
  ok: true;
  offers: PublicOfferRecord[];
};

export type PublicOfferSlugResponse = {
  ok: true;
  offer: PublicOfferRecord;
};

export type LiveOfferCard = {
  slug: string;
  house: HouseId;
  propertyId: string;
  wing: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  eventContext: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  highlights: readonly string[];
  promoLabel: string;
  href: string;
  createdAt: string;
};

export type LiveOfferDatePick = {
  house: HouseId;
  checkIn: string;
  checkOut: string;
};

export type ParsePublicOffersOptions = {
  house?: OfferHouseFilter;
  /** Utah calendar day `YYYY-MM-DD`. Defaults to today in America/Denver. */
  today?: string;
};

export type FetchLiveOffersOptions = ParsePublicOffersOptions & {
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
};

export function houseFromPropertyId(value: unknown): { house: HouseId; propertyId: string; wing: string } | null {
  if (typeof value !== 'string') return null;
  const propertyId = value.replace(/\u00a0/g, ' ').trim().toLowerCase();
  if (propertyId === 'river' || propertyId === 'ranch' || propertyId === 'lindon') {
    return { house: propertyId, propertyId, wing: '' };
  }
  if (!propertyId.startsWith('river:')) return null;
  const unit = propertyId.slice('river:'.length);
  if (!isRiverUnitId(unit)) return null;
  const detail = RIVER_UNIT_DETAIL.find((row) => row.id === unit);
  return { house: 'river', propertyId, wing: detail?.name ?? '' };
}

function forbiddenPhrase(): RegExp {
  return /\b(?:book\s+now|pay\s+now|we\s+will\s+charge|instantly\s+book)\b/gi;
}

function utahPhone(): RegExp {
  const area = UTAH_AREA;
  return new RegExp(
    `(?<!\\d)(?:\\+?1[\\s.-]*)?(?:\\(\\s*${area}\\s*\\)|${area})[\\s.-]*\\d{3}[\\s.-]*\\d{4}\\b`,
    'gi',
  );
}

function telLink(): RegExp {
  const area = UTAH_AREA;
  return new RegExp(`\\btel:\\+?1?${area}[\\d\\s().-]{7,}`, 'gi');
}

function emailAddress(): RegExp {
  return /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
}

function bearerToken(): RegExp {
  return /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi;
}

function jwtToken(): RegExp {
  return /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
}

function keyToken(): RegExp {
  return /\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{8,}\b/g;
}

function hexToken(): RegExp {
  return /\b[a-fA-F0-9]{32,}\b/g;
}

function assignedSecret(): RegExp {
  return /\b(?:api[_-]?key|access[_-]?token|password|passwd|secret(?:[_-]?key)?|door[\s_-]*code|wi-?fi[\s_-]*(?:password|passcode)|token)\s*[:=]\s*\S+/gi;
}

function tidy(text: string): string {
  const collapsed = text
    .replace(/\s+/g, ' ')
    .replace(/\s+[.,;:](?=\s)/g, '')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
  const withoutLead = collapsed.replace(/^[.,;:|·\-–—\s]+/, '').trim();
  if (!/[A-Za-z0-9]/.test(withoutLead)) return '';
  return withoutLead;
}

/** Remove booking orders, Utah phone numbers, and credential-shaped leaks. Honest sentences stay. */
export function sanitizeOfferText(value: unknown): string {
  if (typeof value !== 'string') return '';
  const raw = value.length > 4_000 ? value.slice(0, 4_000) : value;
  let next = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/&nbsp;|&#160;|&#x0*a0;/gi, ' ')
    .replace(/(\d)\s*[\u2010-\u2015\u2212]\s*(\d)/g, '$1-$2')
    .replace(/<[^>]*>/g, ' ');
  for (let pass = 0; pass < 3; pass += 1) {
    const cleaned = next
      .replace(forbiddenPhrase(), ' ')
      .replace(utahPhone(), ' ')
      .replace(telLink(), ' ')
      .replace(emailAddress(), ' ')
      .replace(bearerToken(), ' ')
      .replace(jwtToken(), ' ')
      .replace(keyToken(), ' ')
      .replace(hexToken(), ' ')
      .replace(assignedSecret(), ' ');
    if (cleaned === next) break;
    next = cleaned;
  }
  const text = tidy(next);
  if (forbiddenPhrase().test(text) || utahPhone().test(text)) return '';
  return text;
}

function clip(text: string, max: number): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(' ');
  const keep = space >= Math.min(24, Math.floor(max * 0.6)) ? cut.slice(0, space) : cut;
  return keep.trim();
}

export function formatOfferWindow(checkIn: string, checkOut: string): string {
  if (!isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) return '';
  const format = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const start = format.format(new Date(`${checkIn}T00:00:00Z`));
  const end = format.format(new Date(`${checkOut}T00:00:00Z`));
  const startYear = checkIn.slice(0, 4);
  const endYear = checkOut.slice(0, 4);
  if (startYear === endYear) return `${start} – ${end}, ${endYear}`;
  return `${start}, ${startYear} – ${end}, ${endYear}`;
}

export function offerHoldHref(house: HouseId, checkIn: string, checkOut: string): string {
  if ((house !== 'river' && house !== 'ranch' && house !== 'lindon') || !isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) {
    return '';
  }
  return `/houses/${house}/?in=${checkIn}&out=${checkOut}`;
}

function nightsBetween(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.round((end - start) / 86_400_000);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function wantedHouse(house: unknown): OfferHouseFilter | null {
  if (house === undefined || house === 'all') return 'all';
  if (house === 'river' || house === 'ranch' || house === 'lindon') return house;
  return null;
}

function utahToday(today: unknown): string {
  if (typeof today === 'string' && isRealDay(today)) return today;
  return denverToday();
}

function readDay(value: unknown): string {
  if (typeof value !== 'string') return '';
  const day = value.trim();
  return isRealDay(day) ? day : '';
}

function readSlug(value: unknown): string {
  const text = sanitizeOfferText(value).toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text) || text.length > 80) return '';
  return text;
}

function readStamp(value: unknown): string {
  const text = sanitizeOfferText(value);
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(text) ? text : '';
}

function readHighlights(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const line = clip(sanitizeOfferText(item), 280);
    if (!line || out.includes(line)) continue;
    out.push(line);
    if (out.length === 8) break;
  }
  return out;
}

function readOfferRecords(payload: unknown): unknown[] {
  if (!isRecord(payload) || payload.ok !== true) return [];
  if ('offers' in payload) return Array.isArray(payload.offers) ? payload.offers : [];
  if (isRecord(payload.offer)) return [payload.offer];
  return [];
}

function normalizeOffer(value: unknown, today: string): LiveOfferCard | null {
  if (!isRecord(value) || value.active !== true) return null;
  const place = houseFromPropertyId(value.propertyId);
  if (!place) return null;
  const checkIn = readDay(value.targetCheckIn);
  const checkOut = readDay(value.targetCheckOut);
  if (!checkIn || !checkOut || checkOut <= checkIn || checkIn < today) return null;
  const slug = readSlug(value.slug);
  if (!slug) return null;
  const headline = clip(sanitizeOfferText(value.headline), 600);
  const subheadline = clip(sanitizeOfferText(value.subheadline), 600);
  const eventContext = clip(sanitizeOfferText(value.eventContext), 600);
  if (!headline && !subheadline && !eventContext) return null;
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1) return null;
  const href = offerHoldHref(place.house, checkIn, checkOut);
  if (!href) return null;
  return {
    slug,
    house: place.house,
    propertyId: place.propertyId,
    wing: place.wing,
    eyebrow: clip(sanitizeOfferText(value.eyebrow), 80),
    headline,
    subheadline,
    eventContext,
    checkIn,
    checkOut,
    nights,
    highlights: readHighlights(value.highlights),
    promoLabel: clip(sanitizeOfferText(value.promoLabel), 160),
    href,
    createdAt: readStamp(value.createdAt),
  };
}

function compareOffers(a: LiveOfferCard, b: LiveOfferCard): number {
  if (a.checkIn !== b.checkIn) return a.checkIn < b.checkIn ? -1 : 1;
  if (a.house !== b.house) return HOUSE_RANK[a.house] - HOUSE_RANK[b.house];
  if (a.checkOut !== b.checkOut) return a.checkOut < b.checkOut ? -1 : 1;
  if (a.slug !== b.slug) return a.slug < b.slug ? -1 : 1;
  return 0;
}

function dedupe(cards: readonly LiveOfferCard[]): LiveOfferCard[] {
  const seen = new Set<string>();
  const unique: LiveOfferCard[] = [];
  for (const card of cards) {
    const key = `${card.house}\n${card.slug}\n${card.checkIn}\n${card.checkOut}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(card);
  }
  return unique;
}

/**
 * Active upcoming windows only, soonest Utah check-in first.
 * `today` is a Utah calendar day. Windows that already started are left out.
 */
export function parsePublicOffers(payload: unknown, options?: ParsePublicOffersOptions): LiveOfferCard[] {
  const house = wantedHouse(options?.house);
  if (!house) return [];
  const today = utahToday(options?.today);
  const cards: LiveOfferCard[] = [];
  for (const record of readOfferRecords(payload)) {
    const card = normalizeOffer(record, today);
    if (!card) continue;
    if (house !== 'all' && card.house !== house) continue;
    cards.push(card);
  }
  cards.sort(compareOffers);
  return dedupe(cards);
}

/** Load the live list. Any failure, including an empty desk, returns `[]`. */
export async function fetchLiveOffers(options?: FetchLiveOffersOptions): Promise<LiveOfferCard[]> {
  const run = options?.fetchImpl ?? globalThis.fetch;
  if (typeof run !== 'function') return [];
  const init: RequestInit = {
    method: 'GET',
    headers: { Accept: 'application/json' },
    credentials: 'same-origin',
  };
  if (options?.signal) init.signal = options.signal;
  try {
    const response = await run(PUBLIC_OFFERS_PATH, init);
    if (!response?.ok) return [];
    const text = await response.text();
    let payload: unknown;
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      return [];
    }
    return parsePublicOffers(payload, { house: options?.house, today: options?.today });
  } catch {
    return [];
  }
}
