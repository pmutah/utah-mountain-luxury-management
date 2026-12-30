/**
 * UML-owned cleaning: one task per checkout, 11:00–16:00 America/Denver, assigned to April.
 * Hospitable's automation stays on until cutover. UML still records the task, the cleaner
 * response, completion, the expense, and the outgoing payment.
 */
import {
  CLEANING_WINDOW,
  STANDING_CLEANER,
  cleanerPayForStay,
  stayPropertyName,
} from '../../src/lib/stay-properties';
import type { OpsTask, ReservationRecord } from './agent/types';
import type { SettingsEnv } from './kv';
import { kvPut } from './kv-json';
import { loadOpsTasks, createEmailDraft } from './operations-store';
import { getAllReservations } from './reservations-store';
import { loadCustomExpenses, newExpenseId, saveCustomExpenses, type ExpenseRecord } from './expenses';
import { enqueueCleaningPayment } from './payments-store';
import { addDays, denverToday } from '../../src/lib/market/dates';

function denverWindow(checkout: string): { windowStart: string; windowEnd: string } {
  return {
    windowStart: `${checkout}T11:00:00`,
    windowEnd: `${checkout}T16:00:00`,
  };
}

export async function ensureCheckoutCleaningTasks(env: SettingsEnv): Promise<{ created: number; tasks: OpsTask[] }> {
  const stays = await getAllReservations(env);
  const tasks = await loadOpsTasks(env);
  let created = 0;
  let dirty = false;
  const next = [...tasks];
  const horizon = addDays(denverToday(), -14);
  for (const stay of stays) {
    if (stay.status === 'cancelled' || stay.status === 'blocked') continue;
    if (stay.checkOut < horizon) continue;
    const already = next.find(
      (task) =>
        task.type === 'cleaning' &&
        task.status !== 'cancelled' &&
        (task.reservationId === stay.id || (stay.hospitableReservationId && task.hospitableReservationId === stay.hospitableReservationId)),
    );
    if (already) {
      if (already.dueDate !== stay.checkOut || already.propertyId !== stay.propertyId) {
        already.dueDate = stay.checkOut;
        already.propertyId = stay.propertyId;
        const window = denverWindow(stay.checkOut);
        already.windowStart = window.windowStart;
        already.windowEnd = window.windowEnd;
        dirty = true;
      }
      continue;
    }
    const window = denverWindow(stay.checkOut);
    const task: OpsTask = {
      id: `clean-${stay.id}`,
      propertyId: stay.propertyId,
      reservationId: stay.id,
      dueDate: stay.checkOut,
      status: 'pending',
      type: 'cleaning',
      assignee: STANDING_CLEANER.name,
      assignmentStatus: 'pending',
      paymentStatus: 'unpaid',
      fee: cleanerPayForStay(stay.propertyId),
      windowStart: window.windowStart,
      windowEnd: window.windowEnd,
      timezone: CLEANING_WINDOW.timezone,
      source: 'uml',
      createdAt: new Date().toISOString(),
      notes: `${stayPropertyName(stay.propertyId)} checkout ${stay.checkOut}, 11:00 AM–4:00 PM America/Denver. Assigned to ${STANDING_CLEANER.name}, ${STANDING_CLEANER.company}.`,
    };
    next.push(task);
    created += 1;
  }
  if (created > 0 || dirty) {
    await kvPut(env, 'operationsTasks', next);
  }
  return { created, tasks: next };
}

export async function notifyCleanerForTask(env: SettingsEnv, task: OpsTask): Promise<{ draftId: string; body: string }> {
  const body = [
    `Cleaning assignment for ${STANDING_CLEANER.name} (${STANDING_CLEANER.company}).`,
    `${stayPropertyName(task.propertyId)} checkout ${task.dueDate}.`,
    `Window: 11:00 AM–4:00 PM America/Denver.`,
    `Pay: $${(task.fee ?? cleanerPayForStay(task.propertyId)).toFixed(2)}.`,
    'Reply accept or decline.',
  ].join('\n');
  const draft = await createEmailDraft(env, {
    subject: `Cleaning — ${stayPropertyName(task.propertyId)} ${task.dueDate}`,
    body,
  });
  const tasks = await loadOpsTasks(env);
  const idx = tasks.findIndex((row) => row.id === task.id);
  if (idx >= 0) {
    tasks[idx] = { ...tasks[idx]!, notifiedAt: new Date().toISOString(), assignmentStatus: tasks[idx]!.assignmentStatus ?? 'pending' };
    await kvPut(env, 'operationsTasks', tasks);
  }
  return { draftId: draft.id, body };
}

export async function setCleanerAssignment(
  env: SettingsEnv,
  taskId: string,
  assignmentStatus: 'accepted' | 'declined',
): Promise<OpsTask | null> {
  const tasks = await loadOpsTasks(env);
  const idx = tasks.findIndex((row) => row.id === taskId);
  if (idx < 0) return null;
  tasks[idx] = { ...tasks[idx]!, assignmentStatus, assignee: tasks[idx]!.assignee ?? STANDING_CLEANER.name };
  await kvPut(env, 'operationsTasks', tasks);
  return tasks[idx]!;
}

export async function completeCleaningTask(
  env: SettingsEnv,
  taskId: string,
): Promise<{ task: OpsTask; expense: ExpenseRecord } | { error: string }> {
  const tasks = await loadOpsTasks(env);
  const idx = tasks.findIndex((row) => row.id === taskId);
  if (idx < 0) return { error: 'Task not found' };
  const task = tasks[idx]!;
  const amount = task.fee ?? cleanerPayForStay(task.propertyId);
  const month = task.dueDate.slice(0, 7);
  let expenseId = task.expenseId;
  let expense: ExpenseRecord | undefined;
  if (!expenseId) {
    expense = {
      id: newExpenseId(),
      month,
      propertyId: task.propertyId as ExpenseRecord['propertyId'],
      category: 'Cleaning',
      amount,
      vendor: STANDING_CLEANER.company,
      note: `Cleaning ${task.id} completed ${task.dueDate}. UML records the cleaner pay; Hospitable's $5 fee is not charged here.`,
      createdAt: new Date().toISOString(),
    };
    const custom = await loadCustomExpenses(env);
    custom.push(expense);
    await saveCustomExpenses(env, custom);
    expenseId = expense.id;
  }
  tasks[idx] = {
    ...task,
    status: 'done',
    paymentStatus: task.paymentStatus === 'paid' ? 'paid' : 'unpaid',
    expenseId,
    completedAt: new Date().toISOString(),
  };
  await kvPut(env, 'operationsTasks', tasks);
  await enqueueCleaningPayment(env, tasks[idx]!);
  const savedExpense =
    expense ??
    (await loadCustomExpenses(env)).find((row) => row.id === expenseId) ?? {
      id: expenseId!,
      month,
      propertyId: task.propertyId as ExpenseRecord['propertyId'],
      category: 'Cleaning',
      amount,
    };
  return { task: tasks[idx]!, expense: savedExpense };
}

export function checkoutStayForTask(stays: ReservationRecord[], task: OpsTask): ReservationRecord | undefined {
  return stays.find((stay) => stay.id === task.reservationId);
}
