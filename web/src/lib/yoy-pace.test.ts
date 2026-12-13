import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { ChannelPayout, Reservation } from './api.ts';
import { denverToday } from './market/dates.ts';
import {
  YOY_CSV_HEADER,
  YOY_EMPTY_BASE,
  YOY_EMPTY_EITHER,
  YOY_HOUSE_LABEL,
  allocateLargestRemainder,
  analyzeYoyPace,
  daysInYoyMonth,
  isConfirmedYoyStay,
  listStayNights,
  visibleYoyHouses,
  yoyTextIsClean,
  yoyYearChoices,
  type YoyHouseId,
  type YoyMetrics,
  type YoyPaceReport,
  type YoyPeriod,
} from './yoy-pace.ts';

const here = dirname(fileURLToPath(import.meta.url));

const POISON = [
  'Ada Guest',
  'Lindon Guest',
  '801-555-0199',
  '8015550199',
  'stay-secret@example.com',
  'HMSECRET99',
  'SECRETCODE',
  '7788',
  'SnowPine',
  'door code',
  'Wi-Fi',
  'password',
  'survey-secret-token',
  '424242',
  '515151',
];

function posted(amountCents: number, pending = false): Pick<Reservation, 'payout' | 'channelPayout' | 'channelPayoutPending'> {
  const channelPayout: ChannelPayout = {
    platform: 'airbnb',
    confirmationCode: 'SECRETCODE',
    currency: 'USD',
    amountCents,
    verifiedOn: '2026-01-05',
    source: 'statement',
  };
  return { payout: 9999, channelPayout, channelPayoutPending: pending };
}

function stay(
  partial: Partial<Reservation> & Pick<Reservation, 'id' | 'propertyId' | 'checkIn' | 'checkOut'>,
): Reservation {
  return {
    guestName: 'Ada Guest',
    payout: 0,
    source: 'airbnb',
    guestPhone: '801-555-0199',
    guestEmail: 'stay-secret@example.com',
    confirmationCode: 'HMSECRET99',
    note: 'door code 7788 and Wi-Fi password SnowPine',
    surveyToken: 'survey-secret-token',
    guestTotal: 424242,
    ...partial,
  };
}

function rowsOf(csv: string): string[][] {
  return csv
    .trim()
    .split('\n')
    .map((line) => line.split(','));
}

function meta(report: YoyPaceReport, field: string): string {
  const found = rowsOf(report.csv).find((line) => line[0] === 'meta' && line[1] === field);
  assert.ok(found, field);
  return found[2] ?? '';
}

function csvRow(report: YoyPaceReport, section: string, month: string, house: string): string[] {
  const found = rowsOf(report.csv).find((line) => line[0] === section && line[1] === month && line[2] === house);
  assert.ok(found, `${section}/${month}/${house}`);
  return found;
}

function column(name: (typeof YOY_CSV_HEADER)[number]): number {
  const index = YOY_CSV_HEADER.indexOf(name);
  assert.ok(index >= 0, name);
  return index;
}

function assertSide(report: YoyPaceReport, which: 'base' | 'compare'): void {
  const year = report[which];
  let nights = 0;
  let occupied = 0;
  let available = 0;
  let verified = 0;
  let pending = 0;
  let pendingNights = 0;
  let monthStays = 0;
  for (const row of report.months) {
    const slice = row[which];
    nights += slice.nights;
    occupied += slice.occupiedNights;
    available += slice.availableNights;
    verified += slice.verifiedPayoutCents;
    pending += slice.pendingQuotedCents;
    pendingNights += slice.pendingNights;
    monthStays += slice.stays;
    assert.equal(slice.year, year.year);
    assertHouseRollup(slice);
    assert.ok(slice.occupiedNights <= slice.availableNights);
    assert.ok(slice.nights >= slice.occupiedNights);
    assert.ok(slice.stays <= year.stays);
    if (slice.availableNights > 0) {
      assert.equal(slice.occupancyBps, Math.round((slice.occupiedNights * 10000) / slice.availableNights));
    }
  }
  assert.equal(year.nights, nights);
  assert.equal(year.occupiedNights, occupied);
  assert.equal(year.availableNights, available);
  assert.equal(year.verifiedPayoutCents, verified);
  assert.equal(year.pendingQuotedCents, pending);
  assert.equal(year.pendingNights, pendingNights);
  assert.ok(year.stays <= monthStays);
  assertHouseRollup(year);
  if (year.availableNights > 0) {
    assert.equal(year.occupancyBps, Math.round((year.occupiedNights * 10000) / year.availableNights));
  }
}

function assertHouseRollup(period: YoyPeriod): void {
  assert.equal(
    period.houses.reduce((sum, house) => sum + house.nights, 0),
    period.nights,
  );
  assert.equal(
    period.houses.reduce((sum, house) => sum + house.occupiedNights, 0),
    period.occupiedNights,
  );
  assert.equal(
    period.houses.reduce((sum, house) => sum + house.availableNights, 0),
    period.availableNights,
  );
  assert.equal(
    period.houses.reduce((sum, house) => sum + house.verifiedPayoutCents, 0),
    period.verifiedPayoutCents,
  );
  assert.equal(
    period.houses.reduce((sum, house) => sum + house.pendingQuotedCents, 0),
    period.pendingQuotedCents,
  );
}

function assertPace(report: YoyPaceReport): void {
  assert.deepEqual(
    report.months.map((row) => row.month),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  );
  assert.equal(report.base.year, report.baseYear);
  assert.equal(report.compare.year, report.compareYear);
  assertSide(report, 'base');
  assertSide(report, 'compare');
  for (const row of report.months) {
    assert.equal(row.nightDelta, row.compare.nights - row.base.nights);
    assert.equal(row.occupiedNightDelta, row.compare.occupiedNights - row.base.occupiedNights);
    assert.equal(row.verifiedPayoutDeltaCents, row.compare.verifiedPayoutCents - row.base.verifiedPayoutCents);
    const occupancyDelta =
      row.base.occupancyBps == null || row.compare.occupancyBps == null
        ? null
        : row.compare.occupancyBps - row.base.occupancyBps;
    assert.equal(row.occupancyDeltaBps, occupancyDelta);
  }
  assert.equal(report.nightDelta, report.compare.nights - report.base.nights);
  assert.equal(report.occupiedNightDelta, report.compare.occupiedNights - report.base.occupiedNights);
  assert.equal(report.verifiedPayoutDeltaCents, report.compare.verifiedPayoutCents - report.base.verifiedPayoutCents);
  assert.equal(report.empty, report.base.stays === 0 && report.compare.stays === 0);

  const blob = `${report.summary}\n${report.csv}`;
  for (const token of POISON) assert.equal(blob.includes(token), false, token);
  assert.equal(yoyTextIsClean(blob), true);
  assert.equal(report.summary.startsWith('YoY Pace Summary\n'), true);
  assert.match(report.summary, /largest remainder/);
  assert.match(report.summary, /No rate is invented\./);
  assert.match(report.summary, /Pending channel holds are listed apart from received payout\./);
  for (const label of [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
    'Full year',
  ]) {
    assert.equal(report.summary.includes(`${label}\n`), true, label);
  }
  for (const house of report.houses) {
    assert.equal(report.summary.includes(YOY_HOUSE_LABEL[house]), true, house);
  }
  if (report.hideLindon) {
    assert.equal(/lindon/i.test(blob), false);
    assert.equal(report.houses.includes('lindon'), false);
  }

  const lines = rowsOf(report.csv);
  assert.deepEqual(lines[0], [...YOY_CSV_HEADER]);
  const body = lines.slice(1);
  assert.equal(body.every((line) => line.length === YOY_CSV_HEADER.length), true);
  const slots = report.houses.length + 1;
  assert.equal(body.filter((line) => line[0] === 'meta').length, 10);
  assert.equal(body.filter((line) => line[0] === 'month').length, 12 * slots);
  assert.equal(body.filter((line) => line[0] === 'year').length, slots);
  assert.equal(meta(report, 'base_year'), String(report.baseYear));
  assert.equal(meta(report, 'compare_year'), String(report.compareYear));
  assert.equal(meta(report, 'partner_view'), report.hideLindon ? 'yes' : 'no');
  assert.equal(meta(report, 'house_filter'), report.house);
  assert.equal(meta(report, 'houses'), report.houses.join('|'));
  assert.equal(meta(report, 'empty'), report.empty ? 'yes' : 'no');
  assert.equal(meta(report, 'night_delta'), String(report.nightDelta));
  assert.equal(meta(report, 'verified_payout_delta_cents'), String(report.verifiedPayoutDeltaCents));
  const december = csvRow(report, 'month', '12', 'all');
  assert.equal(Number(december[column('base_nights')]), report.months[11]?.base.nights);
  assert.equal(Number(december[column('compare_verified_payout_cents')]), report.months[11]?.compare.verifiedPayoutCents);
}

function monthSlice(report: YoyPaceReport, month: number, which: 'base' | 'compare'): YoyMetrics {
  const row = report.months[month - 1];
  assert.ok(row);
  return row[which];
}

test('calendar nights split on real days, including leap day and a year boundary', () => {
  assert.deepEqual(listStayNights('2025-12-30', '2026-01-02'), ['2025-12-30', '2025-12-31', '2026-01-01']);
  assert.deepEqual(listStayNights('2024-02-28', '2024-03-02'), ['2024-02-28', '2024-02-29', '2024-03-01']);
  assert.deepEqual(listStayNights('2023-02-28', '2023-03-02'), ['2023-02-28', '2023-03-01']);
  assert.equal(listStayNights('2025-02-29', '2025-03-02'), null);
  assert.equal(listStayNights('2026-04-31', '2026-05-02'), null);
  assert.equal(listStayNights('2026-06-10', '2026-06-10'), null);
  assert.equal(listStayNights('2026-06-12', '2026-06-10'), null);
  assert.equal(listStayNights(undefined, '2026-06-10'), null);
  assert.equal(daysInYoyMonth(2024, 2), 29);
  assert.equal(daysInYoyMonth(2025, 2), 28);
  assert.equal(daysInYoyMonth(2026, 1), 31);
  assert.equal(daysInYoyMonth(2026, 4), 30);
  assert.equal(daysInYoyMonth(2026, 12), 31);
});

test('largest remainder conserves every cent, with ties leaning to the earlier month', () => {
  assert.deepEqual(allocateLargestRemainder(1000, [2, 1]), [667, 333]);
  assert.deepEqual(allocateLargestRemainder(1000, [1, 2]), [333, 667]);
  assert.deepEqual(allocateLargestRemainder(1, [1, 1]), [1, 0]);
  assert.deepEqual(allocateLargestRemainder(10, [1, 1, 1]), [4, 3, 3]);
  assert.deepEqual(allocateLargestRemainder(0, [2, 1]), [0, 0]);
  assert.equal(allocateLargestRemainder(-1, [1]), null);
  assert.equal(allocateLargestRemainder(1.5, [1]), null);
  assert.equal(allocateLargestRemainder(10, [1, -1]), null);

  for (const weights of [
    [1, 1],
    [2, 1],
    [1, 2, 3],
    [31, 28, 31],
  ]) {
    for (let total = 0; total <= 40; total += 1) {
      const shares = allocateLargestRemainder(total, weights);
      assert.ok(shares);
      assert.equal(shares.length, weights.length);
      assert.equal(
        shares.reduce((sum, share) => sum + share, 0),
        total,
      );
      assert.equal(
        shares.every((share, index) => share >= 0 && (weights[index] ?? 0) > 0),
        true,
      );
    }
  }

  const report = analyzeYoyPace({
    reservations: [
      stay({
        id: 'full-year',
        propertyId: 'ranch',
        checkIn: '2026-01-01',
        checkOut: '2027-01-01',
        ...posted(100),
      }),
    ],
    baseYear: 2025,
    compareYear: 2026,
    hideLindon: true,
  });
  assertPace(report);
  assert.equal(report.compare.nights, 365);
  assert.equal(report.compare.verifiedPayoutCents, 100);
  assert.equal(report.base.verifiedPayoutCents, 0);
  assert.equal(monthSlice(report, 2, 'compare').nights, 28);
  assert.equal(
    report.months.reduce((sum, row) => sum + row.compare.verifiedPayoutCents, 0),
    100,
  );
  assert.equal(report.summary.includes('9999'), false);
  assert.equal(report.csv.includes('9999'), false);
});

test('a Dec 30 to Jan 2 stay puts 2 nights and 667 cents in December and 1 night and 333 cents in January', () => {
  const report = analyzeYoyPace({
    reservations: [
      stay({
        id: 'cross-year',
        propertyId: ' River ',
        status: ' confirmed ',
        checkIn: '2025-12-30',
        checkOut: '2026-01-02',
        ...posted(1000),
      }),
    ],
    baseYear: 2025,
    compareYear: 2026,
  });
  assertPace(report);
  const december = monthSlice(report, 12, 'base');
  const january = monthSlice(report, 1, 'compare');
  assert.equal(december.nights, 2);
  assert.equal(december.occupiedNights, 2);
  assert.equal(december.verifiedPayoutCents, 667);
  assert.equal(january.nights, 1);
  assert.equal(january.occupiedNights, 1);
  assert.equal(january.verifiedPayoutCents, 333);
  assert.equal(monthSlice(report, 12, 'compare').nights, 0);
  assert.equal(monthSlice(report, 1, 'base').nights, 0);
  assert.equal(report.base.verifiedPayoutCents + report.compare.verifiedPayoutCents, 1000);
  assert.equal(report.verifiedPayoutDeltaCents, -334);
  assert.equal(report.nightDelta, -1);
  assert.equal(december.availableNights, 31 * 3);
  assert.match(report.summary, /December\nBase nights: 2\nCompare nights: 0\nNight delta: -2\n/);
  assert.match(report.summary, /January\nBase nights: 0\nCompare nights: 1\nNight delta: \+1\n/);
  assert.match(report.summary, /The River House: base 2 nights, \$6\.67; compare 1 night, \$3\.33/);
  assert.equal(csvRow(report, 'month', '12', 'river')[column('base_verified_payout_cents')], '667');
  assert.equal(csvRow(report, 'month', '1', 'river')[column('compare_verified_payout_cents')], '333');
  assert.equal(csvRow(report, 'month', '12', 'ranch')[column('base_nights')], '0');
  assert.equal(report.summary.includes('$9,999.00'), false);
});

test('the later month receives the extra cent, and nights outside the pair do not pull cents in', () => {
  assert.deepEqual(allocateLargestRemainder(100, [2, 1]), [67, 33]);
  const report = analyzeYoyPace({
    reservations: [
      stay({
        id: 'spring',
        propertyId: 'ranch',
        checkIn: '2026-03-31',
        checkOut: '2026-04-03',
        ...posted(1000),
      }),
      stay({
        id: 'clipped',
        propertyId: 'ranch',
        checkIn: '2026-12-30',
        checkOut: '2027-01-02',
        ...posted(1000),
      }),
    ],
    baseYear: 2025,
    compareYear: 2026,
    hideLindon: true,
  });
  assertPace(report);
  assert.equal(monthSlice(report, 3, 'compare').nights, 1);
  assert.equal(monthSlice(report, 3, 'compare').verifiedPayoutCents, 333);
  assert.equal(monthSlice(report, 4, 'compare').nights, 2);
  assert.equal(monthSlice(report, 4, 'compare').verifiedPayoutCents, 667);
  assert.equal(monthSlice(report, 12, 'compare').nights, 2);
  assert.equal(monthSlice(report, 12, 'compare').verifiedPayoutCents, 667);
  assert.equal(monthSlice(report, 1, 'compare').verifiedPayoutCents, 0);
  assert.equal(report.compare.verifiedPayoutCents, 1667);
  assert.equal(report.base.nights, 0);
  assert.equal(report.base.verifiedPayoutCents, 0);
  assert.match(report.summary, new RegExp(YOY_EMPTY_BASE));
  assert.doesNotMatch(report.summary, new RegExp(YOY_EMPTY_EITHER));
});

test('leap-day February keeps the 29th and uses 29 available days', () => {
  const report = analyzeYoyPace({
    reservations: [
      stay({
        id: 'leap',
        propertyId: 'river',
        checkIn: '2024-02-28',
        checkOut: '2024-03-02',
        ...posted(100),
      }),
      stay({
        id: 'common',
        propertyId: 'river',
        checkIn: '2023-02-28',
        checkOut: '2023-03-02',
        ...posted(100),
      }),
      stay({
        id: 'bogus',
        propertyId: 'river',
        checkIn: '2025-02-29',
        checkOut: '2025-03-02',
        ...posted(5000),
      }),
    ],
    baseYear: 2023,
    compareYear: 2024,
    hideLindon: true,
  });
  assertPace(report);
  assert.equal(monthSlice(report, 2, 'base').nights, 1);
  assert.equal(monthSlice(report, 2, 'base').verifiedPayoutCents, 50);
  assert.equal(monthSlice(report, 3, 'base').nights, 1);
  assert.equal(monthSlice(report, 3, 'base').verifiedPayoutCents, 50);
  assert.equal(monthSlice(report, 2, 'base').availableNights, 28 * 2);
  assert.equal(monthSlice(report, 2, 'compare').nights, 2);
  assert.equal(monthSlice(report, 2, 'compare').occupiedNights, 2);
  assert.equal(monthSlice(report, 2, 'compare').verifiedPayoutCents, 67);
  assert.equal(monthSlice(report, 3, 'compare').nights, 1);
  assert.equal(monthSlice(report, 3, 'compare').verifiedPayoutCents, 33);
  assert.equal(monthSlice(report, 2, 'compare').availableNights, 29 * 2);
  assert.equal(report.compare.verifiedPayoutCents, 100);
  assert.equal(report.base.verifiedPayoutCents, 100);
  assert.equal(report.summary.includes('5000'), false);
});

test('pending quotes stay off received cash, and a missing payout is not replaced', () => {
  const report = analyzeYoyPace({
    reservations: [
      stay({
        id: 'verified',
        propertyId: 'river',
        checkIn: '2026-01-01',
        checkOut: '2026-01-03',
        ...posted(2500, false),
      }),
      stay({
        id: 'pending',
        propertyId: 'river',
        checkIn: '2026-02-01',
        checkOut: '2026-02-03',
        ...posted(2500, true),
      }),
      stay({
        id: 'missing',
        propertyId: 'river',
        checkIn: '2026-03-01',
        checkOut: '2026-03-03',
        payout: Number.NaN,
        guestTotal: 424242,
      }),
      stay({
        id: 'zero',
        propertyId: 'river',
        checkIn: '2026-04-01',
        checkOut: '2026-04-03',
        payout: 0,
      }),
    ],
    baseYear: 2025,
    compareYear: 2026,
    house: 'river',
  });
  assertPace(report);
  assert.equal(monthSlice(report, 1, 'compare').verifiedPayoutCents, 2500);
  assert.equal(monthSlice(report, 1, 'compare').pendingQuotedCents, 0);
  assert.equal(monthSlice(report, 1, 'compare').nights, 2);
  assert.equal(monthSlice(report, 2, 'compare').verifiedPayoutCents, 0);
  assert.equal(monthSlice(report, 2, 'compare').pendingQuotedCents, 2500);
  assert.equal(monthSlice(report, 2, 'compare').pendingNights, 2);
  assert.equal(monthSlice(report, 2, 'compare').pendingStays, 1);
  assert.equal(monthSlice(report, 3, 'compare').verifiedPayoutCents, 0);
  assert.equal(monthSlice(report, 3, 'compare').pendingQuotedCents, 0);
  assert.equal(monthSlice(report, 3, 'compare').unpricedStays, 1);
  assert.equal(monthSlice(report, 3, 'compare').nights, 2);
  assert.equal(monthSlice(report, 4, 'compare').verifiedPayoutCents, 0);
  assert.equal(monthSlice(report, 4, 'compare').unpricedStays, 0);
  assert.equal(monthSlice(report, 4, 'compare').stays, 1);
  assert.equal(monthSlice(report, 4, 'compare').nights, 2);
  assert.equal(report.compare.verifiedPayoutCents, 2500);
  assert.equal(report.compare.pendingQuotedCents, 2500);
  assert.equal(report.compare.unpricedStays, 1);
  assert.equal(report.compare.nights, 8);
  assert.match(report.summary, /Compare pending quoted: \$25\.00 across 2 nights \(1 stay\)\./);
  assert.match(report.summary, /Confirmed stays with no payout on file: base 0, compare 1\. No rate is invented\./);
  assert.equal(report.summary.includes('$9,999.00'), false);
  assert.equal(report.summary.includes('$80.00'), false);
});

test('cancelled, blocked, declined, and open requests do not book nights or cash', () => {
  assert.equal(isConfirmedYoyStay(undefined), true);
  assert.equal(isConfirmedYoyStay(''), true);
  assert.equal(isConfirmedYoyStay('   '), true);
  assert.equal(isConfirmedYoyStay('confirmed'), true);
  assert.equal(isConfirmedYoyStay('cancelled'), false);
  assert.equal(isConfirmedYoyStay('canceled'), false);
  assert.equal(isConfirmedYoyStay(' cancelled by guest '), false);
  assert.equal(isConfirmedYoyStay('blocked'), false);
  assert.equal(isConfirmedYoyStay('declined'), false);
  assert.equal(isConfirmedYoyStay('inquiry'), false);
  assert.equal(isConfirmedYoyStay('pending'), false);
  assert.equal(isConfirmedYoyStay('hold'), false);

  const excluded = ['cancelled', 'canceled', ' Cancelled ', 'cancelled by guest', 'blocked', ' BLOCKED ', 'declined', 'inquiry', 'requested', 'pending', 'hold'];
  const report = analyzeYoyPace({
    reservations: [
      stay({
        id: 'kept',
        propertyId: 'RIVER',
        status: 'confirmed',
        checkIn: '2026-06-01',
        checkOut: '2026-06-03',
        payout: 100,
      }),
      stay({
        id: 'blank',
        propertyId: 'ranch',
        status: ' ',
        checkIn: '2026-06-10',
        checkOut: '2026-06-11',
        payout: 40,
      }),
      stay({
        id: 'cabin',
        propertyId: 'cabin',
        checkIn: '2026-06-01',
        checkOut: '2026-06-20',
        payout: 515151,
      }),
      ...excluded.map((status, index) =>
        stay({
          id: `out-${index}`,
          propertyId: 'lindon',
          status,
          checkIn: '2026-06-01',
          checkOut: '2026-06-08',
          payout: 515151,
          guestName: 'Lindon Guest',
        }),
      ),
    ],
    baseYear: 2025,
    compareYear: 2026,
  });
  assertPace(report);
  assert.equal(report.compare.nights, 3);
  assert.equal(report.compare.stays, 2);
  assert.equal(report.compare.verifiedPayoutCents, 14000);
  assert.equal(monthSlice(report, 6, 'compare').nights, 3);
  assert.equal(report.base.nights, 0);
  assert.equal(report.summary.includes('$515,151.00'), false);
  assert.equal(report.csv.includes('515151'), false);
});

test('an empty year stays at zero and does not borrow the other year', () => {
  const clock = analyzeYoyPace();
  const todayYear = Number(denverToday().slice(0, 4));
  assert.equal(clock.compareYear, todayYear);
  assert.equal(clock.baseYear, todayYear - 1);
  assert.equal(clock.empty, true);
  assertPace(clock);

  const blank = analyzeYoyPace({ reservations: [], baseYear: 2020, compareYear: 2021, hideLindon: true });
  assertPace(blank);
  assert.equal(blank.empty, true);
  assert.equal(blank.base.nights, 0);
  assert.equal(blank.compare.verifiedPayoutCents, 0);
  assert.equal(blank.nightDelta, 0);
  assert.equal(blank.occupancyDeltaBps, 0);
  assert.equal(blank.base.occupancyBps, 0);
  assert.match(blank.summary, /Base occupancy: 0\.00%/);
  assert.match(blank.summary, /Compare verified payout: \$0\.00/);
  assert.match(blank.summary, new RegExp(YOY_EMPTY_EITHER));
  assert.equal(blank.months.every((row) => row.base.nights === 0 && row.compare.nights === 0), true);

  const oneSided = analyzeYoyPace({
    reservations: [
      stay({
        id: 'only-compare',
        propertyId: 'ranch',
        checkIn: '2026-08-10',
        checkOut: '2026-08-12',
        payout: 50,
      }),
    ],
    baseYear: 2024,
    compareYear: 2026,
    hideLindon: true,
  });
  assertPace(oneSided);
  assert.equal(oneSided.empty, false);
  assert.equal(monthSlice(oneSided, 8, 'base').nights, 0);
  assert.equal(monthSlice(oneSided, 8, 'base').verifiedPayoutCents, 0);
  assert.equal(monthSlice(oneSided, 8, 'base').occupancyBps, 0);
  assert.equal(monthSlice(oneSided, 8, 'compare').nights, 2);
  assert.equal(monthSlice(oneSided, 8, 'compare').verifiedPayoutCents, 5000);
  assert.match(oneSided.summary, /August\nBase nights: 0\nCompare nights: 2\nNight delta: \+2\n/);
  assert.match(oneSided.summary, /Base verified payout: \$0\.00\nCompare verified payout: \$50\.00\nVerified payout delta: \+\$50\.00/);
  assert.match(oneSided.summary, new RegExp(YOY_EMPTY_BASE));
  assert.doesNotMatch(oneSided.summary, new RegExp(YOY_EMPTY_EITHER));
});

test('hideLindon drops Lindon from nights, payout, occupancy, the summary, and the CSV', () => {
  assert.deepEqual(visibleYoyHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleYoyHouses(true), ['river', 'ranch']);
  const reservations = [
    stay({
      id: 'ranch',
      propertyId: 'ranch',
      checkIn: '2026-07-01',
      checkOut: '2026-07-04',
      payout: 300,
    }),
    stay({
      id: 'lindon',
      propertyId: 'lindon',
      checkIn: '2026-07-01',
      checkOut: '2026-07-11',
      payout: 9000,
      guestName: 'Lindon Guest',
    }),
  ];
  const shown = analyzeYoyPace({ reservations, baseYear: 2025, compareYear: 2026, hideLindon: false });
  const hidden = analyzeYoyPace({ reservations, baseYear: 2025, compareYear: 2026, hideLindon: true });
  const coerced = analyzeYoyPace({
    reservations,
    baseYear: 2025,
    compareYear: 2026,
    hideLindon: true,
    house: 'lindon',
  });
  assertPace(shown);
  assertPace(hidden);
  assertPace(coerced);
  assert.equal(shown.compare.nights, 13);
  assert.equal(shown.compare.verifiedPayoutCents, 930000);
  assert.equal(shown.houses.includes('lindon' as YoyHouseId), true);
  assert.match(shown.summary, /The Lindon House/);
  assert.equal(csvRow(shown, 'month', '7', 'lindon')[column('compare_nights')], '10');
  assert.equal(hidden.compare.nights, 3);
  assert.equal(hidden.compare.verifiedPayoutCents, 30000);
  assert.equal(hidden.compare.occupiedNights, 3);
  assert.equal(monthSlice(hidden, 7, 'compare').availableNights, 31 * 2);
  assert.equal(monthSlice(shown, 7, 'compare').availableNights, 31 * 3);
  assert.deepEqual([...hidden.houses], ['river', 'ranch']);
  assert.equal(hidden.summary.toLowerCase().includes('lindon'), false);
  assert.equal(hidden.csv.toLowerCase().includes('lindon'), false);
  assert.equal(hidden.summary.includes('$9,000.00'), false);
  assert.equal(hidden.csv.includes('900000'), false);
  assert.equal(coerced.house, 'all');
  assert.deepEqual([...coerced.houses], ['river', 'ranch']);
  assert.equal(coerced.compare.verifiedPayoutCents, hidden.compare.verifiedPayoutCents);
  assert.equal(coerced.compare.nights, hidden.compare.nights);
});

test('overlapping stays count once toward occupancy and both toward booked nights and payout', () => {
  const report = analyzeYoyPace({
    reservations: [
      stay({
        id: 'first',
        propertyId: 'ranch',
        checkIn: '2026-08-10',
        checkOut: '2026-08-12',
        payout: 30,
      }),
      stay({
        id: 'second',
        propertyId: 'ranch',
        checkIn: '2026-08-11',
        checkOut: '2026-08-13',
        payout: 10,
      }),
    ],
    baseYear: 2025,
    compareYear: 2026,
    house: 'ranch',
    hideLindon: true,
  });
  assertPace(report);
  const august = monthSlice(report, 8, 'compare');
  assert.equal(august.nights, 4);
  assert.equal(august.occupiedNights, 3);
  assert.equal(august.verifiedPayoutCents, 4000);
  assert.equal(august.availableNights, 31);
  assert.equal(august.occupancyBps, Math.round((3 * 10000) / 31));
  assert.equal(report.houses.length, 1);
  assert.equal(csvRow(report, 'month', '8', 'all')[column('compare_occupied_nights')], '3');
  assert.equal(csvRow(report, 'month', '8', 'ranch')[column('compare_nights')], '4');
});

test('a house filter isolates that house, and identical years show a zero delta', () => {
  const reservations = [
    stay({
      id: 'river',
      propertyId: 'river',
      checkIn: '2026-07-01',
      checkOut: '2026-07-05',
      payout: 200,
    }),
    stay({
      id: 'ranch',
      propertyId: 'ranch',
      checkIn: '2026-07-10',
      checkOut: '2026-07-12',
      payout: 50,
    }),
    stay({
      id: 'lindon',
      propertyId: 'lindon',
      checkIn: '2026-07-01',
      checkOut: '2026-07-08',
      payout: 8000,
      guestName: 'Lindon Guest',
    }),
  ];
  const ranch = analyzeYoyPace({
    reservations,
    baseYear: 2026,
    compareYear: 2026,
    house: 'ranch',
    hideLindon: true,
  });
  assertPace(ranch);
  assert.deepEqual([...ranch.houses], ['ranch']);
  assert.equal(ranch.base.nights, 2);
  assert.equal(ranch.compare.nights, 2);
  assert.equal(ranch.base.verifiedPayoutCents, 5000);
  assert.equal(ranch.compare.verifiedPayoutCents, 5000);
  assert.equal(ranch.nightDelta, 0);
  assert.equal(ranch.occupancyDeltaBps, 0);
  assert.equal(ranch.verifiedPayoutDeltaCents, 0);
  assert.equal(ranch.summary.includes('The River House'), false);
  assert.equal(/lindon/i.test(`${ranch.summary}\n${ranch.csv}`), false);
  assert.equal(ranch.csv.includes('river'), false);
  assert.equal(csvRow(ranch, 'year', '', 'all')[column('night_delta')], '0');
  assert.equal(csvRow(ranch, 'year', '', 'ranch')[column('verified_payout_delta_cents')], '0');

  const choices = yoyYearChoices(
    [stay({ id: 'span', propertyId: 'ranch', checkIn: '2024-05-01', checkOut: '2024-05-03' })],
    2026,
    2026,
  );
  assert.equal(choices.includes(2023), true);
  assert.equal(choices.includes(2024), true);
  assert.equal(choices.includes(2025), true);
  assert.equal(choices.includes(2026), true);
  assert.equal(choices.includes(2027), true);
  assert.equal(choices.includes(2010), false);
});

test('the summary, CSV, and desk source carry no guest identity, secrets, or phone numbers', () => {
  const report = analyzeYoyPace({
    reservations: [
      stay({
        id: 'clean',
        propertyId: 'ranch',
        checkIn: '2026-09-04',
        checkOut: '2026-09-07',
        payout: 150,
        guestName: 'Ada Guest',
        note: 'door code 7788 and Wi-Fi password SnowPine. Call 801-555-0199',
      }),
    ],
    baseYear: 2025,
    compareYear: 2026,
    hideLindon: true,
  });
  assertPace(report);
  assert.equal(report.compare.verifiedPayoutCents, 15000);
  assert.equal(yoyTextIsClean('door code 7788'), false);
  assert.equal(yoyTextIsClean('Wi-Fi password SnowPine'), false);
  assert.equal(yoyTextIsClean('801-555-0199'), false);
  assert.equal(yoyTextIsClean('stay-secret@example.com'), false);
  assert.equal(yoyTextIsClean(report.summary), true);
  assert.equal(yoyTextIsClean(report.csv), true);

  const lib = readFileSync(join(here, 'yoy-pace.ts'), 'utf8');
  const desk = readFileSync(join(here, '../components/YearOverYearPaceDesk.tsx'), 'utf8');
  assert.match(lib, /channelPayoutPending/);
  assert.match(lib, /allocateLargestRemainder/);
  assert.match(lib, /hideLindon/);
  assert.doesNotMatch(lib, /guestName|guestPhone|guestEmail|guestTotal|confirmationCode|surveyToken|cancellationIncome|\.note\b|\.payments\b/);
  assert.match(desk, /data-bot="yoy-pace-desk"/);
  assert.match(desk, /data-bot="yoy-pace-copy"/);
  assert.match(desk, /data-bot="yoy-pace-csv"/);
  assert.match(desk, /data-bot="yoy-pace-chart"/);
  assert.match(desk, /data-bot="yoy-pace-pending"/);
  assert.match(desk, /data-bot="yoy-pace-summary"/);
  assert.match(desk, /data-bot="yoy-pace-base-year"/);
  assert.match(desk, /data-bot="yoy-pace-compare-year"/);
  assert.match(desk, /data-bot=\{`yoy-pace-house-\$\{pill\.id\}`\}/);
  assert.match(desk, /visibleYoyHouses\(hideLindon\)/);
  assert.match(desk, /house === 'lindon'/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /baseYear\?: number/);
  assert.match(desk, /compareYear\?: number/);
  assert.match(desk, /reservations: Reservation\[\]/);
  assert.match(desk, /<svg/);
  assert.match(desk, /--uml-/);
  assert.match(desk, /Copy summary/);
  assert.match(desk, /Export CSV/);
  assert.doesNotMatch(desk, /dangerouslySetInnerHTML/);
  assert.doesNotMatch(desk, /guestName|guestPhone|guestEmail|guestTotal|confirmationCode|surveyToken/);
  assert.doesNotMatch(desk, /door code|Wi-Fi|password/i);
  assert.doesNotMatch(desk, /801-\d{3}-\d{4}/);
});
