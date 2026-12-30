/**
 * Direct vs OTA channel attribution.
 *
 * Read-only. Scores confirmed reservations already on the ledger. It does not
 * write a reservation, a payout, or a rate.
 *
 * Host payout on this dashboard is the money the house kept. Airbnb's host-only
 * fee is 15.5% of the guest price (keep 84.5%). VRBO is 5% plus 3% processing
 * (keep 92%). A direct stay has no platform fee. When the guest total was
 * recorded, the fee is guest total minus payout. Otherwise the fee is estimated
 * from the payout and the keep rate. A payout with `channelPayoutPending` is
 * left out of received revenue, ADR, RevPAR, and every fee figure.
 *
 * Partner scope: `hideLindon` removes Lindon from houses, dollars, guests, and
 * gaps even when `allowedHouses` still lists it.
 */

import type { Reservation } from './api';
import { addDays, isRealDay } from './market/dates';
import { riverSeasonOn } from './market/seasons';
import { AIRBNB_KEEP, VRBO_KEEP } from './revenue-goals';
import { isRiverUnitId, RIVER_UNIT_DETAIL, RIVER_UNITS, type RiverUnitId } from './river-units';
import { houseRollingUpCombos, riverCombo } from './stay-properties';

export const ATTRIBUTION_CHANNELS = ['direct', 'airbnb', 'vrbo', 'hospitable_other'] as const;
export type AttributionChannel = (typeof ATTRIBUTION_CHANNELS)[number];

export const ATTRIBUTION_HOUSES = ['ranch', 'lindon', 'river'] as const;
export type AttributionHouse = (typeof ATTRIBUTION_HOUSES)[number];

/** First night the River House can be sold. Matches report.ts `RIVER_OPEN_MONTH`. */
export const RIVER_FIRST_NIGHT = '2026-11-01';

/** Share of received Airbnb and VRBO fees the conversion question prices. */
export const DIRECT_CONVERSION_SHARE = 0.2;

export const AIRBNB_KEEP_BPS = Math.round(AIRBNB_KEEP * 10000);
export const AIRBNB_FEE_BPS = 10000 - AIRBNB_KEEP_BPS;
export const VRBO_KEEP_BPS = Math.round(VRBO_KEEP * 10000);
export const VRBO_FEE_BPS = 10000 - VRBO_KEEP_BPS;

const MAX_STAY_NIGHTS = 366;
const DEFAULT_HORIZON_DAYS = 120;
const MAX_GAP_OFFER_NIGHTS = 14;
const MIN_GAP_NIGHTS = 2;
const MAX_GAPS = 12;
const MAX_REPEAT_CARDS = 8;

const CHANNEL_LABEL: Record<AttributionChannel, string> = {
  direct: 'Direct',
  airbnb: 'Airbnb',
  vrbo: 'VRBO',
  hospitable_other: 'Hospitable other',
};

const HOUSE_LABEL: Record<AttributionHouse, string> = {
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  river: 'River House',
};

const EXCLUDED_STATUS = new Set([
  'cancelled',
  'canceled',
  'blocked',
  'declined',
  'inquiry',
  'requested',
  'request',
  'pending',
  'hold',
  'held',
  'expired',
  'draft',
]);

const usdFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export type CommissionBasis = 'recorded' | 'estimated' | 'mixed' | 'withheld' | 'none';

export type CommissionLedger = {
  /** Null when the fee is unknown. Zero means the fee is known to be zero. */
  amount: number | null;
  basis: CommissionBasis;
  recorded: number;
  estimated: number;
  withheldStays: number;
};

export type ChannelMixRow = {
  channel: AttributionChannel;
  label: string;
  stays: number;
  bookedNights: number;
  receivedStays: number;
  receivedNights: number;
  receivedRevenue: number;
  pendingStays: number;
  pendingNights: number;
  /** Positive payout figures on pending stays. Excluded from received revenue. */
  pendingQuotedExcluded: number;
  pendingUnpricedStays: number;
  unreadablePayoutStays: number;
  averageLos: number | null;
  adr: number | null;
  /** Share of portfolio received revenue. Null when nothing was received. */
  revenueShare: number | null;
  commissionPaid: CommissionLedger;
  /** Airbnb host fee this direct payout would have paid. Zero on OTA rows. */
  estimatedCommissionSaved: number;
};

export type YieldProduct = 'whole-house' | RiverUnitId;

export type WingYieldRow = {
  product: YieldProduct | 'modular';
  label: string;
  stays: number;
  nights: number;
  unitNights: number;
  receivedRevenue: number;
  pendingStays: number;
  adr: number | null;
  yieldPerUnitNight: number | null;
};

export type RiverWingReport = {
  whole: WingYieldRow;
  wings: WingYieldRow[];
  modular: WingYieldRow;
};

export type RepeatGuestCard = {
  name: string;
  stays: number;
  nights: number;
  receivedRevenue: number;
  houses: AttributionHouse[];
  lastCheckIn: string;
};

export type ShoulderGap = {
  house: AttributionHouse;
  product: YieldProduct;
  label: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  openRunNights: number;
  payback: number | null;
  paybackBasis: 'received-adr' | 'withheld';
  adrUsed: number | null;
  rateSource: string | null;
};

export type WaterfallTone = 'gross' | 'fee' | 'kept' | 'direct' | 'avoided';

export type WaterfallBar = {
  id: string;
  label: string;
  /** Signed dollars. Fee columns are negative. */
  amount: number;
  /** Bottom of the column in dollars. */
  floating: number;
  span: number;
  tone: WaterfallTone;
};

export type AttributionRecommendation = {
  id: string;
  severity: 'act' | 'watch' | 'note';
  title: string;
  detail: string;
  /** Null when a dollar figure would be invented. */
  dollars: number | null;
  house?: AttributionHouse;
  checkIn?: string;
  checkOut?: string;
};

export type ShiftTwenty = {
  share: typeof DIRECT_CONVERSION_SHARE;
  /** Fee on 20% of known Airbnb and VRBO fees inside the window. */
  windowRecoveryAtGuestPrice: number;
  /** Same dollars. The guest keeps them when direct is priced at host net. */
  windowGuestSavingsAtHostNet: number;
  /** Present only when the window itself covers at least 365 days. */
  annualizedRecoveryAtGuestPrice: number | null;
  annualizedBecause: 'window-covers-365-days' | 'not-a-year';
  airbnbFee: number;
  vrboFee: number;
  note: string;
};

export type DirectAttribution = {
  houses: AttributionHouse[];
  hideLindon: boolean;
  window: { start: string | null; end: string | null; days: number; asOf: string | null };
  stays: number;
  bookedNights: number;
  receivedRevenue: number;
  pendingStays: number;
  pendingNights: number;
  pendingQuotedExcluded: number;
  pendingUnpricedStays: number;
  unreadablePayoutStays: number;
  averageLos: number | null;
  adr: number | null;
  revpar: number | null;
  availableNights: number;
  /** One house per night. River wings are not extra inventory. */
  inventoryBasis: string;
  repeatGuestCount: number;
  repeatGuestRate: number | null;
  repeatStayShare: number | null;
  averageRepeatLtv: number | null;
  repeatGuests: RepeatGuestCard[];
  channels: ChannelMixRow[];
  waterfall: WaterfallBar[];
  riverWings: RiverWingReport;
  shoulderGaps: ShoulderGap[];
  shift20: ShiftTwenty;
  recommendations: AttributionRecommendation[];
};

export type AttributionScope = {
  /** Null or omitted means every house. An empty list means none. */
  allowedHouses?: readonly string[] | null;
  /** Drops Lindon after `allowedHouses`, including when Lindon was allowed. */
  hideLindon?: boolean;
  /** YYYY-MM-DD. Upcoming gaps are scored from this morning. */
  asOf?: string;
  /** Inclusive check-in window start. Defaults to the earliest scored check-in. */
  start?: string;
  /** Exclusive check-in window end. Defaults to the latest scored checkout. */
  end?: string;
  horizonDays?: number;
};

type RateBin = { cents: number; nights: number };
type LabeledRate = { label: string; bin: RateBin };

type ChannelAcc = {
  channel: AttributionChannel;
  stays: number;
  bookedNights: number;
  receivedStays: number;
  receivedNights: number;
  receivedCents: number;
  pendingStays: number;
  pendingNights: number;
  pendingQuotedCents: number;
  pendingUnpricedStays: number;
  unreadablePayoutStays: number;
  recordedFeeCents: number;
  estimatedFeeCents: number;
  recordedFeeStays: number;
  estimatedFeeStays: number;
  withheldFeeStays: number;
  savedFeeCents: number;
};

type WingAcc = {
  product: WingYieldRow['product'];
  label: string;
  stays: number;
  nights: number;
  unitNights: number;
  receivedNights: number;
  receivedCents: number;
  pendingStays: number;
};

type GuestAcc = {
  name: string;
  stays: number;
  nights: number;
  receivedCents: number;
  houses: Set<AttributionHouse>;
  lastCheckIn: string;
};

type ScoredStay = {
  stay: Reservation;
  house: AttributionHouse;
  channel: AttributionChannel;
  nights: number;
  pending: boolean;
  payoutCents: number | null;
  guestCents: number | null;
};

export function classifyStayChannel(source: string | undefined | null): AttributionChannel {
  const label = typeof source === 'string' ? source.trim() : '';
  if (/\bairbnb\b/i.test(label)) return 'airbnb';
  if (/\b(?:vrbo|home[\s-]?away)\b/i.test(label)) return 'vrbo';
  if (/\b(?:hospitable|booking\.?\s*com|booking_com|expedia)\b/i.test(label)) return 'hospitable_other';
  if (/^calendar$/i.test(label)) return 'hospitable_other';
  return 'direct';
}

/** A blank status is a confirmed stay. Cancellations, blocks, and requests are not. */
export function isConfirmedStay(status: string | undefined | null): boolean {
  const value = typeof status === 'string' ? status.trim().toLowerCase() : '';
  if (!value) return true;
  return !EXCLUDED_STATUS.has(value);
}

/** Shoulder follows the River rate card, including on Ranch and Lindon nights. */
export function isShoulderNight(iso: string): boolean {
  if (!isRealDay(iso)) return false;
  const season = riverSeasonOn(iso);
  return season.name === 'Shoulder' && !season.holiday;
}

export function attributeChannels(
  reservations: readonly Reservation[],
  scope: AttributionScope = {},
): DirectAttribution {
  const houses = visibleHouses(scope);
  const houseSet = new Set<string>(houses);
  const hideLindon = scope.hideLindon === true;
  const asOf = realDayOrNull(scope.asOf);
  const horizonDays = clampHorizon(scope.horizonDays);

  const scored: ScoredStay[] = [];
  for (const stay of reservations) {
    if (!isConfirmedStay(stay.status)) continue;
    const house = houseRollingUpCombos(stay.propertyId);
    if (!isAttributionHouse(house) || !houseSet.has(house)) continue;
    const nights = stayLength(stay.checkIn, stay.checkOut);
    if (nights == null) continue;
    scored.push({
      stay,
      house,
      channel: classifyStayChannel(stay.source),
      nights,
      pending: stay.channelPayoutPending === true,
      payoutCents: readCents(stay.payout),
      guestCents: readCents(stay.guestTotal),
    });
  }

  const reportWindow = { ...resolveWindow(scored, scope.start, scope.end), asOf };
  const moneyStays = scored.filter((row) => inWindow(row.stay.checkIn, reportWindow.start, reportWindow.end));

  const channels = new Map<AttributionChannel, ChannelAcc>(ATTRIBUTION_CHANNELS.map((channel) => [channel, emptyChannel(channel)]));
  const guests = new Map<string, GuestAcc>();
  const houseRates = new Map<AttributionHouse, { direct: RateBin; any: RateBin }>();
  const wholeRates: { direct: RateBin; any: RateBin } = { direct: emptyRate(), any: emptyRate() };
  const modularRates: { direct: RateBin; any: RateBin } = { direct: emptyRate(), any: emptyRate() };
  const unitRates = new Map<RiverUnitId, { direct: RateBin; any: RateBin }>();
  for (const house of houses) houseRates.set(house, { direct: emptyRate(), any: emptyRate() });
  for (const unit of RIVER_UNITS) unitRates.set(unit, { direct: emptyRate(), any: emptyRate() });

  const wholeAcc = emptyWing('whole-house', 'Whole River House');
  const modularAcc = emptyWing('modular', 'River wings');
  const unitAcc = new Map<RiverUnitId, WingAcc>();
  for (const unit of RIVER_UNIT_DETAIL) unitAcc.set(unit.id, emptyWing(unit.id, unit.name));

  let stays = 0;
  let bookedNights = 0;
  let receivedCents = 0;
  let receivedNights = 0;
  let pendingStays = 0;
  let pendingNights = 0;
  let pendingQuotedCents = 0;
  let pendingUnpricedStays = 0;
  let unreadablePayoutStays = 0;

  for (const row of moneyStays) {
    const channel = channels.get(row.channel)!;
    stays += 1;
    bookedNights += row.nights;
    channel.stays += 1;
    channel.bookedNights += row.nights;
    rememberGuest(guests, row);

    if (row.pending) {
      pendingStays += 1;
      pendingNights += row.nights;
      channel.pendingStays += 1;
      channel.pendingNights += row.nights;
      if (row.payoutCents != null && row.payoutCents > 0) {
        pendingQuotedCents += row.payoutCents;
        channel.pendingQuotedCents += row.payoutCents;
      } else {
        pendingUnpricedStays += 1;
        channel.pendingUnpricedStays += 1;
      }
      applyRiver(row, null, wholeAcc, modularAcc, unitAcc);
      continue;
    }

    if (row.payoutCents == null) {
      unreadablePayoutStays += 1;
      channel.unreadablePayoutStays += 1;
      if (row.channel !== 'direct') channel.withheldFeeStays += 1;
      applyRiver(row, null, wholeAcc, modularAcc, unitAcc);
      continue;
    }

    receivedCents += row.payoutCents;
    receivedNights += row.nights;
    channel.receivedStays += 1;
    channel.receivedNights += row.nights;
    channel.receivedCents += row.payoutCents;
    applyFee(channel, row);
    applyRates(row, houseRates, wholeRates, modularRates, unitRates);
    applyRiver(row, row.payoutCents, wholeAcc, modularAcc, unitAcc);
  }

  const channelRows = ATTRIBUTION_CHANNELS.map((channel) => finishChannel(channels.get(channel)!, receivedCents));
  const riverWings: RiverWingReport = {
    whole: finishWing(wholeAcc),
    wings: RIVER_UNITS.map((unit) => finishWing(unitAcc.get(unit)!)),
    modular: finishWing(modularAcc),
  };
  const repeat = finishRepeat(guests, stays);
  const availableNights = countAvailable(houses, reportWindow.start, reportWindow.end);
  const knownAirbnbFee = (channels.get('airbnb')!.recordedFeeCents + channels.get('airbnb')!.estimatedFeeCents);
  const knownVrboFee = (channels.get('vrbo')!.recordedFeeCents + channels.get('vrbo')!.estimatedFeeCents);
  const shift20 = finishShift(knownAirbnbFee, knownVrboFee, reportWindow.days);
  const waterfall = buildWaterfall({
    otaReceivedCents:
      channels.get('airbnb')!.receivedCents +
      channels.get('vrbo')!.receivedCents +
      channels.get('hospitable_other')!.receivedCents,
    airbnbFeeCents: knownAirbnbFee,
    vrboFeeCents: knownVrboFee,
    otherFeeCents:
      channels.get('hospitable_other')!.recordedFeeCents + channels.get('hospitable_other')!.estimatedFeeCents,
    directReceivedCents: channels.get('direct')!.receivedCents,
    directAvoidedCents: channels.get('direct')!.savedFeeCents,
  });
  const shoulderGaps = findShoulderGaps({
    stays: scored,
    houses,
    asOf,
    horizonDays,
    houseRates,
    wholeRates,
    modularRates,
    unitRates,
  });
  const recommendations = buildRecommendations({
    pendingStays,
    shift20,
    shoulderGaps,
    riverWings,
    repeat,
  });

  return {
    houses,
    hideLindon,
    window: reportWindow,
    stays,
    bookedNights,
    receivedRevenue: usd(receivedCents),
    pendingStays,
    pendingNights,
    pendingQuotedExcluded: usd(pendingQuotedCents),
    pendingUnpricedStays,
    unreadablePayoutStays,
    averageLos: average(bookedNights, stays, 2),
    adr: perNight(receivedCents, receivedNights),
    revpar: availableNights > 0 ? perNight(receivedCents, availableNights) : null,
    availableNights,
    inventoryBasis:
      'Each visible house counts as one rentable unit per night. River wings are scored on their own strip and are not extra RevPAR inventory. River nights before 2026-11-01 are outside inventory.',
    repeatGuestCount: repeat.count,
    repeatGuestRate: repeat.rate,
    repeatStayShare: repeat.share,
    averageRepeatLtv: repeat.averageLtv,
    repeatGuests: repeat.cards,
    channels: channelRows,
    waterfall,
    riverWings,
    shoulderGaps,
    shift20,
    recommendations,
  };
}

export function visibleHouses(scope: AttributionScope): AttributionHouse[] {
  const allow = scope.allowedHouses;
  const listed = allow == null ? [...ATTRIBUTION_HOUSES] : ATTRIBUTION_HOUSES.filter((house) => allow.includes(house));
  if (scope.hideLindon) return listed.filter((house) => house !== 'lindon');
  return [...listed];
}

function isAttributionHouse(value: string): value is AttributionHouse {
  return (ATTRIBUTION_HOUSES as readonly string[]).includes(value);
}

function realDayOrNull(value: string | undefined): string | null {
  return value && isRealDay(value) ? value : null;
}

function clampHorizon(value: number | undefined): number {
  if (value == null || !Number.isFinite(value)) return DEFAULT_HORIZON_DAYS;
  return Math.min(366, Math.max(1, Math.round(value)));
}

function stayLength(checkIn: string, checkOut: string): number | null {
  if (!isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) return null;
  const nights = Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86_400_000);
  if (!Number.isSafeInteger(nights) || nights <= 0 || nights > MAX_STAY_NIGHTS) return null;
  return nights;
}

function readCents(value: number | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const cents = Math.round((value + Number.EPSILON) * 100);
  if (!Number.isSafeInteger(cents)) return null;
  return cents;
}

function usd(cents: number): number {
  return cents / 100;
}

function formatUsd(cents: number): string {
  return usdFormat.format(cents / 100);
}

function perNight(cents: number, nights: number): number | null {
  if (nights <= 0) return null;
  return usd(Math.round(cents / nights));
}

function average(numerator: number, denominator: number, places: number): number | null {
  if (denominator <= 0) return null;
  const scale = 10 ** places;
  return Math.round((numerator / denominator) * scale) / scale;
}

function ratio(part: number, whole: number): number | null {
  if (whole <= 0) return null;
  return Math.round((part / whole) * 10000) / 10000;
}

function emptyRate(): RateBin {
  return { cents: 0, nights: 0 };
}

function emptyChannel(channel: AttributionChannel): ChannelAcc {
  return {
    channel,
    stays: 0,
    bookedNights: 0,
    receivedStays: 0,
    receivedNights: 0,
    receivedCents: 0,
    pendingStays: 0,
    pendingNights: 0,
    pendingQuotedCents: 0,
    pendingUnpricedStays: 0,
    unreadablePayoutStays: 0,
    recordedFeeCents: 0,
    estimatedFeeCents: 0,
    recordedFeeStays: 0,
    estimatedFeeStays: 0,
    withheldFeeStays: 0,
    savedFeeCents: 0,
  };
}

function emptyWing(product: WingYieldRow['product'], label: string): WingAcc {
  return {
    product,
    label,
    stays: 0,
    nights: 0,
    unitNights: 0,
    receivedNights: 0,
    receivedCents: 0,
    pendingStays: 0,
  };
}

function resolveWindow(
  stays: readonly ScoredStay[],
  start: string | undefined,
  end: string | undefined,
): { start: string | null; end: string | null; days: number } {
  const explicitStart = realDayOrNull(start);
  const explicitEnd = realDayOrNull(end);
  let resolvedStart = explicitStart;
  let resolvedEnd = explicitEnd;
  if (!resolvedStart || !resolvedEnd || resolvedEnd <= resolvedStart) {
    resolvedStart = null;
    resolvedEnd = null;
    for (const row of stays) {
      if (!resolvedStart || row.stay.checkIn < resolvedStart) resolvedStart = row.stay.checkIn;
      if (!resolvedEnd || row.stay.checkOut > resolvedEnd) resolvedEnd = row.stay.checkOut;
    }
  }
  const days = resolvedStart && resolvedEnd ? nightsBetween(resolvedStart, resolvedEnd).length : 0;
  return { start: resolvedStart, end: resolvedEnd, days };
}

function inWindow(checkIn: string, start: string | null, end: string | null): boolean {
  if (!start || !end) return false;
  return checkIn >= start && checkIn < end;
}

function nightsBetween(start: string, end: string): string[] {
  const nights: string[] = [];
  if (!isRealDay(start) || !isRealDay(end) || end <= start) return nights;
  let cursor = start;
  while (cursor < end && nights.length < 1500) {
    nights.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return nights;
}

function countAvailable(houses: readonly AttributionHouse[], start: string | null, end: string | null): number {
  if (!start || !end) return 0;
  let nights = 0;
  for (const iso of nightsBetween(start, end)) {
    for (const house of houses) {
      if (house === 'river' && iso < RIVER_FIRST_NIGHT) continue;
      nights += 1;
    }
  }
  return nights;
}

function guestKey(stay: Reservation): string {
  const email = stay.guestEmail?.trim().toLowerCase();
  if (email) return `email:${email}`;
  const phone = stay.guestPhone?.replace(/\D/g, '') ?? '';
  if (phone.length >= 7) return `phone:${phone}`;
  const name = stay.guestName?.trim().toLowerCase().replace(/\s+/g, ' ') ?? '';
  if (name) return `name:${name}`;
  return `stay:${stay.id}`;
}

function rememberGuest(guests: Map<string, GuestAcc>, row: ScoredStay): void {
  const key = guestKey(row.stay);
  const current = guests.get(key) ?? {
    name: row.stay.guestName?.trim() || 'Guest',
    stays: 0,
    nights: 0,
    receivedCents: 0,
    houses: new Set<AttributionHouse>(),
    lastCheckIn: row.stay.checkIn,
  };
  current.stays += 1;
  current.nights += row.nights;
  current.houses.add(row.house);
  if (row.stay.checkIn >= current.lastCheckIn) {
    current.lastCheckIn = row.stay.checkIn;
    const name = row.stay.guestName?.trim();
    if (name) current.name = name;
  }
  if (!row.pending && row.payoutCents != null) current.receivedCents += row.payoutCents;
  guests.set(key, current);
}

function estimatedHostFeeCents(payoutCents: number, feeBps: number, keepBps: number): number {
  if (payoutCents <= 0 || keepBps <= 0) return 0;
  return Math.round((payoutCents * feeBps) / keepBps);
}

function applyFee(channel: ChannelAcc, row: ScoredStay): void {
  if (row.channel === 'direct') {
    if (row.payoutCents != null && row.payoutCents > 0) {
      channel.savedFeeCents += estimatedHostFeeCents(row.payoutCents, AIRBNB_FEE_BPS, AIRBNB_KEEP_BPS);
    }
    return;
  }
  if (row.payoutCents == null || row.payoutCents <= 0) return;
  const recorded =
    row.guestCents != null && row.guestCents >= row.payoutCents ? row.guestCents - row.payoutCents : null;
  if (recorded != null) {
    channel.recordedFeeCents += recorded;
    channel.recordedFeeStays += 1;
    return;
  }
  if (row.channel === 'airbnb') {
    channel.estimatedFeeCents += estimatedHostFeeCents(row.payoutCents, AIRBNB_FEE_BPS, AIRBNB_KEEP_BPS);
    channel.estimatedFeeStays += 1;
    return;
  }
  if (row.channel === 'vrbo') {
    channel.estimatedFeeCents += estimatedHostFeeCents(row.payoutCents, VRBO_FEE_BPS, VRBO_KEEP_BPS);
    channel.estimatedFeeStays += 1;
    return;
  }
  channel.withheldFeeStays += 1;
}

function finishChannel(acc: ChannelAcc, portfolioReceivedCents: number): ChannelMixRow {
  return {
    channel: acc.channel,
    label: CHANNEL_LABEL[acc.channel],
    stays: acc.stays,
    bookedNights: acc.bookedNights,
    receivedStays: acc.receivedStays,
    receivedNights: acc.receivedNights,
    receivedRevenue: usd(acc.receivedCents),
    pendingStays: acc.pendingStays,
    pendingNights: acc.pendingNights,
    pendingQuotedExcluded: usd(acc.pendingQuotedCents),
    pendingUnpricedStays: acc.pendingUnpricedStays,
    unreadablePayoutStays: acc.unreadablePayoutStays,
    averageLos: average(acc.bookedNights, acc.stays, 2),
    adr: perNight(acc.receivedCents, acc.receivedNights),
    revenueShare: ratio(acc.receivedCents, portfolioReceivedCents),
    commissionPaid: finishCommission(acc),
    estimatedCommissionSaved: usd(acc.savedFeeCents),
  };
}

function finishCommission(acc: ChannelAcc): CommissionLedger {
  if (acc.channel === 'direct') {
    return { amount: 0, basis: 'none', recorded: 0, estimated: 0, withheldStays: 0 };
  }
  const withheldStays = acc.withheldFeeStays;
  if (acc.receivedStays === 0) {
    if (acc.pendingStays > 0 || acc.unreadablePayoutStays > 0) {
      return { amount: null, basis: 'withheld', recorded: 0, estimated: 0, withheldStays: acc.pendingStays + acc.unreadablePayoutStays };
    }
    return { amount: 0, basis: 'none', recorded: 0, estimated: 0, withheldStays: 0 };
  }
  const known = acc.recordedFeeCents + acc.estimatedFeeCents;
  let basis: CommissionBasis;
  if (withheldStays > 0 && (acc.recordedFeeStays > 0 || acc.estimatedFeeStays > 0)) basis = 'mixed';
  else if (withheldStays > 0 && known === 0) basis = 'withheld';
  else if (acc.recordedFeeStays > 0 && acc.estimatedFeeStays > 0) basis = 'mixed';
  else if (acc.recordedFeeStays > 0) basis = 'recorded';
  else if (acc.estimatedFeeStays > 0) basis = 'estimated';
  else basis = 'none';
  return {
    amount: basis === 'withheld' ? null : usd(known),
    basis,
    recorded: usd(acc.recordedFeeCents),
    estimated: usd(acc.estimatedFeeCents),
    withheldStays,
  };
}

function addRate(bin: { direct: RateBin; any: RateBin }, nights: number, cents: number, channel: AttributionChannel): void {
  bin.any.cents += cents;
  bin.any.nights += nights;
  if (channel === 'direct') {
    bin.direct.cents += cents;
    bin.direct.nights += nights;
  }
}

function applyRates(
  row: ScoredStay,
  houseRates: Map<AttributionHouse, { direct: RateBin; any: RateBin }>,
  wholeRates: { direct: RateBin; any: RateBin },
  modularRates: { direct: RateBin; any: RateBin },
  unitRates: Map<RiverUnitId, { direct: RateBin; any: RateBin }>,
): void {
  if (row.payoutCents == null) return;
  const house = houseRates.get(row.house);
  if (house) addRate(house, row.nights, row.payoutCents, row.channel);
  if (row.house !== 'river') return;
  const parts = riverParts(row.stay);
  if (parts.whole) {
    addRate(wholeRates, row.nights, row.payoutCents, row.channel);
    return;
  }
  addRate(modularRates, row.nights, row.payoutCents, row.channel);
  const shares = divideCents(row.payoutCents, parts.units.length);
  parts.units.forEach((unit, index) => {
    const bin = unitRates.get(unit);
    if (bin) addRate(bin, row.nights, shares[index] ?? 0, row.channel);
  });
}

function riverParts(stay: Reservation): { whole: boolean; units: RiverUnitId[] } {
  const seen = new Set<RiverUnitId>();
  for (const unit of riverCombo(stay.propertyId)?.units ?? stay.units ?? []) {
    if (isRiverUnitId(unit)) seen.add(unit);
  }
  const units = RIVER_UNITS.filter((unit) => seen.has(unit));
  return { whole: units.length === 0 || units.length === RIVER_UNITS.length, units };
}

function divideCents(total: number, parts: number): number[] {
  if (parts <= 0) return [];
  const negative = total < 0;
  const abs = Math.abs(total);
  const base = Math.floor(abs / parts);
  const extra = abs - base * parts;
  const shares = Array.from({ length: parts }, (_, index) => base + (index < extra ? 1 : 0));
  return negative ? shares.map((share) => -share) : shares;
}

function addWing(acc: WingAcc, nights: number, unitNights: number, pending: boolean, payoutCents: number | null): void {
  acc.stays += 1;
  acc.nights += nights;
  acc.unitNights += unitNights;
  if (pending) {
    acc.pendingStays += 1;
    return;
  }
  if (payoutCents == null) return;
  acc.receivedNights += nights;
  acc.receivedCents += payoutCents;
}

function applyRiver(
  row: ScoredStay,
  payoutCents: number | null,
  wholeAcc: WingAcc,
  modularAcc: WingAcc,
  unitAcc: Map<RiverUnitId, WingAcc>,
): void {
  if (row.house !== 'river') return;
  const parts = riverParts(row.stay);
  if (parts.whole) {
    addWing(wholeAcc, row.nights, row.nights * RIVER_UNITS.length, row.pending, row.pending ? null : payoutCents);
    return;
  }
  addWing(modularAcc, row.nights, row.nights * parts.units.length, row.pending, row.pending ? null : payoutCents);
  const shares = !row.pending && payoutCents != null ? divideCents(payoutCents, parts.units.length) : null;
  parts.units.forEach((unit, index) => {
    const acc = unitAcc.get(unit);
    if (!acc) return;
    addWing(acc, row.nights, row.nights, row.pending, shares ? shares[index] ?? 0 : null);
  });
}

function finishWing(acc: WingAcc): WingYieldRow {
  return {
    product: acc.product,
    label: acc.label,
    stays: acc.stays,
    nights: acc.nights,
    unitNights: acc.unitNights,
    receivedRevenue: usd(acc.receivedCents),
    pendingStays: acc.pendingStays,
    adr: perNight(acc.receivedCents, acc.receivedNights),
    yieldPerUnitNight: perNight(acc.receivedCents, acc.unitNights),
  };
}

function finishRepeat(guests: Map<string, GuestAcc>, stays: number): {
  count: number;
  rate: number | null;
  share: number | null;
  averageLtv: number | null;
  receivedCents: number;
  cards: RepeatGuestCard[];
} {
  const rows = [...guests.values()];
  const repeaters = rows.filter((guest) => guest.stays >= 2);
  const repeatStays = repeaters.reduce((sum, guest) => sum + guest.stays, 0);
  const ltvCents = repeaters.reduce((sum, guest) => sum + guest.receivedCents, 0);
  const cards = [...repeaters]
    .sort((a, b) => b.receivedCents - a.receivedCents || a.name.localeCompare(b.name))
    .slice(0, MAX_REPEAT_CARDS)
    .map((guest) => ({
      name: guest.name,
      stays: guest.stays,
      nights: guest.nights,
      receivedRevenue: usd(guest.receivedCents),
      houses: ATTRIBUTION_HOUSES.filter((house) => guest.houses.has(house)),
      lastCheckIn: guest.lastCheckIn,
    }));
  return {
    count: repeaters.length,
    rate: ratio(repeaters.length, rows.length),
    share: ratio(repeatStays, stays),
    averageLtv: repeaters.length > 0 ? perNight(ltvCents, repeaters.length) : null,
    receivedCents: ltvCents,
    cards,
  };
}

function finishShift(airbnbFeeCents: number, vrboFeeCents: number, windowDays: number): ShiftTwenty {
  const pool = airbnbFeeCents + vrboFeeCents;
  const recoveryCents = Math.round((pool * Math.round(DIRECT_CONVERSION_SHARE * 100)) / 100);
  const fullYear = windowDays >= 365;
  const recovery = usd(recoveryCents);
  const note = fullYear
    ? `This window covers ${windowDays} days, so ${formatUsd(recoveryCents)} is the annual fee on 20% of known Airbnb and VRBO host fees. At the OTA guest price the house keeps it. At the host-net direct rate the guest keeps it. The two amounts are the same fee. Pending payouts stay out of the figure.`
    : `Inside this window, ${formatUsd(recoveryCents)} is the fee on 20% of known Airbnb and VRBO host fees. At the OTA guest price the house keeps it. At the host-net direct rate the guest keeps it. The two amounts are the same fee. Pending payouts stay out of the figure. The window is shorter than 365 days, so this is not called a year.`;
  return {
    share: DIRECT_CONVERSION_SHARE,
    windowRecoveryAtGuestPrice: recovery,
    windowGuestSavingsAtHostNet: recovery,
    annualizedRecoveryAtGuestPrice: fullYear ? recovery : null,
    annualizedBecause: fullYear ? 'window-covers-365-days' : 'not-a-year',
    airbnbFee: usd(airbnbFeeCents),
    vrboFee: usd(vrboFeeCents),
    note,
  };
}

function buildWaterfall(input: {
  otaReceivedCents: number;
  airbnbFeeCents: number;
  vrboFeeCents: number;
  otherFeeCents: number;
  directReceivedCents: number;
  directAvoidedCents: number;
}): WaterfallBar[] {
  const gross = input.otaReceivedCents + input.airbnbFeeCents + input.vrboFeeCents + input.otherFeeCents;
  if (gross === 0 && input.directReceivedCents === 0 && input.directAvoidedCents === 0) return [];
  const bars: WaterfallBar[] = [];
  if (gross > 0) {
    bars.push({ id: 'ota-guest-equivalent', label: 'OTA guest price', amount: usd(gross), floating: 0, span: usd(gross), tone: 'gross' });
    let running = gross;
    const drops: Array<{ id: string; label: string; cents: number }> = [
      { id: 'airbnb-host-fee', label: 'Airbnb host fee', cents: input.airbnbFeeCents },
      { id: 'vrbo-fee', label: 'VRBO fee', cents: input.vrboFeeCents },
      { id: 'other-channel-fee', label: 'Other channel fee', cents: input.otherFeeCents },
    ];
    for (const drop of drops) {
      if (drop.cents <= 0) continue;
      running -= drop.cents;
      bars.push({
        id: drop.id,
        label: drop.label,
        amount: usd(-drop.cents),
        floating: usd(running),
        span: usd(drop.cents),
        tone: 'fee',
      });
    }
    bars.push({
      id: 'ota-payout-received',
      label: 'OTA payout received',
      amount: usd(input.otaReceivedCents),
      floating: 0,
      span: usd(input.otaReceivedCents),
      tone: 'kept',
    });
  }
  if (gross > 0 || input.directReceivedCents > 0) {
    bars.push({
      id: 'direct-received',
      label: 'Direct payout',
      amount: usd(input.directReceivedCents),
      floating: 0,
      span: usd(input.directReceivedCents),
      tone: 'direct',
    });
  }
  if (input.directAvoidedCents > 0) {
    bars.push({
      id: 'direct-fee-avoided',
      label: 'Airbnb fee avoided on direct',
      amount: usd(input.directAvoidedCents),
      floating: usd(input.directReceivedCents),
      span: usd(input.directAvoidedCents),
      tone: 'avoided',
    });
  }
  return bars;
}

function houseCanSell(house: AttributionHouse, iso: string): boolean {
  if (house === 'river' && iso < RIVER_FIRST_NIGHT) return false;
  return true;
}

function productsFor(house: AttributionHouse): YieldProduct[] {
  if (house === 'river') return ['whole-house', ...RIVER_UNITS];
  return ['whole-house'];
}

function productLabel(house: AttributionHouse, product: YieldProduct): string {
  if (product === 'whole-house') return house === 'river' ? 'Whole River House' : HOUSE_LABEL[house];
  return RIVER_UNIT_DETAIL.find((unit) => unit.id === product)?.name ?? product;
}

function pickRate(candidates: readonly LabeledRate[]): { cents: number; label: string } | null {
  for (const candidate of candidates) {
    if (candidate.bin.nights > 0) {
      return { cents: Math.round(candidate.bin.cents / candidate.bin.nights), label: candidate.label };
    }
  }
  return null;
}

function rateCandidates(
  house: AttributionHouse,
  product: YieldProduct,
  houseRates: Map<AttributionHouse, { direct: RateBin; any: RateBin }>,
  wholeRates: { direct: RateBin; any: RateBin },
  modularRates: { direct: RateBin; any: RateBin },
  unitRates: Map<RiverUnitId, { direct: RateBin; any: RateBin }>,
): LabeledRate[] {
  const houseRate = houseRates.get(house) ?? { direct: emptyRate(), any: emptyRate() };
  const place = HOUSE_LABEL[house];
  if (house !== 'river' || product === 'whole-house') {
    const specific = house === 'river' ? wholeRates : houseRate;
    const specificLabel = house === 'river' ? 'whole-house direct stays' : 'direct stays';
    const specificAny = house === 'river' ? 'whole-house received stays' : 'received stays';
    return [
      { label: `${place} ${specificLabel}`, bin: specific.direct },
      { label: `${place} direct stays`, bin: houseRate.direct },
      { label: `${place} ${specificAny}`, bin: specific.any },
      { label: `${place} received stays`, bin: houseRate.any },
    ];
  }
  const unit = unitRates.get(product) ?? { direct: emptyRate(), any: emptyRate() };
  const name = productLabel(house, product);
  return [
    { label: `${name} direct stays`, bin: unit.direct },
    { label: 'River wing direct stays', bin: modularRates.direct },
    { label: `${name} received stays`, bin: unit.any },
    { label: 'River wing received stays', bin: modularRates.any },
    { label: `${place} direct stays`, bin: houseRate.direct },
    { label: `${place} received stays`, bin: houseRate.any },
  ];
}

type NightCover = { whole: boolean; units: Set<RiverUnitId> };

function coverNight(stays: readonly ScoredStay[], house: AttributionHouse, iso: string): NightCover {
  const units = new Set<RiverUnitId>();
  let whole = false;
  for (const row of stays) {
    if (row.house !== house || iso < row.stay.checkIn || iso >= row.stay.checkOut) continue;
    if (house !== 'river' || riverParts(row.stay).whole) {
      whole = true;
      continue;
    }
    for (const unit of riverParts(row.stay).units) units.add(unit);
  }
  return { whole, units };
}

function nightOpen(house: AttributionHouse, product: YieldProduct, cover: NightCover): boolean {
  if (house !== 'river') return !cover.whole;
  if (product === 'whole-house') return !cover.whole && cover.units.size === 0;
  // A free wing is a gap only while some other part of the house is already booked.
  // An empty night is one whole-house gap, so the wings are not listed beside it.
  return cover.units.size > 0 && !cover.whole && !cover.units.has(product);
}

function groupRuns(nights: readonly string[]): Array<{ checkIn: string; nights: number }> {
  const runs: Array<{ checkIn: string; nights: number }> = [];
  let start: string | null = null;
  let previous: string | null = null;
  let count = 0;
  const push = () => {
    if (start && count > 0) runs.push({ checkIn: start, nights: count });
  };
  for (const night of nights) {
    if (previous && night !== addDays(previous, 1)) {
      push();
      start = night;
      count = 1;
    } else if (!start) {
      start = night;
      count = 1;
    } else {
      count += 1;
    }
    previous = night;
  }
  push();
  return runs;
}

function findShoulderGaps(input: {
  stays: readonly ScoredStay[];
  houses: readonly AttributionHouse[];
  asOf: string | null;
  horizonDays: number;
  houseRates: Map<AttributionHouse, { direct: RateBin; any: RateBin }>;
  wholeRates: { direct: RateBin; any: RateBin };
  modularRates: { direct: RateBin; any: RateBin };
  unitRates: Map<RiverUnitId, { direct: RateBin; any: RateBin }>;
}): ShoulderGap[] {
  if (!input.asOf) return [];
  const horizonEnd = addDays(input.asOf, input.horizonDays);
  const calendar = nightsBetween(input.asOf, horizonEnd);
  const gaps: ShoulderGap[] = [];
  for (const house of input.houses) {
    for (const product of productsFor(house)) {
      const open = calendar.filter((iso) => {
        if (!houseCanSell(house, iso) || !isShoulderNight(iso)) return false;
        return nightOpen(house, product, coverNight(input.stays, house, iso));
      });
      for (const run of groupRuns(open)) {
        if (run.nights < MIN_GAP_NIGHTS) continue;
        const offered = Math.min(run.nights, MAX_GAP_OFFER_NIGHTS);
        const chosen = pickRate(rateCandidates(house, product, input.houseRates, input.wholeRates, input.modularRates, input.unitRates));
        const paybackCents = chosen ? chosen.cents * offered : null;
        gaps.push({
          house,
          product,
          label: productLabel(house, product),
          checkIn: run.checkIn,
          checkOut: addDays(run.checkIn, offered),
          nights: offered,
          openRunNights: run.nights,
          payback: paybackCents == null ? null : usd(paybackCents),
          paybackBasis: chosen ? 'received-adr' : 'withheld',
          adrUsed: chosen ? usd(chosen.cents) : null,
          rateSource: chosen?.label ?? null,
        });
      }
    }
  }
  gaps.sort((a, b) => {
    const left = a.payback == null ? -1 : Math.round(a.payback * 100);
    const right = b.payback == null ? -1 : Math.round(b.payback * 100);
    if (left !== right) return right - left;
    if (a.checkIn !== b.checkIn) return a.checkIn < b.checkIn ? -1 : 1;
    if (a.house !== b.house) return a.house < b.house ? -1 : 1;
    return a.product < b.product ? -1 : 1;
  });
  return gaps.slice(0, MAX_GAPS);
}

function buildRecommendations(input: {
  pendingStays: number;
  shift20: ShiftTwenty;
  shoulderGaps: readonly ShoulderGap[];
  riverWings: RiverWingReport;
  repeat: { count: number; averageLtv: number | null; receivedCents: number };
}): AttributionRecommendation[] {
  const notes: AttributionRecommendation[] = [];
  if (input.pendingStays > 0) {
    notes.push({
      id: 'verify-payouts',
      severity: 'act',
      title: 'Verify channel payouts before they count',
      dollars: null,
      detail: `${input.pendingStays} confirmed ${input.pendingStays === 1 ? 'stay has' : 'stays have'} an unverified channel payout. Verified payouts are the only dollars in received revenue, ADR, RevPAR, and fee math. Those stays still count as booked nights.`,
    });
  }
  for (const gap of input.shoulderGaps.slice(0, 3)) {
    const when = `${gap.checkIn} to ${gap.checkOut}`;
    const priced = gap.payback != null && gap.adrUsed != null && gap.rateSource;
    notes.push({
      id: `shoulder-${gap.house}-${gap.product}-${gap.checkIn}`,
      severity: priced ? 'act' : 'watch',
      title: `Direct fill · ${gap.label} · ${when}`,
      dollars: gap.payback,
      house: gap.house,
      checkIn: gap.checkIn,
      checkOut: gap.checkOut,
      detail: priced
        ? `${gap.nights} open shoulder nights. Using the received ADR of ${formatUsd(Math.round(gap.adrUsed! * 100))} from ${gap.rateSource}. Filling them direct at that ADR is ${formatUsd(Math.round(gap.payback! * 100))} of host payout.`
        : `${gap.nights} open shoulder nights. No received payout on ${gap.label} yet, so this gap has no dollar payback.`,
    });
  }
  notes.push({
    id: 'shift-20-ota-to-direct',
    severity: input.shift20.windowRecoveryAtGuestPrice > 0 ? 'watch' : 'note',
    title: 'Twenty percent of Airbnb and VRBO fees',
    dollars: input.shift20.windowRecoveryAtGuestPrice,
    detail: input.shift20.note,
  });
  const wholeYield = input.riverWings.whole.yieldPerUnitNight;
  const modularYield = input.riverWings.modular.yieldPerUnitNight;
  if (wholeYield != null && modularYield != null) {
    const gapCents = Math.round(modularYield * 100) - Math.round(wholeYield * 100);
    if (gapCents > 0) {
      notes.push({
        id: 'wing-yield',
        severity: 'watch',
        title: 'River wings are out-earning the whole house',
        dollars: usd(gapCents),
        house: 'river',
        detail: `River wings are earning ${formatUsd(Math.round(modularYield * 100))} per unit-night against ${formatUsd(Math.round(wholeYield * 100))} for the whole house, ${formatUsd(gapCents)} more per unit-night. An open wing on a shoulder night is the higher yield when the whole house is already partly booked.`,
      });
    }
  }
  if (input.repeat.count > 0) {
    notes.push({
      id: 'repeat-guest-direct',
      severity: 'note',
      title: 'Repeat guests already know the house',
      dollars: input.repeat.averageLtv,
      detail: `${input.repeat.count} ${input.repeat.count === 1 ? 'guest has' : 'guests have'} more than one confirmed stay. Verified payouts from those stays total ${formatUsd(input.repeat.receivedCents)}. The next date offered on the direct page carries no platform fee.`,
    });
  }
  return notes;
}
