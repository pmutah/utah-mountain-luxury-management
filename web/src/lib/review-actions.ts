/**
 * Owner guest-feedback and continuous property-improvement log.
 *
 * The log starts empty. Nothing here invents a review, a star score, a guest
 * address, or a price. Free text is scrubbed for door codes, PINs, Wi-Fi
 * passwords, emails, 801/435 phone numbers, SSNs, and dollar amounts.
 *
 * Spa words follow the published house profile. The River House has a hot tub,
 * a barrel sauna, and EV chargers. The Ranch House has a pergola hot tub and
 * does not have a sauna or EV chargers. The Lindon House has neither a hot tub,
 * a sauna, nor EV chargers. A note that names a missing feature is refused.
 *
 * A session with `hideLindon` omits Lindon from counts, briefs, and exports.
 * Saving in that mode writes the visible rows and leaves Lindon rows already
 * in Storage on disk, unchanged.
 */
import { houseProfile } from './house-catalog';

export const REVIEW_ACTION_STORAGE_KEY = 'uml-review-actions-v1';
export const REVIEW_ACTION_LOG_VERSION = 1;

export const REVIEW_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type ReviewHouseId = (typeof REVIEW_HOUSES)[number];

export const REVIEW_THEMES = [
  'sleep_comfort',
  'kitchen_dining',
  'spa_outdoors',
  'arrival_access',
  'cleanliness_linens',
  'wifi_tech',
  'family_gear',
] as const;
export type ReviewThemeId = (typeof REVIEW_THEMES)[number];

export const REVIEW_SOURCES = [
  'stay_survey',
  'direct_note',
  'airbnb_private',
  'vrbo_note',
  'host_walkthrough',
] as const;
export type ReviewSourceId = (typeof REVIEW_SOURCES)[number];

export const REVIEW_PRIORITIES = ['high', 'medium', 'polish'] as const;
export type ReviewPriorityId = (typeof REVIEW_PRIORITIES)[number];

export const REVIEW_STATUSES = ['logged', 'in_progress', 'completed', 'verified'] as const;
export type ReviewStatusId = (typeof REVIEW_STATUSES)[number];

export const HOUSE_LABEL: Record<ReviewHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<ReviewHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const THEME_LABEL: Record<ReviewThemeId, string> = {
  sleep_comfort: 'Sleep comfort',
  kitchen_dining: 'Kitchen and dining',
  spa_outdoors: 'Spa and outdoors',
  arrival_access: 'Arrival and access',
  cleanliness_linens: 'Cleanliness and linens',
  wifi_tech: 'Wi-Fi and tech',
  family_gear: 'Family gear',
};

export const SOURCE_LABEL: Record<ReviewSourceId, string> = {
  stay_survey: 'Stay survey',
  direct_note: 'Direct note',
  airbnb_private: 'Airbnb private feedback',
  vrbo_note: 'Vrbo note',
  host_walkthrough: 'Host walkthrough',
};

export const PRIORITY_LABEL: Record<ReviewPriorityId, string> = {
  high: 'High',
  medium: 'Medium',
  polish: 'Polish',
};

export const STATUS_LABEL: Record<ReviewStatusId, string> = {
  logged: 'Logged',
  in_progress: 'In progress',
  completed: 'Completed',
  verified: 'Verified',
};

export type ReviewAction = {
  id: string;
  house: ReviewHouseId;
  theme: ReviewThemeId;
  source: ReviewSourceId;
  priority: ReviewPriorityId;
  status: ReviewStatusId;
  feedbackSummary: string;
  actionPlan: string;
  loggedDateIso: string;
  completedDateIso: string | null;
};

export type ReviewActionLog = {
  version: typeof REVIEW_ACTION_LOG_VERSION;
  actions: ReviewAction[];
};

export type ReviewActionDraft = {
  id?: string;
  house: ReviewHouseId;
  theme: ReviewThemeId;
  source: ReviewSourceId;
  priority?: ReviewPriorityId;
  status?: ReviewStatusId;
  feedbackSummary?: string;
  actionPlan?: string;
  loggedDateIso?: string;
  completedDateIso?: string | null;
};

export type ReviewQuery = {
  hideLindon?: boolean;
  house?: ReviewHouseId | 'all';
  theme?: ReviewThemeId | 'all';
  status?: ReviewStatusId | 'all';
  priority?: ReviewPriorityId | 'all';
  todayIso?: string;
};

export type ThemeHotspot = {
  theme: ReviewThemeId;
  label: string;
  openCount: number;
  highPriorityOpenCount: number;
  rank: number;
};

export type ReviewAnalytics = {
  openCount: number;
  highPriorityOpenCount: number;
  completedVerifiedCount: number;
  hotspots: ThemeHotspot[];
};

export type ReviewActionView = ReviewAction & {
  houseLabel: string;
  pill: string;
  themeLabel: string;
  sourceLabel: string;
  priorityLabel: string;
  statusLabel: string;
  grounds: string;
  open: boolean;
  nextStatus: ReviewStatusId | null;
};

export type ReviewRefusal = 'hidden' | 'amenity' | 'invalid' | 'missing' | 'terminal';

export type ReviewWriteOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type ReviewWriteResult =
  | { ok: true; log: ReviewActionLog; item: ReviewAction }
  | { ok: false; reason: ReviewRefusal; log: ReviewActionLog };

export type ReviewDeleteResult =
  | { ok: true; log: ReviewActionLog }
  | { ok: false; reason: 'hidden' | 'missing'; log: ReviewActionLog };

/** The getItem/setItem slice a browser Storage object already has. */
export type ReviewActionStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

const MAX_ACTIONS = 300;
const FEEDBACK_MAX = 400;
const PLAN_MAX = 800;

const HOUSE_INDEX: Record<ReviewHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const STATUS_RANK: Record<ReviewStatusId, number> = {
  logged: 0,
  in_progress: 1,
  completed: 2,
  verified: 3,
};
const PRIORITY_RANK: Record<ReviewPriorityId, number> = { high: 0, medium: 1, polish: 2 };

type AmenityFlags = { hotTub: boolean; sauna: boolean; ev: boolean };

function isHouse(value: unknown): value is ReviewHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isTheme(value: unknown): value is ReviewThemeId {
  return REVIEW_THEMES.some((theme) => theme === value);
}

function isSource(value: unknown): value is ReviewSourceId {
  return REVIEW_SOURCES.some((source) => source === value);
}

function isPriority(value: unknown): value is ReviewPriorityId {
  return value === 'high' || value === 'medium' || value === 'polish';
}

function isStatus(value: unknown): value is ReviewStatusId {
  return value === 'logged' || value === 'in_progress' || value === 'completed' || value === 'verified';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function profileBlob(house: ReviewHouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
  ]
    .join('\n')
    .toLowerCase();
}

function amenityFlags(house: ReviewHouseId): AmenityFlags {
  const blob = profileBlob(house);
  return {
    hotTub: /\bhot tub\b/.test(blob),
    sauna: /\bsauna\b/.test(blob),
    ev: /\bev chargers?\b/.test(blob),
  };
}

const PUBLISHED: Record<ReviewHouseId, AmenityFlags> = {
  river: amenityFlags('river'),
  ranch: amenityFlags('ranch'),
  lindon: amenityFlags('lindon'),
};

export function publishesHotTub(house: ReviewHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].hotTub;
}

export function publishesSauna(house: ReviewHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].sauna;
}

export function publishesEvChargers(house: ReviewHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].ev;
}

function itemLine(house: ReviewHouseId, pattern: RegExp): string | null {
  return houseProfile(house).amenityGroups.flatMap((group) => group.items).find((line) => pattern.test(line)) ?? null;
}

function highlightLine(house: ReviewHouseId, pattern: RegExp): string | null {
  return houseProfile(house).highlights.map((line) => line.title).find((line) => pattern.test(line)) ?? null;
}

function roomLine(house: ReviewHouseId, pattern: RegExp): string | null {
  const room = houseProfile(house).rooms.find((line) => pattern.test(line.name));
  if (!room) return null;
  return `${room.name}, ${room.where}`;
}

function storyPhrase(house: ReviewHouseId, pattern: RegExp): string | null {
  for (const paragraph of houseProfile(house).story) {
    const match = paragraph.match(pattern);
    const text = match?.[0];
    if (!text) continue;
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  return null;
}

function uniqueLines(lines: Array<string | null>): string[] {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const line of lines) {
    if (!line) continue;
    const key = line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(line);
  }
  return kept;
}

/** Published features a note for this house is allowed to name. Catalog text only. */
export function houseImprovementGrounds(house: ReviewHouseId): string {
  if (!isHouse(house)) return '';
  if (house === 'river') {
    return uniqueLines([
      itemLine(house, /^provo river frontage$/i),
      itemLine(house, /^hot tub$/i),
      itemLine(house, /^barrel sauna$/i),
      itemLine(house, /^three ev chargers$/i),
      itemLine(house, /^heated game garage$/i),
      roomLine(house, /^main lodge$/i),
      roomLine(house, /^recreation wing$/i),
      roomLine(house, /^garage suite$/i),
    ]).join('. ');
  }
  if (house === 'ranch') {
    return uniqueLines([
      itemLine(house, /hot tub under a pergola/i),
      highlightLine(house, /game room/i),
      roomLine(house, /^casita$/i),
      itemLine(house, /fenced yard and lawn/i),
      itemLine(house, /pack/i),
      itemLine(house, /high chair/i),
    ]).join('. ');
  }
  return uniqueLines([
    storyPhrase(house, /stone fireplace in the living room/i) ?? itemLine(house, /stone fireplace/i),
    itemLine(house, /covered front porch/i),
    itemLine(house, /balcony/i),
    itemLine(house, /barbecue grill/i),
    itemLine(house, /^fenced yard$/i),
  ]).join('. ');
}

export function visibleReviewHouses(hideLindon = false): ReviewHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...REVIEW_HOUSES];
}

export function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isOpenReviewStatus(status: ReviewStatusId): boolean {
  return status === 'logged' || status === 'in_progress';
}

export function nextReviewStatus(status: ReviewStatusId): ReviewStatusId | null {
  if (status === 'logged') return 'in_progress';
  if (status === 'in_progress') return 'completed';
  if (status === 'completed') return 'verified';
  return null;
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/^(?:[\s.,;:])+/, '')
    .replace(/(?:\s*\[removed\]\s*){2,}/g, ' [removed] ')
    .trim();
}

function stripSecrets(raw: string): string {
  const patterns = [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\(\s*(?:801|435)\s*\)[-.\s]*\d{3}[-.\s]*\d{4}\b/g,
    /(?:^|[^\w])\+?1[-.\s]?\(?(?:801|435)\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\b(?:801|435)[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\b(?:801|435)\d{7}\b/g,
    /\b\d{3}[.\s-]\d{2}[.\s-]\d{4}\b/g,
    /\b(?:door|lock|gate|entry|lockbox|garage|keypad|alarm)\s*codes?\s*(?:is|of|:|=)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{2,20}/gi,
    /\b(?:pin|p\.?i\.?n\.?)\s*(?:is|of|:|=|#)?\s*[#*]?\s*\d{3,8}\b/gi,
    /\b(?:wi-?fi|wifi|wireless)(?:\s+\S+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
    /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
    /\b(?:usd|us\$)\s?\$?\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
    /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars?)\b/gi,
  ];
  let next = raw;
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    next = next.replace(pattern, ' [removed] ');
  }
  return next;
}

function claimsUnpublishedAmenity(house: ReviewHouseId, text: string): boolean {
  const flags = PUBLISHED[house];
  if (!flags.sauna && /\bsaunas?\b/i.test(text)) return true;
  if (!flags.hotTub && /\bhot[-\s]+tubs?\b/i.test(text)) return true;
  if (!flags.hotTub && /\bhottubs?\b/i.test(text)) return true;
  if (!flags.ev && /\bev[-\s]+chargers?\b/i.test(text)) return true;
  if (!flags.ev && /\belectric\s+vehicle\s+chargers?\b/i.test(text)) return true;
  return false;
}

/** Remove secrets and prices. Does not invent replacement copy. */
export function scrubReviewText(raw: string): string {
  if (typeof raw !== 'string') return '';
  return tidy(stripSecrets(raw.slice(0, 4000)));
}

export function reviewTextFitsHouse(house: ReviewHouseId, text: string): boolean {
  if (!isHouse(house) || typeof text !== 'string') return false;
  return !claimsUnpublishedAmenity(house, scrubReviewText(text));
}

function usable(text: string): boolean {
  const body = text.replace(/\[removed\]/gi, '').trim();
  return body.length >= 2 && /[\p{L}\p{N}]/u.test(body);
}

export function emptyReviewLog(): ReviewActionLog {
  return { version: REVIEW_ACTION_LOG_VERSION, actions: [] };
}

export function reviewDeskLead(hideLindon = false): string {
  const names = visibleReviewHouses(hideLindon).map((house) => HOUSE_LABEL[house]);
  const list = names.length <= 1 ? (names[0] ?? '') : names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
  return `Guest feedback and the improvement loop for ${list}. The log starts empty. Add a note only after a guest or a host walkthrough actually said it. This desk does not invent reviews or star scores.`;
}

export function reviewRefusalMessage(reason: ReviewRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'amenity') return 'That note names a feature this house listing does not publish.';
  if (reason === 'missing') return 'That improvement is not on this desk.';
  if (reason === 'terminal') return 'This improvement is already verified.';
  return 'Check the house, the theme, the dates, and the feedback note.';
}

function cloneAction(action: ReviewAction): ReviewAction {
  return { ...action };
}

function safeId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]{0,78}$/.test(id) ? id : null;
}

function slug(text: string): string {
  const base = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return base || 'note';
}

function mintId(actions: readonly ReviewAction[], house: ReviewHouseId, theme: ReviewThemeId, summary: string): string {
  const root = `${house}-${theme.replace(/_/g, '-')}-${slug(summary)}`.replace(/-+$/g, '').slice(0, 60);
  const base = root || `${house}-note`;
  if (!actions.some((action) => action.id === base)) return base;
  let n = 2;
  while (actions.some((action) => action.id === `${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

function cleanField(raw: string): string {
  return scrubReviewText(raw);
}

function parseAction(value: unknown): ReviewAction | null {
  if (!isRecord(value) || !isHouse(value.house) || !isTheme(value.theme) || !isSource(value.source)) return null;
  if (!isPriority(value.priority) || !isStatus(value.status)) return null;
  const id = safeId(value.id);
  const loggedDateIso = typeof value.loggedDateIso === 'string' ? value.loggedDateIso.trim() : '';
  if (!id || !isIsoDate(loggedDateIso)) return null;
  const feedbackSummary = cleanField(typeof value.feedbackSummary === 'string' ? value.feedbackSummary : '').slice(0, FEEDBACK_MAX);
  const actionPlan = cleanField(typeof value.actionPlan === 'string' ? value.actionPlan : '').slice(0, PLAN_MAX);
  if (!usable(feedbackSummary)) return null;
  if (!reviewTextFitsHouse(value.house, feedbackSummary) || !reviewTextFitsHouse(value.house, actionPlan)) return null;
  const open = isOpenReviewStatus(value.status);
  const completedRaw = value.completedDateIso;
  const completedDateIso = typeof completedRaw === 'string' && isIsoDate(completedRaw.trim()) ? completedRaw.trim() : null;
  if (!open && completedDateIso && completedDateIso < loggedDateIso) return null;
  return {
    id,
    house: value.house,
    theme: value.theme,
    source: value.source,
    priority: value.priority,
    status: value.status,
    feedbackSummary,
    actionPlan,
    loggedDateIso,
    completedDateIso: open ? null : completedDateIso,
  };
}

function capActions(actions: ReviewAction[]): ReviewAction[] {
  if (actions.length <= MAX_ACTIONS) return actions;
  const lindon = actions.filter((action) => action.house === 'lindon');
  const rest = actions.filter((action) => action.house !== 'lindon');
  const room = Math.max(0, MAX_ACTIONS - lindon.length);
  return [...rest.slice(0, room), ...lindon].slice(0, MAX_ACTIONS);
}

export function sanitizeReviewLog(input: unknown): ReviewActionLog {
  const raw = isRecord(input) && Array.isArray(input.actions) ? input.actions : Array.isArray(input) ? input : [];
  const map = new Map<string, ReviewAction>();
  for (const entry of raw) {
    const action = parseAction(entry);
    if (action) map.set(action.id, action);
  }
  return { version: REVIEW_ACTION_LOG_VERSION, actions: capActions([...map.values()].map(cloneAction)) };
}

export function projectReviewLog(log: ReviewActionLog, opts?: { hideLindon?: boolean }): ReviewActionLog {
  const clean = sanitizeReviewLog(log);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: REVIEW_ACTION_LOG_VERSION,
    actions: clean.actions.filter((action) => action.house !== 'lindon').map(cloneAction),
  };
}

function selectedHouse(query: ReviewQuery): ReviewHouseId | 'all' | 'none' {
  if (query.hideLindon === true && query.house === 'lindon') return 'none';
  if (!query.house || query.house === 'all') return 'all';
  return isHouse(query.house) ? query.house : 'all';
}

function selectedTheme(query: ReviewQuery): ReviewThemeId | 'all' {
  if (!query.theme || query.theme === 'all') return 'all';
  return isTheme(query.theme) ? query.theme : 'all';
}

function selectedStatus(query: ReviewQuery): ReviewStatusId | 'all' {
  if (!query.status || query.status === 'all') return 'all';
  return isStatus(query.status) ? query.status : 'all';
}

function selectedPriority(query: ReviewQuery): ReviewPriorityId | 'all' {
  if (!query.priority || query.priority === 'all') return 'all';
  return isPriority(query.priority) ? query.priority : 'all';
}

function compareActions(a: ReviewAction, b: ReviewAction): number {
  const statusDelta = STATUS_RANK[a.status] - STATUS_RANK[b.status];
  if (statusDelta !== 0) return statusDelta;
  const priorityDelta = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (priorityDelta !== 0) return priorityDelta;
  if (a.loggedDateIso !== b.loggedDateIso) return a.loggedDateIso < b.loggedDateIso ? 1 : -1;
  const houseDelta = HOUSE_INDEX[a.house] - HOUSE_INDEX[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.id.localeCompare(b.id);
}

export function selectReviewActions(log: ReviewActionLog, query: ReviewQuery = {}): ReviewAction[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  const theme = selectedTheme(query);
  const status = selectedStatus(query);
  const priority = selectedPriority(query);
  return projectReviewLog(log, { hideLindon: query.hideLindon === true })
    .actions.filter((action) => {
      if (house !== 'all' && action.house !== house) return false;
      if (theme !== 'all' && action.theme !== theme) return false;
      if (status !== 'all' && action.status !== status) return false;
      if (priority !== 'all' && action.priority !== priority) return false;
      return true;
    })
    .sort(compareActions)
    .map(cloneAction);
}

function summarize(actions: readonly ReviewAction[]): ReviewAnalytics {
  let openCount = 0;
  let highPriorityOpenCount = 0;
  let completedVerifiedCount = 0;
  const buckets = new Map<ReviewThemeId, { open: number; high: number }>();
  for (const theme of REVIEW_THEMES) buckets.set(theme, { open: 0, high: 0 });
  for (const action of actions) {
    if (isOpenReviewStatus(action.status)) {
      openCount += 1;
      const bucket = buckets.get(action.theme);
      if (!bucket) continue;
      bucket.open += 1;
      if (action.priority === 'high') {
        highPriorityOpenCount += 1;
        bucket.high += 1;
      }
    } else if (action.status === 'completed' || action.status === 'verified') {
      completedVerifiedCount += 1;
    }
  }
  const hotspots = REVIEW_THEMES.map((theme) => {
    const bucket = buckets.get(theme) ?? { open: 0, high: 0 };
    return {
      theme,
      label: THEME_LABEL[theme],
      openCount: bucket.open,
      highPriorityOpenCount: bucket.high,
      rank: 0,
    };
  })
    .sort((a, b) => {
      if (b.openCount !== a.openCount) return b.openCount - a.openCount;
      return REVIEW_THEMES.indexOf(a.theme) - REVIEW_THEMES.indexOf(b.theme);
    })
    .map((spot, index) => ({ ...spot, rank: index + 1 }));
  return { openCount, highPriorityOpenCount, completedVerifiedCount, hotspots };
}

/** Counts and theme ranks for visible houses. Status, theme, and priority filters do not change the rank. */
export function reviewAnalytics(log: ReviewActionLog, query: ReviewQuery = {}): ReviewAnalytics {
  return summarize(selectReviewActions(log, { hideLindon: query.hideLindon, house: query.house }));
}

export function themeHotspots(log: ReviewActionLog, query: ReviewQuery = {}): ThemeHotspot[] {
  return reviewAnalytics(log, query).hotspots;
}

function presentAction(action: ReviewAction): ReviewActionView {
  return {
    ...cloneAction(action),
    houseLabel: HOUSE_LABEL[action.house],
    pill: HOUSE_PILL[action.house],
    themeLabel: THEME_LABEL[action.theme],
    sourceLabel: SOURCE_LABEL[action.source],
    priorityLabel: PRIORITY_LABEL[action.priority],
    statusLabel: STATUS_LABEL[action.status],
    grounds: houseImprovementGrounds(action.house),
    open: isOpenReviewStatus(action.status),
    nextStatus: nextReviewStatus(action.status),
  };
}

export function presentReviewDesk(log: ReviewActionLog, query: ReviewQuery = {}): { actions: ReviewActionView[]; analytics: ReviewAnalytics } {
  return {
    actions: selectReviewActions(log, query).map(presentAction),
    analytics: reviewAnalytics(log, query),
  };
}

function fail(log: ReviewActionLog, reason: ReviewRefusal, opts?: ReviewWriteOptions): ReviewWriteResult {
  return { ok: false, reason, log: projectReviewLog(log, opts) };
}

function resolveLogged(value: string | undefined, existing: string | undefined, todayIso: string | undefined): string | 'invalid' {
  if (value === undefined) {
    if (existing) return existing;
    if (todayIso && isIsoDate(todayIso)) return todayIso;
    return 'invalid';
  }
  const trimmed = value.trim();
  return isIsoDate(trimmed) ? trimmed : 'invalid';
}

function resolveCompleted(
  status: ReviewStatusId,
  draftDate: string | null | undefined,
  existing: ReviewAction | undefined,
  loggedOn: string,
  todayIso: string | undefined,
): string | null | 'invalid' {
  if (isOpenReviewStatus(status)) return null;
  let date: string | null;
  if (draftDate === undefined) {
    if (existing?.completedDateIso && (existing.status === 'completed' || existing.status === 'verified')) date = existing.completedDateIso;
    else if (todayIso && isIsoDate(todayIso)) date = todayIso;
    else return 'invalid';
  } else if (draftDate === null || draftDate.trim() === '') {
    if (todayIso && isIsoDate(todayIso)) date = todayIso;
    else return 'invalid';
  } else if (isIsoDate(draftDate.trim())) {
    date = draftDate.trim();
  } else {
    return 'invalid';
  }
  if (date < loggedOn) return 'invalid';
  return date;
}

function resolveText(value: string | undefined, existing: string | undefined, max: number): string {
  if (value === undefined) return (existing ?? '').slice(0, max);
  return cleanField(value).slice(0, max);
}

export function upsertReviewAction(log: ReviewActionLog, draft: ReviewActionDraft, opts?: ReviewWriteOptions): ReviewWriteResult {
  const clean = sanitizeReviewLog(log);
  if (!isHouse(draft.house) || !isTheme(draft.theme) || !isSource(draft.source)) return fail(clean, 'invalid', opts);
  const requestedId = draft.id && draft.id.trim() ? safeId(draft.id) : null;
  if (draft.id && draft.id.trim() && !requestedId) return fail(clean, 'invalid', opts);
  const existing = requestedId ? clean.actions.find((action) => action.id === requestedId) : undefined;
  if (requestedId && !existing) return fail(clean, 'missing', opts);
  if (opts?.hideLindon === true && (draft.house === 'lindon' || existing?.house === 'lindon')) return fail(clean, 'hidden', opts);
  const priority = draft.priority === undefined ? (existing?.priority ?? 'medium') : draft.priority;
  const status = draft.status === undefined ? (existing?.status ?? 'logged') : draft.status;
  if (!isPriority(priority) || !isStatus(status)) return fail(clean, 'invalid', opts);
  const feedbackSummary = resolveText(draft.feedbackSummary, existing?.feedbackSummary, FEEDBACK_MAX);
  const actionPlan = resolveText(draft.actionPlan, existing?.actionPlan, PLAN_MAX);
  if (!reviewTextFitsHouse(draft.house, draft.feedbackSummary ?? feedbackSummary) || !reviewTextFitsHouse(draft.house, draft.actionPlan ?? actionPlan)) {
    return fail(clean, 'amenity', opts);
  }
  if (!usable(feedbackSummary)) return fail(clean, 'invalid', opts);
  const loggedDateIso = resolveLogged(draft.loggedDateIso, existing?.loggedDateIso, opts?.todayIso);
  if (loggedDateIso === 'invalid') return fail(clean, 'invalid', opts);
  const completedDateIso = resolveCompleted(status, draft.completedDateIso, existing, loggedDateIso, opts?.todayIso);
  if (completedDateIso === 'invalid') return fail(clean, 'invalid', opts);
  const item: ReviewAction = {
    id: existing?.id ?? mintId(clean.actions, draft.house, draft.theme, feedbackSummary),
    house: draft.house,
    theme: draft.theme,
    source: draft.source,
    priority,
    status,
    feedbackSummary,
    actionPlan,
    loggedDateIso,
    completedDateIso,
  };
  const actions = existing ? clean.actions.map((row) => (row.id === item.id ? item : row)) : [...clean.actions, item];
  return { ok: true, item: cloneAction(item), log: projectReviewLog({ version: REVIEW_ACTION_LOG_VERSION, actions }, opts) };
}

export function advanceReviewStatus(log: ReviewActionLog, id: string, opts?: ReviewWriteOptions): ReviewWriteResult {
  const clean = sanitizeReviewLog(log);
  const safe = safeId(id);
  const existing = safe ? clean.actions.find((action) => action.id === safe) : undefined;
  if (!existing) return fail(clean, 'missing', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const next = nextReviewStatus(existing.status);
  if (!next) return fail(clean, 'terminal', opts);
  const completedDateIso = next === 'completed' ? (opts?.todayIso ?? null) : next === 'verified' ? existing.completedDateIso : null;
  return upsertReviewAction(
    clean,
    {
      id: existing.id,
      house: existing.house,
      theme: existing.theme,
      source: existing.source,
      priority: existing.priority,
      status: next,
      feedbackSummary: existing.feedbackSummary,
      actionPlan: existing.actionPlan,
      loggedDateIso: existing.loggedDateIso,
      completedDateIso,
    },
    opts,
  );
}

export function deleteReviewAction(log: ReviewActionLog, id: string, opts?: ReviewWriteOptions): ReviewDeleteResult {
  const clean = sanitizeReviewLog(log);
  const safe = safeId(id);
  const existing = safe ? clean.actions.find((action) => action.id === safe) : undefined;
  if (!existing) return { ok: false, reason: 'missing', log: projectReviewLog(clean, opts) };
  if (opts?.hideLindon === true && existing.house === 'lindon') {
    return { ok: false, reason: 'hidden', log: projectReviewLog(clean, opts) };
  }
  return {
    ok: true,
    log: projectReviewLog(
      { version: REVIEW_ACTION_LOG_VERSION, actions: clean.actions.filter((action) => action.id !== existing.id) },
      opts,
    ),
  };
}

function housesInScope(query: ReviewQuery): ReviewHouseId[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  if (house === 'all') return visibleReviewHouses(query.hideLindon === true);
  return [house];
}

function formatNames(names: readonly string[]): string {
  if (names.length === 0) return 'none';
  if (names.length === 1) return names[0] ?? 'none';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

function seal(lines: readonly string[]): string {
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

export function improvementActionBrief(log: ReviewActionLog, query: ReviewQuery = {}): string {
  const house = selectedHouse(query);
  if (house === 'none') {
    return seal(['Utah Mountain Luxury', 'Owner Property-Improvement Action Brief', '', 'That house is not on this desk.']);
  }
  const todayIso = query.todayIso && isIsoDate(query.todayIso) ? query.todayIso : '';
  const analytics = reviewAnalytics(log, query);
  const actions = selectReviewActions(log, query);
  const houses = housesInScope(query);
  const lines = [
    'Utah Mountain Luxury',
    'Owner Property-Improvement Action Brief',
    '',
    `As of: ${todayIso || 'not recorded'}`,
    `Houses: ${formatNames(houses.map((id) => HOUSE_LABEL[id]))}`,
    `Open: ${analytics.openCount}`,
    `High-priority open: ${analytics.highPriorityOpenCount}`,
    `Completed or verified: ${analytics.completedVerifiedCount}`,
    '',
    'Theme hotspot ranking',
    ...analytics.hotspots.map((spot) => {
      const high = spot.highPriorityOpenCount > 0 ? `, ${spot.highPriorityOpenCount} high` : '';
      return `${spot.rank}. ${spot.label} — ${spot.openCount} open${high}`;
    }),
    '',
    'Published house bounds',
    ...houses.map((id) => `${HOUSE_LABEL[id]}: ${houseImprovementGrounds(id)}.`),
    '',
    'Improvements in this view',
  ];
  if (actions.length === 0) lines.push('None yet. The log starts empty.');
  else {
    for (const action of actions) {
      lines.push(
        `${HOUSE_LABEL[action.house]} · ${THEME_LABEL[action.theme]} · ${PRIORITY_LABEL[action.priority]} · ${STATUS_LABEL[action.status]}`,
        `Logged: ${action.loggedDateIso}`,
        `Completed: ${action.completedDateIso ?? 'not recorded'}`,
        `Source: ${SOURCE_LABEL[action.source]}`,
        `Feedback: ${action.feedbackSummary}`,
        `Plan: ${action.actionPlan || 'not recorded'}`,
        '',
      );
    }
  }
  lines.push('This brief lists only what was entered here. It is not a guest review and it has no star score.');
  return seal(lines);
}

export function escapeReviewCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function reviewActionsCsv(log: ReviewActionLog, query: ReviewQuery = {}): string {
  const header = [
    'id',
    'house',
    'theme',
    'source',
    'priority',
    'status',
    'feedback_summary',
    'action_plan',
    'logged_date',
    'completed_date',
  ];
  const lines = [header.join(',')];
  for (const action of selectReviewActions(log, query)) {
    const row = [
      action.id,
      action.house,
      action.theme,
      action.source,
      action.priority,
      action.status,
      action.feedbackSummary,
      action.actionPlan,
      action.loggedDateIso,
      action.completedDateIso ?? '',
    ];
    lines.push(row.map((cell) => escapeReviewCsvCell(cell)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function reviewActionsJson(log: ReviewActionLog, query: ReviewQuery = {}): string {
  const todayIso = query.todayIso && isIsoDate(query.todayIso) ? query.todayIso : '';
  const house = selectedHouse(query);
  const desk = presentReviewDesk(log, query);
  const houses = housesInScope(query);
  const body = {
    version: REVIEW_ACTION_LOG_VERSION,
    asOf: todayIso || null,
    hideLindon: query.hideLindon === true,
    house: house === 'none' ? 'all' : house,
    theme: selectedTheme(query),
    status: selectedStatus(query),
    priority: selectedPriority(query),
    analytics: desk.analytics,
    bounds: houses.map((id) => ({
      house: id,
      label: HOUSE_LABEL[id],
      grounds: houseImprovementGrounds(id),
    })),
    actions: desk.actions.map((action) => ({
      id: action.id,
      house: action.house,
      houseLabel: action.houseLabel,
      theme: action.theme,
      themeLabel: action.themeLabel,
      source: action.source,
      sourceLabel: action.sourceLabel,
      priority: action.priority,
      priorityLabel: action.priorityLabel,
      status: action.status,
      statusLabel: action.statusLabel,
      feedbackSummary: action.feedbackSummary,
      actionPlan: action.actionPlan,
      loggedDateIso: action.loggedDateIso,
      completedDateIso: action.completedDateIso,
      open: action.open,
    })),
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

function readRaw(store: ReviewActionStore): string | null {
  try {
    const value = store.getItem(REVIEW_ACTION_STORAGE_KEY);
    return typeof value === 'string' ? value : null;
  } catch {
    return null;
  }
}

function envelopeActions(raw: string | null): unknown[] | null {
  if (raw == null) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (isRecord(parsed) && Array.isArray(parsed.actions)) return parsed.actions;
    return null;
  } catch {
    return null;
  }
}

function isLindonRow(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && value.house === 'lindon';
}

export function loadReviewActions(store: ReviewActionStore, opts?: { hideLindon?: boolean }): ReviewActionLog {
  const actions = envelopeActions(readRaw(store));
  if (actions == null) return emptyReviewLog();
  return projectReviewLog(sanitizeReviewLog({ version: REVIEW_ACTION_LOG_VERSION, actions }), opts);
}

export function saveReviewActions(store: ReviewActionStore, log: ReviewActionLog, opts?: { hideLindon?: boolean }): void {
  try {
    const clean = sanitizeReviewLog(log);
    let actions: unknown[];
    if (opts?.hideLindon === true) {
      const previous = envelopeActions(readRaw(store)) ?? [];
      const hidden = previous.filter(isLindonRow);
      const hiddenIds = new Set(hidden.map((row) => (typeof row.id === 'string' ? row.id.trim().toLowerCase() : '')));
      const shown = projectReviewLog(clean, { hideLindon: true }).actions.filter((action) => !hiddenIds.has(action.id));
      actions = [...shown, ...hidden];
    } else {
      actions = clean.actions;
    }
    store.setItem(REVIEW_ACTION_STORAGE_KEY, JSON.stringify({ version: REVIEW_ACTION_LOG_VERSION, actions }));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}
