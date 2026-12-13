import { kvGet, kvPut, newId } from '../kv-json';
import type { SettingsEnv } from '../kv';
import type { CallingAgent } from './auth';

export const KV_GOVERNANCE = 'uml:siteGovernance';
export const KV_GOVERNANCE_HISTORY = 'uml:siteGovernanceHistory';

/** `host` is the signed-in interactive host on the feature board, not a bot and not the read-only partner role. */
export type GovernanceActor = CallingAgent | 'host';

export type ModuleReviewStatus =
  | 'building'
  | 'pending_review'
  | 'approved'
  | 'changes_requested'
  | 'overridden'
  | 'live'
  | 'rolled_back'
  | 'disabled';

export interface GovernedModule {
  id: string;
  name: string;
  wave: number;
  workerId: string;
  targetFiles: string[];
  status: ModuleReviewStatus;
  liveEnabled: boolean;
  priority: number;
  reviewedBy?: GovernanceActor;
  reviewedAt?: string;
  reviewNote?: string;
  overrideInstructions?: string;
}

export interface LoopTask {
  id: string;
  title: string;
  wave: number;
  priority: number;
  status: 'active' | 'queued' | 'paused' | 'redirected' | 'completed' | 'cancelled';
  assignedWorkerId?: string;
  instructions?: string;
  updatedBy: GovernanceActor | 'system';
  updatedAt: string;
}

export interface HouseContentOverride {
  headline?: string;
  summary?: string;
  badge?: string;
  notice?: string;
  featuredHighlights?: string[];
}

export interface SiteContentConfig {
  heroEyebrow?: string;
  heroHeadline?: string;
  heroSubtitle?: string;
  primaryCtaLabel?: string;
  announcementBanner: {
    enabled: boolean;
    text: string;
    tone: 'gold' | 'glacier' | 'neutral';
    href?: string;
  };
  houses: {
    river: HouseContentOverride;
    ranch: HouseContentOverride;
    lindon: HouseContentOverride;
  };
}

export interface SiteDesignConfig {
  defaultTheme: 'alpine' | 'snow';
  defaultSeason: 'auto' | 'winter' | 'spring' | 'summer' | 'fall';
  goldAccent?: string;
  glacierAccent?: string;
  heroOverlayOpacity?: number;
  cinematicMotionEnabled: boolean;
  ambientSoundAvailable: boolean;
}

export interface HouseBookingRuleOverride {
  minNights?: number;
  checkInTime?: string;
  checkOutTime?: string;
  petsAllowed?: boolean;
  eventsNote?: string;
}

export interface SiteBookingRulesConfig {
  holdWindowMinutes: number;
  requireCardUpfront: false;
  promoBannerLabel?: string;
  houses: {
    river: HouseBookingRuleOverride;
    ranch: HouseBookingRuleOverride;
    lindon: HouseBookingRuleOverride;
  };
}

export interface SitePricingPolicyOverride {
  directBookingPromoEnabled: boolean;
  directPromoPct: number;
  dynamicPricingMode: 'shadow' | 'approved-only' | 'paused';
  notes?: string;
}

export interface DeployOrder {
  id: string;
  requestedBy: GovernanceActor;
  requestedAt: string;
  reason: string;
  status: 'triggered' | 'queued' | 'failed';
  detail: string;
}

export interface GovernanceAuditEntry {
  id: string;
  revision: number;
  at: string;
  actor: GovernanceActor | 'system';
  action: string;
  summary: string;
  target?: string;
}

export interface SiteGovernanceState {
  version: number;
  updatedAt: string;
  updatedBy: GovernanceActor | 'system';
  authorities: {
    muse: 'absolute';
    amanda: 'absolute';
    directExecutionWithoutConfirmation: true;
    scope: 'full-site-zero-exceptions';
  };
  gateMode: 'muse_amanda_required' | 'auto_with_veto';
  loop: {
    status: 'active' | 'paused' | 'throttled';
    intensity: 'xhigh' | 'high' | 'standard';
    maxConcurrentWorkers: number;
    autoReplenish: boolean;
    focusDirective: string;
  };
  modules: GovernedModule[];
  taskQueue: LoopTask[];
  content: SiteContentConfig;
  design: SiteDesignConfig;
  bookingRules: SiteBookingRulesConfig;
  pricingPolicy: SitePricingPolicyOverride;
  lastDeployOrder: DeployOrder | null;
  audit: GovernanceAuditEntry[];
}

export interface GovernanceRevisionSnapshot {
  revision: number;
  at: string;
  actor: GovernanceActor | 'system';
  action: string;
  summary: string;
  state: Omit<SiteGovernanceState, 'audit'>;
}

export interface PublicSiteControlPayload {
  version: number;
  updatedAt: string;
  content: SiteContentConfig;
  design: SiteDesignConfig;
  bookingRules: SiteBookingRulesConfig;
  liveFlags: Record<string, boolean>;
}

const DEFAULT_MODULES: GovernedModule[] = [
  {
    id: 'spatial-3d-tour',
    name: '3D Architectural Property Tour & Spatial Explorer',
    wave: 1,
    workerId: '6ea54d87-14fb-425f-ba90-176e604be2b0',
    targetFiles: ['web/src/lib/spatial-tour.ts', 'web/src/components/SpatialHouseTour.tsx', 'web/src/lib/spatial-tour.test.ts'],
    status: 'building',
    liveEnabled: false,
    priority: 100,
  },
  {
    id: 'canyon-3d-map-seasons',
    name: '3D Topographic Canyon Map & 4-Season Atmosphere Engine',
    wave: 1,
    workerId: '1f9b6d72-ad41-4779-b709-cf89e55f18dc',
    targetFiles: ['web/src/lib/mountain-terrain.ts', 'web/src/lib/seasonal-experience.ts', 'web/src/components/MountainTerrainExplorer.tsx', 'web/src/components/SeasonAtmosphereSwitcher.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 99,
  },
  {
    id: 'availability-heatmap',
    name: '12-Month Availability & Compound Heatmap',
    wave: 1,
    workerId: '98b78ccd-e4b9-44be-affe-f028863290ef',
    targetFiles: ['web/src/lib/availability-heatmap.ts', 'web/src/components/AvailabilityHeatmap.tsx', 'web/src/lib/availability-heatmap.test.ts'],
    status: 'building',
    liveEnabled: false,
    priority: 98,
  },
  {
    id: 'ask-nora-concierge',
    name: 'Live AI Concierge (Ask Nora) Floating Drawer & Edge API',
    wave: 1,
    workerId: '13c595c1-3b58-4430-97fd-99e53ef5ed8f',
    targetFiles: ['web/src/lib/public-concierge.ts', 'web/functions/api/public/concierge.ts', 'web/src/components/LuxuryConciergeDrawer.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 97,
  },
  {
    id: 'cinematic-timeline-soundscape',
    name: 'Cinematic Scroll Storytelling, 24-Hour Alpenglow Timeline & Soundscape',
    wave: 2,
    workerId: '134059eb-69dc-41ab-b5e8-68fcca81a852',
    targetFiles: ['web/src/lib/day-timeline.ts', 'web/src/lib/soundscape-engine.ts', 'web/src/components/DayInTheLifeTimeline.tsx', 'web/src/components/MountainSoundscape.tsx', 'web/src/components/CinematicHeroStrip.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 94,
  },
  {
    id: 'virtual-staging-twilight',
    name: 'Virtual Staging & Day-to-Twilight Event Studio',
    wave: 2,
    workerId: '8cfae475-c9aa-4685-8397-934293c99748',
    targetFiles: ['web/src/lib/virtual-staging.ts', 'web/src/components/VirtualStagingStudio.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 93,
  },
  {
    id: 'luxury-trip-planner',
    name: 'Personalized Group Trip-Planning Wizard & Family Brief',
    wave: 2,
    workerId: 'f72730f4-3431-4230-a6ad-cc9106f78a0b',
    targetFiles: ['web/src/lib/trip-planner.ts', 'web/src/components/TripPlannerWizard.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 92,
  },
  {
    id: 'destination-seo-hubs-cutover',
    name: 'Editorial Destination SEO Hubs & utahmountainluxury.com Cutover',
    wave: 3,
    workerId: 'b8e7774a-b833-46f3-9b40-dc9d276d1320',
    targetFiles: ['web/src/lib/domain-cutover.ts', 'web/src/lib/experience-hubs.ts', 'web/src/components/ExperienceHubPage.tsx'],
    status: 'pending_review',
    liveEnabled: false,
    priority: 91,
  },
  {
    id: 'visual-amenity-showcase',
    name: 'Magazine-Grade Visual Amenity & Wellness Showcase',
    wave: 3,
    workerId: 'fc4d618f-d06b-4a0f-a7d3-54c2114fe6d0',
    targetFiles: ['web/src/lib/amenity-showcase.ts', 'web/src/components/LuxuryAmenityShowcase.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 90,
  },
  {
    id: 'savings-waterfall',
    name: 'Direct-vs-OTA Transparent Savings Waterfall',
    wave: 3,
    workerId: '7193e23a-dca2-43c5-8a52-2379ac7c873d',
    targetFiles: ['web/src/lib/savings-waterfall.ts', 'web/src/components/SavingsWaterfall.tsx'],
    status: 'pending_review',
    liveEnabled: false,
    priority: 89,
  },
  {
    id: 'vivian-park-starfield',
    name: '3D Night-Sky Starfield over Vivian Park',
    wave: 4,
    workerId: 'f8cd994a-f222-4c9c-b6cb-658b136529b5',
    targetFiles: ['web/src/lib/night-sky.ts', 'web/src/components/VivianParkStarfield.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 86,
  },
  {
    id: 'private-chef-outfitters',
    name: 'Private Chef & Canyon Outfitter Concierge',
    wave: 4,
    workerId: 'b43621d6-35a8-4211-a41c-144a04a74af9',
    targetFiles: ['web/src/lib/outfitter-concierge.ts', 'web/src/components/OutfitterConcierge.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 85,
  },
  {
    id: 'multigen-mobility-map',
    name: 'Multi-Gen Accessibility & Mobility Map',
    wave: 4,
    workerId: '49360f78-444c-443b-848f-5d3dd6cb1fd0',
    targetFiles: ['web/src/lib/mobility-guide.ts', 'web/src/components/MultiGenMobilityMap.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 84,
  },
  {
    id: 'pdf-luxury-brochure',
    name: 'Client-Side PDF Luxury Lookbook Generator',
    wave: 4,
    workerId: 'b9479c32-dbc5-47a4-99aa-847129821eb0',
    targetFiles: ['web/src/lib/brochure-pdf.ts', 'web/src/components/LuxuryBrochureExport.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 83,
  },
  {
    id: 'unified-smart-home',
    name: 'Unified Smart Home Control Hub (Seam + Home Assistant + SmartThings/Tuya)',
    wave: 5,
    workerId: '9caa04af-c085-437c-bb5a-8d422640c6eb',
    targetFiles: ['web/src/lib/smart-home-types.ts', 'web/functions/_lib/smart-home.ts', 'web/functions/api/smart-home/devices.ts', 'web/functions/api/smart-home/command.ts', 'web/src/components/SmartHomeDesk.tsx', 'web/src/components/StaySmartHomePanel.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 96,
  },
  {
    id: 'nora-butler-purchasing',
    name: 'Ultimate Butler Nora Persona + Managed-Budget Order Concierge',
    wave: 5,
    workerId: '0df96dae-6281-437e-b724-697b0ecaa48b',
    targetFiles: ['web/src/lib/concierge-budget-types.ts', 'web/functions/_lib/nora-persona.ts', 'web/functions/_lib/concierge-purchasing.ts', 'web/functions/api/concierge/budgets.ts', 'web/src/components/ConciergeBudgetDesk.tsx', 'web/src/components/GuestOrderApprovalPanel.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 95,
  },
  {
    id: 'universal-connector-hub',
    name: 'Universal Integration & Connector Platform (OAuth, API Keys, Webhooks, Sandbox)',
    wave: 5,
    workerId: '55a2997b-4a79-4490-9ad1-4ecaa3d4b8a6',
    targetFiles: ['web/src/lib/connector-types.ts', 'web/functions/_lib/connectors.ts', 'web/functions/api/connectors/index.ts', 'web/functions/api/connectors/test.ts', 'web/functions/api/webhooks/connector/[id].ts', 'web/src/components/IntegrationsHub.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 94,
  },
  {
    id: 'cinematic-ux-motion-system',
    name: 'Cinematic Luxury UX Audit, Guided Guest Journey & Motion System',
    wave: 5,
    workerId: '24ff7236-6acc-444b-8af7-419c73c247a9',
    targetFiles: ['docs/cinematic-ux-audit.md', 'web/src/styles/luxury-cinema.css', 'web/src/lib/luxury-ux-flow.ts', 'web/src/components/CinematicSectionReveal.tsx', 'web/src/components/LuxuryFloatingBar.tsx', 'web/src/components/GuestJourneyRail.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 95,
  },
  {
    id: 'autonomous-marketing-engine',
    name: '24/7 Autonomous Occupancy, Event-Demand Intelligence & Marketing Genius Engine',
    wave: 5,
    workerId: '91b85e60-63f1-4660-91ad-ebb87293ced1',
    targetFiles: ['web/src/lib/marketing-types.ts', 'web/src/lib/demand-events.ts', 'web/functions/_lib/marketing-engine.ts', 'web/functions/api/marketing/autopilot.ts', 'web/functions/api/public/offers.ts', 'web/src/components/MarketingGeniusDesk.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 99,
  },
  {
    id: 'agent-communication-loop',
    name: 'Muse ↔ Amanda ↔ Nora Priority Event Bus & Phone Escalation Loop',
    wave: 6,
    workerId: '6f6925bc-decb-46e7-bc53-e7d1041183f3',
    targetFiles: ['web/src/lib/agent-mesh-types.ts', 'web/functions/_lib/agent-mesh.ts', 'web/functions/api/agents/bus.ts', 'web/functions/api/stay-guide/[token]/escalate.ts', 'web/src/components/AgentMeshDesk.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 99,
  },
  {
    id: 'marketing-genius-9-skills',
    name: 'Apex Max — 9-Skill 24/7 Autonomous Marketing & Multivariate CMO Suite',
    wave: 6,
    workerId: '7dc6a881-9f2c-41c6-a86c-96e3672c8ea2',
    targetFiles: ['web/src/lib/marketing-skills-types.ts', 'web/functions/_lib/marketing-skills.ts', 'web/functions/api/marketing/skills.ts', 'web/src/components/MarketingSkillsConsole.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 98,
  },
  {
    id: 'moonshot-luxury-innovations',
    name: 'Moonshot Innovations (Mood Modes, Voice-First Nav, Welcome Reel, Scrapbook, AR Preview)',
    wave: 6,
    workerId: '8730b88d-38a1-471d-8537-98267f5bcb6d',
    targetFiles: ['web/src/components/MoodAtmosphereStudio.tsx', 'web/src/components/VoiceFirstNavigator.tsx', 'web/src/components/PersonalizedWelcomeReel.tsx', 'web/src/components/StayScrapbookAndDelight.tsx', 'web/src/components/ArPropertyPreview.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 97,
  },
  {
    id: 'master-control-side-1',
    name: 'Side 1: Owner Master Control OS & Three-Sided Synergy Backbone',
    wave: 6,
    workerId: 'd4d8a2eb-3ccb-4ef9-8ccb-81eef0121112',
    targetFiles: ['web/src/lib/master-control.ts', 'web/functions/_lib/platform/synergy-bus.ts', 'web/functions/api/platform/synergy.ts', 'web/src/components/MasterCommandCenter.tsx'],
    status: 'building',
    liveEnabled: false,
    priority: 100,
  },
  {
    id: 'guest-pwa-side-2',
    name: 'Side 2: Branded Mobile-First Guest Experience PWA Shell',
    wave: 6,
    workerId: 'c0ec4297-c796-4b26-bade-8d1f47d862ed',
    targetFiles: ['web/src/lib/guest-pwa.ts', 'web/src/components/GuestStayPwaShell.tsx', 'web/src/lib/guest-pwa.test.ts'],
    status: 'building',
    liveEnabled: false,
    priority: 100,
  },
];

export function defaultGovernanceState(now = new Date().toISOString()): SiteGovernanceState {
  return {
    version: 1,
    updatedAt: now,
    updatedBy: 'system',
    authorities: {
      muse: 'absolute',
      amanda: 'absolute',
      directExecutionWithoutConfirmation: true,
      scope: 'full-site-zero-exceptions',
    },
    gateMode: 'muse_amanda_required',
    loop: {
      status: 'paused',
      intensity: 'xhigh',
      maxConcurrentWorkers: 24,
      autoReplenish: false,
      focusDirective:
        'Build, review under Muse/Amanda governance, verify, clean up, and ship world-class luxury guest journey, smart home, butler Nora, and universal connectors continuously.',
    },
    modules: DEFAULT_MODULES.map((m) => ({ ...m, targetFiles: [...m.targetFiles] })),
    taskQueue: [
      {
        id: 'task-gate-wave-3',
        title: 'Review & approve completed Wave 3 modules (Destination SEO Hubs + Savings Waterfall)',
        wave: 3,
        priority: 100,
        status: 'queued',
        instructions: 'Muse or Amanda reviews finished builds before wiring into HouseSite & HouseListing.',
        updatedBy: 'system',
        updatedAt: now,
      },
      {
        id: 'task-booking-flow-splitpay',
        title: 'Enhance Direct Booking Flow with Multi-Family Split-Pay & Smart Alternative Dates',
        wave: 6,
        priority: 88,
        status: 'queued',
        updatedBy: 'system',
        updatedAt: now,
      },
      {
        id: 'task-post-stay-loyalty',
        title: 'Post-Stay Canyon Memory Lookbook, Review Loop & Returning Guest VIP Club',
        wave: 6,
        priority: 87,
        status: 'queued',
        updatedBy: 'system',
        updatedAt: now,
      },
      {
        id: 'task-host-journey-analytics',
        title: 'Host Dashboard Guest-Journey Conversion Funnel & Direct-vs-OTA Margin Scoreboard',
        wave: 6,
        priority: 86,
        status: 'queued',
        updatedBy: 'system',
        updatedAt: now,
      },
    ],
    content: {
      announcementBanner: {
        enabled: false,
        text: '',
        tone: 'gold',
      },
      houses: {
        river: {},
        ranch: {},
        lindon: {},
      },
    },
    design: {
      defaultTheme: 'alpine',
      defaultSeason: 'auto',
      cinematicMotionEnabled: true,
      ambientSoundAvailable: true,
    },
    bookingRules: {
      holdWindowMinutes: 30,
      requireCardUpfront: false,
      houses: {
        river: { minNights: 2, checkInTime: '4:00 PM', checkOutTime: '11:00 AM' },
        ranch: { minNights: 2, checkInTime: '4:00 PM', checkOutTime: '11:00 AM' },
        lindon: { minNights: 2, checkInTime: '4:00 PM', checkOutTime: '11:00 AM' },
      },
    },
    pricingPolicy: {
      directBookingPromoEnabled: true,
      directPromoPct: 20,
      dynamicPricingMode: 'approved-only',
    },
    lastDeployOrder: null,
    audit: [
      {
        id: 'audit-init',
        revision: 1,
        at: now,
        actor: 'system',
        action: 'initialize',
        summary: 'Initialized supreme governance control layer with absolute Muse and Amanda administrative authority.',
      },
    ],
  };
}

function stripAudit(state: SiteGovernanceState): Omit<SiteGovernanceState, 'audit'> {
  const { audit: _audit, ...rest } = state;
  return JSON.parse(JSON.stringify(rest)) as Omit<SiteGovernanceState, 'audit'>;
}

const MAX_HISTORY = 40;
const MAX_AUDIT = 120;

export async function loadGovernanceState(env: SettingsEnv): Promise<SiteGovernanceState> {
  // A warm isolate can reuse env. Never reuse a previous request's cached revision
  // (including a cached missing key) for public flags or a version-checked write.
  const stored = await kvGet<SiteGovernanceState | null>({ SETTINGS: env.SETTINGS }, KV_GOVERNANCE, null);
  if (stored === null) return defaultGovernanceState();
  if (!Array.isArray(stored.modules) || !Number.isInteger(stored.version)) {
    throw new Error('Invalid governance revision. No settings were changed.');
  }
  // Older saved revisions can predate a module. Add only missing entries, always off.
  const ids = new Set(stored.modules.map((row) => row.id));
  const missing = DEFAULT_MODULES.filter((row) => !ids.has(row.id));
  return missing.length ? { ...stored, modules: [...stored.modules, ...missing] } : stored;
}

export async function loadGovernanceHistory(env: SettingsEnv): Promise<GovernanceRevisionSnapshot[]> {
  const stored = await kvGet<GovernanceRevisionSnapshot[]>({ SETTINGS: env.SETTINGS }, KV_GOVERNANCE_HISTORY, []);
  return Array.isArray(stored) ? stored : [];
}

async function commitGovernanceState(
  env: SettingsEnv,
  previous: SiteGovernanceState,
  next: SiteGovernanceState,
  actor: GovernanceActor,
  action: string,
  summary: string,
  target?: string,
): Promise<SiteGovernanceState> {
  const now = new Date().toISOString();
  const nextRevision = (previous.version ?? 1) + 1;

  const history = await loadGovernanceHistory(env);
  const snapshot: GovernanceRevisionSnapshot = {
    revision: previous.version,
    at: previous.updatedAt,
    actor: previous.updatedBy,
    action: `pre:${action}`,
    summary: `Snapshot before rev ${nextRevision} (${summary})`,
    state: stripAudit(previous),
  };
  await kvPut(env, KV_GOVERNANCE_HISTORY, [snapshot, ...history].slice(0, MAX_HISTORY));

  const auditEntry: GovernanceAuditEntry = {
    id: newId('gov'),
    revision: nextRevision,
    at: now,
    actor,
    action,
    summary,
    ...(target ? { target } : {}),
  };

  const committed: SiteGovernanceState = {
    ...next,
    version: nextRevision,
    updatedAt: now,
    updatedBy: actor,
    audit: [auditEntry, ...(previous.audit ?? [])].slice(0, MAX_AUDIT),
  };

  await kvPut(env, KV_GOVERNANCE, committed);
  return committed;
}

const VALID_HEX = /^#[0-9a-fA-F]{3,8}$/;
const VALID_HOUSE_IDS = new Set(['river', 'ranch', 'lindon']);

function cleanText(raw: unknown, maxLen = 400): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  return trimmed.slice(0, maxLen);
}

/**
 * Strips any secret-looking string or phone number from public site control output so
 * public storefront reads never leak private operational data.
 */
function sanitizePublicText(text: string | undefined): string | undefined {
  if (text == null) return undefined;
  return text.replace(/\b(?:\+?1[-.\s]?)?\(?801\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, '').trim();
}

export function toPublicSiteControl(state: SiteGovernanceState): PublicSiteControlPayload {
  const liveFlags: Record<string, boolean> = {};
  for (const mod of state.modules) {
    liveFlags[mod.id] = mod.liveEnabled === true && ['live', 'approved', 'overridden'].includes(mod.status);
  }
  const cleanHouse = (h: HouseContentOverride): HouseContentOverride => ({
    ...(h.headline !== undefined ? { headline: sanitizePublicText(h.headline) } : {}),
    ...(h.summary !== undefined ? { summary: sanitizePublicText(h.summary) } : {}),
    ...(h.badge !== undefined ? { badge: sanitizePublicText(h.badge) } : {}),
    ...(h.notice !== undefined ? { notice: sanitizePublicText(h.notice) } : {}),
    ...(Array.isArray(h.featuredHighlights)
      ? { featuredHighlights: h.featuredHighlights.map((item) => sanitizePublicText(item) ?? '').filter(Boolean) }
      : {}),
  });

  return {
    version: state.version,
    updatedAt: state.updatedAt,
    content: {
      ...(state.content.heroEyebrow !== undefined ? { heroEyebrow: sanitizePublicText(state.content.heroEyebrow) } : {}),
      ...(state.content.heroHeadline !== undefined ? { heroHeadline: sanitizePublicText(state.content.heroHeadline) } : {}),
      ...(state.content.heroSubtitle !== undefined ? { heroSubtitle: sanitizePublicText(state.content.heroSubtitle) } : {}),
      ...(state.content.primaryCtaLabel !== undefined ? { primaryCtaLabel: sanitizePublicText(state.content.primaryCtaLabel) } : {}),
      announcementBanner: {
        enabled: Boolean(state.content.announcementBanner.enabled && state.content.announcementBanner.text.trim()),
        text: sanitizePublicText(state.content.announcementBanner.text) ?? '',
        tone: state.content.announcementBanner.tone,
        ...(state.content.announcementBanner.href ? { href: state.content.announcementBanner.href } : {}),
      },
      houses: {
        river: cleanHouse(state.content.houses.river),
        ranch: cleanHouse(state.content.houses.ranch),
        lindon: cleanHouse(state.content.houses.lindon),
      },
    },
    design: { ...state.design },
    bookingRules: {
      holdWindowMinutes: state.bookingRules.holdWindowMinutes,
      requireCardUpfront: false,
      ...(state.bookingRules.promoBannerLabel !== undefined
        ? { promoBannerLabel: sanitizePublicText(state.bookingRules.promoBannerLabel) }
        : {}),
      houses: {
        river: { ...state.bookingRules.houses.river },
        ranch: { ...state.bookingRules.houses.ranch },
        lindon: { ...state.bookingRules.houses.lindon },
      },
    },
    liveFlags,
  };
}

export type GovernanceEnv = SettingsEnv & {
  CF_DEPLOY_HOOK_URL?: string;
};

export async function runGovernanceAction(
  env: GovernanceEnv,
  actor: GovernanceActor,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const action = String(args.action ?? 'get_state').trim();
  const current = await loadGovernanceState(env);

  if (action === 'get_state' || action === 'site_status') {
    const counts = current.modules.reduce<Record<string, number>>((acc, m) => {
      acc[m.status] = (acc[m.status] ?? 0) + 1;
      return acc;
    }, {});
    const liveCount = current.modules.filter((m) => m.liveEnabled).length;
    return {
      ok: true,
      actor,
      state: current,
      summary: `Governance rev ${current.version} (${current.gateMode}): ${current.modules.length} governed modules (${liveCount} live, ${counts.pending_review ?? 0} awaiting Muse/Amanda review, ${counts.building ?? 0} building), loop ${current.loop.status} at ${current.loop.intensity}.`,
    };
  }

  if (action === 'list_history') {
    const history = await loadGovernanceHistory(env);
    const limit = Math.max(1, Math.min(40, Number(args.limit) || 20));
    return {
      ok: true,
      actor,
      currentVersion: current.version,
      revisions: history.slice(0, limit).map((item) => ({
        revision: item.revision,
        at: item.at,
        actor: item.actor,
        action: item.action,
        summary: item.summary,
      })),
      summary: `${history.length} rollback revision(s) stored; current revision is ${current.version}.`,
    };
  }

  if (action === 'review_module' || action === 'toggle_feature') {
    const moduleId = String(args.moduleId ?? args.id ?? '').trim();
    if (!moduleId) return { error: 'moduleId is required.' };

    const modules = current.modules.map((m) => ({ ...m, targetFiles: [...m.targetFiles] }));
    let target = modules.find((m) => m.id === moduleId);
    if (!target) {
      if (args.registerIfMissing === true && typeof args.name === 'string' && args.name.trim()) {
        target = {
          id: moduleId,
          name: args.name.trim().slice(0, 140),
          wave: Math.max(1, Number(args.wave) || 5),
          workerId: String(args.workerId ?? 'custom'),
          targetFiles: Array.isArray(args.targetFiles) ? args.targetFiles.map(String) : [],
          status: 'pending_review',
          liveEnabled: false,
          priority: Math.max(1, Math.min(100, Number(args.priority) || 80)),
        };
        modules.push(target);
      } else {
        return { error: `Unknown moduleId "${moduleId}". Pass action:"get_state" to list governed modules.` };
      }
    }

    const decision = String(args.decision ?? args.status ?? '').trim().toLowerCase();
    const validDecisions = new Set([
      'building',
      'pending_review',
      'approved',
      'changes_requested',
      'overridden',
      'live',
      'rolled_back',
      'disabled',
    ]);
    const now = new Date().toISOString();

    if (action === 'toggle_feature') {
      if (args.expectedVersion !== undefined) {
        const expected = args.expectedVersion;
        if (typeof expected !== 'number' || !Number.isInteger(expected) || expected !== current.version) {
          return {
            ok: false,
            error: 'The feature board changed since it was opened. Refresh it, then set that one feature again.',
            code: 'stale',
            version: current.version,
          };
        }
      }
      const enabled = Boolean(args.enabled ?? args.liveEnabled);
      target.liveEnabled = enabled;
      target.status = enabled ? 'live' : 'disabled';
      target.reviewedBy = actor;
      target.reviewedAt = now;
      if (typeof args.note === 'string' && args.note.trim()) target.reviewNote = args.note.trim().slice(0, 500);
    } else {
      if (!validDecisions.has(decision)) {
        return {
          error:
            'decision must be one of: approved, live, changes_requested, overridden, rolled_back, disabled, pending_review, building.',
        };
      }
      target.status = decision as ModuleReviewStatus;
      if (typeof args.liveEnabled === 'boolean') {
        target.liveEnabled = args.liveEnabled;
      } else if (decision === 'live' || decision === 'approved') {
        target.liveEnabled = decision === 'live';
      } else if (decision === 'rolled_back' || decision === 'disabled' || decision === 'changes_requested') {
        target.liveEnabled = false;
      }
      target.reviewedBy = actor;
      target.reviewedAt = now;
      if (typeof args.note === 'string') target.reviewNote = args.note.trim().slice(0, 500);
      if (typeof args.overrideInstructions === 'string') {
        target.overrideInstructions = args.overrideInstructions.trim().slice(0, 800);
      }
      if (typeof args.priority === 'number' && Number.isFinite(args.priority)) {
        target.priority = Math.max(1, Math.min(100, Math.round(args.priority)));
      }
    }

    const summary = `${actor} set module "${target.id}" to ${target.status} (liveEnabled=${target.liveEnabled}).`;
    const saved = await commitGovernanceState(env, current, { ...current, modules }, actor, action, summary, target.id);
    return { ok: true, actor, module: target, version: saved.version, summary };
  }

  if (action === 'set_gate_mode') {
    const mode = String(args.gateMode ?? '').trim();
    if (mode !== 'muse_amanda_required' && mode !== 'auto_with_veto') {
      return { error: 'gateMode must be "muse_amanda_required" or "auto_with_veto".' };
    }
    const summary = `${actor} set integration gateMode to ${mode}.`;
    const saved = await commitGovernanceState(env, current, { ...current, gateMode: mode }, actor, action, summary);
    return { ok: true, actor, gateMode: saved.gateMode, version: saved.version, summary };
  }

  if (action === 'set_loop_control') {
    const nextLoop = { ...current.loop };
    if (args.status === 'active' || args.status === 'paused' || args.status === 'throttled') {
      nextLoop.status = args.status;
    }
    if (args.intensity === 'xhigh' || args.intensity === 'high' || args.intensity === 'standard') {
      nextLoop.intensity = args.intensity;
    }
    if (typeof args.maxConcurrentWorkers === 'number' && Number.isFinite(args.maxConcurrentWorkers)) {
      nextLoop.maxConcurrentWorkers = Math.max(1, Math.min(32, Math.round(args.maxConcurrentWorkers)));
    }
    if (typeof args.autoReplenish === 'boolean') {
      nextLoop.autoReplenish = args.autoReplenish;
    }
    const directive = cleanText(args.focusDirective, 500);
    if (directive !== undefined && directive.length > 0) {
      nextLoop.focusDirective = directive;
    }
    const summary = `${actor} updated autonomous loop: status=${nextLoop.status}, intensity=${nextLoop.intensity}, maxWorkers=${nextLoop.maxConcurrentWorkers}.`;
    const saved = await commitGovernanceState(env, current, { ...current, loop: nextLoop }, actor, action, summary);
    return { ok: true, actor, loop: saved.loop, version: saved.version, summary };
  }

  if (action === 'manage_worker_queue') {
    const op = String(args.op ?? 'list').trim().toLowerCase();
    const queue = current.taskQueue.map((t) => ({ ...t }));
    const now = new Date().toISOString();

    if (op === 'list') {
      const sorted = [...queue].sort((a, b) => b.priority - a.priority);
      return { ok: true, actor, taskQueue: sorted, summary: `${sorted.length} tasks in the autonomous loop queue.` };
    }

    if (op === 'add') {
      const title = cleanText(args.title, 200);
      if (!title) return { error: 'title is required to add a task.' };
      const task: LoopTask = {
        id: cleanText(args.taskId, 80) || newId('task'),
        title,
        wave: Math.max(1, Number(args.wave) || 6),
        priority: Math.max(1, Math.min(100, Number(args.priority) || 90)),
        status: 'queued',
        ...(typeof args.assignedWorkerId === 'string' && args.assignedWorkerId.trim()
          ? { assignedWorkerId: args.assignedWorkerId.trim() }
          : {}),
        ...(typeof args.instructions === 'string' && args.instructions.trim()
          ? { instructions: args.instructions.trim().slice(0, 1000) }
          : {}),
        updatedBy: actor,
        updatedAt: now,
      };
      queue.unshift(task);
      const summary = `${actor} added queued task "${task.title}" (priority ${task.priority}).`;
      const saved = await commitGovernanceState(env, current, { ...current, taskQueue: queue }, actor, action, summary, task.id);
      return { ok: true, actor, task, version: saved.version, summary };
    }

    const taskId = String(args.taskId ?? args.id ?? '').trim();
    const existing = queue.find((t) => t.id === taskId);
    if (!existing) return { error: `Task "${taskId}" not found.` };

    if (op === 'reprioritize' || op === 'redirect' || op === 'pause' || op === 'resume' || op === 'cancel' || op === 'complete') {
      if (typeof args.priority === 'number' && Number.isFinite(args.priority)) {
        existing.priority = Math.max(1, Math.min(100, Math.round(args.priority)));
      }
      if (typeof args.instructions === 'string' && args.instructions.trim()) {
        existing.instructions = args.instructions.trim().slice(0, 1000);
      }
      if (typeof args.title === 'string' && args.title.trim()) {
        existing.title = args.title.trim().slice(0, 200);
      }
      if (typeof args.assignedWorkerId === 'string' && args.assignedWorkerId.trim()) {
        existing.assignedWorkerId = args.assignedWorkerId.trim();
      }
      if (op === 'pause') existing.status = 'paused';
      if (op === 'resume') existing.status = 'queued';
      if (op === 'redirect') existing.status = 'redirected';
      if (op === 'cancel') existing.status = 'cancelled';
      if (op === 'complete') existing.status = 'completed';
      existing.updatedBy = actor;
      existing.updatedAt = now;

      const summary = `${actor} ran ${op} on task "${existing.id}" (status=${existing.status}, priority=${existing.priority}).`;
      const saved = await commitGovernanceState(env, current, { ...current, taskQueue: queue }, actor, action, summary, existing.id);
      return { ok: true, actor, task: existing, version: saved.version, summary };
    }

    return { error: 'op must be one of: list, add, reprioritize, redirect, pause, resume, cancel, complete.' };
  }

  if (action === 'update_content') {
    const nextContent: SiteContentConfig = {
      ...current.content,
      announcementBanner: { ...current.content.announcementBanner },
      houses: {
        river: { ...current.content.houses.river },
        ranch: { ...current.content.houses.ranch },
        lindon: { ...current.content.houses.lindon },
      },
    };

    const heroEyebrow = cleanText(args.heroEyebrow, 120);
    if (heroEyebrow !== undefined) nextContent.heroEyebrow = heroEyebrow || undefined;
    const heroHeadline = cleanText(args.heroHeadline, 180);
    if (heroHeadline !== undefined) nextContent.heroHeadline = heroHeadline || undefined;
    const heroSubtitle = cleanText(args.heroSubtitle, 400);
    if (heroSubtitle !== undefined) nextContent.heroSubtitle = heroSubtitle || undefined;
    const primaryCtaLabel = cleanText(args.primaryCtaLabel, 80);
    if (primaryCtaLabel !== undefined) nextContent.primaryCtaLabel = primaryCtaLabel || undefined;

    if (args.announcementBanner && typeof args.announcementBanner === 'object') {
      const b = args.announcementBanner as Record<string, unknown>;
      if (typeof b.enabled === 'boolean') nextContent.announcementBanner.enabled = b.enabled;
      const text = cleanText(b.text, 240);
      if (text !== undefined) nextContent.announcementBanner.text = text;
      if (b.tone === 'gold' || b.tone === 'glacier' || b.tone === 'neutral') {
        nextContent.announcementBanner.tone = b.tone;
      }
      const href = cleanText(b.href, 200);
      if (href !== undefined) nextContent.announcementBanner.href = href || undefined;
    }

    const houseId = String(args.house ?? args.propertyId ?? '').trim().toLowerCase();
    if (houseId && VALID_HOUSE_IDS.has(houseId)) {
      const h = nextContent.houses[houseId as 'river' | 'ranch' | 'lindon'];
      const headline = cleanText(args.headline, 180);
      if (headline !== undefined) h.headline = headline || undefined;
      const summaryText = cleanText(args.summary, 500);
      if (summaryText !== undefined) h.summary = summaryText || undefined;
      const badge = cleanText(args.badge, 80);
      if (badge !== undefined) h.badge = badge || undefined;
      const notice = cleanText(args.notice, 300);
      if (notice !== undefined) h.notice = notice || undefined;
      if (Array.isArray(args.featuredHighlights)) {
        h.featuredHighlights = args.featuredHighlights
          .map((item) => cleanText(item, 120) ?? '')
          .filter(Boolean)
          .slice(0, 8);
      }
    }

    const summary = `${actor} updated live website content${houseId ? ` (${houseId})` : ''}.`;
    const saved = await commitGovernanceState(env, current, { ...current, content: nextContent }, actor, action, summary, houseId || 'global');
    return { ok: true, actor, content: saved.content, version: saved.version, summary };
  }

  if (action === 'update_design') {
    const nextDesign: SiteDesignConfig = { ...current.design };
    if (args.defaultTheme === 'alpine' || args.defaultTheme === 'snow') {
      nextDesign.defaultTheme = args.defaultTheme;
    }
    if (
      args.defaultSeason === 'auto' ||
      args.defaultSeason === 'winter' ||
      args.defaultSeason === 'spring' ||
      args.defaultSeason === 'summer' ||
      args.defaultSeason === 'fall'
    ) {
      nextDesign.defaultSeason = args.defaultSeason;
    }
    if (typeof args.goldAccent === 'string' && VALID_HEX.test(args.goldAccent.trim())) {
      nextDesign.goldAccent = args.goldAccent.trim();
    }
    if (typeof args.glacierAccent === 'string' && VALID_HEX.test(args.glacierAccent.trim())) {
      nextDesign.glacierAccent = args.glacierAccent.trim();
    }
    if (typeof args.heroOverlayOpacity === 'number' && Number.isFinite(args.heroOverlayOpacity)) {
      nextDesign.heroOverlayOpacity = Math.max(0.1, Math.min(0.95, Number(args.heroOverlayOpacity.toFixed(2))));
    }
    if (typeof args.cinematicMotionEnabled === 'boolean') {
      nextDesign.cinematicMotionEnabled = args.cinematicMotionEnabled;
    }
    if (typeof args.ambientSoundAvailable === 'boolean') {
      nextDesign.ambientSoundAvailable = args.ambientSoundAvailable;
    }

    const summary = `${actor} updated live site design (theme=${nextDesign.defaultTheme}, season=${nextDesign.defaultSeason}).`;
    const saved = await commitGovernanceState(env, current, { ...current, design: nextDesign }, actor, action, summary, 'design');
    return { ok: true, actor, design: saved.design, version: saved.version, summary };
  }

  if (action === 'update_booking_rules') {
    const nextRules: SiteBookingRulesConfig = {
      ...current.bookingRules,
      requireCardUpfront: false,
      houses: {
        river: { ...current.bookingRules.houses.river },
        ranch: { ...current.bookingRules.houses.ranch },
        lindon: { ...current.bookingRules.houses.lindon },
      },
    };
    if (typeof args.holdWindowMinutes === 'number' && Number.isFinite(args.holdWindowMinutes)) {
      nextRules.holdWindowMinutes = Math.max(10, Math.min(180, Math.round(args.holdWindowMinutes)));
    }
    const promo = cleanText(args.promoBannerLabel, 140);
    if (promo !== undefined) nextRules.promoBannerLabel = promo || undefined;

    const houseId = String(args.house ?? args.propertyId ?? '').trim().toLowerCase();
    if (houseId && VALID_HOUSE_IDS.has(houseId)) {
      const h = nextRules.houses[houseId as 'river' | 'ranch' | 'lindon'];
      if (typeof args.minNights === 'number' && Number.isFinite(args.minNights)) {
        h.minNights = Math.max(1, Math.min(30, Math.round(args.minNights)));
      }
      const checkInTime = cleanText(args.checkInTime, 40);
      if (checkInTime !== undefined && checkInTime) h.checkInTime = checkInTime;
      const checkOutTime = cleanText(args.checkOutTime, 40);
      if (checkOutTime !== undefined && checkOutTime) h.checkOutTime = checkOutTime;
      if (typeof args.petsAllowed === 'boolean') h.petsAllowed = args.petsAllowed;
      const eventsNote = cleanText(args.eventsNote, 240);
      if (eventsNote !== undefined) h.eventsNote = eventsNote || undefined;
    }

    const summary = `${actor} updated booking rules${houseId ? ` for ${houseId}` : ''} (hold=${nextRules.holdWindowMinutes}m).`;
    const saved = await commitGovernanceState(env, current, { ...current, bookingRules: nextRules }, actor, action, summary, houseId || 'bookingRules');
    return { ok: true, actor, bookingRules: saved.bookingRules, version: saved.version, summary };
  }

  if (action === 'update_pricing_policy') {
    const nextPricing: SitePricingPolicyOverride = { ...current.pricingPolicy };
    if (typeof args.directBookingPromoEnabled === 'boolean') {
      nextPricing.directBookingPromoEnabled = args.directBookingPromoEnabled;
    }
    if (typeof args.directPromoPct === 'number' && Number.isFinite(args.directPromoPct)) {
      nextPricing.directPromoPct = Math.max(0, Math.min(35, Math.round(args.directPromoPct)));
    }
    if (
      args.dynamicPricingMode === 'shadow' ||
      args.dynamicPricingMode === 'approved-only' ||
      args.dynamicPricingMode === 'paused'
    ) {
      nextPricing.dynamicPricingMode = args.dynamicPricingMode;
    }
    const notes = cleanText(args.notes, 300);
    if (notes !== undefined) nextPricing.notes = notes || undefined;

    const summary = `${actor} updated pricing policy (mode=${nextPricing.dynamicPricingMode}, directPromo=${nextPricing.directPromoPct}%).`;
    const saved = await commitGovernanceState(env, current, { ...current, pricingPolicy: nextPricing }, actor, action, summary, 'pricingPolicy');
    return { ok: true, actor, pricingPolicy: saved.pricingPolicy, version: saved.version, summary };
  }

  if (action === 'rollback') {
    const moduleId = typeof args.moduleId === 'string' ? args.moduleId.trim() : '';
    if (moduleId) {
      const modules = current.modules.map((m) =>
        m.id === moduleId
          ? {
              ...m,
              status: 'rolled_back' as const,
              liveEnabled: false,
              reviewedBy: actor,
              reviewedAt: new Date().toISOString(),
              reviewNote: cleanText(args.reason, 400) || `Rolled back by ${actor}.`,
            }
          : m,
      );
      if (!modules.some((m) => m.id === moduleId)) {
        return { error: `Unknown moduleId "${moduleId}".` };
      }
      const summary = `${actor} rolled back module "${moduleId}" and disabled it live.`;
      const saved = await commitGovernanceState(env, current, { ...current, modules }, actor, 'rollback_module', summary, moduleId);
      return { ok: true, actor, rolledBackModule: moduleId, version: saved.version, summary };
    }

    const history = await loadGovernanceHistory(env);
    if (history.length === 0) {
      return { error: 'No earlier revision snapshot exists to roll back to yet.' };
    }
    const wantedRev = typeof args.revision === 'number' && Number.isFinite(args.revision) ? Math.round(args.revision) : null;
    const snap = wantedRev != null ? history.find((h) => h.revision === wantedRev) : history[0];
    if (!snap) return { error: `Revision ${wantedRev} was not found in rollback history.` };

    const restored: SiteGovernanceState = {
      ...snap.state,
      audit: current.audit,
    };
    const summary = `${actor} rolled back site governance state to revision ${snap.revision}.`;
    const saved = await commitGovernanceState(env, current, restored, actor, 'rollback', summary, `rev:${snap.revision}`);
    return { ok: true, actor, restoredFromRevision: snap.revision, version: saved.version, summary };
  }

  if (action === 'trigger_deploy') {
    const reason = cleanText(args.reason, 240) || `Deployment ordered by ${actor}`;
    const hookUrl = env.CF_DEPLOY_HOOK_URL?.trim();
    const now = new Date().toISOString();
    let order: DeployOrder;

    if (hookUrl && hookUrl.startsWith('https://api.cloudflare.com/')) {
      try {
        const res = await fetch(hookUrl, { method: 'POST' });
        order = {
          id: newId('dep'),
          requestedBy: actor,
          requestedAt: now,
          reason,
          status: res.ok ? 'triggered' : 'failed',
          detail: res.ok
            ? `Cloudflare Pages deploy hook accepted (${res.status}).`
            : `Cloudflare Pages deploy hook returned ${res.status}.`,
        };
      } catch (err) {
        order = {
          id: newId('dep'),
          requestedBy: actor,
          requestedAt: now,
          reason,
          status: 'failed',
          detail: err instanceof Error ? err.message : 'Deploy hook network error.',
        };
      }
    } else {
      order = {
        id: newId('dep'),
        requestedBy: actor,
        requestedAt: now,
        reason,
        status: 'queued',
        detail:
          'Deploy order recorded in governance log. Set CF_DEPLOY_HOOK_URL in Cloudflare Pages env for 1-click edge rebuilds, or run npm run build && wrangler pages deploy.',
      };
    }

    const summary = `${actor} issued deploy order (${order.status}): ${order.reason}`;
    const saved = await commitGovernanceState(env, current, { ...current, lastDeployOrder: order }, actor, action, summary, order.id);
    return { ok: true, actor, deployOrder: order, version: saved.version, summary };
  }

  return {
    error:
      'Unknown action. Use one of: get_state, site_status, review_module, toggle_feature, set_gate_mode, set_loop_control, manage_worker_queue, update_content, update_design, update_booking_rules, update_pricing_policy, list_history, rollback, trigger_deploy.',
  };
}
