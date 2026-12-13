/**
 * Owner map of physical utility shutoffs for the River House, the Ranch, and the Lindon House.
 *
 * Starters name systems the house actually has. The physical spot stays blank until the owner
 * records it. Nothing here is a basement guess, a breaker slot, a door code, or a phone number.
 *
 * River — Provo Canyon River House. Main water, frost-free hose bibs, propane, the main breaker
 * panel, a dedicated barrel-sauna breaker, three EV charger subpanel breakers, the hot tub GFCI,
 * the septic tank lid and cleanout, canyon snow-melt heat tape, and the heated game garage.
 * No fenced yard.
 * Ranch — Utah Mountain Ranch. Main water, the irrigation manifold, gas, the main panel, the
 * detached casita subpanel, the pergola hot tub GFCI, and the game room HVAC disconnect.
 * No sauna, no septic, no EV chargers, no riverfront.
 * Lindon — Lindon House. Municipal water and the meter curb key, the natural gas meter, the main
 * panel, the furnace disconnect, the stone fireplace gas and damper, the outdoor grill valve,
 * and the yard irrigation shutoff. No hot tub, no sauna, no septic, no EV chargers.
 *
 * `hideLindon` drops Lindon from pills, counts, the emergency card, and exports. A partner save
 * leaves Lindon rows already in `uml-shutoff-vault-v1` untouched.
 *
 * Locations, tools, and labels drop door codes, PINs, network passwords, lock combinations,
 * phone numbers, emails, prices, and booking lines before they are stored, shown, or copied.
 */

export const SHUTOFF_STORAGE_KEY = 'uml-shutoff-vault-v1';
export const SHUTOFF_VERSION = 1;

/** A mapped point last checked on this day, back through this many days, still counts as verified. */
export const VERIFY_WINDOW_DAYS = 180;

export const LABEL_LIMIT = 96;
export const LOCATION_LIMIT = 360;
export const TOOL_LIMIT = 80;
export const MAX_POINTS = 80;

export const SHUTOFF_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type ShutoffHouseId = (typeof SHUTOFF_HOUSES)[number];

export const SHUTOFF_CATEGORIES = ['water', 'gas', 'electrical', 'spa_sauna', 'septic_drain', 'hvac_winter'] as const;
export type ShutoffCategory = (typeof SHUTOFF_CATEGORIES)[number];

export const SHUTOFF_STATUSES = ['unmapped', 'needs_verification', 'verified'] as const;
export type ShutoffStatus = (typeof SHUTOFF_STATUSES)[number];

export const HOUSE_LABEL: Record<ShutoffHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_SHORT: Record<ShutoffHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const CATEGORY_LABEL: Record<ShutoffCategory, string> = {
  water: 'Water',
  gas: 'Gas',
  electrical: 'Electrical',
  spa_sauna: 'Spa and sauna',
  septic_drain: 'Septic and drain',
  hvac_winter: 'HVAC and winter',
};

export const STATUS_LABEL: Record<ShutoffStatus, string> = {
  unmapped: 'Unmapped',
  needs_verification: 'Needs re-check',
  verified: 'Verified',
};

const HOUSE_BOUNDARY: Record<ShutoffHouseId, string> = {
  river:
    'Provo Canyon River House. Main water, frost-free hose bibs, propane, the main breaker panel, the barrel sauna dedicated breaker, three EV charger subpanel breakers, the hot tub GFCI, the septic tank lid and cleanout, canyon snow-melt heat tape, and the heated game garage heater.',
  ranch:
    'Utah Mountain Ranch. Main water, the irrigation manifold, gas, the main breaker panel, the detached casita subpanel, the pergola hot tub GFCI, and the game room HVAC disconnect.',
  lindon:
    'Lindon House. Municipal water and the meter curb key, the natural gas meter, the main breaker panel, the furnace disconnect, the stone fireplace gas and damper, the outdoor grill valve, and the yard irrigation shutoff.',
};

const HOUSE_RANK: Record<ShutoffHouseId, number> = { river: 0, ranch: 1, lindon: 2 };

const CATEGORY_RANK: Record<ShutoffCategory, number> = {
  water: 0,
  gas: 1,
  electrical: 2,
  spa_sauna: 3,
  septic_drain: 4,
  hvac_winter: 5,
};

const AMENITY_BAN: Record<ShutoffHouseId, readonly RegExp[]> = {
  river: [/\bfenced\s+yards?\b/i],
  ranch: [
    /\bsaunas?\b/i,
    /\bseptics?\b/i,
    /\bev\s+chargers?\b/i,
    /\belectric\s+vehicle\s+chargers?\b/i,
    /\briverfront\b/i,
    /\briver\s+frontage\b/i,
  ],
  lindon: [
    /\bhot\s+tubs?\b/i,
    /\bsaunas?\b/i,
    /\bseptics?\b/i,
    /\bev\s+chargers?\b/i,
    /\belectric\s+vehicle\s+chargers?\b/i,
  ],
};

export type ShutoffStarter = {
  id: string;
  house: ShutoffHouseId;
  category: ShutoffCategory;
  label: string;
};

export type ShutoffPoint = {
  id: string;
  house: ShutoffHouseId;
  category: ShutoffCategory;
  label: string;
  /** Blank until the owner records the exact spot. */
  locationNote: string;
  toolNeeded: string;
  labelTagInstalled: boolean;
  photoLogged: boolean;
  lastVerifiedIso: string | null;
  starterId: string | null;
};

export type ShutoffVault = {
  version: typeof SHUTOFF_VERSION;
  points: ShutoffPoint[];
};

export type ShutoffOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type ShutoffQuery = ShutoffOptions & {
  house?: ShutoffHouseId | 'all';
  category?: ShutoffCategory | 'all';
  status?: ShutoffStatus | 'all';
};

export type ShutoffRefusal =
  | 'hidden'
  | 'house'
  | 'category'
  | 'label'
  | 'amenity'
  | 'secret'
  | 'not_found'
  | 'starter'
  | 'unmapped'
  | 'date'
  | 'full';

export type ShutoffWriteResult =
  | { ok: true; vault: ShutoffVault; point: ShutoffPoint | null; added: number }
  | { ok: false; reason: ShutoffRefusal; vault: ShutoffVault };

export type CustomShutoffInput = {
  house: string;
  category: string;
  label: string;
  locationNote?: string;
  toolNeeded?: string;
  labelTagInstalled?: boolean;
  photoLogged?: boolean;
};

export type ShutoffPatch = {
  locationNote?: string;
  toolNeeded?: string;
  labelTagInstalled?: boolean;
  photoLogged?: boolean;
  label?: string;
};

export type ListedShutoff = ShutoffPoint & {
  status: ShutoffStatus;
  houseLabel: string;
  categoryLabel: string;
  statusLabel: string;
};

export type HouseReadiness = {
  house: ShutoffHouseId;
  houseLabel: string;
  total: number;
  mapped: number;
  verified: number;
  unmapped: number;
  needsVerification: number;
  /** Null when the house has no points. Otherwise the verified share, rounded. */
  readinessPct: number | null;
};

export type ShutoffSummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  mapped: number;
  verified: number;
  unmapped: number;
  needsVerification: number;
  alerts: number;
  byHouse: HouseReadiness[];
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type ShutoffStore = Pick<Storage, 'getItem' | 'setItem'>;

const STARTERS: readonly ShutoffStarter[] = [
  { id: 'river-water-main', house: 'river', category: 'water', label: 'Main water shutoff' },
  { id: 'river-hose-bibs', house: 'river', category: 'water', label: 'Exterior frost-free hose bibs' },
  { id: 'river-gas', house: 'river', category: 'gas', label: 'Propane and gas shutoff' },
  { id: 'river-panel', house: 'river', category: 'electrical', label: 'Main electrical breaker panel' },
  { id: 'river-ev-1', house: 'river', category: 'electrical', label: 'Subpanel breaker for EV charger 1' },
  { id: 'river-ev-2', house: 'river', category: 'electrical', label: 'Subpanel breaker for EV charger 2' },
  { id: 'river-ev-3', house: 'river', category: 'electrical', label: 'Subpanel breaker for EV charger 3' },
  { id: 'river-sauna', house: 'river', category: 'spa_sauna', label: 'Barrel sauna dedicated breaker' },
  { id: 'river-hot-tub', house: 'river', category: 'spa_sauna', label: 'Hot tub GFCI disconnect' },
  { id: 'river-septic', house: 'river', category: 'septic_drain', label: 'Septic tank lid and cleanout cap' },
  { id: 'river-snow-melt', house: 'river', category: 'hvac_winter', label: 'Canyon snow-melt and heat-tape breaker' },
  { id: 'river-game-garage', house: 'river', category: 'hvac_winter', label: 'Heated game garage heater disconnect' },
  { id: 'ranch-water-main', house: 'ranch', category: 'water', label: 'Main water shutoff' },
  { id: 'ranch-irrigation', house: 'ranch', category: 'water', label: 'Irrigation manifold shutoff' },
  { id: 'ranch-gas', house: 'ranch', category: 'gas', label: 'Gas and propane shutoff' },
  { id: 'ranch-panel', house: 'ranch', category: 'electrical', label: 'Main electrical breaker panel' },
  { id: 'ranch-casita', house: 'ranch', category: 'electrical', label: 'Detached casita subpanel' },
  { id: 'ranch-hot-tub', house: 'ranch', category: 'spa_sauna', label: 'Pergola hot tub GFCI disconnect' },
  { id: 'ranch-hvac', house: 'ranch', category: 'hvac_winter', label: 'Game room and HVAC disconnect' },
  { id: 'lindon-water', house: 'lindon', category: 'water', label: 'Municipal water shutoff and meter curb key' },
  { id: 'lindon-irrigation', house: 'lindon', category: 'water', label: 'Yard irrigation shutoff' },
  { id: 'lindon-gas', house: 'lindon', category: 'gas', label: 'Natural gas meter valve' },
  { id: 'lindon-fireplace', house: 'lindon', category: 'gas', label: 'Stone fireplace gas and damper control' },
  { id: 'lindon-grill', house: 'lindon', category: 'gas', label: 'Outdoor grill shutoff valve' },
  { id: 'lindon-panel', house: 'lindon', category: 'electrical', label: 'Main electrical breaker panel' },
  { id: 'lindon-hvac', house: 'lindon', category: 'hvac_winter', label: 'Furnace and HVAC disconnect' },
];

const STARTER_BY_ID = new Map(STARTERS.map((starter) => [starter.id, starter]));
const STARTER_ORDER = new Map(STARTERS.map((starter, index) => [starter.id, index]));

const CSV_HEADER = [
  'id',
  'house',
  'houseLabel',
  'category',
  'categoryLabel',
  'label',
  'locationNote',
  'toolNeeded',
  'labelTagInstalled',
  'photoLogged',
  'lastVerifiedIso',
  'status',
  'starterId',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isShutoffHouse(value: string): value is ShutoffHouseId {
  return (SHUTOFF_HOUSES as readonly string[]).includes(value);
}

export function isShutoffCategory(value: string): value is ShutoffCategory {
  return (SHUTOFF_CATEGORIES as readonly string[]).includes(value);
}

export function isShutoffStatus(value: string): value is ShutoffStatus {
  return (SHUTOFF_STATUSES as readonly string[]).includes(value);
}

export function isShutoffDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function resolveShutoffToday(todayIso?: string): string {
  if (todayIso && isShutoffDate(todayIso)) return todayIso;
  const now = new Date();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${now.getUTCFullYear()}-${month}-${day}`;
}

export function visibleShutoffHouses(hideLindon?: boolean): ShutoffHouseId[] {
  if (hideLindon === true) return ['river', 'ranch'];
  return [...SHUTOFF_HOUSES];
}

export function categoriesForHouse(house: ShutoffHouseId): ShutoffCategory[] {
  if (house === 'river') return [...SHUTOFF_CATEGORIES];
  if (house === 'ranch') return SHUTOFF_CATEGORIES.filter((category) => category !== 'septic_drain');
  return SHUTOFF_CATEGORIES.filter((category) => category !== 'septic_drain' && category !== 'spa_sauna');
}

export function houseShutoffBoundary(house: ShutoffHouseId): string {
  return HOUSE_BOUNDARY[house];
}

export function shutoffDeskLead(hideLindon?: boolean): string {
  const names = visibleShutoffHouses(hideLindon).map((house) => HOUSE_LABEL[house]);
  const list = names.length === 2 ? `${names[0]} and ${names[1]}` : `${names[0]}, ${names[1]}, and ${names[2]}`;
  return `Physical shutoff, breaker, and mechanical locations for ${list}. Each spot stays blank until you record it.`;
}

export function shutoffRefusalMessage(reason: ShutoffRefusal): string {
  switch (reason) {
    case 'hidden':
      return 'That house is not on this desk.';
    case 'house':
      return 'Choose a house.';
    case 'category':
      return 'Choose a shutoff category.';
    case 'label':
      return 'Name the shutoff in a few words.';
    case 'amenity':
      return 'That system is not on this house.';
    case 'secret':
      return 'Remove codes, phone numbers, and prices before saving.';
    case 'not_found':
      return 'That shutoff is not on this desk.';
    case 'starter':
      return 'Starter shutoffs stay on the map. You can delete a custom point.';
    case 'unmapped':
      return 'Record the physical location before verifying.';
    case 'date':
      return 'The desk date is not a real calendar day.';
    case 'full':
      return 'The map is full. Delete a custom point first.';
    default: {
      const unreachable: never = reason;
      return unreachable;
    }
  }
}

export function shutoffStarters(opts?: { hideLindon?: boolean; house?: ShutoffHouseId | 'all' }): ShutoffStarter[] {
  return STARTERS.filter((starter) => {
    if (opts?.hideLindon === true && starter.house === 'lindon') return false;
    if (opts?.house && opts.house !== 'all' && starter.house !== opts.house) return false;
    return true;
  }).map((starter) => ({ ...starter }));
}

export function starterGap(vault: ShutoffVault, opts?: ShutoffOptions & { house?: ShutoffHouseId | 'all' }): ShutoffStarter[] {
  const present = new Set(
    sanitizeVault(vault)
      .points.map((point) => point.starterId)
      .filter((id): id is string => Boolean(id)),
  );
  return shutoffStarters(opts).filter((starter) => !present.has(starter.id));
}

function secretPatterns(): RegExp[] {
  return [
    /(?:\+?1[-.\s]*)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\b801-\d*/gi,
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
    /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:dollars|usd)\b/gi,
    /\b(?:dollars|usd)\s*\d[\d,]*(?:\.\d{1,2})?\b/gi,
    /\bdollars\b/gi,
    /\busd\b/gi,
    /\bprices?\b/gi,
    /\bbook\s+now\b/gi,
    /\binstantly\s+book\b/gi,
    /\bpay\s+now\b/gi,
    /\bwe\s+will\s+charge\b/gi,
    /\b(?:door|lock|gate|entry|lockbox|garage|access|keypad)\s*(?:codes?|combinations?|combos?)\s*(?:is|of|:|=|was)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{0,32}/gi,
    /\b(?:door|lock|gate|entry|lockbox|garage|access|keypad)\s*(?:codes?|combinations?|combos?)\b/gi,
    /\b(?:combinations?|combos?)\s*(?:is|:|=)?\s*\d[\d\s-]{1,24}/gi,
    /\bpins?\s*(?:is|:|=|number|#)?\s*#?\s*\d{3,8}\b/gi,
    /\b(?:wi-?fi|wifi|wireless)\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:passwords?|passcodes?)\s*(?:is|:|=)\s*\S+/gi,
  ];
}

export function shutoffTextHasSecret(raw: string): boolean {
  const text = typeof raw === 'string' ? raw : '';
  return secretPatterns().some((pattern) => pattern.test(text));
}

function tidyText(text: string, limit: number): string {
  const flat = text
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/^[,\s.;:-]+/, '')
    .replace(/[,\s.;:-]+$/, '')
    .trim();
  if (!/[A-Za-z0-9]/.test(flat)) return '';
  return flat.slice(0, limit).trim();
}

/** Strip codes, phones, emails, prices, and booking lines from owner-entered text. */
export function scrubShutoffText(raw: string, limit = LOCATION_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let next = raw.replace(/[\u200B-\u200D\uFEFF]/g, ' ');
  for (let pass = 0; pass < 4; pass += 1) {
    const before = next;
    for (const pattern of secretPatterns()) next = next.replace(pattern, ' ');
    if (next === before) break;
  }
  const tidy = tidyText(next, limit);
  if (shutoffTextHasSecret(tidy)) return '';
  return tidy;
}

function amenityClash(house: ShutoffHouseId, text: string): boolean {
  return AMENITY_BAN[house].some((pattern) => pattern.test(text));
}

function ageDays(fromIso: string, toIso: string): number | null {
  if (!isShutoffDate(fromIso) || !isShutoffDate(toIso)) return null;
  const from = Date.UTC(Number(fromIso.slice(0, 4)), Number(fromIso.slice(5, 7)) - 1, Number(fromIso.slice(8, 10)));
  const to = Date.UTC(Number(toIso.slice(0, 4)), Number(toIso.slice(5, 7)) - 1, Number(toIso.slice(8, 10)));
  return Math.round((to - from) / 86_400_000);
}

export function shutoffStatus(
  point: { locationNote?: string | null; lastVerifiedIso?: string | null },
  todayIso?: string,
): ShutoffStatus {
  const location = typeof point.locationNote === 'string' ? point.locationNote.trim() : '';
  if (!location) return 'unmapped';
  const verified = typeof point.lastVerifiedIso === 'string' ? point.lastVerifiedIso : '';
  if (!isShutoffDate(verified)) return 'needs_verification';
  const age = ageDays(verified, resolveShutoffToday(todayIso));
  if (age == null || age < 0 || age > VERIFY_WINDOW_DAYS) return 'needs_verification';
  return 'verified';
}

function clonePoint(point: ShutoffPoint): ShutoffPoint {
  return { ...point };
}

function blankFromStarter(starter: ShutoffStarter): ShutoffPoint {
  return {
    id: starter.id,
    house: starter.house,
    category: starter.category,
    label: starter.label,
    locationNote: '',
    toolNeeded: '',
    labelTagInstalled: false,
    photoLogged: false,
    lastVerifiedIso: null,
    starterId: starter.id,
  };
}

function safeId(value: string): string {
  const id = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (id.length < 2 || id.length > 80) return '';
  return id;
}

function readVerified(value: unknown): string | null {
  if (typeof value !== 'string' || !isShutoffDate(value)) return null;
  return value;
}

function sanitizePoint(row: unknown): ShutoffPoint | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const id = safeId(row.id);
  if (!id) return null;
  if (typeof row.house !== 'string' || !isShutoffHouse(row.house)) return null;
  const house = row.house;
  const starter = typeof row.starterId === 'string' ? STARTER_BY_ID.get(row.starterId) ?? null : null;
  if (starter && starter.house !== house) return null;
  const category = starter
    ? starter.category
    : typeof row.category === 'string' && isShutoffCategory(row.category)
      ? row.category
      : null;
  if (!category || !categoriesForHouse(house).includes(category)) return null;
  const label = starter ? starter.label : scrubShutoffText(typeof row.label === 'string' ? row.label : '', LABEL_LIMIT);
  if (label.length < 3) return null;
  if (!starter && amenityClash(house, label)) return null;
  let locationNote = scrubShutoffText(typeof row.locationNote === 'string' ? row.locationNote : '', LOCATION_LIMIT);
  let toolNeeded = scrubShutoffText(typeof row.toolNeeded === 'string' ? row.toolNeeded : '', TOOL_LIMIT);
  if (amenityClash(house, locationNote)) locationNote = '';
  if (amenityClash(house, toolNeeded)) toolNeeded = '';
  return {
    id: starter ? starter.id : id,
    house: starter ? starter.house : house,
    category,
    label,
    locationNote,
    toolNeeded,
    labelTagInstalled: row.labelTagInstalled === true,
    photoLogged: row.photoLogged === true,
    lastVerifiedIso: readVerified(row.lastVerifiedIso),
    starterId: starter ? starter.id : null,
  };
}

function sanitizeVault(vault: ShutoffVault): ShutoffVault {
  const source = Array.isArray(vault?.points) ? vault.points : [];
  const points: ShutoffPoint[] = [];
  const seen = new Set<string>();
  for (const row of source) {
    const point = sanitizePoint(row);
    if (!point || seen.has(point.id)) continue;
    seen.add(point.id);
    points.push(point);
    if (points.length >= MAX_POINTS) break;
  }
  return { version: SHUTOFF_VERSION, points };
}

export function emptyShutoffVault(): ShutoffVault {
  return { version: SHUTOFF_VERSION, points: [] };
}

export function projectShutoffVault(vault: ShutoffVault, opts?: ShutoffOptions): ShutoffVault {
  const clean = sanitizeVault(vault);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: SHUTOFF_VERSION,
    points: clean.points.filter((point) => point.house !== 'lindon').map(clonePoint),
  };
}

function fail(vault: ShutoffVault, reason: ShutoffRefusal, opts?: ShutoffOptions): ShutoffWriteResult {
  return { ok: false, reason, vault: projectShutoffVault(vault, opts) };
}

function succeed(vault: ShutoffVault, point: ShutoffPoint | null, added: number, opts?: ShutoffOptions): ShutoffWriteResult {
  const projected = projectShutoffVault(vault, opts);
  const visible = point ? projected.points.find((item) => item.id === point.id) ?? null : null;
  return { ok: true, vault: projected, point: visible ? clonePoint(visible) : null, added };
}

export function applyHouseStarters(
  vault: ShutoffVault,
  opts?: ShutoffOptions & { house?: ShutoffHouseId | 'all' },
): ShutoffWriteResult {
  const current = sanitizeVault(vault);
  const requested = !opts?.house || opts.house === 'all' ? 'all' : opts.house;
  if (requested !== 'all' && !isShutoffHouse(requested)) return fail(current, 'house', opts);
  if (requested === 'lindon' && opts?.hideLindon === true) return fail(current, 'hidden', opts);
  const starters = shutoffStarters({ hideLindon: opts?.hideLindon, house: requested });
  const present = new Set(current.points.map((point) => point.starterId).filter((id): id is string => Boolean(id)));
  const adding: ShutoffPoint[] = [];
  for (const starter of starters) {
    if (present.has(starter.id)) continue;
    if (current.points.length + adding.length >= MAX_POINTS) return fail(current, 'full', opts);
    adding.push(blankFromStarter(starter));
  }
  return succeed({ version: SHUTOFF_VERSION, points: [...current.points, ...adding] }, null, adding.length, opts);
}

function mintCustomId(points: readonly ShutoffPoint[]): string {
  const taken = new Set(points.map((point) => point.id));
  let n = 1;
  let id = `custom-${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `custom-${n}`;
  }
  return id;
}

function requireToday(opts?: ShutoffOptions): string | null {
  if (opts?.todayIso == null || opts.todayIso === '') return resolveShutoffToday();
  if (!isShutoffDate(opts.todayIso)) return null;
  return opts.todayIso;
}

export function addCustomShutoff(vault: ShutoffVault, input: CustomShutoffInput, opts?: ShutoffOptions): ShutoffWriteResult {
  const current = sanitizeVault(vault);
  if (typeof input.house !== 'string' || !isShutoffHouse(input.house)) return fail(current, 'house', opts);
  const house = input.house;
  if (opts?.hideLindon === true && house === 'lindon') return fail(current, 'hidden', opts);
  if (typeof input.category !== 'string' || !isShutoffCategory(input.category)) return fail(current, 'category', opts);
  if (!categoriesForHouse(house).includes(input.category)) return fail(current, 'amenity', opts);
  const rawLabel = typeof input.label === 'string' ? input.label : '';
  const label = scrubShutoffText(rawLabel, LABEL_LIMIT);
  if (label.length < 3) return fail(current, shutoffTextHasSecret(rawLabel) ? 'secret' : 'label', opts);
  if (amenityClash(house, label)) return fail(current, 'amenity', opts);
  const locationNote = scrubShutoffText(typeof input.locationNote === 'string' ? input.locationNote : '', LOCATION_LIMIT);
  const toolNeeded = scrubShutoffText(typeof input.toolNeeded === 'string' ? input.toolNeeded : '', TOOL_LIMIT);
  if (amenityClash(house, locationNote) || amenityClash(house, toolNeeded)) return fail(current, 'amenity', opts);
  if (current.points.length >= MAX_POINTS) return fail(current, 'full', opts);
  const point: ShutoffPoint = {
    id: mintCustomId(current.points),
    house,
    category: input.category,
    label,
    locationNote,
    toolNeeded,
    labelTagInstalled: input.labelTagInstalled === true,
    photoLogged: input.photoLogged === true,
    lastVerifiedIso: null,
    starterId: null,
  };
  return succeed({ version: SHUTOFF_VERSION, points: [...current.points, point] }, point, 1, opts);
}

export function updateShutoffPoint(vault: ShutoffVault, id: string, patch: ShutoffPatch, opts?: ShutoffOptions): ShutoffWriteResult {
  const current = sanitizeVault(vault);
  const existing = current.points.find((point) => point.id === id);
  if (!existing) return fail(current, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(current, 'hidden', opts);
  let label = existing.label;
  if (!existing.starterId && typeof patch.label === 'string') {
    const nextLabel = scrubShutoffText(patch.label, LABEL_LIMIT);
    if (nextLabel.length < 3) return fail(current, shutoffTextHasSecret(patch.label) ? 'secret' : 'label', opts);
    if (amenityClash(existing.house, nextLabel)) return fail(current, 'amenity', opts);
    label = nextLabel;
  }
  let locationNote = existing.locationNote;
  if (typeof patch.locationNote === 'string') {
    locationNote = scrubShutoffText(patch.locationNote, LOCATION_LIMIT);
    if (amenityClash(existing.house, locationNote)) return fail(current, 'amenity', opts);
  }
  let toolNeeded = existing.toolNeeded;
  if (typeof patch.toolNeeded === 'string') {
    toolNeeded = scrubShutoffText(patch.toolNeeded, TOOL_LIMIT);
    if (amenityClash(existing.house, toolNeeded)) return fail(current, 'amenity', opts);
  }
  const point: ShutoffPoint = {
    ...existing,
    label,
    locationNote,
    toolNeeded,
    labelTagInstalled: typeof patch.labelTagInstalled === 'boolean' ? patch.labelTagInstalled : existing.labelTagInstalled,
    photoLogged: typeof patch.photoLogged === 'boolean' ? patch.photoLogged : existing.photoLogged,
  };
  const points = current.points.map((item) => (item.id === id ? point : item));
  return succeed({ version: SHUTOFF_VERSION, points }, point, 0, opts);
}

export function markShutoffVerified(vault: ShutoffVault, id: string, opts?: ShutoffOptions): ShutoffWriteResult {
  const current = sanitizeVault(vault);
  const existing = current.points.find((point) => point.id === id);
  if (!existing) return fail(current, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(current, 'hidden', opts);
  if (existing.locationNote.trim() === '') return fail(current, 'unmapped', opts);
  const today = requireToday(opts);
  if (!today) return fail(current, 'date', opts);
  const point: ShutoffPoint = { ...existing, lastVerifiedIso: today };
  const points = current.points.map((item) => (item.id === id ? point : item));
  return succeed({ version: SHUTOFF_VERSION, points }, point, 0, opts);
}

export function deleteCustomShutoff(vault: ShutoffVault, id: string, opts?: ShutoffOptions): ShutoffWriteResult {
  const current = sanitizeVault(vault);
  const existing = current.points.find((point) => point.id === id);
  if (!existing) return fail(current, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(current, 'hidden', opts);
  if (existing.starterId) return fail(current, 'starter', opts);
  const points = current.points.filter((point) => point.id !== id);
  return succeed({ version: SHUTOFF_VERSION, points }, existing, 0, opts);
}

function decorate(point: ShutoffPoint, today: string): ListedShutoff {
  const status = shutoffStatus(point, today);
  return {
    ...clonePoint(point),
    status,
    houseLabel: HOUSE_LABEL[point.house],
    categoryLabel: CATEGORY_LABEL[point.category],
    statusLabel: STATUS_LABEL[status],
  };
}

function compareListed(a: ListedShutoff, b: ListedShutoff): number {
  const house = HOUSE_RANK[a.house] - HOUSE_RANK[b.house];
  if (house !== 0) return house;
  const category = CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category];
  if (category !== 0) return category;
  const aOrder = a.starterId ? STARTER_ORDER.get(a.starterId) ?? 1000 : 1000;
  const bOrder = b.starterId ? STARTER_ORDER.get(b.starterId) ?? 1000 : 1000;
  if (aOrder !== bOrder) return aOrder - bOrder;
  return a.label.localeCompare(b.label);
}

export function listShutoffs(vault: ShutoffVault, query: ShutoffQuery = {}): ListedShutoff[] {
  const today = resolveShutoffToday(query.todayIso);
  if (query.hideLindon === true && query.house === 'lindon') return [];
  const houseFilter = query.house && query.house !== 'all' ? query.house : null;
  if (houseFilter && !isShutoffHouse(houseFilter)) return [];
  const categoryFilter = query.category && query.category !== 'all' ? query.category : null;
  if (categoryFilter && !isShutoffCategory(categoryFilter)) return [];
  const statusFilter = query.status && query.status !== 'all' ? query.status : null;
  if (statusFilter && !isShutoffStatus(statusFilter)) return [];
  return projectShutoffVault(vault, { hideLindon: query.hideLindon })
    .points.filter((point) => (houseFilter ? point.house === houseFilter : true))
    .filter((point) => (categoryFilter ? point.category === categoryFilter : true))
    .map((point) => decorate(point, today))
    .filter((point) => (statusFilter ? point.status === statusFilter : true))
    .sort(compareListed);
}

export function houseReadiness(vault: ShutoffVault, opts?: ShutoffOptions): HouseReadiness[] {
  const today = resolveShutoffToday(opts?.todayIso);
  const points = listShutoffs(vault, { hideLindon: opts?.hideLindon, todayIso: today });
  return visibleShutoffHouses(opts?.hideLindon).map((house) => {
    const rows = points.filter((point) => point.house === house);
    const total = rows.length;
    const verified = rows.filter((point) => point.status === 'verified').length;
    const unmapped = rows.filter((point) => point.status === 'unmapped').length;
    const needsVerification = rows.filter((point) => point.status === 'needs_verification').length;
    return {
      house,
      houseLabel: HOUSE_LABEL[house],
      total,
      mapped: rows.filter((point) => point.status !== 'unmapped').length,
      verified,
      unmapped,
      needsVerification,
      readinessPct: total === 0 ? null : Math.round((verified / total) * 100),
    };
  });
}

export function summarizeShutoffs(vault: ShutoffVault, query: ShutoffQuery = {}): ShutoffSummary {
  const today = resolveShutoffToday(query.todayIso);
  const rows = listShutoffs(vault, { ...query, todayIso: today });
  const unmapped = rows.filter((point) => point.status === 'unmapped').length;
  const needsVerification = rows.filter((point) => point.status === 'needs_verification').length;
  return {
    asOf: today,
    partnerView: query.hideLindon === true,
    total: rows.length,
    mapped: rows.filter((point) => point.status !== 'unmapped').length,
    verified: rows.filter((point) => point.status === 'verified').length,
    unmapped,
    needsVerification,
    alerts: unmapped + needsVerification,
    byHouse: houseReadiness(vault, { hideLindon: query.hideLindon, todayIso: today }),
  };
}

function cardHouses(query: ShutoffQuery): ShutoffHouseId[] {
  const visible = visibleShutoffHouses(query.hideLindon);
  if (query.house && query.house !== 'all' && isShutoffHouse(query.house) && visible.includes(query.house)) {
    return [query.house];
  }
  return visible;
}

export function buildShutoffEmergencyCard(vault: ShutoffVault, query: ShutoffQuery = {}): string {
  const today = resolveShutoffToday(query.todayIso);
  const houses = cardHouses(query);
  const points = listShutoffs(vault, {
    hideLindon: query.hideLindon,
    todayIso: today,
    house: query.house,
    category: 'all',
    status: 'all',
  });
  const lines: string[] = [
    'Emergency shutoff card',
    `As of ${today}`,
    houses.map((house) => HOUSE_LABEL[house]).join(' · '),
    '',
    'Physical locations for a plumber, an electrician, or a co-host.',
    'Codes, phone numbers, and prices stay off this card.',
    '',
  ];
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    lines.push(houseShutoffBoundary(house));
    const group = points.filter((point) => point.house === house);
    if (group.length === 0) lines.push('  No shutoff points recorded.');
    for (const point of group) {
      const location = point.locationNote || 'not recorded';
      const tool = point.toolNeeded || 'not recorded';
      lines.push(`  ${point.label} (${point.categoryLabel})`);
      lines.push(`    Location: ${location}`);
      lines.push(`    Tool: ${tool}`);
      lines.push(`    Physical tag: ${point.labelTagInstalled ? 'yes' : 'no'}`);
      lines.push(`    Photo on file: ${point.photoLogged ? 'yes' : 'no'}`);
      lines.push(`    Status: ${point.statusLabel}`);
      if (point.lastVerifiedIso) lines.push(`    Last verified: ${point.lastVerifiedIso}`);
    }
    lines.push('');
  }
  const summary = summarizeShutoffs(vault, { hideLindon: query.hideLindon, todayIso: today, house: query.house });
  lines.push(
    `Mapped ${summary.mapped} of ${summary.total}. Verified ${summary.verified}. Alerts ${summary.alerts}.`,
  );
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Quote commas, quotes, and line breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportShutoffsCsv(vault: ShutoffVault, query: ShutoffQuery = {}): string {
  const lines = [CSV_HEADER.join(',')];
  for (const point of listShutoffs(vault, query)) {
    const row = [
      point.id,
      point.house,
      point.houseLabel,
      point.category,
      point.categoryLabel,
      point.label,
      point.locationNote,
      point.toolNeeded,
      point.labelTagInstalled ? 'yes' : 'no',
      point.photoLogged ? 'yes' : 'no',
      point.lastVerifiedIso ?? '',
      point.status,
      point.starterId ?? '',
    ];
    lines.push(row.map((cell) => escapeCsvCell(cell)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportShutoffsJson(vault: ShutoffVault, query: ShutoffQuery = {}): string {
  const today = resolveShutoffToday(query.todayIso);
  const scope: ShutoffQuery = { ...query, todayIso: today };
  const summary = summarizeShutoffs(vault, scope);
  const points = listShutoffs(vault, scope).map((point) => ({
    id: point.id,
    house: point.house,
    houseLabel: point.houseLabel,
    category: point.category,
    categoryLabel: point.categoryLabel,
    label: point.label,
    locationNote: point.locationNote,
    toolNeeded: point.toolNeeded,
    labelTagInstalled: point.labelTagInstalled,
    photoLogged: point.photoLogged,
    lastVerifiedIso: point.lastVerifiedIso,
    status: point.status,
    statusLabel: point.statusLabel,
    starterId: point.starterId,
  }));
  return `${JSON.stringify(
    {
      version: SHUTOFF_VERSION,
      asOf: today,
      partnerView: query.hideLindon === true,
      summary: {
        total: summary.total,
        mapped: summary.mapped,
        verified: summary.verified,
        unmapped: summary.unmapped,
        needsVerification: summary.needsVerification,
        alerts: summary.alerts,
        byHouse: summary.byHouse,
      },
      points,
    },
    null,
    2,
  )}\n`;
}

function parseStored(raw: string | null): ShutoffVault | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== SHUTOFF_VERSION || !Array.isArray(parsed.points)) return null;
    return sanitizeVault({ version: SHUTOFF_VERSION, points: parsed.points as ShutoffPoint[] });
  } catch {
    return null;
  }
}

function rawLindonRows(raw: string): Record<string, unknown>[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== SHUTOFF_VERSION || !Array.isArray(parsed.points)) return null;
    const rows: Record<string, unknown>[] = [];
    for (const row of parsed.points) {
      if (isRecord(row) && row.house === 'lindon') rows.push({ ...row });
    }
    return rows;
  } catch {
    return null;
  }
}

function separateIds(visible: readonly ShutoffPoint[], hidden: readonly Record<string, unknown>[]): ShutoffPoint[] {
  const taken = new Set<string>();
  for (const row of hidden) {
    if (typeof row.id === 'string' && row.id) taken.add(row.id);
  }
  return visible.map((point) => {
    if (!taken.has(point.id)) {
      taken.add(point.id);
      return point;
    }
    let n = 2;
    let next = `${point.id}-${n}`;
    while (taken.has(next)) {
      n += 1;
      next = `${point.id}-${n}`;
    }
    taken.add(next);
    return { ...point, id: next };
  });
}

export function loadShutoffVault(store: ShutoffStore, opts?: ShutoffOptions): ShutoffVault {
  try {
    const parsed = parseStored(store.getItem(SHUTOFF_STORAGE_KEY));
    if (!parsed) return emptyShutoffVault();
    return projectShutoffVault(parsed, opts);
  } catch {
    return emptyShutoffVault();
  }
}

/**
 * Partner saves write River and Ranch only, then put the previous Lindon rows
 * back unchanged. Unreadable storage is left alone so that session cannot wipe it.
 */
export function saveShutoffVault(store: ShutoffStore, vault: ShutoffVault, opts?: ShutoffOptions): void {
  try {
    const hideLindon = opts?.hideLindon === true;
    const visible = sanitizeVault(vault).points.filter((point) => !(hideLindon && point.house === 'lindon'));
    let points: unknown[] = visible;
    if (hideLindon) {
      let raw: string | null = null;
      try {
        raw = store.getItem(SHUTOFF_STORAGE_KEY);
      } catch {
        return;
      }
      if (typeof raw === 'string' && raw.trim() !== '') {
        const kept = rawLindonRows(raw);
        if (!kept) return;
        points = [...separateIds(visible, kept), ...kept];
      }
    }
    store.setItem(SHUTOFF_STORAGE_KEY, JSON.stringify({ version: SHUTOFF_VERSION, points }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}
