/**
 * Owner physical key, garage remote, lockbox-backup, and custody audit log.
 *
 * The list starts empty. Starter packs are names of real backup keys and remotes.
 * They land in the owner safe with a blank holder and blank dates, and only after
 * someone loads that house. This desk records who holds the physical item.
 * It does not record codes, cuts, phone numbers, or prices.
 *
 * River — Provo Canyon River House. Main Lodge and Recreation Wing backup keys,
 * the heated game garage remote, the owner supply closet, the hot tub cover lock,
 * and the barrel sauna / exterior mechanical shed. No fenced yard. No pool table.
 * Ranch — Utah Mountain Ranch. Main House and detached casita backup keys, the
 * owner supply closet, the pergola hot tub cover lock, and the utility / grounds
 * storage key. No sauna, no septic, no EV chargers, no riverfront.
 * Lindon — Lindon House. Main entry backup key, garage door remote, mailbox key,
 * and the owner supply closet. No hot tub, no sauna, no septic, no EV chargers.
 *
 * A session with `hideLindon` omits Lindon from filters, counts, the chart, the
 * brief, and exports. Those saves put any Lindon rows already in
 * `uml-key-custody-v1` back unchanged. Unreadable storage is left alone.
 */
import { addDays, isRealDay } from './market/dates';

export const KEY_CUSTODY_STORAGE_KEY = 'uml-key-custody-v1';
export const KEY_CUSTODY_VERSION = 1;
/** A check older than this many days, or a blank check, is audit-due. */
export const KEY_AUDIT_WINDOW_DAYS = 90;
export const LABEL_LIMIT = 140;
export const HOLDER_LIMIT = 80;
export const NOTE_LIMIT = 280;
export const MAX_KEYS = 300;

export const KEY_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type KeyHouseId = (typeof KEY_HOUSES)[number];

export const KEY_KINDS = [
  'entry_backup_key',
  'garage_remote',
  'owner_closet_key',
  'spa_cover_key',
  'shed_mechanical_key',
  'mailbox_key',
] as const;
export type KeyKind = (typeof KEY_KINDS)[number];

export const CUSTODY_STATUSES = [
  'in_owner_safe',
  'on_site_lockbox',
  'checked_out_cleaner',
  'checked_out_vendor',
  'missing_rekey_needed',
] as const;
export type CustodyStatus = (typeof CUSTODY_STATUSES)[number];

export const KEY_READINESS = ['rekey_alert', 'return_overdue', 'audit_due', 'accounted_for'] as const;
export type KeyReadiness = (typeof KEY_READINESS)[number];

export const ALERT_FILTERS = ['all', 'rekey_alert', 'return_overdue', 'audit_due', 'accounted_for'] as const;
export type KeyAlertFilter = (typeof ALERT_FILTERS)[number];

export const STATUS_FILTERS = ['all', ...CUSTODY_STATUSES] as const;
export type KeyStatusFilter = (typeof STATUS_FILTERS)[number];

export const HOUSE_LABEL: Record<KeyHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_SHORT: Record<KeyHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const KIND_LABEL: Record<KeyKind, string> = {
  entry_backup_key: 'Physical backup key',
  garage_remote: 'Garage remote',
  owner_closet_key: 'Owner closet key',
  spa_cover_key: 'Spa cover key',
  shed_mechanical_key: 'Shed or mechanical key',
  mailbox_key: 'Mailbox key',
};

export const STATUS_LABEL: Record<CustodyStatus, string> = {
  in_owner_safe: 'In owner safe',
  on_site_lockbox: 'On-site lockbox',
  checked_out_cleaner: 'Checked out to cleaner',
  checked_out_vendor: 'Checked out to vendor',
  missing_rekey_needed: 'Missing, rekey needed',
};

export const READINESS_LABEL: Record<KeyReadiness, string> = {
  rekey_alert: 'Rekey alert',
  return_overdue: 'Overdue return',
  audit_due: 'Needs 90-day audit',
  accounted_for: 'Accounted for',
};

export const ALERT_LABEL: Record<KeyAlertFilter, string> = {
  all: 'All',
  rekey_alert: 'Rekey Alerts',
  return_overdue: 'Overdue Return',
  audit_due: 'Needs 90d Audit',
  accounted_for: 'Accounted For',
};

export const STATUS_FILTER_LABEL: Record<KeyStatusFilter, string> = {
  all: 'All',
  in_owner_safe: STATUS_LABEL.in_owner_safe,
  on_site_lockbox: STATUS_LABEL.on_site_lockbox,
  checked_out_cleaner: STATUS_LABEL.checked_out_cleaner,
  checked_out_vendor: STATUS_LABEL.checked_out_vendor,
  missing_rekey_needed: STATUS_LABEL.missing_rekey_needed,
};

const HOUSE_FACT: Record<KeyHouseId, string> = {
  river:
    'Provo Canyon River House. Main Lodge and Recreation Wing backup keys, the heated game garage remote, the owner supply closet, the hot tub cover lock, and the barrel sauna mechanical shed.',
  ranch:
    'Utah Mountain Ranch. Main House and detached casita backup keys, the owner supply closet, the pergola hot tub cover lock, and the utility and grounds storage key.',
  lindon: 'Lindon House. Main entry backup key, the garage door remote, the mailbox key, and the owner supply closet.',
};

const AMENITY_BAN: Record<KeyHouseId, readonly RegExp[]> = {
  river: [/\bfenced\s+yards?\b/i, /\bpool\s+tables?\b/i],
  ranch: [
    /\bsaunas?\b/i,
    /\bseptic\b/i,
    /\bev[-\s]*chargers?\b/i,
    /\belectric\s+vehicle\s+chargers?\b/i,
    /\briverfront\b/i,
    /\briver\s+frontage\b/i,
  ],
  lindon: [
    /\bhot[\s-]*tubs?\b/i,
    /\bhottubs?\b/i,
    /\bjacuzzis?\b/i,
    /\bsaunas?\b/i,
    /\bseptic\b/i,
    /\bev[-\s]*chargers?\b/i,
    /\belectric\s+vehicle\s+chargers?\b/i,
    /\bspa\s+covers?\b/i,
  ],
};

export type KeyAsset = {
  id: string;
  house: KeyHouseId;
  kind: KeyKind;
  label: string;
  custodyStatus: CustodyStatus;
  holderLabel: string;
  dueBackIso: string;
  lastVerifiedIso: string;
  note: string;
};

export type KeyCustodyState = KeyAsset[];

export type KeyStarter = {
  id: string;
  house: KeyHouseId;
  kind: KeyKind;
  label: string;
};

export type KeyAssetDraft = {
  id?: string;
  house: KeyHouseId;
  kind: KeyKind;
  label: string;
  custodyStatus?: CustodyStatus;
  holderLabel?: string;
  dueBackIso?: string;
  lastVerifiedIso?: string;
  note?: string;
};

export type KeyCheckout = {
  role: 'cleaner' | 'vendor';
  holderLabel: string;
  dueBackIso: string;
};

export type KeyCustodyOptions = {
  hideLindon?: boolean;
  todayIso?: string;
  house?: KeyHouseId | 'all';
  custodyStatus?: KeyStatusFilter;
  alert?: KeyAlertFilter;
};

export type KeyRefusal = 'hidden' | 'amenity' | 'missing' | 'invalid' | 'secret' | 'date';

export type KeyResult =
  | { ok: true; assets: KeyAsset[]; id: string }
  | { ok: false; reason: KeyRefusal; assets: KeyAsset[] };

export type KeyPackResult =
  | { ok: true; assets: KeyAsset[]; id: string; added: number }
  | { ok: false; reason: KeyRefusal; assets: KeyAsset[]; added: 0 };

export type KeyRow = KeyAsset & {
  houseLabel: string;
  short: string;
  kindLabel: string;
  statusLabel: string;
  readiness: KeyReadiness;
  readinessLabel: string;
  guidance: string;
};

export type KeyCustodyKpis = {
  assets: number;
  rekeyAlerts: number;
  overdueReturns: number;
  auditDue: number;
  accountedFor: number;
  inOwnerSafe: number;
  onSiteLockbox: number;
  checkedOut: number;
  missing: number;
};

export type HouseKeyBar = {
  house: KeyHouseId;
  label: string;
  short: string;
  assets: number;
  attention: number;
  accounted: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type KeyStore = Pick<Storage, 'getItem' | 'setItem'>;

const STARTERS: readonly KeyStarter[] = [
  { id: 'river-main-lodge-backup', house: 'river', kind: 'entry_backup_key', label: 'Main Lodge physical backup key' },
  {
    id: 'river-recreation-wing-backup',
    house: 'river',
    kind: 'entry_backup_key',
    label: 'Recreation Wing physical backup key',
  },
  {
    id: 'river-game-garage-remote',
    house: 'river',
    kind: 'garage_remote',
    label: 'Heated game garage remote and door key',
  },
  { id: 'river-owner-closet', house: 'river', kind: 'owner_closet_key', label: 'Owner supply closet key' },
  { id: 'river-hot-tub-cover', house: 'river', kind: 'spa_cover_key', label: 'Hot tub cover lock key' },
  {
    id: 'river-sauna-shed',
    house: 'river',
    kind: 'shed_mechanical_key',
    label: 'Barrel sauna and exterior mechanical shed key',
  },
  { id: 'ranch-main-house-backup', house: 'ranch', kind: 'entry_backup_key', label: 'Main House physical backup key' },
  {
    id: 'ranch-casita-backup',
    house: 'ranch',
    kind: 'entry_backup_key',
    label: 'Detached casita physical backup key',
  },
  { id: 'ranch-owner-closet', house: 'ranch', kind: 'owner_closet_key', label: 'Owner supply closet key' },
  {
    id: 'ranch-pergola-hot-tub-cover',
    house: 'ranch',
    kind: 'spa_cover_key',
    label: 'Pergola hot tub cover lock key',
  },
  {
    id: 'ranch-grounds-storage',
    house: 'ranch',
    kind: 'shed_mechanical_key',
    label: 'Utility and grounds storage key',
  },
  { id: 'lindon-main-entry-backup', house: 'lindon', kind: 'entry_backup_key', label: 'Main entry physical backup key' },
  {
    id: 'lindon-garage-remote',
    house: 'lindon',
    kind: 'garage_remote',
    label: 'Garage door remote and backup key',
  },
  { id: 'lindon-mailbox', house: 'lindon', kind: 'mailbox_key', label: 'Mailbox key' },
  { id: 'lindon-owner-closet', house: 'lindon', kind: 'owner_closet_key', label: 'Owner supply closet key' },
];

const HOUSE_INDEX: Record<KeyHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CSV_HEADER = [
  'id',
  'house',
  'house_label',
  'kind',
  'kind_label',
  'label',
  'custody_status',
  'status_label',
  'readiness',
  'readiness_label',
  'holder',
  'due_back',
  'last_verified',
  'note',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isKeyHouse(value: string): value is KeyHouseId {
  return (KEY_HOUSES as readonly string[]).includes(value);
}

export function isKeyKind(value: string): value is KeyKind {
  return (KEY_KINDS as readonly string[]).includes(value);
}

export function isCustodyStatus(value: string): value is CustodyStatus {
  return (CUSTODY_STATUSES as readonly string[]).includes(value);
}

export function isCheckoutRole(value: string): value is KeyCheckout['role'] {
  return value === 'cleaner' || value === 'vendor';
}

export function isKeyDate(value: string): boolean {
  return isRealDay(value);
}

export function resolveKeyToday(todayIso?: string): string {
  if (todayIso && isRealDay(todayIso)) return todayIso;
  const now = new Date();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${now.getUTCFullYear()}-${month}-${day}`;
}

export function visibleKeyHouses(hideLindon = false): KeyHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...KEY_HOUSES];
}

export function kindAllowed(house: KeyHouseId, kind: KeyKind): boolean {
  if (kind === 'spa_cover_key' && house === 'lindon') return false;
  return true;
}

export function kindsForHouse(house: KeyHouseId): KeyKind[] {
  return KEY_KINDS.filter((kind) => kindAllowed(house, kind));
}

export function houseKeyFact(house: KeyHouseId): string {
  return HOUSE_FACT[house];
}

export function keyDeskLead(hideLindon = false): string {
  const names = visibleKeyHouses(hideLindon).map((house) => HOUSE_LABEL[house]);
  const list = names.length === 2 ? `${names[0]} and ${names[1]}` : `${names[0]}, ${names[1]}, and ${names[2]}`;
  return `Physical backup keys, garage remotes, and lockbox custody for ${list}. The desk starts empty. Load a starter pack when you are ready. Holder and dates stay blank until you record them.`;
}

export function keyRefusalMessage(reason: KeyRefusal): string {
  switch (reason) {
    case 'hidden':
      return 'That house is not on this desk.';
    case 'amenity':
      return 'That key does not belong on this house.';
    case 'missing':
      return 'That key is not on this desk.';
    case 'secret':
      return 'Remove codes, phone numbers, and prices before saving.';
    case 'date':
      return 'Use a real calendar day.';
    case 'invalid':
      return 'Check the asset and try again.';
    default: {
      const unreachable: never = reason;
      return unreachable;
    }
  }
}

function secretPatterns(): RegExp[] {
  return [
    /(?:\+?1[-.\s]*)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\b801-\d*/gi,
    /\b801\d{7}\b/g,
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
    /\$/g,
    /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:dollars|usd)\b/gi,
    /\b(?:dollars|usd)\s*\$?\s*\d[\d,]*(?:\.\d{1,2})?\b/gi,
    /\bdollars\b/gi,
    /\busd\b/gi,
    /\bprices?\b/gi,
    /\bbook\s+now\b/gi,
    /\binstantly\s+book\b/gi,
    /\bpay\s+now\b/gi,
    /\bwe\s+will\s+charge\b/gi,
    /\b(?:\d{4}[ -]?){3}\d{4}\b/g,
    /\b\d{13,19}\b/g,
    /\b\d{3}-\d{2}-\d{4}\b/g,
    /\bssns?\b/gi,
    /\b(?:door|lock|gate|entry|lockbox|garage|access|keypad)\s*(?:codes?|combinations?|combos?)\s*(?:is|of|:|=|was)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{0,32}/gi,
    /\b(?:door|lock|gate|entry|lockbox|garage|access|keypad)\s*(?:codes?|combinations?|combos?)\b/gi,
    /\b(?:combinations?|combos?)\s*(?:is|:|=)?\s*\d[\d\s-]{1,24}/gi,
    /\bpins?\s*(?:is|:|=|number|#)?\s*#?\s*\d{3,12}\b/gi,
    /\bpins?\b/gi,
    /\b(?:wi-?fi|wifi|wireless)\s*(?:network\s*)?(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:passwords?|passcodes?)\s*(?:is|:|=)\s*\S+/gi,
    /\b(?:passwords?|passcodes?)\b/gi,
    /\b(?:key\s*)?bittings?\s*(?:is|:|=)?\s*\d[\d\s./-]{1,40}/gi,
    /\bcut\s*(?:codes?|numbers?|depths?)\s*(?:is|:|=)?\s*\d[\d\s./-]{1,40}/gi,
    /\bkey\s*cuts?\s*(?:is|:|=)?\s*\d[\d\s./-]{1,40}/gi,
    /\b(?:key\s*)?cuts?\s*[:=]\s*\d[\d\s./-]{2,40}/gi,
    /\bbittings?\b/gi,
    /\bcut\s*codes?\b/gi,
  ];
}

export function keyTextHasSecret(raw: string): boolean {
  const text = typeof raw === 'string' ? raw : '';
  return secretPatterns().some((pattern) => pattern.test(text));
}

export function keyTextViolations(raw: string): string[] {
  const text = typeof raw === 'string' ? raw : '';
  const checks: Array<[string, RegExp]> = [
    ['phone', /(?:\+?1[-.\s]*)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b|\b801-\d*/i],
    ['email', /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i],
    ['price', /\$\s?\d|\b\d[\d,]*(?:\.\d{1,2})?\s*(?:dollars|usd)\b|\b(?:dollars|usd)\s*\d|\bprices?\b|\bdollars\b|\busd\b/i],
    ['booking', /\bbook\s+now\b|\binstantly\s+book\b|\bpay\s+now\b|\bwe\s+will\s+charge\b/i],
    ['code', /\b(?:door|lock|gate|entry|lockbox|garage|access|keypad)\s*(?:codes?|combinations?|combos?)\b/i],
    ['pin', /\bpins?\b/i],
    ['wifi', /\b(?:wi-?fi|wifi|wireless)\s*(?:password|passcode|pass|pwd|key)\b|\b(?:passwords?|passcodes?)\b/i],
    ['bitting', /\bbittings?\b|\bcut\s*(?:codes?|numbers?|depths?)\b|\bkey\s*cuts?\b/i],
    ['ssn', /\b\d{3}-\d{2}-\d{4}\b|\bssns?\b/i],
    ['card', /\b(?:\d{4}[ -]?){3}\d{4}\b|\b\d{13,19}\b/],
  ];
  return checks.filter(([, pattern]) => pattern.test(text)).map(([id]) => id);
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

/** Strip codes, cuts, phones, emails, prices, and booking lines from owner-entered text. */
export function scrubKeyText(raw: string, limit = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let next = raw.replace(/[\u200B-\u200D\uFEFF]/g, ' ');
  for (let pass = 0; pass < 4; pass += 1) {
    const before = next;
    for (const pattern of secretPatterns()) next = next.replace(pattern, ' ');
    if (next === before) break;
  }
  const tidy = tidyText(next, limit);
  if (keyTextHasSecret(tidy)) return '';
  return tidy;
}

export function keyAmenityForbidden(house: KeyHouseId, text: string): boolean {
  if (!isKeyHouse(house)) return true;
  return AMENITY_BAN[house].some((pattern) => pattern.test(text));
}

function usable(text: string): boolean {
  return /[A-Za-z]/.test(text) && text.replace(/[^A-Za-z]/g, '').length >= 2;
}

function blankFromStarter(starter: KeyStarter): KeyAsset {
  return {
    id: starter.id,
    house: starter.house,
    kind: starter.kind,
    label: starter.label,
    custodyStatus: 'in_owner_safe',
    holderLabel: '',
    dueBackIso: '',
    lastVerifiedIso: '',
    note: '',
  };
}

export function keyStarters(opts?: { hideLindon?: boolean; house?: KeyHouseId | 'all' }): KeyStarter[] {
  return STARTERS.filter((starter) => {
    if (opts?.hideLindon === true && starter.house === 'lindon') return false;
    if (opts?.house && opts.house !== 'all' && starter.house !== opts.house) return false;
    return true;
  }).map((starter) => ({ ...starter }));
}

export function keyPack(house: KeyHouseId): KeyAsset[] {
  if (!isKeyHouse(house)) return [];
  return keyStarters({ house }).map(blankFromStarter);
}

export function emptyKeyCustody(): KeyCustodyState {
  return [];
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

function kindSlug(kind: KeyKind): string {
  return kind.replace(/_/g, '-');
}

function slug(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return base || 'asset';
}

function compareAssets(a: KeyAsset, b: KeyAsset): number {
  const houseDelta = HOUSE_INDEX[a.house] - HOUSE_INDEX[b.house];
  if (houseDelta !== 0) return houseDelta;
  const kindDelta = KEY_KINDS.indexOf(a.kind) - KEY_KINDS.indexOf(b.kind);
  if (kindDelta !== 0) return kindDelta;
  const labelDelta = a.label.localeCompare(b.label);
  if (labelDelta !== 0) return labelDelta;
  return a.id.localeCompare(b.id);
}

function capAssets(assets: KeyAsset[]): KeyAsset[] {
  if (assets.length <= MAX_KEYS) return assets;
  const lindon = assets.filter((asset) => asset.house === 'lindon');
  const rest = assets.filter((asset) => asset.house !== 'lindon');
  const room = Math.max(0, MAX_KEYS - lindon.length);
  return [...rest.slice(0, room), ...lindon].slice(0, MAX_KEYS);
}

function normalizeDay(value: unknown): string | null {
  if (value == null) return '';
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return '';
  return isRealDay(trimmed) ? trimmed : null;
}

function parseAsset(value: unknown): KeyAsset | null {
  if (!isRecord(value) || typeof value.house !== 'string' || !isKeyHouse(value.house)) return null;
  if (typeof value.kind !== 'string' || !isKeyKind(value.kind) || !kindAllowed(value.house, value.kind)) return null;
  const id = typeof value.id === 'string' ? safeId(value.id) : '';
  if (!id || !id.startsWith(`${value.house}-`)) return null;
  const label = scrubKeyText(typeof value.label === 'string' ? value.label : '', LABEL_LIMIT);
  const holderLabel = scrubKeyText(typeof value.holderLabel === 'string' ? value.holderLabel : '', HOLDER_LIMIT);
  const note = scrubKeyText(typeof value.note === 'string' ? value.note : '', NOTE_LIMIT);
  const blob = `${label}\n${holderLabel}\n${note}`;
  if (!usable(label) || keyAmenityForbidden(value.house, blob) || keyTextHasSecret(blob)) return null;
  const custodyStatus = typeof value.custodyStatus === 'string' ? value.custodyStatus : '';
  if (!isCustodyStatus(custodyStatus)) return null;
  const dueBackIso = normalizeDay(value.dueBackIso);
  const lastVerifiedIso = normalizeDay(value.lastVerifiedIso);
  if (dueBackIso == null || lastVerifiedIso == null) return null;
  return {
    id,
    house: value.house,
    kind: value.kind,
    label,
    custodyStatus,
    holderLabel,
    dueBackIso,
    lastVerifiedIso,
    note,
  };
}

export function sanitizeKeys(input: readonly KeyAsset[] | null | undefined): KeyAsset[] {
  const map = new Map<string, KeyAsset>();
  const raw = Array.isArray(input) ? input : [];
  for (const entry of raw) {
    const asset = parseAsset(entry);
    if (asset) map.set(asset.id, asset);
  }
  return capAssets([...map.values()].sort(compareAssets)).map((asset) => ({ ...asset }));
}

export function projectKeys(assets: readonly KeyAsset[] | null | undefined, opts?: { hideLindon?: boolean }): KeyAsset[] {
  const clean = sanitizeKeys(assets);
  if (opts?.hideLindon !== true) return clean;
  return clean.filter((asset) => asset.house !== 'lindon').map((asset) => ({ ...asset }));
}

export function starterGap(assets: readonly KeyAsset[] | null | undefined, opts?: KeyCustodyOptions): KeyStarter[] {
  const present = new Set(sanitizeKeys(assets).map((asset) => asset.id));
  return keyStarters(opts).filter((starter) => !present.has(starter.id));
}

function fail(assets: readonly KeyAsset[] | null | undefined, reason: KeyRefusal, opts?: KeyCustodyOptions): KeyResult {
  return { ok: false, reason, assets: projectKeys(assets, opts) };
}

function stampDay(opts?: KeyCustodyOptions): string | 'date' {
  if (opts?.todayIso !== undefined && !isRealDay(opts.todayIso)) return 'date';
  return resolveKeyToday(opts?.todayIso);
}

function checkedOut(status: CustodyStatus): boolean {
  return status === 'checked_out_cleaner' || status === 'checked_out_vendor';
}

function makeId(house: KeyHouseId, kind: KeyKind, label: string, taken: ReadonlySet<string>): string {
  const base = safeId(`${house}-${kindSlug(kind)}-${slug(label)}`) || `${house}-asset`;
  if (!taken.has(base)) return base;
  let n = 2;
  let next = safeId(`${base}-${n}`) || `${house}-asset-${n}`;
  while (taken.has(next)) {
    n += 1;
    next = safeId(`${base}-${n}`) || `${house}-asset-${n}`;
  }
  return next;
}

export function applyKeyPack(state: readonly KeyAsset[] | null | undefined, house: KeyHouseId, opts?: KeyCustodyOptions): KeyPackResult {
  const clean = sanitizeKeys(state);
  if (!isKeyHouse(house)) return { ok: false, reason: 'invalid', assets: projectKeys(clean, opts), added: 0 };
  if (opts?.hideLindon === true && house === 'lindon') {
    return { ok: false, reason: 'hidden', assets: projectKeys(clean, opts), added: 0 };
  }
  const present = new Set(clean.map((asset) => asset.id));
  const additions = keyPack(house).filter((asset) => !present.has(asset.id));
  const next = sanitizeKeys([...clean, ...additions]);
  return {
    ok: true,
    assets: projectKeys(next, opts),
    id: additions[0]?.id ?? keyPack(house)[0]?.id ?? '',
    added: additions.length,
  };
}

export function saveKeyAsset(state: readonly KeyAsset[] | null | undefined, draft: KeyAssetDraft, opts?: KeyCustodyOptions): KeyResult {
  const clean = sanitizeKeys(state);
  if (!draft || !isKeyHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isKeyKind(draft.kind) || !kindAllowed(draft.house, draft.kind)) return fail(clean, 'amenity', opts);
  const existing = draft.id ? clean.find((asset) => asset.id === draft.id) : undefined;
  if (draft.id && !existing) return fail(clean, 'missing', opts);
  if (existing && opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  if (existing && existing.house !== draft.house) return fail(clean, 'invalid', opts);

  const original = `${draft.label ?? ''}\n${draft.holderLabel ?? ''}\n${draft.note ?? ''}`;
  if (keyAmenityForbidden(draft.house, original)) return fail(clean, 'amenity', opts);
  const label = scrubKeyText(draft.label ?? '', LABEL_LIMIT);
  const holderLabel = scrubKeyText(draft.holderLabel ?? (existing ? existing.holderLabel : ''), HOLDER_LIMIT);
  const note = scrubKeyText(draft.note ?? (existing ? existing.note : ''), NOTE_LIMIT);
  const blob = `${label}\n${holderLabel}\n${note}`;
  if (keyAmenityForbidden(draft.house, blob)) return fail(clean, 'amenity', opts);
  if (keyTextHasSecret(blob)) return fail(clean, 'secret', opts);
  if (!usable(label)) return fail(clean, keyTextHasSecret(original) ? 'secret' : 'invalid', opts);

  const status = draft.custodyStatus ?? existing?.custodyStatus ?? 'in_owner_safe';
  if (!isCustodyStatus(status)) return fail(clean, 'invalid', opts);
  const dueBackIso = draft.dueBackIso !== undefined ? normalizeDay(draft.dueBackIso) : (existing?.dueBackIso ?? '');
  const lastVerifiedIso =
    draft.lastVerifiedIso !== undefined ? normalizeDay(draft.lastVerifiedIso) : (existing?.lastVerifiedIso ?? '');
  if (dueBackIso == null || lastVerifiedIso == null) return fail(clean, 'date', opts);
  if (checkedOut(status) && (!usable(holderLabel) || !dueBackIso)) return fail(clean, 'invalid', opts);

  const taken = new Set(clean.map((asset) => asset.id));
  const id = existing?.id ?? makeId(draft.house, draft.kind, label, taken);
  const asset: KeyAsset = {
    id,
    house: draft.house,
    kind: draft.kind,
    label,
    custodyStatus: status,
    holderLabel,
    dueBackIso,
    lastVerifiedIso,
    note,
  };
  const next = existing ? clean.map((row) => (row.id === id ? asset : row)) : [...clean, asset];
  const saved = sanitizeKeys(next);
  if (!saved.some((row) => row.id === id)) return fail(clean, 'invalid', opts);
  return { ok: true, assets: projectKeys(saved, opts), id };
}

function mutate(
  state: readonly KeyAsset[] | null | undefined,
  id: string,
  opts: KeyCustodyOptions | undefined,
  change: (asset: KeyAsset) => KeyAsset | KeyRefusal,
): KeyResult {
  const clean = sanitizeKeys(state);
  const current = clean.find((asset) => asset.id === id);
  if (!current) return fail(clean, 'missing', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  const changed = change(current);
  if (typeof changed === 'string') return fail(clean, changed, opts);
  const next = sanitizeKeys(clean.map((asset) => (asset.id === id ? changed : asset)));
  if (!next.some((asset) => asset.id === id)) return fail(clean, 'invalid', opts);
  return { ok: true, assets: projectKeys(next, opts), id };
}

export function checkOutKey(
  state: readonly KeyAsset[] | null | undefined,
  id: string,
  checkout: KeyCheckout,
  opts?: KeyCustodyOptions,
): KeyResult {
  return mutate(state, id, opts, (asset) => {
    if (!checkout || !isCheckoutRole(checkout.role)) return 'invalid';
    const holderLabel = scrubKeyText(checkout.holderLabel ?? '', HOLDER_LIMIT);
    const dueBackIso = normalizeDay(checkout.dueBackIso);
    const original = `${checkout.holderLabel ?? ''}`;
    if (keyAmenityForbidden(asset.house, original) || keyAmenityForbidden(asset.house, holderLabel)) return 'amenity';
    if (keyTextHasSecret(holderLabel) || keyTextHasSecret(original)) return 'secret';
    if (!usable(holderLabel)) return keyTextHasSecret(original) ? 'secret' : 'invalid';
    if (dueBackIso == null) return 'date';
    if (!dueBackIso) return 'date';
    return {
      ...asset,
      custodyStatus: checkout.role === 'cleaner' ? 'checked_out_cleaner' : 'checked_out_vendor',
      holderLabel,
      dueBackIso,
    };
  });
}

export function returnKeyToSafe(state: readonly KeyAsset[] | null | undefined, id: string, opts?: KeyCustodyOptions): KeyResult {
  const today = stampDay(opts);
  if (today === 'date') return fail(state, 'date', opts);
  return mutate(state, id, opts, (asset) => ({
    ...asset,
    custodyStatus: 'in_owner_safe',
    holderLabel: '',
    dueBackIso: '',
    lastVerifiedIso: today,
  }));
}

export function flagKeyMissing(state: readonly KeyAsset[] | null | undefined, id: string, opts?: KeyCustodyOptions): KeyResult {
  return mutate(state, id, opts, (asset) => ({ ...asset, custodyStatus: 'missing_rekey_needed' }));
}

export function verifyKeyToday(state: readonly KeyAsset[] | null | undefined, id: string, opts?: KeyCustodyOptions): KeyResult {
  const today = stampDay(opts);
  if (today === 'date') return fail(state, 'date', opts);
  return mutate(state, id, opts, (asset) => ({ ...asset, lastVerifiedIso: today }));
}

export function removeKeyAsset(state: readonly KeyAsset[] | null | undefined, id: string, opts?: KeyCustodyOptions): KeyResult {
  const clean = sanitizeKeys(state);
  const current = clean.find((asset) => asset.id === id);
  if (!current) return fail(clean, 'missing', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  const next = clean.filter((asset) => asset.id !== id);
  return { ok: true, assets: projectKeys(next, opts), id };
}

export function keyReadiness(asset: KeyAsset, todayIso?: string): KeyReadiness {
  if (asset.custodyStatus === 'missing_rekey_needed') return 'rekey_alert';
  const today = todayIso && isRealDay(todayIso) ? todayIso : '';
  const due = isRealDay(asset.dueBackIso) ? asset.dueBackIso : '';
  if (today && due && checkedOut(asset.custodyStatus) && due < today) return 'return_overdue';
  const verified = isRealDay(asset.lastVerifiedIso) ? asset.lastVerifiedIso : '';
  if (!verified) return 'audit_due';
  if (today && verified < addDays(today, -KEY_AUDIT_WINDOW_DAYS)) return 'audit_due';
  return 'accounted_for';
}

function guidanceFor(readiness: KeyReadiness): string {
  if (readiness === 'rekey_alert') return 'This key is missing. Record the replacement after the locks are rekeyed.';
  if (readiness === 'return_overdue') return 'This checkout is past the return day.';
  if (readiness === 'audit_due') return 'Verify this key. The last check is blank or older than 90 days.';
  return 'Custody is recorded and the last check is inside 90 days.';
}

function selectedHouse(query: KeyCustodyOptions): KeyHouseId | 'all' | 'none' {
  if (query.hideLindon === true && query.house === 'lindon') return 'none';
  if (query.house && query.house !== 'all') return query.house;
  return 'all';
}

export function keyRows(state: readonly KeyAsset[] | null | undefined, query: KeyCustodyOptions = {}): KeyRow[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  const status = query.custodyStatus && query.custodyStatus !== 'all' ? query.custodyStatus : 'all';
  const alert = query.alert && query.alert !== 'all' ? query.alert : 'all';
  const today = query.todayIso && isRealDay(query.todayIso) ? query.todayIso : query.todayIso;
  const rows: KeyRow[] = [];
  for (const asset of projectKeys(state, { hideLindon: query.hideLindon === true })) {
    if (house !== 'all' && asset.house !== house) continue;
    if (status !== 'all' && asset.custodyStatus !== status) continue;
    const readiness = keyReadiness(asset, today);
    if (alert !== 'all' && readiness !== alert) continue;
    rows.push({
      ...asset,
      houseLabel: HOUSE_LABEL[asset.house],
      short: HOUSE_SHORT[asset.house],
      kindLabel: KIND_LABEL[asset.kind],
      statusLabel: STATUS_LABEL[asset.custodyStatus],
      readiness,
      readinessLabel: READINESS_LABEL[readiness],
      guidance: guidanceFor(readiness),
    });
  }
  return rows;
}

export function keyCustodyKpis(state: readonly KeyAsset[] | null | undefined, opts?: KeyCustodyOptions): KeyCustodyKpis {
  const rows = keyRows(state, opts ?? {});
  return {
    assets: rows.length,
    rekeyAlerts: rows.filter((row) => row.readiness === 'rekey_alert').length,
    overdueReturns: rows.filter((row) => row.readiness === 'return_overdue').length,
    auditDue: rows.filter((row) => row.readiness === 'audit_due').length,
    accountedFor: rows.filter((row) => row.readiness === 'accounted_for').length,
    inOwnerSafe: rows.filter((row) => row.custodyStatus === 'in_owner_safe').length,
    onSiteLockbox: rows.filter((row) => row.custodyStatus === 'on_site_lockbox').length,
    checkedOut: rows.filter((row) => checkedOut(row.custodyStatus)).length,
    missing: rows.filter((row) => row.custodyStatus === 'missing_rekey_needed').length,
  };
}

export function keyHouseBars(state: readonly KeyAsset[] | null | undefined, opts?: KeyCustodyOptions): HouseKeyBar[] {
  const rows = keyRows(state, { hideLindon: opts?.hideLindon, todayIso: opts?.todayIso });
  return visibleKeyHouses(opts?.hideLindon === true).map((house) => {
    const mine = rows.filter((row) => row.house === house);
    const accounted = mine.filter((row) => row.readiness === 'accounted_for').length;
    return {
      house,
      label: HOUSE_LABEL[house],
      short: HOUSE_SHORT[house],
      assets: mine.length,
      attention: mine.length - accounted,
      accounted,
    };
  });
}

function scopeLine(query: KeyCustodyOptions): string {
  const house = selectedHouse(query);
  if (house === 'none') return 'No house is in this view.';
  const houses = house === 'all' ? visibleKeyHouses(query.hideLindon === true) : [house];
  const names = houses.map((id) => HOUSE_LABEL[id]);
  const list = names.length === 2 ? `${names[0]} and ${names[1]}` : names.length === 1 ? names[0] : `${names[0]}, ${names[1]}, and ${names[2]}`;
  return `Scope: ${list}.`;
}

export function buildKeyAuditBrief(state: readonly KeyAsset[] | null | undefined, query: KeyCustodyOptions = {}): string {
  const today = query.todayIso && isRealDay(query.todayIso) ? query.todayIso : '';
  const rows = keyRows(state, query);
  const counts = keyCustodyKpis(state, query);
  const lines = ['Utah Mountain Luxury', 'Physical key and remote custody audit', '', scopeLine(query)];
  if (today) lines.push(`As of ${today}.`);
  lines.push('', 'Physical custody only. Codes, cuts, phone numbers, and prices are not recorded.', '');
  if (rows.length === 0) {
    lines.push('No physical keys are in this view.');
  } else {
    let lastHouse: KeyHouseId | null = null;
    for (const row of rows) {
      if (row.house !== lastHouse) {
        if (lastHouse) lines.push('');
        lines.push(row.houseLabel);
        lastHouse = row.house;
      }
      lines.push(row.label);
      lines.push(`Kind: ${row.kindLabel}. Custody: ${row.statusLabel}. Readiness: ${row.readinessLabel}.`);
      lines.push(`Holder: ${row.holderLabel || 'not recorded'}. Due back: ${row.dueBackIso || 'not recorded'}. Last verified: ${row.lastVerifiedIso || 'not recorded'}.`);
      lines.push(row.guidance);
      if (row.note) lines.push(`Note: ${row.note}`);
    }
  }
  lines.push('');
  lines.push(`Assets: ${counts.assets}`);
  lines.push(`Rekey alerts: ${counts.rekeyAlerts}`);
  lines.push(`Overdue returns: ${counts.overdueReturns}`);
  lines.push(`Needs 90-day audit: ${counts.auditDue}`);
  lines.push(`Accounted for: ${counts.accountedFor}`);
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Quote commas, quotes, and line breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeKeyCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportKeysCsv(state: readonly KeyAsset[] | null | undefined, query: KeyCustodyOptions = {}): string {
  const lines = [CSV_HEADER.join(',')];
  for (const row of keyRows(state, query)) {
    lines.push(
      [
        row.id,
        row.house,
        row.houseLabel,
        row.kind,
        row.kindLabel,
        row.label,
        row.custodyStatus,
        row.statusLabel,
        row.readiness,
        row.readinessLabel,
        row.holderLabel,
        row.dueBackIso,
        row.lastVerifiedIso,
        row.note,
      ]
        .map(escapeKeyCsvCell)
        .join(','),
    );
  }
  return `${lines.join('\n')}\n`;
}

export function exportKeysJson(state: readonly KeyAsset[] | null | undefined, query: KeyCustodyOptions = {}): string {
  const today = query.todayIso && isRealDay(query.todayIso) ? query.todayIso : '';
  const rows = keyRows(state, query);
  const counts = keyCustodyKpis(state, query);
  const body = {
    version: KEY_CUSTODY_VERSION,
    asOf: today || null,
    partnerView: query.hideLindon === true,
    counts,
    rows: rows.map((row) => ({
      id: row.id,
      house: row.house,
      houseLabel: row.houseLabel,
      kind: row.kind,
      kindLabel: row.kindLabel,
      label: row.label,
      custodyStatus: row.custodyStatus,
      statusLabel: row.statusLabel,
      readiness: row.readiness,
      readinessLabel: row.readinessLabel,
      holderLabel: row.holderLabel,
      dueBackIso: row.dueBackIso,
      lastVerifiedIso: row.lastVerifiedIso,
      note: row.note,
      guidance: row.guidance,
    })),
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

function readAssetList(parsed: unknown): unknown[] | null {
  if (Array.isArray(parsed)) return parsed;
  if (isRecord(parsed) && parsed.version === KEY_CUSTODY_VERSION && Array.isArray(parsed.assets)) return parsed.assets;
  return null;
}

function parseStored(raw: string | null): KeyAsset[] | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const list = readAssetList(JSON.parse(raw));
    if (!list) return null;
    return sanitizeKeys(list as KeyAsset[]);
  } catch {
    return null;
  }
}

function rawLindonRows(raw: string): Record<string, unknown>[] | null {
  try {
    const list = readAssetList(JSON.parse(raw));
    if (!list) return null;
    const rows: Record<string, unknown>[] = [];
    for (const row of list) {
      if (isRecord(row) && row.house === 'lindon') rows.push({ ...row });
    }
    return rows;
  } catch {
    return null;
  }
}

function separateIds(visible: readonly KeyAsset[], hidden: readonly Record<string, unknown>[]): KeyAsset[] {
  const taken = new Set<string>();
  for (const row of hidden) {
    if (typeof row.id === 'string' && row.id) taken.add(row.id);
  }
  return visible.map((asset) => {
    if (!taken.has(asset.id)) {
      taken.add(asset.id);
      return asset;
    }
    let n = 2;
    let next = `${asset.id}-${n}`;
    while (taken.has(next)) {
      n += 1;
      next = `${asset.id}-${n}`;
    }
    taken.add(next);
    return { ...asset, id: next };
  });
}

export function loadKeyCustody(store: KeyStore, opts?: { hideLindon?: boolean }): KeyAsset[] {
  try {
    const parsed = parseStored(store.getItem(KEY_CUSTODY_STORAGE_KEY));
    if (!parsed) return [];
    return projectKeys(parsed, opts);
  } catch {
    return [];
  }
}

/**
 * A hidden-house save writes the visible rows, then puts stored Lindon rows back
 * unchanged. Unreadable storage is left alone so that session cannot wipe it.
 */
export function saveKeyCustody(store: KeyStore, state: readonly KeyAsset[] | null | undefined, opts?: { hideLindon?: boolean }): void {
  try {
    const hideLindon = opts?.hideLindon === true;
    const visible = sanitizeKeys(state).filter((asset) => !(hideLindon && asset.house === 'lindon'));
    let assets: unknown[] = visible;
    if (hideLindon) {
      let raw: string | null = null;
      try {
        raw = store.getItem(KEY_CUSTODY_STORAGE_KEY);
      } catch {
        return;
      }
      if (typeof raw === 'string' && raw.trim() !== '') {
        const kept = rawLindonRows(raw);
        if (!kept) return;
        assets = [...separateIds(visible, kept), ...kept];
      }
    }
    store.setItem(KEY_CUSTODY_STORAGE_KEY, JSON.stringify({ version: KEY_CUSTODY_VERSION, assets }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function assertPacks(): void {
  const seen = new Set<string>();
  for (const house of KEY_HOUSES) {
    const pack = keyPack(house);
    if (pack.length === 0) throw new Error(`empty key pack ${house}`);
    for (const asset of pack) {
      if (seen.has(asset.id)) throw new Error(`duplicate key ${asset.id}`);
      seen.add(asset.id);
      if (asset.house !== house) throw new Error(`key house ${asset.id}`);
      if (!asset.id.startsWith(`${house}-`)) throw new Error(`key id ${asset.id}`);
      if (asset.custodyStatus !== 'in_owner_safe') throw new Error(`key status ${asset.id}`);
      if (asset.holderLabel !== '' || asset.dueBackIso !== '' || asset.lastVerifiedIso !== '' || asset.note !== '') {
        throw new Error(`key blanks ${asset.id}`);
      }
      if (!kindAllowed(house, asset.kind)) throw new Error(`key kind ${asset.id}`);
      if (scrubKeyText(asset.label) !== asset.label) throw new Error(`key scrub ${asset.id}`);
      if (keyAmenityForbidden(house, asset.label) || keyTextHasSecret(asset.label)) throw new Error(`key copy ${asset.id}`);
    }
  }
  const river = keyPack('river').map((asset) => asset.label).join('\n');
  if (!river.includes('Main Lodge physical backup key')) throw new Error('river lodge');
  if (!river.includes('Recreation Wing physical backup key')) throw new Error('river wing');
  if (!river.includes('Heated game garage remote and door key')) throw new Error('river garage');
  if (!river.includes('Hot tub cover lock key')) throw new Error('river tub');
  if (!river.includes('Barrel sauna and exterior mechanical shed key')) throw new Error('river sauna');
  if (/fenced yard|pool table/i.test(river)) throw new Error('river extra');
  const ranch = keyPack('ranch').map((asset) => asset.label).join('\n');
  if (!ranch.includes('Detached casita physical backup key')) throw new Error('ranch casita');
  if (!ranch.includes('Pergola hot tub cover lock key')) throw new Error('ranch tub');
  if (/sauna|septic|ev charger|riverfront|river frontage/i.test(ranch)) throw new Error('ranch extra');
  const lindon = keyPack('lindon');
  const lindonText = lindon.map((asset) => asset.label).join('\n');
  if (!lindonText.includes('Main entry physical backup key')) throw new Error('lindon entry');
  if (!lindonText.includes('Garage door remote and backup key')) throw new Error('lindon garage');
  if (!lindonText.includes('Mailbox key')) throw new Error('lindon mailbox');
  if (/hot tub|sauna|septic|ev charger/i.test(lindonText)) throw new Error('lindon extra');
  if (lindon.some((asset) => asset.kind === 'spa_cover_key')) throw new Error('lindon spa kind');
  if (emptyKeyCustody().length !== 0) throw new Error('key desk must start empty');
}

assertPacks();
