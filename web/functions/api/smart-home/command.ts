import { callingAgent } from '../../_lib/muse/auth';
import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { storageReadPaused } from '../../_lib/kv-json';
import { mayReadHouse, refuseReadOnly, resolveCaller } from '../../_lib/roles';
import {
  executeSmartCommand,
  listSmartDevices,
  runPropertyScene,
  type SmartHomeEnv,
} from '../../_lib/smart-home';
import {
  isHvacMode,
  isPropertyId,
  isRiverUnitScope,
  isSceneId,
  isSmartAction,
} from '../../../src/lib/smart-home-types';

const NO_STORE = { 'Cache-Control': 'no-store' };

function actorOf(request: Request, env: SmartHomeEnv): string {
  const who = callingAgent(request, env);
  return who === 'muse' || who === 'amanda' ? who : 'host';
}

function numberOf(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return undefined;
}

export const onRequestPost: PagesFunction<SmartHomeEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return parsed.response;
  try {
    const caller = resolveCaller(request, env);
    const role = caller.kind === 'host' ? caller.role : 'admin';
    const actor = actorOf(request, env);
    const dryRun = parsed.body.dryRun === true;
    const unitScope = isRiverUnitScope(parsed.body.unitScope) ? parsed.body.unitScope : undefined;
    if (parsed.body.sceneId !== undefined) {
      if (parsed.body.deviceId !== undefined) {
        return corsJson(request, { error: 'Send a device command or a scene, not both.' }, 400, NO_STORE);
      }
      if (!isSceneId(parsed.body.sceneId)) return corsJson(request, { error: 'Choose one of the house scenes.' }, 400, NO_STORE);
      if (!isPropertyId(parsed.body.propertyId)) {
        return corsJson(request, { error: 'Choose the house the scene should run in.' }, 400, NO_STORE);
      }
      if (!mayReadHouse(role, parsed.body.propertyId)) {
        return corsJson(request, { error: 'That house is not on this login.' }, 403, NO_STORE);
      }
      const result = await runPropertyScene(env, parsed.body.propertyId, parsed.body.sceneId, { actor, dryRun, unitScope });
      return corsJson(request, result, result.ok ? 200 : 403, NO_STORE);
    }
    if (typeof parsed.body.deviceId !== 'string' || !parsed.body.deviceId.trim()) {
      return corsJson(request, { error: 'Say which device to run.' }, 400, NO_STORE);
    }
    if (!isSmartAction(parsed.body.action)) return corsJson(request, { error: 'That action is not one this house understands.' }, 400, NO_STORE);
    const device = (await listSmartDevices(env)).find((row) => row.id === parsed.body.deviceId);
    if (!device) return corsJson(request, { error: 'That device is not in the registry.' }, 404, NO_STORE);
    if (!mayReadHouse(role, device.propertyId)) {
      return corsJson(request, { error: 'That house is not on this login.' }, 403, NO_STORE);
    }
    const result = await executeSmartCommand(env, {
      deviceId: device.id,
      action: parsed.body.action,
      value: numberOf(parsed.body.value),
      mode: isHvacMode(parsed.body.mode) ? parsed.body.mode : undefined,
      dryRun,
    }, { actor });
    const status = result.ok ? 200 : result.connectionStatus === 'refused' ? 400 : 200;
    return corsJson(request, result, status, NO_STORE);
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'Saved devices could not be read. Nothing was changed.' }, 503, NO_STORE);
    }
    return corsJson(request, { error: 'The command could not be finished.' }, 500, NO_STORE);
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
