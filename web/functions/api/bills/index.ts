import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { storageReadPaused } from '../../_lib/kv-json';
import { billsDueWithin, createBill, loadBills, parseBillInput } from '../../_lib/bills-store';
import { refuseReadOnly } from '../../_lib/roles';
import type { SettingsEnv } from '../../_lib/kv';

type Env = SettingsEnv & { DASHBOARD_PASSWORD?: string };

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  try {
    const url = new URL(request.url);
    const dueWithinDays = url.searchParams.get('dueWithinDays');
    const bills = await loadBills(env);
    const list = dueWithinDays ? billsDueWithin(bills, Number(dueWithinDays) || 30) : bills;
    return corsJson(request, { bills: list, count: list.length }, 200, { 'Cache-Control': 'no-store' });
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'Bills could not be read. Nothing was written over them.' }, 503);
    }
    throw err;
  }
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const refused = refuseReadOnly(request, env, corsJson);
  if (refused) return refused;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return corsJson(request, { error: 'Invalid JSON' }, 400);
  }
  const parsed = parseBillInput(body);
  if ('error' in parsed) return corsJson(request, parsed, 400);
  try {
    const bill = await createBill(env, parsed);
    return corsJson(request, { ok: true, bill }, 201, { 'Cache-Control': 'no-store' });
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'Bills could not be read. Nothing was written over them.' }, 503);
    }
    throw err;
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
