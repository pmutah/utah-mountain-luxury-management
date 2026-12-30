/**
 * Pull Hospitable reservations into UML, including the three Riverhouse units and three combos.
 *
 * iCal writes nights and a guest label. It does not carry the River unit listings, and it does
 * not correct a stay whose dates moved. This read is the source for unit bookings, confirmation
 * codes, expected host revenue, and date corrections.
 */
import {
  hospitableContactPropertyIds,
  stayPropertyForHospitableProperty,
} from '../../src/lib/market/hospitable-properties';
import { hospitableToken } from '../../src/lib/market/rate-publish';
import { parseHospitableReservation } from '../../src/lib/hospitable-financials';
import { isRiverComboPropertyId, isStayPropertyId, type StayPropertyId } from '../../src/lib/stay-properties';
import type { ReservationRecord, ReservationStatus } from './agent/types';
import type { SettingsEnv } from './kv';
import { kvGet, kvPut } from './kv-json';
import {
  createReservation,
  getAllReservations,
  updateReservation,
} from './reservations-store';

const RESERVATIONS_URL = 'https://public.api.hospitable.com/v2/reservations';
export const HOSPITABLE_STAYS_KEY = 'hospitable-stays-cache';

export type HospitableStayCacheRow = {
  hospitableId: string;
  propertyId: StayPropertyId;
  confirmationCode: string | null;
  checkIn: string;
  checkOut: string;
  status: string;
  guestName: string | null;
  hostRevenueCents: number | null;
};

export type HospitableStayCache = {
  syncedAt: string | null;
  stays: HospitableStayCacheRow[];
  error?: string;
};

export type HospitableReservationSyncResult = {
  ok: boolean;
  created: number;
  updated: number;
  datesCorrected: number;
  cancelled: number;
  skipped: number;
  stays: HospitableStayCacheRow[];
  error?: string;
};

export type HospitableSyncEnv = SettingsEnv & {
  HOSPITABLE_PAT?: string;
  HOSPITABLE_WRITE_TOKEN?: string;
};

function dayOffset(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function statusOf(raw: string): ReservationStatus {
  if (/cancel/i.test(raw)) return 'cancelled';
  if (/block/i.test(raw)) return 'blocked';
  if (/pending|inquiry/i.test(raw)) return 'pending';
  return 'confirmed';
}

function sourceOf(platformId: string | null): string {
  if (!platformId) return 'Hospitable';
  if (/^HM/i.test(platformId)) return 'Airbnb';
  return 'Hospitable';
}

async function fetchWindow(
  token: string,
  propertyIds: string[],
  dateQuery: 'checkin' | 'checkout',
): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (let page = 1; page <= 20; page += 1) {
    const params = new URLSearchParams();
    for (const id of propertyIds) params.append('properties[]', id);
    params.set('include', 'guest,properties,financials');
    params.set('per_page', '100');
    params.set('page', String(page));
    params.set('date_query', dateQuery);
    params.set('start_date', dayOffset(-90));
    params.set('end_date', dayOffset(540));
    const response = await fetch(`${RESERVATIONS_URL}?${params}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`Hospitable reservations could not be read (${response.status}).`);
    const payload = (await response.json().catch(() => null)) as {
      data?: unknown;
      meta?: { last_page?: unknown };
    } | null;
    const pageRows = Array.isArray(payload?.data) ? payload.data : [];
    rows.push(...pageRows);
    const last = payload?.meta?.last_page;
    if (typeof last === 'number' && page >= last) break;
    if (pageRows.length < 100) break;
  }
  return rows;
}

function cacheRow(raw: unknown): HospitableStayCacheRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = parseHospitableReservation(raw, (uuid) => {
    const stay = stayPropertyForHospitableProperty(uuid);
    if (stay === 'ranch' || stay === 'lindon' || stay === 'river') return stay;
    if (stay) return 'river';
    return null;
  });
  if (!parsed) return null;
  const record = raw as Record<string, unknown>;
  const uuids: string[] = [];
  const direct = typeof record.property_id === 'string' ? record.property_id : '';
  if (direct) uuids.push(direct);
  const property = record.property;
  if (property && typeof property === 'object' && typeof (property as { id?: unknown }).id === 'string') {
    uuids.push((property as { id: string }).id);
  }
  for (const key of ['properties', 'listings'] as const) {
    const list = record[key];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string') {
        uuids.push((item as { id: string }).id);
      }
    }
  }
  const mappedIds = uuids
    .map((uuid) => stayPropertyForHospitableProperty(uuid))
    .filter((id): id is StayPropertyId => id !== null);
  // A combo booking stays on the combo even if the payload also names a component or the whole house.
  const propertyId: StayPropertyId | null = mappedIds.find(isRiverComboPropertyId) ?? mappedIds[0] ?? null;
  if (!propertyId || !parsed.checkIn || !parsed.checkOut) return null;
  return {
    hospitableId: parsed.id,
    propertyId,
    confirmationCode: parsed.platformId,
    checkIn: parsed.checkIn,
    checkOut: parsed.checkOut,
    status: parsed.status,
    guestName: parsed.guestName ?? null,
    hostRevenueCents: parsed.grossCents,
  };
}

export async function loadHospitableStayCache(env: SettingsEnv): Promise<HospitableStayCache> {
  return kvGet<HospitableStayCache>(env, HOSPITABLE_STAYS_KEY, { syncedAt: null, stays: [] });
}

function findExisting(bookings: ReservationRecord[], row: HospitableStayCacheRow): ReservationRecord | undefined {
  const code = row.confirmationCode?.trim().toUpperCase();
  if (code) {
    const byCode = bookings.find((stay) => stay.confirmationCode?.trim().toUpperCase() === code);
    if (byCode) return byCode;
  }
  const byHospitable = bookings.find((stay) => stay.hospitableReservationId === row.hospitableId);
  if (byHospitable) return byHospitable;
  return bookings.find(
    (stay) =>
      stay.propertyId === row.propertyId &&
      stay.checkIn === row.checkIn &&
      stay.checkOut === row.checkOut &&
      stay.status !== 'cancelled',
  );
}

export async function syncHospitableReservations(env: HospitableSyncEnv): Promise<HospitableReservationSyncResult> {
  const token = hospitableToken(env);
  if (!token) {
    return {
      ok: false,
      created: 0,
      updated: 0,
      datesCorrected: 0,
      cancelled: 0,
      skipped: 0,
      stays: [],
      error: 'Hospitable is not connected, so reservations could not be read.',
    };
  }
  const propertyIds = hospitableContactPropertyIds();
  const raw = [...(await fetchWindow(token, propertyIds, 'checkin')), ...(await fetchWindow(token, propertyIds, 'checkout'))];
  const seen = new Set<string>();
  const stays: HospitableStayCacheRow[] = [];
  for (const row of raw) {
    const parsed = cacheRow(row);
    if (!parsed || seen.has(parsed.hospitableId)) continue;
    seen.add(parsed.hospitableId);
    stays.push(parsed);
  }
  await kvPut(env, HOSPITABLE_STAYS_KEY, { syncedAt: new Date().toISOString(), stays });

  const bookings = await getAllReservations(env, { reconciliation: true });
  let created = 0;
  let updated = 0;
  let datesCorrected = 0;
  let cancelled = 0;
  let skipped = 0;

  for (const row of stays) {
    if (!isStayPropertyId(row.propertyId)) {
      skipped += 1;
      continue;
    }
    const existing = findExisting(bookings, row);
    const nextStatus = statusOf(row.status);
    const expectedPayout =
      row.hostRevenueCents != null ? Math.round(row.hostRevenueCents) / 100 : undefined;
    if (!existing) {
      if (nextStatus === 'cancelled') {
        skipped += 1;
        continue;
      }
      const createdStay = await createReservation(env, {
        guestName: row.guestName || 'Guest',
        propertyId: row.propertyId,
        checkIn: row.checkIn,
        checkOut: row.checkOut,
        payout: 0,
        source: sourceOf(row.confirmationCode),
        status: nextStatus,
        confirmationCode: row.confirmationCode ?? undefined,
        hospitableReservationId: row.hospitableId,
        ...(row.hostRevenueCents != null ? { hospitableHostRevenueCents: row.hostRevenueCents } : {}),
        ...(expectedPayout !== undefined ? { expectedPayout } : {}),
      });
      bookings.push(createdStay);
      created += 1;
      continue;
    }

    const patch: Partial<ReservationRecord> = {};
    if (existing.propertyId !== row.propertyId) patch.propertyId = row.propertyId;
    if (existing.checkIn !== row.checkIn || existing.checkOut !== row.checkOut) {
      patch.checkIn = row.checkIn;
      patch.checkOut = row.checkOut;
      datesCorrected += 1;
    }
    if (row.confirmationCode && existing.confirmationCode !== row.confirmationCode) {
      patch.confirmationCode = row.confirmationCode;
    }
    if (row.guestName && existing.guestName !== row.guestName && existing.guestName !== 'Guest') {
      // Keep a saved guest name. iCal labels are often "Reserved".
    } else if (row.guestName && (!existing.guestName || existing.guestName === 'Reserved' || existing.guestName === 'Guest')) {
      patch.guestName = row.guestName;
    }
    if (existing.hospitableReservationId !== row.hospitableId) patch.hospitableReservationId = row.hospitableId;
    if (row.hostRevenueCents != null && existing.hospitableHostRevenueCents !== row.hostRevenueCents) {
      patch.hospitableHostRevenueCents = row.hostRevenueCents;
    }
    if (expectedPayout !== undefined && !existing.channelPayout && existing.expectedPayout !== expectedPayout) {
      patch.expectedPayout = expectedPayout;
    }
    if (existing.channelPayout) {
      patch.expectedPayout = existing.channelPayout.amountCents / 100;
    }
    if (nextStatus === 'cancelled' && existing.status !== 'cancelled') {
      patch.status = 'cancelled';
      cancelled += 1;
    }
    if (Object.keys(patch).length === 0) {
      skipped += 1;
      continue;
    }
    await updateReservation(env, existing.id, patch);
    Object.assign(existing, patch);
    updated += 1;
  }

  return { ok: true, created, updated, datesCorrected, cancelled, skipped, stays };
}

export type DateDiscrepancy = {
  type: 'date_mismatch' | 'hospitable_without_reservation' | 'unit_calendar';
  message: string;
  confirmationCode?: string;
  umlCheckIn?: string;
  umlCheckOut?: string;
  hospitableCheckIn?: string;
  hospitableCheckOut?: string;
  propertyId?: string;
};

export async function hospitableDateDiscrepancies(env: SettingsEnv): Promise<DateDiscrepancy[]> {
  const cache = await loadHospitableStayCache(env);
  const bookings = await getAllReservations(env, { reconciliation: true });
  const issues: DateDiscrepancy[] = [];
  for (const row of cache.stays) {
    if (/cancel/i.test(row.status)) continue;
    const code = row.confirmationCode?.trim().toUpperCase();
    const match = code
      ? bookings.find((stay) => stay.confirmationCode?.trim().toUpperCase() === code)
      : bookings.find((stay) => stay.hospitableReservationId === row.hospitableId);
    if (!match) {
      issues.push({
        type: row.propertyId.startsWith('river-') ? 'unit_calendar' : 'hospitable_without_reservation',
        message: `Hospitable stay ${code ?? row.hospitableId} (${row.propertyId} ${row.checkIn}–${row.checkOut}) is not in UML`,
        confirmationCode: code ?? undefined,
        hospitableCheckIn: row.checkIn,
        hospitableCheckOut: row.checkOut,
        propertyId: row.propertyId,
      });
      continue;
    }
    if (match.checkIn !== row.checkIn || match.checkOut !== row.checkOut) {
      issues.push({
        type: 'date_mismatch',
        message: `${match.guestName} ${code ?? match.id}: UML ${match.checkIn}–${match.checkOut} vs Hospitable ${row.checkIn}–${row.checkOut}`,
        confirmationCode: code ?? undefined,
        umlCheckIn: match.checkIn,
        umlCheckOut: match.checkOut,
        hospitableCheckIn: row.checkIn,
        hospitableCheckOut: row.checkOut,
        propertyId: match.propertyId,
      });
    }
    if (match.propertyId !== row.propertyId) {
      issues.push({
        type: 'unit_calendar',
        message: `${code ?? match.id} is on ${match.propertyId} in UML and ${row.propertyId} in Hospitable`,
        confirmationCode: code ?? undefined,
        propertyId: row.propertyId,
      });
    }
  }
  return issues;
}
