import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import type { SettingsEnv } from '../../_lib/kv';
import { loadGovernanceState, runGovernanceAction } from '../../_lib/muse/governance';
import { readOnlyRefusal, resolveCaller } from '../../_lib/roles';
import { FEATURE_BOARD, isRegistryFeatureId } from '../../../src/lib/platform/owner-feature-board';
import { failSoft } from '../../_lib/platform/http';

type FeatureEnv = SettingsEnv & {
  DASHBOARD_PASSWORD?: string;
  SESSION_SECRET?: string;
  ALLOWED_EMAILS?: string;
  VITE_ALLOWED_EMAILS?: string;
  ROLE_EMAILS?: string;
};

const NO_STORE = { 'Cache-Control': 'no-store' };
const BULK_KEYS = ['ids', 'moduleIds', 'features', 'modules', 'enableAll', 'all', 'bulk', 'toggles', 'registerIfMissing'];

/**
 * Interactive host admin only.
 *
 * `hostOnly` closes anonymous and unconfigured callers. A bot bearer passes that
 * gate and is refused here, along with the read-only partner role and every
 * non-admin role. The browser sends the session cookie and no bot secret.
 */
function denyUnlessInteractiveHost(request: Request, env: unknown): Response | null {
  const caller = resolveCaller(request, env);
  if (caller.kind !== 'host') return hostDenied(request, env);
  if (caller.via === 'bearer') {
    return corsJson(
      request,
      { error: 'This board is for a signed-in host. A bot bearer cannot change it.', code: 'bot-bearer' },
      403,
      NO_STORE,
    );
  }
  if (caller.role === 'owner') return corsJson(request, readOnlyRefusal(), 403, NO_STORE);
  if (caller.role !== 'admin') {
    return corsJson(
      request,
      { error: 'Only the host admin can open the feature board.', code: 'nonadmin' },
      403,
      NO_STORE,
    );
  }
  return null;
}

function boardPayload(state: Awaited<ReturnType<typeof loadGovernanceState>>) {
  const byId = new Map(state.modules.map((mod) => [mod.id, mod]));
  const features = FEATURE_BOARD.map((row) => {
    const mod = byId.get(row.id);
    return {
      id: row.id,
      label: mod?.name?.trim() || row.label,
      audience: row.audience,
      wave: mod?.wave ?? row.wave,
      registryStatus: mod?.status ?? 'absent',
      storedEnabled: mod?.liveEnabled === true,
      present: Boolean(mod),
    };
  });
  return {
    ok: true as const,
    version: state.version,
    updatedAt: state.updatedAt,
    features,
    counts: {
      total: features.length,
      guest: features.filter((row) => row.audience === 'guest').length,
      owner: features.filter((row) => row.audience === 'owner').length,
      savedEnabled: features.filter((row) => row.storedEnabled).length,
    },
  };
}

export const onRequestGet: PagesFunction<FeatureEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const denied = denyUnlessInteractiveHost(request, env);
  if (denied) return denied;
  if (!env.SETTINGS) {
    return corsJson(request, { ok: false, error: 'Saved settings are not available.', code: 'unavailable' }, 503, NO_STORE);
  }
  try {
    const state = await loadGovernanceState(env);
    return corsJson(request, boardPayload(state), 200, NO_STORE);
  } catch (err) {
    return failSoft(request, err, 'The feature board');
  }
};

export const onRequestPost: PagesFunction<FeatureEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const denied = denyUnlessInteractiveHost(request, env);
  if (denied) return denied;
  if (!env.SETTINGS) {
    return corsJson(request, { ok: false, error: 'Saved settings are not available.', code: 'unavailable' }, 503, NO_STORE);
  }
  try {
    const parsed = await readJsonBody<Record<string, unknown>>(request);
    if (!parsed.ok) return parsed.response;
    const body = parsed.body;
    if (BULK_KEYS.some((key) => key in body) || Array.isArray(body.id) || Array.isArray(body.moduleId)) {
      return corsJson(request, { ok: false, error: 'Set one feature at a time.', code: 'bulk' }, 400, NO_STORE);
    }
    const id = typeof body.id === 'string' ? body.id.trim() : typeof body.moduleId === 'string' ? body.moduleId.trim() : '';
    if (body.id !== undefined && body.moduleId !== undefined && body.id !== body.moduleId) {
      return corsJson(request, { ok: false, error: 'Set one feature at a time.', code: 'bulk' }, 400, NO_STORE);
    }
    if (!id || !isRegistryFeatureId(id)) {
      return corsJson(request, { ok: false, error: 'Name one feature from the registry.', code: 'unknown' }, 400, NO_STORE);
    }
    if (typeof body.enabled !== 'boolean') {
      return corsJson(request, { ok: false, error: 'Send enabled as true or false.', code: 'enabled' }, 400, NO_STORE);
    }
    if (typeof body.expectedVersion !== 'number' || !Number.isInteger(body.expectedVersion)) {
      return corsJson(request, { ok: false, error: 'Send the revision this board is showing.', code: 'revision' }, 400, NO_STORE);
    }
    const saved = await runGovernanceAction(env, 'host', {
      action: 'toggle_feature',
      moduleId: id,
      enabled: body.enabled,
      expectedVersion: body.expectedVersion,
    });
    if (saved.ok !== true || typeof saved.version !== 'number') {
      const code = saved.code === 'stale' ? 'stale' : 'rejected';
      return corsJson(
        request,
        {
          ok: false,
          error: typeof saved.error === 'string' ? saved.error : 'That feature was not changed.',
          code,
          ...(typeof saved.version === 'number' ? { version: saved.version } : {}),
        },
        code === 'stale' ? 409 : 400,
        NO_STORE,
      );
    }
    return corsJson(
      request,
      {
        ok: true,
        id,
        storedEnabled: body.enabled,
        version: saved.version,
        actor: 'host',
        confirmation: 'pending',
      },
      200,
      NO_STORE,
    );
  } catch (err) {
    return failSoft(request, err, 'The feature board');
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
