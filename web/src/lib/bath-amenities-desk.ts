/**
 * Owner bathroom amenities, bulk dispensers, hair-dryer GFCI, and soak-station desk.
 *
 * Distinct from pantry and paper restock and from sheet and towel laundry pars.
 * River (Provo Canyon) keeps Main Lodge and Recreation Wing dispenser sanitation,
 * a septic-safe tissue par, a hair-dryer GFCI and lint-screen check, hot-tub and
 * barrel-sauna towel hooks, and a fragrance-free backup. River has no fenced
 * yard, pool table, or arcade.
 * Ranch (foothill house) keeps Main House and detached-casita dispenser
 * sanitation, a hair-dryer GFCI cord check, a pergola hot-tub towel-hook
 * station, and a fragrance-free backup. Ranch has no barrel sauna, septic, or
 * EV charger.
 * Lindon (Brandon's house) keeps primary and guest bathroom dispensers, a
 * tissue par, a hair-dryer GFCI cord check, and a fragrance-free backup.
 * Lindon has no hot tub, barrel sauna, soak-robe station, game room, septic,
 * or EV charger. The soak-robe hook station is refused there.
 *
 * Starter checkpoints stay unverified. The sanitize and refill log starts empty.
 * A partner session passes `hideLindon`. Those saves leave Lindon rows on disk
 * under `uml-bath-amenities-v1` and omit them from the desk, the brief, and
 * exports. This desk does not compute a management fee or a payout.
 */
import { SLEEPS } from './house-stay';

export const BATH_STORAGE_KEY = 'uml-bath-amenities-v1';
export const BATH_VERSION = 1;
export const BATH_DUE_SOON_DAYS = 7;
export const BATH_LABEL_LIMIT = 140;
export const BATH_AREA_LIMIT = 120;
export const BATH_NOTE_LIMIT = 400;
export const BATH_INSPECTOR_LIMIT = 80;
export const BATH_CADENCE_MAX = 3650;
export const BATH_CUSTOM_MAX = 80;
export const BATH_LOG_MAX = 240;

export const BATH_BRIEF_TITLE = 'Bath Amenities & Dispenser Audit Brief';

export const BATH_GFCI_NOTICE =
  'Hair-Dryer GFCI Notice: press the test button and confirm the dryer stops, then press reset and clear the lint screen before guest use. Keep a fragrance-free backup for sensitive skin. Record a real sanitize, refill, or GFCI check before marking a checkpoint ready.';

export const BATH_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type BathHouseId = (typeof BATH_HOUSES)[number];

export const BATH_CATEGORIES = [
  'bulk_dispensers_soap',
  'paper_tissue_par',
  'hair_dryer_appliance_safety',
  'soak_robe_hook_station',
  'allergy_fragrance_free_backup',
] as const;
export type BathCategory = (typeof BATH_CATEGORIES)[number];

export const BATH_RECORDED_STATUSES = ['unverified', 'ready', 'needs_restock'] as const;
export type BathRecordedStatus = (typeof BATH_RECORDED_STATUSES)[number];

export const BATH_STATUSES = ['unverified', 'ready', 'due_soon', 'overdue', 'needs_restock'] as const;
export type BathStatus = (typeof BATH_STATUSES)[number];

export const BATH_MARKS = ['ready', 'needs_restock'] as const;
export type BathMark = (typeof BATH_MARKS)[number];

/** Sanitize, par, GFCI, hook, and backup cadence in UTC days. */
export const BATH_CADENCE_DAYS: Record<BathCategory, number> = {
  bulk_dispensers_soap: 30,
  paper_tissue_par: 14,
  hair_dryer_appliance_safety: 30,
  soak_robe_hook_station: 30,
  allergy_fragrance_free_backup: 90,
};

export const HOUSE_LABEL: Record<BathHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<BathHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_CONTEXT: Record<BathHouseId, string> = {
  river: `Provo Canyon. Shampoo, conditioner, and body-wash dispenser sanitation, a septic-safe tissue par, hair-dryer GFCI checks, hot tub and barrel sauna towel hooks, and a fragrance-free backup kit for up to ${SLEEPS.river} guests in the Main Lodge and Recreation Wing.`,
  ranch: `Foothill house. Main House and detached casita bathroom dispenser sanitation, hair-dryer GFCI cord checks, a pergola hot-tub towel-hook station, and a fragrance-free backup kit for up to ${SLEEPS.ranch} guests.`,
  lindon: `Primary and guest bathroom dispenser sanitation, a tissue and toilet-paper par, hair-dryer GFCI cord checks, and a fragrance-free backup kit for up to ${SLEEPS.lindon} guests.`,
};

export const CATEGORY_LABEL: Record<BathCategory, string> = {
  bulk_dispensers_soap: 'Bulk soap dispensers',
  paper_tissue_par: 'Tissue and toilet paper',
  hair_dryer_appliance_safety: 'Hair-dryer GFCI',
  soak_robe_hook_station: 'Soak robe hook station',
  allergy_fragrance_free_backup: 'Fragrance-free backup',
};

export const STATUS_LABEL: Record<BathStatus, string> = {
  unverified: 'Unverified',
  ready: 'Ready',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  needs_restock: 'Needs restock',
};

export const MARK_LABEL: Record<BathMark, string> = {
  ready: 'Ready',
  needs_restock: 'Needs restock',
};

export type BathCheckpoint = {
  id: string;
  house: BathHouseId;
  category: BathCategory;
  area: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner logs a real sanitize, refill, par, or GFCI check. */
  lastCheckedIso: string | null;
  /** Recorded result. Cadence math derives due_soon and overdue from ready. */
  status: BathRecordedStatus;
  notes: string;
  custom: boolean;
};

export type BathLog = {
  id: string;
  checkpointId: string;
  house: BathHouseId;
  category: BathCategory;
  result: BathMark;
  checkedIso: string;
  inspector: string;
  notes: string;
};

export type BathState = {
  checkpoints: BathCheckpoint[];
  logs: BathLog[];
};

export type BathOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type BathQuery = BathOptions & {
  house?: BathHouseId | 'all';
  category?: BathCategory | 'all';
};

export type BathCheckDraft = {
  checkpointId: string;
  result?: string | null;
  checkedIso?: string | null;
  inspector?: string | null;
  notes?: string | null;
};

export type BathItemDraft = {
  house: string;
  category: string;
  area: string;
  label: string;
  cadenceDays?: number | string | null;
  notes?: string | null;
};

export type BathRefusal = 'hidden' | 'invalid' | 'amenity' | 'protected' | 'not_found' | 'house_rule';

export type BathWriteResult =
  | { ok: true; state: BathState; id: string }
  | { ok: false; reason: BathRefusal; state: BathState };

export type BathTiming = {
  status: BathStatus;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
};

export type ListedBathCheckpoint = Omit<BathCheckpoint, 'status'> & {
  recordedStatus: BathRecordedStatus;
  status: BathStatus;
  statusLabel: string;
  daysSince: number | null;
  daysRemaining: number | null;
  nextDueIso: string | null;
  houseLabel: string;
  categoryLabel: string;
};

export type ListedBathLog = BathLog & {
  houseLabel: string;
  categoryLabel: string;
  resultLabel: string;
};

export type BathSummary = {
  asOf: string;
  partnerView: boolean;
  total: number;
  ready: number;
  dueSoon: number;
  overdue: number;
  unverified: number;
  needsRestock: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type BathStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<BathHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<BathCategory, number> = {
  bulk_dispensers_soap: 0,
  paper_tissue_par: 1,
  hair_dryer_appliance_safety: 2,
  soak_robe_hook_station: 3,
  allergy_fragrance_free_backup: 4,
};
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ID_TEXT = /^[a-z0-9][a-z0-9:-]{0,80}$/;
const CUSTOM_ID = /^custom:(river|ranch|lindon):\d+$/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b801[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b\d{10,11}\b/g,
  /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9]{3,12}\b/gi,
  /\b(?:door|gate|lockbox)\s+codes?\s*[#*]?\d{3,8}\b/gi,
  /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
  /\b(?:lockbox|lock-box)\s*(?:pin|code)?\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
  /\b(?:wi-?fi|wifi|wireless|ssid|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
];

const RIVER_AMENITY: readonly RegExp[] = [
  /\bfenced\s+yards?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bdetached\s+casitas?\b/gi,
  /\bcasitas?\b/gi,
  /\bpergolas?\b/gi,
  /\bcovered\s+porch(?:es)?\b/gi,
  /\blindon(?:'s|’s)?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrels?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s*-\s*safe|\s+safe|\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverfronts?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briver\b/gi,
  /\bcovered\s+porch(?:es)?\b/gi,
  /\bmain\s+lodge\b/gi,
  /\brecreation\s+wing\b/gi,
  /\brec\s+wing\b/gi,
  /\blindon(?:'s|’s)?\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bbarrels?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bsoak[\s-]?robes?\b/gi,
  /\bsoak[\s-]?stations?\b/gi,
  /\bsoak\s+robe\s+hook\s+stations?\b/gi,
  /\bseptic(?:\s*-\s*safe|\s+safe|\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bgame\s+rooms?\b/gi,
  /\bpool[\s-]?tables?\b/gi,
  /\barcades?\b/gi,
  /\bpergolas?\b/gi,
  /\bdetached\s+casitas?\b/gi,
  /\bcasitas?\b/gi,
  /\briver\s*banks?\b/gi,
  /\briverfronts?\b/gi,
  /\briver\b/gi,
  /\bmain\s+lodge\b/gi,
  /\brecreation\s+wing\b/gi,
  /\brec\s+wing\b/gi,
];

const AMENITY: Record<BathHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function checkpoint(
  house: BathHouseId,
  category: BathCategory,
  slug: string,
  area: string,
  label: string,
): BathCheckpoint {
  return Object.freeze({
    id: `${house}:${category}:${slug}`,
    house,
    category,
    area,
    label,
    cadenceDays: BATH_CADENCE_DAYS[category],
    lastCheckedIso: null,
    status: 'unverified',
    notes: '',
    custom: false,
  });
}

export const BATH_CHECKPOINTS: readonly BathCheckpoint[] = Object.freeze([
  checkpoint(
    'river',
    'bulk_dispensers_soap',
    'lodge-refill',
    'Main Lodge and Recreation Wing',
    'Bathroom shampoo, conditioner, and body-wash dispenser sanitize and refill check',
  ),
  checkpoint(
    'river',
    'paper_tissue_par',
    'septic-safe',
    'Main Lodge and Rec Wing',
    'Tissue and toilet-paper par check with a septic-safe reminder',
  ),
  checkpoint(
    'river',
    'hair_dryer_appliance_safety',
    'gfci-lint',
    'Main Lodge and Rec Wing',
    'Hair-dryer GFCI test-button and lint-screen check',
  ),
  checkpoint(
    'river',
    'soak_robe_hook_station',
    'tub-sauna',
    'Hot tub and barrel sauna',
    'Hot-tub and barrel-sauna towel-hook and slip-mat dry zone',
  ),
  checkpoint(
    'river',
    'allergy_fragrance_free_backup',
    'sensitive-kit',
    'Main Lodge',
    'Fragrance-free sensitive-skin backup kit',
  ),
  checkpoint(
    'ranch',
    'bulk_dispensers_soap',
    'casita-refill',
    'Main House and detached casita',
    'Bathroom shampoo, conditioner, and body-wash dispenser sanitize and refill check',
  ),
  checkpoint(
    'ranch',
    'hair_dryer_appliance_safety',
    'gfci-cord',
    'Main House and detached casita',
    'Hair-dryer GFCI cord and test-button check',
  ),
  checkpoint(
    'ranch',
    'soak_robe_hook_station',
    'pergola-hooks',
    'Pergola hot tub',
    'Pergola hot-tub towel-hook and slip-mat dry zone',
  ),
  checkpoint(
    'ranch',
    'allergy_fragrance_free_backup',
    'sensitive-kit',
    'Main House',
    'Fragrance-free sensitive-skin backup kit',
  ),
  checkpoint(
    'lindon',
    'bulk_dispensers_soap',
    'bath-refill',
    'Primary and guest bathrooms',
    'Shampoo, conditioner, and body-wash dispenser sanitize and refill check',
  ),
  checkpoint(
    'lindon',
    'paper_tissue_par',
    'tissue-par',
    'Primary and guest bathrooms',
    'Tissue and toilet-paper par check',
  ),
  checkpoint(
    'lindon',
    'hair_dryer_appliance_safety',
    'gfci-cord',
    'Primary and guest bathrooms',
    'Hair-dryer GFCI cord and test-button check',
  ),
  checkpoint(
    'lindon',
    'allergy_fragrance_free_backup',
    'sensitive-kit',
    'Primary and guest bathrooms',
    'Fragrance-free sensitive-skin backup kit',
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, BathCheckpoint> = new Map(
  BATH_CHECKPOINTS.map((row) => [row.id, row]),
);
const STARTER_IDS = new Set(STARTER_BY_ID.keys());

export function isBathHouse(value: unknown): value is BathHouseId {
  return typeof value === 'string' && (BATH_HOUSES as readonly string[]).includes(value);
}

export function isBathCategory(value: unknown): value is BathCategory {
  return typeof value === 'string' && (BATH_CATEGORIES as readonly string[]).includes(value);
}

/**
 * Outdoor hot-tub and sauna towel hooks apply only to River and Ranch.
 * Lindon has no hot tub and no barrel sauna, so the soak station is refused.
 */
export function bathCategoryAllowed(house: BathHouseId, category: BathCategory): boolean {
  if (category === 'soak_robe_hook_station') return house === 'river' || house === 'ranch';
  return (
    category === 'bulk_dispensers_soap' ||
    category === 'paper_tissue_par' ||
    category === 'hair_dryer_appliance_safety' ||
    category === 'allergy_fragrance_free_backup'
  );
}

export function categoriesForHouse(house: BathHouseId): BathCategory[] {
  return BATH_CATEGORIES.filter((category) => bathCategoryAllowed(house, category));
}

export function defaultBathCadence(category: BathCategory): number {
  return BATH_CADENCE_DAYS[category];
}

export function visibleBathHouses(hideLindonOrOpts: boolean | BathOptions = false): BathHouseId[] {
  const hide = typeof hideLindonOrOpts === 'boolean' ? hideLindonOrOpts : hideLindonOrOpts?.hideLindon === true;
  if (hide) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function isBathIso(value: string): boolean {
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

export function resolveBathToday(todayIso?: string | null, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isBathIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Add whole UTC days. Leap days follow the UTC calendar. */
export function addIsoDays(iso: string, days: number): string | null {
  if (!isBathIso(iso) || !Number.isInteger(days)) return null;
  const match = ISO_DAY.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Next due date is lastCheckedIso plus cadenceDays. Unverified rows have no due date. */
export function nextDueIso(lastCheckedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastCheckedIso !== 'string') return null;
  return addIsoDays(lastCheckedIso.trim(), cadenceDays);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isMark(value: unknown): value is BathMark {
  return value === 'ready' || value === 'needs_restock';
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

function readPlain(value: unknown): string {
  return typeof value === 'string' ? tidy(value) : '';
}

function stripPatterns(text: string, patterns: readonly RegExp[]): string {
  let next = text;
  for (let pass = 0; pass < 3; pass += 1) {
    for (const pattern of patterns) {
      next = next.replace(new RegExp(pattern.source, pattern.flags), ' ');
    }
  }
  return next;
}

function matchesAny(text: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => new RegExp(pattern.source, pattern.flags.replaceAll('g', '')).test(text));
}

export function bathAmenityForbidden(house: BathHouseId, text: string): boolean {
  if (!isBathHouse(house) || typeof text !== 'string' || text.trim() === '') return false;
  return matchesAny(text, AMENITY[house]);
}

/** Strip phones, emails, prices, door codes, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubBathText(raw: unknown, house?: BathHouseId, max = BATH_NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let text = stripPatterns(raw, SECRET_PATTERNS);
  if (house && isBathHouse(house)) text = stripPatterns(text, AMENITY[house]);
  const cleaned = tidy(text);
  const limit = Number.isInteger(max) && max > 0 ? max : BATH_NOTE_LIMIT;
  const sliced = cleaned.length > limit ? tidy(cleaned.slice(0, limit)) : cleaned;
  if (!/[A-Za-z0-9]/.test(sliced)) return '';
  return sliced;
}

function redactLindon(text: string, hideLindon: boolean): string {
  if (!hideLindon || !text) return text;
  return tidy(text.replace(/\blindon(?:'s|’s)?\b/gi, ' '));
}

function redactDocument(text: string, hideLindon: boolean): string {
  if (!hideLindon) return text;
  return text
    .split('\n')
    .map((line) => redactLindon(line, true))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

/**
 * Unverified with no ready date. A ready check stays ready until the due-soon
 * window, then due_soon, then overdue the UTC day after nextDueIso. Needs
 * restock sticks until a later ready check and still carries nextDueIso.
 */
export function bathTiming(
  row: { lastCheckedIso?: string | null; status?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): BathTiming {
  const recorded = row?.status;
  const last = typeof row?.lastCheckedIso === 'string' ? row.lastCheckedIso.trim() : '';
  const dated = last !== '' && isBathIso(last);
  const cadence = row?.cadenceDays;
  const cadenceOk = typeof cadence === 'number' && Number.isInteger(cadence) && cadence >= 1;
  if (recorded === 'needs_restock' && dated && cadenceOk) {
    const today = resolveBathToday(todayIso);
    const daysSince = utcDayNumber(today) - utcDayNumber(last);
    const daysRemaining = cadence - daysSince;
    return { status: 'needs_restock', daysSince, daysRemaining, nextDueIso: nextDueIso(last, cadence) };
  }
  if (recorded !== 'ready' || !dated || !cadenceOk) {
    return { status: 'unverified', daysSince: null, daysRemaining: null, nextDueIso: null };
  }
  const today = resolveBathToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  const due = nextDueIso(last, cadence);
  if (daysSince > cadence) return { status: 'overdue', daysSince, daysRemaining, nextDueIso: due };
  if (daysRemaining <= BATH_DUE_SOON_DAYS) return { status: 'due_soon', daysSince, daysRemaining, nextDueIso: due };
  return { status: 'ready', daysSince, daysRemaining, nextDueIso: due };
}

export function evaluateBathCheckpoint(
  row: { lastCheckedIso?: string | null; status?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): BathStatus {
  return bathTiming(row, todayIso).status;
}

function copyStarter(row: BathCheckpoint): BathCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    area: row.area,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastCheckedIso: null,
    status: 'unverified',
    notes: '',
    custom: false,
  };
}

export function starterBathState(opts?: BathOptions): BathState {
  const hide = opts?.hideLindon === true;
  return {
    checkpoints: BATH_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    logs: [],
  };
}

export function bathDeskLead(hideLindon = false): string {
  const where = hideLindon
    ? 'the Provo Canyon River House and the Utah Mountain Ranch'
    : 'the Provo Canyon River House, the Utah Mountain Ranch, and Lindon House';
  return `Owner and housekeeping ledger for bathroom dispensers, tissue par, hair-dryer GFCI checks, towel-hook stations, and fragrance-free backups at ${where}. Every checkpoint starts unverified. The sanitize and refill log starts empty.`;
}

export function bathRefusalMessage(reason: BathRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'house_rule') return 'That category does not apply to this house.';
  if (reason === 'amenity') return 'That wording names an amenity this house does not have.';
  if (reason === 'protected') return 'Starter checkpoints stay on the desk.';
  if (reason === 'not_found') return 'That record is not on this desk.';
  return 'Check the house, the category, the date, and the check result.';
}

function readDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!isBathIso(trimmed)) return null;
  return trimmed;
}

function recordedFrom(status: unknown, last: string | null): BathRecordedStatus {
  if (status === 'needs_restock' && last) return 'needs_restock';
  if (last && (status === 'ready' || status === 'due_soon' || status === 'overdue')) return 'ready';
  return 'unverified';
}

function normalizeCadence(value: unknown, category: BathCategory): number | 'bad' {
  if (value == null) return defaultBathCadence(category);
  if (typeof value === 'string' && value.trim() === '') return defaultBathCadence(category);
  const parsed = typeof value === 'number' ? value : Number(typeof value === 'string' ? value.trim() : Number.NaN);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > BATH_CADENCE_MAX) return 'bad';
  return parsed;
}

function overlayFrom(row: unknown): { id: string; lastCheckedIso: string | null; status: BathRecordedStatus; notes: string } | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  const lastCheckedIso = readDate(row.lastCheckedIso);
  return {
    id: starter.id,
    lastCheckedIso,
    status: recordedFrom(row.status, lastCheckedIso),
    notes: scrubBathText(row.notes, starter.house, BATH_NOTE_LIMIT),
  };
}

function sanitizeCustom(row: unknown): BathCheckpoint | null {
  if (!isRecord(row) || row.custom === false) return null;
  if (typeof row.id !== 'string' || !CUSTOM_ID.test(row.id) || STARTER_IDS.has(row.id)) return null;
  if (!isBathHouse(row.house) || !row.id.startsWith(`custom:${row.house}:`)) return null;
  if (!isBathCategory(row.category) || !bathCategoryAllowed(row.house, row.category)) return null;
  const area = scrubBathText(row.area, row.house, BATH_AREA_LIMIT);
  const label = scrubBathText(row.label, row.house, BATH_LABEL_LIMIT);
  if (area.length < 2 || label.length < 3) return null;
  if (bathAmenityForbidden(row.house, `${readPlain(row.area)}\n${readPlain(row.label)}\n${readPlain(row.notes)}`)) return null;
  const cadenceDays = normalizeCadence(row.cadenceDays, row.category);
  if (cadenceDays === 'bad') return null;
  const lastCheckedIso = readDate(row.lastCheckedIso);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    area,
    label,
    cadenceDays,
    lastCheckedIso,
    status: recordedFrom(row.status, lastCheckedIso),
    notes: scrubBathText(row.notes, row.house, BATH_NOTE_LIMIT),
    custom: true,
  };
}

function sanitizeLog(value: unknown, checkpoints: readonly BathCheckpoint[]): BathLog | null {
  if (!isRecord(value) || !isBathHouse(value.house)) return null;
  if (typeof value.id !== 'string' || !ID_TEXT.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  if (typeof value.checkpointId !== 'string') return null;
  const row = checkpoints.find((item) => item.id === value.checkpointId);
  if (!row || row.house !== value.house) return null;
  if (!isMark(value.result)) return null;
  const checkedIso = readDate(value.checkedIso);
  if (!checkedIso) return null;
  const inspectorRaw = readPlain(value.inspector);
  const notesRaw = readPlain(value.notes);
  if (bathAmenityForbidden(row.house, `${inspectorRaw}\n${notesRaw}`)) return null;
  return {
    id: value.id,
    checkpointId: row.id,
    house: row.house,
    category: row.category,
    result: value.result,
    checkedIso,
    inspector: scrubBathText(value.inspector, row.house, BATH_INSPECTOR_LIMIT),
    notes: scrubBathText(value.notes, row.house, BATH_NOTE_LIMIT),
  };
}

function compareLogs(a: BathLog, b: BathLog): number {
  if (a.checkedIso !== b.checkedIso) return a.checkedIso < b.checkedIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

export function sanitizeBathState(state: unknown): BathState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const logsIn = isRecord(state) && Array.isArray(state.logs) ? state.logs : [];
  const overlays = new Map<string, { lastCheckedIso: string | null; status: BathRecordedStatus; notes: string }>();
  for (const row of checkpointsIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const starters = BATH_CHECKPOINTS.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return {
      ...copyStarter(starter),
      lastCheckedIso: overlay.lastCheckedIso,
      status: overlay.status,
      notes: overlay.notes,
    };
  });
  const seenCustom = new Set<string>();
  const customs: BathCheckpoint[] = [];
  for (const row of checkpointsIn) {
    const custom = sanitizeCustom(row);
    if (!custom || seenCustom.has(custom.id)) continue;
    seenCustom.add(custom.id);
    customs.push(custom);
    if (customs.length >= BATH_CUSTOM_MAX) break;
  }
  customs.sort((a, b) => a.id.localeCompare(b.id));
  const checkpoints = [...starters, ...customs];
  const seenLogs = new Set<string>();
  const logs: BathLog[] = [];
  for (const row of logsIn) {
    const entry = sanitizeLog(row, checkpoints);
    if (!entry || seenLogs.has(entry.id)) continue;
    seenLogs.add(entry.id);
    logs.push(entry);
  }
  logs.sort(compareLogs);
  return { checkpoints, logs: logs.slice(0, BATH_LOG_MAX) };
}

function viewOf(state: BathState, opts?: { hideLindon?: boolean }): BathState {
  if (opts?.hideLindon !== true) return state;
  return {
    checkpoints: state.checkpoints.filter((row) => row.house !== 'lindon'),
    logs: state.logs.filter((row) => row.house !== 'lindon'),
  };
}

function fail(state: BathState, reason: BathRefusal, opts?: BathOptions): BathWriteResult {
  return { ok: false, reason, state: viewOf(state, opts) };
}

function isHiddenTarget(opts: BathOptions | undefined, id?: string, house?: unknown): boolean {
  if (opts?.hideLindon !== true) return false;
  if (house === 'lindon') return true;
  return typeof id === 'string' && (id.startsWith('lindon:') || id.startsWith('custom:lindon:'));
}

function scopedHouses(query?: BathQuery): BathHouseId[] {
  const visible = visibleBathHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isBathHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(row: BathCheckpoint, todayIso: string): ListedBathCheckpoint {
  const timing = bathTiming(row, todayIso);
  return {
    ...row,
    recordedStatus: row.status,
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    nextDueIso: timing.nextDueIso,
    houseLabel: HOUSE_LABEL[row.house],
    categoryLabel: CATEGORY_LABEL[row.category],
  };
}

function compareCheckpoints(a: BathCheckpoint, b: BathCheckpoint): number {
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
  if (categoryDelta !== 0) return categoryDelta;
  if (a.custom !== b.custom) return a.custom ? 1 : -1;
  return a.label.localeCompare(b.label);
}

export function listBathCheckpoints(state: BathState | null | undefined, query?: BathQuery): ListedBathCheckpoint[] {
  const today = resolveBathToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return viewOf(sanitizeBathState(state), query)
    .checkpoints.filter((row) => houses.has(row.house) && (!category || category === 'all' || row.category === category))
    .sort(compareCheckpoints)
    .map((row) => decorate(row, today));
}

export function listBathLogs(state: BathState | null | undefined, query?: BathQuery): ListedBathLog[] {
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  return viewOf(sanitizeBathState(state), query)
    .logs.filter((entry) => houses.has(entry.house) && (!category || category === 'all' || entry.category === category))
    .map((entry) => ({
      ...entry,
      houseLabel: HOUSE_LABEL[entry.house],
      categoryLabel: CATEGORY_LABEL[entry.category],
      resultLabel: MARK_LABEL[entry.result],
    }));
}

export function listBathAlerts(state: BathState | null | undefined, query?: BathQuery): ListedBathCheckpoint[] {
  const rank: Record<BathStatus, number> = {
    overdue: 0,
    due_soon: 1,
    needs_restock: 2,
    unverified: 3,
    ready: 4,
  };
  return listBathCheckpoints(state, query)
    .filter((row) => row.status === 'overdue' || row.status === 'due_soon' || row.status === 'needs_restock')
    .sort((a, b) => rank[a.status] - rank[b.status] || HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house] || a.id.localeCompare(b.id));
}

export function summarizeBath(state: BathState | null | undefined, query?: BathQuery): BathSummary {
  const rows = listBathCheckpoints(state, query);
  return {
    asOf: resolveBathToday(query?.todayIso),
    partnerView: query?.hideLindon === true,
    total: rows.length,
    ready: rows.filter((row) => row.status === 'ready').length,
    dueSoon: rows.filter((row) => row.status === 'due_soon').length,
    overdue: rows.filter((row) => row.status === 'overdue').length,
    unverified: rows.filter((row) => row.status === 'unverified').length,
    needsRestock: rows.filter((row) => row.status === 'needs_restock').length,
  };
}

function nextCustomId(checkpoints: readonly BathCheckpoint[], house: BathHouseId): string {
  const taken = new Set(checkpoints.map((row) => row.id));
  let n = 1;
  let id = `custom:${house}:${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `custom:${house}:${n}`;
  }
  return id;
}

function nextLogId(logs: readonly BathLog[], house: BathHouseId): string {
  const taken = new Set(logs.map((row) => row.id));
  let n = 1;
  let id = `${house}:log-${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `${house}:log-${n}`;
  }
  return id;
}

function latestLog(logs: readonly BathLog[], checkpointId: string): BathLog | null {
  let best: BathLog | null = null;
  for (const entry of logs) {
    if (entry.checkpointId !== checkpointId) continue;
    if (!best || entry.checkedIso > best.checkedIso || (entry.checkedIso === best.checkedIso && entry.id > best.id)) {
      best = entry;
    }
  }
  return best;
}

function applyLatest(checkpoints: readonly BathCheckpoint[], logs: readonly BathLog[], id: string, notes: string): BathCheckpoint[] {
  const latest = latestLog(logs, id);
  return checkpoints.map((row) => {
    if (row.id !== id) return row;
    if (!latest) return { ...row, lastCheckedIso: null, status: 'unverified', notes: '' };
    return {
      ...row,
      lastCheckedIso: latest.checkedIso,
      status: latest.result,
      notes: notes || latest.notes || row.notes,
    };
  });
}

export function recordBathCheck(
  state: BathState | null | undefined,
  draft: BathCheckDraft,
  opts?: BathOptions,
): BathWriteResult {
  const clean = sanitizeBathState(state);
  const checkpointId = typeof draft?.checkpointId === 'string' ? draft.checkpointId : '';
  if (isHiddenTarget(opts, checkpointId)) return fail(clean, 'hidden', opts);
  const current = clean.checkpoints.find((row) => row.id === checkpointId);
  if (!current) return fail(clean, 'not_found', opts);
  if (isHiddenTarget(opts, current.id, current.house)) return fail(clean, 'hidden', opts);
  if (!isMark(draft.result)) return fail(clean, 'invalid', opts);
  if (clean.logs.length >= BATH_LOG_MAX) return fail(clean, 'invalid', opts);
  let checkedIso: string;
  if (draft.checkedIso == null || (typeof draft.checkedIso === 'string' && draft.checkedIso.trim() === '')) {
    checkedIso = resolveBathToday(opts?.todayIso);
  } else if (typeof draft.checkedIso !== 'string' || !isBathIso(draft.checkedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    checkedIso = draft.checkedIso.trim();
  }
  const inspectorRaw = readPlain(draft.inspector);
  const notesRaw = readPlain(draft.notes);
  if (inspectorRaw.length > BATH_INSPECTOR_LIMIT || notesRaw.length > BATH_NOTE_LIMIT) return fail(clean, 'invalid', opts);
  if (bathAmenityForbidden(current.house, `${inspectorRaw}\n${notesRaw}`)) return fail(clean, 'amenity', opts);
  const inspector = scrubBathText(inspectorRaw, current.house, BATH_INSPECTOR_LIMIT);
  const notes = scrubBathText(notesRaw, current.house, BATH_NOTE_LIMIT);
  const entry: BathLog = {
    id: nextLogId(clean.logs, current.house),
    checkpointId: current.id,
    house: current.house,
    category: current.category,
    result: draft.result,
    checkedIso,
    inspector,
    notes,
  };
  const logs = [...clean.logs, entry].sort(compareLogs);
  const checkpoints = applyLatest(clean.checkpoints, logs, current.id, notes);
  const next = { checkpoints, logs };
  return { ok: true, id: entry.id, state: viewOf(next, opts) };
}

export function addBathCheckpoint(
  state: BathState | null | undefined,
  draft: BathItemDraft,
  opts?: BathOptions,
): BathWriteResult {
  const clean = sanitizeBathState(state);
  if (isHiddenTarget(opts, undefined, draft?.house)) return fail(clean, 'hidden', opts);
  if (!draft || !isBathHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (!isBathCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!bathCategoryAllowed(draft.house, draft.category)) return fail(clean, 'house_rule', opts);
  if (clean.checkpoints.filter((row) => row.custom).length >= BATH_CUSTOM_MAX) return fail(clean, 'invalid', opts);
  const areaRaw = readPlain(draft.area);
  const labelRaw = readPlain(draft.label);
  const notesRaw = readPlain(draft.notes);
  if (areaRaw.length < 2 || labelRaw.length < 3) return fail(clean, 'invalid', opts);
  if (areaRaw.length > BATH_AREA_LIMIT || labelRaw.length > BATH_LABEL_LIMIT || notesRaw.length > BATH_NOTE_LIMIT) {
    return fail(clean, 'invalid', opts);
  }
  if (bathAmenityForbidden(draft.house, `${areaRaw}\n${labelRaw}\n${notesRaw}`)) return fail(clean, 'amenity', opts);
  const cadenceDays = normalizeCadence(draft.cadenceDays, draft.category);
  if (cadenceDays === 'bad') return fail(clean, 'invalid', opts);
  const area = scrubBathText(areaRaw, draft.house, BATH_AREA_LIMIT);
  const label = scrubBathText(labelRaw, draft.house, BATH_LABEL_LIMIT);
  const notes = scrubBathText(notesRaw, draft.house, BATH_NOTE_LIMIT);
  if (area.length < 2 || label.length < 3) return fail(clean, 'invalid', opts);
  const id = nextCustomId(clean.checkpoints, draft.house);
  const item: BathCheckpoint = {
    id,
    house: draft.house,
    category: draft.category,
    area,
    label,
    cadenceDays,
    lastCheckedIso: null,
    status: 'unverified',
    notes,
    custom: true,
  };
  return {
    ok: true,
    id,
    state: viewOf({ checkpoints: [...clean.checkpoints, item], logs: clean.logs }, opts),
  };
}

export function deleteBathCheckpoint(
  state: BathState | null | undefined,
  id: string,
  opts?: BathOptions,
): BathWriteResult {
  const clean = sanitizeBathState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (isHiddenTarget(opts, id)) return fail(clean, 'hidden', opts);
  const current = clean.checkpoints.find((row) => row.id === id);
  if (!current) return fail(clean, 'not_found', opts);
  if (isHiddenTarget(opts, current.id, current.house)) return fail(clean, 'hidden', opts);
  if (!current.custom || STARTER_IDS.has(current.id)) return fail(clean, 'protected', opts);
  const next = {
    checkpoints: clean.checkpoints.filter((row) => row.id !== id),
    logs: clean.logs.filter((entry) => entry.checkpointId !== id),
  };
  return { ok: true, id, state: viewOf(next, opts) };
}

export function deleteBathLog(
  state: BathState | null | undefined,
  id: string,
  opts?: BathOptions,
): BathWriteResult {
  const clean = sanitizeBathState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (isHiddenTarget(opts, id)) return fail(clean, 'hidden', opts);
  const current = clean.logs.find((entry) => entry.id === id);
  if (!current) return fail(clean, 'not_found', opts);
  if (isHiddenTarget(opts, current.id, current.house)) return fail(clean, 'hidden', opts);
  const logs = clean.logs.filter((entry) => entry.id !== id);
  const checkpoints = applyLatest(clean.checkpoints, logs, current.checkpointId, '');
  return { ok: true, id, state: viewOf({ checkpoints, logs }, opts) };
}

export function resetVisibleBath(state: BathState | null | undefined, opts?: BathOptions): BathState {
  const houses = new Set(visibleBathHouses(opts?.hideLindon === true));
  const clean = sanitizeBathState(state);
  const checkpoints = clean.checkpoints.flatMap((row) => {
    if (!houses.has(row.house)) return [row];
    if (row.custom) return [];
    const starter = STARTER_BY_ID.get(row.id);
    return [starter ? copyStarter(starter) : row];
  });
  const logs = clean.logs.filter((entry) => !houses.has(entry.house));
  return viewOf({ checkpoints, logs }, opts);
}

function joinHouseNames(houses: readonly BathHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

/** Plain-text bath amenities and dispenser audit brief. Honors hideLindon. */
export function formatBathBrief(state: BathState | null | undefined, query?: BathQuery): string {
  const summary = summarizeBath(state, query);
  const checkpoints = listBathCheckpoints(state, query);
  const logs = listBathLogs(state, query);
  const alerts = listBathAlerts(state, query);
  const houses = scopedHouses(query);
  const hide = query?.hideLindon === true;
  const lines = [
    BATH_BRIEF_TITLE,
    BATH_GFCI_NOTICE,
    `As of ${summary.asOf}`,
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Ready: ${summary.ready}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Unverified: ${summary.unverified}`,
    `Needs restock: ${summary.needsRestock}`,
    '',
    'Open dispenser and safety alerts',
  ];
  if (query?.category && query.category !== 'all' && isBathCategory(query.category)) {
    lines.splice(4, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
  if (alerts.length === 0) {
    lines.push('No overdue, due-soon, or restock alerts.');
  } else {
    for (const alert of alerts) {
      lines.push(`  ${alert.houseLabel} · ${alert.categoryLabel} · ${alert.statusLabel}`);
      lines.push(`    ${alert.area} · ${alert.label}`);
      lines.push(`    Last checked: ${alert.lastCheckedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${alert.nextDueIso ?? 'not scheduled'}`);
    }
  }
  lines.push('');
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    lines.push(`  ${HOUSE_CONTEXT[house]}`);
    const rows = checkpoints.filter((row) => row.house === house);
    if (rows.length === 0) {
      lines.push('  No checkpoints for this filter.');
      lines.push('');
      continue;
    }
    for (const row of rows) {
      lines.push(`  ${row.categoryLabel} · ${row.area}`);
      lines.push(`    ${row.label}`);
      lines.push(`    Status: ${row.statusLabel}`);
      lines.push(`    Cadence: ${row.cadenceDays} days`);
      lines.push(`    Last checked: ${row.lastCheckedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${row.nextDueIso ?? 'not scheduled'}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Sanitize and refill log');
  if (logs.length === 0) {
    lines.push('Sanitize and refill log is empty.');
  } else {
    for (const entry of logs) {
      lines.push(`  ${entry.houseLabel} · ${entry.resultLabel} · ${entry.categoryLabel} · ${entry.checkedIso}`);
      lines.push(`    ${entry.checkpointId}`);
      if (entry.inspector) lines.push(`    Inspector: ${entry.inspector}`);
      if (entry.notes) lines.push(`    Note: ${entry.notes}`);
    }
  }
  lines.push('');
  lines.push(
    'Checkpoints stay unverified until an owner logs a real sanitize, refill, tissue par, GFCI test, or restock need. This brief does not invent toiletry brands, bottle sizes, wholesale prices, or vendor names.',
  );
  lines.push('Leave door codes, Wi-Fi passwords, phone numbers, and prices off this sheet.');
  return redactDocument(lines.join('\n'), hide);
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeBathCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function csvLine(cells: readonly string[]): string {
  return cells.map((cell) => escapeBathCsvCell(cell)).join(',');
}

export function exportBathCsv(state: BathState | null | undefined, query?: BathQuery): string {
  const header = [
    'record',
    'id',
    'house',
    'house_label',
    'category',
    'category_label',
    'area',
    'label',
    'cadence_days',
    'recorded_status',
    'status',
    'days_since',
    'days_remaining',
    'last_checked',
    'next_due',
    'result',
    'inspector',
    'notes',
    'custom',
  ];
  const lines = [header.join(',')];
  lines.push(csvLine(['notice', '', '', '', '', '', '', BATH_GFCI_NOTICE, '', '', '', '', '', '', '', '', '', '', '']));
  for (const row of listBathCheckpoints(state, query)) {
    lines.push(
      csvLine([
        'checkpoint',
        row.id,
        row.house,
        row.houseLabel,
        row.category,
        row.categoryLabel,
        row.area,
        row.label,
        String(row.cadenceDays),
        row.recordedStatus,
        row.status,
        row.daysSince == null ? '' : String(row.daysSince),
        row.daysRemaining == null ? '' : String(row.daysRemaining),
        row.lastCheckedIso ?? '',
        row.nextDueIso ?? '',
        '',
        '',
        row.notes,
        row.custom ? 'yes' : 'no',
      ]),
    );
  }
  for (const entry of listBathLogs(state, query)) {
    lines.push(
      csvLine([
        'log',
        entry.id,
        entry.house,
        entry.houseLabel,
        entry.category,
        entry.categoryLabel,
        '',
        entry.checkpointId,
        '',
        '',
        'logged',
        '',
        '',
        entry.checkedIso,
        '',
        entry.result,
        entry.inspector,
        entry.notes,
        '',
      ]),
    );
  }
  return redactDocument(`${lines.join('\n')}\n`, query?.hideLindon === true);
}

export function exportBathJson(state: BathState | null | undefined, query?: BathQuery): string {
  const summary = summarizeBath(state, query);
  const hide = query?.hideLindon === true;
  const checkpoints = listBathCheckpoints(state, query).map((row) => ({
    record: 'checkpoint',
    id: row.id,
    house: row.house,
    houseLabel: redactLindon(row.houseLabel, hide),
    category: row.category,
    categoryLabel: row.categoryLabel,
    area: redactLindon(row.area, hide),
    label: redactLindon(row.label, hide),
    cadenceDays: row.cadenceDays,
    recordedStatus: row.recordedStatus,
    status: row.status,
    statusLabel: row.statusLabel,
    daysSince: row.daysSince,
    daysRemaining: row.daysRemaining,
    lastCheckedIso: row.lastCheckedIso,
    nextDueIso: row.nextDueIso,
    notes: redactLindon(row.notes, hide),
    custom: row.custom,
  }));
  const logs = listBathLogs(state, query).map((entry) => ({
    record: 'log',
    id: entry.id,
    checkpointId: entry.checkpointId,
    house: entry.house,
    houseLabel: redactLindon(entry.houseLabel, hide),
    category: entry.category,
    categoryLabel: entry.categoryLabel,
    result: entry.result,
    resultLabel: entry.resultLabel,
    checkedIso: entry.checkedIso,
    inspector: redactLindon(entry.inspector, hide),
    notes: redactLindon(entry.notes, hide),
  }));
  return `${JSON.stringify(
    {
      version: BATH_VERSION,
      title: BATH_BRIEF_TITLE,
      gfciNotice: BATH_GFCI_NOTICE,
      asOf: summary.asOf,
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

function readRaw(store: BathStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(BATH_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; logs: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== BATH_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.logs)) return null;
    return { checkpoints: parsed.checkpoints, logs: parsed.logs };
  } catch {
    return null;
  }
}

function isLindonRaw(row: unknown): row is Record<string, unknown> {
  if (!isRecord(row)) return false;
  if (row.house === 'lindon') return true;
  return typeof row.id === 'string' && (row.id.startsWith('lindon:') || row.id.startsWith('custom:lindon:'));
}

function rawLindonRows(rows: readonly unknown[]): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isLindonRaw(row)) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadBathAmenitiesDesk(store: BathStore, opts?: BathOptions): BathState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterBathState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterBathState(opts);
  return viewOf(sanitizeBathState({ checkpoints: stored.checkpoints, logs: stored.logs }), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and log rows back unchanged. Unreadable storage is left alone.
 */
export function saveBathAmenitiesDesk(store: BathStore, state: BathState | null | undefined, opts?: BathOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeBathState(state);
  if (!hide) {
    try {
      store.setItem(
        BATH_STORAGE_KEY,
        JSON.stringify({ version: BATH_VERSION, checkpoints: clean.checkpoints, logs: clean.logs }),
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
    keptCheckpoints = rawLindonRows(stored.checkpoints);
    keptLogs = rawLindonRows(stored.logs);
  }
  const visible = viewOf(clean, { hideLindon: true });
  const checkpointIds = new Set(keptCheckpoints.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const checkpoints = [...visible.checkpoints.filter((row) => !checkpointIds.has(row.id)), ...keptCheckpoints];
  const logs = [...visible.logs.filter((row) => !logIds.has(row.id)), ...keptLogs];
  try {
    store.setItem(BATH_STORAGE_KEY, JSON.stringify({ version: BATH_VERSION, checkpoints, logs }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: BathHouseId): string {
  return [
    HOUSE_CONTEXT[house],
    ...BATH_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.area}\n${row.label}`),
  ].join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  const counts: Record<BathHouseId, number> = { river: 0, ranch: 0, lindon: 0 };
  for (const row of BATH_CHECKPOINTS) {
    if (seen.has(row.id)) throw new Error(`bath duplicate ${row.id}`);
    seen.add(row.id);
    counts[row.house] += 1;
    if (!row.id.startsWith(`${row.house}:${row.category}:`)) throw new Error(`bath id ${row.id}`);
    if (!bathCategoryAllowed(row.house, row.category)) throw new Error(`bath category ${row.id}`);
    if (row.lastCheckedIso !== null || row.notes !== '' || row.status !== 'unverified' || row.custom) {
      throw new Error(`bath blank ${row.id}`);
    }
    if (row.cadenceDays !== BATH_CADENCE_DAYS[row.category]) throw new Error(`bath cadence ${row.id}`);
    if (row.cadenceDays <= BATH_DUE_SOON_DAYS) throw new Error(`bath cadence window ${row.id}`);
    const text = `${row.area} ${row.label}`;
    if (scrubBathText(row.label, row.house, BATH_LABEL_LIMIT) !== row.label) throw new Error(`bath scrub ${row.id}`);
    if (scrubBathText(row.area, row.house, BATH_AREA_LIMIT) !== row.area) throw new Error(`bath area scrub ${row.id}`);
    if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(text)) throw new Error(`bath secret ${row.id}`);
    if (/\d{4}-\d{2}-\d{2}/.test(text)) throw new Error(`bath date ${row.id}`);
    if (row.label.length > BATH_LABEL_LIMIT || row.area.length > BATH_AREA_LIMIT) throw new Error(`bath length ${row.id}`);
  }
  if (counts.river !== 5 || counts.ranch !== 4 || counts.lindon !== 4) throw new Error('bath house counts');
  if (BATH_CHECKPOINTS.length !== 13) throw new Error('bath catalog count');
  if (BATH_CHECKPOINTS.some((row) => row.house === 'lindon' && row.category === 'soak_robe_hook_station')) {
    throw new Error('lindon soak');
  }
  const soakHouses = BATH_CHECKPOINTS.filter((row) => row.category === 'soak_robe_hook_station')
    .map((row) => row.house)
    .sort()
    .join(',');
  if (soakHouses !== 'ranch,river') throw new Error('soak houses');
  const paperHouses = BATH_CHECKPOINTS.filter((row) => row.category === 'paper_tissue_par')
    .map((row) => row.house)
    .sort()
    .join(',');
  if (paperHouses !== 'lindon,river') throw new Error('paper houses');
  const septicHouses = BATH_CHECKPOINTS.filter((row) => /septic/i.test(`${row.area} ${row.label}`))
    .map((row) => row.house)
    .join(',');
  if (septicHouses !== 'river') throw new Error('septic houses');
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/.test(river) || !/Recreation Wing/.test(river) || !/Rec Wing/.test(river)) throw new Error('river wings');
  if (!/septic-safe/.test(river) || !/barrel sauna/i.test(river) || !/hot tub|hot-tub/i.test(river)) throw new Error('river soak');
  if (!/GFCI/i.test(river) || !/lint-screen/i.test(river) || !/fragrance-free/i.test(river)) throw new Error('river dryer');
  if (/fenced yard|pool table|pool-table|arcade|casita|pergola/i.test(river)) throw new Error('river amenity leak');
  if (!/foothill/i.test(ranch) || !/detached casita/i.test(ranch) || !/pergola/i.test(ranch)) throw new Error('ranch place');
  if (!/hot-tub|hot tub/i.test(ranch) || !/GFCI/i.test(ranch) || !/fragrance-free/i.test(ranch)) throw new Error('ranch gear');
  if (/sauna|septic|ev charger|\briver\b|\blindon\b/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/Primary/.test(lindon) || !/guest/i.test(lindon) || !/toilet-paper/i.test(lindon)) throw new Error('lindon baths');
  if (!/GFCI/i.test(lindon) || !/fragrance-free/i.test(lindon)) throw new Error('lindon dryer');
  if (/hot tub|hot-tub|sauna|soak|game room|septic|ev charger|pergola|casita|main lodge/i.test(lindon)) {
    throw new Error('lindon amenity leak');
  }
  if (!new RegExp(`up to ${SLEEPS.river} guests`).test(river)) throw new Error('river capacity');
  if (!new RegExp(`up to ${SLEEPS.ranch} guests`).test(ranch)) throw new Error('ranch capacity');
  if (!new RegExp(`up to ${SLEEPS.lindon} guests`).test(lindon)) throw new Error('lindon capacity');
  if (scrubBathText(HOUSE_CONTEXT.river, 'river', 500) !== HOUSE_CONTEXT.river) throw new Error('river context');
  if (scrubBathText(HOUSE_CONTEXT.ranch, 'ranch', 500) !== HOUSE_CONTEXT.ranch) throw new Error('ranch context');
  if (scrubBathText(HOUSE_CONTEXT.lindon, 'lindon', 500) !== HOUSE_CONTEXT.lindon) throw new Error('lindon context');
  if (starterBathState().logs.length !== 0) throw new Error('bath log not empty');
  if (!BATH_GFCI_NOTICE.includes('test button') || !BATH_GFCI_NOTICE.includes('lint screen')) throw new Error('gfci notice');
  if (/lindon/i.test(BATH_GFCI_NOTICE) || /lindon/i.test(bathDeskLead(true))) throw new Error('partner copy');
  if (!/Lindon House/.test(bathDeskLead(false))) throw new Error('owner lead');
  const sample = { hideLindon: true, todayIso: '2026-12-12' };
  if (/lindon/i.test(formatBathBrief(starterBathState(), sample))) throw new Error('partner brief');
  if (/lindon/i.test(exportBathCsv(starterBathState(), sample))) throw new Error('partner csv');
  if (/lindon/i.test(exportBathJson(starterBathState(), sample))) throw new Error('partner json');
  if (!/lindon/i.test(exportBathCsv(starterBathState(), { todayIso: '2026-12-12' }))) throw new Error('owner csv');
}

assertCatalog();
