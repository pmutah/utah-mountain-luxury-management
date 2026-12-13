/**
 * Twelve-month STR cash-flow forecast for the owner dashboard.
 *
 * Ranch and River pay Brandon the management fee from `owner-fee.ts` on rent after cleaning, then the
 * net splits in half with Todd. Lindon is Brandon's alone: no fee, no Todd share, and that house is left
 * out of the result when `hideLindon` is set, which is the read-only partner view.
 *
 * Every money field is an integer number of cents. A year is the sum of its monthly waterfalls, so the fee
 * is not charged a second time on the annual total. Occupancy, ADR, and costs are planning allowances.
 * This module does not read a reservation, an expense, or a rate card, and it cannot post one.
 */
import { MANAGEMENT_FEE_LABEL, MANAGEMENT_FEE_PERCENT, SPLIT_HOUSES } from './owner-fee';

/** Stable marker so a public page that copied this model fails the leak guard. */
export const FORECAST_PLANNING_MARKER = 'uml-planning-forecast-v1';

export const FORECAST_KIND = 'planning-forecast' as const;

export const FORECAST_DISCLAIMER =
  'Planning forecast only. Occupancy, ADR, cleaning, operating costs, utilities, and the reserve are allowances for the next 12 months. This does not read or change the books, a reservation, or a saved expense. Debt service is not copied from the statement. Construction bills and household purchases are outside this forecast.';

/** January 2027 is the default forward window. Callers may pass any `YYYY-MM`. */
export const DEFAULT_FORECAST_START = '2027-01';

/** Percent of gross booking revenue held for capex and maintenance before the split. */
export const DEFAULT_RESERVE_PCT = 5;

/**
 * Planning ceiling so a peak month still leaves a few nights for turns.
 * 9500 basis points is 95.00%.
 */
export const MAX_OCCUPANCY_BPS = 9_500;

/**
 * Marketplace host keep, in basis points. 8450 is 84.50%, the Airbnb host keep used for pace.
 * Direct nights keep the full planning ADR. This file does not import the pace module.
 */
export const OTA_KEEP_BPS = 8_450;

export const DIRECT_KEEP_BPS = 10_000;

export const FORECAST_LIMITS = {
  occupancyDeltaMin: -30,
  occupancyDeltaMax: 20,
  adrDeltaMin: -25,
  adrDeltaMax: 25,
  directMixMin: 0,
  directMixMax: 100,
  reserveMin: 0,
  reserveMax: 15,
} as const;

export const SCENARIO_ORDER = ['conservative', 'base', 'peak'] as const;

export type ForecastScenarioId = (typeof SCENARIO_ORDER)[number];

export type ForecastHouseId = 'ranch' | 'river' | 'lindon';

export type ForecastOwnership = 'split' | 'brandon';

export type ScenarioPreset = {
  id: ForecastScenarioId;
  label: string;
  detail: string;
  /** Multiplier on the seasonal occupancy curve, in basis points. 10000 is 1.00x. */
  occupancyScaleBps: number;
  /** Multiplier on the planning ADR, in basis points. 10000 is 1.00x. */
  adrScaleBps: number;
  /** Percent of occupied nights treated as direct. The rest keep the marketplace rate. */
  directMixPct: number;
};

export const SCENARIO_PRESETS: Record<ForecastScenarioId, ScenarioPreset> = {
  conservative: {
    id: 'conservative',
    label: 'Conservative',
    detail: 'Softer Utah demand, a lower ADR, and more marketplace stays.',
    occupancyScaleBps: 8_200,
    adrScaleBps: 9_200,
    directMixPct: 18,
  },
  base: {
    id: 'base',
    label: 'Base',
    detail: 'A typical Utah year: wedding season in the valley, canyon summer, and a winter bump at the river.',
    occupancyScaleBps: 10_000,
    adrScaleBps: 10_000,
    directMixPct: 35,
  },
  peak: {
    id: 'peak',
    label: 'Peak',
    detail: 'A strong Utah year, fuller weekends, a higher ADR, and more direct stays.',
    occupancyScaleBps: 11_500,
    adrScaleBps: 11_200,
    directMixPct: 55,
  },
};

const PARTNER_SPLIT_NOTE = `Ranch and River pay a ${MANAGEMENT_FEE_LABEL} management fee to Brandon, then the net splits 50/50 with Todd. Brandon's total is that fee plus half of the net.`;

const OWNER_SPLIT_NOTE = `${PARTNER_SPLIT_NOTE} Lindon has no management fee and stays with Brandon.`;

const PARTNER_WATERFALL_NOTE =
  "The reserve is a percent of gross booking revenue, taken before the split. An odd cent of net stays with Brandon & Stephanie so the two halves equal the net. Totals add the months. The fee is not charged again on the year.";

const OWNER_WATERFALL_NOTE = `${PARTNER_WATERFALL_NOTE} Lindon's net is Brandon's, in full.`;

export type ForecastControls = {
  /** First month of the horizon, `YYYY-MM`. Invalid values use `DEFAULT_FORECAST_START`. */
  startMonth?: string;
  scenario?: ForecastScenarioId;
  /** Percentage points added to the seasonal occupancy curve. */
  occupancyDeltaPts?: number;
  /** Percent added to the scenario ADR. `-10` is 0.90x after the scenario scale. */
  adrDeltaPct?: number;
  /** Percent of occupied nights booked direct. Omit to use the scenario preset. */
  directMixPct?: number;
  /** Whole percent of gross held as capex and maintenance reserve. */
  reservePct?: number;
  /** Omit Lindon, its name, and its cash from the result. */
  hideLindon?: boolean;
};

export type AppliedForecastControls = {
  startMonth: string;
  scenario: ForecastScenarioId;
  occupancyDeltaPts: number;
  adrDeltaPct: number;
  directMixPct: number;
  reservePct: number;
  hideLindon: boolean;
};

/** Integer cents. A year is the sum of months, so these fields already include monthly rounding. */
export type ForecastMoney = {
  grossCents: number;
  cleaningCents: number;
  /** Gross minus cleaning. The fee basis. Negative when cleaning exceeds gross. */
  feeBasisCents: number;
  managementFeeCents: number;
  operatingCents: number;
  utilityCents: number;
  reserveCents: number;
  netDistributableCents: number;
  /** Half of net on a split house, or the entire net when the house is Brandon's alone. */
  brandonSplitCents: number;
  /** Management fee plus `brandonSplitCents`. */
  brandonCents: number;
  toddCents: number;
};

export type ForecastActivity = {
  days: number;
  occupiedNights: number;
  /** Occupied nights over days, in basis points. */
  occupancyBps: number;
};

export type ForecastSlice = ForecastMoney & ForecastActivity;

export type HouseForecast = ForecastSlice & {
  houseId: ForecastHouseId;
  houseName: string;
  ownership: ForecastOwnership;
  ownershipLabel: string;
  adrCents: number;
  directMixBps: number;
};

export type HouseMonthForecast = HouseForecast & {
  month: string;
};

export type MonthForecast = ForecastSlice & {
  month: string;
  label: string;
  shortLabel: string;
  houses: HouseMonthForecast[];
};

export type PortfolioForecast = {
  kind: typeof FORECAST_KIND;
  marker: typeof FORECAST_PLANNING_MARKER;
  /** Always false. The forecast cannot post a ledger row. */
  mutatesBooks: false;
  disclaimer: string;
  splitNote: string;
  waterfallNote: string;
  scenario: ForecastScenarioId;
  scenarioLabel: string;
  scenarioDetail: string;
  hideLindon: boolean;
  reserveBasis: 'gross';
  applied: AppliedForecastControls;
  houses: HouseForecast[];
  months: MonthForecast[];
  totals: ForecastSlice;
};

export type PartnerWaterfallInput = {
  house: ForecastHouseId;
  grossCents: number;
  cleaningCents: number;
  operatingCents: number;
  utilityCents: number;
  reservePct: number;
};

export type PartnerWaterfall = ForecastMoney & {
  house: ForecastHouseId;
  ownership: ForecastOwnership;
};

type HousePlan = {
  id: ForecastHouseId;
  name: string;
  /** Planning host ADR in cents. Not a guest quote and not a ledger balance. */
  adrCents: number;
  cleaningFeeCents: number;
  avgLosNights: number;
  operatingCents: number;
  utilityFixedCents: number;
  utilityPerNightCents: number;
  /** January through December occupancy, in basis points. */
  occupancyBps: readonly number[];
};

/**
 * Seasonal curves for Utah County weddings and reunions, plus Provo Canyon at the river.
 * Winter is quieter in the valley. The canyon keeps a winter bump. Summer is the peak.
 */
const HOUSE_PLANS: readonly HousePlan[] = [
  {
    id: 'ranch',
    name: 'The Ranch House',
    adrCents: 64_000,
    cleaningFeeCents: 35_000,
    avgLosNights: 3,
    operatingCents: 95_000,
    utilityFixedCents: 28_000,
    utilityPerNightCents: 1_200,
    occupancyBps: [3600, 4000, 4600, 5500, 7000, 8000, 8400, 8200, 6800, 5200, 4000, 4600],
  },
  {
    id: 'lindon',
    name: 'The Lindon House',
    adrCents: 28_000,
    cleaningFeeCents: 16_000,
    avgLosNights: 3,
    operatingCents: 42_000,
    utilityFixedCents: 18_000,
    utilityPerNightCents: 800,
    occupancyBps: [2800, 3000, 3600, 4400, 5400, 6000, 6200, 6000, 5000, 4200, 3200, 3800],
  },
  {
    id: 'river',
    name: 'The River House',
    adrCents: 145_000,
    cleaningFeeCents: 60_000,
    avgLosNights: 4,
    operatingCents: 180_000,
    utilityFixedCents: 45_000,
    utilityPerNightCents: 2_200,
    occupancyBps: [4800, 5200, 4200, 5000, 6600, 8600, 9200, 9000, 7600, 5800, 3800, 5600],
  },
];

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

const SPLIT_IDS: readonly string[] = SPLIT_HOUSES;

for (const plan of HOUSE_PLANS) {
  if (plan.occupancyBps.length !== 12) {
    throw new Error(`Forecast season for ${plan.id} must cover 12 months`);
  }
}

/** Half away from zero. Every rate in this forecast that misses a cent uses this. */
export function roundRatio(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return 0;
  const negative = numerator < 0 !== denominator < 0;
  const n = Math.abs(Math.trunc(numerator));
  const d = Math.abs(Math.trunc(denominator));
  const quotient = Math.floor(n / d);
  const remainder = n % d;
  const rounded = remainder * 2 >= d ? quotient + 1 : quotient;
  return negative ? -rounded : rounded;
}

export function formatForecastMoney(cents: number): string {
  if (!Number.isFinite(cents)) return '$0.00';
  const negative = cents < 0;
  const absolute = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(absolute / 100);
  const rem = absolute % 100;
  const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}$${grouped}.${String(rem).padStart(2, '0')}`;
}

/** One decimal percent from basis points. 3600 becomes `36.0%`. */
export function formatOccupancyBps(bps: number): string {
  if (!Number.isFinite(bps)) return '0.0%';
  const tenths = roundRatio(Math.trunc(bps), 10);
  const negative = tenths < 0;
  const absolute = Math.abs(tenths);
  const whole = Math.floor(absolute / 10);
  const fraction = absolute % 10;
  return `${negative ? '-' : ''}${whole}.${fraction}%`;
}

/** Blended host keep for a direct-mix share, in basis points. */
export function channelKeepBps(directMixBps: number): number {
  const mix = clamp(Math.trunc(directMixBps), 0, 10_000);
  return roundRatio(mix * DIRECT_KEEP_BPS + (10_000 - mix) * OTA_KEEP_BPS, 10_000);
}

export function forecastHouseIds(hideLindon: boolean): ForecastHouseId[] {
  return visiblePlans(hideLindon).map((plan) => plan.id);
}

function isScenario(value: unknown): value is ForecastScenarioId {
  return typeof value === 'string' && (SCENARIO_ORDER as readonly string[]).includes(value);
}

function ownershipOf(house: ForecastHouseId): ForecastOwnership {
  return SPLIT_IDS.includes(house) ? 'split' : 'brandon';
}

function visiblePlans(hideLindon: boolean): HousePlan[] {
  if (!hideLindon) return [...HOUSE_PLANS];
  return HOUSE_PLANS.filter((plan) => plan.id !== 'lindon');
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function integerOr(value: number | undefined, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return clamp(Math.round(value), min, max);
}

function nonNegativeCents(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  const truncated = Math.trunc(value);
  return truncated > 0 ? truncated : 0;
}

function canonicalMonth(value: string | undefined): string {
  if (!value || !/^\d{4}-\d{2}$/.test(value)) return DEFAULT_FORECAST_START;
  const month = Number(value.slice(5, 7));
  if (month < 1 || month > 12) return DEFAULT_FORECAST_START;
  return value;
}

function shiftMonth(month: string, offset: number): string {
  const year = Number(month.slice(0, 4));
  const mon = Number(month.slice(5, 7));
  const date = new Date(Date.UTC(year, mon - 1 + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function daysInMonth(month: string): number {
  const year = Number(month.slice(0, 4));
  const mon = Number(month.slice(5, 7));
  return new Date(Date.UTC(year, mon, 0)).getUTCDate();
}

function monthIndex(month: string): number {
  return Number(month.slice(5, 7)) - 1;
}

function monthLabel(month: string): string {
  const index = monthIndex(month);
  return `${MONTH_SHORT[index] ?? month} ${month.slice(0, 4)}`;
}

function zeroMoney(): ForecastMoney {
  return {
    grossCents: 0,
    cleaningCents: 0,
    feeBasisCents: 0,
    managementFeeCents: 0,
    operatingCents: 0,
    utilityCents: 0,
    reserveCents: 0,
    netDistributableCents: 0,
    brandonSplitCents: 0,
    brandonCents: 0,
    toddCents: 0,
  };
}

function addMoney(left: ForecastMoney, right: ForecastMoney): ForecastMoney {
  return {
    grossCents: left.grossCents + right.grossCents,
    cleaningCents: left.cleaningCents + right.cleaningCents,
    feeBasisCents: left.feeBasisCents + right.feeBasisCents,
    managementFeeCents: left.managementFeeCents + right.managementFeeCents,
    operatingCents: left.operatingCents + right.operatingCents,
    utilityCents: left.utilityCents + right.utilityCents,
    reserveCents: left.reserveCents + right.reserveCents,
    netDistributableCents: left.netDistributableCents + right.netDistributableCents,
    brandonSplitCents: left.brandonSplitCents + right.brandonSplitCents,
    brandonCents: left.brandonCents + right.brandonCents,
    toddCents: left.toddCents + right.toddCents,
  };
}

function finishActivity(days: number, occupiedNights: number): ForecastActivity {
  return {
    days,
    occupiedNights,
    occupancyBps: days > 0 ? roundRatio(occupiedNights * 10_000, days) : 0,
  };
}

function feeOnBasis(basisCents: number): number {
  if (basisCents <= 0) return 0;
  return roundRatio(basisCents * MANAGEMENT_FEE_PERCENT, 100);
}

/**
 * One house, one set of cent inputs.
 *
 * Fee basis is gross minus cleaning. The fee is the shared management percent of a positive basis, and
 * zero on Lindon or on a loss. Operating costs, utilities, and the reserve come off next. What remains
 * is net distributable cash. Ranch and River split that net in half. Lindon pays it all to Brandon.
 * Brandon's published total on a split house is the fee plus his half.
 */
export function partnerWaterfall(input: PartnerWaterfallInput): PartnerWaterfall {
  const house = input.house;
  const ownership = ownershipOf(house);
  const grossCents = nonNegativeCents(input.grossCents);
  const cleaningCents = nonNegativeCents(input.cleaningCents);
  const operatingCents = nonNegativeCents(input.operatingCents);
  const utilityCents = nonNegativeCents(input.utilityCents);
  const reservePct = integerOr(input.reservePct, 0, FORECAST_LIMITS.reserveMin, FORECAST_LIMITS.reserveMax);
  const reserveCents = roundRatio(grossCents * reservePct * 100, 10_000);
  const feeBasisCents = grossCents - cleaningCents;
  const managementFeeCents = ownership === 'brandon' ? 0 : feeOnBasis(feeBasisCents);
  const netDistributableCents = grossCents - cleaningCents - managementFeeCents - operatingCents - utilityCents - reserveCents;
  const toddCents = ownership === 'brandon' ? 0 : Math.trunc(netDistributableCents / 2);
  const brandonSplitCents = ownership === 'brandon' ? netDistributableCents : netDistributableCents - toddCents;
  const brandonCents = managementFeeCents + brandonSplitCents;
  return {
    house,
    ownership,
    grossCents,
    cleaningCents,
    feeBasisCents,
    managementFeeCents,
    operatingCents,
    utilityCents,
    reserveCents,
    netDistributableCents,
    brandonSplitCents,
    brandonCents,
    toddCents,
  };
}

type Normalized = AppliedForecastControls & {
  occupancyScaleBps: number;
  adrScaleBps: number;
  directMixBps: number;
  scenarioLabel: string;
  scenarioDetail: string;
};

function normalize(input: ForecastControls): Normalized {
  const scenario = isScenario(input.scenario) ? input.scenario : 'base';
  const preset = SCENARIO_PRESETS[scenario];
  const directMixPct = integerOr(input.directMixPct, preset.directMixPct, FORECAST_LIMITS.directMixMin, FORECAST_LIMITS.directMixMax);
  return {
    startMonth: canonicalMonth(input.startMonth),
    scenario,
    occupancyDeltaPts: integerOr(input.occupancyDeltaPts, 0, FORECAST_LIMITS.occupancyDeltaMin, FORECAST_LIMITS.occupancyDeltaMax),
    adrDeltaPct: integerOr(input.adrDeltaPct, 0, FORECAST_LIMITS.adrDeltaMin, FORECAST_LIMITS.adrDeltaMax),
    directMixPct,
    reservePct: integerOr(input.reservePct, DEFAULT_RESERVE_PCT, FORECAST_LIMITS.reserveMin, FORECAST_LIMITS.reserveMax),
    hideLindon: input.hideLindon === true,
    occupancyScaleBps: preset.occupancyScaleBps,
    adrScaleBps: preset.adrScaleBps,
    directMixBps: directMixPct * 100,
    scenarioLabel: preset.label,
    scenarioDetail: preset.detail,
  };
}

function scaledAdrCents(baseCents: number, controls: Normalized): number {
  const deltaBps = 10_000 + controls.adrDeltaPct * 100;
  return roundRatio(baseCents * controls.adrScaleBps * deltaBps, 100_000_000);
}

function scaledOccupancyBps(seasonBps: number, controls: Normalized): number {
  const scaled = roundRatio(seasonBps * controls.occupancyScaleBps, 10_000);
  return clamp(scaled + controls.occupancyDeltaPts * 100, 0, MAX_OCCUPANCY_BPS);
}

function projectHouse(plan: HousePlan, month: string, controls: Normalized): HouseMonthForecast {
  const ownership = ownershipOf(plan.id);
  const days = daysInMonth(month);
  const occupancyBps = scaledOccupancyBps(plan.occupancyBps[monthIndex(month)] ?? 0, controls);
  const occupiedNights = Math.min(days, roundRatio(days * occupancyBps, 10_000));
  const adrCents = scaledAdrCents(plan.adrCents, controls);
  const keepBps = channelKeepBps(controls.directMixBps);
  const grossCents = roundRatio(occupiedNights * adrCents * keepBps, 10_000);
  const los = plan.avgLosNights > 0 ? plan.avgLosNights : 1;
  const cleaningCents = occupiedNights === 0 ? 0 : roundRatio(occupiedNights * plan.cleaningFeeCents, los);
  const utilityCents = plan.utilityFixedCents + occupiedNights * plan.utilityPerNightCents;
  const waterfall = partnerWaterfall({
    house: plan.id,
    grossCents,
    cleaningCents,
    operatingCents: plan.operatingCents,
    utilityCents,
    reservePct: controls.reservePct,
  });
  return {
    ...waterfall,
    ...finishActivity(days, occupiedNights),
    houseId: plan.id,
    houseName: plan.name,
    ownership,
    ownershipLabel: ownership === 'split' ? 'Fee, then 50/50' : '100% Brandon',
    adrCents,
    directMixBps: controls.directMixBps,
    month,
  };
}

function projectMonth(month: string, controls: Normalized): MonthForecast {
  const houses = visiblePlans(controls.hideLindon).map((plan) => projectHouse(plan, month, controls));
  const money = houses.reduce((sum, house) => addMoney(sum, house), zeroMoney());
  const days = houses.reduce((sum, house) => sum + house.days, 0);
  const occupiedNights = houses.reduce((sum, house) => sum + house.occupiedNights, 0);
  return {
    ...money,
    ...finishActivity(days, occupiedNights),
    month,
    label: monthLabel(month),
    shortLabel: MONTH_SHORT[monthIndex(month)] ?? month,
    houses,
  };
}

function rollupHouses(months: readonly MonthForecast[]): HouseForecast[] {
  const ids = months[0]?.houses.map((house) => house.houseId) ?? [];
  return ids.map((houseId) => {
    const rows = months.flatMap((month) => month.houses.filter((house) => house.houseId === houseId));
    const first = rows[0];
    const money = rows.reduce((sum, row) => addMoney(sum, row), zeroMoney());
    const days = rows.reduce((sum, row) => sum + row.days, 0);
    const occupiedNights = rows.reduce((sum, row) => sum + row.occupiedNights, 0);
    return {
      ...money,
      ...finishActivity(days, occupiedNights),
      houseId,
      houseName: first?.houseName ?? houseId,
      ownership: first?.ownership ?? ownershipOf(houseId),
      ownershipLabel: first?.ownershipLabel ?? '',
      adrCents: first?.adrCents ?? 0,
      directMixBps: first?.directMixBps ?? 0,
    };
  });
}

/** Twelve-month portfolio forecast. Pure. The input object is not changed. */
export function forecastPortfolio(input: ForecastControls = {}): PortfolioForecast {
  const controls = normalize(input);
  const months: MonthForecast[] = [];
  for (let index = 0; index < 12; index += 1) {
    months.push(projectMonth(shiftMonth(controls.startMonth, index), controls));
  }
  const houses = rollupHouses(months);
  const money = houses.reduce((sum, house) => addMoney(sum, house), zeroMoney());
  const days = houses.reduce((sum, house) => sum + house.days, 0);
  const occupiedNights = houses.reduce((sum, house) => sum + house.occupiedNights, 0);
  const hideLindon = controls.hideLindon;
  return {
    kind: FORECAST_KIND,
    marker: FORECAST_PLANNING_MARKER,
    mutatesBooks: false,
    disclaimer: FORECAST_DISCLAIMER,
    splitNote: hideLindon ? PARTNER_SPLIT_NOTE : OWNER_SPLIT_NOTE,
    waterfallNote: hideLindon ? PARTNER_WATERFALL_NOTE : OWNER_WATERFALL_NOTE,
    scenario: controls.scenario,
    scenarioLabel: controls.scenarioLabel,
    scenarioDetail: controls.scenarioDetail,
    hideLindon,
    reserveBasis: 'gross',
    applied: {
      startMonth: controls.startMonth,
      scenario: controls.scenario,
      occupancyDeltaPts: controls.occupancyDeltaPts,
      adrDeltaPct: controls.adrDeltaPct,
      directMixPct: controls.directMixPct,
      reservePct: controls.reservePct,
      hideLindon,
    },
    houses,
    months,
    totals: { ...money, ...finishActivity(days, occupiedNights) },
  };
}
