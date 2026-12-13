import { hostDenied, hostOnly } from '../../_lib/auth';
import {
  buildOAuthAuthorizeUrl,
  completeOAuthCallback,
  createOrUpdateConnector,
  deleteConnector,
  listConnectorEvents,
  listConnectors,
  saveConnectorCredential,
  setConnectorMode,
  toggleConnectorEnabled,
} from '../../_lib/connectors';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import type { SettingsEnv } from '../../_lib/kv';
import { StorageReadError } from '../../_lib/kv-json';
import { refuseReadOnly } from '../../_lib/roles';
import { CONNECTOR_TEMPLATES } from '../../../src/lib/connector-types';
import type {
  ConnectorActionConfig,
  ConnectorAuthType,
  ConnectorCategory,
  ConnectorCredentialInput,
  ConnectorDraft,
  ConnectorMode,
  ConnectorOAuthConfig,
} from '../../../src/lib/connector-types';

type Env = SettingsEnv;

const NO_STORE = { 'Cache-Control': 'no-store' };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function storageFailure(request: Request, err: unknown): Response | null {
  if (err instanceof StorageReadError) {
    return corsJson(request, { error: 'Saved connectors could not be read. Nothing was written.' }, 503, NO_STORE);
  }
  return null;
}

function fail(request: Request, error: string): Response {
  const status = error === 'Unknown connector.' ? 404 : /not available/i.test(error) ? 503 : 400;
  return corsJson(request, { error }, status, NO_STORE);
}

function credentialOf(value: unknown): ConnectorCredentialInput | undefined {
  if (!isRecord(value)) return undefined;
  const out: ConnectorCredentialInput = {};
  const keys = [
    'apiKey',
    'bearerToken',
    'basicUser',
    'basicPassword',
    'oauthClientId',
    'oauthClientSecret',
    'oauthRefreshToken',
    'oauthAccessToken',
    'webhookHmacSecret',
    'webhookToken',
    'envName',
  ] as const;
  for (const key of keys) {
    if (typeof value[key] === 'string') out[key] = value[key];
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function oauthConfig(value: unknown): ConnectorOAuthConfig | undefined {
  if (!isRecord(value) || typeof value.authorizeUrl !== 'string' || typeof value.tokenUrl !== 'string') return undefined;
  const extra = isRecord(value.extraParams) ? value.extraParams : undefined;
  const extraParams: Record<string, string> = {};
  if (extra) {
    for (const [key, item] of Object.entries(extra)) {
      if (typeof item === 'string') extraParams[key] = item;
    }
  }
  return {
    authorizeUrl: value.authorizeUrl,
    tokenUrl: value.tokenUrl,
    scopes: Array.isArray(value.scopes) ? value.scopes.filter((scope): scope is string => typeof scope === 'string') : [],
    extraParams: Object.keys(extraParams).length > 0 ? extraParams : undefined,
  };
}

function draftFrom(body: Record<string, unknown>, id?: string): ConnectorDraft {
  return {
    id,
    name: typeof body.name === 'string' ? body.name : undefined,
    description: typeof body.description === 'string' ? body.description : undefined,
    category: typeof body.category === 'string' ? (body.category as ConnectorCategory) : undefined,
    templateId: typeof body.templateId === 'string' ? body.templateId : undefined,
    enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
    mode: typeof body.mode === 'string' ? (body.mode as ConnectorMode) : undefined,
    baseUrl: typeof body.baseUrl === 'string' ? body.baseUrl : undefined,
    authType: typeof body.authType === 'string' ? (body.authType as ConnectorAuthType) : undefined,
    apiKeyHeader: typeof body.apiKeyHeader === 'string' ? body.apiKeyHeader : undefined,
    apiKeyPrefix: typeof body.apiKeyPrefix === 'string' ? body.apiKeyPrefix : undefined,
    actions: Array.isArray(body.actions) ? (body.actions as ConnectorActionConfig[]) : undefined,
    allowInsecureHttp: typeof body.allowInsecureHttp === 'boolean' ? body.allowInsecureHttp : undefined,
    oauth: oauthConfig(body.oauth),
  };
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  try {
    const [connectors, events] = await Promise.all([listConnectors(env), listConnectorEvents(env)]);
    return corsJson(request, { connectors, templates: CONNECTOR_TEMPLATES, events }, 200, NO_STORE);
  } catch (err) {
    return storageFailure(request, err) ?? corsJson(request, { error: 'The connector list could not be read.' }, 500, NO_STORE);
  }
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;
  try {
    const created = await createOrUpdateConnector(env, draftFrom(read.body));
    if (!created.ok) return fail(request, created.error);
    const credential = credentialOf(read.body.credential);
    if (!credential) return corsJson(request, { connector: created.connector }, 201, NO_STORE);
    const saved = await saveConnectorCredential(env, created.connector.id, credential);
    if (!saved.ok) return fail(request, saved.error);
    return corsJson(request, { connector: saved.connector }, 201, NO_STORE);
  } catch (err) {
    return storageFailure(request, err) ?? corsJson(request, { error: 'The connector could not be saved.' }, 500, NO_STORE);
  }
};

export const onRequestPatch: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;
  const id = typeof read.body.id === 'string' ? read.body.id.trim() : '';
  if (!id) return corsJson(request, { error: 'Connector id is required.' }, 400, NO_STORE);
  try {
    let connector = null as Awaited<ReturnType<typeof listConnectors>>[number] | null;
    const configKeys = ['name', 'description', 'category', 'templateId', 'baseUrl', 'authType', 'apiKeyHeader', 'apiKeyPrefix', 'actions', 'allowInsecureHttp'];
    const hasConfig = configKeys.some((key) => read.body[key] !== undefined) || oauthConfig(read.body.oauth) !== undefined;
    if (hasConfig) {
      const updated = await createOrUpdateConnector(env, draftFrom(read.body, id));
      if (!updated.ok) return fail(request, updated.error);
      connector = updated.connector;
    }
    if (typeof read.body.enabled === 'boolean') {
      const updated = await toggleConnectorEnabled(env, id, read.body.enabled);
      if (!updated.ok) return fail(request, updated.error);
      connector = updated.connector;
    }
    if (read.body.mode === 'sandbox' || read.body.mode === 'live') {
      const updated = await setConnectorMode(env, id, read.body.mode);
      if (!updated.ok) return fail(request, updated.error);
      connector = updated.connector;
    }
    const credential = credentialOf(read.body.credential);
    if (credential) {
      const saved = await saveConnectorCredential(env, id, credential);
      if (!saved.ok) return fail(request, saved.error);
      connector = saved.connector;
    }
    const oauth = isRecord(read.body.oauth) ? read.body.oauth : undefined;
    if (oauth?.action === 'start') {
      const redirectUri = typeof oauth.redirectUri === 'string' ? oauth.redirectUri : '';
      const started = await buildOAuthAuthorizeUrl(env, { connectorId: id, redirectUri });
      if (!started.ok) return fail(request, started.error);
      return corsJson(request, { ok: true, authorizeUrl: started.url, state: started.state, connector }, 200, NO_STORE);
    }
    if (oauth?.action === 'callback') {
      const finished = await completeOAuthCallback(env, {
        connectorId: id,
        code: typeof oauth.code === 'string' ? oauth.code : '',
        state: typeof oauth.state === 'string' ? oauth.state : '',
        redirectUri: typeof oauth.redirectUri === 'string' ? oauth.redirectUri : '',
      });
      if (!finished.ok) return fail(request, finished.error);
      return corsJson(request, { ok: true, connector: finished.connector }, 200, NO_STORE);
    }
    if (!connector) return corsJson(request, { error: 'Nothing on this connector was changed.' }, 400, NO_STORE);
    return corsJson(request, { connector }, 200, NO_STORE);
  } catch (err) {
    return storageFailure(request, err) ?? corsJson(request, { error: 'The connector could not be updated.' }, 500, NO_STORE);
  }
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const fromQuery = new URL(request.url).searchParams.get('id')?.trim() ?? '';
  let id = fromQuery;
  if (!id) {
    const read = await readJsonBody<{ id?: string }>(request);
    if (!read.ok) return read.response;
    id = read.body.id?.trim() ?? '';
  }
  if (!id) return corsJson(request, { error: 'Connector id is required.' }, 400, NO_STORE);
  try {
    const deleted = await deleteConnector(env, id);
    if (!deleted.ok) return fail(request, deleted.error);
    return corsJson(request, { deleted: true, id: deleted.id }, 200, NO_STORE);
  } catch (err) {
    return storageFailure(request, err) ?? corsJson(request, { error: 'The connector could not be removed.' }, 500, NO_STORE);
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
