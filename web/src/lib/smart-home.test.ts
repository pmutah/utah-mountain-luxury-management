import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequestGet as hostDevices } from '../../functions/api/smart-home/devices.ts';
import { onRequestGet as guestDevices } from '../../functions/api/stay-guide/[token]/devices.ts';
import {
  SMART_AUDIT_KEY,
  SMART_DEVICES_KEY,
  assertGuestCanControlDevice,
  deleteSmartDevice,
  executeSmartCommand,
  filterDevicesForGuestStay,
  guestStayAccess,
  listSmartAudit,
  listSmartDevices,
  providerConnectivity,
  runPropertyScene,
  seedDefaultDevicesIfEmpty,
  upsertSmartDevice,
  type SmartHomeEnv,
} from '../../functions/_lib/smart-home.ts';
import { riverScopesFromStayUnits, STR_SCENES, type GuestStayAccess } from './smart-home-types.ts';

function memory() {
  const store: Record<string, string> = {};
  const env = {
    SETTINGS: {
      get: async (key: string) => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null),
      put: async (key: string, value: string) => {
        store[key] = value;
      },
    },
  };
  return { env: env as unknown as SmartHomeEnv, store };
}

const garageStay: GuestStayAccess = { unlocked: true, propertyId: 'river', units: ['garage'] };
const ranchStay: GuestStayAccess = { unlocked: true, propertyId: 'ranch' };

test('starter catalog covers all three houses and every River wing', async () => {
  const { env } = memory();
  const first = await seedDefaultDevicesIfEmpty(env);
  const second = await seedDefaultDevicesIfEmpty(env);
  assert.equal(second.length, first.length);
  const keys = new Set(first.map((device) => `${device.propertyId}:${device.unitScope}`));
  for (const key of ['river:whole', 'river:main', 'river:rec', 'river:garage', 'ranch:whole', 'lindon:whole']) {
    assert.equal(keys.has(key), true, key);
  }
  for (const id of ['river-gate-lock', 'river-main-lock', 'river-rec-spa', 'river-garage-lock', 'ranch-lock', 'lindon-fireplace']) {
    assert.equal(first.some((device) => device.id === id), true, id);
  }
  for (const scene of ['pre_arrival_warmup', 'alpenglow_terrace', 'night_lockup', 'post_checkout_eco'] as const) {
    assert.equal(STR_SCENES.some((row) => row.id === scene), true);
  }
  assert.deepEqual(providerConnectivity(env).map((row) => row.configured), [false, false, false, false]);
});

test('registry creates, lists, and deletes a device', async () => {
  const { env } = memory();
  await seedDefaultDevicesIfEmpty(env);
  const saved = await upsertSmartDevice(env, {
    name: 'Test sconce',
    propertyId: 'lindon',
    category: 'light',
    provider: 'home_assistant',
    externalId: 'light.test_sconce',
    guestControllable: true,
    allowedGuestActions: ['turn_on', 'turn_off'],
    doorCode: '4821',
    wifiPassword: 'cabin-wifi-do-not-leak',
    token: 'super-secret-seam-key',
  });
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  const listed = await listSmartDevices(env);
  assert.equal(listed.some((device) => device.id === saved.device.id), true);
  const blob = JSON.stringify(saved.device);
  assert.equal(blob.includes('4821'), false);
  assert.equal(blob.includes('cabin-wifi-do-not-leak'), false);
  assert.equal(blob.includes('super-secret-seam-key'), false);
  assert.equal('doorCode' in saved.device, false);
  assert.equal('wifiPassword' in saved.device, false);
  const removed = await deleteSmartDevice(env, saved.device.id);
  assert.equal(removed.deleted, true);
  assert.equal((await listSmartDevices(env)).some((device) => device.id === saved.device.id), false);
});

test('a Garage Suite guest cannot see or run Main Lodge or Rec Wing controls', async () => {
  const { env } = memory();
  const devices = await seedDefaultDevicesIfEmpty(env);
  const visible = filterDevicesForGuestStay(devices, garageStay);
  assert.ok(visible.length > 0);
  assert.ok(visible.every((device) => device.unitScope === 'garage'));
  assert.equal(visible.some((device) => device.unitScope === 'main' || device.unitScope === 'rec' || device.unitScope === 'whole'), false);
  const main = devices.find((device) => device.id === 'river-main-lock');
  const rec = devices.find((device) => device.id === 'river-rec-lock');
  assert.ok(main && rec);
  assert.equal(assertGuestCanControlDevice(main, garageStay, 'unlock').ok, false);
  assert.equal(assertGuestCanControlDevice(rec, garageStay, 'unlock').ok, false);
  const denied = await executeSmartCommand(env, { deviceId: main.id, action: 'unlock' }, { actor: 'guest', stay: garageStay });
  assert.equal(denied.ok, false);
  assert.equal(denied.executed, false);
  const scene = await runPropertyScene(env, 'river', 'night_lockup', { actor: 'guest', stay: garageStay });
  assert.equal(scene.executed, false);
  for (const row of scene.sceneResults ?? []) {
    const device = devices.find((item) => item.id === row.deviceId);
    assert.equal(device?.unitScope, 'garage');
    assert.notEqual(row.deviceId, 'river-main-lock');
    assert.notEqual(row.deviceId, 'river-rec-lock');
  }
  const warmup = await runPropertyScene(env, 'river', 'pre_arrival_warmup', { actor: 'guest', stay: garageStay });
  assert.equal(warmup.ok, false);
  assert.equal(warmup.executed, false);
});

test('a Ranch guest cannot touch the River House', async () => {
  const { env } = memory();
  const devices = await seedDefaultDevicesIfEmpty(env);
  const visible = filterDevicesForGuestStay(devices, ranchStay);
  assert.ok(visible.length > 0);
  assert.ok(visible.every((device) => device.propertyId === 'ranch'));
  const river = devices.find((device) => device.id === 'river-main-lock');
  assert.ok(river);
  const denied = await executeSmartCommand(env, { deviceId: river.id, action: 'lock' }, { actor: 'guest', stay: ranchStay });
  assert.equal(denied.ok, false);
  assert.equal(denied.executed, false);
  assert.equal(denied.status.includes('River'), false);
});

test('a whole-house River stay still cannot use host-only building controls', async () => {
  const { env } = memory();
  const devices = await seedDefaultDevicesIfEmpty(env);
  const visible = filterDevicesForGuestStay(devices, { unlocked: true, propertyId: 'river' });
  assert.equal(visible.some((device) => device.id === 'river-main-lock'), true);
  assert.equal(visible.some((device) => device.id === 'river-garage-lock'), true);
  assert.equal(visible.some((device) => device.id === 'river-gate-lock'), false);
  assert.ok(visible.every((device) => device.guestControllable));
});

test('controls stay closed before the check-in window', async () => {
  const { env } = memory();
  const devices = await seedDefaultDevicesIfEmpty(env);
  const early: GuestStayAccess = { unlocked: false, propertyId: 'river', units: ['garage'] };
  assert.equal(filterDevicesForGuestStay(devices, early).length, 0);
  const result = await executeSmartCommand(env, { deviceId: 'river-garage-lock', action: 'unlock' }, { actor: 'guest', stay: early });
  assert.equal(result.executed, false);
  assert.equal(result.ok, false);
  assert.match(result.status, /check-in|not open/i);
});

test('thermostat and spa targets clamp to a safe range', async () => {
  const { env } = memory();
  await seedDefaultDevicesIfEmpty(env);
  const low = await executeSmartCommand(env, { deviceId: 'ranch-thermostat', action: 'set_temperature', value: 40 }, { actor: 'host' });
  const high = await executeSmartCommand(env, { deviceId: 'ranch-thermostat', action: 'set_temperature', value: 99 }, { actor: 'host' });
  assert.equal(low.executed, false);
  assert.equal(low.connectionStatus, 'not_connected');
  assert.equal(low.applied?.temperatureF, 55);
  assert.equal(high.applied?.temperatureF, 80);
  const spaLow = await executeSmartCommand(env, { deviceId: 'ranch-spa', action: 'set_spa_temp', value: 70 }, { actor: 'host' });
  const spaHigh = await executeSmartCommand(env, { deviceId: 'river-rec-spa', action: 'set_spa_temp', value: 110 }, { actor: 'host' });
  assert.equal(spaLow.applied?.spaTempF, 80);
  assert.equal(spaHigh.applied?.spaTempF, 104);
  assert.equal(spaLow.connectionStatus, 'not_connected');
  assert.match(spaLow.status, /not changed/i);
});

test('missing provider keys do not call the network or claim a change', async () => {
  const { env } = memory();
  await seedDefaultDevicesIfEmpty(env);
  let calls = 0;
  const previous = globalThis.fetch;
  globalThis.fetch = async () => {
    calls += 1;
    throw new Error('fetch should not run');
  };
  try {
    const locked = await executeSmartCommand(env, { deviceId: 'river-garage-lock', action: 'lock' }, { actor: 'host' });
    const scene = await runPropertyScene(env, 'ranch', 'night_lockup', { actor: 'host' });
    const preview = await executeSmartCommand(env, { deviceId: 'river-garage-lock', action: 'lock', dryRun: true }, { actor: 'host' });
    assert.equal(calls, 0);
    assert.equal(locked.executed, false);
    assert.equal(locked.connectionStatus, 'not_connected');
    assert.match(locked.status, /not locked/i);
    assert.equal(scene.executed, false);
    assert.equal(scene.connectionStatus, 'not_connected');
    assert.equal(preview.connectionStatus, 'preview');
    assert.equal(preview.executed, false);
    assert.doesNotMatch(preview.status, /was locked/i);
  } finally {
    globalThis.fetch = previous;
  }
});

test('live answers and the audit log never carry tokens or door codes', async () => {
  const { env, store } = memory();
  const secret = 'seam-token-SHOULD-NOT-LEAK';
  env.SEAM_API_KEY = secret;
  env.HOME_ASSISTANT_TOKEN = 'ha-token-SHOULD-NOT-LEAK';
  env.SMARTTHINGS_PAT = 'st-pat-SHOULD-NOT-LEAK';
  env.TUYA_CLIENT_SECRET = 'tuya-secret-SHOULD-NOT-LEAK';
  await seedDefaultDevicesIfEmpty(env);
  const previous = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    ok: true,
    doorCode: '4821',
    wifiPassword: 'cabin-wifi-do-not-leak',
    token: secret,
    device: { properties: { online: true, locked: true } },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  try {
    const result = await executeSmartCommand(env, { deviceId: 'river-garage-lock', action: 'lock' }, { actor: 'host' });
    assert.equal(result.executed, true);
    assert.equal(result.connectionStatus, 'connected');
    const audit = await listSmartAudit(env);
    const blob = JSON.stringify({ result, audit, devices: await listSmartDevices(env), store });
    for (const hidden of [secret, 'ha-token-SHOULD-NOT-LEAK', 'st-pat-SHOULD-NOT-LEAK', 'tuya-secret-SHOULD-NOT-LEAK', '4821', 'cabin-wifi-do-not-leak', 'doorCode', 'wifiPassword']) {
      assert.equal(blob.includes(hidden), false, hidden);
    }
    assert.equal(store[SMART_DEVICES_KEY]?.includes(secret) ?? false, false);
    assert.equal(store[SMART_AUDIT_KEY]?.includes(secret) ?? false, false);
  } finally {
    globalThis.fetch = previous;
  }
});

test('reservation part names map onto River wings and unknown parts match nothing', () => {
  assert.deepEqual(riverScopesFromStayUnits(['garage-suite']), ['garage']);
  assert.deepEqual(riverScopesFromStayUnits(['recreation-wing', 'main-lodge']), ['rec', 'main']);
  const mapped = guestStayAccess({
    unlocked: true,
    propertyId: 'river',
    units: ['garage-suite'],
    reservationFound: true,
  });
  assert.equal('error' in mapped, false);
  if ('error' in mapped) return;
  assert.deepEqual(mapped.units, ['garage']);
  const missing = guestStayAccess({ unlocked: true, propertyId: 'river', reservationFound: false });
  assert.equal('error' in missing, false);
  if ('error' in missing) return;
  assert.deepEqual(missing.units, []);
});

test('host and guest device routes refuse a stranger and a bad link', async () => {
  const { env } = memory();
  const host = await hostDevices({
    request: new Request('https://wilhite-portfolio.pages.dev/api/smart-home/devices'),
    env,
    params: {},
  } as never);
  assert.equal(host.status, 401);
  const guest = await guestDevices({
    request: new Request('https://wilhite-portfolio.pages.dev/api/stay-guide/nope/devices'),
    env,
    params: { token: 'nope' },
  } as never);
  assert.equal(guest.status, 404);
});
