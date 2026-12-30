import { isRiverComboPropertyId } from './stay-properties';
import { houseForHospitableProperty, stayPropertyForHospitableProperty } from './market/hospitable-properties';

/**
 * Fill missing guest email and phone from confirmed Airbnb and VRBO stays.
 *
 * Hospitable is the only place those contacts exist in this app. iCal carries dates and a name, not an
 * email or a phone. A match is a confirmation code, or the Hospitable reservation id inside the iCal
 * uid, on the same house. A guest name and a pair of dates are not a match.
 */

export type StayContact = {
  id: string;
  propertyId: string;
  status?: string;
  guestEmail?: string;
  guestPhone?: string;
  confirmationCode?: string;
  icalUid?: string;
};

export type ChannelGuest = {
  id: string;
  platform: string;
  platformId: string;
  propertyId: string;
  status: string;
  email?: string;
  phone?: string;
};

export type ContactPatch = {
  id: string;
  patch: { guestEmail?: string; guestPhone?: string; confirmationCode?: string };
};

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

export function cleanContactEmail(value: string | null | undefined): string | undefined {
  const text = value?.trim() ?? '';
  return EMAIL.test(text) ? text : undefined;
}

export function cleanContactPhone(value: string | null | undefined): string | undefined {
  const text = value?.trim() ?? '';
  const digits = text.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return undefined;
  return text;
}

function code(value: string | null | undefined): string {
  return (value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function codesEqual(left: string | undefined, right: string | undefined): boolean {
  const a = code(left);
  const b = code(right);
  return a.length >= 6 && a === b;
}

function uidHasReservation(uid: string | undefined, reservationId: string): boolean {
  if (!uid || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reservationId)) return false;
  return uid.toLowerCase().includes(reservationId.toLowerCase());
}

function channel(platform: string): boolean {
  const name = platform.trim().toLowerCase();
  return name === 'airbnb' || name === 'homeaway' || name === 'vrbo';
}

function blank(value: string | undefined): boolean {
  return !value?.trim();
}

/** Patches for stays that are still missing an email or a phone. An existing value is left as it was. */
export function contactPatches(stays: readonly StayContact[], guests: readonly ChannelGuest[]): ContactPatch[] {
  const pairs: Array<{ stay: StayContact; guest: ChannelGuest }> = [];
  for (const stay of stays) {
    if (stay.status === 'cancelled' || stay.status === 'blocked') continue;
    const combo = isRiverComboPropertyId(stay.propertyId);
    if (!combo && stay.propertyId !== 'lindon' && stay.propertyId !== 'river') continue;
    if (!blank(stay.guestEmail) && !blank(stay.guestPhone)) continue;
    for (const guest of guests) {
      if (guest.status.trim().toLowerCase() !== 'accepted') continue;
      if (!channel(guest.platform)) continue;
      const guestHouse = combo ? stayPropertyForHospitableProperty(guest.propertyId) : houseForHospitableProperty(guest.propertyId);
      if (guestHouse !== stay.propertyId) continue;
      const byCode = codesEqual(stay.confirmationCode, guest.platformId);
      const byUid = uidHasReservation(stay.icalUid, guest.id);
      if (!byCode && !byUid) continue;
      const email = cleanContactEmail(guest.email);
      const phone = cleanContactPhone(guest.phone);
      if (!email && !phone) continue;
      pairs.push({ stay, guest });
    }
  }

  const byStay = new Map<string, number>();
  const byGuest = new Map<string, number>();
  for (const pair of pairs) {
    byStay.set(pair.stay.id, (byStay.get(pair.stay.id) ?? 0) + 1);
    byGuest.set(pair.guest.id, (byGuest.get(pair.guest.id) ?? 0) + 1);
  }

  const patches: ContactPatch[] = [];
  for (const { stay, guest } of pairs) {
    if ((byStay.get(stay.id) ?? 0) !== 1 || (byGuest.get(guest.id) ?? 0) !== 1) continue;
    const patch: ContactPatch['patch'] = {};
    const email = cleanContactEmail(guest.email);
    const phone = cleanContactPhone(guest.phone);
    if (blank(stay.guestEmail) && email) patch.guestEmail = email;
    if (blank(stay.guestPhone) && phone) patch.guestPhone = phone;
    if (blank(stay.confirmationCode) && code(guest.platformId).length >= 6) patch.confirmationCode = guest.platformId.trim();
    if (Object.keys(patch).length > 0) patches.push({ id: stay.id, patch });
  }
  return patches;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function guestContact(guest: unknown): { email?: string; phone?: string } {
  if (!guest || typeof guest !== 'object') return {};
  const row = guest as Record<string, unknown>;
  const email = text(row.email);
  let phone = text(row.phone);
  if (!phone && Array.isArray(row.phone_numbers)) {
    const first = row.phone_numbers.find((item) => typeof item === 'string' && item.trim());
    if (typeof first === 'string') phone = first.trim();
  }
  return { email: email || undefined, phone: phone || undefined };
}

function propertyUuid(row: Record<string, unknown>): string {
  const property = row.property;
  if (typeof property === 'string') return property.trim();
  if (property && typeof property === 'object' && typeof (property as { id?: unknown }).id === 'string') {
    return (property as { id: string }).id.trim();
  }
  return text(row.property_id);
}

function statusCategory(row: Record<string, unknown>): string {
  const status = row.reservation_status;
  if (typeof status === 'string') return status.trim();
  if (status && typeof status === 'object') {
    const current = (status as { current?: unknown }).current;
    if (current && typeof current === 'object' && typeof (current as { category?: unknown }).category === 'string') {
      return (current as { category: string }).category.trim();
    }
    if (typeof (status as { category?: unknown }).category === 'string') return (status as { category: string }).category.trim();
  }
  return '';
}

/** Read the guest include off a Hospitable reservations page. Rows without a guest are skipped. */
export function parseChannelGuests(payload: unknown): ChannelGuest[] {
  const data = payload && typeof payload === 'object' && Array.isArray((payload as { data?: unknown }).data)
    ? (payload as { data: unknown[] }).data
    : [];
  const guests: ChannelGuest[] = [];
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = text(row.id);
    const propertyId = propertyUuid(row);
    if (!id || !propertyId) continue;
    const contact = guestContact(row.guest);
    guests.push({
      id,
      platform: text(row.platform),
      platformId: text(row.platform_id),
      propertyId,
      status: statusCategory(row),
      email: contact.email,
      phone: contact.phone,
    });
  }
  return guests;
}
