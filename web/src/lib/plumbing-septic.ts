/**
 * Owner preventive log for water heaters, hose bibs, drains, crawlspace moisture,
 * and the Provo Canyon River House septic tank.
 *
 * River is the only house on septic. Ranch and Lindon are on city sewer.
 * Every checkpoint starts unlogged. The history ledger starts empty.
 * A partner session passes `hideLindon` and leaves Lindon rows in
 * `uml-plumbing-septic-v1` untouched.
 */

export const PLUMBING_STORAGE_KEY = 'uml-plumbing-septic-v1';
export const PLUMBING_VERSION = 1;
export const PLUMBING_DUE_SOON_DAYS = 30;

export const WATER_HEATER_FLUSH_DAYS = 365;
export const HOSE_BIB_DAYS = 365;
export const SEPTIC_PUMP_DAYS = 730;
export const LEACH_FIELD_DAYS = 365;
export const CRAWLSPACE_MOISTURE_DAYS = 90;
export const GREASE_TRAP_DAYS = 180;
export const BACKFLOW_DRAIN_DAYS = 365;
export const DRAIN_TRAP_DAYS = 180;

const NOTE_LIMIT = 400;

export const HONESTY_NOTICE =
  'Confirm licensed plumber or county septic pumper inspection reports on file; this desk is a preventive maintenance tracker, not engineering certification.';

export const PLUMBING_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type PlumbingHouseId = (typeof PLUMBING_HOUSES)[number];

export const PLUMBING_KINDS = [
  'septic_pump',
  'leach_field',
  'water_heater_flush',
  'hose_bib',
  'crawlspace_moisture',
  'grease_trap',
  'backflow_drain',
  'drain_trap',
] as const;
export type PlumbingKind = (typeof PLUMBING_KINDS)[number];

export const PLUMBING_STATUSES = ['unlogged', 'current', 'due_soon', 'overdue'] as const;
export type PlumbingStatus = (typeof PLUMBING_STATUSES)[number];

export const HOUSE_LABEL: Record<PlumbingHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const KIND_LABEL: Record<PlumbingKind, string> = {
  septic_pump: 'Septic tank pump-out',
  leach_field: 'Effluent filter and leach field',
  water_heater_flush: 'Water-heater flush',
  hose_bib: 'Hose-bib winterization',
  crawlspace_moisture: 'Moisture check',
  grease_trap: 'Grease and trap cleanout',
  backflow_drain: 'Backflow preventer drain',
  drain_trap: 'Drain and trap check',
};

export const STATUS_LABEL: Record<PlumbingStatus, string> = {
  unlogged: 'Unlogged',
  current: 'Current',
  due_soon: 'Due ≤30d',
  overdue: 'Overdue',
};

export type PlumbingSewer = 'septic' | 'municipal';

export type PlumbingSystem = {
  id: string;
  house: PlumbingHouseId;
  sewer: PlumbingSewer;
  kind: PlumbingKind;
  label: string;
  detail: string;
  intervalDays: number;
};

export type PlumbingEntry = {
  id: string;
  systemId: string;
  house: PlumbingHouseId;
  kind: PlumbingKind;
  serviceIso: string;
  note: string;
};

export type PlumbingLog = {
  version: number;
  history: PlumbingEntry[];
};

export type PlumbingQuery = {
  hideLindon?: boolean;
  todayIso?: string;
  house?: PlumbingHouseId | 'all';
};

export type PlumbingStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type PlumbingRefusal = 'hidden' | 'septic' | 'system' | 'date' | 'not_found';

export type PlumbingWriteResult =
  | { ok: true; log: PlumbingLog }
  | { ok: false; reason: PlumbingRefusal; log: PlumbingLog };

export type PlumbingServiceDraft = {
  systemId?: string;
  house?: string;
  kind?: string;
  serviceIso?: string;
  note?: string;
};

export type PlumbingSystemRow = {
  id: string;
  house: PlumbingHouseId;
  houseLabel: string;
  sewer: PlumbingSewer;
  kind: PlumbingKind;
  kindLabel: string;
  label: string;
  detail: string;
  intervalDays: number;
  status: PlumbingStatus;
  statusLabel: string;
  lastServiceIso: string | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
  lastNote: string;
};

export type PlumbingHistoryRow = PlumbingEntry & {
  houseLabel: string;
  label: string;
};

export type PlumbingKpis = {
  tracked: number;
  current: number;
  dueSoon: number;
  overdue: number;
  unlogged: number;
};

export const PLUMBING_SYSTEMS: readonly PlumbingSystem[] = [
  {
    id: 'river-septic-pump',
    house: 'river',
    sewer: 'septic',
    kind: 'septic_pump',
    label: 'Septic Tank Pump-Out',
    detail: 'Pump the septic tank. Provo Canyon River House is the only house on septic. Repeat about every 24 months.',
    intervalDays: SEPTIC_PUMP_DAYS,
  },
  {
    id: 'river-leach-field',
    house: 'river',
    sewer: 'septic',
    kind: 'leach_field',
    label: 'Septic Effluent Filter & Leach-Field Inspection',
    detail: 'Inspect the effluent filter and the leach field for the River House septic system.',
    intervalDays: LEACH_FIELD_DAYS,
  },
  {
    id: 'river-water-heater',
    house: 'river',
    sewer: 'septic',
    kind: 'water_heater_flush',
    label: 'Main Lodge & Rec Wing Water-Heater Flush',
    detail: 'Flush the main lodge and recreation wing water heaters.',
    intervalDays: WATER_HEATER_FLUSH_DAYS,
  },
  {
    id: 'river-hose-bib',
    house: 'river',
    sewer: 'septic',
    kind: 'hose_bib',
    label: 'Exterior Hose-Bib Winterization',
    detail: 'Winterize the exterior hose bibs before a hard freeze.',
    intervalDays: HOSE_BIB_DAYS,
  },
  {
    id: 'river-crawlspace',
    house: 'river',
    sewer: 'septic',
    kind: 'crawlspace_moisture',
    label: 'Sump/Crawlspace Moisture Check',
    detail: 'Check the sump and crawlspace for standing moisture.',
    intervalDays: CRAWLSPACE_MOISTURE_DAYS,
  },
  {
    id: 'ranch-water-heater-main',
    house: 'ranch',
    sewer: 'municipal',
    kind: 'water_heater_flush',
    label: 'Main House Water-Heater Flush',
    detail: 'Flush the main house water heater. This house is on city sewer.',
    intervalDays: WATER_HEATER_FLUSH_DAYS,
  },
  {
    id: 'ranch-water-heater-casita',
    house: 'ranch',
    sewer: 'municipal',
    kind: 'water_heater_flush',
    label: 'Detached Casita Water-Heater Flush',
    detail: 'Flush the detached casita water heater.',
    intervalDays: WATER_HEATER_FLUSH_DAYS,
  },
  {
    id: 'ranch-grease-trap',
    house: 'ranch',
    sewer: 'municipal',
    kind: 'grease_trap',
    label: 'Kitchen Grease/Trap Cleanout',
    detail: 'Clean the kitchen grease trap.',
    intervalDays: GREASE_TRAP_DAYS,
  },
  {
    id: 'ranch-hose-bib',
    house: 'ranch',
    sewer: 'municipal',
    kind: 'hose_bib',
    label: 'Exterior Hose-Bib Winterization',
    detail: 'Winterize the exterior hose bibs before a hard freeze.',
    intervalDays: HOSE_BIB_DAYS,
  },
  {
    id: 'ranch-backflow',
    house: 'ranch',
    sewer: 'municipal',
    kind: 'backflow_drain',
    label: 'Irrigation Backflow Preventer Drain',
    detail: 'Drain the irrigation backflow preventer before a hard freeze.',
    intervalDays: BACKFLOW_DRAIN_DAYS,
  },
  {
    id: 'lindon-water-heater',
    house: 'lindon',
    sewer: 'municipal',
    kind: 'water_heater_flush',
    label: 'Residential Water-Heater Flush',
    detail: 'Flush the residential water heater. This house is on city sewer.',
    intervalDays: WATER_HEATER_FLUSH_DAYS,
  },
  {
    id: 'lindon-hose-bib',
    house: 'lindon',
    sewer: 'municipal',
    kind: 'hose_bib',
    label: 'Exterior Hose-Bib Winterization',
    detail: 'Winterize the exterior hose bibs before a hard freeze.',
    intervalDays: HOSE_BIB_DAYS,
  },
  {
    id: 'lindon-drain-trap',
    house: 'lindon',
    sewer: 'municipal',
    kind: 'drain_trap',
    label: 'Kitchen/Bath Drain & Trap Check',
    detail: 'Check the kitchen and bath drains and traps.',
    intervalDays: DRAIN_TRAP_DAYS,
  },
  {
    id: 'lindon-crawlspace',
    house: 'lindon',
    sewer: 'municipal',
    kind: 'crawlspace_moisture',
    label: 'Crawlspace/Shutoff Moisture Check',
    detail: 'Check the crawlspace and the main water shutoff for moisture.',
    intervalDays: CRAWLSPACE_MOISTURE_DAYS,
  },
];

export function visiblePlumbingHouses(hideLindon = false): PlumbingHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...PLUMBING_HOUSES];
}

export function isSepticKind(kind: unknown): boolean {
  if (typeof kind !== 'string') return false;
  const normalized = kind.trim().toLowerCase();
  return normalized === 'leach_field' || normalized.startsWith('septic_');
}

export function isPlumbingIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function resolvePlumbingToday(todayIso?: string): string {
  if (isPlumbingIsoDate(todayIso)) return todayIso;
  return new Date().toISOString().slice(0, 10);
}

function diffDays(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso}T00:00:00.000Z`);
  const to = Date.parse(`${toIso}T00:00:00.000Z`);
  return Math.round((to - from) / 86_400_000);
}

function addDays(iso: string, days: number): string {
  const utc = Date.parse(`${iso}T00:00:00.000Z`);
  return new Date(utc + days * 86_400_000).toISOString().slice(0, 10);
}

/** Pure UTC status. Due soon means 30 or fewer days remain. Overdue means the interval has passed. */
export function evaluatePlumbingSystem(
  system: { intervalDays: number; lastServiceIso?: string | null },
  todayIso?: string,
): PlumbingStatus {
  const today = resolvePlumbingToday(todayIso);
  const last = typeof system.lastServiceIso === 'string' ? system.lastServiceIso : null;
  if (!isPlumbingIsoDate(last)) return 'unlogged';
  if (!Number.isInteger(system.intervalDays) || system.intervalDays < 1) return 'unlogged';
  const remaining = system.intervalDays - diffDays(last, today);
  if (remaining < 0) return 'overdue';
  if (remaining <= PLUMBING_DUE_SOON_DAYS) return 'due_soon';
  return 'current';
}

function describeDue(intervalDays: number, lastServiceIso: string | null, todayIso: string) {
  const status = evaluatePlumbingSystem({ intervalDays, lastServiceIso }, todayIso);
  if (!isPlumbingIsoDate(lastServiceIso)) {
    return { status, daysRemaining: null as number | null, nextDueIso: null as string | null };
  }
  return {
    status,
    daysRemaining: intervalDays - diffDays(lastServiceIso, todayIso),
    nextDueIso: addDays(lastServiceIso, intervalDays),
  };
}

function asHouse(value: unknown): PlumbingHouseId | null {
  if (value === 'river' || value === 'ranch' || value === 'lindon') return value;
  return null;
}

function isKind(value: string): value is PlumbingKind {
  return (PLUMBING_KINDS as readonly string[]).includes(value);
}

function secretPatterns(): RegExp[] {
  return [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /(?:\+\d{1,3}[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}\b/g,
    /\b\d{10,11}\b/g,
    /\b(?:door|lock|gate|entry|lockbox|garage|keypad)\s*codes?\s*(?:is|of|:|=)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{1,24}/gi,
    /\b(?:door|lock|gate|entry|lockbox|garage|keypad)\s*codes?\b/gi,
    /\b(?:wi-?fi|wifi|wireless)(?:\s+\S+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:wi-?fi|wifi|wireless)\s+(?:password|passcode|pass|pwd|key)\b/gi,
    /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
    /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
    /\b\d[\d,]*(?:\.\d{2})\s*dollars\b/gi,
    /\b(?:usd|dollars)\s*\$?\s*\d[\d,]*(?:\.\d{1,2})?/gi,
    /\$/g,
  ];
}

function amenityPatterns(house: PlumbingHouseId): RegExp[] {
  if (house === 'river') {
    return [/\bfenced\s+yards?\b/gi, /\bpool\s+tables?\b/gi, /\barcades?\b/gi];
  }
  const shared = [
    /\bbarrel\s+saunas?\b/gi,
    /\bsaunas?\b/gi,
    /\bseptic(?:\s+(?:tanks?|systems?))?\b/gi,
    /\bleach(?:\s*|-)+fields?\b/gi,
    /\bev\s+chargers?\b/gi,
  ];
  if (house === 'ranch') {
    return [...shared, /\briver\s*front(?:age)?\b/gi];
  }
  return [...shared, /\bhot\s+tubs?\b/gi, /\bgame\s+rooms?\b/gi];
}

function tidyNote(text: string): string {
  const flat = text
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, (match) => match.trim())
    .replace(/([,.;:])(?:\s*[,.;:])+/g, (match) => match.slice(0, 1))
    .replace(/\(\s*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[,\s;:]+/, '')
    .replace(/[,\s;:]+$/, '')
    .trim();
  if (!/[A-Za-z0-9]/.test(flat)) return '';
  return flat.slice(0, NOTE_LIMIT).trim();
}

/** Drop phones, emails, prices, door codes, Wi-Fi passwords, and amenities that are not on this house. */
export function scrubPlumbingNote(value: unknown, house?: unknown): string {
  if (typeof value !== 'string') return '';
  let next = value.replace(/[\u200B-\u200D\uFEFF]/g, '');
  for (let pass = 0; pass < 3; pass += 1) {
    const before = next;
    for (const pattern of secretPatterns()) next = next.replace(pattern, ' ');
    if (next === before) break;
  }
  const houseId = asHouse(house);
  if (houseId) {
    for (const pattern of amenityPatterns(houseId)) next = next.replace(pattern, ' ');
  }
  return tidyNote(next);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function systemById(id: string): PlumbingSystem | null {
  return PLUMBING_SYSTEMS.find((system) => system.id === id) ?? null;
}

function sanitizeEntry(value: unknown): PlumbingEntry | null {
  if (!isRecord(value)) return null;
  const id = typeof value.id === 'string' ? value.id.trim() : '';
  if (!/^[A-Za-z0-9][A-Za-z0-9:_-]{0,96}$/.test(id)) return null;
  const systemId = typeof value.systemId === 'string' ? value.systemId.trim() : '';
  const system = systemById(systemId);
  if (!system) return null;
  if (value.house !== system.house || value.kind !== system.kind) return null;
  if (system.house !== 'river' && isSepticKind(system.kind)) return null;
  if (typeof value.serviceIso !== 'string' || !isPlumbingIsoDate(value.serviceIso)) return null;
  return {
    id,
    systemId: system.id,
    house: system.house,
    kind: system.kind,
    serviceIso: value.serviceIso,
    note: scrubPlumbingNote(typeof value.note === 'string' ? value.note : '', system.house),
  };
}

export function emptyPlumbingLog(): PlumbingLog {
  return { version: PLUMBING_VERSION, history: [] };
}

function cleanLog(state: PlumbingLog | null | undefined): PlumbingLog {
  const source = state && Array.isArray(state.history) ? state.history : [];
  const history: PlumbingEntry[] = [];
  const seen = new Set<string>();
  for (const row of source) {
    const entry = sanitizeEntry(row);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    history.push(entry);
  }
  return { version: PLUMBING_VERSION, history };
}

function present(log: PlumbingLog, opts?: { hideLindon?: boolean }): PlumbingLog {
  if (opts?.hideLindon !== true) return log;
  return {
    version: PLUMBING_VERSION,
    history: log.history.filter((entry) => entry.house !== 'lindon'),
  };
}

function fail(log: PlumbingLog, reason: PlumbingRefusal, opts?: PlumbingQuery): PlumbingWriteResult {
  return { ok: false, reason, log: present(log, opts) };
}

function wantsHouse(query: PlumbingQuery | undefined, house: PlumbingHouseId): boolean {
  if (query?.hideLindon === true && house === 'lindon') return false;
  const selected = query?.house;
  if (selected && selected !== 'all' && selected !== house) return false;
  return true;
}

function latestEntry(history: readonly PlumbingEntry[], systemId: string): PlumbingEntry | null {
  let best: PlumbingEntry | null = null;
  for (const entry of history) {
    if (entry.systemId !== systemId) continue;
    if (!best || entry.serviceIso > best.serviceIso || (entry.serviceIso === best.serviceIso && entry.id > best.id)) {
      best = entry;
    }
  }
  return best;
}

function visibleHistory(state: PlumbingLog | null | undefined, query?: PlumbingQuery): PlumbingEntry[] {
  const hide = query?.hideLindon === true;
  return cleanLog(state).history.filter((entry) => {
    if (hide && entry.house === 'lindon') return false;
    return wantsHouse(query, entry.house);
  });
}

export function listPlumbingSystems(state: PlumbingLog | null | undefined, query?: PlumbingQuery): PlumbingSystemRow[] {
  const today = resolvePlumbingToday(query?.todayIso);
  const history = visibleHistory(state, { hideLindon: query?.hideLindon });
  return PLUMBING_SYSTEMS.filter((system) => wantsHouse(query, system.house)).map((system) => {
    const latest = latestEntry(history, system.id);
    const due = describeDue(system.intervalDays, latest?.serviceIso ?? null, today);
    return {
      id: system.id,
      house: system.house,
      houseLabel: HOUSE_LABEL[system.house],
      sewer: system.sewer,
      kind: system.kind,
      kindLabel: KIND_LABEL[system.kind],
      label: system.label,
      detail: system.detail,
      intervalDays: system.intervalDays,
      status: due.status,
      statusLabel: STATUS_LABEL[due.status],
      lastServiceIso: latest?.serviceIso ?? null,
      daysRemaining: due.daysRemaining,
      nextDueIso: due.nextDueIso,
      lastNote: latest?.note ?? '',
    };
  });
}

export function listPlumbingHistory(state: PlumbingLog | null | undefined, query?: PlumbingQuery): PlumbingHistoryRow[] {
  return visibleHistory(state, query)
    .map((entry) => ({
      ...entry,
      houseLabel: HOUSE_LABEL[entry.house],
      label: systemById(entry.systemId)?.label ?? entry.systemId,
    }))
    .sort((a, b) => {
      if (a.serviceIso !== b.serviceIso) return a.serviceIso < b.serviceIso ? 1 : -1;
      return a.id < b.id ? 1 : -1;
    });
}

export function plumbingKpis(state: PlumbingLog | null | undefined, query?: PlumbingQuery): PlumbingKpis {
  const rows = listPlumbingSystems(state, query);
  return {
    tracked: rows.length,
    current: rows.filter((row) => row.status === 'current').length,
    dueSoon: rows.filter((row) => row.status === 'due_soon').length,
    overdue: rows.filter((row) => row.status === 'overdue').length,
    unlogged: rows.filter((row) => row.status === 'unlogged').length,
  };
}

function joinList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

export function plumbingDeskLead(hideLindon = false): string {
  const names = joinList(visiblePlumbingHouses(hideLindon).map((house) => HOUSE_LABEL[house]));
  return `Preventive service log for ${names}. Water-heater flushes, hose-bib winterization, drain checks, and moisture checks stay unlogged until a date is entered. Septic tank pumping and leach-field inspections stay on Provo Canyon River House.`;
}

export function septicSpotlight(hideLindon = false): string {
  if (hideLindon) {
    return 'Septic applies strictly to Provo Canyon River House. Utah Mountain Ranch is on city sewer.';
  }
  return 'Septic applies strictly to Provo Canyon River House. Utah Mountain Ranch and Lindon House are on city sewer.';
}

export function plumbingRefusalMessage(reason: PlumbingRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'septic') return 'Septic pump-out and leach-field checks are logged only for Provo Canyon River House.';
  if (reason === 'date') return 'Enter a service date on or before today.';
  if (reason === 'not_found') return 'That service entry is not on this desk.';
  return 'Choose a system that belongs on this house.';
}

function sewerPhrase(sewer: PlumbingSewer): string {
  return sewer === 'septic' ? 'septic' : 'city sewer';
}

export function formatPlumbingSummaryText(state: PlumbingLog | null | undefined, query?: PlumbingQuery): string {
  const today = resolvePlumbingToday(query?.todayIso);
  const hide = query?.hideLindon === true;
  const rows = listPlumbingSystems(state, { ...query, todayIso: today });
  const history = listPlumbingHistory(state, { ...query, todayIso: today });
  const kpis = plumbingKpis(state, { ...query, todayIso: today });
  const lines = [
    'Mechanical & Septic Service Summary',
    `As of ${today}`,
    '',
    septicSpotlight(hide),
    '',
  ];
  for (const house of visiblePlumbingHouses(hide)) {
    if (!wantsHouse(query, house)) continue;
    const group = rows.filter((row) => row.house === house);
    if (group.length === 0) continue;
    lines.push(`${HOUSE_LABEL[house]} — ${sewerPhrase(group[0]?.sewer ?? 'municipal')}`);
    for (const row of group) {
      lines.push(`${row.label} (${row.kind}, every ${row.intervalDays} days)`);
      lines.push(`  Status: ${row.statusLabel}`);
      lines.push(`  Last service: ${row.lastServiceIso ?? 'not logged'}`);
      if (row.nextDueIso) lines.push(`  Next due: ${row.nextDueIso}`);
      if (row.lastNote) lines.push(`  Note: ${row.lastNote}`);
    }
    lines.push('');
  }
  lines.push(
    `Systems tracked: ${kpis.tracked}. Current: ${kpis.current}. Due within 30 days: ${kpis.dueSoon}. Overdue: ${kpis.overdue}. Unlogged: ${kpis.unlogged}.`,
  );
  lines.push('');
  lines.push('Service history');
  if (history.length === 0) lines.push('No service has been logged.');
  for (const entry of history) {
    const bits = [entry.serviceIso, entry.houseLabel, entry.label];
    if (entry.note) bits.push(entry.note);
    lines.push(bits.join(' · '));
  }
  lines.push('');
  lines.push(HONESTY_NOTICE);
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Quote commas, quotes, and line breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapePlumbingCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

const CSV_HEADER = [
  'record',
  'house',
  'house_label',
  'system_id',
  'kind',
  'label',
  'interval_days',
  'service_iso',
  'status',
  'days_remaining',
  'note',
  'honesty_notice',
];

export function exportPlumbingCsv(state: PlumbingLog | null | undefined, query?: PlumbingQuery): string {
  const today = resolvePlumbingToday(query?.todayIso);
  const scoped = { ...query, todayIso: today };
  const systems = listPlumbingSystems(state, scoped);
  const history = listPlumbingHistory(state, scoped);
  const lines = [CSV_HEADER.map((cell) => escapePlumbingCsvCell(cell)).join(',')];
  let noticePlaced = false;
  const push = (cells: string[]) => {
    lines.push(cells.map((cell) => escapePlumbingCsvCell(cell)).join(','));
  };
  if (systems.length === 0 && history.length === 0) {
    push(['notice', '', '', '', '', '', '', '', '', '', '', HONESTY_NOTICE]);
    noticePlaced = true;
  }
  for (const row of systems) {
    const includeNotice = !noticePlaced;
    if (includeNotice) noticePlaced = true;
    push([
      'system',
      row.house,
      row.houseLabel,
      row.id,
      row.kind,
      row.label,
      String(row.intervalDays),
      row.lastServiceIso ?? '',
      row.status,
      row.daysRemaining == null ? '' : String(row.daysRemaining),
      row.lastNote,
      includeNotice ? HONESTY_NOTICE : '',
    ]);
  }
  for (const entry of history) {
    const system = systemById(entry.systemId);
    const includeNotice = !noticePlaced;
    if (includeNotice) noticePlaced = true;
    push([
      'history',
      entry.house,
      entry.houseLabel,
      entry.systemId,
      entry.kind,
      entry.label,
      system ? String(system.intervalDays) : '',
      entry.serviceIso,
      'logged',
      '',
      entry.note,
      includeNotice ? HONESTY_NOTICE : '',
    ]);
  }
  return `${lines.join('\n')}\n`;
}

export function exportPlumbingJson(state: PlumbingLog | null | undefined, query?: PlumbingQuery): string {
  const today = resolvePlumbingToday(query?.todayIso);
  const scoped = { ...query, todayIso: today };
  const hide = query?.hideLindon === true;
  const body = {
    version: PLUMBING_VERSION,
    asOf: today,
    partnerView: hide,
    honestyNotice: HONESTY_NOTICE,
    spotlight: septicSpotlight(hide),
    kpis: plumbingKpis(state, scoped),
    systems: listPlumbingSystems(state, scoped).map((row) => ({
      id: row.id,
      house: row.house,
      houseLabel: row.houseLabel,
      sewer: row.sewer,
      kind: row.kind,
      label: row.label,
      intervalDays: row.intervalDays,
      status: row.status,
      lastServiceIso: row.lastServiceIso,
      daysRemaining: row.daysRemaining,
      nextDueIso: row.nextDueIso,
      lastNote: row.lastNote,
    })),
    history: listPlumbingHistory(state, scoped).map((entry) => ({
      id: entry.id,
      systemId: entry.systemId,
      house: entry.house,
      houseLabel: entry.houseLabel,
      kind: entry.kind,
      label: entry.label,
      serviceIso: entry.serviceIso,
      note: entry.note,
    })),
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

function hintedKind(draft: PlumbingServiceDraft): string | null {
  if (typeof draft.kind !== 'string') return null;
  const kind = draft.kind.trim().toLowerCase();
  return kind || null;
}

function resolveSystem(draft: PlumbingServiceDraft, house: PlumbingHouseId | null, kind: string | null): PlumbingSystem | null {
  if (typeof draft.systemId === 'string' && draft.systemId.trim()) {
    const found = systemById(draft.systemId.trim());
    if (!found) return null;
    if (house && house !== found.house) return null;
    if (kind && kind !== found.kind) return null;
    return found;
  }
  if (!house || !kind || !isKind(kind)) return null;
  const matches = PLUMBING_SYSTEMS.filter((system) => system.house === house && system.kind === kind);
  return matches.length === 1 ? (matches[0] ?? null) : null;
}

function nextEntryId(history: readonly PlumbingEntry[], systemId: string, serviceIso: string): string {
  const taken = new Set(history.map((entry) => entry.id));
  const base = `ps-${systemId}-${serviceIso}`;
  let n = 1;
  let id = `${base}-${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `${base}-${n}`;
  }
  return id;
}

export function recordPlumbingService(
  state: PlumbingLog | null | undefined,
  draft: PlumbingServiceDraft,
  opts?: PlumbingQuery,
): PlumbingWriteResult {
  const clean = cleanLog(state);
  const house = asHouse(draft.house);
  const kind = hintedKind(draft);
  if (house === 'lindon' && opts?.hideLindon === true) return fail(clean, 'hidden', opts);
  if (house && kind && isSepticKind(kind) && house !== 'river') return fail(clean, 'septic', opts);
  const system = resolveSystem(draft, house, kind);
  if (!system) {
    if (kind && isSepticKind(kind) && house !== 'river') return fail(clean, 'septic', opts);
    return fail(clean, 'system', opts);
  }
  if (system.house === 'lindon' && opts?.hideLindon === true) return fail(clean, 'hidden', opts);
  if (system.house !== 'river' && isSepticKind(system.kind)) return fail(clean, 'septic', opts);
  const today = resolvePlumbingToday(opts?.todayIso);
  if (!isPlumbingIsoDate(draft.serviceIso) || draft.serviceIso > today) return fail(clean, 'date', opts);
  const entry: PlumbingEntry = {
    id: nextEntryId(clean.history, system.id, draft.serviceIso),
    systemId: system.id,
    house: system.house,
    kind: system.kind,
    serviceIso: draft.serviceIso,
    note: scrubPlumbingNote(draft.note ?? '', system.house),
  };
  return {
    ok: true,
    log: present({ version: PLUMBING_VERSION, history: [...clean.history, entry] }, opts),
  };
}

export function updatePlumbingEntry(
  state: PlumbingLog | null | undefined,
  id: string,
  patch: { serviceIso?: string; note?: string },
  opts?: PlumbingQuery,
): PlumbingWriteResult {
  const clean = cleanLog(state);
  const existing = clean.history.find((entry) => entry.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  if (existing.house !== 'river' && isSepticKind(existing.kind)) return fail(clean, 'septic', opts);
  let serviceIso = existing.serviceIso;
  if (patch.serviceIso !== undefined) {
    const today = resolvePlumbingToday(opts?.todayIso);
    if (!isPlumbingIsoDate(patch.serviceIso) || patch.serviceIso > today) return fail(clean, 'date', opts);
    serviceIso = patch.serviceIso;
  }
  const note = patch.note !== undefined ? scrubPlumbingNote(patch.note, existing.house) : existing.note;
  const history = clean.history.map((entry) => (entry.id === id ? { ...entry, serviceIso, note } : entry));
  return { ok: true, log: present({ version: PLUMBING_VERSION, history }, opts) };
}

export function deletePlumbingEntry(
  state: PlumbingLog | null | undefined,
  id: string,
  opts?: PlumbingQuery,
): PlumbingWriteResult {
  const clean = cleanLog(state);
  const existing = clean.history.find((entry) => entry.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const history = clean.history.filter((entry) => entry.id !== id);
  return { ok: true, log: present({ version: PLUMBING_VERSION, history }, opts) };
}

function readRaw(store: PlumbingStorage): { ok: true; raw: string | null } | { ok: false } {
  try {
    return { ok: true, raw: store.getItem(PLUMBING_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function readHistoryArray(raw: string | null): unknown[] | null {
  if (raw == null || raw.trim() === '') return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (isRecord(parsed) && Array.isArray(parsed.history)) {
      if (parsed.version != null && parsed.version !== PLUMBING_VERSION) return null;
      return parsed.history;
    }
    return null;
  } catch {
    return null;
  }
}

function rawLindonRows(rows: readonly unknown[]): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== 'lindon') continue;
    kept.push({ ...row });
  }
  return kept;
}

function renameCollisions(visible: readonly PlumbingEntry[], kept: readonly Record<string, unknown>[]): PlumbingEntry[] {
  const taken = new Set(
    kept.map((row) => (typeof row.id === 'string' ? row.id : '')).filter((id) => id.length > 0),
  );
  return visible.map((entry) => {
    if (!taken.has(entry.id)) {
      taken.add(entry.id);
      return entry;
    }
    let n = 2;
    let id = `${entry.id}-${n}`;
    while (taken.has(id)) {
      n += 1;
      id = `${entry.id}-${n}`;
    }
    taken.add(id);
    return { ...entry, id };
  });
}

export function loadPlumbingLog(store: PlumbingStorage, opts?: PlumbingQuery): PlumbingLog {
  const read = readRaw(store);
  if (!read.ok) return emptyPlumbingLog();
  const rows = readHistoryArray(read.raw);
  if (!rows) return emptyPlumbingLog();
  return present(cleanLog({ version: PLUMBING_VERSION, history: rows as PlumbingEntry[] }), opts);
}

/**
 * Partner saves write River and Ranch, then put the previous Lindon rows back
 * unchanged. Unreadable storage is left alone so that session cannot wipe it.
 */
export function savePlumbingLog(store: PlumbingStorage, state: PlumbingLog | null | undefined, opts?: PlumbingQuery): void {
  const hide = opts?.hideLindon === true;
  const visible = cleanLog(state).history.filter((entry) => !(hide && entry.house === 'lindon'));
  let history: unknown[] = visible;
  if (hide) {
    const read = readRaw(store);
    if (!read.ok) return;
    const stored = readHistoryArray(read.raw);
    if (!stored) return;
    const kept = rawLindonRows(stored);
    history = [...renameCollisions(visible, kept), ...kept];
  }
  try {
    store.setItem(PLUMBING_STORAGE_KEY, JSON.stringify({ version: PLUMBING_VERSION, history }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

export function resetVisiblePlumbing(store: PlumbingStorage, opts?: PlumbingQuery): PlumbingLog {
  const empty = emptyPlumbingLog();
  if (opts?.hideLindon !== true) {
    try {
      store.setItem(PLUMBING_STORAGE_KEY, JSON.stringify(empty));
    } catch {
      /* This visit still shows the desk when storage is blocked. */
    }
    return empty;
  }
  const read = readRaw(store);
  if (!read.ok) return empty;
  const stored = readHistoryArray(read.raw);
  if (!stored) return empty;
  try {
    store.setItem(PLUMBING_STORAGE_KEY, JSON.stringify({ version: PLUMBING_VERSION, history: rawLindonRows(stored) }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
  return empty;
}

function catalogText(house: PlumbingHouseId): string {
  return PLUMBING_SYSTEMS.filter((system) => system.house === house)
    .map((system) => `${system.label}\n${system.detail}`)
    .join('\n');
}

function assertCatalog(): void {
  const ids = new Set<string>();
  if (PLUMBING_SYSTEMS.length !== 14) throw new Error('plumbing catalog count');
  const counts = { river: 0, ranch: 0, lindon: 0 };
  for (const system of PLUMBING_SYSTEMS) {
    if (ids.has(system.id)) throw new Error(`plumbing duplicate ${system.id}`);
    ids.add(system.id);
    counts[system.house] += 1;
    if (system.kind === 'water_heater_flush' && system.intervalDays !== WATER_HEATER_FLUSH_DAYS) {
      throw new Error(`plumbing water heater interval ${system.id}`);
    }
    if (system.kind === 'hose_bib' && system.intervalDays !== HOSE_BIB_DAYS) throw new Error(`plumbing hose bib ${system.id}`);
    if (system.kind === 'septic_pump' && system.intervalDays !== SEPTIC_PUMP_DAYS) throw new Error(`plumbing pump ${system.id}`);
    if (system.kind === 'leach_field' && system.intervalDays !== LEACH_FIELD_DAYS) throw new Error(`plumbing leach ${system.id}`);
    if (system.house === 'river' && system.sewer !== 'septic') throw new Error(`plumbing river sewer ${system.id}`);
    if (system.house !== 'river' && system.sewer !== 'municipal') throw new Error(`plumbing city sewer ${system.id}`);
    if (system.house !== 'river' && isSepticKind(system.kind)) throw new Error(`plumbing septic leak ${system.id}`);
    if (scrubPlumbingNote(system.label, system.house) !== system.label) throw new Error(`plumbing scrub label ${system.id}`);
    if (scrubPlumbingNote(system.detail, system.house) !== system.detail) throw new Error(`plumbing scrub detail ${system.id}`);
    const text = `${system.label} ${system.detail}`;
    if (/\d{4}-\d{2}-\d{2}/.test(text) || /\$\d/.test(text) || /\b\d{3}-\d{3}-\d{4}\b/.test(text)) {
      throw new Error(`plumbing invented fact ${system.id}`);
    }
  }
  if (counts.river !== 5 || counts.ranch !== 5 || counts.lindon !== 4) throw new Error('plumbing house counts');
  const river = catalogText('river');
  const ranch = catalogText('ranch');
  const lindon = catalogText('lindon');
  if (!/\bseptic\b/i.test(river) || !/\bleach\b/i.test(river)) throw new Error('river septic missing');
  if (/\bfenced\s+yard\b|\bpool\s+table\b|\barcade\b/i.test(river)) throw new Error('river amenity leak');
  if (/\bseptic\b|\bleach\b|barrel\s+sauna|\bsauna\b|ev\s+charger|river\s*front/i.test(ranch)) {
    throw new Error('ranch amenity leak');
  }
  if (/\bseptic\b|\bleach\b|\bhot\s+tub\b|barrel\s+sauna|\bsauna\b|ev\s+charger|game\s+room/i.test(lindon)) {
    throw new Error('lindon amenity leak');
  }
  if (!PLUMBING_SYSTEMS.some((system) => system.id === 'river-septic-pump' && system.kind === 'septic_pump')) {
    throw new Error('river pump missing');
  }
  if (!PLUMBING_SYSTEMS.some((system) => system.id === 'river-leach-field' && system.kind === 'leach_field')) {
    throw new Error('river leach missing');
  }
}

assertCatalog();
