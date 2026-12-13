import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Reservation } from './api.ts';
import {
  analyzeCalendarParity,
  calendarDeskLead,
  calendarHousePills,
  focusCalendarParity,
  isActiveCalendarStay,
  LONG_STAY_NIGHTS,
} from './calendar-parity.ts';

const LEAK =
  /door\s*code|wi-?fi|password|\$|(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}|\b\d{3}-\d{3}-\d{4}\b/i;

function stay(overrides: Partial<Reservation> & { id: string }): Reservation {
  return {
    guestName: 'Ada Lovelace',
    propertyId: 'ranch',
    checkIn: '2026-08-01',
    checkOut: '2026-08-04',
    payout: 0,
    source: 'Direct',
    status: 'confirmed',
    ...overrides,
  };
}

test('same-house overlaps are P0 and a free checkout morning is not a shared night', () => {
  const overlap = analyzeCalendarParity([
    stay({ id: 'ada', guestName: 'Ada Lovelace', checkIn: '2026-08-01', checkOut: '2026-08-05', source: 'Airbnb' }),
    stay({ id: 'grace', guestName: 'Grace Hopper', checkIn: '2026-08-03', checkOut: '2026-08-07', source: 'VRBO' }),
  ]);
  assert.equal(overlap.counts.p0, 1);
  assert.equal(overlap.counts.p1, 0);
  assert.equal(overlap.collisions[0]?.house, 'ranch');
  assert.equal(overlap.collisions[0]?.nights, 2);
  assert.equal(overlap.collisions[0]?.firstNight, '2026-08-03');
  assert.equal(overlap.collisions[0]?.lastNight, '2026-08-04');
  assert.match(overlap.collisions[0]?.summary ?? '', /Ada Lovelace/);
  assert.match(overlap.collisions[0]?.summary ?? '', /Grace Hopper/);
  assert.match(overlap.brief, /P0 double-booking/);

  const gap = analyzeCalendarParity([
    stay({ id: 'left', checkIn: '2026-08-10', checkOut: '2026-08-12', source: 'Airbnb' }),
    stay({ id: 'right', checkIn: '2026-08-13', checkOut: '2026-08-15', source: 'VRBO' }),
  ]);
  assert.equal(gap.counts.p0, 0);
  assert.equal(gap.counts.p1, 0);

  const split = analyzeCalendarParity([
    stay({ id: 'ranch', propertyId: 'ranch', checkIn: '2026-08-01', checkOut: '2026-08-05', source: 'Airbnb' }),
    stay({ id: 'river', propertyId: 'river', checkIn: '2026-08-01', checkOut: '2026-08-05', source: 'VRBO' }),
  ]);
  assert.equal(split.counts.p0, 0);
});

test('River whole-house stays collide with a wing, and main plus rec may share a night', () => {
  const independent = analyzeCalendarParity([
    stay({ id: 'main', propertyId: 'river', units: ['main'], checkIn: '2026-09-01', checkOut: '2026-09-05', source: 'Airbnb' }),
    stay({ id: 'rec', propertyId: 'river', units: ['rec'], checkIn: '2026-09-01', checkOut: '2026-09-05', source: 'VRBO' }),
    stay({ id: 'garage', propertyId: 'river', units: ['garage'], checkIn: '2026-09-02', checkOut: '2026-09-04', source: 'Direct' }),
  ]);
  assert.equal(independent.counts.p0, 0);
  assert.equal(independent.counts.p1, 0);

  const wholeWing = analyzeCalendarParity([
    stay({ id: 'whole', propertyId: 'river', guestName: 'Ada Lovelace', checkIn: '2026-09-01', checkOut: '2026-09-06', source: 'Airbnb' }),
    stay({
      id: 'wing',
      propertyId: 'river',
      guestName: 'Grace Hopper',
      units: ['main'],
      checkIn: '2026-09-04',
      checkOut: '2026-09-08',
      source: 'Direct',
    }),
  ]);
  assert.equal(wholeWing.counts.p0, 1);
  assert.equal(wholeWing.counts.p1, 0);
  assert.equal(wholeWing.collisions[0]?.wholeVersusWing, true);
  assert.deepEqual(wholeWing.collisions[0]?.wings, ['main']);
  assert.match(wholeWing.brief, /whole-house stay/);
  assert.match(wholeWing.brief, /collides with Main lodge/);

  const namedWhole = analyzeCalendarParity([
    stay({ id: 'whole', propertyId: 'river', units: ['whole'], checkIn: '2026-09-10', checkOut: '2026-09-12', source: 'Airbnb' }),
    stay({ id: 'garage', propertyId: 'river', units: ['garage'], checkIn: '2026-09-11', checkOut: '2026-09-13', source: 'VRBO' }),
  ]);
  assert.equal(namedWhole.counts.p0, 1);
  assert.equal(namedWhole.collisions[0]?.wholeVersusWing, true);

  const alias = analyzeCalendarParity([
    stay({ id: 'lodge', propertyId: 'river', units: ['main-lodge'], checkIn: '2026-10-01', checkOut: '2026-10-04', source: 'Airbnb' }),
    stay({ id: 'short', propertyId: 'river', units: ['main'], checkIn: '2026-10-02', checkOut: '2026-10-05', source: 'Direct' }),
  ]);
  assert.equal(alias.counts.p0, 1);
  assert.deepEqual(alias.collisions[0]?.wings, ['main']);

  const wingsApart = analyzeCalendarParity([
    stay({ id: 'suite', propertyId: 'river', units: ['garage-suite'], checkIn: '2026-10-01', checkOut: '2026-10-04', source: 'Airbnb' }),
    stay({
      id: 'play',
      propertyId: 'river',
      units: ['recreation-wing'],
      checkIn: '2026-10-01',
      checkOut: '2026-10-04',
      source: 'VRBO',
    }),
  ]);
  assert.equal(wingsApart.counts.p0, 0);
});

test('same-day tight turnarounds alert housekeeping on the same house or River unit', () => {
  const report = analyzeCalendarParity([
    stay({ id: 'out', propertyId: 'ranch', guestName: 'Ada Lovelace', checkIn: '2026-08-01', checkOut: '2026-08-05', source: 'Airbnb' }),
    stay({ id: 'in', propertyId: 'ranch', guestName: 'Grace Hopper', checkIn: '2026-08-05', checkOut: '2026-08-08', source: 'VRBO' }),
    stay({
      id: 'm-out',
      propertyId: 'river',
      units: ['main'],
      guestName: 'Katherine Johnson',
      checkIn: '2026-09-01',
      checkOut: '2026-09-05',
      source: 'Direct',
    }),
    stay({
      id: 'm-in',
      propertyId: 'river',
      units: ['main'],
      guestName: 'Mary Jackson',
      checkIn: '2026-09-05',
      checkOut: '2026-09-08',
      source: 'Airbnb',
    }),
    stay({
      id: 'rec-span',
      propertyId: 'river',
      units: ['rec'],
      guestName: 'Dorothy Vaughan',
      checkIn: '2026-09-01',
      checkOut: '2026-09-08',
      source: 'VRBO',
    }),
  ]);
  assert.equal(report.counts.p0, 0);
  assert.equal(report.counts.p1, 2);
  assert.equal(report.turnarounds.some((row) => row.house === 'ranch' && row.date === '2026-08-05' && row.spa === 'hot-tub'), true);
  assert.equal(
    report.turnarounds.some((row) => row.house === 'river' && row.wings.includes('main') && row.spa === 'hot-tub-sauna'),
    true,
  );
  assert.equal(report.turnarounds.some((row) => row.wings.includes('rec')), false);
  assert.match(report.brief, /same-day turnaround/);
  assert.match(report.brief, /housekeeping/);
  assert.match(report.brief, /hot-tub\/sauna turnaround team/);

  const recOnly = analyzeCalendarParity([
    stay({ id: 'a', propertyId: 'river', units: ['rec'], checkIn: '2026-09-01', checkOut: '2026-09-04', source: 'Direct' }),
    stay({ id: 'b', propertyId: 'river', units: ['rec'], checkIn: '2026-09-04', checkOut: '2026-09-06', source: 'Airbnb' }),
  ]);
  assert.equal(recOnly.turnarounds.length, 1);
  assert.equal(recOnly.turnarounds[0]?.spa, 'none');
  assert.equal(/sauna|hot-tub/i.test(recOnly.turnarounds[0]?.summary ?? ''), false);
  assert.match(recOnly.turnarounds[0]?.summary ?? '', /Alert housekeeping/);
});

test('cancelled, declined, and blocked non-guest rows never become risks', () => {
  assert.equal(isActiveCalendarStay(stay({ id: 'live', status: 'confirmed' })), true);
  assert.equal(isActiveCalendarStay(stay({ id: 'live', status: 'Cancelled' })), false);
  assert.equal(isActiveCalendarStay(stay({ id: 'live', status: 'Declined' })), false);
  assert.equal(isActiveCalendarStay(stay({ id: 'live', status: 'blocked', guestName: 'Ada Lovelace' })), false);

  const report = analyzeCalendarParity([
    stay({ id: 'live', status: 'confirmed', checkIn: '2026-08-01', checkOut: '2026-08-05', source: 'Airbnb' }),
    stay({ id: 'cancel', status: 'cancelled', checkIn: '2026-08-02', checkOut: '2026-08-06', source: 'VRBO', payout: 5000 }),
    stay({ id: 'decline', status: 'declined', checkIn: '2026-08-02', checkOut: '2026-08-04', source: 'Direct' }),
    stay({ id: 'block', status: 'blocked', guestName: '', source: 'Blocked', checkIn: '2026-08-01', checkOut: '2026-08-10' }),
    stay({ id: 'owner', status: '', guestName: 'Owner block', source: 'block', checkIn: '2026-08-01', checkOut: '2026-08-03' }),
    stay({ id: 'flip', status: 'cancelled', checkIn: '2026-08-08', checkOut: '2026-08-01', source: '' }),
  ]);
  assert.equal(report.scanned, 1);
  assert.equal(report.counts.p0, 0);
  assert.equal(report.counts.p1, 0);
  assert.equal(report.counts.p2, 0);
  assert.equal(report.brief.includes('5000'), false);
});

test('a blank status is an active stay', () => {
  assert.equal(isActiveCalendarStay(stay({ id: 'open', status: undefined })), true);
  assert.equal(isActiveCalendarStay(stay({ id: 'open', status: '   ' })), true);
  assert.equal(isActiveCalendarStay(stay({ id: 'open', status: '  Confirmed  ' })), true);

  const report = analyzeCalendarParity([
    stay({ id: 'open', status: undefined, checkIn: '2026-08-01', checkOut: '2026-08-06', source: 'Airbnb' }),
    stay({ id: 'set', status: 'confirmed', checkIn: '2026-08-04', checkOut: '2026-08-08', source: 'VRBO' }),
  ]);
  assert.equal(report.counts.p0, 1);
  assert.equal(report.collisions[0]?.left.id, 'open');
});

test('hideLindon removes Lindon risks and every Lindon word from the brief', () => {
  const rows: Reservation[] = [
    stay({ id: 'ranch-a', propertyId: 'ranch', guestName: 'Ada Lovelace', checkIn: '2026-08-01', checkOut: '2026-08-05', source: 'Airbnb' }),
    stay({ id: 'ranch-b', propertyId: 'ranch', guestName: 'Grace Hopper', checkIn: '2026-08-03', checkOut: '2026-08-06', source: 'VRBO' }),
    stay({ id: 'lin-a', propertyId: 'lindon', guestName: 'Casey', checkIn: '2026-11-01', checkOut: '2026-11-05', source: 'Airbnb' }),
    stay({ id: 'lin-b', propertyId: 'lindon', guestName: 'Jordan', checkIn: '2026-11-03', checkOut: '2026-11-06', source: 'Direct' }),
    stay({ id: 'lin-out', propertyId: 'lindon', guestName: 'Quinn', checkIn: '2026-11-10', checkOut: '2026-11-12', source: 'VRBO' }),
    stay({ id: 'lin-in', propertyId: 'lindon', guestName: 'Jordan', checkIn: '2026-11-12', checkOut: '2026-11-14', source: 'Airbnb' }),
    stay({ id: 'lin-long', propertyId: 'lindon', guestName: 'Riley', checkIn: '2026-03-01', checkOut: '2026-04-02', source: 'Direct' }),
    stay({ id: 'lin-channel', propertyId: 'lindon', guestName: 'Avery', checkIn: '2026-11-20', checkOut: '2026-11-22', source: '' }),
  ];

  const hidden = analyzeCalendarParity(rows, { hideLindon: true });
  assert.equal(hidden.counts.p0, 1);
  assert.equal(hidden.counts.p1, 0);
  assert.equal(hidden.counts.p2, 0);
  assert.equal(hidden.scanned, 2);
  assert.equal(hidden.collisions[0]?.house, 'ranch');
  assert.equal(/lindon/i.test(hidden.brief), false);
  assert.equal(/lindon/i.test(hidden.healthLabel), false);
  assert.equal(/casey|quinn|riley|avery/i.test(hidden.brief), false);
  assert.match(hidden.brief, /Ranch House and River House/);
  assert.deepEqual(
    calendarHousePills(true).map((pill) => pill.id),
    ['all', 'ranch', 'river'],
  );
  assert.equal(/lindon/i.test(calendarDeskLead(true)), false);
  assert.equal(/lindon/i.test(calendarHousePills(true).map((pill) => pill.label).join(' ')), false);

  const shown = analyzeCalendarParity(rows, { hideLindon: false });
  assert.ok(shown.counts.p0 >= 2);
  assert.equal(shown.turnarounds.some((row) => row.house === 'lindon'), true);
  assert.equal(shown.anomalies.some((row) => row.house === 'lindon' && row.kind === 'long-stay'), true);
  assert.equal(shown.anomalies.some((row) => row.house === 'lindon' && row.kind === 'missing-channel'), true);
  assert.match(shown.brief, /Lindon House/);

  const empty = analyzeCalendarParity([], { hideLindon: true });
  assert.equal(/lindon/i.test(empty.brief), false);
  assert.match(empty.brief, /Houses: Ranch House and River House/);
});

test('the alert brief carries no prices, secrets, or phone numbers', () => {
  const report = analyzeCalendarParity([
    stay({
      id: 'poison',
      guestName: 'Wi-Fi password alpine $40 801-555-0199',
      guestPhone: '801-555-0100',
      guestEmail: 'ada@example.com',
      payout: 9999,
      guestTotal: 12000,
      note: 'door code 2468',
      confirmationCode: 'SECRET-CODE',
      source: 'Airbnb',
      checkIn: '2026-08-01',
      checkOut: '2026-08-04',
    }),
    stay({
      id: 'grace',
      guestName: 'Grace Hopper',
      source: 'VRBO $80',
      payout: 4000,
      checkIn: '2026-08-02',
      checkOut: '2026-08-05',
    }),
  ]);
  assert.equal(report.counts.p0, 1);
  assert.equal(LEAK.test(report.brief), false);
  assert.equal(report.brief.includes('alpine'), false);
  assert.equal(report.brief.includes('9999'), false);
  assert.equal(report.brief.includes('12000'), false);
  assert.equal(report.brief.includes('4000'), false);
  assert.equal(report.brief.includes('2468'), false);
  assert.equal(report.brief.includes('SECRET-CODE'), false);
  assert.equal(report.brief.includes('ada@example.com'), false);
  assert.equal(report.brief.includes('801'), false);
  assert.match(report.brief, /Guest/);
  assert.match(report.brief, /Grace Hopper/);
  assert.match(report.brief, /Airbnb/);
  assert.match(report.brief, /VRBO/);

  const lib = readFileSync(new URL('./calendar-parity.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/CalendarParityDesk.tsx', import.meta.url), 'utf8');
  assert.equal(/\bpayout\b|guestPhone|guestEmail|guestTotal|confirmationCode/.test(lib), false);
  assert.equal(/\bpayout\b|guestPhone|guestEmail|guestTotal|confirmationCode/.test(ui), false);
});

test('date order, stays past 30 nights, and a missing channel are P2 notes', () => {
  const report = analyzeCalendarParity([
    stay({ id: 'flip', checkIn: '2026-08-05', checkOut: '2026-08-01', source: 'Direct' }),
    stay({ id: 'zero', checkIn: '2026-09-02', checkOut: '2026-09-02', source: '' }),
    stay({ id: 'long', propertyId: 'river', checkIn: '2026-06-01', checkOut: '2026-07-02', source: 'Airbnb' }),
    stay({ id: 'edge', propertyId: 'ranch', checkIn: '2026-01-01', checkOut: '2026-01-31', source: 'VRBO' }),
    stay({ id: 'channel', checkIn: '2026-10-01', checkOut: '2026-10-04', source: '   ' }),
  ]);
  assert.equal(report.counts.p0, 0);
  assert.equal(LONG_STAY_NIGHTS, 30);
  assert.equal(report.anomalies.some((row) => row.kind === 'date-order' && row.stay.id === 'flip'), true);
  assert.equal(report.anomalies.some((row) => row.kind === 'date-order' && row.stay.id === 'zero'), true);
  assert.equal(report.anomalies.some((row) => row.kind === 'missing-channel' && row.stay.id === 'zero'), true);
  assert.equal(report.anomalies.some((row) => row.kind === 'long-stay' && row.stay.id === 'long' && row.nights === 31), true);
  assert.equal(report.anomalies.some((row) => row.stay.id === 'edge'), false);
  assert.equal(report.anomalies.some((row) => row.kind === 'missing-channel' && row.stay.id === 'channel'), true);
  assert.match(report.brief, /no channel label/);
  assert.equal(report.anomalies.find((row) => row.stay.id === 'channel')?.summary.includes('Direct'), false);
});

test('today inside an overlap is marked, and a bad today is ignored', () => {
  const report = analyzeCalendarParity(
    [
      stay({ id: 'a', checkIn: '2026-08-01', checkOut: '2026-08-10', source: 'Direct' }),
      stay({ id: 'b', checkIn: '2026-08-04', checkOut: '2026-08-12', source: 'Airbnb' }),
    ],
    { todayIso: '2026-08-06' },
  );
  assert.equal(report.todayIso, '2026-08-06');
  assert.equal(report.collisions[0]?.timing, 'today');
  assert.match(report.brief, /Today falls inside this overlap/);

  const bad = analyzeCalendarParity([], { todayIso: '2026-02-31' });
  assert.equal(bad.todayIso, null);
  assert.equal(bad.brief.includes('As of'), false);
});

test('the health badge is All Clear unless P0 or P1 is present', () => {
  const notes = analyzeCalendarParity([
    stay({ id: 'channel', checkIn: '2026-10-01', checkOut: '2026-10-04', source: '' }),
  ]);
  assert.equal(notes.healthLabel, 'All Clear');
  assert.equal(notes.allClear, true);
  assert.equal(notes.riskFree, false);
  assert.equal(notes.counts.p2, 1);

  const hit = analyzeCalendarParity([
    stay({ id: 'a', checkIn: '2026-08-01', checkOut: '2026-08-05', source: 'Airbnb' }),
    stay({ id: 'b', checkIn: '2026-08-03', checkOut: '2026-08-06', source: 'VRBO' }),
    stay({ id: 'c', propertyId: 'river', units: ['garage'], checkIn: '2026-09-01', checkOut: '2026-09-04', source: 'Direct' }),
    stay({ id: 'd', propertyId: 'river', units: ['garage'], checkIn: '2026-09-04', checkOut: '2026-09-06', source: 'Airbnb' }),
  ]);
  assert.equal(hit.healthLabel, '1 P0 · 1 P1');
  assert.equal(hit.allClear, false);

  const empty = analyzeCalendarParity([]);
  assert.equal(empty.healthLabel, 'All Clear');
  assert.equal(empty.riskFree, true);
  assert.equal(empty.scanned, 0);
  assert.match(empty.brief, /Calendar Parity & Turnaround Alert Brief/);
  assert.match(empty.brief, /Houses: Ranch House, River House, and Lindon House/);
  assert.match(empty.brief, /None\./);
});

test('a house filter keeps the brief on that house', () => {
  const report = analyzeCalendarParity([
    stay({ id: 'a', propertyId: 'ranch', guestName: 'Ada Lovelace', checkIn: '2026-08-01', checkOut: '2026-08-05', source: 'Airbnb' }),
    stay({ id: 'b', propertyId: 'ranch', guestName: 'Grace Hopper', checkIn: '2026-08-03', checkOut: '2026-08-06', source: 'VRBO' }),
    stay({ id: 'c', propertyId: 'river', units: ['main'], guestName: 'Katherine Johnson', checkIn: '2026-09-01', checkOut: '2026-09-04', source: 'Direct' }),
    stay({ id: 'd', propertyId: 'river', units: ['main'], guestName: 'Mary Jackson', checkIn: '2026-09-04', checkOut: '2026-09-07', source: 'Airbnb' }),
  ]);
  assert.equal(focusCalendarParity(report, 'all'), report);

  const ranch = focusCalendarParity(report, 'ranch');
  assert.equal(ranch.counts.p0, 1);
  assert.equal(ranch.counts.p1, 0);
  assert.equal(/River/i.test(ranch.brief), false);
  assert.match(ranch.brief, /Ranch House/);

  const river = focusCalendarParity(report, 'river');
  assert.equal(river.counts.p0, 0);
  assert.equal(river.counts.p1, 1);
  assert.equal(/Ranch/i.test(river.brief), false);
  assert.match(river.brief, /Main lodge/);
});

test('the owner desk exposes the parity root, house pills, and copy control', () => {
  const ui = readFileSync(new URL('../components/CalendarParityDesk.tsx', import.meta.url), 'utf8');
  assert.match(ui, /data-bot="calendar-parity-desk"/);
  assert.match(ui, /data-bot="calendar-parity-health"/);
  assert.match(ui, /data-bot="calendar-parity-copy"/);
  assert.match(ui, /Copy Alert Brief/);
  assert.match(ui, /analyzeCalendarParity/);
  assert.match(ui, /focusCalendarParity/);
  assert.match(ui, /calendarHousePills/);
  assert.match(ui, /hideLindon/);
  assert.match(ui, /view\.healthLabel/);
  assert.match(ui, /view\.allClear/);
});
