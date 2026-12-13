import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import type { Reservation } from './api.ts';
import {
  DEMAND_HORIZON_DAYS,
  DEMAND_HORIZON_MAX_DAYS,
  ORPHAN_MAX_NIGHTS,
  ORPHAN_MIN_NIGHTS,
  RECURRING_DEMAND_WINDOWS,
  analyzeDemandCalendar,
  campaignTextIsClean,
  formatApexDemandBrief,
  isConfirmedReservation,
  recurringWindowForNight,
  sealCampaignBrief,
  viewDemandCalendar,
  visibleDemandHouses,
  type DemandCalendarReport,
} from './demand-calendar.ts';
import { addDays, isRealDay, weekdayIndex } from './market/dates.ts';

const SEASON_NAMES = [
  'Winter Ski & Sundance',
  'Spring Ski/Break',
  'BYU Graduation & Summer Canyon Reunions',
  'Provo Canyon Fall Foliage',
  'Holiday Ski Weeks',
] as const;

const PRIVATE_TOKENS = [
  '424242',
  '801-555-0199',
  'stay-secret@example.com',
  'HMSECRET99',
  '7788',
  'SnowPine',
  'Ada Guest',
  'door code',
  'Wi-Fi',
  'password',
];

function stay(
  partial: Partial<Reservation> & Pick<Reservation, 'id' | 'propertyId' | 'checkIn' | 'checkOut'>,
): Reservation {
  return {
    guestName: 'Ada Guest',
    payout: 424242,
    source: 'airbnb',
    guestPhone: '801-555-0199',
    guestEmail: 'stay-secret@example.com',
    confirmationCode: 'HMSECRET99',
    note: 'door code 7788 and Wi-Fi password SnowPine',
    ...partial,
  };
}

function enumerate(checkIn: string, checkOut: string): string[] {
  const nights: string[] = [];
  let cursor = checkIn;
  while (cursor < checkOut) {
    nights.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return nights;
}

function fridayOnOrAfter(iso: string): string {
  let cursor = iso;
  for (let offset = 0; offset < 7; offset += 1) {
    if (weekdayIndex(cursor) === 5) return cursor;
    cursor = addDays(cursor, 1);
  }
  throw new Error(`no Friday on or after ${iso}`);
}

function assertCalendarInvariants(report: DemandCalendarReport) {
  assert.equal(report.horizonEnd, addDays(report.today, report.horizonDays));
  assert.equal(report.lastNight, addDays(report.today, report.horizonDays - 1));
  assert.ok(report.horizonDays >= 1 && report.horizonDays <= DEMAND_HORIZON_MAX_DAYS);
  assert.equal(report.windows.length, RECURRING_DEMAND_WINDOWS.length);
  assert.deepEqual(
    report.houses,
    report.hideLindon ? ['river', 'ranch'] : ['river', 'ranch', 'lindon'],
  );
  const blob = JSON.stringify(report);
  for (const token of PRIVATE_TOKENS) assert.equal(blob.includes(token), false, token);
  assert.equal(blob.includes('$'), false);
  assert.equal(campaignTextIsClean(report.brief), true);
  assert.equal(report.brief.startsWith('APEX DEMAND BRIEF\n'), true);
  assert.equal(report.brief, formatApexDemandBrief(report));
  if (report.hideLindon) {
    const visible = JSON.stringify({
      houses: report.houses,
      windows: report.windows,
      occupancy: report.occupancy,
      orphanGaps: report.orphanGaps,
      openPeakWeekends: report.openPeakWeekends,
      opportunities: report.opportunities,
      brief: report.brief,
    });
    assert.equal(visible.toLowerCase().includes('lindon'), false);
    assert.equal(report.brief.toLowerCase().includes('lindon'), false);
    assert.equal(report.houses.some((house) => house === 'lindon'), false);
  }
  for (const row of report.occupancy) {
    assert.equal(row.bookedNights + row.openNights, row.horizonNights);
    assert.equal(row.horizonNights, report.horizonDays);
    assert.equal(row.peakBookedNights + row.peakOpenNights, row.peakNights);
    assert.ok(row.peakNights <= row.horizonNights);
    assert.ok(row.bookedNights >= row.peakBookedNights);
  }
  for (const season of report.windows) {
    assert.deepEqual(
      season.houses.map((row) => row.house),
      [...report.houses],
    );
    for (const row of season.houses) {
      assert.equal(row.bookedNights + row.openNights, season.nights);
      assert.ok(row.bookedNights >= 0);
    }
  }
  for (const gap of report.orphanGaps) {
    assert.ok(gap.nights >= ORPHAN_MIN_NIGHTS && gap.nights <= ORPHAN_MAX_NIGHTS);
    assert.equal(gap.nightsIso.length, gap.nights);
    assert.equal(gap.checkIn, gap.nightsIso[0]);
    const last = gap.nightsIso[gap.nightsIso.length - 1];
    assert.ok(last);
    assert.equal(gap.checkOut, addDays(last, 1));
    for (let index = 1; index < gap.nightsIso.length; index += 1) {
      const prior = gap.nightsIso[index - 1];
      const current = gap.nightsIso[index];
      assert.ok(prior && current);
      assert.equal(current, addDays(prior, 1));
    }
    for (const night of gap.nightsIso) {
      assert.ok(night >= report.today && night < report.horizonEnd);
    }
    assert.equal(campaignTextIsClean(gap.reason), true);
    assert.equal(campaignTextIsClean(gap.action), true);
  }
  for (const weekend of report.openPeakWeekends) {
    assert.equal(weekend.nights, 2);
    assert.equal(weekdayIndex(weekend.checkIn), 5);
    assert.equal(weekend.nightsIso[1], addDays(weekend.checkIn, 1));
    assert.equal(weekdayIndex(weekend.nightsIso[1] ?? ''), 6);
    assert.ok(weekend.windowId);
    assert.equal(campaignTextIsClean(weekend.reason), true);
    assert.equal(campaignTextIsClean(weekend.action), true);
  }
  let previousScore = Infinity;
  for (const item of report.opportunities) {
    assert.ok(item.score <= previousScore);
    assert.equal(Number.isInteger(item.score), true);
    previousScore = item.score;
    if (item.kind === 'open-peak-weekend') {
      assert.equal(
        report.openPeakWeekends.some((weekend) => weekend.id === item.id && weekend.coveredByOrphan),
        false,
      );
    }
  }
}

test('recurring windows cover the five Utah seasons and leave May out', () => {
  assert.deepEqual(
    RECURRING_DEMAND_WINDOWS.map((season) => season.name),
    [...SEASON_NAMES],
  );
  assert.deepEqual(
    RECURRING_DEMAND_WINDOWS.map((season) => [...season.months]),
    [
      [1, 2],
      [3, 4],
      [6, 7, 8],
      [9, 10],
      [11, 12],
    ],
  );
  const covered = new Set(RECURRING_DEMAND_WINDOWS.flatMap((season) => [...season.months]));
  assert.equal(covered.has(5), false);
  assert.equal(covered.size, 11);
  const months: Array<[string, string | null]> = [
    ['2027-01-15', 'winter-ski-sundance'],
    ['2027-02-01', 'winter-ski-sundance'],
    ['2028-02-29', 'winter-ski-sundance'],
    ['2027-03-01', 'spring-ski-break'],
    ['2027-04-30', 'spring-ski-break'],
    ['2027-05-01', null],
    ['2027-05-31', null],
    ['2027-06-01', 'byu-graduation-summer'],
    ['2027-08-31', 'byu-graduation-summer'],
    ['2027-09-15', 'provo-canyon-fall-foliage'],
    ['2027-10-31', 'provo-canyon-fall-foliage'],
    ['2027-11-01', 'holiday-ski-weeks'],
    ['2027-12-25', 'holiday-ski-weeks'],
    ['2027-02-29', null],
    ['2027-13-01', null],
  ];
  for (const [iso, id] of months) {
    assert.equal(recurringWindowForNight(iso)?.id ?? null, id, iso);
  }
  assert.equal(isRealDay('2028-02-29'), true);
  assert.equal(isRealDay('2027-02-29'), false);
  const report = analyzeDemandCalendar({ reservations: [], todayIso: '2027-01-15', horizonDays: 30 });
  assertCalendarInvariants(report);
  for (const name of SEASON_NAMES) assert.equal(report.brief.includes(name), true, name);
  assert.match(report.brief, /No nights in this horizon/);
  assert.equal(report.orphanGaps.length, 0);
});

test('orphan gaps use exact 1, 2, and 3 night math', () => {
  assert.equal(ORPHAN_MIN_NIGHTS, 1);
  assert.equal(ORPHAN_MAX_NIGHTS, 3);
  const report = analyzeDemandCalendar({
    todayIso: '2027-01-01',
    hideLindon: true,
    reservations: [
      stay({ id: 'a', propertyId: 'river', checkIn: '2027-01-02', checkOut: '2027-01-05' }),
      stay({ id: 'b', propertyId: 'river', checkIn: '2027-01-07', checkOut: '2027-01-10' }),
      stay({ id: 'c', propertyId: 'river', checkIn: '2027-01-13', checkOut: '2027-01-15' }),
      stay({ id: 'd', propertyId: 'river', checkIn: '2027-01-16', checkOut: '2027-01-18' }),
      stay({ id: 'e', propertyId: 'river', checkIn: '2027-01-22', checkOut: '2027-01-24' }),
      stay({ id: 'f', propertyId: 'river', checkIn: '2027-01-24', checkOut: '2027-01-26' }),
    ],
  });
  assertCalendarInvariants(report);
  assert.deepEqual(
    report.orphanGaps.map((gap) => gap.checkIn),
    ['2027-01-05', '2027-01-10', '2027-01-15'],
  );
  assert.deepEqual(
    report.orphanGaps.map((gap) => gap.nights),
    [2, 3, 1],
  );
  assert.deepEqual(report.orphanGaps[0]?.nightsIso, ['2027-01-05', '2027-01-06']);
  assert.deepEqual(report.orphanGaps[1]?.nightsIso, ['2027-01-10', '2027-01-11', '2027-01-12']);
  assert.deepEqual(report.orphanGaps[2]?.nightsIso, ['2027-01-15']);
  assert.equal(report.orphanGaps[0]?.checkOut, '2027-01-07');
  assert.equal(report.orphanGaps[1]?.checkOut, '2027-01-13');
  assert.equal(report.orphanGaps[2]?.checkOut, '2027-01-16');
  assert.equal(report.orphanGaps.every((gap) => gap.windowId === 'winter-ski-sundance'), true);
  assert.equal(enumerate('2027-01-18', '2027-01-22').length, 4);
  assert.equal(
    report.orphanGaps.some((gap) => gap.nightsIso.includes('2027-01-18')),
    false,
  );
});

test('orphan gaps exist only when wedged between confirmed stays', () => {
  const openEnded = analyzeDemandCalendar({
    todayIso: '2027-01-04',
    hideLindon: true,
    reservations: [stay({ id: 'only', propertyId: 'ranch', checkIn: '2027-01-20', checkOut: '2027-01-24' })],
  });
  assertCalendarInvariants(openEnded);
  assert.equal(openEnded.orphanGaps.length, 0);
  assert.ok(openEnded.openPeakWeekends.length > 0);

  const wedged = analyzeDemandCalendar({
    todayIso: '2027-01-04',
    hideLindon: true,
    reservations: [
      stay({ id: 'left', propertyId: 'ranch', checkIn: '2027-01-10', checkOut: '2027-01-12' }),
      stay({ id: 'right', propertyId: 'ranch', checkIn: '2027-01-14', checkOut: '2027-01-16' }),
    ],
  });
  assertCalendarInvariants(wedged);
  assert.deepEqual(wedged.orphanGaps.map((gap) => gap.nightsIso), [['2027-01-12', '2027-01-13']]);

  const unwedged = analyzeDemandCalendar({
    todayIso: '2027-01-04',
    hideLindon: true,
    reservations: [stay({ id: 'left', propertyId: 'ranch', checkIn: '2027-01-10', checkOut: '2027-01-12' })],
  });
  assert.equal(unwedged.orphanGaps.length, 0);
});

test('overlapping stays merge into one booked run and keep the later gap exact', () => {
  const report = analyzeDemandCalendar({
    todayIso: '2027-01-01',
    hideLindon: true,
    reservations: [
      stay({ id: 'a', propertyId: 'river', checkIn: '2027-01-02', checkOut: '2027-01-10' }),
      stay({ id: 'b', propertyId: 'river', checkIn: '2027-01-06', checkOut: '2027-01-12' }),
      stay({ id: 'c', propertyId: 'river', checkIn: '2027-01-15', checkOut: '2027-01-18' }),
    ],
  });
  assertCalendarInvariants(report);
  const union = new Set([
    ...enumerate('2027-01-02', '2027-01-10'),
    ...enumerate('2027-01-06', '2027-01-12'),
    ...enumerate('2027-01-15', '2027-01-18'),
  ]);
  assert.equal(union.size, 13);
  for (const night of ['2027-01-12', '2027-01-13', '2027-01-14']) assert.equal(union.has(night), false);
  assert.equal(report.occupancy.find((row) => row.house === 'river')?.bookedNights, union.size);
  assert.equal(report.occupancy.find((row) => row.house === 'ranch')?.bookedNights, 0);
  assert.deepEqual(report.orphanGaps.map((gap) => gap.nightsIso), [['2027-01-12', '2027-01-13', '2027-01-14']]);
  const winter = report.windows.find((season) => season.id === 'winter-ski-sundance');
  assert.equal(winter?.nights, 59);
  assert.equal(winter?.houses.find((row) => row.house === 'river')?.bookedNights, 13);
  assert.match(report.brief, /The River House: 13 booked, 167 open across 180 nights/);
});

test('cancelled, blocked, and declined stays do not book nights or form a wedge', () => {
  assert.equal(isConfirmedReservation(undefined), true);
  assert.equal(isConfirmedReservation(''), true);
  assert.equal(isConfirmedReservation('confirmed'), true);
  assert.equal(isConfirmedReservation('Confirmed'), true);
  assert.equal(isConfirmedReservation('Cancelled'), false);
  assert.equal(isConfirmedReservation('canceled'), false);
  assert.equal(isConfirmedReservation(' blocked '), false);
  assert.equal(isConfirmedReservation('Declined'), false);
  assert.equal(isConfirmedReservation('pending'), false);
  assert.equal(isConfirmedReservation('hold'), false);

  const onlyCancelled = analyzeDemandCalendar({
    todayIso: '2027-01-01',
    hideLindon: true,
    reservations: [stay({ id: 'x', propertyId: 'river', status: 'cancelled', checkIn: '2027-01-10', checkOut: '2027-01-13' })],
  });
  assertCalendarInvariants(onlyCancelled);
  assert.equal(onlyCancelled.occupancy.find((row) => row.house === 'river')?.bookedNights, 0);
  assert.equal(onlyCancelled.orphanGaps.length, 0);

  const bookend = analyzeDemandCalendar({
    todayIso: '2027-01-01',
    hideLindon: true,
    reservations: [
      stay({ id: 'kept', propertyId: 'river', checkIn: '2027-01-10', checkOut: '2027-01-13' }),
      stay({ id: 'gone', propertyId: 'river', status: 'Cancelled', checkIn: '2027-01-13', checkOut: '2027-01-16' }),
      stay({ id: 'block', propertyId: 'ranch', status: 'blocked', checkIn: '2027-01-10', checkOut: '2027-01-20' }),
      stay({ id: 'no', propertyId: 'ranch', status: 'declined', checkIn: '2027-01-02', checkOut: '2027-01-05' }),
    ],
  });
  assertCalendarInvariants(bookend);
  assert.equal(bookend.orphanGaps.length, 0);
  assert.equal(bookend.occupancy.find((row) => row.house === 'river')?.bookedNights, 3);
  assert.equal(bookend.occupancy.find((row) => row.house === 'ranch')?.bookedNights, 0);
});

test('a cancelled stay between confirmed stays leaves the open gap', () => {
  const report = analyzeDemandCalendar({
    todayIso: '2027-01-01',
    hideLindon: true,
    reservations: [
      stay({ id: 'a', propertyId: 'river', checkIn: '2027-01-01', checkOut: '2027-01-04' }),
      stay({ id: 'x', propertyId: 'river', status: 'canceled', checkIn: '2027-01-04', checkOut: '2027-01-06' }),
      stay({ id: 'b', propertyId: 'river', checkIn: '2027-01-06', checkOut: '2027-01-09' }),
    ],
  });
  assertCalendarInvariants(report);
  assert.deepEqual(report.orphanGaps.map((gap) => gap.nightsIso), [['2027-01-04', '2027-01-05']]);
  assert.equal(report.occupancy.find((row) => row.house === 'river')?.bookedNights, 6);
  assert.equal(enumerate('2027-01-04', '2027-01-06').every((night) => night === '2027-01-04' || night === '2027-01-05'), true);
});

test('open peak weekends are free Friday-Saturday nights inside a demand window', () => {
  const friday = fridayOnOrAfter('2027-01-01');
  const saturday = addDays(friday, 1);
  const report = analyzeDemandCalendar({
    todayIso: '2027-01-01',
    hideLindon: false,
    reservations: [
      stay({ id: 'ranch-sat', propertyId: 'ranch', checkIn: saturday, checkOut: addDays(saturday, 1) }),
      stay({
        id: 'river-cancel',
        propertyId: 'river',
        status: 'cancelled',
        checkIn: friday,
        checkOut: addDays(friday, 2),
      }),
    ],
  });
  assertCalendarInvariants(report);
  assert.equal(report.orphanGaps.length, 0);
  assert.equal(
    report.openPeakWeekends.some((weekend) => weekend.house === 'ranch' && weekend.checkIn === friday),
    false,
  );
  const river = report.openPeakWeekends.find((weekend) => weekend.house === 'river' && weekend.checkIn === friday);
  assert.ok(river);
  assert.deepEqual(river.nightsIso, [friday, saturday]);
  assert.equal(river.windowId, 'winter-ski-sundance');
  assert.equal(
    report.openPeakWeekends.some((weekend) => weekend.house === 'lindon' && weekend.checkIn === friday),
    true,
  );
  assert.equal(
    report.openPeakWeekends.some((weekend) => weekend.checkIn.slice(5, 7) === '05'),
    false,
  );
  const next = addDays(friday, 7);
  assert.deepEqual(
    report.opportunities.filter((item) => item.kind === 'open-peak-weekend' && item.checkIn === next).map((item) => item.house),
    ['river', 'ranch', 'lindon'],
  );
});

test('gaps that cross the horizon are dropped and gaps fully inside are kept', () => {
  assert.equal(DEMAND_HORIZON_DAYS, 180);
  const today = '2027-03-01';
  const horizonDays = 10;
  const inside = analyzeDemandCalendar({
    todayIso: today,
    horizonDays,
    hideLindon: true,
    reservations: [
      stay({ id: 'a', propertyId: 'river', checkIn: '2027-03-04', checkOut: '2027-03-08' }),
      stay({ id: 'b', propertyId: 'river', checkIn: '2027-03-10', checkOut: '2027-03-12' }),
    ],
  });
  assertCalendarInvariants(inside);
  assert.deepEqual(inside.orphanGaps.map((gap) => gap.nightsIso), [['2027-03-08', '2027-03-09']]);

  const ending = analyzeDemandCalendar({
    todayIso: today,
    horizonDays,
    hideLindon: true,
    reservations: [
      stay({ id: 'a', propertyId: 'river', checkIn: '2027-03-04', checkOut: '2027-03-09' }),
      stay({ id: 'b', propertyId: 'river', checkIn: '2027-03-11', checkOut: '2027-03-13' }),
    ],
  });
  assert.deepEqual(ending.orphanGaps.map((gap) => gap.nightsIso), [['2027-03-09', '2027-03-10']]);
  assert.equal(ending.lastNight, '2027-03-10');
  assert.equal(ending.horizonEnd, '2027-03-11');

  const crossed = analyzeDemandCalendar({
    todayIso: today,
    horizonDays,
    hideLindon: true,
    reservations: [
      stay({ id: 'a', propertyId: 'river', checkIn: '2027-03-06', checkOut: '2027-03-10' }),
      stay({ id: 'b', propertyId: 'river', checkIn: '2027-03-12', checkOut: '2027-03-15' }),
    ],
  });
  assert.equal(crossed.orphanGaps.length, 0);

  const early = analyzeDemandCalendar({
    todayIso: today,
    horizonDays,
    hideLindon: true,
    reservations: [
      stay({ id: 'a', propertyId: 'ranch', checkIn: '2027-02-20', checkOut: '2027-02-28' }),
      stay({ id: 'b', propertyId: 'ranch', checkIn: '2027-03-02', checkOut: '2027-03-05' }),
    ],
  });
  assert.equal(early.orphanGaps.length, 0);

  const outside = analyzeDemandCalendar({
    todayIso: today,
    horizonDays,
    hideLindon: true,
    reservations: [
      stay({ id: 'a', propertyId: 'river', checkIn: '2027-03-11', checkOut: '2027-03-13' }),
      stay({ id: 'b', propertyId: 'river', checkIn: '2027-03-15', checkOut: '2027-03-17' }),
    ],
  });
  assert.equal(outside.orphanGaps.length, 0);

  assert.equal(analyzeDemandCalendar({ reservations: [], todayIso: today, horizonDays: 0 }).horizonDays, 180);
  assert.equal(analyzeDemandCalendar({ reservations: [], todayIso: today, horizonDays: -3 }).horizonDays, 180);
  assert.equal(analyzeDemandCalendar({ reservations: [], todayIso: today, horizonDays: Number.NaN }).horizonDays, 180);
  assert.equal(analyzeDemandCalendar({ reservations: [], todayIso: today, horizonDays: 500 }).horizonDays, 366);
});

test('occupancy counts the nights each house actually holds', () => {
  const today = '2026-12-30';
  const horizonDays = 10;
  const reservations = [
    stay({ id: 'river', propertyId: 'river', checkIn: '2026-12-30', checkOut: '2027-01-03' }),
    stay({ id: 'lindon', propertyId: 'lindon', checkIn: '2026-12-30', checkOut: '2027-01-01' }),
  ];
  const shown = analyzeDemandCalendar({ reservations, todayIso: today, horizonDays, hideLindon: false });
  const hidden = analyzeDemandCalendar({ reservations, todayIso: today, horizonDays, hideLindon: true });
  assertCalendarInvariants(shown);
  assertCalendarInvariants(hidden);
  const stayNights = enumerate('2026-12-30', '2027-01-03');
  const horizon = enumerate(today, addDays(today, horizonDays));
  assert.deepEqual(stayNights, ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  assert.equal(horizon.length, 10);
  const holidayNights = horizon.filter((night) => night.slice(5, 7) === '12');
  const winterNights = horizon.filter((night) => night.slice(5, 7) === '01');
  assert.deepEqual(holidayNights, ['2026-12-30', '2026-12-31']);
  assert.equal(winterNights.length, 8);

  const holiday = shown.windows.find((season) => season.id === 'holiday-ski-weeks');
  const winter = shown.windows.find((season) => season.id === 'winter-ski-sundance');
  assert.equal(holiday?.nights, holidayNights.length);
  assert.equal(winter?.nights, winterNights.length);
  assert.equal(holiday?.houses.find((row) => row.house === 'river')?.bookedNights, 2);
  assert.equal(holiday?.houses.find((row) => row.house === 'river')?.openNights, 0);
  assert.equal(winter?.houses.find((row) => row.house === 'river')?.bookedNights, 2);
  assert.equal(winter?.houses.find((row) => row.house === 'river')?.openNights, 6);
  assert.equal(holiday?.houses.find((row) => row.house === 'lindon')?.bookedNights, 2);
  assert.equal(winter?.houses.find((row) => row.house === 'lindon')?.bookedNights, 0);
  assert.equal(holiday?.houses.find((row) => row.house === 'ranch')?.bookedNights, 0);
  assert.equal(
    shown.occupancy.reduce((sum, row) => sum + row.bookedNights, 0),
    6,
  );
  assert.equal(
    hidden.occupancy.reduce((sum, row) => sum + row.bookedNights, 0),
    4,
  );
  assert.equal(hidden.windows.every((season) => season.houses.every((row) => row.house !== 'lindon')), true);
});

test('hideLindon removes Lindon from every field and from the brief', () => {
  assert.deepEqual(visibleDemandHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleDemandHouses(true), ['river', 'ranch']);
  const reservations = [
    stay({ id: 'l1', propertyId: 'Lindon', checkIn: '2027-04-02', checkOut: '2027-04-05' }),
    stay({ id: 'l2', propertyId: 'Lindon', checkIn: '2027-04-07', checkOut: '2027-04-10' }),
    stay({ id: 'r1', propertyId: 'river', checkIn: '2027-04-10', checkOut: '2027-04-12' }),
    stay({ id: 'r2', propertyId: 'river', checkIn: '2027-04-14', checkOut: '2027-04-16' }),
  ];
  const shown = analyzeDemandCalendar({ reservations, todayIso: '2027-04-01', hideLindon: false });
  const hidden = analyzeDemandCalendar({ reservations, todayIso: '2027-04-01', hideLindon: true });
  assertCalendarInvariants(shown);
  assertCalendarInvariants(hidden);
  assert.equal(shown.orphanGaps.some((gap) => gap.house === 'lindon' && gap.checkIn === '2027-04-05' && gap.nights === 2), true);
  assert.equal(hidden.orphanGaps.some((gap) => gap.checkIn === '2027-04-05'), false);
  assert.deepEqual(
    hidden.orphanGaps.map((gap) => ({ house: gap.house, checkIn: gap.checkIn, nights: gap.nights })),
    [{ house: 'river', checkIn: '2027-04-12', nights: 2 }],
  );
  assert.match(shown.brief, /The Lindon House · 2 nights · 2027-04-05 to 2027-04-07/);
  assert.match(hidden.brief, /The River House · 2 nights · 2027-04-12 to 2027-04-14/);
  assert.equal(hidden.brief.toLowerCase().includes('lindon'), false);
  const forced = viewDemandCalendar(hidden, 'lindon');
  assert.equal(forced.house, 'all');
  assert.equal(forced.brief, hidden.brief);
  assert.equal(forced.orphanGaps.every((gap) => gap.house !== 'lindon'), true);
  assert.equal(forced.openPeakWeekends.every((weekend) => weekend.house !== 'lindon'), true);
});

test('reports never copy prices, secrets, phones, or guest fields', () => {
  const row = stay({ id: 'frozen', propertyId: 'river', checkIn: '2027-01-02', checkOut: '2027-01-06' });
  const before = JSON.stringify(row);
  Object.freeze(row);
  const rows = Object.freeze([row]);
  const report = analyzeDemandCalendar({ reservations: rows, todayIso: '2027-01-01', hideLindon: false });
  assertCalendarInvariants(report);
  assert.equal(JSON.stringify(row), before);
  assert.equal(rows.length, 1);
  assert.equal(rows[0], row);
  assert.equal(report.brief.includes('424242'), false);
  assert.equal(report.brief.includes('801-555-0199'), false);
  assert.equal(campaignTextIsClean('Stay is $400 tonight'), false);
  assert.equal(campaignTextIsClean('USD 20'), false);
  assert.equal(campaignTextIsClean('20 dollars'), false);
  assert.equal(campaignTextIsClean('door code 1234'), false);
  assert.equal(campaignTextIsClean('Wi-Fi password Snow'), false);
  assert.equal(campaignTextIsClean('wifi alpine'), false);
  assert.equal(campaignTextIsClean('Call 801-555-0199 tonight'), false);
  assert.equal(campaignTextIsClean('Prices are not included. Nothing here changes a reservation.'), true);
  const sealed = sealCampaignBrief('Call 801-555-0199 about door code 1 and $50');
  assert.equal(sealed.includes('801'), false);
  assert.equal(sealed.includes('$'), false);
  assert.equal(sealed.includes('door'), false);
  assert.match(sealed, /withheld/);
  assert.equal(campaignTextIsClean(sealed), true);
  assert.match(report.brief, /Prices are not included/);
  assert.match(report.brief, /Apex/);
  assert.match(report.brief, /Muse/);
});

test('peak orphans rank ahead of peak weekends, which rank ahead of off-season gaps', () => {
  const report = analyzeDemandCalendar({
    todayIso: '2027-01-04',
    hideLindon: false,
    reservations: [
      stay({ id: 'r1', propertyId: 'river', checkIn: '2027-01-08', checkOut: '2027-01-11' }),
      stay({ id: 'r2', propertyId: 'river', checkIn: '2027-01-12', checkOut: '2027-01-15' }),
      stay({ id: 'a1', propertyId: 'ranch', checkIn: '2027-01-16', checkOut: '2027-01-20' }),
      stay({ id: 'a2', propertyId: 'ranch', checkIn: '2027-01-23', checkOut: '2027-01-26' }),
      stay({ id: 'm1', propertyId: 'river', checkIn: '2027-05-06', checkOut: '2027-05-10' }),
      stay({ id: 'm2', propertyId: 'river', checkIn: '2027-05-11', checkOut: '2027-05-14' }),
    ],
  });
  assertCalendarInvariants(report);
  const riverIndex = report.opportunities.findIndex((item) => item.house === 'river' && item.checkIn === '2027-01-11');
  const ranchIndex = report.opportunities.findIndex((item) => item.house === 'ranch' && item.kind === 'orphan-gap' && item.nights === 3);
  const weekendIndex = report.opportunities.findIndex((item) => item.kind === 'open-peak-weekend');
  const mayIndex = report.opportunities.findIndex((item) => item.checkIn === '2027-05-10');
  assert.equal(riverIndex, 0);
  assert.equal(report.opportunities[0]?.kind, 'orphan-gap');
  assert.equal(report.opportunities[0]?.nights, 1);
  assert.equal(report.opportunities[0]?.windowId, 'winter-ski-sundance');
  assert.ok(ranchIndex > riverIndex);
  assert.ok(weekendIndex > ranchIndex);
  assert.ok(mayIndex > weekendIndex);
  assert.equal(report.opportunities[mayIndex]?.windowId, null);
});

test('a Friday-Saturday orphan is listed twice and ranked once', () => {
  const friday = fridayOnOrAfter('2027-01-08');
  const sunday = addDays(friday, 2);
  const report = analyzeDemandCalendar({
    todayIso: '2027-01-01',
    hideLindon: true,
    reservations: [
      stay({ id: 'left', propertyId: 'river', checkIn: addDays(friday, -4), checkOut: friday }),
      stay({ id: 'right', propertyId: 'river', checkIn: sunday, checkOut: addDays(sunday, 3) }),
    ],
  });
  assertCalendarInvariants(report);
  const gap = report.orphanGaps.find((item) => item.house === 'river' && item.checkIn === friday);
  const weekend = report.openPeakWeekends.find((item) => item.house === 'river' && item.checkIn === friday);
  assert.ok(gap);
  assert.ok(weekend);
  assert.equal(gap.nights, 2);
  assert.deepEqual(gap.nightsIso, [friday, addDays(friday, 1)]);
  assert.equal(gap.coversPeakWeekend, true);
  assert.equal(weekend.coveredByOrphan, true);
  const ranked = report.opportunities.filter((item) => item.house === 'river' && item.checkIn === friday);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0]?.kind, 'orphan-gap');
  assert.equal(ranked[0]?.coversPeakWeekend, true);
});

test('river wing stays hold the River House and unknown properties are ignored', () => {
  const reservations = [
    stay({ id: 'wing', propertyId: 'river:garage-suite', checkIn: '2027-02-10', checkOut: '2027-02-13', units: ['garage-suite'] }),
    stay({ id: 'lindon', propertyId: 'LINDON', checkIn: '2027-02-02', checkOut: '2027-02-04' }),
    stay({ id: 'cabin', propertyId: 'cabin', checkIn: '2027-02-10', checkOut: '2027-02-20' }),
    stay({ id: 'bad', propertyId: 'river', checkIn: '2027-02-28', checkOut: '2027-02-31' }),
    stay({ id: 'flip', propertyId: 'ranch', checkIn: '2027-02-10', checkOut: '2027-02-01' }),
  ];
  const shown = analyzeDemandCalendar({ reservations, todayIso: '2027-02-01', horizonDays: 28, hideLindon: false });
  const hidden = analyzeDemandCalendar({ reservations, todayIso: '2027-02-01', horizonDays: 28, hideLindon: true });
  assertCalendarInvariants(shown);
  assertCalendarInvariants(hidden);
  assert.equal(shown.occupancy.find((row) => row.house === 'river')?.bookedNights, 3);
  assert.equal(shown.occupancy.find((row) => row.house === 'lindon')?.bookedNights, 2);
  assert.equal(shown.occupancy.find((row) => row.house === 'ranch')?.bookedNights, 0);
  assert.equal(shown.windows.find((season) => season.id === 'winter-ski-sundance')?.nights, 28);
  assert.equal(
    shown.occupancy.reduce((sum, row) => sum + row.bookedNights, 0),
    5,
  );
  assert.equal(
    hidden.occupancy.reduce((sum, row) => sum + row.bookedNights, 0),
    3,
  );
  assert.equal(shown.occupancy.length, 3);
  assert.equal(hidden.occupancy.length, 2);
});

test('leap-day February is winter and a May horizon has no peak window', () => {
  const leap = analyzeDemandCalendar({ reservations: [], todayIso: '2028-02-01', horizonDays: 29, hideLindon: true });
  assertCalendarInvariants(leap);
  assert.equal(leap.lastNight, '2028-02-29');
  assert.equal(leap.windows.find((season) => season.id === 'winter-ski-sundance')?.nights, 29);
  assert.ok(leap.openPeakWeekends.length > 0);
  assert.equal(leap.windows.filter((season) => season.id !== 'winter-ski-sundance').every((season) => season.nights === 0), true);

  const may = analyzeDemandCalendar({ reservations: [], todayIso: '2027-05-01', horizonDays: 31, hideLindon: true });
  assertCalendarInvariants(may);
  assert.equal(may.lastNight, '2027-05-31');
  assert.equal(may.horizonEnd, '2027-06-01');
  assert.equal(may.windows.every((season) => season.nights === 0), true);
  assert.equal(may.openPeakWeekends.length, 0);
  assert.equal(may.orphanGaps.length, 0);
  assert.equal(may.occupancy.every((row) => row.peakNights === 0 && row.bookedNights === 0), true);
});

test('a one-house brief names only that house', () => {
  const report = analyzeDemandCalendar({ reservations: [], todayIso: '2027-01-01', horizonDays: 30, hideLindon: false });
  assertCalendarInvariants(report);
  assert.match(report.brief, /The River House/);
  assert.match(report.brief, /The Ranch House/);
  assert.match(report.brief, /The Lindon House/);
  const riverBrief = formatApexDemandBrief(report, 'river');
  const view = viewDemandCalendar(report, 'river');
  assert.equal(view.house, 'river');
  assert.equal(view.brief, riverBrief);
  assert.match(riverBrief, /The River House/);
  assert.doesNotMatch(riverBrief, /The Ranch House/);
  assert.doesNotMatch(riverBrief, /The Lindon House/);
  assert.equal(view.openPeakWeekends.every((weekend) => weekend.house === 'river'), true);
  assert.equal(view.occupancy.length, 1);
  assert.equal(campaignTextIsClean(riverBrief), true);
});

test('the owner desk source is the Alpine demand surface', () => {
  const desk = readFileSync(join(process.cwd(), 'src/components/DemandCalendarDesk.tsx'), 'utf8');
  assert.match(desk, /data-bot="demand-calendar-desk"/);
  assert.match(desk, /data-bot="demand-calendar-copy"/);
  assert.match(desk, /data-bot="demand-calendar-brief"/);
  assert.match(desk, /data-bot="demand-calendar-orphan"/);
  assert.match(desk, /data-bot="demand-calendar-weekend"/);
  assert.match(desk, /data-bot=\{`demand-calendar-house-\$\{pill\.id\}`\}/);
  assert.match(desk, /visibleDemandHouses\(hideLindon\)/);
  assert.match(desk, /viewDemandCalendar/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /todayIso\?: string/);
  assert.match(desk, /reservations: Reservation\[\]/);
  assert.match(desk, /--uml-/);
  assert.doesNotMatch(desk, /dangerouslySetInnerHTML/);
  assert.doesNotMatch(desk, /\$\d/);
  assert.doesNotMatch(desk, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(desk, /nightAsk|guestPhone|door code/i);
});
