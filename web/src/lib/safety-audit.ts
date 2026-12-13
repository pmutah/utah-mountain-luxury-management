/**
 * Owner life-safety inspection log for the River House, the Ranch, and the Lindon House.
 *
 * Starters name hardware the house actually has. Every checkpoint begins untested:
 * no test date, no expiration date, no note, no serial, no phone, and no price.
 *
 * River — Provo Canyon River House. Main Lodge sleeping wings and kitchen smoke/CO,
 * Main Lodge kitchen extinguisher, Recreation Wing kitchenette and heated game garage
 * smoke/CO and extinguisher, hot tub and barrel sauna deck GFCI, first-aid and canyon
 * flashlight kit. No fenced yard, no pool table, no arcade.
 * Ranch — Utah Mountain Ranch. Main house bedrooms and brick-fireplace hearth smoke/CO,
 * main kitchen extinguisher, detached casita smoke/CO and kitchenette extinguisher,
 * game room egress, pergola hot tub GFCI, first-aid kit. No barrel sauna, no septic,
 * no EV charger, no riverfront.
 * Lindon — Lindon House. Bedrooms and stone-fireplace hearth smoke/CO, kitchen and
 * barbecue grill patio extinguisher, bathroom and kitchen GFCI, first-aid kit.
 * No hot tub, no barrel sauna, no septic, no EV charger, no game room.
 *
 * `hideLindon` drops Lindon from the desk, the counts, and the exports. A partner
 * save leaves Lindon rows already in `uml-safety-audit-v1` untouched.
 * Notes drop phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities.
 */

export const SAFETY_STORAGE_KEY = 'uml-safety-audit-v1';
export const SAFETY_AUDIT_VERSION = 1;
export const DUE_SOON_DAYS = 14;
export const EXPIRY_SOON_DAYS = 60;
export const NOTE_LIMIT = 400;
export const ZONE_LIMIT = 140;
export const LABEL_LIMIT = 140;
export const CADENCE_MAX = 3650;
export const MAX_CHECKPOINTS = 160;

export const SAFETY_HONESTY_NOTICE =
  'Follow local Utah fire-marshal rules and manufacturer test/replacement schedules; this desk is an owner inspection log, not official fire-code certification.';

export const SAFETY_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type SafetyHouseId = (typeof SAFETY_HOUSES)[number];

export const SAFETY_KINDS = ['smoke_co', 'extinguisher', 'gfci', 'first_aid', 'egress'] as const;
export type SafetyKind = (typeof SAFETY_KINDS)[number];

export const SAFETY_STATUSES = ['expired_hardware', 'untested', 'overdue', 'due_soon', 'verified'] as const;
export type SafetyStatus = (typeof SAFETY_STATUSES)[number];

/** Smoke/CO, extinguisher gauge, GFCI, and first-aid inventory are 90 days. Egress latches are 180. */
export const SAFETY_CADENCE_DAYS: Record<SafetyKind, number> = {
  smoke_co: 90,
  extinguisher: 90,
  gfci: 90,
  first_aid: 90,
  egress: 180,
};

export const HOUSE_LABEL: Record<SafetyHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<SafetyHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const KIND_LABEL: Record<SafetyKind, string> = {
  smoke_co: 'Smoke and CO',
  extinguisher: 'Fire extinguisher',
  gfci: 'GFCI',
  first_aid: 'First aid',
  egress: 'Egress',
};

export const STATUS_LABEL: Record<SafetyStatus, string> = {
  expired_hardware: 'Expired hardware',
  untested: 'Untested',
  overdue: 'Overdue',
  due_soon: 'Due soon',
  verified: 'Verified',
};

export type SafetyDevice = {
  id: string;
  house: SafetyHouseId;
  kind: SafetyKind;
  zone: string;
  label: string;
  cadenceDays: number;
  lastTestedIso: string | null;
  unitExpiresIso: string | null;
  notes: string;
  starter: boolean;
};

export type SafetyOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type SafetyQuery = SafetyOptions & {
  house?: SafetyHouseId | 'all';
  kind?: SafetyKind | 'all';
  status?: SafetyStatus | 'all';
};

export type SafetyDraft = {
  house: string;
  kind: string;
  zone: string;
  label?: string;
  notes?: string;
  cadenceDays?: number | string | null;
};

export type SafetyRefusal =
  | 'hidden'
  | 'house'
  | 'kind'
  | 'zone'
  | 'label'
  | 'amenity'
  | 'secret'
  | 'date'
  | 'cadence'
  | 'not_found'
  | 'starter'
  | 'full';

export type SafetyWriteResult =
  | { ok: true; devices: SafetyDevice[]; id: string }
  | { ok: false; reason: SafetyRefusal; devices: SafetyDevice[] };

export type SafetyKpis = {
  total: number;
  verified: number;
  dueSoon: number;
  overdue: number;
  expired: number;
  overdueOrExpired: number;
  untested: number;
};

export type SafetyRow = SafetyDevice & {
  status: SafetyStatus;
  statusLabel: string;
  houseLabel: string;
  kindLabel: string;
  daysSinceTest: number | null;
  daysUntilExpiry: number | null;
};

/** Storage with getItem and setItem. Tests pass an in-memory store. */
export type SafetyStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<SafetyHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const KIND_ORDER: Record<SafetyKind, number> = {
  smoke_co: 0,
  extinguisher: 1,
  gfci: 2,
  first_aid: 3,
  egress: 4,
};
const DAY_MS = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

const SECRET_SOURCES: readonly string[] = [
  '\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b',
  '\\b(?:\\+?1[\\s.-]?)?\\(?\\d{3}\\)?[\\s.-]\\d{3}[\\s.-]\\d{4}\\b',
  '\\b\\d{10,11}\\b',
  '\\$\\s?\\d[\\d,]*(?:\\.\\d{1,2})?',
  '\\b\\d[\\d,]*(?:\\.\\d{1,2})?\\s*(?:usd|dollars)\\b',
  '\\b(?:usd|dollars)\\s*\\d[\\d,]*(?:\\.\\d{1,2})?\\b',
  '\\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\\s*(?:codes?|combinations?|combos?)\\s*(?:is|of|:|=|was)?\\s*[#*]?\\s*[A-Za-z0-9][A-Za-z0-9-]{2,32}',
  '\\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\\s*(?:codes?|combinations?|combos?)\\b',
  '\\bcode\\s*(?:is|:|=)\\s*[#*]?\\d{3,8}\\b',
  '\\b(?:pin|pincode)\\s*(?:is|:|#|=)?\\s*[#*]?\\d{3,10}\\b',
  '\\b(?:wi-?fi|wifi|wireless)(?:\\s+\\w+){0,4}\\s*(?:password|passcode|pass|pwd|key)\\s*(?:is|:|=)?\\s*\\S+',
  '\\b(?:password|passcode|pwd)\\s*(?:is|:|=)\\s*\\S+',
];

const AMENITY_SOURCES: Record<SafetyHouseId, readonly string[]> = {
  river: [
    '\\bfenced\\s+yards?\\b',
    '\\bpool\\s+tables?\\b',
    '\\barcades?\\b',
    '\\bdetached\\s+casitas?\\b',
    '\\bcasitas?\\b',
    '\\bpergolas?\\b',
    '\\bgame\\s+rooms?\\b',
    '\\bstone[-\\s]+fireplaces?\\b',
    '\\bbrick[-\\s]+fireplaces?\\b',
  ],
  ranch: [
    '\\bbarrel[-\\s]+saunas?\\b',
    '\\bsaunas?\\b',
    '\\bseptics?\\b',
    '\\belectric\\s+vehicle\\s+chargers?\\b',
    '\\bev\\s+chargers?\\b',
    '\\briverfronts?\\b',
    '\\briver\\s+frontage\\b',
    '\\bheated\\s+game\\s+garages?\\b',
    '\\brecreation\\s+wings?\\b',
    '\\bmain\\s+lodges?\\b',
    '\\bpool\\s+tables?\\b',
    '\\barcades?\\b',
  ],
  lindon: [
    '\\bhot[-\\s]+tubs?\\b',
    '\\bhottubs?\\b',
    '\\bbarrel[-\\s]+saunas?\\b',
    '\\bsaunas?\\b',
    '\\bseptics?\\b',
    '\\belectric\\s+vehicle\\s+chargers?\\b',
    '\\bev\\s+chargers?\\b',
    '\\bgame\\s+rooms?\\b',
    '\\bheated\\s+game\\s+garages?\\b',
    '\\brecreation\\s+wings?\\b',
    '\\bmain\\s+lodges?\\b',
    '\\bpergolas?\\b',
    '\\bdetached\\s+casitas?\\b',
    '\\bcasitas?\\b',
    '\\briverfronts?\\b',
    '\\briver\\s+frontage\\b',
    '\\bpool\\s+tables?\\b',
    '\\barcades?\\b',
    '\\bbrick[-\\s]+fireplaces?\\b',
  ],
};

const CSV_HEADER = [
  'row_type',
  'id',
  'house',
  'house_label',
  'kind',
  'kind_label',
  'zone',
  'label',
  'cadence_days',
  'last_tested',
  'unit_expires',
  'status',
  'notes',
] as const;

function starter(input: {
  id: string;
  house: SafetyHouseId;
  kind: SafetyKind;
  zone: string;
  label: string;
}): SafetyDevice {
  return Object.freeze({
    id: input.id,
    house: input.house,
    kind: input.kind,
    zone: input.zone,
    label: input.label,
    cadenceDays: SAFETY_CADENCE_DAYS[input.kind],
    lastTestedIso: null,
    unitExpiresIso: null,
    notes: '',
    starter: true,
  });
}

export const SAFETY_CHECKPOINTS: readonly SafetyDevice[] = [
  starter({
    id: 'river-lodge-smoke-co',
    house: 'river',
    kind: 'smoke_co',
    zone: 'Main Lodge sleeping wings and kitchen',
    label: 'Smoke and CO detector button test',
  }),
  starter({
    id: 'river-lodge-extinguisher',
    house: 'river',
    kind: 'extinguisher',
    zone: 'Main Lodge kitchen',
    label: 'ABC fire extinguisher pressure-gauge check',
  }),
  starter({
    id: 'river-wing-smoke-co',
    house: 'river',
    kind: 'smoke_co',
    zone: 'Recreation Wing kitchenette and heated game garage',
    label: 'Smoke and CO detector button test',
  }),
  starter({
    id: 'river-wing-extinguisher',
    house: 'river',
    kind: 'extinguisher',
    zone: 'Recreation Wing kitchenette and heated game garage',
    label: 'ABC fire extinguisher pressure-gauge check',
  }),
  starter({
    id: 'river-deck-gfci',
    house: 'river',
    kind: 'gfci',
    zone: 'Hot tub and barrel sauna deck',
    label: 'GFCI disconnect test button',
  }),
  starter({
    id: 'river-first-aid',
    house: 'river',
    kind: 'first_aid',
    zone: 'First-aid and canyon flashlight kit',
    label: 'First-aid kit restock audit',
  }),
  starter({
    id: 'ranch-hearth-smoke-co',
    house: 'ranch',
    kind: 'smoke_co',
    zone: 'Main house bedrooms and brick-fireplace hearth',
    label: 'Smoke and CO detector button test',
  }),
  starter({
    id: 'ranch-kitchen-extinguisher',
    house: 'ranch',
    kind: 'extinguisher',
    zone: 'Main kitchen',
    label: 'ABC fire extinguisher pressure-gauge check',
  }),
  starter({
    id: 'ranch-casita-smoke-co',
    house: 'ranch',
    kind: 'smoke_co',
    zone: 'Detached casita',
    label: 'Smoke and CO detector button test',
  }),
  starter({
    id: 'ranch-casita-extinguisher',
    house: 'ranch',
    kind: 'extinguisher',
    zone: 'Detached casita kitchenette',
    label: 'ABC fire extinguisher pressure-gauge check',
  }),
  starter({
    id: 'ranch-game-egress',
    house: 'ranch',
    kind: 'egress',
    zone: 'Game room',
    label: 'Egress window latch check',
  }),
  starter({
    id: 'ranch-tub-gfci',
    house: 'ranch',
    kind: 'gfci',
    zone: 'Pergola hot tub',
    label: 'GFCI test button',
  }),
  starter({
    id: 'ranch-first-aid',
    house: 'ranch',
    kind: 'first_aid',
    zone: 'First-aid kit',
    label: 'First-aid kit restock audit',
  }),
  starter({
    id: 'lindon-hearth-smoke-co',
    house: 'lindon',
    kind: 'smoke_co',
    zone: 'Bedrooms and stone-fireplace hearth',
    label: 'Smoke and CO detector button test',
  }),
  starter({
    id: 'lindon-patio-extinguisher',
    house: 'lindon',
    kind: 'extinguisher',
    zone: 'Kitchen and barbecue grill patio',
    label: 'ABC fire extinguisher pressure-gauge check',
  }),
  starter({
    id: 'lindon-wet-gfci',
    house: 'lindon',
    kind: 'gfci',
    zone: 'Bathroom and kitchen',
    label: 'GFCI outlet test button',
  }),
  starter({
    id: 'lindon-first-aid',
    house: 'lindon',
    kind: 'first_aid',
    zone: 'First-aid kit',
    label: 'First-aid kit restock audit',
  }),
];

const STARTER_BY_ID = new Map(SAFETY_CHECKPOINTS.map((device) => [device.id, device]));

export function isSafetyHouse(value: string): value is SafetyHouseId {
  return (SAFETY_HOUSES as readonly string[]).includes(value);
}

export function isSafetyKind(value: string): value is SafetyKind {
  return (SAFETY_KINDS as readonly string[]).includes(value);
}

export function isSafetyStatus(value: string): value is SafetyStatus {
  return (SAFETY_STATUSES as readonly string[]).includes(value);
}

export function isSafetyDay(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const stamp = new Date(Date.UTC(year, month - 1, day));
  return stamp.getUTCFullYear() === year && stamp.getUTCMonth() === month - 1 && stamp.getUTCDate() === day;
}

export function resolveSafetyToday(todayIso?: string): string {
  if (todayIso && isSafetyDay(todayIso)) return todayIso;
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function visibleSafetyHouses(hideLindon = false): SafetyHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function safetyDeskLead(hideLindon = false): string {
  const names = visibleSafetyHouses(hideLindon).map((house) => HOUSE_LABEL[house]);
  if (names.length === 2) return `Life-safety hardware for the ${names[0]} and ${names[1]}.`;
  return `Life-safety hardware for the ${names[0]}, ${names[1]}, and ${names[2]}.`;
}

export function starterSafetyDevices(opts?: { hideLindon?: boolean }): SafetyDevice[] {
  return SAFETY_CHECKPOINTS.filter((device) => !(opts?.hideLindon === true && device.house === 'lindon')).map(cloneDevice);
}

function cloneDevice(device: SafetyDevice): SafetyDevice {
  return {
    id: device.id,
    house: device.house,
    kind: device.kind,
    zone: device.zone,
    label: device.label,
    cadenceDays: device.cadenceDays,
    lastTestedIso: device.lastTestedIso,
    unitExpiresIso: device.unitExpiresIso,
    notes: device.notes,
    starter: device.starter,
  };
}

function isStarterId(id: string): boolean {
  return STARTER_BY_ID.has(id);
}

function utcDayNumber(iso: string): number | null {
  if (!isSafetyDay(iso)) return null;
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  return Math.floor(Date.UTC(year, month - 1, day) / DAY_MS);
}

function safetyDaysBetween(fromIso: string, toIso: string): number | null {
  const from = utcDayNumber(fromIso);
  const to = utcDayNumber(toIso);
  if (from == null || to == null) return null;
  return to - from;
}

function cadenceOf(device: Pick<SafetyDevice, 'cadenceDays' | 'kind'>): number {
  if (Number.isInteger(device.cadenceDays) && device.cadenceDays >= 1 && device.cadenceDays <= CADENCE_MAX) {
    return device.cadenceDays;
  }
  return SAFETY_CADENCE_DAYS[device.kind];
}

/**
 * UTC calendar status. Expired hardware wins, then a missing test, then a cadence
 * that has already passed, then a test or replacement date inside the warning window.
 */
export function evaluateSafetyDevice(device: SafetyDevice, todayIso: string): SafetyStatus {
  const today = isSafetyDay(todayIso) ? todayIso : resolveSafetyToday();
  const expires = device.unitExpiresIso;
  if (expires && isSafetyDay(expires) && expires < today) return 'expired_hardware';
  const tested = device.lastTestedIso;
  if (tested == null || !isSafetyDay(tested)) return 'untested';
  const since = safetyDaysBetween(tested, today);
  if (since == null) return 'untested';
  const cadence = cadenceOf(device);
  if (since > cadence) return 'overdue';
  const remaining = cadence - since;
  const untilExpiry = expires && isSafetyDay(expires) ? safetyDaysBetween(today, expires) : null;
  const expirySoon = untilExpiry != null && untilExpiry >= 0 && untilExpiry <= EXPIRY_SOON_DAYS;
  const cadenceSoon = since >= 0 && remaining <= DUE_SOON_DAYS;
  if (cadenceSoon || expirySoon) return 'due_soon';
  return 'verified';
}

function stripSources(text: string, sources: readonly string[]): string {
  let next = text;
  for (let pass = 0; pass < 4; pass += 1) {
    const before = next;
    for (const source of sources) next = next.replace(new RegExp(source, 'gi'), ' ');
    if (next === before) break;
  }
  return next;
}

function tidyText(text: string, limit: number): string {
  const flat = text
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/^[\s,.;:]+/, '')
    .replace(/[\s,.;:]+$/, '')
    .trim();
  if (!/[A-Za-z0-9]/.test(flat)) return '';
  return flat.slice(0, limit).trim();
}

function patternHits(text: string, sources: readonly string[]): boolean {
  return sources.some((source) => new RegExp(source, 'i').test(text));
}

export function safetyAmenityForbidden(house: SafetyHouseId, text: string): boolean {
  if (!isSafetyHouse(house)) return true;
  return patternHits(text, AMENITY_SOURCES[house]);
}

export function safetyTextHasSecret(text: string): boolean {
  return patternHits(text, SECRET_SOURCES);
}

/** Strip phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities. */
export function scrubSafetyNote(raw: string, house?: SafetyHouseId): string {
  if (typeof raw !== 'string') return '';
  let next = raw.replace(/[\u200B-\u200D\uFEFF]/g, ' ');
  next = stripSources(next, SECRET_SOURCES);
  if (house && isSafetyHouse(house)) next = stripSources(next, AMENITY_SOURCES[house]);
  next = stripSources(next, SECRET_SOURCES);
  const tidy = tidyText(next, NOTE_LIMIT);
  if (safetyTextHasSecret(tidy)) return '';
  if (house && isSafetyHouse(house) && safetyAmenityForbidden(house, tidy)) return '';
  return tidy;
}

function compareDevices(a: SafetyDevice, b: SafetyDevice): number {
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  const kindDelta = KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
  if (kindDelta !== 0) return kindDelta;
  const zoneDelta = a.zone.localeCompare(b.zone);
  if (zoneDelta !== 0) return zoneDelta;
  return a.id.localeCompare(b.id);
}

function toRow(device: SafetyDevice, today: string): SafetyRow {
  const status = evaluateSafetyDevice(device, today);
  const tested = device.lastTestedIso;
  const expires = device.unitExpiresIso;
  return {
    ...device,
    status,
    statusLabel: STATUS_LABEL[status],
    houseLabel: HOUSE_LABEL[device.house],
    kindLabel: KIND_LABEL[device.kind],
    daysSinceTest: tested && isSafetyDay(tested) ? safetyDaysBetween(tested, today) : null,
    daysUntilExpiry: expires && isSafetyDay(expires) ? safetyDaysBetween(today, expires) : null,
  };
}

export function listSafetyDevices(devices: readonly SafetyDevice[] | null | undefined, query: SafetyQuery = {}): SafetyRow[] {
  const today = resolveSafetyToday(query.todayIso);
  const hide = query.hideLindon === true;
  const house = query.house && query.house !== 'all' ? query.house : 'all';
  const kind = query.kind && query.kind !== 'all' ? query.kind : 'all';
  const status = query.status && query.status !== 'all' ? query.status : 'all';
  if (hide && house === 'lindon') return [];
  const source = Array.isArray(devices) ? devices : [];
  return source
    .filter((device) => isSafetyDevice(device))
    .filter((device) => !(hide && device.house === 'lindon'))
    .filter((device) => house === 'all' || device.house === house)
    .filter((device) => kind === 'all' || device.kind === kind)
    .map((device) => toRow(device, today))
    .filter((device) => status === 'all' || device.status === status)
    .sort(compareDevices);
}

export function safetyKpis(devices: readonly SafetyDevice[] | null | undefined, opts?: SafetyOptions): SafetyKpis {
  const rows = listSafetyDevices(devices, { hideLindon: opts?.hideLindon, todayIso: opts?.todayIso });
  const kpis: SafetyKpis = {
    total: rows.length,
    verified: 0,
    dueSoon: 0,
    overdue: 0,
    expired: 0,
    overdueOrExpired: 0,
    untested: 0,
  };
  for (const row of rows) {
    if (row.status === 'verified') kpis.verified += 1;
    else if (row.status === 'due_soon') kpis.dueSoon += 1;
    else if (row.status === 'overdue') kpis.overdue += 1;
    else if (row.status === 'expired_hardware') kpis.expired += 1;
    else kpis.untested += 1;
  }
  kpis.overdueOrExpired = kpis.overdue + kpis.expired;
  return kpis;
}

function blankDate(value: string | null): string {
  return value && isSafetyDay(value) ? value : 'not recorded';
}

export function formatSafetyAuditText(devices: readonly SafetyDevice[] | null | undefined, opts?: SafetyOptions): string {
  const today = resolveSafetyToday(opts?.todayIso);
  const hide = opts?.hideLindon === true;
  const rows = listSafetyDevices(devices, { hideLindon: hide, todayIso: today });
  const kpis = safetyKpis(rows, { hideLindon: hide, todayIso: today });
  const lines = [
    'Life-Safety Audit Sheet',
    `As of ${today}`,
    safetyDeskLead(hide),
    '',
    SAFETY_HONESTY_NOTICE,
    '',
    `Total checkpoints: ${kpis.total}`,
    `Verified: ${kpis.verified}`,
    `Due soon: ${kpis.dueSoon}`,
    `Overdue/Expired: ${kpis.overdueOrExpired}`,
    `Untested: ${kpis.untested}`,
    '',
  ];
  for (const house of visibleSafetyHouses(hide)) {
    const group = rows.filter((row) => row.house === house);
    lines.push(HOUSE_LABEL[house]);
    if (group.length === 0) lines.push('  No checkpoints on this view.');
    for (const row of group) {
      lines.push(`  ${row.zone} — ${row.label}`);
      lines.push(`    ${row.kindLabel} · ${row.statusLabel} · ${row.cadenceDays}-day cadence`);
      lines.push(`    Last tested: ${blankDate(row.lastTestedIso)}`);
      lines.push(`    Unit expiration: ${blankDate(row.unitExpiresIso)}`);
      if (row.notes) lines.push(`    Note: ${row.notes}`);
    }
    lines.push('');
  }
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Quote commas, quotes, and line breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeSafetyCsvCell(value: string): string {
  let cell = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (/^[=+\-@\t]/.test(cell)) cell = `'${cell}`;
  if (/[",\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function csvLine(cells: readonly string[]): string {
  return cells.map((cell) => escapeSafetyCsvCell(cell)).join(',');
}

export function exportSafetyAuditCsv(devices: readonly SafetyDevice[] | null | undefined, opts?: SafetyOptions): string {
  const today = resolveSafetyToday(opts?.todayIso);
  const hide = opts?.hideLindon === true;
  const rows = listSafetyDevices(devices, { hideLindon: hide, todayIso: today });
  const lines = [
    CSV_HEADER.join(','),
    csvLine(['honesty', '', '', '', '', '', '', '', '', '', '', '', SAFETY_HONESTY_NOTICE]),
  ];
  for (const row of rows) {
    lines.push(
      csvLine([
        'checkpoint',
        row.id,
        row.house,
        row.houseLabel,
        row.kind,
        row.kindLabel,
        row.zone,
        row.label,
        String(row.cadenceDays),
        row.lastTestedIso ?? '',
        row.unitExpiresIso ?? '',
        row.status,
        row.notes,
      ]),
    );
  }
  return `${lines.join('\r\n')}\r\n`;
}

export function exportSafetyAuditJson(devices: readonly SafetyDevice[] | null | undefined, opts?: SafetyOptions): string {
  const today = resolveSafetyToday(opts?.todayIso);
  const hide = opts?.hideLindon === true;
  const rows = listSafetyDevices(devices, { hideLindon: hide, todayIso: today });
  const body = {
    version: SAFETY_AUDIT_VERSION,
    asOf: today,
    partnerView: hide,
    honesty: SAFETY_HONESTY_NOTICE,
    kpis: safetyKpis(rows, { hideLindon: hide, todayIso: today }),
    devices: rows.map((row) => ({
      id: row.id,
      house: row.house,
      houseLabel: row.houseLabel,
      kind: row.kind,
      kindLabel: row.kindLabel,
      zone: row.zone,
      label: row.label,
      cadenceDays: row.cadenceDays,
      lastTestedIso: row.lastTestedIso,
      unitExpiresIso: row.unitExpiresIso,
      notes: row.notes,
      starter: row.starter,
      status: row.status,
      statusLabel: row.statusLabel,
    })),
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

export function safetyRefusalMessage(reason: SafetyRefusal): string {
  if (reason === 'hidden') return 'That house is off this desk.';
  if (reason === 'starter') return 'Starter checkpoints stay on the desk.';
  if (reason === 'not_found') return 'That checkpoint is no longer on this desk.';
  if (reason === 'amenity') return 'That name includes a feature this house does not have.';
  if (reason === 'secret') return 'Remove phone numbers, prices, codes, and passwords.';
  if (reason === 'date') return 'Use a real calendar date, or leave the date blank.';
  if (reason === 'full') return 'The inspection log is full.';
  if (reason === 'cadence') return 'Use a cadence between 1 and 3650 days.';
  return 'Check the house, kind, and checkpoint name.';
}

function fail(reason: SafetyRefusal, devices: readonly SafetyDevice[]): SafetyWriteResult {
  return { ok: false, reason, devices: devices.map(cloneDevice) };
}

function ok(devices: SafetyDevice[], id: string): SafetyWriteResult {
  return { ok: true, devices: devices.map(cloneDevice).sort(compareDevices), id };
}

function hiddenTarget(id: string, devices: readonly SafetyDevice[], opts?: SafetyOptions): boolean {
  if (opts?.hideLindon !== true) return false;
  if (id.startsWith('lindon-')) return true;
  const current = devices.find((device) => device.id === id);
  if (current?.house === 'lindon') return true;
  const starterRow = STARTER_BY_ID.get(id);
  return starterRow?.house === 'lindon';
}

function readCadence(value: number | string | null | undefined, kind: SafetyKind): number | null {
  if (value == null || value === '') return SAFETY_CADENCE_DAYS[kind];
  const number = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isInteger(number) || number < 1 || number > CADENCE_MAX) return null;
  return number;
}

function nextCustomId(devices: readonly SafetyDevice[], house: SafetyHouseId, kind: SafetyKind): string {
  const slug = kind.replace(/_/g, '-');
  const taken = new Set(devices.map((device) => device.id));
  let n = 1;
  let id = `${house}-${slug}-custom-${n}`;
  while (taken.has(id) || isStarterId(id)) {
    n += 1;
    id = `${house}-${slug}-custom-${n}`;
  }
  return id;
}

export function recordSafetyTest(
  devices: readonly SafetyDevice[],
  id: string,
  todayIso: string,
  opts?: SafetyOptions,
): SafetyWriteResult {
  if (hiddenTarget(id, devices, opts)) return fail('hidden', devices);
  if (!isSafetyDay(todayIso)) return fail('date', devices);
  const current = devices.find((device) => device.id === id);
  if (!current || (opts?.hideLindon === true && current.house === 'lindon')) return fail(current ? 'hidden' : 'not_found', devices);
  const next = devices.map((device) => (device.id === id ? { ...device, lastTestedIso: todayIso } : device));
  return ok(next, id);
}

export function setSafetyExpiration(
  devices: readonly SafetyDevice[],
  id: string,
  value: string | null,
  opts?: SafetyOptions,
): SafetyWriteResult {
  if (hiddenTarget(id, devices, opts)) return fail('hidden', devices);
  const current = devices.find((device) => device.id === id);
  if (!current || (opts?.hideLindon === true && current.house === 'lindon')) return fail(current ? 'hidden' : 'not_found', devices);
  let unitExpiresIso: string | null;
  if (value == null || value.trim() === '') unitExpiresIso = null;
  else if (!isSafetyDay(value.trim())) return fail('date', devices);
  else unitExpiresIso = value.trim();
  const next = devices.map((device) => (device.id === id ? { ...device, unitExpiresIso } : device));
  return ok(next, id);
}

export function setSafetyNote(
  devices: readonly SafetyDevice[],
  id: string,
  notes: string,
  opts?: SafetyOptions,
): SafetyWriteResult {
  if (hiddenTarget(id, devices, opts)) return fail('hidden', devices);
  const current = devices.find((device) => device.id === id);
  if (!current || (opts?.hideLindon === true && current.house === 'lindon')) return fail(current ? 'hidden' : 'not_found', devices);
  const clean = scrubSafetyNote(notes, current.house);
  const next = devices.map((device) => (device.id === id ? { ...device, notes: clean } : device));
  return ok(next, id);
}

export function addSafetyCheckpoint(
  devices: readonly SafetyDevice[],
  draft: SafetyDraft,
  opts?: SafetyOptions,
): SafetyWriteResult {
  const house = draft.house.trim();
  if (opts?.hideLindon === true && house === 'lindon') return fail('hidden', devices);
  if (!isSafetyHouse(house)) return fail('house', devices);
  if (!isSafetyKind(draft.kind)) return fail('kind', devices);
  if (devices.length >= MAX_CHECKPOINTS) return fail('full', devices);
  const cadenceDays = readCadence(draft.cadenceDays, draft.kind);
  if (cadenceDays == null) return fail('cadence', devices);
  const zone = scrubSafetyNote(draft.zone, house).slice(0, ZONE_LIMIT).trim();
  const labelSource = draft.label && draft.label.trim() ? draft.label : KIND_LABEL[draft.kind];
  const label = scrubSafetyNote(labelSource, house).slice(0, LABEL_LIMIT).trim();
  const notes = scrubSafetyNote(draft.notes ?? '', house);
  if (!/[A-Za-z]/.test(zone)) return fail('zone', devices);
  if (!/[A-Za-z]/.test(label)) return fail('label', devices);
  const blob = `${zone}\n${label}\n${notes}`;
  if (safetyAmenityForbidden(house, blob)) return fail('amenity', devices);
  if (safetyTextHasSecret(blob)) return fail('secret', devices);
  const id = nextCustomId(devices, house, draft.kind);
  const device: SafetyDevice = {
    id,
    house,
    kind: draft.kind,
    zone,
    label,
    cadenceDays,
    lastTestedIso: null,
    unitExpiresIso: null,
    notes,
    starter: false,
  };
  return ok([...devices, device], id);
}

export function removeSafetyCheckpoint(
  devices: readonly SafetyDevice[],
  id: string,
  opts?: SafetyOptions,
): SafetyWriteResult {
  if (hiddenTarget(id, devices, opts)) return fail('hidden', devices);
  if (isStarterId(id)) return fail('starter', devices);
  const current = devices.find((device) => device.id === id);
  if (!current || (opts?.hideLindon === true && current.house === 'lindon')) return fail(current ? 'hidden' : 'not_found', devices);
  if (current.starter) return fail('starter', devices);
  return ok(
    devices.filter((device) => device.id !== id),
    id,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSafetyDevice(value: unknown): value is SafetyDevice {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.house === 'string' &&
    isSafetyHouse(value.house) &&
    typeof value.kind === 'string' &&
    isSafetyKind(value.kind) &&
    typeof value.zone === 'string' &&
    typeof value.label === 'string' &&
    typeof value.cadenceDays === 'number' &&
    typeof value.notes === 'string' &&
    typeof value.starter === 'boolean' &&
    (value.lastTestedIso === null || typeof value.lastTestedIso === 'string') &&
    (value.unitExpiresIso === null || typeof value.unitExpiresIso === 'string')
  );
}

function readDay(value: unknown): string | null | undefined {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return isSafetyDay(trimmed) ? trimmed : undefined;
}

function parseStoredDevice(value: unknown): SafetyDevice | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null;
  const id = value.id.trim();
  const known = STARTER_BY_ID.get(id);
  if (known) {
    const lastTestedIso = readDay(value.lastTestedIso);
    const unitExpiresIso = readDay(value.unitExpiresIso);
    if (lastTestedIso === undefined || unitExpiresIso === undefined) return cloneDevice(known);
    const notes = scrubSafetyNote(typeof value.notes === 'string' ? value.notes : '', known.house);
    return {
      ...cloneDevice(known),
      lastTestedIso,
      unitExpiresIso,
      notes,
    };
  }
  if (typeof value.house !== 'string' || !isSafetyHouse(value.house)) return null;
  if (!id.startsWith(`${value.house}-`)) return null;
  if (typeof value.kind !== 'string' || !isSafetyKind(value.kind)) return null;
  const cadenceDays = readCadence(
    typeof value.cadenceDays === 'number' || typeof value.cadenceDays === 'string' ? value.cadenceDays : null,
    value.kind,
  );
  if (cadenceDays == null) return null;
  const zone = scrubSafetyNote(typeof value.zone === 'string' ? value.zone : '', value.house);
  const label = scrubSafetyNote(typeof value.label === 'string' ? value.label : '', value.house);
  const notes = scrubSafetyNote(typeof value.notes === 'string' ? value.notes : '', value.house);
  if (!/[A-Za-z]/.test(zone) || !/[A-Za-z]/.test(label)) return null;
  const blob = `${zone}\n${label}\n${notes}`;
  if (safetyAmenityForbidden(value.house, blob) || safetyTextHasSecret(blob)) return null;
  const lastTestedIso = readDay(value.lastTestedIso);
  const unitExpiresIso = readDay(value.unitExpiresIso);
  if (lastTestedIso === undefined || unitExpiresIso === undefined) return null;
  return {
    id,
    house: value.house,
    kind: value.kind,
    zone: zone.slice(0, ZONE_LIMIT),
    label: label.slice(0, LABEL_LIMIT),
    cadenceDays,
    lastTestedIso,
    unitExpiresIso,
    notes,
    starter: false,
  };
}

function mergeWithStarters(stored: readonly unknown[]): SafetyDevice[] {
  const overlays = new Map<string, SafetyDevice>();
  const custom: SafetyDevice[] = [];
  for (const row of stored) {
    const parsed = parseStoredDevice(row);
    if (!parsed) continue;
    if (isStarterId(parsed.id)) {
      if (!overlays.has(parsed.id)) overlays.set(parsed.id, parsed);
      continue;
    }
    if (custom.some((device) => device.id === parsed.id)) continue;
    custom.push(parsed);
  }
  const starters = SAFETY_CHECKPOINTS.map((device) => overlays.get(device.id) ?? cloneDevice(device));
  return [...starters, ...custom].sort(compareDevices);
}

function readDeviceList(parsed: unknown): unknown[] | null {
  if (!isRecord(parsed) || !Array.isArray(parsed.devices)) return null;
  return parsed.devices;
}

function parseStoredFile(raw: string): SafetyDevice[] | null {
  try {
    const parsed: unknown = JSON.parse(raw.trim());
    const list = readDeviceList(parsed);
    if (!list) return null;
    return mergeWithStarters(list);
  } catch {
    return null;
  }
}

export function loadSafetyAudit(store: SafetyStore, opts?: SafetyOptions): SafetyDevice[] {
  let raw: string | null;
  try {
    raw = store.getItem(SAFETY_STORAGE_KEY);
  } catch {
    return starterSafetyDevices(opts);
  }
  if (raw == null || raw.trim() === '') return starterSafetyDevices(opts);
  const parsed = parseStoredFile(raw);
  if (!parsed) return starterSafetyDevices(opts);
  return listSafetyDevices(parsed, { hideLindon: opts?.hideLindon, todayIso: opts?.todayIso }).map(cloneDevice);
}

function rawLindonDevices(raw: string): Record<string, unknown>[] | null {
  try {
    const parsed: unknown = JSON.parse(raw.trim());
    const list = readDeviceList(parsed);
    if (!list) return null;
    const kept: Record<string, unknown>[] = [];
    for (const row of list) {
      if (isRecord(row) && row.house === 'lindon') kept.push({ ...row });
    }
    return kept;
  } catch {
    return null;
  }
}

function separateIds(visible: readonly SafetyDevice[], hidden: readonly Record<string, unknown>[]): SafetyDevice[] {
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
    while (taken.has(next)) {
      n += 1;
      next = `${device.id}-${n}`;
    }
    taken.add(next);
    return { ...device, id: next, starter: isStarterId(next) };
  });
}

function fileBody(devices: readonly unknown[]): string {
  return JSON.stringify({ version: SAFETY_AUDIT_VERSION, devices });
}

function visibleForSave(devices: readonly SafetyDevice[], hide: boolean): SafetyDevice[] {
  const source = devices.filter((device) => isSafetyDevice(device) && !(hide && device.house === 'lindon'));
  const byId = new Map<string, SafetyDevice>();
  for (const device of source) {
    const parsed = parseStoredDevice(device);
    if (!parsed || (hide && parsed.house === 'lindon')) continue;
    if (!byId.has(parsed.id)) byId.set(parsed.id, parsed);
  }
  const starters = starterSafetyDevices({ hideLindon: hide }).map((device) => {
    const existing = byId.get(device.id);
    if (!existing || existing.house !== device.house) return device;
    return {
      ...device,
      lastTestedIso: existing.lastTestedIso,
      unitExpiresIso: existing.unitExpiresIso,
      notes: existing.notes,
    };
  });
  const customs = [...byId.values()].filter((device) => !isStarterId(device.id));
  return [...starters, ...customs].sort(compareDevices);
}

/**
 * A hidden-house save writes the visible rows, then puts stored Lindon rows back
 * unchanged. Unreadable storage is left alone so that session cannot wipe it.
 */
export function saveSafetyAudit(
  store: SafetyStore,
  devices: readonly SafetyDevice[] | null | undefined,
  opts?: SafetyOptions,
): void {
  let existing: string | null;
  try {
    existing = store.getItem(SAFETY_STORAGE_KEY);
  } catch {
    return;
  }
  const hide = opts?.hideLindon === true;
  const visible = visibleForSave(devices ?? [], hide);
  let payload: unknown[] = visible;
  if (hide && typeof existing === 'string' && existing.trim() !== '') {
    const kept = rawLindonDevices(existing);
    if (kept == null) return;
    payload = [...separateIds(visible, kept), ...kept];
  }
  try {
    store.setItem(SAFETY_STORAGE_KEY, fileBody(payload));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

export function resetVisibleSafety(store: SafetyStore, opts?: SafetyOptions): SafetyDevice[] {
  const fresh = starterSafetyDevices({ hideLindon: opts?.hideLindon === true });
  saveSafetyAudit(store, fresh, opts);
  return fresh.map(cloneDevice);
}

function assertStarterBook(): void {
  const seen = new Set<string>();
  if (SAFETY_CHECKPOINTS.length < 12) throw new Error('safety book is short');
  for (const device of SAFETY_CHECKPOINTS) {
    if (seen.has(device.id)) throw new Error(`duplicate safety id ${device.id}`);
    seen.add(device.id);
    if (!device.id.startsWith(`${device.house}-`)) throw new Error(`safety id house ${device.id}`);
    if (!device.starter) throw new Error(`safety starter flag ${device.id}`);
    if (device.lastTestedIso !== null || device.unitExpiresIso !== null || device.notes !== '') {
      throw new Error(`safety blanks ${device.id}`);
    }
    if (device.cadenceDays !== SAFETY_CADENCE_DAYS[device.kind]) throw new Error(`safety cadence ${device.id}`);
    const blob = `${device.zone} ${device.label}`;
    if (scrubSafetyNote(blob, device.house) !== blob) throw new Error(`safety scrub ${device.id}`);
    if (safetyAmenityForbidden(device.house, blob) || safetyTextHasSecret(blob)) throw new Error(`safety copy ${device.id}`);
    if (/[$]|@|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob)) throw new Error(`safety secret ${device.id}`);
  }
  const text = (house: SafetyHouseId) =>
    SAFETY_CHECKPOINTS.filter((device) => device.house === house)
      .map((device) => `${device.zone} ${device.label}`)
      .join('\n');
  const river = text('river');
  if (!river.includes('Main Lodge sleeping wings and kitchen')) throw new Error('river lodge detectors');
  if (!river.includes('Main Lodge kitchen')) throw new Error('river lodge extinguisher');
  if (!river.includes('Recreation Wing kitchenette and heated game garage')) throw new Error('river wing');
  if (!river.includes('Hot tub and barrel sauna deck')) throw new Error('river deck');
  if (!river.includes('First-aid and canyon flashlight kit')) throw new Error('river kit');
  if (/fenced yard|pool table|arcade/i.test(river)) throw new Error('river extra');
  const ranch = text('ranch');
  if (!ranch.includes('brick-fireplace')) throw new Error('ranch hearth');
  if (!ranch.includes('Detached casita')) throw new Error('ranch casita');
  if (!ranch.includes('Game room')) throw new Error('ranch egress');
  if (!ranch.includes('Pergola hot tub')) throw new Error('ranch tub');
  if (/barrel sauna|septic|ev charger|riverfront/i.test(ranch)) throw new Error('ranch extra');
  const lindon = text('lindon');
  if (!lindon.includes('stone-fireplace')) throw new Error('lindon hearth');
  if (!lindon.includes('barbecue grill patio')) throw new Error('lindon extinguisher');
  if (!lindon.includes('Bathroom and kitchen')) throw new Error('lindon gfci');
  if (/hot tub|sauna|septic|ev charger|game room/i.test(lindon)) throw new Error('lindon extra');
  if (!SAFETY_HONESTY_NOTICE.includes('not official fire-code certification')) throw new Error('honesty notice');
}

assertStarterBook();
