import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { storageReadPaused } from '../../_lib/kv-json';
import { approvePayments } from '../../_lib/payments-store';
import { refuseReadOnly } from '../../_lib/roles';
import type { SettingsEnv } from '../../_lib/kv';

type Env = SettingsEnv & { DASHBOARD_PASSWORD?: string };

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const refused = refuseReadOnly(request, env, corsJson);
  if (refused) return refused;
  let body: { id?: string; ids?: string[] };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return corsJson(request, { error: 'Invalid JSON' }, 400);
  }
  const ids = [...(body.ids ?? []), ...(body.id ? [body.id] : [])].filter(Boolean);
  if (ids.length === 0) return corsJson(request, { error: 'id or ids is required' }, 400);
  try {
    const approved = await approvePayments(env, ids);
    return corsJson(
      request,
      {
        ok: true,
        approved,
        note: 'Approved in UML. Melio executes ACH from Chase …5205 once the Melio account is connected. UML does not hold Melio credentials.',
      },
      200,
      { 'Cache-Control': 'no-store' },
    );
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'The payment queue could not be read. Nothing was written over it.' }, 503);
    }
    throw err;
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
