/**
 * Owner roof, gutter, deck, fence, and exterior-envelope inspections.
 *
 * River keeps Main Lodge, Rec Wing, and heated game garage roofs, canyon
 * gutters, the deck, and the hot tub and barrel sauna pads. It has no fenced
 * yard, pool table, or arcade. Ranch keeps the main house and detached casita
 * roofs, the pergola and hot tub deck, and the fenced yard. It has no barrel
 * sauna, septic, EV charger, or river frontage. Lindon keeps the roof, the
 * covered porch, and the fenced yard. It has no hot tub, barrel sauna, septic,
 * EV charger, or game room.
 *
 * Starter checkpoints ship with a blank inspection date and no condition grade.
 * The inspection log ships empty. A partner session passes `hideLindon` and
 * cannot see or change Lindon rows. Saves under that flag put the previous
 * Lindon checkpoints and logs back unchanged under `uml-exterior-envelope-v1`.
 * No ownership split is calculated on this desk.
 */

export const ENVELOPE_STORAGE_KEY = 'uml-exterior-envelope-v1';
export const ENVELOPE_VERSION = 1;
export const ENVELOPE_DUE_SOON_DAYS = 14;
export const LABEL_LIMIT = 160;
export const NOTE_LIMIT = 400;
export const CONTRACTOR_LIMIT = 120;

export const ENVELOPE_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type EnvelopeHouseId = (typeof ENVELOPE_HOUSES)[number];

export const ENVELOPE_CATEGORIES = [
  'roof_flashing',
  'gutters_drainage',
  'decks_porches',
  'fencing_gates',
  'seals_siding',
] as const;
export type EnvelopeCategory = (typeof ENVELOPE_CATEGORIES)[number];

export const ENVELOPE_SEASONS = ['spring_thaw', 'summer_uv', 'autumn_seal', 'winter_ice'] as const;
export type EnvelopeSeason = (typeof ENVELOPE_SEASONS)[number];

export const ENVELOPE_STATUSES = ['unlogged', 'current', 'due_soon', 'overdue'] as const;
export type EnvelopeStatus = (typeof ENVELOPE_STATUSES)[number];

export const ENVELOPE_CONDITIONS = ['pass', 'watch', 'needs_repair'] as const;
export type EnvelopeCondition = (typeof ENVELOPE_CONDITIONS)[number];

export const HOUSE_LABEL: Record<EnvelopeHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<EnvelopeHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const CATEGORY_LABEL: Record<EnvelopeCategory, string> = {
  roof_flashing: 'Roof and flashing',
  gutters_drainage: 'Gutters and drainage',
  decks_porches: 'Decks and porches',
  fencing_gates: 'Fencing and gates',
  seals_siding: 'Seals and siding',
};

export const SEASON_LABEL: Record<EnvelopeSeason, string> = {
  spring_thaw: 'Spring thaw',
  summer_uv: 'Summer UV',
  autumn_seal: 'Autumn seal',
  winter_ice: 'Winter ice',
};

export const STATUS_LABEL: Record<EnvelopeStatus, string> = {
  unlogged: 'Unlogged',
  current: 'Current',
  due_soon: 'Due soon',
  overdue: 'Overdue',
};

export const CONDITION_LABEL: Record<EnvelopeCondition, string> = {
  pass: 'Pass',
  watch: 'Watch',
  needs_repair: 'Needs repair',
};

export type EnvelopeCheckpoint = {
  id: string;
  house: EnvelopeHouseId;
  category: EnvelopeCategory;
  season: EnvelopeSeason;
  zone: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real inspection. */
  lastInspectedIso: string | null;
  /** Blank until an owner records a condition grade. */
  condition: EnvelopeCondition | null;
  notes: string;
};

export type EnvelopeLog = {
  id: string;
  checkpointId: string | null;
  house: EnvelopeHouseId;
  category: EnvelopeCategory;
  season: EnvelopeSeason;
  inspectedIso: string | null;
  condition: EnvelopeCondition;
  contractor: string;
  notes: string;
  costUsd: number | null;
};

export type EnvelopeState = {
  checkpoints: EnvelopeCheckpoint[];
  logs: EnvelopeLog[];
};

export type EnvelopeOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type EnvelopeQuery = EnvelopeOptions & {
  house?: EnvelopeHouseId | 'all';
  category?: EnvelopeCategory | 'all';
  season?: EnvelopeSeason | 'all';
};

export type EnvelopeLogDraft = {
  checkpointId?: string | null;
  house: string;
  category: string;
  season: string;
  inspectedIso?: string | null;
  condition: string;
  contractor?: string | null;
  notes?: string | null;
  costUsd?: number | string | null;
};

export type EnvelopeCheckpointPatch = {
  lastInspectedIso?: string | null;
  condition?: EnvelopeCondition | null;
  notes?: string | null;
};

export type EnvelopeRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity';

export type EnvelopeWriteResult =
  | { ok: true; state: EnvelopeState; checkpoint: EnvelopeCheckpoint | null; log: EnvelopeLog | null }
  | { ok: false; reason: EnvelopeRefusal; state: EnvelopeState };

export type EnvelopeTiming = {
  status: EnvelopeStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
};

export type ListedEnvelopeCheckpoint = EnvelopeCheckpoint & {
  status: EnvelopeStatus;
  statusLabel: string;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
  houseLabel: string;
  categoryLabel: string;
  seasonLabel: string;
  conditionLabel: string;
};

export type ListedEnvelopeLog = EnvelopeLog & {
  houseLabel: string;
  categoryLabel: string;
  seasonLabel: string;
  conditionLabel: string;
};

export type EnvelopeSummary = {
  asOf: string;
  season: EnvelopeSeason;
  partnerView: boolean;
  total: number;
  current: number;
  dueSoon: number;
  overdue: number;
  unlogged: number;
  pass: number;
  watch: number;
  needsRepair: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type EnvelopeStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<EnvelopeHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ROW_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b\d{10,11}\b/g,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9]{3,12}\b/gi,
  /\b(?:door|gate|lockbox)\s+codes?\s*[#*]?\d{3,8}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
];

const RIVER_AMENITY: readonly RegExp[] = [
  /\bfenced\s+yards?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\bprovo\s+river\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
];

const AMENITY: Record<EnvelopeHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function checkpoint(
  id: string,
  house: EnvelopeHouseId,
  category: EnvelopeCategory,
  season: EnvelopeSeason,
  zone: string,
  cadenceDays: number,
  label: string,
): EnvelopeCheckpoint {
  if (!categoryFitsHouse(house, category)) throw new Error(`envelope zone ${id}`);
  return Object.freeze({
    id,
    house,
    category,
    season,
    zone,
    label,
    cadenceDays,
    lastInspectedIso: null,
    condition: null,
    notes: '',
  });
}

export const ENVELOPE_CHECKPOINTS: readonly EnvelopeCheckpoint[] = Object.freeze([
  checkpoint(
    'river:spring_thaw:roof-valleys',
    'river',
    'roof_flashing',
    'spring_thaw',
    'Main Lodge roof',
    180,
    'Inspect shingles, flashing, and valleys on the Main Lodge, Rec Wing, and heated game garage after thaw',
  ),
  checkpoint(
    'river:summer_uv:roof-shingles',
    'river',
    'roof_flashing',
    'summer_uv',
    'Main Lodge roof',
    180,
    'Check shingles and flashing for high-UV wear on the Main Lodge, Rec Wing, and heated game garage',
  ),
  checkpoint(
    'river:winter_ice:roof-valleys',
    'river',
    'roof_flashing',
    'winter_ice',
    'Roof valleys',
    30,
    'Watch valleys for ice dams on the Main Lodge, Rec Wing, and heated game garage roofs',
  ),
  checkpoint(
    'river:spring_thaw:gutters',
    'river',
    'gutters_drainage',
    'spring_thaw',
    'Canyon gutters',
    180,
    'Spring clean-out of canyon gutters, downspouts, and leaf-guards',
  ),
  checkpoint(
    'river:autumn_seal:gutters',
    'river',
    'gutters_drainage',
    'autumn_seal',
    'Canyon gutters',
    180,
    'Late-autumn clean-out of canyon gutters, downspouts, and leaf-guards',
  ),
  checkpoint(
    'river:spring_thaw:deck',
    'river',
    'decks_porches',
    'spring_thaw',
    'Deck and spa pad',
    180,
    'Tighten deck railings and fasteners and check hot tub and barrel sauna pad drainage after thaw',
  ),
  checkpoint(
    'river:summer_uv:deck',
    'river',
    'decks_porches',
    'summer_uv',
    'Deck and spa pad',
    180,
    'Check deck boards, stain, railings, and fasteners, plus hot tub and barrel sauna pad drainage and weather seal',
  ),
  checkpoint(
    'river:autumn_seal:seals',
    'river',
    'seals_siding',
    'autumn_seal',
    'Siding and openings',
    180,
    'Renew window and door perimeter caulking and inspect exterior siding before freeze',
  ),
  checkpoint(
    'river:winter_ice:hose-bib',
    'river',
    'seals_siding',
    'winter_ice',
    'Hose bibs',
    365,
    'Confirm freeze-resistant hose bib winterization',
  ),
  checkpoint(
    'ranch:spring_thaw:roof-valleys',
    'ranch',
    'roof_flashing',
    'spring_thaw',
    'Main house roof',
    180,
    'Inspect main house and detached casita shingles, flashing, and valleys after thaw',
  ),
  checkpoint(
    'ranch:summer_uv:roof-shingles',
    'ranch',
    'roof_flashing',
    'summer_uv',
    'Main house roof',
    180,
    'Check main house and detached casita shingles and flashing for high-UV wear',
  ),
  checkpoint(
    'ranch:winter_ice:roof-valleys',
    'ranch',
    'roof_flashing',
    'winter_ice',
    'Roof valleys',
    30,
    'Watch main house and detached casita roof valleys for ice dams',
  ),
  checkpoint(
    'ranch:spring_thaw:gutters',
    'ranch',
    'gutters_drainage',
    'spring_thaw',
    'Gutters and downspouts',
    180,
    'Spring clean-out of main house and detached casita gutters and downspouts',
  ),
  checkpoint(
    'ranch:autumn_seal:gutters',
    'ranch',
    'gutters_drainage',
    'autumn_seal',
    'Gutters and downspouts',
    180,
    'Late-autumn clean-out of main house and detached casita gutters and downspouts',
  ),
  checkpoint(
    'ranch:spring_thaw:pergola',
    'ranch',
    'decks_porches',
    'spring_thaw',
    'Pergola',
    180,
    'Tighten pergola rafters and hot tub deck fasteners after thaw',
  ),
  checkpoint(
    'ranch:summer_uv:pergola',
    'ranch',
    'decks_porches',
    'summer_uv',
    'Pergola',
    180,
    'Check the pergola shade structure, rafters, and hot tub deck stain and fasteners',
  ),
  checkpoint(
    'ranch:spring_thaw:fence',
    'ranch',
    'fencing_gates',
    'spring_thaw',
    'Fenced yard',
    180,
    'Inspect fenced yard posts, panels, gate hinges, and self-closing latches',
  ),
  checkpoint(
    'ranch:autumn_seal:fence',
    'ranch',
    'fencing_gates',
    'autumn_seal',
    'Fenced yard',
    180,
    'Recheck fenced yard posts, panels, gate hinges, and self-closing latches before winter',
  ),
  checkpoint(
    'ranch:autumn_seal:seals',
    'ranch',
    'seals_siding',
    'autumn_seal',
    'Siding and masonry',
    180,
    'Inspect exterior siding, masonry and brick flashing, and window caulking',
  ),
  checkpoint(
    'ranch:winter_ice:hose-bib',
    'ranch',
    'seals_siding',
    'winter_ice',
    'Hose bibs',
    365,
    'Confirm hose bib winterization on the main house and detached casita',
  ),
  checkpoint(
    'lindon:spring_thaw:roof-valleys',
    'lindon',
    'roof_flashing',
    'spring_thaw',
    'Roof',
    180,
    'Inspect roof shingles, flashing, and valleys after thaw',
  ),
  checkpoint(
    'lindon:summer_uv:roof-shingles',
    'lindon',
    'roof_flashing',
    'summer_uv',
    'Roof',
    180,
    'Check roof shingles and flashing for high-UV wear',
  ),
  checkpoint(
    'lindon:winter_ice:roof-valleys',
    'lindon',
    'roof_flashing',
    'winter_ice',
    'Roof valleys',
    30,
    'Watch roof valleys for ice dams',
  ),
  checkpoint(
    'lindon:spring_thaw:gutters',
    'lindon',
    'gutters_drainage',
    'spring_thaw',
    'Gutters',
    180,
    'Spring gutter and downspout clean-out',
  ),
  checkpoint(
    'lindon:autumn_seal:gutters',
    'lindon',
    'gutters_drainage',
    'autumn_seal',
    'Gutters',
    180,
    'Late-autumn gutter and downspout clean-out',
  ),
  checkpoint(
    'lindon:spring_thaw:porch',
    'lindon',
    'decks_porches',
    'spring_thaw',
    'Covered porch',
    180,
    'Check covered porch posts, decking, ceiling soffits, and rail stability after thaw',
  ),
  checkpoint(
    'lindon:summer_uv:porch',
    'lindon',
    'decks_porches',
    'summer_uv',
    'Covered porch',
    180,
    'Check covered porch posts, decking, ceiling soffits, and rail stability under summer UV',
  ),
  checkpoint(
    'lindon:spring_thaw:fence',
    'lindon',
    'fencing_gates',
    'spring_thaw',
    'Fenced yard',
    180,
    'Inspect fenced yard perimeter panels, gate latches, and hinges',
  ),
  checkpoint(
    'lindon:autumn_seal:fence',
    'lindon',
    'fencing_gates',
    'autumn_seal',
    'Fenced yard',
    180,
    'Recheck fenced yard panels, gate latches, and hinges before winter',
  ),
  checkpoint(
    'lindon:autumn_seal:seals',
    'lindon',
    'seals_siding',
    'autumn_seal',
    'Siding and openings',
    180,
    'Inspect exterior siding and window and door weatherstripping',
  ),
  checkpoint(
    'lindon:winter_ice:hose-bib',
    'lindon',
    'seals_siding',
    'winter_ice',
    'Hose bibs',
    365,
    'Confirm hose bib winterization',
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, EnvelopeCheckpoint> = new Map(
  ENVELOPE_CHECKPOINTS.map((row) => [row.id, row]),
);

function isHouse(value: unknown): value is EnvelopeHouseId {
  return typeof value === 'string' && (ENVELOPE_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is EnvelopeCategory {
  return typeof value === 'string' && (ENVELOPE_CATEGORIES as readonly string[]).includes(value);
}

function isSeason(value: unknown): value is EnvelopeSeason {
  return typeof value === 'string' && (ENVELOPE_SEASONS as readonly string[]).includes(value);
}

function isCondition(value: unknown): value is EnvelopeCondition {
  return typeof value === 'string' && (ENVELOPE_CONDITIONS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isEnvelopeIso(value: string): boolean {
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
  return Math.round(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000);
}

function isoFromDayNumber(dayNumber: number): string {
  return new Date(dayNumber * 86_400_000).toISOString().slice(0, 10);
}

export function resolveEnvelopeToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isEnvelopeIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Dec–Feb winter ice, Mar–May spring thaw, Jun–Aug summer UV, Sep–Nov autumn seal. */
export function isoToEnvelopeSeason(todayIso?: string): EnvelopeSeason {
  const month = Number(resolveEnvelopeToday(todayIso).slice(5, 7));
  if (month === 12 || month <= 2) return 'winter_ice';
  if (month <= 5) return 'spring_thaw';
  if (month <= 8) return 'summer_uv';
  return 'autumn_seal';
}

function hideFrom(opts?: { hideLindon?: boolean } | boolean): boolean {
  if (typeof opts === 'boolean') return opts;
  return opts?.hideLindon === true;
}

export function visibleEnvelopeHouses(hideLindonOrOpts: boolean | EnvelopeOptions = false): EnvelopeHouseId[] {
  if (hideFrom(hideLindonOrOpts)) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

/** Fencing and gates belong on the Ranch and Lindon yards only. */
export function categoryFitsHouse(house: EnvelopeHouseId, category: EnvelopeCategory): boolean {
  if (category === 'fencing_gates') return house === 'ranch' || house === 'lindon';
  return true;
}

export function categoriesForHouse(house: EnvelopeHouseId): EnvelopeCategory[] {
  return ENVELOPE_CATEGORIES.filter((category) => categoryFitsHouse(house, category));
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+([.,;:!?])/g, (match) => match.trim())
    .replace(/([.!?])(?:\s*[.!?])+/g, (match) => match.slice(0, 1))
    .replace(/\(\s*\)/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

function replaceAll(text: string, patterns: readonly RegExp[]): string {
  let next = text;
  for (let pass = 0; pass < 3; pass += 1) {
    for (const pattern of patterns) {
      next = next.replace(new RegExp(pattern.source, pattern.flags), ' ');
    }
  }
  return next;
}

function matchesAny(text: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => new RegExp(pattern.source, pattern.flags.replace('g', '')).test(text));
}

type ScrubOpts = { house?: EnvelopeHouseId; max?: number };

function readScrubOpts(houseOrOpts?: EnvelopeHouseId | ScrubOpts): ScrubOpts {
  if (typeof houseOrOpts === 'string' && isHouse(houseOrOpts)) return { house: houseOrOpts };
  if (houseOrOpts && typeof houseOrOpts === 'object') return houseOrOpts;
  return {};
}

/** Strip phones, emails, dollar amounts, door codes, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubEnvelopeText(raw: unknown, houseOrOpts?: EnvelopeHouseId | ScrubOpts): string {
  if (typeof raw !== 'string') return '';
  const opts = readScrubOpts(houseOrOpts);
  let text = replaceAll(raw, SECRET_PATTERNS);
  if (opts.house) text = replaceAll(text, AMENITY[opts.house]);
  const cleaned = tidy(text);
  const limit = typeof opts.max === 'number' && Number.isInteger(opts.max) && opts.max > 0 ? opts.max : NOTE_LIMIT;
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

export function nextEnvelopeDueIso(lastInspectedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastInspectedIso !== 'string' || !isEnvelopeIso(lastInspectedIso.trim())) return null;
  if (!Number.isInteger(cadenceDays) || cadenceDays < 1) return null;
  return isoFromDayNumber(utcDayNumber(lastInspectedIso.trim()) + cadenceDays);
}

export function envelopeTiming(
  row: { lastInspectedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): EnvelopeTiming {
  const last = typeof row?.lastInspectedIso === 'string' ? row.lastInspectedIso.trim() : '';
  const cadence = row?.cadenceDays;
  if (!last || !isEnvelopeIso(last) || typeof cadence !== 'number' || !Number.isInteger(cadence) || cadence < 1) {
    return { status: 'unlogged', nextDueIso: null, daysSince: null, daysRemaining: null };
  }
  const today = resolveEnvelopeToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  const nextDueIso = nextEnvelopeDueIso(last, cadence);
  if (daysSince > cadence) return { status: 'overdue', nextDueIso, daysSince, daysRemaining };
  if (daysRemaining <= ENVELOPE_DUE_SOON_DAYS) return { status: 'due_soon', nextDueIso, daysSince, daysRemaining };
  return { status: 'current', nextDueIso, daysSince, daysRemaining };
}

/** Unlogged with no date, current inside the cadence, due soon within 14 days of expiry, overdue past the cadence. */
export function evaluateEnvelopeCheckpoint(
  row: { lastInspectedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): EnvelopeStatus {
  return envelopeTiming(row, todayIso).status;
}

function copyStarter(row: EnvelopeCheckpoint): EnvelopeCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    season: row.season,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastInspectedIso: null,
    condition: null,
    notes: '',
  };
}

export function starterEnvelopeState(opts?: EnvelopeOptions): EnvelopeState {
  const hide = opts?.hideLindon === true;
  return {
    checkpoints: ENVELOPE_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    logs: [],
  };
}

export function envelopeDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Roof, gutter, decking, and exterior envelope inspection for the Provo Canyon River House and Utah Mountain Ranch. Checkpoints start unlogged. Record an inspection when it happens.';
  }
  return 'Roof, gutter, decking, and exterior envelope inspection for the Provo Canyon River House, Utah Mountain Ranch, and the Lindon House. Checkpoints start unlogged. Record an inspection when it happens.';
}

export function envelopeRefusalMessage(reason: EnvelopeRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'amenity') return 'That note does not belong on this house.';
  if (reason === 'not_found') return 'That checkpoint is not on this desk.';
  return 'Check the house, the category, and the inspection.';
}

function readDate(value: unknown): string | null | 'bad' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isEnvelopeIso(trimmed)) return 'bad';
  return trimmed;
}

function readCost(value: unknown): number | null | 'bad' {
  if (value == null) return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > 1_000_000) return 'bad';
    const cents = Math.round(value * 100);
    if (Math.abs(value * 100 - cents) > 1e-6) return 'bad';
    return cents / 100;
  }
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return 'bad';
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed > 1_000_000) return 'bad';
  return parsed;
}

function readCondition(value: unknown): EnvelopeCondition | null | 'bad' {
  if (value == null || value === '') return null;
  if (!isCondition(value)) return 'bad';
  return value;
}

function overlayFrom(row: unknown): {
  id: string;
  lastInspectedIso: string | null;
  condition: EnvelopeCondition | null;
  notes: string;
} | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  if (row.category != null && row.category !== starter.category) return null;
  const lastInspectedIso = readDate(row.lastInspectedIso);
  const condition = readCondition(row.condition);
  return {
    id: starter.id,
    lastInspectedIso: lastInspectedIso === 'bad' ? null : lastInspectedIso,
    condition: condition === 'bad' ? null : condition,
    notes: scrubEnvelopeText(row.notes, { house: starter.house, max: NOTE_LIMIT }),
  };
}

function sanitizeLog(value: unknown): EnvelopeLog | null {
  if (!isRecord(value) || !isHouse(value.house) || !isCategory(value.category) || !isSeason(value.season)) return null;
  if (!categoryFitsHouse(value.house, value.category)) return null;
  if (!isCondition(value.condition)) return null;
  if (typeof value.id !== 'string' || !ROW_ID.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  let checkpointId: string | null = null;
  if (typeof value.checkpointId === 'string' && value.checkpointId.trim()) {
    const starter = STARTER_BY_ID.get(value.checkpointId);
    if (!starter || starter.house !== value.house || starter.category !== value.category) return null;
    checkpointId = starter.id;
  }
  const inspected = readDate(value.inspectedIso);
  const cost = readCost(value.costUsd);
  return {
    id: value.id,
    checkpointId,
    house: value.house,
    category: value.category,
    season: value.season,
    inspectedIso: inspected === 'bad' ? null : inspected,
    condition: value.condition,
    contractor: scrubEnvelopeText(value.contractor, { house: value.house, max: CONTRACTOR_LIMIT }),
    notes: scrubEnvelopeText(value.notes, { house: value.house, max: NOTE_LIMIT }),
    costUsd: cost === 'bad' ? null : cost,
  };
}

function compareLogs(a: EnvelopeLog, b: EnvelopeLog): number {
  const aIso = a.inspectedIso ?? '';
  const bIso = b.inspectedIso ?? '';
  if (aIso !== bIso) return aIso < bIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

export function sanitizeEnvelopeState(state: unknown): EnvelopeState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastInspectedIso: string | null; condition: EnvelopeCondition | null; notes: string }>();
  for (const row of checkpointsIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const checkpoints = ENVELOPE_CHECKPOINTS.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return {
      ...copyStarter(starter),
      lastInspectedIso: overlay.lastInspectedIso,
      condition: overlay.condition,
      notes: overlay.notes,
    };
  });
  const seen = new Set<string>();
  const logs: EnvelopeLog[] = [];
  for (const row of logsIn) {
    const log = sanitizeLog(row);
    if (!log || seen.has(log.id)) continue;
    seen.add(log.id);
    logs.push(log);
  }
  logs.sort(compareLogs);
  return { checkpoints, logs };
}

function project(state: EnvelopeState, opts?: EnvelopeOptions): EnvelopeState {
  if (opts?.hideLindon !== true) return state;
  return {
    checkpoints: state.checkpoints.filter((row) => row.house !== 'lindon'),
    logs: state.logs.filter((log) => log.house !== 'lindon'),
  };
}

function fail(state: EnvelopeState, reason: EnvelopeRefusal, opts?: EnvelopeOptions): EnvelopeWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function scopedHouses(query?: EnvelopeQuery): EnvelopeHouseId[] {
  const visible = visibleEnvelopeHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(row: EnvelopeCheckpoint, todayIso: string): ListedEnvelopeCheckpoint {
  const timing = envelopeTiming(row, todayIso);
  return {
    ...row,
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    nextDueIso: timing.nextDueIso,
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    houseLabel: HOUSE_LABEL[row.house],
    categoryLabel: CATEGORY_LABEL[row.category],
    seasonLabel: SEASON_LABEL[row.season],
    conditionLabel: row.condition ? CONDITION_LABEL[row.condition] : 'Not graded',
  };
}

export function listEnvelopeCheckpoints(
  state: EnvelopeState | null | undefined,
  query?: EnvelopeQuery,
): ListedEnvelopeCheckpoint[] {
  const today = resolveEnvelopeToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  const season = query?.season;
  return project(sanitizeEnvelopeState(state), query)
    .checkpoints.filter((row) => {
      if (!houses.has(row.house)) return false;
      if (category && category !== 'all' && row.category !== category) return false;
      if (season && season !== 'all' && row.season !== season) return false;
      return true;
    })
    .map((row) => decorate(row, today));
}

export function listEnvelopeLogs(state: EnvelopeState | null | undefined, query?: EnvelopeQuery): ListedEnvelopeLog[] {
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  const season = query?.season;
  return project(sanitizeEnvelopeState(state), query)
    .logs.filter((log) => {
      if (!houses.has(log.house)) return false;
      if (category && category !== 'all' && log.category !== category) return false;
      if (season && season !== 'all' && log.season !== season) return false;
      return true;
    })
    .map((log) => ({
      ...log,
      houseLabel: HOUSE_LABEL[log.house],
      categoryLabel: CATEGORY_LABEL[log.category],
      seasonLabel: SEASON_LABEL[log.season],
      conditionLabel: CONDITION_LABEL[log.condition],
    }));
}

export function summarizeEnvelope(state: EnvelopeState | null | undefined, query?: EnvelopeQuery): EnvelopeSummary {
  const checkpoints = listEnvelopeCheckpoints(state, query);
  return {
    asOf: resolveEnvelopeToday(query?.todayIso),
    season: isoToEnvelopeSeason(query?.todayIso),
    partnerView: query?.hideLindon === true,
    total: checkpoints.length,
    current: checkpoints.filter((row) => row.status === 'current').length,
    dueSoon: checkpoints.filter((row) => row.status === 'due_soon').length,
    overdue: checkpoints.filter((row) => row.status === 'overdue').length,
    unlogged: checkpoints.filter((row) => row.status === 'unlogged').length,
    pass: checkpoints.filter((row) => row.condition === 'pass').length,
    watch: checkpoints.filter((row) => row.condition === 'watch').length,
    needsRepair: checkpoints.filter((row) => row.condition === 'needs_repair').length,
  };
}

function checkpointById(state: EnvelopeState, id: string): EnvelopeCheckpoint | null {
  return state.checkpoints.find((row) => row.id === id) ?? null;
}

export function updateEnvelopeCheckpoint(
  state: EnvelopeState | null | undefined,
  id: string,
  patch: EnvelopeCheckpointPatch,
  opts?: EnvelopeOptions,
): EnvelopeWriteResult {
  const clean = sanitizeEnvelopeState(state);
  if (typeof id !== 'string' || !STARTER_BY_ID.has(id)) return fail(clean, 'not_found', opts);
  const house = STARTER_BY_ID.get(id)?.house;
  if (!house) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  const existing = checkpointById(clean, id);
  if (!existing) return fail(clean, 'not_found', opts);
  let lastInspectedIso = existing.lastInspectedIso;
  if (patch.lastInspectedIso !== undefined) {
    const parsed = readDate(patch.lastInspectedIso);
    if (parsed === 'bad') return fail(clean, 'invalid', opts);
    lastInspectedIso = parsed;
  }
  let condition = existing.condition;
  if (patch.condition !== undefined) {
    if (patch.condition !== null && !isCondition(patch.condition)) return fail(clean, 'invalid', opts);
    condition = patch.condition;
  }
  const notes = patch.notes === undefined ? existing.notes : scrubEnvelopeText(patch.notes, { house, max: NOTE_LIMIT });
  const checkpoints = clean.checkpoints.map((row) =>
    row.id === id ? { ...row, lastInspectedIso, condition, notes } : row,
  );
  const next = { checkpoints, logs: clean.logs };
  return { ok: true, state: project(next, opts), checkpoint: checkpointById(next, id), log: null };
}

function allocateLogId(logs: readonly EnvelopeLog[], house: EnvelopeHouseId): string {
  const used = new Set(logs.map((log) => log.id));
  let n = 1;
  let id = `${house}:log-${n}`;
  while (used.has(id)) {
    n += 1;
    id = `${house}:log-${n}`;
  }
  return id;
}

export function logEnvelopeInspection(
  state: EnvelopeState | null | undefined,
  draft: EnvelopeLogDraft,
  opts?: EnvelopeOptions,
): EnvelopeWriteResult {
  const clean = sanitizeEnvelopeState(state);
  const rawCheckpointId = typeof draft.checkpointId === 'string' ? draft.checkpointId.trim() : '';
  if (rawCheckpointId && !STARTER_BY_ID.has(rawCheckpointId)) return fail(clean, 'not_found', opts);
  const starter = rawCheckpointId ? STARTER_BY_ID.get(rawCheckpointId) : undefined;
  if (opts?.hideLindon === true && (draft.house === 'lindon' || starter?.house === 'lindon')) {
    return fail(clean, 'hidden', opts);
  }
  if (starter && isHouse(draft.house) && draft.house !== starter.house) return fail(clean, 'invalid', opts);
  if (starter && isCategory(draft.category) && draft.category !== starter.category) return fail(clean, 'invalid', opts);
  if (starter && isSeason(draft.season) && draft.season !== starter.season) return fail(clean, 'invalid', opts);
  const house = starter?.house ?? (isHouse(draft.house) ? draft.house : null);
  const category = starter?.category ?? (isCategory(draft.category) ? draft.category : null);
  const season = starter?.season ?? (isSeason(draft.season) ? draft.season : null);
  if (!house || !category || !season) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  if (!categoryFitsHouse(house, category)) return fail(clean, 'amenity', opts);
  if (!isCondition(draft.condition)) return fail(clean, 'invalid', opts);
  const condition = draft.condition;
  let inspectedIso: string;
  if (draft.inspectedIso == null || draft.inspectedIso.trim() === '') {
    inspectedIso = resolveEnvelopeToday(opts?.todayIso);
  } else if (!isEnvelopeIso(draft.inspectedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    inspectedIso = draft.inspectedIso.trim();
  }
  const cost = readCost(draft.costUsd === undefined ? null : draft.costUsd);
  if (cost === 'bad') return fail(clean, 'invalid', opts);
  const originalNotes = typeof draft.notes === 'string' ? draft.notes : '';
  const notes = scrubEnvelopeText(draft.notes, { house, max: NOTE_LIMIT });
  const contractor = scrubEnvelopeText(draft.contractor, { house, max: CONTRACTOR_LIMIT });
  if (!starter && originalNotes.trim() && !notes && !contractor && matchesAny(originalNotes, AMENITY[house])) {
    return fail(clean, 'amenity', opts);
  }
  const log: EnvelopeLog = {
    id: allocateLogId(clean.logs, house),
    checkpointId: starter?.id ?? null,
    house,
    category,
    season,
    inspectedIso,
    condition,
    contractor,
    notes,
    costUsd: cost,
  };
  const checkpoints = clean.checkpoints.map((row) => {
    if (!starter || row.id !== starter.id) return row;
    const newer = !row.lastInspectedIso || inspectedIso >= row.lastInspectedIso;
    return {
      ...row,
      lastInspectedIso: newer ? inspectedIso : row.lastInspectedIso,
      condition: newer ? condition : row.condition,
      notes: notes ? notes : row.notes,
    };
  });
  const logs = [...clean.logs, log].sort(compareLogs);
  const next = { checkpoints, logs };
  return {
    ok: true,
    state: project(next, opts),
    checkpoint: starter ? checkpointById(next, starter.id) : null,
    log,
  };
}

export function deleteEnvelopeLog(
  state: EnvelopeState | null | undefined,
  id: string,
  opts?: EnvelopeOptions,
): EnvelopeWriteResult {
  const clean = sanitizeEnvelopeState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && id.startsWith('lindon:')) return fail(clean, 'hidden', opts);
  const existing = clean.logs.find((log) => log.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const next = { checkpoints: clean.checkpoints, logs: clean.logs.filter((log) => log.id !== id) };
  return { ok: true, state: project(next, opts), checkpoint: null, log: existing };
}

export function resetVisibleEnvelope(state: EnvelopeState | null | undefined, opts?: EnvelopeOptions): EnvelopeState {
  const houses = new Set(visibleEnvelopeHouses(opts?.hideLindon === true));
  const clean = sanitizeEnvelopeState(state);
  const checkpoints = clean.checkpoints.map((row) => {
    if (!houses.has(row.house)) return row;
    const starter = STARTER_BY_ID.get(row.id);
    return starter ? copyStarter(starter) : row;
  });
  const logs = clean.logs.filter((log) => !houses.has(log.house));
  return project({ checkpoints, logs }, opts);
}

function joinHouseNames(houses: readonly EnvelopeHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

/** Plain-text contractor walk-list. Honors hideLindon and the house filter. */
export function formatEnvelopeBriefText(state: EnvelopeState | null | undefined, query?: EnvelopeQuery): string {
  const summary = summarizeEnvelope(state, query);
  const checkpoints = listEnvelopeCheckpoints(state, query);
  const logs = listEnvelopeLogs(state, query);
  const houses = scopedHouses(query);
  const lines = [
    'Exterior Envelope Walk-List',
    `As of ${summary.asOf}`,
    `Season focus: ${SEASON_LABEL[summary.season]}`,
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Current: ${summary.current}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Unlogged: ${summary.unlogged}`,
    `Needs repair: ${summary.needsRepair}`,
    '',
  ];
  if (query?.season && query.season !== 'all' && isSeason(query.season)) {
    lines.splice(4, 0, `Season filter: ${SEASON_LABEL[query.season]}`);
  }
  if (query?.category && query.category !== 'all' && isCategory(query.category)) {
    lines.splice(4, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    const rows = checkpoints.filter((row) => row.house === house);
    if (rows.length === 0) {
      lines.push('  No checkpoints for this filter.');
      lines.push('');
      continue;
    }
    for (const row of rows) {
      lines.push(`  ${row.seasonLabel} · ${row.zone} · ${row.categoryLabel}`);
      lines.push(`    ${row.label}`);
      lines.push(`    Status: ${row.statusLabel}`);
      lines.push(`    Condition: ${row.conditionLabel}`);
      lines.push(`    Cadence: ${row.cadenceDays} days`);
      lines.push(`    Last inspected: ${row.lastInspectedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${row.nextDueIso ?? 'not scheduled'}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Inspection and repair log');
  if (logs.length === 0) {
    lines.push('  No inspections recorded.');
  } else {
    for (const log of logs) {
      const cost = log.costUsd == null ? '' : ` · USD ${log.costUsd.toFixed(2)}`;
      lines.push(`  ${log.houseLabel} · ${log.seasonLabel} · ${log.categoryLabel} · ${log.inspectedIso ?? 'date not recorded'}`);
      lines.push(`    ${log.conditionLabel}${cost}`);
      if (log.contractor) lines.push(`    Contractor: ${log.contractor}`);
      if (log.notes) lines.push(`    Note: ${log.notes}`);
    }
  }
  lines.push('');
  lines.push('Dates stay blank until an owner records a real inspection. Leave door codes, Wi-Fi passwords, phone numbers, and prices off this sheet.');
  return lines.join('\n');
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeEnvelopeCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportEnvelopeCsv(state: EnvelopeState | null | undefined, query?: EnvelopeQuery): string {
  const header = [
    'record',
    'id',
    'house',
    'house_label',
    'category',
    'category_label',
    'season',
    'season_label',
    'zone',
    'label',
    'cadence_days',
    'status',
    'next_due',
    'last_inspected',
    'condition',
    'contractor',
    'notes',
    'cost_usd',
  ];
  const lines = [header.join(',')];
  for (const row of listEnvelopeCheckpoints(state, query)) {
    const cells = [
      'checkpoint',
      row.id,
      row.house,
      row.houseLabel,
      row.category,
      row.categoryLabel,
      row.season,
      row.seasonLabel,
      row.zone,
      row.label,
      String(row.cadenceDays),
      row.status,
      row.nextDueIso ?? '',
      row.lastInspectedIso ?? '',
      row.condition ?? '',
      '',
      row.notes,
      '',
    ];
    lines.push(cells.map((cell) => escapeEnvelopeCsvCell(cell)).join(','));
  }
  for (const log of listEnvelopeLogs(state, query)) {
    const cells = [
      'log',
      log.id,
      log.house,
      log.houseLabel,
      log.category,
      log.categoryLabel,
      log.season,
      log.seasonLabel,
      'Inspection log',
      log.notes || log.conditionLabel,
      '',
      'logged',
      '',
      log.inspectedIso ?? '',
      log.condition,
      log.contractor,
      log.notes,
      log.costUsd == null ? '' : String(log.costUsd),
    ];
    lines.push(cells.map((cell) => escapeEnvelopeCsvCell(cell)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportEnvelopeJson(state: EnvelopeState | null | undefined, query?: EnvelopeQuery): string {
  const summary = summarizeEnvelope(state, query);
  const checkpoints = listEnvelopeCheckpoints(state, query).map((row) => ({
    record: 'checkpoint',
    id: row.id,
    house: row.house,
    houseLabel: row.houseLabel,
    category: row.category,
    categoryLabel: row.categoryLabel,
    season: row.season,
    seasonLabel: row.seasonLabel,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    status: row.status,
    statusLabel: row.statusLabel,
    nextDueIso: row.nextDueIso,
    daysSince: row.daysSince,
    daysRemaining: row.daysRemaining,
    lastInspectedIso: row.lastInspectedIso,
    condition: row.condition,
    conditionLabel: row.conditionLabel,
    notes: row.notes,
  }));
  const logs = listEnvelopeLogs(state, query).map((log) => ({
    record: 'log',
    id: log.id,
    checkpointId: log.checkpointId,
    house: log.house,
    houseLabel: log.houseLabel,
    category: log.category,
    categoryLabel: log.categoryLabel,
    season: log.season,
    seasonLabel: log.seasonLabel,
    inspectedIso: log.inspectedIso,
    condition: log.condition,
    conditionLabel: log.conditionLabel,
    contractor: log.contractor,
    notes: log.notes,
    costUsd: log.costUsd,
  }));
  return `${JSON.stringify(
    {
      version: ENVELOPE_VERSION,
      title: 'Exterior Envelope Walk-List',
      asOf: summary.asOf,
      season: summary.season,
      partnerView: summary.partnerView,
      summary,
      checkpoints,
      logs,
    },
    null,
    2,
  )}\n`;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: EnvelopeStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(ENVELOPE_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== ENVELOPE_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.logs)) return null;
    return { checkpoints: parsed.checkpoints, logs: parsed.logs };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[], house: EnvelopeHouseId): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== house) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadExteriorEnvelope(store: EnvelopeStore, opts?: EnvelopeOptions): EnvelopeState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterEnvelopeState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterEnvelopeState(opts);
  return project(sanitizeEnvelopeState(stored), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveExteriorEnvelope(
  store: EnvelopeStore,
  state: EnvelopeState | null | undefined,
  opts?: EnvelopeOptions,
): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeEnvelopeState(state);
  if (!hide) {
    try {
      store.setItem(
        ENVELOPE_STORAGE_KEY,
        JSON.stringify({ version: ENVELOPE_VERSION, checkpoints: clean.checkpoints, logs: clean.logs }),
      );
    } catch {
      /* This visit still shows the desk when storage is blocked. */
    }
    return;
  }
  const read = readRaw(store);
  if (!read.ok) return;
  let keptCheckpoints: Record<string, unknown>[] = [];
  let keptLogs: Record<string, unknown>[] = [];
  if (read.raw != null && read.raw.trim() !== '') {
    const stored = parseStored(read.raw);
    if (!stored) return;
    keptCheckpoints = rawHouseRows(stored.checkpoints, 'lindon');
    keptLogs = rawHouseRows(stored.logs, 'lindon');
  }
  const visible = project(clean, { hideLindon: true });
  const checkpointIds = new Set(keptCheckpoints.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const checkpoints = [...visible.checkpoints.filter((row) => !checkpointIds.has(row.id)), ...keptCheckpoints];
  const logs = [...visible.logs.filter((log) => !logIds.has(log.id)), ...keptLogs];
  try {
    store.setItem(ENVELOPE_STORAGE_KEY, JSON.stringify({ version: ENVELOPE_VERSION, checkpoints, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: EnvelopeHouseId): string {
  return ENVELOPE_CHECKPOINTS.filter((row) => row.house === house)
    .map((row) => `${row.zone}\n${row.label}`)
    .join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  for (const row of ENVELOPE_CHECKPOINTS) {
    if (seen.has(row.id)) throw new Error(`envelope duplicate ${row.id}`);
    seen.add(row.id);
    if (!row.id.startsWith(`${row.house}:`)) throw new Error(`envelope id house ${row.id}`);
    if (!categoryFitsHouse(row.house, row.category)) throw new Error(`envelope zone ${row.id}`);
    if (row.lastInspectedIso !== null || row.condition !== null || row.notes !== '') throw new Error(`envelope blank ${row.id}`);
    if (row.cadenceDays <= ENVELOPE_DUE_SOON_DAYS) throw new Error(`envelope cadence ${row.id}`);
    if (row.label.length > LABEL_LIMIT || row.zone.length > LABEL_LIMIT) throw new Error(`envelope length ${row.id}`);
    if (scrubEnvelopeText(row.label, { house: row.house, max: LABEL_LIMIT }) !== row.label) throw new Error(`envelope scrub ${row.id}`);
    if (scrubEnvelopeText(row.zone, { house: row.house, max: LABEL_LIMIT }) !== row.zone) throw new Error(`envelope zone scrub ${row.id}`);
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(`${row.label} ${row.zone}`)) throw new Error(`envelope secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(row.label)) throw new Error(`envelope date ${row.id}`);
    if (/warranty|\broof age\b|years old/i.test(`${row.label} ${row.zone}`)) throw new Error(`envelope warranty ${row.id}`);
  }
  for (const house of ENVELOPE_HOUSES) {
    for (const season of ENVELOPE_SEASONS) {
      if (!ENVELOPE_CHECKPOINTS.some((row) => row.house === house && row.season === season)) {
        throw new Error(`envelope missing ${house} ${season}`);
      }
    }
    for (const category of ENVELOPE_CATEGORIES) {
      const present = ENVELOPE_CHECKPOINTS.some((row) => row.house === house && row.category === category);
      if (category === 'fencing_gates') {
        if (house === 'river' && present) throw new Error('envelope river fence');
        if (house !== 'river' && !present) throw new Error(`envelope fence ${house}`);
      } else if (!present) {
        throw new Error(`envelope missing ${house} ${category}`);
      }
    }
  }
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/.test(river) || !/Rec Wing/.test(river) || !/heated game garage/i.test(river)) throw new Error('river roofs');
  if (!/ice dams/i.test(river) || !/canyon gutters/i.test(river) || !/downspouts/i.test(river) || !/leaf-guards/i.test(river)) {
    throw new Error('river gutters');
  }
  if (!/deck boards/i.test(river) || !/railings/i.test(river) || !/fasteners/i.test(river)) throw new Error('river deck');
  if (!/hot tub/i.test(river) || !/barrel sauna/i.test(river) || !/caulking/i.test(river) || !/siding/i.test(river)) {
    throw new Error('river seal');
  }
  if (!/hose bib/i.test(river)) throw new Error('river bib');
  if (/fenced yard|pool table|pool-table|arcade/i.test(river)) throw new Error('river amenity leak');
  if (!/main house/i.test(ranch) || !/detached casita/i.test(ranch) || !/flashing/i.test(ranch)) throw new Error('ranch roof');
  if (!/gutters/i.test(ranch) || !/downspouts/i.test(ranch)) throw new Error('ranch gutters');
  if (!/pergola shade structure/i.test(ranch) || !/rafters/i.test(ranch) || !/hot tub/i.test(ranch)) throw new Error('ranch pergola');
  if (!/fenced yard/i.test(ranch) || !/gate hinges/i.test(ranch) || !/self-closing latches/i.test(ranch)) throw new Error('ranch fence');
  if (!/masonry and brick flashing/i.test(ranch) || !/window caulking/i.test(ranch) || !/siding/i.test(ranch)) throw new Error('ranch siding');
  if (!/hose bib/i.test(ranch)) throw new Error('ranch bib');
  if (/sauna|septic|ev charger|riverfront|\briver\b/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/covered porch/i.test(lindon) || !/soffits/i.test(lindon) || !/rail stability/i.test(lindon)) throw new Error('lindon porch');
  if (!/fenced yard/i.test(lindon) || !/gate latches/i.test(lindon) || !/hinges/i.test(lindon)) throw new Error('lindon fence');
  if (!/gutter/i.test(lindon) || !/downspout/i.test(lindon) || !/weatherstripping/i.test(lindon)) throw new Error('lindon shell');
  if (!/hose bib/i.test(lindon) || !/siding/i.test(lindon) || !/flashing/i.test(lindon)) throw new Error('lindon roof');
  if (/hot tub|sauna|septic|ev charger|game room/i.test(lindon)) throw new Error('lindon amenity leak');
  if (starterEnvelopeState().logs.length !== 0) throw new Error('envelope log not empty');
}

assertCatalog();
