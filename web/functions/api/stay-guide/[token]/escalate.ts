import { escalateFromNora, type AgentMeshEnv } from '../../../_lib/agent-mesh';
import type { AgentEnv } from '../../../_lib/agent/types';
import { corsJson } from '../../../_lib/data';
import { resolveConciergeStay } from '../../../_lib/guest-concierge';
import { readJsonBody } from '../../../_lib/json-body';
import { storageReadPaused } from '../../../_lib/kv-json';
import { isAlertPriority, isEscalationCategory } from '../../../../src/lib/agent-mesh-types';

const NO_STORE = { 'Cache-Control': 'no-store' };

type Env = AgentEnv & AgentMeshEnv;

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function stringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const rows = value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  return rows.length > 0 ? rows : undefined;
}

/**
 * Nora, or the guest thread she is on, posts a problem onto the shared agent bus.
 * The stay link is the credential. Private house access stays off the bus and off the owner text.
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  try {
    const resolved = await resolveConciergeStay(request, env, String(params.token ?? ''));
    if ('response' in resolved) return resolved.response;
    const parsed = await readJsonBody<Record<string, unknown>>(request);
    if (!parsed.ok) return parsed.response;
    const category = parsed.body.category;
    const priority = parsed.body.priority;
    if (category !== undefined && !isEscalationCategory(category)) {
      return corsJson(request, { error: 'That category is not on the bus.' }, 400, NO_STORE);
    }
    if (priority !== undefined && !isAlertPriority(priority)) {
      return corsJson(request, { error: 'That priority is not on the bus.' }, 400, NO_STORE);
    }
    const summary = textOf(parsed.body.summary ?? parsed.body.note);
    if (!summary.trim()) return corsJson(request, { error: 'Say what Nora could not solve.' }, 400, NO_STORE);
    const result = await escalateFromNora(env, {
      stay: resolved.stay,
      summary,
      category: isEscalationCategory(category) ? category : undefined,
      priority: isAlertPriority(priority) ? priority : undefined,
      deviceId: textOf(parsed.body.deviceId) || undefined,
      orderId: textOf(parsed.body.orderId) || undefined,
      suggestedActions: stringList(parsed.body.suggestedActions),
    });
    if (!result.ok) return corsJson(request, { error: result.error }, 400, NO_STORE);
    return corsJson(
      request,
      { ok: true, message: result.message, smsStatus: result.smsStatus, phone: result.phone },
      200,
      NO_STORE,
    );
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'This stay could not be read. Nothing was sent.' }, 503, NO_STORE);
    }
    return corsJson(request, { error: 'The escalation could not be filed.' }, 500, NO_STORE);
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
