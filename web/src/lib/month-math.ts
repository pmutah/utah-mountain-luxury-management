/**
 * One month's house profit, from the same inputs everywhere it is shown.
 *
 * The dashboard tile, `/api/portfolio/metrics`, and `get_profit_summary` used to disagree:
 * metrics ignored a logged Mortgage expense and used a standing River mortgage of $0, while the
 * owner-rent tile used a standing $8,800 mortgage, a 20% fee, and left cleaning off. This is the
 * shared figure: recognized rent, minus cleaning, minus the mortgage on the books, minus every
 * other logged house expense.
 */
import { cancellationIncomeOf } from './cancellation-income';
import type { ChannelPayout } from './channel-payout';
import { recognizedHostRentDollars } from './hospitable-financials';
import { managementFeeRaw, SPLIT_HOUSES } from './owner-fee';
import { houseOfStay, stayBelongsToHouse } from './stay-properties';

export type MonthMathExpense = {
  propertyId: string;
  month: string;
  category: string;
  amount: number;
};

export type MonthMathStay = {
  propertyId: string;
  checkIn: string;
  checkOut: string;
  payout: number;
  status?: string;
  source?: string;
  confirmationCode?: string;
  channelPayout?: ChannelPayout;
  hospitableHostRevenueCents?: number;
  expectedPayout?: number;
  cancellationIncome?: number;
};

export type HouseMonthMath = {
  propertyId: string;
  month: string;
  revenue: number;
  cleaning: number;
  mortgage: number;
  operating: number;
  expenses: number;
  profit: number;
  stayCount: number;
};

const STANDING_MORTGAGE: Record<string, number> = {
  ranch: 3133.36,
  lindon: 1265.14,
  river: 8786.12,
};

function cents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function isMortgage(category: string): boolean {
  return /mortgage|loan/i.test(category);
}

function isCleaning(category: string): boolean {
  return category === 'Cleaning' || /clean/i.test(category);
}

/** Standing mortgage when no Mortgage row is logged. River starts December 2026. */
export function standingMortgageDollars(propertyId: string, month: string): number {
  if (propertyId === 'river' && month < '2026-12') return 0;
  return STANDING_MORTGAGE[propertyId] ?? 0;
}

/**
 * Mortgage for the month. A logged Mortgage (or loan) expense is the figure.
 * With none logged, the standing house mortgage is used so a month is not silently $0.
 */
export function monthMortgageDollars(
  propertyId: string,
  month: string,
  expenses: readonly MonthMathExpense[],
): number {
  const logged = expenses.filter(
    (row) => (houseOfStay(row.propertyId) ?? row.propertyId) === propertyId && row.month === month && isMortgage(row.category),
  );
  if (logged.length > 0) return cents(logged.reduce((sum, row) => sum + (Number(row.amount) || 0), 0));
  return cents(standingMortgageDollars(propertyId, month));
}

export function houseMonthMath(
  propertyId: string,
  month: string,
  expenses: readonly MonthMathExpense[],
  reservations: readonly MonthMathStay[],
  extraCleaningFees: Record<string, number> = {},
): HouseMonthMath {
  let revenue = 0;
  let stayCount = 0;
  for (const stay of reservations) {
    if (!stayBelongsToHouse(stay.propertyId, propertyId)) continue;
    if (stay.status === 'cancelled' || stay.status === 'blocked') continue;
    if (!stay.checkIn.startsWith(month)) continue;
    revenue += recognizedHostRentDollars(stay);
    stayCount += 1;
  }
  for (const stay of reservations) {
    if (!stayBelongsToHouse(stay.propertyId, propertyId)) continue;
    if (!stay.checkIn.startsWith(month)) continue;
    revenue += cancellationIncomeOf(stay);
  }

  const monthRows = expenses.filter((row) => (houseOfStay(row.propertyId) ?? row.propertyId) === propertyId && row.month === month);
  // Expenses come from the ledger only. No modeled stays×fee cleaning and no extra-cleaning
  // setting is added: Ranch Feb 2026 double-counted $922.92 that way ($350 modeled + $572.92
  // extra) while the real clean-r3 $350 sits in March. `extraCleaningFees` stays in the
  // signature for callers, but it no longer moves profit.
  void extraCleaningFees;
  const cleaning = monthRows.filter((row) => isCleaning(row.category)).reduce((sum, row) => sum + row.amount, 0);
  const mortgage = monthMortgageDollars(propertyId, month, expenses);
  const operating = monthRows
    .filter((row) => !isMortgage(row.category) && !isCleaning(row.category))
    .reduce((sum, row) => sum + row.amount, 0);
  const expenseTotal = cents(cleaning + mortgage + operating);
  return {
    propertyId,
    month,
    revenue: cents(revenue),
    cleaning: cents(cleaning),
    mortgage: cents(mortgage),
    operating: cents(operating),
    expenses: expenseTotal,
    profit: cents(revenue - expenseTotal),
    stayCount,
  };
}

export type HouseOwnerShare = {
  brandon: number;
  todd: number | null;
  mgtFee: number | null;
};

/**
 * Partner shares from the same month math as house profit.
 * Ranch and River: fee = 20% of gross host revenue; profit = revenue − fee − all expenses;
 * Brandon = fee + 50% of profit, Todd = 50% of profit. Lindon is Brandon's alone, no fee.
 */
export function houseOwnerShare(propertyId: string, math: HouseMonthMath): HouseOwnerShare {
  if (!(SPLIT_HOUSES as readonly string[]).includes(propertyId)) {
    return { brandon: math.profit, todd: null, mgtFee: null };
  }
  const mgtFee = managementFeeRaw(math.revenue);
  const leftover = math.revenue - mgtFee - math.expenses;
  const share = leftover / 2;
  return { brandon: cents(mgtFee + share), todd: cents(share), mgtFee: cents(mgtFee) };
}
