/**
 * Shared types for Nora's purchasing desk and cross-stay memory.
 *
 * Money is integer cents. The conservative house default is $150 per stay and $75 per order
 * until an owner, Muse, or Amanda raises it for a property or a single stay.
 */

export const CONCIERGE_PROPERTIES = ['river', 'ranch', 'lindon'] as const;
export type PropertyId = (typeof CONCIERGE_PROPERTIES)[number];

export const CONCIERGE_MERCHANTS = [
  'amazon',
  'walmart',
  'uber_eats',
  'grocery_delivery',
  'local_outfitter',
] as const;
export type ConciergeMerchant = (typeof CONCIERGE_MERCHANTS)[number];

export const ORDER_STATUSES = [
  'proposed',
  'confirmed',
  'submitted',
  'fulfilled',
  'declined',
  'refunded',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Guest approval plus anything already handed to a pathway. Refunds and declines do not spend the cap. */
export const COMMITTED_ORDER_STATUSES = ['confirmed', 'submitted', 'fulfilled'] as const;
export type CommittedOrderStatus = (typeof COMMITTED_ORDER_STATUSES)[number];

export const EXECUTION_MODES = ['sandbox', 'queued_for_card_rail', 'cart_handoff', 'live_dispatch'] as const;
export type ExecutionMode = (typeof EXECUTION_MODES)[number];

export const STAY_PHASES = ['pre_arrival', 'arrival_day', 'in_stay', 'checkout_eve', 'post_stay'] as const;
export type StayPhase = (typeof STAY_PHASES)[number];

export const NORA_TONE_IDS = ['family', 'luxury', 'executive', 'default'] as const;
export type NoraToneId = (typeof NORA_TONE_IDS)[number];

export const DEFAULT_STAY_CAP_CENTS = 15_000;
export const DEFAULT_ORDER_CAP_CENTS = 7_500;
export const MAX_STAY_CAP_CENTS = 500_000;
export const MAX_ORDER_CAP_CENTS = 200_000;

export const PROPERTY_BUDGET_LABELS: Record<PropertyId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const MERCHANT_LABELS: Record<ConciergeMerchant, string> = {
  amazon: 'Amazon',
  walmart: 'Walmart',
  uber_eats: 'Uber Eats',
  grocery_delivery: 'Grocery delivery',
  local_outfitter: 'Local outfitters',
};

export type PropertyBudgetPolicy = {
  propertyId: PropertyId;
  stayCapCents: number;
  perOrderCapCents: number;
  merchants: Record<ConciergeMerchant, boolean>;
  updatedAt?: string;
  updatedBy?: string;
};

export type StayBudgetOverride = {
  stayKey: string;
  propertyId: PropertyId;
  stayCapCents?: number;
  perOrderCapCents?: number;
  merchants?: Partial<Record<ConciergeMerchant, boolean>>;
  note?: string;
  updatedAt: string;
  updatedBy?: string;
};

export type OrderLineItem = {
  name: string;
  quantity: number;
  unitPriceCents: number;
};

export type OrderAuditEntry = {
  at: string;
  action: string;
  note: string;
};

export type ConciergeOrderRecord = {
  id: string;
  stayKey: string;
  propertyId: PropertyId;
  guestName: string;
  merchant: ConciergeMerchant;
  status: OrderStatus;
  items: OrderLineItem[];
  deliveryEstimateCents: number;
  tipCents: number;
  totalCents: number;
  deliveryWindow: string;
  remainingCentsAtProposal: number;
  guestNote: string;
  executionMode?: ExecutionMode;
  sandbox?: boolean;
  /** True only after a processor capture id exists. Sandbox and queued rails stay false. */
  charged: boolean;
  adapterDetail?: string;
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string;
  audit: OrderAuditEntry[];
};

export type GuestMemoryProfile = {
  key: string;
  displayName?: string;
  pillows?: string;
  coffee?: string;
  pantryFavorites: string[];
  dietary: string[];
  interests: string[];
  occasions: string[];
  notes: string[];
  toneHint?: NoraToneId;
  stayCount: number;
  updatedAt: string;
};

export type NoraPartyProfile = {
  adults?: number;
  children?: number;
  occasion?: string;
  purpose?: string;
  tags?: string[];
  notes?: string;
};

export type NoraToneProfile = {
  id: NoraToneId;
  label: string;
  voice: string;
};

export type ProactiveCueKind =
  | 'weather'
  | 'snow'
  | 'river'
  | 'trail'
  | 'dining'
  | 'checkin'
  | 'comfort'
  | 'checkout'
  | 'memory';

export type ButlerInstinct = 'quietly_handle' | 'propose' | 'stay_available';

export type ProactiveCue = {
  id: string;
  phase: StayPhase;
  kind: ProactiveCueKind;
  instinct: ButlerInstinct;
  suggestion: string;
};

export type CardRailStatus = {
  ready: boolean;
  executionMode: 'sandbox' | 'queued_for_card_rail';
  sandbox: boolean;
  label: string;
};

export type StayBudgetStatus = {
  propertyId: PropertyId;
  stayKey: string;
  capCents: number;
  perOrderCapCents: number;
  spentCents: number;
  remainingCents: number;
  merchants: Record<ConciergeMerchant, boolean>;
  overrideActive: boolean;
  cardRail: CardRailStatus;
};

export type PropertySpend = {
  committedCents: number;
  orderCount: number;
};

export type SpendSummary = {
  committedCents: number;
  proposedCents: number;
  refundedCents: number;
  declinedCount: number;
  byStatus: Record<OrderStatus, { count: number; cents: number }>;
  byProperty: Partial<Record<PropertyId, PropertySpend>>;
};

export function defaultMerchantAllowlist(): Record<ConciergeMerchant, boolean> {
  return {
    amazon: true,
    walmart: true,
    uber_eats: true,
    grocery_delivery: true,
    local_outfitter: true,
  };
}

function defaultPolicy(propertyId: PropertyId): PropertyBudgetPolicy {
  return {
    propertyId,
    stayCapCents: DEFAULT_STAY_CAP_CENTS,
    perOrderCapCents: DEFAULT_ORDER_CAP_CENTS,
    merchants: defaultMerchantAllowlist(),
  };
}

/** $150 per stay and $75 per order at River, Ranch, and Lindon until a host changes them. */
export const DEFAULT_PROPERTY_BUDGETS: Record<PropertyId, PropertyBudgetPolicy> = {
  river: defaultPolicy('river'),
  ranch: defaultPolicy('ranch'),
  lindon: defaultPolicy('lindon'),
};

export function isPropertyId(value: unknown): value is PropertyId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

export function isMerchant(value: unknown): value is ConciergeMerchant {
  return (
    value === 'amazon' ||
    value === 'walmart' ||
    value === 'uber_eats' ||
    value === 'grocery_delivery' ||
    value === 'local_outfitter'
  );
}

export function isOrderStatus(value: unknown): value is OrderStatus {
  return (
    value === 'proposed' ||
    value === 'confirmed' ||
    value === 'submitted' ||
    value === 'fulfilled' ||
    value === 'declined' ||
    value === 'refunded'
  );
}

export function isCommittedStatus(status: OrderStatus): status is CommittedOrderStatus {
  return status === 'confirmed' || status === 'submitted' || status === 'fulfilled';
}

export function formatCents(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.trunc(cents) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  return `${sign}$${dollars.toLocaleString('en-US')}.${String(remainder).padStart(2, '0')}`;
}

/** Dollars typed in the host desk, stored as cents. Rejects blanks and fractions past two places. */
export function parseDollarsToCents(raw: string): number | null {
  const trimmed = raw.trim().replace(/[$,]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [whole, frac = ''] = trimmed.split('.');
  const cents = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  if (!Number.isInteger(cents) || cents > MAX_STAY_CAP_CENTS) return null;
  return cents;
}

export function centsToDollarInput(cents: number): string {
  const safe = Number.isInteger(cents) && cents >= 0 ? cents : 0;
  return (safe / 100).toFixed(2);
}
