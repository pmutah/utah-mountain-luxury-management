import { canSendMessage } from './stay-message-send';
import { TIMELINE_IDS, type TimelineId } from './guest-timeline';
import type { HouseId } from './market/types';

/**
 * Booking autopilot, kept behind a person.
 *
 * A text from the host's own phone can name a request to accept or decline. The route that receives it still
 * has to prove the message came from Twilio and from that phone. This module only parses the words.
 *
 * Stay messages that are due are listed. Sending them remains a separate, trusted, host-started run. Nothing
 * here sends on a clock. Seam is never told to open a lock. A wallet pass is a description, not a signed file.
 */

const ID = /^[A-Za-z0-9_-]{6,40}$/;

export function parseHostText(body: string): { action: 'accept' | 'decline'; requestId: string } | { action: 'unknown'; reason: string } {
  const text = body.trim();
  const match = /^(yes|accept|no|decline)\s+([A-Za-z0-9_-]{6,40})$/i.exec(text);
  if (!match || !ID.test(match[2]!)) {
    return { action: 'unknown', reason: 'Send YES and the request id, or NO and the request id.' };
  }
  const action = /^yes|accept/i.test(match[1]!) ? 'accept' : 'decline';
  return { action, requestId: match[2]! };
}

export function samePhone(from: string, allowed: string): boolean {
  const digits = (value: string) => value.replace(/\D/g, '').slice(-10);
  const a = digits(from);
  const b = digits(allowed);
  return a.length === 10 && a === b;
}

export function dueMessageIds(input: {
  house: HouseId;
  checkIn: string;
  checkOut: string;
  asOf: string;
  guestAppOn: boolean;
}): TimelineId[] {
  const due: TimelineId[] = [];
  for (const id of TIMELINE_IDS) {
    const check = canSendMessage({ ...input, id });
    if (check.ok) due.push(id);
  }
  return due;
}

/**
 * Whether a trusted house's due message may be sent by the host-started run.
 * `trusted` is off until the host turns that house on. The run itself is still a person clicking it.
 */
export function autoMessageDecision(input: { trusted: boolean; due: boolean }): { send: boolean; reason: string } {
  if (!input.trusted) {
    return { send: false, reason: 'This house is not trusted for a batch send. Send the one message by hand.' };
  }
  if (!input.due) return { send: false, reason: 'That message is outside its window.' };
  return { send: true, reason: 'The host started this run, and this house is trusted. One due message can go.' };
}

export function seamStatus(hasKey: boolean): { connected: boolean; unlocks: false; reason: string } {
  if (!hasKey) {
    return { connected: false, unlocks: false, reason: 'No Seam key is set. No lock was commanded.' };
  }
  return {
    connected: false,
    unlocks: false,
    reason: 'A Seam key is present. No device id is saved, so no code was issued and no lock was commanded.',
  };
}

export function walletPass(input: { house: string; checkIn: string; checkOut: string }): {
  signed: false;
  format: 'description';
  payload: { title: string; checkIn: string; checkOut: string; doorCode: null };
  reason: string;
} {
  return {
    signed: false,
    format: 'description',
    payload: {
      title: input.house,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      doorCode: null,
    },
    reason: 'This is not a signed Apple or Google pass. Signing needs certificates this deployment does not have. The door code stays off it.',
  };
}

export function identityStatus(): { connected: false; reason: string } {
  return { connected: false, reason: 'Stripe Identity is not connected. This app stores no ID image.' };
}

export function cleanerDispatchLine(): string {
  return 'A booking already puts that checkout on the cleaner desk. This does not text the cleaner.';
}

export function reviewAskLine(house: HouseId): string {
  return `After checkout, a guest can leave a review at /review/?house=${house}. It stays unpublished until a host approves it.`;
}
