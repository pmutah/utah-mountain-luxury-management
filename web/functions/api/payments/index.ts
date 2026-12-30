import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { storageReadPaused } from '../../_lib/kv-json';
import { loadPayees, refreshPaymentQueue } from '../../_lib/payments-store';
import type { SettingsEnv } from '../../_lib/kv';

type Env = SettingsEnv & { DASHBOARD_PASSWORD?: string };

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  try {
    const url = new URL(request.url);
    const month = url.searchParams.get('month') ?? undefined;
    const [payees, payments] = await Promise.all([loadPayees(env), refreshPaymentQueue(env, month)]);
    return corsJson(
      request,
      {
        rail: 'melio',
        bankDetailsHeldByRail: true,
        payees,
        payments,
        note: 'UML queues and tracks. Melio holds bank details and sends ACH from Chase …5205 after approval. Auto-debit mortgages are marked auto-paid and never sent twice.',
      },
      200,
      { 'Cache-Control': 'no-store' },
    );
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'The payment queue could not be read.' }, 503);
    }
    throw err;
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
