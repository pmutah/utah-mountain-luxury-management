export type PayoutPlatform = 'airbnb' | 'vrbo';
export type PayoutSource = 'airbnb-paid-csv' | 'airbnb-payout-notice' | 'vrbo-payment-history';
export const CHANNEL_PAYOUT_BASIS_NOTE =
  'Totals exclude Airbnb and Vrbo payouts that have not been verified. A stay with no verified deposit uses Hospitable host revenue when that read is on the booking.';

export type PostedPayout = {
  reference: string;
  paidOn: string;
  amountCents: number;
  source: PayoutSource;
};

/** Separate payment evidence from the legacy booking quote. No invented transfer date for a host attestation. */
export type ChannelPayout = {
  platform: PayoutPlatform;
  confirmationCode: string;
  currency: 'USD';
  amountCents: number;
  verifiedOn: string;
  source: 'statement' | 'host-verified';
  entries?: PostedPayout[];
  /** External payout id or host reference, when one was supplied. */
  reference?: string;
  /** Instant the host or import recorded the verification. */
  verifiedAt?: string;
};

export function payoutPlatform(source: string | undefined): PayoutPlatform | null {
  const label = typeof source === 'string' ? source.trim() : '';
  if (/\bairbnb\b/i.test(label)) return 'airbnb';
  if (/\b(?:vrbo|home[\s-]?away)\b/i.test(label)) return 'vrbo';
  return null;
}

export type PayoutBooking = {
  source: string;
  payout: number;
  confirmationCode?: string;
  channelPayout?: ChannelPayout;
  cancellationIncome?: number;
  status?: string;
};

type ChannelBooking = Pick<PayoutBooking, 'source' | 'confirmationCode' | 'channelPayout'>;

export function postedChannelPayout(stay: ChannelBooking): ChannelPayout | undefined {
  const posted = stay.channelPayout;
  if (posted && posted.platform === payoutPlatform(stay.source) && posted.currency === 'USD' &&
    (posted.source === 'statement' || posted.source === 'host-verified') &&
    Boolean(posted.confirmationCode) &&
    posted.confirmationCode === stay.confirmationCode?.trim().toUpperCase() &&
    Number.isSafeInteger(posted.amountCents)) {
    return posted;
  }
}

export function usesChannelPayout(source: string | undefined): boolean {
  return Boolean(payoutPlatform(source) || (typeof source === 'string' && /^(hospitable|calendar)$/i.test(source.trim())));
}

export function needsChannelPayout(stay: ChannelBooking): boolean {
  return usesChannelPayout(stay.source) && !postedChannelPayout(stay);
}

/** Legacy values remain in storage for reconciliation, but never become received earnings on a read. */
export function receivedPayoutView<T extends PayoutBooking & { note?: string }>(
  stay: T,
): T & { channelPayoutPending?: boolean } {
  const posted = postedChannelPayout(stay);
  if (!usesChannelPayout(stay.source) && !stay.channelPayout) return stay;
  const pending = !posted && stay.status !== 'blocked';
  const cleaned = stay.note?.replace(
    /(?:(?:airbnb|vrbo)\s+)?(?:(?:estimated|final)\s+)?(?:host\s+(?:payout|revenue|net)|(?:estimated|net)\s+payout|amount\s+paid|guest\s+total|booking\s+total)\s*[:=]?\s*\$[\d,]+(?:\.\d{1,2})?(?:\s*\(host verified\))?/gi,
    '',
  );
  const note = cleaned === stay.note
    ? stay.note
    : cleaned?.replace(/\s*[·;](?:\s*[·;])+/g, ' ·').replace(/^[\s·;]+|[\s·;]+$/g, '') || undefined;
  const view = { ...stay, ...(stay.note !== note ? { note } : {}), channelPayout: posted, channelPayoutPending: pending };
  if (stay.status === 'cancelled') {
    const cancellationIncome = posted ? posted.amountCents / 100 : stay.channelPayout ? undefined : stay.cancellationIncome;
    return { ...view, payout: 0, cancellationIncome };
  }
  if (stay.status === 'blocked') return { ...view, payout: 0 };
  return { ...view, payout: posted ? posted.amountCents / 100 : 0 };
}

/** Parse USD major units precisely. A sign, decimal point, and grouping separators must be unambiguous. */
export function usdCents(value: string): number | undefined {
  const text = value.trim().replace(/^\(([^()]+)\)$/, '-$1');
  const match = /^(-?)\$?(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return undefined;
  const cents = Number(match[2]!.replaceAll(',', '')) * 100 + Number((match[3] ?? '').padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) return undefined;
  return match[1] ? -cents : cents;
}
