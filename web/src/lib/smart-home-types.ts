/**
 * Shared contract for the unified smart home hub.
 *
 * Seam, Home Assistant, SmartThings, and Tuya all normalize to these types.
 * A command result says whether a physical device actually changed. Registry
 * rows and previews stay useful when a provider key is not configured.
 */

export type PropertyId = 'river' | 'ranch' | 'lindon';

export type DeviceCategory =
  | 'thermostat'
  | 'lock'
  | 'light'
  | 'switch'
  | 'climate_spa'
  | 'scene'
  | 'sensor';

export type SmartProvider = 'seam' | 'home_assistant' | 'smartthings' | 'tuya';

/** River House wings. `whole` is the building, not a bookable part. */
export type RiverUnitScope = 'whole' | 'main' | 'rec' | 'garage';

export type HvacMode = 'heat' | 'cool' | 'heat_cool' | 'off';

export type SmartAction =
  | 'set_temperature'
  | 'set_hvac_mode'
  | 'lock'
  | 'unlock'
  | 'turn_on'
  | 'turn_off'
  | 'set_brightness'
  | 'set_color_temp'
  | 'set_spa_temp'
  | 'activate';

export type ConnectionStatus = 'connected' | 'not_connected' | 'offline' | 'preview' | 'refused';

export type SceneId =
  | 'pre_arrival_warmup'
  | 'alpenglow_terrace'
  | 'night_lockup'
  | 'post_checkout_eco';

export type SmartDevice = {
  id: string;
  propertyId: PropertyId;
  unitScope: RiverUnitScope;
  name: string;
  category: DeviceCategory;
  provider: SmartProvider;
  /** Provider device id or Home Assistant entity id. Not a credential. */
  externalId: string;
  room?: string;
  guestControllable: boolean;
  allowedGuestActions: SmartAction[];
  createdAt: string;
  updatedAt: string;
};

export type SmartCommand = {
  deviceId?: string;
  action: SmartAction;
  value?: number;
  mode?: HvacMode;
  dryRun?: boolean;
};

export type AppliedCommand = {
  temperatureF?: number;
  spaTempF?: number;
  brightness?: number;
  colorTempK?: number;
  mode?: HvacMode;
  on?: boolean;
  locked?: boolean;
};

export type SmartCommandResult = {
  ok: boolean;
  executed: boolean;
  connectionStatus: ConnectionStatus;
  status: string;
  deviceId?: string;
  deviceName?: string;
  action?: SmartAction;
  sceneId?: SceneId;
  applied?: AppliedCommand;
  sceneResults?: SmartCommandResult[];
};

export type SmartAuditEntry = {
  id: string;
  at: string;
  actor: string;
  propertyId: PropertyId;
  deviceId?: string;
  deviceName?: string;
  action: string;
  sceneId?: SceneId;
  executed: boolean;
  connectionStatus: ConnectionStatus;
  status: string;
};

export type DeviceLiveState = {
  deviceId: string;
  connectionStatus: ConnectionStatus;
  status: string;
  online?: boolean;
  locked?: boolean;
  on?: boolean;
  temperatureF?: number;
  targetTemperatureF?: number;
  hvacMode?: HvacMode;
  brightness?: number;
  colorTempK?: number;
  batteryPct?: number;
  spaTempF?: number;
};

export type PropertyDeviceSummary = {
  propertyId: PropertyId;
  propertyName: string;
  deviceCount: number;
  online: number;
  notConnected: number;
  byCategory: Record<DeviceCategory, number>;
  byUnit: Record<RiverUnitScope, number>;
};

export type SceneStep = {
  category: DeviceCategory;
  action: SmartAction;
  value?: number;
  mode?: HvacMode;
  unitScope?: RiverUnitScope;
};

export type SmartScene = {
  id: SceneId;
  name: string;
  summary: string;
  /** Guests may run this only inside their own stay and wing. */
  guestSafe: boolean;
  steps: SceneStep[];
};

/**
 * What a stay link is allowed to touch.
 *
 * `units` omitted means a whole-house stay. A present array is an allow-list of
 * River wings. An empty array matches nothing, so an unrecognized part never
 * falls open to the rest of the house.
 */
export type GuestStayAccess = {
  unlocked: boolean;
  propertyId: PropertyId;
  units?: RiverUnitScope[];
};

export type ProviderConnectivity = {
  provider: SmartProvider;
  label: string;
  configured: boolean;
};

export const PROPERTY_IDS: readonly PropertyId[] = ['river', 'ranch', 'lindon'];

export const PROPERTY_LABELS: Record<PropertyId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const UNIT_LABELS: Record<RiverUnitScope, string> = {
  whole: 'Whole house',
  main: 'Main Lodge',
  rec: 'Rec Wing',
  garage: 'Garage Suite',
};

export const PROVIDER_LABELS: Record<SmartProvider, string> = {
  seam: 'Seam',
  home_assistant: 'Home Assistant',
  smartthings: 'SmartThings',
  tuya: 'Tuya',
};

export const DEVICE_CATEGORIES: readonly DeviceCategory[] = [
  'thermostat',
  'lock',
  'light',
  'switch',
  'climate_spa',
  'scene',
  'sensor',
];

export const SMART_PROVIDERS: readonly SmartProvider[] = ['seam', 'home_assistant', 'smartthings', 'tuya'];

export const RIVER_SCOPES: readonly RiverUnitScope[] = ['whole', 'main', 'rec', 'garage'];

export const HVAC_MODES: readonly HvacMode[] = ['heat', 'cool', 'heat_cool', 'off'];

export const CATEGORY_ACTIONS: Record<DeviceCategory, readonly SmartAction[]> = {
  thermostat: ['set_temperature', 'set_hvac_mode'],
  lock: ['lock', 'unlock'],
  light: ['turn_on', 'turn_off', 'set_brightness', 'set_color_temp'],
  switch: ['turn_on', 'turn_off'],
  climate_spa: ['turn_on', 'turn_off', 'set_spa_temp'],
  scene: ['activate'],
  sensor: [],
};

const STAMP = '2026-12-12T18:00:00.000Z';

function device(
  row: Omit<SmartDevice, 'createdAt' | 'updatedAt' | 'unitScope'> & { unitScope?: RiverUnitScope },
): SmartDevice {
  return {
    ...row,
    unitScope: row.unitScope ?? 'whole',
    allowedGuestActions: [...row.allowedGuestActions],
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

/** Honest starter catalog. External ids are placeholders until a provider is linked. */
export const STARTER_SMART_DEVICES: readonly SmartDevice[] = [
  device({
    id: 'river-gate-lock',
    propertyId: 'river',
    unitScope: 'whole',
    name: 'Canyon drive gate',
    category: 'lock',
    provider: 'seam',
    externalId: 'seam-river-gate',
    room: 'Drive',
    guestControllable: false,
    allowedGuestActions: [],
  }),
  device({
    id: 'river-porch-lights',
    propertyId: 'river',
    unitScope: 'whole',
    name: 'Porch and terrace lights',
    category: 'light',
    provider: 'home_assistant',
    externalId: 'light.river_porch',
    room: 'Exterior',
    guestControllable: false,
    allowedGuestActions: [],
  }),
  device({
    id: 'river-occupancy',
    propertyId: 'river',
    unitScope: 'whole',
    name: 'House occupancy',
    category: 'sensor',
    provider: 'home_assistant',
    externalId: 'binary_sensor.river_occupancy',
    room: 'Whole house',
    guestControllable: false,
    allowedGuestActions: [],
  }),
  device({
    id: 'river-main-thermostat',
    propertyId: 'river',
    unitScope: 'main',
    name: 'Main Lodge thermostat',
    category: 'thermostat',
    provider: 'seam',
    externalId: 'seam-river-main-ecobee',
    room: 'Great room',
    guestControllable: true,
    allowedGuestActions: ['set_temperature', 'set_hvac_mode'],
  }),
  device({
    id: 'river-main-lock',
    propertyId: 'river',
    unitScope: 'main',
    name: 'Main Lodge entry',
    category: 'lock',
    provider: 'seam',
    externalId: 'seam-river-main-schlage',
    room: 'Entry',
    guestControllable: true,
    allowedGuestActions: ['lock', 'unlock'],
  }),
  device({
    id: 'river-main-lights',
    propertyId: 'river',
    unitScope: 'main',
    name: 'Great room lights',
    category: 'light',
    provider: 'home_assistant',
    externalId: 'light.river_main_great_room',
    room: 'Great room',
    guestControllable: true,
    allowedGuestActions: ['turn_on', 'turn_off', 'set_brightness', 'set_color_temp'],
  }),
  device({
    id: 'river-main-fireplace',
    propertyId: 'river',
    unitScope: 'main',
    name: 'Main Lodge fireplace',
    category: 'switch',
    provider: 'smartthings',
    externalId: 'st-river-main-fireplace',
    room: 'Great room',
    guestControllable: true,
    allowedGuestActions: ['turn_on', 'turn_off'],
  }),
  device({
    id: 'river-rec-thermostat',
    propertyId: 'river',
    unitScope: 'rec',
    name: 'Rec Wing thermostat',
    category: 'thermostat',
    provider: 'seam',
    externalId: 'seam-river-rec-ecobee',
    room: 'Rec Wing',
    guestControllable: true,
    allowedGuestActions: ['set_temperature', 'set_hvac_mode'],
  }),
  device({
    id: 'river-rec-lock',
    propertyId: 'river',
    unitScope: 'rec',
    name: 'Rec Wing entry',
    category: 'lock',
    provider: 'seam',
    externalId: 'seam-river-rec-yale',
    room: 'Rec Wing',
    guestControllable: true,
    allowedGuestActions: ['lock', 'unlock'],
  }),
  device({
    id: 'river-rec-lights',
    propertyId: 'river',
    unitScope: 'rec',
    name: 'Game loft lights',
    category: 'light',
    provider: 'home_assistant',
    externalId: 'light.river_rec_loft',
    room: 'Loft',
    guestControllable: true,
    allowedGuestActions: ['turn_on', 'turn_off', 'set_brightness', 'set_color_temp'],
  }),
  device({
    id: 'river-rec-spa',
    propertyId: 'river',
    unitScope: 'rec',
    name: 'Rec Wing hot tub',
    category: 'climate_spa',
    provider: 'tuya',
    externalId: 'tuya-river-rec-spa',
    room: 'Spa deck',
    guestControllable: true,
    allowedGuestActions: ['turn_on', 'turn_off', 'set_spa_temp'],
  }),
  device({
    id: 'river-garage-thermostat',
    propertyId: 'river',
    unitScope: 'garage',
    name: 'Garage Suite thermostat',
    category: 'thermostat',
    provider: 'seam',
    externalId: 'seam-river-garage-sensi',
    room: 'Garage Suite',
    guestControllable: true,
    allowedGuestActions: ['set_temperature', 'set_hvac_mode'],
  }),
  device({
    id: 'river-garage-lock',
    propertyId: 'river',
    unitScope: 'garage',
    name: 'Garage Suite entry',
    category: 'lock',
    provider: 'seam',
    externalId: 'seam-river-garage-schlage',
    room: 'Garage Suite',
    guestControllable: true,
    allowedGuestActions: ['lock', 'unlock'],
  }),
  device({
    id: 'river-garage-lights',
    propertyId: 'river',
    unitScope: 'garage',
    name: 'Garage Suite lights',
    category: 'light',
    provider: 'home_assistant',
    externalId: 'light.river_garage_suite',
    room: 'Garage Suite',
    guestControllable: true,
    allowedGuestActions: ['turn_on', 'turn_off', 'set_brightness', 'set_color_temp'],
  }),
  device({
    id: 'ranch-thermostat',
    propertyId: 'ranch',
    name: 'Ranch House thermostat',
    category: 'thermostat',
    provider: 'seam',
    externalId: 'seam-ranch-ecobee',
    room: 'Living room',
    guestControllable: true,
    allowedGuestActions: ['set_temperature', 'set_hvac_mode'],
  }),
  device({
    id: 'ranch-lock',
    propertyId: 'ranch',
    name: 'Ranch front door',
    category: 'lock',
    provider: 'seam',
    externalId: 'seam-ranch-yale',
    room: 'Entry',
    guestControllable: true,
    allowedGuestActions: ['lock', 'unlock'],
  }),
  device({
    id: 'ranch-lights',
    propertyId: 'ranch',
    name: 'Ranch living room lights',
    category: 'light',
    provider: 'home_assistant',
    externalId: 'light.ranch_living',
    room: 'Living room',
    guestControllable: true,
    allowedGuestActions: ['turn_on', 'turn_off', 'set_brightness', 'set_color_temp'],
  }),
  device({
    id: 'ranch-spa',
    propertyId: 'ranch',
    name: 'Ranch hot tub',
    category: 'climate_spa',
    provider: 'tuya',
    externalId: 'tuya-ranch-spa',
    room: 'Patio',
    guestControllable: true,
    allowedGuestActions: ['turn_on', 'turn_off', 'set_spa_temp'],
  }),
  device({
    id: 'ranch-occupancy',
    propertyId: 'ranch',
    name: 'Ranch occupancy',
    category: 'sensor',
    provider: 'home_assistant',
    externalId: 'binary_sensor.ranch_occupancy',
    room: 'Hall',
    guestControllable: false,
    allowedGuestActions: [],
  }),
  device({
    id: 'lindon-thermostat',
    propertyId: 'lindon',
    name: 'Lindon House thermostat',
    category: 'thermostat',
    provider: 'seam',
    externalId: 'seam-lindon-nest',
    room: 'Living room',
    guestControllable: true,
    allowedGuestActions: ['set_temperature', 'set_hvac_mode'],
  }),
  device({
    id: 'lindon-lock',
    propertyId: 'lindon',
    name: 'Lindon front door',
    category: 'lock',
    provider: 'seam',
    externalId: 'seam-lindon-schlage',
    room: 'Entry',
    guestControllable: true,
    allowedGuestActions: ['lock', 'unlock'],
  }),
  device({
    id: 'lindon-lights',
    propertyId: 'lindon',
    name: 'Lindon living room lights',
    category: 'light',
    provider: 'home_assistant',
    externalId: 'light.lindon_living',
    room: 'Living room',
    guestControllable: true,
    allowedGuestActions: ['turn_on', 'turn_off', 'set_brightness', 'set_color_temp'],
  }),
  device({
    id: 'lindon-fireplace',
    propertyId: 'lindon',
    name: 'Lindon fireplace',
    category: 'switch',
    provider: 'smartthings',
    externalId: 'st-lindon-fireplace',
    room: 'Living room',
    guestControllable: true,
    allowedGuestActions: ['turn_on', 'turn_off'],
  }),
];

export const STR_SCENES: readonly SmartScene[] = [
  {
    id: 'pre_arrival_warmup',
    name: 'Pre-arrival warmup',
    summary: 'Set thermostats to 70°F and bring the lights up before check-in.',
    guestSafe: false,
    steps: [
      { category: 'thermostat', action: 'set_hvac_mode', mode: 'heat_cool' },
      { category: 'thermostat', action: 'set_temperature', value: 70 },
      { category: 'light', action: 'turn_on' },
      { category: 'light', action: 'set_brightness', value: 35 },
    ],
  },
  {
    id: 'alpenglow_terrace',
    name: 'Alpenglow terrace',
    summary: 'Warm evening light and a ready hot tub for the wing you are in.',
    guestSafe: true,
    steps: [
      { category: 'light', action: 'turn_on' },
      { category: 'light', action: 'set_brightness', value: 55 },
      { category: 'light', action: 'set_color_temp', value: 2700 },
      { category: 'climate_spa', action: 'turn_on' },
      { category: 'climate_spa', action: 'set_spa_temp', value: 102 },
    ],
  },
  {
    id: 'night_lockup',
    name: 'Night lockup',
    summary: 'Lock the doors you have, dim the lights, and turn fireplaces off.',
    guestSafe: true,
    steps: [
      { category: 'lock', action: 'lock' },
      { category: 'light', action: 'set_brightness', value: 15 },
      { category: 'switch', action: 'turn_off' },
    ],
  },
  {
    id: 'post_checkout_eco',
    name: 'Post-checkout eco',
    summary: 'Set the house back, turn lights and the spa off, and lock the doors.',
    guestSafe: false,
    steps: [
      { category: 'thermostat', action: 'set_hvac_mode', mode: 'heat_cool' },
      { category: 'thermostat', action: 'set_temperature', value: 62 },
      { category: 'light', action: 'turn_off' },
      { category: 'climate_spa', action: 'turn_off' },
      { category: 'switch', action: 'turn_off' },
      { category: 'lock', action: 'lock' },
    ],
  },
];

export function isPropertyId(value: unknown): value is PropertyId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

export function isRiverUnitScope(value: unknown): value is RiverUnitScope {
  return value === 'whole' || value === 'main' || value === 'rec' || value === 'garage';
}

export function isDeviceCategory(value: unknown): value is DeviceCategory {
  return typeof value === 'string' && (DEVICE_CATEGORIES as readonly string[]).includes(value);
}

export function isSmartProvider(value: unknown): value is SmartProvider {
  return typeof value === 'string' && (SMART_PROVIDERS as readonly string[]).includes(value);
}

export function isSmartAction(value: unknown): value is SmartAction {
  return typeof value === 'string' && (Object.values(CATEGORY_ACTIONS).flat() as string[]).includes(value);
}

export function isHvacMode(value: unknown): value is HvacMode {
  return value === 'heat' || value === 'cool' || value === 'heat_cool' || value === 'off';
}

export function isSceneId(value: unknown): value is SceneId {
  return (
    value === 'pre_arrival_warmup' ||
    value === 'alpenglow_terrace' ||
    value === 'night_lockup' ||
    value === 'post_checkout_eco'
  );
}

/** HVAC stays inside 55–80°F. */
export function clampHvacFahrenheit(value: number): number {
  const rounded = Math.round(value);
  if (rounded < 55) return 55;
  if (rounded > 80) return 80;
  return rounded;
}

/** Spa water stays inside 80–104°F. */
export function clampSpaFahrenheit(value: number): number {
  const rounded = Math.round(value);
  if (rounded < 80) return 80;
  if (rounded > 104) return 104;
  return rounded;
}

export function clampBrightness(value: number): number {
  const rounded = Math.round(value);
  if (rounded < 1) return 1;
  if (rounded > 100) return 100;
  return rounded;
}

export function clampColorTempK(value: number): number {
  const rounded = Math.round(value);
  if (rounded < 2000) return 2000;
  if (rounded > 6500) return 6500;
  return rounded;
}

/**
 * Map a reservation's River part ids onto wing scopes.
 *
 * Bookings store `garage-suite`, `recreation-wing`, and `main-lodge`. The hub
 * speaks `garage`, `rec`, and `main`. Unknown names are dropped.
 */
export function riverScopesFromStayUnits(units: readonly string[]): RiverUnitScope[] {
  const map: Record<string, RiverUnitScope> = {
    main: 'main',
    'main-lodge': 'main',
    rec: 'rec',
    'recreation-wing': 'rec',
    garage: 'garage',
    'garage-suite': 'garage',
  };
  const scopes: RiverUnitScope[] = [];
  for (const raw of units) {
    const scope = map[raw.trim().toLowerCase()];
    if (scope && !scopes.includes(scope)) scopes.push(scope);
  }
  return scopes;
}
