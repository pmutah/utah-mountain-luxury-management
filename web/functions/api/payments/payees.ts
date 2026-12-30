import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { storageReadPaused } from '../../_lib/kv-json';
import { loadPayees, upsertPayee } from '../../_lib/payments-store';
import { refuseReadOnly } from '../../_lib/roles';
import type { SettingsEnv } from '../../_lib/kv';

type Env = SettingsEnv & { DASHBOARD_PASSWORD?: string };

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  try {
    const payees = await loadPayees(env);
    return corsJson(request, { payees, bankDetailsHeldByRail: true, rail: 'melio' }, 200, { 'Cache-Control': 'no-store' });
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'Payees could not be read. Nothing was written over them.' }, 503);
    }
    throw err;
  }
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const refused = refuseReadOnly(request, env, corsJson);
  if (refused) return refused;
  let body: { id?: string; name?: string; purpose?: string; defaultAmount?: number; schedule?: string; account?: unknown; routing?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return corsJson(request, { error: 'Invalid JSON' }, 400);
  }
  if (body.account !== undefined || body.routing !== undefined) {
    return corsJson(request, { error: 'Bank details stay with Melio. UML does not store them.' }, 400);
  }
  if (!body.name?.trim() || !body.purpose?.trim()) {
    return corsJson(request, { error: 'name and purpose are required' }, 400);
  }
  try {
    const payee = await upsertPayee(env, {
      id: body.id,
      name: body.name.trim(),
      purpose: body.purpose.trim(),
      defaultAmount: body.defaultAmount,
      schedule: body.schedule,
    });
    return corsJson(request, { ok: true, payee }, 200, { 'Cache-Control': 'no-store' });
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'Payees could not be read. Nothing was written over them.' }, 503);
    }
    return corsJson(request, { error: err instanceof Error ? err.message : 'Payee could not be saved' }, 400);
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
