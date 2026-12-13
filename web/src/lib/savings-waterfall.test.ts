import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { SLEEPS } from './house-stay.ts';
import { quoteWithTax, splitPay } from './platform/guest-ops.ts';
import { directSavings, guestPromoLine, quoteStay } from './quote.ts';
import {
  SAVINGS_CAPTION,
  UNREAD_SAVINGS_MESSAGE,
  clampHouseholds,
  savingsWaterfall,
  type SavingsWaterfallInput,
} from './savings-waterfall.ts';

const CAPTION =
  'Estimated direct quote before final booking confirmation. Tax is estimated and confirmed with the booking. Sending a request holds dates for 30 minutes with no card charged upfront.';

function stay(overrides: Partial<SavingsWaterfallInput> = {}): SavingsWaterfallInput {
  return {
    house: 'river',
    checkIn: '2026-11-06',
    checkOut: '2026-11-08',
    taken: [],
    closed: [],
    asOf: '2026-11-06',
    pace: 'unknown',
    sheet: [],
    guests: 8,
    children: 0,
    dogs: 0,
    households: 3,
    calendarLive: true,
    ...overrides,
  };
}

function cents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

test('an unread calendar refuses to emit dollar amounts', () => {
  const unread = savingsWaterfall(stay({ calendarLive: false, dogs: 2, households: 4 }));
  assert.deepEqual(unread, { kind: 'unread', message: UNREAD_SAVINGS_MESSAGE });
  const text = JSON.stringify(unread);
  assert.equal(text.includes('$'), false);
  assert.equal(/\d/.test(text), false);
  assert.equal('lodging' in unread, false);
  assert.equal('channelTotal' in unread, false);
  assert.equal('savings' in unread, false);
  assert.equal('petFee' in unread, false);
  assert.equal('tax' in unread, false);
});

test('a live calendar matches quoteStay and directSavings, including the pet fee and the cent split', () => {
  const input = stay({ dogs: 1, households: 3, guests: 8, children: 2 });
  const view = savingsWaterfall(input);
  assert.equal(view.kind, 'live');
  if (view.kind !== 'live') return;

  const quote = quoteStay(input.house, input.checkIn, input.checkOut, input.taken, {
    asOf: input.asOf,
    pace: input.pace,
    guests: input.guests,
    children: input.children,
    closed: input.closed,
    sheet: input.sheet,
    dogs: input.dogs,
  });
  assert.equal(quote.ok, true);
  assert.deepEqual(view.quote, quote);
  assert.equal(view.lodging, quote.lodging);
  assert.equal(view.cleaning, quote.cleaning);
  assert.equal(view.petFee, quote.petFee);
  assert.ok(view.petFee > 0);
  assert.equal(view.stayTotal, quote.stayTotal);
  assert.equal(view.stayTotal, quote.lodging + quote.cleaning + quote.petFee);
  assert.equal(view.channelTotal, quote.channelTotal);
  assert.equal(view.channelLodging, quote.channelLodging);
  assert.equal(view.savings, directSavings(quote.channelTotal, quote.stayTotal));
  assert.equal(view.marketplaceFee, view.savings);
  assert.ok(view.savings !== null && view.savings > 0);
  assert.equal(
    view.savingsPercent,
    Math.round((view.savings! / quote.channelTotal) * 1000) / 10,
  );
  assert.equal(view.perNight, cents(quote.lodging / quote.nights.length));
  assert.equal(view.perGuestPerNight, cents(quote.stayTotal / quote.nights.length / input.guests));
  assert.equal(view.sleeps, SLEEPS.river);
  assert.equal(view.households, 3);

  const names = view.families.map((family) => family.name);
  const shares = splitPay(quote.stayTotal, names);
  assert.deepEqual(
    view.families.map((family) => family.amount),
    shares.map((share) => share.amount),
  );
  const pennies = view.families.reduce((sum, family) => sum + Math.round(family.amount * 100), 0);
  assert.equal(pennies, Math.round(quote.stayTotal * 100));
  assert.ok(view.families[0]!.amount >= view.families[view.families.length - 1]!.amount);

  const tax = quoteWithTax({ lodging: quote.lodging, cleaning: quote.cleaning, pet: quote.petFee });
  assert.deepEqual(view.tax, tax);
  assert.equal(view.tax.charged, false);
  assert.equal(view.tax.confirmed, false);
  assert.equal(view.tax.includedInQuotedStay, false);
  assert.notEqual(view.savings, Math.round(quote.channelTotal - view.tax.estimatedTotal));
});

test('dogs are not required, and a short year keeps the guest promotion badge', () => {
  const plain = savingsWaterfall(stay({ dogs: 0 }));
  assert.equal(plain.kind, 'live');
  if (plain.kind !== 'live') return;
  assert.equal(plain.petFee, 0);
  assert.equal(plain.promoBadge, null);

  const promoted = savingsWaterfall(stay({ asOf: '2026-10-29', pace: 'short', dogs: 0, households: 1 }));
  assert.equal(promoted.kind, 'live');
  if (promoted.kind !== 'live') return;
  const quote = quoteStay('river', '2026-11-06', '2026-11-08', [], { asOf: '2026-10-29', pace: 'short', guests: 8, children: 0, dogs: 0 });
  assert.equal(promoted.promotionNights, quote.promotionNights);
  assert.ok(promoted.promotionNights > 0);
  assert.equal(promoted.promoBadge, guestPromoLine(quote.promotionNights));
  assert.equal(promoted.savings, directSavings(quote.channelTotal, quote.stayTotal));
  assert.equal(promoted.families.length, 1);
  assert.equal(promoted.families[0]!.amount, quote.stayTotal);
});

test('households clamp to the cent-safe range and a taken night stays on the quote', () => {
  assert.equal(clampHouseholds(0), 1);
  assert.equal(clampHouseholds(10.4), 10);
  assert.equal(clampHouseholds(Number.NaN), 1);

  const wide = savingsWaterfall(stay({ households: 40, dogs: 2 }));
  assert.equal(wide.kind, 'live');
  if (wide.kind !== 'live') return;
  assert.equal(wide.households, 10);
  assert.equal(wide.families.length, 10);
  assert.equal(wide.petFee, wide.quote.petFee);
  const pennies = wide.families.reduce((sum, family) => sum + Math.round(family.amount * 100), 0);
  assert.equal(pennies, Math.round(wide.stayTotal * 100));

  const booked = savingsWaterfall(stay({ taken: ['2026-11-06'], calendarLive: true }));
  assert.equal(booked.kind, 'live');
  if (booked.kind !== 'live') return;
  assert.equal(booked.ok, false);
  assert.equal(booked.reason, 'Those nights are already booked.');
  assert.equal(booked.savings, directSavings(booked.quote.channelTotal, booked.quote.stayTotal));
});

test('the comparison copy stays honest and does not hardcode a sleep count', () => {
  assert.equal(SAVINGS_CAPTION, CAPTION);
  const lib = readFileSync(join(process.cwd(), 'src', 'lib', 'savings-waterfall.ts'), 'utf8');
  const ui = readFileSync(join(process.cwd(), 'src', 'components', 'SavingsWaterfall.tsx'), 'utf8');
  const source = `${lib}\n${ui}`;
  assert.match(ui, /data-bot="savings-waterfall"/);
  assert.match(ui, /\{SAVINGS_CAPTION\}/);
  assert.match(ui, /min=\{SLIDER_MIN\}/);
  assert.match(ui, /max=\{SLIDER_MAX\}/);
  assert.equal(source.includes('SLIDER_MAX = 8'), true);
  assert.doesNotMatch(source, /book now|instantly book|confirm booking|pay now/i);
  assert.doesNotMatch(source, /\bsleeps\s+\d+/i);
  assert.doesNotMatch(source, /\b(river|ranch|lindon):\s*(12|20|22)\b/);
  assert.doesNotMatch(source, /door\s*code|wi-?fi\s*password|sk_live_|private key/i);
});
