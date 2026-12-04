import { RESERVATIONS } from './data';
import { findSeedStay } from './reservation-match';
import { icalConfirmationCode, parseIcalSummary, resolveIcalSource } from './ical-summary';
import { newId } from './kv-json';
import type { SettingsEnv } from './kv';
import type { ICalEvent, PropertyId, ReservationRecord, ReservationStatus } from './agent/types';
import {
  getAllReservations,
  loadCustomReservations,
  loadReservationOverrides,
  persistReservationLists,
} from './reservations-store';
import { ensureTurnoverCleaningExpenses } from './expenses';

export interface IcalReservationSyncResult {
  created: number;
  updated: number;
  linkedToSeed: number;
  cancelled: number;
  /** Events that already match a stay and were not inserted as a second $0 row. */
  skipped: number;
  cleaningExpenses: number;
  /**
   * Why the turnover cleaning rows were not written, when they could not be. The bookings in the same
   * run were saved, so this is a partial success rather than a failed sync, and it has to be reported
   * as such: a background run that swallowed it would change the calendar and say nothing.
   */
  cleaningError?: string;
}

function findSeedIdByIcalUid(
  overrides: Record<string, Partial<ReservationRecord>>,
  uid: string,
): string | undefined {
  return Object.entries(overrides).find(([, o]) => o?.icalUid === uid)?.[0];
}

function findFuzzySeed(ev: ICalEvent, guestName: string) {
  if (!ev.propertyId) return undefined;
  return findSeedStay(ev.propertyId, guestName, ev.start, ev.end);
}

/** Apply Hospitable iCal events to the website reservation calendar. */
export async function syncReservationsFromIcal(
  env: SettingsEnv,
  events: ICalEvent[],
): Promise<IcalReservationSyncResult> {
  const stats: IcalReservationSyncResult = {
    created: 0,
    updated: 0,
    linkedToSeed: 0,
    cancelled: 0,
    skipped: 0,
    cleaningExpenses: 0,
  };

  const custom = await loadCustomReservations(env);
  const overrides = await loadReservationOverrides(env);
  const activeUids = new Set(events.map((e) => e.uid));

  for (const ev of events) {
    if (!ev.propertyId) continue;

    const { guestName, blocked } = parseIcalSummary(ev.summary, ev.description);
    const seedHint = findFuzzySeed(ev, guestName);
    const source = resolveIcalSource(ev.summary, ev.description, undefined, seedHint?.source);
    const status: ReservationStatus = blocked ? 'blocked' : 'confirmed';
    const calendarSource = (existingSource?: string, seedSource = seedHint?.source) =>
      resolveIcalSource(ev.summary, ev.description, existingSource, seedSource);
    const patch: Partial<ReservationRecord> = {
      guestName,
      propertyId: ev.propertyId,
      checkIn: ev.start,
      checkOut: ev.end,
      status,
      icalUid: ev.uid,
    };

    const customIdx = custom.findIndex((r) => r.icalUid === ev.uid);
    if (customIdx >= 0) {
      const prev = custom[customIdx]!;
      custom[customIdx] = {
        ...prev,
        ...patch,
        source: calendarSource(prev.source),
      };
      stats.updated++;
      continue;
    }

    const linkedSeedId = findSeedIdByIcalUid(overrides, ev.uid);
    if (linkedSeedId) {
      const seedRow = RESERVATIONS.find((r) => r.id === linkedSeedId);
      overrides[linkedSeedId] = {
        ...overrides[linkedSeedId],
        ...patch,
        source: calendarSource(overrides[linkedSeedId]?.source ?? seedRow?.source, seedRow?.source),
      };
      stats.updated++;
      continue;
    }

    const seedMatch = findFuzzySeed(ev, guestName);
    if (seedMatch) {
      overrides[seedMatch.id] = {
        ...overrides[seedMatch.id],
        ...patch,
        source: calendarSource(overrides[seedMatch.id]?.source ?? seedMatch.source, seedMatch.source),
      };
      stats.linkedToSeed++;
      continue;
    }

    const sameDates = custom.findIndex(
      (row) =>
        row.propertyId === ev.propertyId &&
        row.checkIn === ev.start &&
        row.checkOut === ev.end &&
        row.status !== 'cancelled',
    );
    const placeholder = source === 'Hospitable' || source === 'Calendar';
    if (sameDates >= 0) {
      const prev = custom[sameDates]!;
      custom[sameDates] = {
        ...prev,
        ...patch,
        source: calendarSource(prev.source),
        icalUid: prev.icalUid ?? ev.uid,
      };
      stats.updated++;
      continue;
    }

    const stayAlreadyStored =
      custom.some(
        (row) => row.propertyId === ev.propertyId && row.checkIn === ev.start && row.checkOut === ev.end,
      ) ||
      RESERVATIONS.some(
        (row) => row.propertyId === ev.propertyId && row.checkIn === ev.start && row.checkOut === ev.end,
      );
    if (placeholder && stayAlreadyStored) {
      stats.skipped++;
      continue;
    }

    // A date/name match is useful for deduping the calendar, not for assigning a payment ID to a saved stay.
    const code = !blocked ? icalConfirmationCode(ev.summary, ev.description, source) : undefined;
    custom.push({
      id: newId('res'),
      guestName,
      propertyId: ev.propertyId as PropertyId,
      checkIn: ev.start,
      checkOut: ev.end,
      // iCal describes nights. Its text cannot prove what a payment provider sent.
      payout: 0,
      source,
      ...(code ? { confirmationCode: code } : {}),
      status,
      icalUid: ev.uid,
      createdAt: new Date().toISOString(),
    });
    stats.created++;
  }

  for (let i = 0; i < custom.length; i++) {
    const r = custom[i]!;
    if (r.icalUid && !activeUids.has(r.icalUid) && r.status !== 'cancelled') {
      custom[i] = { ...r, status: 'cancelled' };
      stats.cancelled++;
    }
  }

  for (const [id, o] of Object.entries(overrides)) {
    if (o?.icalUid && !activeUids.has(o.icalUid) && o.status !== 'cancelled') {
      overrides[id] = { ...o, status: 'cancelled' };
      stats.cancelled++;
    }
  }

  await persistReservationLists(env, custom, overrides);

  const all = await getAllReservations(env);
  /*
   * The turnover cleaning expenses are derived from the stays that were just saved, so they run
   * *after* the bookings are already written. A failure here must not make the whole sync look
   * failed: the bookings did land, and a caller that treats this as "nothing happened" would be
   * wrong — in a background run the rejection is caught and swallowed, so the calendar would quietly
   * change with no report at all. The count is left as zero and the reason is carried instead.
   */
  try {
    stats.cleaningExpenses = await ensureTurnoverCleaningExpenses(env, all);
  } catch (err) {
    stats.cleaningError =
      err instanceof Error ? err.message : 'The turnover cleaning expenses could not be written.';
  }
  return stats;
}
