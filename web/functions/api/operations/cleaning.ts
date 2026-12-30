import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { storageReadPaused } from '../../_lib/kv-json';
import {
  completeCleaningTask,
  ensureCheckoutCleaningTasks,
  notifyCleanerForTask,
  setCleanerAssignment,
} from '../../_lib/cleaning-ops';
import { loadOpsTasks, updateOpsTask } from '../../_lib/operations-store';
import { refuseReadOnly } from '../../_lib/roles';
import type { AgentEnv } from '../../_lib/agent/types';

const PAUSED = 'Cleaning tasks could not be read. Nothing was written over them.';

export const onRequestGet: PagesFunction<AgentEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  try {
    const ensured = await ensureCheckoutCleaningTasks(env);
    return corsJson(request, { tasks: ensured.tasks.filter((task) => task.type === 'cleaning'), created: ensured.created }, 200, {
      'Cache-Control': 'no-store',
    });
  } catch (err) {
    if (storageReadPaused(err)) return corsJson(request, { error: PAUSED }, 503);
    throw err;
  }
};

export const onRequestPost: PagesFunction<AgentEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const refused = refuseReadOnly(request, env, corsJson);
  if (refused) return refused;
  let body: { id?: string; action?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return corsJson(request, { error: 'Invalid JSON' }, 400);
  }
  const id = String(body.id ?? '').trim();
  const action = String(body.action ?? '').trim();
  if (!id || !action) return corsJson(request, { error: 'id and action are required' }, 400);
  try {
    const tasks = await loadOpsTasks(env);
    const task = tasks.find((row) => row.id === id);
    if (!task) return corsJson(request, { error: 'Task not found' }, 404);

    if (action === 'notify') {
      const notice = await notifyCleanerForTask(env, task);
      return corsJson(request, { ok: true, ...notice, sent: 0, note: 'Drafted. Nothing was emailed until a send path is used.' });
    }
    if (action === 'accept' || action === 'decline') {
      const updated = await setCleanerAssignment(env, id, action === 'accept' ? 'accepted' : 'declined');
      return corsJson(request, { ok: true, task: updated });
    }
    if (action === 'complete') {
      const done = await completeCleaningTask(env, id);
      if ('error' in done) return corsJson(request, done, 404);
      return corsJson(request, { ok: true, ...done });
    }
    if (action === 'mark_paid') {
      const updated = await updateOpsTask(env, id, { paymentStatus: 'paid' });
      return corsJson(request, { ok: true, task: updated });
    }
    return corsJson(request, { error: 'action must be notify, accept, decline, complete, or mark_paid' }, 400);
  } catch (err) {
    if (storageReadPaused(err)) return corsJson(request, { error: PAUSED }, 503);
    throw err;
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
