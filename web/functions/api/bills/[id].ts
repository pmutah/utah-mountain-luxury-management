import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { storageReadPaused } from '../../_lib/kv-json';
import { deleteBill, parseBillInput, updateBill } from '../../_lib/bills-store';
import { refuseReadOnly } from '../../_lib/roles';
import type { SettingsEnv } from '../../_lib/kv';

type Env = SettingsEnv & { DASHBOARD_PASSWORD?: string };

const PAUSED = 'Bills could not be read. Nothing was written over them.';

export const onRequestPatch: PagesFunction<Env> = async ({ request, env, params }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const refused = refuseReadOnly(request, env, corsJson);
  if (refused) return refused;
  const id = String(params.id ?? '');
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return corsJson(request, { error: 'Invalid JSON' }, 400);
  }
  const parsed = parseBillInput(body, true);
  if ('error' in parsed) return corsJson(request, parsed, 400);
  try {
    const bill = await updateBill(env, id, parsed);
    if (!bill) return corsJson(request, { error: 'Bill not found' }, 404);
    return corsJson(request, { ok: true, bill }, 200, { 'Cache-Control': 'no-store' });
  } catch (err) {
    if (storageReadPaused(err)) return corsJson(request, { error: PAUSED }, 503);
    throw err;
  }
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env, params }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const refused = refuseReadOnly(request, env, corsJson);
  if (refused) return refused;
  const id = String(params.id ?? '');
  try {
    const ok = await deleteBill(env, id);
    if (!ok) return corsJson(request, { error: 'Bill not found' }, 404);
    return corsJson(request, { ok: true, id }, 200, { 'Cache-Control': 'no-store' });
  } catch (err) {
    if (storageReadPaused(err)) return corsJson(request, { error: PAUSED }, 503);
    throw err;
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
