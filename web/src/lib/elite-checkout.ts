import { CHECKOUT_HOLD_MINUTES } from './platform/guest-ops';
import type { HouseId } from './market/types';

/**
 * Instant Book, as far as it can go without inventing terms.
 *
 * A live Stripe secret is refused. A test secret can open a Checkout session for the total the guest was
 * already quoted — not a deposit percent, because none is published. Stripe itself will not expire a session
 * in under 30 minutes, so the session uses 30 even though the unarmed design hold is 15. Two-house stays,
 * River parts, and parties larger than one house stay on the request path.
 *
 * Paying does not by itself decide the host payout. The payout is the suggested host net, and if that cannot
 * be priced the payment is recorded as paid and a person confirms the stay.
 */

export const STRIPE_SESSION_MINUTES = 30;

const HOUSES = ['river', 'ranch', 'lindon'] as const;

export function stripeKeyMode(secret: unknown): 'unset' | 'test' | 'refused-live' {
  if (typeof secret !== 'string' || secret.length === 0) return 'unset';
  if (secret.startsWith('sk_live_')) return 'refused-live';
  if (secret.startsWith('sk_test_')) return 'test';
  return 'unset';
}

export type CheckoutRequest = {
  propertyId?: string;
  alsoPropertyId?: string;
  guests?: number;
  units?: string[];
  quotedTotal?: number;
  statusToken?: string;
};

export function checkoutEligible(row: CheckoutRequest): { ok: true; house: HouseId } | { ok: false; reason: string } {
  if (row.alsoPropertyId) {
    return { ok: false, reason: 'A stay in two houses is confirmed by a person. Card checkout is for one house.' };
  }
  if (row.units && row.units.length > 0) {
    return { ok: false, reason: 'A part of the River House is confirmed by a person.' };
  }
  if (typeof row.guests === 'number' && row.guests > 22) {
    return { ok: false, reason: 'A group that large is confirmed by a person.' };
  }
  if (!HOUSES.includes(row.propertyId as HouseId)) return { ok: false, reason: 'That request is not for a house we list.' };
  return { ok: true, house: row.propertyId as HouseId };
}

/** Cents to charge: the stored quote, or nothing. A missing quote is not re-priced into a charge here. */
export function checkoutCents(quotedTotal: unknown): number | null {
  if (typeof quotedTotal !== 'number' || !Number.isFinite(quotedTotal) || quotedTotal <= 0) return null;
  const cents = Math.round(quotedTotal * 100);
  return cents >= 50 ? cents : null;
}

export function sessionExpiresAt(nowSeconds: number): number {
  return nowSeconds + STRIPE_SESSION_MINUTES * 60;
}

/**
 * The form body Stripe's Checkout Session endpoint expects.
 * Payment method types are left unset so Stripe can show a card, Apple Pay, and Google Pay when the domain has them.
 */
export function checkoutForm(input: {
  amountCents: number;
  name: string;
  successUrl: string;
  cancelUrl: string;
  requestId: string;
  nowSeconds: number;
}): URLSearchParams {
  const body = new URLSearchParams();
  body.set('mode', 'payment');
  body.set('success_url', input.successUrl);
  body.set('cancel_url', input.cancelUrl);
  body.set('line_items[0][quantity]', '1');
  body.set('line_items[0][price_data][currency]', 'usd');
  body.set('line_items[0][price_data][unit_amount]', String(input.amountCents));
  body.set('line_items[0][price_data][product_data][name]', input.name.slice(0, 120));
  body.set('metadata[requestId]', input.requestId);
  body.set('expires_at', String(sessionExpiresAt(input.nowSeconds)));
  return body;
}

export function paymentMatchesQuote(input: {
  paymentStatus: unknown;
  amountTotal: unknown;
  requestId: unknown;
  expectedRequestId: string;
  expectedCents: number;
}): { ok: true } | { ok: false; reason: string } {
  if (input.paymentStatus !== 'paid') return { ok: false, reason: 'That checkout is not paid.' };
  if (input.requestId !== input.expectedRequestId) return { ok: false, reason: 'That payment is for a different request.' };
  if (input.amountTotal !== input.expectedCents) return { ok: false, reason: 'The amount paid is not the quoted total.' };
  return { ok: true };
}

/** The designed hold, still the one the catalog names. The Stripe session cannot use it: Stripe's floor is 30 minutes. */
export function designedHoldMinutes(): number {
  return CHECKOUT_HOLD_MINUTES;
}
