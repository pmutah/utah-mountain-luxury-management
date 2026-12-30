/**
 * Live portfolio snapshot: upcoming stays, bills, cash, outgoing queue, and Brandon's take.
 * Computed on read. Balances always carry their as-of stamp.
 */
import { denverToday, addDays } from '../../src/lib/market/dates';
import { houseMonthMath, houseOwnerShare } from '../../src/lib/month-math';
import { stayBelongsToHouse, stayPropertyName } from '../../src/lib/stay-properties';
import { riverPropertyRows } from '../../src/lib/river-combos';
import { recognizedHostRentDollars } from '../../src/lib/hospitable-financials';
import type { ReservationRecord } from './agent/types';
import type { SettingsEnv } from './kv';
import { loadExtraCleaningFees } from './kv';
import { mergeAllExpenses } from './expenses';
import { getAllReservations } from './reservations-store';
import { billsDueWithin, loadBills } from './bills-store';
import { latestCashAccounts } from './cash-store';
import { loadOpsTasks } from './operations-store';
import { loadTaskMirrorState } from './hospitable-task-sync';
import { refreshPaymentQueue } from './payments-store';

export type SnapshotStay = {
  id: string;
  guestName: string;
  propertyId: string;
  propertyName: string;
  checkIn: string;
  checkOut: string;
  source: string;
  confirmationCode?: string;
  expectedPayout: number;
  payoutState: 'pending' | 'verified';
  payout: number;
};

function expectedOf(stay: ReservationRecord): number {
  if (stay.channelPayout) return stay.channelPayout.amountCents / 100;
  if (typeof stay.expectedPayout === 'number') return stay.expectedPayout;
  if (typeof stay.hospitableHostRevenueCents === 'number') return stay.hospitableHostRevenueCents / 100;
  return stay.payout || 0;
}

function monthBounds(month: string): { start: string; end: string } {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, '0')}` };
}

function addMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const date = new Date(Date.UTC(y!, m! - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export async function buildPortfolioSnapshot(
  env: SettingsEnv,
  month = denverToday().slice(0, 7),
): Promise<Record<string, unknown>> {
  const today = denverToday();
  const horizon = addDays(today, 90);
  const [reservations, expenses, fees, bills, cash, tasks, mirror] = await Promise.all([
    getAllReservations(env),
    mergeAllExpenses(env),
    loadExtraCleaningFees(env),
    loadBills(env),
    latestCashAccounts(env),
    loadOpsTasks(env),
    loadTaskMirrorState(env),
  ]);

  const upcoming: SnapshotStay[] = reservations
    .filter((stay) => stay.status !== 'cancelled' && stay.status !== 'blocked' && stay.checkOut >= today && stay.checkIn <= horizon)
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn))
    .map((stay) => ({
      id: stay.id,
      guestName: stay.guestName,
      propertyId: stay.propertyId,
      propertyName: stayPropertyName(stay.propertyId),
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      source: stay.source,
      confirmationCode: stay.confirmationCode,
      expectedPayout: expectedOf(stay),
      payoutState: stay.channelPayout ? 'verified' : 'pending',
      payout: stay.payout,
    }));

  const dueBills = billsDueWithin(bills, 30, today);
  const overdue = bills.filter((bill) => bill.status === 'upcoming' && bill.dueDate < today);
  const unpaidCleaning = tasks.filter(
    (task) => task.type === 'cleaning' && task.status !== 'cancelled' && task.paymentStatus !== 'paid' && task.paymentStatus !== 'waived',
  );

  const cleaningQueueComplete = Boolean(mirror.ok && mirror.syncedAt);
  const outgoing = [
    ...[...overdue, ...dueBills.filter((bill) => bill.dueDate >= today)].map((bill) => ({
      kind: 'bill' as const,
      id: bill.id,
      payee: bill.payee,
      propertyId: bill.propertyId,
      amount: bill.amount,
      dueDate: bill.dueDate,
      autopay: bill.autopay,
      status: bill.dueDate < today ? 'overdue' : bill.autopay ? 'auto_paid' : 'upcoming',
    })),
    ...unpaidCleaning.map((task) => ({
      kind: 'cleaning' as const,
      id: task.id,
      payee: task.assignee ?? 'Cleaner',
      propertyId: task.propertyId,
      amount: task.fee ?? 0,
      dueDate: task.dueDate,
      autopay: false,
      status: task.status === 'done' ? 'payable' : 'scheduled',
    })),
  ].sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const houses = ['ranch', 'lindon', 'river'] as const;
  const currentMonth = today.slice(0, 7);
  const rent = monthRentView(month, currentMonth, today, expenses, reservations, fees, bills);

  const brandonTake: Record<string, number> = {};
  let brandonTotal = 0;
  for (const house of houses) {
    const math = houseMonthMath(house, currentMonth, expenses, reservations, fees);
    const share = houseOwnerShare(house, math);
    brandonTake[house] = share.brandon;
    brandonTotal += share.brandon;
  }

  const payments = await refreshPaymentQueue(env, month);

  return {
    asOf: new Date().toISOString(),
    today,
    month,
    upcomingReservations: upcoming,
    riverProperties: riverPropertyRows(upcoming),
    billsDue: dueBills,
    billsOverdue: overdue,
    cash: cash.map((account) => ({
      ...account,
      lagNote: 'Plaid balances are last-reported by the bank and can lag intraday activity. This is not a real-time figure.',
    })),
    outgoingQueue: outgoing,
    cleaningQueueComplete,
    cleaningQueueNote: cleaningQueueComplete
      ? 'Cleaning tasks are mirrored from Hospitable and UML checkout tasks.'
      : 'The cleaning queue is incomplete until Hospitable cleaning tasks are mirrored into UML.',
    brandonTakeMonthToDate: {
      month: currentMonth,
      byProperty: brandonTake,
      total: Math.round(brandonTotal * 100) / 100,
      label: "Brandon's take (owner-share sum)",
    },
    rent,
    payments,
    source: {
      reservations: 'UML reservations, including Hospitable unit sync',
      bills: 'UML bills store',
      cash: 'Torque Plaid snapshots written to UML; display only',
      cleaning: cleaningQueueComplete ? 'Hospitable task mirror + UML checkout tasks' : 'UML tasks only; Hospitable mirror incomplete',
    },
  };
}

function monthRentView(
  month: string,
  currentMonth: string,
  today: string,
  expenses: Array<{ propertyId: string; month: string; category: string; amount: number }>,
  reservations: ReservationRecord[],
  fees: Record<string, number>,
  bills: Array<{ propertyId: string; amount: number; dueDate: string; status: string }>,
) {
  const kind = month < currentMonth ? 'actuals' : month === currentMonth ? 'month_to_date' : 'projection';
  const houses = ['ranch', 'lindon', 'river'] as const;
  const byProperty: Record<string, unknown> = {};
  let brandonTotal = 0;
  let houseProfitTotal = 0;

  for (const house of houses) {
    if (kind === 'projection') {
      const stays = reservations.filter(
        (stay) =>
          stayBelongsToHouse(stay.propertyId, house) &&
          stay.status !== 'cancelled' &&
          stay.status !== 'blocked' &&
          stay.checkIn.startsWith(month),
      );
      const revenue = stays.reduce((sum, stay) => sum + expectedOf(stay), 0);
      const monthBills = bills
        .filter((bill) => bill.propertyId === house && bill.dueDate.startsWith(month) && bill.status !== 'skipped')
        .reduce((sum, bill) => sum + bill.amount, 0);
      const cleaning = stays.length * (house === 'lindon' ? 160 : house === 'ranch' ? 350 : 600);
      const projectedProfit = revenue - cleaning - monthBills;
      const math = {
        propertyId: house,
        month,
        revenue,
        cleaning,
        mortgage: monthBills,
        operating: 0,
        expenses: cleaning + monthBills,
        profit: projectedProfit,
        stayCount: stays.length,
      };
      const share = houseOwnerShare(house, math);
      brandonTotal += share.brandon;
      houseProfitTotal += projectedProfit;
      byProperty[house] = {
        kind: 'projection',
        label: 'Projection from stays already booked, minus known bills. Not actuals.',
        revenue,
        bills: monthBills,
        houseProfit: projectedProfit,
        brandonTake: share.brandon,
        stays: stays.length,
      };
      continue;
    }

    const math = houseMonthMath(house, month, expenses, reservations, fees);
    const share = houseOwnerShare(house, math);
    if (kind === 'month_to_date') {
      const bookedRemainder = reservations
        .filter(
          (stay) =>
            stayBelongsToHouse(stay.propertyId, house) &&
            stay.status !== 'cancelled' &&
            stay.status !== 'blocked' &&
            stay.checkIn.startsWith(month) &&
            stay.checkIn > today,
        )
        .reduce((sum, stay) => sum + expectedOf(stay), 0);
      brandonTotal += share.brandon;
      houseProfitTotal += math.profit;
      byProperty[house] = {
        kind: 'month_to_date',
        label: 'Month-to-date actuals plus booked remainder still to check in.',
        revenue: math.revenue,
        bookedRemainder,
        houseProfit: math.profit,
        brandonTake: share.brandon,
      };
      continue;
    }

    brandonTotal += share.brandon;
    houseProfitTotal += math.profit;
    byProperty[house] = {
      kind: 'actuals',
      label: 'Actuals from the books.',
      revenue: math.revenue,
      houseProfit: math.profit,
      brandonTake: share.brandon,
    };
  }

  return {
    month,
    kind,
    previousMonth: addMonth(month, -1),
    nextMonth: addMonth(month, 1),
    byProperty,
    brandonTakeTotal: Math.round(brandonTotal * 100) / 100,
    houseProfitTotal: Math.round(houseProfitTotal * 100) / 100,
    houseProfitLabel: 'House profit (all partners), shown separately from Brandon\'s take',
  };
}

export { monthBounds, recognizedHostRentDollars };
