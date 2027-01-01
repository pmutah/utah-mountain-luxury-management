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
import { houseRollingUpCombos } from './stay-properties';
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
  /** Present only when the Hospitable payload named a guest. */
  guestName?: string | null;
  /** Host cleaning fee in cents. Null when financials did not include one. */
  cleaningCents?: number | null;
};

/**
 * Standing monthly mortgages, in cents. These match the house records
 * (`RANCH_MORTGAGE`, `LINDON_MORTGAGE`, `RIVER_MORTGAGE`). A mortgage expense
 * entered for the month is not added again.
 */
export const HOUSE_MONTHLY_MORTGAGE_CENTS = {
  ranch: 313_336,
  lindon: 126_514,
  river: 878_612,
} as const satisfies Record<HospitableMoneyHouse, number>;

/**
 * First month River's standing $8,786.12 mortgage is charged.
 * January through November 2026 are $0. December 2026 and every later month include it.
 */
export const RIVER_MORTGAGE_START_MONTH = '2026-12';

/**
 * Standing River House costs for one month.
 * Mortgage, internet, and Rocky Mountain Power. Maintenance is not standing:
 * it comes off only when a maintenance expense is stored. Ranch and Lindon
 * use their own mortgages. Their utilities are stored bills only.
 */
export const RIVER_MONTHLY_HARD_COSTS = [
  { id: 'mortgage', label: 'Mortgage', monthlyCents: HOUSE_MONTHLY_MORTGAGE_CENTS.river },
  { id: 'internet', label: 'Internet', monthlyCents: 6_500 },
  { id: 'rocky-mountain-power', label: 'Rocky Mountain Power', monthlyCents: 30_000 },
] as const;

/** River internet and power. A stored bill with a matching name replaces that line. A generic utilities bill replaces both. */
const RIVER_STANDING_UTILITIES = [
  { monthlyCents: 6_500, pattern: /internet|wi-?fi/i },
  { monthlyCents: 30_000, pattern: /power|electric|rocky/i },
] as const;

export const RIVER_MONTHLY_HARD_COST_CENTS = RIVER_MONTHLY_HARD_COSTS.reduce(
  (sum, row) => sum + row.monthlyCents,
  0,
);

export type OwnerHouseRent = {
  house: HospitableMoneyHouse;
  name: string;
  grossCents: number;
  feeCents: number;
  /** Monthly mortgage. Standing for the house, not a second copy of a mortgage expense. */
  mortgageCents: number;
  /** Utility bills for the window, plus River internet and power when those bills are not already entered. */
  utilitiesCents: number;
  /** Maintenance bills stored for the window. Zero when none are entered. */
  maintenanceCents: number;
  /** Mortgage + utilities + maintenance. These come off after the management fee. */
  hardCostCents: number;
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
  if (typeof node === 'number' && Number.isFinite(node)) return Math.trunc(node);
  if (typeof node === 'string' && /^-?\d+$/.test(node.trim())) return Number(node.trim());
  if (!node || typeof node !== 'object') return null;
  const amount = (node as { amount?: unknown }).amount;
  if (typeof amount === 'number' && Number.isFinite(amount)) return Math.trunc(amount);
  if (typeof amount === 'string' && /^-?\d+$/.test(amount.trim())) return Number(amount.trim());
  return null;
}

function nonNegativeCents(node: unknown): number | null {
  const value = cents(node);
  if (value == null || value < 0) return null;
  return value;
}

function personName(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (!value || typeof value !== 'object') return null;
  const guest = value as Record<string, unknown>;
  const full = text(guest.name) || text(guest.full_name) || text(guest.fullName);
  if (full) return full;
  const joined = [text(guest.first_name) || text(guest.firstName), text(guest.last_name) || text(guest.lastName)]
    .filter(Boolean)
    .join(' ');
  return joined || null;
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
  const guestList = row.guests;
  const guestPerson =
    personName(field(row, 'guest')) ??
    personName(Array.isArray(guestList) ? guestList[0] : null) ??
    personName(field(row, 'guest_name', 'guestName'));
  return {
    id,
    house,
    checkIn: day(field(row, 'arrival_date', 'arrivalDate', 'check_in', 'checkIn')),
    checkOut: day(field(row, 'departure_date', 'departureDate', 'check_out', 'checkOut')),
    status,
    grossCents: cents(host?.revenue),
    guestTotalCents: cents(guest?.total_price) ?? cents(guest?.totalPrice),
    platformId,
    guestName: guestPerson,
    cleaningCents: cleaningFeeCents(host, guest, financials),
  };
}

function cleaningFeeCents(
  host: Record<string, unknown> | null,
  guest: Record<string, unknown> | null,
  financials: Record<string, unknown> | null,
): number | null {
  const nodes = [
    host?.cleaning_fee,
    host?.cleaningFee,
    host?.cleaning,
    guest?.cleaning_fee,
    guest?.cleaningFee,
    guest?.cleaning,
    financials?.cleaning_fee,
    financials?.cleaningFee,
  ];
  for (const node of nodes) {
    const value = nonNegativeCents(node);
    if (value != null) return value;
  }
  return null;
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

function splitRent(
  house: HospitableMoneyHouse,
  grossCents: number,
  hardCostCents = 0,
): Pick<OwnerHouseRent, 'feeCents' | 'hardCostCents' | 'netCents' | 'brandonCents' | 'toddCents'> {
  if (house === 'lindon') {
    const netCents = grossCents - hardCostCents;
    return { feeCents: 0, hardCostCents, netCents, brandonCents: netCents, toddCents: 0 };
  }
  if (grossCents <= 0 && hardCostCents === 0) {
    return { feeCents: 0, hardCostCents: 0, netCents: grossCents, brandonCents: grossCents, toddCents: 0 };
  }
  const feeCents = grossCents > 0 ? Math.round((grossCents * MANAGEMENT_FEE_PERCENT) / 100) : 0;
  const netCents = grossCents - feeCents - hardCostCents;
  const toddCents = Math.trunc(netCents / 2);
  return {
    feeCents,
    hardCostCents,
    netCents,
    brandonCents: feeCents + (netCents - toddCents),
    toddCents,
  };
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
  expenses: readonly OwnerRentExpense[] = [],
): OwnerRentMonth {
  const houses: HospitableMoneyHouse[] = hideLindon ? ['ranch', 'river'] : ['ranch', 'lindon', 'river'];
  const rows = houses.map((house) => {
    const mine = stays.filter((stay) => stay.house === house && stay.checkIn.startsWith(month));
    const earning = mine.filter(countsAsRent);
    const grossCents = earning.reduce((sum, stay) => sum + (stay.grossCents ?? 0), 0);
    const carry = ownerRentCarryCosts(house, month, expenses);
    return {
      house,
      name: HOUSE_NAMES[house],
      grossCents,
      stays: earning.length,
      missingMoney: mine.filter((stay) => stay.grossCents == null && !/cancel/i.test(stay.status)).length,
      mortgageCents: carry.mortgageCents,
      utilitiesCents: carry.utilitiesCents,
      maintenanceCents: carry.maintenanceCents,
      ...splitRent(house, grossCents, carry.totalCents),
    };
  });
  const mortgages = (hideLindon ? (['ranch', 'river'] as const) : (['ranch', 'lindon', 'river'] as const))
    .map((house) => `${HOUSE_NAMES[house].replace(/^The /, '')} ${formatHostCents(HOUSE_MONTHLY_MORTGAGE_CENTS[house])}`)
    .join(', ');
  const riverUtilities = RIVER_MONTHLY_HARD_COSTS.filter((row) => row.id !== 'mortgage')
    .map((row) => `${row.label} ${formatHostCents(row.monthlyCents)}`)
    .join(' and ');
  const lindonSentence = hideLindon
    ? ''
    : ' Lindon stays with Brandon, with no management fee, after the same mortgage, utilities, and maintenance.';
  return {
    month,
    label: `Gross rent is Hospitable host revenue. Ranch and River pay a ${MANAGEMENT_FEE_LABEL} management fee to Brandon. Mortgage, utilities, and maintenance come off after that fee, and the net splits 50/50 with Todd.${lindonSentence} Standing mortgages are ${mortgages}. River utilities are ${riverUtilities} unless those bills are already entered. Maintenance is the amount stored for the month.`,
    grossCents: rows.reduce((sum, row) => sum + row.grossCents, 0),
    feeCents: rows.reduce((sum, row) => sum + row.feeCents, 0),
    brandonCents: rows.reduce((sum, row) => sum + row.brandonCents, 0),
    toddCents: rows.reduce((sum, row) => sum + row.toddCents, 0),
    houses: rows,
  };
}

export const RENT_DEDUCTION_CATEGORIES = ['cleaning', 'mortgage', 'utilities', 'maintenance', 'other'] as const;

export type RentDeductionCategory = (typeof RENT_DEDUCTION_CATEGORIES)[number];

const DEDUCTION_LABELS: Record<RentDeductionCategory, string> = {
  cleaning: 'Cleaning',
  mortgage: 'Mortgage',
  utilities: 'Utilities',
  maintenance: 'Maintenance',
  other: 'Other',
};

export type OwnerRentExpense = {
  propertyId: string;
  month: string;
  category: string;
  amount: number;
};

export type OwnerRentGuestHint = {
  propertyId: string;
  checkIn: string;
  checkOut: string;
  guestName?: string;
  confirmationCode?: string;
  status?: string;
};

export type OwnerRentStayLine = {
  id: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestName: string | null;
  grossCents: number | null;
  cleaningCents: number;
  mortgageCents: number;
  utilitiesCents: number;
  maintenanceCents: number;
  otherCents: number;
  netCents: number | null;
};

export type OwnerRentCategoryTotal = {
  category: RentDeductionCategory;
  label: string;
  cents: number;
  missing: boolean;
  note: string;
};

export type OwnerRentHouseDetail = {
  house: HospitableMoneyHouse;
  name: string;
  month: string;
  grossCents: number;
  feeCents: number;
  mortgageCents: number;
  utilitiesCents: number;
  maintenanceCents: number;
  /** Gross, minus the management fee, minus mortgage, utilities, and maintenance. */
  netCents: number;
  brandonCents: number;
  toddCents: number;
  stays: OwnerRentStayLine[];
  categories: OwnerRentCategoryTotal[];
};

export type OwnerRentCarry = {
  mortgageCents: number;
  utilitiesCents: number;
  maintenanceCents: number;
  totalCents: number;
};

function classifyExpense(category: string): RentDeductionCategory {
  const value = category.trim().toLowerCase();
  if (value.includes('clean')) return 'cleaning';
  if (value.includes('mortgage') || value.includes('loan')) return 'mortgage';
  if (/utilit|electric|power|\bgas\b|water|sewer|trash|internet|wi-?fi/.test(value)) return 'utilities';
  if (/maint|repair|plow|snow|hvac|handyman/.test(value)) return 'maintenance';
  return 'other';
}

function dollarsToCents(amount: number): number | null {
  if (!Number.isFinite(amount)) return null;
  const value = Math.round((amount + Number.EPSILON) * 100);
  return Number.isSafeInteger(value) ? value : null;
}

function monthsInWindow(month: string): string[] {
  if (/^\d{4}$/.test(month)) {
    return Array.from({ length: 12 }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`);
  }
  return [month];
}

function standingMortgageCents(house: HospitableMoneyHouse, month: string): number {
  if (house === 'river' && month < RIVER_MORTGAGE_START_MONTH) return 0;
  return HOUSE_MONTHLY_MORTGAGE_CENTS[house];
}

function riverUtilityGap(labels: readonly string[]): number {
  if (labels.some((label) => /utilit/i.test(label))) return 0;
  return RIVER_STANDING_UTILITIES.reduce((sum, row) => {
    return labels.some((label) => row.pattern.test(label)) ? sum : sum + row.monthlyCents;
  }, 0);
}

/**
 * Mortgage, utilities, and maintenance for one house and one rent window.
 *
 * The mortgage is the logged Mortgage expense when one is stored for the month.
 * With none stored, the standing monthly mortgage is used. River's standing mortgage starts in December 2026.
 * Utilities are the bills stored for each month in the window. River also keeps internet and
 * Rocky Mountain Power when no bill already covers that line. Maintenance is only what is stored.
 */
export function ownerRentCarryCosts(
  house: HospitableMoneyHouse,
  month: string,
  expenses: readonly OwnerRentExpense[] = [],
): OwnerRentCarry {
  let mortgageCents = 0;
  let utilitiesCents = 0;
  let maintenanceCents = 0;
  for (const one of monthsInWindow(month)) {
    const loggedMortgage = expenses
      .filter((expense) => houseRollingUpCombos(expense.propertyId) === house && expense.month === one && classifyExpense(expense.category) === 'mortgage')
      .reduce((sum, expense) => sum + (dollarsToCents(expense.amount) ?? 0), 0);
    const hasLoggedMortgage = expenses.some(
      (expense) => houseRollingUpCombos(expense.propertyId) === house && expense.month === one && classifyExpense(expense.category) === 'mortgage',
    );
    mortgageCents += hasLoggedMortgage ? loggedMortgage : standingMortgageCents(house, one);
    let utilities = 0;
    let maintenance = 0;
    const utilityLabels: string[] = [];
    for (const expense of expenses) {
      if (houseRollingUpCombos(expense.propertyId) !== house || expense.month !== one) continue;
      const cents = dollarsToCents(expense.amount);
      if (cents == null) continue;
      const category = classifyExpense(expense.category);
      if (category === 'utilities') {
        utilities += cents;
        utilityLabels.push(expense.category);
      } else if (category === 'maintenance') {
        maintenance += cents;
      }
    }
    if (house === 'river') utilities += riverUtilityGap(utilityLabels);
    utilitiesCents += utilities;
    maintenanceCents += maintenance;
  }
  return {
    mortgageCents,
    utilitiesCents,
    maintenanceCents,
    totalCents: mortgageCents + utilitiesCents + maintenanceCents,
  };
}

function stayNights(checkIn: string, checkOut: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut) || checkOut <= checkIn) return 0;
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  const nights = Math.round((end - start) / 86_400_000);
  return Number.isSafeInteger(nights) && nights > 0 ? nights : 0;
}

function allocateByNights(totalCents: number, nights: readonly number[]): number[] {
  if (nights.length === 0) return [];
  const sign = totalCents < 0 ? -1 : 1;
  const absolute = Math.abs(Math.trunc(totalCents));
  const usable = nights.some((nightsCount) => nightsCount > 0) ? nights.map((nightsCount) => (nightsCount > 0 ? nightsCount : 0)) : nights.map(() => 1);
  const weightSum = usable.reduce((sum, weight) => sum + weight, 0);
  const total = BigInt(absolute);
  const denom = BigInt(weightSum);
  const shares = usable.map((weight) => Number((total * BigInt(weight)) / denom));
  let left = absolute - shares.reduce((sum, share) => sum + share, 0);
  const ranked = usable.map((weight, index) => ({ index, rem: (total * BigInt(weight)) % denom, weight }));
  ranked.sort((a, b) => (a.rem === b.rem ? a.index - b.index : a.rem > b.rem ? -1 : 1));
  for (const row of ranked) {
    if (left === 0) break;
    if (row.weight <= 0) continue;
    shares[row.index] = (shares[row.index] ?? 0) + 1;
    left -= 1;
  }
  return shares.map((share) => share * sign);
}

function guestFor(stay: HospitableMoneyStay, guests: readonly OwnerRentGuestHint[]): string | null {
  const named = stay.guestName?.trim();
  if (named) return named;
  const code = stay.platformId?.trim().toUpperCase();
  const candidates = guests.filter((hint) => houseRollingUpCombos(hint.propertyId) === stay.house && !/cancel/i.test(hint.status ?? '') && Boolean(hint.guestName?.trim()));
  if (code) {
    const byCode = candidates.find((hint) => hint.confirmationCode?.trim().toUpperCase() === code);
    if (byCode?.guestName?.trim()) return byCode.guestName.trim();
  }
  const byDates = candidates.filter((hint) => hint.checkIn === stay.checkIn && hint.checkOut === stay.checkOut);
  if (byDates.length === 1) return byDates[0]?.guestName?.trim() || null;
  return null;
}

function emptyPools(): Record<RentDeductionCategory, number> {
  return { cleaning: 0, mortgage: 0, utilities: 0, maintenance: 0, other: 0 };
}

/**
 * Reservations behind one house card.
 *
 * Gross stays on Hospitable host revenue, the same figure the card already sums.
 * Cleaning uses a Hospitable cleaning fee when any stay in the month has one.
 * Otherwise it uses stored cleaning expenses. Mortgage, utilities, maintenance,
 * and any other stored house expense are split across the earning stays by nights.
 * A category with no record is $0 and marked missing. Those stay lines are the booked bills.
 * The house net is separate: management fee first, then the standing mortgage, utilities, and maintenance.
 */
export function ownerRentHouseDetail(
  stays: readonly HospitableMoneyStay[],
  house: HospitableMoneyHouse,
  month: string,
  expenses: readonly OwnerRentExpense[] = [],
  guests: readonly OwnerRentGuestHint[] = [],
  extraCleaningFees: Readonly<Record<string, number>> = {},
): OwnerRentHouseDetail {
  const listed = stays
    .filter((stay) => stay.house === house && stay.checkIn.startsWith(month) && !/cancel/i.test(stay.status))
    .slice()
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn) || a.id.localeCompare(b.id));
  const earning = listed.filter((stay) => stay.grossCents != null);
  const nights = earning.map((stay) => stayNights(stay.checkIn, stay.checkOut));
  const pools = emptyPools();
  const seen: Record<RentDeductionCategory, boolean> = {
    cleaning: false,
    mortgage: false,
    utilities: false,
    maintenance: false,
    other: false,
  };
  for (const expense of expenses) {
    if (houseRollingUpCombos(expense.propertyId) !== house || expense.month !== month) continue;
    const cents = dollarsToCents(expense.amount);
    if (cents == null) continue;
    const category = classifyExpense(expense.category);
    pools[category] += cents;
    seen[category] = true;
  }
  // Ledger only: extra-cleaning settings are not added to the cleaning pool.
  void extraCleaningFees;
  const hospitableCleaning = listed.some((stay) => typeof stay.cleaningCents === 'number');

  const shares: Record<RentDeductionCategory, number[]> = {
    cleaning: hospitableCleaning ? [] : allocateByNights(pools.cleaning, nights),
    mortgage: allocateByNights(pools.mortgage, nights),
    utilities: allocateByNights(pools.utilities, nights),
    maintenance: allocateByNights(pools.maintenance, nights),
    other: allocateByNights(pools.other, nights),
  };
  const earningIndex = new Map(earning.map((stay, index) => [stay.id, index]));
  const partialCleaning = hospitableCleaning && listed.some((stay) => stay.cleaningCents == null);
  const spread = earning.length > 0;

  const lines: OwnerRentStayLine[] = listed.map((stay) => {
    const index = earningIndex.get(stay.id);
    const cleaning =
      hospitableCleaning ? (stay.cleaningCents ?? 0) : index == null ? 0 : (shares.cleaning[index] ?? 0);
    const mortgage = index == null ? 0 : (shares.mortgage[index] ?? 0);
    const utilities = index == null ? 0 : (shares.utilities[index] ?? 0);
    const maintenance = index == null ? 0 : (shares.maintenance[index] ?? 0);
    const other = index == null ? 0 : (shares.other[index] ?? 0);
    const gross = stay.grossCents;
    return {
      id: stay.id,
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      nights: stayNights(stay.checkIn, stay.checkOut),
      guestName: guestFor(stay, guests),
      grossCents: gross,
      cleaningCents: cleaning,
      mortgageCents: mortgage,
      utilitiesCents: utilities,
      maintenanceCents: maintenance,
      otherCents: other,
      netCents: gross == null ? null : gross - cleaning - mortgage - utilities - maintenance - other,
    };
  });

  const cleaningTotal = hospitableCleaning ? lines.reduce((sum, line) => sum + line.cleaningCents, 0) : pools.cleaning;
  const totals: Record<RentDeductionCategory, number> = {
    cleaning: cleaningTotal,
    mortgage: pools.mortgage,
    utilities: pools.utilities,
    maintenance: pools.maintenance,
    other: pools.other,
  };

  const categories = RENT_DEDUCTION_CATEGORIES.map((category) => ({
    category,
    label: DEDUCTION_LABELS[category],
    cents: totals[category],
    missing: !seen[category] && !(category === 'cleaning' && hospitableCleaning),
    note: categoryNote(category, {
      seen: seen[category] || (category === 'cleaning' && hospitableCleaning),
      cents: totals[category],
      hospitableCleaning,
      partialCleaning,
      localCleaningKept: hospitableCleaning && seen.cleaning,
      extra: false,
      spread,
    }),
  }));

  const grossCents = earning.reduce((sum, stay) => sum + (stay.grossCents ?? 0), 0);
  const carry = ownerRentCarryCosts(house, month, expenses);
  const split = splitRent(house, grossCents, carry.totalCents);
  return {
    house,
    name: HOUSE_NAMES[house],
    month,
    grossCents,
    feeCents: split.feeCents,
    mortgageCents: carry.mortgageCents,
    utilitiesCents: carry.utilitiesCents,
    maintenanceCents: carry.maintenanceCents,
    netCents: split.netCents,
    brandonCents: split.brandonCents,
    toddCents: split.toddCents,
    stays: lines,
    categories,
  };
}

function categoryNote(
  category: RentDeductionCategory,
  flags: {
    seen: boolean;
    cents: number;
    hospitableCleaning: boolean;
    partialCleaning: boolean;
    localCleaningKept: boolean;
    extra: boolean;
    spread: boolean;
  },
): string {
  const label = DEDUCTION_LABELS[category];
  if (!flags.seen) {
    if (category === 'cleaning') {
      return 'No cleaning fee was on the Hospitable financials, and no cleaning expense is stored for this house in this month.';
    }
    return `No ${label.toLowerCase()} expense is stored for this house in this month.`;
  }
  if (category === 'cleaning' && flags.hospitableCleaning) {
    const parts = ['Cleaning is the fee on each Hospitable reservation.'];
    if (flags.localCleaningKept) parts.push('Stored cleaning bills were not added again.');
    if (flags.partialCleaning) parts.push('Reservations with no cleaning fee on the payout are $0.00.');
    return parts.join(' ');
  }
  if (!flags.spread && flags.cents !== 0) {
    return `${label} is on the books for this house. It was not split because no reservation in this month had host revenue.`;
  }
  if (flags.cents === 0) return `${label} has a stored record of $0.00 for this house in this month.`;
  if (category === 'cleaning' && flags.extra) {
    return 'Cleaning is the stored cleaning expense for this house, including the extra cleaning amount, split by nights.';
  }
  return `${label} is the stored expense for this house, split across reservations by nights.`;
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
  expectedPayout?: number;
}): number {
  const payout = Number(stay.payout) || 0;
  if (payout > 0 || stay.channelPayout) return payout;
  const cents = stay.hospitableHostRevenueCents;
  if (typeof cents === 'number' && Number.isFinite(cents)) return Math.trunc(cents) / 100;
  // A manually entered booking may carry only the expected payout (Mike Skoug,
  // Jan 2027: $4,858.41 in notes, $0 counted). Expected revenue counts until paid.
  const expected = Number(stay.expectedPayout) || 0;
  if (expected > 0) return expected;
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
