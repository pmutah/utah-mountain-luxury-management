/**
 * Schemas for the 9-skill autonomous CMO suite.
 *
 * This file is the contract the engine, the host route, and the console share.
 * It does not read KV, call an ad platform, or launch a campaign.
 */

export const HARD_GLOBAL_SPEND_CAP_USD = 250;

export const AUTONOMOUS_POLICY = {
  autonomousMode: true as const,
  approvalGateRequired: false as const,
};

export const MARKETING_SKILLS_STATE_KEY = 'uml:marketingSkillsState';
export const MARKETING_PARTNERSHIPS_KEY = 'uml:marketingPartnerships';
export const MARKETING_MULTIVARIATE_KEY = 'uml:marketingMultivariate';

export const MARKETING_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type MarketingHouseId = (typeof MARKETING_HOUSES)[number];

export const AUDIENCE_SEGMENT_IDS = [
  'visiting-big12',
  'multi-gen-reunion',
  'sundance-ski',
  'luxury-wedding',
  'silicon-slopes',
  'past-guest',
  'abandoned-quote',
] as const;
export type AudienceSegmentId = (typeof AUDIENCE_SEGMENT_IDS)[number];

export const MEDIA_CHANNEL_IDS = ['google_search', 'google_pmax', 'meta_lookalike', 'meta_geofence'] as const;
export type MediaChannelId = (typeof MEDIA_CHANNEL_IDS)[number];

export const CHANNEL_IDS = [...MEDIA_CHANNEL_IDS, 'email', 'sms', 'social_organic'] as const;
export type ChannelId = (typeof CHANNEL_IDS)[number];

export const LEAD_WINDOWS = ['7d', '21d', '45d', '90d'] as const;
export type LeadWindow = (typeof LEAD_WINDOWS)[number];
export type LeadDecision = LeadWindow | 'beyond' | 'passed';

export const MARKETING_SKILLS = [
  {
    id: 'audience',
    title: 'Audience research',
    fn: 'buildAudienceSegments',
    detail: 'Traveler personas and targeting specs.',
  },
  {
    id: 'events',
    title: 'Event triggers',
    fn: 'evaluateEventTriggers',
    detail: 'Utah calendar catalysts and lead-time windows.',
  },
  {
    id: 'channels',
    title: 'Multi-channel orchestrator',
    fn: 'orchestrateMultiChannelPlan',
    detail: 'Google, Meta, email, SMS, and organic under one cap.',
  },
  {
    id: 'creative',
    title: 'Multivariate creative',
    fn: 'generateMultivariateMatrix',
    detail: 'Headline, angle, value, and call to action, with a statistical winner.',
  },
  {
    id: 'attribution',
    title: 'Booked-night attribution',
    fn: 'computeBookedNightAttribution',
    detail: 'Cost per booked night, ROAS, and reinvestment weights.',
  },
  {
    id: 'retargeting',
    title: 'Retargeting',
    fn: 'buildRetargetingTriggers',
    detail: 'Abandoned quotes and one-year guest anniversaries.',
  },
  {
    id: 'seo',
    title: 'Local SEO and reviews',
    fn: 'generateLocalSeoAndReviewPlan',
    detail: 'Long-tail Utah queries and post-stay review asks.',
  },
  {
    id: 'partnerships',
    title: 'Partnership outreach',
    fn: 'generatePartnershipOutreach',
    detail: 'Venues, outfitters, alumni, and retreat planners.',
  },
  {
    id: 'briefing',
    title: 'Daily phone briefing',
    fn: 'composeDailyMarketingBriefing',
    detail: 'A 60-second script for Muse, Amanda, and Nora.',
  },
] as const;

export type MarketingSkillId = (typeof MARKETING_SKILLS)[number]['id'];

export type SkillTile = {
  id: MarketingSkillId;
  title: string;
  fn: string;
  status: 'ACTIVE';
  mode: 'AUTONOMOUS';
  approvalGateRequired: false;
  lastRunAt: string | null;
  summary: string;
};

export type TargetingSpec = {
  geos: string[];
  interests: string[];
  keywords: string[];
  lookalikes: string[];
  geoFences: string[];
  exclusions: string[];
};

export type AudienceSegment = {
  id: AudienceSegmentId;
  name: string;
  persona: string;
  party: { min: number; max: number };
  houses: MarketingHouseId[];
  primaryHouse: MarketingHouseId;
  channels: ChannelId[];
  targeting: TargetingSpec;
  angles: string[];
  sms: 'opted_in_only' | 'never';
};

export type EventKind =
  | 'ski_holiday'
  | 'film'
  | 'graduation'
  | 'sports'
  | 'foliage'
  | 'wedding'
  | 'offsite'
  | 'reunion';

export type DateConfidence = 'published' | 'computed_holiday' | 'seasonal_window';

export type EventTrigger = {
  id: string;
  name: string;
  kind: EventKind;
  startsOn: string;
  endsOn: string;
  daysUntil: number;
  window: LeadDecision;
  recommendation: 'launch' | 'watch' | 'passed';
  launched: boolean;
  house: MarketingHouseId;
  segmentId: AudienceSegmentId;
  dateConfidence: DateConfidence;
  sourceNote: string;
  honestNote: string;
  message: string;
  funding: 'global_daily_cap';
};

export type ConnectorId = 'google_ads' | 'meta_ads' | 'email' | 'twilio_sms' | 'social_organic';

export type ConnectorMode = 'not_connected' | 'credentials_present_not_queried' | 'in_house_unmetered';

export type ConnectorStatus = {
  id: ConnectorId;
  label: string;
  mode: ConnectorMode;
  /** Always null unless a live platform response is passed in. This suite does not invent a count. */
  impressions: null;
  /** Dollars this run actually charged. Stays 0 when no platform call was made. */
  chargedUsd: number;
  queriedLive: false;
  note: string;
};

export type ChannelAllocation = {
  id: ChannelId;
  label: string;
  allocatedUsd: number;
  chargedUsd: number;
  weight: number;
  note: string;
};

export type ChannelPlan = {
  capUsd: number;
  allocatedUsd: number;
  chargedThisRunUsd: 0;
  withinCap: true;
  approvalGateRequired: false;
  autonomousMode: true;
  smsPolicy: 'opted_in_vips_only';
  channels: ChannelAllocation[];
};

export type SpendDecision = {
  ok: boolean;
  allocatedUsd: number;
  chargedUsd: 0;
  capUsd: number;
  autonomousMode: true;
  approvalGateRequired: false;
  pendingApproval: null;
  reason: string;
};

export type Interval = { lower: number; upper: number; center: number };

export type BayesianInterval = Interval & {
  alpha: number;
  beta: number;
  method: 'beta_posterior_central_95' | 'beta_normal_approximation';
};

export type VariantStatus = 'learning' | 'contending' | 'winner' | 'paused';

export type CreativeVariant = {
  id: string;
  house: MarketingHouseId;
  eventId: string;
  segmentId: AudienceSegmentId;
  headline: string;
  luxuryAngle: string;
  valueProp: string;
  cta: string;
  status: VariantStatus;
  trials: number;
  conversions: number;
  wilson: Interval;
  bayesian: BayesianInterval;
  budgetWeight: number;
  allocatedUsd: number;
  badge: string;
};

export type MultivariateMatrix = {
  id: string;
  house: MarketingHouseId;
  eventId: string;
  eventName: string;
  segmentId: AudienceSegmentId;
  saved: boolean;
  winnerId: string | null;
  capUsd: number;
  allocatedUsd: number;
  variants: CreativeVariant[];
};

export type VariantResult = {
  variantId: string;
  trials: number;
  conversions: number;
};

export type SpendBasis = 'charged' | 'allocated_plan';

export type AttributionObservation = {
  channel: ChannelId;
  clicks: number;
  quoteStarts: number;
  directHolds: number;
  bookedNights: number;
  grossRevenueUsd: number;
  spendUsd: number;
  spendBasis: SpendBasis;
};

export type ChannelAttribution = {
  channel: ChannelId;
  clicks: number;
  quoteStarts: number;
  directHolds: number;
  bookedNights: number;
  grossRevenueUsd: number;
  spendUsd: number;
  spendBasis: SpendBasis | 'none';
  /** Null when there is no spend or no booked night. Never infinity. */
  cpbnUsd: number | null;
  /** Null when spend is 0. A plan-basis ROAS is provisional. */
  roas: number | null;
  roasProvisional: boolean;
  reinvestmentWeight: number;
};

export type AttributionReport = {
  channels: ChannelAttribution[];
  bookedNights: number;
  grossRevenueUsd: number;
  spendUsd: number;
  chargedUsd: number;
  cpbnUsd: number | null;
  roas: number | null;
  roasProvisional: boolean;
  projectedBookedNights: number | null;
  projectionMethod: 'allocated_spend_divided_by_observed_cpbn' | 'withheld';
};

export type RetargetingKind = 'abandoned_quote' | 'past_guest';

export type RetargetingCandidate = {
  id: string;
  kind: RetargetingKind;
  house: MarketingHouseId;
  firstName?: string;
  smsOptIn: boolean;
  quoteStartedOn?: string;
  lastStayCheckOut?: string;
  lastTouchOn?: string | null;
  touchesInWindow: number;
};

export type RetargetingTrigger = {
  id: string;
  candidateId: string;
  kind: RetargetingKind;
  house: MarketingHouseId;
  eligible: boolean;
  reason: string;
  email: { subject: string; body: string } | null;
  sms: { body: string } | null;
  delivered: false;
  nextEligibleOn: string | null;
};

export type SeoKeyword = {
  query: string;
  house: MarketingHouseId;
  intent: string;
  onPage: string;
  opportunity: 'open';
};

export type ReviewAsk = {
  guestId: string;
  house: MarketingHouseId;
  action: 'ask' | 'skip';
  reason: string;
  script: string | null;
};

export type ReviewGuest = {
  id: string;
  house: MarketingHouseId;
  stayed: boolean;
  happy: boolean;
  rating: number | null;
  reviewAsked: boolean;
};

export type SeoReviewPlan = {
  keywords: SeoKeyword[];
  reviewQueue: ReviewAsk[];
  policy: 'No gift for a review. Unhappy guests are not asked.';
};

export type PartnershipCategory = 'wedding' | 'ski' | 'fly_fishing' | 'alumni' | 'corporate';

export type PartnershipStage = 'drafted' | 'queued' | 'follow_up_scheduled' | 'replied' | 'partnered' | 'declined';

export type PartnershipFollowUp = {
  offsetDays: number;
  on: string | null;
  purpose: 'intro' | 'follow_up' | 'final';
  status: 'draft' | 'ready_unsent' | 'scheduled_unsent';
};

export type PartnershipRecord = {
  id: string;
  category: PartnershipCategory;
  organization: string;
  place: string;
  segmentId: AudienceSegmentId;
  house: MarketingHouseId;
  stage: PartnershipStage;
  contactEmail: null;
  pitch: string;
  followUps: PartnershipFollowUp[];
  delivered: false;
  deliveredAt: null;
  reason: string;
};

export type BriefingFacts = {
  nightsFilled: number;
  allocatedUsd: number;
  chargedUsd: number;
  capUsd: number;
  winnerLabel: string | null;
  campaignsLaunched: number;
  partnershipsQueued: number;
  partnershipsDelivered: number;
  projectedBookedNights: number | null;
};

export type DailyBriefing = {
  asOf: string;
  script: string;
  wordCount: number;
  estimatedSpeakSeconds: number;
  maxSeconds: 60;
  voiceReady: boolean;
  audiences: ['muse', 'amanda', 'nora'];
  pushed: false;
  pushNote: string;
  facts: BriefingFacts;
};

export type AutonomousAction = {
  id: string;
  skillId: MarketingSkillId;
  at: string;
  summary: string;
  autonomousMode: true;
  approvalGateRequired: false;
  withinCap: true;
  chargedUsd: 0;
};

export type MarketingDashboard = {
  ok: true;
  persisted: boolean;
  ran: boolean;
  asOf: string;
  lastRunAt: string | null;
  autonomousMode: true;
  approvalGateRequired: false;
  hardGlobalSpendCapUsd: number;
  activeCapUsd: number;
  nightsFilled: number;
  skills: SkillTile[];
  segments: AudienceSegment[];
  triggers: EventTrigger[];
  channelPlan: ChannelPlan;
  multivariate: MultivariateMatrix;
  attribution: AttributionReport;
  observations: AttributionObservation[];
  retargetingCandidates: RetargetingCandidate[];
  retargeting: RetargetingTrigger[];
  seo: SeoReviewPlan;
  partnerships: PartnershipRecord[];
  briefing: DailyBriefing;
  connectors: ConnectorStatus[];
  actions: AutonomousAction[];
  spend: {
    hardCapUsd: number;
    activeCapUsd: number;
    mediaAllocatedUsd: number;
    creativeAllocatedUsd: number;
    chargedUsd: 0;
    stacked: false;
    approvalGateRequired: false;
  };
};

export type MarketingActionName =
  | 'run_full_suite'
  | 'generate_multivariate'
  | 'record_variant_result'
  | 'rebalance_budgets'
  | 'launch_partnership'
  | 'run_retargeting'
  | 'compose_briefing';
