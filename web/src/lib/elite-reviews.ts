import type { HouseId } from './market/types';

/**
 * A guest review, before it is published.
 *
 * A submission is pending until a host approves it. The public list is the approved rows only.
 * Nothing in here fabricates a review, and a review that names a door code or a password is refused.
 */

const HOUSES = ['river', 'ranch', 'lindon'] as const;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export type ReviewDraft = {
  house: HouseId;
  who: string;
  stayMonth: string;
  rating: number | null;
  text: string;
  source: 'Direct';
  status: 'pending';
};

export function reviewDraft(input: {
  house: unknown;
  who: unknown;
  stayMonth: unknown;
  rating?: unknown;
  text: unknown;
}): { ok: true; review: ReviewDraft } | { ok: false; reason: string } {
  if (!HOUSES.includes(input.house as HouseId)) return { ok: false, reason: 'Choose a house.' };
  if (typeof input.who !== 'string') return { ok: false, reason: 'Add a first name and last initial.' };
  const who = input.who.trim().replace(/\s+/g, ' ');
  if (!/^[A-Za-z][A-Za-z .'-]{0,38}[A-Za-z.]$/.test(who)) {
    return { ok: false, reason: 'Use a first name and last initial, the way you are willing to be shown.' };
  }
  if (typeof input.stayMonth !== 'string' || !MONTH.test(input.stayMonth)) {
    return { ok: false, reason: 'The stay month has to look like 2026-08.' };
  }
  if (typeof input.text !== 'string') return { ok: false, reason: 'Write a few sentences.' };
  const text = input.text.trim().replace(/\s+/g, ' ');
  if (text.length < 20 || text.length > 600) return { ok: false, reason: 'Keep it between a sentence and a short paragraph.' };
  if (/door\s*code|wi-?fi|password|https?:/i.test(text)) {
    return { ok: false, reason: 'Leave out codes, passwords, and links.' };
  }
  let rating: number | null = null;
  if (input.rating !== undefined && input.rating !== '' && input.rating !== null) {
    const score = typeof input.rating === 'number' ? input.rating : Number(input.rating);
    if (!Number.isInteger(score) || score < 1 || score > 5) return { ok: false, reason: 'A rating is from 1 to 5, or leave it off.' };
    rating = score;
  }
  return {
    ok: true,
    review: {
      house: input.house as HouseId,
      who,
      stayMonth: input.stayMonth,
      rating,
      text,
      source: 'Direct',
      status: 'pending',
    },
  };
}

export type PublicReview = {
  house: HouseId;
  who: string;
  when: string;
  rating: number | null;
  text: string;
  source: string;
};

/** What the house page may show. Pending rows, emails, and codes never come back. */
export function publicReview(row: {
  house?: unknown;
  who?: unknown;
  stayMonth?: unknown;
  rating?: unknown;
  text?: unknown;
  source?: unknown;
  status?: unknown;
}): PublicReview | null {
  if (row.status !== 'approved') return null;
  if (!HOUSES.includes(row.house as HouseId)) return null;
  if (typeof row.who !== 'string' || typeof row.text !== 'string' || typeof row.stayMonth !== 'string') return null;
  if (/door\s*code|wi-?fi|password|@/i.test(row.text) || /@/.test(row.who)) return null;
  const rating = typeof row.rating === 'number' && row.rating >= 1 && row.rating <= 5 ? row.rating : null;
  return {
    house: row.house as HouseId,
    who: row.who,
    when: row.stayMonth,
    rating,
    text: row.text,
    source: row.source === 'Airbnb' || row.source === 'VRBO' || row.source === 'Google' || row.source === 'Direct' ? row.source : 'Direct',
  };
}
