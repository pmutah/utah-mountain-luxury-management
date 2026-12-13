import { hostDenied, hostOnly } from '../../_lib/auth';
import { executeConnectorAction } from '../../_lib/connectors';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import type { SettingsEnv } from '../../_lib/kv';
import { StorageReadError } from '../../_lib/kv-json';
import { refuseReadOnly } from '../../_lib/roles';

type Env = SettingsEnv;

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Run one connector action.
 *
 * `dryRun: true`, and a missing `dryRun`, stay in sandbox. A live call has to
 * say `dryRun: false` and the connector itself has to be in live mode.
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const read = await readJsonBody<{
    connectorId?: string;
    actionId?: string;
    params?: Record<string, unknown>;
    dryRun?: boolean;
  }>(request);
  if (!read.ok) return read.response;
  const connectorId = read.body.connectorId?.trim() ?? '';
  const actionId = read.body.actionId?.trim() ?? '';
  if (!connectorId || !actionId) {
    return corsJson(request, { error: 'connectorId and actionId are required.' }, 400, NO_STORE);
  }
  const params = read.body.params;
  if (params !== undefined && (params === null || typeof params !== 'object' || Array.isArray(params))) {
    return corsJson(request, { error: 'Params must be a JSON object.' }, 400, NO_STORE);
  }
  try {
    const result = await executeConnectorAction(env, {
      connectorId,
      actionId,
      params,
      forceSandbox: read.body.dryRun !== false,
    });
    const status = result.code === 'not-found' ? 404 : 200;
    return corsJson(request, result, status, NO_STORE);
  } catch (err) {
    if (err instanceof StorageReadError) {
      return corsJson(request, { error: 'Saved connectors could not be read. Nothing was written.' }, 503, NO_STORE);
    }
    return corsJson(request, { error: 'The connector test could not be completed.' }, 500, NO_STORE);
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
