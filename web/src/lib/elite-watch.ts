import type { HouseId } from './market/types';

/**
 * Saved quotes, date watches, and the Canyon Club.
 *
 * A saved quote emails a link, not a price. A date watch is recorded and is not sent on its own.
 * A member rate is not published, so a returning guest is quoted the same total as anyone else.
 * A referral credit exists only when the host has set one. Nothing here invents a percent.
 */

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const HOUSES = ['river', 'ranch', 'lindon'] as const;

export function cleanEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return EMAIL.test(email) ? email : null;
}

export function cleanHouse(value: unknown): HouseId | null {
  return HOUSES.includes(value as HouseId) ? (value as HouseId) : null;
}

export type SavedStay = { house: HouseId; checkIn: string; checkOut: string; guests: number | null };

export function cleanStay(input: {
  house?: unknown;
  checkIn?: unknown;
  checkOut?: unknown;
  guests?: unknown;
}): { ok: true; stay: SavedStay } | { ok: false; reason: string } {
  const house = cleanHouse(input.house);
  if (!house) return { ok: false, reason: 'Choose River, Ranch, or Lindon.' };
  if (typeof input.checkIn !== 'string' || !DAY.test(input.checkIn)) return { ok: false, reason: 'Check-in has to be a date.' };
  if (typeof input.checkOut !== 'string' || !DAY.test(input.checkOut)) return { ok: false, reason: 'Check-out has to be a date.' };
  if (input.checkOut <= input.checkIn) return { ok: false, reason: 'Check-out has to be after check-in.' };
  let guests: number | null = null;
  if (input.guests !== undefined && input.guests !== '' && input.guests !== null) {
    const count = typeof input.guests === 'number' ? input.guests : Number(input.guests);
    if (!Number.isInteger(count) || count < 1 || count > 42) return { ok: false, reason: 'The guest count has to be a whole number from 1 to 42.' };
    guests = count;
  }
  return { ok: true, stay: { house, checkIn: input.checkIn, checkOut: input.checkOut, guests } };
}

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

/** The email. A link back to the quote, and no dollar amount. */
export function quoteMail(input: { house: HouseId; href: string }): { subject: string; body: string } {
  const name = HOUSE_NAME[input.house];
  const href = input.href.startsWith('/') ? input.href : '/houses/';
  return {
    subject: `Your ${name} dates`,
    body: [
      `Your dates for ${name} are on this page:`,
      `https://wilhite-portfolio.pages.dev${href}`,
      'The page shows the quote. This note does not. Nothing is held and nothing is charged.',
    ].join('\n'),
  };
}

/**
 * What we tell the guest when they ask to be told if dates open.
 *
 * `quotable` null means the calendar could not be read, so the line does not guess.
 * Nothing in this line says a message was sent.
 */
export function watchLine(quotable: boolean | null): string {
  if (quotable === null) {
    return 'The calendar could not be read, so this does not say whether those dates can be quoted. The watch was not saved.';
  }
  if (quotable) {
    return 'Those dates can be quoted on the house page now. The watch is saved. Nothing was sent.';
  }
  return 'Those dates cannot be quoted right now. The watch is saved. A person sends a note if that changes. Nothing was sent just now.';
}

/**
 * What a guest is told about a member rate.
 *
 * The sentence does not say whether this email has stayed before. Confirming that on a public form would let
 * someone probe an address. The host desk is where a match is shown.
 */
export function memberLine(): string {
  return 'No member rate is published. A return stay is quoted at the same price as the card. Ask us if a return stay should be different.';
}

/** The follow-up a host can approve. A link, no price, and it has not been sent. */
export function followupDraft(href: string): { subject: string; body: string; sent: false } {
  const path = href.startsWith('/') ? href : '/houses/';
  return {
    subject: 'Your dates are still on the house page',
    body: [
      'The dates you looked at are still on this page:',
      `https://wilhite-portfolio.pages.dev${path}`,
      'The page shows the quote. This note does not. Nothing is held and nothing is charged.',
    ].join('\n'),
    sent: false,
  };
}

/** A referral credit the host has actually set. Null means none is published. */
export function referralCreditCents(raw: unknown): number | null {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  const cents = Number(raw);
  if (!Number.isInteger(cents) || cents < 100 || cents > 50_000) return null;
  return cents;
}

export function referralLine(cents: number | null): string {
  if (cents === null) {
    return 'The referral is recorded for both of you. No credit amount is published, so a person confirms it before either side is credited.';
  }
  const dollars = (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  return `The referral is recorded for both of you. The published credit is ${dollars} for each side, applied by a person when the stay is confirmed. Nothing was credited just now.`;
}

export function referralCodeOk(code: unknown): code is string {
  return typeof code === 'string' && /^[a-f0-9]{8}$/.test(code);
}
