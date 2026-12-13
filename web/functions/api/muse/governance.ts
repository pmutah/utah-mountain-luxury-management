import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { callingAgent, isMuseAuthorized, museBotSecret, type MuseEnv } from '../../_lib/muse/auth';
import { runGovernanceAction, type GovernanceEnv } from '../../_lib/muse/governance';

type Env = MuseEnv & GovernanceEnv;

const NO_STORE = { 'Cache-Control': 'no-store' };

function requireMuse(request: Request, env: Env): Response | null {
  if (museBotSecret(env) && isMuseAuthorized(request, env)) return null;
  if (museBotSecret(env)) return corsJson(request, { error: 'Unauthorized' }, 401, NO_STORE);
  return corsJson(request, { error: 'Muse or Amanda bot secret is not configured.' }, 503, NO_STORE);
}

/**
 * Muse & Amanda supreme governance state inspection.
 * Returns full module review gate, 18-worker fleet roster, loop controls, content/design/booking overrides, and audit trail.
 */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const denied = requireMuse(request, env);
  if (denied) return denied;
  const actor = callingAgent(request, env);
  const url = new URL(request.url);
  const view = url.searchParams.get('view') === 'history' ? 'list_history' : 'get_state';
  const result = await runGovernanceAction(env, actor, { action: view });
  return corsJson(request, result, 200, NO_STORE);
};

/**
 * Execute any governing command immediately with zero further approval required:
 * review/approve/override/roll back worker modules, edit live content/design/booking/pricing rules,
 * pause/redirect/reprioritize the autonomous loop, or trigger a deploy.
 */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const denied = requireMuse(request, env);
  if (denied) return denied;
  const read = await readJsonBody<Record<string, unknown>>(request, 'Invalid governance JSON body.');
  if (!read.ok) return read.response;

  const actor = callingAgent(request, env);
  const result = await runGovernanceAction(env, actor, read.body);
  if ('error' in result) return corsJson(request, result, 400, NO_STORE);
  return corsJson(request, result, 200, NO_STORE);
};

export const onRequestPatch = onRequestPost;

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
