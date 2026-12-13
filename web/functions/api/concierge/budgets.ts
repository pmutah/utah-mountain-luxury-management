/**
 * Host, Muse, and Amanda controls for Nora's concierge credit and the order ledger.
 *
 * Reads are limited to the houses this role may see. Writes are refused for a read-only owner.
 * Guests never call this route. Their confirmations live on the stay-guide order route.
 */

import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { mayReadHouse, resolveCaller, refuseReadOnly, type Role } from '../../_lib/roles';
import { withPausedGuard } from '../../_lib/read-guard';
import type { SettingsEnv } from '../../_lib/kv';
import {
  cardRailStatus,
  listConciergeOrders,
  loadBudgetConfig,
  refundConciergeOrder,
  savePropertyBudgetPolicy,
  setStayBudgetOverride,
  summarizeConciergeSpend,
  type PurchasingEnv,
} from '../../_lib/concierge-purchasing';
import {
  CONCIERGE_MERCHANTS,
  CONCIERGE_PROPERTIES,
  isPropertyId,
  type ConciergeMerchant,
  type PropertyId,
  type SpendSummary,
} from '../../../src/lib/concierge-budget-types';

type Env = PurchasingEnv &
  SettingsEnv & {
    DASHBOARD_PASSWORD?: string;
    MUSE_BOT_SECRET?: string;
    AMANDA_BOT_SECRET?: string;
    SESSION_SECRET?: string;
    ALLOWED_EMAILS?: string;
    VITE_ALLOWED_EMAILS?: string;
    ROLE_EMAILS?: string;
  };

function viewerRole(request: Request, env: unknown): Role | null {
  const caller = resolveCaller(request, env);
  return caller.kind === 'host' ? caller.role : null;
}

function statusFor(code: string): number {
  if (code === 'not_found') return 404;
  if (code === 'invalid') return 400;
  return 409;
}

function readMerchants(value: unknown): Partial<Record<ConciergeMerchant, boolean>> | undefined {
  if (value === undefined) return undefined;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const source = value as Record<string, unknown>;
  const merchants: Partial<Record<ConciergeMerchant, boolean>> = {};
  for (const merchant of CONCIERGE_MERCHANTS) {
    if (typeof source[merchant] === 'boolean') merchants[merchant] = source[merchant];
  }
  return merchants;
}

async function snapshot(request: Request, env: Env, role: Role): Promise<Response> {
  const allow = (propertyId: PropertyId) => mayReadHouse(role, propertyId);
  const config = await loadBudgetConfig(env);
  const ledger = (await listConciergeOrders(env)).filter((order) => allow(order.propertyId));
  const summary = summarizeConciergeSpend(ledger);
  const byProperty: SpendSummary['byProperty'] = {};
  for (const propertyId of CONCIERGE_PROPERTIES) {
    if (!allow(propertyId)) continue;
    const bucket = summary.byProperty[propertyId];
    if (bucket) byProperty[propertyId] = bucket;
  }
  return corsJson(
    request,
    {
      policies: CONCIERGE_PROPERTIES.filter(allow).map((propertyId) => config.properties[propertyId]),
      overrides: Object.values(config.stays).filter((override) => allow(override.propertyId)),
      cardRail: cardRailStatus(env),
      ledger,
      summary: { ...summary, byProperty },
    },
    200,
    { 'Cache-Control': 'no-store' },
  );
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const role = viewerRole(request, env);
  if (!role) return hostDenied(request, env);
  return withPausedGuard(request, () => snapshot(request, env, role), 'Concierge budgets');
};

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const role = viewerRole(request, env);
  if (!role) return hostDenied(request, env);
  return withPausedGuard(
    request,
    async () => {
      const read = await readJsonBody<Record<string, unknown>>(request);
      if (!read.ok) return read.response;
      const propertyId = read.body.propertyId;
      if (!isPropertyId(propertyId) || !mayReadHouse(role, propertyId)) {
        return corsJson(request, { error: 'Choose a house you can edit.' }, 400);
      }
      const stayCapCents = read.body.stayCapCents;
      const perOrderCapCents = read.body.perOrderCapCents;
      if (typeof stayCapCents !== 'number' || typeof perOrderCapCents !== 'number') {
        return corsJson(request, { error: 'Send the stay cap and the per-order cap in cents.' }, 400);
      }
      const saved = await savePropertyBudgetPolicy(env, {
        propertyId,
        stayCapCents,
        perOrderCapCents,
        merchants: readMerchants(read.body.merchants),
        updatedBy: role,
      });
      if (!saved.ok) return corsJson(request, { error: saved.error, code: saved.code }, statusFor(saved.code));
      return snapshot(request, env, role);
    },
    'Concierge budgets',
  );
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const role = viewerRole(request, env);
  if (!role) return hostDenied(request, env);
  return withPausedGuard(
    request,
    async () => {
      const read = await readJsonBody<Record<string, unknown>>(request);
      if (!read.ok) return read.response;
      const action = read.body.action;
      if (action === 'stay-override') {
        const propertyId = read.body.propertyId;
        if (!isPropertyId(propertyId) || !mayReadHouse(role, propertyId)) {
          return corsJson(request, { error: 'Choose a house you can edit.' }, 400);
        }
        if (typeof read.body.stayKey !== 'string') {
          return corsJson(request, { error: 'Name the stay this override is for.' }, 400);
        }
        const saved = await setStayBudgetOverride(env, {
          stayKey: read.body.stayKey,
          propertyId,
          ...(typeof read.body.stayCapCents === 'number' ? { stayCapCents: read.body.stayCapCents } : {}),
          ...(typeof read.body.perOrderCapCents === 'number' ? { perOrderCapCents: read.body.perOrderCapCents } : {}),
          merchants: readMerchants(read.body.merchants),
          ...(typeof read.body.note === 'string' ? { note: read.body.note } : {}),
          updatedBy: role,
        });
        if (!saved.ok) return corsJson(request, { error: saved.error, code: saved.code }, statusFor(saved.code));
        return snapshot(request, env, role);
      }
      if (action === 'merchants') {
        const propertyId = read.body.propertyId;
        if (!isPropertyId(propertyId) || !mayReadHouse(role, propertyId)) {
          return corsJson(request, { error: 'Choose a house you can edit.' }, 400);
        }
        const config = await loadBudgetConfig(env);
        const policy = config.properties[propertyId];
        const saved = await savePropertyBudgetPolicy(env, {
          propertyId,
          stayCapCents: policy.stayCapCents,
          perOrderCapCents: policy.perOrderCapCents,
          merchants: readMerchants(read.body.merchants),
          updatedBy: role,
        });
        if (!saved.ok) return corsJson(request, { error: saved.error, code: saved.code }, statusFor(saved.code));
        return snapshot(request, env, role);
      }
      if (action === 'refund') {
        if (typeof read.body.orderId !== 'string') {
          return corsJson(request, { error: 'Name the order to void.' }, 400);
        }
        const existing = (await listConciergeOrders(env)).find((order) => order.id === read.body.orderId);
        if (!existing) return corsJson(request, { error: 'That order is not on the ledger.', code: 'not_found' }, 404);
        if (!mayReadHouse(role, existing.propertyId)) {
          return corsJson(request, { error: 'That order is not on a house you can edit.' }, 403);
        }
        const voided = await refundConciergeOrder(env, {
          orderId: existing.id,
          ...(typeof read.body.note === 'string' ? { note: read.body.note } : {}),
        });
        if (!voided.ok) return corsJson(request, { error: voided.error, code: voided.code }, statusFor(voided.code));
        return snapshot(request, env, role);
      }
      return corsJson(request, { error: 'Choose a stay override, a merchant list, or a void.' }, 400);
    },
    'Concierge budgets',
  );
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
