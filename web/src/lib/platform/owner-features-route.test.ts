import assert from 'node:assert/strict';
import test from 'node:test';
import { signSession } from '../../../functions/_lib/email-session.ts';
import { kvPut } from '../../../functions/_lib/kv-json.ts';
import {
  KV_GOVERNANCE,
  KV_GOVERNANCE_HISTORY,
  defaultGovernanceState,
  loadGovernanceHistory,
  loadGovernanceState,
  runGovernanceAction,
  toPublicSiteControl,
} from '../../../functions/_lib/muse/governance.ts';
import { onRequestGet, onRequestOptions, onRequestPost } from '../../../functions/api/platform/features.ts';
import { onRequestGet as publicGet } from '../../../functions/api/public/site-control.ts';

const PASSWORD = 'suite-password';
const URL = 'https://wilhite-portfolio.pages.dev/api/platform/features';

function memory() {
  const store = new Map<string, string>();
  const env = {
    SETTINGS: {
      async get(key: string) {
        return store.get(key) ?? null;
      },
      async put(key: string, value: string) {
        store.set(key, value);
      },
    },
  };
  return { store, env };
}

function cookie(password = PASSWORD) {
  return `wpm_auth=${btoa(`wpm:${password}`).replace(/=+$/, '')}`;
}

function ctx(env: unknown, request: Request) {
  return { request, env, params: {} } as never;
}

async function json(res: Response) {
  return (await res.json()) as Record<string, unknown>;
}

test('options, anonymous, unconfigured, partner, vendor, cleaner, and bot bearer are refused', async () => {
  const open = await onRequestOptions(ctx({}, new Request(URL, { method: 'OPTIONS' })));
  assert.equal(open.status, 204);

  const { store, env } = memory();
  const unconfigured = await onRequestGet(ctx(env, new Request(URL)));
  assert.equal(unconfigured.status, 401);
  assert.equal((await json(unconfigured)).code, 'not-configured');

  const locked = { ...env, DASHBOARD_PASSWORD: PASSWORD };
  const anonymous = await onRequestPost(
    ctx(
      locked,
      new Request(URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'spatial-3d-tour', enabled: true, expectedVersion: 1 }),
      }),
    ),
  );
  assert.equal(anonymous.status, 401);
  assert.equal((await json(anonymous)).code, 'sign-in');

  const secret = 'session-secret-16';
  const roleEnv = {
    ...env,
    SESSION_SECRET: secret,
    ALLOWED_EMAILS: 'todd@example.com,vendor@example.com,clean@example.com',
    ROLE_EMAILS: 'owner=todd@example.com;vendor=vendor@example.com;cleaner=clean@example.com',
  };
  for (const [address, code] of [
    ['todd@example.com', 'read-only'],
    ['vendor@example.com', 'nonadmin'],
    ['clean@example.com', 'nonadmin'],
  ] as const) {
    const session = `wpm_auth=${signSession(address, secret)}`;
    const get = await onRequestGet(ctx(roleEnv, new Request(URL, { headers: { Cookie: session } })));
    assert.equal(get.status, 403, address);
    assert.equal((await json(get)).code, code, address);
    const post = await onRequestPost(
      ctx(
        roleEnv,
        new Request(URL, {
          method: 'POST',
          headers: { Cookie: session, 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: 'spatial-3d-tour', enabled: true, expectedVersion: 1 }),
        }),
      ),
    );
    assert.equal(post.status, 403, address);
  }

  const bearer = await onRequestPost(
    ctx(
      { ...locked, MUSE_BOT_SECRET: 'secret-muse' },
      new Request(URL, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer secret-muse',
          Cookie: cookie(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: 'spatial-3d-tour', enabled: true, expectedVersion: 1 }),
      }),
    ),
  );
  assert.equal(bearer.status, 403);
  const bearerText = await bearer.text();
  assert.equal((JSON.parse(bearerText) as { code: string }).code, 'bot-bearer');
  assert.equal(bearer.headers.get('Cache-Control'), 'no-store');
  assert.equal(store.size, 0);
  assert.equal(bearerText.includes('secret-muse'), false);
});

test('a signed-in host admin toggles one feature both ways and the public site reads it back', async () => {
  const { env } = memory();
  const host = { ...env, DASHBOARD_PASSWORD: PASSWORD };
  const headers = { Cookie: cookie(), 'Content-Type': 'application/json' };

  const listed = await onRequestGet(ctx(host, new Request(URL, { headers: { Cookie: cookie() } })));
  assert.equal(listed.status, 200);
  assert.equal(listed.headers.get('Cache-Control'), 'no-store');
  const listText = await listed.text();
  assert.equal(listText.includes('workerId'), false);
  assert.equal(listText.includes('taskQueue'), false);
  assert.equal(listText.includes('secret'), false);
  const list = JSON.parse(listText) as {
    version: number;
    features: Array<{ id: string; audience: string; storedEnabled: boolean; label: string }>;
    counts: { total: number; guest: number; owner: number; savedEnabled: number };
  };
  assert.equal(list.version, 1);
  assert.equal(list.features.length, 24);
  assert.deepEqual(list.counts, { total: 24, guest: 17, owner: 7, savedEnabled: 0 });
  assert.equal(list.features.every((row) => row.audience === 'guest' || row.audience === 'owner'), true);
  assert.equal(list.features.every((row) => row.storedEnabled === false), true);

  const content = await runGovernanceAction(host, 'muse', {
    action: 'update_content',
    heroHeadline: 'Private canyon light',
  });
  assert.equal(content.ok, true);
  const design = await runGovernanceAction(host, 'amanda', {
    action: 'update_design',
    defaultTheme: 'snow',
  });
  assert.equal(design.ok, true);

  const on = await onRequestPost(
    ctx(
      host,
      new Request(URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: 'spatial-3d-tour', enabled: true, expectedVersion: 3 }),
      }),
    ),
  );
  assert.equal(on.status, 200);
  const onBody = await json(on);
  assert.equal(onBody.confirmation, 'pending');
  assert.equal(onBody.actor, 'host');
  assert.equal(onBody.version, 4);
  assert.equal(JSON.stringify(onBody).includes('workerId'), false);

  const pubOn = await publicGet(ctx(host, new Request('https://wilhite-portfolio.pages.dev/api/public/site-control')));
  const pubOnBody = (await pubOn.json()) as { ok: boolean; liveFlags: Record<string, boolean> };
  assert.equal(pubOnBody.ok, true);
  assert.equal(pubOnBody.liveFlags['spatial-3d-tour'], true);
  assert.equal(pubOnBody.liveFlags['savings-waterfall'], false);
  assert.equal(pubOnBody.liveFlags['master-control-side-1'], false);

  const historyBeforeStale = (await loadGovernanceHistory(host)).length;
  const stale = await onRequestPost(
    ctx(
      host,
      new Request(URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: 'spatial-3d-tour', enabled: false, expectedVersion: 3 }),
      }),
    ),
  );
  assert.equal(stale.status, 409);
  assert.equal((await json(stale)).code, 'stale');
  assert.equal((await loadGovernanceHistory(host)).length, historyBeforeStale);
  const stillOn = await loadGovernanceState(host);
  assert.equal(stillOn.version, 4);
  assert.equal(stillOn.modules.find((row) => row.id === 'spatial-3d-tour')?.liveEnabled, true);
  assert.equal(stillOn.updatedBy, 'host');
  assert.equal(stillOn.audit[0]?.actor, 'host');
  assert.equal(stillOn.audit[0]?.action, 'toggle_feature');

  const off = await onRequestPost(
    ctx(
      host,
      new Request(URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: 'spatial-3d-tour', enabled: false, expectedVersion: 4 }),
      }),
    ),
  );
  assert.equal(off.status, 200);
  assert.equal((await json(off)).version, 5);
  const pubOff = await publicGet(ctx(host, new Request('https://wilhite-portfolio.pages.dev/api/public/site-control?fresh=1')));
  const pubOffBody = (await pubOff.json()) as { liveFlags: Record<string, boolean> };
  assert.equal(pubOffBody.liveFlags['spatial-3d-tour'], false);

  const saved = await loadGovernanceState(host);
  const baseline = defaultGovernanceState();
  assert.equal(saved.content.heroHeadline, 'Private canyon light');
  assert.equal(saved.design.defaultTheme, 'snow');
  assert.deepEqual(saved.loop, baseline.loop);
  assert.deepEqual(saved.pricingPolicy, baseline.pricingPolicy);
  assert.equal(saved.taskQueue.length, baseline.taskQueue.length);
  assert.equal(saved.gateMode, baseline.gateMode);
  const waterfall = saved.modules.find((row) => row.id === 'savings-waterfall');
  assert.equal(waterfall?.liveEnabled, false);
  assert.equal(waterfall?.status, 'pending_review');
  assert.equal(waterfall?.reviewedBy, undefined);
  const tour = saved.modules.find((row) => row.id === 'spatial-3d-tour');
  assert.equal(tour?.liveEnabled, false);
  assert.equal(tour?.status, 'disabled');
  assert.equal(tour?.reviewedBy, 'host');
  assert.deepEqual(tour?.targetFiles, defaultGovernanceState().modules[0]?.targetFiles);
  const prior = (await loadGovernanceHistory(host))[0];
  assert.equal(prior?.state.content.heroHeadline, 'Private canyon light');
  assert.equal(prior?.state.modules.find((row) => row.id === 'spatial-3d-tour')?.liveEnabled, true);

  for (const body of [
    { ids: ['spatial-3d-tour'], enabled: true, expectedVersion: 5 },
    { enableAll: true, expectedVersion: 5 },
    { id: 'spatial-3d-tour', moduleId: 'guest-pwa-side-2', enabled: true, expectedVersion: 5 },
    { id: 'spatial-3d-tour', enabled: 'yes', expectedVersion: 5 },
    { id: 'spatial-3d-tour', enabled: true },
    { id: 'not-a-feature', enabled: true, expectedVersion: 5, registerIfMissing: true, name: 'Extra' },
  ]) {
    const refused = await onRequestPost(
      ctx(host, new Request(URL, { method: 'POST', headers, body: JSON.stringify(body) })),
    );
    assert.equal(refused.status, 400, JSON.stringify(body));
  }
  assert.equal((await loadGovernanceState(host)).version, 5);
  assert.equal((await loadGovernanceState(host)).modules.length, 24);

  const bad = await onRequestPost(ctx(host, new Request(URL, { method: 'POST', headers, body: '{' })));
  assert.equal(bad.status, 400);
});

test('an emailed host admin can toggle, and an unknown or unstored id is refused', async () => {
  const { env } = memory();
  const secret = 'session-secret-16';
  const session = `wpm_auth=${signSession('host@example.com', secret)}`;
  const host = {
    ...env,
    SESSION_SECRET: secret,
    ALLOWED_EMAILS: 'host@example.com',
  };
  const headers = { Cookie: session, 'Content-Type': 'application/json' };
  const on = await onRequestPost(
    ctx(
      host,
      new Request(URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({ moduleId: 'guest-pwa-side-2', enabled: true, expectedVersion: 1 }),
      }),
    ),
  );
  assert.equal(on.status, 200);
  const pub = await publicGet(ctx(host, new Request('https://wilhite-portfolio.pages.dev/api/public/site-control')));
  assert.equal(((await pub.json()) as { liveFlags: Record<string, boolean> }).liveFlags['guest-pwa-side-2'], true);
  const off = await onRequestPost(
    ctx(
      host,
      new Request(URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: 'guest-pwa-side-2', enabled: false, expectedVersion: 2 }),
      }),
    ),
  );
  assert.equal(off.status, 200);
  const pubOff = await publicGet(ctx(host, new Request('https://wilhite-portfolio.pages.dev/api/public/site-control?fresh=2')));
  assert.equal(((await pubOff.json()) as { liveFlags: Record<string, boolean> }).liveFlags['guest-pwa-side-2'], false);

  const customEnv = memory().env;
  const state = defaultGovernanceState('2026-12-13T00:00:00.000Z');
  state.modules.push({
    ...state.modules[0]!,
    id: 'custom-extra',
    name: 'Custom extra',
    liveEnabled: false,
    status: 'building',
  });
  await kvPut(customEnv, KV_GOVERNANCE, state);
  const customHost = { ...customEnv, DASHBOARD_PASSWORD: PASSWORD };
  const refused = await onRequestPost(
    ctx(
      customHost,
      new Request(URL, {
        method: 'POST',
        headers: { Cookie: cookie(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'custom-extra', enabled: true, expectedVersion: 1, registerIfMissing: true }),
      }),
    ),
  );
  assert.equal(refused.status, 400);
  const after = await loadGovernanceState(customHost);
  assert.equal(after.modules.length, 25);
  assert.equal(after.modules.find((row) => row.id === 'custom-extra')?.liveEnabled, false);
  assert.equal(after.version, 1);
  assert.equal((await loadGovernanceHistory(customHost)).length, 0);
  assert.equal(customEnv.SETTINGS && (await customEnv.SETTINGS.get(KV_GOVERNANCE_HISTORY)), null);
});

test('a missing settings binding does not pretend the defaults were saved', async () => {
  const res = await onRequestGet(
    ctx({ DASHBOARD_PASSWORD: PASSWORD }, new Request(URL, { headers: { Cookie: cookie() } })),
  );
  assert.equal(res.status, 503);
  assert.equal((await json(res)).code, 'unavailable');
});

test('a warm public reader sees another isolate promote a feature after a cached miss', async () => {
  const { env } = memory();
  const request = new Request('https://wilhite-portfolio.pages.dev/api/public/site-control');
  const read = async () => (await publicGet(ctx(env, request))).json() as Promise<{
    version: number; liveFlags: Record<string, boolean>;
  }>;
  assert.equal((await read()).version, 1);
  const writer = { SETTINGS: env.SETTINGS };
  const change = { action: 'toggle_feature', moduleId: 'availability-heatmap', enabled: true, expectedVersion: 1 };
  assert.equal((await runGovernanceAction(writer, 'host', change)).ok, true);
  const next = await read();
  assert.equal(next.version, 2);
  assert.equal(next.liveFlags['availability-heatmap'], true);
  assert.equal((await runGovernanceAction(env, 'host', change)).code, 'stale');
});

test('all 24 switches independently promote and disable without restarting the loop', async () => {
  const host = { ...memory().env, DASHBOARD_PASSWORD: PASSWORD };
  const initial = defaultGovernanceState();
  assert.equal(initial.loop.status, 'paused');
  let expectedVersion = initial.version;
  for (const { id } of initial.modules) {
    for (const enabled of [true, false]) {
      const res = await onRequestPost(ctx(host, new Request(URL, {
        method: 'POST', headers: { Cookie: cookie(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, enabled, expectedVersion }),
      })));
      assert.equal(res.status, 200, id);
      const state = await loadGovernanceState(host);
      assert.equal(state.version, ++expectedVersion);
      assert.deepEqual(state.loop, initial.loop);
      const { liveFlags } = toPublicSiteControl(state);
      assert.deepEqual(Object.keys(liveFlags).filter((key) => liveFlags[key]), enabled ? [id] : []);
    }
  }
});

test('an older registry keeps saved settings, restores missing switches off and never promotes unfinished work', async () => {
  const { env } = memory();
  const saved = defaultGovernanceState();
  saved.version = 20;
  saved.content.heroHeadline = 'Owner copy';
  const missing = saved.modules.pop()!;
  Object.assign(saved.modules[0]!, { status: 'live', liveEnabled: true });
  Object.assign(saved.modules[1]!, { status: 'pending_review', liveEnabled: true });
  await kvPut(env, KV_GOVERNANCE, saved);
  const loaded = await loadGovernanceState(env);
  const { liveFlags } = toPublicSiteControl(loaded);
  assert.equal(loaded.version, 20);
  assert.equal(loaded.content.heroHeadline, 'Owner copy');
  assert.equal(liveFlags[missing.id], false);
  assert.equal(liveFlags[saved.modules[0]!.id], true);
  assert.equal(liveFlags[saved.modules[1]!.id], false);
});
