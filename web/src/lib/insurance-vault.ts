/**
 * Owner property insurance, policy renewal, and vendor certificate desk.
 *
 * River — Provo Canyon River House. STR dwelling and liability, canyon river and runoff flood,
 * hot tub, barrel sauna, and three EV chargers, septic and snow-plow vendor certificate, and
 * cleaning vendor certificate. No fenced yard, pool table, or arcade.
 * Ranch — Utah Mountain Ranch. STR dwelling, detached casita, and liability, pergola hot tub
 * and game room (pool table and arcade), cleaning vendor certificate, and lawn and snow vendor
 * certificate. No barrel sauna, septic, EV charger, or riverfront.
 * Lindon — Lindon House. Dwelling and liability, stone fireplace, yard, and grill vendor
 * certificate, and cleaning vendor certificate. No hot tub, sauna, septic, EV charger, or game room.
 * Portfolio — shared umbrella and excess liability, and the host operations certificate checklist.
 * Rental coverage only.
 *
 * Starter rows leave carrier, policy reference, dates, notes, and agent contact blank.
 * Nothing here invents a policy number, a premium, a deductible, a claim, or an expiration.
 *
 * hideLindon drops the Lindon House from the desk, the counts, the alerts, and the exports.
 * A partner save leaves Lindon rows already in uml-insurance-vault-v1 untouched.
 *
 * Notes drop phone numbers, SSNs, account numbers, card numbers, door codes, network passwords,
 * and bearer tokens before they are stored or exported.
 */

export const INSURANCE_STORAGE_KEY = 'uml-insurance-vault-v1';
export const INSURANCE_VERSION = 1;
export const RENEWAL_WINDOW_DAYS = 45;
export const LABEL_LIMIT = 96;
export const CARRIER_LIMIT = 80;
export const POLICY_REF_LIMIT = 48;
export const NOTE_LIMIT = 360;
export const CONTACT_LIMIT = 120;
export const MAX_RECORDS = 80;

export const INSURANCE_HONESTY =
  'Verify binding endorsements, limits, and active COI status directly with your broker/carrier; this desk is a tracking log, not insurance advice.';

export const INSURANCE_HOUSES = ['river', 'ranch', 'lindon', 'portfolio'] as const;
export type InsuranceHouseId = (typeof INSURANCE_HOUSES)[number];

export const COVERAGE_SLOTS = [
  'str_dwelling',
  'liability_umbrella',
  'hot_tub_sauna_rider',
  'flood_canyon_runoff',
  'vendor_coi_cleaning',
  'vendor_coi_snow_plow',
  'vendor_coi_spa_service',
  'vendor_coi_contractor',
] as const;
export type CoverageSlot = (typeof COVERAGE_SLOTS)[number];

export const COVERAGE_KINDS = ['policy', 'vendor_coi'] as const;
export type CoverageKind = (typeof COVERAGE_KINDS)[number];

export const COVERAGE_STATUSES = ['unrecorded', 'expired', 'expiring_soon', 'active'] as const;
export type CoverageStatus = (typeof COVERAGE_STATUSES)[number];

export const HOUSE_LABEL: Record<InsuranceHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  portfolio: 'Portfolio',
};

export const HOUSE_SHORT: Record<InsuranceHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
  portfolio: 'Portfolio',
};

export const SLOT_LABEL: Record<CoverageSlot, string> = {
  str_dwelling: 'Dwelling and liability',
  liability_umbrella: 'Umbrella and excess liability',
  hot_tub_sauna_rider: 'Amenity rider',
  flood_canyon_runoff: 'Flood and runoff',
  vendor_coi_cleaning: 'Cleaning vendor COI',
  vendor_coi_snow_plow: 'Snow and grounds vendor COI',
  vendor_coi_spa_service: 'Spa service vendor COI',
  vendor_coi_contractor: 'Contractor vendor COI',
};

export const KIND_LABEL: Record<CoverageKind, string> = {
  policy: 'Policy',
  vendor_coi: 'Vendor COI',
};

export const STATUS_LABEL: Record<CoverageStatus, string> = {
  unrecorded: 'Unrecorded',
  expired: 'Expired',
  expiring_soon: 'Expiring soon',
  active: 'Active',
};

const HOUSE_BOUNDARY: Record<InsuranceHouseId, string> = {
  river:
    'Provo Canyon River House. STR dwelling and liability, canyon river and runoff flood, hot tub, barrel sauna, and three EV chargers rider, septic and snow-plow vendor certificate, and cleaning vendor certificate.',
  ranch:
    'Utah Mountain Ranch. STR dwelling, detached casita, and liability, pergola hot tub and game room with a pool table and arcade, cleaning vendor certificate, and lawn and snow vendor certificate.',
  lindon:
    'Lindon House. Dwelling and liability, stone fireplace, yard, and grill vendor certificate, and cleaning vendor certificate.',
  portfolio:
    'Portfolio. Shared umbrella and excess liability, and a host operations certificate checklist for rental coverage.',
};

const HOUSE_RANK: Record<InsuranceHouseId, number> = { river: 0, ranch: 1, lindon: 2, portfolio: 3 };

const SLOTS_BY_HOUSE: Record<InsuranceHouseId, readonly CoverageSlot[]> = {
  river: [
    'str_dwelling',
    'flood_canyon_runoff',
    'hot_tub_sauna_rider',
    'vendor_coi_cleaning',
    'vendor_coi_snow_plow',
    'vendor_coi_spa_service',
    'vendor_coi_contractor',
  ],
  ranch: [
    'str_dwelling',
    'hot_tub_sauna_rider',
    'vendor_coi_cleaning',
    'vendor_coi_snow_plow',
    'vendor_coi_spa_service',
    'vendor_coi_contractor',
  ],
  lindon: ['str_dwelling', 'vendor_coi_cleaning', 'vendor_coi_contractor'],
  portfolio: ['liability_umbrella', 'vendor_coi_contractor'],
};

const AMENITY_BAN: Record<InsuranceHouseId, readonly RegExp[]> = {
  river: [/\bfenced\s+yards?\b/i, /\bpool\s+tables?\b/i, /\barcades?\b/i],
  ranch: [
    /\bsaunas?\b/i,
    /\bseptics?\b/i,
    /\bev\s+chargers?\b/i,
    /\belectric\s+vehicle\s+chargers?\b/i,
    /\briverfront\b/i,
    /\briver\s+frontage\b/i,
    /\bcanyon\s+rivers?\b/i,
  ],
  lindon: [
    /\bhot\s+tubs?\b/i,
    /\bsaunas?\b/i,
    /\bseptics?\b/i,
    /\bev\s+chargers?\b/i,
    /\belectric\s+vehicle\s+chargers?\b/i,
    /\bgame\s+rooms?\b/i,
    /\bpool\s+tables?\b/i,
    /\barcades?\b/i,
  ],
  portfolio: [],
};

const PARTNER_LEDGER = [
  /\bconstruction\s+partners?\b/i,
  /\bpartner\s+contributions?\b/i,
  /\bpartner\s+spends?\b/i,
];

const ISO_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const DAY_MS = 86_400_000;

export type InsuranceStarter = {
  id: string;
  house: InsuranceHouseId;
  slot: CoverageSlot;
  label: string;
};

export type InsuranceRecord = {
  id: string;
  house: InsuranceHouseId;
  slot: CoverageSlot;
  kind: CoverageKind;
  label: string;
  carrier: string;
  policyRef: string;
  effectiveDate: string;
  renewalDate: string;
  coverageNote: string;
  agentContact: string;
  starterId: string | null;
  updatedAt: string;
};

export type InsuranceVault = {
  version: typeof INSURANCE_VERSION;
  records: InsuranceRecord[];
};

export type InsuranceOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type InsuranceQuery = InsuranceOptions & {
  house?: InsuranceHouseId | 'all';
  kind?: CoverageKind | 'all';
  status?: CoverageStatus | 'all';
};

export type InsuranceRefusal =
  | 'hidden'
  | 'house'
  | 'slot'
  | 'label'
  | 'amenity'
  | 'secret'
  | 'not_found'
  | 'starter'
  | 'date'
  | 'full';

export type InsuranceWriteResult =
  | { ok: true; vault: InsuranceVault; record: InsuranceRecord | null }
  | { ok: false; reason: InsuranceRefusal; vault: InsuranceVault };

export type InsuranceDraft = {
  house: string;
  slot: string;
  label: string;
  carrier?: string;
  policyRef?: string;
  effectiveDate?: string;
  renewalDate?: string;
  coverageNote?: string;
  agentContact?: string;
};

export type InsurancePatch = {
  label?: string;
  carrier?: string;
  policyRef?: string;
  effectiveDate?: string;
  renewalDate?: string;
  coverageNote?: string;
  agentContact?: string;
};

export type CoverageMath = {
  status: CoverageStatus;
  daysUntilRenewal: number | null;
};

export type ListedCoverage = InsuranceRecord & {
  status: CoverageStatus;
  daysUntilRenewal: number | null;
  houseLabel: string;
  slotLabel: string;
  kindLabel: string;
  statusLabel: string;
};

export type InsuranceSummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  active: number;
  expiringSoon: number;
  expired: number;
  unrecorded: number;
};

export type InsuranceStore = Pick<Storage, 'getItem' | 'setItem'>;

const STARTERS: readonly InsuranceStarter[] = [
  { id: 'river-str-dwelling', house: 'river', slot: 'str_dwelling', label: 'STR dwelling and liability' },
  { id: 'river-flood', house: 'river', slot: 'flood_canyon_runoff', label: 'Canyon river and runoff flood' },
  {
    id: 'river-amenity-rider',
    house: 'river',
    slot: 'hot_tub_sauna_rider',
    label: 'Hot tub, barrel sauna, and three EV chargers rider',
  },
  { id: 'river-snow-septic-coi', house: 'river', slot: 'vendor_coi_snow_plow', label: 'Septic and snow-plow vendor COI' },
  { id: 'river-cleaning-coi', house: 'river', slot: 'vendor_coi_cleaning', label: 'Cleaning vendor COI' },
  {
    id: 'ranch-str-dwelling',
    house: 'ranch',
    slot: 'str_dwelling',
    label: 'STR dwelling, detached casita, and liability',
  },
  {
    id: 'ranch-amenity-rider',
    house: 'ranch',
    slot: 'hot_tub_sauna_rider',
    label: 'Pergola hot tub and game room rider (pool table and arcade)',
  },
  { id: 'ranch-cleaning-coi', house: 'ranch', slot: 'vendor_coi_cleaning', label: 'Cleaning vendor COI' },
  { id: 'ranch-lawn-snow-coi', house: 'ranch', slot: 'vendor_coi_snow_plow', label: 'Lawn and snow vendor COI' },
  { id: 'lindon-dwelling', house: 'lindon', slot: 'str_dwelling', label: 'Dwelling and liability' },
  {
    id: 'lindon-yard-coi',
    house: 'lindon',
    slot: 'vendor_coi_contractor',
    label: 'Stone fireplace, yard, and grill vendor COI',
  },
  { id: 'lindon-cleaning-coi', house: 'lindon', slot: 'vendor_coi_cleaning', label: 'Cleaning vendor COI' },
  {
    id: 'portfolio-umbrella',
    house: 'portfolio',
    slot: 'liability_umbrella',
    label: 'Shared umbrella and excess liability',
  },
  {
    id: 'portfolio-host-coi',
    house: 'portfolio',
    slot: 'vendor_coi_contractor',
    label: 'Host operations COI checklist',
  },
];

const STARTER_BY_ID = new Map(STARTERS.map((starter) => [starter.id, starter]));
const STARTER_ORDER = new Map(STARTERS.map((starter, index) => [starter.id, index]));

const CSV_HEADER = [
  'id',
  'house',
  'house_label',
  'slot',
  'slot_label',
  'kind',
  'kind_label',
  'label',
  'carrier',
  'policy_ref',
  'effective_date',
  'renewal_date',
  'status',
  'days_until_renewal',
  'coverage_note',
  'agent_contact',
  'starter_id',
  'notice',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isInsuranceHouse(value: string): value is InsuranceHouseId {
  return (INSURANCE_HOUSES as readonly string[]).includes(value);
}

export function isCoverageSlot(value: string): value is CoverageSlot {
  return (COVERAGE_SLOTS as readonly string[]).includes(value);
}

export function isCoverageKind(value: string): value is CoverageKind {
  return (COVERAGE_KINDS as readonly string[]).includes(value);
}

export function isCoverageStatus(value: string): value is CoverageStatus {
  return (COVERAGE_STATUSES as readonly string[]).includes(value);
}

export function isInsuranceDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (!Number.isInteger(year) || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function resolveInsuranceToday(todayIso?: string): string {
  if (todayIso && isInsuranceDate(todayIso)) return todayIso;
  const now = new Date();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${now.getUTCFullYear()}-${month}-${day}`;
}

export function kindForSlot(slot: CoverageSlot): CoverageKind {
  return slot.startsWith('vendor_coi_') ? 'vendor_coi' : 'policy';
}

export function visibleInsuranceHouses(hideLindon?: boolean): InsuranceHouseId[] {
  if (hideLindon === true) return ['river', 'ranch', 'portfolio'];
  return [...INSURANCE_HOUSES];
}

export function slotsForHouse(house: InsuranceHouseId): CoverageSlot[] {
  return [...SLOTS_BY_HOUSE[house]];
}

export function insuranceHouseBoundary(house: InsuranceHouseId): string {
  return HOUSE_BOUNDARY[house];
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

export function insuranceDeskLead(hideLindon?: boolean): string {
  const names = visibleInsuranceHouses(hideLindon).map((house) => HOUSE_LABEL[house]);
  return `Property insurance, policy renewals, and vendor certificates for ${joinNames(names)}. Carrier, policy reference, and dates stay blank until you record them.`;
}

export function insuranceRefusalMessage(reason: InsuranceRefusal): string {
  switch (reason) {
    case 'hidden':
      return 'That house is not on this desk.';
    case 'house':
      return 'Choose a house.';
    case 'slot':
      return 'Choose a coverage slot for this house.';
    case 'label':
      return 'Name the policy or certificate in a few words.';
    case 'amenity':
      return 'That coverage does not belong on this house.';
    case 'secret':
      return 'Remove phone numbers, account numbers, codes, and tokens before saving.';
    case 'not_found':
      return 'That row is not on this desk.';
    case 'starter':
      return 'Starter rows stay on the desk. You can delete a custom row.';
    case 'date':
      return 'Use a real calendar day, written as YYYY-MM-DD.';
    case 'full':
      return 'The desk is full. Delete a custom row first.';
    default: {
      const unreachable: never = reason;
      return unreachable;
    }
  }
}

export function insuranceStarters(opts?: { hideLindon?: boolean; house?: InsuranceHouseId | 'all' }): InsuranceStarter[] {
  return STARTERS.filter((starter) => {
    if (opts?.hideLindon === true && starter.house === 'lindon') return false;
    if (opts?.house && opts.house !== 'all' && starter.house !== opts.house) return false;
    return true;
  }).map((starter) => ({ ...starter }));
}

function secretPatterns(): RegExp[] {
  return [
    /(?:\+?1[-.\s]*)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\b(?:801|385|435)-\d*/gi,
    /\b\d{3}-\d{2}-\d{4}\b/g,
    /\b\d{4}(?:[ -]\d{4}){2,3}\b/g,
    /\b\d{13,19}\b/g,
    /\b(?:routing|aba|rtn)\s*(?:number|no\.?|#|:)?\s*\d{9}\b/gi,
    /\b(?:bank\s+)?(?:account|acct)\s*(?:number|no\.?|#|:)?\s*\d{6,17}\b/gi,
    /\b(?:wi-?fi|wifi|wireless)\s*(?:network\s+)?(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:door|lock|gate|entry|lockbox|garage|access|keypad|alarm)\s*(?:codes?|pins?|combinations?|combos?)\s*(?:is|of|:|=|was)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9#*]{1,32}/gi,
    /\b(?:door|lock|gate|entry|lockbox|garage|access|keypad|alarm)\s*(?:codes?|pins?)\b/gi,
    /\bBearer\s+\S+/gi,
    /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
  ];
}

export function insuranceTextHasSecret(raw: string): boolean {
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

/** Strip phones, SSNs, account and card numbers, door codes, Wi-Fi passwords, and bearer tokens. */
export function scrubInsuranceText(raw: string, limit = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let next = raw.replace(/[\u200B-\u200D\uFEFF]/g, ' ');
  for (let pass = 0; pass < 4; pass += 1) {
    const before = next;
    for (const pattern of secretPatterns()) next = next.replace(pattern, ' ');
    if (next === before) break;
  }
  const tidy = tidyText(next, limit);
  if (insuranceTextHasSecret(tidy)) return '';
  return tidy;
}

function amenityClash(house: InsuranceHouseId, text: string): boolean {
  if (PARTNER_LEDGER.some((pattern) => pattern.test(text))) return true;
  return AMENITY_BAN[house].some((pattern) => pattern.test(text));
}

function utcDayNumber(iso: string): number | null {
  if (!isInsuranceDate(iso)) return null;
  return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}

export function addOneYear(iso: string): string | null {
  if (!isInsuranceDate(iso)) return null;
  const year = Number(iso.slice(0, 4)) + 1;
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const clamped = Math.min(day, last);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

export function computeCoverageStatus(
  record: { carrier?: string | null; renewalDate?: string | null },
  todayIso?: string,
): CoverageMath {
  const today = resolveInsuranceToday(todayIso);
  const carrier = typeof record.carrier === 'string' ? record.carrier.trim() : '';
  const renewal = typeof record.renewalDate === 'string' ? record.renewalDate.trim() : '';
  const renewUtc = utcDayNumber(renewal);
  const todayUtc = utcDayNumber(today);
  const days = renewUtc == null || todayUtc == null ? null : Math.round((renewUtc - todayUtc) / DAY_MS);
  if (!carrier || days === null) return { status: 'unrecorded', daysUntilRenewal: days };
  if (days < 0) return { status: 'expired', daysUntilRenewal: days };
  if (days <= RENEWAL_WINDOW_DAYS) return { status: 'expiring_soon', daysUntilRenewal: days };
  return { status: 'active', daysUntilRenewal: days };
}

function blankFromStarter(starter: InsuranceStarter): InsuranceRecord {
  return {
    id: starter.id,
    house: starter.house,
    slot: starter.slot,
    kind: kindForSlot(starter.slot),
    label: starter.label,
    carrier: '',
    policyRef: '',
    effectiveDate: '',
    renewalDate: '',
    coverageNote: '',
    agentContact: '',
    starterId: starter.id,
    updatedAt: '',
  };
}

export function starterInsuranceVault(): InsuranceVault {
  return { version: INSURANCE_VERSION, records: STARTERS.map(blankFromStarter) };
}

function cloneRecord(row: InsuranceRecord): InsuranceRecord {
  return { ...row };
}

function safeId(value: string): string {
  const id = value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)) return '';
  return id;
}

function readDate(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return isInsuranceDate(trimmed) ? trimmed : '';
}

function readStamp(value: unknown): string {
  if (typeof value !== 'string' || !ISO_STAMP.test(value)) return '';
  return value;
}

function slotAllowed(house: InsuranceHouseId, slot: string): slot is CoverageSlot {
  return (SLOTS_BY_HOUSE[house] as readonly string[]).includes(slot);
}

function scrubField(value: unknown, limit: number): string {
  if (typeof value !== 'string') return '';
  return scrubInsuranceText(value, limit);
}

function sanitizeRecord(row: unknown): InsuranceRecord | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter =
    STARTER_BY_ID.get(safeId(row.id)) ??
    (typeof row.starterId === 'string' ? STARTER_BY_ID.get(safeId(row.starterId)) : undefined);
  if (starter) {
    return {
      ...blankFromStarter(starter),
      carrier: scrubField(row.carrier, CARRIER_LIMIT),
      policyRef: scrubField(row.policyRef, POLICY_REF_LIMIT),
      effectiveDate: readDate(row.effectiveDate),
      renewalDate: readDate(row.renewalDate),
      coverageNote: blankIfClash(starter.house, scrubField(row.coverageNote, NOTE_LIMIT)),
      agentContact: blankIfClash(starter.house, scrubField(row.agentContact, CONTACT_LIMIT)),
      updatedAt: readStamp(row.updatedAt),
    };
  }
  const id = safeId(row.id);
  if (!id) return null;
  if (typeof row.house !== 'string' || !isInsuranceHouse(row.house)) return null;
  const house = row.house;
  if (typeof row.slot !== 'string' || !slotAllowed(house, row.slot)) return null;
  const label = scrubField(row.label, LABEL_LIMIT);
  if (label.length < 3 || amenityClash(house, label)) return null;
  const carrier = blankIfClash(house, scrubField(row.carrier, CARRIER_LIMIT));
  const policyRef = blankIfClash(house, scrubField(row.policyRef, POLICY_REF_LIMIT));
  const coverageNote = blankIfClash(house, scrubField(row.coverageNote, NOTE_LIMIT));
  const agentContact = blankIfClash(house, scrubField(row.agentContact, CONTACT_LIMIT));
  return {
    id,
    house,
    slot: row.slot,
    kind: kindForSlot(row.slot),
    label,
    carrier,
    policyRef,
    effectiveDate: readDate(row.effectiveDate),
    renewalDate: readDate(row.renewalDate),
    coverageNote,
    agentContact,
    starterId: null,
    updatedAt: readStamp(row.updatedAt),
  };
}

function blankIfClash(house: InsuranceHouseId, text: string): string {
  if (!text || amenityClash(house, text)) return '';
  return text;
}

function sanitizeVault(vault: InsuranceVault): InsuranceVault {
  const source = Array.isArray(vault?.records) ? vault.records : [];
  const records: InsuranceRecord[] = [];
  const seen = new Set<string>();
  for (const row of source) {
    const record = sanitizeRecord(row);
    if (!record || seen.has(record.id)) continue;
    seen.add(record.id);
    records.push(record);
    if (records.length >= MAX_RECORDS) break;
  }
  return mergeMissingStarters({ version: INSURANCE_VERSION, records });
}

function mergeMissingStarters(vault: InsuranceVault): InsuranceVault {
  const present = new Set(vault.records.map((row) => row.starterId).filter((id): id is string => Boolean(id)));
  const missing = STARTERS.filter((starter) => !present.has(starter.id)).map(blankFromStarter);
  if (missing.length === 0) return vault;
  return { version: INSURANCE_VERSION, records: [...vault.records, ...missing].slice(0, MAX_RECORDS) };
}

export function projectInsuranceVault(vault: InsuranceVault, opts?: InsuranceOptions): InsuranceVault {
  const clean = sanitizeVault(vault);
  if (opts?.hideLindon !== true) return { version: INSURANCE_VERSION, records: clean.records.map(cloneRecord) };
  return {
    version: INSURANCE_VERSION,
    records: clean.records.filter((row) => row.house !== 'lindon').map(cloneRecord),
  };
}

function fail(vault: InsuranceVault, reason: InsuranceRefusal, opts?: InsuranceOptions): InsuranceWriteResult {
  return { ok: false, reason, vault: projectInsuranceVault(vault, opts) };
}

function succeed(vault: InsuranceVault, record: InsuranceRecord | null, opts?: InsuranceOptions): InsuranceWriteResult {
  const projected = projectInsuranceVault(vault, opts);
  const visible = record ? projected.records.find((row) => row.id === record.id) ?? null : null;
  return { ok: true, vault: projected, record: visible ? cloneRecord(visible) : null };
}

function mintCustomId(records: readonly InsuranceRecord[]): string {
  const taken = new Set(records.map((row) => row.id));
  let n = 1;
  let id = `custom-${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `custom-${n}`;
  }
  return id;
}

function nowStamp(): string {
  return new Date().toISOString();
}

type TextResult = { ok: true; text: string } | { ok: false; reason: 'amenity' | 'secret' };

function cleanOwnedText(house: InsuranceHouseId, value: string, limit: number): TextResult {
  if (amenityClash(house, value)) return { ok: false, reason: 'amenity' };
  const text = scrubInsuranceText(value, limit);
  if (amenityClash(house, text)) return { ok: false, reason: 'amenity' };
  return { ok: true, text };
}

function cleanDate(value: string): { ok: true; date: string } | { ok: false } {
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, date: '' };
  if (!isInsuranceDate(trimmed)) return { ok: false };
  return { ok: true, date: trimmed };
}

export function addInsuranceRecord(
  vault: InsuranceVault,
  input: InsuranceDraft,
  opts?: InsuranceOptions,
): InsuranceWriteResult {
  const current = sanitizeVault(vault);
  if (typeof input.house !== 'string' || !isInsuranceHouse(input.house)) return fail(current, 'house', opts);
  const house = input.house;
  if (opts?.hideLindon === true && house === 'lindon') return fail(current, 'hidden', opts);
  if (typeof input.slot !== 'string' || !slotAllowed(house, input.slot)) return fail(current, 'slot', opts);
  const rawLabel = typeof input.label === 'string' ? input.label : '';
  const labelResult = cleanOwnedText(house, rawLabel, LABEL_LIMIT);
  if (!labelResult.ok) return fail(current, labelResult.reason, opts);
  if (labelResult.text.length < 3) return fail(current, insuranceTextHasSecret(rawLabel) ? 'secret' : 'label', opts);
  const carrier = cleanOwnedText(house, input.carrier ?? '', CARRIER_LIMIT);
  if (!carrier.ok) return fail(current, carrier.reason, opts);
  const policyRef = cleanOwnedText(house, input.policyRef ?? '', POLICY_REF_LIMIT);
  if (!policyRef.ok) return fail(current, policyRef.reason, opts);
  const coverageNote = cleanOwnedText(house, input.coverageNote ?? '', NOTE_LIMIT);
  if (!coverageNote.ok) return fail(current, coverageNote.reason, opts);
  const agentContact = cleanOwnedText(house, input.agentContact ?? '', CONTACT_LIMIT);
  if (!agentContact.ok) return fail(current, agentContact.reason, opts);
  const effective = cleanDate(input.effectiveDate ?? '');
  if (!effective.ok) return fail(current, 'date', opts);
  const renewal = cleanDate(input.renewalDate ?? '');
  if (!renewal.ok) return fail(current, 'date', opts);
  if (current.records.length >= MAX_RECORDS) return fail(current, 'full', opts);
  const record: InsuranceRecord = {
    id: mintCustomId(current.records),
    house,
    slot: input.slot,
    kind: kindForSlot(input.slot),
    label: labelResult.text,
    carrier: carrier.text,
    policyRef: policyRef.text,
    effectiveDate: effective.date,
    renewalDate: renewal.date,
    coverageNote: coverageNote.text,
    agentContact: agentContact.text,
    starterId: null,
    updatedAt: nowStamp(),
  };
  return succeed({ version: INSURANCE_VERSION, records: [...current.records, record] }, record, opts);
}

export function updateInsuranceRecord(
  vault: InsuranceVault,
  id: string,
  patch: InsurancePatch,
  opts?: InsuranceOptions,
): InsuranceWriteResult {
  const current = sanitizeVault(vault);
  const existing = current.records.find((row) => row.id === id);
  if (!existing) return fail(current, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(current, 'hidden', opts);
  let label = existing.label;
  if (!existing.starterId && typeof patch.label === 'string') {
    const next = cleanOwnedText(existing.house, patch.label, LABEL_LIMIT);
    if (!next.ok) return fail(current, next.reason, opts);
    if (next.text.length < 3) return fail(current, insuranceTextHasSecret(patch.label) ? 'secret' : 'label', opts);
    label = next.text;
  }
  let carrier = existing.carrier;
  if (typeof patch.carrier === 'string') {
    const next = cleanOwnedText(existing.house, patch.carrier, CARRIER_LIMIT);
    if (!next.ok) return fail(current, next.reason, opts);
    carrier = next.text;
  }
  let policyRef = existing.policyRef;
  if (typeof patch.policyRef === 'string') {
    const next = cleanOwnedText(existing.house, patch.policyRef, POLICY_REF_LIMIT);
    if (!next.ok) return fail(current, next.reason, opts);
    policyRef = next.text;
  }
  let coverageNote = existing.coverageNote;
  if (typeof patch.coverageNote === 'string') {
    const next = cleanOwnedText(existing.house, patch.coverageNote, NOTE_LIMIT);
    if (!next.ok) return fail(current, next.reason, opts);
    coverageNote = next.text;
  }
  let agentContact = existing.agentContact;
  if (typeof patch.agentContact === 'string') {
    const next = cleanOwnedText(existing.house, patch.agentContact, CONTACT_LIMIT);
    if (!next.ok) return fail(current, next.reason, opts);
    agentContact = next.text;
  }
  let effectiveDate = existing.effectiveDate;
  if (typeof patch.effectiveDate === 'string') {
    const next = cleanDate(patch.effectiveDate);
    if (!next.ok) return fail(current, 'date', opts);
    effectiveDate = next.date;
  }
  let renewalDate = existing.renewalDate;
  if (typeof patch.renewalDate === 'string') {
    const next = cleanDate(patch.renewalDate);
    if (!next.ok) return fail(current, 'date', opts);
    renewalDate = next.date;
  }
  const record: InsuranceRecord = {
    ...existing,
    label,
    carrier,
    policyRef,
    effectiveDate,
    renewalDate,
    coverageNote,
    agentContact,
    updatedAt: nowStamp(),
  };
  const records = current.records.map((row) => (row.id === id ? record : row));
  return succeed({ version: INSURANCE_VERSION, records }, record, opts);
}

export function renewInsuranceRecord(vault: InsuranceVault, id: string, opts?: InsuranceOptions): InsuranceWriteResult {
  const current = sanitizeVault(vault);
  const existing = current.records.find((row) => row.id === id);
  if (!existing) return fail(current, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(current, 'hidden', opts);
  const renewalDate = addOneYear(existing.renewalDate);
  if (!renewalDate) return fail(current, 'date', opts);
  const record: InsuranceRecord = { ...existing, renewalDate, updatedAt: nowStamp() };
  const records = current.records.map((row) => (row.id === id ? record : row));
  return succeed({ version: INSURANCE_VERSION, records }, record, opts);
}

export function deleteInsuranceRecord(vault: InsuranceVault, id: string, opts?: InsuranceOptions): InsuranceWriteResult {
  const current = sanitizeVault(vault);
  const existing = current.records.find((row) => row.id === id);
  if (!existing) return fail(current, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(current, 'hidden', opts);
  if (existing.starterId) return fail(current, 'starter', opts);
  const records = current.records.filter((row) => row.id !== id);
  return succeed({ version: INSURANCE_VERSION, records }, existing, opts);
}

export function resetVisibleInsurance(vault: InsuranceVault, opts?: InsuranceOptions): InsuranceVault {
  const current = sanitizeVault(vault);
  const hidden = opts?.hideLindon === true ? current.records.filter((row) => row.house === 'lindon') : [];
  const starters = starterInsuranceVault().records.filter((row) => !(opts?.hideLindon === true && row.house === 'lindon'));
  const records: InsuranceRecord[] = [];
  const seen = new Set<string>();
  for (const row of [...starters, ...hidden]) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    records.push(cloneRecord(row));
  }
  return projectInsuranceVault({ version: INSURANCE_VERSION, records }, opts);
}

function decorate(row: InsuranceRecord, today: string): ListedCoverage {
  const math = computeCoverageStatus(row, today);
  return {
    ...cloneRecord(row),
    status: math.status,
    daysUntilRenewal: math.daysUntilRenewal,
    houseLabel: HOUSE_LABEL[row.house],
    slotLabel: SLOT_LABEL[row.slot],
    kindLabel: KIND_LABEL[row.kind],
    statusLabel: STATUS_LABEL[math.status],
  };
}

function compareListed(a: ListedCoverage, b: ListedCoverage): number {
  const house = HOUSE_RANK[a.house] - HOUSE_RANK[b.house];
  if (house !== 0) return house;
  const aOrder = a.starterId ? STARTER_ORDER.get(a.starterId) ?? 1000 : 1000;
  const bOrder = b.starterId ? STARTER_ORDER.get(b.starterId) ?? 1000 : 1000;
  if (aOrder !== bOrder) return aOrder - bOrder;
  return a.label.localeCompare(b.label);
}

export function listInsurance(vault: InsuranceVault, query: InsuranceQuery = {}): ListedCoverage[] {
  const today = resolveInsuranceToday(query.todayIso);
  if (query.hideLindon === true && query.house === 'lindon') return [];
  const houseFilter = query.house && query.house !== 'all' ? query.house : null;
  if (houseFilter && !isInsuranceHouse(houseFilter)) return [];
  const kindFilter = query.kind && query.kind !== 'all' ? query.kind : null;
  if (kindFilter && !isCoverageKind(kindFilter)) return [];
  const statusFilter = query.status && query.status !== 'all' ? query.status : null;
  if (statusFilter && !isCoverageStatus(statusFilter)) return [];
  return projectInsuranceVault(vault, { hideLindon: query.hideLindon })
    .records.filter((row) => (houseFilter ? row.house === houseFilter : true))
    .filter((row) => (kindFilter ? row.kind === kindFilter : true))
    .map((row) => decorate(row, today))
    .filter((row) => (statusFilter ? row.status === statusFilter : true))
    .sort(compareListed);
}

export function listRenewalAlerts(vault: InsuranceVault, opts?: InsuranceOptions): ListedCoverage[] {
  return listInsurance(vault, { hideLindon: opts?.hideLindon, todayIso: opts?.todayIso }).filter(
    (row) => row.status === 'expiring_soon' || row.status === 'expired',
  );
}

export function summarizeInsurance(vault: InsuranceVault, query: InsuranceQuery = {}): InsuranceSummary {
  const today = resolveInsuranceToday(query.todayIso);
  const rows = listInsurance(vault, { hideLindon: query.hideLindon, todayIso: today });
  return {
    asOf: today,
    partnerView: query.hideLindon === true,
    total: rows.length,
    active: rows.filter((row) => row.status === 'active').length,
    expiringSoon: rows.filter((row) => row.status === 'expiring_soon').length,
    expired: rows.filter((row) => row.status === 'expired').length,
    unrecorded: rows.filter((row) => row.status === 'unrecorded').length,
  };
}

function binderHouses(query: InsuranceQuery): InsuranceHouseId[] {
  const visible = visibleInsuranceHouses(query.hideLindon);
  if (query.house && query.house !== 'all' && isInsuranceHouse(query.house) && visible.includes(query.house)) {
    return [query.house];
  }
  return visible;
}

export function formatInsuranceBinderText(vault: InsuranceVault, query: InsuranceQuery = {}): string {
  const today = resolveInsuranceToday(query.todayIso);
  const houses = binderHouses(query);
  const rows = listInsurance(vault, { hideLindon: query.hideLindon, todayIso: today, house: query.house });
  const alerts = rows.filter((row) => row.status === 'expiring_soon' || row.status === 'expired');
  const lines: string[] = [
    'Insurance and COI binder',
    `As of ${today}`,
    houses.map((house) => HOUSE_LABEL[house]).join(' · '),
    '',
    'Carrier, policy reference, and dates stay blank until you record them from the documents.',
    '',
  ];
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    lines.push(insuranceHouseBoundary(house));
    const group = rows.filter((row) => row.house === house);
    if (group.length === 0) lines.push('  No policies or certificates on this view.');
    for (const row of group) {
      const days = row.daysUntilRenewal === null ? 'n/a' : String(row.daysUntilRenewal);
      lines.push(`  ${row.label} (${row.kindLabel})`);
      lines.push(`    Slot: ${row.slotLabel}`);
      lines.push(`    Carrier: ${row.carrier || 'not recorded'}`);
      lines.push(`    Policy ref: ${row.policyRef || 'not recorded'}`);
      lines.push(`    Effective: ${row.effectiveDate || 'not recorded'}`);
      lines.push(`    Renewal: ${row.renewalDate || 'not recorded'}`);
      lines.push(`    Status: ${row.statusLabel}`);
      lines.push(`    Days until renewal: ${days}`);
      lines.push(`    Coverage note: ${row.coverageNote || 'not recorded'}`);
      lines.push(`    Agent: ${row.agentContact || 'not recorded'}`);
    }
    lines.push('');
  }
  lines.push('Renewal alerts');
  if (alerts.length === 0) lines.push('  None.');
  for (const row of alerts) {
    const days = row.daysUntilRenewal === null ? 'n/a' : String(row.daysUntilRenewal);
    lines.push(`  ${row.houseLabel}: ${row.label} — ${row.statusLabel} (${days} days)`);
  }
  lines.push('');
  const summary = summarizeInsurance(vault, { hideLindon: query.hideLindon, todayIso: today });
  lines.push(
    `Tracked ${summary.total}. Active ${summary.active}. Expiring within 45 days ${summary.expiringSoon}. Expired ${summary.expired}. Unrecorded ${summary.unrecorded}.`,
  );
  lines.push(INSURANCE_HONESTY);
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Quote commas, quotes, and line breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportInsuranceCsv(vault: InsuranceVault, query: InsuranceQuery = {}): string {
  const rows = listInsurance(vault, query);
  const lines = [CSV_HEADER.join(',')];
  const body = rows.length > 0 ? rows : [null];
  for (const row of body) {
    const cells = row
      ? [
          row.id,
          row.house,
          row.houseLabel,
          row.slot,
          row.slotLabel,
          row.kind,
          row.kindLabel,
          row.label,
          row.carrier,
          row.policyRef,
          row.effectiveDate,
          row.renewalDate,
          row.status,
          row.daysUntilRenewal === null ? '' : String(row.daysUntilRenewal),
          row.coverageNote,
          row.agentContact,
          row.starterId ?? '',
          INSURANCE_HONESTY,
        ]
      : CSV_HEADER.map((column) => (column === 'notice' ? INSURANCE_HONESTY : ''));
    lines.push(cells.map((cell) => escapeCsvCell(cell)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportInsuranceJson(vault: InsuranceVault, query: InsuranceQuery = {}): string {
  const today = resolveInsuranceToday(query.todayIso);
  const scope: InsuranceQuery = { ...query, todayIso: today };
  const summary = summarizeInsurance(vault, scope);
  const records = listInsurance(vault, scope).map((row) => ({
    id: row.id,
    house: row.house,
    houseLabel: row.houseLabel,
    slot: row.slot,
    slotLabel: row.slotLabel,
    kind: row.kind,
    kindLabel: row.kindLabel,
    label: row.label,
    carrier: row.carrier,
    policyRef: row.policyRef,
    effectiveDate: row.effectiveDate,
    renewalDate: row.renewalDate,
    status: row.status,
    statusLabel: row.statusLabel,
    daysUntilRenewal: row.daysUntilRenewal,
    coverageNote: row.coverageNote,
    agentContact: row.agentContact,
    starterId: row.starterId,
  }));
  const alerts = records.filter((row) => row.status === 'expiring_soon' || row.status === 'expired');
  return `${JSON.stringify(
    {
      version: INSURANCE_VERSION,
      asOf: today,
      partnerView: query.hideLindon === true,
      honesty: INSURANCE_HONESTY,
      summary: {
        total: summary.total,
        active: summary.active,
        expiringSoon: summary.expiringSoon,
        expired: summary.expired,
        unrecorded: summary.unrecorded,
      },
      alerts,
      records,
    },
    null,
    2,
  )}\n`;
}

function parseStored(raw: string | null): InsuranceVault | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== INSURANCE_VERSION || !Array.isArray(parsed.records)) return null;
    return sanitizeVault({ version: INSURANCE_VERSION, records: parsed.records as InsuranceRecord[] });
  } catch {
    return null;
  }
}

function rawLindonRows(raw: string): Record<string, unknown>[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== INSURANCE_VERSION || !Array.isArray(parsed.records)) return null;
    const rows: Record<string, unknown>[] = [];
    for (const row of parsed.records) {
      if (isRecord(row) && row.house === 'lindon') rows.push({ ...row });
    }
    return rows;
  } catch {
    return null;
  }
}

function separateIds(visible: readonly InsuranceRecord[], hidden: readonly Record<string, unknown>[]): InsuranceRecord[] {
  const taken = new Set<string>();
  for (const row of hidden) {
    if (typeof row.id === 'string' && row.id) taken.add(row.id);
  }
  return visible.map((row) => {
    if (!taken.has(row.id)) {
      taken.add(row.id);
      return row;
    }
    let n = 2;
    let next = `${row.id}-${n}`;
    while (taken.has(next)) {
      n += 1;
      next = `${row.id}-${n}`;
    }
    taken.add(next);
    return { ...row, id: next, starterId: row.starterId === row.id ? next : row.starterId };
  });
}

export function loadInsuranceVault(store: InsuranceStore, opts?: InsuranceOptions): InsuranceVault {
  try {
    const raw = store.getItem(INSURANCE_STORAGE_KEY);
    if (raw == null || raw.trim() === '') return projectInsuranceVault(starterInsuranceVault(), opts);
    const parsed = parseStored(raw);
    if (!parsed) return projectInsuranceVault(starterInsuranceVault(), opts);
    return projectInsuranceVault(parsed, opts);
  } catch {
    return projectInsuranceVault(starterInsuranceVault(), opts);
  }
}

/**
 * Partner saves write the visible houses, then put the previous Lindon rows back unchanged.
 * Unreadable storage is left alone so that session cannot wipe it.
 */
export function saveInsuranceVault(store: InsuranceStore, vault: InsuranceVault, opts?: InsuranceOptions): void {
  try {
    const hideLindon = opts?.hideLindon === true;
    const visible = sanitizeVault(vault).records.filter((row) => !(hideLindon && row.house === 'lindon'));
    let records: unknown[] = visible;
    if (hideLindon) {
      let raw: string | null = null;
      try {
        raw = store.getItem(INSURANCE_STORAGE_KEY);
      } catch {
        return;
      }
      if (typeof raw === 'string' && raw.trim() !== '') {
        const kept = rawLindonRows(raw);
        if (!kept) return;
        records = [...separateIds(visible, kept), ...kept];
      }
    }
    store.setItem(INSURANCE_STORAGE_KEY, JSON.stringify({ version: INSURANCE_VERSION, records }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}
