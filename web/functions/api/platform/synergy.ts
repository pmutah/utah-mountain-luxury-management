/**
 * Host, Muse, and Amanda endpoint for the three-sided synergy bus.
 *
 * GET is the live pulse. POST dispatches a booking cascade, replays one, or
 * advances a stay phase. Owners can read the houses they are allowed to see.
 * They cannot write.
 */

import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { StorageReadError } from '../../_lib/kv-json';
import type { SettingsEnv } from '../../_lib/kv';
import { allowedHouses, refuseReadOnly, resolveCaller, type Role } from '../../_lib/roles';
import { emitBookingSynergy, getThreeSidedSynergyState, replaySynergyEvent } from '../../_lib/platform/synergy-bus';
import {
  bookingInputFromBody,
  isPortfolioProperty,
  scopeSynergyState,
  toPublicSynergyEvent,
  type PortfolioPropertyId,
} from '../../../src/lib/master-control';

type Env = SettingsEnv;

const NO_STORE = { 'Cache-Control': 'no-store' };

function allowedPortfolio(role: Role): readonly PortfolioPropertyId[] {
  const allowed = allowedHouses(role);
  if (!allowed) return ['river', 'ranch', 'lindon'];
  return allowed.filter(isPortfolioProperty);
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const caller = resolveCaller(request, env);
  if (caller.kind === 'denied') return hostDenied(request, env);
  try {
    const state = await getThreeSidedSynergyState(env);
    return corsJson(request, scopeSynergyState(state, allowedPortfolio(caller.role)), 200, NO_STORE);
  } catch (err) {
    const message = err instanceof StorageReadError ? err.message : 'The synergy bus could not be read.';
    return corsJson(request, { error: message }, 503, NO_STORE);
  }
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;

  const action = typeof read.body.action === 'string' ? read.body.action.trim() : '';
  try {
    if (action === 'replay') {
      const eventId = typeof read.body.eventId === 'string' ? read.body.eventId.trim() : '';
      const result = await replaySynergyEvent(env, eventId);
      if (!result.ok) return corsJson(request, { error: result.error }, 400, NO_STORE);
      return corsJson(request, { ok: true, event: toPublicSynergyEvent(result.event) }, 200, NO_STORE);
    }

    if (action === 'dispatch' || action === 'stay_lifecycle') {
      const parsed = bookingInputFromBody(read.body);
      if (!parsed.ok) return corsJson(request, { error: parsed.error }, 400, NO_STORE);
      if (action === 'stay_lifecycle') {
        parsed.input.trigger = 'stay_lifecycle';
        if (!parsed.input.phase) {
          return corsJson(request, { error: 'Stay phase must be pre_arrival, arrival_day, in_stay, or post_stay.' }, 400, NO_STORE);
        }
      }
      const result = await emitBookingSynergy(env, parsed.input);
      if (!result.ok) return corsJson(request, { error: result.error }, 400, NO_STORE);
      return corsJson(request, { ok: true, event: toPublicSynergyEvent(result.event), plan: result.event.plan }, 200, NO_STORE);
    }

    return corsJson(request, { error: 'Action must be dispatch, replay, or stay_lifecycle.' }, 400, NO_STORE);
  } catch (err) {
    const message = err instanceof StorageReadError ? err.message : 'The synergy cascade could not be saved.';
    return corsJson(request, { error: message }, 503, NO_STORE);
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
