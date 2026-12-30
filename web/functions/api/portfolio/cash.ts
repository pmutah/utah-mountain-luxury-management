import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { storageReadPaused } from '../../_lib/kv-json';
import { latestCashAccounts, parseCashSnapshot, recordCashSnapshot } from '../../_lib/cash-store';
import { refuseReadOnly, resolveCaller } from '../../_lib/roles';
import type { SettingsEnv } from '../../_lib/kv';

type Env = SettingsEnv & { DASHBOARD_PASSWORD?: string };

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  try {
    const accounts = await latestCashAccounts(env);
    return corsJson(
      request,
      {
        accounts,
        asOfNote: 'Each balance carries its own as-of stamp. A Plaid figure is last-reported by the bank, never real-time.',
        displayOnly: true,
        profitMath: false,
      },
      200,
      { 'Cache-Control': 'no-store' },
    );
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'Cash snapshots could not be read. Nothing was written over them.' }, 503);
    }
    throw err;
  }
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const caller = resolveCaller(request, env);
  const refused = refuseReadOnly(request, env, corsJson);
  if (refused) return refused;
  if (caller.kind === 'denied') return hostDenied(request, env);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return corsJson(request, { error: 'Invalid JSON' }, 400);
  }
  const rows = Array.isArray(body.accounts) ? body.accounts : [body];
  const saved = [];
  try {
    for (const row of rows) {
      if (!row || typeof row !== 'object') return corsJson(request, { error: 'Each account snapshot must be an object' }, 400);
      const parsed = parseCashSnapshot(row as Record<string, unknown>);
      if ('error' in parsed) return corsJson(request, parsed, 400);
      saved.push(await recordCashSnapshot(env, parsed));
    }
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'Cash snapshots could not be read. Nothing was written over them.' }, 503);
    }
    throw err;
  }
  return corsJson(request, { ok: true, accounts: saved, displayOnly: true, profitMath: false }, 200, {
    'Cache-Control': 'no-store',
  });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
