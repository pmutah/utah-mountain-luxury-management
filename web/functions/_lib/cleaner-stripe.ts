/**
 * Stripe calls for paying the cleaner. Guest checkout does not use this file.
 * A transfer goes to a connected account. It does not charge a guest.
 */

type StripeJson = Record<string, unknown> | null;

async function stripe(
  key: string,
  path: string,
  method: 'GET' | 'POST',
  body?: URLSearchParams,
  idempotencyKey?: string,
): Promise<{ ok: boolean; json: StripeJson }> {
  const headers: Record<string, string> = { Authorization: `Bearer ${key}` };
  if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers,
    body: body ? body.toString() : undefined,
  });
  const json = (await res.json().catch(() => null)) as StripeJson;
  return { ok: res.ok, json };
}

/** Stripe's message, with amounts and account ids stripped, so a reason can be shown. */
export function stripeReason(json: StripeJson): string {
  const error = json?.error;
  const message =
    error && typeof error === 'object' && typeof (error as { message?: unknown }).message === 'string'
      ? (error as { message: string }).message
      : 'Stripe refused the request.';
  return message
    .replace(/\$\d[\d,.]*/g, '')
    .replace(/\bacct_[A-Za-z0-9]+\b/g, 'the account')
    .replace(/\bsk_(?:live|test)_[A-Za-z0-9]+\b/g, 'the secret')
    .slice(0, 160);
}

export async function stripeBalanceCents(key: string): Promise<number | null> {
  try {
    const res = await stripe(key, 'balance', 'GET');
    if (!res.ok || !res.json) return null;
    const available = res.json.available;
    if (!Array.isArray(available)) return null;
    const usd = available.find(
      (row) => row && typeof row === 'object' && (row as { currency?: unknown }).currency === 'usd',
    ) as { amount?: unknown } | undefined;
    return typeof usd?.amount === 'number' ? usd.amount : 0;
  } catch {
    return null;
  }
}

export async function createExpressAccount(key: string): Promise<{ id: string | null; reason: string }> {
  const body = new URLSearchParams();
  body.set('type', 'express');
  body.set('country', 'US');
  body.set('capabilities[transfers][requested]', 'true');
  try {
    const res = await stripe(key, 'accounts', 'POST', body);
    const id = typeof res.json?.id === 'string' ? res.json.id : '';
    if (!res.ok || !/^acct_[A-Za-z0-9]+$/.test(id)) return { id: null, reason: stripeReason(res.json) };
    return { id, reason: '' };
  } catch {
    return { id: null, reason: 'Stripe could not be reached. Nothing was saved.' };
  }
}

export async function createAccountLink(
  key: string,
  accountId: string,
  returnUrl: string,
  refreshUrl: string,
): Promise<{ url: string | null; reason: string }> {
  const body = new URLSearchParams();
  body.set('account', accountId);
  body.set('type', 'account_onboarding');
  body.set('return_url', returnUrl);
  body.set('refresh_url', refreshUrl);
  try {
    const res = await stripe(key, 'account_links', 'POST', body);
    const url = typeof res.json?.url === 'string' ? res.json.url : '';
    if (!res.ok || !url.startsWith('https://')) return { url: null, reason: stripeReason(res.json) };
    return { url, reason: '' };
  } catch {
    return { url: null, reason: 'Stripe could not be reached. Nothing was sent.' };
  }
}

export async function createTransfer(
  key: string,
  input: { cents: number; destination: string; house: string; checkout: string; idempotencyKey: string },
): Promise<{ id: string | null; reason: string }> {
  const body = new URLSearchParams();
  body.set('amount', String(input.cents));
  body.set('currency', 'usd');
  body.set('destination', input.destination);
  body.set('metadata[house]', input.house);
  body.set('metadata[checkout]', input.checkout);
  try {
    const res = await stripe(key, 'transfers', 'POST', body, input.idempotencyKey);
    const id = typeof res.json?.id === 'string' ? res.json.id : '';
    if (!res.ok || !id.startsWith('tr_')) return { id: null, reason: stripeReason(res.json) };
    return { id, reason: '' };
  } catch {
    return { id: null, reason: 'Stripe could not be reached. Nothing was sent.' };
  }
}
