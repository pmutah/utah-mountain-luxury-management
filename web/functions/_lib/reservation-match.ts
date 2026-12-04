import { RESERVATIONS } from './data';
import type { PropertyId } from './agent/types';

export function datesOverlap(
  a: { checkIn: string; checkOut: string },
  b: { checkIn: string; checkOut: string },
): boolean {
  return a.checkIn < b.checkOut && b.checkIn < a.checkOut;
}

export function namesSimilar(a: string, b: string): boolean {
  const na = a.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const nb = b.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  const tokensA = na.split(' ').filter((t) => t.length > 2 && t !== 'group');
  const tokensB = new Set(nb.split(' ').filter((t) => t.length > 2 && t !== 'group'));
  return tokensA.some((t) => tokensB.has(t) && t.length >= 4);
}

export function findSeedStay(
  propertyId: PropertyId,
  guestName: string,
  checkIn: string,
  checkOut: string,
) {
  const stay = { checkIn, checkOut };
  const exact = RESERVATIONS.find(
    (s) => s.propertyId === propertyId && s.checkIn === checkIn && s.checkOut === checkOut,
  );
  if (exact) return exact;
  return RESERVATIONS.find(
    (s) =>
      s.propertyId === propertyId &&
      namesSimilar(s.guestName, guestName) &&
      datesOverlap(s, stay),
  );
}

/** Channels that mean "not set yet" — seed may fill these. Explicit labels such as Airbnb, VRBO, and HomeAway stay. */
function isPlaceholderChannel(source: string | undefined): boolean {
  return !source || /^(hospitable|calendar)$/i.test(source.trim());
}

/** Legacy calendar rows may borrow a channel label, never a dollar amount. */
export function applyChannelFromSeed<
  T extends {
    propertyId: string;
    guestName: string;
    checkIn: string;
    checkOut: string;
    source: string;
  },
>(row: T): T {
  if (!isPlaceholderChannel(row.source)) return row;
  const seed = findSeedStay(row.propertyId as PropertyId, row.guestName, row.checkIn, row.checkOut);
  return seed ? { ...row, source: seed.source } : row;
}
