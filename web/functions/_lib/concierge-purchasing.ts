/**
 * Concierge purchasing: stay caps, a guest confirmation gate, and merchant pathways.
 *
 * Remaining credit is cap minus confirmed, submitted, and fulfilled orders for that stay.
 * A proposal does not spend the cap. Nothing is submitted until the guest confirms.
 * No adapter invents a captured charge. Without a live issuing card, the order is sandbox
 * and queued for the card rail.
 */

import { newId, kvGet, kvPut } from './kv-json';
import type { SettingsEnv } from './kv';
import { sanitizeMemoryNote } from './nora-persona';
import {
  COMMITTED_ORDER_STATUSES,
  CONCIERGE_MERCHANTS,
  CONCIERGE_PROPERTIES,
  DEFAULT_PROPERTY_BUDGETS,
  MAX_ORDER_CAP_CENTS,
  MAX_STAY_CAP_CENTS,
  ORDER_STATUSES,
  formatCents,
  isMerchant,
  isPropertyId,
  type CardRailStatus,
  type ConciergeMerchant,
  type ConciergeOrderRecord,
  type ExecutionMode,
  type OrderLineItem,
  type OrderStatus,
  type PropertyBudgetPolicy,
  type PropertyId,
  type SpendSummary,
  type StayBudgetOverride,
  type StayBudgetStatus,
} from '../../src/lib/concierge-budget-types';

const BUDGET_KEY = 'uml:conciergeBudgets';
const ORDERS_KEY = 'uml:conciergeOrders';

export type PurchasingEnv = SettingsEnv & {
  STRIPE_ISSUING_KEY?: string;
  AMAZON_BUSINESS_REFRESH_TOKEN?: string;
  WALMART_API_KEY?: string;
  UBER_DIRECT_CLIENT_ID?: string;
  UBER_DIRECT_CLIENT_SECRET?: string;
  GROCERY_DELIVERY_KEY?: string;
  OUTFITTER_ORDER_KEY?: string;
};

export type BudgetConfig = {
  properties: Record<PropertyId, PropertyBudgetPolicy>;
  stays: Record<string, StayBudgetOverride>;
};

type BudgetFile = {
  properties?: Partial<Record<PropertyId, Partial<PropertyBudgetPolicy>>>;
  stays?: Record<string, StayBudgetOverride>;
};

export type RefusalCode =
  | 'invalid'
  | 'over_stay_budget'
  | 'over_order_cap'
  | 'merchant_disabled'
  | 'confirmation_required'
  | 'not_found'
  | 'already_settled'
  | 'not_charged';

export type OrderRefusal = {
  ok: false;
  code: RefusalCode;
  error: string;
  remainingCents?: number;
  perOrderCapCents?: number;
  capCents?: number;
};

export type OrderSuccess = {
  ok: true;
  order: ConciergeOrderRecord;
  budget: StayBudgetStatus;
  charged: false;
  already?: boolean;
};

export type OrderResult = OrderSuccess | OrderRefusal;

type AdapterOutcome = {
  executionMode: ExecutionMode;
  sandbox: boolean;
  charged: false;
  detail: string;
};

type ProposeInput = {
  stayKey: string;
  propertyId: PropertyId;
  guestName?: string;
  merchant: ConciergeMerchant;
  items: OrderLineItem[];
  deliveryEstimateCents?: number;
  tipCents?: number;
  deliveryWindow?: string;
  guestNote?: string;
};

function refusal(code: RefusalCode, error: string, budget?: StayBudgetStatus): OrderRefusal {
  return {
    ok: false,
    code,
    error,
    ...(budget
      ? { remainingCents: budget.remainingCents, perOrderCapCents: budget.perOrderCapCents, capCents: budget.capCents }
      : {}),
  };
}

function clonePolicy(policy: PropertyBudgetPolicy): PropertyBudgetPolicy {
  return {
    propertyId: policy.propertyId,
    stayCapCents: policy.stayCapCents,
    perOrderCapCents: policy.perOrderCapCents,
    merchants: { ...policy.merchants },
    updatedAt: policy.updatedAt,
    updatedBy: policy.updatedBy,
  };
}

function cleanCap(value: unknown, max: number): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > max) return null;
  return value;
}

export function cleanStayKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const key = value.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{2,120}$/.test(key)) return null;
  // A bare card number is not a stay id. A 32-character stay token may contain digits and is still a key.
  if (/^\d{13,19}$/.test(key)) return null;
  if (/\b(?:password|passcode|wifi)\b/i.test(key) || /door.?code/i.test(key)) return null;
  return key;
}

function cleanLabel(value: unknown, max: number): string {
  return sanitizeMemoryNote(typeof value === 'string' ? value : '').slice(0, max);
}

function normalizeMerchants(
  incoming: Partial<Record<ConciergeMerchant, boolean>> | undefined,
  base: Record<ConciergeMerchant, boolean>,
): Record<ConciergeMerchant, boolean> | null {
  const next = { ...base };
  if (!incoming) return next;
  for (const merchant of CONCIERGE_MERCHANTS) {
    const flag = incoming[merchant];
    if (flag === undefined) continue;
    if (typeof flag !== 'boolean') return null;
    next[merchant] = flag;
  }
  return next;
}

function emptyStatusCounts(): SpendSummary['byStatus'] {
  const byStatus = {} as SpendSummary['byStatus'];
  for (const status of ORDER_STATUSES) byStatus[status] = { count: 0, cents: 0 };
  return byStatus;
}

export function cardRailStatus(env: PurchasingEnv): CardRailStatus {
  const key = typeof env.STRIPE_ISSUING_KEY === 'string' ? env.STRIPE_ISSUING_KEY.trim() : '';
  if (key.length < 12) {
    return {
      ready: false,
      executionMode: 'sandbox',
      sandbox: true,
      label: 'Sandbox — virtual card rail not provisioned. Orders queue; nothing is charged.',
    };
  }
  return {
    ready: true,
    executionMode: 'queued_for_card_rail',
    sandbox: false,
    label: 'Issuing card key is set. This worker still does not capture a live charge on its own.',
  };
}

function issuingReady(env: PurchasingEnv): boolean {
  return cardRailStatus(env).ready;
}

function secretFree(detail: string, env: PurchasingEnv): string {
  const key = typeof env.STRIPE_ISSUING_KEY === 'string' ? env.STRIPE_ISSUING_KEY.trim() : '';
  if (!key) return detail;
  return detail.split(key).join('[card key]');
}

function finishRail(env: PurchasingEnv, order: ConciergeOrderRecord, pathway: string): AdapterOutcome {
  const amount = formatCents(order.totalCents);
  const ready = issuingReady(env);
  if (!ready) {
    return {
      executionMode: 'queued_for_card_rail',
      sandbox: true,
      charged: false,
      detail: secretFree(
        `${pathway} Payload ${amount} for ${order.items.length} item(s). No STRIPE_ISSUING_KEY is provisioned, so this is sandbox and queued_for_card_rail. Nothing was charged.`,
        env,
      ),
    };
  }
  return {
    executionMode: 'queued_for_card_rail',
    sandbox: false,
    charged: false,
    detail: secretFree(
      `${pathway} Payload ${amount} for ${order.items.length} item(s). The virtual card rail is ready. No live merchant charge was sent.`,
      env,
    ),
  };
}

function tokenPresent(value: string | undefined): boolean {
  return typeof value === 'string' && value.trim().length >= 8;
}

/** Amazon Business / Creators: a verified cart handoff. Never a pretend capture. */
function adaptAmazon(env: PurchasingEnv, order: ConciergeOrderRecord): AdapterOutcome {
  const base = finishRail(env, order, 'Amazon Business / Creators verified cart handoff.');
  if (!issuingReady(env)) return base;
  if (!tokenPresent(env.AMAZON_BUSINESS_REFRESH_TOKEN)) {
    return {
      executionMode: 'cart_handoff',
      sandbox: false,
      charged: false,
      detail: secretFree(
        `Verified Amazon cart handoff is prepared for ${formatCents(order.totalCents)}. The issuing key is set, and Amazon Business is not connected, so no order was placed and nothing was charged.`,
        env,
      ),
    };
  }
  return {
    executionMode: 'cart_handoff',
    sandbox: false,
    charged: false,
    detail: secretFree(
      `Amazon Business dispatch payload is built for the verified cart (${formatCents(order.totalCents)}). This worker did not submit a live charge.`,
      env,
    ),
  };
}

function adaptWalmart(env: PurchasingEnv, order: ConciergeOrderRecord): AdapterOutcome {
  const base = finishRail(env, order, 'Walmart Delivery / Grocery API adapter.');
  if (!issuingReady(env) || !tokenPresent(env.WALMART_API_KEY)) return base;
  return {
    ...base,
    detail: secretFree(
      `Walmart Delivery payload is built for ${formatCents(order.totalCents)}. No live Walmart order was submitted and nothing was charged.`,
      env,
    ),
  };
}

function adaptUberEats(env: PurchasingEnv, order: ConciergeOrderRecord): AdapterOutcome {
  const base = finishRail(env, order, 'Uber Direct / Eats API adapter.');
  const connected = tokenPresent(env.UBER_DIRECT_CLIENT_ID) && tokenPresent(env.UBER_DIRECT_CLIENT_SECRET);
  if (!issuingReady(env) || !connected) return base;
  return {
    ...base,
    detail: secretFree(
      `Uber Eats dispatch payload is built for ${formatCents(order.totalCents)}. No live delivery was requested and nothing was charged.`,
      env,
    ),
  };
}

function adaptGrocery(env: PurchasingEnv, order: ConciergeOrderRecord): AdapterOutcome {
  const base = finishRail(env, order, "Utah grocery delivery (Harmons / Smith's) pantry drop.");
  if (!issuingReady(env) || !tokenPresent(env.GROCERY_DELIVERY_KEY)) return base;
  return {
    ...base,
    detail: secretFree(
      `Harmons / Smith's pantry drop is queued for ${formatCents(order.totalCents)}. No drop was purchased and nothing was charged.`,
      env,
    ),
  };
}

function adaptOutfitter(env: PurchasingEnv, order: ConciergeOrderRecord): AdapterOutcome {
  const base = finishRail(env, order, 'Local outfitter hold (fly shop or ski rental).');
  if (!issuingReady(env) || !tokenPresent(env.OUTFITTER_ORDER_KEY)) return base;
  return {
    ...base,
    detail: secretFree(
      `Local outfitter hold is noted for ${formatCents(order.totalCents)}. No booking was purchased and nothing was charged.`,
      env,
    ),
  };
}

const ADAPTERS: Record<ConciergeMerchant, (env: PurchasingEnv, order: ConciergeOrderRecord) => AdapterOutcome> = {
  amazon: adaptAmazon,
  walmart: adaptWalmart,
  uber_eats: adaptUberEats,
  grocery_delivery: adaptGrocery,
  local_outfitter: adaptOutfitter,
};

export function placeWithMerchantAdapter(env: PurchasingEnv, order: ConciergeOrderRecord): AdapterOutcome {
  return ADAPTERS[order.merchant](env, order);
}

function mergePolicy(propertyId: PropertyId, stored: Partial<PropertyBudgetPolicy> | undefined): PropertyBudgetPolicy {
  const base = clonePolicy(DEFAULT_PROPERTY_BUDGETS[propertyId]);
  if (!stored) return base;
  const stayCapCents = cleanCap(stored.stayCapCents, MAX_STAY_CAP_CENTS);
  const perOrderCapCents = cleanCap(stored.perOrderCapCents, MAX_ORDER_CAP_CENTS);
  const merchants = normalizeMerchants(stored.merchants, base.merchants) ?? base.merchants;
  return {
    propertyId,
    stayCapCents: stayCapCents ?? base.stayCapCents,
    perOrderCapCents: perOrderCapCents ?? base.perOrderCapCents,
    merchants,
    updatedAt: typeof stored.updatedAt === 'string' ? stored.updatedAt : undefined,
    updatedBy: typeof stored.updatedBy === 'string' ? stored.updatedBy : undefined,
  };
}

export async function loadBudgetConfig(env: SettingsEnv): Promise<BudgetConfig> {
  const stored = await kvGet<BudgetFile>(env, BUDGET_KEY, {});
  const properties = {} as Record<PropertyId, PropertyBudgetPolicy>;
  for (const propertyId of CONCIERGE_PROPERTIES) {
    properties[propertyId] = mergePolicy(propertyId, stored.properties?.[propertyId]);
  }
  const stays: Record<string, StayBudgetOverride> = {};
  for (const [stayKey, override] of Object.entries(stored.stays ?? {})) {
    if (!override || !isPropertyId(override.propertyId)) continue;
    const key = cleanStayKey(stayKey);
    if (!key) continue;
    stays[key] = { ...override, stayKey: key, propertyId: override.propertyId };
  }
  return { properties, stays };
}

async function writeBudgetConfig(env: SettingsEnv, config: BudgetConfig): Promise<void> {
  const properties: BudgetFile['properties'] = {};
  for (const propertyId of CONCIERGE_PROPERTIES) properties[propertyId] = config.properties[propertyId];
  await kvPut(env, BUDGET_KEY, { properties, stays: config.stays });
}

export async function savePropertyBudgetPolicy(
  env: SettingsEnv,
  input: {
    propertyId: PropertyId;
    stayCapCents: number;
    perOrderCapCents: number;
    merchants?: Partial<Record<ConciergeMerchant, boolean>>;
    updatedBy?: string;
  },
): Promise<{ ok: true; policy: PropertyBudgetPolicy } | OrderRefusal> {
  if (!isPropertyId(input.propertyId)) return refusal('invalid', 'Choose River, Ranch, or Lindon.');
  const stayCapCents = cleanCap(input.stayCapCents, MAX_STAY_CAP_CENTS);
  const perOrderCapCents = cleanCap(input.perOrderCapCents, MAX_ORDER_CAP_CENTS);
  if (stayCapCents === null || perOrderCapCents === null) {
    return refusal('invalid', 'Caps are whole cents, from zero up to the house maximum.');
  }
  if (perOrderCapCents > stayCapCents) {
    return refusal('invalid', 'The per-order cap cannot be higher than the stay cap.');
  }
  const config = await loadBudgetConfig(env);
  const merchants = normalizeMerchants(input.merchants, config.properties[input.propertyId].merchants);
  if (!merchants) return refusal('invalid', 'Merchant switches must be on or off.');
  const policy: PropertyBudgetPolicy = {
    propertyId: input.propertyId,
    stayCapCents,
    perOrderCapCents,
    merchants,
    updatedAt: new Date().toISOString(),
    updatedBy: cleanLabel(input.updatedBy, 40) || 'host',
  };
  config.properties[input.propertyId] = policy;
  await writeBudgetConfig(env, config);
  return { ok: true, policy };
}

export async function setStayBudgetOverride(
  env: SettingsEnv,
  input: {
    stayKey: string;
    propertyId: PropertyId;
    stayCapCents?: number;
    perOrderCapCents?: number;
    merchants?: Partial<Record<ConciergeMerchant, boolean>>;
    note?: string;
    updatedBy?: string;
  },
): Promise<{ ok: true; override: StayBudgetOverride; status: StayBudgetStatus } | OrderRefusal> {
  const stayKey = cleanStayKey(input.stayKey);
  if (!stayKey) return refusal('invalid', 'That stay key cannot be saved.');
  if (!isPropertyId(input.propertyId)) return refusal('invalid', 'Choose River, Ranch, or Lindon.');
  const config = await loadBudgetConfig(env);
  const current = config.stays[stayKey];
  const property = config.properties[input.propertyId];
  const stayCapCents =
    input.stayCapCents === undefined ? (current?.stayCapCents ?? property.stayCapCents) : cleanCap(input.stayCapCents, MAX_STAY_CAP_CENTS);
  const perOrderCapCents =
    input.perOrderCapCents === undefined
      ? (current?.perOrderCapCents ?? property.perOrderCapCents)
      : cleanCap(input.perOrderCapCents, MAX_ORDER_CAP_CENTS);
  if (stayCapCents === null || perOrderCapCents === null) {
    return refusal('invalid', 'Stay caps are whole cents.');
  }
  if (perOrderCapCents > stayCapCents) {
    return refusal('invalid', 'The per-order cap cannot be higher than the stay cap.');
  }
  const merchantBase = current?.merchants
    ? { ...property.merchants, ...current.merchants }
    : property.merchants;
  const merchants = input.merchants ? normalizeMerchants(input.merchants, merchantBase) : current?.merchants;
  if (input.merchants && !merchants) return refusal('invalid', 'Merchant switches must be on or off.');
  const note = cleanLabel(input.note, 240);
  const override: StayBudgetOverride = {
    stayKey,
    propertyId: input.propertyId,
    stayCapCents,
    perOrderCapCents,
    ...(merchants ? { merchants } : {}),
    ...(note ? { note } : {}),
    updatedAt: new Date().toISOString(),
    updatedBy: cleanLabel(input.updatedBy, 40) || 'host',
  };
  config.stays[stayKey] = override;
  await writeBudgetConfig(env, config);
  const status = await computeStayBudgetStatus(env, { stayKey, propertyId: input.propertyId });
  return { ok: true, override, status };
}

export function spentCentsForStay(orders: readonly ConciergeOrderRecord[], stayKey: string): number {
  return orders.reduce((sum, order) => {
    if (order.stayKey !== stayKey) return sum;
    if (!COMMITTED_ORDER_STATUSES.includes(order.status as (typeof COMMITTED_ORDER_STATUSES)[number])) return sum;
    return sum + order.totalCents;
  }, 0);
}

function effectiveMerchants(
  property: PropertyBudgetPolicy,
  override: StayBudgetOverride | undefined,
): Record<ConciergeMerchant, boolean> {
  const merchants = { ...property.merchants };
  if (!override?.merchants) return merchants;
  for (const merchant of CONCIERGE_MERCHANTS) {
    const flag = override.merchants[merchant];
    if (typeof flag === 'boolean') merchants[merchant] = flag;
  }
  return merchants;
}

export async function loadOrders(env: SettingsEnv): Promise<ConciergeOrderRecord[]> {
  const stored = await kvGet<ConciergeOrderRecord[]>(env, ORDERS_KEY, []);
  return Array.isArray(stored) ? stored : [];
}

async function saveOrders(env: SettingsEnv, next: ConciergeOrderRecord[], previous: ConciergeOrderRecord[]): Promise<void> {
  if (next.length < previous.length) {
    throw new Error('Refusing to shrink the concierge ledger.');
  }
  await kvPut(env, ORDERS_KEY, next);
}

export async function computeStayBudgetStatus(
  env: PurchasingEnv,
  input: { stayKey: string; propertyId: PropertyId },
): Promise<StayBudgetStatus> {
  const config = await loadBudgetConfig(env);
  const property = config.properties[input.propertyId];
  const override = config.stays[input.stayKey];
  const active = override && override.propertyId === input.propertyId ? override : undefined;
  const capCents = active?.stayCapCents ?? property.stayCapCents;
  const perOrderCapCents = Math.min(active?.perOrderCapCents ?? property.perOrderCapCents, capCents);
  const spentCents = spentCentsForStay(await loadOrders(env), input.stayKey);
  return {
    propertyId: input.propertyId,
    stayKey: input.stayKey,
    capCents,
    perOrderCapCents,
    spentCents,
    remainingCents: Math.max(0, capCents - spentCents),
    merchants: effectiveMerchants(property, active),
    overrideActive: Boolean(active),
    cardRail: cardRailStatus(env),
  };
}

export async function listConciergeOrders(
  env: SettingsEnv,
  filter: { stayKey?: string; propertyId?: PropertyId; status?: OrderStatus } = {},
): Promise<ConciergeOrderRecord[]> {
  const orders = await loadOrders(env);
  return orders
    .filter((order) => {
      if (filter.stayKey && order.stayKey !== filter.stayKey) return false;
      if (filter.propertyId && order.propertyId !== filter.propertyId) return false;
      if (filter.status && order.status !== filter.status) return false;
      return true;
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function summarizeConciergeSpend(orders: readonly ConciergeOrderRecord[]): SpendSummary {
  const byStatus = emptyStatusCounts();
  const byProperty: SpendSummary['byProperty'] = {};
  for (const propertyId of CONCIERGE_PROPERTIES) byProperty[propertyId] = { committedCents: 0, orderCount: 0 };
  let committedCents = 0;
  let proposedCents = 0;
  let refundedCents = 0;
  let declinedCount = 0;
  for (const order of orders) {
    byStatus[order.status].count += 1;
    byStatus[order.status].cents += order.totalCents;
    const bucket = byProperty[order.propertyId] ?? { committedCents: 0, orderCount: 0 };
    bucket.orderCount += 1;
    if (order.status === 'proposed') proposedCents += order.totalCents;
    if (order.status === 'declined') declinedCount += 1;
    if (order.status === 'refunded') refundedCents += order.totalCents;
    if (order.status === 'confirmed' || order.status === 'submitted' || order.status === 'fulfilled') {
      committedCents += order.totalCents;
      bucket.committedCents += order.totalCents;
    }
    byProperty[order.propertyId] = bucket;
  }
  return { committedCents, proposedCents, refundedCents, declinedCount, byStatus, byProperty };
}

function cleanItems(
  items: readonly OrderLineItem[],
  deliveryEstimateCents: number,
  tipCents: number,
): { items: OrderLineItem[]; totalCents: number } | null {
  if (!Array.isArray(items) || items.length === 0 || items.length > 40) return null;
  if (!Number.isInteger(deliveryEstimateCents) || deliveryEstimateCents < 0 || deliveryEstimateCents > 20_000) return null;
  if (!Number.isInteger(tipCents) || tipCents < 0 || tipCents > 20_000) return null;
  let goods = 0;
  const cleaned: OrderLineItem[] = [];
  for (const item of items) {
    const name = cleanLabel(item?.name, 160);
    if (!name) return null;
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 50) return null;
    if (!Number.isInteger(item.unitPriceCents) || item.unitPriceCents < 0 || item.unitPriceCents > MAX_ORDER_CAP_CENTS) return null;
    goods += item.quantity * item.unitPriceCents;
    cleaned.push({ name, quantity: item.quantity, unitPriceCents: item.unitPriceCents });
  }
  const totalCents = goods + deliveryEstimateCents + tipCents;
  if (!Number.isInteger(totalCents) || totalCents <= 0 || totalCents > MAX_STAY_CAP_CENTS) return null;
  return { items: cleaned, totalCents };
}

function budgetBlock(budget: StayBudgetStatus, totalCents: number, merchant: ConciergeMerchant): OrderRefusal | null {
  if (!budget.merchants[merchant]) {
    return refusal('merchant_disabled', 'That merchant is turned off for this stay. Nothing was proposed.', budget);
  }
  if (totalCents > budget.perOrderCapCents) {
    return refusal(
      'over_order_cap',
      `That is ${formatCents(totalCents)}, over the ${formatCents(budget.perOrderCapCents)} single-order limit. Nothing was proposed.`,
      budget,
    );
  }
  if (totalCents > budget.remainingCents) {
    return refusal(
      'over_stay_budget',
      `That is ${formatCents(totalCents)}, and ${formatCents(budget.remainingCents)} of concierge credit remains. Nothing was proposed.`,
      budget,
    );
  }
  return null;
}

export async function proposeConciergeOrder(env: PurchasingEnv, input: ProposeInput): Promise<OrderResult> {
  const stayKey = cleanStayKey(input.stayKey);
  if (!stayKey || !isPropertyId(input.propertyId) || !isMerchant(input.merchant)) {
    return refusal('invalid', 'A stay, a house, and a merchant are required.');
  }
  const priced = cleanItems(input.items ?? [], input.deliveryEstimateCents ?? 0, input.tipCents ?? 0);
  if (!priced) return refusal('invalid', 'Add itemized prices in cents, a delivery estimate, and a tip that add up to a real total.');
  const budget = await computeStayBudgetStatus(env, { stayKey, propertyId: input.propertyId });
  const blocked = budgetBlock(budget, priced.totalCents, input.merchant);
  if (blocked) return blocked;
  const at = new Date().toISOString();
  const order: ConciergeOrderRecord = {
    id: newId('order'),
    stayKey,
    propertyId: input.propertyId,
    guestName: cleanLabel(input.guestName, 80) || 'Guest',
    merchant: input.merchant,
    status: 'proposed',
    items: priced.items,
    deliveryEstimateCents: input.deliveryEstimateCents ?? 0,
    tipCents: input.tipCents ?? 0,
    totalCents: priced.totalCents,
    deliveryWindow: cleanLabel(input.deliveryWindow, 80),
    remainingCentsAtProposal: budget.remainingCents,
    guestNote: cleanLabel(input.guestNote, 280),
    charged: false,
    createdAt: at,
    updatedAt: at,
    audit: [{ at, action: 'proposed', note: 'Itemized proposal only. The guest has not confirmed. Nothing was charged.' }],
  };
  const previous = await loadOrders(env);
  await saveOrders(env, [...previous, order], previous);
  return { ok: true, order, budget, charged: false };
}

/**
 * The only path from proposed to submitted. `guestConfirmed` must be exactly true.
 * Calling this to "just mark it submitted" leaves the proposal untouched.
 */
export async function confirmGuestOrder(
  env: PurchasingEnv,
  input: { orderId: string; stayKey: string; guestConfirmed: boolean },
): Promise<OrderResult> {
  if (input.guestConfirmed !== true) {
    return refusal(
      'confirmation_required',
      'Nora cannot submit an order unless the guest explicitly confirms. Nothing was charged.',
    );
  }
  const stayKey = cleanStayKey(input.stayKey);
  const orderId = typeof input.orderId === 'string' ? input.orderId.trim() : '';
  if (!stayKey || !orderId) return refusal('invalid', 'That confirmation did not name an order.');
  const previous = await loadOrders(env);
  const order = previous.find((row) => row.id === orderId && row.stayKey === stayKey);
  if (!order) return refusal('not_found', 'That proposal is not on this stay.');
  if (order.status === 'submitted' || order.status === 'fulfilled') {
    const budget = await computeStayBudgetStatus(env, { stayKey, propertyId: order.propertyId });
    return { ok: true, order: { ...order, charged: false }, budget, charged: false, already: true };
  }
  if (order.status !== 'proposed') {
    return refusal('already_settled', 'That order is no longer waiting for a confirmation.');
  }
  const budget = await computeStayBudgetStatus(env, { stayKey, propertyId: order.propertyId });
  const blocked = budgetBlock(budget, order.totalCents, order.merchant);
  if (blocked) {
    return {
      ...blocked,
      error: blocked.error.replace('Nothing was proposed.', 'Nothing was submitted.'),
    };
  }
  const placed = placeWithMerchantAdapter(env, order);
  const at = new Date().toISOString();
  const next: ConciergeOrderRecord = {
    ...order,
    status: 'submitted',
    executionMode: placed.executionMode,
    sandbox: placed.sandbox,
    charged: false,
    adapterDetail: placed.detail,
    confirmedAt: at,
    updatedAt: at,
    audit: [
      ...order.audit,
      { at, action: 'guest_confirmed', note: 'Guest tapped Confirm & Place Order.' },
      { at, action: 'queued_not_charged', note: placed.detail },
    ],
  };
  await saveOrders(env, previous.map((row) => (row.id === next.id ? next : row)), previous);
  const after = await computeStayBudgetStatus(env, { stayKey, propertyId: order.propertyId });
  return { ok: true, order: next, budget: after, charged: false };
}

export async function declineGuestOrder(
  env: SettingsEnv,
  input: { orderId: string; stayKey: string },
): Promise<OrderResult> {
  const stayKey = cleanStayKey(input.stayKey);
  const orderId = typeof input.orderId === 'string' ? input.orderId.trim() : '';
  if (!stayKey || !orderId) return refusal('invalid', 'That decline did not name an order.');
  const previous = await loadOrders(env);
  const order = previous.find((row) => row.id === orderId && row.stayKey === stayKey);
  if (!order) return refusal('not_found', 'That proposal is not on this stay.');
  if (order.status === 'declined') {
    const budget = await computeStayBudgetStatus(env, { stayKey, propertyId: order.propertyId });
    return { ok: true, order, budget, charged: false, already: true };
  }
  if (order.status !== 'proposed') {
    return refusal('already_settled', 'A submitted order cannot be declined from the guest card. The host can void it.');
  }
  const at = new Date().toISOString();
  const next: ConciergeOrderRecord = {
    ...order,
    status: 'declined',
    charged: false,
    updatedAt: at,
    audit: [...order.audit, { at, action: 'declined', note: 'Guest declined. Nothing was charged.' }],
  };
  await saveOrders(env, previous.map((row) => (row.id === next.id ? next : row)), previous);
  const budget = await computeStayBudgetStatus(env, { stayKey, propertyId: order.propertyId });
  return { ok: true, order: next, budget, charged: false };
}

export async function refundConciergeOrder(
  env: SettingsEnv,
  input: { orderId: string; note?: string },
): Promise<OrderResult> {
  const orderId = typeof input.orderId === 'string' ? input.orderId.trim() : '';
  if (!orderId) return refusal('invalid', 'Name the order to void.');
  const previous = await loadOrders(env);
  const order = previous.find((row) => row.id === orderId);
  if (!order) return refusal('not_found', 'That order is not on the ledger.');
  if (order.status === 'refunded') {
    const budget = await computeStayBudgetStatus(env, { stayKey: order.stayKey, propertyId: order.propertyId });
    return { ok: true, order, budget, charged: false, already: true };
  }
  if (order.status !== 'submitted' && order.status !== 'fulfilled' && order.status !== 'confirmed') {
    return refusal('already_settled', 'Only a guest-confirmed order can be voided.');
  }
  const at = new Date().toISOString();
  const hostNote = cleanLabel(input.note, 240);
  const ledgerNote = order.charged
    ? 'Marked refunded. A captured charge still has to be reversed on the card rail. This ledger does not pretend the money already moved back.'
    : 'Voided on the ledger. Nothing was charged, so nothing was sent back to a card.';
  const next: ConciergeOrderRecord = {
    ...order,
    status: 'refunded',
    charged: false,
    updatedAt: at,
    audit: [...order.audit, { at, action: 'refunded', note: hostNote ? `${ledgerNote} ${hostNote}` : ledgerNote }],
  };
  await saveOrders(env, previous.map((row) => (row.id === next.id ? next : row)), previous);
  const budget = await computeStayBudgetStatus(env, { stayKey: order.stayKey, propertyId: order.propertyId });
  return { ok: true, order: next, budget, charged: false };
}

/** Fulfilled means a real capture. Sandbox and queued orders cannot be marked fulfilled. */
export async function noteOrderFulfilled(env: SettingsEnv, orderId: string): Promise<OrderResult> {
  const id = typeof orderId === 'string' ? orderId.trim() : '';
  const previous = await loadOrders(env);
  const order = previous.find((row) => row.id === id);
  if (!order) return refusal('not_found', 'That order is not on the ledger.');
  if (order.charged !== true) {
    return refusal('not_charged', 'This order was not charged, so it cannot be marked fulfilled.');
  }
  return refusal('not_charged', 'No capture is on this order, so it cannot be marked fulfilled.');
}
