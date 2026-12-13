/**
 * Owner property damage, resolution, and insurance evidence packets.
 *
 * The case list starts empty. Nothing here invents a guest, a claim, or a repair price.
 * Hot tub and sauna rows follow the published house text: River has a hot tub and a barrel
 * sauna, the Ranch has a hot tub under the pergola, and Lindon has neither.
 *
 * A partner session passes `hideLindon`. Those saves leave Lindon cases on disk under
 * `uml-damage-evidence-v1` and omit them from counts, packets, and exports.
 */
import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';

export const DAMAGE_EVIDENCE_STORAGE_KEY = 'uml-damage-evidence-v1';
export const DAMAGE_LOG_VERSION = 1;

export const DAMAGE_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type DamageHouseId = (typeof DAMAGE_HOUSES)[number];

export const DAMAGE_CATEGORIES = [
  'interior_furnishings',
  'appliance_utility',
  'spa_sauna_hot_tub',
  'exterior_grounds',
  'linens_missing',
  'excess_cleaning',
] as const;
export type DamageCategoryId = (typeof DAMAGE_CATEGORIES)[number];

export const DAMAGE_CHANNELS = ['direct', 'airbnb', 'vrbo', 'owner_wear'] as const;
export type DamageChannelId = (typeof DAMAGE_CHANNELS)[number];

export const DAMAGE_STATUSES = ['documenting', 'awaiting_quote', 'submitted', 'resolved'] as const;
export type DamageStatusId = (typeof DAMAGE_STATUSES)[number];

export const EVIDENCE_STEPS = [
  'before_turnover_baseline',
  'after_wide_and_closeup',
  'vendor_quote_or_invoice',
  'guest_notice_logged',
] as const;
export type EvidenceStepId = (typeof EVIDENCE_STEPS)[number];

export const HOUSE_LABEL: Record<DamageHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<DamageHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const CHANNEL_LABEL: Record<DamageChannelId, string> = {
  direct: 'Direct',
  airbnb: 'Airbnb',
  vrbo: 'Vrbo',
  owner_wear: 'Owner wear',
};

export const STATUS_LABEL: Record<DamageStatusId, string> = {
  documenting: 'Documenting',
  awaiting_quote: 'Awaiting quote',
  submitted: 'Submitted',
  resolved: 'Resolved',
};

export const EVIDENCE_STEP_LABEL: Record<EvidenceStepId, string> = {
  before_turnover_baseline: 'Before-turnover baseline',
  after_wide_and_closeup: 'Wide shot and close-up',
  vendor_quote_or_invoice: 'Vendor quote or invoice',
  guest_notice_logged: 'Guest notice logged',
};

export const EVIDENCE_STEP_HINT: Record<EvidenceStepId, string> = {
  before_turnover_baseline: 'Timestamped proof from the pre-stay turnover.',
  after_wide_and_closeup: 'A wide photo of the room and a close-up of the damage.',
  vendor_quote_or_invoice: 'A written local repair estimate or a replacement receipt.',
  guest_notice_logged: 'A calm written notice sent promptly.',
};

const CATEGORY_LABEL: Record<Exclude<DamageCategoryId, 'spa_sauna_hot_tub'>, string> = {
  interior_furnishings: 'Interior furnishings',
  appliance_utility: 'Appliance or utility',
  exterior_grounds: 'Exterior and grounds',
  linens_missing: 'Missing linens',
  excess_cleaning: 'Excess cleaning',
};

const CATEGORY_SCOPE: Record<Exclude<DamageCategoryId, 'spa_sauna_hot_tub'>, string> = {
  interior_furnishings: 'Furniture, art, or other indoor furnishings.',
  appliance_utility: 'An appliance or a house utility.',
  exterior_grounds: 'The exterior, yard, or grounds.',
  linens_missing: 'Linens or towels missing after a stay.',
  excess_cleaning: 'Cleaning beyond a normal turnover.',
};

export type EvidenceChecks = Record<EvidenceStepId, boolean>;

export type DamageCase = {
  id: string;
  house: DamageHouseId;
  category: DamageCategoryId;
  channel: DamageChannelId;
  status: DamageStatusId;
  title: string;
  notes: string;
  guestLabel: string;
  openedOn: string;
  nextCheckInOn: string | null;
  checks: EvidenceChecks;
  estimatedRepairUsd: number | null;
};

export type DamageLog = {
  version: typeof DAMAGE_LOG_VERSION;
  cases: DamageCase[];
};

export type FilingUrgency = 'none' | 'check_window' | 'before_next_check_in';

export type DamageQuery = {
  hideLindon?: boolean;
  house?: DamageHouseId | 'all';
  status?: DamageStatusId | 'all';
  todayIso?: string;
};

export type DamageTotals = {
  cases: number;
  documenting: number;
  awaiting_quote: number;
  submitted: number;
  resolved: number;
  recordedCount: number;
  recordedUsd: number | null;
  pendingQuotes: number;
  ready: number;
  beforeNextCheckIn: number;
};

export type DamageCaseView = DamageCase & {
  houseLabel: string;
  pill: string;
  categoryText: string;
  channelText: string;
  statusText: string;
  grounds: string;
  score: number;
  quote: string;
  urgency: FilingUrgency;
  guidance: string;
};

export type DamageDraft = {
  id?: string;
  house: DamageHouseId;
  category: DamageCategoryId;
  channel: DamageChannelId;
  status?: DamageStatusId;
  title: string;
  notes?: string;
  guestLabel?: string;
  openedOn?: string;
  nextCheckInOn?: string | null;
  checks?: Partial<EvidenceChecks>;
  estimatedRepairUsd?: number | string | null;
};

export type DamageRefusal = 'hidden' | 'amenity' | 'invalid' | 'missing';

export type DamageWriteOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type DamageWriteResult =
  | { ok: true; log: DamageLog; item: DamageCase }
  | { ok: false; reason: DamageRefusal; log: DamageLog };

export type DamageDeleteResult =
  | { ok: true; log: DamageLog }
  | { ok: false; reason: 'hidden' | 'missing'; log: DamageLog };

export type DamageCopyResult = { ok: true; text: string } | { ok: false; reason: 'hidden' | 'missing'; text: '' };

const MAX_CASES = 300;
const MAX_REPAIR_USD = 10_000_000;
const TITLE_MAX = 140;
const NOTES_MAX = 1200;
const GUEST_MAX = 80;

const HOUSE_INDEX: Record<DamageHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const STATUS_RANK: Record<DamageStatusId, number> = {
  documenting: 0,
  awaiting_quote: 1,
  submitted: 2,
  resolved: 3,
};

type AmenityFlags = { hotTub: boolean; sauna: boolean };

function isHouse(value: unknown): value is DamageHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isCategory(value: unknown): value is DamageCategoryId {
  return (
    value === 'interior_furnishings' ||
    value === 'appliance_utility' ||
    value === 'spa_sauna_hot_tub' ||
    value === 'exterior_grounds' ||
    value === 'linens_missing' ||
    value === 'excess_cleaning'
  );
}

function isChannel(value: unknown): value is DamageChannelId {
  return value === 'direct' || value === 'airbnb' || value === 'vrbo' || value === 'owner_wear';
}

function isStatus(value: unknown): value is DamageStatusId {
  return value === 'documenting' || value === 'awaiting_quote' || value === 'submitted' || value === 'resolved';
}

function isStep(value: unknown): value is EvidenceStepId {
  return (
    value === 'before_turnover_baseline' ||
    value === 'after_wide_and_closeup' ||
    value === 'vendor_quote_or_invoice' ||
    value === 'guest_notice_logged'
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Published listing and stay-guide text. City names in the arrival line are not amenities. */
function publishedBlob(house: DamageHouseId): string {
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

function amenityFlags(house: DamageHouseId): AmenityFlags {
  const blob = publishedBlob(house);
  return { hotTub: /\bhot tub\b/.test(blob), sauna: /\bsauna\b/.test(blob) };
}

const PUBLISHED: Record<DamageHouseId, AmenityFlags> = {
  river: amenityFlags('river'),
  ranch: amenityFlags('ranch'),
  lindon: amenityFlags('lindon'),
};

export function publishesHotTub(house: DamageHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].hotTub;
}

export function publishesSauna(house: DamageHouseId): boolean {
  return isHouse(house) && PUBLISHED[house].sauna;
}

export function categoryApplies(house: DamageHouseId, category: DamageCategoryId): boolean {
  if (!isHouse(house) || !isCategory(category)) return false;
  if (category === 'spa_sauna_hot_tub') return PUBLISHED[house].hotTub || PUBLISHED[house].sauna;
  return true;
}

export function visibleDamageHouses(hideLindon = false): DamageHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...DAMAGE_HOUSES];
}

export function categoriesForHouse(house: DamageHouseId): DamageCategoryId[] {
  if (!isHouse(house)) return [];
  return DAMAGE_CATEGORIES.filter((category) => categoryApplies(house, category));
}

function publishedSpaItems(house: DamageHouseId): string[] {
  if (!isHouse(house)) return [];
  return houseProfile(house).amenityGroups.flatMap((group) => group.items).filter((item) => {
    const lower = item.toLowerCase();
    const tub = /\bhot tub\b/.test(lower);
    const sauna = /\bsauna\b/.test(lower);
    if (!tub && !sauna) return false;
    if (tub && !publishesHotTub(house)) return false;
    if (sauna && !publishesSauna(house)) return false;
    return true;
  });
}

function spaLabel(house: DamageHouseId): string {
  if (!categoryApplies(house, 'spa_sauna_hot_tub')) return '';
  if (publishesHotTub(house) && publishesSauna(house)) return 'Hot tub and barrel sauna';
  const items = publishedSpaItems(house);
  if (items.length > 0) return items.join('. ');
  if (publishesHotTub(house)) return 'Hot tub';
  if (publishesSauna(house)) return 'Barrel sauna';
  return '';
}

export function categoryLabel(house: DamageHouseId, category: DamageCategoryId): string {
  if (!categoryApplies(house, category)) return '';
  if (category === 'spa_sauna_hot_tub') return spaLabel(house);
  return CATEGORY_LABEL[category];
}

export function categoryGrounds(house: DamageHouseId, category: DamageCategoryId): string {
  if (!categoryApplies(house, category)) return '';
  if (category === 'spa_sauna_hot_tub') return publishedSpaItems(house).join('. ');
  return CATEGORY_SCOPE[category];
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
    /\b(?:\+?1[-.\s]?)?\(?(?:801|435)\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\b(?:801|435)\d{7}\b/g,
    /\b\d{3}[.\s-]\d{2}[.\s-]\d{4}\b/g,
    /\b(?:\d{4}[ -]){3}\d{4}\b/g,
    /\b\d{4}[ -]\d{6}[ -]\d{5}\b/g,
    /\b\d{13,19}\b/g,
    /\b(?:account|acct\.?|routing|iban|card)(?:\s*(?:number|no\.?|#))?\s*[:#-]?\s*\d[\d -]{4,}\d/gi,
    /\b(?:door|lock|gate|entry|lockbox|garage|keypad)\s*codes?\s*(?:is|of|:|=)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{2,20}/gi,
    /\b(?:wi-?fi|wifi|wireless)(?:\s+\S+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
  ];
  let next = raw;
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    next = next.replace(pattern, ' [removed] ');
  }
  return next;
}

function stripUnpublishedAmenity(house: DamageHouseId, text: string): string {
  if (publishesHotTub(house) && publishesSauna(house)) return text;
  let next = text;
  if (!publishesSauna(house)) {
    next = next.replace(/\bbarrel\s+saunas?\b/gi, ' ');
    next = next.replace(/\bsaunas?\b/gi, ' ');
  }
  if (!publishesHotTub(house)) next = next.replace(/\bhot\s+tubs?\b/gi, ' ');
  return next;
}

export function scrubDamageText(raw: string, house?: DamageHouseId): string {
  if (typeof raw !== 'string') return '';
  const secrets = stripSecrets(raw);
  const amenity = house && isHouse(house) ? stripUnpublishedAmenity(house, secrets) : secrets;
  return tidy(amenity);
}

function cleanField(raw: unknown, house: DamageHouseId, max: number): string {
  if (typeof raw !== 'string') return '';
  return scrubDamageText(raw, house).slice(0, max);
}

function usableTitle(text: string): boolean {
  const body = text.replace(/\[removed\]/g, '').trim();
  return body.length >= 2 && /[\p{L}\p{N}]/u.test(body);
}

function blankGuest(text: string): string {
  return text.replace(/\[removed\]/g, '').trim() ? text : '';
}

export function emptyEvidenceChecks(): EvidenceChecks {
  return {
    before_turnover_baseline: false,
    after_wide_and_closeup: false,
    vendor_quote_or_invoice: false,
    guest_notice_logged: false,
  };
}

export function evidenceScore(checks: EvidenceChecks): number {
  return EVIDENCE_STEPS.reduce((sum, step) => sum + (checks[step] === true ? 1 : 0), 0);
}

export function parseEstimate(value: unknown): number | null | 'invalid' {
  if (value == null) return null;
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 0 || value > MAX_REPAIR_USD) return 'invalid';
    return value;
  }
  if (typeof value !== 'string') return 'invalid';
  const trimmed = value.trim();
  if (!trimmed || /^(?:quote\s+pending|pending)$/i.test(trimmed)) return null;
  const normalized = trimmed.replace(/[$,\s]/g, '');
  if (!/^\d+$/.test(normalized)) return 'invalid';
  const amount = Number(normalized);
  if (!Number.isSafeInteger(amount) || amount > MAX_REPAIR_USD) return 'invalid';
  return amount;
}

function grouped(amount: number): string {
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function quoteLabel(usd: number | null): string {
  if (usd == null) return 'Quote pending';
  return `$${grouped(usd)}`;
}

export function emptyDamageLog(): DamageLog {
  return { version: DAMAGE_LOG_VERSION, cases: [] };
}

export function damageDeskLead(hideLindon = false): string {
  const names = visibleDamageHouses(hideLindon).map((house) => HOUSE_LABEL[house]);
  const list = names.length <= 1 ? (names[0] ?? '') : names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
  return `Damage and insurance evidence for ${list}. The list starts empty. Add a case only after you have seen the damage.`;
}

export function damageRefusalMessage(reason: DamageRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'amenity') return 'Choose a category this house listing publishes.';
  if (reason === 'missing') return 'That case is not on this desk.';
  return 'Check the title, the dates, and the quote. Use whole dollars, or leave the quote blank.';
}

function cloneCase(item: DamageCase): DamageCase {
  return { ...item, checks: { ...item.checks } };
}

function safeId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]{0,78}$/.test(id) ? id : null;
}

function slug(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || 'case';
}

function mintId(cases: readonly DamageCase[], house: DamageHouseId, title: string): string {
  const root = `${house}-${slug(title)}`;
  if (!cases.some((item) => item.id === root)) return root;
  let n = 2;
  while (cases.some((item) => item.id === `${root}-${n}`)) n += 1;
  return `${root}-${n}`;
}

function readChecks(value: unknown): EvidenceChecks {
  const checks = emptyEvidenceChecks();
  if (!isRecord(value)) return checks;
  for (const step of EVIDENCE_STEPS) {
    checks[step] = value[step] === true;
  }
  return checks;
}

function parseCase(value: unknown): DamageCase | null {
  if (!isRecord(value) || !isHouse(value.house) || !isCategory(value.category) || !isChannel(value.channel)) return null;
  if (!categoryApplies(value.house, value.category) || !isStatus(value.status)) return null;
  const id = safeId(value.id);
  const openedOn = typeof value.openedOn === 'string' ? value.openedOn.trim() : '';
  if (!id || !isIsoDate(openedOn)) return null;
  const title = cleanField(value.title, value.house, TITLE_MAX);
  if (!usableTitle(title)) return null;
  const nextRaw = value.nextCheckInOn;
  const nextCheckInOn = typeof nextRaw === 'string' && isIsoDate(nextRaw.trim()) ? nextRaw.trim() : null;
  const estimate = parseEstimate(value.estimatedRepairUsd);
  return {
    id,
    house: value.house,
    category: value.category,
    channel: value.channel,
    status: value.status,
    title,
    notes: cleanField(value.notes, value.house, NOTES_MAX),
    guestLabel: blankGuest(cleanField(value.guestLabel, value.house, GUEST_MAX)),
    openedOn,
    nextCheckInOn,
    checks: readChecks(value.checks),
    estimatedRepairUsd: estimate === 'invalid' ? null : estimate,
  };
}

function capCases(cases: DamageCase[]): DamageCase[] {
  if (cases.length <= MAX_CASES) return cases;
  const lindon = cases.filter((item) => item.house === 'lindon');
  const rest = cases.filter((item) => item.house !== 'lindon');
  const room = Math.max(0, MAX_CASES - lindon.length);
  return [...rest.slice(0, room), ...lindon].slice(0, MAX_CASES);
}

export function sanitizeDamageLog(input: DamageLog | null | undefined): DamageLog {
  const map = new Map<string, DamageCase>();
  const raw = Array.isArray(input?.cases) ? input.cases : [];
  for (const entry of raw) {
    const item = parseCase(entry);
    if (item) map.set(item.id, item);
  }
  return { version: DAMAGE_LOG_VERSION, cases: capCases([...map.values()].map(cloneCase)) };
}

export function projectDamageLog(log: DamageLog, opts?: { hideLindon?: boolean }): DamageLog {
  const clean = sanitizeDamageLog(log);
  if (opts?.hideLindon !== true) return clean;
  return { version: DAMAGE_LOG_VERSION, cases: clean.cases.filter((item) => item.house !== 'lindon').map(cloneCase) };
}

function platformName(channel: DamageChannelId): string | null {
  if (channel === 'airbnb') return 'Airbnb';
  if (channel === 'vrbo') return 'Vrbo';
  return null;
}

export function filingUrgency(item: DamageCase, todayIso: string): FilingUrgency {
  if (item.status === 'resolved') return 'none';
  if (item.channel !== 'airbnb' && item.channel !== 'vrbo') return 'none';
  if (item.nextCheckInOn && isIsoDate(todayIso) && item.nextCheckInOn >= todayIso) return 'before_next_check_in';
  return 'check_window';
}

export function filingGuidance(item: DamageCase, todayIso: string): string {
  if (item.status === 'resolved') return 'Marked resolved. Keep the packet with the stay file.';
  const platform = platformName(item.channel);
  if (!platform) {
    if (item.channel === 'owner_wear') {
      return 'Owner wear stays on the house file. Check your own records before the next guest checks in.';
    }
    return 'Direct stay. Send the calm note and keep the photos with the quote. Check your own records before the next guest checks in.';
  }
  const lead = `Check the ${platform} claim window promptly before the next guest checks in. This desk does not confirm that a claim is open, and it does not promise a payment.`;
  if (filingUrgency(item, todayIso) === 'before_next_check_in' && item.nextCheckInOn) {
    return `${lead} Next check-in entered on this case: ${item.nextCheckInOn}.`;
  }
  return lead;
}

function compareCases(a: DamageCase, b: DamageCase): number {
  const statusDelta = STATUS_RANK[a.status] - STATUS_RANK[b.status];
  if (statusDelta !== 0) return statusDelta;
  if (a.openedOn !== b.openedOn) return a.openedOn < b.openedOn ? 1 : -1;
  const houseDelta = HOUSE_INDEX[a.house] - HOUSE_INDEX[b.house];
  if (houseDelta !== 0) return houseDelta;
  return a.title.localeCompare(b.title);
}

function selectedHouse(query: DamageQuery): DamageHouseId | 'all' | 'none' {
  if (query.hideLindon === true && query.house === 'lindon') return 'none';
  if (!query.house || query.house === 'all') return 'all';
  if (!isHouse(query.house)) return 'all';
  return query.house;
}

function selectedStatus(query: DamageQuery): DamageStatusId | 'all' {
  if (!query.status || query.status === 'all') return 'all';
  return isStatus(query.status) ? query.status : 'all';
}

export function selectDamageCases(log: DamageLog, query: DamageQuery = {}): DamageCase[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  const status = selectedStatus(query);
  const hidden = query.hideLindon === true;
  return projectDamageLog(log, { hideLindon: hidden })
    .cases.filter((item) => (house === 'all' || item.house === house) && (status === 'all' || item.status === status))
    .sort(compareCases)
    .map(cloneCase);
}

export function damageTotals(cases: readonly DamageCase[], todayIso: string): DamageTotals {
  const totals: DamageTotals = {
    cases: 0,
    documenting: 0,
    awaiting_quote: 0,
    submitted: 0,
    resolved: 0,
    recordedCount: 0,
    recordedUsd: null,
    pendingQuotes: 0,
    ready: 0,
    beforeNextCheckIn: 0,
  };
  let usd = 0;
  for (const item of cases) {
    totals.cases += 1;
    totals[item.status] += 1;
    if (item.estimatedRepairUsd == null) totals.pendingQuotes += 1;
    else {
      totals.recordedCount += 1;
      usd += item.estimatedRepairUsd;
    }
    if (evidenceScore(item.checks) === EVIDENCE_STEPS.length) totals.ready += 1;
    if (filingUrgency(item, todayIso) === 'before_next_check_in') totals.beforeNextCheckIn += 1;
  }
  totals.recordedUsd = totals.recordedCount === 0 ? null : usd;
  return totals;
}

function presentCase(item: DamageCase, todayIso: string): DamageCaseView {
  return {
    ...cloneCase(item),
    houseLabel: HOUSE_LABEL[item.house],
    pill: HOUSE_PILL[item.house],
    categoryText: categoryLabel(item.house, item.category),
    channelText: CHANNEL_LABEL[item.channel],
    statusText: STATUS_LABEL[item.status],
    grounds: categoryGrounds(item.house, item.category),
    score: evidenceScore(item.checks),
    quote: quoteLabel(item.estimatedRepairUsd),
    urgency: filingUrgency(item, todayIso),
    guidance: filingGuidance(item, todayIso),
  };
}

export function presentDamageDesk(log: DamageLog, query: DamageQuery = {}): { cases: DamageCaseView[]; totals: DamageTotals } {
  const todayIso = query.todayIso && isIsoDate(query.todayIso) ? query.todayIso : '';
  const cases = selectDamageCases(log, query).map((item) => presentCase(item, todayIso));
  return { cases, totals: damageTotals(cases, todayIso) };
}

function fail(log: DamageLog, reason: DamageRefusal, opts?: DamageWriteOptions): DamageWriteResult {
  return { ok: false, reason, log: projectDamageLog(log, opts) };
}

function parseOptionalDate(value: string | null | undefined, _existing: string | null | undefined, updating: boolean): string | null | 'invalid' | 'keep' {
  if (value === undefined) return updating ? 'keep' : null;
  if (value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return isIsoDate(trimmed) ? trimmed : 'invalid';
}

function parseOpened(value: string | undefined, existing: string | undefined, todayIso: string | undefined): string | 'invalid' {
  if (value === undefined) {
    if (existing) return existing;
    if (todayIso && isIsoDate(todayIso)) return todayIso;
    return 'invalid';
  }
  const trimmed = value.trim();
  return isIsoDate(trimmed) ? trimmed : 'invalid';
}

function parseStatus(value: DamageStatusId | undefined, existing: DamageStatusId | undefined): DamageStatusId | 'invalid' {
  if (value === undefined) return existing ?? 'documenting';
  return isStatus(value) ? value : 'invalid';
}

function parseDraftChecks(value: Partial<EvidenceChecks> | undefined, base: EvidenceChecks): EvidenceChecks | 'invalid' {
  if (value === undefined) return base;
  const next = { ...base };
  for (const step of EVIDENCE_STEPS) {
    const flag = value[step];
    if (flag == null) continue;
    if (typeof flag !== 'boolean') return 'invalid';
    next[step] = flag;
  }
  return next;
}

export function upsertDamageCase(log: DamageLog, draft: DamageDraft, opts?: DamageWriteOptions): DamageWriteResult {
  const clean = sanitizeDamageLog(log);
  if (!isHouse(draft.house)) return fail(clean, 'invalid', opts);
  const requestedId = draft.id && draft.id.trim() ? safeId(draft.id) : null;
  if (draft.id && draft.id.trim() && !requestedId) return fail(clean, 'invalid', opts);
  const existing = requestedId ? clean.cases.find((item) => item.id === requestedId) : undefined;
  if (requestedId && !existing) return fail(clean, 'missing', opts);
  if (opts?.hideLindon === true && (draft.house === 'lindon' || existing?.house === 'lindon')) return fail(clean, 'hidden', opts);
  if (!isCategory(draft.category) || !isChannel(draft.channel)) return fail(clean, 'invalid', opts);
  if (!categoryApplies(draft.house, draft.category)) return fail(clean, 'amenity', opts);
  const status = parseStatus(draft.status, existing?.status);
  if (status === 'invalid') return fail(clean, 'invalid', opts);
  const title = cleanField(draft.title, draft.house, TITLE_MAX);
  if (!usableTitle(title)) return fail(clean, 'invalid', opts);
  const openedOn = parseOpened(draft.openedOn, existing?.openedOn, opts?.todayIso);
  if (openedOn === 'invalid') return fail(clean, 'invalid', opts);
  const nextCheckIn = parseOptionalDate(draft.nextCheckInOn, existing?.nextCheckInOn, Boolean(existing));
  if (nextCheckIn === 'invalid') return fail(clean, 'invalid', opts);
  const checks = parseDraftChecks(draft.checks, existing?.checks ?? emptyEvidenceChecks());
  if (checks === 'invalid') return fail(clean, 'invalid', opts);
  let estimate: number | null;
  if (draft.estimatedRepairUsd === undefined && existing) estimate = existing.estimatedRepairUsd;
  else {
    const parsed = parseEstimate(draft.estimatedRepairUsd ?? null);
    if (parsed === 'invalid') return fail(clean, 'invalid', opts);
    estimate = parsed;
  }
  const item: DamageCase = {
    id: existing?.id ?? mintId(clean.cases, draft.house, title),
    house: draft.house,
    category: draft.category,
    channel: draft.channel,
    status,
    title,
    notes: cleanField(draft.notes ?? (existing ? existing.notes : ''), draft.house, NOTES_MAX),
    guestLabel: blankGuest(cleanField(draft.guestLabel ?? (existing ? existing.guestLabel : ''), draft.house, GUEST_MAX)),
    openedOn,
    nextCheckInOn: nextCheckIn === 'keep' ? (existing?.nextCheckInOn ?? null) : nextCheckIn,
    checks,
    estimatedRepairUsd: estimate,
  };
  const cases = existing ? clean.cases.map((row) => (row.id === item.id ? item : row)) : [...clean.cases, item];
  return { ok: true, item: cloneCase(item), log: projectDamageLog({ version: DAMAGE_LOG_VERSION, cases }, opts) };
}

export function deleteDamageCase(log: DamageLog, id: string, opts?: DamageWriteOptions): DamageDeleteResult {
  const clean = sanitizeDamageLog(log);
  const safe = safeId(id);
  const existing = safe ? clean.cases.find((item) => item.id === safe) : undefined;
  if (!existing) return { ok: false, reason: 'missing', log: projectDamageLog(clean, opts) };
  if (opts?.hideLindon === true && existing.house === 'lindon') return { ok: false, reason: 'hidden', log: projectDamageLog(clean, opts) };
  return {
    ok: true,
    log: projectDamageLog({ version: DAMAGE_LOG_VERSION, cases: clean.cases.filter((item) => item.id !== existing.id) }, opts),
  };
}

export function setEvidenceCheck(
  log: DamageLog,
  id: string,
  step: EvidenceStepId,
  on: boolean,
  opts?: DamageWriteOptions,
): DamageWriteResult {
  const clean = sanitizeDamageLog(log);
  if (!isStep(step) || typeof on !== 'boolean') return fail(clean, 'invalid', opts);
  const safe = safeId(id);
  const existing = safe ? clean.cases.find((item) => item.id === safe) : undefined;
  if (!existing) return fail(clean, 'missing', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const item: DamageCase = { ...cloneCase(existing), checks: { ...existing.checks, [step]: on } };
  const cases = clean.cases.map((row) => (row.id === item.id ? item : row));
  return { ok: true, item: cloneCase(item), log: projectDamageLog({ version: DAMAGE_LOG_VERSION, cases }, opts) };
}

function findVisible(log: DamageLog, id: string, opts?: { hideLindon?: boolean }): DamageCase | 'hidden' | 'missing' {
  const safe = safeId(id);
  if (!safe) return 'missing';
  const stored = sanitizeDamageLog(log).cases.find((item) => item.id === safe);
  if (!stored) return 'missing';
  if (opts?.hideLindon === true && stored.house === 'lindon') return 'hidden';
  return stored;
}

function seal(house: DamageHouseId, lines: readonly string[]): string {
  const cleaned = lines.map((line) => scrubDamageText(line, house));
  return `${cleaned.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

export function factualEvidencePacket(log: DamageLog, id: string, opts?: { hideLindon?: boolean; todayIso?: string }): DamageCopyResult {
  const found = findVisible(log, id, opts);
  if (found === 'hidden' || found === 'missing') return { ok: false, reason: found, text: '' };
  const todayIso = opts?.todayIso && isIsoDate(opts.todayIso) ? opts.todayIso : '';
  const label = categoryLabel(found.house, found.category);
  const grounds = categoryGrounds(found.house, found.category);
  const lines = [
    'Utah Mountain Luxury',
    'Factual evidence packet',
    '',
    `House: ${HOUSE_LABEL[found.house]}`,
    `Category: ${label}`,
    `Channel: ${CHANNEL_LABEL[found.channel]}`,
    `Status: ${STATUS_LABEL[found.status]}`,
    `Opened: ${found.openedOn}`,
    `Next check-in: ${found.nextCheckInOn ?? 'not recorded'}`,
    `Guest: ${found.guestLabel || 'not recorded'}`,
    `Title: ${found.title}`,
    `Estimate: ${quoteLabel(found.estimatedRepairUsd)}`,
    `Evidence on file: ${evidenceScore(found.checks)} of ${EVIDENCE_STEPS.length}`,
    ...EVIDENCE_STEPS.map((step) => `${EVIDENCE_STEP_LABEL[step]}: ${found.checks[step] ? 'on file' : 'not on file'}`),
  ];
  if (grounds && grounds !== label) lines.push(`Listing: ${grounds}`);
  if (found.notes) lines.push(`Notes: ${found.notes}`);
  lines.push(`Filing: ${filingGuidance(found, todayIso)}`);
  lines.push('This packet lists only what was entered here. It is not a platform filing.');
  return { ok: true, text: seal(found.house, lines) };
}

export function calmGuestNote(log: DamageLog, id: string, opts?: { hideLindon?: boolean; todayIso?: string }): DamageCopyResult {
  const found = findVisible(log, id, opts);
  if (found === 'hidden' || found === 'missing') return { ok: false, reason: found, text: '' };
  const label = categoryLabel(found.house, found.category);
  const hello = found.guestLabel ? `Hello ${found.guestLabel},` : 'Hello,';
  const lines =
    found.channel === 'owner_wear'
      ? [
          'Utah Mountain Luxury',
          '',
          `Owner wear at the ${HOUSE_LABEL[found.house]}.`,
          `What was entered: ${found.title}.`,
          `Scope: ${label}.`,
          `Estimate: ${quoteLabel(found.estimatedRepairUsd)}.`,
          'A guest notice may not apply. Keep the photos and the quote on the house file.',
        ]
      : [
          hello,
          '',
          `During turnover at the ${HOUSE_LABEL[found.house]} we noted: ${found.title}.`,
          `Scope: ${label}.`,
          `Estimate: ${quoteLabel(found.estimatedRepairUsd)}.`,
          'We are keeping the photos and any written quote with the stay file. This note is only to tell you promptly.',
          '',
          'Utah Mountain Luxury',
        ];
  return { ok: true, text: seal(found.house, lines) };
}

export function escapeDamageCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function damageEvidenceCsv(log: DamageLog, query: DamageQuery = {}): string {
  const header = [
    'id',
    'house',
    'category',
    'category_label',
    'channel',
    'status',
    'title',
    'guest_label',
    'opened_on',
    'next_check_in',
    'estimate_usd',
    'completeness',
    'urgency',
    ...EVIDENCE_STEPS,
    'notes',
  ];
  const todayIso = query.todayIso && isIsoDate(query.todayIso) ? query.todayIso : '';
  const lines = [header.join(',')];
  for (const item of selectDamageCases(log, query)) {
    const row = [
      item.id,
      item.house,
      item.category,
      categoryLabel(item.house, item.category),
      item.channel,
      item.status,
      item.title,
      item.guestLabel,
      item.openedOn,
      item.nextCheckInOn ?? '',
      item.estimatedRepairUsd == null ? '' : String(item.estimatedRepairUsd),
      String(evidenceScore(item.checks)),
      filingUrgency(item, todayIso),
      ...EVIDENCE_STEPS.map((step) => (item.checks[step] ? 'yes' : 'no')),
      item.notes,
    ];
    lines.push(row.map((cell) => escapeDamageCsvCell(cell)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function damageEvidenceJson(log: DamageLog, query: DamageQuery = {}): string {
  const todayIso = query.todayIso && isIsoDate(query.todayIso) ? query.todayIso : '';
  const desk = presentDamageDesk(log, { ...query, todayIso: todayIso || undefined });
  const house = selectedHouse(query);
  const status = selectedStatus(query);
  const body = {
    version: DAMAGE_LOG_VERSION,
    asOf: todayIso || null,
    partnerView: query.hideLindon === true,
    house: house === 'none' ? 'all' : house,
    status,
    totals: desk.totals,
    cases: desk.cases.map((item) => ({
      id: item.id,
      house: item.house,
      houseLabel: item.houseLabel,
      category: item.category,
      categoryLabel: item.categoryText,
      channel: item.channel,
      channelLabel: item.channelText,
      status: item.status,
      statusLabel: item.statusText,
      title: item.title,
      guestLabel: item.guestLabel,
      openedOn: item.openedOn,
      nextCheckInOn: item.nextCheckInOn,
      estimatedRepairUsd: item.estimatedRepairUsd,
      quote: item.quote,
      score: item.score,
      urgency: item.urgency,
      guidance: item.guidance,
      checks: item.checks,
      notes: item.notes,
    })),
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

function parseLog(raw: string | null): DamageLog | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return sanitizeDamageLog({ version: DAMAGE_LOG_VERSION, cases: parsed as DamageCase[] });
    if (!isRecord(parsed) || parsed.version !== DAMAGE_LOG_VERSION || !Array.isArray(parsed.cases)) return null;
    return sanitizeDamageLog({ version: DAMAGE_LOG_VERSION, cases: parsed.cases as DamageCase[] });
  } catch {
    return null;
  }
}

function readRaw(store: Storage): string | null {
  try {
    return store.getItem(DAMAGE_EVIDENCE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function readStore(store: Storage): DamageLog | null {
  return parseLog(readRaw(store));
}

function mergeLindonCases(previous: DamageLog, incoming: DamageLog): DamageLog {
  const hidden = sanitizeDamageLog(previous).cases.filter((item) => item.house === 'lindon');
  const hiddenIds = new Set(hidden.map((item) => item.id));
  const shown = sanitizeDamageLog(incoming).cases.filter((item) => item.house !== 'lindon' && !hiddenIds.has(item.id));
  return sanitizeDamageLog({ version: DAMAGE_LOG_VERSION, cases: [...shown, ...hidden] });
}

export function loadDamageLog(store: Storage, opts?: { hideLindon?: boolean }): DamageLog {
  return projectDamageLog(readStore(store) ?? emptyDamageLog(), opts);
}

export function saveDamageLog(store: Storage, log: DamageLog, opts?: { hideLindon?: boolean }): void {
  const clean = sanitizeDamageLog(log);
  const next = opts?.hideLindon === true ? mergeLindonCases(readStore(store) ?? emptyDamageLog(), projectDamageLog(clean, { hideLindon: true })) : clean;
  try {
    store.setItem(DAMAGE_EVIDENCE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}
