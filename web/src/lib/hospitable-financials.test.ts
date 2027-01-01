import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HOSPITABLE_MONEY_FIELD,
  HOSPITABLE_MONEY_INCLUDE,
  dedupeHospitableStays,
  formatHostCents,
  hospitableMoneySearch,
  hospitableYearWindows,
  HOUSE_MONTHLY_MORTGAGE_CENTS,
  ownerRentHouseDetail,
  ownerRentMonth,
  RIVER_MORTGAGE_START_MONTH,
  parseHospitableReservation,
  recognizedHostRentDollars,
  RIVER_MONTHLY_HARD_COST_CENTS,
  type HospitableMoneyStay,
} from './hospitable-financials.ts';
import { LINDON_MORTGAGE, RANCH_MORTGAGE, RIVER_MORTGAGE } from './api.ts';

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

test('the fee comes off first, then mortgage, utilities, and maintenance', () => {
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
  assert.equal(ranch?.mortgageCents, HOUSE_MONTHLY_MORTGAGE_CENTS.ranch);
  assert.equal(ranch?.utilitiesCents, 0);
  assert.equal(ranch?.maintenanceCents, 0);
  assert.equal(ranch?.hardCostCents, HOUSE_MONTHLY_MORTGAGE_CENTS.ranch);
  assert.equal(ranch?.netCents, 100_000 - 20_000 - HOUSE_MONTHLY_MORTGAGE_CENTS.ranch);
  assert.equal(ranch?.toddCents, Math.trunc((100_000 - 20_000 - HOUSE_MONTHLY_MORTGAGE_CENTS.ranch) / 2));
  assert.equal(ranch?.brandonCents, 20_000 + ((ranch?.netCents ?? 0) - (ranch?.toddCents ?? 0)));
  assert.equal(river?.grossCents, 200_000);
  assert.equal(river?.feeCents, 40_000);
  assert.equal(river?.mortgageCents, HOUSE_MONTHLY_MORTGAGE_CENTS.river);
  assert.equal(river?.utilitiesCents, RIVER_MONTHLY_HARD_COST_CENTS - HOUSE_MONTHLY_MORTGAGE_CENTS.river);
  assert.equal(river?.maintenanceCents, 0);
  assert.equal(river?.hardCostCents, RIVER_MONTHLY_HARD_COST_CENTS);
  assert.equal(river?.netCents, 200_000 - 40_000 - RIVER_MONTHLY_HARD_COST_CENTS);
  assert.equal(river?.toddCents, Math.trunc((200_000 - 40_000 - RIVER_MONTHLY_HARD_COST_CENTS) / 2));
  assert.equal(lindon?.feeCents, 0);
  assert.equal(lindon?.mortgageCents, HOUSE_MONTHLY_MORTGAGE_CENTS.lindon);
  assert.equal(lindon?.toddCents, 0);
  assert.equal(lindon?.netCents, 50_000 - HOUSE_MONTHLY_MORTGAGE_CENTS.lindon);
  assert.equal(lindon?.brandonCents, lindon?.netCents);
  assert.equal(month.grossCents, 350_000);
  assert.equal(formatHostCents(350_000), '$3,500.00');

  const partner = ownerRentMonth(stays, '2026-12', true);
  assert.equal(partner.houses.some((house) => house.house === 'lindon'), false);
  assert.equal(partner.grossCents, 300_000);

  const empty = ownerRentMonth([], '2026-08');
  const quiet = empty.houses.find((house) => house.house === 'river');
  const riverUtilities = RIVER_MONTHLY_HARD_COST_CENTS - HOUSE_MONTHLY_MORTGAGE_CENTS.river;
  assert.equal(quiet?.grossCents, 0);
  assert.equal(quiet?.feeCents, 0);
  assert.equal(quiet?.mortgageCents, 0);
  assert.equal(quiet?.hardCostCents, riverUtilities);
  assert.equal(quiet?.netCents, -riverUtilities);
  assert.match(empty.label, /Mortgage, utilities, and maintenance come off after that fee/);
  assert.match(empty.label, /River House \$8,786\.12/);
  assert.match(empty.label, /Internet \$65\.00/);
  assert.match(empty.label, /Rocky Mountain Power \$300\.00/);
  assert.match(empty.label, /Maintenance is the amount stored/);
  assert.equal(empty.houses.find((house) => house.house === 'ranch')?.netCents, -HOUSE_MONTHLY_MORTGAGE_CENTS.ranch);
  assert.equal(empty.houses.find((house) => house.house === 'lindon')?.netCents, -HOUSE_MONTHLY_MORTGAGE_CENTS.lindon);

  const year = ownerRentMonth([], '2026');
  const riverYear = year.houses.find((house) => house.house === 'river');
  assert.equal(RIVER_MORTGAGE_START_MONTH, '2026-12');
  assert.equal(riverYear?.mortgageCents, HOUSE_MONTHLY_MORTGAGE_CENTS.river);
  assert.equal(riverYear?.utilitiesCents, riverUtilities * 12);
  assert.equal(riverYear?.hardCostCents, HOUSE_MONTHLY_MORTGAGE_CENTS.river + riverUtilities * 12);
  assert.equal(year.houses.find((house) => house.house === 'ranch')?.mortgageCents, HOUSE_MONTHLY_MORTGAGE_CENTS.ranch * 12);

  const november = ownerRentMonth([], '2026-11').houses.find((house) => house.house === 'river');
  assert.equal(november?.mortgageCents, 0);
  assert.equal(november?.utilitiesCents, riverUtilities);
  const nextYear = ownerRentMonth([], '2027').houses.find((house) => house.house === 'river');
  assert.equal(nextYear?.mortgageCents, HOUSE_MONTHLY_MORTGAGE_CENTS.river * 12);
});

test('standing mortgages match the house records', () => {
  const cents = (amount: number) => Math.round((amount + Number.EPSILON) * 100);
  assert.equal(HOUSE_MONTHLY_MORTGAGE_CENTS.ranch, cents(RANCH_MORTGAGE));
  assert.equal(HOUSE_MONTHLY_MORTGAGE_CENTS.lindon, cents(LINDON_MORTGAGE));
  assert.equal(HOUSE_MONTHLY_MORTGAGE_CENTS.river, cents(RIVER_MORTGAGE));
});

test('stored utilities and maintenance come off after the fee, and a mortgage bill is not added twice', () => {
  const stays: HospitableMoneyStay[] = [
    { id: 'r', house: 'ranch', checkIn: '2026-12-02', checkOut: '2026-12-05', status: 'accepted', grossCents: 100_000, guestTotalCents: null, platformId: null },
    { id: 'v', house: 'river', checkIn: '2026-12-10', checkOut: '2026-12-14', status: 'accepted', grossCents: 200_000, guestTotalCents: null, platformId: null },
  ];
  const month = ownerRentMonth(stays, '2026-12', false, [
    { propertyId: 'ranch', month: '2026-12', category: 'Utilities', amount: 40 },
    { propertyId: 'ranch', month: '2026-12', category: 'Maintenance', amount: 25 },
    { propertyId: 'ranch', month: '2026-12', category: 'Mortgage', amount: 3133.36 },
    { propertyId: 'river', month: '2026-12', category: 'Internet', amount: 70 },
    { propertyId: 'river', month: '2026-12', category: 'Plumbing repair', amount: 12.5 },
    { propertyId: 'river', month: '2026-11', category: 'Maintenance', amount: 80 },
  ]);
  const ranch = month.houses.find((house) => house.house === 'ranch');
  const river = month.houses.find((house) => house.house === 'river');
  assert.equal(ranch?.mortgageCents, HOUSE_MONTHLY_MORTGAGE_CENTS.ranch);
  assert.equal(ranch?.utilitiesCents, 4_000);
  assert.equal(ranch?.maintenanceCents, 2_500);
  assert.equal(
    ranch?.netCents,
    100_000 - 20_000 - HOUSE_MONTHLY_MORTGAGE_CENTS.ranch - 4_000 - 2_500,
  );
  assert.equal(river?.utilitiesCents, 7_000 + 30_000);
  assert.equal(river?.maintenanceCents, 1_250);
  assert.equal(river?.mortgageCents, HOUSE_MONTHLY_MORTGAGE_CENTS.river);
  assert.equal(
    river?.netCents,
    200_000 - 40_000 - HOUSE_MONTHLY_MORTGAGE_CENTS.river - (7_000 + 30_000) - 1_250,
  );

  const covered = ownerRentMonth(
    [{ id: 'v2', house: 'river', checkIn: '2026-04-01', checkOut: '2026-04-03', status: 'accepted', grossCents: 10_000, guestTotalCents: null, platformId: null }],
    '2026-04',
    false,
    [{ propertyId: 'river', month: '2026-04', category: 'Utilities', amount: 100 }],
  );
  assert.equal(covered.houses.find((house) => house.house === 'river')?.utilitiesCents, 10_000);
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
  assert.equal(recognizedHostRentDollars({ payout: 0, expectedPayout: 4858.41 }), 4858.41);
});

test('a reservation payload keeps the guest name and the cleaning fee when Hospitable sent them', () => {
  const stay = parseHospitableReservation(
    {
      ...FINANCIALS,
      guest: { first_name: 'Melanie', last_name: 'Jackson' },
      financials: {
        ...FINANCIALS.financials,
        host: { ...FINANCIALS.financials.host, cleaning_fee: { amount: 35000 } },
      },
    },
    () => 'lindon' as const,
  );
  assert.equal(stay?.guestName, 'Melanie Jackson');
  assert.equal(stay?.cleaningCents, 35000);
  assert.equal(stay?.grossCents, 124000);
  const bare = parseHospitableReservation(FINANCIALS, () => 'lindon' as const);
  assert.equal(bare?.guestName, null);
  assert.equal(bare?.cleaningCents, null);
});

test('a house detail lists each stay and keeps the month gross, with missing deductions at zero', () => {
  const stays: HospitableMoneyStay[] = [
    { id: 'a', house: 'river', checkIn: '2026-12-01', checkOut: '2026-12-02', status: 'accepted', grossCents: 10_000, guestTotalCents: null, platformId: null },
    { id: 'b', house: 'river', checkIn: '2026-12-10', checkOut: '2026-12-12', status: 'accepted', grossCents: 20_000, guestTotalCents: null, platformId: 'HMB9PP5E8F' },
    { id: 'bare', house: 'river', checkIn: '2026-12-20', checkOut: '2026-12-22', status: 'accepted', grossCents: null, guestTotalCents: null, platformId: null },
    { id: 'cx', house: 'river', checkIn: '2026-12-18', checkOut: '2026-12-19', status: 'cancelled', grossCents: 80_000, guestTotalCents: null, platformId: null },
    { id: 'ranch', house: 'ranch', checkIn: '2026-12-02', checkOut: '2026-12-05', status: 'accepted', grossCents: 100_000, guestTotalCents: null, platformId: null },
  ];
  const before = ownerRentMonth(stays, '2026-12');
  const detail = ownerRentHouseDetail(
    stays,
    'river',
    '2026-12',
    [
      { propertyId: 'river', month: '2026-12', category: 'Mortgage', amount: 10 },
      { propertyId: 'river', month: '2026-12', category: 'Maintenance', amount: 1 },
      { propertyId: 'river', month: '2026-11', category: 'Utilities', amount: 50 },
      { propertyId: 'ranch', month: '2026-12', category: 'Mortgage', amount: 99 },
    ],
    [{ propertyId: 'river', checkIn: '2026-12-10', checkOut: '2026-12-12', guestName: 'Trisha Jones', confirmationCode: 'HMB9PP5E8F' }],
  );
  const after = ownerRentMonth(stays, '2026-12');
  assert.deepEqual(after, before);
  assert.equal(detail.grossCents, before.houses.find((house) => house.house === 'river')?.grossCents);
  assert.equal(detail.feeCents, 6_000);
  assert.equal(detail.mortgageCents, 1_000);
  assert.equal(detail.utilitiesCents, RIVER_MONTHLY_HARD_COST_CENTS - HOUSE_MONTHLY_MORTGAGE_CENTS.river);
  assert.equal(detail.maintenanceCents, 100);
  assert.equal(detail.netCents, detail.grossCents - detail.feeCents - detail.mortgageCents - detail.utilitiesCents - detail.maintenanceCents);
  assert.deepEqual(detail.stays.map((stay) => stay.id), ['a', 'b', 'bare']);
  assert.equal(detail.stays[0]?.mortgageCents, 333);
  assert.equal(detail.stays[1]?.mortgageCents, 667);
  assert.equal(detail.stays[0]?.maintenanceCents, 33);
  assert.equal(detail.stays[1]?.maintenanceCents, 67);
  assert.equal(detail.stays[1]?.guestName, 'Trisha Jones');
  assert.equal(detail.stays[0]?.guestName, null);
  assert.equal(detail.stays[2]?.grossCents, null);
  assert.equal(detail.stays[2]?.netCents, null);
  assert.equal(detail.stays[2]?.mortgageCents, 0);
  const utilities = detail.categories.find((category) => category.category === 'utilities');
  const cleaning = detail.categories.find((category) => category.category === 'cleaning');
  const other = detail.categories.find((category) => category.category === 'other');
  assert.equal(utilities?.cents, 0);
  assert.equal(utilities?.missing, true);
  assert.equal(cleaning?.cents, 0);
  assert.equal(cleaning?.missing, true);
  assert.equal(other?.missing, true);
  const deducted = detail.categories.reduce((sum, category) => sum + category.cents, 0);
  const nets = detail.stays.reduce((sum, stay) => sum + (stay.netCents ?? 0), 0);
  assert.equal(nets, detail.grossCents - deducted);
});

test('a Hospitable cleaning fee is not added on top of a stored cleaning bill', () => {
  const stays: HospitableMoneyStay[] = [
    { id: 'paid', house: 'lindon', checkIn: '2026-05-01', checkOut: '2026-05-03', status: 'accepted', grossCents: 40_000, guestTotalCents: null, platformId: null, cleaningCents: 15_000, guestName: 'Ada' },
    { id: 'open', house: 'lindon', checkIn: '2026-05-10', checkOut: '2026-05-12', status: 'accepted', grossCents: 20_000, guestTotalCents: null, platformId: null, cleaningCents: null },
  ];
  const detail = ownerRentHouseDetail(stays, 'lindon', '2026-05', [
    { propertyId: 'lindon', month: '2026-05', category: 'Cleaning', amount: 50 },
    { propertyId: 'lindon', month: '2026-05', category: 'Maintenance', amount: 1.29 },
    { propertyId: 'lindon', month: '2026-05', category: 'Utilities', amount: 0 },
  ]);
  const cleaning = detail.categories.find((category) => category.category === 'cleaning');
  assert.equal(cleaning?.cents, 15_000);
  assert.equal(cleaning?.missing, false);
  assert.match(cleaning?.note ?? '', /not added again/);
  assert.equal(detail.stays[1]?.cleaningCents, 0);
  assert.match(cleaning?.note ?? '', /\$0\.00/);
  const utilities = detail.categories.find((category) => category.category === 'utilities');
  assert.equal(utilities?.cents, 0);
  assert.equal(utilities?.missing, false);
  assert.equal(detail.stays.reduce((sum, stay) => sum + stay.maintenanceCents, 0), 129);
});
