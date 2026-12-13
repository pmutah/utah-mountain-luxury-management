/**
 * Unified smart home engine.
 *
 * Devices live in SETTINGS under `uml:smartDevices`. Every command is appended
 * to `uml:smartAudit`. A missing provider key never reports a lock or
 * thermostat as changed: the result is `executed: false` and
 * `connectionStatus: 'not_connected'`.
 */

import type { SettingsEnv } from './kv';
import { kvGet, kvPut, newId } from './kv-json';
import {
  CATEGORY_ACTIONS,
  PROPERTY_IDS,
  PROPERTY_LABELS,
  PROVIDER_LABELS,
  STARTER_SMART_DEVICES,
  STR_SCENES,
  clampBrightness,
  clampColorTempK,
  clampHvacFahrenheit,
  clampSpaFahrenheit,
  isDeviceCategory,
  isHvacMode,
  isPropertyId,
  isRiverUnitScope,
  isSceneId,
  isSmartAction,
  isSmartProvider,
  riverScopesFromStayUnits,
  type AppliedCommand,
  type ConnectionStatus,
  type DeviceCategory,
  type DeviceLiveState,
  type GuestStayAccess,
  type HvacMode,
  type PropertyDeviceSummary,
  type PropertyId,
  type ProviderConnectivity,
  type RiverUnitScope,
  type SceneId,
  type SmartAction,
  type SmartAuditEntry,
  type SmartCommand,
  type SmartCommandResult,
  type SmartDevice,
  type SmartProvider,
  type SmartScene,
} from '../../src/lib/smart-home-types';

export const SMART_DEVICES_KEY = 'uml:smartDevices';
export const SMART_AUDIT_KEY = 'uml:smartAudit';

const AUDIT_LIMIT = 200;

export type SmartHomeEnv = SettingsEnv & {
  SEAM_API_KEY?: string;
  HOME_ASSISTANT_URL?: string;
  HOME_ASSISTANT_TOKEN?: string;
  HOME_ASSISTANT_URL_RIVER?: string;
  HOME_ASSISTANT_TOKEN_RIVER?: string;
  HOME_ASSISTANT_URL_RANCH?: string;
  HOME_ASSISTANT_TOKEN_RANCH?: string;
  HOME_ASSISTANT_URL_LINDON?: string;
  HOME_ASSISTANT_TOKEN_LINDON?: string;
  SMARTTHINGS_PAT?: string;
  TUYA_CLIENT_ID?: string;
  TUYA_CLIENT_SECRET?: string;
  TUYA_API_BASE?: string;
  MUSE_BOT_SECRET?: string;
  AMANDA_BOT_SECRET?: string;
  DASHBOARD_PASSWORD?: string;
};

export type CommandContext = {
  actor: string;
  dryRun?: boolean;
  stay?: GuestStayAccess;
  /** Scenes audit once. Child steps stay out of the feed. */
  recordAudit?: boolean;
};

export type SceneContext = CommandContext & {
  unitScope?: RiverUnitScope;
};

const FORBIDDEN_INPUT_KEYS = [
  'doorCode',
  'pin',
  'wifiPassword',
  'wifiName',
  'password',
  'token',
  'apiKey',
  'secret',
  'accessCode',
  'code',
] as const;

const SECRET_ENV_KEYS = [
  'SEAM_API_KEY',
  'HOME_ASSISTANT_TOKEN',
  'HOME_ASSISTANT_TOKEN_RIVER',
  'HOME_ASSISTANT_TOKEN_RANCH',
  'HOME_ASSISTANT_TOKEN_LINDON',
  'SMARTTHINGS_PAT',
  'TUYA_CLIENT_SECRET',
  'TUYA_CLIENT_ID',
  'DASHBOARD_PASSWORD',
  'MUSE_BOT_SECRET',
  'AMANDA_BOT_SECRET',
] as const;

function envString(env: SmartHomeEnv, key: string): string {
  const value = (env as Record<string, unknown>)[key];
  return typeof value === 'string' ? value.trim() : '';
}

function secretValues(env: SmartHomeEnv): string[] {
  const found: string[] = [];
  for (const key of SECRET_ENV_KEYS) {
    const value = envString(env, key);
    if (value.length >= 8) found.push(value);
  }
  return found;
}

/** Drop credential material from any string we are about to store or return. */
export function scrubSecrets(env: SmartHomeEnv, text: string): string {
  let out = text;
  for (const secret of secretValues(env)) {
    if (out.includes(secret)) out = out.split(secret).join('[redacted]');
  }
  return out;
}

function scrubSubmitted(notes: string, raw: Record<string, unknown>): string {
  let out = notes;
  for (const key of FORBIDDEN_INPUT_KEYS) {
    const value = raw[key];
    if (typeof value === 'string' && value.trim().length >= 3 && out.includes(value.trim())) {
      out = out.split(value.trim()).join('');
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

function cleanActor(actor: string): string {
  const value = actor.trim().toLowerCase();
  if (value === 'muse' || value === 'amanda' || value === 'host' || value === 'guest') return value;
  return 'host';
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function safeExternalId(value: string): boolean {
  return /^[A-Za-z0-9_.:-]{1,128}$/.test(value);
}

function safeHaEntity(value: string): boolean {
  return /^[a-z0-9_]+\.[a-z0-9_]+$/i.test(value);
}

export function providerConnectivity(env: SmartHomeEnv): ProviderConnectivity[] {
  return [
    { provider: 'seam', label: PROVIDER_LABELS.seam, configured: seamConfigured(env) },
    { provider: 'home_assistant', label: PROVIDER_LABELS.home_assistant, configured: haConfiguredAnywhere(env) },
    { provider: 'smartthings', label: PROVIDER_LABELS.smartthings, configured: Boolean(envString(env, 'SMARTTHINGS_PAT')) },
    {
      provider: 'tuya',
      label: PROVIDER_LABELS.tuya,
      configured: Boolean(envString(env, 'TUYA_CLIENT_ID') && envString(env, 'TUYA_CLIENT_SECRET')),
    },
  ];
}

function seamConfigured(env: SmartHomeEnv): boolean {
  return Boolean(envString(env, 'SEAM_API_KEY'));
}

function haPair(env: SmartHomeEnv, propertyId?: PropertyId): { url: string; token: string } | null {
  const scopedUrl = propertyId ? envString(env, `HOME_ASSISTANT_URL_${propertyId.toUpperCase()}`) : '';
  const scopedToken = propertyId ? envString(env, `HOME_ASSISTANT_TOKEN_${propertyId.toUpperCase()}`) : '';
  const url = cleanHaUrl(scopedUrl || envString(env, 'HOME_ASSISTANT_URL'));
  const token = scopedToken || envString(env, 'HOME_ASSISTANT_TOKEN');
  if (!url || !token) return null;
  return { url, token };
}

function haConfiguredAnywhere(env: SmartHomeEnv): boolean {
  if (haPair(env)) return true;
  return PROPERTY_IDS.some((propertyId) => Boolean(haPair(env, propertyId)));
}

function cleanHaUrl(raw: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.username || parsed.password) return null;
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const path = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/$/, '');
    return `${parsed.origin}${path}`;
  } catch {
    return null;
  }
}

function providerReady(env: SmartHomeEnv, device: SmartDevice): boolean {
  if (!safeExternalId(device.externalId)) return false;
  if (device.provider === 'seam') return seamConfigured(env);
  if (device.provider === 'home_assistant') {
    return Boolean(haPair(env, device.propertyId)) && safeHaEntity(device.externalId);
  }
  if (device.provider === 'smartthings') return Boolean(envString(env, 'SMARTTHINGS_PAT'));
  return Boolean(envString(env, 'TUYA_CLIENT_ID') && envString(env, 'TUYA_CLIENT_SECRET'));
}

async function readDevices(env: SmartHomeEnv): Promise<SmartDevice[]> {
  const stored = await kvGet<unknown>(env, SMART_DEVICES_KEY, []);
  if (!Array.isArray(stored)) return [];
  return stored.filter(isStoredDevice).map(copyDevice);
}

function isStoredDevice(value: unknown): value is SmartDevice {
  const row = asRecord(value);
  if (!row) return false;
  return (
    typeof row.id === 'string' &&
    isPropertyId(row.propertyId) &&
    isRiverUnitScope(row.unitScope) &&
    typeof row.name === 'string' &&
    isDeviceCategory(row.category) &&
    isSmartProvider(row.provider) &&
    typeof row.externalId === 'string'
  );
}

function copyDevice(device: SmartDevice): SmartDevice {
  return {
    id: device.id,
    propertyId: device.propertyId,
    unitScope: device.unitScope,
    name: device.name,
    category: device.category,
    provider: device.provider,
    externalId: device.externalId,
    room: device.room,
    guestControllable: device.guestControllable === true,
    allowedGuestActions: Array.isArray(device.allowedGuestActions)
      ? device.allowedGuestActions.filter(isSmartAction)
      : [],
    createdAt: device.createdAt,
    updatedAt: device.updatedAt,
  };
}

export async function listSmartDevices(env: SmartHomeEnv): Promise<SmartDevice[]> {
  return readDevices(env);
}

export async function seedDefaultDevicesIfEmpty(env: SmartHomeEnv): Promise<SmartDevice[]> {
  const current = await readDevices(env);
  if (current.length > 0) return current;
  const seeded = STARTER_SMART_DEVICES.map(copyDevice);
  await kvPut(env, SMART_DEVICES_KEY, seeded);
  return seeded;
}

export async function deleteSmartDevice(env: SmartHomeEnv, id: string): Promise<{ deleted: boolean }> {
  const deviceId = id.trim();
  if (!deviceId) return { deleted: false };
  const current = await readDevices(env);
  const next = current.filter((device) => device.id !== deviceId);
  if (next.length === current.length) return { deleted: false };
  await kvPut(env, SMART_DEVICES_KEY, next);
  return { deleted: true };
}

export async function upsertSmartDevice(
  env: SmartHomeEnv,
  input: unknown,
): Promise<{ ok: true; device: SmartDevice } | { ok: false; error: string }> {
  const raw = asRecord(input);
  if (!raw) return { ok: false, error: 'Send the device as an object.' };
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name || name.length > 80) return { ok: false, error: 'Name the device in a short phrase.' };
  if (!isPropertyId(raw.propertyId)) return { ok: false, error: 'Choose River House, Ranch House, or Lindon House.' };
  if (!isDeviceCategory(raw.category)) return { ok: false, error: 'Choose a device type we know how to run.' };
  if (!isSmartProvider(raw.provider)) return { ok: false, error: 'Choose Seam, Home Assistant, SmartThings, or Tuya.' };
  const externalId = typeof raw.externalId === 'string' ? raw.externalId.trim() : '';
  if (!safeExternalId(externalId)) {
    return { ok: false, error: 'The provider id can use letters, numbers, dots, and dashes only.' };
  }
  if (raw.provider === 'home_assistant' && !safeHaEntity(externalId)) {
    return { ok: false, error: 'A Home Assistant id looks like light.great_room.' };
  }
  const unitScope = raw.propertyId === 'river'
    ? (isRiverUnitScope(raw.unitScope) ? raw.unitScope : null)
    : 'whole';
  if (!unitScope) return { ok: false, error: 'Choose Whole house, Main Lodge, Rec Wing, or Garage Suite.' };
  const allowed = CATEGORY_ACTIONS[raw.category];
  const requested = Array.isArray(raw.allowedGuestActions) ? raw.allowedGuestActions.filter(isSmartAction) : [];
  const allowedGuestActions = requested.filter((action) => allowed.includes(action));
  const guestControllable = raw.guestControllable === true && allowedGuestActions.length > 0 && raw.category !== 'sensor';
  const room = typeof raw.room === 'string' ? scrubSubmitted(raw.room, raw).slice(0, 60) : '';
  const now = new Date().toISOString();
  const current = await readDevices(env);
  const existingId = typeof raw.id === 'string' ? raw.id.trim() : '';
  const existing = existingId ? current.find((device) => device.id === existingId) : undefined;
  const device: SmartDevice = {
    id: existing?.id ?? (existingId || newId('device')),
    propertyId: raw.propertyId,
    unitScope,
    name: scrubSubmitted(name, raw),
    category: raw.category,
    provider: raw.provider,
    externalId,
    room: room || undefined,
    guestControllable,
    allowedGuestActions,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  if (!device.name) return { ok: false, error: 'Name the device in a short phrase.' };
  const next = existing
    ? current.map((row) => (row.id === existing.id ? device : row))
    : [...current, device];
  await kvPut(env, SMART_DEVICES_KEY, next);
  return { ok: true, device };
}

export function guestMaySeeDevice(device: SmartDevice, stay: GuestStayAccess): boolean {
  if (!stay.unlocked) return false;
  if (device.propertyId !== stay.propertyId) return false;
  if (!device.guestControllable) return false;
  if (device.propertyId === 'river' && stay.units) {
    if (stay.units.length === 0 || !stay.units.includes(device.unitScope)) return false;
  }
  return true;
}

export function filterDevicesForGuestStay(devices: readonly SmartDevice[], stay: GuestStayAccess): SmartDevice[] {
  return devices.filter((device) => guestMaySeeDevice(device, stay));
}

export function assertGuestCanControlDevice(
  device: SmartDevice,
  stay: GuestStayAccess,
  action: SmartAction,
): { ok: true } | { ok: false; status: string } {
  if (!stay.unlocked) {
    return {
      ok: false,
      status: 'House controls are not open yet. They turn on during the check-in window, and nothing was changed.',
    };
  }
  if (!guestMaySeeDevice({ ...device, guestControllable: device.guestControllable }, { ...stay, unlocked: true })) {
    return { ok: false, status: 'That control is not part of this stay.' };
  }
  if (!device.allowedGuestActions.includes(action)) {
    return { ok: false, status: 'Guests cannot use that control on this device.' };
  }
  return { ok: true };
}

/**
 * Build the stay scope the guest routes enforce.
 *
 * A River reservation with part ids is limited to those wings. A River stay
 * with no reservation on the books matches nothing rather than the whole house.
 * Ranch and Lindon have no wings.
 */
export function guestStayAccess(input: {
  unlocked: boolean;
  propertyId: string;
  units?: readonly string[] | null;
  reservationFound: boolean;
}): GuestStayAccess | { error: string } {
  if (!isPropertyId(input.propertyId)) return { error: 'This stay is not at a house we control.' };
  if (input.propertyId !== 'river') {
    return { unlocked: input.unlocked, propertyId: input.propertyId };
  }
  if (!input.reservationFound) {
    return { unlocked: input.unlocked, propertyId: 'river', units: [] };
  }
  const listed = input.units ?? [];
  if (listed.length === 0) return { unlocked: input.unlocked, propertyId: 'river' };
  return { unlocked: input.unlocked, propertyId: 'river', units: riverScopesFromStayUnits(listed) };
}

function emptyCategoryCounts(): Record<DeviceCategory, number> {
  return {
    thermostat: 0,
    lock: 0,
    light: 0,
    switch: 0,
    climate_spa: 0,
    scene: 0,
    sensor: 0,
  };
}

function emptyUnitCounts(): Record<RiverUnitScope, number> {
  return { whole: 0, main: 0, rec: 0, garage: 0 };
}

export function summarizeDevices(
  devices: readonly SmartDevice[],
  states: readonly DeviceLiveState[] = [],
): PropertyDeviceSummary[] {
  const byId = new Map(states.map((state) => [state.deviceId, state]));
  return PROPERTY_IDS.map((propertyId) => {
    const rows = devices.filter((device) => device.propertyId === propertyId);
    const byCategory = emptyCategoryCounts();
    const byUnit = emptyUnitCounts();
    let online = 0;
    let notConnected = 0;
    for (const device of rows) {
      byCategory[device.category] += 1;
      byUnit[device.unitScope] += 1;
      const state = byId.get(device.id);
      if (!state || state.connectionStatus === 'not_connected') notConnected += 1;
      else if (state.connectionStatus === 'connected' || state.online) online += 1;
    }
    return {
      propertyId,
      propertyName: PROPERTY_LABELS[propertyId],
      deviceCount: rows.length,
      online,
      notConnected,
      byCategory,
      byUnit,
    };
  });
}

export async function readDeviceState(env: SmartHomeEnv, device: SmartDevice): Promise<DeviceLiveState> {
  if (!providerReady(env, device)) {
    return {
      deviceId: device.id,
      connectionStatus: 'not_connected',
      online: false,
      status: scrubSecrets(env, notConnectedStatus(device.provider, 'turn_on')),
    };
  }
  try {
    if (device.provider === 'seam') return scrubState(env, await readSeam(env, device));
    if (device.provider === 'home_assistant') return scrubState(env, await readHa(env, device));
    if (device.provider === 'smartthings') return scrubState(env, await readSmartThings(env, device));
    return scrubState(env, await readTuya(env, device));
  } catch {
    return {
      deviceId: device.id,
      connectionStatus: 'offline',
      online: false,
      status: `${PROVIDER_LABELS[device.provider]} did not answer, so this reading was not updated.`,
    };
  }
}

export async function readPropertyStates(
  env: SmartHomeEnv,
  propertyId: PropertyId,
  unitScope?: RiverUnitScope,
): Promise<DeviceLiveState[]> {
  const devices = (await readDevices(env)).filter((device) => {
    if (device.propertyId !== propertyId) return false;
    if (unitScope && unitScope !== 'whole' && device.unitScope !== unitScope) return false;
    return true;
  });
  return Promise.all(devices.map((device) => readDeviceState(env, device)));
}

function scrubState(env: SmartHomeEnv, state: DeviceLiveState): DeviceLiveState {
  return { ...state, status: scrubSecrets(env, state.status) };
}

function notConnectedStatus(provider: SmartProvider, action: SmartAction): string {
  const name = PROVIDER_LABELS[provider];
  if (action === 'lock') return `${name} is not connected, so the door was not locked.`;
  if (action === 'unlock') return `${name} is not connected, so the door was not unlocked.`;
  if (action === 'set_temperature' || action === 'set_hvac_mode') {
    return `${name} is not connected, so the thermostat was not changed.`;
  }
  if (action === 'set_spa_temp') return `${name} is not connected, so the spa was not changed.`;
  return `${name} is not connected, so nothing was changed.`;
}

function baseState(device: SmartDevice, status: string, connectionStatus: ConnectionStatus): DeviceLiveState {
  return { deviceId: device.id, connectionStatus, status, online: connectionStatus === 'connected' };
}

async function readJson(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = await response.json();
    return asRecord(parsed);
  } catch {
    return null;
  }
}

async function readSeam(env: SmartHomeEnv, device: SmartDevice): Promise<DeviceLiveState> {
  const response = await fetch('https://connect.getseam.com/devices/get', {
    method: 'POST',
    headers: seamHeaders(envString(env, 'SEAM_API_KEY')),
    body: JSON.stringify({ device_id: device.externalId }),
    signal: AbortSignal.timeout(12000),
  });
  const body = await readJson(response);
  if (!response.ok || body?.ok === false) {
    return baseState(device, 'Seam did not return this device, so the reading was not updated.', 'offline');
  }
  const found = asRecord(body?.device);
  const properties = asRecord(found?.properties) ?? {};
  const climate = asRecord(properties.current_climate_setting);
  const state = baseState(device, `${device.name} was read from Seam.`, 'connected');
  state.online = properties.online === true;
  if (typeof properties.locked === 'boolean') state.locked = properties.locked;
  const battery = seamBattery(properties);
  if (battery !== undefined) state.batteryPct = battery;
  const target = numberAt(climate, 'heating_set_point_fahrenheit') ?? numberAt(climate, 'cooling_set_point_fahrenheit');
  if (target !== undefined) state.targetTemperatureF = target;
  const mode = climate?.hvac_mode_setting;
  if (mode === 'heat' || mode === 'cool' || mode === 'heat_cool' || mode === 'off') state.hvacMode = mode;
  return state;
}

function seamBattery(properties: Record<string, unknown>): number | undefined {
  const direct = properties.battery_level;
  if (typeof direct === 'number') return asPercent(direct);
  const battery = asRecord(properties.battery);
  if (typeof battery?.level === 'number') return asPercent(battery.level);
  return undefined;
}

function asPercent(value: number): number {
  const pct = value <= 1 ? value * 100 : value;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

function numberAt(row: Record<string, unknown> | null, key: string): number | undefined {
  const value = row?.[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

async function readHa(env: SmartHomeEnv, device: SmartDevice): Promise<DeviceLiveState> {
  const pair = haPair(env, device.propertyId);
  if (!pair) return baseState(device, notConnectedStatus('home_assistant', 'turn_on'), 'not_connected');
  const response = await fetch(`${pair.url}/api/states/${encodeURIComponent(device.externalId)}`, {
    headers: { Authorization: `Bearer ${pair.token}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  });
  const body = await readJson(response);
  if (!response.ok || !body) {
    return baseState(device, 'Home Assistant did not return this device, so the reading was not updated.', 'offline');
  }
  const attributes = asRecord(body.attributes) ?? {};
  const raw = typeof body.state === 'string' ? body.state : 'unknown';
  const state = baseState(device, `${device.name} is ${raw === 'unavailable' ? 'offline' : raw} in Home Assistant.`, raw === 'unavailable' ? 'offline' : 'connected');
  state.online = raw !== 'unavailable' && raw !== 'unknown';
  if (raw === 'locked' || raw === 'unlocked') state.locked = raw === 'locked';
  if (raw === 'on' || raw === 'off') state.on = raw === 'on';
  const brightness = numberAt(attributes, 'brightness');
  if (brightness !== undefined) state.brightness = clampBrightness((brightness / 255) * 100);
  const color = numberAt(attributes, 'color_temp_kelvin');
  if (color !== undefined) state.colorTempK = color;
  const current = numberAt(attributes, 'current_temperature');
  if (current !== undefined) state.temperatureF = current;
  const target = numberAt(attributes, 'temperature');
  if (target !== undefined) state.targetTemperatureF = target;
  const mode = attributes.hvac_mode;
  if (mode === 'heat' || mode === 'cool' || mode === 'heat_cool' || mode === 'off') state.hvacMode = mode;
  return state;
}

async function readSmartThings(env: SmartHomeEnv, device: SmartDevice): Promise<DeviceLiveState> {
  const response = await fetch(`https://api.smartthings.com/v1/devices/${encodeURIComponent(device.externalId)}/status`, {
    headers: { Authorization: `Bearer ${envString(env, 'SMARTTHINGS_PAT')}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  });
  const body = await readJson(response);
  if (!response.ok || !body) {
    return baseState(device, 'SmartThings did not return this device, so the reading was not updated.', 'offline');
  }
  const main = asRecord(asRecord(body.components)?.main) ?? {};
  const state = baseState(device, `${device.name} was read from SmartThings.`, 'connected');
  state.online = true;
  const power = capabilityValue(main, 'switch', 'switch');
  if (power === 'on' || power === 'off') state.on = power === 'on';
  const lock = capabilityValue(main, 'lock', 'lock');
  if (lock === 'locked' || lock === 'unlocked') state.locked = lock === 'locked';
  const level = capabilityValue(main, 'switchLevel', 'level');
  if (typeof level === 'number') state.brightness = clampBrightness(level);
  const heat = capabilityValue(main, 'thermostatHeatingSetpoint', 'heatingSetpoint');
  if (typeof heat === 'number') state.targetTemperatureF = heat;
  const mode = capabilityValue(main, 'thermostatMode', 'thermostatMode');
  if (mode === 'heat' || mode === 'cool' || mode === 'off') state.hvacMode = mode;
  if (mode === 'auto') state.hvacMode = 'heat_cool';
  const battery = capabilityValue(main, 'battery', 'battery');
  if (typeof battery === 'number') state.batteryPct = asPercent(battery);
  return state;
}

function capabilityValue(main: Record<string, unknown>, capability: string, attribute: string): unknown {
  const cap = asRecord(main[capability]);
  const attr = asRecord(cap?.[attribute]);
  return attr?.value;
}

async function readTuya(env: SmartHomeEnv, device: SmartDevice): Promise<DeviceLiveState> {
  const payload = await tuyaRequest(env, 'GET', `/v1.0/devices/${encodeURIComponent(device.externalId)}/status`);
  if (!payload) return baseState(device, 'Tuya did not answer, so the reading was not updated.', 'offline');
  const rows = Array.isArray(payload.result) ? payload.result : [];
  const state = baseState(device, `${device.name} was read from Tuya.`, 'connected');
  state.online = payload.success === true;
  for (const row of rows) {
    const item = asRecord(row);
    if (!item || typeof item.code !== 'string') continue;
    if ((item.code === 'switch_1' || item.code === 'switch_led' || item.code === 'switch') && typeof item.value === 'boolean') {
      state.on = item.value;
    }
    if ((item.code === 'bright_value' || item.code === 'bright_value_v2') && typeof item.value === 'number') {
      state.brightness = clampBrightness(item.value > 100 ? item.value / 10 : item.value);
    }
    if ((item.code === 'temp_set' || item.code === 'temp_current') && typeof item.value === 'number') {
      if (device.category === 'climate_spa') state.spaTempF = item.value;
      else state.targetTemperatureF = item.value;
    }
  }
  return state;
}

export async function executeSmartCommand(
  env: SmartHomeEnv,
  command: SmartCommand,
  ctx: CommandContext,
): Promise<SmartCommandResult> {
  const action = command.action;
  if (!isSmartAction(action)) {
    return finish(env, ctx, refuse('That action is not one this house understands.'));
  }
  const devices = await readDevices(env);
  const device = devices.find((row) => row.id === command.deviceId);
  if (!device) {
    const missing = ctx.stay
      ? 'That control is not part of this stay.'
      : 'That device is not in the registry.';
    return finish(env, ctx, refuse(missing));
  }
  if (ctx.stay) {
    const decision = assertGuestCanControlDevice(device, ctx.stay, action);
    if (!decision.ok) return finish(env, ctx, refuse(decision.status), device.propertyId);
  }
  if (!CATEGORY_ACTIONS[device.category].includes(action)) {
    return finish(env, ctx, refuse('That action does not apply to this device.', device));
  }
  if (device.category === 'sensor') {
    return finish(env, ctx, refuse('A sensor can be read, not switched.', device));
  }
  const prepared = prepare(command, device);
  if (!prepared.ok) return finish(env, ctx, refuse(prepared.error, device));
  const dryRun = command.dryRun === true || ctx.dryRun === true;
  if (dryRun) {
    return finish(env, ctx, {
      ok: true,
      executed: false,
      connectionStatus: 'preview',
      status: previewStatus(device, action, prepared.applied),
      deviceId: device.id,
      deviceName: device.name,
      action,
      applied: prepared.applied,
    });
  }
  if (!providerReady(env, device)) {
    const status = withTarget(notConnectedStatus(device.provider, action), action, prepared.applied);
    return finish(env, ctx, {
      ok: true,
      executed: false,
      connectionStatus: 'not_connected',
      status,
      deviceId: device.id,
      deviceName: device.name,
      action,
      applied: intentOnly(prepared.applied),
    });
  }
  try {
    const live = await dispatch(env, device, action, prepared.applied, command.mode);
    return finish(env, ctx, { ...live, deviceId: device.id, deviceName: device.name, action, applied: live.executed ? prepared.applied : intentOnly(prepared.applied) });
  } catch {
    return finish(env, ctx, {
      ok: true,
      executed: false,
      connectionStatus: 'offline',
      status: `${PROVIDER_LABELS[device.provider]} did not answer, so nothing was changed.`,
      deviceId: device.id,
      deviceName: device.name,
      action,
      applied: intentOnly(prepared.applied),
    });
  }
}

function intentOnly(applied: AppliedCommand): AppliedCommand {
  const next: AppliedCommand = {};
  if (applied.temperatureF !== undefined) next.temperatureF = applied.temperatureF;
  if (applied.spaTempF !== undefined) next.spaTempF = applied.spaTempF;
  if (applied.brightness !== undefined) next.brightness = applied.brightness;
  if (applied.colorTempK !== undefined) next.colorTempK = applied.colorTempK;
  if (applied.mode) next.mode = applied.mode;
  return next;
}

function withTarget(status: string, action: SmartAction, applied: AppliedCommand): string {
  if (action === 'set_temperature' && applied.temperatureF !== undefined) {
    return `${status} The safe target is ${applied.temperatureF}°F.`;
  }
  if (action === 'set_spa_temp' && applied.spaTempF !== undefined) {
    return `${status} The safe spa target is ${applied.spaTempF}°F.`;
  }
  if (action === 'set_brightness' && applied.brightness !== undefined) {
    return `${status} The safe brightness is ${applied.brightness}%.`;
  }
  return status;
}

function previewStatus(device: SmartDevice, action: SmartAction, applied: AppliedCommand): string {
  const target = withTarget('Preview only. Nothing was sent to the house.', action, applied);
  if (action === 'lock') return `Preview only. ${device.name} would lock, and nothing was sent.`;
  if (action === 'unlock') return `Preview only. ${device.name} would unlock, and nothing was sent.`;
  return target;
}

function prepare(
  command: SmartCommand,
  device: SmartDevice,
): { ok: true; applied: AppliedCommand } | { ok: false; error: string } {
  const applied: AppliedCommand = {};
  if (command.action === 'set_temperature') {
    if (typeof command.value !== 'number' || !Number.isFinite(command.value)) {
      return { ok: false, error: 'Send a temperature in degrees Fahrenheit.' };
    }
    applied.temperatureF = clampHvacFahrenheit(command.value);
  }
  if (command.action === 'set_spa_temp') {
    if (typeof command.value !== 'number' || !Number.isFinite(command.value)) {
      return { ok: false, error: 'Send a spa temperature in degrees Fahrenheit.' };
    }
    applied.spaTempF = clampSpaFahrenheit(command.value);
  }
  if (command.action === 'set_brightness') {
    if (typeof command.value !== 'number' || !Number.isFinite(command.value)) {
      return { ok: false, error: 'Send a brightness from 1 to 100.' };
    }
    applied.brightness = clampBrightness(command.value);
  }
  if (command.action === 'set_color_temp') {
    if (typeof command.value !== 'number' || !Number.isFinite(command.value)) {
      return { ok: false, error: 'Send a color temperature in Kelvin.' };
    }
    applied.colorTempK = clampColorTempK(command.value);
  }
  if (command.action === 'set_hvac_mode') {
    if (!isHvacMode(command.mode)) return { ok: false, error: 'Choose heat, cool, heat and cool, or off.' };
    applied.mode = command.mode;
    if (typeof command.value === 'number' && Number.isFinite(command.value)) {
      applied.temperatureF = clampHvacFahrenheit(command.value);
    }
  }
  if (command.action === 'turn_on') applied.on = true;
  if (command.action === 'turn_off') applied.on = false;
  if (command.action === 'lock') applied.locked = true;
  if (command.action === 'unlock') applied.locked = false;
  if (device.category === 'scene' && command.action !== 'activate') {
    return { ok: false, error: 'A scene is activated, not switched like a light.' };
  }
  return { ok: true, applied };
}

async function dispatch(
  env: SmartHomeEnv,
  device: SmartDevice,
  action: SmartAction,
  applied: AppliedCommand,
  mode: HvacMode | undefined,
): Promise<SmartCommandResult> {
  if (device.provider === 'seam') return seamCommand(env, device, action, applied, mode);
  if (device.provider === 'home_assistant') return haCommand(env, device, action, applied, mode);
  if (device.provider === 'smartthings') return smartThingsCommand(env, device, action, applied, mode);
  return tuyaCommand(env, device, action, applied);
}

function accepted(device: SmartDevice, action: SmartAction, applied: AppliedCommand): SmartCommandResult {
  return {
    ok: true,
    executed: true,
    connectionStatus: 'connected',
    status: successStatus(device, action, applied),
    applied,
  };
}

function rejected(device: SmartDevice, action: SmartAction): SmartCommandResult {
  return {
    ok: true,
    executed: false,
    connectionStatus: 'offline',
    status: `${PROVIDER_LABELS[device.provider]} refused the change, so ${device.name} was not changed.`,
    action,
  };
}

function successStatus(device: SmartDevice, action: SmartAction, applied: AppliedCommand): string {
  if (action === 'lock') return `${device.name} was locked.`;
  if (action === 'unlock') return `${device.name} was unlocked.`;
  if (action === 'set_temperature') return `${device.name} was set to ${applied.temperatureF}°F.`;
  if (action === 'set_hvac_mode') return `${device.name} was set to ${modeLabel(applied.mode)}.`;
  if (action === 'set_spa_temp') return `${device.name} was set to ${applied.spaTempF}°F.`;
  if (action === 'set_brightness') return `${device.name} was set to ${applied.brightness}%.`;
  if (action === 'set_color_temp') return `${device.name} color was set to ${applied.colorTempK}K.`;
  if (action === 'turn_on') return `${device.name} was turned on.`;
  if (action === 'turn_off') return `${device.name} was turned off.`;
  return `${device.name} scene was sent.`;
}

function modeLabel(mode: HvacMode | undefined): string {
  if (mode === 'heat') return 'heat';
  if (mode === 'cool') return 'cool';
  if (mode === 'off') return 'off';
  return 'heat and cool';
}

function seamHeaders(key: string): Record<string, string> {
  return {
    Authorization: `Bearer ${key}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
}

async function seamCommand(
  env: SmartHomeEnv,
  device: SmartDevice,
  action: SmartAction,
  applied: AppliedCommand,
  mode: HvacMode | undefined,
): Promise<SmartCommandResult> {
  const key = envString(env, 'SEAM_API_KEY');
  let path: string;
  const body: Record<string, unknown> = { device_id: device.externalId };
  if (action === 'lock') path = '/locks/lock_door';
  else if (action === 'unlock') path = '/locks/unlock_door';
  else if (action === 'set_hvac_mode') {
    const selected = mode ?? applied.mode;
    if (selected === 'off') path = '/thermostats/off';
    else if (selected === 'heat') {
      path = '/thermostats/heat';
      if (applied.temperatureF !== undefined) body.heating_set_point_fahrenheit = applied.temperatureF;
    } else if (selected === 'cool') {
      path = '/thermostats/cool';
      if (applied.temperatureF !== undefined) body.cooling_set_point_fahrenheit = applied.temperatureF;
    } else {
      path = '/thermostats/heat_cool';
      if (applied.temperatureF !== undefined) {
        body.heating_set_point_fahrenheit = applied.temperatureF;
        body.cooling_set_point_fahrenheit = Math.min(80, applied.temperatureF + 3);
      }
    }
  } else if (action === 'set_temperature' && applied.temperatureF !== undefined) {
    const temp = applied.temperatureF;
    if (temp >= 78) {
      path = '/thermostats/heat';
      body.heating_set_point_fahrenheit = temp;
    } else {
      path = '/thermostats/heat_cool';
      body.heating_set_point_fahrenheit = temp;
      body.cooling_set_point_fahrenheit = Math.min(80, temp + 3);
    }
  } else {
    return rejected(device, action);
  }
  const response = await fetch(`https://connect.getseam.com${path}`, {
    method: 'POST',
    headers: seamHeaders(key),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  const payload = await readJson(response);
  if (!response.ok || payload?.ok === false) return rejected(device, action);
  return accepted(device, action, applied);
}

async function haCommand(
  env: SmartHomeEnv,
  device: SmartDevice,
  action: SmartAction,
  applied: AppliedCommand,
  mode: HvacMode | undefined,
): Promise<SmartCommandResult> {
  const pair = haPair(env, device.propertyId);
  if (!pair) {
    return {
      ok: true,
      executed: false,
      connectionStatus: 'not_connected',
      status: notConnectedStatus('home_assistant', action),
    };
  }
  const entity = device.externalId;
  let domain = entity.split('.')[0] || 'homeassistant';
  let service = 'turn_on';
  const body: Record<string, unknown> = { entity_id: entity };
  if (action === 'turn_off') service = 'turn_off';
  else if (action === 'lock') {
    domain = 'lock';
    service = 'lock';
  } else if (action === 'unlock') {
    domain = 'lock';
    service = 'unlock';
  } else if (action === 'set_temperature') {
    domain = 'climate';
    service = 'set_temperature';
    body.temperature = applied.temperatureF;
  } else if (action === 'set_hvac_mode') {
    domain = 'climate';
    service = 'set_hvac_mode';
    body.hvac_mode = mode ?? applied.mode;
  } else if (action === 'set_brightness' || action === 'set_color_temp' || (action === 'turn_on' && domain === 'light')) {
    domain = 'light';
    service = 'turn_on';
    if (applied.brightness !== undefined) body.brightness_pct = applied.brightness;
    if (applied.colorTempK !== undefined) body.color_temp_kelvin = applied.colorTempK;
  } else if (action === 'set_spa_temp') {
    domain = domain === 'climate' ? 'climate' : 'water_heater';
    service = 'set_temperature';
    body.temperature = applied.spaTempF;
  } else if (action === 'activate') {
    domain = 'scene';
    service = 'turn_on';
  } else if (device.category === 'switch' || device.category === 'climate_spa') {
    domain = domain === 'climate' ? 'climate' : 'switch';
    // turn_off already returned above, so the only action left here is turn_on.
    service = 'turn_on';
  }
  const response = await fetch(`${pair.url}/api/services/${domain}/${service}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${pair.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) return rejected(device, action);
  return accepted(device, action, applied);
}

async function smartThingsCommand(
  env: SmartHomeEnv,
  device: SmartDevice,
  action: SmartAction,
  applied: AppliedCommand,
  mode: HvacMode | undefined,
): Promise<SmartCommandResult> {
  const commands = smartThingsPayload(action, applied, mode);
  if (!commands) return rejected(device, action);
  const response = await fetch(`https://api.smartthings.com/v1/devices/${encodeURIComponent(device.externalId)}/commands`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${envString(env, 'SMARTTHINGS_PAT')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ commands }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) return rejected(device, action);
  return accepted(device, action, applied);
}

function smartThingsPayload(
  action: SmartAction,
  applied: AppliedCommand,
  mode: HvacMode | undefined,
): Array<{ component: string; capability: string; command: string; arguments: unknown[] }> | null {
  const row = (capability: string, command: string, args: unknown[] = []) => [
    { component: 'main', capability, command, arguments: args },
  ];
  if (action === 'turn_on') return row('switch', 'on');
  if (action === 'turn_off') return row('switch', 'off');
  if (action === 'lock') return row('lock', 'lock');
  if (action === 'unlock') return row('lock', 'unlock');
  if (action === 'set_brightness') return row('switchLevel', 'setLevel', [applied.brightness]);
  if (action === 'set_color_temp') return row('colorTemperature', 'setColorTemperature', [applied.colorTempK]);
  if (action === 'set_temperature' || action === 'set_spa_temp') {
    const temp = action === 'set_spa_temp' ? applied.spaTempF : applied.temperatureF;
    return row('thermostatHeatingSetpoint', 'setHeatingSetpoint', [temp]);
  }
  if (action === 'set_hvac_mode') {
    const selected = mode ?? applied.mode;
    const mapped = selected === 'heat_cool' ? 'auto' : selected;
    return row('thermostatMode', 'setThermostatMode', [mapped]);
  }
  return null;
}

async function tuyaCommand(
  env: SmartHomeEnv,
  device: SmartDevice,
  action: SmartAction,
  applied: AppliedCommand,
): Promise<SmartCommandResult> {
  const commands = tuyaPayload(device, action, applied);
  if (!commands) return rejected(device, action);
  const payload = await tuyaRequest(
    env,
    'POST',
    `/v1.0/devices/${encodeURIComponent(device.externalId)}/commands`,
    { commands },
  );
  if (!payload || payload.success !== true) return rejected(device, action);
  return accepted(device, action, applied);
}

function tuyaPayload(
  device: SmartDevice,
  action: SmartAction,
  applied: AppliedCommand,
): Array<{ code: string; value: boolean | number }> | null {
  if (action === 'turn_on' || action === 'turn_off') {
    const code = device.category === 'light' ? 'switch_led' : 'switch_1';
    return [{ code, value: action === 'turn_on' }];
  }
  if (action === 'set_brightness' && applied.brightness !== undefined) {
    return [{ code: 'bright_value_v2', value: applied.brightness * 10 }];
  }
  if (action === 'set_spa_temp' && applied.spaTempF !== undefined) return [{ code: 'temp_set', value: applied.spaTempF }];
  if (action === 'set_temperature' && applied.temperatureF !== undefined) return [{ code: 'temp_set', value: applied.temperatureF }];
  if (action === 'lock' || action === 'unlock') return [{ code: 'switch_1', value: action === 'lock' }];
  return null;
}

async function tuyaRequest(
  env: SmartHomeEnv,
  method: 'GET' | 'POST',
  path: string,
  body?: Record<string, unknown>,
): Promise<Record<string, unknown> | null> {
  const clientId = envString(env, 'TUYA_CLIENT_ID');
  const secret = envString(env, 'TUYA_CLIENT_SECRET');
  if (!clientId || !secret) return null;
  const base = (envString(env, 'TUYA_API_BASE') || 'https://openapi.tuyaus.com').replace(/\/$/, '');
  const token = await tuyaToken(base, clientId, secret);
  if (!token) return null;
  return tuyaSigned(base, clientId, secret, token, method, path, body);
}

async function tuyaToken(base: string, clientId: string, secret: string): Promise<string | null> {
  const payload = await tuyaSigned(base, clientId, secret, '', 'GET', '/v1.0/token?grant_type=1');
  const result = asRecord(payload?.result);
  const token = result?.access_token;
  return payload?.success === true && typeof token === 'string' ? token : null;
}

async function tuyaSigned(
  base: string,
  clientId: string,
  secret: string,
  accessToken: string,
  method: 'GET' | 'POST',
  path: string,
  body?: Record<string, unknown>,
): Promise<Record<string, unknown> | null> {
  const t = Date.now().toString();
  const nonce = crypto.randomUUID();
  const rawBody = body ? JSON.stringify(body) : '';
  const contentHash = await sha256Hex(rawBody);
  const [pathname, query = ''] = path.split('?');
  const url = query ? `${pathname}?${query}` : pathname;
  const stringToSign = `${method}\n${contentHash}\n\n${url}`;
  const sign = await hmacSha256Hex(secret, `${clientId}${accessToken}${t}${nonce}${stringToSign}`);
  const headers: Record<string, string> = {
    client_id: clientId,
    sign,
    t,
    nonce,
    sign_method: 'HMAC-SHA256',
    Accept: 'application/json',
  };
  if (accessToken) headers.access_token = accessToken;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body ? rawBody : undefined,
    signal: AbortSignal.timeout(12000),
  });
  return readJson(response);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return hex(digest);
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return hex(signature).toUpperCase();
}

function hex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function runPropertyScene(
  env: SmartHomeEnv,
  propertyId: PropertyId,
  sceneId: SceneId,
  ctx: SceneContext,
): Promise<SmartCommandResult> {
  const scene = STR_SCENES.find((row) => row.id === sceneId);
  if (!scene) return finish(env, ctx, refuse('That scene is not one of the house presets.'), propertyId);
  if (ctx.stay) {
    if (!ctx.stay.unlocked) {
      return finish(env, ctx, refuse('House controls are not open yet. They turn on during the check-in window, and nothing was changed.'), propertyId, scene.id);
    }
    if (ctx.stay.propertyId !== propertyId) {
      return finish(env, ctx, refuse('That control is not part of this stay.'), propertyId, scene.id);
    }
    if (!scene.guestSafe) {
      return finish(env, ctx, refuse('That scene is for the host.'), propertyId, scene.id);
    }
  }
  let devices = (await readDevices(env)).filter((device) => device.propertyId === propertyId);
  if (ctx.unitScope && ctx.unitScope !== 'whole') {
    devices = devices.filter((device) => device.unitScope === ctx.unitScope);
  }
  if (ctx.stay) devices = filterDevicesForGuestStay(devices, ctx.stay);
  const results: SmartCommandResult[] = [];
  for (const device of devices) {
    for (const step of scene.steps) {
      if (step.category !== device.category) continue;
      if (step.unitScope && step.unitScope !== device.unitScope) continue;
      if (ctx.stay && !device.allowedGuestActions.includes(step.action)) continue;
      results.push(await executeSmartCommand(env, {
        deviceId: device.id,
        action: step.action,
        value: step.value,
        mode: step.mode,
        dryRun: ctx.dryRun,
      }, { ...ctx, recordAudit: false }));
    }
  }
  return finish(env, ctx, summarizeScene(scene, results, Boolean(ctx.stay)), propertyId, scene.id);
}

function summarizeScene(scene: SmartScene, results: SmartCommandResult[], guest: boolean): SmartCommandResult {
  if (results.length === 0) {
    return {
      ok: true,
      executed: false,
      connectionStatus: 'not_connected',
      status: guest
        ? `${scene.name} does not change anything in this part of the house.`
        : `${scene.name} did not change anything because no device on this house matches it.`,
      sceneId: scene.id,
      sceneResults: [],
    };
  }
  const executedCount = results.filter((row) => row.executed).length;
  const allNotConnected = results.every((row) => row.connectionStatus === 'not_connected');
  const allPreview = results.every((row) => row.connectionStatus === 'preview');
  const connectionStatus: ConnectionStatus = allNotConnected
    ? 'not_connected'
    : allPreview
      ? 'preview'
      : executedCount > 0
        ? 'connected'
        : 'offline';
  const status = allNotConnected
    ? `${scene.name} did not change any device because the providers are not connected.`
    : allPreview
      ? `${scene.name} is a preview. Nothing was sent to the house.`
      : executedCount > 0
        ? `${scene.name} changed ${executedCount} control${executedCount === 1 ? '' : 's'}.`
        : `${scene.name} did not change the house.`;
  return {
    ok: true,
    executed: executedCount > 0,
    connectionStatus,
    status,
    sceneId: scene.id,
    sceneResults: results,
  };
}

function refuse(status: string, device?: SmartDevice, includeName = true): SmartCommandResult {
  return {
    ok: false,
    executed: false,
    connectionStatus: 'refused',
    status,
    deviceId: includeName ? device?.id : undefined,
    deviceName: includeName ? device?.name : undefined,
  };
}

async function finish(
  env: SmartHomeEnv,
  ctx: CommandContext,
  result: SmartCommandResult,
  propertyId?: PropertyId,
  sceneId?: SceneId,
): Promise<SmartCommandResult> {
  const clean: SmartCommandResult = {
    ...result,
    status: scrubSecrets(env, result.status).slice(0, 280),
    sceneId: result.sceneId ?? sceneId,
    sceneResults: result.sceneResults?.map((row) => ({
      ...row,
      status: scrubSecrets(env, row.status).slice(0, 280),
    })),
  };
  if (ctx.recordAudit === false) return clean;
  const house = propertyId ?? (await propertyForResult(env, clean));
  if (!house) return clean;
  await appendAudit(env, {
    id: newId('audit'),
    at: new Date().toISOString(),
    actor: cleanActor(ctx.actor),
    propertyId: house,
    deviceId: clean.deviceId,
    deviceName: clean.deviceName,
    action: clean.action ?? clean.sceneId ?? 'command',
    sceneId: clean.sceneId,
    executed: clean.executed,
    connectionStatus: clean.connectionStatus,
    status: clean.status,
  });
  return clean;
}

async function propertyForResult(env: SmartHomeEnv, result: SmartCommandResult): Promise<PropertyId | null> {
  if (!result.deviceId) return null;
  const device = (await readDevices(env)).find((row) => row.id === result.deviceId);
  return device?.propertyId ?? null;
}

async function appendAudit(env: SmartHomeEnv, entry: SmartAuditEntry): Promise<void> {
  const stored = await kvGet<unknown>(env, SMART_AUDIT_KEY, []);
  const current = Array.isArray(stored) ? stored.filter(isAuditEntry) : [];
  await kvPut(env, SMART_AUDIT_KEY, [entry, ...current].slice(0, AUDIT_LIMIT));
}

function isAuditEntry(value: unknown): value is SmartAuditEntry {
  const row = asRecord(value);
  return Boolean(row && typeof row.id === 'string' && typeof row.status === 'string' && isPropertyId(row.propertyId));
}

export async function listSmartAudit(env: SmartHomeEnv, limit = 40): Promise<SmartAuditEntry[]> {
  const stored = await kvGet<unknown>(env, SMART_AUDIT_KEY, []);
  const rows = Array.isArray(stored) ? stored.filter(isAuditEntry) : [];
  return rows.slice(0, Math.max(1, Math.min(100, limit))).map((row) => ({
    ...row,
    status: scrubSecrets(env, row.status),
    deviceName: row.deviceName ? scrubSecrets(env, row.deviceName) : undefined,
  }));
}

export function sceneById(id: string): SmartScene | undefined {
  return isSceneId(id) ? STR_SCENES.find((scene) => scene.id === id) : undefined;
}
