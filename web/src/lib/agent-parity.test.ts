import assert from 'node:assert/strict';
import test from 'node:test';
import { executeAgentTool } from '../../functions/_lib/agent/execute-tool.ts';
import { getAllReservations } from '../../functions/_lib/reservations-store.ts';

type Store = Map<string, string>;

function fakeKv(store: Store) {
  return {
    async get(key: string) {
      return store.get(key) ?? null;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
  };
}

const STAY = {
  id: 'res-1798402542669-ku9vpq',
  guestName: 'Brynda Larsen',
  propertyId: 'river',
  checkIn: '2026-12-27',
  checkOut: '2027-01-02',
  payout: 0,
  source: 'Airbnb',
  confirmationCode: 'HMSEMHTS8Z',
  status: 'confirmed',
};

function envFor(store: Store) {
  return { SETTINGS: fakeKv(store) } as never;
}

test('update_status refuses a payout instead of ignoring it', async () => {
  const store: Store = new Map([['reservations', JSON.stringify([STAY])]]);
  const result = await executeAgentTool(envFor(store), 'manage_reservations', {
    action: 'update_status',
    id: STAY.id,
    status: 'confirmed',
    payout: 9802,
  });
  assert.match(String(result.result.error), /record_payout/);
  const row = (await getAllReservations(envFor(store))).find((stay) => stay.id === STAY.id);
  assert.equal(row?.payout, 0);
  assert.equal(row?.channelPayoutPending, true);
});

test('record_payout writes the verified amount, provenance, and clears pending', async () => {
  const store: Store = new Map([['reservations', JSON.stringify([STAY])]]);
  const env = envFor(store);
  const written = await executeAgentTool(env, 'manage_reservations', {
    action: 'record_payout',
    id: STAY.id,
    amount: 9802,
    platform: 'airbnb',
    reference: 'HMSEMHTS8Z',
  });
  assert.equal(written.result.ok, true);
  const row = (await getAllReservations(env)).find((stay) => stay.id === STAY.id);
  assert.equal(row?.payout, 9802);
  assert.equal(row?.channelPayoutPending, false);
  assert.equal(row?.channelPayout?.amountCents, 980200);
  assert.equal(row?.channelPayout?.reference, 'HMSEMHTS8Z');
  assert.equal(row?.guestName, 'Brynda Larsen');
  assert.equal(row?.checkIn, '2026-12-27');
});

test('set_rates writes a host-net base and get_rates reads it back', async () => {
  const store: Store = new Map();
  const env = envFor(store);
  const written = await executeAgentTool(env, 'manage_pricing', {
    action: 'set_rates',
    propertyId: 'river',
    from: '2026-12-27',
    to: '2026-12-28',
    nightlyRate: 1500,
    overrides: { '2026-12-28': 1600 },
  });
  assert.equal(written.result.ok, true);
  const read = await executeAgentTool(env, 'manage_pricing', { action: 'get_rates', propertyId: 'river' });
  const rates = (read.result.rates as { river: Record<string, number> }).river;
  assert.equal(rates['2026-12-27'], 1500);
  assert.equal(rates['2026-12-28'], 1600);
});

test('calendar blocks and cleaning tasks can be updated and removed', async () => {
  const store: Store = new Map();
  const env = envFor(store);
  const created = await executeAgentTool(env, 'manage_calendar', {
    action: 'create_block',
    propertyId: 'river',
    start: '2027-02-01',
    end: '2027-02-03',
    type: 'owner',
  });
  const block = created.result.block as { id: string };
  const updated = await executeAgentTool(env, 'manage_calendar', {
    action: 'update_block',
    id: block.id,
    note: 'Owner weekend',
  });
  assert.equal((updated.result.block as { note?: string }).note, 'Owner weekend');
  const listed = await executeAgentTool(env, 'manage_calendar', { action: 'list_blocks', propertyId: 'river' });
  assert.equal((listed.result.blocks as Array<{ id: string }>).some((row) => row.id === block.id), true);
  const removed = await executeAgentTool(env, 'manage_calendar', { action: 'delete_block', id: block.id });
  assert.equal(removed.result.ok, true);

  const task = await executeAgentTool(env, 'manage_operations', {
    action: 'create_cleaning_task',
    propertyId: 'river',
    dueDate: '2027-01-02',
  });
  const taskId = (task.result.task as { id: string }).id;
  const tasked = await executeAgentTool(env, 'manage_operations', {
    action: 'update_task',
    id: taskId,
    assignee: 'April',
    paymentStatus: 'unpaid',
  });
  assert.equal((tasked.result.task as { assignee?: string }).assignee, 'April');
  const cancelled = await executeAgentTool(env, 'manage_operations', { action: 'cancel_task', id: taskId });
  assert.equal((cancelled.result.task as { status?: string }).status, 'cancelled');
});
