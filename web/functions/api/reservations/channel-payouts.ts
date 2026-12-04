import { payoutPlatform, postedChannelPayout, receivedPayoutView, usdCents, type PayoutSource } from '../../../src/lib/channel-payout';
import type { AgentEnv } from '../../_lib/agent/types';
import { readAirbnbPayoutMail } from '../../_lib/airbnb-payout-mail';
import { hostDenied, hostOnly } from '../../_lib/auth';
import { parseChannelPayoutCsv } from '../../_lib/channel-payout-input';
import { channelPayoutPatch, planChannelPayouts } from '../../_lib/channel-payout-store';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { readExpectedVersion, versionConflict } from '../../_lib/ledger-db';
import { audit, auditActorFor } from '../../_lib/platform/audit-store';
import { withPausedGuard } from '../../_lib/read-guard';
import { findReservationAnyStatus, getAllReservations, updateReservation } from '../../_lib/reservations-store';
import { refuseReadOnly } from '../../_lib/roles';

const PRIVATE = { 'Cache-Control': 'no-store' };
const WRITE_BATCH = 8;

export const onRequestPost: PagesFunction<AgentEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const reply = (body: object, status = 200) => corsJson(request, body, status, PRIVATE);
  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const { mode, apply, csv, evidence, amountUsd, reservationId } = parsed.body;
  const today = new Date().toISOString().slice(0, 10);

  if (mode === 'verify') {
    const cents = typeof amountUsd === 'string' ? usdCents(amountUsd) : undefined;
    const expected = readExpectedVersion(request, parsed.body);
    if (typeof reservationId !== 'string' || !reservationId.trim() || cents === undefined || expected === 'invalid') {
      return reply({ error: 'Choose a booking and enter its final USD payout from the platform.' }, 400);
    }
    return withPausedGuard(request, async () => {
      const stay = await findReservationAnyStatus(env, reservationId);
      const platform = payoutPlatform(stay?.source);
      if (!stay || !platform || stay.status === 'blocked') {
        return reply({ error: 'This Airbnb or Vrbo booking is not available.' }, 404);
      }
      const code = stay.confirmationCode?.trim().toUpperCase();
      if (!code) return reply({ error: 'Add the platform confirmation code to this booking first.' }, 400);
      if (expected !== undefined && expected !== stay.version) {
        return reply({ error: 'The booking changed. Reload it before recording a payout.' }, 409);
      }
      const previous = postedChannelPayout(stay);
      if (previous?.amountCents === cents) return reply({ ok: true, stay: receivedPayoutView(stay) });
      if (previous?.entries?.length) {
        return reply({ error: 'This booking has posted transactions. Import the correcting transaction so the payment history is kept.' }, 409);
      }
      try {
        const updated = await updateReservation(env, stay.id, channelPayoutPatch(stay, {
          platform, confirmationCode: code, currency: 'USD', amountCents: cents, source: 'host-verified', verifiedOn: today,
        }), stay.version);
        if (!updated) return reply({ error: 'The booking is no longer available.' }, 404);
        await audit(env, {
          actor: auditActorFor(request, env), action: 'reservation.payout.verify', target: stay.id,
          note: 'Host verified the platform’s final USD payout.',
        });
        return reply({ ok: true, stay: receivedPayoutView(updated) });
      } catch (error) {
        if (versionConflict(error)) return reply({ error: 'The booking changed. Reload it before recording a payout.' }, 409);
        throw error;
      }
    }, 'Saved bookings');
  }

  const platform = mode === 'airbnb-notices' ? 'airbnb' : parsed.body.platform;
  if ((mode !== 'statement' && mode !== 'airbnb-notices') || (platform !== 'airbnb' && platform !== 'vrbo')) {
    return reply({ error: 'Choose a paid Airbnb or Vrbo payout source.' }, 400);
  }
  if (mode === 'statement' && (typeof csv !== 'string' || !csv.trim() || csv.length > 1_000_000)) {
    return reply({ error: 'Upload a payout CSV of up to 1 MB.' }, 400);
  }
  if (evidence !== undefined && (mode !== 'statement' || platform !== 'airbnb' || evidence !== 'airbnb-payout-notice')) {
    return reply({ error: 'An emailed payout CSV must be an itemized Airbnb sent-payout export.' }, 400);
  }
  // Reconciled external notice exports use the Paid CSV layout, but keep the original evidence source.
  const source: PayoutSource = platform === 'vrbo' ? 'vrbo-payment-history'
    : mode === 'airbnb-notices' || evidence === 'airbnb-payout-notice' ? 'airbnb-payout-notice' : 'airbnb-paid-csv';

  return withPausedGuard(request, async () => {
    let input;
    if (mode === 'statement') {
      input = parseChannelPayoutCsv(platform, csv as string, today);
    } else {
      try {
        input = await readAirbnbPayoutMail(env, today);
      } catch {
        return reply({ error: 'The Airbnb payout mailbox could not be read. Import Airbnb’s Paid CSV instead.' }, 502);
      }
    }
    const preview = apply !== true;
    if (mode === 'statement' && input.errors.length) {
      // Do not import a partial statement if a malformed row might have been another payment
      // or refund on a booking represented elsewhere in the same file.
      return reply({ preview, matched: 0, changed: 0, unchanged: 0, unmatched: 0,
        skipped: input.skipped, remaining: 0, issues: input.errors, changes: [] });
    }
    const all = await getAllReservations(env, { reconciliation: true });
    const plan = planChannelPayouts(all, platform, source, input.lines, today);
    const writeBatch = mode === 'airbnb-notices' ? 4 : WRITE_BATCH;
    const changes: Array<{ confirmationCode: string; previousUsd: number | null; payoutUsd: number }> = [];
    for (const change of preview ? plan.changes : plan.changes.slice(0, writeBatch)) {
      if (!preview) {
        try {
          if (!await updateReservation(env, change.stay.id, channelPayoutPatch(change.stay, change.payout), change.stay.version)) {
            plan.issues.push(`${change.confirmationCode}: the booking was removed before it could be saved.`);
            continue;
          }
        } catch (error) {
          if (!versionConflict(error)) throw error;
          plan.issues.push(`${change.confirmationCode}: the booking changed. Preview the import again.`);
          continue;
        }
      }
      changes.push({
        confirmationCode: change.confirmationCode,
        previousUsd: change.previousUsd,
        payoutUsd: change.payout.amountCents / 100,
      });
    }
    if (!preview && changes.length) {
      await audit(env, {
        actor: auditActorFor(request, env), action: 'reservation.payout.import', target: platform,
        note: `Recorded posted payouts for ${changes.length} booking(s) from ${source}.`,
      });
    }
    return reply({
      preview,
      matched: plan.matched,
      changed: changes.length,
      unchanged: plan.unchanged,
      unmatched: plan.unmatched,
      skipped: input.skipped,
      remaining: preview ? 0 : Math.max(0, plan.changes.length - writeBatch),
      issues: [...input.errors, ...(input.warnings ?? []), ...plan.issues],
      changes,
    });
  }, 'Saved bookings');
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204, PRIVATE);
