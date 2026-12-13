/**
 * Owner hot tub and barrel sauna water-chemistry and service log.
 *
 * Provo Canyon River House: hot tub (`river_hot_tub`) and barrel sauna (`river_barrel_sauna`).
 * Utah Mountain Ranch: pergola hot tub (`ranch_pergola_hot_tub`) only. No barrel sauna.
 * Lindon House has no hot tub and no barrel sauna. `hideLindon` omits that scope note
 * so a partner view never shows the house name.
 *
 * The saved log starts empty. Chemistry bands below are reference targets for a reading
 * someone types in. They are not past test results, costs, or contacts.
 * Notes drop phone numbers, emails, prices, door codes, Wi-Fi passwords, and
 * cross-house amenity claims before they are stored or copied.
 * Persistence is a Storage adapter under `uml-spa-service-log-v1`.
 */
import { isRealDay } from './market/dates';

export const SPA_LOG_STORAGE_KEY = 'uml-spa-service-log-v1';

export const CHECK_WINDOW_DAYS = 7;
export const DRAIN_DUE_SOON_DAYS = 75;
export const DRAIN_ATTENTION_DAYS = 90;
export const NOTE_LIMIT = 500;

export const SPA_HONESTY_DISCLAIMER =
  'Confirm sanitizer levels and maximum 104°F water temperature on-site with calibrated test strips before guest arrival; this desk is an operational log, not health-code certification.';

export const LINDON_SPA_SCOPE_NOTE =
  'Lindon House has no hot tub and no barrel sauna. This desk does not record spa or sauna service for that house.';

/** Operational target shared by both hot tubs. Not a health-code certificate. */
export const SPA_HOT_TUB_CHEMISTRY = {
  phMin: 7.2,
  phMax: 7.8,
  alkalinityMinPpm: 80,
  alkalinityMaxPpm: 120,
  tempMaxF: 104,
  bromineMinPpm: 3,
  bromineMaxPpm: 5,
  chlorineMinPpm: 3,
  chlorineMaxPpm: 5,
} as const;

export type SpaChemistryBand = {
  phMin: number;
  phMax: number;
  alkalinityMinPpm: number;
  alkalinityMaxPpm: number;
  tempMaxF: number;
  bromineMinPpm: number;
  bromineMaxPpm: number;
  chlorineMinPpm: number;
  chlorineMaxPpm: number;
};

export const SAUNA_INSPECTION_POINTS = [
  'Cedar benches wiped',
  'Rocks and heater clearance checked',
  'Vent latch clear',
] as const;

export const SPA_UNIT_IDS = ['river_hot_tub', 'river_barrel_sauna', 'ranch_pergola_hot_tub'] as const;
export type SpaUnitId = (typeof SPA_UNIT_IDS)[number];

export const SPA_SERVICE_KINDS = [
  'chemistry_check',
  'drain_refill',
  'filter_swap',
  'sauna_inspect',
  'cover_repair',
] as const;
export type SpaServiceKind = (typeof SPA_SERVICE_KINDS)[number];

export type SpaHealthStatus = 'unlogged' | 'attention' | 'due_soon' | 'ready';
export type SpaSanitizer = 'bromine' | 'chlorine';
export type SpaUnitKind = 'hot_tub' | 'sauna';
export type SpaHouseId = 'river' | 'ranch';

export type SpaUnit = {
  id: SpaUnitId;
  house: SpaHouseId;
  kind: SpaUnitKind;
  label: string;
  houseLabel: string;
  summary: string;
  chemistry: SpaChemistryBand | null;
  inspectionPoints: readonly string[];
};

export const SPA_UNITS: readonly SpaUnit[] = [
  {
    id: 'river_hot_tub',
    house: 'river',
    kind: 'hot_tub',
    label: 'River Hot Tub',
    houseLabel: 'Provo Canyon River House',
    summary: 'Hot tub on the Provo Canyon River House grounds.',
    chemistry: SPA_HOT_TUB_CHEMISTRY,
    inspectionPoints: [],
  },
  {
    id: 'river_barrel_sauna',
    house: 'river',
    kind: 'sauna',
    label: 'River Barrel Sauna',
    houseLabel: 'Provo Canyon River House',
    summary: 'Barrel sauna on the Provo Canyon River House grounds.',
    chemistry: null,
    inspectionPoints: SAUNA_INSPECTION_POINTS,
  },
  {
    id: 'ranch_pergola_hot_tub',
    house: 'ranch',
    kind: 'hot_tub',
    label: 'Ranch Pergola Hot Tub',
    houseLabel: 'Utah Mountain Ranch',
    summary: 'Pergola hot tub at the Utah Mountain Ranch. No barrel sauna.',
    chemistry: SPA_HOT_TUB_CHEMISTRY,
    inspectionPoints: [],
  },
];

export const KIND_LABEL: Record<SpaServiceKind, string> = {
  chemistry_check: 'Chemistry check',
  drain_refill: 'Drain and refill',
  filter_swap: 'Filter swap',
  sauna_inspect: 'Sauna inspection',
  cover_repair: 'Cover repair',
};

export const STATUS_LABEL: Record<SpaHealthStatus, string> = {
  unlogged: 'Unlogged',
  attention: 'Attention',
  due_soon: 'Due soon',
  ready: 'Ready',
};

const HOT_TUB_KINDS: readonly SpaServiceKind[] = ['chemistry_check', 'drain_refill', 'filter_swap', 'cover_repair'];
const SAUNA_KINDS: readonly SpaServiceKind[] = ['sauna_inspect'];
const MS_PER_DAY = 86_400_000;

export type SpaServiceEntry = {
  id: string;
  unitId: SpaUnitId;
  kind: SpaServiceKind;
  dateIso: string;
  note: string;
  sanitizer: SpaSanitizer | null;
  sanitizerPpm: number | null;
  ph: number | null;
  alkalinityPpm: number | null;
  tempF: number | null;
  cedarBenchesWiped: boolean | null;
  rocksHeaterClearanceChecked: boolean | null;
  ventLatchClear: boolean | null;
};

export type SpaEntryInput = {
  id?: string;
  unitId: string;
  kind: string;
  dateIso: string;
  note?: string;
  sanitizer?: string | null;
  sanitizerPpm?: number | string | null;
  ph?: number | string | null;
  alkalinityPpm?: number | string | null;
  tempF?: number | string | null;
  cedarBenchesWiped?: boolean | null;
  rocksHeaterClearanceChecked?: boolean | null;
  ventLatchClear?: boolean | null;
};

export type SpaRefusal = 'lindon' | 'unit' | 'kind' | 'ranch_sauna' | 'chemistry' | 'date' | 'reading';

export type SpaWriteResult =
  | { ok: true; entries: SpaServiceEntry[]; entry: SpaServiceEntry }
  | { ok: false; reason: SpaRefusal; entries: readonly SpaServiceEntry[] };

export type SpaUnitHealth = {
  unitId: SpaUnitId;
  label: string;
  house: SpaHouseId;
  kind: SpaUnitKind;
  status: SpaHealthStatus;
  statusLabel: string;
  lastCheckIso: string | null;
  lastDrainIso: string | null;
  daysSinceCheck: number | null;
  daysSinceDrain: number | null;
  reasons: string[];
};

export type SpaLogOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type SpaStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function emptySpaLog(): SpaServiceEntry[] {
  return [];
}

export function spaUnit(unitId: string): SpaUnit | null {
  return SPA_UNITS.find((unit) => unit.id === unitId) ?? null;
}

export function kindsForUnit(unitId: SpaUnitId): readonly SpaServiceKind[] {
  const unit = spaUnit(unitId);
  if (!unit) return [];
  return unit.kind === 'sauna' ? SAUNA_KINDS : HOT_TUB_KINDS;
}

export function spaScopeNote(hideLindon = false): string {
  return hideLindon ? '' : LINDON_SPA_SCOPE_NOTE;
}

export function spaRefusalMessage(reason: SpaRefusal, hideLindon = false): string {
  if (reason === 'lindon') {
    return hideLindon
      ? 'That house has no hot tub and no barrel sauna.'
      : 'Lindon House has no hot tub and no barrel sauna.';
  }
  if (reason === 'ranch_sauna') return 'The Utah Mountain Ranch has a pergola hot tub and no barrel sauna.';
  if (reason === 'unit') return 'Choose River Hot Tub, River Barrel Sauna, or Ranch Pergola Hot Tub.';
  if (reason === 'kind') return 'That service type does not belong on this equipment.';
  if (reason === 'chemistry') return 'Water chemistry belongs on a hot tub check, not the barrel sauna.';
  if (reason === 'date') return 'Use a real calendar date as YYYY-MM-DD.';
  return 'Enter chemistry as numbers, or leave the reading blank.';
}

/** Whole UTC calendar days from `earlierIso` to `laterIso`. Invalid dates return null. */
export function spaDaysBetween(laterIso: string, earlierIso: string): number | null {
  if (!isRealDay(laterIso) || !isRealDay(earlierIso)) return null;
  const later = Date.parse(`${laterIso}T00:00:00.000Z`);
  const earlier = Date.parse(`${earlierIso}T00:00:00.000Z`);
  if (!Number.isFinite(later) || !Number.isFinite(earlier)) return null;
  return Math.round((later - earlier) / MS_PER_DAY);
}

export function resolveSpaToday(todayIso?: string | null, now = new Date()): string {
  if (typeof todayIso === 'string' && isRealDay(todayIso)) return todayIso;
  return now.toISOString().slice(0, 10);
}

function isUnitId(value: string): value is SpaUnitId {
  return (SPA_UNIT_IDS as readonly string[]).includes(value);
}

function isKind(value: string): value is SpaServiceKind {
  return (SPA_SERVICE_KINDS as readonly string[]).includes(value);
}

function isSanitizer(value: string): value is SpaSanitizer {
  return value === 'bromine' || value === 'chlorine';
}

function secretPatterns(): RegExp[] {
  return [
    /\b(?:wi-?fi|wifi|wireless)\s+(?:network\s+)?(?:password|passcode|passphrase|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:password|passcode|passphrase|pwd)\s*(?:is|:|=)\s*\S+/gi,
    /\b(?:door|lockbox|keypad|gate|entry)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?\d{3,12}\b/gi,
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
    /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g,
    /\b\d{10,11}\b/g,
    /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
    /\b\d[\d,]*(?:\.\d{2})?\s*(?:dollars|usd)\b/gi,
    /\b(?:usd|dollars)\s*\$?\s*\d[\d,]*(?:\.\d{2})?/gi,
  ];
}

function tidy(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/^(?:[\s.,;:])+/, '')
    .replace(/(?:\s*\[removed\]\s*){2,}/g, ' [removed] ')
    .trim()
    .slice(0, NOTE_LIMIT);
}

function stripCrossHouse(text: string, unitId?: string): string {
  let next = text.replace(/\blindon(?:['’]s)?(?:\s+house)?\b/gi, ' [removed] ');
  const mentionsRanch = /\branch\b/i.test(next);
  const mentionsSauna = /\bsaunas?\b/i.test(next);
  const ranchUnit = unitId === 'ranch_pergola_hot_tub' || (typeof unitId === 'string' && /ranch/i.test(unitId));
  if ((mentionsRanch && mentionsSauna) || (ranchUnit && mentionsSauna)) {
    next = next.replace(/\b(?:barrel\s+)?saunas?\b/gi, ' [removed] ');
  }
  if (typeof unitId === 'string' && /lindon/i.test(unitId)) next = ' [removed] ';
  return next;
}

/** Strip secrets and cross-house amenity claims. Non-strings become an empty note. */
export function scrubSpaNote(value: unknown, unitId?: string): string {
  if (typeof value !== 'string') return '';
  let text = value.replace(/[\u200B-\u200D\uFEFF]/g, '');
  for (let pass = 0; pass < 3; pass += 1) {
    for (const pattern of secretPatterns()) text = text.replace(pattern, ' [removed] ');
  }
  text = text.replace(/\$/g, ' ');
  return tidy(stripCrossHouse(text, unitId));
}

function readNumber(value: unknown): { ok: true; value: number | null } | { ok: false } {
  if (value == null || value === '') return { ok: true, value: null };
  if (typeof value === 'boolean') return { ok: false };
  const number = typeof value === 'number' ? value : typeof value === 'string' ? Number(value.trim()) : Number.NaN;
  if (!Number.isFinite(number)) return { ok: false };
  return { ok: true, value: number };
}

function readBool(value: unknown): boolean | null {
  if (value === true || value === false) return value;
  if (value === 'true' || value === 'yes') return true;
  if (value === 'false' || value === 'no') return false;
  return null;
}

function chemistryProvided(input: SpaEntryInput): boolean {
  if (typeof input.sanitizer === 'string' && input.sanitizer.trim() !== '') return true;
  const keys = ['sanitizerPpm', 'ph', 'alkalinityPpm', 'tempF'] as const;
  return keys.some((key) => {
    const value = input[key];
    return value != null && value !== '';
  });
}

function classifyUnit(unitId: string, kind: string): SpaRefusal | SpaUnitId {
  if (/lindon/i.test(unitId) || /lindon/i.test(kind)) return 'lindon';
  if (!isUnitId(unitId)) {
    if (/ranch/i.test(unitId) && /sauna/i.test(unitId)) return 'ranch_sauna';
    return 'unit';
  }
  if (unitId === 'ranch_pergola_hot_tub' && /sauna/i.test(kind)) return 'ranch_sauna';
  return unitId;
}

function blankReading(): Pick<
  SpaServiceEntry,
  | 'sanitizer'
  | 'sanitizerPpm'
  | 'ph'
  | 'alkalinityPpm'
  | 'tempF'
  | 'cedarBenchesWiped'
  | 'rocksHeaterClearanceChecked'
  | 'ventLatchClear'
> {
  return {
    sanitizer: null,
    sanitizerPpm: null,
    ph: null,
    alkalinityPpm: null,
    tempF: null,
    cedarBenchesWiped: null,
    rocksHeaterClearanceChecked: null,
    ventLatchClear: null,
  };
}

function randomId(): string {
  const web = globalThis.crypto;
  if (web && typeof web.randomUUID === 'function') return web.randomUUID();
  return `spa${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`;
}

function mintId(entries: readonly { id: string }[], preferred?: unknown): string {
  const taken = new Set(entries.map((entry) => entry.id));
  const raw = typeof preferred === 'string' ? preferred.trim() : '';
  if (/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/.test(raw) && !taken.has(raw)) return raw;
  let id = randomId();
  while (taken.has(id) || !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/.test(id)) {
    id = `spa${Math.floor(Math.random() * 1e12).toString(36)}`;
  }
  return id.slice(0, 80);
}

function uniqueId(base: string, taken: Set<string>): string {
  const seed = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/.test(base) ? base : 'loaded';
  if (!taken.has(seed)) {
    taken.add(seed);
    return seed;
  }
  let n = 2;
  let next = `${seed}-${n}`.slice(0, 80);
  while (taken.has(next)) {
    n += 1;
    next = `${seed}-${n}`.slice(0, 80);
  }
  taken.add(next);
  return next;
}

function refusal(reason: SpaRefusal, entries: readonly SpaServiceEntry[]): SpaWriteResult {
  return { ok: false, reason, entries };
}

function asEntries(entries: readonly SpaServiceEntry[]): readonly SpaServiceEntry[] {
  return Array.isArray(entries) ? entries : [];
}

export function addSpaEntry(entries: readonly SpaServiceEntry[], input: SpaEntryInput): SpaWriteResult {
  const current = asEntries(entries);
  if (!input || typeof input.unitId !== 'string' || typeof input.kind !== 'string') return refusal('unit', current);
  const classified = classifyUnit(input.unitId.trim(), input.kind.trim());
  if (classified === 'lindon' || classified === 'unit' || classified === 'ranch_sauna') return refusal(classified, current);
  const unit = spaUnit(classified);
  if (!unit) return refusal('unit', current);
  if (!isKind(input.kind) || !kindsForUnit(unit.id).includes(input.kind)) return refusal('kind', current);
  if (typeof input.dateIso !== 'string' || !isRealDay(input.dateIso)) return refusal('date', current);
  if (unit.kind === 'sauna' && chemistryProvided(input)) return refusal('chemistry', current);

  const reading = blankReading();
  if (input.kind === 'chemistry_check') {
    let sanitizer: SpaSanitizer | null = null;
    if (input.sanitizer != null && input.sanitizer !== '') {
      if (typeof input.sanitizer !== 'string' || !isSanitizer(input.sanitizer)) return refusal('reading', current);
      sanitizer = input.sanitizer;
    }
    const ppm = readNumber(input.sanitizerPpm);
    const ph = readNumber(input.ph);
    const alkalinity = readNumber(input.alkalinityPpm);
    const temp = readNumber(input.tempF);
    if (!ppm.ok || !ph.ok || !alkalinity.ok || !temp.ok) return refusal('reading', current);
    reading.sanitizer = sanitizer;
    reading.sanitizerPpm = ppm.value;
    reading.ph = ph.value;
    reading.alkalinityPpm = alkalinity.value;
    reading.tempF = temp.value;
  }
  if (input.kind === 'sauna_inspect') {
    reading.cedarBenchesWiped = readBool(input.cedarBenchesWiped);
    reading.rocksHeaterClearanceChecked = readBool(input.rocksHeaterClearanceChecked);
    reading.ventLatchClear = readBool(input.ventLatchClear);
  }

  const entry: SpaServiceEntry = {
    id: mintId(current, input.id),
    unitId: unit.id,
    kind: input.kind,
    dateIso: input.dateIso,
    note: scrubSpaNote(input.note ?? '', unit.id),
    ...reading,
  };
  return { ok: true, entries: [...current, entry], entry };
}

export function deleteSpaEntry(entries: readonly SpaServiceEntry[], id: string): SpaServiceEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.filter((entry) => entry.id !== id);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function normalizeRecord(value: unknown, taken: Set<string>, index: number): SpaServiceEntry | null {
  const record = asRecord(value);
  if (!record) return null;
  if (typeof record.unitId !== 'string' || typeof record.kind !== 'string') return null;
  const classified = classifyUnit(record.unitId.trim(), record.kind.trim());
  if (typeof classified !== 'string' || !isUnitId(classified)) return null;
  const unit = spaUnit(classified);
  if (!unit || !isKind(record.kind) || !kindsForUnit(unit.id).includes(record.kind)) return null;
  if (typeof record.dateIso !== 'string' || !isRealDay(record.dateIso)) return null;

  const reading = blankReading();
  if (record.kind === 'chemistry_check') {
    const sanitizer = typeof record.sanitizer === 'string' && isSanitizer(record.sanitizer) ? record.sanitizer : null;
    const ppm = readNumber(record.sanitizerPpm);
    const ph = readNumber(record.ph);
    const alkalinity = readNumber(record.alkalinityPpm);
    const temp = readNumber(record.tempF);
    reading.sanitizer = sanitizer;
    reading.sanitizerPpm = ppm.ok ? ppm.value : null;
    reading.ph = ph.ok ? ph.value : null;
    reading.alkalinityPpm = alkalinity.ok ? alkalinity.value : null;
    reading.tempF = temp.ok ? temp.value : null;
  }
  if (record.kind === 'sauna_inspect') {
    reading.cedarBenchesWiped = readBool(record.cedarBenchesWiped);
    reading.rocksHeaterClearanceChecked = readBool(record.rocksHeaterClearanceChecked);
    reading.ventLatchClear = readBool(record.ventLatchClear);
  }

  const id = uniqueId(typeof record.id === 'string' ? record.id.trim() : `loaded-${index + 1}`, taken);
  return {
    id,
    unitId: unit.id,
    kind: record.kind,
    dateIso: record.dateIso,
    note: scrubSpaNote(record.note, unit.id),
    ...reading,
  };
}

/** Accept a JSON array, or an object with an `entries` array. Anything else is an empty log. */
export function parseSpaLog(raw: unknown): SpaServiceEntry[] {
  let data = raw;
  if (typeof raw === 'string') {
    if (!raw.trim()) return [];
    try {
      data = JSON.parse(raw) as unknown;
    } catch {
      return [];
    }
  }
  let rows: unknown[] | null = null;
  if (Array.isArray(data)) rows = data;
  else if (asRecord(data) && Array.isArray(asRecord(data)?.entries)) rows = asRecord(data)?.entries as unknown[];
  if (!rows) return [];
  const taken = new Set<string>();
  const entries: SpaServiceEntry[] = [];
  rows.forEach((row, index) => {
    const entry = normalizeRecord(row, taken, index);
    if (entry) entries.push(entry);
  });
  return entries;
}

export function loadSpaLog(store: SpaStore): SpaServiceEntry[] {
  try {
    return parseSpaLog(store.getItem(SPA_LOG_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function saveSpaLog(store: SpaStore, entries: readonly SpaServiceEntry[]): boolean {
  try {
    store.setItem(SPA_LOG_STORAGE_KEY, JSON.stringify(parseSpaLog(entries)));
    return true;
  } catch {
    return false;
  }
}

function entriesForUnit(entries: readonly SpaServiceEntry[], unitId: SpaUnitId): SpaServiceEntry[] {
  const allowed = new Set<SpaServiceKind>(kindsForUnit(unitId));
  return entries.filter((entry) => entry.unitId === unitId && allowed.has(entry.kind) && isRealDay(entry.dateIso));
}

function latest(entries: readonly SpaServiceEntry[], kind?: SpaServiceKind): SpaServiceEntry | null {
  let best: SpaServiceEntry | null = null;
  let bestIndex = -1;
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (!entry) continue;
    if (kind && entry.kind !== kind) continue;
    if (!best) {
      best = entry;
      bestIndex = index;
      continue;
    }
    if (entry.dateIso > best.dateIso || (entry.dateIso === best.dateIso && index > bestIndex)) {
      best = entry;
      bestIndex = index;
    }
  }
  return best;
}

function chemistryReasons(entry: SpaServiceEntry): string[] {
  const band = spaUnit(entry.unitId)?.chemistry;
  if (!band || entry.kind !== 'chemistry_check') return [];
  const reasons: string[] = [];
  if (entry.ph != null && (entry.ph < band.phMin || entry.ph > band.phMax)) {
    reasons.push(`pH outside ${band.phMin}–${band.phMax}`);
  }
  if (
    entry.alkalinityPpm != null &&
    (entry.alkalinityPpm < band.alkalinityMinPpm || entry.alkalinityPpm > band.alkalinityMaxPpm)
  ) {
    reasons.push(`total alkalinity outside ${band.alkalinityMinPpm}–${band.alkalinityMaxPpm} ppm`);
  }
  if (entry.tempF != null && entry.tempF > band.tempMaxF) {
    reasons.push(`water temperature above ${band.tempMaxF}°F`);
  }
  if (entry.sanitizerPpm != null) {
    const min = entry.sanitizer === 'chlorine' ? band.chlorineMinPpm : band.bromineMinPpm;
    const max = entry.sanitizer === 'chlorine' ? band.chlorineMaxPpm : band.bromineMaxPpm;
    if (entry.sanitizerPpm < min || entry.sanitizerPpm > max) reasons.push(`sanitizer outside ${min}–${max} ppm`);
  }
  return reasons;
}

function saunaReasons(entry: SpaServiceEntry): string[] {
  if (entry.kind !== 'sauna_inspect') return [];
  const reasons: string[] = [];
  if (entry.cedarBenchesWiped === false) reasons.push('Cedar benches were not wiped');
  if (entry.rocksHeaterClearanceChecked === false) reasons.push('Rocks or heater clearance was not checked');
  if (entry.ventLatchClear === false) reasons.push('Vent latch was not clear');
  return reasons;
}

function healthFor(unit: SpaUnit, entries: readonly SpaServiceEntry[], todayIso: string): SpaUnitHealth {
  const mine = entriesForUnit(entries, unit.id);
  const last = latest(mine);
  const lastDrain = latest(mine, 'drain_refill');
  const todayOk = isRealDay(todayIso);
  const daysSinceCheck = last && todayOk ? spaDaysBetween(todayIso, last.dateIso) : null;
  const daysSinceDrain = lastDrain && todayOk ? spaDaysBetween(todayIso, lastDrain.dateIso) : null;
  const base = {
    unitId: unit.id,
    label: unit.label,
    house: unit.house,
    kind: unit.kind,
    lastCheckIso: last?.dateIso ?? null,
    lastDrainIso: lastDrain?.dateIso ?? null,
    daysSinceCheck,
    daysSinceDrain,
  };
  if (mine.length === 0) {
    return { ...base, status: 'unlogged', statusLabel: STATUS_LABEL.unlogged, reasons: [] };
  }

  const attention: string[] = [];
  const chemistry = latest(mine, 'chemistry_check');
  const inspect = latest(mine, 'sauna_inspect');
  if (chemistry) attention.push(...chemistryReasons(chemistry));
  if (inspect) attention.push(...saunaReasons(inspect));
  if (daysSinceDrain != null && daysSinceDrain > DRAIN_ATTENTION_DAYS) {
    attention.push('Drain and refill is older than 90 days');
  }
  if (attention.length > 0) {
    return { ...base, status: 'attention', statusLabel: STATUS_LABEL.attention, reasons: attention };
  }

  const cadence: string[] = [];
  if (daysSinceCheck != null && daysSinceCheck > CHECK_WINDOW_DAYS) cadence.push('Last check is older than 7 days');
  if (daysSinceDrain != null && daysSinceDrain > DRAIN_DUE_SOON_DAYS) {
    cadence.push('Drain and refill is older than 75 days');
  }
  if (cadence.length > 0) {
    return { ...base, status: 'due_soon', statusLabel: STATUS_LABEL.due_soon, reasons: cadence };
  }
  return { ...base, status: 'ready', statusLabel: STATUS_LABEL.ready, reasons: [] };
}

/** Status for each real spa unit. Same-day checks: the later entry in the array wins. */
export function evaluateSpaHealth(entries: readonly SpaServiceEntry[], todayIso: string): SpaUnitHealth[] {
  const list = asEntries(entries);
  const today = typeof todayIso === 'string' ? todayIso : '';
  return SPA_UNITS.map((unit) => healthFor(unit, list, today));
}

function flag(value: boolean | null, label: string): string {
  if (value == null) return `${label}: not recorded`;
  return `${label}: ${value ? 'yes' : 'no'}`;
}

function formatMeasure(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return String(rounded);
}

function entryLines(entry: SpaServiceEntry): string[] {
  const unit = spaUnit(entry.unitId);
  const lines = [`${entry.dateIso}  ${unit?.label ?? entry.unitId}  ${KIND_LABEL[entry.kind]}`];
  if (entry.kind === 'chemistry_check') {
    const parts: string[] = [];
    if (entry.sanitizer && entry.sanitizerPpm != null) parts.push(`${entry.sanitizer} ${formatMeasure(entry.sanitizerPpm)} ppm`);
    else if (entry.sanitizerPpm != null) parts.push(`sanitizer ${formatMeasure(entry.sanitizerPpm)} ppm`);
    if (entry.ph != null) parts.push(`pH ${formatMeasure(entry.ph)}`);
    if (entry.alkalinityPpm != null) parts.push(`alkalinity ${formatMeasure(entry.alkalinityPpm)} ppm`);
    if (entry.tempF != null) parts.push(`water ${formatMeasure(entry.tempF)}°F`);
    if (parts.length > 0) lines.push(`  ${parts.join(' · ')}`);
  }
  if (entry.kind === 'sauna_inspect') {
    lines.push(`  ${flag(entry.cedarBenchesWiped, SAUNA_INSPECTION_POINTS[0])}`);
    lines.push(`  ${flag(entry.rocksHeaterClearanceChecked, SAUNA_INSPECTION_POINTS[1])}`);
    lines.push(`  ${flag(entry.ventLatchClear, SAUNA_INSPECTION_POINTS[2])}`);
  }
  if (entry.note) lines.push(`  ${entry.note}`);
  return lines;
}

function partnerSafe(text: string, hideLindon: boolean): string {
  if (!hideLindon) return text;
  return text.replace(/\blindon\b/gi, '');
}

export function formatSpaLogText(entries: readonly SpaServiceEntry[], options: SpaLogOptions = {}): string {
  const list = asEntries(entries);
  const today = resolveSpaToday(options.todayIso);
  const partner = options.hideLindon === true;
  const health = evaluateSpaHealth(list, today);
  const lines: string[] = ['Spa & Sauna Turnover Log', `As of ${today}`, ''];
  for (const unit of health) {
    lines.push(unit.label);
    lines.push(`Status: ${unit.statusLabel}`);
    lines.push(`Last check: ${unit.lastCheckIso ?? 'Not logged'}`);
    lines.push(`Last drain and refill: ${unit.lastDrainIso ?? 'Not logged'}`);
    if (unit.reasons.length > 0) lines.push(unit.reasons.join(' · '));
    lines.push('');
  }
  if (list.length === 0) lines.push('No service entries yet.');
  else {
    lines.push('Service entries');
    const ordered = list.slice().sort((a, b) => b.dateIso.localeCompare(a.dateIso) || a.id.localeCompare(b.id));
    for (const entry of ordered) lines.push(...entryLines(entry), '');
  }
  const scope = spaScopeNote(partner);
  if (scope) lines.push('', scope);
  lines.push('', SPA_HONESTY_DISCLAIMER);
  return `${partnerSafe(lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(), partner)}\n`;
}

/** Quote commas, quotes, and line breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeSpaCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

const CSV_HEADER = [
  'id',
  'unit_id',
  'unit_label',
  'house',
  'kind',
  'kind_label',
  'date',
  'note',
  'sanitizer',
  'sanitizer_ppm',
  'ph',
  'alkalinity_ppm',
  'temp_f',
  'cedar_benches_wiped',
  'rocks_heater_clearance_checked',
  'vent_latch_clear',
  'unit_status',
] as const;

function csvFlag(value: boolean | null): string {
  if (value == null) return '';
  return value ? 'yes' : 'no';
}

function csvNumber(value: number | null): string {
  return value == null ? '' : formatMeasure(value);
}

export function exportSpaLogCsv(entries: readonly SpaServiceEntry[], options: SpaLogOptions = {}): string {
  const list = asEntries(entries);
  const today = resolveSpaToday(options.todayIso);
  const partner = options.hideLindon === true;
  const health = new Map(evaluateSpaHealth(list, today).map((unit) => [unit.unitId, unit.status]));
  const lines = [CSV_HEADER.join(',')];
  const ordered = list.slice().sort((a, b) => b.dateIso.localeCompare(a.dateIso) || a.id.localeCompare(b.id));
  for (const entry of ordered) {
    const unit = spaUnit(entry.unitId);
    const chemistry = entry.kind === 'chemistry_check';
    const row = [
      entry.id,
      entry.unitId,
      unit?.label ?? entry.unitId,
      entry.unitId.startsWith('ranch') ? 'ranch' : 'river',
      entry.kind,
      KIND_LABEL[entry.kind],
      entry.dateIso,
      scrubSpaNote(entry.note, entry.unitId),
      chemistry ? (entry.sanitizer ?? '') : '',
      chemistry ? csvNumber(entry.sanitizerPpm) : '',
      chemistry ? csvNumber(entry.ph) : '',
      chemistry ? csvNumber(entry.alkalinityPpm) : '',
      chemistry ? csvNumber(entry.tempF) : '',
      entry.kind === 'sauna_inspect' ? csvFlag(entry.cedarBenchesWiped) : '',
      entry.kind === 'sauna_inspect' ? csvFlag(entry.rocksHeaterClearanceChecked) : '',
      entry.kind === 'sauna_inspect' ? csvFlag(entry.ventLatchClear) : '',
      health.get(entry.unitId) ?? '',
    ];
    lines.push(row.map((cell) => escapeSpaCsvCell(cell)).join(','));
  }
  lines.push('');
  lines.push('disclaimer');
  lines.push(escapeSpaCsvCell(SPA_HONESTY_DISCLAIMER));
  return `${partnerSafe(lines.join('\n'), partner)}\n`;
}

function publicEntry(entry: SpaServiceEntry) {
  return {
    id: entry.id,
    unitId: entry.unitId,
    kind: entry.kind,
    kindLabel: KIND_LABEL[entry.kind],
    dateIso: entry.dateIso,
    note: scrubSpaNote(entry.note, entry.unitId),
    sanitizer: entry.kind === 'chemistry_check' ? entry.sanitizer : null,
    sanitizerPpm: entry.kind === 'chemistry_check' ? entry.sanitizerPpm : null,
    ph: entry.kind === 'chemistry_check' ? entry.ph : null,
    alkalinityPpm: entry.kind === 'chemistry_check' ? entry.alkalinityPpm : null,
    tempF: entry.kind === 'chemistry_check' ? entry.tempF : null,
    cedarBenchesWiped: entry.kind === 'sauna_inspect' ? entry.cedarBenchesWiped : null,
    rocksHeaterClearanceChecked: entry.kind === 'sauna_inspect' ? entry.rocksHeaterClearanceChecked : null,
    ventLatchClear: entry.kind === 'sauna_inspect' ? entry.ventLatchClear : null,
  };
}

export function exportSpaLogJson(entries: readonly SpaServiceEntry[], options: SpaLogOptions = {}): string {
  const list = asEntries(entries);
  const today = resolveSpaToday(options.todayIso);
  const partner = options.hideLindon === true;
  const payload: Record<string, unknown> = {
    title: 'Spa & Sauna Turnover Log',
    storageKey: SPA_LOG_STORAGE_KEY,
    asOf: today,
    partnerView: partner,
    disclaimer: SPA_HONESTY_DISCLAIMER,
    units: evaluateSpaHealth(list, today).map((unit) => ({
      unitId: unit.unitId,
      label: unit.label,
      house: unit.house,
      kind: unit.kind,
      status: unit.status,
      statusLabel: unit.statusLabel,
      lastCheckIso: unit.lastCheckIso,
      lastDrainIso: unit.lastDrainIso,
      daysSinceCheck: unit.daysSinceCheck,
      daysSinceDrain: unit.daysSinceDrain,
      reasons: unit.reasons,
    })),
    entries: list.map(publicEntry),
  };
  if (!partner) payload.scopeNote = LINDON_SPA_SCOPE_NOTE;
  return `${JSON.stringify(payload, null, 2)}\n`;
}
