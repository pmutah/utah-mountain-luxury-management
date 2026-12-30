/**
 * Mirror Hospitable cleaning tasks into UML operations, keyed by Hospitable task id.
 * Until this lands, the snapshot outgoing queue is incomplete and must say so.
 */
import { hospitableContactPropertyIds, stayPropertyForHospitableProperty } from '../../src/lib/market/hospitable-properties';
import { hospitableToken } from '../../src/lib/market/rate-publish';
import { STANDING_CLEANER, cleanerPayForStay, isRiverComboPropertyId, isStayPropertyId } from '../../src/lib/stay-properties';
import type { OpsTask } from './agent/types';
import type { SettingsEnv } from './kv';
import { kvGet, kvPut } from './kv-json';
import { loadOpsTasks } from './operations-store';

const TASKS_URL = 'https://public.api.hospitable.com/v2/tasks';
export const TASK_MIRROR_KEY = 'hospitable-task-mirror';

export type TaskMirrorState = {
  syncedAt: string | null;
  ok: boolean;
  count: number;
  error?: string;
};

export type TaskSyncEnv = SettingsEnv & {
  HOSPITABLE_PAT?: string;
  HOSPITABLE_WRITE_TOKEN?: string;
};

function dayOffset(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function paymentStatusOf(raw: unknown): OpsTask['paymentStatus'] {
  if (!raw || typeof raw !== 'object') return 'unpaid';
  const status = text((raw as { status?: unknown }).status).toLowerCase();
  if (status === 'paid' || status === 'complete' || status === 'completed') return 'paid';
  return 'unpaid';
}

export async function loadTaskMirrorState(env: SettingsEnv): Promise<TaskMirrorState> {
  return kvGet<TaskMirrorState>(env, TASK_MIRROR_KEY, { syncedAt: null, ok: false, count: 0 });
}

export async function syncHospitableTasks(env: TaskSyncEnv): Promise<TaskMirrorState> {
  const token = hospitableToken(env);
  if (!token) {
    const state = {
      syncedAt: null,
      ok: false,
      count: 0,
      error: 'Hospitable is not connected, so cleaning tasks could not be mirrored.',
    };
    await kvPut(env, TASK_MIRROR_KEY, state);
    return state;
  }
  try {
    const propertyIds = hospitableContactPropertyIds();
    const remote: Array<Record<string, unknown>> = [];
    for (let page = 1; page <= 20; page += 1) {
      const params = new URLSearchParams();
      for (const id of propertyIds) params.append('properties[]', id);
      params.set('start_date', dayOffset(-14));
      params.set('end_date', dayOffset(90));
      params.set('per_page', '100');
      params.set('page', String(page));
      const response = await fetch(`${TASKS_URL}?${params}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`Hospitable tasks could not be read (${response.status}).`);
      const payload = (await response.json().catch(() => null)) as {
        data?: unknown;
        meta?: { last_page?: unknown };
      } | null;
      const rows = Array.isArray(payload?.data) ? payload.data : [];
      for (const row of rows) {
        if (row && typeof row === 'object') remote.push(row as Record<string, unknown>);
      }
      const last = payload?.meta?.last_page;
      if (typeof last === 'number' && page >= last) break;
      if (rows.length < 100) break;
    }

    const existing = await loadOpsTasks(env);
    const byHospitable = new Map(existing.filter((task) => task.hospitableTaskId).map((task) => [task.hospitableTaskId!, task]));
    const next = [...existing];

    for (const row of remote) {
      const hospitableTaskId = text(row.id);
      if (!hospitableTaskId) continue;
      const propertyUuid =
        text(row.property_id) ||
        (row.property && typeof row.property === 'object' ? text((row.property as { id?: unknown }).id) : '');
      const propertyId = stayPropertyForHospitableProperty(propertyUuid);
      if (!propertyId || !isStayPropertyId(propertyId)) continue;
      const start = text(row.start_date);
      const dueDate = start.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) continue;
      const assignment = text(row.assignment_status) || text((row.assignment as { status?: unknown } | undefined)?.status);
      const progress = text(row.progress_status);
      const combo = isRiverComboPropertyId(propertyId);
      const named =
        text((row.teammate as { name?: unknown } | undefined)?.name) ||
        text(row.teammate_name) ||
        STANDING_CLEANER.name;
      // Hospitable spells the standing cleaner "April Jeson".
      const teammate = combo && /^april jes?n?son$/i.test(named) ? STANDING_CLEANER.name : named;
      const payment = row.payment;
      const amountCents =
        payment && typeof payment === 'object' && typeof (payment as { amount?: unknown }).amount === 'number'
          ? (payment as { amount: number }).amount
          : undefined;
      const reservation =
        row.reservation && typeof row.reservation === 'object'
          ? text((row.reservation as { uuid?: unknown; id?: unknown }).uuid) ||
            text((row.reservation as { id?: unknown }).id)
          : text(row.reservation_uuid);
      const patch: OpsTask = {
        id: byHospitable.get(hospitableTaskId)?.id ?? `hosp-${hospitableTaskId}`,
        propertyId,
        dueDate,
        status: /cancel/i.test(progress) || /cancel/i.test(text(row.status)) ? 'cancelled' : /complete/i.test(progress) ? 'done' : 'pending',
        type: 'cleaning',
        assignee: teammate,
        paymentStatus: paymentStatusOf(payment),
        hospitableTaskId,
        assignmentStatus: /reject|declin/i.test(assignment) ? 'declined' : /accept/i.test(assignment) ? 'accepted' : 'pending',
        windowStart: start || `${dueDate}T11:00:00`,
        windowEnd: text(row.end_date) || `${dueDate}T16:00:00`,
        ...(amountCents != null ? { fee: amountCents / 100 } : combo ? { fee: cleanerPayForStay(propertyId) } : {}),
        ...(reservation ? { hospitableReservationId: reservation } : {}),
        source: 'hospitable',
        createdAt: byHospitable.get(hospitableTaskId)?.createdAt ?? new Date().toISOString(),
      };
      const idx = next.findIndex((task) => task.hospitableTaskId === hospitableTaskId || task.id === patch.id);
      if (idx >= 0) next[idx] = { ...next[idx]!, ...patch, id: next[idx]!.id };
      else next.push(patch);
    }

    await kvPut(env, 'operationsTasks', next);
    const state: TaskMirrorState = {
      syncedAt: new Date().toISOString(),
      ok: true,
      count: next.filter((task) => task.hospitableTaskId).length,
    };
    await kvPut(env, TASK_MIRROR_KEY, state);
    return state;
  } catch (err) {
    const state: TaskMirrorState = {
      syncedAt: null,
      ok: false,
      count: 0,
      error: err instanceof Error ? err.message : 'Hospitable tasks could not be mirrored.',
    };
    await kvPut(env, TASK_MIRROR_KEY, state);
    return state;
  }
}
