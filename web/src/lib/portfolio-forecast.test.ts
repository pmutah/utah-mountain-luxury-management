/**
 * Owner cash-flow forecast. The arithmetic is the ownership rule, in cents, and the partner view
 * cannot see Lindon. Public guest pages must not import the model or its prices.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { MANAGEMENT_FEE_LABEL, MANAGEMENT_FEE_PERCENT, managementFee } from './owner-fee.ts';
import {
  DEFAULT_FORECAST_START,
  DEFAULT_RESERVE_PCT,
  DIRECT_KEEP_BPS,
  FORECAST_DISCLAIMER,
  FORECAST_KIND,
  FORECAST_PLANNING_MARKER,
  MAX_OCCUPANCY_BPS,
  OTA_KEEP_BPS,
  SCENARIO_ORDER,
  SCENARIO_PRESETS,
  channelKeepBps,
  forecastHouseIds,
  forecastPortfolio,
  formatForecastMoney,
  partnerWaterfall,
  roundRatio,
  type ForecastMoney,
  type PortfolioForecast,
} from './portfolio-forecast.ts';

const ROOT = new URL('../../', import.meta.url);

function readRel(rel: string): string {
  return readFileSync(new URL(rel, ROOT), 'utf8');
}

function codeOnly(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

const LIB = readRel('src/lib/portfolio-forecast.ts');
const STUDIO = readRel('src/components/PortfolioForecastStudio.tsx');
const LIB_CODE = codeOnly(LIB);
const STUDIO_CODE = codeOnly(STUDIO);

const PUBLIC_PATHS = [
  'src/components/HouseSite.tsx',
  'src/components/HouseListing.tsx',
  'src/lib/house-page.ts',
  'src/lib/public-concierge.ts',
  'src/lib/listing.ts',
  'public/llms.txt',
  'public/privacy.html',
  'public/terms.html',
  'public/accessibility.html',
];

const SECRET = /(?:sk_live_[A-Za-z0-9]+|sk_test_[A-Za-z0-9]+|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY|api[_-]?key\s*[:=]\s*['"][^'"]{8,}|password\s*[:=]\s*['"][^'"]{8,}|Bearer\s+[A-Za-z0-9\-._]{20,})/;

const MONEY_KEYS = [
  'grossCents',
  'cleaningCents',
  'feeBasisCents',
  'managementFeeCents',
  'operatingCents',
  'utilityCents',
  'reserveCents',
  'netDistributableCents',
  'brandonSplitCents',
  'brandonCents',
  'toddCents',
] as const satisfies readonly (keyof ForecastMoney)[];

function assertIntegers(money: ForecastMoney) {
  for (const key of MONEY_KEYS) {
    assert.equal(Number.isInteger(money[key]), true, `${key} is not a whole number of cents`);
  }
}

function reconciles(money: ForecastMoney) {
  assert.equal(
    money.brandonCents + money.toddCents + money.cleaningCents + money.operatingCents + money.utilityCents + money.reserveCents,
    money.grossCents,
  );
}

function lindonLeaks(value: unknown): string[] {
  const leaks: string[] = [];
  const walk = (node: unknown, path: string) => {
    if (typeof node === 'string') {
      if (/lindon/i.test(node)) leaks.push(`${path}: ${node}`);
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${path}[${index}]`));
      return;
    }
    if (node && typeof node === 'object') {
      for (const [key, child] of Object.entries(node)) {
        if (key === 'hideLindon') continue;
        if (/lindon/i.test(key)) leaks.push(`${path}.${key}`);
        walk(child, path ? `${path}.${key}` : key);
      }
    }
  };
  walk(value, '');
  return leaks;
}

test('Ranch and River take the management fee on gross host revenue, then split the net in half', () => {
  assert.match(LIB, /from '\.\/owner-fee'/);
  assert.equal(/\*\s*0\.2\b/.test(LIB_CODE), false);
  assert.equal(/\b20\s?%/.test(LIB_CODE), false);
  assert.match(LIB_CODE, /basisCents \* MANAGEMENT_FEE_PERCENT/);
  assert.equal(MANAGEMENT_FEE_PERCENT, 20);

  const input = {
    grossCents: 1_000_000,
    cleaningCents: 35_000,
    operatingCents: 80_000,
    utilityCents: 20_000,
    reservePct: 5,
  };
  const ranch = partnerWaterfall({ house: 'ranch', ...input });
  const river = partnerWaterfall({ house: 'river', ...input });

  assert.equal(ranch.feeBasisCents, 1_000_000);
  assert.equal(ranch.managementFeeCents, 200_000);
  assert.equal(ranch.managementFeeCents, Math.round(managementFee(10000) * 100));
  assert.equal(ranch.reserveCents, 50_000);
  assert.equal(ranch.netDistributableCents, 615_000);
  assert.equal(ranch.brandonSplitCents, 307_500);
  assert.equal(ranch.toddCents, 307_500);
  assert.equal(ranch.brandonCents, 507_500);
  assert.equal(ranch.ownership, 'split');
  assert.deepEqual(
    {
      fee: river.managementFeeCents,
      net: river.netDistributableCents,
      brandon: river.brandonCents,
      todd: river.toddCents,
    },
    { fee: ranch.managementFeeCents, net: ranch.netDistributableCents, brandon: ranch.brandonCents, todd: ranch.toddCents },
  );
  reconciles(ranch);
  assertIntegers(ranch);
  assert.match(MANAGEMENT_FEE_LABEL, /%$/);
});

test('the fee matches the shared owner-fee helper on whole-dollar bases', () => {
  for (const dollars of [0, 1, 33, 100, 1000, 9650]) {
    const row = partnerWaterfall({
      house: 'river',
      grossCents: dollars * 100,
      cleaningCents: 0,
      operatingCents: 0,
      utilityCents: 0,
      reservePct: 0,
    });
    assert.equal(row.managementFeeCents, Math.round(managementFee(dollars) * 100), `basis $${dollars}`);
  }
});

test('an odd distributable cent stays with Brandon so the halves equal the net', () => {
  const row = partnerWaterfall({
    house: 'ranch',
    grossCents: 1_000_001,
    cleaningCents: 0,
    operatingCents: 0,
    utilityCents: 0,
    reservePct: 0,
  });
  assert.equal(row.managementFeeCents, 200_000);
  assert.equal(row.netDistributableCents, 800_001);
  assert.equal(row.toddCents, 400_000);
  assert.equal(row.brandonSplitCents, 400_001);
  assert.equal(row.brandonCents, 600_001);
  assert.equal(row.brandonSplitCents + row.toddCents, row.netDistributableCents);
  assert.equal(roundRatio(20_060, 100), 201);
  assert.equal(roundRatio(-1, 2), -1);
});

test('a loss splits, and the fee is on gross revenue even when cleaning exceeds it', () => {
  const loss = partnerWaterfall({
    house: 'river',
    grossCents: 0,
    cleaningCents: 0,
    operatingCents: 10_000,
    utilityCents: 0,
    reservePct: 0,
  });
  assert.equal(loss.managementFeeCents, 0);
  assert.equal(loss.netDistributableCents, -10_000);
  assert.equal(loss.brandonCents, -5_000);
  assert.equal(loss.toddCents, -5_000);
  reconciles(loss);

  const negativeBasis = partnerWaterfall({
    house: 'ranch',
    grossCents: 10_000,
    cleaningCents: 40_000,
    operatingCents: 0,
    utilityCents: 0,
    reservePct: 0,
  });
  assert.equal(negativeBasis.feeBasisCents, 10_000);
  assert.equal(negativeBasis.managementFeeCents, 2_000);
  assert.equal(negativeBasis.brandonSplitCents, -16_000);
  assert.equal(negativeBasis.toddCents, -16_000);

  const oddLoss = partnerWaterfall({
    house: 'ranch',
    grossCents: 0,
    cleaningCents: 0,
    operatingCents: 101,
    utilityCents: 0,
    reservePct: 0,
  });
  assert.equal(oddLoss.netDistributableCents, -101);
  assert.equal(oddLoss.toddCents, -50);
  assert.equal(oddLoss.brandonSplitCents, -51);
  assert.equal(oddLoss.brandonSplitCents + oddLoss.toddCents, oddLoss.netDistributableCents);

  const sanitized = partnerWaterfall({
    house: 'ranch',
    grossCents: Number.NaN,
    cleaningCents: Number.POSITIVE_INFINITY,
    operatingCents: -500,
    utilityCents: 10.4,
    reservePct: Number.NaN,
  });
  assert.equal(sanitized.grossCents, 0);
  assert.equal(sanitized.cleaningCents, 0);
  assert.equal(sanitized.operatingCents, 0);
  assert.equal(sanitized.utilityCents, 10);
  assert.equal(sanitized.netDistributableCents, -10);
  assertIntegers(sanitized);
});

test("Lindon is Brandon's in full, with no fee and no Todd share", () => {
  const input = {
    grossCents: 1_000_000,
    cleaningCents: 35_000,
    operatingCents: 80_000,
    utilityCents: 20_000,
    reservePct: 5,
  };
  const lindon = partnerWaterfall({ house: 'lindon', ...input });
  const ranch = partnerWaterfall({ house: 'ranch', ...input });
  assert.equal(lindon.ownership, 'brandon');
  assert.equal(lindon.managementFeeCents, 0);
  assert.equal(lindon.toddCents, 0);
  assert.equal(lindon.netDistributableCents, 815_000);
  assert.equal(lindon.brandonSplitCents, 815_000);
  assert.equal(lindon.brandonCents, lindon.netDistributableCents);
  assert.ok(ranch.managementFeeCents > 0);
  assert.ok(lindon.brandonCents > ranch.brandonCents);
  reconciles(lindon);

  const owner = forecastPortfolio({ scenario: 'base', hideLindon: false, startMonth: '2027-01' });
  assert.equal(owner.houses.some((house) => house.houseName === 'The Lindon House'), true);
  for (const month of owner.months) {
    const row = month.houses.find((house) => house.houseId === 'lindon');
    assert.ok(row);
    assert.equal(row.managementFeeCents, 0);
    assert.equal(row.toddCents, 0);
    assert.equal(row.brandonCents, row.netDistributableCents);
    assert.equal(row.ownershipLabel, '100% Brandon');
  }
});

test('hideLindon drops Lindon from every partner-facing field and leaves Todd unchanged', () => {
  const owner = forecastPortfolio({ scenario: 'base', hideLindon: false, startMonth: '2027-01' });
  const partner = forecastPortfolio({ scenario: 'base', hideLindon: true, startMonth: '2027-01' });
  const lindon = owner.houses.find((house) => house.houseId === 'lindon');
  assert.ok(lindon);
  assert.deepEqual(forecastHouseIds(true), ['ranch', 'river']);
  assert.deepEqual(forecastHouseIds(false), ['ranch', 'lindon', 'river']);
  assert.deepEqual(
    partner.months[0]?.houses.map((house) => house.houseId),
    ['ranch', 'river'],
  );
  assert.equal(partner.houses.some((house) => house.houseId === 'lindon'), false);
  assert.deepEqual(lindonLeaks(partner), []);
  assert.equal(partner.hideLindon, true);
  assert.match(owner.splitNote, /Lindon/);
  assert.match(owner.waterfallNote, /Lindon/);
  assert.doesNotMatch(partner.splitNote, /lindon/i);
  assert.doesNotMatch(partner.waterfallNote, /lindon/i);
  assert.match(partner.splitNote, /50\/50/);
  assert.equal(partner.totals.toddCents, owner.totals.toddCents);
  assert.equal(owner.totals.brandonCents - partner.totals.brandonCents, lindon.brandonCents);
  assert.equal(owner.totals.grossCents - partner.totals.grossCents, lindon.grossCents);
  assert.equal(owner.totals.managementFeeCents, partner.totals.managementFeeCents);
  assert.ok(owner.totals.brandonCents > partner.totals.brandonCents);
});

test('every Ranch and River month in the seasonal model keeps the fee and the 50/50 identity', () => {
  const partner = forecastPortfolio({ scenario: 'peak', hideLindon: true, startMonth: '2027-06' });
  assert.equal(partner.months.length, 12);
  for (const month of partner.months) {
    for (const row of month.houses) {
      assert.notEqual(row.houseId, 'lindon');
      const expectedFee = row.feeBasisCents > 0 ? roundRatio(row.feeBasisCents * MANAGEMENT_FEE_PERCENT, 100) : 0;
      assert.equal(row.managementFeeCents, expectedFee, `${row.houseId} ${month.month} fee`);
      assert.equal(row.brandonSplitCents + row.toddCents, row.netDistributableCents);
      assert.equal(row.brandonCents, row.managementFeeCents + row.brandonSplitCents);
      assert.ok(Math.abs(row.brandonSplitCents - row.toddCents) <= 1);
      reconciles(row);
      assertIntegers(row);
    }
    reconciles(month);
  }
  reconciles(partner.totals);
  const toddFromMonths = partner.months.reduce((sum, month) => sum + month.toddCents, 0);
  const feeFromMonths = partner.months.reduce((sum, month) => sum + month.managementFeeCents, 0);
  assert.equal(partner.totals.toddCents, toddFromMonths);
  assert.equal(partner.totals.managementFeeCents, feeFromMonths);
  const ranch = partner.houses.find((house) => house.houseId === 'ranch');
  assert.ok(ranch);
  const ranchGross = partner.months.reduce((sum, month) => {
    const row = month.houses.find((house) => house.houseId === 'ranch');
    return sum + (row?.grossCents ?? 0);
  }, 0);
  assert.equal(ranch.grossCents, ranchGross);
});

test('Conservative is below Base, and Base is below Peak, for gross, net, and both shares', () => {
  assert.deepEqual([...SCENARIO_ORDER], ['conservative', 'base', 'peak']);
  assert.ok(SCENARIO_PRESETS.conservative.occupancyScaleBps < SCENARIO_PRESETS.base.occupancyScaleBps);
  assert.ok(SCENARIO_PRESETS.base.occupancyScaleBps < SCENARIO_PRESETS.peak.occupancyScaleBps);
  assert.ok(SCENARIO_PRESETS.conservative.adrScaleBps < SCENARIO_PRESETS.base.adrScaleBps);
  assert.ok(SCENARIO_PRESETS.base.adrScaleBps < SCENARIO_PRESETS.peak.adrScaleBps);
  assert.ok(SCENARIO_PRESETS.conservative.directMixPct < SCENARIO_PRESETS.base.directMixPct);
  assert.ok(SCENARIO_PRESETS.base.directMixPct < SCENARIO_PRESETS.peak.directMixPct);
  assert.ok(channelKeepBps(SCENARIO_PRESETS.conservative.directMixPct * 100) < channelKeepBps(SCENARIO_PRESETS.base.directMixPct * 100));
  assert.ok(channelKeepBps(SCENARIO_PRESETS.base.directMixPct * 100) < channelKeepBps(SCENARIO_PRESETS.peak.directMixPct * 100));
  assert.equal(channelKeepBps(0), OTA_KEEP_BPS);
  assert.equal(channelKeepBps(10_000), DIRECT_KEEP_BPS);

  for (const hideLindon of [false, true]) {
    const conservative = forecastPortfolio({ scenario: 'conservative', hideLindon });
    const base = forecastPortfolio({ scenario: 'base', hideLindon });
    const peak = forecastPortfolio({ scenario: 'peak', hideLindon });
    assert.ok(conservative.totals.grossCents < base.totals.grossCents);
    assert.ok(base.totals.grossCents < peak.totals.grossCents);
    assert.ok(conservative.totals.netDistributableCents < base.totals.netDistributableCents);
    assert.ok(base.totals.netDistributableCents < peak.totals.netDistributableCents);
    assert.ok(conservative.totals.brandonCents < base.totals.brandonCents);
    assert.ok(base.totals.brandonCents < peak.totals.brandonCents);
    assert.ok(conservative.totals.toddCents < base.totals.toddCents);
    assert.ok(base.totals.toddCents < peak.totals.toddCents);
    assert.ok(conservative.totals.netDistributableCents > 0);
    assert.ok(base.totals.netDistributableCents > 0);
    assert.ok(peak.totals.netDistributableCents > 0);
  }

  const sameMix = { directMixPct: 35, reservePct: DEFAULT_RESERVE_PCT, startMonth: '2027-01' };
  const low = forecastPortfolio({ ...sameMix, scenario: 'conservative' });
  const mid = forecastPortfolio({ ...sameMix, scenario: 'base' });
  const high = forecastPortfolio({ ...sameMix, scenario: 'peak' });
  assert.ok(low.totals.grossCents < mid.totals.grossCents);
  assert.ok(mid.totals.grossCents < high.totals.grossCents);
});

test('the horizon is twelve contiguous months, and February follows the calendar', () => {
  const year = forecastPortfolio({ startMonth: '2027-01', scenario: 'base' });
  assert.deepEqual(
    year.months.map((month) => month.month),
    ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06', '2027-07', '2027-08', '2027-09', '2027-10', '2027-11', '2027-12'],
  );
  assert.equal(year.months[1]?.houses[0]?.days, 28);

  const leap = forecastPortfolio({ startMonth: '2028-02', scenario: 'base', hideLindon: true });
  assert.equal(leap.months[0]?.month, '2028-02');
  assert.equal(leap.months[0]?.houses[0]?.days, 29);
  assert.equal(leap.months[0]?.houses[1]?.days, 29);
  assert.equal(leap.months[1]?.month, '2028-03');
  assert.equal(leap.months[11]?.month, '2029-01');
  assert.equal(leap.houses.some((house) => house.houseId === 'lindon'), false);
});

test('reserve, direct mix, occupancy, and ADR move only the cash they should', () => {
  const held = { scenario: 'base' as const, startMonth: '2027-01', hideLindon: true, directMixPct: 35 };
  const noReserve = forecastPortfolio({ ...held, reservePct: 0 });
  const heavyReserve = forecastPortfolio({ ...held, reservePct: 10 });
  assert.equal(noReserve.totals.grossCents, heavyReserve.totals.grossCents);
  assert.equal(noReserve.totals.managementFeeCents, heavyReserve.totals.managementFeeCents);
  assert.ok(heavyReserve.totals.reserveCents > noReserve.totals.reserveCents);
  assert.ok(heavyReserve.totals.netDistributableCents < noReserve.totals.netDistributableCents);
  assert.ok(heavyReserve.totals.toddCents < noReserve.totals.toddCents);
  assert.ok(heavyReserve.totals.brandonCents < noReserve.totals.brandonCents);
  assert.equal(forecastPortfolio({ reservePct: 80 }).applied.reservePct, 15);

  const marketplace = forecastPortfolio({ scenario: 'base', directMixPct: 0, reservePct: 0, startMonth: '2027-04' });
  const direct = forecastPortfolio({ scenario: 'base', directMixPct: 100, reservePct: 0, startMonth: '2027-04' });
  assert.ok(direct.months[0]!.grossCents > marketplace.months[0]!.grossCents);
  assert.equal(direct.months[0]!.occupiedNights, marketplace.months[0]!.occupiedNights);

  const quieter = forecastPortfolio({ scenario: 'base', occupancyDeltaPts: -10, startMonth: '2027-04', directMixPct: 35 });
  const busier = forecastPortfolio({ scenario: 'base', occupancyDeltaPts: 10, startMonth: '2027-04', directMixPct: 35 });
  assert.ok(busier.months[0]!.houses[0]!.occupiedNights > quieter.months[0]!.houses[0]!.occupiedNights);
  assert.ok(busier.totals.grossCents > quieter.totals.grossCents);

  const cheaper = forecastPortfolio({ scenario: 'base', adrDeltaPct: -10, directMixPct: 35, startMonth: '2027-01' });
  const richer = forecastPortfolio({ scenario: 'base', adrDeltaPct: 10, directMixPct: 35, startMonth: '2027-01' });
  assert.ok(richer.totals.grossCents > cheaper.totals.grossCents);
  assert.equal(richer.months[0]!.houses[0]!.occupiedNights, cheaper.months[0]!.houses[0]!.occupiedNights);

  const capped = forecastPortfolio({ scenario: 'peak', occupancyDeltaPts: 20, startMonth: '2027-07', hideLindon: true });
  for (const house of capped.months[0]!.houses) {
    assert.ok(house.occupancyBps <= MAX_OCCUPANCY_BPS);
  }
});

test('unusable controls fall back to the base planning window without changing the input', () => {
  const input = { reservePct: 5, scenario: 'base' as const };
  forecastPortfolio(input);
  assert.equal(input.reservePct, 5);

  const messy = forecastPortfolio({
    occupancyDeltaPts: Number.NaN,
    adrDeltaPct: Number.POSITIVE_INFINITY,
    directMixPct: Number.NaN,
    reservePct: Number.NaN,
    startMonth: 'nope',
    scenario: 'boom' as 'base',
  });
  const clean = forecastPortfolio({ scenario: 'base' });
  assert.equal(messy.applied.startMonth, DEFAULT_FORECAST_START);
  assert.equal(messy.applied.scenario, 'base');
  assert.equal(messy.applied.reservePct, DEFAULT_RESERVE_PCT);
  assert.equal(messy.applied.directMixPct, SCENARIO_PRESETS.base.directMixPct);
  assert.equal(messy.totals.grossCents, clean.totals.grossCents);
  assert.equal(forecastPortfolio({ scenario: 'base', directMixPct: 35 }).totals.grossCents, clean.totals.grossCents);
  assert.equal(forecastPortfolio({ directMixPct: 140 }).applied.directMixPct, 100);
  assert.equal(forecastPortfolio({ directMixPct: -5 }).applied.directMixPct, 0);
  assert.equal(forecastPortfolio({ occupancyDeltaPts: 100 }).applied.occupancyDeltaPts, 20);
  assert.equal(forecastPortfolio({ occupancyDeltaPts: -100 }).applied.occupancyDeltaPts, -30);
  assert.equal(forecastPortfolio({ adrDeltaPct: 80 }).applied.adrDeltaPct, 25);
});

test('money formats to the cent, and the model is labeled as a forecast that does not write the books', () => {
  assert.equal(formatForecastMoney(0), '$0.00');
  assert.equal(formatForecastMoney(1), '$0.01');
  assert.equal(formatForecastMoney(-1), '-$0.01');
  assert.equal(formatForecastMoney(100), '$1.00');
  assert.equal(formatForecastMoney(-250), '-$2.50');
  assert.equal(formatForecastMoney(504_000), '$5,040.00');
  assert.equal(formatForecastMoney(100_000_000), '$1,000,000.00');
  assert.equal(formatForecastMoney(Number.NaN), '$0.00');

  const forecast: PortfolioForecast = forecastPortfolio();
  assert.equal(forecast.kind, FORECAST_KIND);
  assert.equal(forecast.kind, 'planning-forecast');
  assert.equal(forecast.mutatesBooks, false);
  assert.equal(forecast.marker, FORECAST_PLANNING_MARKER);
  assert.equal(forecast.disclaimer, FORECAST_DISCLAIMER);
  assert.match(forecast.disclaimer, /Planning forecast only/);
  assert.match(forecast.disclaimer, /does not read or change the books/);
  assert.equal(forecast.reserveBasis, 'gross');
  assert.doesNotMatch(LIB_CODE, /\bfetch\s*\(|localStorage|indexedDB|XMLHttpRequest|\bdocument\./);
  assert.doesNotMatch(STUDIO_CODE, /\bfetch\s*\(|from '\.\.\/lib\/api'|localStorage/);
  assert.doesNotMatch(LIB, SECRET);
  assert.doesNotMatch(STUDIO, SECRET);
});

test('public guest paths do not import the forecast or carry its prices or secrets', () => {
  const priced = forecastPortfolio({ scenario: 'base', hideLindon: false, startMonth: DEFAULT_FORECAST_START });
  const grossLabel = formatForecastMoney(priced.totals.grossCents);
  const brandonLabel = formatForecastMoney(priced.totals.brandonCents);
  const toddLabel = formatForecastMoney(priced.totals.toddCents);
  assert.match(grossLabel, /^\$[1-9][\d,]*\.\d{2}$/);
  assert.match(brandonLabel, /,/);
  assert.match(toddLabel, /,/);
  assert.equal(LIB.includes(FORECAST_PLANNING_MARKER), true);

  for (const rel of PUBLIC_PATHS) {
    const text = readRel(rel);
    assert.equal(text.includes('portfolio-forecast'), false, `${rel} imports the forecast`);
    assert.equal(text.includes('PortfolioForecastStudio'), false, `${rel} imports the studio`);
    assert.equal(text.includes(FORECAST_PLANNING_MARKER), false, `${rel} copies the planning marker`);
    assert.equal(text.includes(FORECAST_DISCLAIMER), false, `${rel} copies the forecast disclaimer`);
    assert.equal(text.includes(grossLabel), false, `${rel} contains forecast gross ${grossLabel}`);
    assert.equal(text.includes(brandonLabel), false, `${rel} contains forecast Brandon share ${brandonLabel}`);
    assert.equal(text.includes(toddLabel), false, `${rel} contains forecast Todd share ${toddLabel}`);
    assert.doesNotMatch(text, SECRET, `${rel} contains a secret`);
  }
});

test('the studio is the owner surface: tokens, sliders, SVG, and the hideLindon gate', () => {
  assert.match(STUDIO, /data-bot="portfolio-forecast-studio"/);
  assert.match(STUDIO, /data-bot="portfolio-forecast-chart"/);
  assert.match(STUDIO, /data-bot="portfolio-forecast-waterfall"/);
  assert.match(STUDIO, /data-bot=\{bot\}/);
  for (const bot of [
    'portfolio-forecast-occupancy',
    'portfolio-forecast-adr',
    'portfolio-forecast-direct-mix',
    'portfolio-forecast-reserve',
    'portfolio-forecast-scenario-',
  ]) {
    assert.ok(STUDIO.includes(bot), bot);
  }
  assert.match(STUDIO, /<svg/);
  assert.match(STUDIO, /hideLindon/);
  assert.match(STUDIO, /forecastPortfolio\(/);
  assert.match(STUDIO, /forecast\.houses\.map/);
  assert.doesNotMatch(STUDIO, /\bLindon\b/);
  assert.doesNotMatch(STUDIO, /['"]lindon['"]/);
  for (const token of ['--uml-gold', '--uml-gold-ink', '--uml-ink', '--uml-muted', '--uml-line', '--uml-glacier', '--uml-surface-2', '--uml-surface-input']) {
    assert.ok(STUDIO.includes(`var(${token})`), `missing ${token}`);
  }
});
