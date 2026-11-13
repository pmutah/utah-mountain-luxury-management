import { onRequestPost as acceptPost } from './accept';
import { tokenFor } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { kvGet, storageReadPaused } from '../../_lib/kv-json';
import type { SettingsEnv } from '../../_lib/kv';
import { audit, auditActorFor } from '../../_lib/platform/audit-store';
import type { BookingRequestRow } from '../../../src/lib/booking-inbox';
import {
  checkoutCents,
  checkoutEligible,
  checkoutForm,
  paymentMatchesQuote,
  stripeKeyMode,
  STRIPE_SESSION_MINUTES,
} from '../../../src/lib/elite-checkout';
import { stripeReadiness } from '../../../src/lib/platform/guest-ops';
import { suggestedPayoutFor } from '../../../src/lib/payout-suggest';

type Env = SettingsEnv & {
  DASHBOARD_PASSWORD?: string;
  MUSE_BOT_SECRET?: string;
  STRIPE_SECRET_KEY?: string;
  MARKET_DB?: unknown;
};

type Saved = BookingRequestRow & { statusToken?: string };

const HOUSE: Record<string, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

async function loadRequests(env: Env): Promise<Saved[] | 'unread'> {
  if (!env.SETTINGS) return 'unread';
  try {
    return await kvGet<Saved[]>(env, 'booking-requests', []);
  } catch (err) {
    if (storageReadPaused(err) || err instanceof Error) return 'unread';
    return 'unread';
  }
}

/** Whether a test key is present. Calling this does not charge a card, and a live key is refused. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const ready = stripeReadiness({ STRIPE_SECRET_KEY: env.STRIPE_SECRET_KEY });
  return corsJson(
    request,
    {
      armed: stripeKeyMode(env.STRIPE_SECRET_KEY) === 'test',
      mode: ready.mode,
      charges: false,
      sessionMinutes: STRIPE_SESSION_MINUTES,
      reason: ready.reason,
    },
    200,
    { 'Cache-Control': 'no-store' },
  );
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const read = await readJsonBody<{ token?: unknown; sessionId?: unknown }>(request);
  if (!read.ok) return read.response;
  const mode = stripeKeyMode(env.STRIPE_SECRET_KEY);
  if (mode === 'refused-live') return corsJson(request, { error: 'A live Stripe secret is refused.' }, 403);
  if (mode !== 'test') {
    return corsJson(request, { armed: false, error: 'Card checkout is not set up. Send a request and a person confirms payment.' }, 503);
  }

  const requests = await loadRequests(env);
  if (requests === 'unread') return corsJson(request, { error: 'Saved requests could not be read. Nothing was charged.' }, 503);

  if (typeof read.body.sessionId === 'string') {
    return confirm(request, env, requests, read.body.sessionId);
  }
  const token = typeof read.body.token === 'string' ? read.body.token : '';
  if (!/^[a-f0-9]{32}$/.test(token)) return corsJson(request, { error: 'This request link is not valid.' }, 404);
  const saved = requests.find((row) => row.statusToken === token);
  if (!saved) return corsJson(request, { error: 'This request link is not valid.' }, 404);
  const eligible = checkoutEligible(saved);
  if (!eligible.ok) return corsJson(request, { error: eligible.reason, fallback: 'request' }, 409);
  const cents = checkoutCents(saved.quotedTotal);
  if (cents === null) {
    return corsJson(request, { error: 'This request has no stored total, so a card is not charged from here.', fallback: 'request' }, 409);
  }
  const origin = new URL(request.url).origin;
  const form = checkoutForm({
    amountCents: cents,
    name: `${HOUSE[eligible.house] ?? 'The stay'} ${saved.checkIn ?? ''} to ${saved.checkOut ?? ''}`.trim(),
    successUrl: `${origin}/book/paid/?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/request/${token}`,
    requestId: saved.id,
    nowSeconds: Math.floor(Date.now() / 1000),
  });
  const stripe = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  const session = (await stripe.json().catch(() => null)) as { url?: string } | null;
  if (!stripe.ok || !session?.url) return corsJson(request, { error: 'Checkout could not be opened. Nothing was charged.' }, 502);
  return corsJson(request, { url: session.url, charged: false }, 200, { 'Cache-Control': 'no-store' });
};

async function confirm(request: Request, env: Env, requests: Saved[], sessionId: string): Promise<Response> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return corsJson(request, { error: 'That checkout is not valid.' }, 400);
  const stripe = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sessionId}`, {
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` },
  });
  const session = (await stripe.json().catch(() => null)) as {
    payment_status?: string;
    amount_total?: number;
    metadata?: { requestId?: string };
  } | null;
  const requestId = session?.metadata?.requestId ?? '';
  const saved = requests.find((row) => row.id === requestId);
  if (!saved) return corsJson(request, { error: 'That payment is not for a request on file.' }, 404);
  const cents = checkoutCents(saved.quotedTotal);
  const match = paymentMatchesQuote({
    paymentStatus: session?.payment_status,
    amountTotal: session?.amount_total,
    requestId,
    expectedRequestId: saved.id,
    expectedCents: cents ?? -1,
  });
  if (!match.ok) return corsJson(request, { error: match.reason, booked: false }, 409);
  const eligible = checkoutEligible(saved);
  if (!eligible.ok) {
    return corsJson(request, { paid: true, booked: false, reason: `${eligible.reason} A person will confirm the stay.` }, 200);
  }
  const payout = suggestedPayoutFor(eligible.house, saved);
  if (!payout) {
    return corsJson(request, { paid: true, booked: false, reason: 'The stay cannot be priced for a payout. A person will confirm it.' }, 200);
  }
  const password = env.DASHBOARD_PASSWORD?.trim();
  const muse = env.MUSE_BOT_SECRET?.trim();
  if (!password && !muse) {
    return corsJson(request, { paid: true, booked: false, reason: 'A person will confirm this stay. The payment is at Stripe.' }, 200);
  }
  const headers = new Headers({ 'content-type': 'application/json' });
  if (password) headers.set('cookie', `wpm_auth=${tokenFor(password)}`);
  else headers.set('authorization', `Bearer ${muse}`);
  const acceptRequest = new Request(request.url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ id: saved.id, payout: payout.hostNet, source: 'Direct' }),
  });
  const accepted = await acceptPost({ request: acceptRequest, env } as Parameters<typeof acceptPost>[0]);
  const body = (await accepted.json().catch(() => null)) as { ok?: boolean; error?: string; reservationId?: string } | null;
  await audit(env, { actor: auditActorFor(request, env), action: 'checkout-confirm', target: saved.id, note: body?.ok ? 'booked' : 'paid-unbooked' });
  if (!accepted.ok || !body?.ok) {
    return corsJson(
      request,
      { paid: true, booked: false, reason: 'The payment is in. A person will confirm the stay if it is not already booked.' },
      200,
    );
  }
  return corsJson(request, { paid: true, booked: true, reservationId: body.reservationId ?? null }, 200, { 'Cache-Control': 'no-store' });
}

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
