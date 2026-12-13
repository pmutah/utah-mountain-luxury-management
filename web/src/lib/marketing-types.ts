/**
 * Types for the autonomous occupancy and marketing engine.
 *
 * Paid-media fields describe specs and owner-cap commitments. They are not
 * platform invoices. Impressions stay at zero until a real attribution event
 * is recorded, and a missing ad token never becomes a fake charge.
 */

export type DemandCategory =
  | 'sports'
  | 'concert'
  | 'festival'
  | 'conference'
  | 'holiday'
  | 'ski_powder'
  | 'graduation'
  | 'reunion_season';

export type RentalHouseId = 'ranch' | 'lindon' | 'river';

export type DemandEvent = {
  id: string;
  name: string;
  category: DemandCategory;
  /** Inclusive first calendar day of the catalyst. */
  startDate: string;
  /** Inclusive last calendar day of the catalyst. */
  endDate: string;
  venue: string;
  /** Minutes from the venue to the closest of the three houses. */
  distanceMin: number;
  targetAudience: string;
  /** Expected lift versus a normal week, as a percent. */
  estimatedDemandBoostPct: number;
  targetHouses: RentalHouseId[];
  /** Where the visiting party is coming from, when that is the point of the campaign. */
  fanbaseOrigin?: string;
};

export type GapStrategy =
  | 'event_campaign'
  | 'wing_split_offer'
  | 'orphan_gap_bundle'
  | 'cross_property_upsell'
  | 'last_minute_promo';

export type OccupancyGap = {
  propertyId: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  daysOut: number;
  riskLevel: 'critical' | 'elevated' | 'watch';
  matchedEvent?: DemandEvent;
  recommendedStrategy: GapStrategy;
};

export type MarketingChannel =
  | 'google_ads'
  | 'meta_ads'
  | 'email_outreach'
  | 'social_organic'
  | 'landing_offer';

export type ConnectorStatus =
  | 'live_dispatched'
  | 'awaiting_ad_credentials'
  | 'sandbox_dispatched'
  | 'ready_for_ad_credentials';

export type CampaignVariant = {
  id: string;
  headline: string;
  body: string;
  cta: string;
  offer: string;
  impressions: number;
  clicks: number;
  quotes: number;
  bookings: number;
  revenueCents: number;
  /** Owner-cap budget assigned to this variant. Not an external ad charge. */
  spendCents: number;
  roas: number;
  status: 'active' | 'paused' | 'winner';
};

export type ChannelDispatch = {
  channel: MarketingChannel;
  status: ConnectorStatus;
  /** Present when the spec is stored and the platform call was not confirmed. */
  readiness?: 'ready_for_ad_credentials' | 'connected' | 'not_sent';
  note: string;
  externalChargeCents: number;
  impressionsReported: number;
};

export type MarketingCampaign = {
  id: string;
  slug: string;
  title: string;
  propertyId: string;
  targetDates: { checkIn: string; checkOut: string };
  eventId?: string;
  channels: MarketingChannel[];
  audienceSegment: string;
  status: 'active' | 'paused' | 'completed' | 'learning';
  strategy?: GapStrategy;
  dailyBudgetCents: number;
  spentCents: number;
  variants: CampaignVariant[];
  connectorStatus: ConnectorStatus;
  dispatch: ChannelDispatch[];
  /** Stored platform specs. A spec is not a confirmed buy. */
  specs?: {
    google?: Record<string, unknown>;
    meta?: Record<string, unknown>;
    email?: { subject: string; preview: string; text: string; recipientCount: number };
    social?: string;
    landingUrl?: string;
  };
  createdAt: string;
  updatedAt: string;
  /** Set when a winner was scaled, so the same day cannot scale twice. */
  lastScaledOn?: string;
};

export type DynamicOfferPage = {
  slug: string;
  propertyId: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  eventContext: string;
  targetCheckIn: string;
  targetCheckOut: string;
  highlights: string[];
  promoLabel: string;
  active: boolean;
  createdAt: string;
};

export type ChannelWeights = Record<MarketingChannel, number>;

export type GlobalMarketingPolicy = {
  autonomousMode: boolean;
  /** Individual actions do not wait for a person. Stored false and kept false. */
  approvalGateRequired: false;
  monthlySpendCapCents: number;
  dailySpendCapCents: number;
  channelWeights: ChannelWeights;
  autoReinvestWinners: boolean;
  /** Variants under this ROAS are paused once they have a real sample. */
  autoPauseBelowRoas: number;
  /** Winners at or above this ROAS receive more of the owner cap. */
  targetRoas: number;
  updatedAt?: string;
};

export type ChannelSyncState = {
  channel: 'airbnb' | 'vrbo' | 'booking_com' | 'direct';
  state: 'live' | 'fresh' | 'stale' | 'unconfigured';
  lastSyncedAt?: string;
  detail: string;
};

export type ChannelSyncHealth = {
  airbnb: ChannelSyncState;
  vrbo: ChannelSyncState;
  booking_com: ChannelSyncState;
  direct: ChannelSyncState;
};

export type MuseAmandaReportEntry = {
  id: string;
  at: string;
  /** Every autonomous decision is pushed to both, with no sign-off step. */
  audience: 'muse_and_amanda';
  kind: 'tick' | 'launch' | 'budget' | 'pause' | 'attribution' | 'policy' | 'dispatch';
  title: string;
  body: string;
  campaignId?: string;
  propertyId?: string;
  spendDeltaCents?: number;
  connectorStatus?: ConnectorStatus;
};

export type AudienceSegment = {
  id: string;
  name: string;
  description: string;
  originMarkets: string[];
  interests: string[];
  propertyIds: string[];
};

export type OccupancyWindow = {
  days: 30 | 60 | 90;
  nights: number;
  bookedNights: number;
  openNights: number;
  occupancyPct: number;
  bookedRevenueCents: number;
  projectedRevenueCents: number;
  note?: string;
};

export type HouseForecast = {
  propertyId: RentalHouseId;
  name: string;
  windows: OccupancyWindow[];
};

export type MarketingDeskSnapshot = {
  ok: true;
  asOf: string;
  policy: GlobalMarketingPolicy;
  forecast: HouseForecast[];
  gaps: OccupancyGap[];
  campaigns: MarketingCampaign[];
  offers: DynamicOfferPage[];
  sync: ChannelSyncHealth;
  feed: MuseAmandaReportEntry[];
  upcomingEvents: DemandEvent[];
  spendTodayCents: number;
  spendMonthCents: number;
  externalChargesCents: number;
  approvalGateRequired: false;
  autonomousMode: boolean;
};
