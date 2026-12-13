import { hostDenied, hostOnly } from '../../_lib/auth';
import {
  deliverDailyPhoneBriefing,
  escalateFromNora,
  listAgentBus,
  loadDailyPhoneBriefing,
  publishAgentEvent,
  queryUnifiedAgentState,
  relayToOwnerPhone,
  replyThroughBus,
  takeoverGuestThread,
  updateAgentAlert,
  type AgentMeshEnv,
} from '../../_lib/agent-mesh';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { storageReadPaused } from '../../_lib/kv-json';
import { callingAgent } from '../../_lib/muse/auth';
import { refuseReadOnly, resolveCaller } from '../../_lib/roles';
import type { Role } from '../../_lib/roles';
import {
  isAgentIdentity,
  isAlertPriority,
  isBusStatus,
  isEscalationCategory,
  isTakeoverActor,
  type AgentIdentity,
} from '../../../src/lib/agent-mesh-types';

const NO_STORE = { 'Cache-Control': 'no-store' };

function hostRole(request: Request, env: AgentMeshEnv): Role {
  const caller = resolveCaller(request, env);
  return caller.kind === 'host' ? caller.role : 'admin';
}

function actorOf(request: Request, env: AgentMeshEnv, body: Record<string, unknown>): AgentIdentity {
  if (isAgentIdentity(body.sender)) return body.sender;
  if (isAgentIdentity(body.actor)) return body.actor;
  const who = callingAgent(request, env);
  if (who === 'amanda') return 'amanda';
  if (who === 'muse') return 'muse';
  return 'owner';
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value;
  }
  return '';
}

function optionalText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  return value as Record<string, unknown>;
}

function stringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const rows = value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  return rows.length > 0 ? rows : undefined;
}

function paused(request: Request) {
  return corsJson(request, { error: 'Saved alerts could not be read. Nothing was changed.' }, 503, NO_STORE);
}

function failed(request: Request) {
  return corsJson(request, { error: 'The agent bus could not be updated.' }, 500, NO_STORE);
}

export const onRequestGet: PagesFunction<AgentMeshEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  try {
    const role = hostRole(request, env);
    const url = new URL(request.url);
    const view = url.searchParams.get('view');
    if (view === 'snapshot') {
      const snapshot = await queryUnifiedAgentState(env, new Date(), role);
      return corsJson(request, { snapshot }, 200, NO_STORE);
    }
    if (view === 'briefing') {
      const briefing = await loadDailyPhoneBriefing(env, new Date(), role);
      return corsJson(request, { briefing }, 200, NO_STORE);
    }
    const priority = url.searchParams.get('priority');
    const status = url.searchParams.get('status');
    const agent = url.searchParams.get('agent');
    const category = url.searchParams.get('category');
    if (priority && !isAlertPriority(priority)) return corsJson(request, { error: 'That priority is not on the bus.' }, 400, NO_STORE);
    if (status && !isBusStatus(status)) return corsJson(request, { error: 'That status is not on the bus.' }, 400, NO_STORE);
    if (agent && !isAgentIdentity(agent)) return corsJson(request, { error: 'That agent is not on the bus.' }, 400, NO_STORE);
    if (category && !isEscalationCategory(category)) return corsJson(request, { error: 'That category is not on the bus.' }, 400, NO_STORE);
    const messages = await listAgentBus(
      env,
      {
        priority: isAlertPriority(priority) ? priority : undefined,
        status: isBusStatus(status) ? status : undefined,
        agent: isAgentIdentity(agent) ? agent : undefined,
        category: isEscalationCategory(category) ? category : undefined,
      },
      new Date(),
      role,
    );
    return corsJson(request, { messages }, 200, NO_STORE);
  } catch (err) {
    if (storageReadPaused(err)) return paused(request);
    return corsJson(request, { error: 'The agent bus could not be read.' }, 500, NO_STORE);
  }
};

export const onRequestPost: PagesFunction<AgentMeshEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;
  const action = typeof body.action === 'string' && body.action.trim() ? body.action.trim() : 'publish';
  const sender = actorOf(request, env, body);
  const category = body.category;
  const priority = body.priority;
  if (category !== undefined && !isEscalationCategory(category)) {
    return corsJson(request, { error: 'That category is not on the bus.' }, 400, NO_STORE);
  }
  if (priority !== undefined && !isAlertPriority(priority)) {
    return corsJson(request, { error: 'That priority is not on the bus.' }, 400, NO_STORE);
  }
  try {
    if (action === 'send_daily_briefing') {
      const delivered = await deliverDailyPhoneBriefing(env, new Date(), hostRole(request, env));
      return corsJson(request, delivered, 200, NO_STORE);
    }
    if (action === 'takeover_thread') {
      const actor = isTakeoverActor(body.actor) ? body.actor : isTakeoverActor(sender) ? sender : 'owner';
      const result = await takeoverGuestThread(env, {
        messageId: optionalText(body.messageId),
        stayToken: textOf(body.stayToken),
        actor,
        reply: firstText(body.reply, body.text, body.summary),
      });
      if (!result.ok) return corsJson(request, { error: result.error }, 400, NO_STORE);
      return corsJson(request, { ok: true, message: result.message, thread: result.thread, smsStatus: 'not_required', phone: false }, 200, NO_STORE);
    }
    if (action === 'reply') {
      const actor = isTakeoverActor(body.actor) ? body.actor : isTakeoverActor(sender) ? sender : 'owner';
      const result = await replyThroughBus(env, {
        stayToken: textOf(body.stayToken),
        actor,
        text: firstText(body.text, body.reply, body.summary),
        messageId: optionalText(body.messageId),
        resolve: body.resolve === true,
      });
      if (!result.ok) return corsJson(request, { error: result.error }, 400, NO_STORE);
      return corsJson(request, { ok: true, message: result.message, thread: result.thread, smsStatus: 'not_required', phone: false }, 200, NO_STORE);
    }
    if (action === 'relay_to_owner_phone') {
      const result = await relayToOwnerPhone(env, {
        sender,
        summary: optionalText(body.summary),
        messageId: optionalText(body.messageId),
      });
      if (!result.ok) return corsJson(request, { error: result.error }, 400, NO_STORE);
      return corsJson(request, result, 200, NO_STORE);
    }
    if (action === 'escalate') {
      const context = asRecord(body.context);
      const result = await escalateFromNora(env, {
        summary: textOf(body.summary),
        category: isEscalationCategory(category) ? category : undefined,
        priority: isAlertPriority(priority) ? priority : undefined,
        stayToken: optionalText(body.stayToken) ?? optionalText(context?.stayToken),
        propertyId: optionalText(body.propertyId) ?? optionalText(context?.propertyId),
        deviceId: optionalText(body.deviceId) ?? optionalText(context?.deviceId),
        orderId: optionalText(body.orderId) ?? optionalText(context?.orderId),
        campaignId: optionalText(body.campaignId) ?? optionalText(context?.campaignId),
        suggestedActions: stringList(body.suggestedActions) ?? stringList(context?.suggestedActions),
        context,
      });
      if (!result.ok) return corsJson(request, { error: result.error }, 400, NO_STORE);
      return corsJson(request, result, 200, NO_STORE);
    }
    if (action !== 'publish') return corsJson(request, { error: 'That bus action is not supported.' }, 400, NO_STORE);
    const result = await publishAgentEvent(env, {
      sender,
      summary: textOf(body.summary),
      category: isEscalationCategory(category) ? category : undefined,
      priority: isAlertPriority(priority) ? priority : undefined,
      threadId: optionalText(body.threadId),
      recipients: Array.isArray(body.recipients) ? body.recipients.filter(isAgentIdentity) : undefined,
      context: asRecord(body.context),
      forcePhone: body.forcePhone === true,
    });
    if (!result.ok) return corsJson(request, { error: result.error }, 400, NO_STORE);
    return corsJson(request, result, 200, NO_STORE);
  } catch (err) {
    if (storageReadPaused(err)) return paused(request);
    return failed(request);
  }
};

export const onRequestPatch: PagesFunction<AgentMeshEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return parsed.response;
  const action = parsed.body.action;
  if (action !== 'acknowledge' && action !== 'assign' && action !== 'resolve') {
    return corsJson(request, { error: 'Say whether to acknowledge, assign, or resolve this alert.' }, 400, NO_STORE);
  }
  try {
    const result = await updateAgentAlert(env, {
      id: textOf(parsed.body.id),
      action,
      actor: actorOf(request, env, parsed.body),
      assignee: isAgentIdentity(parsed.body.assignee) ? parsed.body.assignee : undefined,
    });
    if (!result.ok) {
      const status = result.error === 'That alert is not on the bus.' ? 404 : 400;
      return corsJson(request, { error: result.error }, status, NO_STORE);
    }
    return corsJson(request, result, 200, NO_STORE);
  } catch (err) {
    if (storageReadPaused(err)) return paused(request);
    return failed(request);
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
