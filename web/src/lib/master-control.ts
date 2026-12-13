/**
 * Owner Master Control OS — workspaces, portfolio language, and the pure
 * three-sided booking cascade.
 *
 * Side 1 (this desk), Side 2 (guest stay PWA), and Side 3 (public site) share
 * one plan. The synergy bus stores that plan. It does not invent a second one.
 * Door codes, Wi-Fi passwords, API tokens, and phone numbers are stripped
 * before a plan can leave this module.
 */

export const SYNERGY_API_PATH = '/api/platform/synergy';
export const GOVERNANCE_API_PATH = '/api/muse/governance';

export const MASTER_WORKSPACE_IDS = [
  'command',
  'properties',
  'bookings',
  'pricing',
  'marketing',
  'smarthome',
  'concierge',
  'guests',
  'connectors',
  'governance',
] as const;

export type MasterWorkspaceId = (typeof MASTER_WORKSPACE_IDS)[number];

export interface MasterWorkspace {
  id: MasterWorkspaceId;
  order: number;
  label: string;
  kicker: string;
  summary: string;
  /** `data-bot` value for the sidebar control. */
  bot: string;
}

export const MASTER_WORKSPACES: readonly MasterWorkspace[] = [
  {
    id: 'command',
    order: 1,
    label: 'Executive Pulse',
    kicker: 'Command',
    summary: 'Live revenue, occupancy, Nora escalations, active stays, and marketing wins.',
    bot: 'master-nav-command',
  },
  {
    id: 'properties',
    order: 2,
    label: 'Portfolio',
    kicker: 'Properties',
    summary: 'River, Ranch, and Lindon with the partner split in plain language.',
    bot: 'master-nav-properties',
  },
  {
    id: 'bookings',
    order: 3,
    label: 'Booking Inbox',
    kicker: 'Bookings',
    summary: 'Channel sync across Airbnb, VRBO, Booking.com, and Direct, plus the hold queue.',
    bot: 'master-nav-bookings',
  },
  {
    id: 'pricing',
    order: 4,
    label: 'Pricing',
    kicker: 'Rates',
    summary: 'Dynamic pricing, approved rates, and the River three-wing split.',
    bot: 'master-nav-pricing',
  },
  {
    id: 'marketing',
    order: 5,
    label: 'Marketing Genius',
    kicker: 'Marketing',
    summary: '24/7 campaigns, spend caps, the 9-skill CMO console, and ROAS.',
    bot: 'master-nav-marketing',
  },
  {
    id: 'smarthome',
    order: 6,
    label: 'Smart Home',
    kicker: 'Houses',
    summary: 'Thermostats, locks, lights, spa, and scenes across all three houses and River wings.',
    bot: 'master-nav-smarthome',
  },
  {
    id: 'concierge',
    order: 7,
    label: 'Nora',
    kicker: 'Concierge',
    summary: 'Conversation logs, the escalation inbox, and the budget-managed order ledger.',
    bot: 'master-nav-concierge',
  },
  {
    id: 'guests',
    order: 8,
    label: 'Guest Vault',
    kicker: 'Guests',
    summary: 'Profiles, stay history, and cross-stay memory.',
    bot: 'master-nav-guests',
  },
  {
    id: 'connectors',
    order: 9,
    label: 'Connectors',
    kicker: 'Integrations',
    summary: 'OAuth, API keys, and sandbox for the universal webhook hub.',
    bot: 'master-nav-connectors',
  },
  {
    id: 'governance',
    order: 10,
    label: 'Governance',
    kicker: 'Muse & Amanda',
    summary: 'Review gate, live storefront overrides, feature flags, rollback, and deploy.',
    bot: 'master-nav-governance',
  },
];

export function workspaceById(id: string): MasterWorkspace | null {
  return MASTER_WORKSPACES.find((workspace) => workspace.id === id) ?? null;
}

export const PORTFOLIO_PROPERTY_IDS = ['river', 'ranch', 'lindon'] as const;
export type PortfolioPropertyId = (typeof PORTFOLIO_PROPERTY_IDS)[number];

/** River wings. Same four values the smart-home hub uses for `unitScope`. */
export const RIVER_WING_SCOPES = ['whole', 'main', 'rec', 'garage'] as const;
export type RiverWingScope = (typeof RIVER_WING_SCOPES)[number];

export const WING_LABELS: Record<RiverWingScope, string> = {
  whole: 'Whole house',
  main: 'Main Lodge',
  rec: 'Rec Wing',
  garage: 'Garage Suite',
};

export const BOOKING_CHANNELS = ['airbnb', 'vrbo', 'booking_com', 'direct'] as const;
export type BookingChannel = (typeof BOOKING_CHANNELS)[number];

export const CHANNEL_LABELS: Record<BookingChannel, string> = {
  airbnb: 'Airbnb',
  vrbo: 'VRBO',
  booking_com: 'Booking.com',
  direct: 'Direct',
};

export const SYNERGY_TRIGGERS = [
  'direct_hold',
  'direct_booking',
  'host_accept',
  'channel_booking',
  'replay',
  'stay_lifecycle',
] as const;
export type SynergyTrigger = (typeof SYNERGY_TRIGGERS)[number];

/** Nora's anticipation timeline for a new stay. */
export const NORA_PHASES = ['pre_arrival', 'arrival_day', 'in_stay', 'post_stay'] as const;
export type StayPhase = (typeof NORA_PHASES)[number];

export interface PortfolioHouse {
  id: PortfolioPropertyId;
  name: string;
  place: string;
  /** How the partners share this house after fees. */
  split: string;
  wings: readonly RiverWingScope[];
}

export const PORTFOLIO: readonly PortfolioHouse[] = [
  {
    id: 'river',
    name: 'River House',
    place: 'Vivian Park, Provo Canyon',
    split: '50/50 after a 20% management fee to Brandon',
    wings: ['whole', 'main', 'rec', 'garage'],
  },
  {
    id: 'ranch',
    name: 'Ranch House',
    place: 'Lindon, Utah',
    split: '50/50 after a 20% management fee to Brandon',
    wings: ['whole'],
  },
  {
    id: 'lindon',
    name: 'Lindon House',
    place: 'Lindon, Utah',
    split: '100% Brandon',
    wings: ['whole'],
  },
];

export const MARKETING_SKILLS = [
  { id: 'vacancy-gap', label: 'Vacancy-gap ads', detail: 'Booked nights leave the vacancy campaigns the moment the cascade runs.' },
  { id: 'offer-attribution', label: 'Offer attribution', detail: 'The offer slug and channel return to the campaign that earned the stay.' },
  { id: 'channel-parity', label: 'Channel parity', detail: 'Airbnb, VRBO, Booking.com, and Direct stay on one calendar.' },
  { id: 'seasonal-demand', label: 'Seasonal demand', detail: 'Canyon season and holiday pressure shape the next flight of creative.' },
  { id: 'spend-cap', label: 'Spend caps', detail: 'A campaign stops at its cap. The desk shows the cap; it does not raise it alone.' },
  { id: 'roas', label: 'ROAS', detail: 'Booked revenue is attributed back to the campaign, not to a guessed click.' },
  { id: 'creative-rotation', label: 'Creative rotation', detail: 'Winning house creative stays in rotation. Tired creative steps down.' },
  { id: 'direct-conversion', label: 'Direct conversion', detail: 'Direct holds and accepted stays count as marketing wins.' },
  { id: 'review-amplify', label: 'Review amplification', detail: 'A strong stay can feed the next public story after the guest has left.' },
] as const;

export type MarketingSkillId = (typeof MARKETING_SKILLS)[number]['id'];

export function isPortfolioProperty(value: unknown): value is PortfolioPropertyId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

export function isRiverWingScope(value: unknown): value is RiverWingScope {
  return value === 'whole' || value === 'main' || value === 'rec' || value === 'garage';
}

export function isBookingChannel(value: unknown): value is BookingChannel {
  return value === 'airbnb' || value === 'vrbo' || value === 'booking_com' || value === 'direct';
}

export function isStayPhase(value: unknown): value is StayPhase {
  return value === 'pre_arrival' || value === 'arrival_day' || value === 'in_stay' || value === 'post_stay';
}

export function isSynergyTrigger(value: unknown): value is SynergyTrigger {
  return (SYNERGY_TRIGGERS as readonly string[]).includes(String(value));
}

export function propertyName(id: PortfolioPropertyId): string {
  return PORTFOLIO.find((house) => house.id === id)?.name ?? id;
}

const CHANNEL_ALIASES: Record<string, BookingChannel> = {
  airbnb: 'airbnb',
  vrbo: 'vrbo',
  'booking.com': 'booking_com',
  booking_com: 'booking_com',
  bookingcom: 'booking_com',
  direct: 'direct',
};

export function normalizeChannel(value: unknown): BookingChannel | null {
  if (typeof value !== 'string') return null;
  const key = value.trim().toLowerCase().replace(/\s+/g, '');
  return CHANNEL_ALIASES[key] ?? null;
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseStayDay(iso: string): number | null {
  const match = DAY.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return utc;
}

export function nightsBetween(checkIn: string, checkOut: string): number | null {
  const start = parseStayDay(checkIn);
  const end = parseStayDay(checkOut);
  if (start === null || end === null || end <= start) return null;
  return Math.round((end - start) / 86_400_000);
}

export function stayNights(checkIn: string, nights: number): string[] {
  const start = parseStayDay(checkIn);
  if (start === null || nights < 1) return [];
  const days: string[] = [];
  for (let i = 0; i < nights && i < 90; i += 1) {
    days.push(new Date(start + i * 86_400_000).toISOString().slice(0, 10));
  }
  return days;
}

/** Calendar day in Utah, where the houses are. */
export function mountainDay(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Denver',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  if (!year || !month || !day) return now.toISOString().slice(0, 10);
  return `${year}-${month}-${day}`;
}

const PHONE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}/g;
const BLOCKED_KEY = /^(guestphone|phone|mobile|doorcode|door_code|wifipassword|wifi|password|apitoken|apikey|accesstoken|secret|authorization|bearer)$/i;

export function isBlockedKey(key: string): boolean {
  return BLOCKED_KEY.test(key);
}

/**
 * Short digit strings are dangerous to delete from the whole plan: a door code of
 * `2026` is also the year on every date. Long secrets and 6+ digit codes are safe to lift out.
 */
function shouldStrip(sample: string): boolean {
  if (sample.length >= 8) return true;
  return sample.length >= 6 && /\d/.test(sample);
}

function scrubText(value: string, samples: readonly string[]): string {
  let next = value;
  for (const sample of samples) {
    if (shouldStrip(sample)) next = next.split(sample).join('');
  }
  PHONE.lastIndex = 0;
  return next.replace(PHONE, '').replace(/\s{2,}/g, ' ').trim();
}

export function scrubSecrets<T>(value: T, samples: readonly string[] = []): T {
  const walk = (input: unknown): unknown => {
    if (typeof input === 'string') return scrubText(input, samples);
    if (typeof input === 'number' || typeof input === 'boolean' || input === null) return input;
    if (Array.isArray(input)) return input.map((item) => walk(item));
    if (!input || typeof input !== 'object') return input;
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(input)) {
      if (isBlockedKey(key)) continue;
      out[key] = walk(item);
    }
    return out;
  };
  return walk(value) as T;
}

export interface BookingSynergyInput {
  bookingId: string;
  propertyId: PortfolioPropertyId;
  unitScope?: string;
  channel: BookingChannel;
  checkIn: string;
  checkOut: string;
  guestLabel?: string;
  /** Stripped. Never stored. */
  guestPhone?: string;
  /** Stripped. Never stored. */
  doorCode?: string;
  /** Stripped. Never stored. */
  wifiPassword?: string;
  /** Stripped. Never stored. */
  apiToken?: string;
  offerSlug?: string;
  campaignId?: string;
  payoutCents?: number;
  stayToken?: string;
  preferences?: string[];
  trigger?: SynergyTrigger;
  phase?: StayPhase;
}

export interface ManagementStep {
  step: 1;
  id: 'management_alert';
  side: 'side1';
  title: string;
  summary: string;
  propertyId: PortfolioPropertyId;
  propertyName: string;
  unitScope: RiverWingScope;
  channel: BookingChannel;
  checkIn: string;
  checkOut: string;
  nights: number;
  hold: boolean;
  payoutCents: number | null;
}

export interface GuestChecklistPhase {
  phase: StayPhase;
  items: readonly string[];
}

export interface GuestPwaStep {
  step: 2;
  id: 'guest_pwa_activation';
  side: 'side2';
  title: string;
  summary: string;
  portalPath: string;
  portalStatus: 'linked' | 'pending_token';
  welcomeReel: {
    id: string;
    title: string;
    propertyId: PortfolioPropertyId;
    unitScope: RiverWingScope;
    phase: 'pre_arrival';
  };
  checklist: readonly GuestChecklistPhase[];
}

export interface NoraPhaseCue {
  phase: StayPhase;
  cue: string;
}

export interface NoraCascadeStep {
  step: 3;
  id: 'nora_anticipation';
  side: 'nora';
  title: string;
  summary: string;
  activePhase: StayPhase;
  phases: readonly NoraPhaseCue[];
  preferences: string[];
}

export interface SmartHomeTask {
  unitScope: RiverWingScope;
  task: string;
}

export interface SmartHomeCascadeStep {
  step: 4;
  id: 'smart_home_readiness';
  side: 'smart_home';
  title: string;
  summary: string;
  propertyId: PortfolioPropertyId;
  unitScope: RiverWingScope;
  /** Wings this checklist may touch. A single River wing stays on that wing alone. */
  wings: readonly RiverWingScope[];
  tasks: readonly SmartHomeTask[];
}

export interface MarketingCascadeStep {
  step: 5;
  id: 'marketing_attribution';
  side: 'marketing';
  title: string;
  summary: string;
  channel: BookingChannel;
  offerSlug: string | null;
  campaignId: string | null;
  bookedDates: readonly string[];
  removedFromVacancyAds: readonly string[];
  skills: readonly MarketingSkillId[];
  /** False for a replay or a later stay-phase ping, so ROI is not counted twice. */
  countsAsBooking: boolean;
}

export type CascadeStep = ManagementStep | GuestPwaStep | NoraCascadeStep | SmartHomeCascadeStep | MarketingCascadeStep;

export interface BookingCascadePlan {
  id: string;
  bookingId: string;
  propertyId: PortfolioPropertyId;
  propertyName: string;
  unitScope: RiverWingScope;
  channel: BookingChannel;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestLabel: string;
  trigger: SynergyTrigger;
  steps: readonly [ManagementStep, GuestPwaStep, NoraCascadeStep, SmartHomeCascadeStep, MarketingCascadeStep];
}

export type CascadeBuild =
  | { ok: true; plan: BookingCascadePlan }
  | { ok: false; error: string };

const PHASE_CUES: Record<StayPhase, string> = {
  pre_arrival: 'Send the canyon arrival note and confirm the house will be comfortable.',
  arrival_day: 'Open the stay app for the first hour and keep the welcome quiet.',
  in_stay: 'Anticipate the next useful thing. Wait for a yes before any order.',
  post_stay: 'Thank them once and keep the preferences they actually used.',
};

const CHECKLIST: Record<StayPhase, readonly string[]> = {
  pre_arrival: ['Confirm the arrival window', 'Watch the welcome reel', 'Review the house guide'],
  arrival_day: ['Open the stay portal', 'Settle the first rooms'],
  in_stay: ['Nora is on call in the app', 'House scenes are available for this wing'],
  post_stay: ['Leave one thank-you', 'Close the stay portal'],
};

function secretSamples(input: BookingSynergyInput): string[] {
  const raw = [input.guestPhone, input.doorCode, input.wifiPassword, input.apiToken];
  return raw.filter((value): value is string => typeof value === 'string' && value.trim().length >= 3).map((value) => value.trim());
}

function safeSlug(value: string | undefined, samples: readonly string[]): string | null {
  if (!value) return null;
  const cleaned = scrubText(value, samples).toLowerCase();
  if (!/^[a-z0-9-]{1,80}$/.test(cleaned)) return null;
  return cleaned;
}

function safeToken(value: string | undefined, samples: readonly string[]): string | null {
  if (!value) return null;
  const cleaned = value.trim();
  if (samples.some((sample) => shouldStrip(sample) && cleaned.includes(sample))) return null;
  PHONE.lastIndex = 0;
  if (PHONE.test(cleaned)) return null;
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(cleaned)) return null;
  return cleaned;
}

function cleanPreferences(values: readonly string[] | undefined, samples: readonly string[]): string[] {
  if (!values) return [];
  const out: string[] = [];
  for (const value of values) {
    const cleaned = scrubText(value, samples).slice(0, 80);
    if (!cleaned) continue;
    if (out.includes(cleaned)) continue;
    out.push(cleaned);
    if (out.length === 12) break;
  }
  return out;
}

function resolveWing(propertyId: PortfolioPropertyId, unitScope: string | undefined): RiverWingScope | { error: string } {
  if (propertyId === 'river') {
    if (!isRiverWingScope(unitScope)) {
      return { error: 'River bookings name a wing: whole, main, rec, or garage.' };
    }
    return unitScope;
  }
  if (unitScope && unitScope !== 'whole') {
    if (isRiverWingScope(unitScope)) {
      return { error: 'Main Lodge, Rec Wing, and Garage Suite belong to River House. Ranch and Lindon use the whole house.' };
    }
    return { error: 'Ranch and Lindon use the whole house.' };
  }
  return 'whole';
}

function wingsFor(propertyId: PortfolioPropertyId, unitScope: RiverWingScope): readonly RiverWingScope[] {
  if (unitScope === 'whole' && propertyId === 'river') return ['whole', 'main', 'rec', 'garage'];
  return [unitScope];
}

function tasksFor(propertyId: PortfolioPropertyId, wing: RiverWingScope): SmartHomeTask[] {
  const tasks = [
    'Set the arrival comfort band on the thermostat',
    'Confirm the locks are ready. Codes stay on the lock.',
    'Stage the evening light scene',
  ];
  if (propertyId === 'river' && (wing === 'rec' || wing === 'whole')) {
    tasks.push('Schedule spa heat for arrival');
  }
  return tasks.map((task) => ({ unitScope: wing, task }));
}

function countsAsBooking(trigger: SynergyTrigger): boolean {
  return trigger === 'direct_hold' || trigger === 'direct_booking' || trigger === 'host_accept' || trigger === 'channel_booking';
}

/**
 * The five downstream activations for one direct hold, direct booking, or host accept.
 * River `unitScope` is strict: whole, main, rec, or garage. Other houses are whole house.
 */
export function buildBookingCascadePlan(input: BookingSynergyInput): CascadeBuild {
  const bookingId = input.bookingId?.trim() ?? '';
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(bookingId)) {
    return { ok: false, error: 'Use a booking id made of letters, numbers, or dashes.' };
  }
  if (!isPortfolioProperty(input.propertyId)) {
    return { ok: false, error: 'Choose River, Ranch, or Lindon.' };
  }
  const channel = input.channel;
  if (!isBookingChannel(channel)) {
    return { ok: false, error: 'Channel must be Airbnb, VRBO, Booking.com, or Direct.' };
  }
  const nights = nightsBetween(input.checkIn, input.checkOut);
  if (nights === null) {
    return { ok: false, error: 'Use check-in and check-out as YYYY-MM-DD, with check-out after check-in.' };
  }
  if (nights > 90) {
    return { ok: false, error: 'A stay longer than 90 nights needs a host review before the cascade runs.' };
  }
  const wing = resolveWing(input.propertyId, input.unitScope);
  if (typeof wing !== 'string') return { ok: false, error: wing.error };

  const samples = secretSamples(input);
  if (samples.some((sample) => shouldStrip(sample) && bookingId.includes(sample))) {
    return { ok: false, error: 'The booking id has to stay free of secrets.' };
  }

  const trigger = input.trigger && isSynergyTrigger(input.trigger) ? input.trigger : 'direct_booking';
  const activePhase = input.phase && isStayPhase(input.phase) ? input.phase : 'pre_arrival';
  const house = propertyName(input.propertyId);
  const dates = stayNights(input.checkIn, nights);
  const offerSlug = safeSlug(input.offerSlug, samples);
  const campaignId = safeSlug(input.campaignId, samples);
  const token = safeToken(input.stayToken, samples);
  const guestLabel = scrubText(input.guestLabel ?? '', samples).slice(0, 80) || 'Guest';
  const preferences = cleanPreferences(input.preferences, samples);
  const payoutCents =
    typeof input.payoutCents === 'number' && Number.isInteger(input.payoutCents) && input.payoutCents >= 0 && input.payoutCents <= 5_000_000_00
      ? input.payoutCents
      : null;
  const hold = trigger === 'direct_hold';
  const wings = wingsFor(input.propertyId, wing);
  const tasks = wings.flatMap((scope) => tasksFor(input.propertyId, scope));
  const wingLabel = WING_LABELS[wing];

  const management: ManagementStep = {
    step: 1,
    id: 'management_alert',
    side: 'side1',
    title: 'Side 1 · Management alert',
    summary: hold
      ? `${house} ${wingLabel} is on hold for ${nights} night${nights === 1 ? '' : 's'} via ${CHANNEL_LABELS[channel]}.`
      : `${house} ${wingLabel} is booked for ${nights} night${nights === 1 ? '' : 's'} via ${CHANNEL_LABELS[channel]}.`,
    propertyId: input.propertyId,
    propertyName: house,
    unitScope: wing,
    channel,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    nights,
    hold,
    payoutCents,
  };

  const guest: GuestPwaStep = {
    step: 2,
    id: 'guest_pwa_activation',
    side: 'side2',
    title: 'Side 2 · Guest stay app',
    summary: token
      ? `Stay portal ${`/stay/${token}`} is ready with the pre-arrival reel.`
      : 'Stay portal activation is queued until the guest link is minted.',
    portalPath: token ? `/stay/${token}` : '/stay/pending',
    portalStatus: token ? 'linked' : 'pending_token',
    welcomeReel: {
      id: `reel-${input.propertyId}-${input.checkIn}`,
      title: `Welcome to ${house}`,
      propertyId: input.propertyId,
      unitScope: wing,
      phase: 'pre_arrival',
    },
    checklist: NORA_PHASES.map((phase) => ({ phase, items: CHECKLIST[phase] })),
  };

  const nora: NoraCascadeStep = {
    step: 3,
    id: 'nora_anticipation',
    side: 'nora',
    title: 'Nora AI Butler',
    summary: `Preference profile seeded. Anticipation is on ${activePhase.replaceAll('_', ' ')}.`,
    activePhase,
    phases: NORA_PHASES.map((phase) => ({ phase, cue: PHASE_CUES[phase] })),
    preferences,
  };

  const home: SmartHomeCascadeStep = {
    step: 4,
    id: 'smart_home_readiness',
    side: 'smart_home',
    title: 'Smart home readiness',
    summary: `${house} readiness is scoped to ${wingLabel}.`,
    propertyId: input.propertyId,
    unitScope: wing,
    wings,
    tasks,
  };

  const marketing: MarketingCascadeStep = {
    step: 5,
    id: 'marketing_attribution',
    side: 'marketing',
    title: 'Autonomous marketing',
    summary: countsAsBooking(trigger)
      ? `${dates.length} night${dates.length === 1 ? '' : 's'} leave vacancy-gap ads and return to ${CHANNEL_LABELS[channel]}${offerSlug ? ` · ${offerSlug}` : ''}.`
      : 'Dates stay out of vacancy-gap ads. This ping does not add another ROI booking.',
    channel,
    offerSlug,
    campaignId,
    bookedDates: dates,
    removedFromVacancyAds: dates,
    skills: ['vacancy-gap', 'offer-attribution'],
    countsAsBooking: countsAsBooking(trigger),
  };

  const plan: BookingCascadePlan = {
    id: `cascade-${bookingId}-${wing}-${input.checkIn}`,
    bookingId,
    propertyId: input.propertyId,
    propertyName: house,
    unitScope: wing,
    channel,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    nights,
    guestLabel,
    trigger,
    steps: [management, guest, nora, home, marketing],
  };

  return { ok: true, plan: scrubSecrets(plan, samples) };
}

export function bookingInputFromBody(body: Record<string, unknown>): { ok: true; input: BookingSynergyInput } | { ok: false; error: string } {
  const nested = body.booking;
  const source: Record<string, unknown> =
    nested && typeof nested === 'object' && !Array.isArray(nested)
      ? { ...body, ...(nested as Record<string, unknown>) }
      : body;

  const propertyId = source.propertyId;
  if (!isPortfolioProperty(propertyId)) return { ok: false, error: 'Choose River, Ranch, or Lindon.' };
  const channel = normalizeChannel(source.channel);
  if (!channel) return { ok: false, error: 'Channel must be Airbnb, VRBO, Booking.com, or Direct.' };

  const triggerRaw = source.trigger;
  const trigger = triggerRaw === undefined || triggerRaw === '' ? undefined : isSynergyTrigger(triggerRaw) ? triggerRaw : null;
  if (trigger === null) return { ok: false, error: 'Trigger must be a booking, a hold, a host accept, a replay, or a stay phase.' };

  const phaseRaw = source.phase;
  const phase = phaseRaw === undefined || phaseRaw === '' ? undefined : isStayPhase(phaseRaw) ? phaseRaw : null;
  if (phase === null) return { ok: false, error: 'Stay phase must be pre_arrival, arrival_day, in_stay, or post_stay.' };

  const payout = source.payoutCents;
  if (payout !== undefined && payout !== null && (typeof payout !== 'number' || !Number.isInteger(payout))) {
    return { ok: false, error: 'Payout must be whole cents.' };
  }

  const preferences = Array.isArray(source.preferences)
    ? source.preferences.filter((item): item is string => typeof item === 'string')
    : undefined;

  return {
    ok: true,
    input: {
      bookingId: typeof source.bookingId === 'string' ? source.bookingId : '',
      propertyId,
      unitScope: typeof source.unitScope === 'string' ? source.unitScope : undefined,
      channel,
      checkIn: typeof source.checkIn === 'string' ? source.checkIn : '',
      checkOut: typeof source.checkOut === 'string' ? source.checkOut : '',
      guestLabel: typeof source.guestLabel === 'string' ? source.guestLabel : undefined,
      guestPhone: typeof source.guestPhone === 'string' ? source.guestPhone : undefined,
      doorCode: typeof source.doorCode === 'string' ? source.doorCode : undefined,
      wifiPassword: typeof source.wifiPassword === 'string' ? source.wifiPassword : undefined,
      apiToken: typeof source.apiToken === 'string' ? source.apiToken : undefined,
      offerSlug: typeof source.offerSlug === 'string' ? source.offerSlug : undefined,
      campaignId: typeof source.campaignId === 'string' ? source.campaignId : undefined,
      payoutCents: typeof payout === 'number' ? payout : undefined,
      stayToken: typeof source.stayToken === 'string' ? source.stayToken : undefined,
      preferences,
      trigger,
      phase,
    },
  };
}

export interface SidePulse {
  id: 'side3' | 'side1' | 'side2';
  name: string;
  status: 'live' | 'syncing' | 'attention';
  detail: string;
}

export interface ThreeSidedHealth {
  sync: 'synchronized' | 'catching_up' | 'attention';
  headline: string;
  sides: {
    publicSite: SidePulse;
    masterControl: SidePulse;
    guestPwa: SidePulse;
  };
}

export interface HealthSnapshot {
  governanceReadable: boolean;
  governanceVersion: number;
  activeStays: number;
  guestActivations: number;
  noraEscalations: number;
}

export function summarizeThreeSidedHealth(snapshot: HealthSnapshot): ThreeSidedHealth {
  const escalations = Math.max(0, Math.trunc(snapshot.noraEscalations));
  const stays = Math.max(0, Math.trunc(snapshot.activeStays));
  const activations = Math.max(0, Math.trunc(snapshot.guestActivations));
  const version = snapshot.governanceReadable && snapshot.governanceVersion > 0 ? Math.trunc(snapshot.governanceVersion) : 0;
  const publicLive = version > 0;
  const guestLive = stays > 0 || activations > 0;
  const attention = escalations > 0;

  const publicSite: SidePulse = publicLive
    ? { id: 'side3', name: 'Public website', status: 'live', detail: `Governance rev ${version} is publishing the storefront.` }
    : { id: 'side3', name: 'Public website', status: 'syncing', detail: 'Storefront governance has not answered yet.' };

  const masterControl: SidePulse = attention
    ? {
        id: 'side1',
        name: 'Master control',
        status: 'attention',
        detail: `${escalations} Nora escalation${escalations === 1 ? '' : 's'} need a host.`,
      }
    : publicLive
      ? { id: 'side1', name: 'Master control', status: 'live', detail: 'Master control is watching the book.' }
      : { id: 'side1', name: 'Master control', status: 'syncing', detail: 'Master control is waiting on the store.' };

  const guestPwa: SidePulse = guestLive
    ? {
        id: 'side2',
        name: 'Guest stay app',
        status: 'live',
        detail: stays > 0 ? `${stays} stay${stays === 1 ? '' : 's'} open in the guest app.` : 'Stay portals are staged for the next arrival.',
      }
    : { id: 'side2', name: 'Guest stay app', status: 'syncing', detail: 'The guest app is ready for the next booking.' };

  const headline = attention
    ? `Nora has ${escalations} escalation${escalations === 1 ? '' : 's'} waiting on the host.`
    : publicLive && guestLive
      ? 'Public site, master control, and the guest app are on the same book.'
      : 'The guest app is waiting for the next stay to activate.';

  const sync = attention ? 'attention' : publicLive && guestLive ? 'synchronized' : 'catching_up';
  return { sync, headline, sides: { publicSite, masterControl, guestPwa } };
}

export type MarketingAutonomy = 'autonomous' | 'capped' | 'paused' | 'idle';

export interface HouseSynergyPulse {
  liveBookings: number;
  activeStays: number;
  holds: number;
  bookedAheadCents: number;
  devices: number;
  orders: number;
  escalations: number;
  attributedBookings: number;
  vacancyNights: number;
  readinessJobs: number;
}

export interface PublicSynergyEvent {
  id: string;
  at: string;
  kind: 'booking_cascade' | 'stay_lifecycle';
  trigger: SynergyTrigger;
  bookingId: string;
  propertyId: PortfolioPropertyId;
  unitScope: RiverWingScope;
  channel: BookingChannel;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestLabel: string;
  offerSlug: string | null;
  activePhase: StayPhase;
  portalPath: string;
  vacancyDatesRemoved: number;
  countsAsBooking: boolean;
}

export interface StorefrontPulse {
  readable: boolean;
  governanceVersion: number;
  updatedAt: string | null;
  activeFeatureFlags: string[];
  gateMode: string | null;
  loopIntensity: string | null;
  loopStatus: string | null;
  pricingMode: 'shadow' | 'approved-only' | 'paused' | null;
  directPromoPct: number | null;
}

export interface SourceHealth {
  bookings: boolean;
  orders: boolean;
  devices: boolean;
  escalations: boolean;
}

export interface ThreeSidedSynergyState {
  ok: true;
  generatedAt: string;
  mountainDay: string;
  health: ThreeSidedHealth;
  storefront: StorefrontPulse;
  houses: Partial<Record<PortfolioPropertyId, HouseSynergyPulse>>;
  bookings: {
    readable: boolean;
    liveBookings: number;
    activeStays: number;
    holdQueue: number;
    occupancyPct: number;
    bookedAheadCents: number;
  };
  nora: { escalations: number; orders: number };
  smartHome: {
    readiness: 'ready' | 'scheduled' | 'idle';
    deviceCount: number;
    unitsScheduled: number;
  };
  marketing: {
    autonomy: MarketingAutonomy;
    spendCapUsd: number | null;
    roas: number | null;
    attributedBookings: number;
    vacancyDatesHeld: number;
  };
  sources: SourceHealth;
  recentEvents: PublicSynergyEvent[];
}

export function emptyHousePulse(): HouseSynergyPulse {
  return {
    liveBookings: 0,
    activeStays: 0,
    holds: 0,
    bookedAheadCents: 0,
    devices: 0,
    orders: 0,
    escalations: 0,
    attributedBookings: 0,
    vacancyNights: 0,
    readinessJobs: 0,
  };
}

export function toPublicSynergyEvent(event: {
  id: string;
  at: string;
  kind: 'booking_cascade' | 'stay_lifecycle';
  trigger: SynergyTrigger;
  plan: BookingCascadePlan;
}): PublicSynergyEvent {
  const [management, guest, nora, , marketing] = event.plan.steps;
  return {
    id: event.id,
    at: event.at,
    kind: event.kind,
    trigger: event.trigger,
    bookingId: event.plan.bookingId,
    propertyId: event.plan.propertyId,
    unitScope: event.plan.unitScope,
    channel: event.plan.channel,
    checkIn: event.plan.checkIn,
    checkOut: event.plan.checkOut,
    nights: event.plan.nights,
    guestLabel: event.plan.guestLabel,
    offerSlug: marketing.offerSlug,
    activePhase: nora.activePhase,
    portalPath: guest.portalPath,
    vacancyDatesRemoved: marketing.removedFromVacancyAds.length,
    countsAsBooking: marketing.countsAsBooking && management.step === 1,
  };
}

export function assembleSynergyState(input: {
  generatedAt: string;
  mountainDay: string;
  storefront: StorefrontPulse;
  houses: Partial<Record<PortfolioPropertyId, HouseSynergyPulse>>;
  recentEvents: PublicSynergyEvent[];
  marketingAutonomy: MarketingAutonomy;
  spendCapUsd: number | null;
  roas: number | null;
  sources: SourceHealth;
  sharedEscalations?: number;
  allowed?: readonly PortfolioPropertyId[];
}): ThreeSidedSynergyState {
  const allowed = input.allowed ?? PORTFOLIO_PROPERTY_IDS;
  const houses: Partial<Record<PortfolioPropertyId, HouseSynergyPulse>> = {};
  for (const id of allowed) {
    if (input.houses[id]) houses[id] = input.houses[id];
  }
  const rows = allowed.map((id) => houses[id]).filter((row): row is HouseSynergyPulse => Boolean(row));
  const sum = (pick: (row: HouseSynergyPulse) => number) => rows.reduce((total, row) => total + pick(row), 0);
  const occupied = rows.filter((row) => row.activeStays > 0).length;
  const fullPortfolio = allowed.length === PORTFOLIO_PROPERTY_IDS.length;
  const escalations = sum((row) => row.escalations) + (fullPortfolio ? Math.max(0, input.sharedEscalations ?? 0) : 0);
  const guestActivations = sum((row) => row.readinessJobs);
  const activeStays = sum((row) => row.activeStays);
  const deviceCount = sum((row) => row.devices);
  const unitsScheduled = guestActivations;
  const readiness = deviceCount > 0 ? 'ready' : unitsScheduled > 0 ? 'scheduled' : 'idle';
  const recentEvents = input.recentEvents.filter((event) => allowed.includes(event.propertyId)).slice(0, 12);

  return {
    ok: true,
    generatedAt: input.generatedAt,
    mountainDay: input.mountainDay,
    health: summarizeThreeSidedHealth({
      governanceReadable: input.storefront.readable,
      governanceVersion: input.storefront.governanceVersion,
      activeStays,
      guestActivations,
      noraEscalations: escalations,
    }),
    storefront: input.storefront,
    houses,
    bookings: {
      readable: input.sources.bookings,
      liveBookings: sum((row) => row.liveBookings),
      activeStays,
      holdQueue: sum((row) => row.holds),
      occupancyPct: allowed.length === 0 ? 0 : Math.round((occupied / allowed.length) * 100),
      bookedAheadCents: sum((row) => row.bookedAheadCents),
    },
    nora: { escalations, orders: sum((row) => row.orders) },
    smartHome: { readiness, deviceCount, unitsScheduled },
    marketing: {
      autonomy: input.marketingAutonomy,
      spendCapUsd: input.spendCapUsd,
      roas: input.roas,
      attributedBookings: sum((row) => row.attributedBookings),
      vacancyDatesHeld: sum((row) => row.vacancyNights),
    },
    sources: input.sources,
    recentEvents,
  };
}

/** Drop houses this login may not see, then recompute the pulse from the houses that remain. */
export function scopeSynergyState(
  state: ThreeSidedSynergyState,
  allowed: readonly PortfolioPropertyId[],
): ThreeSidedSynergyState {
  const same =
    allowed.length === PORTFOLIO_PROPERTY_IDS.length && PORTFOLIO_PROPERTY_IDS.every((id) => allowed.includes(id));
  if (same) return state;
  return assembleSynergyState({
    generatedAt: state.generatedAt,
    mountainDay: state.mountainDay,
    storefront: state.storefront,
    houses: state.houses,
    recentEvents: state.recentEvents,
    marketingAutonomy: state.marketing.autonomy,
    spendCapUsd: state.marketing.spendCapUsd,
    roas: state.marketing.roas,
    sources: state.sources,
    sharedEscalations: 0,
    allowed,
  });
}
