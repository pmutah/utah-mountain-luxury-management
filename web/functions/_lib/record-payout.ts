import { payoutPlatform, postedChannelPayout, receivedPayoutView, type ChannelPayout, type PayoutPlatform } from '../../src/lib/channel-payout';
import type { ReservationRecord } from './agent/types';
import { channelPayoutPatch } from './channel-payout-store';
import { findReservationAnyStatus, updateReservation } from './reservations-store';
import { versionConflict } from './ledger-db';
import type { SettingsEnv } from './kv';

export type RecordPayoutInput = {
  reservationId: string;
  amountCents: number;
  platform?: string;
  reference?: string;
  expectedVersion?: number;
  today?: string;
};

export type RecordPayoutResult =
  | { ok: true; stay: ReservationRecord; unchanged?: boolean }
  | { ok: false; status: number; error: string };

function asPlatform(value: string | undefined, fallback: PayoutPlatform | null): PayoutPlatform | null {
  const label = (value ?? '').trim().toLowerCase();
  if (label === 'airbnb' || label === 'vrbo') return label;
  if (/\bairbnb\b/.test(label)) return 'airbnb';
  if (/\b(?:vrbo|homeaway)\b/.test(label)) return 'vrbo';
  return fallback;
}

/**
 * Record a host-verified platform payout on an existing stay.
 *
 * This is the same write the guest dossier uses. Channel bookings cannot take a payout through
 * PATCH /api/reservations/:id; this is the API path that actually stores the money.
 */
export async function recordVerifiedPayout(env: SettingsEnv, input: RecordPayoutInput): Promise<RecordPayoutResult> {
  const reservationId = input.reservationId.trim();
  if (!reservationId) return { ok: false, status: 400, error: 'reservationId is required.' };
  if (!Number.isSafeInteger(input.amountCents)) {
    return { ok: false, status: 400, error: 'amount must be a USD figure with at most two decimal places.' };
  }
  const stay = await findReservationAnyStatus(env, reservationId);
  if (!stay || stay.status === 'blocked') {
    return { ok: false, status: 404, error: 'This booking is not available.' };
  }
  const platform = asPlatform(input.platform, payoutPlatform(stay.source));
  if (!platform) {
    return {
      ok: false,
      status: 400,
      error: 'record_payout is for Airbnb or Vrbo stays. Name platform as airbnb or vrbo, or set the booking source first.',
    };
  }
  const code = stay.confirmationCode?.trim().toUpperCase();
  if (!code) {
    return { ok: false, status: 400, error: 'Add the platform confirmation code to this booking first. Use manage_reservations action update.' };
  }
  if (input.expectedVersion !== undefined && input.expectedVersion !== stay.version) {
    return { ok: false, status: 409, error: 'The booking changed. Reload it before recording a payout.' };
  }
  const previous = postedChannelPayout(stay);
  if (previous?.amountCents === input.amountCents && !input.reference) {
    return { ok: true, stay: receivedPayoutView(stay), unchanged: true };
  }
  if (previous?.entries?.length) {
    return {
      ok: false,
      status: 409,
      error: 'This booking has posted transactions. Import the correcting transaction so the payment history is kept.',
    };
  }
  const today = input.today ?? new Date().toISOString().slice(0, 10);
  const verifiedAt = new Date().toISOString();
  const channelPayout: ChannelPayout = {
    platform,
    confirmationCode: code,
    currency: 'USD',
    amountCents: input.amountCents,
    source: 'host-verified',
    verifiedOn: today,
    verifiedAt,
    ...(input.reference?.trim() ? { reference: input.reference.trim() } : {}),
  };
  try {
    const updated = await updateReservation(env, stay.id, channelPayoutPatch(stay, channelPayout), stay.version);
    if (!updated) return { ok: false, status: 404, error: 'The booking is no longer available.' };
    return { ok: true, stay: receivedPayoutView(updated) };
  } catch (error) {
    if (versionConflict(error)) return { ok: false, status: 409, error: 'The booking changed. Reload it before recording a payout.' };
    throw error;
  }
}

export function dollarsToCents(amount: number): number | undefined {
  if (!Number.isFinite(amount)) return undefined;
  const cents = Math.round((amount + Number.EPSILON) * 100);
  return Number.isSafeInteger(cents) ? cents : undefined;
}
