/**
 * Owner STR compliance, insurance, and life-safety renewal vault.
 *
 * Ranch, River, and Lindon each keep their own dates. A row starts unrecorded.
 * This module never invents a permit id, a policy number, a premium, or an
 * expiration. Hot tub, sauna, and septic rows follow the published house text,
 * so Lindon does not receive a sauna or a septic inspection.
 *
 * A partner session passes `hideLindon`. Those saves leave Lindon entries on
 * disk in `uml-compliance-vault-v1` and omit them from counts, alerts, and exports.
 */
import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';

export const COMPLIANCE_STORAGE_KEY = 'uml-compliance-vault-v1';

export const COMPLIANCE_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type ComplianceHouseId = (typeof COMPLIANCE_HOUSES)[number];

export const COMPLIANCE_ITEMS = [
  'str_permit_license',
  'utah_trt_tax_filing',
  'property_liability_insurance',
  'smoke_co_detectors',
  'fire_extinguishers',
  'hot_tub_sauna_safety',
  'septic_inspection',
] as const;
export type ComplianceItemId = (typeof COMPLIANCE_ITEMS)[number];

export const RENEWAL_STATUSES = ['overdue', 'due_30_days', 'due_90_days', 'current', 'unrecorded'] as const;
export type RenewalStatus = (typeof RENEWAL_STATUSES)[number];

export const HOUSE_LABEL: Record<ComplianceHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const STATUS_LABEL: Record<RenewalStatus, string> = {
  overdue: 'Overdue',
  due_30_days: 'Due within 30 days',
  due_90_days: 'Due within 90 days',
  current: 'Current',
  unrecorded: 'Unrecorded',
};

export type ComplianceRecord = {
  house: ComplianceHouseId;
  item: ComplianceItemId;
  renewsOn: string | null;
  note: string;
};

export type ComplianceVaultState = {
  version: 1;
  records: ComplianceRecord[];
};

export type ComplianceRow = {
  house: ComplianceHouseId;
  houseLabel: string;
  item: ComplianceItemId;
  label: string;
  detail: string;
  grounds: string;
  renewsOn: string | null;
  daysUntil: number | null;
  status: RenewalStatus;
  note: string;
};

export type ComplianceAlert = {
  house: ComplianceHouseId;
  item: ComplianceItemId;
  label: string;
  status: Exclude<RenewalStatus, 'current'>;
  renewsOn: string | null;
  daysUntil: number | null;
};

export type ComplianceCounts = Record<RenewalStatus, number>;

export type ComplianceQuery = {
  hideLindon?: boolean;
  house?: ComplianceHouseId | 'all';
  todayIso: string;
};

export type ComplianceSlot = {
  house: ComplianceHouseId;
  item: ComplianceItemId;
};

export type KeyValueStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type RenewalRefusal = 'hidden' | 'not_applicable' | 'invalid_date';

export type RenewalResult =
  | { ok: true; state: ComplianceVaultState }
  | { ok: false; reason: RenewalRefusal; state: ComplianceVaultState };

type AmenityFlags = { hotTub: boolean; sauna: boolean; septic: boolean };

const DAY_MS = 86_400_000;
const NOTE_LIMIT = 280;
const DASH = ' \u2014 ';

const HOUSE_INDEX: Record<ComplianceHouseId, number> = { river: 0, ranch: 1, lindon: 2 };

const ALERT_RANK: Record<RenewalStatus, number> = {
  overdue: 0,
  due_30_days: 1,
  due_90_days: 2,
  unrecorded: 3,
  current: 4,
};

function isHouse(value: unknown): value is ComplianceHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isItem(value: unknown): value is ComplianceItemId {
  return (
    value === 'str_permit_license' ||
    value === 'utah_trt_tax_filing' ||
    value === 'property_liability_insurance' ||
    value === 'smoke_co_detectors' ||
    value === 'fire_extinguishers' ||
    value === 'hot_tub_sauna_safety' ||
    value === 'septic_inspection'
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Published listing and stay-guide text. City names in the arrival line are not amenities. */
function publishedBlob(house: ComplianceHouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.checkout,
  ]
    .join('\n')
    .toLowerCase();
}

function amenityFlags(house: ComplianceHouseId): AmenityFlags {
  const blob = publishedBlob(house);
  return {
    hotTub: /\bhot tub\b/.test(blob),
    sauna: /\bsauna\b/.test(blob),
    septic: /\bseptic\b/.test(blob),
  };
}

const PUBLISHED: Record<ComplianceHouseId, AmenityFlags> = {
  river: amenityFlags('river'),
  ranch: amenityFlags('ranch'),
  lindon: amenityFlags('lindon'),
};

export function publishesHotTub(house: ComplianceHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].hotTub;
}

export function publishesSauna(house: ComplianceHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].sauna;
}

export function publishesSeptic(house: ComplianceHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].septic;
}

export function itemApplies(house: ComplianceHouseId, item: ComplianceItemId): boolean {
  if (!isHouse(house) || !isItem(item)) return false;
  if (item === 'hot_tub_sauna_safety') return PUBLISHED[house].hotTub || PUBLISHED[house].sauna;
  if (item === 'septic_inspection') return PUBLISHED[house].septic;
  return true;
}

export function visibleHouses(hideLindon = false): ComplianceHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...COMPLIANCE_HOUSES];
}

export function complianceCatalog(opts?: { hideLindon?: boolean }): ComplianceSlot[] {
  const houses = new Set(visibleHouses(opts?.hideLindon === true));
  const slots: ComplianceSlot[] = [];
  for (const house of COMPLIANCE_HOUSES) {
    if (!houses.has(house)) continue;
    for (const item of COMPLIANCE_ITEMS) {
      if (itemApplies(house, item)) slots.push({ house, item });
    }
  }
  return slots;
}

export function itemLabel(house: ComplianceHouseId, item: ComplianceItemId): string {
  if (item === 'hot_tub_sauna_safety') {
    const amenity = isHouse(house) ? PUBLISHED[house] : { hotTub: false, sauna: false, septic: false };
    if (amenity.hotTub && amenity.sauna) return 'Hot tub and sauna safety';
    if (amenity.sauna) return 'Sauna safety';
    return 'Hot tub safety';
  }
  if (item === 'septic_inspection') return 'Septic inspection';
  if (item === 'str_permit_license') return 'STR permit or license';
  if (item === 'utah_trt_tax_filing') return 'Utah transient room tax filing';
  if (item === 'property_liability_insurance') return 'Property liability insurance';
  if (item === 'smoke_co_detectors') return 'Smoke and CO detectors';
  return 'Fire extinguishers';
}

export function itemDetail(house: ComplianceHouseId, item: ComplianceItemId): string {
  if (item === 'hot_tub_sauna_safety') {
    const amenity = isHouse(house) ? PUBLISHED[house] : { hotTub: false, sauna: false, septic: false };
    if (amenity.hotTub && amenity.sauna) return 'Record the next hot tub and sauna safety check when you have it.';
    if (amenity.sauna) return 'Record the next sauna safety check when you have it.';
    return 'Record the next hot tub safety check when you have it.';
  }
  if (item === 'septic_inspection') return 'Record the next septic inspection when you have it.';
  if (item === 'str_permit_license') return 'Record the permit renewal date when you have it.';
  if (item === 'utah_trt_tax_filing') return 'Record the next filing date when you have it.';
  if (item === 'property_liability_insurance') return 'Record the policy renewal date when you have it.';
  if (item === 'smoke_co_detectors') return 'Record the next detector check when you have it.';
  return 'Record the next extinguisher service date when you have it.';
}

export function itemGrounds(house: ComplianceHouseId, item: ComplianceItemId): string {
  if (item === 'hot_tub_sauna_safety') {
    const amenity = isHouse(house) ? PUBLISHED[house] : { hotTub: false, sauna: false, septic: false };
    const parts: string[] = [];
    if (amenity.hotTub) parts.push('Hot tub');
    if (amenity.sauna) parts.push('Barrel sauna');
    return parts.join(' and ');
  }
  if (item === 'septic_inspection') return 'The house is on septic.';
  if (item === 'str_permit_license') return 'Short-term rental.';
  if (item === 'utah_trt_tax_filing') return 'Utah transient room tax.';
  if (item === 'property_liability_insurance') return 'Property liability insurance.';
  if (item === 'smoke_co_detectors') return 'Smoke and carbon monoxide detectors.';
  return 'Fire extinguishers.';
}

export function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);
  const date = new Date(utc);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function utcDay(iso: string): number {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  return Date.UTC(year, month - 1, day);
}

/** Signed day count. Negative means the renewal date is already past. Null means no usable date. */
export function daysUntilRenewal(renewsOn: string | null, todayIso: string): number | null {
  if (!renewsOn || !isIsoDate(renewsOn) || !isIsoDate(todayIso)) return null;
  return Math.round((utcDay(renewsOn) - utcDay(todayIso)) / DAY_MS);
}

export function renewalStatus(renewsOn: string | null, todayIso: string): RenewalStatus {
  const days = daysUntilRenewal(renewsOn, todayIso);
  if (days === null) return 'unrecorded';
  if (days < 0) return 'overdue';
  if (days <= 30) return 'due_30_days';
  if (days <= 90) return 'due_90_days';
  return 'current';
}

export function scrubComplianceNote(raw: string): string {
  if (typeof raw !== 'string') return '';
  const flat = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
  if (!flat) return '';
  const patterns = [
    /\b\d{3}[.\s-]\d{2}[.\s-]\d{4}\b/g,
    /\b(?:account|acct\.?|routing|iban)(?:\s*(?:number|no\.?|#))?\s*[:#-]?\s*\d[\d -]{5,}\d/gi,
    /\b\d{8,17}\b/g,
    /\b(?:door|lock|gate|entry)\s*codes?\s*(?:is|of|:|=)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{2,16}\b/gi,
    /\b(?:wi-?fi|wifi|wireless)(?:\s+[a-z0-9_-]+){0,3}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:password|passcode)\s*(?:is|:|=)\s*\S+/gi,
  ];
  let next = flat;
  for (const pattern of patterns) next = next.replace(pattern, '[removed]');
  return next
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim()
    .slice(0, NOTE_LIMIT);
}

function slotKey(house: ComplianceHouseId, item: ComplianceItemId): string {
  return `${house}:${item}`;
}

function blankRecord(slot: ComplianceSlot): ComplianceRecord {
  return { house: slot.house, item: slot.item, renewsOn: null, note: '' };
}

function parseRecord(value: unknown): ComplianceRecord | null {
  if (!isRecord(value) || !isHouse(value.house) || !isItem(value.item)) return null;
  if (!itemApplies(value.house, value.item)) return null;
  const renewsOn = typeof value.renewsOn === 'string' && isIsoDate(value.renewsOn.trim()) ? value.renewsOn.trim() : null;
  const note = typeof value.note === 'string' ? scrubComplianceNote(value.note) : '';
  return { house: value.house, item: value.item, renewsOn, note };
}

function indexRecords(state: ComplianceVaultState): Map<string, ComplianceRecord> {
  const map = new Map<string, ComplianceRecord>();
  for (const entry of state.records) {
    const record = parseRecord(entry);
    if (record) map.set(slotKey(record.house, record.item), record);
  }
  return map;
}

function fillCatalog(state: ComplianceVaultState, opts?: { hideLindon?: boolean }): ComplianceVaultState {
  const map = indexRecords(state);
  const records = complianceCatalog(opts).map((slot) => map.get(slotKey(slot.house, slot.item)) ?? blankRecord(slot));
  return { version: 1, records };
}

export function emptyVault(): ComplianceVaultState {
  return fillCatalog({ version: 1, records: [] });
}

export function projectVault(state: ComplianceVaultState, opts?: { hideLindon?: boolean }): ComplianceVaultState {
  return fillCatalog(state, opts);
}

function parseDateInput(value: string | null): string | null | 'invalid' {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return isIsoDate(trimmed) ? trimmed : 'invalid';
}

export function setRenewal(
  state: ComplianceVaultState,
  input: { house: ComplianceHouseId; item: ComplianceItemId; renewsOn: string | null; note?: string },
  opts?: { hideLindon?: boolean },
): RenewalResult {
  if (opts?.hideLindon === true && input.house === 'lindon') {
    return { ok: false, reason: 'hidden', state };
  }
  if (!itemApplies(input.house, input.item)) {
    return { ok: false, reason: 'not_applicable', state };
  }
  const renewsOn = parseDateInput(input.renewsOn);
  if (renewsOn === 'invalid') return { ok: false, reason: 'invalid_date', state };
  const note = scrubComplianceNote(input.note ?? '');
  const base = fillCatalog(state, { hideLindon: opts?.hideLindon === true });
  const records = base.records.map((record) =>
    record.house === input.house && record.item === input.item
      ? { house: input.house, item: input.item, renewsOn, note }
      : record,
  );
  return { ok: true, state: { version: 1, records } };
}

function parseVault(raw: string | null): ComplianceVaultState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.records)) return null;
    const records: ComplianceRecord[] = [];
    for (const entry of parsed.records) {
      const record = parseRecord(entry);
      if (record) records.push(record);
    }
    return { version: 1, records };
  } catch {
    return null;
  }
}

function readRaw(store: KeyValueStore): string | null {
  try {
    return store.getItem(COMPLIANCE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function isKeepableLindon(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && value.house === 'lindon' && isItem(value.item) && itemApplies('lindon', value.item);
}

/** Lindon objects copied from disk as stored, including any extra keys the owner file already had. */
function rawLindonRecords(raw: string | null): Record<string, unknown>[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.records)) return [];
    return parsed.records.filter(isKeepableLindon).map((row) => ({ ...row }));
  } catch {
    return [];
  }
}

export function loadVault(store: KeyValueStore, opts?: { hideLindon?: boolean }): ComplianceVaultState {
  return projectVault(parseVault(readRaw(store)) ?? { version: 1, records: [] }, opts);
}

export function saveVault(store: KeyValueStore, state: ComplianceVaultState, opts?: { hideLindon?: boolean }): void {
  const preserveLindon = opts?.hideLindon === true || !state.records.some((record) => record.house === 'lindon');
  const filled = fillCatalog(state, { hideLindon: preserveLindon });
  const records: unknown[] = preserveLindon ? [...filled.records, ...rawLindonRecords(readRaw(store))] : filled.records;
  try {
    store.setItem(COMPLIANCE_STORAGE_KEY, JSON.stringify({ version: 1, records }));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}

function selectedHouse(query: ComplianceQuery): ComplianceHouseId | 'all' | 'none' {
  if (query.hideLindon === true && query.house === 'lindon') return 'none';
  if (!query.house || query.house === 'all') return 'all';
  if (!isHouse(query.house)) return 'all';
  return query.house;
}

export function complianceRows(state: ComplianceVaultState, query: ComplianceQuery): ComplianceRow[] {
  const picked = selectedHouse(query);
  if (picked === 'none') return [];
  const today = isIsoDate(query.todayIso) ? query.todayIso : '';
  const houses = new Set(visibleHouses(query.hideLindon === true));
  const map = indexRecords(state);
  const rows: ComplianceRow[] = [];
  for (const slot of complianceCatalog({ hideLindon: query.hideLindon === true })) {
    if (!houses.has(slot.house)) continue;
    if (picked !== 'all' && slot.house !== picked) continue;
    const record = map.get(slotKey(slot.house, slot.item));
    const renewsOn = record?.renewsOn ?? null;
    const daysUntil = today ? daysUntilRenewal(renewsOn, today) : null;
    const status: RenewalStatus = today ? renewalStatus(renewsOn, today) : 'unrecorded';
    rows.push({
      house: slot.house,
      houseLabel: HOUSE_LABEL[slot.house],
      item: slot.item,
      label: itemLabel(slot.house, slot.item),
      detail: itemDetail(slot.house, slot.item),
      grounds: itemGrounds(slot.house, slot.item),
      renewsOn,
      daysUntil,
      status,
      note: record?.note ?? '',
    });
  }
  return rows;
}

export function complianceCounts(rows: readonly ComplianceRow[]): ComplianceCounts {
  const counts: ComplianceCounts = { overdue: 0, due_30_days: 0, due_90_days: 0, current: 0, unrecorded: 0 };
  for (const row of rows) counts[row.status] += 1;
  return counts;
}

export function complianceAlerts(rows: readonly ComplianceRow[]): ComplianceAlert[] {
  const alerts: ComplianceAlert[] = [];
  for (const row of rows) {
    if (row.status === 'current') continue;
    alerts.push({
      house: row.house,
      item: row.item,
      label: row.label,
      status: row.status,
      renewsOn: row.renewsOn,
      daysUntil: row.daysUntil,
    });
  }
  alerts.sort(
    (a, b) => ALERT_RANK[a.status] - ALERT_RANK[b.status] || HOUSE_INDEX[a.house] - HOUSE_INDEX[b.house] || COMPLIANCE_ITEMS.indexOf(a.item) - COMPLIANCE_ITEMS.indexOf(b.item),
  );
  return alerts;
}

function whenPhrase(days: number, status: RenewalStatus): string {
  if (status === 'overdue') {
    const count = Math.abs(days);
    return count === 1 ? '1 day overdue' : `${count} days overdue`;
  }
  if (days === 0) return 'due today';
  if (days === 1) return '1 day';
  return `${days} days`;
}

function summaryLine(row: ComplianceRow): string {
  let line = `${row.label}${DASH}${STATUS_LABEL[row.status]}`;
  if (row.renewsOn && row.daysUntil != null) line += `${DASH}${row.renewsOn}${DASH}${whenPhrase(row.daysUntil, row.status)}`;
  if (row.note) line += `${DASH}${row.note}`;
  return line;
}

/** Plain-text status summary. Safe to copy. Dates appear only when the owner recorded them. */
export function complianceStatusSummary(state: ComplianceVaultState, query: ComplianceQuery): string {
  const rows = complianceRows(state, query);
  const counts = complianceCounts(rows);
  const today = isIsoDate(query.todayIso) ? query.todayIso : 'unknown date';
  const lines = ['Utah Mountain Luxury', 'Compliance Status Summary', `As of ${today}`, ''];
  let lastHouse: ComplianceHouseId | null = null;
  for (const row of rows) {
    if (row.house !== lastHouse) {
      if (lastHouse) lines.push('');
      lines.push(row.houseLabel);
      lastHouse = row.house;
    }
    lines.push(summaryLine(row));
  }
  if (rows.length > 0) lines.push('');
  lines.push('Counts');
  lines.push(`Unrecorded: ${counts.unrecorded}`);
  lines.push(`Overdue: ${counts.overdue}`);
  lines.push(`Due within 30 days: ${counts.due_30_days}`);
  lines.push(`Due within 90 days: ${counts.due_90_days}`);
  lines.push(`Current: ${counts.current}`);
  return `${lines.join('\n')}\n`;
}

function csvCell(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function exportComplianceCsv(state: ComplianceVaultState, query: ComplianceQuery): string {
  const lines = ['house,item,label,status,renews_on,days_until,note'];
  for (const row of complianceRows(state, query)) {
    lines.push(
      [row.house, row.item, row.label, row.status, row.renewsOn ?? '', row.daysUntil == null ? '' : String(row.daysUntil), row.note]
        .map(csvCell)
        .join(','),
    );
  }
  return `${lines.join('\n')}\n`;
}

export function exportComplianceJson(state: ComplianceVaultState, query: ComplianceQuery): string {
  const rows = complianceRows(state, query);
  const picked = selectedHouse(query);
  const body = {
    version: 1 as const,
    asOf: isIsoDate(query.todayIso) ? query.todayIso : null,
    partnerView: query.hideLindon === true,
    house: picked === 'none' || picked === 'all' ? 'all' : picked,
    counts: complianceCounts(rows),
    alerts: complianceAlerts(rows),
    rows,
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}
