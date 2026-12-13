import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import type { SettingsEnv } from '../../functions/_lib/kv.ts';
import {
  buildOAuthAuthorizeUrl,
  completeOAuthCallback,
  createOrUpdateConnector,
  executeConnectorAction,
  listConnectorEvents,
  listConnectors,
  processInboundWebhook,
  renderTemplate,
  saveConnectorCredential,
  setConnectorMode,
  validateConnectorBaseUrl,
} from '../../functions/_lib/connectors.ts';
import { CONNECTOR_TEMPLATES } from './connector-types.ts';

function fakeKv(store: Map<string, string>) {
  return {
    async get(key: string) {
      return store.get(key) ?? null;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function testEnv(extra: Record<string, string> = {}) {
  return {
    ...extra,
    SETTINGS: fakeKv(new Map()),
  } as SettingsEnv & Record<string, string>;
}

function hmacHex(secret: string, body: string): string {
  return createHmac('sha256', secret).update(body).digest('hex');
}

function jsonKeys(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) jsonKeys(item, found);
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      found.add(key);
      jsonKeys(child, found);
    }
  }
  return found;
}

const SECRET_KEYS = ['apiKey', 'bearerToken', 'basicPassword', 'oauthClientSecret', 'oauthAccessToken', 'oauthRefreshToken', 'webhookHmacSecret', 'webhookToken', 'client_secret'];

test('a custom connector cannot write to Hospitable outside the rate publisher', async () => {
  const env = testEnv();
  const created = await createOrUpdateConnector(env, {
    name: 'Calendar', templateId: 'custom', category: 'custom', authType: 'none',
    baseUrl: 'https://public.api.hospitable.com/v2',
    actions: [{ id: 'write', name: 'Write', description: 'Edit rates', method: 'PUT', pathTemplate: '/calendar' }],
  });
  assert.ok(created.ok);
  const id = created.connector.id;
  assert.ok((await setConnectorMode(env, id, 'live')).ok);
  let calls = 0;
  const result = await executeConnectorAction(env, { connectorId: id, actionId: 'write' }, {
    fetchImpl: async () => { calls++; return new Response(); },
  });
  assert.equal(calls, 0);
  assert.equal(result.ok, false);
  assert.match(result.error ?? '', /read-only/);
});

test('a custom connector is added by configuration and sandbox does not call out', async () => {
  assert.equal(CONNECTOR_TEMPLATES.length, 15);
  assert.equal(renderTemplate('Hello {{name}}', { name: 'Nora' }), 'Hello Nora');
  assert.equal(renderTemplate('{{constructor.name}}', {}).includes('Function'), false);

  const env = testEnv();
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    throw new Error('sandbox must not fetch');
  };
  const created = await createOrUpdateConnector(env, {
    name: 'Lodge lock',
    description: 'Front door',
    templateId: 'custom',
    category: 'custom',
    baseUrl: 'https://locks.example.com',
    authType: 'api_key',
    apiKeyHeader: 'X-API-Key',
    actions: [{
      id: 'unlock',
      name: 'Unlock',
      description: 'Unlock a door',
      method: 'POST',
      pathTemplate: '/doors/{{doorId}}/unlock',
      bodyTemplate: { doorId: '{{doorId}}' },
      sandboxMockResponse: { unlocked: true },
    }],
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const blocked = await executeConnectorAction(env, {
    connectorId: created.connector.id,
    actionId: 'unlock',
    params: { doorId: 'front' },
    forceSandbox: true,
  }, { fetchImpl });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.wouldSend?.hasAuth, false);
  assert.equal(calls, 0);

  const saved = await saveConnectorCredential(env, created.connector.id, { apiKey: 'sk_live_supersecret8f2a' });
  assert.equal(saved.ok, true);
  const result = await executeConnectorAction(env, {
    connectorId: created.connector.id,
    actionId: 'unlock',
    params: { doorId: 'front' },
    forceSandbox: true,
  }, { fetchImpl });
  assert.equal(calls, 0);
  assert.equal(result.ok, true);
  assert.equal(result.sandbox, true);
  assert.equal(result.wouldSend?.method, 'POST');
  assert.equal(result.wouldSend?.url, 'https://locks.example.com/doors/front/unlock');
  assert.equal(result.wouldSend?.hasAuth, true);
  assert.deepEqual(result.response, { unlocked: true });
  assert.deepEqual(result.renderedBody, { doorId: 'front' });

  const live = await setConnectorMode(env, created.connector.id, 'live');
  assert.equal(live.ok, true);
  const stillDry = await executeConnectorAction(env, {
    connectorId: created.connector.id,
    actionId: 'unlock',
    params: { doorId: 'front' },
    forceSandbox: true,
  }, { fetchImpl });
  assert.equal(stillDry.sandbox, true);
  assert.equal(calls, 0);

  const echoed = await executeConnectorAction(env, {
    connectorId: created.connector.id,
    actionId: 'unlock',
    params: { doorId: 'front' },
    forceSandbox: false,
  }, {
    fetchImpl: async (_url, init) => {
      calls += 1;
      assert.equal(init.headers['X-API-Key'], 'sk_live_supersecret8f2a');
      return new Response(JSON.stringify({ echoed: init.headers['X-API-Key'] }), { status: 200 });
    },
  });
  assert.equal(calls, 1);
  assert.equal(echoed.sandbox, false);
  assert.equal(echoed.ok, true);
  assert.equal(JSON.stringify(echoed).includes('sk_live_supersecret8f2a'), false);
  assert.equal(JSON.stringify(await listConnectors(env)).includes('sk_live_supersecret8f2a'), false);
});

test('listConnectors masks api keys, oauth secrets, hmac secrets, and env values', async () => {
  const env = testEnv({ SEAM_API_KEY: 'seam_live_secret_zzzz' });
  const vault = await createOrUpdateConnector(env, {
    name: 'Vaulted',
    templateId: 'custom',
    baseUrl: 'https://vault.example.com',
    authType: 'api_key',
    actions: [{ id: 'ping', name: 'Ping', description: 'Ping', method: 'GET', pathTemplate: '/ping' }],
  });
  assert.equal(vault.ok, true);
  if (!vault.ok) return;
  await saveConnectorCredential(env, vault.connector.id, {
    apiKey: 'sk_live_supersecret8f2a',
    oauthClientSecret: 'oauth-secret-never-list',
    oauthRefreshToken: 'refresh-secret-value',
    webhookHmacSecret: 'hmac-secret-value',
  });

  const bound = await createOrUpdateConnector(env, {
    name: 'Bound',
    templateId: 'seam',
    baseUrl: 'https://connect.getseam.com',
  });
  assert.equal(bound.ok, true);
  if (!bound.ok) return;
  await saveConnectorCredential(env, bound.connector.id, { envName: 'env:SEAM_API_KEY' });

  const listed = await listConnectors(env);
  const blob = JSON.stringify(listed);
  for (const secret of ['sk_live_supersecret8f2a', 'oauth-secret-never-list', 'refresh-secret-value', 'hmac-secret-value', 'seam_live_secret_zzzz']) {
    assert.equal(blob.includes(secret), false, secret);
  }
  const keys = jsonKeys(listed);
  for (const key of SECRET_KEYS) assert.equal(keys.has(key), false, key);
  const vaulted = listed.find((row) => row.id === vault.connector.id);
  const envBound = listed.find((row) => row.id === bound.connector.id);
  assert.equal(vaulted?.credential.configured, true);
  assert.equal(vaulted?.credential.maskedHint, '••••8f2a');
  assert.equal(vaulted?.webhookAuth.maskedHint, '••••alue');
  assert.equal(envBound?.credential.configured, true);
  assert.equal(envBound?.credential.source, 'env');
  assert.equal(envBound?.credential.envName, 'SEAM_API_KEY');
  assert.equal(envBound?.credential.maskedHint, '••••zzzz');
});

test('base URLs reject metadata addresses, file URLs, and public HTTP', () => {
  const blocked = [
    'http://169.254.169.254/latest/meta-data',
    'https://169.254.169.254/',
    'https://2852039166/latest/meta-data',
    'http://[::ffff:169.254.169.254]/',
    'https://metadata.google.internal/',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'ftp://example.com/file',
    'not a url',
    '',
    'http://example.com',
    'http://127.0.0.1:8123',
  ];
  for (const url of blocked) {
    const result = validateConnectorBaseUrl(url);
    assert.equal(result.ok, false, url);
  }
  const metadata = validateConnectorBaseUrl('https://169.254.169.254/', { allowLocalDev: true });
  assert.equal(metadata.ok, false);
  if (!metadata.ok) assert.match(metadata.error, /link-local|metadata/i);
  const fileUrl = validateConnectorBaseUrl('file:///etc/passwd');
  assert.equal(fileUrl.ok, false);
  if (!fileUrl.ok) assert.match(fileUrl.error, /scheme/i);
  const local = validateConnectorBaseUrl('http://127.0.0.1:8123', { allowLocalDev: true });
  assert.equal(local.ok, true);
  if (local.ok) assert.equal(local.url, 'http://127.0.0.1:8123');
  const lan = validateConnectorBaseUrl('http://192.168.1.20', { allowLocalDev: true });
  assert.equal(lan.ok, true);
  const seam = validateConnectorBaseUrl('https://connect.getseam.com');
  assert.equal(seam.ok, true);
  assert.equal(validateConnectorBaseUrl('http://example.com', { allowLocalDev: true }).ok, false);
});

test('inbound webhooks accept a raw HMAC and reject tampered or missing signatures', async () => {
  const env = testEnv();
  const created = await createOrUpdateConnector(env, {
    name: 'Hooks',
    templateId: 'custom',
    baseUrl: 'https://hooks.example.com',
    authType: 'webhook_hmac',
    mode: 'live',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const secret = 'hmac-secret-value';
  await saveConnectorCredential(env, created.connector.id, { webhookHmacSecret: secret, webhookToken: 'shared-webhook-token' });

  const raw = '{ "event" : "lock.unlocked" }';
  const signature = `sha256=${hmacHex(secret, raw)}`;
  const headers = (extra: Record<string, string>) => new Headers(extra);
  const accepted = await processInboundWebhook(env, {
    connectorId: created.connector.id,
    rawBody: raw,
    headers: headers({ 'X-UML-Signature': signature, 'X-UML-Sandbox': 'true' }),
  });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.sandbox, true);
  const events = await listConnectorEvents(env);
  assert.equal(events.length, 1);
  assert.equal(events[0]?.verified, true);
  assert.equal(JSON.stringify(events).includes(secret), false);

  const tampered = await processInboundWebhook(env, {
    connectorId: created.connector.id,
    rawBody: '{ "event" : "lock.locked" }',
    headers: headers({ 'X-UML-Signature': signature }),
  });
  assert.equal(tampered.status, 401);

  const missing = await processInboundWebhook(env, {
    connectorId: created.connector.id,
    rawBody: raw,
    headers: headers({}),
  });
  assert.equal(missing.status, 401);

  const badJson = await processInboundWebhook(env, {
    connectorId: created.connector.id,
    rawBody: 'not-json',
    headers: headers({ 'X-Hub-Signature-256': `sha256=${hmacHex(secret, 'not-json')}` }),
  });
  assert.equal(badJson.status, 400);

  const unknown = await processInboundWebhook(env, {
    connectorId: 'missing-connector',
    rawBody: raw,
    headers: headers({ 'X-UML-Signature': signature }),
  });
  assert.equal(unknown.status, 404);

  const tokenOk = await processInboundWebhook(env, {
    connectorId: created.connector.id,
    rawBody: '{"event":"token"}',
    headers: headers({ 'X-UML-Webhook-Token': 'shared-webhook-token' }),
  });
  assert.equal(tokenOk.status, 200);
  const tokenBad = await processInboundWebhook(env, {
    connectorId: created.connector.id,
    rawBody: '{"event":"token"}',
    headers: headers({ 'X-Webhook-Token': 'shared-webhook-nope' }),
  });
  assert.equal(tokenBad.status, 401);

  const route = (await import('../../functions/api/webhooks/connector/[id].ts')) as {
    onRequestPost: (ctx: { request: Request; env: SettingsEnv; params: { id: string } }) => Promise<Response>;
  };
  const url = `https://wilhite-portfolio.pages.dev/api/webhooks/connector/${created.connector.id}`;
  const posted = await route.onRequestPost({
    request: new Request(url, { method: 'POST', headers: { 'X-UML-Signature': signature }, body: raw }),
    env,
    params: { id: created.connector.id },
  });
  assert.equal(posted.status, 200);
  const refused = await route.onRequestPost({
    request: new Request(url, { method: 'POST', body: raw }),
    env,
    params: { id: created.connector.id },
  });
  assert.equal(refused.status, 401);
  const missingConnector = await route.onRequestPost({
    request: new Request('https://wilhite-portfolio.pages.dev/api/webhooks/connector/nope', {
      method: 'POST',
      headers: { 'X-UML-Signature': signature },
      body: raw,
    }),
    env,
    params: { id: 'nope' },
  });
  assert.equal(missingConnector.status, 404);

  for (let index = 0; index < 101; index += 1) {
    const body = JSON.stringify({ event: 'tick', n: index });
    const result = await processInboundWebhook(env, {
      connectorId: created.connector.id,
      rawBody: body,
      headers: headers({ 'X-UML-Signature': `sha256=${hmacHex(secret, body)}` }),
    });
    assert.equal(result.status, 200);
  }
  const capped = await listConnectorEvents(env);
  assert.equal(capped.length, 100);
});

test('OAuth authorize URLs carry a CSRF state and reject a forged or replayed state', async () => {
  const env = testEnv();
  const created = await createOrUpdateConnector(env, {
    name: 'House calendar',
    templateId: 'google-calendar',
    baseUrl: 'https://www.googleapis.com',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  await saveConnectorCredential(env, created.connector.id, {
    oauthClientId: 'client-id-public',
    oauthClientSecret: 'oauth-secret-never-list',
  });
  const redirectUri = 'https://wilhite-portfolio.pages.dev/?umlConnector=calendar';
  const started = await buildOAuthAuthorizeUrl(env, { connectorId: created.connector.id, redirectUri });
  assert.equal(started.ok, true);
  if (!started.ok) return;
  const url = new URL(started.url);
  assert.equal(url.searchParams.get('state'), started.state);
  assert.equal(url.searchParams.get('client_id'), 'client-id-public');
  assert.equal(started.url.includes('oauth-secret-never-list'), false);
  const blockedRedirect = await buildOAuthAuthorizeUrl(env, {
    connectorId: created.connector.id,
    redirectUri: 'http://169.254.169.254/callback',
  });
  assert.equal(blockedRedirect.ok, false);

  let calls = 0;
  const forged = await completeOAuthCallback(env, {
    connectorId: created.connector.id,
    code: 'auth-code',
    state: 'forged-state',
    redirectUri,
  }, {
    fetchImpl: async () => {
      calls += 1;
      throw new Error('forged state must not exchange a code');
    },
  });
  assert.equal(forged.ok, false);
  assert.equal(calls, 0);

  const finished = await completeOAuthCallback(env, {
    connectorId: created.connector.id,
    code: 'auth-code',
    state: started.state,
    redirectUri,
  }, {
    fetchImpl: async () => {
      calls += 1;
      return new Response(JSON.stringify({
        access_token: 'ya29.secret-access',
        refresh_token: 'refresh-secret-value',
        expires_in: 3600,
      }), { status: 200 });
    },
  });
  assert.equal(finished.ok, true);
  assert.equal(calls, 1);
  if (!finished.ok) return;
  const blob = JSON.stringify({ finished: finished.connector, listed: await listConnectors(env) });
  for (const secret of ['oauth-secret-never-list', 'ya29.secret-access', 'refresh-secret-value']) {
    assert.equal(blob.includes(secret), false, secret);
  }
  assert.equal(finished.connector.credential.configured, true);

  const replay = await completeOAuthCallback(env, {
    connectorId: created.connector.id,
    code: 'auth-code',
    state: started.state,
    redirectUri,
  }, {
    fetchImpl: async () => {
      calls += 1;
      throw new Error('a used state must not exchange again');
    },
  });
  assert.equal(replay.ok, false);
  assert.equal(calls, 1);
});

test('creating a connector rejects a metadata base URL', async () => {
  const env = testEnv();
  const created = await createOrUpdateConnector(env, {
    name: 'Metadata',
    templateId: 'custom',
    baseUrl: 'http://169.254.169.254/latest',
    allowInsecureHttp: true,
  });
  assert.equal(created.ok, false);
  if (!created.ok) assert.match(created.error, /link-local|metadata/i);
  assert.equal((await listConnectors(env)).length, 0);
});
