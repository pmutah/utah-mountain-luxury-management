import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Reservation } from './api.ts';
import { addDays } from './market/dates.ts';
import { isConfirmedYoyStay } from './yoy-pace.ts';
import {
  BOOKING_STAMP_KEYS,
  LOS_BUCKETS,
  PACING_CSV_HEADER,
  PACING_EMPTY,
  analyzeBookingPacing,
  bookingDayFromStay,
  escapePacingCsvCell,
  formatPaceNights,
  formatPaceShare,
  isConfirmedPacingStay,
  leadBucketId,
  leadDaysForStay,
  losBucketId,
  normalizePacingChannel,
  paceWeekdayId,
  pacingCsvLine,
  pacingTextIsClean,
  utcCalendarDay,
  utcDaySpan,
  visiblePacingHouses,
  type BookingPacingReport,
  type PaceCountRow,
} from './booking-pacing.ts';

const here = dirname(fileURLToPath(import.meta.url));

const POISON = [
  'Ada Guest',
  'Lindon Guest',
  '801-555-0199',
  'stay-secret@example.com',
  'HMSECRET99',
  'SnowPine',
  'survey-secret-token',
  '887766.55',
  '9999',
  'door code',
  'Wi-Fi',
];

function stay(
  partial: Partial<Reservation> &
    Pick<Reservation, 'id' | 'propertyId' | 'checkIn' | 'checkOut'> &
    Partial<Record<(typeof BOOKING_STAMP_KEYS)[number], string>>,
): Reservation {
  return {
    guestName: 'Ada Guest',
    payout: 9999,
    source: 'Airbnb',
    guestPhone: '801-555-0199',
    guestEmail: 'stay-secret@example.com',
    confirmationCode: 'HMSECRET99',
    note: 'door code 7788 and Wi-Fi password SnowPine',
    surveyToken: 'survey-secret-token',
    guestTotal: 887766.55,
    ...partial,
  };
}

function table(csv: string): string[][] {
  return csv.trimEnd().split('\n').map((line) => line.split(','));
}

function meta(report: BookingPacingReport, key: string): string[] {
  const found = table(report.csv).find((row) => row[0] === 'meta' && row[1] === key);
  assert.ok(found, key);
  return found;
}

function sectionRow(report: BookingPacingReport, section: string, key: string): string[] {
  const found = table(report.csv).find((row) => row[0] === section && row[1] === key);
  assert.ok(found, `${section}/${key}`);
  return found;
}

function assertBalanced(report: BookingPacingReport): void {
  const checkLens = (rows: readonly PaceCountRow[]) => {
    const stays = rows.reduce((sum, row) => sum + row.stays, 0);
    const nights = rows.reduce((sum, row) => sum + row.nights, 0);
    if (report.stays === 0) {
      assert.equal(stays, 0);
      assert.equal(nights, 0);
      assert.ok(rows.every((row) => row.shareBps == null));
      return;
    }
    assert.equal(stays, report.stays);
    assert.equal(nights, report.nights);
    assert.equal(
      rows.reduce((sum, row) => sum + (row.shareBps ?? 0), 0),
      10000,
    );
    assert.ok(rows.every((row) => row.shareBps != null));
  };
  checkLens(report.los);
  checkLens(report.lead);
  checkLens(report.channels);
  assert.equal(
    report.weekdays.reduce((sum, row) => sum + row.arrivals, 0),
    report.stays,
  );
  assert.equal(
    report.weekdays.reduce((sum, row) => sum + row.departures, 0),
    report.stays,
  );
  if (report.stays === 0) {
    assert.equal(report.meanNights, null);
    assert.equal(report.medianNights, null);
    assert.equal(report.directShareBps, null);
    assert.equal(report.peakArrivalLine, null);
    assert.equal(report.peakDepartureLine, null);
  } else {
    assert.equal(report.meanNights, report.nights / report.stays);
    assert.notEqual(report.medianNights, null);
    assert.equal(report.directShareBps, report.channels.find((row) => row.id === 'direct')?.shareBps ?? null);
  }
  assert.equal(report.brief.endsWith('\n'), true);
  assert.equal(report.csv.endsWith('\n'), true);
  assert.equal(report.csv.split('\n')[0], PACING_CSV_HEADER.join(','));
  for (const line of report.csv.trimEnd().split('\n')) {
    assert.equal(line.split(',').length, PACING_CSV_HEADER.length, line);
  }
  assert.equal(pacingTextIsClean(report.brief), true);
  assert.equal(pacingTextIsClean(report.csv), true);
  const published = `${report.brief}\n${report.csv}`;
  for (const secret of POISON) assert.equal(published.includes(secret), false, secret);
}

test('an empty book has null averages and null shares', () => {
  const empty = analyzeBookingPacing();
  const missing = analyzeBookingPacing({ reservations: null as unknown as Reservation[] });
  for (const report of [empty, missing]) {
    assertBalanced(report);
    assert.equal(report.empty, true);
    assert.equal(report.stays, 0);
    assert.equal(report.nights, 0);
    assert.equal(report.year, 'all');
    assert.equal(report.house, 'all');
    assert.deepEqual([...report.houses], ['river', 'ranch', 'lindon']);
    assert.deepEqual(report.years, []);
    assert.equal(report.los.every((row) => row.stays === 0 && row.shareBps == null), true);
    assert.equal(meta(report, 'mean_nights')[2], '');
    assert.equal(meta(report, 'median_nights')[2], '');
    assert.equal(meta(report, 'direct_share_bps')[5], '');
    assert.equal(sectionRow(report, 'los', 'short_1_2')[3], '0');
    assert.equal(sectionRow(report, 'los', 'short_1_2')[5], '');
  }
  assert.equal(formatPaceNights(null), 'n/a');
  assert.equal(formatPaceShare(null), 'n/a');
  assert.equal(formatPaceShare(0), '0.00%');
  assert.equal(
    empty.brief,
    `Booking pacing brief
Houses: The River House, The Ranch House, and The Lindon House
Arrival year: all
House filter: all
${PACING_EMPTY}
Mean length of stay: n/a
Median length of stay: n/a
Direct share: n/a
Length of stay, lead time, weekday, and channel shares are not stated because there are no confirmed stays.
Lead time is the UTC calendar days from a recorded booking date to check-in. A missing or unusable date stays Unrecorded.
Counts are stays and nights. This desk does not state revenue.
`,
  );
  assert.equal(
    analyzeBookingPacing({ hideLindon: true }).brief,
    `Booking pacing brief
Houses: The River House and The Ranch House
Arrival year: all
House filter: all
${PACING_EMPTY}
Mean length of stay: n/a
Median length of stay: n/a
Direct share: n/a
Length of stay, lead time, weekday, and channel shares are not stated because there are no confirmed stays.
Lead time is the UTC calendar days from a recorded booking date to check-in. A missing or unusable date stays Unrecorded.
Counts are stays and nights. This desk does not state revenue.
`,
  );
});

test('confirmed status matches year-over-year pace', () => {
  const statuses = [
    'confirmed',
    'cancelled',
    'Canceled by guest',
    'blocked',
    'Blocked owner',
    'declined',
    'Declined',
    'inquiry',
    'requested',
    'request',
    'pending',
    'hold',
    'held',
    'expired',
    'draft',
    '',
    '  ',
    'accepted',
    'owner',
    'reservation request',
  ];
  for (const status of statuses) {
    assert.equal(isConfirmedPacingStay(status), isConfirmedYoyStay(status), status);
  }
  assert.equal(isConfirmedPacingStay(undefined), true);
  assert.equal(isConfirmedPacingStay(null), true);
  assert.deepEqual(visiblePacingHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visiblePacingHouses(true), ['river', 'ranch']);
});

test('cancelled, blocked, open requests, and impossible dates stay out', () => {
  const kept = stay({
    id: 'kept',
    propertyId: 'river',
    checkIn: '2026-03-02',
    checkOut: '2026-03-04',
    source: 'Direct',
    status: 'confirmed',
  });
  const report = analyzeBookingPacing({
    reservations: [
      null,
      'nope',
      stay({ id: 'cancel', propertyId: 'river', checkIn: '2026-03-02', checkOut: '2026-03-05', status: 'cancelled by guest' }),
      stay({ id: 'us', propertyId: 'river', checkIn: '2026-03-02', checkOut: '2026-03-05', status: 'canceled' }),
      stay({ id: 'block', propertyId: 'ranch', checkIn: '2026-03-02', checkOut: '2026-03-05', status: 'Blocked — owner' }),
      stay({ id: 'declined', propertyId: 'ranch', checkIn: '2026-03-02', checkOut: '2026-03-05', status: 'declined' }),
      stay({ id: 'ask', propertyId: 'ranch', checkIn: '2026-03-02', checkOut: '2026-03-05', status: 'requested' }),
      stay({ id: 'hold', propertyId: 'ranch', checkIn: '2026-03-02', checkOut: '2026-03-05', status: 'pending' }),
      stay({ id: 'inquiry', propertyId: 'ranch', checkIn: '2026-03-02', checkOut: '2026-03-05', status: 'inquiry' }),
      stay({ id: 'flip', propertyId: 'river', checkIn: '2026-03-06', checkOut: '2026-03-04', status: 'confirmed' }),
      stay({ id: 'same', propertyId: 'river', checkIn: '2026-03-06', checkOut: '2026-03-06', status: 'confirmed' }),
      stay({ id: 'feb', propertyId: 'river', checkIn: '2026-02-30', checkOut: '2026-03-02', status: 'confirmed' }),
      stay({ id: 'space', propertyId: 'river', checkIn: ' 2026-03-02', checkOut: '2026-03-04', status: 'confirmed' }),
      stay({ id: 'moab', propertyId: 'moab', checkIn: '2026-03-02', checkOut: '2026-03-08', status: 'confirmed' }),
      stay({ id: 'blank', propertyId: 'RIVER', checkIn: '2026-04-01', checkOut: '2026-04-03', status: '  ', source: 'Direct' }),
      kept,
    ] as Reservation[],
  });
  assertBalanced(report);
  assert.equal(report.stays, 2);
  assert.equal(report.nights, 4);
  assert.equal(report.los.find((row) => row.id === 'short_1_2')?.stays, 2);
});

test('length-of-stay buckets, mean, and median stay exact', () => {
  assert.equal(losBucketId(0), null);
  assert.equal(losBucketId(1), 'short_1_2');
  assert.equal(losBucketId(2), 'short_1_2');
  assert.equal(losBucketId(3), 'weekend_3_4');
  assert.equal(losBucketId(4), 'weekend_3_4');
  assert.equal(losBucketId(5), 'week_5_7');
  assert.equal(losBucketId(7), 'week_5_7');
  assert.equal(losBucketId(8), 'extended_8_plus');
  const lengths = [1, 3, 5, 8];
  const report = analyzeBookingPacing({
    reservations: lengths.map((nights, index) =>
      stay({
        id: `los-${nights}`,
        propertyId: 'ranch',
        checkIn: addDays('2026-04-01', index * 20),
        checkOut: addDays(addDays('2026-04-01', index * 20), nights),
        source: 'Direct',
        status: 'confirmed',
      }),
    ),
    house: 'ranch',
  });
  assertBalanced(report);
  assert.equal(report.stays, 4);
  assert.equal(report.nights, 17);
  assert.equal(report.meanNights, 4.25);
  assert.equal(report.medianNights, 4);
  assert.equal(formatPaceNights(report.meanNights), '4.25');
  assert.deepEqual(
    report.los.map((row) => row.shareBps),
    [2500, 2500, 2500, 2500],
  );
  assert.deepEqual(
    report.los.map((row) => row.id),
    [...LOS_BUCKETS],
  );
  assert.equal(sectionRow(report, 'los', 'week_5_7')[5], '2500');
  const pair = analyzeBookingPacing({
    reservations: [
      stay({ id: 'a', propertyId: 'ranch', checkIn: '2026-06-01', checkOut: '2026-06-02', source: 'Direct' }),
      stay({ id: 'b', propertyId: 'ranch', checkIn: '2026-06-03', checkOut: '2026-06-05', source: 'Direct' }),
    ],
  });
  assert.equal(pair.medianNights, 1.5);
  assert.equal(pair.meanNights, 1.5);
  assert.equal(formatPaceNights(pair.medianNights), '1.5');
});

test('lead time uses a real booking day and never invents one', () => {
  assert.equal(utcDaySpan('2026-01-01', '2026-01-15'), 14);
  assert.equal(utcDaySpan('2026-01-01', '2026-01-16'), 15);
  assert.equal(utcDaySpan('2026-01-01', '2026-01-31'), 30);
  assert.equal(utcDaySpan('2026-01-01', '2026-02-01'), 31);
  assert.equal(utcDaySpan('2026-01-01', '2026-04-01'), 90);
  assert.equal(utcDaySpan('2026-01-01', '2026-04-02'), 91);
  assert.deepEqual([...BOOKING_STAMP_KEYS], ['bookedAt', 'bookedOn', 'bookingDate', 'reservedAt', 'createdAt', 'created']);

  const preferred = stay({
    id: 'preferred',
    propertyId: 'river',
    checkIn: '2026-06-14',
    checkOut: '2026-06-16',
    bookedAt: '2026-06-10',
    createdAt: '2026-01-01',
  });
  assert.equal(leadDaysForStay(preferred), 4);
  assert.equal(bookingDayFromStay(preferred), '2026-06-10');

  const negative = stay({
    id: 'late',
    propertyId: 'river',
    checkIn: '2026-06-01',
    checkOut: '2026-06-03',
    bookedAt: '2026-06-20',
    createdAt: '2026-05-01',
  });
  assert.equal(leadDaysForStay(negative), null);
  assert.equal(leadBucketId(null), 'unrecorded');

  const fallback = stay({
    id: 'fallback',
    propertyId: 'river',
    checkIn: '2026-06-15',
    checkOut: '2026-06-16',
    bookedAt: 'not-a-date',
    createdAt: '2026-06-01',
  });
  assert.equal(leadDaysForStay(fallback), 14);

  const zoned = stay({
    id: 'zoned',
    propertyId: 'river',
    checkIn: '2026-01-05',
    checkOut: '2026-01-06',
    bookedAt: '2026-01-04T20:00:00-07:00',
  });
  assert.equal(utcCalendarDay('2026-01-04T20:00:00-07:00'), '2026-01-05');
  assert.equal(leadDaysForStay(zoned), 0);

  const nextUtcDay = stay({
    id: 'next-utc',
    propertyId: 'river',
    checkIn: '2026-01-05',
    checkOut: '2026-01-06',
    bookedAt: '2026-01-05T20:00:00-07:00',
  });
  assert.equal(utcCalendarDay('2026-01-05T20:00:00-07:00'), '2026-01-06');
  assert.equal(leadDaysForStay(nextUtcDay), null);

  const dateOnly = stay({
    id: 'date-only',
    propertyId: 'river',
    checkIn: '2026-01-16',
    checkOut: '2026-01-17',
    bookedOn: '2026-01-01',
  });
  assert.equal(leadDaysForStay(dateOnly), 15);

  const zoneless = stay({
    id: 'zoneless',
    propertyId: 'river',
    checkIn: '2026-01-16',
    checkOut: '2026-01-17',
    created: '2026-01-01T00:00:00',
  });
  assert.equal(utcCalendarDay('2026-01-01T00:00:00'), null);
  assert.equal(utcCalendarDay(1_700_000_000_000), null);
  assert.equal(leadDaysForStay(zoneless), null);

  const anchor = '2026-01-01';
  const ahead = [0, 14, 15, 30, 31, 90, 91];
  const report = analyzeBookingPacing({
    reservations: [
      ...ahead.map((days) => {
        const checkIn = addDays(anchor, days);
        return stay({
          id: `lead-${days}`,
          propertyId: 'ranch',
          checkIn,
          checkOut: addDays(checkIn, 1),
          source: 'Direct',
          bookedAt: anchor,
        });
      }),
      stay({
        id: 'undated',
        propertyId: 'ranch',
        checkIn: '2026-08-01',
        checkOut: '2026-08-02',
        source: 'Direct',
      }),
    ],
  });
  assertBalanced(report);
  assert.equal(report.lead.find((row) => row.id === 'last_minute_0_14')?.stays, 2);
  assert.equal(report.lead.find((row) => row.id === 'near_15_30')?.stays, 2);
  assert.equal(report.lead.find((row) => row.id === 'mid_31_90')?.stays, 2);
  assert.equal(report.lead.find((row) => row.id === 'advance_91_plus')?.stays, 1);
  assert.equal(report.lead.find((row) => row.id === 'unrecorded')?.stays, 1);
  assert.deepEqual(
    report.lead.map((row) => row.shareBps),
    [2500, 2500, 2500, 1250, 1250],
  );
  assert.equal(leadBucketId(0), 'last_minute_0_14');
  assert.equal(leadBucketId(14), 'last_minute_0_14');
  assert.equal(leadBucketId(15), 'near_15_30');
  assert.equal(leadBucketId(30), 'near_15_30');
  assert.equal(leadBucketId(31), 'mid_31_90');
  assert.equal(leadBucketId(90), 'mid_31_90');
  assert.equal(leadBucketId(91), 'advance_91_plus');
  assert.equal(leadBucketId(-1), 'unrecorded');
});

test('weekday arrivals and departures use the UTC calendar', () => {
  const monday = new Date(Date.UTC(2026, 0, 5));
  assert.equal(monday.getUTCDay(), 1);
  assert.equal(paceWeekdayId('2026-01-05'), 'mon');
  assert.equal(paceWeekdayId('2026-01-07'), 'wed');
  assert.equal(paceWeekdayId('2026-01-09'), 'fri');
  assert.equal(paceWeekdayId('2026-01-11'), 'sun');
  assert.equal(paceWeekdayId('2026-02-30'), null);
  const report = analyzeBookingPacing({
    reservations: [
      stay({ id: 'mon', propertyId: 'river', checkIn: '2026-01-05', checkOut: '2026-01-07', source: 'Direct' }),
      stay({ id: 'fri', propertyId: 'river', checkIn: '2026-01-09', checkOut: '2026-01-11', source: 'Direct' }),
    ],
    house: 'river',
  });
  assertBalanced(report);
  assert.equal(report.weekdays.find((row) => row.id === 'mon')?.arrivals, 1);
  assert.equal(report.weekdays.find((row) => row.id === 'fri')?.arrivals, 1);
  assert.equal(report.weekdays.find((row) => row.id === 'wed')?.departures, 1);
  assert.equal(report.weekdays.find((row) => row.id === 'sun')?.departures, 1);
  assert.equal(report.peakArrivalLine, 'Busiest check-in: Monday and Friday (1).');
  assert.equal(report.peakDepartureLine, 'Busiest checkout: Wednesday and Sunday (1).');
  assert.equal(meta(report, 'peak_arrival')[2], 'mon|fri');
  assert.equal(meta(report, 'peak_departure')[2], 'wed|sun');
  assert.equal(sectionRow(report, 'weekday', 'mon')[6], '1');
  assert.equal(sectionRow(report, 'weekday', 'mon')[7], '0');
});

test('channel share names Airbnb and VRBO and leaves the rest in Other', () => {
  assert.equal(normalizePacingChannel('Airbnb'), 'airbnb');
  assert.equal(normalizePacingChannel(' airbnb.com '), 'airbnb');
  assert.equal(normalizePacingChannel('VRBO'), 'vrbo');
  assert.equal(normalizePacingChannel('HomeAway'), 'vrbo');
  assert.equal(normalizePacingChannel('Home Away'), 'vrbo');
  assert.equal(normalizePacingChannel('Direct'), 'direct');
  assert.equal(normalizePacingChannel('book direct'), 'direct');
  assert.equal(normalizePacingChannel('Website'), 'direct');
  assert.equal(normalizePacingChannel('owner'), 'direct');
  assert.equal(normalizePacingChannel('UML'), 'direct');
  assert.equal(normalizePacingChannel('indirect'), 'other');
  assert.equal(normalizePacingChannel('Booking.com'), 'other');
  assert.equal(normalizePacingChannel('Hospitable'), 'other');
  assert.equal(normalizePacingChannel('Expedia'), 'other');
  assert.equal(normalizePacingChannel(''), 'other');
  assert.equal(normalizePacingChannel('   '), 'other');
  assert.equal(normalizePacingChannel(undefined), 'other');
  assert.equal(normalizePacingChannel(null), 'other');

  const mix = analyzeBookingPacing({
    reservations: [
      stay({ id: 'd', propertyId: 'ranch', checkIn: '2026-05-01', checkOut: '2026-05-03', source: 'Direct' }),
      stay({ id: 'a', propertyId: 'ranch', checkIn: '2026-05-04', checkOut: '2026-05-06', source: 'Airbnb' }),
      stay({ id: 'v', propertyId: 'ranch', checkIn: '2026-05-07', checkOut: '2026-05-09', source: 'VRBO' }),
    ],
  });
  assertBalanced(mix);
  assert.deepEqual(
    mix.channels.map((row) => row.shareBps),
    [3334, 3333, 3333, 0],
  );
  assert.equal(mix.directShareBps, 3334);
  assert.equal(formatPaceShare(mix.directShareBps), '33.34%');
  assert.equal(mix.channels.find((row) => row.id === 'other')?.stays, 0);
  assert.equal(mix.channels.find((row) => row.id === 'other')?.shareBps, 0);

  const blank = analyzeBookingPacing({
    reservations: [stay({ id: 'blank-source', propertyId: 'ranch', checkIn: '2026-05-01', checkOut: '2026-05-03', source: '   ' })],
  });
  assert.equal(blank.channels.find((row) => row.id === 'other')?.stays, 1);
  assert.equal(blank.channels.find((row) => row.id === 'direct')?.stays, 0);
  assert.equal(blank.directShareBps, 0);
  assert.match(blank.brief, /Direct share: 0\.00%/);
});

test('hideLindon removes Lindon from counts, years, the brief, and the CSV', () => {
  const reservations = [
    stay({
      id: 'lindon-year',
      propertyId: 'Lindon',
      checkIn: '2024-07-01',
      checkOut: '2024-07-10',
      source: 'VRBO',
      guestName: 'Lindon Guest',
    }),
    stay({ id: 'river-year', propertyId: 'river', checkIn: '2026-07-01', checkOut: '2026-07-03', source: 'Direct' }),
  ];
  const shown = analyzeBookingPacing({ reservations, hideLindon: false });
  const hidden = analyzeBookingPacing({ reservations, hideLindon: true });
  assertBalanced(shown);
  assertBalanced(hidden);
  assert.equal(shown.stays, 2);
  assert.equal(shown.nights, 11);
  assert.deepEqual(shown.years, [2024, 2026]);
  assert.equal(meta(shown, 'houses')[2], 'river|ranch|lindon');
  assert.equal(hidden.stays, 1);
  assert.equal(hidden.nights, 2);
  assert.deepEqual(hidden.years, [2026]);
  assert.deepEqual([...hidden.houses], ['river', 'ranch']);
  assert.equal(meta(hidden, 'houses')[2], 'river|ranch');
  assert.equal(meta(hidden, 'partner_view')[2], 'yes');
  assert.equal(meta(shown, 'partner_view')[2], 'no');
  assert.equal(/lindon/i.test(`${hidden.brief}\n${hidden.csv}`), false);
  assert.equal(hidden.brief.includes('Lindon Guest'), false);

  const coerced = analyzeBookingPacing({ reservations, hideLindon: true, house: 'lindon' });
  assert.equal(coerced.house, 'all');
  assert.equal(coerced.stays, 1);
  assert.equal(/lindon/i.test(coerced.csv), false);

  const onlyLindon = analyzeBookingPacing({
    reservations: [reservations[0]!],
    hideLindon: true,
    house: 'lindon',
  });
  assert.equal(onlyLindon.stays, 0);
  assert.equal(onlyLindon.meanNights, null);
});

test('house and arrival-year filters do not invent a second stay', () => {
  const crossing = stay({
    id: 'cross',
    propertyId: 'ranch',
    checkIn: '2025-12-30',
    checkOut: '2026-01-02',
    source: 'Direct',
  });
  const river = stay({ id: 'river', propertyId: 'river', checkIn: '2026-02-02', checkOut: '2026-02-04', source: 'Airbnb' });
  const all = analyzeBookingPacing({ reservations: [crossing, river] });
  assert.deepEqual(all.years, [2025, 2026]);
  assert.equal(all.stays, 2);
  assert.equal(all.nights, 5);
  const arrivalYear = analyzeBookingPacing({ reservations: [crossing], year: 2025 });
  assert.equal(arrivalYear.stays, 1);
  assert.equal(arrivalYear.nights, 3);
  assert.equal(arrivalYear.meanNights, 3);
  const checkoutYear = analyzeBookingPacing({ reservations: [crossing], year: 2026 });
  assert.equal(checkoutYear.stays, 0);
  assert.equal(checkoutYear.meanNights, null);
  assert.deepEqual(checkoutYear.years, [2025]);
  const ranch = analyzeBookingPacing({ reservations: [crossing, river], house: 'ranch' });
  assert.equal(ranch.stays, 1);
  assert.equal(ranch.nights, 3);
  assert.deepEqual([...ranch.houses], ['ranch']);
  assert.equal(ranch.brief.includes('The River House'), false);
  const fuzzy = analyzeBookingPacing({ reservations: [river], year: 2026.5 });
  assert.equal(fuzzy.stays, 0);
  assert.deepEqual(fuzzy.years, [2026]);
  const unknown = analyzeBookingPacing({ reservations: [river], house: 'moab' as 'all' });
  assert.equal(unknown.house, 'all');
  assert.equal(unknown.stays, 1);
});

test('overlapping stays each count toward nights and length of stay', () => {
  const report = analyzeBookingPacing({
    reservations: [
      stay({ id: 'a', propertyId: 'river', checkIn: '2026-02-02', checkOut: '2026-02-04', source: 'Direct' }),
      stay({ id: 'b', propertyId: 'river', checkIn: '2026-02-03', checkOut: '2026-02-05', source: 'Direct' }),
    ],
  });
  assertBalanced(report);
  assert.equal(report.stays, 2);
  assert.equal(report.nights, 4);
  assert.equal(report.meanNights, 2);
  assert.equal(report.medianNights, 2);
  assert.equal(report.lead.find((row) => row.id === 'unrecorded')?.stays, 2);
});

test('a stay past the night cap and a non-leap February 29 are ignored', () => {
  const report = analyzeBookingPacing({
    reservations: [
      stay({
        id: 'long',
        propertyId: 'ranch',
        checkIn: '2026-01-01',
        checkOut: addDays('2026-01-01', 801),
        source: 'Direct',
      }),
      stay({ id: 'leap-bad', propertyId: 'ranch', checkIn: '2026-02-29', checkOut: '2026-03-02', source: 'Direct' }),
      stay({ id: 'leap-ok', propertyId: 'ranch', checkIn: '2024-02-29', checkOut: '2024-03-02', source: 'Direct' }),
    ],
  });
  assertBalanced(report);
  assert.equal(paceWeekdayId('2024-02-29'), 'thu');
  assert.equal(report.stays, 1);
  assert.equal(report.nights, 2);
  assert.equal(report.years[0], 2024);
  assert.equal(report.weekdays.find((row) => row.id === 'thu')?.arrivals, 1);
  assert.equal(report.weekdays.find((row) => row.id === 'sat')?.departures, 1);
});

test('the brief and CSV quote one real stay and no guest identity', () => {
  const report = analyzeBookingPacing({
    reservations: [
      stay({
        id: 'one',
        propertyId: 'river',
        checkIn: '2026-01-05',
        checkOut: '2026-01-07',
        source: 'Direct',
        status: 'confirmed',
        bookedAt: '2026-01-01T00:00:00.000Z',
      }),
    ],
    house: 'river',
  });
  assertBalanced(report);
  assert.equal(report.stays, 1);
  assert.equal(report.nights, 2);
  assert.equal(report.meanNights, 2);
  assert.equal(report.medianNights, 2);
  assert.equal(report.directShareBps, 10000);
  assert.equal(
    leadDaysForStay(
      stay({
        id: 'one',
        propertyId: 'river',
        checkIn: '2026-01-05',
        checkOut: '2026-01-07',
        bookedAt: '2026-01-01T00:00:00.000Z',
      }),
    ),
    4,
  );
  assert.equal(
    report.brief,
    `Booking pacing brief
Houses: The River House
Arrival year: all
House filter: river
Confirmed stays: 1
Booked nights: 2
Mean length of stay: 2 nights
Median length of stay: 2 nights
Direct share: 100.00%

Length of stay
1-2 nights: 1 stay, 2 nights, 100.00%
3-4 nights: 0 stays, 0 nights, 0.00%
5-7 nights: 0 stays, 0 nights, 0.00%
8+ nights: 0 stays, 0 nights, 0.00%

Lead time
0-14 days: 1 stay, 2 nights, 100.00%
15-30 days: 0 stays, 0 nights, 0.00%
31-90 days: 0 stays, 0 nights, 0.00%
91+ days: 0 stays, 0 nights, 0.00%
Unrecorded: 0 stays, 0 nights, 0.00%
Lead time is the UTC calendar days from a recorded booking date to check-in. A missing or unusable date stays Unrecorded.

Weekday pattern
Monday: 1 arrival, 0 departures
Tuesday: 0 arrivals, 0 departures
Wednesday: 0 arrivals, 1 departure
Thursday: 0 arrivals, 0 departures
Friday: 0 arrivals, 0 departures
Saturday: 0 arrivals, 0 departures
Sunday: 0 arrivals, 0 departures
Busiest check-in: Monday (1).
Busiest checkout: Wednesday (1).

Channel share
Direct: 1 stay, 2 nights, 100.00%
Airbnb: 0 stays, 0 nights, 0.00%
VRBO: 0 stays, 0 nights, 0.00%
Other: 0 stays, 0 nights, 0.00%
Blank and unrecognized sources stay in Other.

Counts are stays and nights. This desk does not state revenue.
`,
  );
  assert.equal(report.brief.includes('2026-01-05'), false);
  assert.equal(report.csv.includes('2026-01-05'), false);
  assert.equal(meta(report, 'confirmed_stays')[3], '1');
  assert.equal(meta(report, 'booked_nights')[4], '2');
  assert.equal(meta(report, 'mean_nights')[2], '2');
  assert.equal(meta(report, 'direct_share_bps')[5], '10000');
  assert.equal(sectionRow(report, 'los', 'short_1_2')[5], '10000');
  assert.equal(sectionRow(report, 'los', 'week_5_7')[3], '0');
  assert.equal(sectionRow(report, 'los', 'week_5_7')[5], '0');
  assert.equal(pacingTextIsClean('door code 7788'), false);
  assert.equal(pacingTextIsClean('Wi-Fi password SnowPine'), false);
  assert.equal(pacingTextIsClean('801-555-0199'), false);
  assert.equal(pacingTextIsClean('stay-secret@example.com'), false);
});

test('CSV cells escape commas, quotes, newlines, and formula prefixes', () => {
  assert.equal(escapePacingCsvCell('plain'), 'plain');
  assert.equal(escapePacingCsvCell('a,b'), '"a,b"');
  assert.equal(escapePacingCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapePacingCsvCell('a\nb'), '"a\nb"');
  assert.equal(escapePacingCsvCell('=cmd'), "'=cmd");
  assert.equal(escapePacingCsvCell('+1'), "'+1");
  assert.equal(escapePacingCsvCell('-1'), "'-1");
  assert.equal(escapePacingCsvCell('@sum'), "'@sum");
  assert.equal(escapePacingCsvCell('\t=1'), "'\t=1");
  assert.equal(escapePacingCsvCell('=1,2'), `"'=1,2"`);
  assert.equal(pacingCsvLine(['=cmd', 'x', 'y', '', '', '', '', '']), "'=cmd,x,y,,,,,");
  assert.equal(pacingCsvLine(['meta', 'year', 'all', 0, '', null, '', '']), 'meta,year,all,0,,,,');
  assert.throws(() => pacingCsvLine(['only']), /header/);
});

test('the engine and desk source stay free of guest identity and money fields', () => {
  const lib = readFileSync(join(here, 'booking-pacing.ts'), 'utf8');
  const desk = readFileSync(join(here, '../components/BookingPacingDesk.tsx'), 'utf8');
  assert.match(lib, /isConfirmedYoyStay/);
  assert.match(lib, /listStayNights/);
  assert.match(lib, /allocateLargestRemainder/);
  assert.match(lib, /hideLindon/);
  assert.match(lib, /escapePacingCsvCell/);
  assert.doesNotMatch(lib, /document\.|window\.|localStorage|fetch\(/);
  assert.doesNotMatch(lib, /guestName|guestPhone|guestEmail|guestTotal|confirmationCode|surveyToken|payout|cancellationIncome|\.note\b|\.payments\b/);
  assert.match(desk, /data-bot="booking-pacing-desk"/);
  assert.match(desk, /data-bot="booking-pacing-copy"/);
  assert.match(desk, /data-bot="booking-pacing-csv"/);
  assert.match(desk, /data-bot="booking-pacing-brief"/);
  assert.match(desk, /data-bot="booking-pacing-year"/);
  assert.match(desk, /booking-pacing-los-chart/);
  assert.match(desk, /booking-pacing-weekday-chart/);
  assert.match(desk, /data-bot="booking-pacing-empty"/);
  assert.match(desk, /data-bot=\{`booking-pacing-house-\$\{pill\.id\}`\}/);
  assert.match(desk, /visiblePacingHouses\(hideLindon\)/);
  assert.match(desk, /house === 'lindon'/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /reservations: Reservation\[\]/);
  assert.match(desk, /<svg/);
  assert.match(desk, /--uml-gold/);
  assert.match(desk, /--uml-ink/);
  assert.match(desk, /--uml-line/);
  assert.match(desk, /--uml-muted/);
  assert.match(desk, /font-display/);
  assert.match(desk, /:focus-visible/);
  assert.match(desk, /prefers-reduced-motion:\s*reduce/);
  assert.match(desk, /Copy pacing brief/);
  assert.match(desk, /Export CSV/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /PACING_EMPTY/);
  assert.doesNotMatch(desk, /dangerouslySetInnerHTML/);
  assert.doesNotMatch(desk, /guestName|guestPhone|guestEmail|guestTotal|confirmationCode|surveyToken|payout/);
});
