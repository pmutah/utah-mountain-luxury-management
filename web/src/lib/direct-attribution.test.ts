import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Reservation } from './api.ts';
import { AIRBNB_KEEP, VRBO_KEEP } from './revenue-goals.ts';
import {
  AIRBNB_FEE_BPS,
  AIRBNB_KEEP_BPS,
  DIRECT_CONVERSION_SHARE,
  VRBO_FEE_BPS,
  VRBO_KEEP_BPS,
  attributeChannels,
  classifyStayChannel,
  isConfirmedStay,
  isShoulderNight,
  type AttributionChannel,
  type DirectAttribution,
} from './direct-attribution.ts';

function cents(dollars: number): number {
  return Math.round(dollars * 100);
}

function stay(overrides: Partial<Reservation> & { id: string }): Reservation {
  return {
    guestName: 'Guest',
    propertyId: 'ranch',
    checkIn: '2026-11-02',
    checkOut: '2026-11-04',
    payout: 0,
    source: 'Direct',
    status: 'confirmed',
    ...overrides,
  };
}

function channel(view: DirectAttribution, name: AttributionChannel) {
  const row = view.channels.find((item) => item.channel === name);
  assert.ok(row, name);
  return row;
}

function waterfall(view: DirectAttribution, id: string) {
  const bar = view.waterfall.find((item) => item.id === id);
  assert.ok(bar, id);
  return bar;
}

test('channel names follow the source, with Airbnb ahead of a Hospitable wrapper', () => {
  assert.equal(classifyStayChannel('Airbnb'), 'airbnb');
  assert.equal(classifyStayChannel('airbnb-paid'), 'airbnb');
  assert.equal(classifyStayChannel('Airbnb via Hospitable'), 'airbnb');
  assert.equal(classifyStayChannel('VRBO'), 'vrbo');
  assert.equal(classifyStayChannel('HomeAway'), 'vrbo');
  assert.equal(classifyStayChannel('home-away'), 'vrbo');
  assert.equal(classifyStayChannel('Hospitable'), 'hospitable_other');
  assert.equal(classifyStayChannel('calendar'), 'hospitable_other');
  assert.equal(classifyStayChannel('Booking.com'), 'hospitable_other');
  assert.equal(classifyStayChannel('Direct'), 'direct');
  assert.equal(classifyStayChannel('entered'), 'direct');
  assert.equal(classifyStayChannel(''), 'direct');
  assert.equal(classifyStayChannel(undefined), 'direct');
});

test('a blank status is confirmed, and cancelled, blocked, and declined stays are not', () => {
  assert.equal(isConfirmedStay(undefined), true);
  assert.equal(isConfirmedStay(''), true);
  assert.equal(isConfirmedStay('accepted'), true);
  assert.equal(isConfirmedStay('Cancelled'), false);
  assert.equal(isConfirmedStay('blocked'), false);
  assert.equal(isConfirmedStay('declined'), false);

  const view = attributeChannels(
    [
      stay({ id: 'open', status: undefined, payout: 40 }),
      stay({ id: 'cancelled', status: 'cancelled', payout: 8000, cancellationIncome: 125, checkIn: '2026-11-05', checkOut: '2026-11-08' }),
      stay({ id: 'blocked', status: 'blocked', payout: 7000, checkIn: '2026-11-08', checkOut: '2026-11-10' }),
      stay({ id: 'declined', status: 'declined', payout: 6000, checkIn: '2026-11-12', checkOut: '2026-11-14' }),
    ],
    { hideLindon: true, asOf: '2026-11-01' },
  );
  assert.equal(view.stays, 1);
  assert.equal(view.receivedRevenue, 40);
  assert.equal(JSON.stringify(view).includes('8000'), false);
  assert.equal(JSON.stringify(view).includes('125'), false);
});

test('shoulder nights follow the River rate card, including holidays', () => {
  assert.equal(isShoulderNight('2027-04-05'), true);
  assert.equal(isShoulderNight('2026-10-15'), true);
  assert.equal(isShoulderNight('2026-08-17'), true);
  assert.equal(isShoulderNight('2026-11-30'), true);
  assert.equal(isShoulderNight('2027-06-15'), false);
  assert.equal(isShoulderNight('2026-08-16'), false);
  assert.equal(isShoulderNight('2026-11-24'), false);
  assert.equal(isShoulderNight('2027-01-15'), false);
  assert.equal(isShoulderNight('not-a-day'), false);
});

test('fee basis points stay locked to the published keep rates', () => {
  assert.equal(DIRECT_CONVERSION_SHARE, 0.2);
  assert.equal(AIRBNB_KEEP_BPS, 8450);
  assert.equal(AIRBNB_FEE_BPS, 1550);
  assert.equal(VRBO_KEEP_BPS, 9200);
  assert.equal(VRBO_FEE_BPS, 800);
  assert.equal(AIRBNB_KEEP_BPS / 10000, AIRBNB_KEEP);
  assert.equal(VRBO_KEEP_BPS / 10000, VRBO_KEEP);
});

test('ledger math keeps recorded fees, estimated fees, and pending payouts apart', () => {
  const view = attributeChannels(
    [
      stay({
        id: 'airbnb',
        source: 'Airbnb',
        checkIn: '2026-11-02',
        checkOut: '2026-11-04',
        payout: 845,
        guestTotal: 1000,
        guestName: 'Ann',
      }),
      stay({
        id: 'vrbo',
        propertyId: 'river',
        source: 'VRBO',
        checkIn: '2026-11-06',
        checkOut: '2026-11-10',
        payout: 920,
        guestName: 'Bea',
      }),
      stay({
        id: 'direct',
        source: 'Direct',
        checkIn: '2026-11-12',
        checkOut: '2026-11-14',
        payout: 845,
        guestName: 'Cam',
      }),
      stay({
        id: 'other',
        source: 'Hospitable',
        checkIn: '2026-11-16',
        checkOut: '2026-11-18',
        payout: 400,
        guestName: 'Dee',
      }),
      stay({
        id: 'pending',
        source: 'Airbnb',
        checkIn: '2026-11-20',
        checkOut: '2026-11-23',
        payout: 5000,
        guestTotal: 6000,
        channelPayoutPending: true,
        guestName: 'Eve',
      }),
    ],
    { start: '2026-11-01', end: '2026-12-01', asOf: '2026-11-01', hideLindon: false },
  );

  assert.equal(cents(view.receivedRevenue), 301000);
  assert.equal(view.stays, 5);
  assert.equal(view.bookedNights, 13);
  assert.equal(view.averageLos, 2.6);
  assert.equal(cents(view.adr!), 30100);
  assert.equal(view.availableNights, 90);
  assert.equal(cents(view.revpar!), 3344);
  assert.equal(view.pendingStays, 1);
  assert.equal(view.pendingNights, 3);
  assert.equal(view.pendingQuotedExcluded, 5000);
  assert.equal(view.shift20.annualizedBecause, 'not-a-year');
  assert.equal(cents(view.shift20.windowRecoveryAtGuestPrice), 4700);
  assert.equal(view.shift20.windowGuestSavingsAtHostNet, view.shift20.windowRecoveryAtGuestPrice);
  assert.equal(view.shift20.annualizedRecoveryAtGuestPrice, null);
  assert.match(view.shift20.note, /shorter than 365 days/);
  assert.match(view.shift20.note, /host-net/);
  assert.match(view.shift20.note, /guest keeps it/);

  const airbnb = channel(view, 'airbnb');
  assert.equal(airbnb.receivedRevenue, 845);
  assert.equal(airbnb.pendingStays, 1);
  assert.equal(airbnb.pendingQuotedExcluded, 5000);
  assert.equal(airbnb.bookedNights, 5);
  assert.equal(airbnb.averageLos, 2.5);
  assert.equal(cents(airbnb.adr!), 42250);
  assert.equal(airbnb.commissionPaid.basis, 'recorded');
  assert.equal(airbnb.commissionPaid.amount, 155);
  assert.equal(airbnb.commissionPaid.estimated, 0);
  assert.equal(airbnb.revenueShare, 0.2807);

  const vrbo = channel(view, 'vrbo');
  assert.equal(vrbo.receivedRevenue, 920);
  assert.equal(vrbo.commissionPaid.basis, 'estimated');
  assert.equal(vrbo.commissionPaid.amount, 80);
  assert.equal(vrbo.commissionPaid.recorded, 0);
  assert.equal(vrbo.adr, 230);

  const direct = channel(view, 'direct');
  assert.equal(direct.receivedRevenue, 845);
  assert.equal(direct.commissionPaid.amount, 0);
  assert.equal(direct.commissionPaid.basis, 'none');
  assert.equal(direct.estimatedCommissionSaved, 155);

  const other = channel(view, 'hospitable_other');
  assert.equal(other.receivedRevenue, 400);
  assert.equal(other.commissionPaid.amount, null);
  assert.equal(other.commissionPaid.basis, 'withheld');
  assert.equal(other.adr, 200);

  const receivedSum = view.channels.reduce((sum, row) => sum + cents(row.receivedRevenue), 0);
  assert.equal(receivedSum, 301000);

  assert.equal(cents(waterfall(view, 'ota-guest-equivalent').amount), 240000);
  assert.equal(cents(waterfall(view, 'ota-guest-equivalent').span), 240000);
  assert.equal(cents(waterfall(view, 'airbnb-host-fee').amount), -15500);
  assert.equal(cents(waterfall(view, 'airbnb-host-fee').floating), 224500);
  assert.equal(cents(waterfall(view, 'airbnb-host-fee').span), 15500);
  assert.equal(cents(waterfall(view, 'vrbo-fee').amount), -8000);
  assert.equal(cents(waterfall(view, 'vrbo-fee').floating), 216500);
  assert.equal(cents(waterfall(view, 'ota-payout-received').amount), 216500);
  assert.equal(cents(waterfall(view, 'direct-received').amount), 84500);
  assert.equal(cents(waterfall(view, 'direct-fee-avoided').amount), 15500);
  assert.equal(cents(waterfall(view, 'direct-fee-avoided').floating), 84500);
  assert.equal(view.waterfall.some((bar) => bar.id === 'other-channel-fee'), false);

  const verify = view.recommendations.find((note) => note.id === 'verify-payouts');
  assert.ok(verify);
  assert.equal(verify.dollars, null);
  assert.match(verify.detail, /Verified payouts are the only dollars/);
  const shift = view.recommendations.find((note) => note.id === 'shift-20-ota-to-direct');
  assert.equal(shift?.dollars, 47);
});

test('a guest total that matches the payout is a zero recorded fee', () => {
  const view = attributeChannels(
    [stay({ id: 'matched', source: 'Airbnb', payout: 845, guestTotal: 845 })],
    { hideLindon: true, asOf: '2026-11-01' },
  );
  const airbnb = channel(view, 'airbnb');
  assert.equal(airbnb.commissionPaid.basis, 'recorded');
  assert.equal(airbnb.commissionPaid.amount, 0);
  assert.equal(airbnb.commissionPaid.estimated, 0);
  assert.equal(view.shift20.windowRecoveryAtGuestPrice, 0);
});

test('a Hospitable guest total records the fee and does not invent a platform rate', () => {
  const recorded = attributeChannels(
    [stay({ id: 'known', source: 'Hospitable', payout: 400, guestTotal: 500 })],
    { hideLindon: true, asOf: '2026-11-01' },
  );
  const row = channel(recorded, 'hospitable_other');
  assert.equal(row.commissionPaid.basis, 'recorded');
  assert.equal(row.commissionPaid.amount, 100);

  const blank = attributeChannels(
    [stay({ id: 'blank', source: 'calendar', payout: 0, channelPayoutPending: true, guestTotal: 4000 })],
    { hideLindon: true, asOf: '2026-11-01' },
  );
  assert.equal(blank.receivedRevenue, 0);
  assert.equal(blank.pendingQuotedExcluded, 0);
  assert.equal(blank.pendingUnpricedStays, 1);
  assert.equal(channel(blank, 'hospitable_other').commissionPaid.amount, null);
  assert.equal(JSON.stringify(blank).includes('4000'), false);
});

test('an unreadable payout does not become zero revenue or a fee', () => {
  const view = attributeChannels(
    [stay({ id: 'bad', source: 'Airbnb', payout: Number.NaN, guestTotal: Number.POSITIVE_INFINITY })],
    { hideLindon: true, asOf: '2026-11-01' },
  );
  assert.equal(view.stays, 1);
  assert.equal(view.receivedRevenue, 0);
  assert.equal(view.unreadablePayoutStays, 1);
  assert.equal(view.adr, null);
  assert.equal(view.revpar, 0);
  assert.equal(channel(view, 'airbnb').commissionPaid.amount, null);
  assert.equal(channel(view, 'airbnb').commissionPaid.basis, 'withheld');
  assert.equal(JSON.stringify(view).includes('NaN'), false);
});

test('River wing revenue splits to the cent, with the extra cent on the first wing', () => {
  const view = attributeChannels(
    [
      stay({
        id: 'parts',
        propertyId: 'river',
        source: 'Direct',
        checkIn: '2026-11-02',
        checkOut: '2026-11-04',
        payout: 100.01,
        units: ['recreation-wing', 'garage-suite'],
      }),
    ],
    { hideLindon: true, asOf: '2026-11-01' },
  );
  const garage = view.riverWings.wings.find((wing) => wing.product === 'garage-suite');
  const recreation = view.riverWings.wings.find((wing) => wing.product === 'recreation-wing');
  const lodge = view.riverWings.wings.find((wing) => wing.product === 'main-lodge');
  assert.equal(cents(garage?.receivedRevenue ?? 0), 5001);
  assert.equal(cents(recreation?.receivedRevenue ?? 0), 5000);
  assert.equal(lodge?.receivedRevenue, 0);
  assert.equal(cents(view.riverWings.modular.receivedRevenue), 10001);
  assert.equal(view.riverWings.whole.receivedRevenue, 0);
  const wingCents = view.riverWings.wings.reduce((sum, wing) => sum + cents(wing.receivedRevenue), 0);
  assert.equal(wingCents, cents(view.riverWings.modular.receivedRevenue));
  assert.equal(cents(view.receivedRevenue), 10001);
});

test('modular unit-night yield is scored against the whole house', () => {
  const view = attributeChannels(
    [
      stay({
        id: 'whole',
        propertyId: 'river',
        source: 'Direct',
        checkIn: '2026-11-02',
        checkOut: '2026-11-05',
        payout: 300,
      }),
      stay({
        id: 'lodge',
        propertyId: 'river',
        source: 'Direct',
        checkIn: '2026-11-10',
        checkOut: '2026-11-12',
        payout: 100.01,
        units: ['main-lodge'],
      }),
    ],
    { hideLindon: true, asOf: '2026-11-01' },
  );
  assert.equal(cents(view.riverWings.whole.yieldPerUnitNight!), 3333);
  assert.equal(cents(view.riverWings.whole.adr!), 10000);
  assert.equal(view.riverWings.whole.unitNights, 9);
  const lodge = view.riverWings.wings.find((wing) => wing.product === 'main-lodge');
  assert.equal(cents(lodge?.receivedRevenue ?? 0), 10001);
  assert.equal(cents(lodge?.yieldPerUnitNight ?? 0), 5001);
  assert.equal(cents(view.riverWings.modular.yieldPerUnitNight!), 5001);
  const note = view.recommendations.find((item) => item.id === 'wing-yield');
  assert.ok(note);
  assert.equal(cents(note.dollars!), 1668);
  assert.equal(cents(view.riverWings.whole.receivedRevenue + view.riverWings.modular.receivedRevenue), cents(view.receivedRevenue));
});

test('a booked River wing leaves the open wings as shoulder gaps', () => {
  const view = attributeChannels(
    [
      stay({
        id: 'lodge',
        propertyId: 'river',
        source: 'Direct',
        checkIn: '2027-04-01',
        checkOut: '2027-04-04',
        payout: 300,
        units: ['main-lodge'],
      }),
    ],
    { asOf: '2027-04-01', horizonDays: 4, allowedHouses: ['river'], start: '2027-04-01', end: '2027-04-30' },
  );
  const products = view.shoulderGaps.map((gap) => gap.product);
  assert.equal(products.includes('whole-house'), false);
  assert.equal(products.includes('main-lodge'), false);
  assert.ok(products.includes('garage-suite'));
  assert.ok(products.includes('recreation-wing'));
  const garage = view.shoulderGaps.find((gap) => gap.product === 'garage-suite');
  assert.equal(garage?.nights, 3);
  assert.equal(garage?.checkIn, '2027-04-01');
  assert.equal(garage?.checkOut, '2027-04-04');
  assert.equal(garage?.paybackBasis, 'received-adr');
  assert.equal(cents(garage?.adrUsed ?? 0), 10000);
  assert.equal(cents(garage?.payback ?? 0), 30000);
  assert.equal(garage?.rateSource, 'River wing direct stays');
});

test('shoulder gaps rank by direct payback, and a partner view drops Lindon', () => {
  const view = attributeChannels(
    [
      stay({ id: 'ranch-a', source: 'Direct', checkIn: '2027-04-01', checkOut: '2027-04-03', payout: 500 }),
      stay({ id: 'ranch-b', source: 'Direct', checkIn: '2027-04-08', checkOut: '2027-04-10', payout: 500 }),
      stay({ id: 'river-a', propertyId: 'river', source: 'Direct', checkIn: '2027-04-01', checkOut: '2027-04-03', payout: 600 }),
      stay({ id: 'river-b', propertyId: 'river', source: 'Direct', checkIn: '2027-04-06', checkOut: '2027-04-08', payout: 600 }),
      stay({
        id: 'lindon-a',
        propertyId: 'lindon',
        source: 'Direct',
        guestName: 'Lindon Secret',
        checkIn: '2027-04-01',
        checkOut: '2027-04-03',
        payout: 5000,
      }),
      stay({
        id: 'lindon-b',
        propertyId: 'lindon',
        source: 'Direct',
        guestName: 'Lindon Secret',
        checkIn: '2027-04-08',
        checkOut: '2027-04-10',
        payout: 5000,
      }),
    ],
    { asOf: '2027-04-01', horizonDays: 9, start: '2027-04-01', end: '2027-04-30', hideLindon: true },
  );
  assert.deepEqual(view.houses, ['ranch', 'river']);
  assert.equal(view.shoulderGaps[0]?.house, 'ranch');
  assert.equal(view.shoulderGaps[0]?.checkIn, '2027-04-03');
  assert.equal(view.shoulderGaps[0]?.checkOut, '2027-04-08');
  assert.equal(view.shoulderGaps[0]?.nights, 5);
  assert.equal(cents(view.shoulderGaps[0]?.payback ?? 0), 125000);
  assert.equal(cents(view.shoulderGaps[0]?.adrUsed ?? 0), 25000);
  assert.equal(view.shoulderGaps[1]?.house, 'river');
  assert.equal(view.shoulderGaps[1]?.nights, 3);
  assert.equal(cents(view.shoulderGaps[1]?.payback ?? 0), 90000);
  assert.equal(view.shoulderGaps[2]?.house, 'river');
  assert.equal(view.shoulderGaps[2]?.nights, 2);
  assert.equal(cents(view.shoulderGaps[2]?.payback ?? 0), 60000);
  assert.equal(view.shoulderGaps.some((gap) => gap.product !== 'whole-house'), false);
  const text = JSON.stringify(view);
  assert.equal(text.includes('"lindon"'), false);
  assert.equal(text.includes('Lindon Secret'), false);
  assert.equal(text.includes('5000'), false);
  const fill = view.recommendations.find((note) => note.id === 'shoulder-ranch-whole-house-2027-04-03');
  assert.equal(cents(fill?.dollars ?? 0), 125000);
  assert.match(fill?.detail ?? '', /\$1,250\.00/);
  assert.match(fill?.detail ?? '', /\$250\.00/);
});

test('a one-night hole is left off the shoulder list', () => {
  const view = attributeChannels(
    [
      stay({ id: 'left', checkIn: '2027-04-01', checkOut: '2027-04-03', payout: 200 }),
      stay({ id: 'right', checkIn: '2027-04-04', checkOut: '2027-04-06', payout: 200 }),
    ],
    { asOf: '2027-04-01', horizonDays: 5, allowedHouses: ['ranch'] },
  );
  assert.deepEqual(view.shoulderGaps, []);
});

test('hideLindon beats an allow list, and River inventory starts on November 1', () => {
  const input = [
    stay({ id: 'ranch', checkIn: '2026-10-02', checkOut: '2026-10-04', payout: 100, source: 'Direct' }),
    stay({
      id: 'poison',
      propertyId: 'lindon',
      guestName: 'Lindon Secret',
      checkIn: '2026-10-02',
      checkOut: '2026-10-05',
      payout: 9999.99,
      source: 'Airbnb',
      guestEmail: 'secret@lindon.test',
    }),
    stay({ id: 'river', propertyId: 'river', checkIn: '2026-11-02', checkOut: '2026-11-04', payout: 777, source: 'VRBO' }),
  ];
  const partner = attributeChannels(input, {
    start: '2026-10-01',
    end: '2026-11-11',
    asOf: '2026-10-01',
    horizonDays: 20,
    allowedHouses: ['lindon', 'ranch'],
    hideLindon: true,
  });
  assert.deepEqual(partner.houses, ['ranch']);
  assert.equal(partner.availableNights, 41);
  assert.equal(partner.receivedRevenue, 100);
  assert.equal(partner.adr, 50);
  assert.equal(cents(partner.revpar!), 244);
  assert.equal(partner.bookedNights, 2);
  const partnerText = JSON.stringify(partner);
  assert.equal(partnerText.includes('"lindon"'), false);
  assert.equal(partnerText.includes('Lindon Secret'), false);
  assert.equal(partnerText.includes('9999.99'), false);
  assert.equal(partnerText.includes('777'), false);

  const open = attributeChannels(input, {
    start: '2026-10-01',
    end: '2026-11-11',
    asOf: '2026-10-01',
    hideLindon: false,
  });
  assert.deepEqual(open.houses, ['ranch', 'lindon', 'river']);
  assert.equal(open.availableNights, 92);
  assert.equal(cents(open.receivedRevenue), 1_009_999 + 77700);
});

test('allowedHouses keeps every other house out of the dollars', () => {
  const view = attributeChannels(
    [
      stay({ id: 'ranch', payout: 100 }),
      stay({ id: 'river', propertyId: 'river', payout: 920, source: 'VRBO', checkIn: '2026-11-06', checkOut: '2026-11-10' }),
      stay({ id: 'lindon', propertyId: 'lindon', payout: 50, checkIn: '2026-11-12', checkOut: '2026-11-14' }),
    ],
    { allowedHouses: ['ranch'], hideLindon: false, asOf: '2026-11-01' },
  );
  assert.deepEqual(view.houses, ['ranch']);
  assert.equal(view.receivedRevenue, 100);
  assert.equal(view.stays, 1);
});

test('repeat rate uses visible stays, and a pending payout stays out of LTV', () => {
  const shared = [
    stay({
      id: 'ranch-ada',
      guestName: 'Ada Ranch',
      guestEmail: 'ada@uml.test',
      checkIn: '2026-11-02',
      checkOut: '2026-11-04',
      payout: 100,
    }),
    stay({
      id: 'lindon-ada',
      propertyId: 'lindon',
      guestName: 'Ada Lindon',
      guestEmail: 'ada@uml.test',
      checkIn: '2026-11-20',
      checkOut: '2026-11-22',
      payout: 5000,
    }),
  ];
  const open = attributeChannels(shared, { hideLindon: false, asOf: '2026-11-01' });
  assert.equal(open.repeatGuestRate, 1);
  assert.equal(open.repeatStayShare, 1);
  assert.equal(open.repeatGuests[0]?.name, 'Ada Lindon');
  assert.equal(open.averageRepeatLtv, 5100);
  assert.equal(open.receivedRevenue, 5100);

  const partner = attributeChannels(shared, { hideLindon: true, asOf: '2026-11-01' });
  assert.equal(partner.repeatGuestRate, 0);
  assert.equal(partner.repeatGuestCount, 0);
  assert.equal(partner.receivedRevenue, 100);
  assert.equal(partner.repeatGuests.length, 0);
  assert.equal(JSON.stringify(partner).includes('Ada Lindon'), false);
  assert.equal(JSON.stringify(partner).includes('5000'), false);

  const pending = attributeChannels(
    [
      stay({ id: 'paid', guestEmail: 'ada@uml.test', guestName: 'Ada', payout: 100 }),
      stay({
        id: 'wait',
        guestEmail: 'ada@uml.test',
        guestName: 'Ada',
        payout: 5000,
        channelPayoutPending: true,
        checkIn: '2026-11-10',
        checkOut: '2026-11-12',
        source: 'Airbnb',
      }),
      stay({ id: 'ben', guestEmail: 'ben@uml.test', guestName: 'Ben', payout: 10, checkIn: '2026-11-06', checkOut: '2026-11-08' }),
    ],
    { hideLindon: true, asOf: '2026-11-01' },
  );
  assert.equal(pending.repeatGuestRate, 0.5);
  assert.equal(pending.repeatStayShare, 0.6667);
  assert.equal(pending.repeatGuests[0]?.receivedRevenue, 100);
  assert.equal(pending.averageRepeatLtv, 100);
  assert.equal(pending.receivedRevenue, 110);
  assert.equal(pending.pendingQuotedExcluded, 5000);
});

test('a 365-day window states the 20% fee as the annual figure without scaling it', () => {
  const view = attributeChannels(
    [stay({ id: 'year', source: 'Airbnb', checkIn: '2026-06-02', checkOut: '2026-06-04', payout: 845, guestTotal: 1000 })],
    { start: '2026-01-01', end: '2027-01-01', asOf: '2026-06-01', hideLindon: true },
  );
  assert.equal(view.window.days, 365);
  assert.equal(view.shift20.annualizedBecause, 'window-covers-365-days');
  assert.equal(cents(view.shift20.windowRecoveryAtGuestPrice), 3100);
  assert.equal(view.shift20.annualizedRecoveryAtGuestPrice, view.shift20.windowRecoveryAtGuestPrice);
  assert.match(view.shift20.note, /annual fee/);
});

test('an empty board withholds payback dollars and still names open shoulder nights', () => {
  const view = attributeChannels([], { asOf: '2027-04-01', hideLindon: true, horizonDays: 14 });
  assert.equal(view.stays, 0);
  assert.equal(view.receivedRevenue, 0);
  assert.equal(view.adr, null);
  assert.equal(view.revpar, null);
  assert.equal(view.repeatGuestRate, null);
  assert.equal(view.waterfall.length, 0);
  assert.ok(view.shoulderGaps.length > 0);
  assert.ok(view.shoulderGaps.every((gap) => gap.payback == null && gap.paybackBasis === 'withheld'));
  assert.equal(JSON.stringify(view).includes('"lindon"'), false);
  const shift = view.recommendations.find((note) => note.id === 'shift-20-ota-to-direct');
  assert.equal(shift?.dollars, 0);
});

test('scoring a frozen reservation does not change it', () => {
  const units = Object.freeze(['garage-suite', 'recreation-wing']);
  const row = Object.freeze(
    stay({
      id: 'frozen',
      propertyId: 'river',
      payout: 100.01,
      units: [...units],
    }),
  );
  Object.freeze(row.units);
  const before = JSON.stringify(row);
  attributeChannels([row], { asOf: '2026-11-01', hideLindon: true });
  assert.equal(JSON.stringify(row), before);
  assert.equal(row.payout, 100.01);
  assert.deepEqual(row.units, ['garage-suite', 'recreation-wing']);
});

test('the war room component is a self-contained Alpine Pine and Fresh Snow board', () => {
  const source = readFileSync(new URL('../components/DirectAttributionWarRoom.tsx', import.meta.url), 'utf8');
  assert.match(source, /export function DirectAttributionWarRoom/);
  assert.match(source, /reservations: Reservation\[\]/);
  assert.match(source, /hideLindon\?: boolean/);
  assert.match(source, /data-bot="direct-attribution-war-room"/);
  assert.match(source, /data-themes="alpine-pine fresh-snow"/);
  assert.match(source, /Alpine Pine/);
  assert.match(source, /Fresh Snow/);
  assert.match(source, /data-bot="direct-attribution-channel-mix"/);
  assert.match(source, /data-bot="direct-attribution-waterfall"/);
  assert.match(source, /data-bot="direct-attribution-wing-strip"/);
  assert.match(source, /data-bot="direct-attribution-repeat-ltv"/);
  assert.match(source, /data-bot="direct-attribution-partner-scope"/);
  assert.match(source, /Ranch and River partnership view/);
  assert.doesNotMatch(source, /fetch\(|method:\s*['"]POST['"]/);
});
