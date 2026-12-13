/**
 * 24/7 autonomous marketing tick.
 *
 * The loop launches, pauses, and shifts budget by itself. The only brakes are
 * the owner spend caps and the house rate floor. It does not wait for a person
 * to approve a campaign.
 *
 * Paid dispatch is honest. Missing Google or Meta credentials are
 * `awaiting_ad_credentials` / `ready_for_ad_credentials`. Email without a
 * consented list is `sandbox_dispatched`. Impressions and external charges stay
 * at zero until a real attribution event says otherwise.
 */

import { kvGet, kvPut } from './kv-json';
import type { SettingsEnv } from './kv';
import { getAllReservations } from './reservations-store';
import { denverToday, isRealDay } from '../../src/lib/market/dates';
import {
  UTAH_DEMAND_EVENTS,
  campaignSlug,
  computeOccupancyForecast,
  eachNight,
  generateCreativeCampaignConcept,
  matchEventsToGaps,
  parseDemandEvent,
  recommendDynamicRateAndOffer,
  scoreGap,
  slugify,
  upcomingEvents,
  detectVacancyGaps,
  type CampaignConcept,
  type StayInput,
} from '../../src/lib/demand-events';
import type {
  AudienceSegment,
  ChannelDispatch,
  ChannelSyncHealth,
  ChannelSyncState,
  ConnectorStatus,
  DemandEvent,
  DynamicOfferPage,
  GlobalMarketingPolicy,
  MarketingCampaign,
  MarketingChannel,
  MarketingDeskSnapshot,
  MuseAmandaReportEntry,
  OccupancyGap,
} from '../../src/lib/marketing-types';

export const POLICY_KEY = 'uml:marketingPolicy';
export const CAMPAIGN_KEY = 'uml:marketingCampaigns';
export const OFFER_KEY = 'uml:marketingOffers';
export const FEED_KEY = 'uml:marketingFeed';
export const AUDIENCE_KEY = 'uml:marketingAudiences';

const ICAL_FEEDS_KEY = 'icalFeeds';
const CALENDAR_BLOCKS_KEY = 'calendarBlocks';
const ICAL_STALE_MS = 30 * 60 * 1000;
const LAUNCH_FLOOR_CENTS = 100;
const MAX_LAUNCHES = 200;
const MAX_WITH_WINGS = 200;

export type MarketingEnv = SettingsEnv & {
  GOOGLE_ADS_DEVELOPER_TOKEN?: string;
  GOOGLE_ADS_CUSTOMER_ID?: string;
  GOOGLE_ADS_ACCESS_TOKEN?: string;
  META_ADS_ACCESS_TOKEN?: string;
  META_AD_ACCOUNT_ID?: string;
  RESEND_API_KEY?: string;
  DASHBOARD_PASSWORD?: string;
  CRON_SECRET?: string;
  MUSE_BOT_SECRET?: string;
  AMANDA_BOT_SECRET?: string;
};

export type SpendEntry = {
  id: string;
  at: string;
  day: string;
  month: string;
  campaignId: string;
  cents: number;
  reason: 'launch' | 'daily_commit' | 'reinvest';
  externalChargeCents: number;
};

export type CampaignStore = {
  campaigns: MarketingCampaign[];
  spendLog: SpendEntry[];
};

type AudienceStore = {
  segments: AudienceSegment[];
  customEvents: DemandEvent[];
};

type FeedStore = { entries: MuseAmandaReportEntry[] };

export type TickOptions = {
  asOf?: string;
  /** When set, the tick uses these stays and does not read the live book. */
  reservations?: readonly StayInput[];
  blocks?: readonly StayInput[];
  maxLaunches?: number;
};

export type MarketingTickResult = {
  ok: boolean;
  asOf: string;
  policy: GlobalMarketingPolicy;
  launched: MarketingCampaign[];
  campaigns: MarketingCampaign[];
  offers: DynamicOfferPage[];
  gaps: OccupancyGap[];
  forecast: MarketingDeskSnapshot['forecast'];
  feed: MuseAmandaReportEntry[];
  sync: ChannelSyncHealth;
  spendTodayCents: number;
  spendMonthCents: number;
  externalChargesCents: number;
  approvalRequired: false;
  pausedVariantIds: string[];
  scaled: Array<{ campaignId: string; deltaCents: number }>;
  error?: string;
};

const CHANNELS: MarketingChannel[] = ['google_ads', 'meta_ads', 'email_outreach', 'social_organic', 'landing_offer'];

export const DEFAULT_MARKETING_POLICY: GlobalMarketingPolicy = {
  autonomousMode: true,
  approvalGateRequired: false,
  monthlySpendCapCents: 150_000,
  dailySpendCapCents: 10_000,
  channelWeights: {
    google_ads: 0.4,
    meta_ads: 0.35,
    email_outreach: 0.1,
    social_organic: 0.05,
    landing_offer: 0.1,
  },
  autoReinvestWinners: true,
  autoPauseBelowRoas: 1,
  targetRoas: 2,
};

function envString(env: MarketingEnv, key: string): string {
  const value = (env as Record<string, unknown>)[key];
  return typeof value === 'string' ? value.trim() : '';
}

function wholeCents(value: unknown, fallback: number): number {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number) || number < 0) return fallback;
  return Math.round(number);
}

function nonNegative(value: unknown, fallback: number): number {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number) || number < 0) return fallback;
  return number;
}

function normalizeWeights(input: Partial<GlobalMarketingPolicy['channelWeights']> | undefined) {
  const merged = { ...DEFAULT_MARKETING_POLICY.channelWeights, ...input };
  const clean = { ...DEFAULT_MARKETING_POLICY.channelWeights };
  let sum = 0;
  for (const channel of CHANNELS) {
    const weight = Number(merged[channel]);
    clean[channel] = Number.isFinite(weight) && weight > 0 ? weight : 0;
    sum += clean[channel];
  }
  if (sum <= 0) return { ...DEFAULT_MARKETING_POLICY.channelWeights };
  for (const channel of CHANNELS) clean[channel] = clean[channel] / sum;
  return clean;
}

export function normalizePolicy(raw: Partial<GlobalMarketingPolicy> | null | undefined): GlobalMarketingPolicy {
  const monthlySpendCapCents = wholeCents(raw?.monthlySpendCapCents, DEFAULT_MARKETING_POLICY.monthlySpendCapCents);
  let dailySpendCapCents = wholeCents(raw?.dailySpendCapCents, DEFAULT_MARKETING_POLICY.dailySpendCapCents);
  if (dailySpendCapCents > monthlySpendCapCents) dailySpendCapCents = monthlySpendCapCents;
  const autoPauseBelowRoas = nonNegative(raw?.autoPauseBelowRoas, DEFAULT_MARKETING_POLICY.autoPauseBelowRoas);
  let targetRoas = nonNegative(raw?.targetRoas, DEFAULT_MARKETING_POLICY.targetRoas);
  if (targetRoas < autoPauseBelowRoas) targetRoas = autoPauseBelowRoas;
  return {
    autonomousMode: raw?.autonomousMode !== false,
    approvalGateRequired: false,
    monthlySpendCapCents,
    dailySpendCapCents,
    channelWeights: normalizeWeights(raw?.channelWeights),
    autoReinvestWinners: raw?.autoReinvestWinners !== false,
    autoPauseBelowRoas,
    targetRoas,
    updatedAt: raw?.updatedAt,
  };
}

export async function loadMarketingPolicy(env: MarketingEnv): Promise<GlobalMarketingPolicy> {
  const stored = await kvGet<Partial<GlobalMarketingPolicy> | null>(env, POLICY_KEY, null);
  return normalizePolicy(stored);
}

export async function saveMarketingPolicy(
  env: MarketingEnv,
  patch: Partial<GlobalMarketingPolicy>,
  options?: { announce?: boolean },
): Promise<GlobalMarketingPolicy> {
  const current = await loadMarketingPolicy(env);
  const next = normalizePolicy({ ...current, ...patch, updatedAt: new Date().toISOString() });
  await kvPut(env, POLICY_KEY, next);
  if (options?.announce) {
    const feed = await loadFeed(env);
    pushFeed(feed, {
      at: new Date().toISOString(),
      kind: 'policy',
      title: 'Marketing policy updated',
      body: `Muse & Amanda — owner caps are now ${money(next.dailySpendCapCents)} per day and ${money(next.monthlySpendCapCents)} per month. Autonomous mode is ${next.autonomousMode ? 'on' : 'off'}. Approval gates stay off.`,
    });
    await saveFeed(env, feed);
  }
  return next;
}

function emptyStore(): CampaignStore {
  return { campaigns: [], spendLog: [] };
}

export async function loadCampaignStore(env: MarketingEnv): Promise<CampaignStore> {
  const stored = await kvGet<CampaignStore | MarketingCampaign[] | null>(env, CAMPAIGN_KEY, null);
  if (!stored) return emptyStore();
  if (Array.isArray(stored)) return { campaigns: stored, spendLog: [] };
  return {
    campaigns: Array.isArray(stored.campaigns) ? stored.campaigns : [],
    spendLog: Array.isArray(stored.spendLog) ? stored.spendLog : [],
  };
}

export async function saveCampaignStore(env: MarketingEnv, store: CampaignStore): Promise<CampaignStore> {
  const next = {
    campaigns: store.campaigns,
    spendLog: store.spendLog.slice(-400),
  };
  await kvPut(env, CAMPAIGN_KEY, next);
  return next;
}

async function loadOffers(env: MarketingEnv): Promise<DynamicOfferPage[]> {
  const stored = await kvGet<DynamicOfferPage[] | null>(env, OFFER_KEY, null);
  return Array.isArray(stored) ? stored : [];
}

async function saveOffers(env: MarketingEnv, offers: DynamicOfferPage[]): Promise<void> {
  await kvPut(env, OFFER_KEY, offers.slice(-100));
}

async function loadFeed(env: MarketingEnv): Promise<MuseAmandaReportEntry[]> {
  const stored = await kvGet<FeedStore | MuseAmandaReportEntry[] | null>(env, FEED_KEY, null);
  if (!stored) return [];
  if (Array.isArray(stored)) return stored;
  return Array.isArray(stored.entries) ? stored.entries : [];
}

async function saveFeed(env: MarketingEnv, entries: MuseAmandaReportEntry[]): Promise<MuseAmandaReportEntry[]> {
  const next = entries.slice(-120);
  await kvPut(env, FEED_KEY, { entries: next });
  return next;
}

async function loadAudiences(env: MarketingEnv): Promise<AudienceStore> {
  const stored = await kvGet<AudienceStore | null>(env, AUDIENCE_KEY, null);
  return {
    segments: Array.isArray(stored?.segments) ? stored.segments : [],
    customEvents: Array.isArray(stored?.customEvents) ? stored.customEvents : [],
  };
}

async function saveAudiences(env: MarketingEnv, store: AudienceStore): Promise<void> {
  await kvPut(env, AUDIENCE_KEY, store);
}

function secretStrings(env: MarketingEnv): string[] {
  const keys = [
    'GOOGLE_ADS_DEVELOPER_TOKEN',
    'GOOGLE_ADS_ACCESS_TOKEN',
    'GOOGLE_ADS_CUSTOMER_ID',
    'META_ADS_ACCESS_TOKEN',
    'META_AD_ACCOUNT_ID',
    'RESEND_API_KEY',
    'DASHBOARD_PASSWORD',
    'CRON_SECRET',
    'MUSE_BOT_SECRET',
    'AMANDA_BOT_SECRET',
  ];
  const out: string[] = [];
  for (const key of keys) {
    const value = envString(env, key);
    if (value.length >= 8) out.push(value);
  }
  return out;
}

function scrubText(value: unknown, secrets: readonly string[]): string {
  let text = typeof value === 'string' ? value : '';
  text = text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '');
  for (const secret of secrets) text = text.split(secret).join('');
  return text.trim();
}

export function toPublicOffer(offer: DynamicOfferPage, secrets: readonly string[] = []): DynamicOfferPage {
  const highlights = Array.isArray(offer.highlights)
    ? offer.highlights.filter((item): item is string => typeof item === 'string').map((item) => scrubText(item, secrets)).filter(Boolean)
    : [];
  return {
    slug: scrubText(offer.slug, secrets),
    propertyId: scrubText(offer.propertyId, secrets),
    eyebrow: scrubText(offer.eyebrow, secrets),
    headline: scrubText(offer.headline, secrets),
    subheadline: scrubText(offer.subheadline, secrets),
    eventContext: scrubText(offer.eventContext, secrets),
    targetCheckIn: scrubText(offer.targetCheckIn, secrets),
    targetCheckOut: scrubText(offer.targetCheckOut, secrets),
    highlights,
    promoLabel: scrubText(offer.promoLabel, secrets),
    active: offer.active === true,
    createdAt: scrubText(offer.createdAt, secrets),
  };
}

export async function listPublicOffers(env: MarketingEnv): Promise<DynamicOfferPage[]> {
  const secrets = secretStrings(env);
  return (await loadOffers(env)).filter((offer) => offer.active === true).map((offer) => toPublicOffer(offer, secrets));
}

export async function getOfferBySlug(env: MarketingEnv, slug: string): Promise<DynamicOfferPage | null> {
  const secrets = secretStrings(env);
  const found = (await loadOffers(env)).find((offer) => offer.slug === slug && offer.active === true);
  return found ? toPublicOffer(found, secrets) : null;
}

function toStay(stay: StayInput): StayInput {
  return {
    propertyId: stay.propertyId,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    status: stay.status,
    units: stay.units,
    payout: typeof stay.payout === 'number' ? stay.payout : undefined,
  };
}

async function resolveStays(env: MarketingEnv, options?: TickOptions): Promise<StayInput[]> {
  if (options?.reservations) return options.reservations.map(toStay);
  const rows = await getAllReservations(env);
  return rows.map((row) =>
    toStay({
      propertyId: row.propertyId,
      checkIn: row.checkIn,
      checkOut: row.checkOut,
      status: row.status,
      units: row.units,
      payout: row.payout,
    }),
  );
}

async function resolveBlocks(env: MarketingEnv, options?: TickOptions): Promise<StayInput[]> {
  if (options?.blocks) return options.blocks.map(toStay);
  const blocks = await kvGet<Array<{ propertyId?: string; start?: string; end?: string }>>(env, CALENDAR_BLOCKS_KEY, []);
  if (!Array.isArray(blocks)) return [];
  return blocks
    .filter((block) => block && typeof block.propertyId === 'string' && typeof block.start === 'string' && typeof block.end === 'string')
    .map((block) => ({
      propertyId: block.propertyId as string,
      checkIn: block.start as string,
      checkOut: block.end as string,
      status: 'blocked',
      payout: 0,
    }));
}

type FeedShape = { ranch?: string; lindon?: string; river?: string; lastSyncedAt?: string };

export async function readChannelSync(env: MarketingEnv): Promise<ChannelSyncHealth> {
  const feeds = await kvGet<FeedShape>(env, ICAL_FEEDS_KEY, {});
  const urls = [feeds.ranch, feeds.lindon, feeds.river].filter((url): url is string => typeof url === 'string' && url.length > 0);
  const parsed = feeds.lastSyncedAt ? Date.parse(feeds.lastSyncedAt) : Number.NaN;
  const fresh = Number.isFinite(parsed) && Date.now() - parsed <= ICAL_STALE_MS;
  const named = (needle: string) => urls.some((url) => url.toLowerCase().includes(needle));
  const generic = urls.length > 0 && !named('airbnb') && !named('vrbo') && !named('booking');
  const channel = (id: ChannelSyncState['channel'], needle: string, genericApplies: boolean): ChannelSyncState => {
    const present = named(needle) || (genericApplies && generic);
    if (!present) {
      return {
        channel: id,
        state: 'unconfigured',
        detail:
          id === 'booking_com'
            ? 'No Booking.com feed is connected.'
            : 'No iCal feed is stored for this channel.',
      };
    }
    return {
      channel: id,
      state: fresh ? 'fresh' : 'stale',
      lastSyncedAt: feeds.lastSyncedAt,
      detail: fresh
        ? 'iCal feed synced within the last 30 minutes.'
        : feeds.lastSyncedAt
          ? `Last iCal sync was ${feeds.lastSyncedAt}.`
          : 'A feed URL is saved, and it has not synced yet.',
    };
  };
  return {
    airbnb: channel('airbnb', 'airbnb', true),
    vrbo: channel('vrbo', 'vrbo', true),
    booking_com: channel('booking_com', 'booking', false),
    direct: {
      channel: 'direct',
      state: 'live',
      detail: 'Direct stays are the reservation ledger on this site.',
    },
  };
}

function spentWhere(log: readonly SpendEntry[], pick: (entry: SpendEntry) => boolean): number {
  return log.reduce((sum, entry) => sum + (pick(entry) ? entry.cents : 0), 0);
}

function roomFor(log: readonly SpendEntry[], policy: GlobalMarketingPolicy, day: string): number {
  const today = spentWhere(log, (entry) => entry.day === day);
  const month = spentWhere(log, (entry) => entry.month === day.slice(0, 7));
  return Math.max(0, Math.min(policy.dailySpendCapCents - today, policy.monthlySpendCapCents - month));
}

function recomputeRoas(variant: MarketingCampaign['variants'][number]): void {
  variant.roas = variant.spendCents > 0 ? Math.round((variant.revenueCents / variant.spendCents) * 100) / 100 : 0;
}

function addVariantSpend(variant: MarketingCampaign['variants'][number], cents: number): void {
  variant.spendCents += cents;
  recomputeRoas(variant);
}

function splitSpend(campaign: MarketingCampaign, cents: number): void {
  const live = campaign.variants.filter((variant) => variant.status !== 'paused');
  const targets = live.length > 0 ? live : campaign.variants;
  if (targets.length === 0 || cents <= 0) return;
  const each = Math.floor(cents / targets.length);
  let leftover = cents - each * targets.length;
  for (const variant of targets) {
    const extra = leftover > 0 ? 1 : 0;
    if (leftover > 0) leftover -= 1;
    addVariantSpend(variant, each + extra);
  }
}

function commitSpend(
  store: CampaignStore,
  policy: GlobalMarketingPolicy,
  day: string,
  campaign: MarketingCampaign,
  cents: number,
  reason: SpendEntry['reason'],
  assign: (applied: number) => void,
): number {
  const applied = Math.min(Math.max(0, Math.round(cents)), roomFor(store.spendLog, policy, day));
  if (applied <= 0) return 0;
  store.spendLog.push({
    id: `spend-${campaign.id}-${day}-${store.spendLog.length + 1}`,
    at: `${day}T15:00:00.000Z`,
    day,
    month: day.slice(0, 7),
    campaignId: campaign.id,
    cents: applied,
    reason,
    externalChargeCents: 0,
  });
  campaign.spentCents += applied;
  assign(applied);
  return applied;
}

function rollupStatus(dispatch: readonly ChannelDispatch[]): ConnectorStatus {
  const paid = dispatch.filter((row) => row.channel === 'google_ads' || row.channel === 'meta_ads');
  if (paid.some((row) => row.status === 'awaiting_ad_credentials')) return 'awaiting_ad_credentials';
  if (paid.some((row) => row.status === 'ready_for_ad_credentials')) return 'ready_for_ad_credentials';
  if (paid.length > 0 && paid.every((row) => row.status === 'live_dispatched')) return 'live_dispatched';
  if (dispatch.some((row) => row.status === 'sandbox_dispatched')) return 'sandbox_dispatched';
  return 'awaiting_ad_credentials';
}

async function googleDispatch(env: MarketingEnv): Promise<ChannelDispatch> {
  const developer = envString(env, 'GOOGLE_ADS_DEVELOPER_TOKEN');
  const customer = envString(env, 'GOOGLE_ADS_CUSTOMER_ID');
  const access = envString(env, 'GOOGLE_ADS_ACCESS_TOKEN');
  if (!developer) {
    return {
      channel: 'google_ads',
      status: 'awaiting_ad_credentials',
      readiness: 'ready_for_ad_credentials',
      note: 'GOOGLE_ADS_DEVELOPER_TOKEN is not set. The search and Performance Max spec is stored as ready_for_ad_credentials. No request was sent. No impressions were purchased. No external charge was recorded.',
      externalChargeCents: 0,
      impressionsReported: 0,
    };
  }
  if (!customer || !access) {
    return {
      channel: 'google_ads',
      status: 'ready_for_ad_credentials',
      readiness: 'ready_for_ad_credentials',
      note: 'A developer token is set. The customer id or OAuth access token is still missing, so nothing was sent to Google.',
      externalChargeCents: 0,
      impressionsReported: 0,
    };
  }
  try {
    const response = await fetch(
      `https://googleads.googleapis.com/v18/customers/${encodeURIComponent(customer)}/googleAds:search`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${access}`,
          'developer-token': developer,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query: 'SELECT customer.id FROM customer LIMIT 1' }),
      },
    );
    if (!response.ok) {
      return {
        channel: 'google_ads',
        status: 'awaiting_ad_credentials',
        readiness: 'ready_for_ad_credentials',
        note: `Google Ads returned ${response.status}. No campaign was created and no charge was recorded.`,
        externalChargeCents: 0,
        impressionsReported: 0,
      };
    }
    return {
      channel: 'google_ads',
      status: 'live_dispatched',
      readiness: 'connected',
      note: 'Google Ads accepted an account check. Impressions stay at zero until attribution records them. No charge was invented from the check.',
      externalChargeCents: 0,
      impressionsReported: 0,
    };
  } catch {
    return {
      channel: 'google_ads',
      status: 'awaiting_ad_credentials',
      readiness: 'ready_for_ad_credentials',
      note: 'Google Ads could not be reached. No charge was recorded.',
      externalChargeCents: 0,
      impressionsReported: 0,
    };
  }
}

async function metaDispatch(env: MarketingEnv): Promise<ChannelDispatch> {
  const token = envString(env, 'META_ADS_ACCESS_TOKEN');
  const account = envString(env, 'META_AD_ACCOUNT_ID');
  if (!token) {
    return {
      channel: 'meta_ads',
      status: 'awaiting_ad_credentials',
      readiness: 'ready_for_ad_credentials',
      note: 'META_ADS_ACCESS_TOKEN is not set. The Facebook and Instagram spec is stored as ready_for_ad_credentials. No request was sent and no charge was recorded.',
      externalChargeCents: 0,
      impressionsReported: 0,
    };
  }
  if (!account) {
    return {
      channel: 'meta_ads',
      status: 'ready_for_ad_credentials',
      readiness: 'ready_for_ad_credentials',
      note: 'A Meta access token is set. The ad account id is still missing, so nothing was sent.',
      externalChargeCents: 0,
      impressionsReported: 0,
    };
  }
  try {
    const response = await fetch(
      `https://graph.facebook.com/v21.0/act_${encodeURIComponent(account)}?fields=id`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) {
      return {
        channel: 'meta_ads',
        status: 'awaiting_ad_credentials',
        readiness: 'ready_for_ad_credentials',
        note: `Meta returned ${response.status}. No campaign was created and no charge was recorded.`,
        externalChargeCents: 0,
        impressionsReported: 0,
      };
    }
    return {
      channel: 'meta_ads',
      status: 'live_dispatched',
      readiness: 'connected',
      note: 'Meta accepted an account check. Impressions stay at zero until attribution records them. No charge was invented.',
      externalChargeCents: 0,
      impressionsReported: 0,
    };
  } catch {
    return {
      channel: 'meta_ads',
      status: 'awaiting_ad_credentials',
      readiness: 'ready_for_ad_credentials',
      note: 'Meta could not be reached. No charge was recorded.',
      externalChargeCents: 0,
      impressionsReported: 0,
    };
  }
}

function emailDispatch(env: MarketingEnv): ChannelDispatch {
  const resend = envString(env, 'RESEND_API_KEY');
  return {
    channel: 'email_outreach',
    status: 'sandbox_dispatched',
    readiness: resend ? 'not_sent' : 'ready_for_ad_credentials',
    note: resend
      ? 'Resend is configured, but this segment has no consented addresses, so no email was sent.'
      : 'RESEND_API_KEY is not set. The outreach payload is stored and was not sent.',
    externalChargeCents: 0,
    impressionsReported: 0,
  };
}

async function buildDispatch(env: MarketingEnv, channels: readonly MarketingChannel[]): Promise<ChannelDispatch[]> {
  const rows: ChannelDispatch[] = [];
  for (const channel of channels) {
    if (channel === 'google_ads') rows.push(await googleDispatch(env));
    else if (channel === 'meta_ads') rows.push(await metaDispatch(env));
    else if (channel === 'email_outreach') rows.push(emailDispatch(env));
    else if (channel === 'social_organic') {
      rows.push({
        channel,
        status: 'sandbox_dispatched',
        readiness: 'not_sent',
        note: 'The organic post is queued here. No external social network was called.',
        externalChargeCents: 0,
        impressionsReported: 0,
      });
    } else {
      rows.push({
        channel: 'landing_offer',
        status: 'live_dispatched',
        readiness: 'connected',
        note: 'The dynamic offer is published on this site. That is not an ad-platform impression or charge.',
        externalChargeCents: 0,
        impressionsReported: 0,
      });
    }
  }
  return rows;
}

function landingUrl(slug: string): string {
  return `https://wilhite-portfolio.pages.dev/api/public/offers?slug=${encodeURIComponent(slug)}`;
}

function budgetAsk(gap: OccupancyGap): number {
  const boost = gap.matchedEvent?.estimatedDemandBoostPct ?? 0;
  return Math.min(7_500, Math.max(1_500, Math.round(2_500 * (1 + Math.min(boost, 80) / 100))));
}

function shouldLaunch(gap: OccupancyGap): boolean {
  const boost = gap.matchedEvent?.estimatedDemandBoostPct ?? 0;
  if (gap.matchedEvent && boost >= 25 && gap.nights >= 1) return true;
  return !gap.matchedEvent && gap.riskLevel === 'critical' && gap.daysOut <= 21 && gap.nights >= 2;
}

function alreadyCovered(campaigns: readonly MarketingCampaign[], gap: OccupancyGap): boolean {
  const slug = campaignSlug(gap.propertyId, gap.matchedEvent?.id, gap.checkIn);
  return campaigns.some(
    (campaign) =>
      campaign.status !== 'completed' &&
      (campaign.slug === slug ||
        (campaign.propertyId === gap.propertyId &&
          campaign.eventId === gap.matchedEvent?.id &&
          campaign.targetDates.checkIn === gap.checkIn)),
  );
}

type RankedGap = { gap: OccupancyGap; score: number };

function selectGaps(ranked: RankedGap[], campaigns: readonly MarketingCampaign[], limit: number): RankedGap[] {
  const chosen: RankedGap[] = [];
  for (const row of ranked) {
    if (chosen.length >= Math.min(limit, MAX_LAUNCHES)) break;
    if (!shouldLaunch(row.gap) || alreadyCovered(campaigns, row.gap)) continue;
    chosen.push(row);
  }
  for (const row of [...chosen]) {
    if (chosen.length >= MAX_WITH_WINGS) break;
    if (row.gap.propertyId !== 'river' || !row.gap.matchedEvent) continue;
    const category = row.gap.matchedEvent.category;
    if (category !== 'sports' && category !== 'festival' && category !== 'concert') continue;
    const wing = ranked.find(
      (candidate) =>
        candidate.gap.propertyId.startsWith('river:') &&
        candidate.gap.matchedEvent?.id === row.gap.matchedEvent?.id &&
        candidate.gap.recommendedStrategy === 'wing_split_offer' &&
        !chosen.includes(candidate) &&
        !alreadyCovered(campaigns, candidate.gap),
    );
    if (wing) chosen.push(wing);
  }
  return chosen;
}

function blankVariants(
  concept: CampaignConcept,
  ids?: string[],
): MarketingCampaign['variants'] {
  return concept.variants.slice(0, 3).map((variant, index) => ({
    id: ids?.[index] ?? (index === 0 ? 'A' : index === 1 ? 'B' : 'C'),
    headline: variant.headline,
    body: variant.body,
    cta: variant.cta,
    offer: variant.offer,
    impressions: 0,
    clicks: 0,
    quotes: 0,
    bookings: 0,
    revenueCents: 0,
    spendCents: 0,
    roas: 0,
    status: 'active' as const,
  }));
}

function paidSplit(policy: GlobalMarketingPolicy, dailyBudgetCents: number): { google: number; meta: number } {
  const paid = policy.channelWeights.google_ads + policy.channelWeights.meta_ads;
  if (paid <= 0) return { google: dailyBudgetCents, meta: 0 };
  const google = Math.round(dailyBudgetCents * (policy.channelWeights.google_ads / paid));
  return { google, meta: Math.max(0, dailyBudgetCents - google) };
}

async function materializeCampaign(
  env: MarketingEnv,
  policy: GlobalMarketingPolicy,
  concept: CampaignConcept,
  gap: OccupancyGap | undefined,
  dailyBudgetCents: number,
  at: string,
  variantIds?: string[],
): Promise<MarketingCampaign> {
  const channels = concept.channels;
  const dispatch = await buildDispatch(env, channels);
  const split = paidSplit(policy, dailyBudgetCents);
  return {
    id: `mkt-${concept.slug}`,
    slug: concept.slug,
    title: concept.title,
    propertyId: gap?.propertyId ?? concept.landing.propertyId,
    targetDates: {
      checkIn: gap?.checkIn ?? concept.landing.targetCheckIn,
      checkOut: gap?.checkOut ?? concept.landing.targetCheckOut,
    },
    eventId: gap?.matchedEvent?.id,
    channels,
    audienceSegment: concept.audienceSegment,
    status: 'learning',
    strategy: gap?.recommendedStrategy,
    dailyBudgetCents,
    spentCents: 0,
    variants: blankVariants(concept, variantIds),
    connectorStatus: rollupStatus(dispatch),
    dispatch,
    specs: {
      google: {
        kind: 'search_and_pmax',
        dailyBudgetCents: split.google,
        bidding: 'maximize_conversion_value',
        keywords: concept.keywords,
        geo: [gap?.matchedEvent?.fanbaseOrigin, 'Utah County, UT', 'Salt Lake County, UT'].filter(Boolean),
        finalUrl: landingUrl(concept.slug),
        headlines: concept.variants.map((variant) => variant.headline),
        descriptions: concept.variants.map((variant) => variant.body),
      },
      meta: {
        objective: 'OUTCOME_SALES',
        dailyBudgetCents: split.meta,
        geos: [gap?.matchedEvent?.fanbaseOrigin, 'Utah'].filter(Boolean),
        interests: [gap?.matchedEvent?.category ?? 'luxury travel', gap?.matchedEvent?.name ?? concept.title],
        lookalikeNote: 'A 1% lookalike is described here and is not created until the pixel and token are both live.',
        placements: ['facebook_feed', 'instagram_feed', 'instagram_stories'],
        primaryText: concept.variants[0]?.body ?? '',
      },
      email: { ...concept.email, recipientCount: 0 },
      social: concept.socialPost,
      landingUrl: landingUrl(concept.slug),
    },
    createdAt: at,
    updatedAt: at,
  };
}

function upsertOffer(offers: DynamicOfferPage[], concept: CampaignConcept, at: string): DynamicOfferPage {
  const next: DynamicOfferPage = { ...concept.landing, active: true, createdAt: at };
  const index = offers.findIndex((offer) => offer.slug === next.slug);
  if (index >= 0) {
    next.createdAt = offers[index]?.createdAt || at;
    offers[index] = next;
  } else {
    offers.push(next);
  }
  return next;
}

function pushFeed(
  feed: MuseAmandaReportEntry[],
  entry: Omit<MuseAmandaReportEntry, 'id' | 'at' | 'audience'> & { at: string },
): MuseAmandaReportEntry {
  const row: MuseAmandaReportEntry = {
    id: `feed-${entry.at}-${feed.length + 1}`,
    audience: 'muse_and_amanda',
    ...entry,
  };
  feed.push(row);
  return row;
}

function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function optimizeStore(
  store: CampaignStore,
  policy: GlobalMarketingPolicy,
  day: string,
): { pausedVariantIds: string[]; scaled: Array<{ campaignId: string; deltaCents: number }> } {
  const pausedVariantIds: string[] = [];
  const scaled: Array<{ campaignId: string; deltaCents: number }> = [];
  for (const campaign of store.campaigns) {
    if (campaign.targetDates.checkOut <= day && campaign.status !== 'paused') {
      campaign.status = 'completed';
      continue;
    }
    if (campaign.status === 'paused' || campaign.status === 'completed') continue;
    for (const variant of campaign.variants) {
      const sample = variant.impressions >= 100 || variant.clicks >= 15;
      if (sample && variant.spendCents > 0 && variant.roas < policy.autoPauseBelowRoas && variant.status !== 'paused') {
        variant.status = 'paused';
        pausedVariantIds.push(`${campaign.id}:${variant.id}`);
      }
    }
    const live = campaign.variants.filter((variant) => variant.status !== 'paused');
    if (live.length === 0) {
      campaign.status = 'paused';
      continue;
    }
    const winner = [...live].sort((a, b) => b.roas - a.roas || b.bookings - a.bookings)[0];
    if (!winner || winner.bookings <= 0 || winner.roas < policy.targetRoas) continue;
    winner.status = 'winner';
    campaign.status = 'active';
    if (!policy.autoReinvestWinners || campaign.lastScaledOn === day) continue;
    const extra = Math.round(campaign.dailyBudgetCents * 0.5);
    const applied = commitSpend(store, policy, day, campaign, extra, 'reinvest', (cents) => addVariantSpend(winner, cents));
    if (applied <= 0) continue;
    campaign.dailyBudgetCents += applied;
    campaign.lastScaledOn = day;
    campaign.updatedAt = `${day}T15:00:00.000Z`;
    scaled.push({ campaignId: campaign.id, deltaCents: applied });
  }
  const ordered = [...store.campaigns].sort((a, b) => {
    const rank = (campaign: MarketingCampaign) => (campaign.variants.some((variant) => variant.status === 'winner') ? 0 : 1);
    return rank(a) - rank(b);
  });
  for (const campaign of ordered) {
    if (campaign.status === 'paused' || campaign.status === 'completed') continue;
    const already = spentWhere(store.spendLog, (entry) => entry.campaignId === campaign.id && entry.day === day);
    const delta = campaign.dailyBudgetCents - already;
    if (delta <= 0) continue;
    commitSpend(store, policy, day, campaign, delta, 'daily_commit', (cents) => splitSpend(campaign, cents));
    campaign.updatedAt = `${day}T15:00:00.000Z`;
  }
  return { pausedVariantIds, scaled };
}

async function rankedGaps(stays: readonly StayInput[], events: readonly DemandEvent[], asOf: string): Promise<RankedGap[]> {
  const detected = detectVacancyGaps(stays, asOf, 90);
  const matched = matchEventsToGaps(detected, events, asOf, stays);
  return matched
    .map((gap) => {
      const offer = recommendDynamicRateAndOffer({
        propertyId: gap.propertyId,
        checkIn: gap.checkIn,
        checkOut: gap.checkOut,
        strategy: gap.recommendedStrategy,
        event: gap.matchedEvent,
      });
      return { gap, offer, score: offer.sellable ? scoreGap(gap, offer) : 0 };
    })
    .filter((row) => row.offer.sellable)
    .sort((a, b) => b.score - a.score || a.gap.checkIn.localeCompare(b.gap.checkIn))
    .map(({ gap, score }) => ({ gap, score }));
}

export async function readMarketingDesk(env: MarketingEnv, options?: TickOptions): Promise<MarketingDeskSnapshot> {
  const asOf = options?.asOf && isRealDay(options.asOf) ? options.asOf : denverToday();
  const policy = await loadMarketingPolicy(env);
  const [stays, blocks, store, offers, feed, audiences, sync] = await Promise.all([
    resolveStays(env, options),
    resolveBlocks(env, options),
    loadCampaignStore(env),
    loadOffers(env),
    loadFeed(env),
    loadAudiences(env),
    readChannelSync(env),
  ]);
  const calendar = [...stays, ...blocks];
  const events = [...UTAH_DEMAND_EVENTS, ...audiences.customEvents];
  const ranked = await rankedGaps(calendar, events, asOf);
  const secrets = secretStrings(env);
  return {
    ok: true,
    asOf,
    policy,
    forecast: computeOccupancyForecast(stays, asOf, events),
    gaps: ranked.slice(0, 48).map((row) => row.gap),
    campaigns: store.campaigns,
    offers: offers.filter((offer) => offer.active).map((offer) => toPublicOffer(offer, secrets)),
    sync,
    feed,
    upcomingEvents: upcomingEvents(asOf, 90, events),
    spendTodayCents: spentWhere(store.spendLog, (entry) => entry.day === asOf),
    spendMonthCents: spentWhere(store.spendLog, (entry) => entry.month === asOf.slice(0, 7)),
    externalChargesCents: store.spendLog.reduce((sum, entry) => sum + (entry.externalChargeCents || 0), 0),
    approvalGateRequired: false,
    autonomousMode: policy.autonomousMode,
  };
}

export async function runAutonomousMarketingTick(env: MarketingEnv, options?: TickOptions): Promise<MarketingTickResult> {
  const asOf = options?.asOf ?? denverToday();
  if (!isRealDay(asOf)) {
    return {
      ok: false,
      asOf,
      policy: DEFAULT_MARKETING_POLICY,
      launched: [],
      campaigns: [],
      offers: [],
      gaps: [],
      forecast: [],
      feed: [],
      sync: await readChannelSync(env).catch(() => emptySync()),
      spendTodayCents: 0,
      spendMonthCents: 0,
      externalChargesCents: 0,
      approvalRequired: false,
      pausedVariantIds: [],
      scaled: [],
      error: 'The tick needs a real calendar day.',
    };
  }
  try {
    const policy = await loadMarketingPolicy(env);
    const stays = await resolveStays(env, options);
    const blocks = await resolveBlocks(env, options);
    const calendar = [...stays, ...blocks];
    const audiences = await loadAudiences(env);
    const events = [...UTAH_DEMAND_EVENTS, ...audiences.customEvents];
    const store = await loadCampaignStore(env);
    const offers = await loadOffers(env);
    const feed = await loadFeed(env);
    const sync = await readChannelSync(env);
    const forecast = computeOccupancyForecast(stays, asOf, events);
    const ranked = await rankedGaps(calendar, events, asOf);
    const launched: MarketingCampaign[] = [];
    let pausedVariantIds: string[] = [];
    let scaled: Array<{ campaignId: string; deltaCents: number }> = [];

    if (!policy.autonomousMode) {
      pushFeed(feed, {
        at: `${asOf}T15:00:00.000Z`,
        kind: 'tick',
        title: `Autonomous mode is off · ${asOf}`,
        body: 'Muse & Amanda — the owner switched autonomous mode off. No campaign was launched and nothing is waiting for approval. Approval gates stay off; this is the spend switch, not a sign-off queue.',
      });
    } else {
      const optimized = optimizeStore(store, policy, asOf);
      pausedVariantIds = optimized.pausedVariantIds;
      scaled = optimized.scaled;
      const chosen = selectGaps(ranked, store.campaigns, options?.maxLaunches ?? MAX_LAUNCHES);
      for (const row of chosen) {
        if (roomFor(store.spendLog, policy, asOf) < LAUNCH_FLOOR_CENTS) break;
        const offer = recommendDynamicRateAndOffer({
          propertyId: row.gap.propertyId,
          checkIn: row.gap.checkIn,
          checkOut: row.gap.checkOut,
          strategy: row.gap.recommendedStrategy,
          event: row.gap.matchedEvent,
        });
        if (!offer.sellable || offer.recommendedNightlyCents < offer.floorCents) continue;
        const concept = generateCreativeCampaignConcept(row.gap, offer);
        if (store.campaigns.some((campaign) => campaign.slug === concept.slug)) continue;
        const ask = Math.min(budgetAsk(row.gap), roomFor(store.spendLog, policy, asOf));
        if (ask < LAUNCH_FLOOR_CENTS) break;
        const at = `${asOf}T15:00:00.000Z`;
        const campaign = await materializeCampaign(env, policy, concept, row.gap, ask, at);
        const applied = commitSpend(store, policy, asOf, campaign, ask, 'launch', (cents) => splitSpend(campaign, cents));
        if (applied <= 0) break;
        campaign.dailyBudgetCents = applied;
        campaign.updatedAt = at;
        store.campaigns.push(campaign);
        upsertOffer(offers, concept, at);
        launched.push(campaign);
        pushFeed(feed, {
          at,
          kind: 'launch',
          title: `Launched ${campaign.title}`,
          body: `Muse & Amanda — launched “${campaign.title}” for ${campaign.targetDates.checkIn} without an approval gate. Connector ${campaign.connectorStatus}. Budget committed ${money(applied)} under the owner cap. External ad charges ${money(0)}.`,
          campaignId: campaign.id,
          propertyId: campaign.propertyId,
          spendDeltaCents: applied,
          connectorStatus: campaign.connectorStatus,
        });
      }
      for (const pause of pausedVariantIds) {
        pushFeed(feed, {
          at: `${asOf}T15:00:01.000Z`,
          kind: 'pause',
          title: `Paused ${pause}`,
          body: `Muse & Amanda — paused underperforming variant ${pause}. ROAS was under ${policy.autoPauseBelowRoas}. No approval was requested.`,
          campaignId: pause.split(':')[0],
        });
      }
      for (const shift of scaled) {
        pushFeed(feed, {
          at: `${asOf}T15:00:02.000Z`,
          kind: 'budget',
          title: `Reinvested into ${shift.campaignId}`,
          body: `Muse & Amanda — reinvested ${money(shift.deltaCents)} into the winning variant. The shift stays inside the daily and monthly caps. No external charge was invented.`,
          campaignId: shift.campaignId,
          spendDeltaCents: shift.deltaCents,
        });
      }
      const today = spentWhere(store.spendLog, (entry) => entry.day === asOf);
      const month = spentWhere(store.spendLog, (entry) => entry.month === asOf.slice(0, 7));
      pushFeed(feed, {
        at: `${asOf}T15:00:03.000Z`,
        kind: 'tick',
        title: `Autonomous tick ${asOf}`,
        body: [
          'Muse & Amanda — autonomous tick. Approval gates are off. Nothing waited for sign-off.',
          `Owner cap ${money(policy.dailySpendCapCents)} today and ${money(policy.monthlySpendCapCents)} this month.`,
          `Committed today ${money(today)} of ${money(month)} this month. External ad charges ${money(0)}.`,
          launched.length > 0
            ? `Launched ${launched.length} campaign${launched.length === 1 ? '' : 's'}.`
            : 'No new campaign. The cap, existing coverage, or the calendar left nothing new to buy.',
          pausedVariantIds.length > 0 ? `Paused ${pausedVariantIds.length} variant${pausedVariantIds.length === 1 ? '' : 's'}.` : '',
          scaled.length > 0 ? `Reinvested budget into ${scaled.length} winner${scaled.length === 1 ? '' : 's'}.` : '',
          'Paid channels report awaiting_ad_credentials until Google and Meta tokens are provisioned. Email is sandbox_dispatched when it is not sent.',
        ]
          .filter(Boolean)
          .join(' '),
      });
    }

    for (const campaign of store.campaigns) {
      const offer = offers.find((row) => row.slug === campaign.slug);
      if (!offer) continue;
      offer.active = campaign.status === 'learning' || campaign.status === 'active';
    }
    policy.updatedAt = `${asOf}T15:00:00.000Z`;
    await saveMarketingPolicy(env, policy);
    await saveCampaignStore(env, store);
    await saveOffers(env, offers);
    const savedFeed = await saveFeed(env, feed);
    const secrets = secretStrings(env);
    return {
      ok: true,
      asOf,
      policy,
      launched,
      campaigns: store.campaigns,
      offers: offers.filter((offer) => offer.active).map((offer) => toPublicOffer(offer, secrets)),
      gaps: ranked.slice(0, 48).map((row) => row.gap),
      forecast,
      feed: savedFeed,
      sync,
      spendTodayCents: spentWhere(store.spendLog, (entry) => entry.day === asOf),
      spendMonthCents: spentWhere(store.spendLog, (entry) => entry.month === asOf.slice(0, 7)),
      externalChargesCents: store.spendLog.reduce((sum, entry) => sum + (entry.externalChargeCents || 0), 0),
      approvalRequired: false,
      pausedVariantIds,
      scaled,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'The marketing tick failed.';
    return {
      ok: false,
      asOf,
      policy: DEFAULT_MARKETING_POLICY,
      launched: [],
      campaigns: [],
      offers: [],
      gaps: [],
      forecast: [],
      feed: [],
      sync: emptySync(),
      spendTodayCents: 0,
      spendMonthCents: 0,
      externalChargesCents: 0,
      approvalRequired: false,
      pausedVariantIds: [],
      scaled: [],
      error: message,
    };
  }
}

function emptySync(): ChannelSyncHealth {
  const blank = (channel: ChannelSyncState['channel'], detail: string): ChannelSyncState => ({
    channel,
    state: 'unconfigured',
    detail,
  });
  return {
    airbnb: blank('airbnb', 'Sync could not be read.'),
    vrbo: blank('vrbo', 'Sync could not be read.'),
    booking_com: blank('booking_com', 'Sync could not be read.'),
    direct: { channel: 'direct', state: 'live', detail: 'Direct stays are the reservation ledger on this site.' },
  };
}

export async function recordCampaignAttribution(
  env: MarketingEnv,
  campaignId: string,
  variantId: string,
  event: { type: 'impression' | 'click' | 'quote' | 'booking'; count?: number; revenueCents?: number },
): Promise<{ ok: true; campaign: MarketingCampaign } | { ok: false; error: string }> {
  const store = await loadCampaignStore(env);
  const campaign = store.campaigns.find((row) => row.id === campaignId || row.slug === campaignId);
  if (!campaign) return { ok: false, error: 'No campaign with that id.' };
  const variant = campaign.variants.find((row) => row.id === variantId);
  if (!variant) return { ok: false, error: 'No variant with that id.' };
  const count = Math.min(10_000, Math.max(1, Math.round(event.count ?? 1)));
  if (event.type === 'impression') variant.impressions += count;
  else if (event.type === 'click') variant.clicks += count;
  else if (event.type === 'quote') variant.quotes += count;
  else {
    variant.bookings += count;
    const revenue = Number(event.revenueCents ?? 0);
    if (Number.isFinite(revenue)) variant.revenueCents += Math.round(revenue);
  }
  recomputeRoas(variant);
  campaign.updatedAt = new Date().toISOString();
  await saveCampaignStore(env, store);
  const feed = await loadFeed(env);
  pushFeed(feed, {
    at: new Date().toISOString(),
    kind: 'attribution',
    title: `Attribution ${event.type} · ${variantId}`,
    body: `Muse & Amanda — recorded ${count} ${event.type}${event.type === 'booking' ? ` worth ${money(Math.round(Number(event.revenueCents) || 0))}` : ''} on ${campaign.title}, variant ${variantId}. The next tick reinvests from this, with no approval step.`,
    campaignId: campaign.id,
    propertyId: campaign.propertyId,
  });
  await saveFeed(env, feed);
  return { ok: true, campaign };
}

export type CustomCampaignInput = {
  title?: string;
  propertyId: string;
  checkIn: string;
  checkOut: string;
  audienceSegment?: string;
  dailyBudgetCents?: number;
  channels?: MarketingChannel[];
  eventId?: string;
  variants?: Array<{ id?: string; headline: string; body: string; cta: string; offer: string }>;
};

export async function createCustomCampaign(
  env: MarketingEnv,
  input: CustomCampaignInput,
  asOf = denverToday(),
): Promise<{ ok: true; campaign: MarketingCampaign; offer: DynamicOfferPage; created: boolean } | { ok: false; error: string }> {
  if (!isRealDay(input.checkIn) || !isRealDay(input.checkOut) || input.checkOut <= input.checkIn) {
    return { ok: false, error: 'Check-in and check-out need to be real dates.' };
  }
  const house = input.propertyId === 'ranch' || input.propertyId === 'lindon' || input.propertyId === 'river' || input.propertyId.startsWith('river:')
    ? input.propertyId
    : '';
  if (!house) return { ok: false, error: 'Pick River, Ranch, Lindon, or a River wing.' };
  const policy = await loadMarketingPolicy(env);
  const store = await loadCampaignStore(env);
  const title = (input.title ?? 'Custom stay').trim() || 'Custom stay';
  const slug = `custom-${slugify(`${house}-${input.checkIn}-${title}`)}`;
  const existing = store.campaigns.find((campaign) => campaign.slug === slug);
  const offers = await loadOffers(env);
  if (existing) {
    const offer = offers.find((row) => row.slug === slug);
    return {
      ok: true,
      campaign: existing,
      offer: offer ? toPublicOffer(offer, secretStrings(env)) : toPublicOffer({
        slug,
        propertyId: house,
        eyebrow: 'CUSTOM',
        headline: title,
        subheadline: title,
        eventContext: title,
        targetCheckIn: input.checkIn,
        targetCheckOut: input.checkOut,
        highlights: [title],
        promoLabel: title,
        active: true,
        createdAt: existing.createdAt,
      }, secretStrings(env)),
      created: false,
    };
  }
  const room = roomFor(store.spendLog, policy, isRealDay(asOf) ? asOf : denverToday());
  if (room < LAUNCH_FLOOR_CENTS) {
    return { ok: false, error: 'The owner spend cap has no room left today or this month.' };
  }
  const day = isRealDay(asOf) ? asOf : denverToday();
  const audiences = await loadAudiences(env);
  const event = [...UTAH_DEMAND_EVENTS, ...audiences.customEvents].find((row) => row.id === input.eventId);
  const gap: OccupancyGap = {
    propertyId: house,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    nights: eachNight(input.checkIn, input.checkOut).length,
    daysOut: 0,
    riskLevel: 'watch',
    matchedEvent: event,
    recommendedStrategy: house.startsWith('river:') ? 'wing_split_offer' : event ? 'event_campaign' : 'last_minute_promo',
  };
  const rate = recommendDynamicRateAndOffer({
    propertyId: house,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    strategy: gap.recommendedStrategy,
    event,
  });
  if (!rate.sellable || rate.recommendedNightlyCents < rate.floorCents) {
    return { ok: false, error: 'Those nights are under the house floor or not on the rate card.' };
  }
  const concept = generateCreativeCampaignConcept(gap, rate);
  concept.slug = slug;
  concept.landing.slug = slug;
  concept.title = title;
  if (input.audienceSegment?.trim()) concept.audienceSegment = input.audienceSegment.trim();
  if (input.channels && input.channels.length > 0) concept.channels = input.channels;
  if (input.variants && input.variants.length >= 1) {
    concept.variants = input.variants.map((variant) => ({
      headline: variant.headline,
      body: variant.body,
      cta: variant.cta,
      offer: variant.offer,
    }));
    concept.landing.headline = input.variants[0]!.headline;
    concept.landing.subheadline = input.variants[1]?.headline ?? input.variants[0]!.headline;
  }
  const ask = Math.min(wholeCents(input.dailyBudgetCents, budgetAsk(gap)), room);
  if (ask < LAUNCH_FLOOR_CENTS) {
    return { ok: false, error: 'The owner spend cap has no room left today or this month.' };
  }
  const at = `${day}T15:00:00.000Z`;
  const campaign = await materializeCampaign(
    env,
    policy,
    concept,
    gap,
    ask,
    at,
    input.variants?.map((variant, index) => variant.id || (index === 0 ? 'A' : 'B')),
  );
  campaign.slug = slug;
  campaign.id = `mkt-${slug}`;
  if (input.eventId) campaign.eventId = input.eventId;
  const applied = commitSpend(store, policy, day, campaign, ask, 'launch', (cents) => splitSpend(campaign, cents));
  if (applied < LAUNCH_FLOOR_CENTS && applied !== ask) {
    return { ok: false, error: 'The owner spend cap has no room left today or this month.' };
  }
  if (applied <= 0) return { ok: false, error: 'The owner spend cap has no room left today or this month.' };
  campaign.dailyBudgetCents = applied;
  store.campaigns.push(campaign);
  const offer = upsertOffer(offers, concept, at);
  await saveCampaignStore(env, store);
  await saveOffers(env, offers);
  const feed = await loadFeed(env);
  pushFeed(feed, {
    at,
    kind: 'launch',
    title: `Launched ${campaign.title}`,
    body: `Muse & Amanda — custom campaign “${campaign.title}” launched with no approval gate. Committed ${money(applied)}. Connector ${campaign.connectorStatus}. External charges ${money(0)}.`,
    campaignId: campaign.id,
    propertyId: campaign.propertyId,
    spendDeltaCents: applied,
    connectorStatus: campaign.connectorStatus,
  });
  await saveFeed(env, feed);
  return { ok: true, campaign, offer: toPublicOffer(offer, secretStrings(env)), created: true };
}

export async function toggleCampaignStatus(
  env: MarketingEnv,
  campaignId: string,
  status: 'paused' | 'active' | 'learning',
): Promise<{ ok: true; campaign: MarketingCampaign } | { ok: false; error: string }> {
  const store = await loadCampaignStore(env);
  const campaign = store.campaigns.find((row) => row.id === campaignId || row.slug === campaignId);
  if (!campaign) return { ok: false, error: 'No campaign with that id.' };
  campaign.status = status === 'active' ? 'learning' : status;
  campaign.updatedAt = new Date().toISOString();
  if (status !== 'paused') {
    for (const variant of campaign.variants) {
      if (variant.status === 'paused' || variant.status === 'winner') variant.status = 'active';
    }
    campaign.lastScaledOn = undefined;
  }
  await saveCampaignStore(env, store);
  const offers = await loadOffers(env);
  const offer = offers.find((row) => row.slug === campaign.slug);
  if (offer) {
    offer.active = status !== 'paused';
    await saveOffers(env, offers);
  }
  const feed = await loadFeed(env);
  pushFeed(feed, {
    at: new Date().toISOString(),
    kind: status === 'paused' ? 'pause' : 'launch',
    title: status === 'paused' ? `Paused ${campaign.title}` : `Resumed ${campaign.title}`,
    body: `Muse & Amanda — ${status === 'paused' ? 'paused' : 'resumed'} “${campaign.title}” directly. No approval queue.`,
    campaignId: campaign.id,
    propertyId: campaign.propertyId,
  });
  await saveFeed(env, feed);
  return { ok: true, campaign };
}

function scrubUnknown(value: unknown): unknown {
  if (typeof value === 'string') return value.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '').trim();
  if (Array.isArray(value)) return value.map(scrubUnknown);
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value)) {
    if (/email|phone|password|token|secret|guestname/i.test(key)) continue;
    out[key] = scrubUnknown(inner);
  }
  return out;
}

export async function addCustomEvent(
  env: MarketingEnv,
  input: unknown,
): Promise<{ ok: true; event: DemandEvent } | { ok: false; error: string }> {
  const parsed = parseDemandEvent(scrubUnknown(input));
  if (!parsed.ok) return parsed;
  const store = await loadAudiences(env);
  store.customEvents = [...store.customEvents.filter((event) => event.id !== parsed.event.id), parsed.event];
  await saveAudiences(env, store);
  const feed = await loadFeed(env);
  pushFeed(feed, {
    at: new Date().toISOString(),
    kind: 'policy',
    title: `Added ${parsed.event.name}`,
    body: `Muse & Amanda — added demand event “${parsed.event.name}” to the catalyst calendar. The next tick can match it with no approval step.`,
  });
  await saveFeed(env, feed);
  return parsed;
}

export async function addAudienceSegment(
  env: MarketingEnv,
  input: unknown,
): Promise<{ ok: true; segment: AudienceSegment } | { ok: false; error: string }> {
  const scrubbed = scrubUnknown(input) as Record<string, unknown>;
  const name = typeof scrubbed.name === 'string' ? scrubbed.name.trim() : '';
  if (!name) return { ok: false, error: 'A segment needs a name.' };
  const list = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((item) => item.trim()) : [];
  const segment: AudienceSegment = {
    id: slugify(typeof scrubbed.id === 'string' && scrubbed.id.trim() ? scrubbed.id : name),
    name,
    description: typeof scrubbed.description === 'string' ? scrubbed.description.trim() : '',
    originMarkets: list(scrubbed.originMarkets),
    interests: list(scrubbed.interests),
    propertyIds: list(scrubbed.propertyIds).filter((id) => id === 'ranch' || id === 'lindon' || id === 'river' || id.startsWith('river:')),
  };
  const store = await loadAudiences(env);
  store.segments = [...store.segments.filter((row) => row.id !== segment.id), segment];
  await saveAudiences(env, store);
  const feed = await loadFeed(env);
  pushFeed(feed, {
    at: new Date().toISOString(),
    kind: 'policy',
    title: `Audience ${segment.name}`,
    body: `Muse & Amanda — saved audience “${segment.name}”. Addresses are not stored on the segment.`,
  });
  await saveFeed(env, feed);
  return { ok: true, segment };
}

export async function loadAudienceStore(env: MarketingEnv): Promise<AudienceStore> {
  return loadAudiences(env);
}
