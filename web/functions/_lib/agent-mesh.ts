/**
 * One priority bus for Muse, Amanda, Nora, and Apex.
 *
 * Urgent guest and house failures text Brandon through Twilio and land on
 * Muse and Amanda together. Routine Nora work stays on the bus so the desk
 * can see it, and it does not buzz the phone. Marketing notes wait for the
 * daily briefing. Door codes, Wi-Fi passwords, and API keys are stripped
 * before a row is saved and before a text is sent.
 */

import { PROPERTIES } from './data';
import { appendStayThread, loadConciergeChat, loadStayThread } from './guest-concierge';
import type { ConciergeStay, StayThreadMessage } from './guest-concierge';
import type { SettingsEnv } from './kv';
import { kvGet, kvPut, newId } from './kv-json';
import { mayReadHouse } from './roles';
import type { Role } from './roles';
import { listSmartAudit, listSmartDevices, providerConnectivity } from './smart-home';
import { isTwilioConfigured, sendTwilioSms } from './twilio-sms';
import {
  AGENT_IDENTITIES,
  CATEGORY_LABEL,
  isAgentIdentity,
  isAlertPriority,
  isBusStatus,
  isEscalationCategory,
  isTakeoverActor,
  type AgentBusContext,
  type AgentBusMessage,
  type AgentIdentity,
  type AlertPriority,
  type BusStatus,
  type ConciergeBudgetSnapshot,
  type DailyPhoneBriefing,
  type EscalationCategory,
  type NoraThreadSnapshot,
  type SmartHomeMeshSummary,
  type SmsDispatchStatus,
  type TakeoverAction,
  type UnifiedAgentSnapshot,
} from '../../src/lib/agent-mesh-types';

export type { AgentBusMessage, DailyPhoneBriefing, TakeoverAction, UnifiedAgentSnapshot };

export const BUS_KEY = 'uml:agentBus';
export const CONCIERGE_BUDGET_KEY = 'uml:conciergeBudget';
export const BRIEFING_SENT_KEY = 'uml:agentBriefingSent';
export const P1_SLA_MS = 15 * 60 * 1000;

const BUS_LIMIT = 200;

export type AgentMeshEnv = SettingsEnv & {
  HOST_DIGEST_TO?: string;
  DASHBOARD_PASSWORD?: string;
  MUSE_BOT_SECRET?: string;
  AMANDA_BOT_SECRET?: string;
  SEAM_API_KEY?: string;
  HOME_ASSISTANT_TOKEN?: string;
  HOME_ASSISTANT_TOKEN_RIVER?: string;
  HOME_ASSISTANT_TOKEN_RANCH?: string;
  HOME_ASSISTANT_TOKEN_LINDON?: string;
  SMARTTHINGS_PAT?: string;
  TUYA_CLIENT_ID?: string;
  TUYA_CLIENT_SECRET?: string;
};

export type PublishInput = {
  sender: AgentIdentity;
  summary: string;
  priority?: AlertPriority;
  category?: EscalationCategory;
  threadId?: string;
  recipients?: readonly AgentIdentity[];
  context?: Record<string, unknown>;
  redactValues?: readonly string[];
  /** An explicit relay or the daily briefing. Routine publishes leave this off. */
  forcePhone?: boolean;
};

export type PublishResult = {
  ok: true;
  message: AgentBusMessage;
  smsStatus: SmsDispatchStatus | 'not_required';
  phone: boolean;
};

export type MeshFailure = { ok: false; error: string };

const P0_CATEGORIES = new Set<EscalationCategory>([
  'smart_lock',
  'hvac_failure',
  'safety',
  'maintenance_emergency',
  'angry_guest',
  'unauthorized_access',
  'payment_fault',
]);

const P1_CATEGORIES = new Set<EscalationCategory>([
  'budget_cap',
  'vip_request',
  'group_booking',
  'purchase_proposal',
  'smart_home_alert',
]);

const P3_CATEGORIES = new Set<EscalationCategory>([
  'marketing_briefing',
  'occupancy_pacing',
  'campaign_roi',
]);

const DEFAULT_ACTIONS: Record<EscalationCategory, readonly string[]> = {
  smart_lock: ['Confirm the door is secure', 'Tell the guest you are on it', 'Send someone over if it stays stuck'],
  hvac_failure: ['Check the thermostat', 'Tell the guest the status', 'Book a technician if it stays down'],
  safety: ['Confirm everyone is safe', 'Call 911 if anyone is in danger', 'Stay on the thread until it is calm'],
  maintenance_emergency: ['Stop further damage', 'Tell the guest the next step', 'Book the repair'],
  angry_guest: ['Reply on the guest thread', 'Own the specific problem', 'Offer the next concrete step'],
  unauthorized_access: ['Confirm who is on site', 'Check the lock', 'Call the guest before changing access'],
  payment_fault: ['Confirm whether money moved', 'Do not retry a charge blindly', 'Tell the guest the status'],
  budget_cap: ['Compare the request with the saved cap', 'Approve or decline in one sentence', 'Do not buy past the cap without a yes'],
  vip_request: ['Say whether the house can do it', 'Name the cost if there is one', 'Reply on the guest thread'],
  group_booking: ['Confirm dates, headcount, and house', 'Check the calendar before promising', 'Reply with a clear next step'],
  nora_recommendation: ['Nora can send this without a phone alert'],
  comfort_adjustment: ['Nora can adjust comfort without a phone alert'],
  pre_arrival: ['Nora can send the pre-arrival note'],
  marketing_briefing: ['Read it in the daily phone briefing'],
  occupancy_pacing: ['Read the pace in the daily phone briefing'],
  campaign_roi: ['Read the return in the daily phone briefing'],
  purchase_proposal: ['Check the cap before buying', 'Name the item and the amount', 'Wait for a yes past the cap'],
  smart_home_alert: ['See which device failed', 'Keep access codes off the thread', 'Tell the guest what still works'],
  guest_thread: ['Reply on the guest thread'],
  other: ['Read the note', 'Reply on the thread or resolve it'],
};

const SECRET_FIELD =
  /^(door[_-]?code|entry[_-]?code|lock[_-]?code|pin|access[_-]?code|part[_-]?door[_-]?codes?|wifi[_-]?password|wi[_-]?fi[_-]?password|password|api[_-]?key|secret|auth[_-]?token|access[_-]?token|refresh[_-]?token|authorization|bearer|twilio[_-]?auth[_-]?token|account[_-]?sid)$/i;

const ENV_SECRET_KEYS = [
  'TWILIO_AUTH_TOKEN',
  'TWILIO_ACCOUNT_SID',
  'MUSE_BOT_SECRET',
  'AMANDA_BOT_SECRET',
  'DASHBOARD_PASSWORD',
  'SEAM_API_KEY',
  'HOME_ASSISTANT_TOKEN',
  'HOME_ASSISTANT_TOKEN_RIVER',
  'HOME_ASSISTANT_TOKEN_RANCH',
  'HOME_ASSISTANT_TOKEN_LINDON',
  'SMARTTHINGS_PAT',
  'TUYA_CLIENT_SECRET',
  'TUYA_CLIENT_ID',
] as const;

export function priorityForCategory(category: EscalationCategory): AlertPriority {
  if (P0_CATEGORIES.has(category)) return 'P0_URGENT';
  if (P1_CATEGORIES.has(category)) return 'P1_HIGH';
  if (P3_CATEGORIES.has(category)) return 'P3_DIGEST';
  return 'P2_ROUTINE';
}

/** Who hears this priority, and whether the owner phone rings now. */
export function routePriority(priority: AlertPriority): {
  recipients: AgentIdentity[];
  phone: boolean;
  autonomous: boolean;
  rollsIntoBriefing: boolean;
} {
  switch (priority) {
    case 'P0_URGENT':
      return { recipients: ['muse', 'amanda'], phone: true, autonomous: false, rollsIntoBriefing: true };
    case 'P1_HIGH':
      return { recipients: ['muse', 'amanda'], phone: false, autonomous: false, rollsIntoBriefing: true };
    case 'P2_ROUTINE':
      return { recipients: ['nora'], phone: false, autonomous: true, rollsIntoBriefing: false };
    case 'P3_DIGEST':
      return { recipients: ['muse'], phone: false, autonomous: true, rollsIntoBriefing: true };
  }
}

function denverDay(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Denver',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function envSecrets(env: AgentMeshEnv): string[] {
  const found: string[] = [];
  const bag = env as Record<string, unknown>;
  for (const key of ENV_SECRET_KEYS) {
    const value = bag[key];
    if (typeof value === 'string' && value.trim().length >= 8) found.push(value.trim());
  }
  return found;
}

function collectSecretValues(value: unknown, into: Set<string>): void {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length >= 4) into.add(trimmed);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectSecretValues(item, into);
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const item of Object.values(value as Record<string, unknown>)) collectSecretValues(item, into);
}

function collectSecrets(value: unknown, into: Set<string>): void {
  if (Array.isArray(value)) {
    for (const item of value) collectSecrets(item, into);
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_FIELD.test(key)) {
      collectSecretValues(item, into);
      continue;
    }
    collectSecrets(item, into);
  }
}

/** Strip credentials from any string that might be stored or texted. */
export function scrubAgentText(text: string, secrets: readonly string[] = []): string {
  let out = text;
  const unique = [...secrets]
    .map((item) => item.trim())
    .filter((item) => item.length >= 4)
    .sort((a, b) => b.length - a.length);
  for (const secret of unique) {
    if (out.includes(secret)) out = out.split(secret).join('[redacted]');
  }
  out = out
    .replace(/\b(?:door|entry|lock|gate|access)\s*codes?\b\s*(?:is|was|:|=)?\s*[#*]?\d{3,10}/gi, 'access code [redacted]')
    .replace(/\b(?:wi-?fi|wifi|network)\s*passwords?\b\s*(?:is|was|:|=)?\s*\S+/gi, 'wifi password [redacted]')
    .replace(/\b(?:api[_ -]?key|client[_ -]?secret|auth(?:orization)?|bearer)\b\s*[:=]\s*\S+/gi, '[redacted]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]{8,}/gi, '[redacted]')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, '[redacted]')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, '[redacted]')
    .replace(/\/stay\/[A-Za-z0-9_-]+/g, '/stay/[redacted]');
  return out.replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trim();
}

function cleanToken(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(trimmed)) return undefined;
  return trimmed;
}

function cleanRef(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!/^[A-Za-z0-9_.:-]{1,80}$/.test(trimmed)) return undefined;
  return trimmed;
}

function cleanProperty(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim().toLowerCase();
  if (!/^[a-z0-9-]{1,32}$/.test(trimmed)) return undefined;
  return trimmed;
}

function cleanFirstName(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const first = value.trim().split(/\s+/)[0] ?? '';
  if (!/^[A-Za-z][A-Za-z'’-]{0,39}$/.test(first)) return undefined;
  return first;
}

function cleanThreadId(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!/^[A-Za-z0-9_.:-]{6,100}$/.test(trimmed)) return fallback;
  return trimmed;
}

function cleanActions(value: unknown, secrets: readonly string[]): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const text = scrubAgentText(item, secrets).slice(0, 160);
    if (!text || text === '[redacted]' || text === 'wifi password [redacted]' || text === 'access code [redacted]') continue;
    out.push(text);
    if (out.length === 6) break;
  }
  return out.length > 0 ? out : undefined;
}

function buildContext(raw: Record<string, unknown> | undefined, secrets: readonly string[]): AgentBusContext {
  const source = raw ?? {};
  const context: AgentBusContext = {};
  const propertyId = cleanProperty(source.propertyId);
  const stayToken = cleanToken(source.stayToken);
  const guestFirstName = cleanFirstName(source.guestFirstName);
  const deviceId = cleanRef(source.deviceId);
  const orderId = cleanRef(source.orderId);
  const campaignId = cleanRef(source.campaignId);
  const suggestedActions = cleanActions(source.suggestedActions, secrets);
  if (propertyId) context.propertyId = propertyId;
  if (stayToken) context.stayToken = stayToken;
  if (guestFirstName) context.guestFirstName = guestFirstName;
  if (deviceId) context.deviceId = deviceId;
  if (orderId) context.orderId = orderId;
  if (campaignId) context.campaignId = campaignId;
  if (suggestedActions) context.suggestedActions = suggestedActions;
  return context;
}

function mergeRecipients(priority: AlertPriority, requested: readonly AgentIdentity[] | undefined): AgentIdentity[] {
  const required = routePriority(priority).recipients;
  const set = new Set<AgentIdentity>(required);
  for (const agent of requested ?? []) {
    if (isAgentIdentity(agent)) set.add(agent);
  }
  return AGENT_IDENTITIES.filter((agent) => set.has(agent));
}

function isMessage(value: unknown): value is AgentBusMessage {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<AgentBusMessage>;
  return Boolean(
    typeof row.id === 'string' &&
      typeof row.threadId === 'string' &&
      isAgentIdentity(row.sender) &&
      Array.isArray(row.recipients) &&
      isAlertPriority(row.priority) &&
      isBusStatus(row.status) &&
      isEscalationCategory(row.category) &&
      typeof row.summary === 'string' &&
      row.context &&
      typeof row.context === 'object' &&
      typeof row.createdAt === 'string' &&
      typeof row.updatedAt === 'string',
  );
}

async function readBus(env: AgentMeshEnv): Promise<AgentBusMessage[]> {
  const raw = await kvGet<unknown>(env, BUS_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(isMessage);
}

async function saveBus(env: AgentMeshEnv, messages: readonly AgentBusMessage[]): Promise<void> {
  const sorted = [...messages].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  await kvPut(env, BUS_KEY, sorted.slice(0, BUS_LIMIT));
}

async function replaceMessage(env: AgentMeshEnv, next: AgentBusMessage): Promise<void> {
  const messages = await readBus(env);
  const index = messages.findIndex((message) => message.id === next.id);
  if (index < 0) messages.unshift(next);
  else messages[index] = next;
  await saveBus(env, messages);
}

export async function dispatchOwnerPhone(
  env: AgentMeshEnv,
  text: string,
): Promise<{ smsStatus: SmsDispatchStatus }> {
  const body = scrubAgentText(text, envSecrets(env)).slice(0, 1400);
  const to = env.HOST_DIGEST_TO?.trim() ?? '';
  if (!to || !isTwilioConfigured(env)) return { smsStatus: 'not_configured' };
  const result = await sendTwilioSms(env, to, body);
  if (!result.error) return { smsStatus: 'sent' };
  if (/not configured/i.test(result.error)) return { smsStatus: 'not_configured' };
  return { smsStatus: 'failed' };
}

function phoneText(message: AgentBusMessage): string {
  const where = [message.context.propertyId, message.context.guestFirstName].filter(Boolean).join(' · ');
  const rank = message.priority === 'P0_URGENT' ? 'P0' : 'P1';
  return [ `UML ${rank} ${CATEGORY_LABEL[message.category]}`, where, message.summary, 'Open the host desk to take the thread.' ]
    .filter(Boolean)
    .join(' — ');
}

function phoneDue(message: AgentBusMessage, nowMs: number): boolean {
  if (message.status === 'resolved' || message.smsStatus === 'sent') return false;
  const last = message.phoneEscalatedAt ? Date.parse(message.phoneEscalatedAt) : Number.NaN;
  const cooled = !Number.isFinite(last) || nowMs - last >= P1_SLA_MS;
  if (!cooled) return false;
  if (message.priority === 'P0_URGENT') return true;
  if (message.priority === 'P1_HIGH' && message.status === 'open') {
    const created = Date.parse(message.createdAt);
    return Number.isFinite(created) && nowMs - created >= P1_SLA_MS;
  }
  return false;
}

/** Text Brandon for an unacknowledged high alert once the SLA has passed, and retry a failed urgent text. */
export async function sweepPhoneEscalations(env: AgentMeshEnv, now = new Date()): Promise<number> {
  const messages = await readBus(env);
  let changed = false;
  let sent = 0;
  const nowMs = now.getTime();
  for (const message of messages) {
    if (!phoneDue(message, nowMs)) continue;
    const result = await dispatchOwnerPhone(env, phoneText(message));
    message.smsStatus = result.smsStatus;
    message.phoneEscalatedAt = now.toISOString();
    message.updatedAt = now.toISOString();
    if (result.smsStatus === 'sent') sent += 1;
    changed = true;
  }
  if (changed) await saveBus(env, messages);
  return sent;
}

export async function publishAgentEvent(
  env: AgentMeshEnv,
  input: PublishInput,
  now = new Date(),
): Promise<PublishResult | MeshFailure> {
  if (!isAgentIdentity(input.sender)) return { ok: false, error: 'Say which agent is sending this.' };
  const category = input.category && isEscalationCategory(input.category) ? input.category : 'other';
  const priority = input.priority && isAlertPriority(input.priority) ? input.priority : priorityForCategory(category);
  const secrets = new Set<string>(envSecrets(env));
  for (const value of input.redactValues ?? []) {
    const trimmed = value.trim();
    if (trimmed.length >= 4) secrets.add(trimmed);
  }
  collectSecrets(input.context, secrets);
  const secretList = [...secrets];
  const context = buildContext(input.context, secretList);
  if (!context.suggestedActions) context.suggestedActions = [...DEFAULT_ACTIONS[category]];
  const hidden = [...secretList];
  if (context.stayToken) hidden.push(context.stayToken);
  const summary = scrubAgentText(input.summary ?? '', hidden).slice(0, 500);
  if (summary.length < 3 || summary === '[redacted]') {
    return { ok: false, error: 'That note had nothing left to send after private details were removed.' };
  }
  const route = routePriority(priority);
  const phone = Boolean(input.forcePhone) || route.phone;
  const stamp = now.toISOString();
  const id = newId('bus');
  const message: AgentBusMessage = {
    id,
    threadId: cleanThreadId(input.threadId, context.stayToken ? `stay:${context.stayToken}` : `mesh:${id}`),
    sender: input.sender,
    recipients: mergeRecipients(priority, input.recipients),
    priority,
    status: 'open',
    category,
    summary,
    context,
    createdAt: stamp,
    updatedAt: stamp,
  };
  let smsStatus: PublishResult['smsStatus'] = 'not_required';
  if (phone) {
    const dispatched = await dispatchOwnerPhone(env, phoneText(message));
    smsStatus = dispatched.smsStatus;
    message.smsStatus = dispatched.smsStatus;
    message.phoneEscalatedAt = stamp;
  }
  const existing = await readBus(env);
  existing.unshift(message);
  await saveBus(env, existing);
  return { ok: true, message, smsStatus, phone };
}

function propertyIdForName(name: string): string | undefined {
  const target = name.trim().toLowerCase();
  for (const [id, property] of Object.entries(PROPERTIES)) {
    if (property.name.trim().toLowerCase() === target) return id;
  }
  return undefined;
}

function staySecrets(stay: ConciergeStay): string[] {
  const found: string[] = [];
  const door = stay.guide.doorCode?.trim();
  const wifi = stay.guide.wifiPassword?.trim();
  if (door && door.length >= 4) found.push(door);
  if (wifi && wifi.length >= 4) found.push(wifi);
  for (const value of Object.values(stay.guide.partDoorCodes ?? {})) {
    const trimmed = value?.trim() ?? '';
    if (trimmed.length >= 4) found.push(trimmed);
  }
  return found;
}

export async function escalateFromNora(
  env: AgentMeshEnv,
  input: {
    stay?: ConciergeStay;
    summary: string;
    category?: EscalationCategory;
    priority?: AlertPriority;
    stayToken?: string;
    guestFirstName?: string;
    propertyId?: string;
    deviceId?: string;
    orderId?: string;
    campaignId?: string;
    suggestedActions?: string[];
    context?: Record<string, unknown>;
    redactValues?: readonly string[];
  },
  now = new Date(),
): Promise<PublishResult | MeshFailure> {
  const category = input.category && isEscalationCategory(input.category) ? input.category : 'other';
  const priority =
    input.priority && isAlertPriority(input.priority)
      ? input.priority
      : category === 'other'
        ? 'P1_HIGH'
        : priorityForCategory(category);
  const redact = [...(input.redactValues ?? [])];
  let stayToken = input.stayToken;
  let guestFirstName = input.guestFirstName;
  let propertyId = input.propertyId;
  if (input.stay) {
    stayToken = input.stay.token;
    guestFirstName = input.stay.guestName;
    propertyId = propertyIdForName(input.stay.propertyName) ?? propertyId;
    redact.push(...staySecrets(input.stay));
  }
  return publishAgentEvent(
    env,
    {
      sender: 'nora',
      summary: input.summary,
      category,
      priority,
      redactValues: redact,
      context: {
        ...(input.context ?? {}),
        stayToken,
        guestFirstName,
        propertyId,
        deviceId: input.deviceId,
        orderId: input.orderId,
        campaignId: input.campaignId,
        suggestedActions: input.suggestedActions,
      },
    },
    now,
  );
}

function findEscalation(
  messages: readonly AgentBusMessage[],
  input: { messageId?: string; stayToken: string },
): AgentBusMessage | undefined | 'mismatch' {
  if (input.messageId) {
    const named = messages.find((message) => message.id === input.messageId);
    if (!named) return undefined;
    if (named.context.stayToken && named.context.stayToken !== input.stayToken) return 'mismatch';
    return named;
  }
  return messages.find((message) => message.context.stayToken === input.stayToken && message.status !== 'resolved');
}

export async function takeoverGuestThread(
  env: AgentMeshEnv,
  action: TakeoverAction,
  now = new Date(),
): Promise<{ ok: true; thread: StayThreadMessage; message: AgentBusMessage } | MeshFailure> {
  if (!isTakeoverActor(action.actor)) return { ok: false, error: 'Muse, Amanda, or Brandon can take a guest thread.' };
  const stayToken = cleanToken(action.stayToken);
  if (!stayToken) return { ok: false, error: 'That stay link is not one this desk can answer.' };
  const secrets = envSecrets(env);
  const reply = scrubAgentText(action.reply ?? '', secrets).slice(0, 500);
  if (reply.length < 2) return { ok: false, error: 'Write a reply before taking the thread.' };
  const messages = await readBus(env);
  const existing = findEscalation(messages, { messageId: action.messageId, stayToken });
  if (existing === 'mismatch') return { ok: false, error: 'That alert is for a different stay.' };
  const thread = await appendStayThread(env, stayToken, 'host', reply);
  const stamp = now.toISOString();
  if (!existing) {
    const published = await publishAgentEvent(
      env,
      {
        sender: action.actor,
        summary: reply,
        category: 'guest_thread',
        priority: 'P2_ROUTINE',
        recipients: [action.actor, 'nora'],
        context: { stayToken },
        redactValues: secrets,
      },
      now,
    );
    if (!published.ok) return published;
    published.message.status = 'taken_over';
    published.message.takenOverBy = action.actor;
    published.message.updatedAt = stamp;
    await replaceMessage(env, published.message);
    return { ok: true, thread, message: published.message };
  }
  if (existing.status !== 'resolved') {
    existing.status = 'taken_over';
    existing.takenOverBy = action.actor;
    existing.updatedAt = stamp;
    if (!existing.acknowledgedAt) {
      existing.acknowledgedAt = stamp;
      existing.acknowledgedBy = action.actor;
    }
    if (!existing.recipients.includes(action.actor)) {
      existing.recipients = mergeRecipients(existing.priority, [...existing.recipients, action.actor]);
    }
  }
  await replaceMessage(env, existing);
  return { ok: true, thread, message: existing };
}

export async function replyThroughBus(
  env: AgentMeshEnv,
  input: {
    stayToken: string;
    actor: TakeoverAction['actor'];
    text: string;
    messageId?: string;
    resolve?: boolean;
  },
  now = new Date(),
): Promise<{ ok: true; thread: StayThreadMessage; message: AgentBusMessage } | MeshFailure> {
  if (!isTakeoverActor(input.actor)) return { ok: false, error: 'Muse, Amanda, or Brandon can reply on a guest thread.' };
  const stayToken = cleanToken(input.stayToken);
  if (!stayToken) return { ok: false, error: 'That stay link is not one this desk can answer.' };
  const text = scrubAgentText(input.text ?? '', envSecrets(env)).slice(0, 500);
  if (text.length < 2) return { ok: false, error: 'Write a reply first.' };
  const messages = await readBus(env);
  const existing = findEscalation(messages, { messageId: input.messageId, stayToken });
  if (existing === 'mismatch') return { ok: false, error: 'That alert is for a different stay.' };
  const thread = await appendStayThread(env, stayToken, 'host', text);
  const stamp = now.toISOString();
  if (existing) {
    existing.updatedAt = stamp;
    if (input.resolve && existing.status !== 'resolved') {
      existing.status = 'resolved';
      existing.resolvedAt = stamp;
      existing.resolvedBy = input.actor;
    }
    await replaceMessage(env, existing);
  }
  const published = await publishAgentEvent(
    env,
    {
      sender: input.actor,
      summary: text,
      category: 'guest_thread',
      priority: 'P2_ROUTINE',
      recipients: [input.actor, 'nora'],
      context: { stayToken, guestFirstName: existing?.context.guestFirstName, propertyId: existing?.context.propertyId },
    },
    now,
  );
  if (!published.ok) return published;
  return { ok: true, thread, message: existing ?? published.message };
}

export async function updateAgentAlert(
  env: AgentMeshEnv,
  input: {
    id: string;
    action: 'acknowledge' | 'assign' | 'resolve';
    actor: AgentIdentity;
    assignee?: AgentIdentity;
  },
  now = new Date(),
): Promise<{ ok: true; message: AgentBusMessage } | MeshFailure> {
  if (!isAgentIdentity(input.actor)) return { ok: false, error: 'Say who is updating this alert.' };
  const id = input.id.trim();
  if (!id) return { ok: false, error: 'Say which alert to update.' };
  const messages = await readBus(env);
  const message = messages.find((row) => row.id === id);
  if (!message) return { ok: false, error: 'That alert is not on the bus.' };
  const stamp = now.toISOString();
  if (input.action === 'acknowledge' && message.status !== 'resolved') {
    if (message.status === 'open') message.status = 'acknowledged';
    if (!message.acknowledgedAt) {
      message.acknowledgedAt = stamp;
      message.acknowledgedBy = input.actor;
    }
    message.updatedAt = stamp;
  } else if (input.action === 'assign') {
    if (!input.assignee || !isAgentIdentity(input.assignee)) return { ok: false, error: 'Say who should take this.' };
    message.recipients = mergeRecipients(message.priority, [...message.recipients, input.assignee]);
    if (message.status === 'open') message.status = 'acknowledged';
    if (!message.acknowledgedAt) {
      message.acknowledgedAt = stamp;
      message.acknowledgedBy = input.actor;
    }
    message.updatedAt = stamp;
  } else if (input.action === 'resolve' && message.status !== 'resolved') {
    message.status = 'resolved';
    message.resolvedAt = stamp;
    message.resolvedBy = input.actor;
    message.updatedAt = stamp;
  }
  await replaceMessage(env, message);
  return { ok: true, message };
}

export async function relayToOwnerPhone(
  env: AgentMeshEnv,
  input: { sender: AgentIdentity; summary?: string; messageId?: string },
  now = new Date(),
): Promise<PublishResult | MeshFailure> {
  if (!isAgentIdentity(input.sender)) return { ok: false, error: 'Say who is relaying this.' };
  if (input.messageId) {
    const messages = await readBus(env);
    const message = messages.find((row) => row.id === input.messageId);
    if (!message) return { ok: false, error: 'That alert is not on the bus.' };
    const dispatched = await dispatchOwnerPhone(env, phoneText(message));
    message.smsStatus = dispatched.smsStatus;
    message.phoneEscalatedAt = now.toISOString();
    message.updatedAt = now.toISOString();
    await replaceMessage(env, message);
    return { ok: true, message, smsStatus: dispatched.smsStatus, phone: true };
  }
  const summary = input.summary?.trim() ?? '';
  if (!summary) return { ok: false, error: 'Write what Brandon should see.' };
  return publishAgentEvent(
    env,
    {
      sender: input.sender,
      summary,
      category: 'guest_thread',
      priority: 'P1_HIGH',
      forcePhone: true,
    },
    now,
  );
}

export type BusFilter = {
  priority?: AlertPriority;
  status?: BusStatus;
  agent?: AgentIdentity;
  category?: EscalationCategory;
};

function visibleTo(message: AgentBusMessage, role: Role | undefined): boolean {
  if (!role || role === 'admin') return true;
  const propertyId = message.context.propertyId;
  if (!propertyId) return true;
  return mayReadHouse(role, propertyId);
}

export async function listAgentBus(
  env: AgentMeshEnv,
  filter: BusFilter = {},
  now = new Date(),
  role?: Role,
): Promise<AgentBusMessage[]> {
  await sweepPhoneEscalations(env, now);
  const messages = (await readBus(env)).filter((message) => visibleTo(message, role));
  return messages.filter((message) => {
    if (filter.priority && message.priority !== filter.priority) return false;
    if (filter.status && message.status !== filter.status) return false;
    if (filter.category && message.category !== filter.category) return false;
    if (filter.agent && message.sender !== filter.agent && !message.recipients.includes(filter.agent)) return false;
    return true;
  });
}

function active(message: AgentBusMessage): boolean {
  return message.status !== 'resolved';
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function sentenceWith(text: string, test: RegExp, fallback: string): string {
  return sentences(text).find((line) => test.test(line)) ?? fallback;
}

export function composeDailyPhoneBriefing(messages: readonly AgentBusMessage[], now = new Date()): DailyPhoneBriefing {
  const date = denverDay(now);
  const openP0 = messages.filter((message) => message.priority === 'P0_URGENT' && active(message));
  const openP1 = messages.filter((message) => message.priority === 'P1_HIGH' && active(message));
  const digests = messages.filter(
    (message) =>
      message.priority === 'P3_DIGEST' ||
      message.category === 'marketing_briefing' ||
      message.category === 'occupancy_pacing' ||
      message.category === 'campaign_roi',
  );
  const latest = digests[0];
  const marketingLine = latest?.summary ?? 'No marketing briefing is on the bus yet.';
  const blob = digests.map((message) => message.summary).join(' ');
  const occupancyLine = sentenceWith(blob, /occupancy/i, 'Occupancy pacing was not in the latest briefing.');
  const roiLine = sentenceWith(blob, /\broi\b/i, 'Campaign ROI was not in the latest briefing.');
  const urgentLines = [...openP0, ...openP1]
    .slice(0, 4)
    .map((message) => `${message.priority === 'P0_URGENT' ? 'P0' : 'P1'}: ${message.summary}`);
  const headline = openP0.length
    ? `${openP0.length} urgent ${openP0.length === 1 ? 'item needs' : 'items need'} you`
    : openP1.length
      ? `${openP1.length} high-priority ${openP1.length === 1 ? 'item is' : 'items are'} waiting`
      : 'Nothing urgent is waiting';
  const digest = scrubAgentText(
    [`UML ${date}.`, `${headline}.`, ...urgentLines, marketingLine].join(' '),
    [],
  ).slice(0, 700);
  return {
    date,
    headline,
    openP0: openP0.length,
    openP1: openP1.length,
    urgentLines,
    marketingLine,
    occupancyLine,
    roiLine,
    digest,
  };
}

function money(value: number): string {
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function moneyNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.round(value * 100) / 100;
}

function budgetSnapshot(raw: unknown, openBudgetQuestions: number): ConciergeBudgetSnapshot {
  if (!raw || typeof raw !== 'object') {
    return {
      capUsd: null,
      spentUsd: 0,
      remainingUsd: null,
      status: 'unset',
      line: openBudgetQuestions
        ? `${openBudgetQuestions} budget ${openBudgetQuestions === 1 ? 'question is' : 'questions are'} open, and no cap is saved yet.`
        : 'No concierge budget is saved yet.',
    };
  }
  const row = raw as { capUsd?: unknown; spentUsd?: unknown };
  const capUsd = row.capUsd === null ? null : moneyNumber(row.capUsd);
  const spentUsd = moneyNumber(row.spentUsd) ?? 0;
  if (capUsd === null && spentUsd === 0 && row.capUsd === undefined && row.spentUsd === undefined) {
    return {
      capUsd: null,
      spentUsd: 0,
      remainingUsd: null,
      status: 'unset',
      line: 'No concierge budget is saved yet.',
    };
  }
  const remainingUsd = capUsd === null ? null : Math.round((capUsd - spentUsd) * 100) / 100;
  const status = capUsd === null ? 'unset' : spentUsd > capUsd ? 'over_cap' : spentUsd === capUsd ? 'at_cap' : 'within_cap';
  const capLine = capUsd === null ? 'No cap is set' : `Cap ${money(capUsd)}`;
  const question = openBudgetQuestions ? ` ${openBudgetQuestions} cap ${openBudgetQuestions === 1 ? 'question is' : 'questions are'} open.` : '';
  return {
    capUsd,
    spentUsd,
    remainingUsd,
    status,
    line: `${capLine}. Spent ${money(spentUsd)}.${remainingUsd === null ? '' : ` ${money(remainingUsd)} left.`}${question}`,
  };
}

async function smartHomeSummary(env: AgentMeshEnv, role: Role | undefined): Promise<SmartHomeMeshSummary> {
  try {
    const devices = (await listSmartDevices(env)).filter((device) => !role || role === 'admin' || mayReadHouse(role, device.propertyId));
    const providers = providerConnectivity(env);
    const audit = (await listSmartAudit(env, 20)).filter((entry) => !role || role === 'admin' || mayReadHouse(role, entry.propertyId));
    const recentFaults = audit.filter((entry) => entry.executed === false).length;
    const providersConfigured = providers.filter((provider) => provider.configured).length;
    if (devices.length === 0) {
      return {
        deviceCount: 0,
        providersConfigured,
        recentFaults,
        line: 'No smart-home devices are registered.',
      };
    }
    return {
      deviceCount: devices.length,
      providersConfigured,
      recentFaults,
      line: `${devices.length} devices registered. ${providersConfigured} of ${providers.length} providers configured. ${recentFaults} recent ${recentFaults === 1 ? 'command did not run' : 'commands did not run'}.`,
    };
  } catch {
    return {
      deviceCount: 0,
      providersConfigured: 0,
      recentFaults: 0,
      line: 'The smart-home registry could not be read.',
    };
  }
}

async function noraThreadSnapshots(
  env: AgentMeshEnv,
  messages: readonly AgentBusMessage[],
): Promise<NoraThreadSnapshot[]> {
  const tokens: string[] = [];
  const grouped = new Map<string, AgentBusMessage[]>();
  for (const message of messages) {
    const stayToken = message.context.stayToken;
    if (!stayToken) continue;
    const list = grouped.get(stayToken);
    if (list) list.push(message);
    else {
      grouped.set(stayToken, [message]);
      tokens.push(stayToken);
    }
  }
  const rows: NoraThreadSnapshot[] = [];
  for (const stayToken of tokens) {
    if (rows.length >= 12) break;
    const related = grouped.get(stayToken) ?? [];
    const latest = related[0];
    if (!latest) continue;
    let thread: StayThreadMessage[] = [];
    let lastChat = '';
    try {
      thread = await loadStayThread(env, stayToken);
      const chat = await loadConciergeChat(env, stayToken);
      lastChat = chat[chat.length - 1]?.text ?? '';
    } catch {
      thread = [];
    }
    const lastThread = thread[thread.length - 1]?.text ?? '';
    const lastLine = scrubAgentText(lastThread || lastChat || latest.summary).slice(0, 180);
    rows.push({
      stayToken,
      guestFirstName: latest.context.guestFirstName || 'Guest',
      propertyId: latest.context.propertyId || '',
      openEscalations: related.filter((message) => message.status === 'open' || message.status === 'acknowledged').length,
      threadCount: thread.length,
      lastLine,
      updatedAt: latest.updatedAt,
    });
  }
  return rows;
}

export async function queryUnifiedAgentState(
  env: AgentMeshEnv,
  now = new Date(),
  role?: Role,
): Promise<UnifiedAgentSnapshot> {
  await sweepPhoneEscalations(env, now);
  const messages = (await readBus(env)).filter((message) => visibleTo(message, role));
  const openBudgetQuestions = messages.filter(
    (message) => message.category === 'budget_cap' && (message.status === 'open' || message.status === 'acknowledged'),
  ).length;
  const budgetRaw = await kvGet<unknown>(env, CONCIERGE_BUDGET_KEY, null);
  const [smartHome, noraThreads] = await Promise.all([
    smartHomeSummary(env, role),
    noraThreadSnapshots(env, messages),
  ]);
  return {
    at: now.toISOString(),
    openP0: messages.filter((message) => message.priority === 'P0_URGENT' && active(message)),
    openP1: messages.filter((message) => message.priority === 'P1_HIGH' && active(message)),
    noraThreads,
    smartHome,
    conciergeBudget: budgetSnapshot(budgetRaw, openBudgetQuestions),
    marketingBriefing: composeDailyPhoneBriefing(messages, now),
  };
}

export async function loadDailyPhoneBriefing(env: AgentMeshEnv, now = new Date(), role?: Role): Promise<DailyPhoneBriefing> {
  await sweepPhoneEscalations(env, now);
  const messages = (await readBus(env)).filter((message) => visibleTo(message, role));
  return composeDailyPhoneBriefing(messages, now);
}

export async function deliverDailyPhoneBriefing(
  env: AgentMeshEnv,
  now = new Date(),
  role?: Role,
): Promise<{ briefing: DailyPhoneBriefing; smsStatus: SmsDispatchStatus; alreadySent: boolean }> {
  const date = denverDay(now);
  const prior = await kvGet<{ date?: string; smsStatus?: SmsDispatchStatus }>(env, BRIEFING_SENT_KEY, {});
  const briefing = await loadDailyPhoneBriefing(env, now, role);
  if (prior.date === date && prior.smsStatus === 'sent') {
    return { briefing, smsStatus: 'sent', alreadySent: true };
  }
  const sms = await dispatchOwnerPhone(env, briefing.digest);
  await kvPut(env, BRIEFING_SENT_KEY, { date, smsStatus: sms.smsStatus, at: now.toISOString() });
  return { briefing, smsStatus: sms.smsStatus, alreadySent: false };
}
