/**
 * Device health and battery watch for the River House, the Ranch House, and the Lindon House.
 *
 * The ledger starts empty. Starters name equipment the house actually has and leave the service
 * date and the note blank. Nothing here is a battery percent, a serial, a MAC address, a door
 * code, or a network password.
 *
 * River — Main Lodge and Recreation Wing locks, thermostats, a router and a mesh node, three EV
 * chargers, the barrel sauna heater, the hot tub controller, the septic alarm float, and smoke
 * and CO detectors in each bookable part.
 * Ranch — Main House and casita locks, one thermostat, a router and a casita mesh node, the
 * pergola hot tub controller, and smoke and CO detectors. No sauna, no EV charger, no septic.
 * Lindon — one entry lock, the HVAC thermostat, a router and a lower-level mesh node, and smoke
 * and CO detectors. No hot tub, no sauna, no EV charger, no septic.
 *
 * `hideLindon` drops Lindon devices from the desk, the starters, the counts, the walk-through,
 * and the exports. A partner save leaves Lindon rows already in Storage untouched.
 *
 * Notes drop door codes, PINs, network passwords, SSIDs, MAC addresses, and phone numbers
 * before they are stored, shown, or copied.
 */

export const DEVICE_STORAGE_KEY = 'uml-device-health-v1';
export const LEDGER_VERSION = 1;

export const DEVICE_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type DeviceHouseId = (typeof DEVICE_HOUSES)[number];

export const DEVICE_CATEGORIES = [
  'smart_lock',
  'thermostat',
  'network',
  'safety_detector',
  'spa_sauna',
  'ev_charger',
  'septic_water',
] as const;
export type DeviceCategory = (typeof DEVICE_CATEGORIES)[number];

export const DEVICE_STATUSES = ['unrecorded', 'overdue', 'due_soon', 'healthy'] as const;
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];

/** Due soon means the next service date is today or within this many days. */
export const DUE_SOON_DAYS = 30;
export const MAX_CYCLE_DAYS = 3650;
export const LABEL_LIMIT = 80;
export const NOTE_LIMIT = 600;

/**
 * Cadence in days. Locks are 180. Smoke and CO detectors are 365. Spa controllers and
 * network gear are 90. Thermostats and the septic float are 180. EV chargers are 365.
 * These are service intervals, not charge levels.
 */
export const SERVICE_CYCLE_DAYS: Record<DeviceCategory, number> = {
  smart_lock: 180,
  thermostat: 180,
  network: 90,
  safety_detector: 365,
  spa_sauna: 90,
  ev_charger: 365,
  septic_water: 180,
};

export const HOUSE_LABEL: Record<DeviceHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const CATEGORY_LABEL: Record<DeviceCategory, string> = {
  smart_lock: 'Smart lock',
  thermostat: 'Thermostat',
  network: 'Router and mesh',
  safety_detector: 'Smoke and CO',
  spa_sauna: 'Spa controller',
  ev_charger: 'EV charger',
  septic_water: 'Septic and water',
};

export const STATUS_LABEL: Record<DeviceStatus, string> = {
  unrecorded: 'Not recorded',
  overdue: 'Overdue',
  due_soon: 'Due soon',
  healthy: 'Healthy',
};

export type DeviceRefusal =
  | 'hidden'
  | 'house'
  | 'category'
  | 'label'
  | 'location'
  | 'cycle'
  | 'date'
  | 'amenity'
  | 'not_found'
  | 'duplicate';

export type DeviceTemplate = {
  id: string;
  house: DeviceHouseId;
  category: DeviceCategory;
  label: string;
  location: string;
  serviceCycleDays: number;
  /** A published phrase this starter cites. */
  grounds: string;
};

export type DeviceRecord = {
  id: string;
  house: DeviceHouseId;
  category: DeviceCategory;
  label: string;
  location: string;
  serviceCycleDays: number;
  /** Blank until someone records a service. Never a fabricated battery percent. */
  lastServicedIso: string;
  notes: string;
  templateId: string | null;
};

export type DeviceLedger = {
  version: typeof LEDGER_VERSION;
  devices: DeviceRecord[];
};

export type DeviceDraft = {
  id?: string;
  house: string;
  category: string;
  label?: string;
  location?: string;
  serviceCycleDays?: number | string | null;
  lastServicedIso?: string | null;
  notes?: string;
  templateId?: string | null;
};

export type LedgerOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type DeviceQuery = LedgerOptions & {
  house?: DeviceHouseId | 'all';
  category?: DeviceCategory | 'all';
  status?: DeviceStatus | 'all';
};

export type ServiceTiming = {
  status: DeviceStatus;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string;
};

export type WatchedDevice = DeviceRecord &
  ServiceTiming & {
    houseLabel: string;
    categoryLabel: string;
    statusLabel: string;
  };

export type DeviceSummary = {
  asOf: string;
  total: number;
  unrecorded: number;
  overdue: number;
  due_soon: number;
  healthy: number;
  byHouse: Partial<Record<DeviceHouseId, number>>;
};

export type DeviceWriteResult =
  | { ok: true; ledger: DeviceLedger; device: DeviceRecord | null; added: number }
  | { ok: false; reason: DeviceRefusal; ledger: DeviceLedger };

/** `Storage` getItem and setItem. Calls are guarded because storage can throw. */
export type DeviceStore = Pick<Storage, 'getItem' | 'setItem'>;

const HOUSE_RANK: Record<DeviceHouseId, number> = { river: 0, ranch: 1, lindon: 2 };

const RANCH_CATEGORIES: ReadonlySet<DeviceCategory> = new Set([
  'smart_lock',
  'thermostat',
  'network',
  'safety_detector',
  'spa_sauna',
]);

const LINDON_CATEGORIES: ReadonlySet<DeviceCategory> = new Set([
  'smart_lock',
  'thermostat',
  'network',
  'safety_detector',
]);

const LABEL_DENY: Record<DeviceHouseId, readonly RegExp[]> = {
  river: [],
  ranch: [/\bsaunas?\b/i, /\bev\s+chargers?\b/i, /\belectric\s+vehicle\s+chargers?\b/i, /\bseptic\b/i],
  lindon: [
    /\bsaunas?\b/i,
    /\bev\s+chargers?\b/i,
    /\belectric\s+vehicle\s+chargers?\b/i,
    /\bseptic\b/i,
    /\bhot[\s-]?tubs?\b/i,
  ],
};

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b(?:door|gate|entry|lockbox|garage|access|keypad|alarm)\s*codes?\s*(?:is|was|of|:|=|#)?\s*#?\s*[A-Za-z0-9][A-Za-z0-9#*._@+-]{2,32}/gi,
  /\b(?:pins?|passcodes?)\s*(?:is|was|code|:|=|#)?\s*#?\d{3,8}\b/gi,
  /\b\d{3,8}\s*(?:pins?|passcodes?)\b/gi,
  /\bcodes?\s*(?:is|:|=)\s*#?\d{3,8}\b/gi,
  /\b(?:wi-?fi|wifi|wireless)\s+(?:password|passcode|pass|pwd|key|ssid)\s*(?:is|was|:|=)?\s*\S+/gi,
  /\bSSID\b\s*[:=]?\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|was|:|=)\s*\S+/gi,
  /(?:\+?1[\s.-])?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\+\d{10,15}\b/g,
  /\b\d{10}\b/g,
  /\b[0-9A-Fa-f]{2}(?::[0-9A-Fa-f]{2}){5}\b/g,
  /\b[0-9A-Fa-f]{2}(?:-[0-9A-Fa-f]{2}){5}\b/g,
];

const CSV_HEADER = [
  'id',
  'house',
  'house_label',
  'category',
  'category_label',
  'label',
  'location',
  'service_cycle_days',
  'last_serviced',
  'status',
  'days_since',
  'days_remaining',
  'next_due',
  'notes',
  'template_id',
  'grounds',
] as const;

function isHouse(value: unknown): value is DeviceHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isCategory(value: unknown): value is DeviceCategory {
  return (
    value === 'smart_lock' ||
    value === 'thermostat' ||
    value === 'network' ||
    value === 'safety_detector' ||
    value === 'spa_sauna' ||
    value === 'ev_charger' ||
    value === 'septic_water'
  );
}

function isStatus(value: unknown): value is DeviceStatus {
  return value === 'unrecorded' || value === 'overdue' || value === 'due_soon' || value === 'healthy';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isCycle(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= MAX_CYCLE_DAYS;
}

export function categoryAllowed(house: DeviceHouseId, category: DeviceCategory): boolean {
  if (!isHouse(house) || !isCategory(category)) return false;
  if (house === 'river') return true;
  if (house === 'ranch') return RANCH_CATEGORIES.has(category);
  return LINDON_CATEGORIES.has(category);
}

export function defaultServiceCycleDays(category: DeviceCategory): number {
  return SERVICE_CYCLE_DAYS[category];
}

function amenityBlocked(house: DeviceHouseId, text: string): boolean {
  return LABEL_DENY[house].some((pattern) => pattern.test(text));
}

function starter(
  id: string,
  house: DeviceHouseId,
  category: DeviceCategory,
  label: string,
  location: string,
  grounds: string,
): DeviceTemplate {
  return {
    id,
    house,
    category,
    label,
    location,
    serviceCycleDays: SERVICE_CYCLE_DAYS[category],
    grounds,
  };
}

const TEMPLATES: readonly DeviceTemplate[] = [
  starter('river-lock-main-lodge', 'river', 'smart_lock', 'Main Lodge smart lock', 'Main Lodge', 'Main Lodge'),
  starter('river-lock-recreation-wing', 'river', 'smart_lock', 'Recreation Wing smart lock', 'Recreation Wing', 'Recreation Wing'),
  starter('river-thermostat-main-lodge', 'river', 'thermostat', 'Main Lodge thermostat', 'Main Lodge', 'Air conditioning'),
  starter('river-thermostat-recreation-wing', 'river', 'thermostat', 'Recreation Wing thermostat', 'Recreation Wing', 'Air conditioning'),
  starter('river-router-main-lodge', 'river', 'network', 'Main Lodge router', 'Main Lodge', 'Fast Wi-Fi'),
  starter('river-mesh-recreation-wing', 'river', 'network', 'Recreation Wing mesh node', 'Recreation Wing', 'Fast Wi-Fi'),
  starter('river-ev-charger-1', 'river', 'ev_charger', 'EV charger 1', 'Parking', 'Three EV chargers'),
  starter('river-ev-charger-2', 'river', 'ev_charger', 'EV charger 2', 'Parking', 'Three EV chargers'),
  starter('river-ev-charger-3', 'river', 'ev_charger', 'EV charger 3', 'Parking', 'Three EV chargers'),
  starter('river-sauna-controller', 'river', 'spa_sauna', 'Barrel sauna heater controller', 'Outside', 'Barrel sauna'),
  starter('river-hot-tub-controller', 'river', 'spa_sauna', 'Hot tub controller', 'Outside', 'Hot tub'),
  starter('river-septic-alarm-float', 'river', 'septic_water', 'Septic alarm float', 'Septic', 'The house is on septic.'),
  starter('river-detector-main-lodge', 'river', 'safety_detector', 'Main Lodge smoke and CO detector', 'Main Lodge', 'Main Lodge'),
  starter('river-detector-recreation-wing', 'river', 'safety_detector', 'Recreation Wing smoke and CO detector', 'Recreation Wing', 'Recreation Wing'),
  starter('river-detector-garage-suite', 'river', 'safety_detector', 'Garage Suite smoke and CO detector', 'Garage Suite', 'Garage Suite'),

  starter('ranch-lock-main-house', 'ranch', 'smart_lock', 'Main House smart lock', 'Main House', 'Main level'),
  starter('ranch-lock-casita', 'ranch', 'smart_lock', 'Casita smart lock', 'Detached casita', 'Casita'),
  starter('ranch-thermostat-main-house', 'ranch', 'thermostat', 'Main House thermostat', 'Main House', 'Air conditioning'),
  starter('ranch-router-main-house', 'ranch', 'network', 'Main House router', 'Main House', 'Fast Wi-Fi'),
  starter('ranch-mesh-casita', 'ranch', 'network', 'Casita mesh node', 'Detached casita', 'Casita'),
  starter('ranch-hot-tub-controller', 'ranch', 'spa_sauna', 'Pergola hot-tub controller', 'Pergola', 'Hot tub under a pergola'),
  starter('ranch-detector-main-house', 'ranch', 'safety_detector', 'Main House smoke and CO detector', 'Main House', 'Main level'),
  starter('ranch-detector-casita', 'ranch', 'safety_detector', 'Casita smoke and CO detector', 'Detached casita', 'Casita'),

  starter('lindon-lock-entry', 'lindon', 'smart_lock', 'Smart entry lock', 'Main entry', 'Main level'),
  starter('lindon-thermostat-hvac', 'lindon', 'thermostat', 'HVAC thermostat', 'Main level', 'Air conditioning'),
  starter('lindon-router', 'lindon', 'network', 'Router', 'Main level', 'Main level'),
  starter('lindon-mesh-lower', 'lindon', 'network', 'Lower level mesh node', 'Lower level', 'Lower level'),
  starter('lindon-detector-main', 'lindon', 'safety_detector', 'Main level smoke and CO detector', 'Main level', 'Main level'),
  starter('lindon-detector-lower', 'lindon', 'safety_detector', 'Lower level smoke and CO detector', 'Lower level', 'Lower level'),
];

const TEMPLATE_BY_ID = new Map<string, DeviceTemplate>(TEMPLATES.map((item) => [item.id, item]));
const TEMPLATE_INDEX = new Map<string, number>(TEMPLATES.map((item, index) => [item.id, index]));

function assertTemplates(): void {
  const ids = new Set<string>();
  const counts = new Map<string, number>();
  for (const item of TEMPLATES) {
    if (ids.has(item.id)) throw new Error(`duplicate device template ${item.id}`);
    ids.add(item.id);
    if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(item.id)) throw new Error(`template id ${item.id}`);
    if (item.serviceCycleDays !== SERVICE_CYCLE_DAYS[item.category]) throw new Error(`cycle ${item.id}`);
    if (!categoryAllowed(item.house, item.category)) throw new Error(`category ${item.id}`);
    if (amenityBlocked(item.house, `${item.label} ${item.location}`)) throw new Error(`amenity ${item.id}`);
    const copy = `${item.label} ${item.location} ${item.grounds}`;
    if (/\$|\b\d{3}[-.]\d{3}[-.]\d{4}\b|password|\bSSID\b/i.test(copy)) throw new Error(`secret ${item.id}`);
    const key = `${item.house}:${item.category}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const expectCount = (house: DeviceHouseId, category: DeviceCategory, count: number) => {
    if ((counts.get(`${house}:${category}`) ?? 0) !== count) throw new Error(`${house} ${category} expected ${count}`);
  };
  expectCount('river', 'smart_lock', 2);
  expectCount('river', 'thermostat', 2);
  expectCount('river', 'network', 2);
  expectCount('river', 'ev_charger', 3);
  expectCount('river', 'spa_sauna', 2);
  expectCount('river', 'septic_water', 1);
  expectCount('river', 'safety_detector', 3);
  expectCount('ranch', 'smart_lock', 2);
  expectCount('ranch', 'thermostat', 1);
  expectCount('ranch', 'network', 2);
  expectCount('ranch', 'spa_sauna', 1);
  expectCount('ranch', 'ev_charger', 0);
  expectCount('ranch', 'septic_water', 0);
  expectCount('ranch', 'safety_detector', 2);
  expectCount('lindon', 'smart_lock', 1);
  expectCount('lindon', 'thermostat', 1);
  expectCount('lindon', 'network', 2);
  expectCount('lindon', 'safety_detector', 2);
  expectCount('lindon', 'spa_sauna', 0);
  expectCount('lindon', 'ev_charger', 0);
  expectCount('lindon', 'septic_water', 0);
}

assertTemplates();

function tidyLine(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) =>
      line
        .replace(/[^\S\n]+/g, ' ')
        .replace(/ +([,.;:])/g, (full: string) => full.trim())
        .replace(/([,.;:])\1+/g, (full: string) => full[0] ?? full)
        .replace(/^(?:[\s.,;:])+/, '')
        .replace(/(?:[\s.,;:])+$/, '')
        .trim(),
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function containsDeviceSecret(text: string): boolean {
  const flat = text.replace(/[\u200B-\u200D\uFEFF]/g, '');
  return SECRET_PATTERNS.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(flat);
  });
}

export function stripDeviceSecrets(text: string): string {
  let out = text;
  for (let pass = 0; pass < 4; pass += 1) {
    for (const pattern of SECRET_PATTERNS) {
      pattern.lastIndex = 0;
      out = out.replace(pattern, ' ');
    }
  }
  return tidyLine(out);
}

function clip(text: string, max: number): string {
  const clean = tidyLine(text);
  if (clean.length <= max) return clean;
  return tidyLine(clean.slice(0, max));
}

function cleanFreeText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return clip(stripDeviceSecrets(value), max);
}

function hasWord(text: string): boolean {
  return /[A-Za-z0-9]/.test(text);
}

function parseIsoDay(value: string): Date | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

function formatIsoDay(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function resolveToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && parseIsoDay(todayIso)) return todayIso;
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftIsoDay(iso: string, days: number): string | null {
  const date = parseIsoDay(iso);
  if (!date || !Number.isInteger(days)) return null;
  date.setUTCDate(date.getUTCDate() + days);
  return formatIsoDay(date);
}

export function serviceTiming(lastServicedIso: string, serviceCycleDays: number, todayIso?: string): ServiceTiming {
  const today = resolveToday(todayIso);
  const last = parseIsoDay(lastServicedIso);
  const start = parseIsoDay(today);
  if (!last || !start || !isCycle(serviceCycleDays)) {
    return { status: 'unrecorded', daysSince: null, daysRemaining: null, nextDueIso: '' };
  }
  const daysSince = Math.round((start.getTime() - last.getTime()) / 86_400_000);
  const daysRemaining = serviceCycleDays - daysSince;
  const nextDueIso = shiftIsoDay(lastServicedIso, serviceCycleDays) ?? '';
  let status: DeviceStatus = 'healthy';
  if (daysSince > serviceCycleDays) status = 'overdue';
  else if (daysRemaining <= DUE_SOON_DAYS) status = 'due_soon';
  return { status, daysSince, daysRemaining, nextDueIso };
}

export function deviceStatus(
  device: { lastServicedIso?: string | null; serviceCycleDays?: number | null },
  todayIso?: string,
): DeviceStatus {
  const last = typeof device.lastServicedIso === 'string' ? device.lastServicedIso : '';
  const cycle = typeof device.serviceCycleDays === 'number' ? device.serviceCycleDays : Number.NaN;
  return serviceTiming(last, cycle, todayIso).status;
}

function readDate(value: unknown): { ok: true; date: string } | { ok: false } {
  if (value === null || value === undefined) return { ok: true, date: '' };
  if (typeof value !== 'string') return { ok: false };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, date: '' };
  if (!parseIsoDay(trimmed)) return { ok: false };
  return { ok: true, date: trimmed };
}

function parseCycle(value: unknown, category: DeviceCategory): { ok: true; days: number } | { ok: false } {
  if (value === null || value === undefined || value === '') return { ok: true, days: SERVICE_CYCLE_DAYS[category] };
  if (typeof value === 'number') {
    if (!isCycle(value)) return { ok: false };
    return { ok: true, days: value };
  }
  if (typeof value !== 'string' || !/^\d+$/.test(value.trim())) return { ok: false };
  const days = Number(value.trim());
  if (!isCycle(days)) return { ok: false };
  return { ok: true, days };
}

function safeId(value: string | undefined): string {
  if (!value) return '';
  const id = value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)) return '';
  return id;
}

function categoryRank(category: DeviceCategory): number {
  return DEVICE_CATEGORIES.indexOf(category);
}

function templateOrder(templateId: string | null): number {
  if (!templateId) return TEMPLATES.length + 1;
  return TEMPLATE_INDEX.get(templateId) ?? TEMPLATES.length;
}

function sortDevices(devices: readonly DeviceRecord[]): DeviceRecord[] {
  return [...devices].sort((a, b) => {
    const house = HOUSE_RANK[a.house] - HOUSE_RANK[b.house];
    if (house !== 0) return house;
    const order = templateOrder(a.templateId) - templateOrder(b.templateId);
    if (order !== 0) return order;
    const category = categoryRank(a.category) - categoryRank(b.category);
    if (category !== 0) return category;
    const label = a.label.localeCompare(b.label);
    if (label !== 0) return label;
    return a.id.localeCompare(b.id);
  });
}

function boundTemplate(house: DeviceHouseId, category: DeviceCategory, templateId: unknown): string | null {
  if (typeof templateId !== 'string' || !templateId.trim()) return null;
  const template = TEMPLATE_BY_ID.get(templateId.trim());
  if (!template || template.house !== house || template.category !== category) return null;
  return template.id;
}

function groundsFor(device: DeviceRecord): string {
  if (!device.templateId) return '';
  return TEMPLATE_BY_ID.get(device.templateId)?.grounds ?? '';
}

function deviceFromTemplate(template: DeviceTemplate): DeviceRecord {
  return {
    id: template.id,
    house: template.house,
    category: template.category,
    label: template.label,
    location: template.location,
    serviceCycleDays: template.serviceCycleDays,
    lastServicedIso: '',
    notes: '',
    templateId: template.id,
  };
}

function parseDevice(value: unknown): DeviceRecord | null {
  const record = isRecord(value) ? value : null;
  if (!record || !isHouse(record.house) || !isCategory(record.category)) return null;
  if (!categoryAllowed(record.house, record.category)) return null;
  const id = safeId(typeof record.id === 'string' ? record.id : undefined);
  if (!id) return null;
  const label = cleanFreeText(record.label, LABEL_LIMIT);
  const location = cleanFreeText(record.location, LABEL_LIMIT);
  if (!hasWord(label) || !hasWord(location)) return null;
  if (amenityBlocked(record.house, `${label} ${location}`)) return null;
  const dated = readDate(record.lastServicedIso);
  const cycled = parseCycle(record.serviceCycleDays, record.category);
  const templateId = boundTemplate(record.house, record.category, record.templateId);
  return {
    id,
    house: record.house,
    category: record.category,
    label,
    location,
    serviceCycleDays: cycled.ok ? cycled.days : SERVICE_CYCLE_DAYS[record.category],
    lastServicedIso: dated.ok ? dated.date : '',
    notes: cleanFreeText(record.notes, NOTE_LIMIT),
    templateId,
  };
}

function dedupeTemplates(devices: readonly DeviceRecord[]): DeviceRecord[] {
  const seen = new Set<string>();
  const kept: DeviceRecord[] = [];
  for (const device of devices) {
    if (device.templateId) {
      if (seen.has(device.templateId)) continue;
      seen.add(device.templateId);
    }
    kept.push(device);
  }
  return kept;
}

export function emptyLedger(): DeviceLedger {
  return { version: LEDGER_VERSION, devices: [] };
}

export function sanitizeLedger(input: DeviceLedger | null | undefined): DeviceLedger {
  if (!input || !Array.isArray(input.devices)) return emptyLedger();
  const byId = new Map<string, DeviceRecord>();
  for (const row of input.devices) {
    const parsed = parseDevice(row);
    if (parsed) byId.set(parsed.id, parsed);
  }
  return { version: LEDGER_VERSION, devices: dedupeTemplates(sortDevices([...byId.values()])) };
}

export function projectLedger(ledger: DeviceLedger, opts?: LedgerOptions): DeviceLedger {
  const clean = sanitizeLedger(ledger);
  if (opts?.hideLindon !== true) return clean;
  return { version: LEDGER_VERSION, devices: clean.devices.filter((device) => device.house !== 'lindon') };
}

export function visibleHouses(hideLindon?: boolean): DeviceHouseId[] {
  if (hideLindon === true) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function deviceTemplates(opts?: { hideLindon?: boolean; house?: DeviceHouseId | 'all' }): DeviceTemplate[] {
  if (opts?.house && opts.house !== 'all' && !isHouse(opts.house)) return [];
  return TEMPLATES.filter((template) => {
    if (opts?.hideLindon === true && template.house === 'lindon') return false;
    if (opts?.house && opts.house !== 'all' && template.house !== opts.house) return false;
    return true;
  }).map((template) => ({ ...template }));
}

export function starterGap(ledger: DeviceLedger, house: DeviceHouseId, opts?: LedgerOptions): DeviceTemplate[] {
  if (!isHouse(house)) return [];
  if (opts?.hideLindon === true && house === 'lindon') return [];
  const present = new Set<string>();
  for (const device of sanitizeLedger(ledger).devices) {
    present.add(device.id);
    if (device.templateId) present.add(device.templateId);
  }
  return deviceTemplates({ hideLindon: opts?.hideLindon, house }).filter((template) => !present.has(template.id));
}

export function refusalMessage(reason: DeviceRefusal): string {
  switch (reason) {
    case 'hidden':
      return 'Lindon stays on the owner desk.';
    case 'house':
      return 'Choose River House, Ranch House, or Lindon House.';
    case 'category':
      return 'Choose a device category for this house.';
    case 'label':
      return 'Add a short device name.';
    case 'location':
      return 'Add the room or the area.';
    case 'cycle':
      return 'Use a service cycle between 1 and 3650 days.';
    case 'date':
      return 'Use a real service date, or leave it blank.';
    case 'amenity':
      return 'That device is not on this house.';
    case 'not_found':
      return 'That device is not on the watch.';
    case 'duplicate':
      return 'That starter is already on the watch.';
    default: {
      const exhaustive: never = reason;
      return exhaustive;
    }
  }
}

function fail(ledger: DeviceLedger, reason: DeviceRefusal, opts?: LedgerOptions): DeviceWriteResult {
  return { ok: false, reason, ledger: projectLedger(ledger, opts) };
}

function mintId(devices: readonly { id: string }[], house: DeviceHouseId, category: DeviceCategory): string {
  const taken = new Set(devices.map((row) => row.id));
  const slug = category.replace(/_/g, '-');
  let n = 1;
  let id = `device-${house}-${slug}-${n}`;
  while (taken.has(id) || !safeId(id)) {
    n += 1;
    id = `device-${house}-${slug}-${n}`;
  }
  return id;
}

export function upsertDevice(ledger: DeviceLedger, draft: DeviceDraft, opts?: LedgerOptions): DeviceWriteResult {
  const base = sanitizeLedger(ledger);
  if (!isHouse(draft.house)) return fail(base, 'house', opts);
  const requestedId = safeId(typeof draft.id === 'string' ? draft.id : undefined);
  const existing = requestedId ? base.devices.find((row) => row.id === requestedId) : undefined;
  if (opts?.hideLindon === true && (draft.house === 'lindon' || existing?.house === 'lindon')) return fail(base, 'hidden', opts);
  if (!isCategory(draft.category)) return fail(base, 'category', opts);
  if (!categoryAllowed(draft.house, draft.category)) return fail(base, 'amenity', opts);

  const label = cleanFreeText(draft.label ?? '', LABEL_LIMIT);
  const location = cleanFreeText(draft.location ?? '', LABEL_LIMIT);
  if (!hasWord(label)) return fail(base, 'label', opts);
  if (!hasWord(location)) return fail(base, 'location', opts);
  if (amenityBlocked(draft.house, `${label} ${location} ${cleanFreeText(draft.notes ?? '', NOTE_LIMIT)}`)) {
    return fail(base, 'amenity', opts);
  }
  const dated = readDate(draft.lastServicedIso ?? '');
  if (!dated.ok) return fail(base, 'date', opts);
  const cycled = parseCycle(draft.serviceCycleDays ?? existing?.serviceCycleDays ?? '', draft.category);
  if (!cycled.ok) return fail(base, 'cycle', opts);

  let templateId = boundTemplate(draft.house, draft.category, draft.templateId ?? existing?.templateId ?? null);
  if (typeof draft.templateId === 'string' && draft.templateId.trim() && !templateId) return fail(base, 'category', opts);
  if (templateId && base.devices.some((row) => row.id !== (existing?.id ?? requestedId) && row.templateId === templateId)) {
    return fail(base, 'duplicate', opts);
  }

  const id = existing?.id ?? (requestedId || mintId(base.devices, draft.house, draft.category));
  const device: DeviceRecord = {
    id,
    house: draft.house,
    category: draft.category,
    label,
    location,
    serviceCycleDays: cycled.days,
    lastServicedIso: dated.date,
    notes: cleanFreeText(draft.notes ?? '', NOTE_LIMIT),
    templateId,
  };
  const next = sanitizeLedger({
    version: LEDGER_VERSION,
    devices: [...base.devices.filter((row) => row.id !== device.id), device],
  });
  const saved = next.devices.find((row) => row.id === device.id) ?? null;
  if (!saved) return fail(base, 'duplicate', opts);
  return { ok: true, ledger: projectLedger(next, opts), device: saved, added: existing ? 0 : 1 };
}

export function removeDevice(ledger: DeviceLedger, id: string, opts?: LedgerOptions): DeviceWriteResult {
  const base = sanitizeLedger(ledger);
  const existing = base.devices.find((row) => row.id === id);
  if (!existing) return fail(base, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(base, 'hidden', opts);
  const next = sanitizeLedger({
    version: LEDGER_VERSION,
    devices: base.devices.filter((row) => row.id !== id),
  });
  return { ok: true, ledger: projectLedger(next, opts), device: null, added: 0 };
}

export function applyHouseStarter(ledger: DeviceLedger, house: string, opts?: LedgerOptions): DeviceWriteResult {
  const base = sanitizeLedger(ledger);
  if (!isHouse(house)) return fail(base, 'house', opts);
  if (opts?.hideLindon === true && house === 'lindon') return fail(base, 'hidden', opts);
  const gap = starterGap(base, house, opts);
  const next = sanitizeLedger({
    version: LEDGER_VERSION,
    devices: [...base.devices, ...gap.map(deviceFromTemplate)],
  });
  return { ok: true, ledger: projectLedger(next, opts), device: null, added: gap.length };
}

export function applyDeviceTemplate(ledger: DeviceLedger, templateId: string, opts?: LedgerOptions): DeviceWriteResult {
  const template = TEMPLATE_BY_ID.get(templateId);
  if (!template) return fail(sanitizeLedger(ledger), 'not_found', opts);
  if (opts?.hideLindon === true && template.house === 'lindon') return fail(sanitizeLedger(ledger), 'hidden', opts);
  const base = sanitizeLedger(ledger);
  if (base.devices.some((device) => device.templateId === template.id || device.id === template.id)) {
    return fail(base, 'duplicate', opts);
  }
  return upsertDevice(base, deviceFromTemplate(template), opts);
}

export function logServicedToday(ledger: DeviceLedger, id: string, opts?: LedgerOptions): DeviceWriteResult {
  const base = sanitizeLedger(ledger);
  const existing = base.devices.find((device) => device.id === id);
  if (!existing) return fail(base, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(base, 'hidden', opts);
  return upsertDevice(
    base,
    {
      ...existing,
      lastServicedIso: resolveToday(opts?.todayIso),
    },
    opts,
  );
}

function decorate(device: DeviceRecord, todayIso: string | undefined): WatchedDevice {
  const timing = serviceTiming(device.lastServicedIso, device.serviceCycleDays, todayIso);
  return {
    ...device,
    ...timing,
    houseLabel: HOUSE_LABEL[device.house],
    categoryLabel: CATEGORY_LABEL[device.category],
    statusLabel: STATUS_LABEL[timing.status],
  };
}

export function listDevices(ledger: DeviceLedger, query: DeviceQuery = {}): WatchedDevice[] {
  const hideLindon = query.hideLindon === true;
  if (query.house && query.house !== 'all' && !isHouse(query.house)) return [];
  if (query.category && query.category !== 'all' && !isCategory(query.category)) return [];
  if (query.status && query.status !== 'all' && !isStatus(query.status)) return [];
  if (hideLindon && query.house === 'lindon') return [];
  const house = query.house && query.house !== 'all' ? query.house : 'all';
  const category = query.category && query.category !== 'all' ? query.category : 'all';
  const status = query.status && query.status !== 'all' ? query.status : 'all';
  return projectLedger(ledger, { hideLindon }).devices
    .filter((device) => {
      if (hideLindon && device.house === 'lindon') return false;
      if (house !== 'all' && device.house !== house) return false;
      if (category !== 'all' && device.category !== category) return false;
      if (status !== 'all' && deviceStatus(device, query.todayIso) !== status) return false;
      return true;
    })
    .map((device) => decorate(device, query.todayIso));
}

export function deviceSummary(ledger: DeviceLedger, query: DeviceQuery = {}): DeviceSummary {
  const rows = listDevices(ledger, { ...query, status: 'all' });
  const summary: DeviceSummary = {
    asOf: resolveToday(query.todayIso),
    total: rows.length,
    unrecorded: 0,
    overdue: 0,
    due_soon: 0,
    healthy: 0,
    byHouse: {},
  };
  for (const row of rows) {
    summary[row.status] += 1;
    summary.byHouse[row.house] = (summary.byHouse[row.house] ?? 0) + 1;
  }
  return summary;
}

export function technicianChecklist(ledger: DeviceLedger, query: DeviceQuery = {}): string {
  const today = resolveToday(query.todayIso);
  const rows = listDevices(ledger, query);
  const houses = visibleHouses(query.hideLindon).filter((house) => !query.house || query.house === 'all' || query.house === house);
  const lines = ['Utah Mountain Luxury', 'Technician walk-through', 'Device health and battery watch', `As of ${today}`, ''];
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    const group = rows.filter((device) => device.house === house);
    if (group.length === 0) lines.push('  Nothing on this walk.');
    for (const device of group) {
      lines.push(`  ${device.label}`);
      lines.push(`    ${device.location} · ${device.categoryLabel}`);
      lines.push(`    ${device.statusLabel}`);
      if (device.lastServicedIso) lines.push(`    Last serviced ${device.lastServicedIso}`);
      lines.push(`    Every ${device.serviceCycleDays} days`);
      if (device.daysRemaining != null && device.daysRemaining < 0) {
        const late = Math.abs(device.daysRemaining);
        lines.push(`    Overdue by ${late} ${late === 1 ? 'day' : 'days'}`);
      } else if (device.nextDueIso) {
        lines.push(`    Next due ${device.nextDueIso}`);
      }
      if (device.notes) lines.push(`    Note ${device.notes}`);
    }
    lines.push('');
  }
  const counts: Record<DeviceStatus, number> = { unrecorded: 0, overdue: 0, due_soon: 0, healthy: 0 };
  for (const device of rows) counts[device.status] += 1;
  lines.push('Counts');
  lines.push(`Not recorded ${counts.unrecorded}`);
  lines.push(`Overdue ${counts.overdue}`);
  lines.push(`Due soon ${counts.due_soon}`);
  lines.push(`Healthy ${counts.healthy}`);
  lines.push('Charge levels stay off this list until a service date is recorded.');
  return lines.join('\n').trim();
}

export function escapeCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r\n]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function csvNumber(value: number | null): string {
  if (value == null) return '';
  return String(value);
}

export function exportDevicesCsv(ledger: DeviceLedger, query: DeviceQuery = {}): string {
  const lines = [CSV_HEADER.join(',')];
  for (const device of listDevices(ledger, query)) {
    const row = [
      device.id,
      device.house,
      device.houseLabel,
      device.category,
      device.categoryLabel,
      device.label,
      device.location,
      String(device.serviceCycleDays),
      device.lastServicedIso,
      device.status,
      csvNumber(device.daysSince),
      csvNumber(device.daysRemaining),
      device.nextDueIso,
      device.notes,
      device.templateId ?? '',
      groundsFor(device),
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportDevicesJson(ledger: DeviceLedger, query: DeviceQuery = {}): string {
  const scope: DeviceQuery = { ...query };
  const devices = listDevices(ledger, scope).map((device) => ({
    id: device.id,
    house: device.house,
    houseLabel: device.houseLabel,
    category: device.category,
    categoryLabel: device.categoryLabel,
    label: device.label,
    location: device.location,
    serviceCycleDays: device.serviceCycleDays,
    lastServicedIso: device.lastServicedIso,
    status: device.status,
    statusLabel: device.statusLabel,
    daysSince: device.daysSince,
    daysRemaining: device.daysRemaining,
    nextDueIso: device.nextDueIso,
    notes: device.notes,
    templateId: device.templateId,
    grounds: groundsFor(device),
  }));
  return `${JSON.stringify(
    {
      version: LEDGER_VERSION,
      asOf: resolveToday(query.todayIso),
      partnerView: query.hideLindon === true,
      summary: deviceSummary(ledger, scope),
      devices,
    },
    null,
    2,
  )}\n`;
}

function parseStored(raw: string | null): DeviceLedger | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== LEDGER_VERSION || !Array.isArray(parsed.devices)) return null;
    return sanitizeLedger({ version: LEDGER_VERSION, devices: parsed.devices as DeviceRecord[] });
  } catch {
    return null;
  }
}

export function loadLedger(store: DeviceStore, opts?: LedgerOptions): DeviceLedger {
  try {
    return projectLedger(parseStored(store.getItem(DEVICE_STORAGE_KEY)) ?? emptyLedger(), opts);
  } catch {
    return emptyLedger();
  }
}

function rawLindonRows(raw: string): Record<string, unknown>[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== LEDGER_VERSION || !Array.isArray(parsed.devices)) return null;
    const rows: Record<string, unknown>[] = [];
    for (const row of parsed.devices) {
      if (isRecord(row) && row.house === 'lindon') rows.push({ ...row });
    }
    return rows;
  } catch {
    return null;
  }
}

function separateIds(visible: readonly DeviceRecord[], hidden: readonly Record<string, unknown>[]): DeviceRecord[] {
  const taken = new Set<string>();
  for (const row of hidden) {
    if (typeof row.id === 'string' && row.id) taken.add(row.id);
  }
  return visible.map((device) => {
    if (!taken.has(device.id)) {
      taken.add(device.id);
      return device;
    }
    let n = 2;
    let next = `${device.id}-${n}`;
    while (taken.has(next) || !safeId(next)) {
      n += 1;
      next = `${device.id}-${n}`;
    }
    taken.add(next);
    return { ...device, id: next };
  });
}

/**
 * Partner saves write River and Ranch only, then put the previous Lindon rows
 * back unchanged. Unreadable storage is left alone so that session cannot wipe it.
 */
export function saveLedger(store: DeviceStore, ledger: DeviceLedger, opts?: LedgerOptions): void {
  try {
    const hideLindon = opts?.hideLindon === true;
    const clean = sanitizeLedger(ledger);
    const visible = clean.devices.filter((device) => !(hideLindon && device.house === 'lindon'));
    let devices: unknown[] = visible;
    if (hideLindon) {
      let raw: string | null = null;
      try {
        raw = store.getItem(DEVICE_STORAGE_KEY);
      } catch {
        return;
      }
      if (typeof raw === 'string' && raw.trim() !== '') {
        const kept = rawLindonRows(raw);
        if (!kept) return;
        devices = [...separateIds(visible, kept), ...kept];
      }
    }
    store.setItem(DEVICE_STORAGE_KEY, JSON.stringify({ version: LEDGER_VERSION, devices }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}
