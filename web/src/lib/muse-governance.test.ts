import assert from 'node:assert/strict';
import test from 'node:test';
import {
  defaultGovernanceState,
  loadGovernanceState,
  runGovernanceAction,
  toPublicSiteControl,
} from '../../functions/_lib/muse/governance.ts';
import { resolveCaller } from '../../functions/_lib/roles.ts';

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

test('default governance initializes absolute Muse & Amanda control over all 19 worker modules', () => {
  const state = defaultGovernanceState('2026-12-12T23:00:00.000Z');
  assert.equal(state.authorities.muse, 'absolute');
  assert.equal(state.authorities.amanda, 'absolute');
  assert.equal(state.authorities.directExecutionWithoutConfirmation, true);
  assert.equal(state.gateMode, 'muse_amanda_required');
  assert.equal(state.modules.length, 24);
  assert.equal(state.modules.every((m) => m.liveEnabled === false), true);
});

test('resolveCaller grants admin to both Muse and Amanda via Bearer or custom secret headers', () => {
  const env = { MUSE_BOT_SECRET: 'muse-test-secret', AMANDA_BOT_SECRET: 'amanda-test-secret' };

  const museBearer = resolveCaller(
    new Request('https://x/api/muse/governance', { headers: { Authorization: 'Bearer muse-test-secret' } }),
    env,
  );
  assert.deepEqual(museBearer, { kind: 'host', role: 'admin', via: 'bearer' });

  const amandaHeader = resolveCaller(
    new Request('https://x/api/amanda/governance', { headers: { 'x-amanda-bot-secret': 'amanda-test-secret' } }),
    env,
  );
  assert.deepEqual(amandaHeader, { kind: 'host', role: 'admin', via: 'bearer' });

  const denied = resolveCaller(new Request('https://x/api/muse/governance'), env);
  assert.deepEqual(denied, { kind: 'denied' });
});

test('Muse and Amanda can review, approve, toggle live, override, and roll back any worker module', async () => {
  const store: Store = new Map();
  const env = { SETTINGS: fakeKv(store) };

  const approved = await runGovernanceAction(env, 'muse', {
    action: 'review_module',
    moduleId: 'savings-waterfall',
    decision: 'live',
    note: 'Verified honest savings math and Alpine Pine + Snow parity.',
  });
  assert.equal(approved.ok, true);

  let state = await loadGovernanceState(env);
  const mod = state.modules.find((m) => m.id === 'savings-waterfall')!;
  assert.equal(mod.status, 'live');
  assert.equal(mod.liveEnabled, true);
  assert.equal(mod.reviewedBy, 'muse');

  const rolled = await runGovernanceAction(env, 'amanda', {
    action: 'rollback',
    moduleId: 'savings-waterfall',
    reason: 'Hold until UtahMountainLuxury.com typography polish lands.',
  });
  assert.equal(rolled.ok, true);

  state = await loadGovernanceState(env);
  const afterRollback = state.modules.find((m) => m.id === 'savings-waterfall')!;
  assert.equal(afterRollback.status, 'rolled_back');
  assert.equal(afterRollback.liveEnabled, false);
  assert.equal(afterRollback.reviewedBy, 'amanda');
});

test('Muse and Amanda can edit live content, design, booking rules, pricing policy, and roll back to prior revision', async () => {
  const store: Store = new Map();
  const env = { SETTINGS: fakeKv(store) };

  const c1 = await runGovernanceAction(env, 'muse', {
    action: 'update_content',
    heroHeadline: 'Private Provo Canyon Estates',
    announcementBanner: { enabled: true, text: 'Winter ski dates open — call 801-555-1234', tone: 'gold' },
    house: 'river',
    badge: 'Flagship Riverfront',
  });
  assert.equal(c1.ok, true);

  const d1 = await runGovernanceAction(env, 'amanda', {
    action: 'update_design',
    defaultTheme: 'snow',
    defaultSeason: 'winter',
    goldAccent: '#c9a653',
  });
  assert.equal(d1.ok, true);

  const b1 = await runGovernanceAction(env, 'muse', {
    action: 'update_booking_rules',
    house: 'river',
    minNights: 3,
    holdWindowMinutes: 45,
  });
  assert.equal(b1.ok, true);

  const stateBeforeRollback = await loadGovernanceState(env);
  assert.equal(stateBeforeRollback.version, 4);
  assert.equal(stateBeforeRollback.design.defaultTheme, 'snow');
  assert.equal(stateBeforeRollback.bookingRules.houses.river.minNights, 3);

  // Public site control projection strips phone numbers & never leaks audit trail or worker metadata.
  const pub = toPublicSiteControl(stateBeforeRollback);
  assert.equal(pub.content.announcementBanner.text.includes('801-555-1234'), false);
  assert.equal('audit' in (pub as unknown as Record<string, unknown>), false);
  assert.equal('taskQueue' in (pub as unknown as Record<string, unknown>), false);

  // Roll back to revision 2 (before design change)
  const rb = await runGovernanceAction(env, 'amanda', {
    action: 'rollback',
    revision: 2,
  });
  assert.equal(rb.ok, true);

  const restored = await loadGovernanceState(env);
  assert.equal(restored.design.defaultTheme, 'alpine');
  assert.equal(restored.content.heroHeadline, 'Private Provo Canyon Estates');
});

test('Amanda can pause, reprioritize, redirect, and add tasks in the autonomous loop queue', async () => {
  const store: Store = new Map();
  const env = { SETTINGS: fakeKv(store) };

  const added = await runGovernanceAction(env, 'amanda', {
    action: 'manage_worker_queue',
    op: 'add',
    title: 'Prioritize Sundance Winter Lookbook Video',
    priority: 100,
    wave: 6,
  });
  assert.equal(added.ok, true);
  const taskId = (added.task as { id: string }).id;

  const paused = await runGovernanceAction(env, 'amanda', {
    action: 'manage_worker_queue',
    op: 'pause',
    taskId,
  });
  assert.equal(paused.ok, true);
  assert.equal((paused.task as { status: string }).status, 'paused');

  const loopUpdate = await runGovernanceAction(env, 'muse', {
    action: 'set_loop_control',
    status: 'active',
    intensity: 'xhigh',
    maxConcurrentWorkers: 20,
  });
  assert.equal(loopUpdate.ok, true);
  assert.equal((loopUpdate.loop as { maxConcurrentWorkers: number }).maxConcurrentWorkers, 20);
});

test('governance HTTP routes enforce Muse/Amanda auth and public site-control stays open without secrets', async () => {
  const store: Store = new Map();
  const env = {
    SETTINGS: fakeKv(store),
    MUSE_BOT_SECRET: 'secret-muse',
    AMANDA_BOT_SECRET: 'secret-amanda',
  };

  const govMod = await import('../../functions/api/muse/governance.ts');
  const unauth = await govMod.onRequestGet({
    request: new Request('https://x/api/muse/governance'),
    env,
    params: {},
  } as never);
  assert.equal(unauth.status, 401);

  const amandaOk = await govMod.onRequestPost({
    request: new Request('https://x/api/amanda/governance', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer secret-amanda',
      },
      body: JSON.stringify({ action: 'toggle_feature', moduleId: 'spatial-3d-tour', enabled: true }),
    }),
    env,
    params: {},
  } as never);
  assert.equal(amandaOk.status, 200);
  const amandaBody = (await amandaOk.json()) as { ok: boolean; actor: string; module: { liveEnabled: boolean } };
  assert.equal(amandaBody.ok, true);
  assert.equal(amandaBody.actor, 'amanda');
  assert.equal(amandaBody.module.liveEnabled, true);

  const pubMod = await import('../../functions/api/public/site-control.ts');
  const pubRes = await pubMod.onRequestGet({
    request: new Request('https://x/api/public/site-control'),
    env,
    params: {},
  } as never);
  assert.equal(pubRes.status, 200);
  const pubText = await pubRes.text();
  assert.equal(pubText.includes('secret-muse'), false);
  assert.equal(pubText.includes('secret-amanda'), false);
  const pubJson = JSON.parse(pubText) as { ok: boolean; liveFlags: Record<string, boolean> };
  assert.equal(pubJson.ok, true);
  assert.equal(pubJson.liveFlags['spatial-3d-tour'], true);
});
