import { hostDenied, hostOnly } from '../../../_lib/auth';
import { corsJson } from '../../../_lib/data';
import { storageReadPaused } from '../../../_lib/kv-json';
import { markPaymentDebitObserved, markPaymentSent } from '../../../_lib/payments-store';
import { refuseReadOnly } from '../../../_lib/roles';
import type { SettingsEnv } from '../../../_lib/kv';

type Env = SettingsEnv & { DASHBOARD_PASSWORD?: string };

/** Record that the rail sent the ACH, or that Plaid observed the debit on …5205. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const refused = refuseReadOnly(request, env, corsJson);
  if (refused) return refused;
  const id = String(params.id ?? '');
  let body: { sent?: boolean; paid?: boolean; paidAt?: string };
  try {
    body = (await request.json().catch(() => ({}))) as typeof body;
  } catch {
    body = {};
  }
  try {
    if (body.sent && !body.paid) {
      const sent = await markPaymentSent(env, id);
      if ('error' in sent) return corsJson(request, sent, 400);
      return corsJson(request, { ok: true, payment: sent }, 200, { 'Cache-Control': 'no-store' });
    }
    const paid = await markPaymentDebitObserved(env, id, body.paidAt);
    if ('error' in paid) return corsJson(request, paid, paid.error === 'Payment not found' ? 404 : 400);
    return corsJson(request, { ok: true, payment: paid }, 200, { 'Cache-Control': 'no-store' });
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'The payment queue could not be read. Nothing was written over it.' }, 503);
    }
    throw err;
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
