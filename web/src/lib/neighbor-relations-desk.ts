/**
 * Owner neighborhood relations: canyon and foothill courtesy, parking,
 * lighting, trash, plow access, and a local advisory ledger.
 *
 * River is the Provo Canyon lodge on the Vivian Park corridor. Guest vehicles
 * stay off neighboring canyon driveways and trailhead shoulders. Deck and entry
 * lights aim downward. Wildlife bins are secured promptly. Winter canyon plow
 * work stays off shared access. Hot tub and barrel sauna groups follow
 * published quiet hours. There is no fenced yard, pool table, or arcade.
 * Ranch is the foothill house. Vehicles stay on the driveway and parking pad
 * so mailboxes and cul-de-sac turns stay clear. The fenced yard and pergola
 * hot tub follow published quiet hours. Detached casita path lights aim
 * inward. There is no barrel sauna, septic system, vehicle charger, or
 * riverbank.
 * The residential house keeps driveway-first parking, prompt bin pull-back,
 * a clear front walkway, and covered porch and fenced yard gatherings within
 * published quiet hours. There is no hot tub, barrel sauna, game room, septic
 * system, or vehicle charger.
 *
 * Starter checkpoints are unverified. The advisory log ships empty. Nothing
 * here names a neighbor, a street address, a dollar amount, or a phone number.
 * A partner session passes `hideLindon` and cannot see or change those rows.
 * Saves under that flag put the previous hidden rows back unchanged under
 * `uml-neighbor-relations-v1`. This desk does not calculate an ownership split.
 */
import { quietHoursSentence } from './house-rules';

export const NEIGHBOR_STORAGE_KEY = 'uml-neighbor-relations-v1';
export const NEIGHBOR_VERSION = 1;
export const NEIGHBOR_DUE_SOON_DAYS = 14;
export const LABEL_LIMIT = 180;
export const NOTE_LIMIT = 400;

export const NEIGHBOR_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type NeighborHouseId = (typeof NEIGHBOR_HOUSES)[number];

export const NEIGHBOR_CATEGORIES = [
  'parking_driveway_courtesy',
  'exterior_lighting_glare',
  'trash_curb_etiquette',
  'snowplow_walkway_access',
  'outdoor_space_courtesy',
] as const;
export type NeighborCategory = (typeof NEIGHBOR_CATEGORIES)[number];

/** Desk review intervals in days. These are courtesy cadences, not measured site specs. */
export const NEIGHBOR_CADENCE_DAYS: Record<NeighborCategory, number> = {
  parking_driveway_courtesy: 30,
  exterior_lighting_glare: 90,
  trash_curb_etiquette: 30,
  snowplow_walkway_access: 30,
  outdoor_space_courtesy: 30,
};

export type NeighborStoredStatus = 'unverified' | 'current';
export type NeighborCadenceStatus = 'unverified' | 'current' | 'due_soon' | 'overdue';

export const NEIGHBOR_FOCUSES = [
  'winter_plow_and_walkways',
  'spring_curb_cleanup',
  'summer_parking_and_dusk',
  'autumn_leaf_and_holiday',
] as const;
export type NeighborFocus = (typeof NEIGHBOR_FOCUSES)[number];

export const NEIGHBOR_ADVISORY_STATUSES = ['open_followup', 'courtesy_sent', 'resolved'] as const;
export type NeighborAdvisoryStatus = (typeof NEIGHBOR_ADVISORY_STATUSES)[number];

export const HOUSE_LABEL: Record<NeighborHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<NeighborHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_CONTEXT: Record<NeighborHouseId, string> = {
  river:
    'Provo Canyon and the Vivian Park corridor. Guest vehicles stay off neighboring canyon driveways and trailhead shoulders. Deck and entry lights aim downward for dark-sky courtesy. Wildlife and trash bins are secured promptly. Winter canyon plow and ice clearance stay off shared access. Hot tub and barrel sauna groups follow published quiet hours.',
  ranch:
    'Foothill ranch house. Vehicles stay on the driveway and parking pad so mailboxes and cul-de-sac turns stay clear. Detached casita path lights aim inward. Curbside bins come back promptly after collection. Walkway snow stays off the mailbox and the cul-de-sac. Fenced yard and pergola hot tub conversations follow published quiet hours.',
  lindon:
    'Residential house. Parking starts on the driveway. Curbside bins come back promptly after collection. Front walkway snow and ice stay clear for neighborhood walkers. Covered porch lights aim downward. Covered porch and fenced yard gatherings follow published quiet hours.',
};

export const CATEGORY_LABEL: Record<NeighborCategory, string> = {
  parking_driveway_courtesy: 'Parking and driveway courtesy',
  exterior_lighting_glare: 'Exterior lighting glare',
  trash_curb_etiquette: 'Trash and curb etiquette',
  snowplow_walkway_access: 'Snowplow and walkway access',
  outdoor_space_courtesy: 'Outdoor space courtesy',
};

export const STATUS_LABEL: Record<NeighborCadenceStatus, string> = {
  unverified: 'Unverified',
  current: 'Current',
  due_soon: 'Due soon',
  overdue: 'Overdue',
};

export const FOCUS_LABEL: Record<NeighborFocus, string> = {
  winter_plow_and_walkways: 'Winter plow and walkways',
  spring_curb_cleanup: 'Spring curb cleanup',
  summer_parking_and_dusk: 'Summer parking and dusk',
  autumn_leaf_and_holiday: 'Autumn leaf and holiday',
};

export const FOCUS_DETAIL: Record<NeighborFocus, string> = {
  winter_plow_and_walkways: 'December through March. Canyon plow coordination and walkway ice clearance come first.',
  spring_curb_cleanup: 'April and May. Pull bins back and clear the curb after winter.',
  summer_parking_and_dusk: 'June through August. Driveway courtesy and downward dusk lighting come first.',
  autumn_leaf_and_holiday: 'September through November. Leaf pickup and holiday lighting stay off neighboring windows.',
};

export const ADVISORY_STATUS_LABEL: Record<NeighborAdvisoryStatus, string> = {
  open_followup: 'Open follow-up',
  courtesy_sent: 'Courtesy sent',
  resolved: 'Resolved',
};

export const BRIEF_FOOTER =
  'Check dates stay blank until an owner records a real walk-through. Leave door codes, lockbox PINs, Wi-Fi passwords, phone numbers, email addresses, and prices off this sheet.';

export type NeighborCheckpoint = {
  id: string;
  house: NeighborHouseId;
  category: NeighborCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  /** Blank until an owner records a real walk-through. */
  lastCheckedIso: string | null;
  /** Last recorded mark. Cadence status is computed from the check date. */
  status: NeighborStoredStatus;
  notes: string;
};

export type NeighborAdvisory = {
  id: string;
  house: NeighborHouseId;
  category: NeighborCategory;
  status: NeighborAdvisoryStatus;
  loggedIso: string;
  summary: string;
};

export type NeighborState = {
  checkpoints: NeighborCheckpoint[];
  advisories: NeighborAdvisory[];
};

export type NeighborOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type NeighborQuery = NeighborOptions & {
  house?: NeighborHouseId | 'all';
  category?: NeighborCategory | 'all';
};

export type NeighborCheckDraft = {
  checkedIso?: string | null;
  notes?: string | null;
};

export type NeighborAdvisoryDraft = {
  house: string;
  category: string;
  status: string;
  loggedIso?: string | null;
  summary?: string | null;
};

export type NeighborRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity' | 'protected';

export type NeighborWriteResult =
  | { ok: true; state: NeighborState; checkpoint: NeighborCheckpoint | null; advisory: NeighborAdvisory | null }
  | { ok: false; reason: NeighborRefusal; state: NeighborState };

export type NeighborTiming = {
  status: NeighborCadenceStatus;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
};

export type ListedNeighborCheckpoint = {
  id: string;
  house: NeighborHouseId;
  category: NeighborCategory;
  zone: string;
  label: string;
  cadenceDays: number;
  lastCheckedIso: string | null;
  /** Stored mark: unverified or current. */
  result: NeighborStoredStatus;
  notes: string;
  status: NeighborCadenceStatus;
  statusLabel: string;
  nextDueIso: string | null;
  daysSince: number | null;
  daysRemaining: number | null;
  houseLabel: string;
  categoryLabel: string;
};

export type ListedNeighborAdvisory = NeighborAdvisory & {
  houseLabel: string;
  categoryLabel: string;
  statusLabel: string;
};

export type NeighborSummary = {
  asOf: string;
  focus: NeighborFocus;
  focusLabel: string;
  partnerView: boolean;
  total: number;
  unverified: number;
  current: number;
  dueSoon: number;
  overdue: number;
  advisories: number;
  openFollowup: number;
  courtesySent: number;
  resolved: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type NeighborStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<NeighborHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ROW_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
  /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\(\d{3}\)\s*\d{3}[-.\s]\d{4}/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\b\d{10,11}\b/g,
  /\blockbox\s+(?:pin|pins|code|codes)\s*(?:is|:|#|=)?\s*[#*]?\w{3,16}\b/gi,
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
  /\bpooltables?\b/gi,
  /\barcades?\b/gi,
];

const RANCH_AMENITY: readonly RegExp[] = [
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\briverbanks?\b/gi,
  /\briver\s+banks?\b/gi,
  /\briver\s*front(?:age)?s?\b/gi,
  /\briverfronts?\b/gi,
  /\bprovo\s+river\b/gi,
];

const LINDON_AMENITY: readonly RegExp[] = [
  /\bhot[\s-]?tubs?\b/gi,
  /\bhottubs?\b/gi,
  /\bsoaks?\b/gi,
  /\bbarrel\s+saunas?\b/gi,
  /\bsaunas?\b/gi,
  /\bseptic(?:\s+tanks?)?\b/gi,
  /\belectric\s+vehicle\s+chargers?\b/gi,
  /\bev\s+chargers?\b/gi,
  /\bgame\s+rooms?\b/gi,
];

const AMENITY: Record<NeighborHouseId, readonly RegExp[]> = {
  river: RIVER_AMENITY,
  ranch: RANCH_AMENITY,
  lindon: LINDON_AMENITY,
};

function quietLine(house: NeighborHouseId, prefix: string): string {
  const sentence = quietHoursSentence(house);
  if (!sentence) throw new Error(`quiet hours missing ${house}`);
  return `${prefix} ${sentence}`;
}

function checkpoint(
  id: string,
  house: NeighborHouseId,
  category: NeighborCategory,
  zone: string,
  label: string,
): NeighborCheckpoint {
  return Object.freeze({
    id,
    house,
    category,
    zone,
    label,
    cadenceDays: NEIGHBOR_CADENCE_DAYS[category],
    lastCheckedIso: null,
    status: 'unverified',
    notes: '',
  });
}

export const NEIGHBOR_CHECKPOINTS: readonly NeighborCheckpoint[] = Object.freeze([
  checkpoint(
    'river:parking_driveway_courtesy:canyon-shoulders',
    'river',
    'parking_driveway_courtesy',
    'Canyon driveways and trailhead shoulders',
    'Keep guest vehicles off neighboring canyon driveways and trailhead shoulders',
  ),
  checkpoint(
    'river:exterior_lighting_glare:dark-sky',
    'river',
    'exterior_lighting_glare',
    'Deck and entry lights',
    'Aim exterior deck and entry lights cleanly downward for canyon dark-sky courtesy',
  ),
  checkpoint(
    'river:trash_curb_etiquette:wildlife-bins',
    'river',
    'trash_curb_etiquette',
    'Wildlife and trash bins',
    'Secure wildlife and trash bins promptly',
  ),
  checkpoint(
    'river:snowplow_walkway_access:canyon-plow',
    'river',
    'snowplow_walkway_access',
    'Canyon plow and shared access',
    'Coordinate winter canyon plow and ice clearance without blocking shared access',
  ),
  checkpoint(
    'river:outdoor_space_courtesy:tub-sauna',
    'river',
    'outdoor_space_courtesy',
    'Hot tub and barrel sauna',
    quietLine(
      'river',
      'Remind groups around the hot tub and barrel sauna about published quiet hours.',
    ),
  ),
  checkpoint(
    'ranch:parking_driveway_courtesy:driveway-pad',
    'ranch',
    'parking_driveway_courtesy',
    'Driveway and parking pad',
    'Keep vehicles on the driveway and parking pad without blocking neighbor mailboxes or cul-de-sac turns',
  ),
  checkpoint(
    'ranch:exterior_lighting_glare:casita-path',
    'ranch',
    'exterior_lighting_glare',
    'Detached casita path lights',
    'Verify detached casita path lights aim cleanly inward',
  ),
  checkpoint(
    'ranch:trash_curb_etiquette:curbside-bins',
    'ranch',
    'trash_curb_etiquette',
    'Curbside bins',
    'Pull curbside bins back promptly after collection',
  ),
  checkpoint(
    'ranch:snowplow_walkway_access:foothill-walk',
    'ranch',
    'snowplow_walkway_access',
    'Foothill walkway and cul-de-sac',
    'Clear foothill driveway and walkway snow without blocking a mailbox or a cul-de-sac turn',
  ),
  checkpoint(
    'ranch:outdoor_space_courtesy:yard-pergola',
    'ranch',
    'outdoor_space_courtesy',
    'Fenced yard and pergola hot tub',
    quietLine(
      'ranch',
      'Keep fenced yard and pergola hot tub evening conversations within published quiet hours.',
    ),
  ),
  checkpoint(
    'lindon:parking_driveway_courtesy:driveway-first',
    'lindon',
    'parking_driveway_courtesy',
    'Residential driveway',
    'Use the residential driveway before street parking',
  ),
  checkpoint(
    'lindon:exterior_lighting_glare:porch-lights',
    'lindon',
    'exterior_lighting_glare',
    'Covered porch lights',
    'Aim covered porch lights cleanly downward',
  ),
  checkpoint(
    'lindon:trash_curb_etiquette:curbside-bins',
    'lindon',
    'trash_curb_etiquette',
    'Curbside bins',
    'Pull curbside bins back promptly after collection',
  ),
  checkpoint(
    'lindon:snowplow_walkway_access:front-walk',
    'lindon',
    'snowplow_walkway_access',
    'Front walkway',
    'Clear front walkway snow and ice for neighborhood walkers',
  ),
  checkpoint(
    'lindon:outdoor_space_courtesy:porch-yard',
    'lindon',
    'outdoor_space_courtesy',
    'Covered porch and fenced yard',
    quietLine(
      'lindon',
      'Keep covered porch and fenced yard evening gatherings within published quiet hours.',
    ),
  ),
]);

const STARTER_BY_ID: ReadonlyMap<string, NeighborCheckpoint> = new Map(
  NEIGHBOR_CHECKPOINTS.map((row) => [row.id, row]),
);

function isHouse(value: unknown): value is NeighborHouseId {
  return typeof value === 'string' && (NEIGHBOR_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is NeighborCategory {
  return typeof value === 'string' && (NEIGHBOR_CATEGORIES as readonly string[]).includes(value);
}

function isAdvisoryStatus(value: unknown): value is NeighborAdvisoryStatus {
  return typeof value === 'string' && (NEIGHBOR_ADVISORY_STATUSES as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isNeighborIso(value: string): boolean {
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

export function resolveNeighborToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isNeighborIso(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * December through March is winter plow and walkways.
 * April and May are spring curb cleanup.
 * June through August is summer parking and dusk.
 * September through November is autumn leaf and holiday lighting.
 * Month boundaries use the UTC calendar date.
 */
export function neighborhoodFocus(todayIso?: string): NeighborFocus {
  const month = Number(resolveNeighborToday(todayIso).slice(5, 7));
  if (month === 12 || month <= 3) return 'winter_plow_and_walkways';
  if (month <= 5) return 'spring_curb_cleanup';
  if (month <= 8) return 'summer_parking_and_dusk';
  return 'autumn_leaf_and_holiday';
}

function hideFrom(opts?: { hideLindon?: boolean } | boolean): boolean {
  if (typeof opts === 'boolean') return opts;
  return opts?.hideLindon === true;
}

export function visibleNeighborHouses(hideLindonOrOpts: boolean | NeighborOptions = false): NeighborHouseId[] {
  if (hideFrom(hideLindonOrOpts)) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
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

type ScrubOpts = { house?: NeighborHouseId; max?: number };

function readScrubOpts(houseOrOpts?: NeighborHouseId | ScrubOpts): ScrubOpts {
  if (typeof houseOrOpts === 'string' && isHouse(houseOrOpts)) return { house: houseOrOpts };
  if (houseOrOpts && typeof houseOrOpts === 'object') return houseOrOpts;
  return {};
}

/** Strip phones, emails, dollar amounts, door codes, lockbox PINs, Wi-Fi passwords, and amenities that do not belong on the house. */
export function scrubNeighborText(raw: unknown, houseOrOpts?: NeighborHouseId | ScrubOpts): string {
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

function stripLindonToken(text: string): string {
  return text.replace(/\blindon\b/gi, '').replace(/[^\S\r\n]{2,}/g, ' ');
}

function hideHouseName(text: string): string {
  return tidy(stripLindonToken(text));
}

export function nextNeighborDueIso(lastCheckedIso: string | null | undefined, cadenceDays: number): string | null {
  if (typeof lastCheckedIso !== 'string' || !isNeighborIso(lastCheckedIso.trim())) return null;
  if (!Number.isInteger(cadenceDays) || cadenceDays < 1) return null;
  return isoFromDayNumber(utcDayNumber(lastCheckedIso.trim()) + cadenceDays);
}

export function neighborTiming(
  row: { lastCheckedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): NeighborTiming {
  const last = typeof row?.lastCheckedIso === 'string' ? row.lastCheckedIso.trim() : '';
  const cadence = row?.cadenceDays;
  if (!last || !isNeighborIso(last) || typeof cadence !== 'number' || !Number.isInteger(cadence) || cadence < 1) {
    return { status: 'unverified', nextDueIso: null, daysSince: null, daysRemaining: null };
  }
  const today = resolveNeighborToday(todayIso);
  const daysSince = utcDayNumber(today) - utcDayNumber(last);
  const daysRemaining = cadence - daysSince;
  const nextDueIso = nextNeighborDueIso(last, cadence);
  if (daysSince > cadence) return { status: 'overdue', nextDueIso, daysSince, daysRemaining };
  if (daysRemaining <= NEIGHBOR_DUE_SOON_DAYS) return { status: 'due_soon', nextDueIso, daysSince, daysRemaining };
  return { status: 'current', nextDueIso, daysSince, daysRemaining };
}

/** Unverified with no check date. Otherwise current, due soon within 14 days, or overdue past the cadence. */
export function evaluateNeighborCheckpoint(
  row: { lastCheckedIso?: string | null; cadenceDays?: number } | null | undefined,
  todayIso?: string,
): NeighborCadenceStatus {
  return neighborTiming(row, todayIso).status;
}

function copyStarter(row: NeighborCheckpoint): NeighborCheckpoint {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    lastCheckedIso: null,
    status: 'unverified',
    notes: '',
  };
}

export function starterNeighborState(opts?: NeighborOptions): NeighborState {
  const hide = opts?.hideLindon === true;
  return {
    checkpoints: NEIGHBOR_CHECKPOINTS.filter((row) => !(hide && row.house === 'lindon')).map((row) => copyStarter(row)),
    advisories: [],
  };
}

export function neighborDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Good-neighbor stewardship for the Provo Canyon River House and the Utah Mountain Ranch. Parking, lighting, trash, plow access, and outdoor quiet hours start unverified. The advisory log stays empty until a real courtesy follow-up is recorded. This ledger is separate from guest noise alerts and utility portals.';
  }
  return 'Good-neighbor stewardship for the Provo Canyon River House, the Utah Mountain Ranch, and the Lindon House. Parking, lighting, trash, plow access, and outdoor quiet hours start unverified. The advisory log stays empty until a real courtesy follow-up is recorded. This ledger is separate from guest noise alerts and utility portals.';
}

export function neighborRefusalMessage(reason: NeighborRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'amenity') return 'That note does not belong on this house.';
  if (reason === 'protected') return 'Starter checkpoints stay on the desk.';
  if (reason === 'not_found') return 'That advisory is not on this desk.';
  return 'Check the house, the date, and the entry.';
}

function readIso(value: unknown): string | null | 'bad' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'bad';
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isNeighborIso(trimmed)) return 'bad';
  return trimmed;
}

function overlayFrom(row: unknown): {
  id: string;
  lastCheckedIso: string | null;
  status: NeighborStoredStatus;
  notes: string;
} | null {
  if (!isRecord(row) || typeof row.id !== 'string') return null;
  const starter = STARTER_BY_ID.get(row.id);
  if (!starter) return null;
  if (row.house != null && row.house !== starter.house) return null;
  if (row.category != null && row.category !== starter.category) return null;
  const parsedDate = readIso(row.lastCheckedIso);
  const lastCheckedIso = parsedDate === 'bad' ? null : parsedDate;
  return {
    id: starter.id,
    lastCheckedIso,
    status: lastCheckedIso ? 'current' : 'unverified',
    notes: scrubNeighborText(row.notes, { house: starter.house, max: NOTE_LIMIT }),
  };
}

function sanitizeAdvisory(value: unknown): NeighborAdvisory | null {
  if (!isRecord(value) || !isHouse(value.house) || !isCategory(value.category) || !isAdvisoryStatus(value.status)) return null;
  if (typeof value.id !== 'string' || !ROW_ID.test(value.id) || !value.id.startsWith(`${value.house}:`)) return null;
  if (STARTER_BY_ID.has(value.id)) return null;
  const logged = readIso(value.loggedIso);
  if (logged == null || logged === 'bad') return null;
  return {
    id: value.id,
    house: value.house,
    category: value.category,
    status: value.status,
    loggedIso: logged,
    summary: scrubNeighborText(value.summary, { house: value.house, max: NOTE_LIMIT }),
  };
}

function compareAdvisories(a: NeighborAdvisory, b: NeighborAdvisory): number {
  if (a.loggedIso !== b.loggedIso) return a.loggedIso < b.loggedIso ? 1 : -1;
  const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

export function sanitizeNeighborState(state: unknown): NeighborState {
  const checkpointsIn = isRecord(state) && Array.isArray(state.checkpoints) ? state.checkpoints : [];
  const advisoriesIn = isRecord(state) && Array.isArray(state.advisories) ? state.advisories : [];
  const overlays = new Map<string, { lastCheckedIso: string | null; status: NeighborStoredStatus; notes: string }>();
  for (const row of checkpointsIn) {
    const overlay = overlayFrom(row);
    if (overlay) overlays.set(overlay.id, overlay);
  }
  const checkpoints = NEIGHBOR_CHECKPOINTS.map((starter) => {
    const overlay = overlays.get(starter.id);
    if (!overlay) return copyStarter(starter);
    return {
      ...copyStarter(starter),
      lastCheckedIso: overlay.lastCheckedIso,
      status: overlay.status,
      notes: overlay.notes,
    };
  });
  const seen = new Set<string>();
  const advisories: NeighborAdvisory[] = [];
  for (const row of advisoriesIn) {
    const advisory = sanitizeAdvisory(row);
    if (!advisory || seen.has(advisory.id)) continue;
    seen.add(advisory.id);
    advisories.push(advisory);
  }
  advisories.sort(compareAdvisories);
  return { checkpoints, advisories };
}

function project(state: NeighborState, opts?: NeighborOptions): NeighborState {
  if (opts?.hideLindon !== true) return state;
  return {
    checkpoints: state.checkpoints.filter((row) => row.house !== 'lindon'),
    advisories: state.advisories.filter((row) => row.house !== 'lindon'),
  };
}

function fail(state: NeighborState, reason: NeighborRefusal, opts?: NeighborOptions): NeighborWriteResult {
  return { ok: false, reason, state: project(state, opts) };
}

function scopedHouses(query?: NeighborQuery): NeighborHouseId[] {
  const visible = visibleNeighborHouses(query?.hideLindon === true);
  const house = query?.house;
  if (!house || house === 'all') return visible;
  if (!isHouse(house) || !visible.includes(house)) return [];
  return [house];
}

function decorate(row: NeighborCheckpoint, todayIso: string, hide: boolean): ListedNeighborCheckpoint {
  const timing = neighborTiming(row, todayIso);
  const clean = (value: string) => (hide ? hideHouseName(value) : value);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    zone: clean(row.zone),
    label: clean(row.label),
    cadenceDays: row.cadenceDays,
    lastCheckedIso: row.lastCheckedIso,
    result: row.status,
    notes: clean(row.notes),
    status: timing.status,
    statusLabel: STATUS_LABEL[timing.status],
    nextDueIso: timing.nextDueIso,
    daysSince: timing.daysSince,
    daysRemaining: timing.daysRemaining,
    houseLabel: clean(HOUSE_LABEL[row.house]),
    categoryLabel: CATEGORY_LABEL[row.category],
  };
}

function decorateAdvisory(row: NeighborAdvisory, hide: boolean): ListedNeighborAdvisory {
  const clean = (value: string) => (hide ? hideHouseName(value) : value);
  return {
    ...row,
    summary: clean(row.summary),
    houseLabel: clean(HOUSE_LABEL[row.house]),
    categoryLabel: CATEGORY_LABEL[row.category],
    statusLabel: ADVISORY_STATUS_LABEL[row.status],
  };
}

export function listNeighborCheckpoints(
  state: NeighborState | null | undefined,
  query?: NeighborQuery,
): ListedNeighborCheckpoint[] {
  const today = resolveNeighborToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  const hide = query?.hideLindon === true;
  return project(sanitizeNeighborState(state), query)
    .checkpoints.filter((row) => {
      if (!houses.has(row.house)) return false;
      if (category && category !== 'all' && row.category !== category) return false;
      return true;
    })
    .map((row) => decorate(row, today, hide));
}

export function listNeighborAdvisories(
  state: NeighborState | null | undefined,
  query?: NeighborQuery,
): ListedNeighborAdvisory[] {
  const houses = new Set(scopedHouses(query));
  const category = query?.category;
  const hide = query?.hideLindon === true;
  return project(sanitizeNeighborState(state), query)
    .advisories.filter((row) => {
      if (!houses.has(row.house)) return false;
      if (category && category !== 'all' && row.category !== category) return false;
      return true;
    })
    .map((row) => decorateAdvisory(row, hide));
}

export function summarizeNeighbor(state: NeighborState | null | undefined, query?: NeighborQuery): NeighborSummary {
  const checkpoints = listNeighborCheckpoints(state, query);
  const advisories = listNeighborAdvisories(state, query);
  const focus = neighborhoodFocus(query?.todayIso);
  return {
    asOf: resolveNeighborToday(query?.todayIso),
    focus,
    focusLabel: FOCUS_LABEL[focus],
    partnerView: query?.hideLindon === true,
    total: checkpoints.length,
    unverified: checkpoints.filter((row) => row.status === 'unverified').length,
    current: checkpoints.filter((row) => row.status === 'current').length,
    dueSoon: checkpoints.filter((row) => row.status === 'due_soon').length,
    overdue: checkpoints.filter((row) => row.status === 'overdue').length,
    advisories: advisories.length,
    openFollowup: advisories.filter((row) => row.status === 'open_followup').length,
    courtesySent: advisories.filter((row) => row.status === 'courtesy_sent').length,
    resolved: advisories.filter((row) => row.status === 'resolved').length,
  };
}

function checkpointById(state: NeighborState, id: string): NeighborCheckpoint | null {
  return state.checkpoints.find((row) => row.id === id) ?? null;
}

function resolveCheckedIso(draft: NeighborCheckDraft | null | undefined, opts?: NeighborOptions): string | 'bad' {
  if (draft == null || draft.checkedIso == null) return resolveNeighborToday(opts?.todayIso);
  if (typeof draft.checkedIso !== 'string') return 'bad';
  const trimmed = draft.checkedIso.trim();
  if (!trimmed) return resolveNeighborToday(opts?.todayIso);
  if (!isNeighborIso(trimmed)) return 'bad';
  return trimmed;
}

export function checkNeighborCheckpoint(
  state: NeighborState | null | undefined,
  id: string,
  draft?: NeighborCheckDraft | null,
  opts?: NeighborOptions,
): NeighborWriteResult {
  const clean = sanitizeNeighborState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && (id.startsWith('lindon:') || id === 'lindon')) return fail(clean, 'hidden', opts);
  const starter = STARTER_BY_ID.get(id);
  if (!starter) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && starter.house === 'lindon') return fail(clean, 'hidden', opts);
  const checkedIso = resolveCheckedIso(draft, opts);
  if (checkedIso === 'bad') return fail(clean, 'invalid', opts);
  const existing = checkpointById(clean, id);
  if (!existing) return fail(clean, 'not_found', opts);
  let notes = existing.notes;
  if (draft?.notes !== undefined) {
    const original = typeof draft.notes === 'string' ? draft.notes : '';
    const cleaned = scrubNeighborText(original, { house: starter.house, max: NOTE_LIMIT });
    if (original.trim() && !cleaned && matchesAny(original, AMENITY[starter.house])) {
      return fail(clean, 'amenity', opts);
    }
    notes = cleaned;
  }
  const checkpoints = clean.checkpoints.map((row) =>
    row.id === id ? { ...row, lastCheckedIso: checkedIso, status: 'current' as const, notes } : row,
  );
  const next = { checkpoints, advisories: clean.advisories };
  return { ok: true, state: project(next, opts), checkpoint: checkpointById(next, id), advisory: null };
}

function allocateAdvisoryId(advisories: readonly NeighborAdvisory[], house: NeighborHouseId): string {
  const used = new Set(advisories.map((row) => row.id));
  let n = 1;
  let id = `${house}:advisory-${n}`;
  while (used.has(id) || STARTER_BY_ID.has(id)) {
    n += 1;
    id = `${house}:advisory-${n}`;
  }
  return id;
}

export function logNeighborAdvisory(
  state: NeighborState | null | undefined,
  draft: NeighborAdvisoryDraft,
  opts?: NeighborOptions,
): NeighborWriteResult {
  const clean = sanitizeNeighborState(state);
  if (!draft || typeof draft !== 'object') return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isHouse(draft.house)) return fail(clean, 'invalid', opts);
  const house = draft.house;
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isCategory(draft.category)) return fail(clean, 'invalid', opts);
  if (!isAdvisoryStatus(draft.status)) return fail(clean, 'invalid', opts);
  let loggedIso: string;
  if (draft.loggedIso == null || (typeof draft.loggedIso === 'string' && draft.loggedIso.trim() === '')) {
    loggedIso = resolveNeighborToday(opts?.todayIso);
  } else if (typeof draft.loggedIso !== 'string' || !isNeighborIso(draft.loggedIso.trim())) {
    return fail(clean, 'invalid', opts);
  } else {
    loggedIso = draft.loggedIso.trim();
  }
  const original = typeof draft.summary === 'string' ? draft.summary : '';
  const summary = scrubNeighborText(original, { house, max: NOTE_LIMIT });
  if (original.trim() && !summary && matchesAny(original, AMENITY[house])) {
    return fail(clean, 'amenity', opts);
  }
  const advisory: NeighborAdvisory = {
    id: allocateAdvisoryId(clean.advisories, house),
    house,
    category: draft.category,
    status: draft.status,
    loggedIso,
    summary,
  };
  const advisories = [...clean.advisories, advisory].sort(compareAdvisories);
  const next = { checkpoints: clean.checkpoints, advisories };
  return { ok: true, state: project(next, opts), checkpoint: null, advisory };
}

export function deleteNeighborAdvisory(
  state: NeighborState | null | undefined,
  id: string,
  opts?: NeighborOptions,
): NeighborWriteResult {
  const clean = sanitizeNeighborState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && (id.startsWith('lindon:') || id === 'lindon')) return fail(clean, 'hidden', opts);
  if (STARTER_BY_ID.has(id)) return fail(clean, 'protected', opts);
  const existing = clean.advisories.find((row) => row.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const next = { checkpoints: clean.checkpoints, advisories: clean.advisories.filter((row) => row.id !== id) };
  return { ok: true, state: project(next, opts), checkpoint: null, advisory: existing };
}

export function resetVisibleNeighbor(state: NeighborState | null | undefined, opts?: NeighborOptions): NeighborState {
  const houses = new Set(visibleNeighborHouses(opts?.hideLindon === true));
  const clean = sanitizeNeighborState(state);
  const checkpoints = clean.checkpoints.map((row) => {
    if (!houses.has(row.house)) return row;
    const starter = STARTER_BY_ID.get(row.id);
    return starter ? copyStarter(starter) : row;
  });
  const advisories = clean.advisories.filter((row) => !houses.has(row.house));
  return project({ checkpoints, advisories }, opts);
}

function joinHouseNames(houses: readonly NeighborHouseId[]): string {
  const names = houses.map((house) => HOUSE_LABEL[house]);
  if (names.length === 0) return 'No houses are on this desk.';
  if (names.length === 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]}, and ${names[2]}`;
}

function timingLine(row: ListedNeighborCheckpoint): string {
  if (row.status === 'unverified' || row.nextDueIso == null) return 'not recorded';
  return row.nextDueIso;
}

/** Plain-text good-neighbor stewardship brief. Honors hideLindon. */
export function formatNeighborBriefText(state: NeighborState | null | undefined, query?: NeighborQuery): string {
  const summary = summarizeNeighbor(state, query);
  const checkpoints = listNeighborCheckpoints(state, query);
  const advisories = listNeighborAdvisories(state, query);
  const houses = scopedHouses(query);
  const hide = query?.hideLindon === true;
  const lines = [
    'Good-Neighbor Stewardship Brief',
    `As of ${summary.asOf}`,
    `Neighborhood focus: ${summary.focusLabel}`,
    FOCUS_DETAIL[summary.focus],
    `Houses: ${joinHouseNames(houses)}`,
    '',
    `Checkpoints: ${summary.total}`,
    `Unverified: ${summary.unverified}`,
    `Current: ${summary.current}`,
    `Due soon: ${summary.dueSoon}`,
    `Overdue: ${summary.overdue}`,
    `Advisories: ${summary.advisories}`,
    `Open follow-up: ${summary.openFollowup}`,
    `Courtesy sent: ${summary.courtesySent}`,
    `Resolved: ${summary.resolved}`,
    '',
  ];
  if (query?.category && query.category !== 'all' && isCategory(query.category)) {
    lines.splice(5, 0, `Category filter: ${CATEGORY_LABEL[query.category]}`);
  }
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
      lines.push(`  ${row.zone} · ${row.categoryLabel}`);
      lines.push(`    ${row.label}`);
      lines.push(`    Status: ${row.statusLabel}`);
      lines.push(`    Cadence: ${row.cadenceDays} days`);
      lines.push(`    Last checked: ${row.lastCheckedIso ?? 'not recorded'}`);
      lines.push(`    Next due: ${timingLine(row)}`);
      if (row.notes) lines.push(`    Notes: ${row.notes}`);
    }
    lines.push('');
  }
  lines.push('Neighborhood advisory log');
  if (advisories.length === 0) {
    lines.push('  No advisories recorded.');
  } else {
    for (const row of advisories) {
      lines.push(`  ${row.houseLabel} · ${row.categoryLabel} · ${row.statusLabel} · ${row.loggedIso}`);
      if (row.summary) lines.push(`    Summary: ${row.summary}`);
    }
  }
  lines.push('');
  lines.push(BRIEF_FOOTER);
  const body = lines.join('\n');
  return hide ? stripLindonToken(body) : body;
}

/** RFC-4180 cell. A leading = + - or @ is prefixed so a spreadsheet will not run it. */
export function escapeNeighborCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportNeighborCsv(state: NeighborState | null | undefined, query?: NeighborQuery): string {
  const header = [
    'record',
    'id',
    'house',
    'house_label',
    'category',
    'category_label',
    'zone',
    'label',
    'cadence_days',
    'status',
    'stored_status',
    'next_due',
    'last_checked',
    'notes',
    'advisory_status',
    'logged',
    'summary',
  ];
  const lines = [header.join(',')];
  for (const row of listNeighborCheckpoints(state, query)) {
    const cells = [
      'checkpoint',
      row.id,
      row.house,
      row.houseLabel,
      row.category,
      row.categoryLabel,
      row.zone,
      row.label,
      String(row.cadenceDays),
      row.status,
      row.result,
      row.nextDueIso ?? '',
      row.lastCheckedIso ?? '',
      row.notes,
      '',
      '',
      '',
    ];
    lines.push(cells.map((cell) => escapeNeighborCsvCell(cell)).join(','));
  }
  for (const row of listNeighborAdvisories(state, query)) {
    const cells = [
      'advisory',
      row.id,
      row.house,
      row.houseLabel,
      row.category,
      row.categoryLabel,
      '',
      row.summary || row.statusLabel,
      '',
      row.status,
      '',
      '',
      '',
      row.summary,
      row.status,
      row.loggedIso,
      row.summary,
    ];
    lines.push(cells.map((cell) => escapeNeighborCsvCell(cell)).join(','));
  }
  const csv = `${lines.join('\n')}\n`;
  return query?.hideLindon === true ? stripLindonToken(csv) : csv;
}

export function exportNeighborJson(state: NeighborState | null | undefined, query?: NeighborQuery): string {
  const summary = summarizeNeighbor(state, query);
  const checkpoints = listNeighborCheckpoints(state, query).map((row) => ({
    record: 'checkpoint',
    id: row.id,
    house: row.house,
    houseLabel: row.houseLabel,
    category: row.category,
    categoryLabel: row.categoryLabel,
    zone: row.zone,
    label: row.label,
    cadenceDays: row.cadenceDays,
    result: row.result,
    status: row.status,
    statusLabel: row.statusLabel,
    nextDueIso: row.nextDueIso,
    daysSince: row.daysSince,
    daysRemaining: row.daysRemaining,
    lastCheckedIso: row.lastCheckedIso,
    notes: row.notes,
  }));
  const advisories = listNeighborAdvisories(state, query).map((row) => ({
    record: 'advisory',
    id: row.id,
    house: row.house,
    houseLabel: row.houseLabel,
    category: row.category,
    categoryLabel: row.categoryLabel,
    status: row.status,
    statusLabel: row.statusLabel,
    loggedIso: row.loggedIso,
    summary: row.summary,
  }));
  const json = `${JSON.stringify(
    {
      version: NEIGHBOR_VERSION,
      title: 'Good-Neighbor Stewardship Brief',
      asOf: summary.asOf,
      focus: summary.focus,
      focusLabel: summary.focusLabel,
      partnerView: summary.partnerView,
      summary,
      checkpoints,
      advisories,
    },
    null,
    2,
  )}\n`;
  return query?.hideLindon === true ? stripLindonToken(json) : json;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: NeighborStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(NEIGHBOR_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { checkpoints: unknown[]; advisories: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== NEIGHBOR_VERSION) return null;
    if (!Array.isArray(parsed.checkpoints) || !Array.isArray(parsed.advisories)) return null;
    return { checkpoints: parsed.checkpoints, advisories: parsed.advisories };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[], house: NeighborHouseId): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== house) continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadNeighborRelations(store: NeighborStore, opts?: NeighborOptions): NeighborState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return starterNeighborState(opts);
  const stored = parseStored(read.raw);
  if (!stored) return starterNeighborState(opts);
  return project(sanitizeNeighborState(stored), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon
 * checkpoint and advisory rows back unchanged. Unreadable storage is left alone.
 */
export function saveNeighborRelations(
  store: NeighborStore,
  state: NeighborState | null | undefined,
  opts?: NeighborOptions,
): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeNeighborState(state);
  if (!hide) {
    try {
      store.setItem(
        NEIGHBOR_STORAGE_KEY,
        JSON.stringify({ version: NEIGHBOR_VERSION, checkpoints: clean.checkpoints, advisories: clean.advisories }),
      );
    } catch {
      /* This visit still shows the desk when storage is blocked. */
    }
    return;
  }
  const read = readRaw(store);
  if (!read.ok) return;
  let keptCheckpoints: Record<string, unknown>[] = [];
  let keptAdvisories: Record<string, unknown>[] = [];
  if (read.raw != null && read.raw.trim() !== '') {
    const stored = parseStored(read.raw);
    if (!stored) return;
    keptCheckpoints = rawHouseRows(stored.checkpoints, 'lindon');
    keptAdvisories = rawHouseRows(stored.advisories, 'lindon');
  }
  const visible = project(clean, { hideLindon: true });
  const checkpointIds = new Set(keptCheckpoints.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const advisoryIds = new Set(keptAdvisories.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const checkpoints = [...visible.checkpoints.filter((row) => !checkpointIds.has(row.id)), ...keptCheckpoints];
  const advisories = [...visible.advisories.filter((row) => !advisoryIds.has(row.id)), ...keptAdvisories];
  try {
    store.setItem(NEIGHBOR_STORAGE_KEY, JSON.stringify({ version: NEIGHBOR_VERSION, checkpoints, advisories }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: NeighborHouseId): string {
  return [
    HOUSE_CONTEXT[house],
    ...NEIGHBOR_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.zone}\n${row.label}`),
  ].join('\n');
}

function assertCatalog(): void {
  const seen = new Set<string>();
  for (const row of NEIGHBOR_CHECKPOINTS) {
    if (seen.has(row.id)) throw new Error(`neighbor duplicate ${row.id}`);
    seen.add(row.id);
    if (!row.id.startsWith(`${row.house}:`)) throw new Error(`neighbor id house ${row.id}`);
    if (!row.id.startsWith(`${row.house}:${row.category}:`)) throw new Error(`neighbor id category ${row.id}`);
    if (row.lastCheckedIso !== null || row.status !== 'unverified' || row.notes !== '') {
      throw new Error(`neighbor blank ${row.id}`);
    }
    if (row.cadenceDays !== NEIGHBOR_CADENCE_DAYS[row.category]) throw new Error(`neighbor cadence ${row.id}`);
    if (row.cadenceDays <= NEIGHBOR_DUE_SOON_DAYS) throw new Error(`neighbor cadence window ${row.id}`);
    if (row.label.length > LABEL_LIMIT || row.zone.length > LABEL_LIMIT) throw new Error(`neighbor length ${row.id}`);
    if (scrubNeighborText(row.label, { house: row.house, max: LABEL_LIMIT }) !== row.label) {
      throw new Error(`neighbor scrub ${row.id}`);
    }
    if (scrubNeighborText(row.zone, { house: row.house, max: LABEL_LIMIT }) !== row.zone) {
      throw new Error(`neighbor zone scrub ${row.id}`);
    }
    const sentence = quietHoursSentence(row.house);
    if (row.category === 'outdoor_space_courtesy' && !row.label.includes(sentence)) {
      throw new Error(`neighbor quiet ${row.id}`);
    }
  }
  if (NEIGHBOR_CHECKPOINTS.length !== NEIGHBOR_HOUSES.length * NEIGHBOR_CATEGORIES.length) {
    throw new Error('neighbor catalog size');
  }
  for (const house of NEIGHBOR_HOUSES) {
    for (const category of NEIGHBOR_CATEGORIES) {
      const count = NEIGHBOR_CHECKPOINTS.filter((row) => row.house === house && row.category === category).length;
      if (count !== 1) throw new Error(`neighbor missing ${house} ${category}`);
    }
    if (scrubNeighborText(HOUSE_CONTEXT[house], { house, max: NOTE_LIMIT }) !== HOUSE_CONTEXT[house]) {
      throw new Error(`neighbor context scrub ${house}`);
    }
    if (HOUSE_CONTEXT[house].length > NOTE_LIMIT) throw new Error(`neighbor context length ${house}`);
  }
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Vivian Park/.test(river) || !/trailhead/i.test(river) || !/dark-sky/i.test(river)) throw new Error('river setting');
  if (!/wildlife/i.test(river) || !/downward/i.test(river) || !/canyon plow/i.test(river)) throw new Error('river courtesy');
  if (!/hot tub/i.test(river) || !/barrel sauna/i.test(river)) throw new Error('river outdoor');
  if (!river.includes(quietHoursSentence('river'))) throw new Error('river quiet');
  if (/fenced yard|pool table|pool-table|arcade/i.test(river)) throw new Error('river amenity leak');
  if (/pergola|casita|lindon/i.test(river)) throw new Error('river house leak');
  if (!/pergola hot tub/i.test(ranch) || !/detached casita/i.test(ranch) || !/fenced yard/i.test(ranch)) {
    throw new Error('ranch outdoor');
  }
  if (!/mailbox/i.test(ranch) || !/cul-de-sac/i.test(ranch) || !/inward/i.test(ranch) || !/curbside/i.test(ranch)) {
    throw new Error('ranch courtesy');
  }
  if (!ranch.includes(quietHoursSentence('ranch'))) throw new Error('ranch quiet');
  if (/barrel sauna|\bsauna\b|septic|ev charger|riverbank|lindon/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/covered porch/i.test(lindon) || !/fenced yard/i.test(lindon) || !/front walkway/i.test(lindon)) {
    throw new Error('lindon outdoor');
  }
  if (!/residential driveway/i.test(lindon) || !/curbside/i.test(lindon) || !/downward/i.test(lindon)) {
    throw new Error('lindon courtesy');
  }
  if (!lindon.includes(quietHoursSentence('lindon'))) throw new Error('lindon quiet');
  if (/hot tub|\bsauna\b|game room|septic|ev charger|pergola|casita/i.test(lindon)) throw new Error('lindon amenity leak');
  if (starterNeighborState().advisories.length !== 0) throw new Error('advisory not empty');
  if (starterNeighborState().checkpoints.some((row) => row.status !== 'unverified' || row.lastCheckedIso !== null)) {
    throw new Error('neighbor starter verified');
  }
  if (starterNeighborState({ hideLindon: true }).checkpoints.some((row) => row.house === 'lindon')) {
    throw new Error('partner lindon checkpoint');
  }
  const published = [
    river,
    ranch,
    lindon,
    neighborDeskLead(false),
    neighborDeskLead(true),
    BRIEF_FOOTER,
    ...Object.values(FOCUS_DETAIL),
    ...Object.values(FOCUS_LABEL),
    ...Object.values(CATEGORY_LABEL),
    ...Object.values(STATUS_LABEL),
    ...Object.values(ADVISORY_STATUS_LABEL),
  ].join('\n');
  if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@|\bHOA\b|\bfines?\b|\bfees?\b/i.test(published)) throw new Error('neighbor fabricated');
  if (/\blindon\b/i.test(neighborDeskLead(true))) throw new Error('partner lead');
  if (/\blindon\b/i.test(FOCUS_DETAIL.winter_plow_and_walkways)) throw new Error('focus leak');
}

assertCatalog();
