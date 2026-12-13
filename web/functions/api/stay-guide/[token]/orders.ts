/**
 * Guest concierge orders for one stay link.
 *
 * The token is the credential. Nora can prepare an itemized proposal. The guest confirms or
 * declines it here. Nothing is submitted, and nothing is charged, without that confirmation.
 */

import { PROPERTIES, corsJson } from '../../../_lib/data';
import { readJsonBody } from '../../../_lib/json-body';
import { resolveConciergeStay } from '../../../_lib/guest-concierge';
import { withPausedGuard } from '../../../_lib/read-guard';
import type { AgentEnv } from '../../../_lib/agent/types';
import {
  computeStayBudgetStatus,
  confirmGuestOrder,
  declineGuestOrder,
  listConciergeOrders,
  proposeConciergeOrder,
  type PurchasingEnv,
} from '../../../_lib/concierge-purchasing';
import { CONCIERGE_PROPERTIES, isMerchant, type OrderLineItem, type PropertyId } from '../../../../src/lib/concierge-budget-types';
import type { ConciergeOrderRecord } from '../../../../src/lib/concierge-budget-types';

type Env = PurchasingEnv & AgentEnv & { DASHBOARD_PASSWORD?: string };

function propertyIdFor(name: string): PropertyId | null {
  for (const id of CONCIERGE_PROPERTIES) {
    if (PROPERTIES[id].name === name) return id;
  }
  return null;
}

function statusFor(code: string): number {
  if (code === 'not_found') return 404;
  if (code === 'invalid') return 400;
  return 409;
}

function readItems(value: unknown): OrderLineItem[] | null {
  if (!Array.isArray(value)) return null;
  const items: OrderLineItem[] = [];
  for (const row of value) {
    if (!row || typeof row !== 'object') return null;
    const item = row as Record<string, unknown>;
    if (typeof item.name !== 'string' || typeof item.quantity !== 'number' || typeof item.unitPriceCents !== 'number') {
      return null;
    }
    items.push({ name: item.name, quantity: item.quantity, unitPriceCents: item.unitPriceCents });
  }
  return items;
}

function guestOrder(order: ConciergeOrderRecord) {
  return {
    id: order.id,
    merchant: order.merchant,
    status: order.status,
    items: order.items,
    deliveryEstimateCents: order.deliveryEstimateCents,
    tipCents: order.tipCents,
    totalCents: order.totalCents,
    deliveryWindow: order.deliveryWindow,
    remainingCentsAtProposal: order.remainingCentsAtProposal,
    guestNote: order.guestNote,
    executionMode: order.executionMode ?? null,
    sandbox: order.sandbox === true,
    charged: order.charged === true,
    adapterDetail: order.adapterDetail ?? '',
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

async function stayPayload(request: Request, env: Env, token: string, propertyId: PropertyId, propertyName: string, guestName: string) {
  const budget = await computeStayBudgetStatus(env, { stayKey: token, propertyId });
  const orders = await listConciergeOrders(env, { stayKey: token, propertyId });
  return corsJson(
    request,
    {
      propertyId,
      propertyName,
      guestName,
      budget,
      orders: orders.map(guestOrder),
      confirmationRequired: true,
      chargesWithoutConfirmation: false,
    },
    200,
    { 'Cache-Control': 'no-store' },
  );
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) =>
  withPausedGuard(
    request,
    async () => {
      const resolved = await resolveConciergeStay(request, env, String(params.token ?? ''));
      if ('response' in resolved) return resolved.response;
      const propertyId = propertyIdFor(resolved.stay.propertyName);
      if (!propertyId) return corsJson(request, { error: 'This stay is not on a concierge house.' }, 409);
      return stayPayload(request, env, resolved.stay.token, propertyId, resolved.stay.propertyName, resolved.stay.guestName);
    },
    'This stay',
  );

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) =>
  withPausedGuard(
    request,
    async () => {
      const resolved = await resolveConciergeStay(request, env, String(params.token ?? ''));
      if ('response' in resolved) return resolved.response;
      const propertyId = propertyIdFor(resolved.stay.propertyName);
      if (!propertyId) return corsJson(request, { error: 'This stay is not on a concierge house.' }, 409);
      const read = await readJsonBody<Record<string, unknown>>(request);
      if (!read.ok) return read.response;
      const token = resolved.stay.token;
      const action = read.body.action;
      if (action === 'propose') {
        if (!isMerchant(read.body.merchant)) {
          return corsJson(request, { error: 'Choose Amazon, Walmart, Uber Eats, grocery delivery, or a local outfitter.' }, 400);
        }
        const items = readItems(read.body.items);
        if (!items) return corsJson(request, { error: 'List each item with a name, a quantity, and a price in cents.' }, 400);
        const proposed = await proposeConciergeOrder(env, {
          stayKey: token,
          propertyId,
          guestName: resolved.stay.guestName,
          merchant: read.body.merchant,
          items,
          ...(typeof read.body.deliveryEstimateCents === 'number' ? { deliveryEstimateCents: read.body.deliveryEstimateCents } : {}),
          ...(typeof read.body.tipCents === 'number' ? { tipCents: read.body.tipCents } : {}),
          ...(typeof read.body.deliveryWindow === 'string' ? { deliveryWindow: read.body.deliveryWindow } : {}),
          ...(typeof read.body.note === 'string' ? { guestNote: read.body.note } : {}),
        });
        if (!proposed.ok) return corsJson(request, proposed, statusFor(proposed.code));
        return stayPayload(request, env, token, propertyId, resolved.stay.propertyName, resolved.stay.guestName);
      }
      if (action === 'confirm' || action === 'decline') {
        if (typeof read.body.orderId !== 'string') {
          return corsJson(request, { error: 'Choose the proposal you want to answer.' }, 400);
        }
        const result =
          action === 'confirm'
            ? await confirmGuestOrder(env, { orderId: read.body.orderId, stayKey: token, guestConfirmed: true })
            : await declineGuestOrder(env, { orderId: read.body.orderId, stayKey: token });
        if (!result.ok) return corsJson(request, result, statusFor(result.code));
        return stayPayload(request, env, token, propertyId, resolved.stay.propertyName, resolved.stay.guestName);
      }
      return corsJson(request, { error: 'Propose an order, or confirm or decline one Nora has prepared.' }, 400);
    },
    'This stay',
  );

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
