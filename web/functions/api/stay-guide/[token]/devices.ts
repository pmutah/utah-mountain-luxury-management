import { corsJson } from '../../../_lib/data';
import { resolveConciergeStay } from '../../../_lib/guest-concierge';
import { readJsonBody } from '../../../_lib/json-body';
import { withPausedGuard } from '../../../_lib/read-guard';
import { getAllReservations } from '../../../_lib/reservations-store';
import { findSurveyByToken } from '../../../_lib/survey-store';
import {
  executeSmartCommand,
  filterDevicesForGuestStay,
  guestStayAccess,
  listSmartDevices,
  readDeviceState,
  runPropertyScene,
  type SmartHomeEnv,
} from '../../../_lib/smart-home';
import {
  STR_SCENES,
  isHvacMode,
  isSceneId,
  isSmartAction,
  type GuestStayAccess,
  type SmartDevice,
} from '../../../../src/lib/smart-home-types';
import type { AgentEnv } from '../../../_lib/agent/types';

type Env = SmartHomeEnv & AgentEnv & { DASHBOARD_PASSWORD?: string };

const NO_STORE = { 'Cache-Control': 'no-store' };

function numberOf(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return undefined;
}

function guestDevice(device: SmartDevice) {
  return {
    id: device.id,
    name: device.name,
    propertyId: device.propertyId,
    unitScope: device.unitScope,
    category: device.category,
    room: device.room ?? '',
    allowedGuestActions: device.allowedGuestActions,
  };
}

async function stayAccess(
  request: Request,
  env: Env,
  token: string,
): Promise<{ stay: GuestStayAccess; opensOn: string; propertyName: string } | { response: Response }> {
  const resolved = await resolveConciergeStay(request, env, token);
  if ('response' in resolved) return { response: resolved.response };
  const survey = await findSurveyByToken(env, token);
  if (!survey) return { response: corsJson(request, { error: 'This link is not valid.' }, 404, NO_STORE) };
  const reservation = (await getAllReservations(env)).find((row) => row.id === survey.reservationId);
  const access = guestStayAccess({
    unlocked: resolved.stay.unlocked,
    propertyId: survey.propertyId,
    units: reservation?.units,
    reservationFound: Boolean(reservation),
  });
  if ('error' in access) return { response: corsJson(request, { error: access.error }, 404, NO_STORE) };
  return { stay: access, opensOn: resolved.stay.opensOn, propertyName: resolved.stay.propertyName };
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env, params }) =>
  withPausedGuard(request, async () => {
    const token = String(params.token ?? '');
    const resolved = await stayAccess(request, env, token);
    if ('response' in resolved) return resolved.response;
    const { stay, opensOn, propertyName } = resolved;
    if (!stay.unlocked) {
      return corsJson(request, {
        unlocked: false,
        opensOn,
        propertyName,
        propertyId: stay.propertyId,
        units: stay.units ?? null,
        devices: [],
        states: [],
        scenes: [],
        status: `House controls open on ${opensOn}. Nothing is changed before then.`,
      }, 200, NO_STORE);
    }
    const devices = filterDevicesForGuestStay(await listSmartDevices(env), stay);
    const states = await Promise.all(devices.map((device) => readDeviceState(env, device)));
    return corsJson(request, {
      unlocked: true,
      opensOn,
      propertyName,
      propertyId: stay.propertyId,
      units: stay.units ?? null,
      devices: devices.map(guestDevice),
      states,
      scenes: STR_SCENES.filter((scene) => scene.guestSafe).map((scene) => ({
        id: scene.id,
        name: scene.name,
        summary: scene.summary,
      })),
      status: 'These are the controls for your part of the house.',
    }, 200, NO_STORE);
  }, 'This stay');

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) =>
  withPausedGuard(request, async () => {
    const token = String(params.token ?? '');
    const resolved = await stayAccess(request, env, token);
    if ('response' in resolved) return resolved.response;
    const parsed = await readJsonBody<Record<string, unknown>>(request);
    if (!parsed.ok) return parsed.response;
    const { stay } = resolved;
    if (!stay.unlocked) {
      return corsJson(request, {
        ok: false,
        executed: false,
        connectionStatus: 'refused',
        status: 'House controls are not open yet. They turn on during the check-in window, and nothing was changed.',
      }, 403, NO_STORE);
    }
    const dryRun = parsed.body.dryRun === true;
    if (parsed.body.sceneId !== undefined) {
      if (!isSceneId(parsed.body.sceneId)) {
        return corsJson(request, { error: 'That scene is not available for this stay.' }, 400, NO_STORE);
      }
      const result = await runPropertyScene(env, stay.propertyId, parsed.body.sceneId, {
        actor: 'guest',
        dryRun,
        stay,
      });
      return corsJson(request, result, result.ok ? 200 : 403, NO_STORE);
    }
    if (typeof parsed.body.deviceId !== 'string' || !isSmartAction(parsed.body.action)) {
      return corsJson(request, { error: 'Choose a control and an action from this stay.' }, 400, NO_STORE);
    }
    const result = await executeSmartCommand(env, {
      deviceId: parsed.body.deviceId,
      action: parsed.body.action,
      value: numberOf(parsed.body.value),
      mode: isHvacMode(parsed.body.mode) ? parsed.body.mode : undefined,
      dryRun,
    }, { actor: 'guest', stay });
    return corsJson(request, result, result.ok ? 200 : 403, NO_STORE);
  }, 'This stay');

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
