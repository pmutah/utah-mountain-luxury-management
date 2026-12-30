/**
 * Utah Valley demand catalysts and the pure gap / rate / creative engine.
 *
 * Dates are a curated planning calendar (BYU home weekends, Sundance, ski weeks,
 * conferences, and holidays). Rates come from the live rate card and the published
 * River wing prices. Nothing here spends money or invents a booking.
 */

import { riverCombo } from './stay-properties';
import { addDays, isRealDay } from './market/dates';
import { arrivalMinNights, nightAsk } from './market/rates';
import { PUBLISHED_UNIT_RATES } from './river-unit-rates';
import { RIVER_UNIT_DETAIL, RIVER_UNITS, isRiverUnitId, type RiverUnitId } from './river-units';
import type {
  DemandCategory,
  DemandEvent,
  DynamicOfferPage,
  GapStrategy,
  HouseForecast,
  MarketingChannel,
  OccupancyGap,
  OccupancyWindow,
  RentalHouseId,
} from './marketing-types';

export type StayInput = {
  propertyId: string;
  checkIn: string;
  checkOut: string;
  status?: string;
  units?: readonly string[];
  payout?: number;
};

export type RateOffer = {
  propertyId: string;
  checkIn: string;
  checkOut: string;
  floorCents: number;
  recommendedNightlyCents: number;
  discountPct: number;
  promoLabel: string;
  rationale: string;
  sellable: boolean;
  wingSplits?: Array<{ propertyId: string; name: string; nightlyCents: number; floorCents: number }>;
};

export type CampaignConcept = {
  title: string;
  slug: string;
  audienceSegment: string;
  channels: MarketingChannel[];
  variants: Array<{ headline: string; body: string; cta: string; offer: string }>;
  landing: Omit<DynamicOfferPage, 'active' | 'createdAt'>;
  keywords: string[];
  socialPost: string;
  email: { subject: string; preview: string; text: string };
};

export const DEMAND_HORIZON_DAYS = 90;

const CATEGORIES: readonly DemandCategory[] = [
  'sports',
  'concert',
  'festival',
  'conference',
  'holiday',
  'ski_powder',
  'graduation',
  'reunion_season',
];

const INVENTORY = [
  'ranch',
  'lindon',
  'river',
  'river:garage-suite',
  'river:recreation-wing',
  'river:main-lodge',
] as const;

const HOUSE_NAME: Record<string, string> = {
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  river: 'The River House',
  'river:garage-suite': 'River Garage Suite',
  'river:recreation-wing': 'River Recreation Wing',
  'river:main-lodge': 'River Main Lodge',
};

const HOUSE_LINE: Record<string, string> = {
  ranch: 'a Lindon estate with room for the whole traveling party',
  lindon: 'a quiet Lindon house, close to campus and a short drive from the canyon',
  river: 'a private estate on the Provo River at Vivian Park',
  'river:garage-suite': 'a private River House suite that sleeps 4',
  'river:recreation-wing': 'the River House recreation wing, with its own entrance',
  'river:main-lodge': 'the River House main lodge, booked on its own',
};

export const UTAH_DEMAND_EVENTS: readonly DemandEvent[] = [
  {
    id: 'byu-indiana-2026',
    name: 'BYU vs Indiana',
    category: 'sports',
    startDate: '2026-12-17',
    endDate: '2026-12-18',
    venue: 'LaVell Edwards Stadium',
    distanceMin: 15,
    targetAudience: 'Indiana alumni and Big 12 traveling parties',
    estimatedDemandBoostPct: 60,
    targetHouses: ['river', 'ranch', 'lindon'],
    fanbaseOrigin: 'Indiana',
  },
  {
    id: 'christmas-2026',
    name: 'Christmas week',
    category: 'holiday',
    startDate: '2026-12-23',
    endDate: '2026-12-27',
    venue: 'Utah Valley',
    distanceMin: 0,
    targetAudience: 'Families gathering for Christmas',
    estimatedDemandBoostPct: 48,
    targetHouses: ['river', 'ranch', 'lindon'],
  },
  {
    id: 'ski-week-2026',
    name: 'Canyon ski week',
    category: 'ski_powder',
    startDate: '2026-12-26',
    endDate: '2027-01-02',
    venue: 'Sundance Mountain Resort',
    distanceMin: 15,
    targetAudience: 'Ski families who want a house instead of a lodge lobby',
    estimatedDemandBoostPct: 55,
    targetHouses: ['river', 'ranch'],
    fanbaseOrigin: 'Western ski travelers',
  },
  {
    id: 'new-year-2027',
    name: 'New Year on the Provo',
    category: 'holiday',
    startDate: '2026-12-31',
    endDate: '2027-01-01',
    venue: 'Provo Canyon',
    distanceMin: 15,
    targetAudience: 'New Year groups who want the house to themselves',
    estimatedDemandBoostPct: 42,
    targetHouses: ['river', 'ranch', 'lindon'],
  },
  {
    id: 'powder-january-2027',
    name: 'January powder weekend',
    category: 'ski_powder',
    startDate: '2027-01-08',
    endDate: '2027-01-10',
    venue: 'Sundance Mountain Resort',
    distanceMin: 15,
    targetAudience: 'Wasatch powder chasers',
    estimatedDemandBoostPct: 38,
    targetHouses: ['river', 'ranch'],
  },
  {
    id: 'mlk-ski-2027',
    name: 'MLK ski weekend',
    category: 'ski_powder',
    startDate: '2027-01-15',
    endDate: '2027-01-18',
    venue: 'Sundance Mountain Resort',
    distanceMin: 15,
    targetAudience: 'Long-weekend ski groups',
    estimatedDemandBoostPct: 44,
    targetHouses: ['river', 'ranch', 'lindon'],
  },
  {
    id: 'sundance-film-2027',
    name: 'Sundance Film Festival',
    category: 'festival',
    startDate: '2027-01-21',
    endDate: '2027-01-31',
    venue: 'Park City and Sundance Mountain Resort',
    distanceMin: 15,
    targetAudience: 'Festivalgoers who want a house instead of a Park City hotel',
    estimatedDemandBoostPct: 52,
    targetHouses: ['river', 'lindon'],
    fanbaseOrigin: 'Los Angeles and New York',
  },
  {
    id: 'silicon-slopes-2027',
    name: 'Silicon Slopes Summit',
    category: 'conference',
    startDate: '2027-01-27',
    endDate: '2027-01-28',
    venue: 'Salt Palace Convention Center',
    distanceMin: 35,
    targetAudience: 'Founders, operators, and visiting tech teams',
    estimatedDemandBoostPct: 32,
    targetHouses: ['lindon', 'ranch'],
    fanbaseOrigin: 'Silicon Slopes visitors',
  },
  {
    id: 'presidents-ski-2027',
    name: 'Presidents Day ski weekend',
    category: 'ski_powder',
    startDate: '2027-02-12',
    endDate: '2027-02-15',
    venue: 'Sundance Mountain Resort',
    distanceMin: 15,
    targetAudience: 'Presidents Day ski groups',
    estimatedDemandBoostPct: 40,
    targetHouses: ['river', 'ranch'],
  },
  {
    id: 'rootstech-2027',
    name: 'RootsTech',
    category: 'conference',
    startDate: '2027-03-04',
    endDate: '2027-03-06',
    venue: 'Salt Palace Convention Center',
    distanceMin: 35,
    targetAudience: 'RootsTech attendees and multi-generation family groups',
    estimatedDemandBoostPct: 28,
    targetHouses: ['lindon', 'ranch'],
    fanbaseOrigin: 'Out-of-state family historians',
  },
  {
    id: 'byu-graduation-2027',
    name: 'BYU Commencement',
    category: 'graduation',
    startDate: '2027-04-22',
    endDate: '2027-04-23',
    venue: 'BYU campus, Provo',
    distanceMin: 12,
    targetAudience: 'Graduating families flying in for commencement',
    estimatedDemandBoostPct: 34,
    targetHouses: ['lindon', 'ranch', 'river'],
  },
  {
    id: 'uvu-graduation-2027',
    name: 'UVU Commencement',
    category: 'graduation',
    startDate: '2027-04-29',
    endDate: '2027-04-30',
    venue: 'Utah Valley University',
    distanceMin: 10,
    targetAudience: 'UVU families in town for graduation',
    estimatedDemandBoostPct: 30,
    targetHouses: ['lindon', 'ranch'],
  },
  {
    id: 'provo-river-green-drake-2027',
    name: 'Provo River green drake hatch',
    category: 'holiday',
    startDate: '2027-06-20',
    endDate: '2027-07-04',
    venue: 'Provo River, Vivian Park',
    distanceMin: 5,
    targetAudience: 'Fly fishers who book the river, not a freeway hotel',
    estimatedDemandBoostPct: 26,
    targetHouses: ['river'],
    fanbaseOrigin: 'Intermountain fly-fishing parties',
  },
  {
    id: 'utah-valley-marathon-2027',
    name: 'Utah Valley Marathon',
    category: 'sports',
    startDate: '2027-06-04',
    endDate: '2027-06-05',
    venue: 'Utah Valley start and finish',
    distanceMin: 12,
    targetAudience: 'Marathon crews and visiting runners',
    estimatedDemandBoostPct: 22,
    targetHouses: ['lindon', 'ranch', 'river'],
    fanbaseOrigin: 'Wasatch Front runners',
  },
  {
    id: 'fourth-of-july-2027',
    name: 'Fourth of July week',
    category: 'holiday',
    startDate: '2027-07-02',
    endDate: '2027-07-05',
    venue: 'Utah Valley and Provo Canyon',
    distanceMin: 10,
    targetAudience: 'July Fourth family groups',
    estimatedDemandBoostPct: 46,
    targetHouses: ['river', 'ranch', 'lindon'],
  },
  {
    id: 'sundance-amphitheater-2027',
    name: 'Sundance outdoor amphitheater weekend',
    category: 'concert',
    startDate: '2027-07-09',
    endDate: '2027-07-11',
    venue: 'Sundance Mountain Resort amphitheater',
    distanceMin: 15,
    targetAudience: 'Summer concert groups coming up the canyon',
    estimatedDemandBoostPct: 33,
    targetHouses: ['river', 'ranch'],
    fanbaseOrigin: 'Wasatch concert audiences',
  },
  {
    id: 'education-week-2027',
    name: 'BYU Education Week',
    category: 'conference',
    startDate: '2027-08-16',
    endDate: '2027-08-20',
    venue: 'BYU campus, Provo',
    distanceMin: 12,
    targetAudience: 'Education Week attendees and extended families',
    estimatedDemandBoostPct: 36,
    targetHouses: ['lindon', 'ranch'],
  },
  {
    id: 'byu-kansas-state-2027',
    name: 'BYU vs Kansas State',
    category: 'sports',
    startDate: '2027-09-10',
    endDate: '2027-09-12',
    venue: 'LaVell Edwards Stadium',
    distanceMin: 15,
    targetAudience: 'Kansas State Wildcat traveling parties',
    estimatedDemandBoostPct: 40,
    targetHouses: ['river', 'ranch', 'lindon'],
    fanbaseOrigin: 'Manhattan, Kansas',
  },
  {
    id: 'fall-foliage-2027',
    name: 'Provo Canyon fall foliage',
    category: 'holiday',
    startDate: '2027-09-25',
    endDate: '2027-10-10',
    venue: 'Provo Canyon',
    distanceMin: 10,
    targetAudience: 'Leaf-season couples and family photographers',
    estimatedDemandBoostPct: 35,
    targetHouses: ['river', 'ranch'],
  },
  {
    id: 'byu-homecoming-2027',
    name: 'BYU Homecoming reunion weekend',
    category: 'reunion_season',
    startDate: '2027-10-07',
    endDate: '2027-10-10',
    venue: 'BYU campus, Provo',
    distanceMin: 12,
    targetAudience: 'Alumni reunion groups',
    estimatedDemandBoostPct: 38,
    targetHouses: ['lindon', 'ranch', 'river'],
    fanbaseOrigin: 'BYU alumni traveling home',
  },
  {
    id: 'byu-tcu-2027',
    name: 'BYU vs TCU',
    category: 'sports',
    startDate: '2027-10-15',
    endDate: '2027-10-17',
    venue: 'LaVell Edwards Stadium',
    distanceMin: 15,
    targetAudience: 'TCU Horned Frog traveling parties',
    estimatedDemandBoostPct: 42,
    targetHouses: ['river', 'ranch', 'lindon'],
    fanbaseOrigin: 'Fort Worth, Texas',
  },
  {
    id: 'byu-utah-2027',
    name: 'BYU vs Utah',
    category: 'sports',
    startDate: '2027-11-19',
    endDate: '2027-11-21',
    venue: 'LaVell Edwards Stadium',
    distanceMin: 15,
    targetAudience: 'Holy War crowds from both sides of the rivalry',
    estimatedDemandBoostPct: 58,
    targetHouses: ['river', 'ranch', 'lindon'],
    fanbaseOrigin: 'Salt Lake Valley',
  },
  {
    id: 'thanksgiving-2027',
    name: 'Thanksgiving week',
    category: 'holiday',
    startDate: '2027-11-24',
    endDate: '2027-11-28',
    venue: 'Utah Valley',
    distanceMin: 0,
    targetAudience: 'Thanksgiving family houses',
    estimatedDemandBoostPct: 45,
    targetHouses: ['river', 'ranch', 'lindon'],
  },
];

export function houseOf(propertyId: string): RentalHouseId {
  if (propertyId === 'lindon') return 'lindon';
  if (propertyId === 'ranch') return 'ranch';
  return 'river';
}

export function inventoryLabel(propertyId: string): string {
  return HOUSE_NAME[propertyId] ?? propertyId;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function eachNight(checkIn: string, checkOut: string): string[] {
  const nights: string[] = [];
  let cursor = checkIn;
  let guard = 0;
  while (cursor < checkOut && guard < 400) {
    nights.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return nights;
}

export function campaignSlug(propertyId: string, eventId: string | undefined, checkIn: string): string {
  return slugify(`${propertyId}-${eventId ?? 'open'}-${checkIn}`);
}

function holdsNight(stay: StayInput): boolean {
  return stay.status !== 'cancelled' && stay.checkOut > stay.checkIn;
}

function unitsOf(stay: StayInput): 'whole' | RiverUnitId[] {
  const combo = riverCombo(stay.propertyId);
  if (combo) return [...combo.units];
  if (stay.propertyId.startsWith('river:')) {
    const unit = stay.propertyId.slice('river:'.length);
    return isRiverUnitId(unit) ? [unit] : 'whole';
  }
  if (stay.propertyId !== 'river') return 'whole';
  const listed = (stay.units ?? []).filter(isRiverUnitId);
  return listed.length === 0 ? 'whole' : [...new Set(listed)];
}

/** True when this inventory cannot be sold on that night. */
export function occupiedInventory(stays: readonly StayInput[], propertyId: string, night: string): boolean {
  for (const stay of stays) {
    if (!holdsNight(stay) || stay.checkIn > night || night >= stay.checkOut) continue;
    if (propertyId === 'ranch' || propertyId === 'lindon') {
      if (stay.propertyId === propertyId) return true;
      continue;
    }
    const onRiver = stay.propertyId === 'river' || stay.propertyId.startsWith('river:') || riverCombo(stay.propertyId) !== null;
    if (!onRiver) continue;
    const taken = unitsOf(stay);
    if (propertyId === 'river') return true;
    const unit = propertyId.slice('river:'.length);
    if (taken === 'whole' || (isRiverUnitId(unit) && taken.includes(unit))) return true;
  }
  return false;
}

function sellableNight(propertyId: string, night: string): boolean {
  if (propertyId === 'ranch' || propertyId === 'lindon') return true;
  return night >= '2026-11-01' && !nightAsk('river', night).closed;
}

function openRuns(
  stays: readonly StayInput[],
  propertyId: string,
  asOf: string,
  horizonDays: number,
): Array<{ checkIn: string; checkOut: string }> {
  const runs: Array<{ checkIn: string; checkOut: string }> = [];
  let runStart: string | null = null;
  for (let i = 0; i < horizonDays; i += 1) {
    const night = addDays(asOf, i);
    const open = sellableNight(propertyId, night) && !occupiedInventory(stays, propertyId, night);
    if (open && !runStart) runStart = night;
    if (!open && runStart) {
      runs.push({ checkIn: runStart, checkOut: night });
      runStart = null;
    }
  }
  if (runStart) runs.push({ checkIn: runStart, checkOut: addDays(asOf, horizonDays) });
  return runs;
}

function daysUntil(asOf: string, checkIn: string): number {
  if (checkIn <= asOf) return 0;
  return eachNight(asOf, checkIn).length;
}

function riskFor(daysOut: number, boost: number): OccupancyGap['riskLevel'] {
  if (daysOut <= 10) return 'critical';
  if (daysOut <= 45 || boost >= 35) return 'elevated';
  return 'watch';
}

function anotherHouseIsFull(
  stays: readonly StayInput[],
  propertyId: string,
  checkIn: string,
  checkOut: string,
): boolean {
  const house = houseOf(propertyId);
  const nights = eachNight(checkIn, checkOut);
  if (nights.length === 0) return false;
  return (['ranch', 'lindon', 'river'] as const).some((other) => {
    if (other === house) return false;
    return nights.every((night) => occupiedInventory(stays, other, night));
  });
}

function strategyFor(
  propertyId: string,
  checkIn: string,
  checkOut: string,
  daysOut: number,
  event: DemandEvent | undefined,
  stays: readonly StayInput[],
): GapStrategy {
  if (propertyId.startsWith('river:')) return 'wing_split_offer';
  const boost = event?.estimatedDemandBoostPct ?? 0;
  if (event && boost >= 20 && anotherHouseIsFull(stays, propertyId, checkIn, checkOut)) {
    return 'cross_property_upsell';
  }
  if (event && boost >= 20) return 'event_campaign';
  const nights = eachNight(checkIn, checkOut).length;
  if (daysOut <= 5) return 'last_minute_promo';
  if (nights <= 3) return 'orphan_gap_bundle';
  return 'last_minute_promo';
}

function carveStay(
  run: { checkIn: string; checkOut: string },
  event: DemandEvent,
  asOf: string,
  propertyId: string,
): { checkIn: string; checkOut: string } | null {
  let checkIn = event.startDate > run.checkIn ? event.startDate : run.checkIn;
  if (checkIn < asOf) checkIn = asOf;
  let checkOut = addDays(event.endDate, 1);
  if (checkOut > run.checkOut) checkOut = run.checkOut;
  if (!(checkOut > checkIn)) return null;
  const house = houseOf(propertyId);
  for (let guard = 0; guard < 21; guard += 1) {
    const nights = eachNight(checkIn, checkOut);
    const min = arrivalMinNights(house, checkIn, nights);
    if (nights.length >= min) break;
    const next = addDays(checkOut, 1);
    if (next > run.checkOut) return null;
    checkOut = next;
  }
  const afterExtend = eachNight(checkIn, checkOut);
  const minAfter = arrivalMinNights(house, checkIn, afterExtend);
  if (afterExtend.length > 7 && minAfter <= 7) checkOut = addDays(checkIn, 7);
  const finalNights = eachNight(checkIn, checkOut);
  if (finalNights.length < arrivalMinNights(house, checkIn, finalNights)) return null;
  return { checkIn, checkOut };
}

function eventWindow(event: DemandEvent): { start: string; end: string } {
  return { start: event.startDate, end: addDays(event.endDate, 1) };
}

function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function detectVacancyGaps(
  stays: readonly StayInput[],
  asOf: string,
  horizonDays = DEMAND_HORIZON_DAYS,
): OccupancyGap[] {
  const horizon = Math.max(1, Math.min(120, Math.round(horizonDays)));
  const gaps: OccupancyGap[] = [];
  for (const propertyId of INVENTORY) {
    for (const run of openRuns(stays, propertyId, asOf, horizon)) {
      const nights = eachNight(run.checkIn, run.checkOut).length;
      if (nights <= 0) continue;
      const daysOut = daysUntil(asOf, run.checkIn);
      gaps.push({
        propertyId,
        checkIn: run.checkIn,
        checkOut: run.checkOut,
        nights,
        daysOut,
        riskLevel: riskFor(daysOut, 0),
        recommendedStrategy: 'event_campaign',
      });
    }
  }
  return gaps;
}

export function matchEventsToGaps(
  gaps: readonly OccupancyGap[],
  events: readonly DemandEvent[] = UTAH_DEMAND_EVENTS,
  asOf?: string,
  stays: readonly StayInput[] = [],
): OccupancyGap[] {
  const today = asOf ?? gaps[0]?.checkIn ?? '2026-12-12';
  const matched: OccupancyGap[] = [];
  for (const gap of gaps) {
    const house = houseOf(gap.propertyId);
    const overlapping = events.filter((event) => {
      if (!event.targetHouses.includes(house)) return false;
      if (addDays(event.endDate, 1) <= today) return false;
      const window = eventWindow(event);
      return rangesOverlap(gap.checkIn, gap.checkOut, window.start, window.end);
    });
    if (overlapping.length === 0) {
      if (gap.nights <= 4 || (gap.daysOut <= 14 && gap.nights <= 10)) {
        const daysOut = daysUntil(today, gap.checkIn);
        matched.push({
          ...gap,
          daysOut,
          riskLevel: riskFor(daysOut, 0),
          recommendedStrategy: strategyFor(gap.propertyId, gap.checkIn, gap.checkOut, daysOut, undefined, stays),
        });
      }
      continue;
    }
    const seen = new Set<string>();
    for (const event of overlapping) {
      if (seen.has(event.id)) continue;
      seen.add(event.id);
      const carved = carveStay(gap, event, today, gap.propertyId);
      if (!carved) continue;
      const nights = eachNight(carved.checkIn, carved.checkOut).length;
      const daysOut = daysUntil(today, carved.checkIn);
      matched.push({
        propertyId: gap.propertyId,
        checkIn: carved.checkIn,
        checkOut: carved.checkOut,
        nights,
        daysOut,
        riskLevel: riskFor(daysOut, event.estimatedDemandBoostPct),
        matchedEvent: event,
        recommendedStrategy: strategyFor(gap.propertyId, carved.checkIn, carved.checkOut, daysOut, event, stays),
      });
    }
  }
  const deduped = new Map<string, OccupancyGap>();
  for (const gap of matched) {
    const key = `${gap.propertyId}|${gap.matchedEvent?.id ?? gap.recommendedStrategy}|${gap.checkIn}|${gap.checkOut}`;
    if (!deduped.has(key)) deduped.set(key, gap);
  }
  return [...deduped.values()].sort((a, b) => a.checkIn.localeCompare(b.checkIn) || a.propertyId.localeCompare(b.propertyId));
}

function money(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString('en-US')}`;
}

function quoteNight(
  propertyId: string,
  night: string,
  strategy: GapStrategy,
  event: DemandEvent | null,
): { floorCents: number; askCents: number; recommendedCents: number } | null {
  const wing = propertyId.startsWith('river:') ? propertyId.slice('river:'.length) : '';
  let floorDollars: number;
  let askDollars: number;
  if (wing) {
    if (!isRiverUnitId(wing)) return null;
    const published = PUBLISHED_UNIT_RATES[wing].nightly;
    if (published == null) return null;
    floorDollars = published;
    askDollars = published;
  } else if (propertyId === 'river' || propertyId === 'ranch' || propertyId === 'lindon') {
    const ask = nightAsk(propertyId, night);
    if (ask.closed) return null;
    floorDollars = ask.floorGuest;
    askDollars = ask.guest;
  } else {
    return null;
  }
  const boost = event?.estimatedDemandBoostPct ?? 0;
  const premium =
    strategy === 'event_campaign' ||
    strategy === 'wing_split_offer' ||
    strategy === 'cross_property_upsell' ||
    (strategy === 'orphan_gap_bundle' && boost >= 20);
  let dollars = askDollars;
  if (premium && boost > 0) dollars = askDollars * (1 + boost / 100);
  else if (strategy === 'last_minute_promo' && boost < 20) dollars = askDollars * 0.92;
  if (dollars < floorDollars) dollars = floorDollars;
  return {
    floorCents: Math.round(floorDollars * 100),
    askCents: Math.round(askDollars * 100),
    recommendedCents: Math.round(dollars * 100),
  };
}

export function recommendDynamicRateAndOffer(input: {
  propertyId: string;
  checkIn: string;
  checkOut: string;
  strategy: GapStrategy;
  event?: DemandEvent | null;
  includeWingSplits?: boolean;
}): RateOffer {
  const event = input.event ?? null;
  const nights = eachNight(input.checkIn, input.checkOut);
  const quotes = nights
    .map((night) => quoteNight(input.propertyId, night, input.strategy, event))
    .filter((row): row is NonNullable<typeof row> => row !== null);
  if (quotes.length !== nights.length || quotes.length === 0) {
    return {
      propertyId: input.propertyId,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      floorCents: 0,
      recommendedNightlyCents: 0,
      discountPct: 0,
      promoLabel: 'Not offered',
      rationale: 'One or more nights are not on the rate card.',
      sellable: false,
    };
  }
  const floorCents = Math.max(...quotes.map((row) => row.floorCents));
  const askCents = Math.max(...quotes.map((row) => row.askCents));
  let recommendedNightlyCents = Math.max(...quotes.map((row) => row.recommendedCents));
  if (recommendedNightlyCents < floorCents) recommendedNightlyCents = floorCents;
  const discountPct =
    recommendedNightlyCents < askCents ? Math.max(0, Math.round((1 - recommendedNightlyCents / askCents) * 100)) : 0;
  const boost = event?.estimatedDemandBoostPct ?? 0;
  let promoLabel = 'Held at the rate card';
  let rationale = 'The quote stays at or above the house floor.';
  if (input.strategy === 'wing_split_offer') {
    promoLabel = 'Wing split — one lodge, not the whole estate';
    rationale = 'A River wing is priced from its published nightly. The whole-house floor is not painted onto the wing, and the wing is not cut below that published rate.';
  } else if (event && boost >= 20 && discountPct === 0) {
    promoLabel = `${event.name} — rate held for demand`;
    rationale = `Demand is up about ${boost}%. The nightly moves up with it and does not go under the floor.`;
  } else if (input.strategy === 'orphan_gap_bundle') {
    promoLabel = 'Open nights between stays';
    rationale = 'The orphan nights are packaged as one stay at the rate card, not marked down to fill a hole.';
  } else if (input.strategy === 'cross_property_upsell') {
    promoLabel = 'The other house is open';
    rationale = 'A sister house is full for these dates. This one is offered at a demand rate, still above its floor.';
  } else if (discountPct > 0) {
    promoLabel = `${discountPct}% courtesy, still above the floor`;
    rationale = 'A short-notice courtesy, clamped so the guest rate cannot cross the floor.';
  } else if (input.strategy === 'last_minute_promo') {
    promoLabel = 'These nights are already at the floor';
    rationale = 'A last-minute courtesy was considered and refused because the rate is already on the floor.';
  }
  const offer: RateOffer = {
    propertyId: input.propertyId,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    floorCents,
    recommendedNightlyCents,
    discountPct,
    promoLabel,
    rationale,
    sellable: true,
  };
  if (input.includeWingSplits !== false && input.propertyId === 'river') {
    offer.wingSplits = RIVER_UNITS.map((unit) => {
      const detail = RIVER_UNIT_DETAIL.find((row) => row.id === unit);
      const wing = recommendDynamicRateAndOffer({
        propertyId: `river:${unit}`,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        strategy: 'wing_split_offer',
        event,
        includeWingSplits: false,
      });
      return {
        propertyId: `river:${unit}`,
        name: detail?.name ?? unit,
        nightlyCents: wing.recommendedNightlyCents,
        floorCents: wing.floorCents,
      };
    });
  }
  return offer;
}

export function scoreGap(gap: OccupancyGap, offer?: RateOffer): number {
  const boost = gap.matchedEvent?.estimatedDemandBoostPct ?? 0;
  const risk = gap.riskLevel === 'critical' ? 3 : gap.riskLevel === 'elevated' ? 2 : 1;
  const rate = offer?.recommendedNightlyCents ?? 10_000;
  const whole = gap.propertyId === 'river' || gap.propertyId === 'ranch' || gap.propertyId === 'lindon' ? 1.15 : 1;
  // A game five days out should not lose the budget to a longer stay that is still weeks away.
  const urgency = gap.riskLevel === 'critical' ? 2.5 : 1;
  return risk * (1 + boost / 100) * Math.max(1, gap.nights) * rate * whole * urgency;
}

function variantPair(
  gap: OccupancyGap,
  offer: RateOffer,
): [CampaignConcept['variants'][number], CampaignConcept['variants'][number]] {
  const name = inventoryLabel(gap.propertyId);
  const event = gap.matchedEvent;
  const price = `${money(offer.recommendedNightlyCents)} / night`;
  const offerLine = `${price} · ${offer.promoLabel}`;
  const origin = event?.fanbaseOrigin;
  const venue = event?.venue ?? 'Utah Valley';
  const eventName = event?.name ?? 'these dates';
  if (event?.category === 'sports' && origin === 'Indiana') {
    return [
      {
        headline: 'Hoosiers, the canyon kept a house for you.',
        body: `${eventName} is at ${venue}. ${name} is ${HOUSE_LINE[gap.propertyId]}. Bring the Indiana party. ${offerLine}. We do not drop under the floor to fill a weekend that will sell.`,
        cta: 'Claim the Indiana weekend',
        offer: offerLine,
      },
      {
        headline: 'Friday night is LaVell. The other nights are private.',
        body: `Skip the hotel desk. ${name} holds the Indiana traveling party — whole house or a single wing — ${offerLine}.`,
        cta: 'See the canyon dates',
        offer: offerLine,
      },
    ];
  }
  if (event?.category === 'sports' && origin) {
    return [
      {
        headline: `${origin} — leave the hotel key at home.`,
        body: `${eventName} brings ${origin} to ${venue}, ${event.distanceMin} minutes from the closest house. ${name} is ${HOUSE_LINE[gap.propertyId]}. ${offerLine}.`,
        cta: `Hold ${name} for ${eventName}`,
        offer: offerLine,
      },
      {
        headline: `Game weekend, without a lobby.`,
        body: `The ${origin} party does not need a corridor of identical rooms. ${name} is open for ${eventName}. ${offerLine}.`,
        cta: 'Request the dates',
        offer: offerLine,
      },
    ];
  }
  if (event?.category === 'festival') {
    return [
      {
        headline: 'Let Park City keep the noise. The river keeps the morning.',
        body: `${eventName} fills the hotels. ${name} is ${HOUSE_LINE[gap.propertyId]}, a ${event.distanceMin}-minute base camp for ${origin ?? 'festival'} travelers. ${offerLine}.`,
        cta: 'Take the Sundance base camp',
        offer: offerLine,
      },
      {
        headline: 'Sundance, with a door that locks behind your own party.',
        body: `Screenings up the canyon. Breakfast on the Provo. ${name} for ${eventName}. ${offerLine}. No coupon — the week is already spoken for by people who know it.`,
        cta: 'See the festival dates',
        offer: offerLine,
      },
    ];
  }
  if (event?.category === 'ski_powder') {
    return [
      {
        headline: 'Powder above the canyon. A river at the door.',
        body: `${eventName} at ${venue}. ${name} is ${HOUSE_LINE[gap.propertyId]}. ${offerLine}. Ski in, and come back to your own kitchen.`,
        cta: 'Hold the ski week',
        offer: offerLine,
      },
      {
        headline: 'Ski week, without a lobby.',
        body: `The mountain is crowded. The house is not a front desk. ${name} for ${eventName}. ${offerLine}.`,
        cta: 'See the powder dates',
        offer: offerLine,
      },
    ];
  }
  if (event?.category === 'conference') {
    return [
      {
        headline: `${eventName} by day. A real house after.`,
        body: `${venue} is ${event.distanceMin} minutes away. ${name} is ${HOUSE_LINE[gap.propertyId]} for ${event.targetAudience}. ${offerLine}.`,
        cta: 'Book the summit house',
        offer: offerLine,
      },
      {
        headline: 'Leave the convention hotel.',
        body: `Same badge, a quieter night. ${name} during ${eventName}. ${offerLine}.`,
        cta: 'Request the house',
        offer: offerLine,
      },
    ];
  }
  if (event?.category === 'graduation') {
    return [
      {
        headline: 'Commencement deserves more than a pull-out couch.',
        body: `${eventName} at ${venue}. ${name} fits the family that flew in. ${offerLine}.`,
        cta: 'Hold graduation weekend',
        offer: offerLine,
      },
      {
        headline: 'Caps, gowns, and a house of your own.',
        body: `${event.targetAudience} land at ${name}. ${offerLine}.`,
        cta: 'See the family dates',
        offer: offerLine,
      },
    ];
  }
  if (event?.category === 'concert') {
    return [
      {
        headline: 'The amphitheater, then your own gate.',
        body: `${eventName} at ${venue}. ${name} is ${HOUSE_LINE[gap.propertyId]}. ${offerLine}.`,
        cta: 'Hold the concert weekend',
        offer: offerLine,
      },
      {
        headline: 'Up the canyon for the show. Down the drive to your house.',
        body: `${event.targetAudience} — ${name} for ${eventName}. ${offerLine}.`,
        cta: 'See the weekend',
        offer: offerLine,
      },
    ];
  }
  if (event?.category === 'reunion_season') {
    return [
      {
        headline: 'The reunion does not belong in a hotel block.',
        body: `${eventName}. ${name} is ${HOUSE_LINE[gap.propertyId]} for ${origin ?? event.targetAudience}. ${offerLine}.`,
        cta: 'Gather the house',
        offer: offerLine,
      },
      {
        headline: 'Same class. A better address.',
        body: `${event.targetAudience} at ${name}. ${offerLine}.`,
        cta: 'Request the reunion dates',
        offer: offerLine,
      },
    ];
  }
  if (event?.category === 'holiday' || event) {
    return [
      {
        headline: `${eventName}, in a house this size.`,
        body: `${name} is ${HOUSE_LINE[gap.propertyId]}. ${offerLine}. The date is the demand. The floor still holds.`,
        cta: 'Hold the holiday',
        offer: offerLine,
      },
      {
        headline: `Come for ${eventName}. Stay off the hotel corridor.`,
        body: `${event.targetAudience}. ${name}. ${offerLine}.`,
        cta: 'See the dates',
        offer: offerLine,
      },
    ];
  }
  return [
    {
      headline: `${name} is open. The rate stays above the floor.`,
      body: `${gap.nights} nights from ${gap.checkIn}. ${offerLine}. ${offer.rationale}`,
      cta: 'Request the nights',
      offer: offerLine,
    },
    {
      headline: 'A private Utah house, not a markdown.',
      body: `${name} — ${HOUSE_LINE[gap.propertyId]}. ${offerLine}.`,
      cta: 'See the house',
      offer: offerLine,
    },
  ];
}

export function generateCreativeCampaignConcept(gap: OccupancyGap, offer: RateOffer): CampaignConcept {
  const [primary, secondary] = variantPair(gap, offer);
  const name = inventoryLabel(gap.propertyId);
  const event = gap.matchedEvent;
  const slug = campaignSlug(gap.propertyId, event?.id, gap.checkIn);
  const audience = event?.fanbaseOrigin
    ? `${event.fanbaseOrigin} · ${event.name} · ${name}`
    : event
      ? `${event.targetAudience} · ${name}`
      : `Direct guests considering ${name}`;
  const eyebrow = event
    ? event.category.replace(/_/g, ' ').toUpperCase()
    : gap.recommendedStrategy === 'wing_split_offer'
      ? 'WING SPLIT'
      : 'OPEN NIGHTS';
  const highlights = [
    name,
    event ? event.name : `${gap.nights} open nights`,
    offer.promoLabel,
    gap.propertyId.startsWith('river') ? 'Vivian Park, on the Provo River' : 'Lindon, Utah Valley',
  ];
  if (offer.wingSplits && offer.wingSplits.length === 3) {
    highlights.push(
      `Or a wing: ${offer.wingSplits.map((wing) => `${wing.name} from ${money(wing.nightlyCents)}`).join(' · ')}`,
    );
  }
  return {
    title: `${event?.name ?? 'Open nights'} · ${name}`,
    slug,
    audienceSegment: audience,
    channels: ['google_ads', 'meta_ads', 'email_outreach', 'social_organic', 'landing_offer'],
    variants: [primary, secondary],
    landing: {
      slug,
      propertyId: gap.propertyId,
      eyebrow,
      headline: primary.headline,
      subheadline: secondary.headline,
      eventContext: event
        ? `${event.name} · ${event.venue} · ${event.startDate} to ${event.endDate}`
        : `${gap.checkIn} to ${gap.checkOut}`,
      targetCheckIn: gap.checkIn,
      targetCheckOut: gap.checkOut,
      highlights,
      promoLabel: offer.promoLabel,
    },
    keywords: [
      `${event?.name ?? name} lodging`,
      `luxury rental near ${event?.venue ?? 'Provo Canyon'}`,
      `${name} Utah`,
      event?.fanbaseOrigin ? `${event.fanbaseOrigin} BYU weekend stay` : 'Provo Canyon estate',
    ],
    socialPost: `${primary.headline} ${primary.body}`,
    email: {
      subject: primary.headline,
      preview: secondary.headline,
      text: `${primary.body}\n\n${secondary.body}`,
    },
  };
}

function bookedEquivalent(stays: readonly StayInput[], house: RentalHouseId, night: string): number {
  if (house !== 'river') return occupiedInventory(stays, house, night) ? 1 : 0;
  let wings = 0;
  for (const unit of RIVER_UNITS) {
    if (occupiedInventory(stays, `river:${unit}`, night)) wings += 1;
  }
  return wings / RIVER_UNITS.length;
}

function stayNightsIn(stay: StayInput, start: string, end: string): number {
  const from = stay.checkIn > start ? stay.checkIn : start;
  const to = stay.checkOut < end ? stay.checkOut : end;
  return to > from ? eachNight(from, to).length : 0;
}

export function computeOccupancyForecast(
  stays: readonly StayInput[],
  asOf: string,
  events: readonly DemandEvent[] = UTAH_DEMAND_EVENTS,
): HouseForecast[] {
  const houses: Array<{ id: RentalHouseId; name: string }> = [
    { id: 'river', name: 'The River House' },
    { id: 'ranch', name: 'The Ranch House' },
    { id: 'lindon', name: 'The Lindon House' },
  ];
  return houses.map((house) => {
    const windows = ([30, 60, 90] as const).map((days): OccupancyWindow => {
      const end = addDays(asOf, days);
      let equivalent = 0;
      let anyBooked = 0;
      let askSum = 0;
      let askNights = 0;
      for (let i = 0; i < days; i += 1) {
        const night = addDays(asOf, i);
        const portion = bookedEquivalent(stays, house.id, night);
        equivalent += portion;
        if (portion > 0) anyBooked += 1;
        if (sellableNight(house.id, night)) {
          askSum += nightAsk(house.id, night).guest;
          askNights += 1;
        }
      }
      const openEquivalent = Math.max(0, days - equivalent);
      let bookedRevenueCents = 0;
      for (const stay of stays) {
        if (!holdsNight(stay) || stay.status === 'blocked') continue;
        if (houseOf(stay.propertyId) !== house.id) continue;
        const total = eachNight(stay.checkIn, stay.checkOut).length;
        const inside = stayNightsIn(stay, asOf, end);
        if (total <= 0 || inside <= 0) continue;
        bookedRevenueCents += Math.round((inside / total) * (Number(stay.payout) || 0) * 100);
      }
      const boost = events.reduce((max, event) => {
        if (!event.targetHouses.includes(house.id)) return max;
        const window = eventWindow(event);
        if (!rangesOverlap(asOf, end, window.start, window.end)) return max;
        return Math.max(max, event.estimatedDemandBoostPct);
      }, 0);
      const capture = Math.min(0.7, 0.25 + boost / 200);
      const avgAskCents = askNights > 0 ? Math.round((askSum / askNights) * 100) : 0;
      const projectedRevenueCents = bookedRevenueCents + Math.round(openEquivalent * avgAskCents * capture);
      const occupancyPct = days > 0 ? Math.round((equivalent / days) * 1000) / 10 : 0;
      return {
        days,
        nights: days,
        bookedNights: anyBooked,
        openNights: Math.round(openEquivalent * 10) / 10,
        occupancyPct,
        bookedRevenueCents,
        projectedRevenueCents,
        note:
          house.id === 'river'
            ? 'Three wings. A night with one wing sold counts as one third of the house.'
            : undefined,
      };
    });
    return { propertyId: house.id, name: house.name, windows };
  });
}

export function upcomingEvents(
  asOf: string,
  horizonDays = DEMAND_HORIZON_DAYS,
  events: readonly DemandEvent[] = UTAH_DEMAND_EVENTS,
): DemandEvent[] {
  const end = addDays(asOf, horizonDays);
  return events
    .filter((event) => addDays(event.endDate, 1) > asOf && event.startDate < end)
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || b.estimatedDemandBoostPct - a.estimatedDemandBoostPct);
}

export function parseDemandEvent(input: unknown): { ok: true; event: DemandEvent } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: 'An event needs a name, dates, and a venue.' };
  const raw = input as Record<string, unknown>;
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  const venue = typeof raw.venue === 'string' ? raw.venue.trim() : '';
  const targetAudience = typeof raw.targetAudience === 'string' ? raw.targetAudience.trim() : '';
  const startDate = typeof raw.startDate === 'string' ? raw.startDate : '';
  const endDate = typeof raw.endDate === 'string' ? raw.endDate : '';
  const category = raw.category as DemandCategory;
  if (!name || !venue || !targetAudience) return { ok: false, error: 'Name, venue, and audience are required.' };
  if (!CATEGORIES.includes(category)) return { ok: false, error: 'That event category is not one this calendar uses.' };
  if (!isRealDay(startDate) || !isRealDay(endDate) || endDate < startDate) {
    return { ok: false, error: 'Start and end need to be real dates, with the end on or after the start.' };
  }
  const boost = Number(raw.estimatedDemandBoostPct);
  if (!Number.isFinite(boost) || boost < 0 || boost > 300) {
    return { ok: false, error: 'Demand boost needs to be a percent from 0 to 300.' };
  }
  const distance = Number(raw.distanceMin);
  if (!Number.isFinite(distance) || distance < 0 || distance > 24 * 60) {
    return { ok: false, error: 'Distance needs to be minutes from the venue.' };
  }
  const houses = Array.isArray(raw.targetHouses)
    ? raw.targetHouses.filter((house): house is RentalHouseId => house === 'ranch' || house === 'lindon' || house === 'river')
    : [];
  if (houses.length === 0) return { ok: false, error: 'Pick at least one of Ranch, Lindon, or River.' };
  const id = slugify(typeof raw.id === 'string' && raw.id.trim() ? raw.id : `${name}-${startDate}`);
  const fanbaseOrigin = typeof raw.fanbaseOrigin === 'string' && raw.fanbaseOrigin.trim() ? raw.fanbaseOrigin.trim() : undefined;
  return {
    ok: true,
    event: {
      id,
      name,
      category,
      startDate,
      endDate,
      venue,
      distanceMin: Math.round(distance),
      targetAudience,
      estimatedDemandBoostPct: Math.round(boost),
      targetHouses: [...new Set(houses)],
      fanbaseOrigin,
    },
  };
}
