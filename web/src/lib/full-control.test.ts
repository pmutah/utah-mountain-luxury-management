import assert from 'node:assert/strict';
import test from 'node:test';
import { houseMonthMath } from './month-math.ts';
import { layoutTape } from './tape-chart.ts';
import { summarizePartnerContributions } from './paid-by.ts';
import { parseCashSnapshot } from '../../functions/_lib/cash-store.ts';
import { loadBills, seededBills } from '../../functions/_lib/bills-store.ts';
import { hospitableDateDiscrepancies } from '../../functions/_lib/hospitable-reservation-sync.ts';
import { buildPortfolioSnapshot } from '../../functions/_lib/snapshot.ts';
import { museUmlOpenApiSpec } from '../../functions/_lib/muse/openapi.ts';
import { ensureCheckoutCleaningTasks } from '../../functions/_lib/cleaning-ops.ts';
import { refreshPaymentQueue } from '../../functions/_lib/payments-store.ts';
import { buildTurnovers } from './today.ts';

type Store = Map<string, string>;

function fakeKv(store: Store) {
  return {
    async get(key: string) {
      return store.get(key) ?? null;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function envFor(store: Store) {
  return { SETTINGS: fakeKv(store) } as never;
}

test('a Garage Suite stay rolls into River once and shows on the suite row', () => {
  const stays = [
    {
      id: 'walker',
      guestName: 'Walker',
      propertyId: 'river-suite',
      checkIn: '2027-02-12',
      checkOut: '2027-02-15',
      payout: 900,
      status: 'confirmed',
      source: 'Airbnb',
      confirmationCode: 'HMRYYPA4XP',
    },
  ];
  const math = houseMonthMath('river', '2027-02', [], stays);
  assert.equal(math.stayCount, 1);
  assert.equal(math.revenue, 900);
  const ranch = houseMonthMath('ranch', '2027-02', [], stays);
  assert.equal(ranch.stayCount, 0);
  const layout = layoutTape({ start: '2027-02-12', days: 4, reservations: stays });
  assert.ok(layout.bars.some((bar) => bar.row === 'river-garage-suite' && bar.reservationId === 'walker'));
  assert.equal(layout.bars.some((bar) => bar.row === 'river-whole' && bar.reservationId === 'walker'), false);
  const turns = buildTurnovers(stays as never, '2027-02-15', 1);
  assert.equal(turns.length, 1);
  assert.equal(turns[0]?.house, 'river');
  assert.deepEqual(turns[0]?.checkoutUnits, ['garage-suite']);
});

test('cash snapshots require an as-of stamp and stay display-only', () => {
  const missing = parseCashSnapshot({
    bank: 'Chase',
    accountName: 'BUS COMPLETE CHK',
    mask: '5205',
    current: 100,
    available: 90,
  });
  assert.equal('error' in missing, true);
  const saved = parseCashSnapshot({
    bank: 'Chase',
    accountName: 'BUS COMPLETE CHK',
    mask: '5205',
    current: 100,
    available: 90,
    asOf: '2026-12-30T15:00:00.000Z',
  });
  assert.equal('error' in saved, false);
  if (!('error' in saved)) {
    assert.equal(saved.mask, '5205');
    assert.equal(saved.asOf, '2026-12-30T15:00:00.000Z');
  }
});

test('seeded bills match the approved mortgage and fiber amounts', async () => {
  const seeds = seededBills('2026-12-30');
  assert.equal(seeds.find((row) => row.payee === 'Ranch mortgage')?.amount, 3133.36);
  assert.equal(seeds.find((row) => row.payee === 'Lindon mortgage')?.amount, 1265.14);
  assert.equal(seeds.find((row) => row.payee === 'River mortgage')?.amount, 8787.67);
  assert.equal(seeds.filter((row) => row.payee === 'Utopia Fiber').length, 2);
  assert.equal(seeds.find((row) => row.payee === 'Ranch mortgage')?.autopay, true);
  const store: Store = new Map();
  const bills = await loadBills(envFor(store));
  assert.equal(bills.length, 5);
  assert.equal(bills.find((row) => row.payee === 'River mortgage')?.amount, 8787.67);
});

test('check_discrepancies flags Helen Francis date mismatch against Hospitable', async () => {
  const store: Store = new Map([
    [
      'reservations',
      JSON.stringify([
        {
          id: 'helen',
          guestName: 'Helen Francis',
          propertyId: 'lindon',
          checkIn: '2027-05-06',
          checkOut: '2027-05-09',
          payout: 0,
          source: 'Airbnb',
          confirmationCode: 'HMX5EKYSCZ',
          status: 'confirmed',
        },
      ]),
    ],
    [
      'hospitable-stays-cache',
      JSON.stringify({
        syncedAt: '2026-12-30T00:00:00.000Z',
        stays: [
          {
            hospitableId: 'hosp-helen',
            propertyId: 'lindon',
            confirmationCode: 'HMX5EKYSCZ',
            checkIn: '2027-05-05',
            checkOut: '2027-05-08',
            status: 'accepted',
            guestName: 'Helen Francis',
            hostRevenueCents: 100000,
          },
        ],
      }),
    ],
  ]);
  const issues = await hospitableDateDiscrepancies(envFor(store));
  assert.equal(issues.some((issue) => issue.type === 'date_mismatch' && issue.confirmationCode === 'HMX5EKYSCZ'), true);
  assert.match(issues.find((issue) => issue.type === 'date_mismatch')?.message ?? '', /2027-05-06/);
});

test('the snapshot says the cleaning queue is incomplete until Hospitable tasks are mirrored', async () => {
  const store: Store = new Map();
  const snapshot = await buildPortfolioSnapshot(envFor(store), '2026-12');
  assert.equal(snapshot.cleaningQueueComplete, false);
  assert.match(String(snapshot.cleaningQueueNote ?? ''), /incomplete/);
});

test('partner shortfalls are non-negative and named for who is behind', () => {
  const toddBehind = summarizePartnerContributions(
    [
      { id: 'exp-a', propertyId: 'construction', amount: 800, paidBy: 'brandon', category: 'Materials' },
      { id: 'exp-b', propertyId: 'construction', amount: 200, paidBy: 'todd', category: 'Materials' },
    ],
    'construction',
  );
  assert.equal(toddBehind.brandonShortfall, 0);
  assert.equal(toddBehind.toddShortfall, 300);
  const brandonBehind = summarizePartnerContributions(
    [
      { id: 'exp-c', propertyId: 'construction', amount: 100, paidBy: 'brandon', category: 'Materials' },
      { id: 'exp-d', propertyId: 'construction', amount: 900, paidBy: 'todd', category: 'Materials' },
    ],
    'construction',
  );
  assert.equal(brandonBehind.brandonShortfall, 400);
  assert.equal(brandonBehind.toddShortfall, 0);
});

test('OpenAPI declares silent request dismiss, snapshot, cash, bills, and payments', () => {
  const spec = museUmlOpenApiSpec();
  const paths = spec.paths as Record<string, Record<string, unknown>>;
  assert.ok(paths['/api/book/requests/{id}']?.delete, 'DELETE /api/book/requests/{id} is missing from OpenAPI');
  assert.ok(paths['/api/portfolio/snapshot']?.get);
  assert.ok(paths['/api/portfolio/cash']?.post);
  assert.ok(paths['/api/bills']?.get);
  assert.ok(paths['/api/bills/{id}/pay']?.post);
  assert.ok(paths['/api/payments/approve']?.post);
});

test('a checkout creates one UML cleaning task in the 11-to-4 Denver window', async () => {
  const store: Store = new Map([
    [
      'reservations',
      JSON.stringify([
        {
          id: 'suite-stay',
          guestName: 'Walker',
          propertyId: 'river-suite',
          checkIn: '2027-02-12',
          checkOut: '2027-02-15',
          payout: 0,
          source: 'Airbnb',
          status: 'confirmed',
        },
      ]),
    ],
  ]);
  const created = await ensureCheckoutCleaningTasks(envFor(store));
  const suiteTasks = created.tasks.filter((row) => row.reservationId === 'suite-stay');
  assert.equal(suiteTasks.length, 1);
  const task = suiteTasks[0];
  assert.equal(task?.assignee, 'April Jenson');
  assert.equal(task?.windowStart, '2027-02-15T11:00:00');
  assert.equal(task?.windowEnd, '2027-02-15T16:00:00');
  assert.equal(task?.fee, 350);
  const again = await ensureCheckoutCleaningTasks(envFor(store));
  assert.equal(again.tasks.filter((row) => row.reservationId === 'suite-stay').length, 1);
  assert.equal(again.created, 0);
});

test('the payment queue marks the Ranch mortgage auto-paid and never as a second send', async () => {
  const store: Store = new Map();
  const payments = await refreshPaymentQueue(envFor(store), '2027-01');
  const ranch = payments.find((row) => row.payeeName === 'Ranch mortgage');
  assert.ok(ranch);
  assert.equal(ranch?.autopay, true);
  assert.equal(ranch?.status, 'auto_paid');
});
