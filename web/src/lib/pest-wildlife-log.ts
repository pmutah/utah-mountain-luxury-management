/**
 * Owner pest control, wildlife proofing, and canyon perimeter log.
 *
 * River is the Provo Canyon lodge: Main Lodge eaves and deck, Recreation Wing
 * and heated game garage seals, the wildlife-safe bin enclosure, hot tub and
 * barrel sauna skirting, and river-corridor sweeps.
 * Ranch is the foothill house: foundation and soffits, detached casita,
 * game room exterior, pergola hot tub skirting, and the fenced deer/vole/ant yard.
 * Lindon is the residential house: foundation, stone fireplace flue, covered
 * porch and grill grease-trap, and the fenced ant/spider yard.
 *
 * Treatment and sighting rows start empty. Proofing checkpoints start unverified.
 * A partner session passes `hideLindon`. Those saves leave Lindon rows on disk
 * under `uml-pest-wildlife-v1` and omit them from counts and exports.
 * Notes drop phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities.
 */

export const PEST_STORAGE_KEY = 'uml-pest-wildlife-v1';
export const PEST_STATE_VERSION = 1;
export const SERVICE_DUE_AFTER_DAYS = 90;
export const NOTE_LIMIT = 400;
export const PEST_HONESTY_NOTICE =
  'Use licensed local pest or Utah wildlife control professionals for active infestations or large wildlife; keep bait and treatment records separate from guest-accessible spaces.';

export const PEST_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type PestHouseId = (typeof PEST_HOUSES)[number];

export const PEST_KINDS = ['perimeter_service', 'wildlife_proofing', 'sighting_report', 'exclusion_repair'] as const;
export type PestKind = (typeof PEST_KINDS)[number];

export const PEST_SEVERITIES = ['routine', 'watch', 'urgent'] as const;
export type PestSeverity = (typeof PEST_SEVERITIES)[number];

export const PEST_STATUSES = ['open', 'scheduled', 'resolved'] as const;
export type PestStatus = (typeof PEST_STATUSES)[number];

export const SERVICE_CADENCES = ['unlogged', 'current', 'service_due'] as const;
export type ServiceCadence = (typeof SERVICE_CADENCES)[number];

export const HOUSE_LABEL: Record<PestHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<PestHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_AREA: Record<PestHouseId, string> = {
  river: 'Provo Canyon. Main Lodge, Recreation Wing, heated game garage, wildlife-safe bins, hot tub, and barrel sauna.',
  ranch: 'Foothill house. Main house, detached casita, game room, pergola hot tub, and fenced yard.',
  lindon: 'Residential house. Foundation, stone fireplace flue, covered porch and grill, and fenced yard.',
};

export const KIND_LABEL: Record<PestKind, string> = {
  perimeter_service: 'Perimeter service',
  wildlife_proofing: 'Wildlife proofing',
  sighting_report: 'Sighting report',
  exclusion_repair: 'Exclusion repair',
};

export const SEVERITY_LABEL: Record<PestSeverity, string> = {
  routine: 'Routine',
  watch: 'Watch',
  urgent: 'Urgent',
};

export const STATUS_LABEL: Record<PestStatus, string> = {
  open: 'Open',
  scheduled: 'Scheduled',
  resolved: 'Resolved',
};

export const CADENCE_LABEL: Record<ServiceCadence, string> = {
  unlogged: 'Unlogged',
  current: 'Current',
  service_due: 'Service due',
};

export type PestZone = {
  id: string;
  house: PestHouseId;
  label: string;
};

export type ProofingCheckpoint = {
  id: string;
  house: PestHouseId;
  zoneId: string;
  label: string;
  verified: boolean;
};

export type PestRecord = {
  id: string;
  house: PestHouseId;
  zoneId: string;
  kind: PestKind;
  severity: PestSeverity;
  status: PestStatus;
  dateIso: string;
  note: string;
};

export type PestState = {
  version: typeof PEST_STATE_VERSION;
  records: PestRecord[];
  checkpoints: ProofingCheckpoint[];
};

export type PestOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type PestQuery = PestOptions & {
  house?: PestHouseId | 'all';
  status?: PestStatus | 'all';
};

export type PestRecordDraft = {
  id?: string;
  house: string;
  zoneId: string;
  kind: string;
  severity: string;
  status?: string;
  dateIso: string;
  note?: string;
};

export type PestRecordPatch = {
  zoneId?: string;
  kind?: string;
  severity?: string;
  status?: string;
  dateIso?: string;
  note?: string;
};

export type PestRefusal = 'hidden' | 'invalid' | 'zone' | 'not_found';

export type PestWriteResult =
  | { ok: true; state: PestState; id: string }
  | { ok: false; reason: PestRefusal; state: PestState };

export type HousePestCadence = {
  house: PestHouseId;
  label: string;
  cadence: ServiceCadence;
  daysSince: number | null;
  lastServiceIso: string | null;
};

export type PestStatusSummary = {
  todayIso: string;
  partnerView: boolean;
  openItems: number;
  openSightings: number;
  urgent: number;
  housesCurrent: number;
  houses: HousePestCadence[];
};

export type ProofingProgress = {
  verified: number;
  total: number;
};

/** Storage with getItem and setItem. Tests pass an in-memory store. */
export type PestStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<PestHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const DAY_MS = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const RECORD_ID = /^[a-z0-9][a-z0-9-]{7,80}$/;
const MAX_RECORDS = 400;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{10,11}\b/g,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9-]{3,24}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\blockbox\s*[#*]?\d{3,8}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
];

const AMENITY_PATTERNS: Record<PestHouseId, readonly RegExp[]> = {
  river: [
    /\bfenced\s+yards?\b/gi,
    /\bpool\s+tables?\b/gi,
    /\barcades?\b/gi,
    /\bdetached\s+casitas?\b/gi,
    /\bcasitas?\b/gi,
    /\bpergolas?\b/gi,
    /\bgame\s+rooms?\b/gi,
    /\bflue\s+caps?\b/gi,
    /\bgrease[-\s]?traps?\b/gi,
  ],
  ranch: [
    /\bbarrel\s+saunas?\b/gi,
    /\bsaunas?\b/gi,
    /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
    /\belectric\s+vehicle\s+chargers?\b/gi,
    /\bev\s+chargers?\b/gi,
    /\briverfronts?\b/gi,
    /\briver[-\s]corridors?\b/gi,
    /\bprovo\s+river\b/gi,
    /\bheated\s+game\s+garages?\b/gi,
    /\bgame\s+garages?\b/gi,
    /\brecreation\s+wings?\b/gi,
    /\bmain\s+lodges?\b/gi,
  ],
  lindon: [
    /\bbarrel\s+saunas?\b/gi,
    /\bhot[\s-]*tubs?\b/gi,
    /\bhottubs?\b/gi,
    /\bsaunas?\b/gi,
    /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
    /\belectric\s+vehicle\s+chargers?\b/gi,
    /\bev\s+chargers?\b/gi,
    /\bgame\s+rooms?\b/gi,
    /\bheated\s+game\s+garages?\b/gi,
    /\bgame\s+garages?\b/gi,
    /\bpergolas?\b/gi,
    /\bcasitas?\b/gi,
    /\brecreation\s+wings?\b/gi,
    /\bmain\s+lodges?\b/gi,
    /\briverfronts?\b/gi,
    /\briver[-\s]corridors?\b/gi,
    /\bprovo\s+river\b/gi,
    /\bpool\s+tables?\b/gi,
    /\barcades?\b/gi,
  ],
};

function zone(
  id: string,
  house: PestHouseId,
  label: string,
): PestZone {
  return Object.freeze({ id, house, label });
}

function checkpoint(
  id: string,
  house: PestHouseId,
  zoneId: string,
  label: string,
): ProofingCheckpoint {
  return Object.freeze({ id, house, zoneId, label, verified: false });
}

export const PEST_ZONES: readonly PestZone[] = Object.freeze([
  zone('river-lodge-eaves-deck', 'river', 'Main Lodge eaves & deck perimeter'),
  zone('river-rec-garage-seals', 'river', 'Recreation Wing / heated game garage doors & seals'),
  zone('river-wildlife-bin', 'river', 'Outdoor wildlife-safe bin enclosure'),
  zone('river-tub-sauna-skirting', 'river', 'Hot tub & barrel sauna skirting'),
  zone('river-corridor-sweeps', 'river', 'River-corridor insect/rodent sweeps'),
  zone('ranch-foundation-soffits', 'ranch', 'Main house foundation & soffits'),
  zone('ranch-casita-doors-vents', 'ranch', 'Detached casita doors & vents'),
  zone('ranch-game-room-exterior', 'ranch', 'Game room exterior sweeps'),
  zone('ranch-pergola-tub-skirting', 'ranch', 'Pergola hot tub skirting'),
  zone('ranch-foothill-perimeter', 'ranch', 'Fenced yard & foothill deer/vole/ant perimeter'),
  zone('lindon-foundation', 'lindon', 'Residential foundation perimeter'),
  zone('lindon-flue-cap', 'lindon', 'Stone fireplace flue cap & screen'),
  zone('lindon-porch-grease', 'lindon', 'Covered porch & grill grease-trap cleanout'),
  zone('lindon-yard-barrier', 'lindon', 'Fenced yard & ant/spider barrier'),
]);

export const PROOFING_CHECKPOINTS: readonly ProofingCheckpoint[] = Object.freeze([
  checkpoint(
    'cp-river-lodge-eaves',
    'river',
    'river-lodge-eaves-deck',
    'Main Lodge eaves and deck perimeter — gaps, nests, and chewed trim',
  ),
  checkpoint(
    'cp-river-rec-garage',
    'river',
    'river-rec-garage-seals',
    'Recreation Wing and heated game garage door seals and sweeps',
  ),
  checkpoint(
    'cp-river-wildlife-bin',
    'river',
    'river-wildlife-bin',
    'Outdoor wildlife-safe bin enclosure latch and frame',
  ),
  checkpoint(
    'cp-river-tub-sauna',
    'river',
    'river-tub-sauna-skirting',
    'Hot tub and barrel sauna skirting — no burrow gaps',
  ),
  checkpoint(
    'cp-river-corridor',
    'river',
    'river-corridor-sweeps',
    'River-corridor insect and rodent sweep, bait kept out of guest spaces',
  ),
  checkpoint(
    'cp-ranch-foundation',
    'ranch',
    'ranch-foundation-soffits',
    'Main house foundation and soffits — gaps, staining, and nests',
  ),
  checkpoint(
    'cp-ranch-casita',
    'ranch',
    'ranch-casita-doors-vents',
    'Detached casita doors and vents — screens and sweeps seated',
  ),
  checkpoint(
    'cp-ranch-game-room',
    'ranch',
    'ranch-game-room-exterior',
    'Game room exterior sweeps and door seals',
  ),
  checkpoint(
    'cp-ranch-pergola',
    'ranch',
    'ranch-pergola-tub-skirting',
    'Pergola hot tub skirting — no burrow gaps',
  ),
  checkpoint(
    'cp-ranch-foothill',
    'ranch',
    'ranch-foothill-perimeter',
    'Fenced yard and foothill deer, vole, and ant perimeter',
  ),
  checkpoint(
    'cp-lindon-foundation',
    'lindon',
    'lindon-foundation',
    'Residential foundation perimeter — gaps and ant trails',
  ),
  checkpoint(
    'cp-lindon-flue',
    'lindon',
    'lindon-flue-cap',
    'Stone fireplace flue cap and screen seated',
  ),
  checkpoint(
    'cp-lindon-porch',
    'lindon',
    'lindon-porch-grease',
    'Covered porch and grill grease-trap cleanout',
  ),
  checkpoint(
    'cp-lindon-yard',
    'lindon',
    'lindon-yard-barrier',
    'Fenced yard and ant and spider barrier',
  ),
]);

const LINDON_CHECKPOINT_IDS = new Set(
  PROOFING_CHECKPOINTS.filter((row) => row.house === 'lindon').map((row) => row.id),
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isPestHouse(value: unknown): value is PestHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isKind(value: unknown): value is PestKind {
  return typeof value === 'string' && (PEST_KINDS as readonly string[]).includes(value);
}

function isSeverity(value: unknown): value is PestSeverity {
  return typeof value === 'string' && (PEST_SEVERITIES as readonly string[]).includes(value);
}

function isStatus(value: unknown): value is PestStatus {
  return typeof value === 'string' && (PEST_STATUSES as readonly string[]).includes(value);
}

export function isPestIso(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function utcDayNumber(iso: string): number {
  const match = ISO_DAY.exec(iso);
  if (!match) return 0;
  return Math.round(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY_MS);
}

/** Whole UTC days from `fromIso` to `toIso`. Negative when `fromIso` is later. */
export function pestDaysBetween(fromIso: string, toIso: string): number | null {
  if (!isPestIso(fromIso) || !isPestIso(toIso)) return null;
  return utcDayNumber(toIso) - utcDayNumber(fromIso);
}

export function shiftPestIso(iso: string, days: number): string | null {
  if (!isPestIso(iso) || !Number.isInteger(days)) return null;
  const next = new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) + days * DAY_MS);
  const year = next.getUTCFullYear();
  const month = String(next.getUTCMonth() + 1).padStart(2, '0');
  const day = String(next.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function resolvePestToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isPestIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function visiblePestHouses(hideLindon = false): PestHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function zonesForHouse(house: PestHouseId, opts?: { hideLindon?: boolean }): PestZone[] {
  if (opts?.hideLindon === true && house === 'lindon') return [];
  return PEST_ZONES.filter((row) => row.house === house);
}

export function zoneBelongsToHouse(house: PestHouseId, zoneId: string): boolean {
  return PEST_ZONES.some((row) => row.id === zoneId && row.house === house);
}

export function zoneLabel(zoneId: string): string {
  return PEST_ZONES.find((row) => row.id === zoneId)?.label ?? '';
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

function stripPatterns(text: string, patterns: readonly RegExp[]): string {
  let next = text;
  for (let pass = 0; pass < 2; pass += 1) {
    for (const pattern of patterns) {
      next = next.replace(new RegExp(pattern.source, pattern.flags), ' ');
    }
  }
  return next;
}

/** Drop phones, emails, prices, door codes, Wi-Fi passwords, and amenities that do not belong to `house`. */
export function scrubPestText(raw: unknown, house?: PestHouseId | string | null, max = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let text = stripPatterns(raw, SECRET_PATTERNS);
  if (isPestHouse(house)) text = stripPatterns(text, AMENITY_PATTERNS[house]);
  const cleaned = tidy(text);
  const limit = Number.isInteger(max) && max > 0 ? max : NOTE_LIMIT;
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

export function nextPestStatus(status: PestStatus): PestStatus {
  if (status === 'open') return 'scheduled';
  if (status === 'scheduled') return 'resolved';
  return 'open';
}

export function emptyPestState(): PestState {
  return {
    version: PEST_STATE_VERSION,
    records: [],
    checkpoints: PROOFING_CHECKPOINTS.map((row) => ({ ...row })),
  };
}

function newPestId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') return `pest-${cryptoObj.randomUUID()}`;
  return `pest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeRecord(value: unknown): PestRecord | null {
  if (!isRecord(value) || !isPestHouse(value.house)) return null;
  if (typeof value.zoneId !== 'string' || !zoneBelongsToHouse(value.house, value.zoneId)) return null;
  if (!isKind(value.kind) || !isSeverity(value.severity) || !isStatus(value.status)) return null;
  if (typeof value.id !== 'string' || !RECORD_ID.test(value.id)) return null;
  if (typeof value.dateIso !== 'string' || !isPestIso(value.dateIso.trim())) return null;
  const note = scrubPestText(value.note, value.house, NOTE_LIMIT);
  return {
    id: value.id,
    house: value.house,
    zoneId: value.zoneId,
    kind: value.kind,
    severity: value.severity,
    status: value.status,
    dateIso: value.dateIso.trim(),
    note,
  };
}

function sanitizeRecords(rows: readonly unknown[]): PestRecord[] {
  const records: PestRecord[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const record = sanitizeRecord(row);
    if (!record || seen.has(record.id)) continue;
    seen.add(record.id);
    records.push(record);
    if (records.length >= MAX_RECORDS) break;
  }
  records.sort(compareRecords);
  return records;
}

function compareRecords(a: PestRecord, b: PestRecord): number {
  if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

function housesIn(checkpoints: readonly ProofingCheckpoint[]): Set<PestHouseId> {
  if (checkpoints.length === 0) return new Set(PEST_HOUSES);
  return new Set(checkpoints.map((row) => row.house));
}

function withCheckpointFlags(existing: readonly ProofingCheckpoint[]): ProofingCheckpoint[] {
  const flags = new Map(existing.map((row) => [row.id, row.verified === true]));
  const houses = housesIn(existing);
  return PROOFING_CHECKPOINTS.filter((row) => houses.has(row.house)).map((row) => ({
    ...row,
    verified: flags.get(row.id) === true,
  }));
}

function checkpointFlagsToState(raw: readonly unknown[]): ProofingCheckpoint[] {
  const flags = new Map<string, boolean>();
  for (const row of raw) {
    if (!isRecord(row) || typeof row.id !== 'string') continue;
    if (row.verified === true) flags.set(row.id, true);
  }
  return PROOFING_CHECKPOINTS.map((row) => ({ ...row, verified: flags.get(row.id) === true }));
}

export function projectPestState(state: PestState, opts?: { hideLindon?: boolean }): PestState {
  const checkpoints = withCheckpointFlags(Array.isArray(state?.checkpoints) ? state.checkpoints : []);
  const records = sanitizeRecords(Array.isArray(state?.records) ? state.records : []);
  if (opts?.hideLindon !== true) return { version: PEST_STATE_VERSION, records, checkpoints };
  return {
    version: PEST_STATE_VERSION,
    records: records.filter((row) => row.house !== 'lindon'),
    checkpoints: checkpoints.filter((row) => row.house !== 'lindon'),
  };
}

function usableRecord(value: PestRecord): boolean {
  return (
    isPestHouse(value.house) &&
    isKind(value.kind) &&
    isSeverity(value.severity) &&
    isStatus(value.status) &&
    typeof value.dateIso === 'string' &&
    isPestIso(value.dateIso) &&
    typeof value.zoneId === 'string' &&
    zoneBelongsToHouse(value.house, value.zoneId)
  );
}

function visibleRecords(records: readonly PestRecord[], hideLindon: boolean): PestRecord[] {
  return records.filter((row) => usableRecord(row) && !(hideLindon && row.house === 'lindon'));
}

export function summarizePestStatus(
  records: readonly PestRecord[],
  todayIso: string,
  opts?: { hideLindon?: boolean },
): PestStatusSummary {
  const today = resolvePestToday(todayIso);
  const hideLindon = opts?.hideLindon === true;
  const rows = visibleRecords(records, hideLindon);
  const houses = visiblePestHouses(hideLindon).map((house) => cadenceFor(rows, house, today));
  return {
    todayIso: today,
    partnerView: hideLindon,
    openItems: rows.filter((row) => row.status === 'open').length,
    openSightings: rows.filter((row) => row.kind === 'sighting_report' && row.status === 'open').length,
    urgent: rows.filter((row) => row.severity === 'urgent' && row.status !== 'resolved').length,
    housesCurrent: houses.filter((house) => house.cadence === 'current').length,
    houses,
  };
}

function cadenceFor(records: readonly PestRecord[], house: PestHouseId, todayIso: string): HousePestCadence {
  const dates = records
    .filter((row) => row.house === house && row.kind === 'perimeter_service')
    .map((row) => row.dateIso)
    .filter((iso) => {
      const days = pestDaysBetween(iso, todayIso);
      return days !== null && days >= 0;
    })
    .sort();
  const lastServiceIso = dates.length > 0 ? dates[dates.length - 1] : null;
  if (!lastServiceIso) {
    return { house, label: HOUSE_LABEL[house], cadence: 'unlogged', daysSince: null, lastServiceIso: null };
  }
  const daysSince = pestDaysBetween(lastServiceIso, todayIso) ?? 0;
  const cadence: ServiceCadence = daysSince > SERVICE_DUE_AFTER_DAYS ? 'service_due' : 'current';
  return { house, label: HOUSE_LABEL[house], cadence, daysSince, lastServiceIso };
}

export function proofingProgress(
  checkpoints: readonly ProofingCheckpoint[],
  opts?: { hideLindon?: boolean; house?: PestHouseId | 'all' },
): ProofingProgress {
  const flags = new Map(checkpoints.map((row) => [row.id, row.verified === true]));
  const rows = PROOFING_CHECKPOINTS.filter((row) => checkpointVisible(row, opts));
  return { verified: rows.filter((row) => flags.get(row.id) === true).length, total: rows.length };
}

function checkpointVisible(
  row: ProofingCheckpoint,
  opts?: { hideLindon?: boolean; house?: PestHouseId | 'all' },
): boolean {
  if (opts?.hideLindon === true && row.house === 'lindon') return false;
  if (opts?.house && opts.house !== 'all' && opts.house !== row.house) return false;
  return true;
}

export function listProofingCheckpoints(
  state: PestState,
  opts?: { hideLindon?: boolean; house?: PestHouseId | 'all' },
): ProofingCheckpoint[] {
  const flags = new Map((state.checkpoints ?? []).map((row) => [row.id, row.verified === true]));
  return PROOFING_CHECKPOINTS.filter((row) => checkpointVisible(row, opts)).map((row) => ({
    ...row,
    verified: flags.get(row.id) === true,
  }));
}

export function listPestRecords(state: PestState, query?: PestQuery): PestRecord[] {
  const hideLindon = query?.hideLindon === true;
  const house = query?.house && query.house !== 'all' ? query.house : 'all';
  const status = query?.status && query.status !== 'all' ? query.status : 'all';
  if (hideLindon && house === 'lindon') return [];
  return sanitizeRecords(state.records ?? [])
    .filter((row) => !(hideLindon && row.house === 'lindon'))
    .filter((row) => house === 'all' || row.house === house)
    .filter((row) => status === 'all' || row.status === status);
}

function refusal(reason: PestRefusal, state: PestState): PestWriteResult {
  return { ok: false, reason, state };
}

export function addPestRecord(state: PestState, draft: PestRecordDraft, opts?: { hideLindon?: boolean }): PestWriteResult {
  const house = typeof draft.house === 'string' ? draft.house.trim() : '';
  if (!isPestHouse(house)) return refusal('invalid', state);
  if (opts?.hideLindon === true && house === 'lindon') return refusal('hidden', state);
  const zoneId = typeof draft.zoneId === 'string' ? draft.zoneId.trim() : '';
  if (!zoneBelongsToHouse(house, zoneId)) return refusal('zone', state);
  if (!isKind(draft.kind) || !isSeverity(draft.severity)) return refusal('invalid', state);
  const status = draft.status == null || draft.status === '' ? 'open' : draft.status;
  if (!isStatus(status)) return refusal('invalid', state);
  const dateIso = typeof draft.dateIso === 'string' ? draft.dateIso.trim() : '';
  if (!isPestIso(dateIso)) return refusal('invalid', state);
  const requested = typeof draft.id === 'string' ? draft.id.trim().toLowerCase() : '';
  const id = requested || newPestId();
  if (!RECORD_ID.test(id)) return refusal('invalid', state);
  const records = sanitizeRecords(state.records ?? []);
  if (records.some((row) => row.id === id)) return refusal('invalid', state);
  if (records.length >= MAX_RECORDS) return refusal('invalid', state);
  const record: PestRecord = {
    id,
    house,
    zoneId,
    kind: draft.kind,
    severity: draft.severity,
    status,
    dateIso,
    note: scrubPestText(draft.note, house, NOTE_LIMIT),
  };
  return {
    ok: true,
    id,
    state: {
      version: PEST_STATE_VERSION,
      records: sanitizeRecords([...records, record]),
      checkpoints: withCheckpointFlags(state.checkpoints ?? []),
    },
  };
}

export function updatePestRecord(
  state: PestState,
  id: string,
  patch: PestRecordPatch,
  opts?: { hideLindon?: boolean },
): PestWriteResult {
  const records = sanitizeRecords(state.records ?? []);
  const current = records.find((row) => row.id === id);
  if (!current) return refusal('not_found', state);
  if (opts?.hideLindon === true && current.house === 'lindon') return refusal('hidden', state);
  const zoneId = patch.zoneId === undefined ? current.zoneId : patch.zoneId.trim();
  if (!zoneBelongsToHouse(current.house, zoneId)) return refusal('zone', state);
  const kind = patch.kind === undefined ? current.kind : patch.kind;
  const severity = patch.severity === undefined ? current.severity : patch.severity;
  const status = patch.status === undefined ? current.status : patch.status;
  if (!isKind(kind) || !isSeverity(severity) || !isStatus(status)) return refusal('invalid', state);
  const dateIso = patch.dateIso === undefined ? current.dateIso : patch.dateIso.trim();
  if (!isPestIso(dateIso)) return refusal('invalid', state);
  const note = patch.note === undefined ? current.note : scrubPestText(patch.note, current.house, NOTE_LIMIT);
  const next: PestRecord = { ...current, zoneId, kind, severity, status, dateIso, note };
  return {
    ok: true,
    id,
    state: {
      version: PEST_STATE_VERSION,
      records: sanitizeRecords(records.map((row) => (row.id === id ? next : row))),
      checkpoints: withCheckpointFlags(state.checkpoints ?? []),
    },
  };
}

export function setPestStatus(
  state: PestState,
  id: string,
  status: PestStatus,
  opts?: { hideLindon?: boolean },
): PestWriteResult {
  if (!isStatus(status)) return refusal('invalid', state);
  return updatePestRecord(state, id, { status }, opts);
}

export function cyclePestStatus(state: PestState, id: string, opts?: { hideLindon?: boolean }): PestWriteResult {
  const current = (state.records ?? []).find((row) => row.id === id);
  if (!current || !isStatus(current.status)) return refusal('not_found', state);
  if (opts?.hideLindon === true && current.house === 'lindon') return refusal('hidden', state);
  return setPestStatus(state, id, nextPestStatus(current.status), opts);
}

export function deletePestRecord(state: PestState, id: string, opts?: { hideLindon?: boolean }): PestWriteResult {
  const records = sanitizeRecords(state.records ?? []);
  const current = records.find((row) => row.id === id);
  if (!current) return refusal('not_found', state);
  if (opts?.hideLindon === true && current.house === 'lindon') return refusal('hidden', state);
  return {
    ok: true,
    id,
    state: {
      version: PEST_STATE_VERSION,
      records: records.filter((row) => row.id !== id),
      checkpoints: withCheckpointFlags(state.checkpoints ?? []),
    },
  };
}

export function toggleProofingCheckpoint(
  state: PestState,
  id: string,
  opts?: { hideLindon?: boolean },
): PestWriteResult {
  const catalog = PROOFING_CHECKPOINTS.find((row) => row.id === id);
  if (!catalog) return refusal('not_found', state);
  if (opts?.hideLindon === true && catalog.house === 'lindon') return refusal('hidden', state);
  const checkpoints = withCheckpointFlags(state.checkpoints ?? []);
  if (!checkpoints.some((row) => row.id === id)) return refusal('not_found', state);
  return {
    ok: true,
    id,
    state: {
      version: PEST_STATE_VERSION,
      records: sanitizeRecords(state.records ?? []),
      checkpoints: checkpoints.map((row) => (row.id === id ? { ...row, verified: !row.verified } : row)),
    },
  };
}

export function resetVisiblePestState(state: PestState, opts?: { hideLindon?: boolean }): PestState {
  const hide = opts?.hideLindon === true;
  const checkpoints = withCheckpointFlags(state.checkpoints ?? []);
  const records = sanitizeRecords(state.records ?? []);
  return {
    version: PEST_STATE_VERSION,
    records: hide ? records.filter((row) => row.house === 'lindon') : [],
    checkpoints: checkpoints.map((row) => (hide && row.house === 'lindon' ? row : { ...row, verified: false })),
  };
}

export function pestRefusalMessage(reason: PestRefusal): string {
  if (reason === 'hidden') return 'That house is off this desk.';
  if (reason === 'zone') return 'Pick a zone that belongs to the selected house.';
  if (reason === 'not_found') return 'That row is no longer on this desk.';
  return 'Check the house, zone, date, and kind.';
}

function houseChecks(checkpoints: readonly ProofingCheckpoint[], house: PestHouseId): ProofingCheckpoint[] {
  return checkpoints.filter((row) => row.house === house);
}

export function formatPestSummaryText(state: PestState, opts?: PestOptions): string {
  const view = projectPestState(state, opts);
  const today = resolvePestToday(opts?.todayIso);
  const summary = summarizePestStatus(view.records, today, opts);
  const lines = [
    'Pest & Wildlife Perimeter Summary',
    `As of ${summary.todayIso}`,
    '',
    PEST_HONESTY_NOTICE,
    '',
    `Open items: ${summary.openItems}`,
    `Open sightings: ${summary.openSightings}`,
    `Urgent: ${summary.urgent}`,
    `Houses current: ${summary.housesCurrent}`,
    '',
  ];
  for (const house of summary.houses) {
    const checks = houseChecks(view.checkpoints, house.house);
    const verified = checks.filter((row) => row.verified).length;
    lines.push(house.label);
    lines.push(`Perimeter service: ${cadenceSentence(house)}`);
    lines.push(`Proofing checkpoints verified: ${verified}/${checks.length}`);
    lines.push('');
  }
  lines.push('Records');
  if (view.records.length === 0) {
    lines.push('No treatments or sightings logged yet.');
  } else {
    for (const row of view.records) {
      const note = row.note ? ` — ${row.note}` : '';
      lines.push(
        `- ${row.dateIso} | ${HOUSE_LABEL[row.house]} | ${zoneLabel(row.zoneId)} | ${KIND_LABEL[row.kind]} | ${SEVERITY_LABEL[row.severity]} | ${STATUS_LABEL[row.status]}${note}`,
      );
    }
  }
  lines.push('');
  return lines.join('\n');
}

function cadenceSentence(house: HousePestCadence): string {
  if (house.cadence === 'unlogged' || house.daysSince === null || !house.lastServiceIso) return 'Unlogged';
  const unit = house.daysSince === 1 ? 'day' : 'days';
  const label = house.cadence === 'service_due' ? 'Service due' : 'Current';
  return `${label} (${house.daysSince} ${unit} since ${house.lastServiceIso})`;
}

/** Quote commas, quotes, and breaks. Prefix formula triggers so a spreadsheet does not execute them. */
export function escapePestCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function csvLine(cells: readonly string[]): string {
  return cells.map((cell) => escapePestCsvCell(cell)).join(',');
}

export function exportPestCsv(state: PestState, opts?: PestOptions): string {
  const view = projectPestState(state, opts);
  const lines = [
    'row_type,house,zone,kind,severity,status,date,verified,detail',
    csvLine(['honesty', '', '', '', '', '', '', '', PEST_HONESTY_NOTICE]),
  ];
  for (const row of view.checkpoints) {
    lines.push(
      csvLine([
        'checkpoint',
        row.house,
        row.label,
        '',
        '',
        '',
        '',
        row.verified ? 'true' : 'false',
        row.label,
      ]),
    );
  }
  for (const row of view.records) {
    lines.push(
      csvLine([
        'record',
        row.house,
        zoneLabel(row.zoneId),
        row.kind,
        row.severity,
        row.status,
        row.dateIso,
        '',
        row.note,
      ]),
    );
  }
  return `${lines.join('\r\n')}\r\n`;
}

export function exportPestJson(state: PestState, opts?: PestOptions): string {
  const view = projectPestState(state, opts);
  const today = resolvePestToday(opts?.todayIso);
  const summary = summarizePestStatus(view.records, today, opts);
  const body = {
    version: PEST_STATE_VERSION,
    honesty: PEST_HONESTY_NOTICE,
    partnerView: opts?.hideLindon === true,
    todayIso: today,
    summary,
    records: view.records,
    checkpoints: view.checkpoints,
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

function readRaw(store: PestStore): string | null | undefined {
  try {
    const value = store.getItem(PEST_STORAGE_KEY);
    return typeof value === 'string' ? value : null;
  } catch {
    return undefined;
  }
}

function parseStored(raw: string): PestState | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    if ('records' in parsed && !Array.isArray(parsed.records)) return null;
    const records = Array.isArray(parsed.records) ? parsed.records : [];
    const checkpoints = Array.isArray(parsed.checkpoints) ? parsed.checkpoints : [];
    return {
      version: PEST_STATE_VERSION,
      records: records as PestRecord[],
      checkpoints: checkpointFlagsToState(checkpoints),
    };
  } catch {
    return null;
  }
}

function isLindonRecord(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && value.house === 'lindon';
}

function isLindonCheckpoint(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  if (value.house === 'lindon') return true;
  return typeof value.id === 'string' && LINDON_CHECKPOINT_IDS.has(value.id);
}

function rawLindonParts(raw: string | null): { records: Record<string, unknown>[]; checkpoints: Record<string, unknown>[] } {
  if (!raw) return { records: [], checkpoints: [] };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return { records: [], checkpoints: [] };
    const records = Array.isArray(parsed.records) ? parsed.records.filter(isLindonRecord).map((row) => ({ ...row })) : [];
    const checkpoints = Array.isArray(parsed.checkpoints)
      ? parsed.checkpoints.filter(isLindonCheckpoint).map((row) => ({ ...row }))
      : [];
    return { records, checkpoints };
  } catch {
    return { records: [], checkpoints: [] };
  }
}

function serializeCheckpoint(row: ProofingCheckpoint): Record<string, unknown> {
  return {
    id: row.id,
    house: row.house,
    zoneId: row.zoneId,
    label: row.label,
    verified: row.verified === true,
  };
}

export function loadPestState(store: PestStore, opts?: { hideLindon?: boolean }): PestState {
  const raw = readRaw(store);
  if (typeof raw !== 'string' || raw.trim() === '') return projectPestState(emptyPestState(), opts);
  const parsed = parseStored(raw);
  if (!parsed) return projectPestState(emptyPestState(), opts);
  return projectPestState(parsed, opts);
}

export function savePestState(store: PestStore, state: PestState, opts?: { hideLindon?: boolean }): void {
  const hide = opts?.hideLindon === true;
  let preserved = { records: [] as Record<string, unknown>[], checkpoints: [] as Record<string, unknown>[] };
  if (hide) {
    const raw = readRaw(store);
    if (typeof raw === 'undefined') return;
    preserved = rawLindonParts(raw);
  }
  const clean = projectPestState(state, { hideLindon: hide });
  const payload = {
    version: PEST_STATE_VERSION,
    records: [...clean.records, ...preserved.records],
    checkpoints: [...clean.checkpoints.map(serializeCheckpoint), ...preserved.checkpoints],
  };
  try {
    store.setItem(PEST_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* The desk still shows this session when storage is blocked. */
  }
}

function houseCatalogText(house: PestHouseId): string {
  const zones = PEST_ZONES.filter((row) => row.house === house).map((row) => row.label);
  const checks = PROOFING_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.label} ${row.zoneId}`);
  return [HOUSE_LABEL[house], HOUSE_AREA[house], ...zones, ...checks].join('\n');
}

function assertMatches(house: PestHouseId, pattern: RegExp, expected: boolean): void {
  const found = pattern.test(houseCatalogText(house));
  if (found !== expected) {
    throw new Error(`${house} catalog ${expected ? 'missing' : 'leaked'} ${pattern}`);
  }
}

function assertPestCatalog(): void {
  const empty = emptyPestState();
  if (empty.records.length !== 0) throw new Error('records must start empty');
  if (PROOFING_CHECKPOINTS.some((row) => row.verified)) throw new Error('checkpoints must start unverified');
  if (empty.checkpoints.some((row) => row.verified)) throw new Error('empty state invented a verification');
  if (PEST_ZONES.length !== PROOFING_CHECKPOINTS.length) throw new Error('zone and checkpoint counts differ');
  for (const row of PROOFING_CHECKPOINTS) {
    if (!zoneBelongsToHouse(row.house, row.zoneId)) throw new Error(`checkpoint zone ${row.id}`);
  }
  const joined = PEST_HOUSES.map((house) => houseCatalogText(house)).join('\n');
  if (/\$\s?\d/.test(joined) || /@/.test(joined) || /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(joined)) {
    throw new Error('catalog invented a price, email, or phone');
  }
  if (!PEST_HONESTY_NOTICE.includes('licensed local pest')) throw new Error('honesty notice');
  assertMatches('river', /Main Lodge/, true);
  assertMatches('river', /Recreation Wing/, true);
  assertMatches('river', /game garage/, true);
  assertMatches('river', /wildlife-safe/, true);
  assertMatches('river', /barrel sauna/, true);
  assertMatches('river', /hot tub/i, true);
  assertMatches('river', /river-corridor/i, true);
  assertMatches('river', /fenced yard/i, false);
  assertMatches('river', /pool table/i, false);
  assertMatches('river', /arcade/i, false);
  assertMatches('river', /casita/i, false);
  assertMatches('river', /pergola/i, false);
  assertMatches('river', /game room/i, false);
  assertMatches('river', /flue/i, false);
  assertMatches('river', /grease-trap/i, false);
  assertMatches('river', /lindon/i, false);
  assertMatches('ranch', /casita/i, true);
  assertMatches('ranch', /game room/i, true);
  assertMatches('ranch', /pergola/i, true);
  assertMatches('ranch', /hot tub/i, true);
  assertMatches('ranch', /fenced yard/i, true);
  assertMatches('ranch', /deer/i, true);
  assertMatches('ranch', /vole/i, true);
  assertMatches('ranch', /\bant\b/i, true);
  assertMatches('ranch', /foundation/i, true);
  assertMatches('ranch', /sauna/i, false);
  assertMatches('ranch', /septic/i, false);
  assertMatches('ranch', /ev charger/i, false);
  assertMatches('ranch', /riverfront|river-corridor|provo river/i, false);
  assertMatches('ranch', /game garage|recreation wing|main lodge/i, false);
  assertMatches('ranch', /lindon/i, false);
  assertMatches('lindon', /foundation/i, true);
  assertMatches('lindon', /flue cap/i, true);
  assertMatches('lindon', /grease-trap/i, true);
  assertMatches('lindon', /fenced yard/i, true);
  assertMatches('lindon', /spider/i, true);
  assertMatches('lindon', /hot tub|sauna|septic|ev charger|game room/i, false);
  assertMatches('lindon', /casita|pergola|riverfront|game garage/i, false);
}

assertPestCatalog();
