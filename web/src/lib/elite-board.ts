import { houseProfile } from './house-catalog';
import { splitPay } from './platform/guest-ops';
import type { HouseId } from './market/types';

/**
 * A group trip board.
 *
 * Votes and bedroom claims are the part that ships without a card. Shares are the quoted total divided
 * with the same cent-accurate split the rest of the app uses. The board does not hold nights: a hold on
 * this site lasts 30 minutes, and a group takes longer than that.
 */

export type RoomClaim = { room: string; guest: string };
export type BoardVote = { voter: string; choice: string };

const NAME = /^[A-Za-z][A-Za-z .'-]{0,40}$/;

export function claimableRooms(house: HouseId): { name: string; beds: string }[] {
  return houseProfile(house).rooms.filter((room) => room.name !== 'Baths' && room.name !== 'Whole house');
}

export function cleanPerson(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim().replace(/\s+/g, ' ');
  return NAME.test(name) ? name : null;
}

export function claimRoom(
  claims: readonly RoomClaim[],
  room: string,
  guest: string,
): { ok: true; claims: RoomClaim[] } | { ok: false; reason: string } {
  const who = cleanPerson(guest);
  if (!who) return { ok: false, reason: 'Add a first name for that room.' };
  if (!room.trim()) return { ok: false, reason: 'Choose a room.' };
  const next = claims.filter((row) => row.room !== room && row.guest.toLowerCase() !== who.toLowerCase());
  next.push({ room, guest: who });
  return { ok: true, claims: next };
}

export function releaseRoom(claims: readonly RoomClaim[], room: string): RoomClaim[] {
  return claims.filter((row) => row.room !== room);
}

/** One vote per person. A later vote from the same person replaces the earlier one. */
export function castVote(votes: readonly BoardVote[], voter: string, choice: string): BoardVote[] | null {
  const who = cleanPerson(voter);
  const pick = choice.trim().slice(0, 80);
  if (!who || !pick) return null;
  const next = votes.filter((row) => row.voter.toLowerCase() !== who.toLowerCase());
  next.push({ voter: who, choice: pick });
  return next;
}

export function tallyVotes(votes: readonly BoardVote[]): { choice: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const vote of votes) counts.set(vote.choice, (counts.get(vote.choice) ?? 0) + 1);
  return [...counts.entries()]
    .map(([choice, count]) => ({ choice, count }))
    .sort((a, b) => b.count - a.count || a.choice.localeCompare(b.choice));
}

/** Shares of a known total. A missing total returns null rather than a made-up split. */
export function boardShares(total: number | null, names: readonly string[]): { name: string; amount: number }[] | null {
  if (total === null || !Number.isFinite(total) || total <= 0) return null;
  const people = names.map((name) => name.trim()).filter((name) => NAME.test(name));
  if (people.length === 0) return null;
  const shares = splitPay(total, people);
  const pennies = Math.round(shares.reduce((sum, share) => sum + Math.round(share.amount * 100), 0));
  if (pennies !== Math.round(total * 100)) return null;
  return shares;
}

export const BOARD_HOLD_LINE =
  'This board does not hold the dates. A hold on this site lasts 30 minutes, and a group takes longer. A night can still be booked until someone sends the request.';
