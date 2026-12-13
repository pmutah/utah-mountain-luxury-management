import { SLEEPS } from './house-stay';
import type { YearPace } from './market/fill';
import type { QuotedSheetNight } from './market/rate-sheet';
import type { HouseId } from './market/types';
import { quoteWithTax, splitPay, type TaxQuote } from './platform/guest-ops';
import { directSavings, guestPromoLine, quoteStay, type StayQuote } from './quote';

/**
 * Shown when the live calendar has not been read. No dollar figure is allowed beside it.
 * A stay comparison that invents a price while the calendar is unread would quote nights
 * that might already be taken.
 */
export const UNREAD_SAVINGS_MESSAGE =
  'Live calendar is required to calculate your direct stay comparison. Nothing is charged.';

/** Guest-facing hold copy. Tax stays an estimate until the booking confirms it. */
export const SAVINGS_CAPTION =
  'Estimated direct quote before final booking confirmation. Tax is estimated and confirmed with the booking. Sending a request holds dates for 30 minutes with no card charged upfront.';

const MIN_HOUSEHOLDS = 1;
const MAX_HOUSEHOLDS = 10;

export type SavingsWaterfallInput = {
  house: HouseId;
  checkIn: string;
  checkOut: string;
  taken: readonly string[];
  closed: readonly string[];
  asOf: string;
  pace: YearPace;
  sheet: readonly QuotedSheetNight[];
  guests: number;
  children: number;
  dogs: number;
  /** Sharing households. Clamped to 1–10. The page slider uses 1–8 of this range. */
  households: number;
  calendarLive: boolean;
};

export type SavingsUnread = {
  kind: 'unread';
  message: typeof UNREAD_SAVINGS_MESSAGE;
};

export type SavingsFamilyShare = {
  name: string;
  /** This household's share of the direct stay, in dollars. Shares sum to `stayTotal` to the cent. */
  amount: number;
  people: number;
  /** This household's share divided by its guests and the nights. Null when it has no guest. */
  perPersonPerNight: number | null;
};

export type SavingsLive = {
  kind: 'live';
  /** The quote this comparison was copied from. Savings is `directSavings` of these two totals. */
  quote: StayQuote;
  ok: boolean;
  reason: string | null;
  house: HouseId;
  checkIn: string;
  checkOut: string;
  nights: number;
  /** Published sleep count for this house. Read from `SLEEPS`, never a second literal. */
  sleeps: number;
  guests: number;
  children: number;
  dogs: number;
  lodging: number;
  cleaning: number;
  petFee: number;
  stayTotal: number;
  channelLodging: number;
  channelTotal: number;
  /**
   * Dollars a guest skips versus the marketplace total.
   * This is `directSavings` when that is positive, and 0 when it is not.
   * It is the highlighted marketplace gap, not a second formula.
   */
  marketplaceFee: number;
  promotionNights: number;
  promoBadge: string | null;
  /** Exact `directSavings(channelTotal, stayTotal)`. Null when direct is not lower. */
  savings: number | null;
  /** `savings / channelTotal`, one decimal. Null when there is no positive saving. */
  savingsPercent: number | null;
  /** Average direct lodging night. Cleaning and the pet fee are not inside this average. */
  perNight: number;
  /** Direct stay (lodging, cleaning, pet) per guest per night. Tax is not included. */
  perGuestPerNight: number | null;
  tax: TaxQuote;
  households: number;
  families: SavingsFamilyShare[];
};

export type SavingsWaterfallResult = SavingsUnread | SavingsLive;

function roundCents(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Whole households from 1 through 10. Anything unusable becomes one household. */
export function clampHouseholds(count: number): number {
  if (!Number.isFinite(count)) return MIN_HOUSEHOLDS;
  const rounded = Math.round(count);
  if (rounded < MIN_HOUSEHOLDS) return MIN_HOUSEHOLDS;
  if (rounded > MAX_HOUSEHOLDS) return MAX_HOUSEHOLDS;
  return rounded;
}

function savingsPercent(saved: number | null, channelTotal: number): number | null {
  if (saved === null || !(channelTotal > 0)) return null;
  return Math.round((saved / channelTotal) * 1000) / 10;
}

/** Extra guests land on the first households, the same way extra cents land on the first shares. */
function peopleByHousehold(guests: number, households: number): number[] {
  const count = Number.isInteger(guests) && guests > 0 ? guests : 0;
  const base = Math.floor(count / households);
  let extra = count - base * households;
  return Array.from({ length: households }, () => {
    const people = base + (extra > 0 ? 1 : 0);
    if (extra > 0) extra -= 1;
    return people;
  });
}

function perPersonNight(amount: number, people: number, nights: number): number | null {
  if (people <= 0 || nights <= 0) return null;
  return roundCents(amount / people / nights);
}

/**
 * Direct-versus-marketplace comparison for one stay.
 *
 * When `calendarLive` is false this returns only the unread message. It does not call
 * `quoteStay`, so a closed or unread calendar cannot leak a made-up total.
 */
export function savingsWaterfall(input: SavingsWaterfallInput): SavingsWaterfallResult {
  if (!input.calendarLive) {
    return { kind: 'unread', message: UNREAD_SAVINGS_MESSAGE };
  }

  const quote = quoteStay(input.house, input.checkIn, input.checkOut, input.taken, {
    asOf: input.asOf,
    pace: input.pace,
    guests: input.guests,
    children: input.children,
    closed: input.closed,
    sheet: input.sheet,
    dogs: input.dogs,
  });
  const savings = directSavings(quote.channelTotal, quote.stayTotal);
  const nights = quote.nights.length;
  const households = clampHouseholds(input.households);
  const names = Array.from({ length: households }, (_, index) => `Family ${index + 1}`);
  const shares = splitPay(quote.stayTotal, names);
  const people = peopleByHousehold(input.guests, households);
  const promoLine = quote.promotionNights > 0 ? guestPromoLine(quote.promotionNights) : '';

  return {
    kind: 'live',
    quote,
    ok: quote.ok,
    reason: quote.reason,
    house: quote.house,
    checkIn: quote.checkIn,
    checkOut: quote.checkOut,
    nights,
    sleeps: SLEEPS[input.house],
    guests: input.guests,
    children: input.children,
    dogs: input.dogs,
    lodging: quote.lodging,
    cleaning: quote.cleaning,
    petFee: quote.petFee,
    stayTotal: quote.stayTotal,
    channelLodging: quote.channelLodging,
    channelTotal: quote.channelTotal,
    marketplaceFee: savings ?? 0,
    promotionNights: quote.promotionNights,
    promoBadge: promoLine.length > 0 ? promoLine : null,
    savings,
    savingsPercent: savingsPercent(savings, quote.channelTotal),
    perNight: nights > 0 ? roundCents(quote.lodging / nights) : 0,
    perGuestPerNight: perPersonNight(quote.stayTotal, input.guests, nights),
    tax: quoteWithTax({ lodging: quote.lodging, cleaning: quote.cleaning, pet: quote.petFee }),
    households,
    families: shares.map((share, index) => ({
      name: share.name,
      amount: share.amount,
      people: people[index] ?? 0,
      perPersonPerNight: perPersonNight(share.amount, people[index] ?? 0, nights),
    })),
  };
}
