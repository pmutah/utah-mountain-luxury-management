/**
 * Hospitable host revenue for a calendar year.
 *
 * The iCal feed and a reservation read without `include=financials` carry the guest and the dates.
 * They do not carry rent. `GET /v2/reservations` also defaults to check-ins in the next two weeks
 * when no dates are sent. The money is `financials.host.revenue.amount`, in cents, and only when
 * the request includes `financials` and an explicit 1 January–31 December window.
 *
 * That figure is Hospitable's host revenue. It is not a verified Airbnb or VRBO bank deposit, so it
 * is not written into `payout`. The owner desk reads it directly.
 */
import { MANAGEMENT_FEE_LABEL, MANAGEMENT_FEE_PERCENT } from './owner-fee';

export const HOSPITABLE_RESERVATIONS_URL = 'https://public.api.hospitable.com/v2/reservations';
export const HOSPITABLE_MONEY_INCLUDE = 'financials';
export const HOSPITABLE_MONEY_FIELD = 'financials.host.revenue.amount';
export const HOSPITABLE_PAYOUT_YEAR = 2026;

export type HospitableDateQuery = 'checkin' | 'checkout';
export type HospitableMoneyHouse = 'ranch' | 'lindon' | 'river';

export type HospitableYearWindow = {
  date_query: HospitableDateQuery;
  start_date: string;
  end_date: string;
};

export type HospitableMoneyStay = {
  id: string;
  house: HospitableMoneyHouse | 'unmapped';
  checkIn: string;
  checkOut: string;
  status: string;
  /** Host revenue in cents. Null when this reservation had no financials.host.revenue. */
  grossCents: number | null;
  guestTotalCents: number | null;
  platformId: string | null;
};

export type OwnerHouseRent = {
  house: HospitableMoneyHouse;
  name: string;
  grossCents: number;
  feeCents: number;
  netCents: number;
  brandonCents: number;
  toddCents: number;
  stays: number;
  missingMoney: number;
};

export type OwnerRentMonth = {
  month: string;
  grossCents: number;
  feeCents: number;
  brandonCents: number;
  toddCents: number;
  houses: OwnerHouseRent[];
  label: string;
};

/** Check-ins in the year, plus checkouts in the year so a stay that began the year before is included. */
export function hospitableYearWindows(year = HOSPITABLE_PAYOUT_YEAR): HospitableYearWindow[] {
  const start_date = `${year}-01-01`;
  const end_date = `${year}-12-31`;
  return [
    { date_query: 'checkin', start_date, end_date },
    { date_query: 'checkout', start_date, end_date },
  ];
}

export function hospitableMoneySearch(
  propertyIds: readonly string[],
  window: HospitableYearWindow,
  page: number,
): string {
  const params = new URLSearchParams();
  for (const id of propertyIds) params.append('properties[]', id);
  // `properties` has to ride with `financials`. Without it every stay is unmapped and the month stays at zero.
  params.set('include', `${HOSPITABLE_MONEY_INCLUDE},properties`);
  params.set('date_query', window.date_query);
  params.set('start_date', window.start_date);
  params.set('end_date', window.end_date);
  params.set('per_page', '100');
  params.set('page', String(page));
  return params.toString();
}

function day(value: unknown): string {
  if (typeof value !== 'string') return '';
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match?.[1] ?? '';
}

function cents(node: unknown): number | null {
  if (!node || typeof node !== 'object') return null;
  const amount = (node as { amount?: unknown }).amount;
  if (typeof amount === 'number' && Number.isFinite(amount)) return Math.trunc(amount);
  if (typeof amount === 'string' && /^-?\d+$/.test(amount.trim())) return Number(amount.trim());
  return null;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function field(row: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) {
    if (row[key] != null) return row[key];
  }
  return undefined;
}

function propertyUuids(row: Record<string, unknown>): string[] {
  const ids: string[] = [];
  const direct = text(field(row, 'property_id', 'propertyId'));
  if (direct) ids.push(direct);
  const property = field(row, 'property');
  if (property && typeof property === 'object') {
    const id = text((property as { id?: unknown }).id);
    if (id) ids.push(id);
  }
  for (const key of ['properties', 'listings'] as const) {
    const list = row[key];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const record = item as Record<string, unknown>;
      const id = text(record.id) || text(field(record, 'property_id', 'propertyId'));
      if (id) ids.push(id);
      const nested = record.property;
      if (nested && typeof nested === 'object') {
        const nestedId = text((nested as { id?: unknown }).id);
        if (nestedId) ids.push(nestedId);
      }
    }
  }
  return ids;
}

/** One reservation payload from `GET /v2/reservations`. Money is read only from `financials`. */
export function parseHospitableReservation(
  raw: unknown,
  houseForProperty: (uuid: string) => HospitableMoneyHouse | null,
): HospitableMoneyStay | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const id = text(row.id);
  if (!id) return null;
  let house: HospitableMoneyStay['house'] = 'unmapped';
  for (const uuid of propertyUuids(row)) {
    const mapped = houseForProperty(uuid);
    if (mapped) {
      house = mapped;
      break;
    }
  }
  const financialsNode = field(row, 'financials', 'financials_v2', 'financialsV2');
  const financials = financialsNode && typeof financialsNode === 'object' ? (financialsNode as Record<string, unknown>) : null;
  const host = financials?.host && typeof financials.host === 'object' ? (financials.host as Record<string, unknown>) : null;
  const guest = financials?.guest && typeof financials.guest === 'object' ? (financials.guest as Record<string, unknown>) : null;
  const statusNode = field(row, 'reservation_status', 'reservationStatus');
  const current =
    statusNode && typeof statusNode === 'object'
      ? (statusNode as { current?: { category?: unknown } }).current
      : undefined;
  const status = text(current?.category) || text(field(row, 'status')) || 'unknown';
  const platformId = text(field(row, 'platform_id', 'platformId')) || null;
  return {
    id,
    house,
    checkIn: day(field(row, 'arrival_date', 'arrivalDate', 'check_in', 'checkIn')),
    checkOut: day(field(row, 'departure_date', 'departureDate', 'check_out', 'checkOut')),
    status,
    grossCents: cents(host?.revenue),
    guestTotalCents: cents(guest?.total_price) ?? cents(guest?.totalPrice),
    platformId,
  };
}

export function dedupeHospitableStays(stays: readonly HospitableMoneyStay[]): HospitableMoneyStay[] {
  const byId = new Map<string, HospitableMoneyStay>();
  for (const stay of stays) {
    const prev = byId.get(stay.id);
    if (!prev || (prev.grossCents == null && stay.grossCents != null)) byId.set(stay.id, stay);
  }
  return [...byId.values()];
}

function countsAsRent(stay: HospitableMoneyStay): boolean {
  return stay.grossCents != null && !/cancel/i.test(stay.status);
}

function splitRent(house: HospitableMoneyHouse, grossCents: number): Pick<OwnerHouseRent, 'feeCents' | 'netCents' | 'brandonCents' | 'toddCents'> {
  if (house === 'lindon' || grossCents <= 0) {
    return { feeCents: 0, netCents: grossCents, brandonCents: grossCents, toddCents: 0 };
  }
  const feeCents = Math.round((grossCents * MANAGEMENT_FEE_PERCENT) / 100);
  const netCents = grossCents - feeCents;
  const toddCents = Math.trunc(netCents / 2);
  return { feeCents, netCents, brandonCents: feeCents + (netCents - toddCents), toddCents };
}

const HOUSE_NAMES: Record<HospitableMoneyHouse, string> = {
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  river: 'The River House',
};

export function ownerRentMonth(
  stays: readonly HospitableMoneyStay[],
  month: string,
  hideLindon = false,
): OwnerRentMonth {
  const houses: HospitableMoneyHouse[] = hideLindon ? ['ranch', 'river'] : ['ranch', 'lindon', 'river'];
  const rows = houses.map((house) => {
    const mine = stays.filter((stay) => stay.house === house && stay.checkIn.startsWith(month));
    const earning = mine.filter(countsAsRent);
    const grossCents = earning.reduce((sum, stay) => sum + (stay.grossCents ?? 0), 0);
    return {
      house,
      name: HOUSE_NAMES[house],
      grossCents,
      stays: earning.length,
      missingMoney: mine.filter((stay) => stay.grossCents == null && !/cancel/i.test(stay.status)).length,
      ...splitRent(house, grossCents),
    };
  });
  return {
    month,
    label: hideLindon
      ? `Gross rent is Hospitable host revenue. Ranch and River pay a ${MANAGEMENT_FEE_LABEL} management fee to Brandon, then the net splits 50/50 with Todd.`
      : `Gross rent is Hospitable host revenue. Ranch and River pay a ${MANAGEMENT_FEE_LABEL} management fee to Brandon, then the net splits 50/50 with Todd. Lindon stays with Brandon.`,
    grossCents: rows.reduce((sum, row) => sum + row.grossCents, 0),
    feeCents: rows.reduce((sum, row) => sum + row.feeCents, 0),
    brandonCents: rows.reduce((sum, row) => sum + row.brandonCents, 0),
    toddCents: rows.reduce((sum, row) => sum + row.toddCents, 0),
    houses: rows,
  };
}

/**
 * Dollars for a stay's gross rent.
 *
 * A verified payout already on the booking wins. Otherwise the figure is Hospitable
 * `financials.host.revenue`, which the calendar feed never carries.
 */
export function recognizedHostRentDollars(stay: {
  payout?: number;
  channelPayout?: unknown;
  hospitableHostRevenueCents?: number;
}): number {
  const payout = Number(stay.payout) || 0;
  if (payout > 0 || stay.channelPayout) return payout;
  const cents = stay.hospitableHostRevenueCents;
  if (typeof cents === 'number' && Number.isFinite(cents)) return Math.trunc(cents) / 100;
  return 0;
}

export function formatHostCents(cents: number): string {
  if (!Number.isFinite(cents)) return '$0.00';
  const negative = cents < 0;
  const absolute = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(absolute / 100);
  const rem = absolute % 100;
  const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}$${grouped}.${String(rem).padStart(2, '0')}`;
}

export const RANCH_HOSPITABLE_NOTE =
  'The Ranch House is not in this Hospitable account, so this pull cannot bring its 2026 rent. River and Lindon are the properties the financials request covers.';

export type HospitablePayoutSnapshot = {
  ok: boolean;
  year: number;
  syncedAt: string | null;
  endpoint: string;
  include: typeof HOSPITABLE_MONEY_INCLUDE;
  moneyField: typeof HOSPITABLE_MONEY_FIELD;
  windows: HospitableYearWindow[];
  ranchInHospitable: boolean;
  ranchNote: string;
  propertyCount: number;
  reservations: number;
  withMoney: number;
  withoutMoney: number;
  grossCents: number;
  byHouse: Record<'ranch' | 'lindon' | 'river' | 'unmapped', { reservations: number; grossCents: number }>;
  matchedBookings: number;
  stays: HospitableMoneyStay[];
  error?: string;
};
