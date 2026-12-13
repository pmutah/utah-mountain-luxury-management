/**
 * Owner emergency utility, municipal, and service portal directory.
 *
 * River — Provo Canyon River House. Electric, gas and propane, canyon water,
 * septic pumping and service, internet and fiber, wildlife-safe trash haul,
 * canyon snow plow, and hot tub and barrel sauna service.
 * Ranch — Utah Mountain Ranch in the Lindon foothills. Electric, gas, municipal
 * water and sewer, internet, curbside trash and recycling, driveway snow and
 * lawn and irrigation service, and pergola hot tub service.
 * Lindon — Lindon House. Electric, gas, municipal water and sewer, internet,
 * curbside trash and recycling, and lawn and snow service.
 *
 * Starter slots leave provider, portal, Bitwarden label, notes, and the last
 * check blank. Nothing here invents a utility company, a phone number, an
 * account number, a password, or a bill.
 *
 * hideLindon drops the Lindon House from the desk, the counts, and the exports.
 * A partner save leaves Lindon rows already in uml-utility-contacts-v1 untouched.
 *
 * Account numbers, billing cards, and portal passwords stay in Bitwarden.
 */

export const UTILITY_STORAGE_KEY = 'uml-utility-contacts-v1';
export const UTILITY_VERSION = 1;
export const VERIFY_WINDOW_DAYS = 180;

export const PROVIDER_LIMIT = 80;
export const PORTAL_LIMIT = 200;
export const VAULT_LABEL_LIMIT = 96;
export const NOTE_LIMIT = 360;
export const LABEL_LIMIT = 96;
export const MAX_SLOTS = 80;

export const UTILITY_SECURITY_BANNER =
  'Keep account numbers, billing cards, and portal passwords in Bitwarden only — store provider names, outage-check links, and vault item labels here.';

export const UTILITY_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type UtilityHouseId = (typeof UTILITY_HOUSES)[number];

export const UTILITY_KINDS = [
  'electric',
  'gas',
  'water',
  'sewer',
  'septic',
  'internet',
  'trash',
  'snow_grounds',
  'spa_service',
] as const;
export type UtilityKind = (typeof UTILITY_KINDS)[number];

export const UTILITY_STATUSES = ['unrecorded', 'stale', 'verified'] as const;
export type UtilityStatus = (typeof UTILITY_STATUSES)[number];

export const HOUSE_LABEL: Record<UtilityHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_SHORT: Record<UtilityHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const KIND_LABEL: Record<UtilityKind, string> = {
  electric: 'Electric',
  gas: 'Gas',
  water: 'Water',
  sewer: 'Municipal sewer',
  septic: 'Septic pumping and service',
  internet: 'Internet',
  trash: 'Trash',
  snow_grounds: 'Snow and grounds',
  spa_service: 'Spa service',
};

export const STATUS_LABEL: Record<UtilityStatus, string> = {
  unrecorded: 'Unrecorded',
  stale: 'Needs refresh',
  verified: 'Verified',
};

const HOUSE_BOUNDARY: Record<UtilityHouseId, string> = {
  river:
    'Provo Canyon River House. Electric, gas and propane, canyon water, septic pumping and service, internet and fiber, wildlife-safe trash haul, canyon snow plow, and hot tub and barrel sauna service.',
  ranch:
    'Utah Mountain Ranch. Electric, gas, municipal water and sewer, internet, curbside trash and recycling, driveway snow and lawn and irrigation service, and pergola hot tub service.',
  lindon:
    'Lindon House. Electric, gas, municipal water and sewer, internet, curbside trash and recycling, and lawn and snow service.',
};

const RANCH_OWNER_BOUNDARY =
  'Utah Mountain Ranch in the Lindon foothills. Electric, gas, municipal water and sewer, internet, curbside trash and recycling, driveway snow and lawn and irrigation service, and pergola hot tub service.';

const HOUSE_RANK: Record<UtilityHouseId, number> = { river: 0, ranch: 1, lindon: 2 };

const KIND_RANK: Record<UtilityKind, number> = {
  electric: 0,
  gas: 1,
  water: 2,
  sewer: 3,
  septic: 4,
  internet: 5,
  trash: 6,
  snow_grounds: 7,
  spa_service: 8,
};

const KINDS_BY_HOUSE: Record<UtilityHouseId, readonly UtilityKind[]> = {
  river: ['electric', 'gas', 'water', 'septic', 'internet', 'trash', 'snow_grounds', 'spa_service'],
  ranch: ['electric', 'gas', 'water', 'sewer', 'internet', 'trash', 'snow_grounds', 'spa_service'],
  lindon: ['electric', 'gas', 'water', 'sewer', 'internet', 'trash', 'snow_grounds'],
};

const AMENITY_SOURCES: Record<UtilityHouseId, readonly string[]> = {
  river: [
    String.raw`\bfenced\s+yards?\b`,
    String.raw`\bmunicipal\s+sewers?\b`,
    String.raw`\bcity\s+sewers?\b`,
    String.raw`\bsewers?\b`,
    String.raw`\bpool\s+tables?\b`,
    String.raw`\barcades?\b`,
  ],
  ranch: [
    String.raw`\bbarrel\s+saunas?\b`,
    String.raw`\bsaunas?\b`,
    String.raw`\bseptics?\b`,
    String.raw`\bev\s+chargers?\b`,
    String.raw`\belectric\s+vehicle\s+chargers?\b`,
    String.raw`\briverfront\b`,
    String.raw`\briver\s+frontage\b`,
  ],
  lindon: [
    String.raw`\bhot\s+tubs?\b`,
    String.raw`\bbarrel\s+saunas?\b`,
    String.raw`\bsaunas?\b`,
    String.raw`\bseptics?\b`,
    String.raw`\bev\s+chargers?\b`,
    String.raw`\belectric\s+vehicle\s+chargers?\b`,
    String.raw`\bgame\s+rooms?\b`,
    String.raw`\bpool\s+tables?\b`,
    String.raw`\barcades?\b`,
  ],
};

const PARTNER_SOURCES = [
  String.raw`\bconstruction\s+partners?(?:\s+spends?)?\b`,
  String.raw`\bpartner\s+contributions?\b`,
  String.raw`\bpartner\s+spends?\b`,
];

const SECRET_SOURCES = [
  String.raw`\b(?:passwords?|passcodes?|passwd|pwd)\b(?:\s*(?:is|:|=)?\s*\S+)?`,
  String.raw`\bpins?\b(?:\s*(?:is|:|=|number|#)?\s*#?\s*\d{3,8})?`,
  String.raw`\b(?:ssn|social\s+security)(?:\s*(?:number|no|#))?(?:\s*(?:is|:|=))?\s*\d{3}-?\d{2}-?\d{4}\b`,
  String.raw`\b\d{3}-\d{2}-\d{4}\b`,
  String.raw`\b(?:door|lock|gate|entry|lockbox|garage|access|keypad)\s*(?:codes?|combinations?|combos?)\s*(?:is|of|:|=|was)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{0,32}`,
  String.raw`\b(?:door|lock|gate|entry|lockbox|garage|access|keypad)\s*(?:codes?|combinations?|combos?)\b`,
  String.raw`(?:\+?1[-.\s]*)?\(\d{3}\)[-.\s]*\d{3}[-.\s]*\d{4}\b`,
  String.raw`\b(?:801|385|435)[-.\s]*\d{3}[-.\s]*\d{4}\b`,
  String.raw`\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b`,
  String.raw`\b\d{8,}\b`,
  String.raw`\$\s?\d[\d,]*(?:\.\d{1,2})?`,
  String.raw`\b\d[\d,]*(?:\.\d{1,2})?\s*(?:dollars|usd)\b`,
  String.raw`\b(?:dollars|usd)\s*\d[\d,]*(?:\.\d{1,2})?\b`,
];

export type UtilityStarter = {
  id: string;
  house: UtilityHouseId;
  kind: UtilityKind;
  label: string;
};

export type UtilitySlot = {
  id: string;
  house: UtilityHouseId;
  kind: UtilityKind;
  label: string;
  providerName: string;
  portalRef: string;
  bitwardenItemLabel: string;
  notes: string;
  lastVerifiedIso: string | null;
  starterId: string | null;
};

export type UtilityDirectory = {
  version: typeof UTILITY_VERSION;
  slots: UtilitySlot[];
};

export type UtilityOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type UtilityQuery = UtilityOptions & {
  house?: UtilityHouseId | 'all';
  kind?: UtilityKind | 'all';
  status?: UtilityStatus | 'all';
};

export type UtilityRefusal =
  | 'hidden'
  | 'house'
  | 'kind'
  | 'label'
  | 'amenity'
  | 'secret'
  | 'not_found'
  | 'starter'
  | 'unrecorded'
  | 'date'
  | 'full';

export type UtilityWriteResult =
  | { ok: true; directory: UtilityDirectory; slot: UtilitySlot | null }
  | { ok: false; reason: UtilityRefusal; directory: UtilityDirectory };

export type UtilityPatch = {
  providerName?: string;
  portalRef?: string;
  bitwardenItemLabel?: string;
  notes?: string;
  label?: string;
};

export type CustomUtilityInput = {
  house: string;
  kind: string;
  label: string;
  providerName?: string;
  portalRef?: string;
  bitwardenItemLabel?: string;
  notes?: string;
};

export type ListedUtility = UtilitySlot & {
  status: UtilityStatus;
  houseLabel: string;
  kindLabel: string;
  statusLabel: string;
};

export type UtilitySummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  verified: number;
  stale: number;
  unrecorded: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type UtilityStore = Pick<Storage, 'getItem' | 'setItem'>;

const STARTER_DEFS: readonly UtilityStarter[] = [
  { id: 'river-electric', house: 'river', kind: 'electric', label: 'Electric' },
  { id: 'river-gas', house: 'river', kind: 'gas', label: 'Gas and propane' },
  { id: 'river-water', house: 'river', kind: 'water', label: 'Canyon water' },
  { id: 'river-septic', house: 'river', kind: 'septic', label: 'Septic pumping and service' },
  { id: 'river-internet', house: 'river', kind: 'internet', label: 'Internet and fiber' },
  { id: 'river-trash', house: 'river', kind: 'trash', label: 'Wildlife-safe trash haul' },
  { id: 'river-snow', house: 'river', kind: 'snow_grounds', label: 'Canyon snow plow' },
  { id: 'river-spa', house: 'river', kind: 'spa_service', label: 'Hot tub and barrel sauna service' },
  { id: 'ranch-electric', house: 'ranch', kind: 'electric', label: 'Electric' },
  { id: 'ranch-gas', house: 'ranch', kind: 'gas', label: 'Gas' },
  { id: 'ranch-water', house: 'ranch', kind: 'water', label: 'Municipal water' },
  { id: 'ranch-sewer', house: 'ranch', kind: 'sewer', label: 'Municipal sewer' },
  { id: 'ranch-internet', house: 'ranch', kind: 'internet', label: 'Internet' },
  { id: 'ranch-trash', house: 'ranch', kind: 'trash', label: 'Curbside trash and recycling' },
  { id: 'ranch-snow', house: 'ranch', kind: 'snow_grounds', label: 'Driveway snow and lawn and irrigation service' },
  { id: 'ranch-spa', house: 'ranch', kind: 'spa_service', label: 'Pergola hot tub service' },
  { id: 'lindon-electric', house: 'lindon', kind: 'electric', label: 'Electric' },
  { id: 'lindon-gas', house: 'lindon', kind: 'gas', label: 'Gas' },
  { id: 'lindon-water', house: 'lindon', kind: 'water', label: 'Municipal water' },
  { id: 'lindon-sewer', house: 'lindon', kind: 'sewer', label: 'Municipal sewer' },
  { id: 'lindon-internet', house: 'lindon', kind: 'internet', label: 'Internet' },
  { id: 'lindon-trash', house: 'lindon', kind: 'trash', label: 'Curbside trash and recycling' },
  { id: 'lindon-snow', house: 'lindon', kind: 'snow_grounds', label: 'Lawn and snow service' },
];

const STARTER_BY_ID = new Map(STARTER_DEFS.map((starter) => [starter.id, starter]));
const STARTER_ORDER = new Map(STARTER_DEFS.map((starter, index) => [starter.id, index]));

function blankFromStarter(starter: UtilityStarter): UtilitySlot {
  return {
    id: starter.id,
    house: starter.house,
    kind: starter.kind,
    label: starter.label,
    providerName: '',
    portalRef: '',
    bitwardenItemLabel: '',
    notes: '',
    lastVerifiedIso: null,
    starterId: starter.id,
  };
}

/** Every house-true starter, with provider details still unrecorded. */
export const UTILITY_STARTER_SLOTS: readonly UtilitySlot[] = STARTER_DEFS.map((starter) => blankFromStarter(starter));

const CSV_HEADER = [
  'id',
  'house',
  'houseLabel',
  'kind',
  'kindLabel',
  'label',
  'providerName',
  'portalRef',
  'bitwardenItemLabel',
  'notes',
  'lastVerifiedIso',
  'status',
  'starterId',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isUtilityHouse(value: string): value is UtilityHouseId {
  return (UTILITY_HOUSES as readonly string[]).includes(value);
}

export function isUtilityKind(value: string): value is UtilityKind {
  return (UTILITY_KINDS as readonly string[]).includes(value);
}

export function isUtilityStatus(value: string): value is UtilityStatus {
  return (UTILITY_STATUSES as readonly string[]).includes(value);
}

export function isUtilityDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function resolveUtilityToday(todayIso?: string): string {
  if (todayIso && isUtilityDate(todayIso)) return todayIso;
  const now = new Date();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${now.getUTCFullYear()}-${month}-${day}`;
}

export function visibleUtilityHouses(hideLindon?: boolean): UtilityHouseId[] {
  if (hideLindon === true) return ['river', 'ranch'];
  return [...UTILITY_HOUSES];
}

export function utilityKindsForHouse(house: UtilityHouseId): UtilityKind[] {
  return [...KINDS_BY_HOUSE[house]];
}

export function visibleUtilityKinds(opts?: { hideLindon?: boolean; house?: UtilityHouseId | 'all' }): UtilityKind[] {
  const house = opts?.house;
  if (house && house !== 'all') {
    if (!isUtilityHouse(house)) return [];
    if (opts?.hideLindon === true && house === 'lindon') return [];
    return utilityKindsForHouse(house);
  }
  const present = new Set<UtilityKind>();
  for (const id of visibleUtilityHouses(opts?.hideLindon)) {
    for (const kind of utilityKindsForHouse(id)) present.add(kind);
  }
  return UTILITY_KINDS.filter((kind) => present.has(kind));
}

export function utilityHouseBoundary(house: UtilityHouseId, opts?: { hideLindon?: boolean }): string {
  if (house === 'ranch' && opts?.hideLindon !== true) return RANCH_OWNER_BOUNDARY;
  return HOUSE_BOUNDARY[house];
}

export function utilityDeskLead(hideLindon?: boolean): string {
  const names = visibleUtilityHouses(hideLindon).map((house) => HOUSE_LABEL[house]);
  const list = names.length === 2 ? `${names[0]} and ${names[1]}` : `${names[0]}, ${names[1]}, and ${names[2]}`;
  return `Emergency utility, municipal, and service portals for ${list}. Provider names stay blank until you record them.`;
}

export function utilityRefusalMessage(reason: UtilityRefusal): string {
  switch (reason) {
    case 'hidden':
      return 'That house is not on this desk.';
    case 'house':
      return 'Choose a house.';
    case 'kind':
      return 'That utility is not on this house.';
    case 'label':
      return 'Name the utility slot in a few words.';
    case 'amenity':
      return 'That service is not on this house.';
    case 'secret':
      return 'Remove phones, account numbers, passwords, and codes before saving.';
    case 'not_found':
      return 'That utility slot is not on this desk.';
    case 'starter':
      return 'Starter utility slots stay on the desk. You can delete a custom slot.';
    case 'unrecorded':
      return 'Record the provider before verifying.';
    case 'date':
      return 'The desk date is not a real calendar day.';
    case 'full':
      return 'The directory is full. Delete a custom slot first.';
    default: {
      const unreachable: never = reason;
      return unreachable;
    }
  }
}

function applyPatterns(input: string, sources: readonly string[]): string {
  let next = input;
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
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/^[,\s.;:|/\\]+/, '')
    .replace(/[,\s.;:|/\\]+$/, '')
    .trim();
  if (!/[A-Za-z0-9]/.test(flat)) return '';
  const cut = flat.slice(0, limit).trim();
  return /[A-Za-z0-9]/.test(cut) ? cut : '';
}

function patternHits(raw: string, sources: readonly string[]): boolean {
  return sources.some((source) => new RegExp(source, 'i').test(raw));
}

export function utilityTextHasSecret(raw: string): boolean {
  return patternHits(raw, SECRET_SOURCES);
}

function amenityClash(house: UtilityHouseId, text: string): boolean {
  return patternHits(text, AMENITY_SOURCES[house]);
}

function partnerClash(text: string): boolean {
  return patternHits(text, PARTNER_SOURCES);
}

/**
 * Strip passwords, PINs, SSNs, phones, long account numbers, dollar amounts,
 * door codes, partner-spend language, and wrong-house amenities.
 * Clean provider names and Bitwarden item labels stay.
 */
export function scrubUtilityField(value: unknown, limit = NOTE_LIMIT, house?: UtilityHouseId): string {
  if (typeof value !== 'string') return '';
  const sources = [...SECRET_SOURCES, ...PARTNER_SOURCES];
  if (house && isUtilityHouse(house)) sources.push(...AMENITY_SOURCES[house]);
  const cleaned = applyPatterns(value.replace(/[\u200B-\u200D\uFEFF]/g, ' '), sources);
  return tidyText(cleaned, limit);
}

function ageDays(fromIso: string, toIso: string): number | null {
  if (!isUtilityDate(fromIso) || !isUtilityDate(toIso)) return null;
  const from = Date.UTC(Number(fromIso.slice(0, 4)), Number(fromIso.slice(5, 7)) - 1, Number(fromIso.slice(8, 10)));
  const to = Date.UTC(Number(toIso.slice(0, 4)), Number(toIso.slice(5, 7)) - 1, Number(toIso.slice(8, 10)));
  return Math.round((to - from) / 86_400_000);
}

/** Blank provider is unrecorded. A recorded slot verified within 180 UTC days is verified. Older or undated checks are stale. */
export function evaluateUtilitySlot(
  slot: { providerName?: string | null; lastVerifiedIso?: string | null },
  todayIso?: string,
): UtilityStatus {
  const provider = typeof slot.providerName === 'string' ? slot.providerName.trim() : '';
  if (!provider) return 'unrecorded';
  const verified = typeof slot.lastVerifiedIso === 'string' ? slot.lastVerifiedIso : '';
  if (!isUtilityDate(verified)) return 'stale';
  const age = ageDays(verified, resolveUtilityToday(todayIso));
  if (age == null || age < 0 || age > VERIFY_WINDOW_DAYS) return 'stale';
  return 'verified';
}

function cloneSlot(slot: UtilitySlot): UtilitySlot {
  return { ...slot };
}

export function starterUtilityDirectory(): UtilityDirectory {
  return { version: UTILITY_VERSION, slots: STARTER_DEFS.map((starter) => blankFromStarter(starter)) };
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
  if (typeof value !== 'string' || !isUtilityDate(value)) return null;
  return value;
}

function cleanField(house: UtilityHouseId, value: unknown, limit: number): string {
  return scrubUtilityField(value, limit, house);
}

function fieldClashes(house: UtilityHouseId, value: unknown): boolean {
  if (typeof value !== 'string' || value.trim() === '') return false;
  return amenityClash(house, value) || partnerClash(value);
}

function sanitizeSlot(row: unknown): UtilitySlot | null {
  if (!isRecord(row)) return null;
  const rawId = typeof row.id === 'string' ? safeId(row.id) : '';
  const starterFromId = rawId ? STARTER_BY_ID.get(rawId) ?? null : null;
  const starterFromLink =
    typeof row.starterId === 'string' ? STARTER_BY_ID.get(safeId(row.starterId)) ?? null : null;
  const starter = starterFromId ?? starterFromLink;
  if (starter) {
    const providerName = cleanField(starter.house, row.providerName, PROVIDER_LIMIT);
    return {
      ...blankFromStarter(starter),
      providerName,
      portalRef: cleanField(starter.house, row.portalRef, PORTAL_LIMIT),
      bitwardenItemLabel: cleanField(starter.house, row.bitwardenItemLabel, VAULT_LABEL_LIMIT),
      notes: cleanField(starter.house, row.notes, NOTE_LIMIT),
      lastVerifiedIso: providerName ? readVerified(row.lastVerifiedIso) : null,
    };
  }
  if (!rawId) return null;
  if (typeof row.house !== 'string' || !isUtilityHouse(row.house)) return null;
  const house = row.house;
  if (typeof row.kind !== 'string' || !isUtilityKind(row.kind)) return null;
  if (!utilityKindsForHouse(house).includes(row.kind)) return null;
  const rawLabel = typeof row.label === 'string' ? row.label : '';
  if (fieldClashes(house, rawLabel)) return null;
  const label = cleanField(house, rawLabel, LABEL_LIMIT);
  if (label.length < 3) return null;
  const providerName = cleanField(house, row.providerName, PROVIDER_LIMIT);
  return {
    id: rawId,
    house,
    kind: row.kind,
    label,
    providerName,
    portalRef: cleanField(house, row.portalRef, PORTAL_LIMIT),
    bitwardenItemLabel: cleanField(house, row.bitwardenItemLabel, VAULT_LABEL_LIMIT),
    notes: cleanField(house, row.notes, NOTE_LIMIT),
    lastVerifiedIso: providerName ? readVerified(row.lastVerifiedIso) : null,
    starterId: null,
  };
}

function sanitizeDirectory(directory: UtilityDirectory | null | undefined): UtilityDirectory {
  const source = directory && Array.isArray(directory.slots) ? directory.slots : [];
  const starters = new Map<string, UtilitySlot>();
  const customs: UtilitySlot[] = [];
  const seenCustom = new Set<string>();
  for (const row of source) {
    const slot = sanitizeSlot(row);
    if (!slot) continue;
    if (slot.starterId) {
      if (!starters.has(slot.starterId)) starters.set(slot.starterId, slot);
      continue;
    }
    if (seenCustom.has(slot.id) || STARTER_BY_ID.has(slot.id)) continue;
    seenCustom.add(slot.id);
    customs.push(slot);
  }
  const slots: UtilitySlot[] = STARTER_DEFS.map((starter) => starters.get(starter.id) ?? blankFromStarter(starter));
  for (const custom of customs) {
    if (slots.length >= MAX_SLOTS) break;
    slots.push(custom);
  }
  slots.sort(compareSlots);
  return { version: UTILITY_VERSION, slots };
}

function compareSlots(a: UtilitySlot, b: UtilitySlot): number {
  const house = HOUSE_RANK[a.house] - HOUSE_RANK[b.house];
  if (house !== 0) return house;
  const kind = KIND_RANK[a.kind] - KIND_RANK[b.kind];
  if (kind !== 0) return kind;
  const aOrder = a.starterId ? STARTER_ORDER.get(a.starterId) ?? 1000 : 1000;
  const bOrder = b.starterId ? STARTER_ORDER.get(b.starterId) ?? 1000 : 1000;
  if (aOrder !== bOrder) return aOrder - bOrder;
  return a.label.localeCompare(b.label);
}

export function projectUtilityDirectory(directory: UtilityDirectory, opts?: UtilityOptions): UtilityDirectory {
  const clean = sanitizeDirectory(directory);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: UTILITY_VERSION,
    slots: clean.slots.filter((slot) => slot.house !== 'lindon').map(cloneSlot),
  };
}

function fail(directory: UtilityDirectory, reason: UtilityRefusal, opts?: UtilityOptions): UtilityWriteResult {
  return { ok: false, reason, directory: projectUtilityDirectory(directory, opts) };
}

function succeed(directory: UtilityDirectory, slot: UtilitySlot | null, opts?: UtilityOptions): UtilityWriteResult {
  const projected = projectUtilityDirectory(directory, opts);
  const visible = slot ? projected.slots.find((item) => item.id === slot.id) ?? null : null;
  return { ok: true, directory: projected, slot: visible ? cloneSlot(visible) : null };
}

function mintCustomId(slots: readonly UtilitySlot[]): string {
  const taken = new Set(slots.map((slot) => slot.id));
  let n = 1;
  let id = `custom-${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `custom-${n}`;
  }
  return id;
}

function requireToday(opts?: UtilityOptions): string | null {
  if (opts?.todayIso == null || opts.todayIso === '') return resolveUtilityToday();
  if (!isUtilityDate(opts.todayIso)) return null;
  return opts.todayIso;
}

function clashes(house: UtilityHouseId, value: unknown): boolean {
  return fieldClashes(house, value);
}

export function addCustomUtilitySlot(
  directory: UtilityDirectory,
  input: CustomUtilityInput,
  opts?: UtilityOptions,
): UtilityWriteResult {
  const current = sanitizeDirectory(directory);
  if (typeof input.house !== 'string' || !isUtilityHouse(input.house)) return fail(current, 'house', opts);
  const house = input.house;
  if (opts?.hideLindon === true && house === 'lindon') return fail(current, 'hidden', opts);
  if (typeof input.kind !== 'string' || !isUtilityKind(input.kind)) return fail(current, 'kind', opts);
  if (!utilityKindsForHouse(house).includes(input.kind)) return fail(current, 'kind', opts);
  const rawLabel = typeof input.label === 'string' ? input.label : '';
  if (clashes(house, rawLabel)) return fail(current, 'amenity', opts);
  const label = scrubUtilityField(rawLabel, LABEL_LIMIT, house);
  if (label.length < 3) return fail(current, utilityTextHasSecret(rawLabel) ? 'secret' : 'label', opts);
  const fields: Array<unknown> = [input.providerName, input.portalRef, input.bitwardenItemLabel, input.notes];
  if (fields.some((field) => clashes(house, field))) return fail(current, 'amenity', opts);
  if (current.slots.length >= MAX_SLOTS) return fail(current, 'full', opts);
  const providerName = scrubUtilityField(input.providerName, PROVIDER_LIMIT, house);
  const slot: UtilitySlot = {
    id: mintCustomId(current.slots),
    house,
    kind: input.kind,
    label,
    providerName,
    portalRef: scrubUtilityField(input.portalRef, PORTAL_LIMIT, house),
    bitwardenItemLabel: scrubUtilityField(input.bitwardenItemLabel, VAULT_LABEL_LIMIT, house),
    notes: scrubUtilityField(input.notes, NOTE_LIMIT, house),
    lastVerifiedIso: null,
    starterId: null,
  };
  return succeed({ version: UTILITY_VERSION, slots: [...current.slots, slot] }, slot, opts);
}

export function updateUtilitySlot(
  directory: UtilityDirectory,
  id: string,
  patch: UtilityPatch,
  opts?: UtilityOptions,
): UtilityWriteResult {
  const current = sanitizeDirectory(directory);
  const existing = current.slots.find((slot) => slot.id === id);
  if (!existing) return fail(current, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(current, 'hidden', opts);
  let label = existing.label;
  if (!existing.starterId && typeof patch.label === 'string') {
    if (clashes(existing.house, patch.label)) return fail(current, 'amenity', opts);
    const nextLabel = scrubUtilityField(patch.label, LABEL_LIMIT, existing.house);
    if (nextLabel.length < 3) return fail(current, utilityTextHasSecret(patch.label) ? 'secret' : 'label', opts);
    label = nextLabel;
  }
  const written: Array<[keyof UtilityPatch, number]> = [
    ['providerName', PROVIDER_LIMIT],
    ['portalRef', PORTAL_LIMIT],
    ['bitwardenItemLabel', VAULT_LABEL_LIMIT],
    ['notes', NOTE_LIMIT],
  ];
  if (written.some(([key]) => clashes(existing.house, patch[key]))) return fail(current, 'amenity', opts);
  const providerName =
    typeof patch.providerName === 'string'
      ? scrubUtilityField(patch.providerName, PROVIDER_LIMIT, existing.house)
      : existing.providerName;
  const portalRef =
    typeof patch.portalRef === 'string'
      ? scrubUtilityField(patch.portalRef, PORTAL_LIMIT, existing.house)
      : existing.portalRef;
  const bitwardenItemLabel =
    typeof patch.bitwardenItemLabel === 'string'
      ? scrubUtilityField(patch.bitwardenItemLabel, VAULT_LABEL_LIMIT, existing.house)
      : existing.bitwardenItemLabel;
  const notes =
    typeof patch.notes === 'string' ? scrubUtilityField(patch.notes, NOTE_LIMIT, existing.house) : existing.notes;
  const slot: UtilitySlot = {
    ...existing,
    label,
    providerName,
    portalRef,
    bitwardenItemLabel,
    notes,
    lastVerifiedIso: providerName ? existing.lastVerifiedIso : null,
  };
  const slots = current.slots.map((item) => (item.id === id ? slot : item));
  return succeed({ version: UTILITY_VERSION, slots }, slot, opts);
}

export function verifyUtilitySlot(directory: UtilityDirectory, id: string, opts?: UtilityOptions): UtilityWriteResult {
  const current = sanitizeDirectory(directory);
  const existing = current.slots.find((slot) => slot.id === id);
  if (!existing) return fail(current, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(current, 'hidden', opts);
  if (existing.providerName.trim() === '') return fail(current, 'unrecorded', opts);
  const today = requireToday(opts);
  if (!today) return fail(current, 'date', opts);
  const slot: UtilitySlot = { ...existing, lastVerifiedIso: today };
  const slots = current.slots.map((item) => (item.id === id ? slot : item));
  return succeed({ version: UTILITY_VERSION, slots }, slot, opts);
}

export function deleteCustomUtilitySlot(directory: UtilityDirectory, id: string, opts?: UtilityOptions): UtilityWriteResult {
  const current = sanitizeDirectory(directory);
  const existing = current.slots.find((slot) => slot.id === id);
  if (!existing) return fail(current, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(current, 'hidden', opts);
  if (existing.starterId) return fail(current, 'starter', opts);
  const slots = current.slots.filter((slot) => slot.id !== id);
  return succeed({ version: UTILITY_VERSION, slots }, existing, opts);
}

function slotInResetScope(
  slot: { house: UtilityHouseId; kind: UtilityKind },
  opts?: UtilityOptions & { house?: UtilityHouseId | 'all'; kind?: UtilityKind | 'all' },
): boolean {
  if (opts?.hideLindon === true && slot.house === 'lindon') return false;
  if (opts?.house && opts.house !== 'all' && slot.house !== opts.house) return false;
  if (opts?.kind && opts.kind !== 'all' && slot.kind !== opts.kind) return false;
  return true;
}

export function resetVisibleUtilities(
  directory: UtilityDirectory,
  opts?: UtilityOptions & { house?: UtilityHouseId | 'all'; kind?: UtilityKind | 'all' },
): UtilityDirectory {
  const current = sanitizeDirectory(directory);
  const blanks = STARTER_DEFS.filter((starter) => slotInResetScope(starter, opts)).map((starter) => blankFromStarter(starter));
  const seen = new Set(blanks.map((slot) => slot.id));
  const kept = current.slots.filter((slot) => {
    if (seen.has(slot.id)) return false;
    return !slotInResetScope(slot, opts);
  });
  return projectUtilityDirectory({ version: UTILITY_VERSION, slots: [...blanks, ...kept] }, opts);
}

function decorate(slot: UtilitySlot, today: string): ListedUtility {
  const status = evaluateUtilitySlot(slot, today);
  return {
    ...cloneSlot(slot),
    status,
    houseLabel: HOUSE_LABEL[slot.house],
    kindLabel: KIND_LABEL[slot.kind],
    statusLabel: STATUS_LABEL[status],
  };
}

export function listUtilitySlots(directory: UtilityDirectory | null | undefined, query: UtilityQuery = {}): ListedUtility[] {
  const today = resolveUtilityToday(query.todayIso);
  if (query.hideLindon === true && query.house === 'lindon') return [];
  const houseFilter = query.house && query.house !== 'all' ? query.house : null;
  if (houseFilter && !isUtilityHouse(houseFilter)) return [];
  const kindFilter = query.kind && query.kind !== 'all' ? query.kind : null;
  if (kindFilter && !isUtilityKind(kindFilter)) return [];
  const statusFilter = query.status && query.status !== 'all' ? query.status : null;
  if (statusFilter && !isUtilityStatus(statusFilter)) return [];
  return projectUtilityDirectory(directory ?? starterUtilityDirectory(), { hideLindon: query.hideLindon })
    .slots.filter((slot) => (houseFilter ? slot.house === houseFilter : true))
    .filter((slot) => (kindFilter ? slot.kind === kindFilter : true))
    .map((slot) => decorate(slot, today))
    .filter((slot) => (statusFilter ? slot.status === statusFilter : true))
    .sort(compareSlots);
}

export function summarizeUtilities(directory: UtilityDirectory, query: UtilityQuery = {}): UtilitySummary {
  const today = resolveUtilityToday(query.todayIso);
  const rows = listUtilitySlots(directory, { ...query, todayIso: today });
  return {
    asOf: today,
    partnerView: query.hideLindon === true,
    total: rows.length,
    verified: rows.filter((slot) => slot.status === 'verified').length,
    stale: rows.filter((slot) => slot.status === 'stale').length,
    unrecorded: rows.filter((slot) => slot.status === 'unrecorded').length,
  };
}

function dispatchHouses(query: UtilityQuery): UtilityHouseId[] {
  const visible = visibleUtilityHouses(query.hideLindon);
  if (query.house && query.house !== 'all' && isUtilityHouse(query.house) && visible.includes(query.house)) {
    return [query.house];
  }
  return visible;
}

export function formatUtilityDispatchText(directory: UtilityDirectory, query: UtilityQuery = {}): string {
  const today = resolveUtilityToday(query.todayIso);
  const houses = dispatchHouses(query);
  const slots = listUtilitySlots(directory, {
    hideLindon: query.hideLindon,
    todayIso: today,
    house: query.house,
    kind: query.kind,
    status: 'all',
  });
  const lines: string[] = [
    'Owner Utility Dispatch Card',
    `As of ${today}`,
    houses.map((house) => HOUSE_LABEL[house]).join(' · '),
    '',
    UTILITY_SECURITY_BANNER,
    '',
  ];
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    lines.push(utilityHouseBoundary(house, { hideLindon: query.hideLindon }));
    const group = slots.filter((slot) => slot.house === house);
    if (group.length === 0) lines.push('  No utility slots on this view.');
    for (const slot of group) {
      lines.push(`  ${slot.label} (${slot.kindLabel})`);
      lines.push(`    Provider: ${slot.providerName || 'unrecorded'}`);
      lines.push(`    Portal: ${slot.portalRef || 'unrecorded'}`);
      lines.push(`    Bitwarden: ${slot.bitwardenItemLabel || 'unrecorded'}`);
      if (slot.notes) lines.push(`    Notes: ${slot.notes}`);
      lines.push(`    Status: ${slot.statusLabel}`);
      if (slot.lastVerifiedIso) lines.push(`    Last verified: ${slot.lastVerifiedIso}`);
    }
    lines.push('');
  }
  const summary = summarizeUtilities(directory, {
    hideLindon: query.hideLindon,
    todayIso: today,
    house: query.house,
    kind: query.kind,
  });
  lines.push(
    `Slots ${summary.total}. Verified ${summary.verified}. Needs refresh ${summary.stale}. Unrecorded ${summary.unrecorded}.`,
  );
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Quote commas, quotes, and line breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeUtilityCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportUtilityCsv(directory: UtilityDirectory, query: UtilityQuery = {}): string {
  const lines = [escapeUtilityCsvCell(UTILITY_SECURITY_BANNER), CSV_HEADER.join(',')];
  for (const slot of listUtilitySlots(directory, query)) {
    const row = [
      slot.id,
      slot.house,
      slot.houseLabel,
      slot.kind,
      slot.kindLabel,
      slot.label,
      slot.providerName,
      slot.portalRef,
      slot.bitwardenItemLabel,
      slot.notes,
      slot.lastVerifiedIso ?? '',
      slot.status,
      slot.starterId ?? '',
    ];
    lines.push(row.map((cell) => escapeUtilityCsvCell(cell)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportUtilityJson(directory: UtilityDirectory, query: UtilityQuery = {}): string {
  const today = resolveUtilityToday(query.todayIso);
  const scope: UtilityQuery = { ...query, todayIso: today };
  const summary = summarizeUtilities(directory, scope);
  const houses = dispatchHouses(scope);
  const slots = listUtilitySlots(directory, scope).map((slot) => ({
    id: slot.id,
    house: slot.house,
    houseLabel: slot.houseLabel,
    kind: slot.kind,
    kindLabel: slot.kindLabel,
    label: slot.label,
    providerName: slot.providerName,
    portalRef: slot.portalRef,
    bitwardenItemLabel: slot.bitwardenItemLabel,
    notes: slot.notes,
    lastVerifiedIso: slot.lastVerifiedIso,
    status: slot.status,
    statusLabel: slot.statusLabel,
    starterId: slot.starterId,
  }));
  return `${JSON.stringify(
    {
      version: UTILITY_VERSION,
      asOf: today,
      partnerView: query.hideLindon === true,
      securityBanner: UTILITY_SECURITY_BANNER,
      summary: {
        total: summary.total,
        verified: summary.verified,
        stale: summary.stale,
        unrecorded: summary.unrecorded,
      },
      houses: houses.map((house) => ({
        house,
        label: HOUSE_LABEL[house],
        boundary: utilityHouseBoundary(house, { hideLindon: query.hideLindon }),
      })),
      slots,
    },
    null,
    2,
  )}\n`;
}

function parseStored(raw: string | null): UtilityDirectory | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== UTILITY_VERSION || !Array.isArray(parsed.slots)) return null;
    return sanitizeDirectory({ version: UTILITY_VERSION, slots: parsed.slots as UtilitySlot[] });
  } catch {
    return null;
  }
}

function rawLindonRows(raw: string): Record<string, unknown>[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== UTILITY_VERSION || !Array.isArray(parsed.slots)) return null;
    const rows: Record<string, unknown>[] = [];
    for (const row of parsed.slots) {
      if (isRecord(row) && row.house === 'lindon') rows.push({ ...row });
    }
    return rows;
  } catch {
    return null;
  }
}

function separateIds(visible: readonly UtilitySlot[], hidden: readonly Record<string, unknown>[]): UtilitySlot[] {
  const taken = new Set<string>();
  for (const row of hidden) {
    if (typeof row.id === 'string' && row.id) taken.add(row.id);
  }
  return visible.map((slot) => {
    if (!taken.has(slot.id)) {
      taken.add(slot.id);
      return slot;
    }
    let n = 2;
    let next = `${slot.id}-${n}`;
    while (taken.has(next)) {
      n += 1;
      next = `${slot.id}-${n}`;
    }
    taken.add(next);
    return { ...slot, id: next };
  });
}

export function loadUtilityDirectory(store: UtilityStore, opts?: UtilityOptions): UtilityDirectory {
  try {
    const raw = store.getItem(UTILITY_STORAGE_KEY);
    if (raw == null || raw.trim() === '') return projectUtilityDirectory(starterUtilityDirectory(), opts);
    const parsed = parseStored(raw);
    if (!parsed) return projectUtilityDirectory(starterUtilityDirectory(), opts);
    return projectUtilityDirectory(parsed, opts);
  } catch {
    return projectUtilityDirectory(starterUtilityDirectory(), opts);
  }
}

/**
 * Partner saves write River and Ranch only, then put the previous Lindon rows
 * back unchanged — including fields this desk does not model. Unreadable
 * storage is left alone so that session cannot wipe it.
 */
export function saveUtilityDirectory(store: UtilityStore, directory: UtilityDirectory, opts?: UtilityOptions): void {
  try {
    const hideLindon = opts?.hideLindon === true;
    const visible = sanitizeDirectory(directory).slots.filter((slot) => !(hideLindon && slot.house === 'lindon'));
    let slots: unknown[] = visible;
    if (hideLindon) {
      let raw: string | null = null;
      try {
        raw = store.getItem(UTILITY_STORAGE_KEY);
      } catch {
        return;
      }
      if (typeof raw === 'string' && raw.trim() !== '') {
        const kept = rawLindonRows(raw);
        if (!kept) return;
        slots = [...separateIds(visible, kept), ...kept];
      }
    }
    store.setItem(UTILITY_STORAGE_KEY, JSON.stringify({ version: UTILITY_VERSION, slots }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}
