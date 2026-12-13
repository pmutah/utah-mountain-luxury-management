import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { storageReadPaused } from '../../_lib/kv-json';
import { mayReadHouse, refuseReadOnly, resolveCaller, stripHouses } from '../../_lib/roles';
import {
  deleteSmartDevice,
  listSmartAudit,
  listSmartDevices,
  providerConnectivity,
  readDeviceState,
  seedDefaultDevicesIfEmpty,
  summarizeDevices,
  upsertSmartDevice,
  type SmartHomeEnv,
} from '../../_lib/smart-home';
import { STR_SCENES, isPropertyId, isRiverUnitScope } from '../../../src/lib/smart-home-types';

const NO_STORE = { 'Cache-Control': 'no-store' };

function paused(request: Request) {
  return corsJson(request, { error: 'Saved devices could not be read. Nothing was changed.' }, 503, NO_STORE);
}

function roleOf(request: Request, env: SmartHomeEnv) {
  const caller = resolveCaller(request, env);
  return caller.kind === 'host' ? caller.role : 'admin';
}

export const onRequestGet: PagesFunction<SmartHomeEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  try {
    const role = roleOf(request, env);
    const readOnly = refuseReadOnly(request, env, corsJson);
    const devices = stripHouses(readOnly ? await listSmartDevices(env) : await seedDefaultDevicesIfEmpty(env), role);
    const url = new URL(request.url);
    const propertyId = url.searchParams.get('propertyId');
    const unitScope = url.searchParams.get('unitScope');
    const scope = isRiverUnitScope(unitScope) ? unitScope : null;
    const filtered = devices.filter((device) => {
      if (isPropertyId(propertyId) && device.propertyId !== propertyId) return false;
      if (scope === 'whole' && device.unitScope !== 'whole') return false;
      if (scope && scope !== 'whole' && device.unitScope !== scope) return false;
      return true;
    });
    const states = await Promise.all(filtered.map((device) => readDeviceState(env, device)));
    const audit = stripHouses(await listSmartAudit(env, 40), role);
    const summaries = summarizeDevices(filtered, states).filter((row) => mayReadHouse(role, row.propertyId));
    return corsJson(request, {
      devices: filtered,
      states,
      summaries,
      providers: providerConnectivity(env),
      scenes: STR_SCENES,
      audit,
    }, 200, NO_STORE);
  } catch (err) {
    if (storageReadPaused(err)) return paused(request);
    return corsJson(request, { error: 'The smart home list could not be read.' }, 500, NO_STORE);
  }
};

export const onRequestPost: PagesFunction<SmartHomeEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return parsed.response;
  try {
    const role = roleOf(request, env);
    if (parsed.body.seed === true) {
      const devices = stripHouses(await seedDefaultDevicesIfEmpty(env), role);
      return corsJson(request, { devices, seeded: true }, 200, NO_STORE);
    }
    if (isPropertyId(parsed.body.propertyId) && !mayReadHouse(role, parsed.body.propertyId)) {
      return corsJson(request, { error: 'That house is not on this login.' }, 403, NO_STORE);
    }
    const saved = await upsertSmartDevice(env, parsed.body);
    if (!saved.ok) return corsJson(request, { error: saved.error }, 400, NO_STORE);
    return corsJson(request, { device: saved.device }, 200, NO_STORE);
  } catch (err) {
    if (storageReadPaused(err)) return paused(request);
    return corsJson(request, { error: 'The device could not be saved.' }, 500, NO_STORE);
  }
};

export const onRequestPatch: PagesFunction<SmartHomeEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return parsed.response;
  try {
    const role = roleOf(request, env);
    const id = typeof parsed.body.id === 'string' ? parsed.body.id.trim() : '';
    if (!id) return corsJson(request, { error: 'Say which device to update.' }, 400, NO_STORE);
    const existing = (await listSmartDevices(env)).find((device) => device.id === id);
    if (!existing) return corsJson(request, { error: 'That device is not in the registry.' }, 404, NO_STORE);
    if (!mayReadHouse(role, existing.propertyId)) {
      return corsJson(request, { error: 'That house is not on this login.' }, 403, NO_STORE);
    }
    if (isPropertyId(parsed.body.propertyId) && !mayReadHouse(role, parsed.body.propertyId)) {
      return corsJson(request, { error: 'That house is not on this login.' }, 403, NO_STORE);
    }
    const saved = await upsertSmartDevice(env, { ...existing, ...parsed.body, id });
    if (!saved.ok) return corsJson(request, { error: saved.error }, 400, NO_STORE);
    return corsJson(request, { device: saved.device }, 200, NO_STORE);
  } catch (err) {
    if (storageReadPaused(err)) return paused(request);
    return corsJson(request, { error: 'The device could not be updated.' }, 500, NO_STORE);
  }
};

export const onRequestDelete: PagesFunction<SmartHomeEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  try {
    const role = roleOf(request, env);
    const id = new URL(request.url).searchParams.get('id')?.trim() ?? '';
    if (!id) return corsJson(request, { error: 'Say which device to remove.' }, 400, NO_STORE);
    const existing = (await listSmartDevices(env)).find((device) => device.id === id);
    if (!existing) return corsJson(request, { error: 'That device is not in the registry.' }, 404, NO_STORE);
    if (!mayReadHouse(role, existing.propertyId)) {
      return corsJson(request, { error: 'That house is not on this login.' }, 403, NO_STORE);
    }
    const removed = await deleteSmartDevice(env, id);
    return corsJson(request, { deleted: removed.deleted }, removed.deleted ? 200 : 404, NO_STORE);
  } catch (err) {
    if (storageReadPaused(err)) return paused(request);
    return corsJson(request, { error: 'The device could not be removed.' }, 500, NO_STORE);
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
