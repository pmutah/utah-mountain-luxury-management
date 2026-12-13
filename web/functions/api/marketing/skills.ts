/**
 * Host, Muse, Amanda, and cron entry for the 9-skill marketing suite.
 *
 * A cron bearer is checked here. The front door still has to let that bearer through;
 * this handler does not widen any other route.
 */

import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { StorageReadError, storageReadPaused } from '../../_lib/kv-json';
import type { SettingsEnv } from '../../_lib/kv';
import { executeMarketingAction, loadMarketingDashboard } from '../../_lib/marketing-skills';
import { cronAuthorized, refuseReadOnly } from '../../_lib/roles';

const NO_STORE = { 'Cache-Control': 'no-store' };

type Env = SettingsEnv & {
  DASHBOARD_PASSWORD?: string;
  MUSE_BOT_SECRET?: string;
  AMANDA_BOT_SECRET?: string;
  SESSION_SECRET?: string;
  ALLOWED_EMAILS?: string;
  VITE_ALLOWED_EMAILS?: string;
  ROLE_EMAILS?: string;
};

function allowed(request: Request, env: Env): boolean {
  return cronAuthorized(request, env) || hostOnly(request, env);
}

function failed(request: Request, err: unknown): Response {
  if (err instanceof StorageReadError || storageReadPaused(err)) {
    return corsJson(request, { ok: false, error: 'Saved marketing records could not be read. Nothing was written.' }, 503, NO_STORE);
  }
  return corsJson(request, { ok: false, error: 'The marketing suite could not finish. Nothing was charged.' }, 500, NO_STORE);
}

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!allowed(request, env)) return hostDenied(request, env);
  try {
    const dashboard = await loadMarketingDashboard(env);
    const view = new URL(request.url).searchParams.get('view');
    if (view === 'briefing') {
      return corsJson(request, {
        ok: true,
        briefing: dashboard.briefing,
        autonomousMode: dashboard.autonomousMode,
        approvalGateRequired: dashboard.approvalGateRequired,
        connectors: dashboard.connectors,
        hardGlobalSpendCapUsd: dashboard.hardGlobalSpendCapUsd,
      }, 200, NO_STORE);
    }
    return corsJson(request, { ok: true, dashboard }, 200, NO_STORE);
  } catch (err) {
    return failed(request, err);
  }
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!allowed(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return parsed.response;
  try {
    const result = await executeMarketingAction(env, parsed.body);
    if (!result.ok) {
      return corsJson(request, {
        ok: false,
        error: result.error,
        approvalGateRequired: result.approvalGateRequired,
        chargedUsd: result.chargedUsd,
      }, result.status, NO_STORE);
    }
    return corsJson(request, { ok: true, dashboard: result.dashboard }, 200, NO_STORE);
  } catch (err) {
    return failed(request, err);
  }
};
