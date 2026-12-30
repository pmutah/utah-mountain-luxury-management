/**
 * Pull calendar-year Hospitable host revenue and keep it beside the bookings.
 *
 * The calendar sync writes nights and a zero payout. This asks the reservations endpoint for
 * `include=financials` across every check-in and checkout in the year, then stores
 * `financials.host.revenue`. It does not replace a verified channel payout.
 */
import { isRiverComboPropertyId } from '../../src/lib/stay-properties';
import { houseForHospitableProperty, hospitableContactPropertyIds, hospitablePropertyFor } from '../../src/lib/market/hospitable-properties';
import { hospitableToken } from '../../src/lib/market/rate-publish';
import {
  HOSPITABLE_MONEY_FIELD,
  HOSPITABLE_MONEY_INCLUDE,
  HOSPITABLE_PAYOUT_YEAR,
  HOSPITABLE_RESERVATIONS_URL,
  RANCH_HOSPITABLE_NOTE,
  dedupeHospitableStays,
  hospitableMoneySearch,
  hospitableYearWindows,
  parseHospitableReservation,
  type HospitableMoneyHouse,
  type HospitableMoneyStay,
  type HospitablePayoutSnapshot,
  type HospitableYearWindow,
} from '../../src/lib/hospitable-financials';
import type { ReservationRecord } from './agent/types';
import type { SettingsEnv } from './kv';
import { kvGet, kvPut } from './kv-json';
import { getAllReservations, updateReservations } from './reservations-store';

const SNAPSHOT_KEY = 'hospitable-payouts-2026';

export type HospitablePayoutEnv = SettingsEnv & {
  HOSPITABLE_PAT?: string;
  HOSPITABLE_WRITE_TOKEN?: string;
};

export type { HospitablePayoutSnapshot };

function emptySnapshot(error?: string): HospitablePayoutSnapshot {
  return {
    ok: !error,
    year: HOSPITABLE_PAYOUT_YEAR,
    syncedAt: null,
    endpoint: HOSPITABLE_RESERVATIONS_URL,
    include: HOSPITABLE_MONEY_INCLUDE,
    moneyField: HOSPITABLE_MONEY_FIELD,
    windows: hospitableYearWindows(HOSPITABLE_PAYOUT_YEAR),
    ranchInHospitable: false,
    ranchNote: RANCH_HOSPITABLE_NOTE,
    propertyCount: hospitableContactPropertyIds().length,
    reservations: 0,
    withMoney: 0,
    withoutMoney: 0,
    grossCents: 0,
    byHouse: {
      ranch: { reservations: 0, grossCents: 0 },
      lindon: { reservations: 0, grossCents: 0 },
      river: { reservations: 0, grossCents: 0 },
      unmapped: { reservations: 0, grossCents: 0 },
    },
    matchedBookings: 0,
    stays: [],
    ...(error ? { error } : {}),
  };
}

function tokenOf(env: HospitablePayoutEnv): string {
  return hospitableToken(env);
}

function houseOf(uuid: string, extra: ReadonlyMap<string, HospitableMoneyHouse>): HospitableMoneyHouse | null {
  const named = extra.get(uuid);
  if (named) return named;
  const house = houseForHospitableProperty(uuid);
  if (house === 'lindon' || house === 'river' || house === 'ranch') return house;
  return null;
}

type HospitableProperty = { id: string; name: string };

async function fetchProperties(token: string): Promise<HospitableProperty[]> {
  const found: HospitableProperty[] = [];
  for (let page = 1; page <= 10; page += 1) {
    const response = await fetch(`https://public.api.hospitable.com/v2/properties?per_page=100&page=${page}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`Hospitable properties could not be read (${response.status}).`);
    const payload = (await response.json().catch(() => null)) as {
      data?: unknown;
      meta?: { last_page?: unknown; lastPage?: unknown };
    } | null;
    const rows = Array.isArray(payload?.data) ? payload.data : [];
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const record = row as { id?: unknown; name?: unknown; public_name?: unknown; publicName?: unknown };
      const id = typeof record.id === 'string' ? record.id.trim() : '';
      const name = [record.name, record.public_name, record.publicName].find((value) => typeof value === 'string' && value.trim());
      if (id) found.push({ id, name: typeof name === 'string' ? name.trim() : '' });
    }
    const last = payload?.meta?.last_page ?? payload?.meta?.lastPage;
    if (typeof last === 'number' && page >= last) break;
    if (rows.length < 100) break;
  }
  return found;
}

/** A property this account did not have mapped, named as the Ranch House. */
function ranchIds(properties: readonly HospitableProperty[]): string[] {
  return properties
    .filter((property) => !houseForHospitableProperty(property.id) && /\branch\b/i.test(property.name))
    .map((property) => property.id);
}

async function fetchWindow(
  token: string,
  propertyIds: readonly string[],
  window: HospitableYearWindow,
  extra: ReadonlyMap<string, HospitableMoneyHouse>,
): Promise<HospitableMoneyStay[]> {
  const stays: HospitableMoneyStay[] = [];
  const houseFor = (uuid: string) => houseOf(uuid, extra);
  for (let page = 1; page <= 30; page += 1) {
    const query = hospitableMoneySearch(propertyIds, window, page);
    let response: Response;
    try {
      response = await fetch(`${HOSPITABLE_RESERVATIONS_URL}?${query}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Hospitable could not be reached.');
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        `Hospitable refused the financials read (${response.status}). The reservation list can still show guests. Rent is on include=financials and needs the financials:read scope.`,
      );
    }
    if (!response.ok) throw new Error(`Hospitable financials could not be read (${response.status}).`);
    const payload = (await response.json().catch(() => null)) as {
      data?: unknown;
      meta?: { last_page?: unknown; lastPage?: unknown };
    } | null;
    const rows = Array.isArray(payload?.data) ? payload.data : [];
    for (const row of rows) {
      const stay = parseHospitableReservation(row, houseFor);
      if (stay) stays.push(stay);
    }
    const last = payload?.meta?.last_page ?? payload?.meta?.lastPage;
    if (typeof last === 'number' && page >= last) break;
    if (rows.length < 100) break;
  }
  return stays;
}

function summarize(stays: readonly HospitableMoneyStay[], matchedBookings: number, syncedAt: string): HospitablePayoutSnapshot {
  const byHouse: HospitablePayoutSnapshot['byHouse'] = {
    ranch: { reservations: 0, grossCents: 0 },
    lindon: { reservations: 0, grossCents: 0 },
    river: { reservations: 0, grossCents: 0 },
    unmapped: { reservations: 0, grossCents: 0 },
  };
  let withMoney = 0;
  let withoutMoney = 0;
  let grossCents = 0;
  for (const stay of stays) {
    const bucket = stay.house === 'ranch' || stay.house === 'lindon' || stay.house === 'river' ? stay.house : 'unmapped';
    byHouse[bucket].reservations += 1;
    if (stay.grossCents == null) {
      withoutMoney += 1;
      continue;
    }
    withMoney += 1;
    if (/cancel/i.test(stay.status)) continue;
    byHouse[bucket].grossCents += stay.grossCents;
    grossCents += stay.grossCents;
  }
  return {
    ...emptySnapshot(),
    ok: true,
    syncedAt,
    reservations: stays.length,
    withMoney,
    withoutMoney,
    grossCents,
    byHouse,
    matchedBookings,
    stays: stays.map((stay) => ({ ...stay, platformId: null })),
  };
}

function sameStay(booking: ReservationRecord, stay: HospitableMoneyStay): boolean {
  const code = booking.confirmationCode?.trim().toUpperCase();
  const platform = stay.platformId?.trim().toUpperCase();
  if (code && platform && code === platform) return true;
  if (isRiverComboPropertyId(booking.propertyId) && booking.hospitableReservationId === stay.id) return true;
  return (
    booking.propertyId === stay.house &&
    booking.checkIn === stay.checkIn &&
    booking.checkOut === stay.checkOut &&
    booking.status !== 'cancelled'
  );
}

async function attachToBookings(env: SettingsEnv, stays: readonly HospitableMoneyStay[]): Promise<number> {
  const bookings = await getAllReservations(env);
  const patches: { id: string; patch: Partial<ReservationRecord> }[] = [];
  const used = new Set<string>();
  for (const stay of stays) {
    if (stay.grossCents == null) continue;
    const booking = bookings.find((row) => !used.has(row.id) && sameStay(row, stay));
    if (!booking) continue;
    if (booking.channelPayout) continue;
    used.add(booking.id);
    patches.push({
      id: booking.id,
      patch: {
        hospitableReservationId: stay.id,
        hospitableHostRevenueCents: stay.grossCents,
        ...(stay.guestTotalCents != null ? { hospitableGuestTotalCents: stay.guestTotalCents } : {}),
      },
    });
  }
  if (patches.length === 0) return 0;
  return updateReservations(env, patches);
}

export async function readHospitablePayouts(env: HospitablePayoutEnv): Promise<HospitablePayoutSnapshot> {
  const saved = await kvGet<HospitablePayoutSnapshot | null>(env, SNAPSHOT_KEY, null);
  return saved ?? emptySnapshot();
}

/** Read the whole payout year from Hospitable financials and store it. */
export async function syncHospitablePayouts(env: HospitablePayoutEnv): Promise<HospitablePayoutSnapshot> {
  const token = tokenOf(env);
  if (!token) {
    return emptySnapshot('Hospitable is not connected, so 2026 host revenue could not be read.');
  }
  try {
    const properties = await fetchProperties(token);
    const ranch = ranchIds(properties);
    const extra = new Map<string, HospitableMoneyHouse>(ranch.map((id) => [id, 'ranch']));
    const propertyIds = [...new Set([...hospitableContactPropertyIds(), ...ranch])];
    if (propertyIds.length === 0) return emptySnapshot(RANCH_HOSPITABLE_NOTE);
    const pulled: HospitableMoneyStay[] = [];
    for (const window of hospitableYearWindows(HOSPITABLE_PAYOUT_YEAR)) {
      pulled.push(...(await fetchWindow(token, propertyIds, window, extra)));
    }
    const stays = dedupeHospitableStays(pulled);
    const matchedBookings = await attachToBookings(env, stays);
    const snapshot = summarize(stays, matchedBookings, new Date().toISOString());
    const ranchProperty = hospitablePropertyFor('ranch');
    const ranchListed = ranchProperty != null && properties.some((property) => property.id === ranchProperty);
    snapshot.ranchInHospitable = ranch.length > 0 || ranchListed;
    if (snapshot.ranchInHospitable) {
      snapshot.ranchNote = 'The Ranch House is in this Hospitable account, so its 2026 host revenue is included with River and Lindon.';
    }
    if (snapshot.reservations > 0 && snapshot.withMoney === 0) {
      snapshot.error =
        'Hospitable returned the 2026 stays and omitted host revenue. The token can list reservations without the financials:read scope, and that read is what carries the rent.';
      snapshot.ok = false;
    }
    if (env.SETTINGS) await kvPut(env, SNAPSHOT_KEY, snapshot);
    return snapshot;
  } catch (err) {
    return emptySnapshot(err instanceof Error ? err.message : 'Hospitable financials could not be read.');
  }
}

