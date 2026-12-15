import { parseChannelGuests, contactPatches, type ChannelGuest, type StayContact } from '../../src/lib/channel-contacts';
import { hospitableToken } from '../../src/lib/market/rate-publish';
import { hospitableContactPropertyIds, hospitablePropertyIdsForHouse } from '../../src/lib/market/hospitable-properties';
import type { SettingsEnv } from './kv';
import { findReservationAnyStatus, getAllReservations, updateReservations } from './reservations-store';
import type { ReservationRecord } from './agent/types';

const RESERVATIONS_URL = 'https://public.api.hospitable.com/v2/reservations';

export type ContactImportEnv = SettingsEnv & {
  HOSPITABLE_PAT?: string;
  HOSPITABLE_WRITE_TOKEN?: string;
};

export type ContactImportResult = {
  ok: boolean;
  updated: number;
  reason?: string;
  error?: string;
  reservation?: ReservationRecord;
};

function tokenOf(env: ContactImportEnv): string {
  return hospitableToken(env);
}

function dayOffset(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function stayContact(stay: ReservationRecord): StayContact {
  return {
    id: stay.id,
    propertyId: stay.propertyId,
    status: stay.status,
    guestEmail: stay.guestEmail,
    guestPhone: stay.guestPhone,
    confirmationCode: stay.confirmationCode,
    icalUid: stay.icalUid,
  };
}

async function fetchGuests(token: string, propertyIds: string[], platformId?: string): Promise<ChannelGuest[]> {
  const guests: ChannelGuest[] = [];
  for (let page = 1; page <= 5; page++) {
    const params = new URLSearchParams();
    for (const id of propertyIds) params.append('properties[]', id);
    params.set('include', 'guest,properties');
    params.set('per_page', '100');
    params.set('page', String(page));
    if (platformId) {
      params.set('platform_id', platformId);
    } else {
      params.set('date_query', 'checkin');
      params.set('start_date', dayOffset(-60));
      params.set('end_date', dayOffset(540));
    }
    let res: Response;
    try {
      res = await fetch(`${RESERVATIONS_URL}?${params}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Hospitable could not be reached.');
    }
    if (!res.ok) throw new Error(`Hospitable could not be read (${res.status}).`);
    const payload = (await res.json().catch(() => null)) as { meta?: { last_page?: unknown } } | null;
    const pageGuests = parseChannelGuests(payload);
    guests.push(...pageGuests);
    const last = payload?.meta?.last_page;
    if (typeof last === 'number' && page >= last) break;
    if (pageGuests.length < 100) break;
  }
  return guests;
}

/**
 * Copy email and phone from confirmed Airbnb and VRBO reservations onto stays that do not have them.
 * A saved address or number is not replaced. Nothing is sent.
 */
export async function importChannelContacts(
  env: ContactImportEnv,
  reservationId?: string,
): Promise<ContactImportResult> {
  const token = tokenOf(env);
  if (!token) {
    const reason = 'Hospitable is not connected, so Airbnb and VRBO contacts could not be read.';
    return { ok: false, updated: 0, reason, error: reason };
  }
  if (!env.SETTINGS) return { ok: false, updated: 0, reason: 'Guest contact storage is unavailable.' };

  let stays: ReservationRecord[];
  if (reservationId) {
    const stay = await findReservationAnyStatus(env, reservationId);
    if (!stay) return { ok: false, updated: 0, reason: 'Reservation not found.' };
    stays = [stay];
  } else {
    stays = await getAllReservations(env);
  }

  const open = stays.filter((stay) => stay.status !== 'cancelled' && stay.status !== 'blocked');
  const readable = open.filter((stay) => hospitablePropertyIdsForHouse(stay.propertyId).length > 0);
  if (reservationId && open.length === 1 && readable.length === 0) {
    return {
      ok: true,
      updated: 0,
      reservation: open[0],
      reason: 'The Ranch House is not in this Hospitable account, so its Airbnb and VRBO contacts are not imported.',
    };
  }
  const missing = readable.filter((stay) => !stay.guestEmail?.trim() || !stay.guestPhone?.trim());
  if (missing.length === 0) {
    return {
      ok: true,
      updated: 0,
      reservation: reservationId ? open[0] : undefined,
      reason: 'Every stay already has an email and a phone.',
    };
  }

  const propertyIds = reservationId
    ? hospitablePropertyIdsForHouse(missing[0]!.propertyId)
    : hospitableContactPropertyIds();
  const platformId = reservationId ? missing[0]!.confirmationCode?.trim() : undefined;
  let guests: ChannelGuest[];
  try {
    guests = await fetchGuests(token, propertyIds, platformId || undefined);
  } catch (err) {
    return {
      ok: false,
      updated: 0,
      reservation: reservationId ? missing[0] : undefined,
      error: err instanceof Error ? err.message : 'Airbnb and VRBO contacts could not be read.',
    };
  }

  const patches = contactPatches(missing.map(stayContact), guests);
  const updated = patches.length > 0 ? await updateReservations(env, patches) : 0;
  const reservation = reservationId ? (await findReservationAnyStatus(env, reservationId)) ?? missing[0] : undefined;
  return {
    ok: true,
    updated,
    reservation: reservation ?? undefined,
    ...(updated === 0
      ? { reason: 'No confirmed Airbnb or VRBO contact matched this stay. A name and the dates are not enough.' }
      : {}),
  };
}
