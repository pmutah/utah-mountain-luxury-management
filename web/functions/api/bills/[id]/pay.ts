import { hostDenied, hostOnly } from '../../../_lib/auth';
import { corsJson } from '../../../_lib/data';
import { storageReadPaused } from '../../../_lib/kv-json';
import { markBillPaid } from '../../../_lib/bills-store';
import { refuseReadOnly } from '../../../_lib/roles';
import type { SettingsEnv } from '../../../_lib/kv';

type Env = SettingsEnv & { DASHBOARD_PASSWORD?: string };

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const refused = refuseReadOnly(request, env, corsJson);
  if (refused) return refused;
  const id = String(params.id ?? '');
  let paidDate: string | undefined;
  try {
    const body = (await request.json().catch(() => ({}))) as { paidDate?: string };
    paidDate = body.paidDate;
  } catch {
    paidDate = undefined;
  }
  try {
    const result = await markBillPaid(env, id, paidDate);
    if ('error' in result) return corsJson(request, result, result.error === 'Bill not found' ? 404 : 400);
    return corsJson(
      request,
      { ok: true, bill: result.bill, expense: result.expense, expenseId: result.expense.id, nextBill: result.nextBill ?? null },
      200,
      { 'Cache-Control': 'no-store' },
    );
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'The bill could not be marked paid. Nothing was written over the books.' }, 503);
    }
    throw err;
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
