/**
 * Universal connector engine.
 *
 * Connectors are configuration. A new app is a saved row, not a new route.
 * Credentials live under `uml:connectorSecrets` and are never copied onto the
 * registry that `listConnectors` returns. Sandbox execution returns before any
 * `fetch`, so a dry run cannot reach a live vendor.
 */

import { kvGet, kvPut, newId } from './kv-json';
import type { SettingsEnv } from './kv';
import {
  connectorTemplateById,
  isConnectorAuthType,
  isConnectorCategory,
  isConnectorMode,
  type ConnectorActionConfig,
  type ConnectorAuthType,
  type ConnectorConfig,
  type ConnectorCredentialInput,
  type ConnectorCredentialStatus,
  type ConnectorDraft,
  type ConnectorHttpMethod,
  type ConnectorOAuthConfig,
  type ConnectorTestResult,
  type InboundWebhookLog,
  type OAuthSessionState,
} from '../../src/lib/connector-types';

export const CONNECTOR_KV = {
  connectors: 'uml:connectors',
  secrets: 'uml:connectorSecrets',
  events: 'uml:connectorEvents',
  oauth: 'uml:connectorOauth',
} as const;

const MAX_EVENTS = 100;
const HOSPITABLE_HOST = new URL(connectorTemplateById('hospitable')!.defaultBaseUrl).hostname;

function isHospitable(url: URL): boolean {
  return url.hostname.replace(/\.$/, '') === HOSPITABLE_HOST;
}

const MAX_BODY = 262_144;
const OAUTH_TTL_MS = 10 * 60 * 1000;
const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;
const METHODS = new Set<ConnectorHttpMethod>(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const DROPPED_HEADERS = new Set(['authorization', 'proxy-authorization', 'cookie', 'set-cookie', 'host', 'content-length', 'transfer-encoding', 'connection']);
const BANNED_KEY_HEADERS = new Set(['cookie', 'set-cookie', 'host', 'content-length', 'transfer-encoding', 'connection']);
const BLOCKED_ENV = /^(DASHBOARD_PASSWORD|SESSION_SECRET|MUSE_BOT_SECRET|AMANDA_BOT_SECRET|CRON_SECRET|NORA_BOT_SECRET)$/;
const BLOCKED_HOSTS = new Set(['metadata.google.internal', 'metadata.goog', 'metadata', 'instance-data']);

type SecretBundle = {
  apiKey?: string;
  bearerToken?: string;
  basicUser?: string;
  basicPassword?: string;
  oauthClientId?: string;
  oauthClientSecret?: string;
  oauthRefreshToken?: string;
  oauthAccessToken?: string;
  oauthExpiresAt?: string;
  webhookHmacSecret?: string;
  webhookToken?: string;
  envName?: string;
};

type StoredConnector = {
  id: string;
  name: string;
  description: string;
  category: ConnectorConfig['category'];
  templateId: string;
  enabled: boolean;
  mode: ConnectorConfig['mode'];
  baseUrl: string;
  authType: ConnectorAuthType;
  apiKeyHeader?: string;
  apiKeyPrefix?: string;
  actions: ConnectorActionConfig[];
  allowInsecureHttp: boolean;
  oauth?: ConnectorOAuthConfig;
  createdAt: string;
  updatedAt: string;
  lastSuccessAt: string | null;
  lastError: string | null;
};

export type ConnectorResult =
  | { ok: true; connector: ConnectorConfig }
  | { ok: false; error: string };

export type ConnectorIo = {
  fetchImpl?: (url: string, init: OutboundInit) => Promise<Response>;
};

type OutboundInit = {
  method: string;
  headers: Record<string, string>;
  body?: string;
  redirect: 'manual';
  signal: AbortSignal;
};

type UrlCheck = { ok: true; url: string } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function placeholder(): RegExp {
  return /\{\{\s*([A-Za-z_][A-Za-z0-9_.]*)\s*\}\}/g;
}

function lookup(params: Record<string, unknown>, path: string): unknown {
  let current: unknown = params;
  for (const part of path.split('.')) {
    if (part === '__proto__' || part === 'prototype' || part === 'constructor') return undefined;
    if (!isRecord(current) || !Object.prototype.hasOwnProperty.call(current, part)) return undefined;
    current = current[part];
  }
  return current;
}

function stringify(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
  try {
    return JSON.stringify(value) ?? '';
  } catch {
    return '';
  }
}

/** One-pass `{{key}}` replacement. Missing keys stay put. Prototype paths do not resolve. */
export function renderTemplate(template: string, params: Record<string, unknown>): string {
  if (typeof template !== 'string') return '';
  return template.replace(placeholder(), (raw, key: string) => {
    const value = lookup(params, key);
    if (value === undefined || value === null) return raw;
    const text = stringify(value);
    if (text.length > 8000) return raw;
    return text;
  });
}

function renderEncoded(template: string, params: Record<string, unknown>, missing: string[]): string {
  return template.replace(placeholder(), (raw, key: string) => {
    const value = lookup(params, key);
    if (value === undefined || value === null) {
      missing.push(key);
      return raw;
    }
    const text = stringify(value);
    if (text.length > 2000) {
      missing.push(key);
      return raw;
    }
    return encodeURIComponent(text);
  });
}

function renderNode(value: unknown, params: Record<string, unknown>): unknown {
  if (typeof value === 'string') return renderTemplate(value, params);
  if (Array.isArray(value)) return value.map((item) => renderNode(item, params));
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    out[key] = renderNode(child, params);
  }
  return out;
}

function unresolved(value: unknown, found: string[] = []): string[] {
  if (typeof value === 'string') {
    for (const match of value.matchAll(placeholder())) found.push(match[1] ?? match[0]);
    return found;
  }
  if (Array.isArray(value)) {
    for (const item of value) unresolved(item, found);
    return found;
  }
  if (isRecord(value)) {
    for (const child of Object.values(value)) unresolved(child, found);
  }
  return found;
}

function ipv4FromHost(host: string): number | null {
  const mapped = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (mapped?.[1] && mapped[2]) {
    const hi = Number.parseInt(mapped[1], 16);
    const lo = Number.parseInt(mapped[2], 16);
    return ((hi >> 8) & 255) * 16777216 + (hi & 255) * 65536 + ((lo >> 8) & 255) * 256 + (lo & 255);
  }
  const dotted = host.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
  const candidate = dotted?.[1] ?? host;
  const parts = candidate.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = value * 256 + octet;
  }
  return value;
}

function isLinkLocal(ip: number): boolean {
  const a = Math.floor(ip / 16777216);
  const b = Math.floor(ip / 65536) % 256;
  return a === 169 && b === 254;
}

function isLocalDevHost(hostname: string, ip: number | null): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host === '::1') return true;
  if (ip === null) return false;
  const a = Math.floor(ip / 16777216);
  const b = Math.floor(ip / 65536) % 256;
  if (a === 127 || a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

/**
 * HTTPS only, except an explicit local-dev opt-in.
 * `file:`, metadata `169.254.169.254` (and the rest of link-local), and
 * malformed URLs never pass — the opt-in does not cover them.
 */
export function validateConnectorBaseUrl(raw: string, options?: { allowLocalDev?: boolean }): UrlCheck {
  return validateOutboundUrl(raw, { allowLocalDev: options?.allowLocalDev === true, allowQuery: false });
}

function validateOutboundUrl(raw: string, options: { allowLocalDev: boolean; allowQuery: boolean }): UrlCheck {
  const text = raw.trim();
  if (!text) return { ok: false, error: 'That URL is not valid.' };
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, error: 'That URL is not valid.' };
  }
  if (url.username || url.password) return { ok: false, error: 'URLs with embedded credentials are not allowed.' };
  if (!options.allowQuery && (url.search || url.hash)) return { ok: false, error: 'A base URL cannot include a query or a hash.' };
  if (url.hash) return { ok: false, error: 'That URL is not valid.' };
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { ok: false, error: 'That URL scheme is not allowed.' };

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const ip = ipv4FromHost(host);
  if (
    host.startsWith('fe80:') ||
    BLOCKED_HOSTS.has(host) ||
    host.endsWith('.metadata.google.internal') ||
    host.includes('169.254.169.254') ||
    (ip !== null && (isLinkLocal(ip) || ip === 0))
  ) {
    return { ok: false, error: 'That URL is a link-local or metadata address.' };
  }
  if (url.protocol === 'http:' && !options.allowLocalDev) {
    return { ok: false, error: 'HTTP is only allowed for local development, and only when the connector opts in.' };
  }
  if (url.protocol === 'http:' && !isLocalDevHost(url.hostname, ip)) {
    return { ok: false, error: 'That HTTP host is not a local development address.' };
  }
  if (options.allowQuery) {
    return { ok: true, url: url.toString() };
  }
  const path = url.pathname === '/' ? '' : url.pathname.replace(/\/+$/, '');
  return { ok: true, url: `${url.origin}${path}` };
}

function joinUrl(base: string, path: string): URL {
  const url = new URL(base);
  const prefix = url.pathname.replace(/\/+$/, '');
  const suffix = path.startsWith('/') ? path : `/${path}`;
  url.pathname = `${prefix}${suffix}`.replace(/\/{2,}/g, '/');
  url.search = '';
  url.hash = '';
  return url;
}

function timingSafeEqual(expected: string, provided: string): boolean {
  const left = new TextEncoder().encode(expected);
  const right = new TextEncoder().encode(provided);
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) diff |= (left[index] ?? 0) ^ (right[index] ?? 0);
  return diff === 0;
}

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return toHex(buf);
}

async function signBytes(secret: string, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return new Uint8Array(mac);
}

function normalizeSignature(raw: string): string {
  let value = raw.trim().toLowerCase();
  if (value.startsWith('sha256=')) value = value.slice('sha256='.length).trim();
  return value;
}

function isHex(value: string): boolean {
  return value.length > 0 && value.length % 2 === 0 && /^[0-9a-f]+$/.test(value);
}

function maskHint(secret: string | null | undefined): string | null {
  const trimmed = secret?.trim() ?? '';
  if (!trimmed) return null;
  if (trimmed.length < 8) return '••••';
  return `••••${trimmed.slice(-4)}`;
}

function first(values: Array<string | undefined | null>): string | null {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return null;
}

function readEnvSecret(env: SettingsEnv, name: string | undefined): string | null {
  if (!name || !/^[A-Z][A-Z0-9_]{1,80}$/.test(name) || BLOCKED_ENV.test(name)) return null;
  const value = (env as unknown as Record<string, unknown>)[name];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function collectSecrets(bundle: SecretBundle | undefined, envValue: string | null): string[] {
  const values = [
    bundle?.apiKey,
    bundle?.bearerToken,
    bundle?.basicPassword,
    bundle?.oauthClientSecret,
    bundle?.oauthRefreshToken,
    bundle?.oauthAccessToken,
    bundle?.webhookHmacSecret,
    bundle?.webhookToken,
    envValue,
  ];
  const out: string[] = [];
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) out.push(trimmed);
  }
  return out;
}

function scrubString(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (!secret) continue;
    if (secret.length >= 8) {
      if (out.includes(secret)) out = out.split(secret).join('••••');
    } else if (out === secret) {
      out = '••••';
    }
  }
  return out;
}

function scrubValue(value: unknown, secrets: readonly string[]): unknown {
  if (typeof value === 'string') return scrubString(value, secrets);
  if (Array.isArray(value)) return value.map((item) => scrubValue(item, secrets));
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    out[key] = scrubValue(child, secrets);
  }
  return out;
}

function cloneJson<T>(value: T): T {
  if (value === undefined || value === null || typeof value !== 'object') return value;
  return structuredClone(value);
}

function credentialStatus(row: StoredConnector, bundle: SecretBundle | undefined, env: SettingsEnv): ConnectorCredentialStatus {
  const envValue = readEnvSecret(env, bundle?.envName);
  const vault = first([
    bundle?.oauthAccessToken,
    bundle?.apiKey,
    bundle?.bearerToken,
    bundle?.basicPassword,
    bundle?.oauthClientSecret,
  ]);
  if (vault) return { configured: true, maskedHint: maskHint(vault), source: 'vault' };
  if (bundle?.envName) {
    return { configured: Boolean(envValue), maskedHint: maskHint(envValue), source: 'env', envName: bundle.envName };
  }
  if (row.authType === 'none') return { configured: true, maskedHint: null, source: 'none' };
  return { configured: false, maskedHint: null, source: 'none' };
}

function webhookStatus(row: StoredConnector, bundle: SecretBundle | undefined, env: SettingsEnv): ConnectorCredentialStatus {
  const vault = first([bundle?.webhookHmacSecret, bundle?.webhookToken]);
  if (vault) return { configured: true, maskedHint: maskHint(vault), source: 'vault' };
  if (row.authType === 'webhook_hmac' && bundle?.envName) {
    const envValue = readEnvSecret(env, bundle.envName);
    return { configured: Boolean(envValue), maskedHint: maskHint(envValue), source: 'env', envName: bundle.envName };
  }
  return { configured: false, maskedHint: null, source: 'none' };
}

/** A fresh object. The secret bundle is an input to the mask, never a field. */
function toPublic(row: StoredConnector, bundle: SecretBundle | undefined, env: SettingsEnv): ConnectorConfig {
  const config: ConnectorConfig = {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    templateId: row.templateId,
    enabled: row.enabled,
    mode: row.mode,
    baseUrl: row.baseUrl,
    authType: row.authType,
    apiKeyHeader: row.apiKeyHeader,
    apiKeyPrefix: row.apiKeyPrefix,
    credential: credentialStatus(row, bundle, env),
    webhookAuth: webhookStatus(row, bundle, env),
    actions: row.actions.map((action) => ({
      id: action.id,
      name: action.name,
      description: action.description,
      method: action.method,
      pathTemplate: action.pathTemplate,
      queryTemplate: action.queryTemplate ? { ...action.queryTemplate } : undefined,
      bodyTemplate: cloneJson(action.bodyTemplate),
      headers: action.headers ? { ...action.headers } : undefined,
      sandboxMockResponse: cloneJson(action.sandboxMockResponse),
    })),
    allowInsecureHttp: row.allowInsecureHttp === true,
    oauth: row.oauth
      ? {
          authorizeUrl: row.oauth.authorizeUrl,
          tokenUrl: row.oauth.tokenUrl,
          scopes: [...row.oauth.scopes],
          extraParams: row.oauth.extraParams ? { ...row.oauth.extraParams } : undefined,
        }
      : undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastSuccessAt: row.lastSuccessAt ?? null,
    lastError: row.lastError ?? null,
  };
  return scrubValue(config, collectSecrets(bundle, readEnvSecret(env, bundle?.envName))) as ConnectorConfig;
}

function isStoredConnector(value: unknown): value is StoredConnector {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string' && typeof value.baseUrl === 'string' && Array.isArray(value.actions);
}

async function loadConnectors(env: SettingsEnv): Promise<StoredConnector[]> {
  const raw = await kvGet<unknown>(env, CONNECTOR_KV.connectors, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(isStoredConnector);
}

async function loadSecrets(env: SettingsEnv): Promise<Record<string, SecretBundle>> {
  const raw = await kvGet<unknown>(env, CONNECTOR_KV.secrets, {});
  if (!isRecord(raw)) return {};
  const out: Record<string, SecretBundle> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (isRecord(value)) out[key] = value as SecretBundle;
  }
  return out;
}

function isEvent(value: unknown): value is InboundWebhookLog {
  return isRecord(value) && typeof value.id === 'string' && typeof value.connectorId === 'string' && typeof value.receivedAt === 'string';
}

async function loadEvents(env: SettingsEnv): Promise<InboundWebhookLog[]> {
  const raw = await kvGet<unknown>(env, CONNECTOR_KV.events, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(isEvent);
}

function isOAuthState(value: unknown): value is OAuthSessionState {
  return isRecord(value)
    && typeof value.state === 'string'
    && typeof value.connectorId === 'string'
    && typeof value.redirectUri === 'string'
    && typeof value.createdAt === 'string'
    && typeof value.expiresAt === 'string';
}

async function loadOAuth(env: SettingsEnv): Promise<OAuthSessionState[]> {
  const raw = await kvGet<unknown>(env, CONNECTOR_KV.oauth, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(isOAuthState);
}

function storeMissing(): { ok: false; error: string } {
  return { ok: false, error: 'Connector storage is not available (KV SETTINGS binding missing).' };
}

async function requireRow(env: SettingsEnv, id: string): Promise<{ ok: true; row: StoredConnector } | { ok: false; error: string }> {
  if (!env.SETTINGS) return storeMissing();
  const trimmed = id.trim();
  if (!SAFE_ID.test(trimmed)) return { ok: false, error: 'Connector id is not valid.' };
  const row = (await loadConnectors(env)).find((item) => item.id === trimmed);
  if (!row) return { ok: false, error: 'Unknown connector.' };
  return { ok: true, row };
}

function sanitizeActions(actions: ConnectorActionConfig[]): { ok: true; actions: ConnectorActionConfig[] } | { ok: false; error: string } {
  if (!Array.isArray(actions) || actions.length === 0) return { ok: false, error: 'Add at least one action.' };
  if (actions.length > 30) return { ok: false, error: 'A connector can have at most 30 actions.' };
  const seen = new Set<string>();
  const clean: ConnectorActionConfig[] = [];
  for (const action of actions) {
    if (!isRecord(action)) return { ok: false, error: 'An action is not valid.' };
    const id = String(action.id ?? '').trim();
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || seen.has(id)) return { ok: false, error: 'Each action needs its own id.' };
    seen.add(id);
    const method = String(action.method ?? '').toUpperCase();
    if (!METHODS.has(method as ConnectorHttpMethod)) return { ok: false, error: 'An action method is not supported.' };
    const pathTemplate = String(action.pathTemplate ?? '').trim();
    if (!pathTemplate.startsWith('/') || pathTemplate.includes('://') || pathTemplate.length > 300 || /[\r\n]/.test(pathTemplate)) {
      return { ok: false, error: 'An action path has to start with / and stay on this API.' };
    }
    const name = String(action.name ?? '').trim().slice(0, 80);
    if (!name) return { ok: false, error: 'Each action needs a name.' };
    const headers: Record<string, string> = {};
    if (isRecord(action.headers)) {
      for (const [key, value] of Object.entries(action.headers)) {
        const header = key.trim();
        if (!header || DROPPED_HEADERS.has(header.toLowerCase()) || typeof value !== 'string') continue;
        const cleanValue = value.replace(/[\r\n]/g, '').slice(0, 200);
        if (cleanValue) headers[header] = cleanValue;
      }
    }
    let queryTemplate: Record<string, string> | undefined;
    if (isRecord(action.queryTemplate)) {
      queryTemplate = {};
      for (const [key, value] of Object.entries(action.queryTemplate)) {
        if (!/^[A-Za-z0-9_.-]{1,64}$/.test(key) || typeof value !== 'string') continue;
        queryTemplate[key] = value.slice(0, 300);
      }
    }
    clean.push({
      id,
      name,
      description: String(action.description ?? '').trim().slice(0, 240),
      method: method as ConnectorHttpMethod,
      pathTemplate,
      queryTemplate,
      bodyTemplate: cloneJson(action.bodyTemplate),
      headers: Object.keys(headers).length ? headers : undefined,
      sandboxMockResponse: cloneJson(action.sandboxMockResponse),
    });
  }
  return { ok: true, actions: clean };
}

function sanitizeOAuth(oauth: ConnectorOAuthConfig): { ok: true; oauth: ConnectorOAuthConfig } | { ok: false; error: string } {
  if (!isRecord(oauth)) return { ok: false, error: 'OAuth settings are not valid.' };
  const authorize = validateConnectorBaseUrl(String(oauth.authorizeUrl ?? ''));
  if (!authorize.ok) return { ok: false, error: `Authorize URL: ${authorize.error}` };
  const token = validateConnectorBaseUrl(String(oauth.tokenUrl ?? ''));
  if (!token.ok) return { ok: false, error: `Token URL: ${token.error}` };
  const scopes = Array.isArray(oauth.scopes)
    ? oauth.scopes.filter((scope): scope is string => typeof scope === 'string' && scope.length > 0 && scope.length < 200).slice(0, 20)
    : [];
  const extra: Record<string, string> = {};
  if (isRecord(oauth.extraParams)) {
    for (const [key, value] of Object.entries(oauth.extraParams)) {
      if (!/^[A-Za-z0-9_]{1,40}$/.test(key) || typeof value !== 'string') continue;
      if (value.length > 80 || /[\r\n]/.test(value)) continue;
      extra[key] = value;
    }
  }
  return {
    ok: true,
    oauth: {
      authorizeUrl: authorize.url,
      tokenUrl: token.url,
      scopes,
      extraParams: Object.keys(extra).length ? extra : undefined,
    },
  };
}

function cleanHeaderName(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? '';
  if (!trimmed || trimmed.length > 60 || /[\r\n]/.test(trimmed)) return undefined;
  if (BANNED_KEY_HEADERS.has(trimmed.toLowerCase())) return undefined;
  return trimmed;
}

function cleanPrefix(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const clean = value.replace(/[\r\n]/g, '').slice(0, 40);
  return clean.trim() ? clean : undefined;
}

export async function listConnectors(env: SettingsEnv): Promise<ConnectorConfig[]> {
  const secrets = await loadSecrets(env);
  const rows = await loadConnectors(env);
  return rows.map((row) => toPublic(row, secrets[row.id], env));
}

export async function listConnectorEvents(env: SettingsEnv, limit = MAX_EVENTS): Promise<InboundWebhookLog[]> {
  const secrets = await loadSecrets(env);
  const banned = Object.values(secrets).flatMap((bundle) => collectSecrets(bundle, readEnvSecret(env, bundle.envName)));
  const events = await loadEvents(env);
  const cap = Math.max(0, Math.min(limit, MAX_EVENTS));
  return events.slice(0, cap).map((event) => scrubValue(event, banned) as InboundWebhookLog);
}

export async function createOrUpdateConnector(env: SettingsEnv, draft: ConnectorDraft): Promise<ConnectorResult> {
  if (!env.SETTINGS) return storeMissing();
  const rows = await loadConnectors(env);
  const requestedId = draft.id?.trim();
  if (requestedId && !SAFE_ID.test(requestedId)) return { ok: false, error: 'Connector id is not valid.' };
  const existing = requestedId ? rows.find((row) => row.id === requestedId) : undefined;
  const templateId = draft.templateId?.trim() || existing?.templateId || 'custom';
  const template = connectorTemplateById(templateId);
  if (!template) return { ok: false, error: 'Unknown connector template.' };

  const name = (draft.name ?? existing?.name ?? '').trim();
  if (!name || name.length > 80) return { ok: false, error: 'Give the connector a name of 80 characters or fewer.' };
  const description = (draft.description ?? existing?.description ?? template.description).trim().slice(0, 400);
  const allowLocal = draft.allowInsecureHttp ?? existing?.allowInsecureHttp ?? false;
  const checked = validateConnectorBaseUrl((draft.baseUrl ?? existing?.baseUrl ?? template.defaultBaseUrl).trim(), {
    allowLocalDev: allowLocal === true,
  });
  if (!checked.ok) return { ok: false, error: checked.error };

  const authType = draft.authType ?? existing?.authType ?? template.authType;
  if (!isConnectorAuthType(authType)) return { ok: false, error: 'That auth type is not supported.' };
  const category = draft.category ?? existing?.category ?? template.category;
  if (!isConnectorCategory(category)) return { ok: false, error: 'That category is not supported.' };
  const mode = draft.mode ?? existing?.mode ?? 'sandbox';
  if (!isConnectorMode(mode)) return { ok: false, error: 'Mode must be sandbox or live.' };

  const actions = sanitizeActions(draft.actions ?? existing?.actions ?? [...template.actions]);
  if (!actions.ok) return actions;

  let oauth = existing?.oauth;
  if (draft.oauth) {
    const cleaned = sanitizeOAuth(draft.oauth);
    if (!cleaned.ok) return cleaned;
    oauth = cleaned.oauth;
  } else if (!existing && template.oauth) {
    const cleaned = sanitizeOAuth(template.oauth);
    if (!cleaned.ok) return cleaned;
    oauth = cleaned.oauth;
  }
  if (authType !== 'oauth2') oauth = undefined;
  if (authType === 'oauth2' && !oauth) return { ok: false, error: 'Add the OAuth authorize and token URLs.' };

  const now = new Date().toISOString();
  const row: StoredConnector = {
    id: existing?.id ?? requestedId ?? newId('conn'),
    name,
    description,
    category,
    templateId,
    enabled: typeof draft.enabled === 'boolean' ? draft.enabled : (existing?.enabled ?? true),
    mode,
    baseUrl: checked.url,
    authType,
    apiKeyHeader: cleanHeaderName(draft.apiKeyHeader ?? existing?.apiKeyHeader ?? template.apiKeyHeader),
    apiKeyPrefix: cleanPrefix(draft.apiKeyPrefix ?? existing?.apiKeyPrefix ?? template.apiKeyPrefix),
    actions: actions.actions,
    allowInsecureHttp: allowLocal === true,
    oauth,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    lastSuccessAt: existing?.lastSuccessAt ?? null,
    lastError: existing?.lastError ?? null,
  };
  const next = existing ? rows.map((item) => (item.id === row.id ? row : item)) : [...rows, row];
  await kvPut(env, CONNECTOR_KV.connectors, next);
  const secrets = await loadSecrets(env);
  return { ok: true, connector: toPublic(row, secrets[row.id], env) };
}

export async function deleteConnector(env: SettingsEnv, id: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const found = await requireRow(env, id);
  if (!found.ok) return found;
  const rows = await loadConnectors(env);
  await kvPut(env, CONNECTOR_KV.connectors, rows.filter((row) => row.id !== found.row.id));
  const secrets = await loadSecrets(env);
  if (secrets[found.row.id]) {
    const next = { ...secrets };
    delete next[found.row.id];
    await kvPut(env, CONNECTOR_KV.secrets, next);
  }
  const events = await loadEvents(env);
  await kvPut(env, CONNECTOR_KV.events, events.filter((event) => event.connectorId !== found.row.id));
  const states = await loadOAuth(env);
  await kvPut(env, CONNECTOR_KV.oauth, states.filter((state) => state.connectorId !== found.row.id));
  return { ok: true, id: found.row.id };
}

export async function toggleConnectorEnabled(env: SettingsEnv, id: string, enabled?: boolean): Promise<ConnectorResult> {
  const found = await requireRow(env, id);
  if (!found.ok) return found;
  return createOrUpdateConnector(env, { id: found.row.id, enabled: typeof enabled === 'boolean' ? enabled : !found.row.enabled });
}

export async function setConnectorMode(env: SettingsEnv, id: string, mode: ConnectorConfig['mode']): Promise<ConnectorResult> {
  if (!isConnectorMode(mode)) return { ok: false, error: 'Mode must be sandbox or live.' };
  const found = await requireRow(env, id);
  if (!found.ok) return found;
  return createOrUpdateConnector(env, { id: found.row.id, mode });
}

function writeSecret(bundle: SecretBundle, key: keyof SecretBundle, value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 4000 || /[\r\n]/.test(trimmed)) return 'A credential is empty, too long, or has a line break.';
  bundle[key] = trimmed;
  return null;
}

function normalizeEnvName(raw: string): { ok: true; name: string } | { ok: false; error: string } {
  const name = raw.trim().replace(/^env:/i, '').trim();
  if (!/^[A-Z][A-Z0-9_]{1,80}$/.test(name)) return { ok: false, error: 'An env binding must look like SEAM_API_KEY.' };
  if (BLOCKED_ENV.test(name)) return { ok: false, error: 'That variable is a dashboard secret and cannot be bound to a connector.' };
  return { ok: true, name };
}

export async function saveConnectorCredential(env: SettingsEnv, id: string, input: ConnectorCredentialInput): Promise<ConnectorResult> {
  const found = await requireRow(env, id);
  if (!found.ok) return found;
  if (!isRecord(input)) return { ok: false, error: 'Credential details have to be an object.' };
  const secrets = await loadSecrets(env);
  const bundle: SecretBundle = { ...(secrets[found.row.id] ?? {}) };
  const binding = typeof input.envName === 'string' && input.envName.trim().length > 0;
  if (binding) {
    const name = normalizeEnvName(input.envName ?? '');
    if (!name.ok) return name;
    bundle.envName = name.name;
    delete bundle.apiKey;
    delete bundle.bearerToken;
    delete bundle.basicPassword;
    delete bundle.oauthAccessToken;
  }
  const fields: Array<keyof SecretBundle> = [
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
  ];
  for (const field of fields) {
    if (binding && (field === 'apiKey' || field === 'bearerToken' || field === 'basicPassword' || field === 'oauthAccessToken')) continue;
    const problem = writeSecret(bundle, field, input[field as keyof ConnectorCredentialInput]);
    if (problem) return { ok: false, error: problem };
  }
  await kvPut(env, CONNECTOR_KV.secrets, { ...secrets, [found.row.id]: bundle });
  return { ok: true, connector: toPublic(found.row, bundle, env) };
}

export async function buildOAuthAuthorizeUrl(
  env: SettingsEnv,
  input: { connectorId: string; redirectUri: string },
): Promise<{ ok: true; url: string; state: string } | { ok: false; error: string }> {
  const found = await requireRow(env, input.connectorId);
  if (!found.ok) return found;
  if (!found.row.oauth) return { ok: false, error: 'This connector does not use OAuth.' };
  const redirect = validateOutboundUrl(input.redirectUri, { allowLocalDev: true, allowQuery: true });
  if (!redirect.ok) return redirect;
  const bundle = (await loadSecrets(env))[found.row.id];
  const clientId = bundle?.oauthClientId?.trim() ?? '';
  if (!clientId) return { ok: false, error: 'Save an OAuth client id first.' };
  const state = randomHex(32);
  const now = Date.now();
  const record: OAuthSessionState = {
    state,
    connectorId: found.row.id,
    redirectUri: redirect.url,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + OAUTH_TTL_MS).toISOString(),
  };
  const states = (await loadOAuth(env)).filter((item) => Date.parse(item.expiresAt) > now);
  states.push(record);
  await kvPut(env, CONNECTOR_KV.oauth, states.slice(-50));
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirect.url,
    state,
    scope: found.row.oauth.scopes.join(' '),
  });
  for (const [key, value] of Object.entries(found.row.oauth.extraParams ?? {})) {
    if (/^[A-Za-z0-9_]{1,40}$/.test(key)) params.set(key, value);
  }
  return { ok: true, url: `${found.row.oauth.authorizeUrl}?${params.toString()}`, state };
}

export async function completeOAuthCallback(
  env: SettingsEnv,
  input: { connectorId: string; code: string; state: string; redirectUri: string },
  io: ConnectorIo = {},
): Promise<ConnectorResult> {
  const found = await requireRow(env, input.connectorId);
  if (!found.ok) return found;
  if (!found.row.oauth) return { ok: false, error: 'This connector does not use OAuth.' };
  const redirect = validateOutboundUrl(input.redirectUri, { allowLocalDev: true, allowQuery: true });
  if (!redirect.ok) return { ok: false, error: redirect.error };
  const code = input.code.trim();
  const state = input.state.trim();
  if (!code || !state || code.length > 2000 || state.length > 200) {
    return { ok: false, error: 'The OAuth callback is missing a code or state.' };
  }

  const now = Date.now();
  const states = await loadOAuth(env);
  const match = states.find((item) => timingSafeEqual(item.state, state));
  const remaining = states.filter((item) => item !== match && Date.parse(item.expiresAt) > now);
  await kvPut(env, CONNECTOR_KV.oauth, remaining);
  if (!match || Date.parse(match.expiresAt) <= now || match.connectorId !== found.row.id || match.redirectUri !== redirect.url) {
    return { ok: false, error: 'That OAuth state is not valid. Start the connection again.' };
  }

  const tokenUrl = validateConnectorBaseUrl(found.row.oauth.tokenUrl);
  if (!tokenUrl.ok) return { ok: false, error: tokenUrl.error };
  if (isHospitable(new URL(tokenUrl.url))) return { ok: false, error: 'Hospitable connectors are read-only.' };
  const secrets = await loadSecrets(env);
  const bundle: SecretBundle = { ...(secrets[found.row.id] ?? {}) };
  const clientId = bundle.oauthClientId?.trim() ?? '';
  const clientSecret = bundle.oauthClientSecret?.trim() ?? '';
  if (!clientId || !clientSecret) return { ok: false, error: 'Save the OAuth client id and secret first.' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const fetchImpl = io.fetchImpl ?? defaultFetch;
    const response = await fetchImpl(tokenUrl.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: match.redirectUri,
        client_id: clientId,
        client_secret: clientSecret,
      }).toString(),
      redirect: 'manual',
      signal: controller.signal,
    });
    if (response.status >= 300 && response.status < 400) {
      return { ok: false, error: 'The token endpoint redirected, and redirects are not followed.' };
    }
    const text = (await response.text()).slice(0, 8000);
    let parsed: Record<string, unknown> | null = null;
    try {
      const value = JSON.parse(text) as unknown;
      if (isRecord(value)) parsed = value;
    } catch {
      parsed = null;
    }
    if (!response.ok || !parsed || typeof parsed.access_token !== 'string' || !parsed.access_token.trim()) {
      return { ok: false, error: 'The token exchange was refused.' };
    }
    bundle.oauthAccessToken = parsed.access_token.trim();
    if (typeof parsed.refresh_token === 'string' && parsed.refresh_token.trim()) bundle.oauthRefreshToken = parsed.refresh_token.trim();
    const expiresIn = typeof parsed.expires_in === 'number' ? parsed.expires_in : Number(parsed.expires_in);
    if (Number.isFinite(expiresIn) && expiresIn > 0) bundle.oauthExpiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
    await kvPut(env, CONNECTOR_KV.secrets, { ...secrets, [found.row.id]: bundle });
    return { ok: true, connector: toPublic(found.row, bundle, env) };
  } catch {
    return { ok: false, error: 'The token endpoint could not be reached.' };
  } finally {
    clearTimeout(timer);
  }
}

type ResolvedAuth = { hasAuth: boolean; headers: Record<string, string>; secrets: string[] };

function resolveAuth(row: StoredConnector, bundle: SecretBundle | undefined, env: SettingsEnv): ResolvedAuth {
  const envValue = readEnvSecret(env, bundle?.envName);
  const secrets = collectSecrets(bundle, envValue);
  const headers: Record<string, string> = {};
  let hasAuth = row.authType === 'none';
  if (row.authType === 'api_key') {
    const apiKey = bundle?.apiKey?.trim() || envValue;
    if (apiKey) {
      const header = row.apiKeyHeader?.trim() || 'X-API-Key';
      const prefix = row.apiKeyPrefix ?? '';
      headers[header] = prefix && !apiKey.startsWith(prefix) ? `${prefix}${apiKey}` : apiKey;
      hasAuth = true;
    }
  } else if (row.authType === 'bearer') {
    const token = bundle?.bearerToken?.trim() || envValue;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
      hasAuth = true;
    }
  } else if (row.authType === 'oauth2') {
    const token = bundle?.oauthAccessToken?.trim() || envValue;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
      hasAuth = true;
    }
  } else if (row.authType === 'basic' && bundle?.basicUser?.trim() && bundle.basicPassword?.trim()) {
    const bytes = new TextEncoder().encode(`${bundle.basicUser.trim()}:${bundle.basicPassword.trim()}`);
    headers.Authorization = `Basic ${bytesToBase64(bytes)}`;
    hasAuth = true;
  } else if (row.authType === 'webhook_hmac') {
    hasAuth = Boolean(bundle?.webhookHmacSecret?.trim() || bundle?.webhookToken?.trim() || envValue);
  }
  return { hasAuth, headers, secrets };
}

function buildHeaders(action: ConnectorActionConfig, authHeaders: Record<string, string>, hasBody: boolean, bodyIsJson: boolean): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(action.headers ?? {})) {
    const name = key.trim();
    if (!name || DROPPED_HEADERS.has(name.toLowerCase())) continue;
    const clean = value.replace(/[\r\n]/g, '').slice(0, 200);
    if (clean) headers[name] = clean;
  }
  if (hasBody && bodyIsJson && !headers['Content-Type'] && !headers['content-type']) headers['Content-Type'] = 'application/json';
  for (const [key, value] of Object.entries(authHeaders)) headers[key] = value.replace(/[\r\n]/g, '');
  return headers;
}

async function defaultFetch(url: string, init: OutboundInit): Promise<Response> {
  return fetch(url, init);
}

function finish(result: ConnectorTestResult, secrets: readonly string[]): ConnectorTestResult {
  return scrubValue(result, secrets) as ConnectorTestResult;
}

async function remember(env: SettingsEnv, id: string, patch: { lastSuccessAt: string | null; lastError: string | null }, secrets: readonly string[]): Promise<void> {
  const rows = await loadConnectors(env);
  const now = new Date().toISOString();
  const next = rows.map((row) => (
    row.id === id
      ? {
          ...row,
          lastSuccessAt: patch.lastSuccessAt,
          lastError: patch.lastError ? scrubString(patch.lastError, secrets).slice(0, 300) : null,
          updatedAt: now,
        }
      : row
  ));
  await kvPut(env, CONNECTOR_KV.connectors, next);
}

export async function executeConnectorAction(
  env: SettingsEnv,
  input: { connectorId: string; actionId: string; params?: Record<string, unknown>; forceSandbox?: boolean },
  io: ConnectorIo = {},
): Promise<ConnectorTestResult> {
  const connectorId = input.connectorId.trim();
  const actionId = input.actionId.trim();
  const blank = (error: string, code: ConnectorTestResult['code'], sandbox = true): ConnectorTestResult => ({
    ok: false,
    sandbox,
    connectorId,
    actionId,
    code,
    error,
    trace: [error],
  });
  if (!connectorId || !actionId) return blank('connectorId and actionId are required.', 'invalid');
  const row = (await loadConnectors(env)).find((item) => item.id === connectorId);
  if (!row) return blank('Unknown connector.', 'not-found');
  const action = row.actions.find((item) => item.id === actionId);
  if (!action) return blank('Unknown action.', 'not-found', row.mode === 'sandbox');
  const params = input.params ?? {};
  if (!isRecord(params)) return blank('Params must be a JSON object.', 'invalid', row.mode === 'sandbox');

  const sandbox = input.forceSandbox === true || row.mode === 'sandbox';
  const auth = resolveAuth(row, (await loadSecrets(env))[row.id], env);
  const trace = [sandbox ? 'Sandbox: no request will be sent.' : 'Live: the request will be sent.'];
  const urlCheck = validateConnectorBaseUrl(row.baseUrl, { allowLocalDev: row.allowInsecureHttp });
  if (!urlCheck.ok) return finish({ ok: false, sandbox, connectorId, actionId, code: 'invalid', error: urlCheck.error, trace: [...trace, 'Rejected the base URL.'] }, auth.secrets);

  const missing: string[] = [];
  let path = renderEncoded(action.pathTemplate, params, missing);
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.includes('://') || path.startsWith('//') || path.includes('\\') || path.includes('@')) {
    return finish({ ok: false, sandbox, connectorId, actionId, code: 'invalid', error: 'The path has to stay on this connector.', trace: [...trace, 'Rejected the rendered path.'] }, auth.secrets);
  }
  try {
    const decoded = decodeURIComponent(path);
    if (decoded.split('/').some((part) => part === '..' || part === '.')) {
      return finish({ ok: false, sandbox, connectorId, actionId, code: 'invalid', error: 'The path cannot climb out of the connector.', trace: [...trace, 'Rejected the rendered path.'] }, auth.secrets);
    }
  } catch {
    return finish({ ok: false, sandbox, connectorId, actionId, code: 'invalid', error: 'The path could not be rendered.', trace }, auth.secrets);
  }

  let url: URL;
  try {
    url = joinUrl(urlCheck.url, path);
  } catch {
    return finish({ ok: false, sandbox, connectorId, actionId, code: 'invalid', error: 'The URL could not be built.', trace }, auth.secrets);
  }
  if (action.queryTemplate) {
    for (const [key, template] of Object.entries(action.queryTemplate)) {
      if (!/^[A-Za-z0-9_.-]{1,64}$/.test(key)) {
        return finish({ ok: false, sandbox, connectorId, actionId, code: 'invalid', error: 'A query name is not valid.', trace }, auth.secrets);
      }
      url.searchParams.set(key, renderTemplate(template, params));
    }
  }
  const finalCheck = validateConnectorBaseUrl(url.origin, { allowLocalDev: row.allowInsecureHttp });
  if (!finalCheck.ok) {
    return finish({ ok: false, sandbox, connectorId, actionId, code: 'invalid', error: finalCheck.error, trace: [...trace, 'Rejected the final URL.'] }, auth.secrets);
  }
  // Even custom templates must leave calendar writes to the guarded rate publisher.
  if (isHospitable(url) && action.method !== 'GET') {
    return finish({ ok: false, sandbox, connectorId, actionId, code: 'invalid', error: 'Hospitable connectors are read-only.', trace }, auth.secrets);
  }

  const sendBody = action.bodyTemplate !== undefined && action.method !== 'GET' && action.method !== 'DELETE';
  const renderedBody = sendBody ? renderNode(action.bodyTemplate, params) : undefined;
  const holes = [...new Set([...missing, ...unresolved(path), ...unresolved(renderedBody), ...unresolved(url.search)])];
  const wouldSend = { method: action.method, url: url.toString(), hasAuth: auth.hasAuth };
  if (holes.length > 0) {
    return finish({
      ok: false,
      sandbox,
      connectorId,
      actionId,
      code: 'invalid',
      error: `Missing ${holes.join(', ')}.`,
      wouldSend,
      renderedBody,
      trace: [...trace, `Missing parameters: ${holes.join(', ')}.`],
    }, auth.secrets);
  }
  if (!row.enabled && !sandbox) {
    return finish({
      ok: false,
      sandbox: false,
      connectorId,
      actionId,
      code: 'disabled',
      error: 'Turn the connector on before a live call.',
      wouldSend,
      trace: [...trace, 'The connector is off.'],
    }, auth.secrets);
  }
  if (!auth.hasAuth) {
    return finish({
      ok: false,
      sandbox,
      connectorId,
      actionId,
      code: 'invalid',
      error: 'Add credentials before this connector can run.',
      wouldSend: { ...wouldSend, hasAuth: false },
      renderedBody,
      trace: [...trace, 'No credential is saved for this auth type.'],
    }, auth.secrets);
  }

  trace.push(`Rendered ${action.method} ${url.origin}${url.pathname}.`);
  trace.push('Auth will be attached.');
  if (sandbox) {
    /*
     * Sandbox ends here. `fetchImpl` is not read, so a test double that throws
     * proves the dry run never leaves the worker.
     */
    trace.push(action.sandboxMockResponse !== undefined ? 'Returned the sandbox mock.' : 'Dry run only.');
    return finish({
      ok: true,
      sandbox: true,
      connectorId,
      actionId,
      code: 'sandbox',
      wouldSend,
      renderedBody,
      response: action.sandboxMockResponse,
      trace,
    }, auth.secrets);
  }

  const bodyIsJson = typeof renderedBody !== 'string';
  const headers = buildHeaders(action, auth.headers, sendBody, bodyIsJson);
  let body: string | undefined;
  if (sendBody) {
    body = typeof renderedBody === 'string' ? renderedBody : JSON.stringify(renderedBody);
    if ((body ?? '').length > 32_000) {
      return finish({ ok: false, sandbox: false, connectorId, actionId, code: 'invalid', error: 'The body is too large.', wouldSend, trace }, auth.secrets);
    }
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await (io.fetchImpl ?? defaultFetch)(url.toString(), {
      method: action.method,
      headers,
      body,
      redirect: 'manual',
      signal: controller.signal,
    });
    if (response.status >= 300 && response.status < 400) {
      const error = 'The connector redirected, and redirects are not followed.';
      await remember(env, row.id, { lastSuccessAt: row.lastSuccessAt, lastError: error }, auth.secrets);
      return finish({ ok: false, sandbox: false, connectorId, actionId, code: 'live', status: response.status, error, wouldSend, trace: [...trace, error] }, auth.secrets);
    }
    const text = (await response.text()).slice(0, 8000);
    let parsed: unknown = text;
    if (text) {
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        parsed = text;
      }
    }
    const error = response.ok ? null : `The connector answered ${response.status}.`;
    await remember(env, row.id, {
      lastSuccessAt: response.ok ? new Date().toISOString() : row.lastSuccessAt,
      lastError: error,
    }, auth.secrets);
    return finish({
      ok: response.ok,
      sandbox: false,
      connectorId,
      actionId,
      code: 'live',
      status: response.status,
      wouldSend,
      renderedBody,
      response: parsed,
      error: error ?? undefined,
      trace: [...trace, `Answered ${response.status}.`],
    }, auth.secrets);
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    const error = aborted ? 'The connector did not answer in time.' : 'The connector could not be reached.';
    await remember(env, row.id, { lastSuccessAt: row.lastSuccessAt, lastError: error }, auth.secrets);
    return finish({ ok: false, sandbox: false, connectorId, actionId, code: 'live', error, wouldSend, trace: [...trace, error] }, auth.secrets);
  } finally {
    clearTimeout(timer);
  }
}

function eventTypeOf(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  for (const key of ['type', 'event', 'action', 'topic']) {
    const value = payload[key];
    if (typeof value === 'string' && value.trim() && value.length < 120) return value.trim();
  }
  return undefined;
}

function clipPayload(payload: unknown, secrets: readonly string[]): unknown {
  const scrubbed = scrubValue(payload, secrets);
  try {
    if (JSON.stringify(scrubbed).length > 16_000) return { truncated: true };
  } catch {
    return { truncated: true };
  }
  return scrubbed;
}

export async function processInboundWebhook(
  env: SettingsEnv,
  input: { connectorId: string; rawBody: string; headers: Headers },
): Promise<{ status: number; body: Record<string, unknown> }> {
  const connectorId = input.connectorId.trim();
  const row = (await loadConnectors(env)).find((item) => item.id === connectorId);
  if (!row) return { status: 404, body: { error: 'Unknown connector.', code: 'not-found' } };
  if (input.rawBody.length > MAX_BODY) return { status: 413, body: { error: 'Webhook body is too large.' } };

  const bundle = (await loadSecrets(env))[row.id];
  const envValue = readEnvSecret(env, bundle?.envName);
  const hmacSecret = bundle?.webhookHmacSecret?.trim() || (row.authType === 'webhook_hmac' ? envValue ?? '' : '');
  const sharedToken = bundle?.webhookToken?.trim() ?? '';
  if (!hmacSecret && !sharedToken) {
    return { status: 401, body: { error: 'Invalid or missing webhook signature.', code: 'unauthorized' } };
  }

  const signatures = ['X-UML-Signature', 'X-Signature-256', 'X-Hub-Signature-256']
    .map((name) => input.headers.get(name)?.trim() ?? '')
    .filter(Boolean);
  let hmacOk = false;
  if (hmacSecret && signatures.length > 0) {
    const mac = await signBytes(hmacSecret, input.rawBody);
    const hex = toHex(mac);
    const b64 = bytesToBase64(mac);
    for (const provided of signatures) {
      const normalized = normalizeSignature(provided);
      if ((normalized && isHex(normalized) && timingSafeEqual(hex, normalized)) || timingSafeEqual(b64, provided)) {
        hmacOk = true;
        break;
      }
    }
  }
  const tokenHeader = input.headers.get('X-UML-Webhook-Token')?.trim() || input.headers.get('X-Webhook-Token')?.trim() || '';
  const tokenOk = Boolean(sharedToken && tokenHeader && timingSafeEqual(sharedToken, tokenHeader));
  if (!hmacOk && !tokenOk) {
    return { status: 401, body: { error: 'Invalid or missing webhook signature.', code: 'unauthorized' } };
  }

  let payload: Record<string, unknown> = {};
  if (input.rawBody.trim()) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(input.rawBody) as unknown;
    } catch {
      return { status: 400, body: { error: 'That request could not be read. Send it again.' } };
    }
    if (!isRecord(parsed)) return { status: 400, body: { error: 'That request could not be read. Send it again.' } };
    payload = parsed;
  }

  const sandboxHeader = (input.headers.get('X-UML-Sandbox') ?? '').trim().toLowerCase();
  const sandbox = row.mode === 'sandbox'
    || sandboxHeader === '1'
    || sandboxHeader === 'true'
    || sandboxHeader === 'yes'
    || payload.sandbox === true;
  if (!row.enabled && !sandbox) return { status: 403, body: { error: 'This connector is turned off.', code: 'disabled' } };

  const secrets = collectSecrets(bundle, envValue);
  const event: InboundWebhookLog = {
    id: newId('hook'),
    connectorId: row.id,
    receivedAt: new Date().toISOString(),
    sandbox,
    verified: true,
    eventType: eventTypeOf(payload),
    payload: clipPayload(payload, secrets),
  };
  const events = await loadEvents(env);
  await kvPut(env, CONNECTOR_KV.events, [event, ...events].slice(0, MAX_EVENTS));
  return { status: 200, body: { ok: true, sandbox, eventId: event.id } };
}
