/**
 * The cleaner calendar and the transfer decision.
 *
 * The amount is the published fee. The browser never supplies one. River stays unpublished.
 * A test transfer does not write an expense, and a refused transfer is not described as paid.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Reservation } from './api.ts';
import { CLEAN_CALENDAR_DAYS, calendarMonths, upcomingCheckouts } from './cleaner-calendar.ts';
import {
  CLEANER_VENDOR,
  accountIdOk,
  cleanerExpenseId,
  cleanerKeyMode,
  cleanerPayoutOn,
  cleanerStatusLine,
  confirmButtonLabel,
  decideCleanerPay,
  deskPayLine,
  deskPayWord,
  payIdempotencyKey,
  publishedCleanerCents,
  sameTurnCleaning,
  transferAuditNote,
  type CleanerPayReason,
  type CleanerPayState,
} from './cleaner-pay.ts';
import { buildTurnovers } from './today.ts';

function stay(partial: Partial<Reservation> & Pick<Reservation, 'id' | 'propertyId' | 'checkIn' | 'checkOut'>): Reservation {
  return { guestName: 'Secret Guest', payout: 0, source: 'Airbnb', ...partial };
}

const ready = {
  house: 'ranch' as const,
  checkout: '2026-11-20',
  confirmed: true,
  done: true,
  payoutOn: true,
  keyMode: 'live' as const,
  accountId: 'acct_123',
  balanceCents: 35000,
  prior: null,
};

test('the calendar is the turnover list, 60 days out, with no guest name', () => {
  const turns = buildTurnovers(
    [
      stay({ id: 'near', propertyId: 'ranch', checkIn: '2026-11-13', checkOut: '2026-11-20' }),
      stay({ id: 'edge', propertyId: 'lindon', checkIn: '2026-12-01', checkOut: '2027-01-12' }),
      stay({ id: 'past-window', propertyId: 'river', checkIn: '2026-12-01', checkOut: '2027-01-13' }),
    ],
    '2026-11-13',
    CLEAN_CALENDAR_DAYS,
  );
  const marks = upcomingCheckouts(turns, '2026-11-13', CLEAN_CALENDAR_DAYS);
  assert.deepEqual(
    marks.map((mark) => `${mark.house}:${mark.checkout}`),
    ['ranch:2026-11-20', 'lindon:2027-01-12'],
  );
  const printed = JSON.stringify(marks);
  assert.equal(printed.includes('Secret'), false);
  assert.equal(printed.includes('guest'), false);
  assert.equal(printed.includes('$'), false);

  const months = calendarMonths('2026-11-13', CLEAN_CALENDAR_DAYS, marks);
  const november = months[0]?.weeks.flat().find((cell) => cell?.iso === '2026-11-20');
  const blank = months[0]?.weeks.flat().find((cell) => cell?.iso === '2026-11-14');
  const before = months[0]?.weeks.flat().find((cell) => cell?.iso === '2026-11-01');
  assert.deepEqual(november?.houses, ['ranch']);
  assert.deepEqual(blank?.houses, []);
  assert.equal(before?.inWindow, false);
  assert.deepEqual(before?.houses, []);
});

test('published cents only, and the browser has no amount to send', () => {
  assert.equal(publishedCleanerCents('lindon'), 16000);
  assert.equal(publishedCleanerCents('ranch'), 35000);
  assert.equal(publishedCleanerCents('river'), null);
  assert.equal(payIdempotencyKey('ranch', '2026-11-20'), 'ranch:2026-11-20');
  assert.equal(cleanerExpenseId('ranch', '2026-11-20').startsWith('clean-'), false);
  assert.equal(CLEANER_VENDOR, 'April Jenson');
});

test('a finished confirmed clean is owed until the switch, the account, and the balance all allow it', () => {
  assert.equal(cleanerPayoutOn(undefined), false);
  assert.equal(cleanerPayoutOn('true'), false);
  assert.equal(cleanerPayoutOn('1'), true);
  assert.equal(cleanerKeyMode(undefined), 'unset');
  assert.equal(cleanerKeyMode('sk_test_123'), 'test');
  assert.equal(cleanerKeyMode('sk_live_123'), 'live');
  assert.equal(accountIdOk('not-an-account'), false);

  const waiting = decideCleanerPay({ ...ready, confirmed: false });
  assert.equal(waiting.send, false);
  assert.equal(waiting.state, 'waiting');

  const unfinished = decideCleanerPay({ ...ready, done: false });
  assert.equal(unfinished.send, false);

  const river = decideCleanerPay({ ...ready, house: 'river', balanceCents: 1_000_000 });
  assert.equal(river.cents, null);
  assert.equal(river.send, false);
  assert.equal(river.writeExpense, false);
  assert.equal(river.reason, 'unpublished');

  const off = decideCleanerPay({ ...ready, payoutOn: false });
  assert.equal(off.send, false);
  assert.equal(off.reason, 'switch-off');

  const noKey = decideCleanerPay({ ...ready, keyMode: 'unset' });
  assert.equal(noKey.reason, 'no-key');
  assert.equal(noKey.send, false);

  const noAccount = decideCleanerPay({ ...ready, accountId: null });
  assert.equal(noAccount.reason, 'no-account');

  const short = decideCleanerPay({ ...ready, balanceCents: 34999 });
  assert.equal(short.reason, 'balance-short');
  assert.equal(short.send, false);

  const unread = decideCleanerPay({ ...ready, balanceCents: null });
  assert.equal(unread.reason, 'balance-unread');

  const testKey = decideCleanerPay({ ...ready, keyMode: 'test' });
  assert.equal(testKey.send, true);
  assert.equal(testKey.mode, 'test');
  assert.equal(testKey.writeExpense, false);
  assert.equal(testKey.cents, 35000);

  const live = decideCleanerPay(ready);
  assert.equal(live.send, true);
  assert.equal(live.mode, 'live');
  assert.equal(live.writeExpense, true);
  assert.equal(live.cents, 35000);

  const again = decideCleanerPay({
    ...ready,
    payoutOn: false,
    prior: { state: 'sent', transferId: 'tr_123' },
  });
  assert.equal(again.send, false);
  assert.equal(again.state, 'sent');
  assert.equal(again.writeExpense, false);
});

test('her page never says paid, and a test is not a bank deposit', () => {
  const reasons: CleanerPayReason[] = [
    'not-confirmed',
    'not-done',
    'unpublished',
    'switch-off',
    'no-key',
    'bad-key',
    'no-account',
    'balance-unread',
    'balance-short',
    'stripe-refused',
    'ready',
  ];
  const states: CleanerPayState[] = ['waiting', 'owed', 'test', 'sent'];
  for (const lang of ['en', 'es'] as const) {
    for (const state of states) {
      for (const reason of reasons) {
        const line = cleanerStatusLine(state, reason, lang);
        if (!line) continue;
        assert.equal(line.includes('$'), false, line);
        assert.equal(/\bpay\b|\bpayout\b|\bpaid\b/i.test(line), false, line);
      }
    }
    assert.match(confirmButtonLabel(false, lang), lang === 'es' ? /Limpiaré/ : /I'll clean this date/);
  }
  assert.match(cleanerStatusLine('test', 'ready', 'en') ?? '', /not a bank deposit/);
  assert.match(cleanerStatusLine('sent', 'ready', 'en') ?? '', /transfer was sent/);
  assert.equal(cleanerStatusLine('waiting', 'not-done', 'en'), null);
});

test('the host desk keeps confirmed apart from done, and paid is only a sent transfer', () => {
  assert.equal(deskPayWord({ confirmsKnown: true, confirmed: false, turn: 'none', pay: null }), 'unconfirmed');
  assert.equal(deskPayWord({ confirmsKnown: true, confirmed: true, turn: 'none', pay: null }), 'confirmed');
  assert.equal(deskPayWord({ confirmsKnown: true, confirmed: true, turn: 'started', pay: null }), 'in-progress');
  assert.equal(deskPayWord({ confirmsKnown: true, confirmed: false, turn: 'done', pay: null }), 'done');
  assert.equal(deskPayWord({ confirmsKnown: true, confirmed: true, turn: 'done', pay: 'owed' }), 'owed');
  assert.equal(deskPayWord({ confirmsKnown: true, confirmed: true, turn: 'done', pay: 'test' }), 'test');
  assert.equal(deskPayWord({ confirmsKnown: true, confirmed: true, turn: 'done', pay: 'sent' }), 'paid');
  assert.equal(deskPayWord({ confirmsKnown: false, confirmed: false, turn: 'none', pay: null }), 'unread');
  assert.match(deskPayLine('test', 'en'), /not a bank deposit/);
  assert.doesNotMatch(deskPayLine('owed', 'en', 'stripe-refused'), /\bpaid\b/i);
  const note = transferAuditNote('lindon', '2026-11-20', 'sent');
  assert.equal(note.includes('$'), false);
  assert.equal(note.includes('160'), false);
  assert.match(note, /Lindon checkout 2026-11-20/);
});

test('an existing turnover row at the published amount is the one cleaning expense', () => {
  assert.equal(
    sameTurnCleaning(
      { id: 'clean-stay', propertyId: 'ranch', category: 'Cleaning', amount: 350, note: 'Secret Guest · 2026-11-13 to 2026-11-20' },
      'ranch',
      '2026-11-20',
      350,
    ),
    true,
  );
  assert.equal(
    sameTurnCleaning(
      { id: 'clean-stay', propertyId: 'ranch', category: 'Cleaning', amount: 350, note: 'Secret Guest · 2026-11-13 to 2026-11-21' },
      'ranch',
      '2026-11-20',
      350,
    ),
    false,
  );
  assert.equal(
    sameTurnCleaning(
      { id: 'pay-cleaner-lindon-2026-12-01', propertyId: 'lindon', category: 'Cleaning', amount: 160, note: 'Checkout 2026-12-01.' },
      'lindon',
      '2026-12-01',
      160,
    ),
    true,
  );
});
