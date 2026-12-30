import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateMetrics } from '../../functions/_lib/data.ts';
import { houseMonthMath, houseOwnerShare } from './month-math.ts';
import { buildPortfolioReport } from './report.ts';

const stays = [
  {
    propertyId: 'river',
    checkIn: '2026-12-10',
    checkOut: '2026-12-14',
    payout: 4837.14,
    status: 'confirmed',
    source: 'Direct',
  },
];

const expenses = [
  { id: 'exp-clean', propertyId: 'river', month: '2026-12', category: 'Cleaning', amount: 600 },
  { id: 'exp-1797039734826-wtsi7d', propertyId: 'river', month: '2026-12', category: 'Mortgage', amount: 8787.67 },
  { id: 'exp-starlink', propertyId: 'river', month: '2026-12', category: 'Internet', amount: 65 },
  { id: 'exp-supplies', propertyId: 'river', month: '2026-12', category: 'Supplies', amount: 27.75 },
];

test('December 2026 River profit is revenue minus every logged expense, mortgage included', () => {
  const math = houseMonthMath('river', '2026-12', expenses, stays);
  assert.equal(math.revenue, 4837.14);
  assert.equal(math.mortgage, 8787.67);
  assert.equal(math.cleaning, 600);
  assert.equal(math.operating, 92.75);
  assert.equal(math.profit, -4643.28);
  const metrics = calculateMetrics('river', '2026-12', {}, expenses, stays);
  assert.equal(metrics.mortgage, 8787.67);
  assert.equal(metrics.profit, math.profit);
  assert.equal(metrics.revenue, math.revenue);
  const report = buildPortfolioReport('2026-12', 'month', stays as never, expenses as never, {}, 'river', 'all');
  assert.equal(report.properties[0]?.profit, math.profit);
  assert.equal(report.properties[0]?.mortgage, 8787.67);
  const share = houseOwnerShare('river', math);
  assert.equal(share.mgtFee, metrics.dist?.mgtFee);
  assert.equal(share.brandon, metrics.dist?.brandon);
  assert.equal(share.todd, metrics.dist?.todd);
});

test('a River unit stay counts in the River month once', () => {
  const unitStay = {
    propertyId: 'river-suite',
    checkIn: '2027-02-12',
    checkOut: '2027-02-15',
    payout: 1200,
    status: 'confirmed',
    source: 'Airbnb',
  };
  const math = houseMonthMath('river', '2027-02', [], [unitStay]);
  assert.equal(math.stayCount, 1);
  assert.equal(math.revenue, 1200);
});
