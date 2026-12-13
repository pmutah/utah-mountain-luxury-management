/**
 * Owner lost-and-found, 30-day courtesy hold, and guest return log.
 *
 * The item list starts empty. Nothing here invents a guest, a tracking number,
 * or a shipping charge. Room zones follow the published houses: the River House
 * has a hot tub and a barrel sauna, the Ranch has a hot tub under the pergola
 * and a fenced yard, and Lindon has neither a hot tub nor a sauna.
 *
 * A partner session passes `hideLindon`. Those saves leave Lindon rows on disk
 * under `uml-lost-found-v1` and omit them from counts, drafts, and exports.
 */

export const LOST_FOUND_STORAGE_KEY = 'uml-lost-found-v1';
export const LOST_FOUND_LOG_VERSION = 1;
export const HOLD_DAYS = 30;
export const HOLD_ENDING_SOON_DAY = 23;
export const LABEL_MAX = 140;
export const GUEST_MAX = 80;
export const NOTE_MAX = 800;

const MAX_ITEMS = 300;
const DAY_MS = 86_400_000;

export const LOST_FOUND_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type LostFoundHouseId = (typeof LOST_FOUND_HOUSES)[number];

export const LOST_FOUND_CATEGORIES = [
  'electronics',
  'clothing_gear',
  'kids_baby',
  'jewelry_valuables',
  'keys_wallet',
  'other',
] as const;
export type LostFoundCategory = (typeof LOST_FOUND_CATEGORIES)[number];

export const LOST_FOUND_STATUSES = [
  'logged',
  'guest_notified',
  'awaiting_label',
  'shipped',
  'picked_up',
  'donated_after_hold',
] as const;
export type LostFoundStatus = (typeof LOST_FOUND_STATUSES)[number];

export const CLOSED_LOST_FOUND_STATUSES = ['shipped', 'picked_up', 'donated_after_hold'] as const;

export const LOST_FOUND_HOLD_STATES = ['active_hold', 'hold_ending_soon', 'past_30d_hold', 'closed'] as const;
export type LostFoundHoldState = (typeof LOST_FOUND_HOLD_STATES)[number];

export type LostFoundZone = {
  id: string;
  label: string;
};

export const LOST_FOUND_ZONES = {
  river: [
    { id: 'river-main-lodge-bedrooms-living', label: 'Main Lodge bedrooms/living' },
    { id: 'river-main-lodge-kitchen', label: 'Main Lodge kitchen' },
    { id: 'river-recreation-wing', label: 'Recreation Wing' },
    { id: 'river-heated-game-garage', label: 'Heated game garage' },
    { id: 'river-hot-tub-barrel-sauna', label: 'Hot tub / barrel sauna area' },
    { id: 'river-riverside-grounds', label: 'Riverside grounds' },
  ],
  ranch: [
    { id: 'ranch-main-floor-bedrooms-living', label: 'Main floor bedrooms/living' },
    { id: 'ranch-kitchen', label: 'Kitchen' },
    { id: 'ranch-game-room', label: 'Game room' },
    { id: 'ranch-detached-casita', label: 'Detached casita' },
    { id: 'ranch-pergola-hot-tub', label: 'Pergola / hot tub area' },
    { id: 'ranch-fenced-lawn-yard', label: 'Fenced lawn/yard' },
  ],
  lindon: [
    { id: 'lindon-living-room-fireplace', label: 'Living room / stone fireplace' },
    { id: 'lindon-bedrooms', label: 'Bedrooms' },
    { id: 'lindon-kitchen-coffee', label: 'Kitchen & coffee station' },
    { id: 'lindon-covered-front-porch', label: 'Covered front porch' },
    { id: 'lindon-fenced-yard-grill', label: 'Fenced yard / grill patio' },
  ],
} as const satisfies Record<LostFoundHouseId, readonly LostFoundZone[]>;

export const HOUSE_NAME: Record<LostFoundHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<LostFoundHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const CATEGORY_LABEL: Record<LostFoundCategory, string> = {
  electronics: 'Electronics',
  clothing_gear: 'Clothing and gear',
  kids_baby: 'Kids and baby',
  jewelry_valuables: 'Jewelry and valuables',
  keys_wallet: 'Keys and wallet',
  other: 'Other',
};

export const STATUS_LABEL: Record<LostFoundStatus, string> = {
  logged: 'Logged',
  guest_notified: 'Guest notified',
  awaiting_label: 'Awaiting label',
  shipped: 'Shipped',
  picked_up: 'Picked up',
  donated_after_hold: 'Donated after hold',
};

export const STATUS_CHART_LABEL: Record<LostFoundStatus, string> = {
  logged: 'Logged',
  guest_notified: 'Notified',
  awaiting_label: 'Awaiting',
  shipped: 'Shipped',
  picked_up: 'Picked up',
  donated_after_hold: 'Donated',
};

export const HOLD_LABEL: Record<LostFoundHoldState, string> = {
  active_hold: 'Active hold',
  hold_ending_soon: 'Hold ending soon',
  past_30d_hold: 'Past 30-day hold',
  closed: 'Closed',
};

export type FoundItem = {
  id: string;
  house: LostFoundHouseId;
  zone: string;
  category: LostFoundCategory;
  status: LostFoundStatus;
  label: string;
  guestLabel: string;
  note: string;
  foundIso: string;
  updatedIso: string;
};

export type LostFoundLog = {
  version: typeof LOST_FOUND_LOG_VERSION;
  items: FoundItem[];
};

export type FoundItemDraft = {
  house: LostFoundHouseId;
  zone: string;
  category?: LostFoundCategory;
  status?: LostFoundStatus;
  label: string;
  guestLabel?: string;
  note?: string;
  foundIso: string;
};

export type LostFoundQuery = {
  hideLindon?: boolean;
  house?: LostFoundHouseId | 'all';
  status?: LostFoundStatus | 'all';
  category?: LostFoundCategory | 'all';
  todayIso?: string;
};

export type LostFoundSummary = {
  openInHold: number;
  pastHold: number;
  awaitingLabel: number;
  returnedClosed: number;
  total: number;
  byStatus: Record<LostFoundStatus, number>;
};

export type ListedFoundItem = FoundItem & {
  houseName: string;
  housePill: string;
  zoneLabel: string;
  categoryLabel: string;
  statusLabel: string;
  daysHeld: number | null;
  hold: LostFoundHoldState;
  holdLabel: string;
  holdBadge: string;
  outreach: string;
};

export type LostFoundWriteOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type LostFoundRefusal = 'hidden' | 'invalid' | 'missing';

export type LostFoundWriteResult =
  | { ok: true; log: LostFoundLog; item: FoundItem }
  | { ok: false; reason: LostFoundRefusal; log: LostFoundLog };

export type LostFoundRemoveResult =
  | { ok: true; log: LostFoundLog }
  | { ok: false; reason: 'hidden' | 'missing'; log: LostFoundLog };

export type LostFoundStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

const SCRUB_SOURCES = [
  String.raw`\b\d{3}-\d{2}-\d{4}\b`,
  String.raw`\bssn\b\s*[:#-]?\s*\d{3}-?\d{2}-?\d{4}\b`,
  String.raw`\b\d{4}(?:[ -]\d{4}){3}\b`,
  String.raw`\b\d{4}[ -]\d{6}[ -]\d{5}\b`,
  String.raw`\b\d{13,19}\b`,
  String.raw`(?:\+?1[\s.-])?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b`,
  String.raw`\+\d{10,15}\b`,
  String.raw`\b\d{10}\b`,
  String.raw`\b[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}\b`,
  String.raw`\b(?:door|gate|entry|lockbox|garage|access|keypad|alarm)\s*codes?\s*(?:is|was|of|:|=|#)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9#*._@+\-]{1,24}`,
  String.raw`\b(?:pins?|passcodes?)\b(?:\s*(?:is|was|code|:|=|#))?\s*[#*]?\d{3,8}\b`,
  String.raw`\b(?:wi-?fi|wifi|wireless)(?:\s+(?:network|name|password|passcode|pass|pwd|key|code|ssid)s?){1,4}(?:\s*(?:is|was|:|=))?(?:\s+[A-Za-z0-9#*_@+\-]+(?:\.[A-Za-z0-9#*_@+\-]+)*){0,2}`,
  String.raw`\b(?:passwords?|passcodes?|pwd)\s*(?:is|was|:|=)\s*\S+`,
  String.raw`\b(?:usd|us\$)\s?\$?\s?\d[\d,]*(?:\.\d{1,2})?\b`,
  String.raw`\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars?)\b`,
  String.raw`\$\s?\d[\d,]*(?:\.\d{1,2})?`,
  String.raw`\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge)\b`,
] as const;

const HOLD_RANK: Record<LostFoundHoldState, number> = {
  past_30d_hold: 0,
  hold_ending_soon: 1,
  active_hold: 2,
  closed: 3,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isLostFoundHouse(value: unknown): value is LostFoundHouseId {
  return typeof value === 'string' && (LOST_FOUND_HOUSES as readonly string[]).includes(value);
}

export function isLostFoundCategory(value: unknown): value is LostFoundCategory {
  return typeof value === 'string' && (LOST_FOUND_CATEGORIES as readonly string[]).includes(value);
}

export function isLostFoundStatus(value: unknown): value is LostFoundStatus {
  return typeof value === 'string' && (LOST_FOUND_STATUSES as readonly string[]).includes(value);
}

function isClosedStatus(status: LostFoundStatus): boolean {
  return (CLOSED_LOST_FOUND_STATUSES as readonly string[]).includes(status);
}

export function visibleLostFoundHouses(hideLindon = false): LostFoundHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...LOST_FOUND_HOUSES];
}

export function zonesForHouse(house: string, opts?: { hideLindon?: boolean }): readonly LostFoundZone[] {
  if (!isLostFoundHouse(house)) return [];
  if (opts?.hideLindon === true && house === 'lindon') return [];
  return LOST_FOUND_ZONES[house];
}

function parseIsoDay(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

function formatUtcIso(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isLostFoundIsoDate(value: unknown): value is string {
  return typeof value === 'string' && parseIsoDay(value.trim()) !== null;
}

/** Today is a UTC calendar day. An invalid `todayIso` falls back to `now` in UTC. */
export function resolveLostFoundToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string') {
    const trimmed = todayIso.trim();
    if (parseIsoDay(trimmed)) return trimmed;
  }
  return formatUtcIso(now);
}

export function shiftUtcIso(iso: string, deltaDays: number): string | null {
  const parsed = parseIsoDay(typeof iso === 'string' ? iso.trim() : '');
  if (!parsed || !Number.isInteger(deltaDays)) return null;
  return formatUtcIso(new Date(parsed.getTime() + deltaDays * DAY_MS));
}

/** Whole UTC days from the found date through today. Negative when the found date is still ahead. */
export function daysSinceFound(foundIso: string, todayIso?: string): number | null {
  const found = parseIsoDay(typeof foundIso === 'string' ? foundIso.trim() : '');
  const today = parseIsoDay(resolveLostFoundToday(todayIso));
  if (!found || !today) return null;
  return Math.round((today.getTime() - found.getTime()) / DAY_MS);
}

/**
 * Closed statuses leave the courtesy hold immediately.
 * Days 0–22 are an active hold, days 23–30 are ending soon, and day 31 onward is past the hold.
 */
export function lostFoundHoldState(
  item: { status: LostFoundStatus; foundIso: string },
  todayIso?: string,
): LostFoundHoldState {
  if (isLostFoundStatus(item.status) && isClosedStatus(item.status)) return 'closed';
  const days = daysSinceFound(item.foundIso, todayIso);
  if (days == null || days < HOLD_ENDING_SOON_DAY) return 'active_hold';
  if (days <= HOLD_DAYS) return 'hold_ending_soon';
  return 'past_30d_hold';
}

export function holdDayLabel(days: number | null, holdLabel: string): string {
  if (days == null) return holdLabel;
  if (days < 0) return `Found date is ahead · ${holdLabel}`;
  const noun = days === 1 ? 'day' : 'days';
  return `${days} ${noun} held · ${holdLabel}`;
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\s+([,.;:!?])/g, (gap: string) => gap.trim())
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function clip(text: string, max: number): string {
  const clean = tidy(text);
  const limit = Number.isInteger(max) && max > 0 ? max : NOTE_MAX;
  if (clean.length <= limit) return clean;
  return tidy(clean.slice(0, limit));
}

function meaningful(text: string): boolean {
  return /[A-Za-z0-9]/.test(text) && text.trim().length >= 2;
}

/** Strip secrets, prices, phone numbers, and booking phrases from owner-entered text. */
export function scrubLostFoundText(raw: unknown, max = NOTE_MAX): string {
  if (typeof raw !== 'string') return '';
  let out = raw.replace(/[\u200B-\u200D\uFEFF]/g, '');
  for (let pass = 0; pass < 3; pass += 1) {
    for (const source of SCRUB_SOURCES) {
      out = out.replace(new RegExp(source, 'gi'), ' ');
    }
  }
  out = out.split('$').join(' ');
  return clip(out, max);
}

function slug(text: string): string {
  const base = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return base || 'item';
}

function mintId(items: readonly { id: string }[], house: LostFoundHouseId, label: string, foundIso: string): string {
  const root = `${house}-${foundIso}-${slug(label)}`.replace(/-+/g, '-').replace(/-+$/g, '').slice(0, 60);
  const taken = new Set(items.map((item) => item.id));
  if (!taken.has(root)) return root;
  let n = 2;
  let next = `${root}-${n}`.slice(0, 79);
  while (taken.has(next)) {
    n += 1;
    next = `${root}-${n}`.slice(0, 79);
  }
  return next;
}

function zoneLabelFor(house: string, zone: string): string | null {
  const row = zonesForHouse(house).find((entry) => entry.id === zone);
  return row ? row.label : null;
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

export function lostFoundDeskLead(hideLindon = false): string {
  const names = visibleLostFoundHouses(hideLindon).map((house) => HOUSE_NAME[house]);
  return `Forgotten-item hold and guest return log for ${joinNames(names)}. The log starts empty. A found item stays on a 30-day courtesy hold. Guests can arrange a local pickup or send a prepaid return shipping label.`;
}

export function lostFoundRefusalMessage(reason: LostFoundRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'missing') return 'That found item is not on this desk.';
  return 'Check the house, the room zone, the found date, and the item label.';
}

export function emptyLostFoundLog(): LostFoundLog {
  return { version: LOST_FOUND_LOG_VERSION, items: [] };
}

function refuse(log: LostFoundLog, reason: LostFoundRefusal): LostFoundWriteResult {
  return { ok: false, reason, log };
}

export function addLostFoundItem(
  log: LostFoundLog,
  draft: FoundItemDraft,
  opts?: LostFoundWriteOptions,
): LostFoundWriteResult {
  if (!Array.isArray(log.items)) return refuse(log, 'invalid');
  if (!draft || !isLostFoundHouse(draft.house)) return refuse(log, 'invalid');
  if (opts?.hideLindon === true && draft.house === 'lindon') return refuse(log, 'hidden');
  if (!zonesForHouse(draft.house).some((zone) => zone.id === draft.zone)) return refuse(log, 'invalid');
  if (typeof draft.foundIso !== 'string' || !parseIsoDay(draft.foundIso.trim())) return refuse(log, 'invalid');
  if (draft.category != null && !isLostFoundCategory(draft.category)) return refuse(log, 'invalid');
  if (draft.status != null && !isLostFoundStatus(draft.status)) return refuse(log, 'invalid');
  if (typeof draft.label !== 'string') return refuse(log, 'invalid');
  const label = scrubLostFoundText(draft.label, LABEL_MAX);
  if (!meaningful(label)) return refuse(log, 'invalid');
  if (log.items.length >= MAX_ITEMS) return refuse(log, 'invalid');
  const foundIso = draft.foundIso.trim();
  const item: FoundItem = {
    id: mintId(log.items, draft.house, label, foundIso),
    house: draft.house,
    zone: draft.zone,
    category: draft.category ?? 'other',
    status: draft.status ?? 'logged',
    label,
    guestLabel: scrubLostFoundText(draft.guestLabel, GUEST_MAX),
    note: scrubLostFoundText(draft.note, NOTE_MAX),
    foundIso,
    updatedIso: resolveLostFoundToday(opts?.todayIso),
  };
  return {
    ok: true,
    log: { version: LOST_FOUND_LOG_VERSION, items: [...log.items, item] },
    item,
  };
}

function findWritable(log: LostFoundLog, id: string, opts?: LostFoundWriteOptions): FoundItem | 'hidden' | 'missing' {
  if (!log || !Array.isArray(log.items) || typeof id !== 'string' || id.trim() === '') return 'missing';
  const current = log.items.find((item) => item.id === id);
  if (!current) return 'missing';
  if (opts?.hideLindon === true && current.house === 'lindon') return 'hidden';
  return current;
}

export function updateLostFoundStatus(
  log: LostFoundLog,
  id: string,
  status: LostFoundStatus,
  opts?: LostFoundWriteOptions,
): LostFoundWriteResult {
  const current = findWritable(log, id, opts);
  if (typeof current === 'string') return refuse(log, current);
  if (!isLostFoundStatus(status)) return refuse(log, 'invalid');
  const item: FoundItem = { ...current, status, updatedIso: resolveLostFoundToday(opts?.todayIso) };
  return {
    ok: true,
    log: {
      version: LOST_FOUND_LOG_VERSION,
      items: log.items.map((row) => (row.id === id ? item : row)),
    },
    item,
  };
}

export function updateLostFoundNote(
  log: LostFoundLog,
  id: string,
  note: string,
  opts?: LostFoundWriteOptions,
): LostFoundWriteResult {
  const current = findWritable(log, id, opts);
  if (typeof current === 'string') return refuse(log, current);
  if (typeof note !== 'string') return refuse(log, 'invalid');
  const item: FoundItem = {
    ...current,
    note: scrubLostFoundText(note, NOTE_MAX),
    updatedIso: resolveLostFoundToday(opts?.todayIso),
  };
  return {
    ok: true,
    log: {
      version: LOST_FOUND_LOG_VERSION,
      items: log.items.map((row) => (row.id === id ? item : row)),
    },
    item,
  };
}

export function removeLostFoundItem(
  log: LostFoundLog,
  id: string,
  opts?: LostFoundWriteOptions,
): LostFoundRemoveResult {
  const current = findWritable(log, id, opts);
  if (typeof current === 'string') return { ok: false, reason: current, log };
  return {
    ok: true,
    log: {
      version: LOST_FOUND_LOG_VERSION,
      items: log.items.filter((row) => row.id !== id),
    },
  };
}

/** Guest-facing note. It names the house, the item, and the room zone, and it never asks for a card. */
export function composeLostFoundOutreach(item: {
  house: LostFoundHouseId;
  zone: string;
  label: string;
  guestLabel?: string;
}): string {
  const houseName = isLostFoundHouse(item.house) ? HOUSE_NAME[item.house] : 'the house';
  const where = zoneLabelFor(item.house, item.zone) ?? 'the logged area';
  const label = scrubLostFoundText(item.label, LABEL_MAX);
  const itemLine = meaningful(label) ? label : 'a left-behind item';
  const guest = scrubLostFoundText(item.guestLabel, GUEST_MAX);
  const hello = meaningful(guest) ? `Hello ${guest},` : 'Hello,';
  return [
    hello,
    '',
    `We found a left-behind item at ${houseName}.`,
    '',
    `Item: ${itemLine}`,
    `Where it was found: ${where}`,
    '',
    'Please reply and tell us whether you would like to arrange a local pickup or send a prepaid return shipping label. The item is on a 30-day courtesy hold, and we will follow the option you choose.',
    '',
    'Utah Mountain Luxury Management',
  ].join('\n');
}

function matchesQuery(item: FoundItem, query: LostFoundQuery): boolean {
  if (!item || !isLostFoundHouse(item.house)) return false;
  if (query.hideLindon === true && item.house === 'lindon') return false;
  if (query.house && query.house !== 'all' && item.house !== query.house) return false;
  if (!isLostFoundStatus(item.status) || !isLostFoundCategory(item.category)) return false;
  if (query.status && query.status !== 'all' && item.status !== query.status) return false;
  if (query.category && query.category !== 'all' && item.category !== query.category) return false;
  return true;
}

function presentItem(item: FoundItem, today: string): ListedFoundItem {
  const daysHeld = daysSinceFound(item.foundIso, today);
  const hold = lostFoundHoldState(item, today);
  const holdLabel = HOLD_LABEL[hold];
  return {
    ...item,
    houseName: HOUSE_NAME[item.house],
    housePill: HOUSE_PILL[item.house],
    zoneLabel: zoneLabelFor(item.house, item.zone) ?? 'Logged area',
    categoryLabel: CATEGORY_LABEL[item.category],
    statusLabel: STATUS_LABEL[item.status],
    daysHeld,
    hold,
    holdLabel,
    holdBadge: holdDayLabel(daysHeld, holdLabel),
    outreach: composeLostFoundOutreach(item),
  };
}

function compareListed(a: ListedFoundItem, b: ListedFoundItem): number {
  const rank = HOLD_RANK[a.hold] - HOLD_RANK[b.hold];
  if (rank !== 0) return rank;
  if (a.foundIso !== b.foundIso) return a.foundIso < b.foundIso ? -1 : 1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

export function listLostFoundItems(log: LostFoundLog, query: LostFoundQuery = {}): ListedFoundItem[] {
  const today = resolveLostFoundToday(query.todayIso);
  const rows = log && Array.isArray(log.items) ? log.items : [];
  const listed = rows.filter((item) => matchesQuery(item, query)).map((item) => presentItem(item, today));
  listed.sort(compareListed);
  return listed;
}

export function summarizeLostFound(log: LostFoundLog, query: LostFoundQuery = {}): LostFoundSummary {
  const byStatus: Record<LostFoundStatus, number> = {
    logged: 0,
    guest_notified: 0,
    awaiting_label: 0,
    shipped: 0,
    picked_up: 0,
    donated_after_hold: 0,
  };
  let openInHold = 0;
  let pastHold = 0;
  let awaitingLabel = 0;
  let returnedClosed = 0;
  const items = listLostFoundItems(log, query);
  for (const item of items) {
    byStatus[item.status] += 1;
    if (item.hold === 'active_hold' || item.hold === 'hold_ending_soon') openInHold += 1;
    if (item.hold === 'past_30d_hold') pastHold += 1;
    if (item.status === 'awaiting_label') awaitingLabel += 1;
    if (item.hold === 'closed') returnedClosed += 1;
  }
  return { openInHold, pastHold, awaitingLabel, returnedClosed, total: items.length, byStatus };
}

export function lostFoundBrief(log: LostFoundLog, query: LostFoundQuery = {}): string {
  const summary = summarizeLostFound(log, query);
  const items = listLostFoundItems(log, query);
  const lines = [
    'Lost-and-found desk',
    lostFoundDeskLead(query.hideLindon === true),
    '',
    `Open / In Hold: ${summary.openInHold}`,
    `Past 30-Day Hold: ${summary.pastHold}`,
    `Awaiting Label: ${summary.awaitingLabel}`,
    `Returned / Closed: ${summary.returnedClosed}`,
    '',
  ];
  if (items.length === 0) {
    lines.push('No found items on this view.');
  } else {
    for (const item of items) {
      lines.push(`${item.houseName} — ${item.label}`);
      lines.push(`  ${item.zoneLabel}`);
      lines.push(`  ${item.statusLabel} · ${item.holdBadge}`);
      if (item.guestLabel) lines.push(`  Guest: ${item.guestLabel}`);
      if (item.note) lines.push(`  Note: ${item.note}`);
    }
  }
  lines.push('');
  lines.push('Courtesy hold is 30 days from the found date.');
  return lines.join('\n');
}

/** Prefix formula triggers, then quote commas, quotes, and line breaks (RFC 4180). */
export function escapeLostFoundCsvCell(value: string): string {
  let cell = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (/^[=+\-@\t\n]/.test(cell)) cell = `'${cell}`;
  if (/[",\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportLostFoundCsv(log: LostFoundLog, query: LostFoundQuery = {}): string {
  const header = [
    'id',
    'house',
    'house_name',
    'zone',
    'zone_label',
    'category',
    'status',
    'hold_state',
    'days_held',
    'label',
    'guest_label',
    'note',
    'found_iso',
    'updated_iso',
  ];
  const lines = [header.join(',')];
  for (const item of listLostFoundItems(log, query)) {
    const row = [
      item.id,
      item.house,
      item.houseName,
      item.zone,
      item.zoneLabel,
      item.category,
      item.status,
      item.hold,
      item.daysHeld == null ? '' : String(item.daysHeld),
      item.label,
      item.guestLabel,
      item.note,
      item.foundIso,
      item.updatedIso,
    ];
    lines.push(row.map((cell) => escapeLostFoundCsvCell(cell)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportLostFoundJson(log: LostFoundLog, query: LostFoundQuery = {}): string {
  const items = listLostFoundItems(log, query).map((item) => ({
    id: item.id,
    house: item.house,
    houseName: item.houseName,
    zone: item.zone,
    zoneLabel: item.zoneLabel,
    category: item.category,
    status: item.status,
    holdState: item.hold,
    daysHeld: item.daysHeld,
    label: item.label,
    guestLabel: item.guestLabel,
    note: item.note,
    foundIso: item.foundIso,
    updatedIso: item.updatedIso,
  }));
  return `${JSON.stringify({ version: LOST_FOUND_LOG_VERSION, items }, null, 2)}\n`;
}

const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,78}$/;

function sanitizeItem(value: unknown): FoundItem | null {
  if (!isRecord(value) || !isLostFoundHouse(value.house)) return null;
  const zone = typeof value.zone === 'string' ? value.zone : '';
  if (!zonesForHouse(value.house).some((entry) => entry.id === zone)) return null;
  if (!isLostFoundCategory(value.category) || !isLostFoundStatus(value.status)) return null;
  const id = typeof value.id === 'string' ? value.id.trim().toLowerCase() : '';
  if (!ID_PATTERN.test(id)) return null;
  const label = scrubLostFoundText(value.label, LABEL_MAX);
  if (!meaningful(label)) return null;
  if (typeof value.foundIso !== 'string' || !parseIsoDay(value.foundIso.trim())) return null;
  const foundIso = value.foundIso.trim();
  const updatedRaw = typeof value.updatedIso === 'string' ? value.updatedIso.trim() : '';
  const updatedIso = parseIsoDay(updatedRaw) ? updatedRaw : foundIso;
  return {
    id,
    house: value.house,
    zone,
    category: value.category,
    status: value.status,
    label,
    guestLabel: scrubLostFoundText(value.guestLabel, GUEST_MAX),
    note: scrubLostFoundText(value.note, NOTE_MAX),
    foundIso,
    updatedIso,
  };
}

function sanitizeRows(rows: readonly unknown[]): FoundItem[] {
  const items: FoundItem[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const item = sanitizeItem(row);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
  }
  return items;
}

export function projectLostFoundLog(log: LostFoundLog, opts?: { hideLindon?: boolean }): LostFoundLog {
  const items = sanitizeRows(log && Array.isArray(log.items) ? log.items : []);
  if (opts?.hideLindon !== true) return { version: LOST_FOUND_LOG_VERSION, items };
  return { version: LOST_FOUND_LOG_VERSION, items: items.filter((item) => item.house !== 'lindon') };
}

function readRaw(store: LostFoundStore): string | null | undefined {
  try {
    return store.getItem(LOST_FOUND_STORAGE_KEY);
  } catch {
    return undefined;
  }
}

/** `null` means the file could not be read. An empty list means nothing is stored. */
function readRows(store: LostFoundStore): unknown[] | null {
  const raw = readRaw(store);
  if (typeof raw === 'undefined') return null;
  if (raw == null || raw.trim() === '') return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (isRecord(parsed) && Array.isArray(parsed.items)) return parsed.items;
    return null;
  } catch {
    return null;
  }
}

function isLindonRow(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && value.house === 'lindon';
}

export function loadLostFound(store: LostFoundStore, opts?: { hideLindon?: boolean }): LostFoundLog {
  const rows = readRows(store);
  if (rows == null) return emptyLostFoundLog();
  return projectLostFoundLog({ version: LOST_FOUND_LOG_VERSION, items: rows as FoundItem[] }, opts);
}

export function saveLostFound(store: LostFoundStore, log: LostFoundLog, opts?: { hideLindon?: boolean }): void {
  try {
    const clean = projectLostFoundLog(log, { hideLindon: false });
    let items: unknown[];
    if (opts?.hideLindon === true) {
      const previous = readRows(store) ?? [];
      const hidden = previous.filter(isLindonRow);
      const hiddenIds = new Set(hidden.map((row) => (typeof row.id === 'string' ? row.id.trim().toLowerCase() : '')));
      const shown = clean.items.filter((item) => item.house !== 'lindon' && !hiddenIds.has(item.id));
      items = [...shown, ...hidden];
    } else {
      items = clean.items;
    }
    store.setItem(LOST_FOUND_STORAGE_KEY, JSON.stringify({ version: LOST_FOUND_LOG_VERSION, items }));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}
