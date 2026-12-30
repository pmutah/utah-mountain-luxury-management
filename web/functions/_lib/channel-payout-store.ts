import { cancellationIncomeOf } from '../../src/lib/cancellation-income';
import {
  payoutPlatform,
  postedChannelPayout,
  type ChannelPayout,
  type PayoutPlatform,
  type PayoutSource,
} from '../../src/lib/channel-payout';
import type { ReservationRecord } from './agent/types';
import type { PayoutInputLine } from './channel-payout-input';

const VRBO_HOUSES: Record<string, string> = { '5398769': 'river', '9447372': 'ranch', '4609228': 'lindon' };

type ProposedPayout = {
  stay: ReservationRecord;
  confirmationCode: string;
  previousUsd: number | null;
  payout: ChannelPayout;
};

/** Match the channel's exact reservation ID. Neither guessed dates nor a guest name can authorize money. */
export function planChannelPayouts(
  reservations: ReservationRecord[],
  platform: PayoutPlatform,
  source: PayoutSource,
  lines: PayoutInputLine[],
  today: string,
) {
  const index = new Map<string, ReservationRecord[]>();
  for (const stay of reservations) {
    if (payoutPlatform(stay.source) !== platform || !stay.confirmationCode || stay.status === 'blocked') continue;
    const code = stay.confirmationCode.trim().toUpperCase();
    index.set(code, [...(index.get(code) ?? []), stay]);
  }
  const groups = new Map<string, PayoutInputLine[]>();
  for (const line of lines) {
    const code = line.confirmationCode.trim().toUpperCase();
    const group = groups.get(code) ?? [];
    group.push(line);
    groups.set(code, group);
  }

  const changes: ProposedPayout[] = [];
  const issues: string[] = [];
  let unmatched = 0;
  let unchanged = 0;
  for (const [code, group] of groups) {
    const candidates = index.get(code);
    if (candidates?.length !== 1) {
      unmatched++;
      issues.push(`${code}: ${candidates?.length ? 'more than one booking matches' : 'no booking matches this platform and code'}.`);
      continue;
    }
    const stay = candidates[0]!;
    if (
      group.some((line) => (line.checkIn && line.checkOut && (line.checkIn >= stay.checkOut || stay.checkIn >= line.checkOut))
        || (platform === 'vrbo' && line.listingId && VRBO_HOUSES[line.listingId] && VRBO_HOUSES[line.listingId] !== stay.propertyId))
    ) {
      issues.push(`${code}: the payment’s stay dates or property differ from the booking. Check both records before importing.`);
      continue;
    }

    const previous = postedChannelPayout(stay);
    const entries = [...(previous?.entries ?? [])];
    let added = 0;
    let conflict = false;
    for (const line of group) {
      const { reference, paidOn, amountCents } = line;
      const same = entries.find((entry) => entry.reference === reference);
      if (same) {
        const datesDisagree = same.paidOn !== paidOn && (same.source === source ||
          Math.abs(Date.parse(same.paidOn) - Date.parse(paidOn)) > 7 * 86_400_000);
        if (datesDisagree || same.amountCents !== amountCents) conflict = true;
        continue;
      }

      // Some Airbnb exports and emails describe the same transfer by different dates. A close
      // payment from a second source must agree by reference before it can count as new money.
      if (entries.some((entry) => entry.source !== source &&
          Math.abs(Date.parse(entry.paidOn) - Date.parse(paidOn)) <= 7 * 86_400_000)) {
        conflict = true;
        continue;
      }
      entries.push({ reference, paidOn, amountCents, source });
      added++;
    }
    const amountCents = Number(entries.reduce((sum, entry) => sum + BigInt(entry.amountCents), 0n));
    if (conflict || !Number.isSafeInteger(amountCents)) {
      issues.push(`${code}: payment references or amounts disagree. Nothing was changed for this booking.`);
      continue;
    }
    if (previous?.source === 'host-verified' && previous.amountCents !== amountCents) {
      issues.push(`${code}: the statement does not match the host-verified total. Check for additional disbursements or adjustments.`);
      continue;
    }
    if (!added) { unchanged++; continue; }
    changes.push({
      stay,
      confirmationCode: code,
      previousUsd: previous ? previous.amountCents / 100
        : (stay.status === 'cancelled' ? cancellationIncomeOf(stay) : stay.payout) || null,
      payout: { platform, confirmationCode: code, currency: 'USD', amountCents, verifiedOn: today, source: 'statement', entries },
    });
  }
  return { changes, issues, unmatched, unchanged, matched: groups.size - unmatched };
}

export function channelPayoutPatch(stay: ReservationRecord, channelPayout: ChannelPayout): Partial<ReservationRecord> {
  return {
    channelPayout,
    expectedPayout: channelPayout.amountCents / 100,
    ...(stay.status === 'cancelled'
      ? { payout: 0, cancellationIncome: channelPayout.amountCents / 100 }
      : { payout: channelPayout.amountCents / 100 }),
  };
}
