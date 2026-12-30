/**
 * UML payment queue. Melio is the rail; bank details stay on the rail and are never stored here.
 * Mortgages that already auto-debit are tracked as auto-paid and never sent twice.
 */
import { kvGet, kvPut, newId } from './kv-json';
import type { SettingsEnv } from './kv';
import { loadBills, markBillPaid, type BillRecord } from './bills-store';
import { loadOpsTasks } from './operations-store';
import { mergeAllExpenses } from './expenses';
import { getAllReservations } from './reservations-store';
import { loadExtraCleaningFees } from './kv';
import { houseMonthMath, houseOwnerShare } from '../../src/lib/month-math';
import { denverToday } from '../../src/lib/market/dates';
import type { OpsTask } from './agent/types';
import { STANDING_CLEANER } from '../../src/lib/stay-properties';

export const PAYEES_KEY = 'payment-payees';
export const PAYMENTS_KEY = 'payment-queue';

export type PayeeRecord = {
  id: string;
  name: string;
  purpose: string;
  defaultAmount?: number;
  schedule?: string;
  rail: 'melio';
  /** Always false: UML never stores account or routing numbers. */
  bankDetailsHeldByRail: true;
  createdAt: string;
};

export type PaymentStatus =
  | 'queued'
  | 'needs_approval'
  | 'approved'
  | 'sent'
  | 'paid'
  | 'auto_paid'
  | 'skipped';

export type PaymentRecord = {
  id: string;
  payeeId: string;
  payeeName: string;
  purpose: string;
  propertyId?: string;
  amount: number;
  dueDate: string;
  status: PaymentStatus;
  source: 'bill' | 'cleaning' | 'partner_distribution';
  sourceId: string;
  autopay: boolean;
  approvedAt?: string;
  sentAt?: string;
  paidAt?: string;
  expenseId?: string;
  note?: string;
  createdAt: string;
};

const SEED_PAYEES: Array<Omit<PayeeRecord, 'id' | 'createdAt' | 'rail' | 'bankDetailsHeldByRail'>> = [
  { name: 'Ranch mortgage', purpose: 'Ranch House mortgage', defaultAmount: 3133.36, schedule: 'monthly on the 1st' },
  { name: 'Lindon mortgage', purpose: 'Lindon House mortgage', defaultAmount: 1265.14, schedule: 'monthly on the 1st' },
  { name: 'River mortgage', purpose: 'River House mortgage', defaultAmount: 8787.67, schedule: 'monthly on the 1st' },
  { name: 'Utopia Fiber', purpose: 'Ranch and Lindon internet', defaultAmount: 30, schedule: 'monthly autopay' },
  { name: STANDING_CLEANER.company, purpose: 'Cleaning', schedule: 'on completion' },
  { name: 'Todd Wilhite', purpose: 'Partner distribution', schedule: 'monthly' },
];

export async function loadPayees(env: SettingsEnv): Promise<PayeeRecord[]> {
  const stored = await kvGet<PayeeRecord[]>(env, PAYEES_KEY, []);
  if (stored.length > 0) return stored;
  const stamp = new Date().toISOString();
  const seeded: PayeeRecord[] = SEED_PAYEES.map((row) => ({
    ...row,
    id: newId('payee'),
    rail: 'melio',
    bankDetailsHeldByRail: true,
    createdAt: stamp,
  }));
  await kvPut(env, PAYEES_KEY, seeded);
  return seeded;
}

export async function upsertPayee(
  env: SettingsEnv,
  input: { id?: string; name: string; purpose: string; defaultAmount?: number; schedule?: string },
): Promise<PayeeRecord> {
  if (/account|routing|iban|swift/i.test(JSON.stringify(input))) {
    throw new Error('Bank details stay with Melio. UML does not store them.');
  }
  const payees = await loadPayees(env);
  if (input.id) {
    const idx = payees.findIndex((row) => row.id === input.id);
    if (idx < 0) throw new Error('Payee not found');
    payees[idx] = { ...payees[idx]!, name: input.name, purpose: input.purpose, defaultAmount: input.defaultAmount, schedule: input.schedule };
    await kvPut(env, PAYEES_KEY, payees);
    return payees[idx]!;
  }
  const payee: PayeeRecord = {
    id: newId('payee'),
    name: input.name,
    purpose: input.purpose,
    defaultAmount: input.defaultAmount,
    schedule: input.schedule,
    rail: 'melio',
    bankDetailsHeldByRail: true,
    createdAt: new Date().toISOString(),
  };
  payees.push(payee);
  await kvPut(env, PAYEES_KEY, payees);
  return payee;
}

export async function loadPayments(env: SettingsEnv): Promise<PaymentRecord[]> {
  return kvGet<PaymentRecord[]>(env, PAYMENTS_KEY, []);
}

async function savePayments(env: SettingsEnv, rows: PaymentRecord[]): Promise<void> {
  await kvPut(env, PAYMENTS_KEY, rows);
}

function payeeFor(payees: PayeeRecord[], name: string, purpose: string): PayeeRecord {
  return (
    payees.find((row) => row.name.toLowerCase() === name.toLowerCase()) ?? {
      id: `payee-${name.toLowerCase().replace(/\s+/g, '-')}`,
      name,
      purpose,
      rail: 'melio',
      bankDetailsHeldByRail: true,
      createdAt: new Date().toISOString(),
    }
  );
}

function billPayment(bill: BillRecord, payees: PayeeRecord[]): PaymentRecord {
  const payee = payeeFor(payees, bill.payee, bill.payee);
  const auto = bill.autopay;
  return {
    id: `pay-bill-${bill.id}`,
    payeeId: payee.id,
    payeeName: bill.payee,
    purpose: bill.payee,
    propertyId: bill.propertyId,
    amount: bill.amount,
    dueDate: bill.dueDate,
    status: bill.status === 'paid' ? (auto ? 'auto_paid' : 'paid') : auto ? 'auto_paid' : 'needs_approval',
    source: 'bill',
    sourceId: bill.id,
    autopay: auto,
    note: auto ? 'Already auto-debits. Tracked here; never sent twice.' : undefined,
    createdAt: bill.createdAt,
  };
}

export async function enqueueCleaningPayment(env: SettingsEnv, task: OpsTask): Promise<PaymentRecord | null> {
  if (task.status !== 'done' || task.paymentStatus === 'paid' || task.paymentStatus === 'waived') return null;
  const payments = await loadPayments(env);
  const existing = payments.find((row) => row.source === 'cleaning' && row.sourceId === task.id);
  if (existing) return existing;
  const payees = await loadPayees(env);
  const payee = payeeFor(payees, STANDING_CLEANER.company, 'Cleaning');
  const row: PaymentRecord = {
    id: `pay-clean-${task.id}`,
    payeeId: payee.id,
    payeeName: STANDING_CLEANER.company,
    purpose: `Cleaning ${task.propertyId} ${task.dueDate}`,
    propertyId: task.propertyId,
    amount: task.fee ?? 0,
    dueDate: task.dueDate,
    status: 'needs_approval',
    source: 'cleaning',
    sourceId: task.id,
    autopay: false,
    expenseId: task.expenseId,
    createdAt: new Date().toISOString(),
  };
  payments.push(row);
  await savePayments(env, payments);
  return row;
}

export async function refreshPaymentQueue(env: SettingsEnv, month = denverToday().slice(0, 7)): Promise<PaymentRecord[]> {
  const [bills, tasks, payees, existing, expenses, reservations, fees] = await Promise.all([
    loadBills(env),
    loadOpsTasks(env),
    loadPayees(env),
    loadPayments(env),
    mergeAllExpenses(env),
    getAllReservations(env),
    loadExtraCleaningFees(env),
  ]);
  const kept = existing.filter((row) => row.status === 'approved' || row.status === 'sent' || row.status === 'paid');
  const byKey = new Map(kept.map((row) => [`${row.source}:${row.sourceId}`, row]));

  for (const bill of bills) {
    const key = `bill:${bill.id}`;
    if (byKey.has(key)) continue;
    if (bill.status === 'skipped') continue;
    byKey.set(key, billPayment(bill, payees));
  }

  for (const task of tasks) {
    if (task.type !== 'cleaning' || task.status !== 'done') continue;
    if (task.paymentStatus === 'paid' || task.paymentStatus === 'waived') continue;
    const key = `cleaning:${task.id}`;
    if (byKey.has(key)) continue;
    const payee = payeeFor(payees, STANDING_CLEANER.company, 'Cleaning');
    byKey.set(key, {
      id: `pay-clean-${task.id}`,
      payeeId: payee.id,
      payeeName: STANDING_CLEANER.company,
      purpose: `Cleaning ${task.propertyId} ${task.dueDate}`,
      propertyId: task.propertyId,
      amount: task.fee ?? 0,
      dueDate: task.dueDate,
      status: 'needs_approval',
      source: 'cleaning',
      sourceId: task.id,
      autopay: false,
      expenseId: task.expenseId,
      createdAt: new Date().toISOString(),
    });
  }

  for (const house of ['ranch', 'river'] as const) {
    const math = houseMonthMath(house, month, expenses, reservations, fees);
    const share = houseOwnerShare(house, math);
    if (share.todd == null || share.todd <= 0) continue;
    const sourceId = `${house}-${month}`;
    const key = `partner_distribution:${sourceId}`;
    if (byKey.has(key)) continue;
    const payee = payeeFor(payees, 'Todd Wilhite', 'Partner distribution');
    byKey.set(key, {
      id: `pay-todd-${sourceId}`,
      payeeId: payee.id,
      payeeName: 'Todd Wilhite',
      purpose: `${house} partner distribution ${month}`,
      propertyId: house,
      amount: share.todd,
      dueDate: `${month}-28`,
      status: 'needs_approval',
      source: 'partner_distribution',
      sourceId,
      autopay: false,
      note: "Todd's share from the existing partner-split math. Brandon's take stays.",
      createdAt: new Date().toISOString(),
    });
  }

  const next = [...byKey.values()].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.payeeName.localeCompare(b.payeeName));
  await savePayments(env, next);
  return next;
}

export async function approvePayments(env: SettingsEnv, ids: string[]): Promise<PaymentRecord[]> {
  const payments = await loadPayments(env);
  const stamp = new Date().toISOString();
  for (const row of payments) {
    if (!ids.includes(row.id)) continue;
    if (row.autopay || row.status === 'auto_paid') continue;
    if (row.status === 'needs_approval' || row.status === 'queued') {
      row.status = 'approved';
      row.approvedAt = stamp;
    }
  }
  await savePayments(env, payments);
  return payments.filter((row) => ids.includes(row.id));
}

export async function markPaymentDebitObserved(
  env: SettingsEnv,
  id: string,
  paidAt = denverToday(),
): Promise<PaymentRecord | { error: string }> {
  const payments = await loadPayments(env);
  const idx = payments.findIndex((row) => row.id === id);
  if (idx < 0) return { error: 'Payment not found' };
  const row = payments[idx]!;
  if (row.autopay && row.source === 'bill') {
    const paid = await markBillPaid(env, row.sourceId, paidAt);
    if ('error' in paid) return paid;
    payments[idx] = { ...row, status: 'auto_paid', paidAt, expenseId: paid.expense.id };
    await savePayments(env, payments);
    return payments[idx]!;
  }
  if (row.source === 'bill') {
    const paid = await markBillPaid(env, row.sourceId, paidAt);
    if ('error' in paid) return paid;
    payments[idx] = { ...row, status: 'paid', paidAt, sentAt: row.sentAt ?? paidAt, expenseId: paid.expense.id };
  } else {
    payments[idx] = { ...row, status: 'paid', paidAt, sentAt: row.sentAt ?? paidAt };
  }
  await savePayments(env, payments);
  return payments[idx]!;
}

export async function markPaymentSent(env: SettingsEnv, id: string): Promise<PaymentRecord | { error: string }> {
  const payments = await loadPayments(env);
  const idx = payments.findIndex((row) => row.id === id);
  if (idx < 0) return { error: 'Payment not found' };
  const row = payments[idx]!;
  if (row.autopay || row.status === 'auto_paid') {
    return { error: 'This payment already auto-debits. It is tracked, not sent again.' };
  }
  if (row.status !== 'approved') return { error: 'Approve the payment before the rail sends it.' };
  payments[idx] = { ...row, status: 'sent', sentAt: new Date().toISOString() };
  await savePayments(env, payments);
  return payments[idx]!;
}
