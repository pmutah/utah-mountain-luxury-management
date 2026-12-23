/**
 * A cancelled stay left the book and could not be reviewed.
 *
 * Default reads still drop cancelled rows so calendars and turnovers never treat them as stays.
 * The audit list, the agent get, and the Guests view are the reads that have to find them again.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { onRequestGet } from '../../functions/api/reservations/index.ts';
import { executeAgentTool } from '../../functions/_lib/agent/execute-tool.ts';
import { filterReservations, getAllReservations } from '../../functions/_lib/reservations-store.ts';

const PASSWORD = 'test-password';
const cookie = `wpm_auth=${btoa(`wpm:${PASSWORD}`).replace(/=+$/, '')}`;

const VELIZ = {
  id: 'l-veliz',
  guestName: 'Gabriel Veliz',
  propertyId: 'lindon',
  checkIn: '2026-03-29',
  checkOut: '2026-04-05',
  payout: 3600,
  cancellationIncome: 543.87,
  source: 'Airbnb',
  status: 'cancelled',
  confirmationCode: 'HMPWJRXSCS',
};

const CONFIRMED = {
  id: 'rh-live',
  guestName: 'Live Guest',
  propertyId: 'river',
  checkIn: '2026-12-10',
  checkOut: '2026-12-14',
  payout: 4837.14,
  source: 'Direct',
  status: 'confirmed',
};

function envWith(rows: unknown[]) {
  const store = new Map<string, string>();
  store.set('reservations', JSON.stringify(rows));
  /*
   * `rh-trisha` is a built-in stay. On the KV path a custom row with that id is ignored, so the
   * cancellation has to land as an override — the same way a seed stay is cancelled in production
   * before D1 holds the row.
   */
  store.set(
    'reservationOverrides',
    JSON.stringify({
      'rh-trisha': {
        status: 'cancelled',
        payout: 20554,
        note: 'Guest cancelled.',
        confirmationCode: 'HMB9PP5E8F',
      },
    }),
  );
  return {
    SETTINGS: {
      get: async (key: string) => store.get(key) ?? null,
      put: async (key: string, value: string) => {
        store.set(key, value);
      },
    },
    DASHBOARD_PASSWORD: PASSWORD,
  } as never;
}

async function get(path: string, env: never) {
  const res = await onRequestGet!({
    request: new Request(`https://x${path}`, { headers: { Cookie: cookie } }),
    env,
    params: {},
  } as never);
  return {
    status: res.status,
    cache: res.headers.get('Cache-Control'),
    body: (await res.json()) as { reservations: Array<Record<string, unknown>> },
  };
}

test('the default book still drops a cancelled stay with no fee', async () => {
  const env = envWith([VELIZ, CONFIRMED]);
  const all = await getAllReservations(env);
  const ids = all.map((row) => row.id);
  assert.equal(ids.includes('rh-trisha'), false, 'a cancelled stay with no fee stayed on the default book');
  assert.ok(ids.includes('l-veliz'), 'the fee-bearing cancellation was dropped, so its money cannot post');
  assert.ok(ids.includes('rh-live'));
  assert.equal(
    filterReservations(all, {}).some((row) => row.status === 'cancelled'),
    false,
    'filterReservations started treating a cancelled row as a stay',
  );
});

test('GET /api/reservations stays the live book, and ?status=cancelled is the audit list', async () => {
  const env = envWith([VELIZ, CONFIRMED]);
  const live = await get('/api/reservations', env);
  assert.equal(live.status, 200);
  assert.equal(live.cache, 'no-store');
  assert.equal(
    live.body.reservations.some((row) => row.id === 'rh-trisha'),
    false,
    'the default list started returning a cancelled stay with no fee',
  );

  const cancelled = await get('/api/reservations?status=cancelled', env);
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.cache, 'no-store');
  const ids = cancelled.body.reservations.map((row) => row.id);
  assert.ok(ids.includes('rh-trisha'), 'Trisha Jones was missing from the cancelled audit list');
  assert.ok(ids.includes('l-veliz'), 'Gabriel Veliz was missing from the cancelled audit list');
  const trisha = cancelled.body.reservations.find((row) => row.id === 'rh-trisha');
  assert.equal(trisha?.guestName, 'Trisha Jones');
  assert.equal(trisha?.confirmationCode, 'HMB9PP5E8F');
  assert.equal(trisha?.payout, 20554);
  const veliz = cancelled.body.reservations.find((row) => row.id === 'l-veliz');
  assert.equal(veliz?.cancellationIncome, 543.87);
  assert.equal(
    cancelled.body.reservations.some((row) => row.id === 'rh-live'),
    false,
    'a confirmed stay leaked onto the cancelled audit list',
  );
});

test('manage_reservations get and list can read a cancelled stay', async () => {
  const env = envWith([VELIZ, CONFIRMED]);
  const got = await executeAgentTool(env, 'manage_reservations', { action: 'get', id: 'rh-trisha' });
  assert.equal((got.result.reservation as { guestName?: string } | undefined)?.guestName, 'Trisha Jones');
  assert.equal((got.result.reservation as { status?: string } | undefined)?.status, 'cancelled');

  const listed = await executeAgentTool(env, 'manage_reservations', { action: 'list', status: 'cancelled' });
  const ids = ((listed.result.reservations as Array<{ id: string }>) ?? []).map((row) => row.id);
  assert.ok(ids.includes('rh-trisha'), 'agent list cancelled missed Trisha Jones');
  assert.ok(ids.includes('l-veliz'), 'agent list cancelled missed Gabriel Veliz');

  const live = await executeAgentTool(env, 'manage_reservations', { action: 'list' });
  const liveIds = ((live.result.reservations as Array<{ id: string }>) ?? []).map((row) => row.id);
  assert.equal(liveIds.includes('rh-trisha'), false, 'the default agent list started returning a cancelled stay');
});

test('the Guests tab has a read-only cancelled stays view', () => {
  const panel = readFileSync(join(process.cwd(), 'src', 'components', 'GuestsPanel.tsx'), 'utf8');
  const view = readFileSync(join(process.cwd(), 'src', 'components', 'CancelledStays.tsx'), 'utf8');
  const route = readFileSync(join(process.cwd(), 'functions', 'api', 'reservations', 'index.ts'), 'utf8');
  assert.match(panel, /CancelledStays/);
  assert.match(view, /data-bot="cancelled-stays"/);
  assert.match(view, /status: 'cancelled'/);
  assert.match(view, /cancellationIncome/);
  assert.match(route, /status'\) === 'cancelled'/);
  assert.match(route, /stripHouses\(/, 'the cancelled list dropped the owner house filter');
  assert.match(route, /reconciliation:\s*true/);
});
