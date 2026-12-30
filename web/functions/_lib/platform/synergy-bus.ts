/**
 * Three-sided synergy bus.
 *
 * One SETTINGS key, `uml:synergyEvents`, holds the cascade log. A booking or
 * hold writes a single record that already contains all five downstream steps:
 * management, guest app, Nora, smart home, and marketing. Peripheral stores
 * are read for the live pulse and skipped when they cannot be read, so a
 * noisy device list cannot blank the booking alert.
 */

import { houseRollingUpCombos } from '../../../src/lib/stay-properties';
import { kvGet, kvPut, newId } from '../kv-json';
import type { SettingsEnv } from '../kv';
import { loadGovernanceState, toPublicSiteControl } from '../muse/governance';
import { getAllReservations } from '../reservations-store';
import { loadActiveHolds } from '../hold-store';
import { listSmartDevices } from '../smart-home';
import { listConciergeOrders } from '../concierge-purchasing';
import {
  assembleSynergyState,
  buildBookingCascadePlan,
  emptyHousePulse,
  isPortfolioProperty,
  isRiverWingScope,
  isSynergyTrigger,
  mountainDay,
  scrubSecrets,
  toPublicSynergyEvent,
  type BookingCascadePlan,
  type BookingSynergyInput,
  type HouseSynergyPulse,
  type MarketingAutonomy,
  type PortfolioPropertyId,
  type PublicSynergyEvent,
  type SourceHealth,
  type StorefrontPulse,
  type SynergyTrigger,
  type ThreeSidedSynergyState,
} from '../../../src/lib/master-control';

export const SYNERGY_EVENTS_KEY = 'uml:synergyEvents';

const MAX_EVENTS = 48;
const ESCALATION_KEYS = ['uml:noraEscalations', 'uml:agentEscalations'] as const;
const MARKETING_KEY = 'uml:marketingAutonomy';

export interface StoredSynergyEvent {
  id: string;
  at: string;
  kind: 'booking_cascade' | 'stay_lifecycle';
  trigger: SynergyTrigger;
  replayOf?: string;
  plan: BookingCascadePlan;
}

interface SynergyLog {
  events: StoredSynergyEvent[];
}

export type SynergyWrite =
  | { ok: true; event: StoredSynergyEvent }
  | { ok: false; error: string };

function isPlan(value: unknown): value is BookingCascadePlan {
  if (!value || typeof value !== 'object') return false;
  const plan = value as Partial<BookingCascadePlan>;
  return Boolean(
    typeof plan.bookingId === 'string' &&
      isPortfolioProperty(plan.propertyId) &&
      isRiverWingScope(plan.unitScope) &&
      Array.isArray(plan.steps) &&
      plan.steps.length === 5,
  );
}

function isStoredEvent(value: unknown): value is StoredSynergyEvent {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<StoredSynergyEvent>;
  return Boolean(
    typeof row.id === 'string' &&
      typeof row.at === 'string' &&
      (row.kind === 'booking_cascade' || row.kind === 'stay_lifecycle') &&
      isSynergyTrigger(row.trigger) &&
      isPlan(row.plan),
  );
}

async function readLog(env: SettingsEnv): Promise<SynergyLog> {
  const stored = await kvGet<SynergyLog | StoredSynergyEvent[] | null>(env, SYNERGY_EVENTS_KEY, { events: [] });
  const rows = Array.isArray(stored) ? stored : stored?.events;
  if (!Array.isArray(rows)) return { events: [] };
  return { events: rows.filter(isStoredEvent) };
}

async function writeLog(env: SettingsEnv, events: StoredSynergyEvent[]): Promise<void> {
  await kvPut(env, SYNERGY_EVENTS_KEY, { events: events.slice(-MAX_EVENTS) });
}

function publicEvent(event: StoredSynergyEvent): PublicSynergyEvent {
  return scrubSecrets(toPublicSynergyEvent(event));
}

function withoutSecondCount(plan: BookingCascadePlan, trigger: SynergyTrigger): BookingCascadePlan {
  const [management, guest, nora, home, marketing] = plan.steps;
  return {
    ...plan,
    trigger,
    steps: [
      management,
      guest,
      nora,
      home,
      {
        ...marketing,
        countsAsBooking: false,
        summary: 'Dates stay out of vacancy-gap ads. This ping does not add another ROI booking.',
      },
    ],
  };
}

async function appendEvent(env: SettingsEnv, event: StoredSynergyEvent): Promise<StoredSynergyEvent> {
  const log = await readLog(env);
  const clean = scrubSecrets(event);
  await writeLog(env, [...log.events, clean]);
  return clean;
}

/** Compute the five-step cascade and store it as one record. */
export async function emitBookingSynergy(env: SettingsEnv, input: BookingSynergyInput): Promise<SynergyWrite> {
  const built = buildBookingCascadePlan(input);
  if (!built.ok) return built;
  const trigger = built.plan.trigger;
  const event: StoredSynergyEvent = {
    id: newId('syn'),
    at: new Date().toISOString(),
    kind: trigger === 'stay_lifecycle' ? 'stay_lifecycle' : 'booking_cascade',
    trigger,
    plan: trigger === 'replay' || trigger === 'stay_lifecycle' ? withoutSecondCount(built.plan, trigger) : built.plan,
  };
  return { ok: true, event: await appendEvent(env, event) };
}

/** Play a stored cascade again without counting it as a second booking. */
export async function replaySynergyEvent(env: SettingsEnv, eventId: string): Promise<SynergyWrite> {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(eventId)) {
    return { ok: false, error: 'That synergy event is not on the bus.' };
  }
  const log = await readLog(env);
  const found = log.events.find((event) => event.id === eventId);
  if (!found) return { ok: false, error: 'That synergy event is not on the bus.' };
  const event: StoredSynergyEvent = {
    id: newId('syn'),
    at: new Date().toISOString(),
    kind: found.kind,
    trigger: 'replay',
    replayOf: found.id,
    plan: withoutSecondCount(found.plan, 'replay'),
  };
  return { ok: true, event: await appendEvent(env, event) };
}

async function soft<T>(read: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false }> {
  try {
    return { ok: true, value: await read() };
  } catch {
    return { ok: false };
  }
}

function centsFromPayout(payout: unknown): number {
  if (typeof payout !== 'number' || !Number.isFinite(payout) || payout <= 0) return 0;
  return Math.round(payout * 100);
}

function bumpBookings(
  houses: Record<PortfolioPropertyId, HouseSynergyPulse>,
  rows: readonly { propertyId?: string; checkIn?: string; checkOut?: string; status?: string; payout?: number }[],
  today: string,
): void {
  for (const row of rows) {
    const id = typeof row.propertyId === 'string' ? houseRollingUpCombos(row.propertyId) : row.propertyId;
    if (!isPortfolioProperty(id)) continue;
    if (row.status === 'cancelled') continue;
    if (!row.checkIn || !row.checkOut || row.checkOut <= today) continue;
    const house = houses[id];
    house.liveBookings += 1;
    house.bookedAheadCents += centsFromPayout(row.payout);
    if (row.checkIn <= today && today < row.checkOut) house.activeStays += 1;
  }
}

function autonomyOf(value: unknown, attributed: number): { autonomy: MarketingAutonomy; spendCapUsd: number | null; roas: number | null } {
  const row = value && typeof value === 'object' ? (value as { autonomy?: unknown; spendCapUsd?: unknown; roas?: unknown }) : {};
  const named = row.autonomy;
  const autonomy: MarketingAutonomy =
    named === 'autonomous' || named === 'capped' || named === 'paused' || named === 'idle'
      ? named
      : attributed > 0
        ? 'autonomous'
        : 'idle';
  const spendCapUsd = typeof row.spendCapUsd === 'number' && Number.isFinite(row.spendCapUsd) && row.spendCapUsd >= 0 ? row.spendCapUsd : null;
  const roas = typeof row.roas === 'number' && Number.isFinite(row.roas) ? row.roas : null;
  return { autonomy, spendCapUsd, roas };
}

function countEscalations(value: unknown): { byHouse: Record<PortfolioPropertyId, number>; shared: number } {
  const byHouse: Record<PortfolioPropertyId, number> = { river: 0, ranch: 0, lindon: 0 };
  let shared = 0;
  if (!Array.isArray(value)) return { byHouse, shared };
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const row = item as { status?: unknown; propertyId?: unknown };
    const status = typeof row.status === 'string' ? row.status : 'open';
    if (status === 'closed' || status === 'resolved') continue;
    if (isPortfolioProperty(row.propertyId)) byHouse[row.propertyId] += 1;
    else shared += 1;
  }
  return { byHouse, shared };
}

function storefrontFrom(value: Awaited<ReturnType<typeof loadGovernanceState>> | null): StorefrontPulse {
  if (!value) {
    return {
      readable: false,
      governanceVersion: 0,
      updatedAt: null,
      activeFeatureFlags: [],
      gateMode: null,
      loopIntensity: null,
      loopStatus: null,
      pricingMode: null,
      directPromoPct: null,
    };
  }
  const pub = toPublicSiteControl(value);
  const flags = Object.entries(pub.liveFlags)
    .filter(([id, on]) => on === true && /^[a-z0-9-]{1,80}$/.test(id))
    .map(([id]) => id)
    .sort();
  const pricing = value.pricingPolicy?.dynamicPricingMode;
  return {
    readable: true,
    governanceVersion: pub.version > 0 ? pub.version : 0,
    updatedAt: typeof pub.updatedAt === 'string' ? pub.updatedAt : null,
    activeFeatureFlags: flags,
    gateMode: value.gateMode === 'muse_amanda_required' || value.gateMode === 'auto_with_veto' ? value.gateMode : null,
    loopIntensity: value.loop?.intensity ?? null,
    loopStatus: value.loop?.status ?? null,
    pricingMode: pricing === 'shadow' || pricing === 'approved-only' || pricing === 'paused' ? pricing : null,
    directPromoPct: typeof value.pricingPolicy?.directPromoPct === 'number' ? value.pricingPolicy.directPromoPct : null,
  };
}

function applyEvents(houses: Record<PortfolioPropertyId, HouseSynergyPulse>, events: readonly StoredSynergyEvent[]): void {
  for (const event of events) {
    const house = houses[event.plan.propertyId];
    if (!house) continue;
    const marketing = event.plan.steps[4];
    if (marketing?.countsAsBooking) {
      house.attributedBookings += 1;
      house.vacancyNights += marketing.removedFromVacancyAds?.length ?? 0;
      house.readinessJobs += 1;
    } else if (event.trigger === 'stay_lifecycle') {
      house.readinessJobs += 1;
    }
  }
}

/** Live pulse across the public site, master control, and the guest app. */
export async function getThreeSidedSynergyState(env: SettingsEnv, now = new Date()): Promise<ThreeSidedSynergyState> {
  const today = mountainDay(now);
  const log = await readLog(env);
  const [governance, reservations, holds, devices, orders, marketingRecord, escalationsA, escalationsB] = await Promise.all([
    soft(() => loadGovernanceState(env)),
    soft(() => getAllReservations(env)),
    soft(() => loadActiveHolds(env, now)),
    soft(() => listSmartDevices(env)),
    soft(() => listConciergeOrders(env)),
    soft(() => kvGet<unknown>(env, MARKETING_KEY, null)),
    soft(() => kvGet<unknown>(env, ESCALATION_KEYS[0], [])),
    soft(() => kvGet<unknown>(env, ESCALATION_KEYS[1], [])),
  ]);

  const houses: Record<PortfolioPropertyId, HouseSynergyPulse> = {
    river: emptyHousePulse(),
    ranch: emptyHousePulse(),
    lindon: emptyHousePulse(),
  };

  if (reservations.ok) bumpBookings(houses, reservations.value, today);
  if (holds.ok) {
    for (const hold of holds.value) {
      if (isPortfolioProperty(hold.propertyId)) houses[hold.propertyId].holds += 1;
    }
  }
  if (devices.ok) {
    for (const device of devices.value) {
      if (isPortfolioProperty(device.propertyId)) houses[device.propertyId].devices += 1;
    }
  }
  if (orders.ok) {
    for (const order of orders.value) {
      if (isPortfolioProperty(order.propertyId)) houses[order.propertyId].orders += 1;
    }
  }

  let sharedEscalations = 0;
  const escalationReads = [escalationsA, escalationsB];
  const escalationsReadable = escalationReads.every((read) => read.ok);
  if (escalationsReadable) {
    for (const read of escalationReads) {
      if (!read.ok) continue;
      const counted = countEscalations(read.value);
      sharedEscalations += counted.shared;
      for (const id of ['river', 'ranch', 'lindon'] as const) houses[id].escalations += counted.byHouse[id];
    }
  }

  applyEvents(houses, log.events);
  const attributed = houses.river.attributedBookings + houses.ranch.attributedBookings + houses.lindon.attributedBookings;
  const marketing = autonomyOf(marketingRecord.ok ? marketingRecord.value : null, attributed);
  const sources: SourceHealth = {
    bookings: reservations.ok,
    orders: orders.ok,
    devices: devices.ok,
    escalations: escalationsReadable,
  };

  const recentEvents = [...log.events]
    .reverse()
    .slice(0, 12)
    .map((event) => publicEvent(event));

  return scrubSecrets(
    assembleSynergyState({
      generatedAt: now.toISOString(),
      mountainDay: today,
      storefront: storefrontFrom(governance.ok ? governance.value : null),
      houses,
      recentEvents,
      marketingAutonomy: marketing.autonomy,
      spendCapUsd: marketing.spendCapUsd,
      roas: marketing.roas,
      sources,
      sharedEscalations,
    }),
  );
}
