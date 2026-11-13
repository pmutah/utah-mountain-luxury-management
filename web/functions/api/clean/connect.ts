/**
 * Host only. Opens Stripe Express onboarding for the cleaner and stores the account id Stripe returns.
 * It does not send a transfer. CLEANER_PAYOUT stays a separate switch and defaults off.
 */
import { corsJson } from '../../_lib/data';
import { hostDenied, hostOnly } from '../../_lib/auth';
import { audit, auditActorFor } from '../../_lib/platform/audit-store';
import { storageReadPaused } from '../../_lib/kv-json';
import type { SettingsEnv } from '../../_lib/kv';
import { cleanerKeyMode, cleanerPayoutOn, connectDeskLine } from '../../../src/lib/cleaner-pay';
import { loadConnect, saveConnect } from '../../_lib/cleaner-pay-store';
import { createAccountLink, createExpressAccount } from '../../_lib/cleaner-stripe';

type Env = SettingsEnv & {
  DASHBOARD_PASSWORD?: string;
  STRIPE_SECRET_KEY?: string;
  CLEANER_PAYOUT?: string;
};

function status(env: Env, accountId: string | null) {
  const keyMode = cleanerKeyMode(env.STRIPE_SECRET_KEY);
  const payoutOn = cleanerPayoutOn(env.CLEANER_PAYOUT);
  return {
    payoutOn,
    keyMode,
    accountId,
    line: connectDeskLine({ payoutOn, keyMode, accountId }),
    storageReads: 'ok' as const,
  };
}

/** Whether her bank is connected, and whether sending is on. This does not call Stripe. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  try {
    return corsJson(request, status(env, await loadConnect(env)), 200, { 'Cache-Control': 'no-store' });
  } catch (err) {
    return corsJson(
      request,
      {
        error: 'The cleaner account could not be read. Nothing was sent.',
        storageReads: storageReadPaused(err) ? 'paused' : 'error',
      },
      503,
    );
  }
};

/** Create her Express account if she does not have one, then return Stripe's onboarding link. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  let body: { action?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return corsJson(request, { error: 'Invalid JSON' }, 400);
  }
  if (body.action !== 'onboard') return corsJson(request, { error: 'Nothing was sent.' }, 400);
  const keyMode = cleanerKeyMode(env.STRIPE_SECRET_KEY);
  if (keyMode !== 'test' && keyMode !== 'live') {
    return corsJson(request, { error: 'No Stripe secret is set, so her bank cannot be connected. Nothing was sent.' }, 503);
  }
  const key = env.STRIPE_SECRET_KEY?.trim() ?? '';
  let accountId: string | null;
  try {
    accountId = await loadConnect(env);
  } catch (err) {
    return corsJson(
      request,
      {
        error: 'The cleaner account could not be read. Nothing was sent.',
        storageReads: storageReadPaused(err) ? 'paused' : 'error',
      },
      503,
    );
  }
  if (!accountId) {
    const created = await createExpressAccount(key);
    if (!created.id) {
      return corsJson(request, { error: created.reason || 'Stripe did not return an account. Nothing was saved.' }, 502);
    }
    try {
      await saveConnect(env, created.id);
    } catch {
      return corsJson(request, { error: 'Stripe created an account but it could not be saved. Nothing was sent.' }, 503);
    }
    accountId = created.id;
  }
  const origin = new URL(request.url).origin;
  const back = `${origin}/#/clean`;
  const link = await createAccountLink(key, accountId, back, back);
  if (!link.url) {
    return corsJson(request, { error: link.reason || 'The setup link could not be opened. Nothing was sent.' }, 502);
  }
  await audit(env, {
    actor: auditActorFor(request, env),
    action: 'cleaner.connect',
    target: 'express',
    note: 'Onboarding link opened. No transfer was sent.',
  });
  return corsJson(request, { url: link.url, accountId }, 200, { 'Cache-Control': 'no-store' });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
