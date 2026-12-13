import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarCanOfferStays } from './booked-nights.ts';
import { eventPlanCompare } from './event-plan.ts';
import { houseCardLines, searchHouses } from './house-search.ts';
import { openArrivals } from './open-arrivals.ts';
import { publicCalendarFromLists } from './public-calendar.ts';
import { HELD_STAY_REASON, quoteStay } from './quote.ts';
import { PUBLISHED_UNIT_RATES } from './river-unit-rates.ts';
import { unitStayOffers } from './river-unit-offers.ts';

const AS_OF = '2026-10-31';
const HOLD = ['2026-11-06', '2026-11-07'];

test('a hold is not called a booking or a calendar block, and a real booking still wins', () => {
  const held = quoteStay('river', '2026-11-06', '2026-11-08', [], { asOf: AS_OF, pace: 'unknown', held: HOLD });
  assert.equal(held.ok, false);
  assert.equal(held.reason, HELD_STAY_REASON);

  const mixed = quoteStay('river', '2026-11-06', '2026-11-08', ['2026-11-06'], {
    asOf: AS_OF,
    pace: 'unknown',
    held: ['2026-11-07'],
  });
  assert.equal(mixed.reason, 'Those nights are already booked.');

  const blocked = quoteStay('river', '2026-11-06', '2026-11-08', ['2026-11-06'], {
    asOf: AS_OF,
    pace: 'unknown',
    closed: ['2026-11-06'],
    held: ['2026-11-06'],
  });
  assert.equal(blocked.reason, 'Those nights are closed on the calendar.');
});

test('search cards and a two-house quote name a hold and do not offer those nights', () => {
  const cards = houseCardLines('2026-11-06', '2026-11-08', {}, AS_OF, {}, 4, undefined, { river: HOLD });
  const river = cards.find((row) => row.house === 'river');
  assert.match(river?.line ?? '', /held while another guest/);
  assert.match(river?.line ?? '', /Nothing is booked/);
  assert.doesNotMatch(river?.line ?? '', /will quote|already booked|closed on the calendar/);

  const found = searchHouses('2026-11-06', '2026-11-08', 30, 0, {}, AS_OF, () => 'unknown', {}, { ranch: HOLD });
  assert.equal(found.together?.ok, false);
  assert.match(found.together?.line ?? '', /held while another guest/);
  assert.match(found.together?.line ?? '', /Nothing is booked/);
  assert.doesNotMatch(found.together?.line ?? '', /already booked|closed on the calendar|will quote/);
  const ranch = found.rows.find((row) => row.house === 'ranch');
  assert.equal(ranch?.ok, false);
  assert.doesNotMatch(ranch?.line ?? '', /will quote/);
});

test('the next arrival and a named event skip a held start', () => {
  const next = openArrivals('river', [], AS_OF, 'unknown', 1, [], undefined, undefined, '2026-11-06', HOLD);
  assert.ok(next[0]);
  assert.equal(HOLD.includes(next[0]?.checkIn ?? ''), false);
  assert.notEqual(next[0]?.checkIn, '2026-11-06');

  const rows = eventPlanCompare(AS_OF, { held: { river: HOLD, ranch: [], lindon: [] } });
  const utah = rows.find((row) => row.label.includes('BYU at Utah'));
  const river = utah?.houses.find((house) => house.house === 'river');
  assert.equal(river?.checkIn, null);
  assert.match(river?.hold ?? '', /Nothing is booked/);
  assert.doesNotMatch(river?.hold ?? '', /already booked|closed on the calendar/);
  const ranch = utah?.houses.find((house) => house.house === 'ranch');
  assert.equal(ranch?.checkIn, '2026-11-06');
});

test('a hold stays off booked nights and off every River wing, and a ranch hold does not', () => {
  const calendar = publicCalendarFromLists(
    [],
    [],
    AS_OF,
    [{ propertyId: 'river', checkIn: '2026-11-06', checkOut: '2026-11-08' }],
    [],
    PUBLISHED_UNIT_RATES,
  );
  assert.equal(calendar.nights?.river.includes('2026-11-06'), false);
  assert.equal(calendar.held?.river.includes('2026-11-06'), true);
  assert.equal(calendar.closed?.river.includes('2026-11-06'), false);
  assert.ok((calendar.units ?? []).length >= 3);
  for (const unit of calendar.units ?? []) {
    assert.equal(unit.nights.includes('2026-11-06'), false, unit.id);
  }

  const offers = unitStayOffers(calendar.units, '2026-11-06', '2026-11-08', { held: HOLD });
  assert.ok(offers.length >= 3);
  for (const offer of offers) {
    assert.equal(offer.available, false);
    assert.match(offer.reason ?? '', /Nothing is booked/);
    assert.doesNotMatch(offer.reason ?? '', /booked for/);
  }

  const stillListed = unitStayOffers(
    (calendar.units ?? []).map((unit) => ({ ...unit, nights: [...unit.nights, ...HOLD] })),
    '2026-11-06',
    '2026-11-08',
    { held: HOLD },
  );
  assert.equal(stillListed[0]?.available, false);
  assert.match(stillListed[0]?.reason ?? '', /Nothing is booked/);
  assert.doesNotMatch(stillListed[0]?.reason ?? '', /booked for/);

  const blocked = publicCalendarFromLists(
    [],
    [{ propertyId: 'river', start: '2026-12-01', end: '2026-12-03' }],
    AS_OF,
    [],
    [],
    PUBLISHED_UNIT_RATES,
  );
  assert.equal(blocked.nights?.river.includes('2026-12-01'), true);
  assert.equal(blocked.closed?.river.includes('2026-12-01'), true);
  assert.equal(blocked.held?.river.includes('2026-12-01'), false);
  for (const unit of blocked.units ?? []) assert.equal(unit.nights.includes('2026-12-01'), false);

  const ranchHold = publicCalendarFromLists(
    [],
    [],
    AS_OF,
    [{ propertyId: 'ranch', checkIn: '2026-11-06', checkOut: '2026-11-08' }],
    [],
    PUBLISHED_UNIT_RATES,
  );
  assert.equal(ranchHold.held?.ranch.includes('2026-11-06'), true);
  assert.equal(ranchHold.held?.river.includes('2026-11-06'), false);
  assert.equal(ranchHold.nights?.river.includes('2026-11-06'), false);
  for (const unit of ranchHold.units ?? []) assert.equal(unit.nights.includes('2026-11-06'), true);
});

test('an unread, off, or loading calendar cannot offer stays', () => {
  assert.equal(calendarCanOfferStays('ready'), true);
  assert.equal(calendarCanOfferStays('live'), true);
  assert.equal(calendarCanOfferStays('unread'), false);
  assert.equal(calendarCanOfferStays('off'), false);
  assert.equal(calendarCanOfferStays('loading'), false);
  assert.equal(calendarCanOfferStays(''), false);
});
