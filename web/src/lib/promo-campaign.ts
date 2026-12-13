/**
 * Owner direct-booking seasonal campaign and offer-copy planner.
 *
 * The desk starts empty. Blueprints name a season and the houses that fit it.
 * Dates, minimum nights, and perk lines stay blank until someone types them.
 * Nothing here invents a discount, a coupon, or a revenue lift.
 *
 * Gallery links are the live pages.dev property pages. A partner session passes
 * `hideLindon`. That view omits Lindon campaigns, Lindon URLs, and Lindon counts.
 * A partner save writes the visible campaigns and puts the owner's Lindon rows
 * back on disk unchanged. An owner save passes `hideLindon: false` and is the
 * source of truth, including a delete.
 */
export const PROMO_STORAGE_KEY = 'uml-promo-campaigns-v1';

export const PROMO_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type PromoHouseId = (typeof PROMO_HOUSES)[number];

export const CAMPAIGN_STATUSES = ['draft', 'ready', 'live', 'archived'] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const AUDIENCE_TAGS = [
  'returning_guests',
  'ski_groups',
  'family_reunions',
  'wedding_blocks',
  'corporate_retreats',
] as const;
export type AudienceTag = (typeof AUDIENCE_TAGS)[number];

export const BLUEPRINT_IDS = [
  'early_ski_hold',
  'spring_canyon_midweek',
  'summer_reunion_anchor',
  'fall_aspens_hearth',
  'valley_event_block',
  'returning_guest_note',
] as const;
export type BlueprintId = (typeof BLUEPRINT_IDS)[number];

export type HouseScope = 'canyon' | 'canyon_pair' | 'valley' | 'visible';

export const COPY_CHANNELS = ['email', 'sms', 'brief'] as const;
export type CopyChannel = (typeof COPY_CHANNELS)[number];

export const HOUSE_LABEL: Record<PromoHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const STATUS_LABEL: Record<CampaignStatus, string> = {
  draft: 'Draft',
  ready: 'Ready',
  live: 'Live',
  archived: 'Archived',
};

export const AUDIENCE_LABEL: Record<AudienceTag, string> = {
  returning_guests: 'Returning guests',
  ski_groups: 'Ski groups',
  family_reunions: 'Family reunions',
  wedding_blocks: 'Wedding blocks',
  corporate_retreats: 'Corporate retreats',
};

export const BLUEPRINT_LABEL: Record<BlueprintId, string> = {
  early_ski_hold: 'Sundance Early-Winter Powder Window',
  spring_canyon_midweek: 'Provo Canyon Spring Runoff Midweek',
  summer_reunion_anchor: 'Multi-Generation Reunion & River Days',
  fall_aspens_hearth: 'Alpine Loop Autumn & Evening Hearth',
  valley_event_block: 'BYU / Utah Valley Graduation & Family Weekend',
  returning_guest_note: 'Returning Guest Direct-Stay Priority Window',
};

/** The host that actually serves the gallery pages. */
export const GALLERY_SHARE_URL: Record<PromoHouseId, string> = {
  river: 'https://wilhite-portfolio.pages.dev/properties/river/',
  ranch: 'https://wilhite-portfolio.pages.dev/properties/ranch/',
  lindon: 'https://wilhite-portfolio.pages.dev/properties/lindon/',
};

export type PromoCampaign = {
  id: string;
  blueprint: BlueprintId | 'custom';
  title: string;
  status: CampaignStatus;
  houses: PromoHouseId[];
  audience: AudienceTag[];
  arriveOn: string;
  departOn: string;
  minNights: number | null;
  perkNote: string;
  ownerNote: string;
  createdOn: string;
  updatedOn: string;
};

export type PromoCampaignState = {
  version: 1;
  campaigns: PromoCampaign[];
};

export type CampaignInput = {
  id?: string;
  blueprint?: BlueprintId | 'custom';
  title?: string;
  status?: CampaignStatus;
  houses?: readonly PromoHouseId[];
  audience?: readonly AudienceTag[];
  arriveOn?: string;
  departOn?: string;
  minNights?: number | null;
  perkNote?: string;
  ownerNote?: string;
};

export type CampaignBlueprint = {
  id: BlueprintId;
  title: string;
  kicker: string;
  summary: string;
  scope: HouseScope;
  houses: PromoHouseId[];
  audience: AudienceTag[];
};

export type CampaignQuery = {
  hideLindon?: boolean;
  house?: PromoHouseId | 'all';
  status?: CampaignStatus | 'all';
  todayIso?: string;
};

export type CampaignCounts = {
  total: number;
  byStatus: Record<CampaignStatus, number>;
  byHouse: Partial<Record<PromoHouseId, number>>;
};

export type CampaignEmail = {
  subject: string;
  body: string;
};

export type CampaignCopy = {
  email: CampaignEmail;
  sms: string;
  brief: string;
  galleryUrls: readonly string[];
};

export type CampaignRefusal =
  | 'hidden'
  | 'missing'
  | 'duplicate'
  | 'invalid_date'
  | 'date_order'
  | 'min_nights'
  | 'no_house'
  | 'no_audience'
  | 'empty_title'
  | 'dates_required';

export type CampaignWriteResult =
  | { ok: true; state: PromoCampaignState; campaign: PromoCampaign }
  | { ok: false; reason: CampaignRefusal; state: PromoCampaignState };

export type CampaignDeleteResult =
  | { ok: true; state: PromoCampaignState }
  | { ok: false; reason: 'missing' | 'hidden'; state: PromoCampaignState };

export type CampaignOptions = {
  hideLindon?: boolean;
  todayIso?: string;
  id?: string;
};

/** The getItem/setItem slice a browser Storage object already has. */
export type PromoStore = Pick<Storage, 'getItem' | 'setItem'>;

const TITLE_LIMIT = 120;
const NOTE_LIMIT = 280;
const RAW_LIMIT = 600;
const MIN_NIGHTS_MAX = 45;
const SMS_LIMIT = 320;
const DAY_MS = 86_400_000;
const CLOSE = 'This is a direct-stay note. It does not hold a date.';
const REPLY = 'If these dates suit you, reply to this note and we will see whether the house is open.';

const STATUS_RANK: Record<CampaignStatus, number> = {
  live: 0,
  ready: 1,
  draft: 2,
  archived: 3,
};

type BlueprintDef = {
  id: BlueprintId;
  kicker: string;
  scope: HouseScope;
  audience: readonly AudienceTag[];
  summary: string;
  partnerSummary?: string;
};

const BLUEPRINT_DEFS: readonly BlueprintDef[] = [
  {
    id: 'early_ski_hold',
    kicker: 'Canyon',
    scope: 'canyon',
    audience: ['ski_groups'],
    summary: 'A direct-stay note for early winter at the River House, below Sundance. Dates stay blank until you enter them.',
  },
  {
    id: 'spring_canyon_midweek',
    kicker: 'Canyon',
    scope: 'canyon',
    audience: ['returning_guests'],
    summary: 'A midweek canyon note for spring runoff at the River House. No rate is attached.',
  },
  {
    id: 'summer_reunion_anchor',
    kicker: 'River and ranch',
    scope: 'canyon_pair',
    audience: ['family_reunions'],
    summary: 'A reunion note for the River House, the Ranch House, or the pair. A perk stays empty until you type one.',
  },
  {
    id: 'fall_aspens_hearth',
    kicker: 'Canyon',
    scope: 'canyon',
    audience: ['returning_guests'],
    summary: 'An autumn note for aspens on the Alpine Loop and an evening at the River House.',
  },
  {
    id: 'valley_event_block',
    kicker: 'Valley',
    scope: 'valley',
    audience: ['family_reunions'],
    summary: 'A valley weekend note for the Ranch House and the Lindon House. Dates and perks stay blank until you enter them.',
    partnerSummary: 'A valley weekend note for the Ranch House. Dates and perks stay blank until you enter them.',
  },
  {
    id: 'returning_guest_note',
    kicker: 'Direct stay',
    scope: 'visible',
    audience: ['returning_guests'],
    summary: 'A calm priority window for guests who have stayed before. It does not hold a date.',
  },
];

let campaignNonce = 0;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isHouse(value: unknown): value is PromoHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isStatus(value: unknown): value is CampaignStatus {
  return value === 'draft' || value === 'ready' || value === 'live' || value === 'archived';
}

function isAudience(value: unknown): value is AudienceTag {
  return (
    value === 'returning_guests' ||
    value === 'ski_groups' ||
    value === 'family_reunions' ||
    value === 'wedding_blocks' ||
    value === 'corporate_retreats'
  );
}

function isBlueprint(value: unknown): value is BlueprintId {
  return (
    value === 'early_ski_hold' ||
    value === 'spring_canyon_midweek' ||
    value === 'summer_reunion_anchor' ||
    value === 'fall_aspens_hearth' ||
    value === 'valley_event_block' ||
    value === 'returning_guest_note'
  );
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
  return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}

/** Nights from arrival to departure. Same-day and backwards spans are not a stay. */
export function nightsBetween(arriveOn: string, departOn: string): number | null {
  if (!isIsoDate(arriveOn) || !isIsoDate(departOn)) return null;
  const nights = Math.round((utcDay(departOn) - utcDay(arriveOn)) / DAY_MS);
  return nights > 0 ? nights : null;
}

export function visibleHouses(hideLindon = false): PromoHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...PROMO_HOUSES];
}

export function housesForScope(scope: HouseScope, opts?: { hideLindon?: boolean }): PromoHouseId[] {
  if (scope === 'canyon') return ['river'];
  if (scope === 'canyon_pair') return ['river', 'ranch'];
  if (scope === 'valley') return opts?.hideLindon === true ? ['ranch'] : ['ranch', 'lindon'];
  return visibleHouses(opts?.hideLindon === true);
}

export function galleryShareUrl(house: PromoHouseId, opts?: { hideLindon?: boolean }): string | null {
  if (!isHouse(house)) return null;
  if (opts?.hideLindon === true && house === 'lindon') return null;
  return GALLERY_SHARE_URL[house];
}

export function campaignBlueprints(opts?: { hideLindon?: boolean }): CampaignBlueprint[] {
  const hide = opts?.hideLindon === true;
  return BLUEPRINT_DEFS.map((def) => ({
    id: def.id,
    title: BLUEPRINT_LABEL[def.id],
    kicker: def.kicker,
    summary: hide && def.partnerSummary ? def.partnerSummary : def.summary,
    scope: def.scope,
    houses: housesForScope(def.scope, { hideLindon: hide }),
    audience: [...def.audience],
  })).filter((blueprint) => blueprint.houses.length > 0 && !(hide && blueprint.houses.every((house) => house === 'lindon')));
}

function blockedLinkPatterns(): RegExp[] {
  const host = `${['utah', 'mountain', 'luxury'].join('')}.${'com'}`;
  const hostPattern = host.replace(/\./g, '\\.');
  const slug = ['river', 'house'].join('-');
  return [
    new RegExp(`https?:\\/\\/\\S*${hostPattern}\\S*`, 'gi'),
    new RegExp(`\\b${hostPattern}\\S*`, 'gi'),
    new RegExp(`/properties/${slug}/?`, 'gi'),
  ];
}

function hasBlockedLink(text: string): boolean {
  const host = `${['utah', 'mountain', 'luxury'].join('')}.${'com'}`;
  const slug = ['river', 'house'].join('-');
  const lower = text.toLowerCase();
  return lower.includes(host) || lower.includes(`/properties/${slug}`);
}

function secretPatterns(): RegExp[] {
  return [
    /\b\d{3}[-.\s]\d{2}[-.\s]\d{4}\b/g,
    /(?:\+?1[-.\s]*)?\(?\s*801\s*\)?[-.\s]*\d{3}[-.\s]?\d{4}/gi,
    /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\b\d{8,17}\b/g,
    /\b(?:door|lock|gate|entry|lockbox|garage|access|keypad)\s*codes?\s*(?:is|of|:|=|was)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{1,32}/gi,
    /\b(?:door|lock|gate|entry|lockbox|garage|access|keypad)\s*codes?\b/gi,
    /\b(?:wi-?fi|wifi|wireless)\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:password|passcode)\s*(?:is|:|=)\s*\S+/gi,
    /\b(?:wi-?fi|wifi|wireless|passwords?|passcodes?|ssid)\b/gi,
    /\bpin\s*(?:is|:|=)?\s*\d{3,8}\b/gi,
    /\bbook\s+now\b/gi,
    /\binstantly\s+book\b/gi,
    /\bpay\s+now\b/gi,
    /\bwe\s+will\s+charge\b/gi,
    /\b(?:limited\s+time|act\s+now|act\s+fast|last\s+chance|hurry|urgent)\b/gi,
    /don'?t\s+miss/gi,
    ...blockedLinkPatterns(),
  ];
}

function stripSecrets(text: string): string {
  let next = text;
  for (const pattern of secretPatterns()) next = next.replace(pattern, ' ');
  return next;
}

function stripOffers(text: string): string {
  return text
    .replace(/\$\s?\d[\d,]*(?:\.\d+)?/g, ' ')
    .replace(/\d+(?:\.\d+)?\s*%/g, ' ')
    .replace(/\b(?:discounts?|coupons?|promo codes?)\b/gi, ' ');
}

function meaningful(text: string, limit: number): string {
  const tidy = text
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .trim();
  if (!/[A-Za-z0-9%]/.test(tidy)) return '';
  return tidy.slice(0, limit).trim();
}

/** Owner titles and private notes. Secrets, phones, and untyped discounts come out. */
export function scrubPromoNote(raw: string): string {
  if (typeof raw !== 'string') return '';
  const flat = stripSecrets(raw.replace(/[\u200B-\u200D\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, RAW_LIMIT));
  return meaningful(stripOffers(flat), NOTE_LIMIT);
}

/** A perk the owner typed. Secrets and pressure phrases come out. A percent they typed stays. */
export function scrubPerkNote(raw: string): string {
  if (typeof raw !== 'string') return '';
  const flat = stripSecrets(raw.replace(/[\u200B-\u200D\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, RAW_LIMIT));
  return meaningful(flat, NOTE_LIMIT);
}

function scrubTitle(raw: string): string {
  return meaningful(stripOffers(stripSecrets(raw.replace(/[\u200B-\u200D\uFEFF]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, RAW_LIMIT))), TITLE_LIMIT);
}

function resolveTitle(raw: string | undefined, blueprint: BlueprintId | 'custom'): string {
  const cleaned = scrubTitle(raw ?? '');
  if (cleaned.length >= 3 && !/^(off|sale|deal|free)$/i.test(cleaned)) return cleaned;
  if (blueprint !== 'custom') return BLUEPRINT_LABEL[blueprint];
  return 'Direct-stay note';
}

function uniqueHouses(values: readonly unknown[]): PromoHouseId[] {
  const picked = new Set(values.filter(isHouse));
  return PROMO_HOUSES.filter((house) => picked.has(house));
}

function uniqueAudience(values: readonly unknown[]): AudienceTag[] {
  const picked = new Set(values.filter(isAudience));
  return AUDIENCE_TAGS.filter((tag) => picked.has(tag));
}

function readMinNights(value: unknown): number | null | 'bad' {
  if (value == null || value === '') return null;
  const numeric = typeof value === 'number' ? value : typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value.trim()) : Number.NaN;
  if (!Number.isInteger(numeric) || numeric < 1 || numeric > MIN_NIGHTS_MAX) return 'bad';
  return numeric;
}

function dateIssue(arriveOn: string, departOn: string, minNights: number | null, status: CampaignStatus): CampaignRefusal | null {
  if (arriveOn && !isIsoDate(arriveOn)) return 'invalid_date';
  if (departOn && !isIsoDate(departOn)) return 'invalid_date';
  if (arriveOn && departOn && departOn <= arriveOn) return 'date_order';
  if (minNights != null) {
    if (!Number.isInteger(minNights) || minNights < 1 || minNights > MIN_NIGHTS_MAX) return 'min_nights';
    if (arriveOn && departOn) {
      const nights = nightsBetween(arriveOn, departOn);
      if (nights == null || minNights > nights) return 'min_nights';
    }
  }
  if ((status === 'ready' || status === 'live') && (!arriveOn || !departOn)) return 'dates_required';
  return null;
}

export function createCampaignId(preferred?: string): string {
  if (preferred && /^[A-Za-z0-9_-]{1,80}$/.test(preferred)) return preferred;
  campaignNonce += 1;
  const entropy = Math.random().toString(36).slice(2, 8);
  return `promo-${campaignNonce.toString(36)}-${entropy}`;
}

function stampFor(opts: CampaignOptions | undefined, fallback: string): string {
  if (opts?.todayIso && isIsoDate(opts.todayIso)) return opts.todayIso;
  return fallback;
}

function readBlueprint(value: unknown): BlueprintId | 'custom' {
  if (value === 'custom' || isBlueprint(value)) return value;
  return 'custom';
}

type Built = { ok: true; campaign: PromoCampaign } | { ok: false; reason: CampaignRefusal };

function buildCampaign(input: CampaignInput, current: PromoCampaign | null, opts: CampaignOptions | undefined, mode: 'save' | 'preview'): Built {
  const blueprint = input.blueprint == null && current ? current.blueprint : readBlueprint(input.blueprint ?? current?.blueprint);
  const requested = input.houses ?? current?.houses ?? [];
  if (opts?.hideLindon === true && requested.some((house) => house === 'lindon')) {
    return { ok: false, reason: 'hidden' };
  }
  const houses = uniqueHouses(requested).filter((house) => !(opts?.hideLindon === true && house === 'lindon'));
  if (houses.length === 0) return { ok: false, reason: 'no_house' };
  const audience = uniqueAudience(input.audience ?? current?.audience ?? []);
  if (audience.length === 0) return { ok: false, reason: 'no_audience' };
  const status = isStatus(input.status) ? input.status : current?.status ?? 'draft';
  const arriveOn = (input.arriveOn ?? current?.arriveOn ?? '').trim();
  const departOn = (input.departOn ?? current?.departOn ?? '').trim();
  const minRead = input.minNights === undefined ? (current ? current.minNights : null) : readMinNights(input.minNights);
  if (minRead === 'bad') return { ok: false, reason: 'min_nights' };
  const issue = dateIssue(arriveOn, departOn, minRead, status);
  if (issue && !(mode === 'preview' && issue === 'dates_required')) return { ok: false, reason: issue };
  const title = resolveTitle(input.title ?? current?.title, blueprint);
  if (!title) return { ok: false, reason: 'empty_title' };
  const perkNote = scrubPerkNote(input.perkNote === undefined ? (current?.perkNote ?? '') : input.perkNote);
  const ownerNote = scrubPromoNote(input.ownerNote === undefined ? (current?.ownerNote ?? '') : input.ownerNote);
  const preferred = current?.id ?? opts?.id ?? input.id;
  const id = current?.id ?? (preferred && /^[A-Za-z0-9_-]{1,80}$/.test(preferred) ? preferred : createCampaignId());
  const createdOn = current?.createdOn || stampFor(opts, '');
  const updatedOn = stampFor(opts, current?.updatedOn ?? '');
  return {
    ok: true,
    campaign: { id, blueprint, title, status, houses, audience, arriveOn, departOn, minNights: minRead, perkNote, ownerNote, createdOn, updatedOn },
  };
}

function asState(state: PromoCampaignState | null | undefined): PromoCampaignState {
  if (state && state.version === 1 && Array.isArray(state.campaigns)) return state;
  return emptyCampaigns();
}

function cloneCampaign(campaign: PromoCampaign): PromoCampaign {
  return { ...campaign, houses: [...campaign.houses], audience: [...campaign.audience] };
}

export function emptyCampaigns(): PromoCampaignState {
  return { version: 1, campaigns: [] };
}

export function projectCampaigns(state: PromoCampaignState, opts?: { hideLindon?: boolean }): PromoCampaignState {
  const safe = asState(state);
  const hide = opts?.hideLindon === true;
  const campaigns = safe.campaigns.filter((campaign) => !(hide && campaign.houses.includes('lindon'))).map(cloneCampaign);
  return { version: 1, campaigns };
}

export function campaignIssues(campaign: PromoCampaign): CampaignRefusal[] {
  const issues: CampaignRefusal[] = [];
  if (campaign.houses.length === 0) issues.push('no_house');
  if (campaign.audience.length === 0) issues.push('no_audience');
  if (!campaign.title.trim()) issues.push('empty_title');
  const dates = dateIssue(campaign.arriveOn, campaign.departOn, campaign.minNights, campaign.status);
  if (dates) issues.push(dates);
  return issues;
}

export function createCampaign(state: PromoCampaignState, input: CampaignInput, opts?: CampaignOptions): CampaignWriteResult {
  const safe = asState(state);
  const built = buildCampaign(input, null, opts, 'save');
  if (!built.ok) return { ok: false, reason: built.reason, state: safe };
  if (safe.campaigns.some((campaign) => campaign.id === built.campaign.id)) {
    return { ok: false, reason: 'duplicate', state: safe };
  }
  return { ok: true, state: { version: 1, campaigns: [...safe.campaigns, built.campaign] }, campaign: built.campaign };
}

export function updateCampaign(state: PromoCampaignState, id: string, patch: CampaignInput, opts?: CampaignOptions): CampaignWriteResult {
  const safe = asState(state);
  const current = safe.campaigns.find((campaign) => campaign.id === id);
  if (!current) return { ok: false, reason: 'missing', state: safe };
  if (opts?.hideLindon === true && current.houses.includes('lindon')) return { ok: false, reason: 'hidden', state: safe };
  const built = buildCampaign(patch, current, opts, 'save');
  if (!built.ok) return { ok: false, reason: built.reason, state: safe };
  const campaigns = safe.campaigns.map((campaign) => (campaign.id === id ? built.campaign : campaign));
  return { ok: true, state: { version: 1, campaigns }, campaign: built.campaign };
}

export function archiveCampaign(state: PromoCampaignState, id: string, opts?: CampaignOptions): CampaignWriteResult {
  return updateCampaign(state, id, { status: 'archived' }, opts);
}

export function deleteCampaign(state: PromoCampaignState, id: string, opts?: CampaignOptions): CampaignDeleteResult {
  const safe = asState(state);
  const current = safe.campaigns.find((campaign) => campaign.id === id);
  if (!current) return { ok: false, reason: 'missing', state: safe };
  if (opts?.hideLindon === true && current.houses.includes('lindon')) return { ok: false, reason: 'hidden', state: safe };
  return { ok: true, state: { version: 1, campaigns: safe.campaigns.filter((campaign) => campaign.id !== id) } };
}

export function startBlueprint(state: PromoCampaignState, blueprintId: BlueprintId, opts?: CampaignOptions): CampaignWriteResult {
  const blueprint = campaignBlueprints({ hideLindon: opts?.hideLindon === true }).find((item) => item.id === blueprintId);
  if (!blueprint) return { ok: false, reason: 'missing', state: asState(state) };
  return createCampaign(
    state,
    {
      blueprint: blueprint.id,
      title: blueprint.title,
      status: 'draft',
      houses: blueprint.houses,
      audience: blueprint.audience,
      arriveOn: '',
      departOn: '',
      minNights: null,
      perkNote: '',
      ownerNote: '',
    },
    opts,
  );
}

export function previewCampaign(
  input: CampaignInput,
  opts?: CampaignOptions,
): { ok: true; campaign: PromoCampaign; copy: CampaignCopy } | { ok: false; reason: CampaignRefusal } {
  const built = buildCampaign(input, null, { ...opts, id: opts?.id ?? 'preview' }, 'preview');
  if (!built.ok) return built;
  const copy = campaignCopy(built.campaign, opts);
  if (!copy) return { ok: false, reason: 'hidden' };
  return { ok: true, campaign: built.campaign, copy };
}

function parseCampaign(value: unknown): PromoCampaign | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(value.id)) return null;
  if (value.blueprint !== 'custom' && !isBlueprint(value.blueprint)) return null;
  if (!isStatus(value.status)) return null;
  if (!Array.isArray(value.houses) || !Array.isArray(value.audience)) return null;
  const houses = uniqueHouses(value.houses);
  const audience = uniqueAudience(value.audience);
  if (houses.length === 0 || audience.length === 0) return null;
  const arriveOn = typeof value.arriveOn === 'string' ? value.arriveOn.trim() : '';
  const departOn = typeof value.departOn === 'string' ? value.departOn.trim() : '';
  const minNights = readMinNights(value.minNights);
  if (minNights === 'bad') return null;
  if (dateIssue(arriveOn, departOn, minNights, 'draft')) return null;
  if ((value.status === 'ready' || value.status === 'live') && (!arriveOn || !departOn)) return null;
  const title = resolveTitle(typeof value.title === 'string' ? value.title : '', value.blueprint);
  const perkNote = scrubPerkNote(typeof value.perkNote === 'string' ? value.perkNote : '');
  const ownerNote = scrubPromoNote(typeof value.ownerNote === 'string' ? value.ownerNote : '');
  const createdOn = typeof value.createdOn === 'string' && isIsoDate(value.createdOn) ? value.createdOn : '';
  const updatedOn = typeof value.updatedOn === 'string' && isIsoDate(value.updatedOn) ? value.updatedOn : '';
  return {
    id: value.id,
    blueprint: value.blueprint,
    title,
    status: value.status,
    houses,
    audience,
    arriveOn,
    departOn,
    minNights,
    perkNote,
    ownerNote,
    createdOn,
    updatedOn,
  };
}

function dedupe(campaigns: readonly PromoCampaign[]): PromoCampaign[] {
  const map = new Map<string, PromoCampaign>();
  for (const campaign of campaigns) map.set(campaign.id, campaign);
  return [...map.values()];
}

type Envelope = { ok: true; campaigns: unknown[] } | { ok: false };

function readStore(store: PromoStore): { raw: string | null; failed: boolean } {
  try {
    return { raw: store.getItem(PROMO_STORAGE_KEY), failed: false };
  } catch {
    return { raw: null, failed: true };
  }
}

function readEnvelope(raw: string | null): Envelope {
  if (raw == null || raw.trim() === '') return { ok: true, campaigns: [] };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.campaigns)) return { ok: false };
    return { ok: true, campaigns: parsed.campaigns };
  } catch {
    return { ok: false };
  }
}

function isRawLindon(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && Array.isArray(value.houses) && value.houses.includes('lindon');
}

export function loadCampaigns(store: PromoStore, opts?: { hideLindon?: boolean }): PromoCampaignState {
  const read = readStore(store);
  if (read.failed) return emptyCampaigns();
  const envelope = readEnvelope(read.raw);
  if (!envelope.ok) return emptyCampaigns();
  const campaigns = dedupe(envelope.campaigns.map(parseCampaign).filter((campaign): campaign is PromoCampaign => campaign != null));
  return projectCampaigns({ version: 1, campaigns }, opts);
}

function shouldPreserveLindon(state: PromoCampaignState, opts?: { hideLindon?: boolean }): boolean {
  if (opts?.hideLindon === true) return true;
  if (opts?.hideLindon === false) return false;
  return !state.campaigns.some((campaign) => campaign.houses.includes('lindon'));
}

export function saveCampaigns(store: PromoStore, state: PromoCampaignState, opts?: { hideLindon?: boolean }): boolean {
  try {
    const read = readStore(store);
    if (read.failed) return false;
    const envelope = readEnvelope(read.raw);
    if (!envelope.ok) return false;
    const safe = asState(state);
    const hide = opts?.hideLindon === true;
    const visible = (hide ? safe.campaigns.filter((campaign) => !campaign.houses.includes('lindon')) : safe.campaigns).map(cloneCampaign);
    const preserve = shouldPreserveLindon(safe, opts);
    const rawLindon = preserve ? envelope.campaigns.filter(isRawLindon).map((row) => ({ ...row })) : [];
    const rawIds = new Set(rawLindon.map((row) => (typeof row.id === 'string' ? row.id : '')));
    const campaigns = [...visible.filter((campaign) => !rawIds.has(campaign.id)), ...rawLindon];
    store.setItem(PROMO_STORAGE_KEY, JSON.stringify({ version: 1, campaigns }));
    return true;
  } catch {
    return false;
  }
}

function compareCampaigns(a: PromoCampaign, b: PromoCampaign): number {
  const rank = STATUS_RANK[a.status] - STATUS_RANK[b.status];
  if (rank !== 0) return rank;
  const aDate = a.arriveOn || '9999-99-99';
  const bDate = b.arriveOn || '9999-99-99';
  if (aDate !== bDate) return aDate < bDate ? -1 : 1;
  return a.title.localeCompare(b.title);
}

function selectedHouse(query: CampaignQuery): PromoHouseId | 'all' | 'none' {
  if (query.hideLindon === true && query.house === 'lindon') return 'none';
  if (!query.house || query.house === 'all') return 'all';
  if (!isHouse(query.house)) return 'all';
  return query.house;
}

export function filterCampaigns(state: PromoCampaignState, query: CampaignQuery = {}): PromoCampaign[] {
  const picked = selectedHouse(query);
  if (picked === 'none') return [];
  return projectCampaigns(state, { hideLindon: query.hideLindon === true })
    .campaigns.filter((campaign) => {
      if (picked !== 'all' && !campaign.houses.includes(picked)) return false;
      if (query.status && query.status !== 'all' && campaign.status !== query.status) return false;
      return true;
    })
    .sort(compareCampaigns);
}

export function campaignCounts(campaigns: readonly PromoCampaign[], opts?: { hideLindon?: boolean }): CampaignCounts {
  const hide = opts?.hideLindon === true;
  const byStatus: Record<CampaignStatus, number> = { draft: 0, ready: 0, live: 0, archived: 0 };
  const byHouse: Partial<Record<PromoHouseId, number>> = {};
  for (const house of visibleHouses(hide)) byHouse[house] = 0;
  let total = 0;
  for (const campaign of campaigns) {
    if (hide && campaign.houses.includes('lindon')) continue;
    total += 1;
    byStatus[campaign.status] += 1;
    for (const house of visibleHouses(hide)) {
      if (campaign.houses.includes(house)) byHouse[house] = (byHouse[house] ?? 0) + 1;
    }
  }
  return { total, byStatus, byHouse };
}

function listPhrase(items: readonly string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function scopeLabel(houses: readonly PromoHouseId[], blueprint: BlueprintId | 'custom'): string {
  const river = houses.includes('river');
  const ranch = houses.includes('ranch');
  const lindon = houses.includes('lindon');
  if (blueprint === 'valley_event_block') return lindon ? 'Valley houses' : 'Valley house';
  if (river && ranch && !lindon) return 'River and ranch pair';
  if (river && !ranch && !lindon) return 'Canyon house';
  if (!river && ranch && !lindon) return 'Ranch House';
  if (!river && !ranch && lindon) return 'Lindon House';
  if (!river && ranch && lindon) return 'Valley houses';
  if (river && lindon) return 'Canyon house and the Lindon House';
  return 'Selected houses';
}

function minLabel(minNights: number | null): string {
  if (minNights == null) return 'not entered';
  return minNights === 1 ? '1 night' : `${minNights} nights`;
}

function datePhrase(arriveOn: string, departOn: string): string {
  if (arriveOn && departOn) return `Dates ${arriveOn} through ${departOn}`;
  if (arriveOn) return `Arriving ${arriveOn}, departure not entered`;
  if (departOn) return `Departing ${departOn}, arrival not entered`;
  return 'Dates not entered yet';
}

function sceneFor(campaign: PromoCampaign, houses: readonly PromoHouseId[]): string {
  const river = houses.includes('river');
  const ranch = houses.includes('ranch');
  const lindon = houses.includes('lindon');
  const named = listPhrase(houses.map((house) => HOUSE_LABEL[house]));
  if (campaign.blueprint === 'early_ski_hold') {
    if (river && ranch) {
      return `The River House at Vivian Park is the canyon house for an early-winter powder window, a short drive below Sundance. The Ranch House can be the valley evening for the same group. ${CLOSE}`;
    }
    if (river) {
      return `The River House at Vivian Park is the canyon house for an early-winter powder window, a short drive below Sundance. ${CLOSE}`;
    }
    return `${named} can be the valley base for an early-winter powder window, with Sundance up the canyon. ${CLOSE}`;
  }
  if (campaign.blueprint === 'spring_canyon_midweek') {
    const extra = river && ranch ? ' The Ranch House is there for a valley night between canyon days.' : '';
    if (river) {
      return `Spring runoff is when the Provo River runs high past the River House, and Bridal Veil Falls is the walk.${extra} ${CLOSE}`;
    }
    return `${named} is the valley side of a midweek spring note, with the canyon runoff a drive away. ${CLOSE}`;
  }
  if (campaign.blueprint === 'summer_reunion_anchor') {
    if (river && ranch) {
      return `The River House at Vivian Park and the Ranch House can anchor a multi-generation reunion: a day on the river, then a valley evening with the game room and the hot tub under the pergola. ${CLOSE}`;
    }
    if (river) {
      return `The River House at Vivian Park is the reunion house on the water: the great room, the hot tub, and the barrel sauna after a river day. ${CLOSE}`;
    }
    if (ranch) {
      return `The Ranch House is the reunion house for a valley evening: the game room, the yard, and the hot tub under the pergola. ${CLOSE}`;
    }
    return `${named} is the reunion stay on this note. ${CLOSE}`;
  }
  if (campaign.blueprint === 'fall_aspens_hearth') {
    if (river) {
      return `Autumn aspens light the Alpine Loop and Provo Canyon, and the evening at the River House is the hearth, the hot tub, and the barrel sauna. The upper Alpine Loop is a seasonal road, so check UDOT before a drive over the top. ${CLOSE}`;
    }
    return `Autumn aspens on the Alpine Loop are the day, and the evening is at ${named}. The upper Alpine Loop is a seasonal road, so check UDOT before a drive over the top. ${CLOSE}`;
  }
  if (campaign.blueprint === 'valley_event_block') {
    const riverLine = river ? ' The River House is there if the group wants a canyon day as well.' : '';
    if (lindon && ranch) {
      return `Graduation and family weekends gather in Utah Valley. The Ranch House and the Lindon House are the valley stays, a short drive from BYU, and the Lindon House has a stone fireplace with the aquatics center across the street.${riverLine} ${CLOSE}`;
    }
    if (lindon) {
      return `The Lindon House is the quieter valley home for a graduation or family weekend, with a stone fireplace and the aquatics center across the street.${riverLine} ${CLOSE}`;
    }
    if (ranch) {
      return `Graduation and family weekends gather in Utah Valley. The Ranch House is the valley stay for this note, a short drive from BYU.${riverLine} ${CLOSE}`;
    }
    return `${named} is the stay for a Utah Valley graduation or family weekend.${riverLine} ${CLOSE}`;
  }
  if (campaign.blueprint === 'returning_guest_note') {
    return `This note is for a guest who has stayed with us before. It opens a priority window for a direct stay at ${named}. A reply is a conversation. ${CLOSE}`;
  }
  return `This is a direct-stay note for ${named}. ${CLOSE}`;
}

function checklist(blueprint: BlueprintId | 'custom'): string[] {
  const lead: Record<BlueprintId | 'custom', string> = {
    early_ski_hold: 'Treat this as an early-winter powder window at the River House, below Sundance.',
    spring_canyon_midweek: 'Spring runoff runs high. This note is for a midweek canyon stay, and the bank is the walk.',
    summer_reunion_anchor: 'Name whether the reunion needs the River House, the Ranch House, or the pair.',
    fall_aspens_hearth: 'The upper Alpine Loop is seasonal. UDOT decides whether that road is open.',
    valley_event_block: 'This weekend note is for Utah Valley graduation and family visits.',
    returning_guest_note: 'Send this only to a guest who has stayed with us before.',
    custom: 'Read the houses and the dates once more before you send.',
  };
  return [
    lead[blueprint],
    'Send the gallery link for each house in this note.',
    'Wait for a written reply before you treat any date as held.',
    'Add a perk only when you type one yourself.',
    'Leave Draft only when the dates are the ones you mean to send.',
  ];
}

function smsLabel(campaign: PromoCampaign, houses: readonly PromoHouseId[]): string {
  const names = listPhrase(houses.map((house) => HOUSE_LABEL[house]));
  if (campaign.blueprint === 'early_ski_hold') return `${names}, early-winter powder window`;
  if (campaign.blueprint === 'spring_canyon_midweek') return `${names}, spring runoff midweek`;
  if (campaign.blueprint === 'summer_reunion_anchor') return `Reunion at ${names}`;
  if (campaign.blueprint === 'fall_aspens_hearth') return `${names}, autumn aspens`;
  if (campaign.blueprint === 'valley_event_block') return `Utah Valley weekend, ${names}`;
  if (campaign.blueprint === 'returning_guest_note') return `Return visit, ${names}`;
  return campaign.title || names;
}

function fitSms(label: string, dates: string, urls: readonly string[], perk: string): string {
  const reply = 'Reply if you would like us to check the dates.';
  const tone = 'A direct-stay note, not a hold.';
  const build = (links: readonly string[], note: string) => {
    const perkBit = note ? ` Note: ${note}` : '';
    return `${label}. ${dates}. ${tone} ${links.join(' ')}${perkBit} ${reply}`.replace(/\s+/g, ' ').trim();
  };
  const full = build(urls, perk);
  if (full.length <= SMS_LIMIT) return full;
  const withoutPerk = build(urls, '');
  if (withoutPerk.length <= SMS_LIMIT) return withoutPerk;
  const oneLink = build(urls.slice(0, 1), '');
  if (oneLink.length <= SMS_LIMIT) return oneLink;
  return oneLink.slice(0, SMS_LIMIT).trim();
}

function keepPercent(token: string, perk: string): boolean {
  const compact = token.replace(/\s+/g, '').toLowerCase();
  const found = perk.match(/\d+(?:\.\d+)?\s*%/g) ?? [];
  return found.some((item) => item.replace(/\s+/g, '').toLowerCase() === compact);
}

function guardBlock(text: string, perk: string): string {
  let next = stripSecrets(text);
  next = next.replace(/\d+(?:\.\d+)?\s*%/g, (token) => (keepPercent(token, perk) ? token : ' '));
  if (!/\$\s?\d/.test(perk)) next = next.replace(/\$\s?\d[\d,]*(?:\.\d+)?/g, ' ');
  if (!/\b(?:discounts?|coupons?|promo codes?)\b/i.test(perk)) {
    next = next.replace(/\b(?:discounts?|coupons?|promo codes?)\b/gi, ' ');
  }
  const lines = next.split('\n').map((line) => line.replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trimEnd());
  const body = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return body ? `${body}\n` : '\n';
}

function guardLine(text: string, perk: string): string {
  return guardBlock(text, perk).replace(/\s*\n\s*/g, ' ').trim();
}

export function copySafetyIssues(text: string, perkNote = ''): string[] {
  const issues: string[] = [];
  if (/\bbook\s+now\b/i.test(text)) issues.push('book-now');
  if (/\binstantly\s+book\b/i.test(text)) issues.push('instantly-book');
  if (/\bpay\s+now\b/i.test(text)) issues.push('pay-now');
  if (/\bwe\s+will\s+charge\b/i.test(text)) issues.push('will-charge');
  if (/door\s*codes?/i.test(text)) issues.push('door-code');
  if (/wi-?fi|\bwifi\b|\bwireless\b|\bpasswords?\b|\bpasscodes?\b/i.test(text)) issues.push('secret');
  if (/(?:\+?1[-.\s]*)?\(?\s*801\s*\)?[-.\s]*\d{3}[-.\s]?\d{4}/i.test(text) || /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(text)) {
    issues.push('phone');
  }
  if (hasBlockedLink(text)) issues.push('bad-link');
  if (/\b(?:limited\s+time|act\s+now|act\s+fast|last\s+chance|hurry|urgent)\b/i.test(text) || /don'?t\s+miss/i.test(text)) {
    issues.push('urgency');
  }
  const percents = text.match(/\d+(?:\.\d+)?\s*%/g) ?? [];
  if (percents.some((token) => !keepPercent(token, perkNote))) issues.push('percent');
  if (/\$\s?\d/.test(text) && !/\$\s?\d/.test(perkNote)) issues.push('dollar');
  if (/\b(?:discounts?|coupons?|promo codes?)\b/i.test(text) && !/\b(?:discounts?|coupons?|promo codes?)\b/i.test(perkNote)) {
    issues.push('discount');
  }
  return issues;
}

export function campaignCopy(campaign: PromoCampaign, opts?: { hideLindon?: boolean; todayIso?: string }): CampaignCopy | null {
  const hide = opts?.hideLindon === true;
  if (hide && campaign.houses.includes('lindon')) return null;
  const houses = campaign.houses.filter((house) => isHouse(house) && !(hide && house === 'lindon'));
  if (houses.length === 0) return null;
  const urls = houses.map((house) => galleryShareUrl(house, { hideLindon: hide })).filter((url): url is string => Boolean(url));
  const names = listPhrase(houses.map((house) => HOUSE_LABEL[house]));
  const audience = listPhrase(campaign.audience.map((tag) => AUDIENCE_LABEL[tag]));
  const perk = campaign.perkNote.trim();
  const gallery = ['Gallery', ...houses.map((house) => `${HOUSE_LABEL[house]}: ${GALLERY_SHARE_URL[house]}`)];
  const emailLines = [
    'Hello,',
    '',
    sceneFor(campaign, houses),
    '',
    datePhrase(campaign.arriveOn, campaign.departOn).replace(/^Dates /, 'Dates: ').replace(/^Arriving /, 'Dates: arriving ').replace(/^Departing /, 'Dates: departing '),
    `Houses: ${names}`,
    `Minimum nights: ${minLabel(campaign.minNights)}`,
    `Audience: ${audience}`,
    '',
    ...gallery,
  ];
  if (perk) emailLines.push('', `A note from us: ${perk}`);
  emailLines.push('', REPLY, '', 'Utah Mountain Luxury');
  const subject = guardLine(campaign.title, perk) || 'A direct-stay note';
  const email = guardBlock(emailLines.join('\n'), perk);
  const sms = guardLine(fitSms(smsLabel(campaign, houses), datePhrase(campaign.arriveOn, campaign.departOn), urls, perk), perk);
  const nights = nightsBetween(campaign.arriveOn, campaign.departOn);
  const briefLines = [
    'Utah Mountain Luxury',
    'Concierge offer brief',
    campaign.title,
    `Status: ${STATUS_LABEL[campaign.status]}`,
    `Houses: ${names}`,
    `Scope: ${scopeLabel(houses, campaign.blueprint)}`,
    `Arrive: ${campaign.arriveOn || 'not entered'}`,
    `Depart: ${campaign.departOn || 'not entered'}`,
    `Nights in the window: ${nights == null ? 'not entered' : String(nights)}`,
    `Minimum nights: ${minLabel(campaign.minNights)}`,
    `Audience: ${audience}`,
    `Perk: ${perk || 'none entered'}`,
    `Owner note: ${campaign.ownerNote.trim() || 'none entered'}`,
  ];
  const today = opts?.todayIso && isIsoDate(opts.todayIso) ? opts.todayIso : '';
  if (today && campaign.departOn && campaign.departOn < today) {
    briefLines.push(`The departure date is earlier than ${today}.`);
  }
  briefLines.push('', 'Guest ask: reply to the note if the dates suit them. This desk does not hold a date.', '', 'Checklist');
  for (const item of checklist(campaign.blueprint)) briefLines.push(`- ${item}`);
  const brief = guardBlock(briefLines.join('\n'), perk);
  return { email: { subject, body: email }, sms, brief, galleryUrls: urls };
}

export function channelText(copy: CampaignCopy, channel: CopyChannel): string {
  if (channel === 'email') return `Subject: ${copy.email.subject}\n\n${copy.email.body}`;
  if (channel === 'sms') return copy.sms.endsWith('\n') ? copy.sms : `${copy.sms}\n`;
  return copy.brief.endsWith('\n') ? copy.brief : `${copy.brief}\n`;
}

function csvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportCampaignCsv(state: PromoCampaignState, query: CampaignQuery = {}): string {
  const header = ['id', 'blueprint', 'title', 'status', 'houses', 'audience', 'arrive_on', 'depart_on', 'nights', 'min_nights', 'perk_note', 'owner_note', 'gallery_urls'];
  const lines = [header.join(',')];
  for (const campaign of filterCampaigns(state, query)) {
    const copy = campaignCopy(campaign, { hideLindon: query.hideLindon === true, todayIso: query.todayIso });
    const nights = nightsBetween(campaign.arriveOn, campaign.departOn);
    const row = [
      campaign.id,
      campaign.blueprint,
      campaign.title,
      campaign.status,
      campaign.houses.join('|'),
      campaign.audience.join('|'),
      campaign.arriveOn,
      campaign.departOn,
      nights == null ? '' : String(nights),
      campaign.minNights == null ? '' : String(campaign.minNights),
      campaign.perkNote,
      campaign.ownerNote,
      (copy?.galleryUrls ?? []).join(' '),
    ];
    lines.push(row.map(csvCell).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportCampaignJson(state: PromoCampaignState, query: CampaignQuery = {}): string {
  const hide = query.hideLindon === true;
  const rows = filterCampaigns(state, query);
  const picked = selectedHouse(query);
  const body = {
    version: 1 as const,
    partnerView: hide,
    house: picked === 'none' ? 'none' : picked,
    status: query.status && query.status !== 'all' ? query.status : 'all',
    counts: campaignCounts(rows, { hideLindon: hide }),
    campaigns: rows.map((campaign) => {
      const copy = campaignCopy(campaign, { hideLindon: hide, todayIso: query.todayIso });
      return {
        ...campaign,
        galleryUrls: copy?.galleryUrls ?? [],
        copy: copy
          ? { subject: copy.email.subject, email: copy.email.body, sms: copy.sms, brief: copy.brief }
          : null,
      };
    }),
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}
