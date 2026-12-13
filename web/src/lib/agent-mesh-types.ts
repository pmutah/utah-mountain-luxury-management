/**
 * Shared contract for the Muse ↔ Amanda ↔ Nora ↔ Apex loop.
 *
 * One bus carries every inter-agent event. Priority decides who is interrupted.
 * Free text never holds a door code, a Wi-Fi password, or an API key; those
 * stay off the log and off the owner text.
 */

export const AGENT_IDENTITIES = ['muse', 'amanda', 'nora', 'marketing_genius', 'owner'] as const;
export type AgentIdentity = (typeof AGENT_IDENTITIES)[number];

export const ALERT_PRIORITIES = ['P0_URGENT', 'P1_HIGH', 'P2_ROUTINE', 'P3_DIGEST'] as const;
export type AlertPriority = (typeof ALERT_PRIORITIES)[number];

export const ESCALATION_CATEGORIES = [
  'smart_lock',
  'hvac_failure',
  'safety',
  'maintenance_emergency',
  'angry_guest',
  'unauthorized_access',
  'payment_fault',
  'budget_cap',
  'vip_request',
  'group_booking',
  'nora_recommendation',
  'comfort_adjustment',
  'pre_arrival',
  'marketing_briefing',
  'occupancy_pacing',
  'campaign_roi',
  'purchase_proposal',
  'smart_home_alert',
  'guest_thread',
  'other',
] as const;
export type EscalationCategory = (typeof ESCALATION_CATEGORIES)[number];

export const BUS_STATUSES = ['open', 'acknowledged', 'taken_over', 'resolved'] as const;
export type BusStatus = (typeof BUS_STATUSES)[number];

/** What the phone dispatcher actually did. Routine events leave this unset. */
export const SMS_STATUSES = ['sent', 'not_configured', 'failed'] as const;
export type SmsDispatchStatus = (typeof SMS_STATUSES)[number];

export type AgentBusContext = {
  propertyId?: string;
  stayToken?: string;
  guestFirstName?: string;
  deviceId?: string;
  orderId?: string;
  campaignId?: string;
  suggestedActions?: string[];
};

export type AgentBusMessage = {
  id: string;
  threadId: string;
  sender: AgentIdentity;
  recipients: AgentIdentity[];
  priority: AlertPriority;
  status: BusStatus;
  category: EscalationCategory;
  summary: string;
  context: AgentBusContext;
  createdAt: string;
  updatedAt: string;
  acknowledgedBy?: AgentIdentity;
  acknowledgedAt?: string;
  takenOverBy?: AgentIdentity;
  resolvedBy?: AgentIdentity;
  resolvedAt?: string;
  smsStatus?: SmsDispatchStatus;
  phoneEscalatedAt?: string;
};

export type TakeoverAction = {
  messageId?: string;
  stayToken: string;
  actor: 'muse' | 'amanda' | 'owner';
  reply: string;
};

export type NoraThreadSnapshot = {
  stayToken: string;
  guestFirstName: string;
  propertyId: string;
  openEscalations: number;
  threadCount: number;
  lastLine: string;
  updatedAt: string;
};

export type SmartHomeMeshSummary = {
  deviceCount: number;
  providersConfigured: number;
  recentFaults: number;
  line: string;
};

export type ConciergeBudgetStatus = 'unset' | 'within_cap' | 'at_cap' | 'over_cap';

export type ConciergeBudgetSnapshot = {
  capUsd: number | null;
  spentUsd: number;
  remainingUsd: number | null;
  status: ConciergeBudgetStatus;
  line: string;
};

export type DailyPhoneBriefing = {
  date: string;
  headline: string;
  openP0: number;
  openP1: number;
  urgentLines: string[];
  marketingLine: string;
  occupancyLine: string;
  roiLine: string;
  /** One crisp text Brandon can read on his phone. */
  digest: string;
};

export type UnifiedAgentSnapshot = {
  at: string;
  openP0: AgentBusMessage[];
  openP1: AgentBusMessage[];
  noraThreads: NoraThreadSnapshot[];
  smartHome: SmartHomeMeshSummary;
  conciergeBudget: ConciergeBudgetSnapshot;
  marketingBriefing: DailyPhoneBriefing;
};

export const AGENT_LABEL: Record<AgentIdentity, string> = {
  muse: 'Muse',
  amanda: 'Amanda',
  nora: 'Nora',
  marketing_genius: 'Apex',
  owner: 'Brandon',
};

export const AGENT_ROLE: Record<AgentIdentity, string> = {
  muse: 'Owner phone',
  amanda: 'Grokbot',
  nora: 'Guest concierge',
  marketing_genius: 'Marketing genius',
  owner: 'Host',
};

export const PRIORITY_LABEL: Record<AlertPriority, string> = {
  P0_URGENT: 'Urgent',
  P1_HIGH: 'High',
  P2_ROUTINE: 'Routine',
  P3_DIGEST: 'Digest',
};

export const CATEGORY_LABEL: Record<EscalationCategory, string> = {
  smart_lock: 'Smart lock',
  hvac_failure: 'HVAC failure',
  safety: 'Safety',
  maintenance_emergency: 'Maintenance emergency',
  angry_guest: 'Guest complaint',
  unauthorized_access: 'Unexpected access',
  payment_fault: 'Payment fault',
  budget_cap: 'Budget cap',
  vip_request: 'Luxury request',
  group_booking: 'Group booking',
  nora_recommendation: 'Nora recommendation',
  comfort_adjustment: 'Comfort adjustment',
  pre_arrival: 'Pre-arrival',
  marketing_briefing: 'Marketing briefing',
  occupancy_pacing: 'Occupancy pacing',
  campaign_roi: 'Campaign return',
  purchase_proposal: 'Purchase proposal',
  smart_home_alert: 'Smart home',
  guest_thread: 'Guest thread',
  other: 'Note',
};

export function isAgentIdentity(value: unknown): value is AgentIdentity {
  return typeof value === 'string' && (AGENT_IDENTITIES as readonly string[]).includes(value);
}

export function isAlertPriority(value: unknown): value is AlertPriority {
  return typeof value === 'string' && (ALERT_PRIORITIES as readonly string[]).includes(value);
}

export function isEscalationCategory(value: unknown): value is EscalationCategory {
  return typeof value === 'string' && (ESCALATION_CATEGORIES as readonly string[]).includes(value);
}

export function isBusStatus(value: unknown): value is BusStatus {
  return typeof value === 'string' && (BUS_STATUSES as readonly string[]).includes(value);
}

export function isTakeoverActor(value: unknown): value is TakeoverAction['actor'] {
  return value === 'muse' || value === 'amanda' || value === 'owner';
}
