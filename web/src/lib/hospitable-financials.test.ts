import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HOSPITABLE_MONEY_FIELD,
  HOSPITABLE_MONEY_INCLUDE,
  dedupeHospitableStays,
  formatHostCents,
  hospitableMoneySearch,
  hospitableYearWindows,
  ownerRentMonth,
  parseHospitableReservation,
  recognizedHostRentDollars,
  type HospitableMoneyStay,
} from './hospitable-financials.ts';

const FINANCIALS = {
  id: '6f58fd0a-384a156ff7bb',
  platform_id: 'HMXR4T2K9',
  arrival_date: '2026-07-03T00:00:00-06:00',
  departure_date: '2026-07-07T00:00:00-06:00',
  reservation_status: { current: { category: 'accepted' } },
  properties: [{ id: 'lindon-uuid' }],
  financials: {
    guest: { total_price: { amount: 150000, formatted: '$1,500.00' } },
    host: { revenue: { amount: 124000, formatted: '$1,240.00', label: 'Gross Revenue' } },
    currency: 'USD',
  },
};

test('rent is on financials.host.revenue, not on a bare reservation', () => {
  const house = () => 'lindon' as const;
  const bare = parseHospitableReservation({ ...FINANCIALS, financials: undefined }, house);
  assert.equal(bare?.grossCents, null);
  assert.equal(bare?.guestTotalCents, null);
  const paid = parseHospitableReservation(FINANCIALS, house);
  assert.equal(paid?.grossCents, 124000);
  assert.equal(paid?.guestTotalCents, 150000);
  assert.equal(paid?.checkIn, '2026-07-03');
  assert.equal(HOSPITABLE_MONEY_FIELD, 'financials.host.revenue.amount');
});

test('the 2026 pull asks for financials across the whole year, not the default two-week window', () => {
  const windows = hospitableYearWindows(2026);
  assert.deepEqual(
    windows.map((window) => window.date_query),
    ['checkin', 'checkout'],
  );
  for (const window of windows) {
    assert.equal(window.start_date, '2026-01-01');
    assert.equal(window.end_date, '2026-12-31');
    const query = hospitableMoneySearch(['lindon-uuid', 'river-uuid'], window, 1);
    assert.match(query, new RegExp(`include=${HOSPITABLE_MONEY_INCLUDE}`));
    assert.match(query, /properties/);
    assert.match(query, /start_date=2026-01-01/);
    assert.match(query, /end_date=2026-12-31/);
    assert.doesNotMatch(query, /per_page=10(?:&|$)/);
  }
});

test('check-in and checkout pages collapse to one stay, keeping the copy that has revenue', () => {
  const dates: HospitableMoneyStay = {
    id: 'stay-1',
    house: 'river',
    checkIn: '2026-08-01',
    checkOut: '2026-08-05',
    status: 'accepted',
    grossCents: null,
    guestTotalCents: null,
    platformId: 'ABC',
  };
  const [kept] = dedupeHospitableStays([dates, { ...dates, grossCents: 200000 }]);
  assert.equal(kept?.grossCents, 200000);
  assert.equal(dedupeHospitableStays([dates, dates]).length, 1);
});

test('Ranch and River take the fee then 50/50, and Lindon keeps the full amount', () => {
  const stays: HospitableMoneyStay[] = [
    { id: 'r', house: 'ranch', checkIn: '2026-12-02', checkOut: '2026-12-05', status: 'accepted', grossCents: 100_000, guestTotalCents: null, platformId: null },
    { id: 'v', house: 'river', checkIn: '2026-12-10', checkOut: '2026-12-14', status: 'accepted', grossCents: 200_000, guestTotalCents: null, platformId: null },
    { id: 'l', house: 'lindon', checkIn: '2026-12-12', checkOut: '2026-12-14', status: 'accepted', grossCents: 50_000, guestTotalCents: null, platformId: null },
    { id: 'old', house: 'river', checkIn: '2026-11-01', checkOut: '2026-11-03', status: 'accepted', grossCents: 9_999, guestTotalCents: null, platformId: null },
    { id: 'cx', house: 'river', checkIn: '2026-12-20', checkOut: '2026-12-22', status: 'cancelled', grossCents: 80_000, guestTotalCents: null, platformId: null },
  ];
  const month = ownerRentMonth(stays, '2026-12');
  const ranch = month.houses.find((house) => house.house === 'ranch');
  const river = month.houses.find((house) => house.house === 'river');
  const lindon = month.houses.find((house) => house.house === 'lindon');
  assert.equal(ranch?.grossCents, 100_000);
  assert.equal(ranch?.feeCents, 20_000);
  assert.equal(ranch?.toddCents, 40_000);
  assert.equal(ranch?.brandonCents, 60_000);
  assert.equal(river?.grossCents, 200_000);
  assert.equal(river?.feeCents, 40_000);
  assert.equal(river?.toddCents, 80_000);
  assert.equal(lindon?.feeCents, 0);
  assert.equal(lindon?.toddCents, 0);
  assert.equal(lindon?.brandonCents, 50_000);
  assert.equal(month.grossCents, 350_000);
  assert.equal(formatHostCents(350_000), '$3,500.00');

  const partner = ownerRentMonth(stays, '2026-12', true);
  assert.equal(partner.houses.some((house) => house.house === 'lindon'), false);
  assert.equal(partner.grossCents, 300_000);
});

test('camelCase reservation fields still carry the house and the host revenue', () => {
  const stay = parseHospitableReservation(
    {
      id: 'stay-camel',
      platformId: 'HMCAMEL',
      checkIn: '2026-12-02T16:00:00-07:00',
      checkOut: '2026-12-06T11:00:00-07:00',
      reservationStatus: { current: { category: 'accepted' } },
      propertyId: 'river-uuid',
      financials: { host: { revenue: { amount: '88000' } }, guest: { totalPrice: { amount: 100000 } } },
    },
    (uuid) => (uuid === 'river-uuid' ? 'river' : null),
  );
  assert.equal(stay?.house, 'river');
  assert.equal(stay?.checkIn, '2026-12-02');
  assert.equal(stay?.grossCents, 88000);
  assert.equal(stay?.platformId, 'HMCAMEL');
});

test('a zero payout booking uses host revenue, and a verified payout still wins', () => {
  assert.equal(recognizedHostRentDollars({ payout: 0, hospitableHostRevenueCents: 124000 }), 1240);
  assert.equal(recognizedHostRentDollars({ payout: 900, hospitableHostRevenueCents: 124000 }), 900);
  assert.equal(recognizedHostRentDollars({ payout: 0, channelPayout: { amountCents: 0 }, hospitableHostRevenueCents: 124000 }), 0);
  assert.equal(recognizedHostRentDollars({ payout: 0 }), 0);
});
