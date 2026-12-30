/**
 * Server-side bills and payables. Recurring mortgages and Utopia Fiber are seeded once.
 * Marking a bill paid logs the linked expense. Auto-debit mortgages stay tracked here so
 * a later payment queue never sends them twice.
 */
import { kvGet, kvPut, newId } from './kv-json';
import type { SettingsEnv } from './kv';
import { loadCustomExpenses, mergeAllExpenses, newExpenseId, saveCustomExpenses, type ExpenseRecord } from './expenses';
import { denverToday } from '../../src/lib/market/dates';
import { isStayPropertyId } from '../../src/lib/stay-properties';

export const BILLS_KEY = 'portfolio-bills';
export const BILLS_SEEDED_KEY = 'portfolio-bills-seeded';

export type BillRecurrence = 'none' | 'weekly' | 'monthly' | 'annual';
export type BillStatus = 'upcoming' | 'paid' | 'skipped';

export type BillRecord = {
  id: string;
  propertyId: string;
  payee: string;
  amount: number;
  dueDate: string;
  recurrence: BillRecurrence;
  autopay: boolean;
  status: BillStatus;
  expenseId?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
};

function nextFirst(today = denverToday()): string {
  const [year, month, day] = today.split('-').map(Number);
  if (day === 1) return today;
  const date = new Date(Date.UTC(year!, month!, 1));
  return date.toISOString().slice(0, 10);
}

export function seededBills(today = denverToday()): Array<Omit<BillRecord, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'expenseId'>> {
  const dueDate = nextFirst(today);
  return [
  {
    propertyId: 'ranch',
    payee: 'Ranch mortgage',
    amount: 3133.36,
    dueDate,
    recurrence: 'monthly',
    autopay: true,
    note: 'UWM pulls the Ranch payment from Chase BUS COMPLETE CHK …5205. Track as auto-paid; never send twice.',
  },
  {
    propertyId: 'lindon',
    payee: 'Lindon mortgage',
    amount: 1265.14,
    dueDate,
    recurrence: 'monthly',
    autopay: false,
  },
  {
    propertyId: 'river',
    payee: 'River mortgage',
    amount: 8787.67,
    dueDate,
    recurrence: 'monthly',
    autopay: false,
    note: 'Interest-only. Due the 1st.',
  },
  {
    propertyId: 'ranch',
    payee: 'Utopia Fiber',
    amount: 30,
    dueDate,
    recurrence: 'monthly',
    autopay: true,
  },
  {
    propertyId: 'lindon',
    payee: 'Utopia Fiber',
    amount: 30,
    dueDate,
    recurrence: 'monthly',
    autopay: true,
  },
  ];
}

/** @deprecated Use seededBills(); kept so tests can name the seed rows. */
export const SEEDED_BILLS = seededBills('2026-12-30');

function nowIso(): string {
  return new Date().toISOString();
}

function addMonths(day: string, count: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(Date.UTC(y!, m! - 1 + count, d!));
  return date.toISOString().slice(0, 10);
}

function addDaysIso(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

function nextDue(bill: BillRecord): string | null {
  if (bill.recurrence === 'none') return null;
  if (bill.recurrence === 'weekly') return addDaysIso(bill.dueDate, 7);
  if (bill.recurrence === 'monthly') return addMonths(bill.dueDate, 1);
  if (bill.recurrence === 'annual') return addMonths(bill.dueDate, 12);
  return null;
}

export async function loadBills(env: SettingsEnv): Promise<BillRecord[]> {
  await seedBillsIfNeeded(env);
  return kvGet<BillRecord[]>(env, BILLS_KEY, []);
}

export async function saveBills(env: SettingsEnv, bills: BillRecord[]): Promise<BillRecord[]> {
  return kvPut(env, BILLS_KEY, bills);
}

export async function seedBillsIfNeeded(env: SettingsEnv): Promise<void> {
  const seeded = await kvGet<boolean>(env, BILLS_SEEDED_KEY, false);
  if (seeded) return;
  const existing = await kvGet<BillRecord[]>(env, BILLS_KEY, []);
  if (existing.length > 0) {
    await kvPut(env, BILLS_SEEDED_KEY, true);
    return;
  }
  const stamp = nowIso();
  const rows: BillRecord[] = seededBills().map((row) => ({
    ...row,
    id: newId('bill'),
    status: 'upcoming',
    createdAt: stamp,
    updatedAt: stamp,
  }));
  await kvPut(env, BILLS_KEY, rows);
  await kvPut(env, BILLS_SEEDED_KEY, true);
}

export function parseBillInput(body: Record<string, unknown>, partial = false): Partial<BillRecord> | { error: string } {
  const out: Partial<BillRecord> = {};
  if (body.propertyId !== undefined) {
    const propertyId = String(body.propertyId);
    if (!isStayPropertyId(propertyId) && propertyId !== 'household') {
      return { error: 'propertyId must be a house, a River unit, or household' };
    }
    out.propertyId = propertyId;
  } else if (!partial) return { error: 'propertyId is required' };

  if (body.payee !== undefined) {
    const payee = String(body.payee).trim();
    if (!payee) return { error: 'payee is required' };
    out.payee = payee;
  } else if (!partial) return { error: 'payee is required' };

  if (body.amount !== undefined) {
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) return { error: 'amount must be a dollar figure above zero' };
    out.amount = Math.round((amount + Number.EPSILON) * 100) / 100;
  } else if (!partial) return { error: 'amount is required' };

  if (body.dueDate !== undefined) {
    const dueDate = String(body.dueDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { error: 'dueDate must be YYYY-MM-DD' };
    out.dueDate = dueDate;
  } else if (!partial) return { error: 'dueDate is required' };

  if (body.recurrence !== undefined) {
    const recurrence = String(body.recurrence);
    if (!['none', 'weekly', 'monthly', 'annual'].includes(recurrence)) {
      return { error: 'recurrence must be none, weekly, monthly, or annual' };
    }
    out.recurrence = recurrence as BillRecurrence;
  } else if (!partial) out.recurrence = 'none';

  if (body.autopay !== undefined) out.autopay = Boolean(body.autopay);
  else if (!partial) out.autopay = false;

  if (body.status !== undefined) {
    const status = String(body.status);
    if (!['upcoming', 'paid', 'skipped'].includes(status)) return { error: 'status must be upcoming, paid, or skipped' };
    out.status = status as BillStatus;
  }

  if (body.note !== undefined) out.note = String(body.note);
  if (body.expenseId !== undefined) out.expenseId = String(body.expenseId);
  return out;
}

export async function createBill(env: SettingsEnv, input: Partial<BillRecord>): Promise<BillRecord> {
  const bills = await loadBills(env);
  const stamp = nowIso();
  const bill: BillRecord = {
    id: newId('bill'),
    propertyId: String(input.propertyId),
    payee: String(input.payee),
    amount: Number(input.amount),
    dueDate: String(input.dueDate),
    recurrence: (input.recurrence ?? 'none') as BillRecurrence,
    autopay: Boolean(input.autopay),
    status: (input.status ?? 'upcoming') as BillStatus,
    ...(input.note ? { note: input.note } : {}),
    createdAt: stamp,
    updatedAt: stamp,
  };
  bills.push(bill);
  await saveBills(env, bills);
  return bill;
}

export async function updateBill(env: SettingsEnv, id: string, patch: Partial<BillRecord>): Promise<BillRecord | null> {
  const bills = await loadBills(env);
  const idx = bills.findIndex((row) => row.id === id);
  if (idx < 0) return null;
  bills[idx] = { ...bills[idx]!, ...patch, id, updatedAt: nowIso() };
  await saveBills(env, bills);
  return bills[idx]!;
}

export async function deleteBill(env: SettingsEnv, id: string): Promise<boolean> {
  const bills = await loadBills(env);
  const next = bills.filter((row) => row.id !== id);
  if (next.length === bills.length) return false;
  await saveBills(env, next);
  return true;
}

export function billsDueWithin(bills: readonly BillRecord[], dueWithinDays: number, today = denverToday()): BillRecord[] {
  const until = addDaysIso(today, dueWithinDays);
  return bills
    .filter((bill) => bill.status === 'upcoming' && bill.dueDate <= until)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.payee.localeCompare(b.payee));
}

export async function markBillPaid(
  env: SettingsEnv,
  id: string,
  paidDate = denverToday(),
): Promise<{ bill: BillRecord; expense: ExpenseRecord; nextBill?: BillRecord } | { error: string }> {
  const bills = await loadBills(env);
  const idx = bills.findIndex((row) => row.id === id);
  if (idx < 0) return { error: 'Bill not found' };
  const bill = bills[idx]!;
  if (bill.status === 'paid' && bill.expenseId) {
    const expenses = await mergeAllExpenses(env);
    const expense = expenses.find((row) => row.id === bill.expenseId);
    if (expense) return { bill, expense };
  }

  const month = paidDate.slice(0, 7);
  const expense: ExpenseRecord = {
    id: newExpenseId(),
    month,
    propertyId: bill.propertyId as ExpenseRecord['propertyId'],
    category: /mortgage/i.test(bill.payee) ? 'Mortgage' : /fiber|internet|utopia/i.test(bill.payee) ? 'Internet' : 'Utilities',
    amount: bill.amount,
    vendor: bill.payee,
    note: `Paid bill ${bill.id}${bill.note ? `. ${bill.note}` : ''}`,
    paidDate,
    createdAt: nowIso(),
  };
  const custom = await loadCustomExpenses(env);
  custom.push(expense);
  await saveCustomExpenses(env, custom);

  bills[idx] = { ...bill, status: 'paid', expenseId: expense.id, updatedAt: nowIso() };

  let nextBill: BillRecord | undefined;
  const following = nextDue(bill);
  if (following) {
    nextBill = {
      ...bill,
      id: newId('bill'),
      dueDate: following,
      status: 'upcoming',
      expenseId: undefined,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    bills.push(nextBill);
  }
  await saveBills(env, bills);
  return { bill: bills[idx]!, expense, ...(nextBill ? { nextBill } : {}) };
}
