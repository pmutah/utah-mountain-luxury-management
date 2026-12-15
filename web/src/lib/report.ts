import {
  PROPERTIES,
  type Expense,
  type OwnerDistribution,
  type PaidBy,
  type RentalPropertyId,
  type Reservation,
} from './api';
import { addMonths } from './months';
import { cancellationIncomeOf } from './cancellation-income';
import { recognizedHostRentDollars } from './hospitable-financials';
import { managementFeeRaw } from './owner-fee';

export const REPORT_PROPERTY_IDS: RentalPropertyId[] = ['ranch', 'lindon', 'river'];
export const RIVER_OPEN_MONTH = '2026-11';

export type ReportPeriod = 'month' | 'quarter' | 'ytd' | 'ttm';
export type ReportPropertyFilter = 'all' | RentalPropertyId;
export type ReportOwnerFilter = 'all' | 'brandon' | 'todd';
export type ChannelName = 'Airbnb' | 'VRBO' | 'Other';

export const OWNER_LABELS: Record<Exclude<ReportOwnerFilter, 'all'>, string> = {
  brandon: 'Brandon & Stephanie',
  todd: 'Todd Wilhite',
};

/** Todd is 50/50 on Ranch and River only. Lindon is Brandon’s. */
export function ownerPropertyIds(owner: ReportOwnerFilter): RentalPropertyId[] {
  if (owner === 'todd') return ['ranch', 'river'];
  return [...REPORT_PROPERTY_IDS];
}

export function resolveReportProperties(
  property: ReportPropertyFilter,
  owner: ReportOwnerFilter,
): RentalPropertyId[] {
  const allowed = ownerPropertyIds(owner);
  if (property === 'all') return allowed;
  return allowed.includes(property) ? [property] : [];
}

export type ChannelSlice = {
  channel: ChannelName;
  stays: number;
  stayNights: number;
  occupiedNights: number;
  revenue: number;
};

export type PropertyReportRow = {
  propertyId: RentalPropertyId | 'portfolio';
  name: string;
  revenue: number;
  profit: number;
  stayCount: number;
  stayNights: number;
  occupiedNights: number;
  availableNights: number;
  occupancy: number;
  adr: number;
  revpar: number;
  avgLos: number;
  avgBooking: number;
  margin: number;
  mortgage: number;
  cleaning: number;
  /**
   * The part of `cleaning` that was assumed rather than taken from a receipt, for a month with stays
   * and no cleaning expense. Kept separate so a partner's statement can label an estimate instead of
   * presenting it as a booked cost.
   */
  estimatedCleaning?: number;
  operating: number;
  dist: OwnerDistribution | null;
  channels: Record<ChannelName, ChannelSlice>;
};

export type MonthlyReportPoint = {
  month: string;
  revenue: number;
  profit: number;
  stayCount: number;
  occupiedNights: number;
  availableNights: number;
  occupancy: number;
  airbnb: number;
  vrbo: number;
  other: number;
  ranch: number;
  lindon: number;
  river: number;
  /** This house's profit under the report's owner filter. Todd's report stores his share. */
  ranchProfit: number;
  riverProfit: number;
  mortgage: number;
  cleaning: number;
  operating: number;
  costs: number;
};

export type ReportExpenseSource = 'entered' | 'cleaning' | 'other';

export type ReportExpenseItem = {
  id: string;
  month: string;
  propertyId: RentalPropertyId;
  propertyName: string;
  category: string;
  amount: number;
  vendor?: string;
  note?: string;
  source: ReportExpenseSource;
  paidBy?: PaidBy;
};

export type ExpenseMonthGroup = {
  month: string;
  total: number;
  enteredTotal: number;
  items: ReportExpenseItem[];
};

export type PortfolioReportModel = {
  period: ReportPeriod;
  propertyFilter: ReportPropertyFilter;
  ownerFilter: ReportOwnerFilter;
  propertyIds: RentalPropertyId[];
  startMonth: string;
  endMonth: string;
  months: string[];
  properties: PropertyReportRow[];
  totals: PropertyReportRow;
  monthly: MonthlyReportPoint[];
  expensesByCategory: Array<{ category: string; amount: number }>;
  expensesByMonth: ExpenseMonthGroup[];
  forward: { stays: number; nights: number; revenue: number };
  topStays: Reservation[];
};

const EMPTY_CHANNEL = (channel: ChannelName): ChannelSlice => ({
  channel,
  stays: 0,
  stayNights: 0,
  occupiedNights: 0,
  revenue: 0,
});

export function isActiveStay(r: Reservation): boolean {
  return r.status !== 'cancelled' && r.status !== 'blocked';
}

export function channelLabel(source: string): ChannelName {
  if (/airbnb/i.test(source)) return 'Airbnb';
  if (/vrbo|homeaway/i.test(source)) return 'VRBO';
  return 'Other';
}

export function stayNights(checkIn: string, checkOut: string): number {
  const start = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86_400_000));
}

export function daysInMonth(ym: string): number {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function lastDayOfMonth(ym: string): string {
  return `${ym}-${String(daysInMonth(ym)).padStart(2, '0')}`;
}

export function occupiedNightsInMonth(checkIn: string, checkOut: string, ym: string): number {
  const days = daysInMonth(ym);
  let n = 0;
  for (let d = 1; d <= days; d++) {
    const iso = `${ym}-${String(d).padStart(2, '0')}`;
    if (iso >= checkIn && iso < checkOut) n++;
  }
  return n;
}

export function monthRangeInclusive(start: string, end: string): string[] {
  const out: string[] = [];
  let cur = start;
  while (cur <= end) {
    out.push(cur);
    cur = addMonths(cur, 1);
    if (out.length > 36) break;
  }
  return out;
}

export function periodMonths(period: ReportPeriod, endMonth: string): string[] {
  if (period === 'month') return [endMonth];
  if (period === 'quarter') return monthRangeInclusive(addMonths(endMonth, -2), endMonth);
  if (period === 'ytd') return monthRangeInclusive(`${endMonth.slice(0, 4)}-01`, endMonth);
  return monthRangeInclusive(addMonths(endMonth, -11), endMonth);
}

export function isPropertyOpen(id: RentalPropertyId, month: string): boolean {
  if (id === 'river') return month >= RIVER_OPEN_MONTH;
  return true;
}

function emptyChannels(): Record<ChannelName, ChannelSlice> {
  return {
    Airbnb: EMPTY_CHANNEL('Airbnb'),
    VRBO: EMPTY_CHANNEL('VRBO'),
    Other: EMPTY_CHANNEL('Other'),
  };
}

function addChannel(target: ChannelSlice, add: ChannelSlice) {
  target.stays += add.stays;
  target.stayNights += add.stayNights;
  target.occupiedNights += add.occupiedNights;
  target.revenue += add.revenue;
}

function ownerSplit(
  propertyId: RentalPropertyId,
  revenue: number,
  cleaning: number,
  mortgage: number,
  operating: number,
): OwnerDistribution | null {
  if (propertyId !== 'ranch' && propertyId !== 'river') return null;
  const basis = revenue - cleaning;
  /*
   * The rate comes from `owner-fee.ts`, not from a literal here.
   *
   * The 20% was a bare `basis * 0.2` in this function while seven components each wrote "20%" into their own sentences. Nothing
   * linked the arithmetic to the prose, so correcting one would have left the others asserting a rate the money no longer uses.
   * `managementFee` keeps the same rounding this line had — cents, applied per month — which is what the owner statement's
   * footing depends on.
   */
  /*
   * `managementFeeRaw`, not `managementFee`. The leftover must be computed from the **unrounded** fee, exactly as the original
   * `basis * 0.2` line did, because only the published figures are rounded to cents. Using the rounded fee here moved Todd's
   * share on the real statement from -3,236.18 to -3,236.16 — a 2c change to an owner's money, shipped by this refactor and
   * caught by comparing production before and after.
   */
  const mgtFee = managementFeeRaw(basis);
  const leftover = basis - mgtFee - (mortgage + operating);
  const share = leftover / 2;
  // Cents, so a statement or a printed report never shows 1908.3439999999998.
  return { brandon: cents(mgtFee + share), todd: cents(share), mgtFee: cents(mgtFee) };
}

/** A money figure in whole cents. A ratio such as occupancy is left as it is. */
function cents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function ratio(num: number, den: number): number {
  return den > 0 ? num / den : 0;
}

function finalizeRow(row: Omit<PropertyReportRow, 'occupancy' | 'adr' | 'revpar' | 'avgLos' | 'avgBooking' | 'margin'>): PropertyReportRow {
  return {
    ...row,
    // Money is cents; a ratio stays a ratio.
    revenue: cents(row.revenue),
    profit: cents(row.profit),
    occupancy: ratio(row.occupiedNights, row.availableNights) * 100,
    adr: cents(ratio(row.revenue, row.stayNights)),
    revpar: cents(ratio(row.revenue, row.availableNights)),
    avgLos: ratio(row.stayNights, row.stayCount),
    avgBooking: cents(ratio(row.revenue, row.stayCount)),
    margin: ratio(row.profit, row.revenue) * 100,
  };
}

function monthPropertyMetrics(
  propertyId: RentalPropertyId,
  month: string,
  reservations: Reservation[],
  expenses: Expense[],
  extraCleaningFees: Record<string, number>,
): PropertyReportRow {
  const open = isPropertyOpen(propertyId, month);
  const availableNights = open ? daysInMonth(month) : 0;
  const active = reservations.filter((r) => r.propertyId === propertyId && isActiveStay(r));
  const checkIns = active.filter((r) => r.checkIn.startsWith(month));
  const channels = emptyChannels();

  let revenue = 0;
  let stayNightsTotal = 0;
  for (const res of checkIns) {
    const nights = stayNights(res.checkIn, res.checkOut);
    const payout = recognizedHostRentDollars(res);
    revenue += payout;
    stayNightsTotal += nights;
    const ch = channels[channelLabel(res.source)];
    ch.stays += 1;
    ch.stayNights += nights;
    ch.revenue += payout;
  }

  /*
   * A cancellation fee the channel kept is income on a stay that never happened, so it is added to revenue and the
   * channel's revenue — and to **no** stay count, stay night, or occupied night. That is the whole reason it is a
   * field of its own rather than a `payout`: a cancelled row with a fee must not read as a booking here, on the
   * calendar, or in the `stays × fee` cleaning fallback below.
   */
  for (const res of reservations) {
    if (res.propertyId !== propertyId) continue;
    if (!res.checkIn.startsWith(month)) continue;
    const fee = cancellationIncomeOf(res);
    if (fee === 0) continue;
    revenue += fee;
    channels[channelLabel(res.source)].revenue += fee;
  }

  let occupiedNights = 0;
  for (const res of active) {
    const nights = occupiedNightsInMonth(res.checkIn, res.checkOut, month);
    occupiedNights += nights;
    channels[channelLabel(res.source)].occupiedNights += nights;
  }

  const extra = Number(extraCleaningFees[`${propertyId}-${month}`] || 0);
  const cleaningExpenses = expenses
    .filter((e) => e.propertyId === propertyId && e.month === month && e.category === 'Cleaning')
    .reduce((sum, e) => sum + e.amount, 0);
  const stayCount = checkIns.length;
  /*
   * A month with stays but no cleaning receipt falls back to `stays × the house's cleaning fee`. That
   * is a reasonable **forecast**, and it is what the desk budgets against — but on a partner's
   * statement it is an estimated cost presented beside real receipts, and it moves the split. February
   * 2026 is the only month affected today: one Ranch stay, no receipt, so $350 is assumed and about
   * $35 comes off Todd's share. The number is kept, because silently treating it as $0 would overpay
   * him on a real cost, but `estimatedCleaning` records it so the statement can say so out loud.
   */
  const assumedCleaning = cleaningExpenses > 0 ? 0 : stayCount * PROPERTIES[propertyId].cleaningFee;
  const baseCleaning = cleaningExpenses > 0 ? cleaningExpenses : assumedCleaning;
  const cleaning = open ? baseCleaning + extra : 0;
  const mortgage = open ? PROPERTIES[propertyId].mortgage : 0;
  const operating = expenses
    .filter(
      (e) =>
        e.propertyId === propertyId &&
        e.month === month &&
        e.category !== 'Mortgage' &&
        e.category !== 'Cleaning',
    )
    .reduce((sum, e) => sum + e.amount, 0);
  const profit = revenue - (mortgage + cleaning + operating);

  return finalizeRow({
    propertyId,
    name: PROPERTIES[propertyId].name,
    revenue,
    profit,
    stayCount,
    stayNights: stayNightsTotal,
    occupiedNights,
    availableNights,
    mortgage,
    cleaning,
    estimatedCleaning: open ? assumedCleaning : 0,
    operating,
    dist: ownerSplit(propertyId, revenue, cleaning, mortgage, operating),
    channels,
  });
}

function sumDist(rows: PropertyReportRow[]): OwnerDistribution | null {
  const parts = rows.map((r) => r.dist).filter((d): d is OwnerDistribution => d != null);
  if (parts.length === 0) return null;
  return parts.reduce(
    (acc, d) => ({
      brandon: acc.brandon + d.brandon,
      todd: acc.todd + d.todd,
      mgtFee: acc.mgtFee + d.mgtFee,
    }),
    { brandon: 0, todd: 0, mgtFee: 0 },
  );
}

function ownerTake(row: PropertyReportRow, owner: ReportOwnerFilter): number {
  if (owner === 'all') return row.profit;
  if (row.dist) return owner === 'brandon' ? row.dist.brandon : row.dist.todd;
  return owner === 'brandon' ? row.profit : 0;
}

function applyOwnerView(row: PropertyReportRow, owner: ReportOwnerFilter): PropertyReportRow {
  if (owner === 'all') return row;
  return finalizeRow({
    propertyId: row.propertyId,
    name: row.name,
    revenue: row.revenue,
    profit: ownerTake(row, owner),
    stayCount: row.stayCount,
    stayNights: row.stayNights,
    occupiedNights: row.occupiedNights,
    availableNights: row.availableNights,
    mortgage: row.mortgage,
    cleaning: row.cleaning,
    estimatedCleaning: row.estimatedCleaning,
    operating: row.operating,
    dist: row.dist,
    channels: row.channels,
  });
}

function scopeTitle(
  ids: RentalPropertyId[],
  owner: ReportOwnerFilter,
): string {
  const homes =
    ids.length === REPORT_PROPERTY_IDS.length
      ? 'All properties'
      : ids.map((id) => PROPERTIES[id].name.replace(/^The /, '')).join(' · ');
  if (owner === 'all') return homes;
  return `${owner === 'brandon' ? 'Brandon & Stephanie' : 'Todd'} · ${homes}`;
}

function emptyRow(name: string, propertyId: PropertyReportRow['propertyId']): PropertyReportRow {
  return finalizeRow({
    propertyId,
    name,
    revenue: 0,
    profit: 0,
    stayCount: 0,
    stayNights: 0,
    occupiedNights: 0,
    availableNights: 0,
    mortgage: 0,
    cleaning: 0,
    operating: 0,
    dist: null,
    channels: emptyChannels(),
  });
}

function expenseSource(expense: Expense): ReportExpenseSource {
  if (expense.id.startsWith('exp-')) return 'entered';
  if (expense.id.startsWith('clean-') || expense.category === 'Cleaning') return 'cleaning';
  return 'other';
}

function toReportExpenseItem(expense: Expense): ReportExpenseItem | null {
  const propertyId = expense.propertyId as RentalPropertyId;
  if (!REPORT_PROPERTY_IDS.includes(propertyId)) return null;
  if (expense.category === 'Mortgage') return null;
  return {
    id: expense.id,
    month: expense.month,
    propertyId,
    propertyName: PROPERTIES[propertyId].name.replace(/^The /, ''),
    category: expense.category,
    amount: expense.amount,
    vendor: expense.vendor,
    note: expense.note,
    source: expenseSource(expense),
    paidBy: expense.paidBy,
  };
}

function extraCleaningItems(
  months: string[],
  propertyIds: RentalPropertyId[],
  extraCleaningFees: Record<string, number>,
): ReportExpenseItem[] {
  const items: ReportExpenseItem[] = [];
  for (const month of months) {
    for (const propertyId of propertyIds) {
      const amount = Number(extraCleaningFees[`${propertyId}-${month}`] || 0);
      if (amount <= 0) continue;
      items.push({
        id: `extra-clean-${propertyId}-${month}`,
        month,
        propertyId,
        propertyName: PROPERTIES[propertyId].name.replace(/^The /, ''),
        category: 'Cleaning',
        amount,
        vendor: 'Extra cleaning',
        note: 'Manual extra cleaning fee',
        source: 'cleaning',
      });
    }
  }
  return items;
}

export function groupExpensesByMonth(
  expenses: Expense[],
  months: string[],
  propertyIds: RentalPropertyId[],
  extraCleaningFees: Record<string, number> = {},
): ExpenseMonthGroup[] {
  const monthSet = new Set(months);
  const idSet = new Set(propertyIds);
  const items = [
    ...expenses.map(toReportExpenseItem).filter((item): item is ReportExpenseItem => item != null),
    ...extraCleaningItems(months, propertyIds, extraCleaningFees),
  ].filter((item) => monthSet.has(item.month) && idSet.has(item.propertyId));

  const byMonth = new Map<string, ReportExpenseItem[]>();
  for (const month of months) byMonth.set(month, []);
  for (const item of items) {
    byMonth.get(item.month)?.push(item);
  }

  const propertyOrder = new Map(propertyIds.map((id, i) => [id, i]));
  return months.map((month) => {
    const monthItems = [...(byMonth.get(month) ?? [])].sort((a, b) => {
      const pa = propertyOrder.get(a.propertyId) ?? 99;
      const pb = propertyOrder.get(b.propertyId) ?? 99;
      if (pa !== pb) return pa - pb;
      if (a.source !== b.source) {
        if (a.source === 'entered') return -1;
        if (b.source === 'entered') return 1;
      }
      return b.amount - a.amount;
    });
    return {
      month,
      total: monthItems.reduce((sum, item) => sum + item.amount, 0),
      enteredTotal: monthItems
        .filter((item) => item.source === 'entered' || item.source === 'other')
        .reduce((sum, item) => sum + item.amount, 0),
      items: monthItems,
    };
  });
}

function sumRows(rows: PropertyReportRow[], name: string, propertyId: PropertyReportRow['propertyId']): PropertyReportRow {
  const channels = emptyChannels();
  let revenue = 0;
  let profit = 0;
  let stayCount = 0;
  let stayNightsTotal = 0;
  let occupiedNights = 0;
  let availableNights = 0;
  let mortgage = 0;
  let cleaning = 0;
  let operating = 0;
  for (const row of rows) {
    revenue += row.revenue;
    profit += row.profit;
    stayCount += row.stayCount;
    stayNightsTotal += row.stayNights;
    occupiedNights += row.occupiedNights;
    availableNights += row.availableNights;
    mortgage += row.mortgage;
    cleaning += row.cleaning;
    operating += row.operating;
    addChannel(channels.Airbnb, row.channels.Airbnb);
    addChannel(channels.VRBO, row.channels.VRBO);
    addChannel(channels.Other, row.channels.Other);
  }
  return finalizeRow({
    propertyId,
    name,
    revenue,
    profit,
    stayCount,
    stayNights: stayNightsTotal,
    occupiedNights,
    availableNights,
    mortgage,
    cleaning,
    estimatedCleaning: rows.reduce((total, row) => total + (row.estimatedCleaning ?? 0), 0),
    operating,
    dist: sumDist(rows),
    channels,
  });
}

export function buildPortfolioReport(
  endMonth: string,
  period: ReportPeriod,
  reservations: Reservation[],
  expenses: Expense[],
  extraCleaningFees: Record<string, number> = {},
  propertyFilter: ReportPropertyFilter = 'all',
  ownerFilter: ReportOwnerFilter = 'all',
): PortfolioReportModel {
  const months = periodMonths(period, endMonth);
  const startMonth = months[0] ?? endMonth;
  const propertyIds = resolveReportProperties(propertyFilter, ownerFilter);
  const idSet = new Set(propertyIds);
  const title = scopeTitle(propertyIds, ownerFilter);

  if (propertyIds.length === 0) {
    return {
      period,
      propertyFilter,
      ownerFilter,
      propertyIds,
      startMonth,
      endMonth,
      months,
      properties: [],
      totals: emptyRow(title || 'No properties', 'portfolio'),
      monthly: [],
      expensesByCategory: [],
      expensesByMonth: [],
      forward: { stays: 0, nights: 0, revenue: 0 },
      topStays: [],
    };
  }

  const propertyAcc: Partial<Record<RentalPropertyId, PropertyReportRow[]>> = {};
  for (const id of propertyIds) propertyAcc[id] = [];
  const monthly: MonthlyReportPoint[] = [];

  for (const month of months) {
    const monthRows = propertyIds.map((id) =>
      applyOwnerView(
        monthPropertyMetrics(id, month, reservations, expenses, extraCleaningFees),
        ownerFilter,
      ),
    );
    for (const row of monthRows) {
      if (row.propertyId !== 'portfolio') propertyAcc[row.propertyId]?.push(row);
    }
    const tot = sumRows(monthRows, title, 'portfolio');
    const revFor = (id: RentalPropertyId) =>
      monthRows.find((r) => r.propertyId === id)?.revenue ?? 0;
    monthly.push({
      month,
      revenue: tot.revenue,
      profit: tot.profit,
      stayCount: tot.stayCount,
      occupiedNights: tot.occupiedNights,
      availableNights: tot.availableNights,
      occupancy: tot.occupancy,
      airbnb: tot.channels.Airbnb.revenue,
      vrbo: tot.channels.VRBO.revenue,
      other: tot.channels.Other.revenue,
      ranch: revFor('ranch'),
      lindon: revFor('lindon'),
      river: revFor('river'),
      ranchProfit: monthRows.find((row) => row.propertyId === 'ranch')?.profit ?? 0,
      riverProfit: monthRows.find((row) => row.propertyId === 'river')?.profit ?? 0,
      mortgage: tot.mortgage,
      cleaning: tot.cleaning,
      operating: tot.operating,
      costs: tot.mortgage + tot.cleaning + tot.operating,
    });
  }

  const properties = propertyIds.map((id) =>
    sumRows(propertyAcc[id] ?? [], PROPERTIES[id].name, id),
  );
  const totals = sumRows(properties, title, 'portfolio');

  const monthSet = new Set(months);
  const expensesByCategory = new Map<string, number>();
  expensesByCategory.set('Mortgage', totals.mortgage);
  expensesByCategory.set('Cleaning', totals.cleaning);
  for (const e of expenses) {
    if (!monthSet.has(e.month)) continue;
    if (e.category === 'Mortgage' || e.category === 'Cleaning') continue;
    if (!idSet.has(e.propertyId as RentalPropertyId)) continue;
    expensesByCategory.set(e.category, (expensesByCategory.get(e.category) ?? 0) + e.amount);
  }

  const periodEnd = lastDayOfMonth(endMonth);
  const inScope = (propertyId: string) => idSet.has(propertyId as RentalPropertyId);
  const forwardStays = reservations.filter(
    (r) => isActiveStay(r) && r.checkIn > periodEnd && inScope(r.propertyId),
  );
  const checkInStays = reservations
    .filter(
      (r) =>
        isActiveStay(r) &&
        inScope(r.propertyId) &&
        months.some((m) => r.checkIn.startsWith(m)),
    )
    .sort((a, b) => b.payout - a.payout);

  return {
    period,
    propertyFilter,
    ownerFilter,
    propertyIds,
    startMonth,
    endMonth,
    months,
    properties,
    totals,
    monthly,
    expensesByCategory: [...expensesByCategory.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .filter((row) => row.amount !== 0)
      .sort((a, b) => b.amount - a.amount),
    expensesByMonth: groupExpensesByMonth(expenses, months, propertyIds, extraCleaningFees),
    forward: {
      stays: forwardStays.length,
      nights: forwardStays.reduce((sum, r) => sum + stayNights(r.checkIn, r.checkOut), 0),
      revenue: forwardStays.reduce((sum, r) => sum + recognizedHostRentDollars(r), 0),
    },
    topStays: checkInStays.slice(0, 8),
  };
}

export function reportPeriodLabel(period: ReportPeriod): string {
  if (period === 'month') return 'This month';
  if (period === 'quarter') return 'Quarter';
  if (period === 'ytd') return 'Year to date';
  return 'Trailing 12 months';
}

export function reportOwnerLabel(owner: ReportOwnerFilter): string {
  if (owner === 'brandon') return OWNER_LABELS.brandon;
  if (owner === 'todd') return OWNER_LABELS.todd;
  return 'All owners';
}
