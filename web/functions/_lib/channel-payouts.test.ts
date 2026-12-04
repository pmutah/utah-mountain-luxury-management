import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequestPost } from '../api/reservations/channel-payouts';
import { onRequestPatch } from '../api/reservations/[id]';
import { getAllReservations } from './reservations-store';
import { syncReservationsFromIcal } from './ical-reservation-sync';
import { planChannelPayouts } from './channel-payout-store';
import type { ReservationRecord } from './agent/types';
import { receivedPayoutView, usdCents } from '../../src/lib/channel-payout';
import { revenueOf } from '../../src/lib/cancellation-income';

const today = '2026-12-04';
const vrbo: ReservationRecord = {
  id: 'vr-fixture', guestName: 'Test guest', propertyId: 'river', checkIn: '2026-11-01',
  checkOut: '2026-11-04', source: 'VRBO', confirmationCode: 'HA-EXAMPLE', payout: 5016,
  status: 'confirmed', note: '18 adults; host revenue $5016.00; bring a high chair',
};
const line = {
  confirmationCode: 'HA-EXAMPLE', reference: 'transaction-1', amountCents: 483714,
  paidOn: '2026-11-02', checkIn: vrbo.checkIn, checkOut: vrbo.checkOut,
};

function envWith(rows: ReservationRecord[]) {
  const state = new Map([['reservations', JSON.stringify(rows)]]);
  const env = {
    SETTINGS: {
      get: async (key: string) => state.get(key) ?? null,
      put: async (key: string, value: string) => { state.set(key, value); },
    },
    MUSE_BOT_SECRET: 'test-secret',
  } as unknown as Parameters<typeof onRequestPost>[0]['env'];
  return { env, state };
}

function call(env: ReturnType<typeof envWith>['env'], body: object, auth = true) {
  const request = new Request('https://example.test/api/reservations/channel-payouts', {
    method: 'POST',
    headers: auth ? { Authorization: 'Bearer test-secret' } : {},
    body: JSON.stringify(body),
  });
  return onRequestPost({ env, request } as Parameters<typeof onRequestPost>[0]);
}

test('only proven USD is shown; the estimated value and stale notes stay out of settled totals', () => {
  assert.equal(usdCents('4,837.14'), 483714);
  assert.equal(usdCents('4837.140'), undefined);
  assert.equal(usdCents('4.837,14'), undefined);
  const pending = receivedPayoutView(vrbo);
  assert.equal(pending.payout, 0);
  assert.equal(pending.channelPayoutPending, true);
  assert.match(pending.note!, /18 adults.*high chair/);
  assert.doesNotMatch(pending.note!, /5016/);
  const { payout } = planChannelPayouts([vrbo], 'vrbo', 'vrbo-payment-history', [line], today).changes[0]!;
  assert.equal(receivedPayoutView({ ...vrbo, channelPayout: payout }).payout, 4837.14);
  assert.equal(receivedPayoutView({ ...vrbo, channelPayout: payout, confirmationCode: 'HA-OTHER' }).payout, 0);
  assert.equal(receivedPayoutView({ ...vrbo, source: 'Direct' }).payout, 5016);
});

test('uses exact platform and code, refuses duplicates across stays, and handles retries and signed refunds', () => {
  const duplicate = { ...vrbo, id: 'another' };
  const unmatched = planChannelPayouts([{ ...vrbo, source: 'Airbnb' }], 'vrbo', 'vrbo-payment-history', [line], today);
  assert.equal(unmatched.unmatched, 1);
  assert.equal(planChannelPayouts([vrbo, duplicate], 'vrbo', 'vrbo-payment-history', [line], today).changes.length, 0);
  assert.equal(planChannelPayouts([vrbo], 'vrbo', 'vrbo-payment-history', [{ ...line, listingId: '4609228' }], today).changes.length, 0);
  const imported = planChannelPayouts([vrbo], 'vrbo', 'vrbo-payment-history', [line, line], today);
  assert.equal(imported.changes[0]?.payout.amountCents, 483714);
  const withPayout = { ...vrbo, channelPayout: imported.changes[0]!.payout };
  const repeat = planChannelPayouts([withPayout], 'vrbo', 'vrbo-payment-history', [line], today);
  assert.equal(repeat.unchanged, 1);
  const net = planChannelPayouts([withPayout], 'vrbo', 'vrbo-payment-history',
    [{ ...line, reference: 'different-refund', amountCents: -498714 }], today,
  ).changes[0]!.payout;
  assert.equal(net.amountCents, -15000);
  assert.equal(revenueOf(receivedPayoutView({ ...withPayout, status: 'cancelled', channelPayout: net })), -150);
});

test('duplicate transfers in Airbnb statements and notices do not add twice', () => {
  const air = { ...vrbo, source: 'Airbnb', confirmationCode: 'HMEXAMPLE1' };
  const paid = { ...line, confirmationCode: air.confirmationCode, reference: 'M-EXAMPLE12345' };
  const first = planChannelPayouts([air], 'airbnb', 'airbnb-paid-csv', [paid], today);
  const stored = { ...air, channelPayout: first.changes[0]!.payout };
  const replay = planChannelPayouts([stored], 'airbnb', 'airbnb-payout-notice', [paid], today);
  assert.equal(replay.unchanged, 1);
  assert.equal(replay.changes.length, 0);
  const conflict = planChannelPayouts([stored], 'airbnb', 'airbnb-payout-notice',
    [{ ...paid, reference: 'M-UNKNOWN12345' }], today);
  assert.equal(conflict.changes.length, 0);
  assert.equal(conflict.issues.length, 1);
});

test('platform statement preview does not write; authorized apply stores net and survives calendar sync', async () => {
  const { env, state } = envWith([{ ...vrbo, icalUid: 'known-event' }]);
  const stamp = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const csv = [
    'RefID,Payout ID,Reservation ID,Check In,Check Out,Disbursement Date,Payment Type,Property ID,Currency,Your Revenue,Payout',
    `transaction-1,batch-1,HA-EXAMPLE,2026-11-01,2026-11-04,${stamp},Rent payment,5398769,USD,5016.00,4837.14`,
    `,batch-1,,,,${stamp},Batch Payout,,USD,,4837.14`,
  ].join('\n');
  const payload = { mode: 'statement', platform: 'vrbo', csv };
  assert.equal((await call(env, payload, false)).status, 401);
  const preview = await (await call(env, payload)).json() as { changed: number; issues: string[] };
  assert.deepEqual(preview.issues, []);
  assert.equal(preview.changed, 1);
  assert.equal(JSON.parse(state.get('reservations')!)[0].payout, 5016);
  assert.equal((await getAllReservations(env)).find(({ id }) => id === vrbo.id)?.channelPayoutPending, true);
  const applied = await (await call(env, { ...payload, apply: true })).json() as { changed: number };
  assert.equal(applied.changed, 1);
  const repeated = await (await call(env, { ...payload, apply: true })).json() as { changed: number; unchanged: number };
  assert.deepEqual([repeated.changed, repeated.unchanged], [0, 1]);
  await syncReservationsFromIcal(env, [{
    uid: 'known-event', propertyId: 'river', start: vrbo.checkIn, end: vrbo.checkOut,
    description: 'VRBO Estimated payout: $5,016.00; amount paid $6,357.18\nConfirmation code: HA-SOMEONE', summary: 'Test guest', source: 'ical',
  }, {
    uid: 'new-event', propertyId: 'river', start: '2028-01-03', end: '2028-01-08',
    description: 'Airbnb Host payout $9000\nhttps://www.airbnb.com/hosting/reservations/details/HMNEWSIM12', summary: 'New guest', source: 'ical',
  }]);
  const raw = await getAllReservations(env, { reconciliation: true });
  const displayed = await getAllReservations(env);
  assert.equal(raw.find(({ id }) => id === vrbo.id)?.payout, 4837.14);
  assert.equal(raw.find(({ id }) => id === vrbo.id)?.confirmationCode, 'HA-EXAMPLE');
  assert.equal(displayed.find(({ id }) => id === vrbo.id)?.payout, 4837.14);
  assert.equal(raw.find(({ icalUid }) => icalUid === 'new-event')?.payout, 0);
  assert.equal(displayed.find(({ icalUid }) => icalUid === 'new-event')?.confirmationCode, 'HMNEWSIM12');
  assert.equal(displayed.find(({ icalUid }) => icalUid === 'new-event')?.channelPayoutPending, true);
});

test('an authorized host can verify a platform total without inventing a transfer', async () => {
  const { env } = envWith([vrbo]);
  const answer = await call(env, { mode: 'verify', reservationId: vrbo.id, amountUsd: '4,837.14', expectedVersion: 0 });
  assert.equal(answer.status, 200);
  const row = (await getAllReservations(env)).find(({ id }) => id === vrbo.id)!;
  assert.equal(row.payout, 4837.14);
  assert.equal(row.channelPayout?.source, 'host-verified');
  assert.equal(row.channelPayout?.entries, undefined);
});

test('Airbnb statement layout can retain receipt evidence, including a paid cancellation', async () => {
  const air = { ...vrbo, source: 'Airbnb', confirmationCode: 'HMEXAMPLE1', status: 'cancelled' } as const;
  const { env } = envWith([air]);
  const csv = [
    'Date,Type,Confirmation code,Reference code,Currency,Amount,Paid out',
    '2026-03-30,Payout,,M-EXAMPLE12345,USD,,543.87',
    '2026-03-30,Reservation,HMEXAMPLE1,,USD,543.87,',
  ].join('\n');
  const reply = await call(env, { mode: 'statement', platform: 'airbnb', evidence: 'airbnb-payout-notice', csv, apply: true });
  assert.equal(reply.status, 200);
  assert.equal((await reply.json() as { changed: number }).changed, 1);
  const saved = (await getAllReservations(env)).find(({ id }) => id === vrbo.id)!;
  assert.equal(saved.payout, 0);
  assert.equal(saved.cancellationIncome, 543.87);
  assert.equal(saved.channelPayout?.entries?.[0]?.source, 'airbnb-payout-notice');
});

test('contact changes cannot unlink a verified payout or enter a channel cancellation quote', async () => {
  const { env } = envWith([vrbo]);
  const patch = (body: object) => onRequestPatch({
    env, params: { id: vrbo.id },
    request: new Request(`https://example.test/api/reservations/${vrbo.id}`, {
      method: 'PATCH', headers: { Authorization: 'Bearer test-secret' }, body: JSON.stringify(body),
    }),
  } as unknown as Parameters<typeof onRequestPatch>[0]);
  assert.equal((await patch({ status: 'cancelled', cancellationIncome: 5016 })).status, 400);
  assert.equal((await call(env, { mode: 'verify', reservationId: vrbo.id, amountUsd: '4837.14' })).status, 200);
  assert.equal((await patch({ confirmationCode: 'HA-OTHER' })).status, 409);
  assert.equal((await patch({ source: 'Airbnb' })).status, 409);
  assert.equal((await patch({ guestEmail: 'host@example.test', confirmationCode: 'ha-example' })).status, 200);
  const row = (await getAllReservations(env)).find(({ id }) => id === vrbo.id)!;
  assert.equal(row.payout, 4837.14);
  assert.equal(row.guestEmail, 'host@example.test');
});
