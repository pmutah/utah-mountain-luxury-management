/**
 * Nine-skill autonomous CMO engine for Utah Mountain Luxury.
 *
 * The suite may allocate media inside the hard daily cap without an approval stop.
 * It does not call an ad platform, send mail, or send SMS. Impressions stay null and
 * charged dollars stay 0 unless a caller records spend that was already charged.
 */

import { kvGet, kvPut } from './kv-json';
import { isTwilioConfigured } from './twilio-sms';
import type { SettingsEnv } from './kv';
import { SLEEPS } from '../../src/lib/house-stay.ts';
import {
  AUTONOMOUS_POLICY,
  AUDIENCE_SEGMENT_IDS,
  CHANNEL_IDS,
  HARD_GLOBAL_SPEND_CAP_USD,
  MARKETING_PARTNERSHIPS_KEY,
  MARKETING_SKILLS,
  MARKETING_SKILLS_STATE_KEY,
  MARKETING_MULTIVARIATE_KEY,
  MEDIA_CHANNEL_IDS,
} from '../../src/lib/marketing-skills-types.ts';
import type {
  AttributionObservation,
  AttributionReport,
  AudienceSegment,
  AudienceSegmentId,
  AutonomousAction,
  BayesianInterval,
  ChannelAllocation,
  ChannelAttribution,
  ChannelId,
  ChannelPlan,
  ConnectorStatus,
  CreativeVariant,
  DailyBriefing,
  EventTrigger,
  Interval,
  LeadDecision,
  MarketingActionName,
  MarketingDashboard,
  MarketingHouseId,
  MarketingSkillId,
  MediaChannelId,
  MultivariateMatrix,
  PartnershipRecord,
  RetargetingCandidate,
  RetargetingTrigger,
  ReviewAsk,
  ReviewGuest,
  SeoKeyword,
  SeoReviewPlan,
  SkillTile,
  SpendDecision,
  VariantResult,
  VariantStatus,
} from '../../src/lib/marketing-skills-types.ts';

export {
  AUTONOMOUS_POLICY,
  HARD_GLOBAL_SPEND_CAP_USD,
  MARKETING_MULTIVARIATE_KEY,
  MARKETING_PARTNERSHIPS_KEY,
  MARKETING_SKILLS_STATE_KEY,
};

export const MIN_VARIANT_TRIALS = 20;
const Z95 = 1.96;
const TOUCH_GAP_DAYS = 7;
const MAX_TOUCHES = 3;
const ANNIVERSARY_DAYS = 365;
const ANNIVERSARY_WINDOW = 7;
const QUOTE_COOLDOWN_DAYS = 1;

const HOUSE_NAME: Record<MarketingHouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const CHANNEL_LABEL: Record<ChannelId, string> = {
  google_search: 'Google Search',
  google_pmax: 'Google Performance Max',
  meta_lookalike: 'Meta lookalikes',
  meta_geofence: 'Meta geo-fence',
  email: 'Email',
  sms: 'SMS',
  social_organic: 'Social organic',
};

const DEFAULT_MEDIA_WEIGHTS: Record<MediaChannelId, number> = {
  google_search: 40,
  google_pmax: 25,
  meta_lookalike: 20,
  meta_geofence: 15,
};

const FORBIDDEN_BOOKING = /\b(?:book now|instantly book|pay now|confirm booking)\b/i;

const VALUE_PROPS = [
  'The direct rate skips the marketplace guest fee, with a 30 minute hold and no card.',
  'Direct savings stay on this page. A 30 minute hold uses no card.',
  'You keep the direct savings. The 30 minute hold requires no card.',
];

const CTAS = ['Hold these nights', 'See the direct rate', 'Start a 30 minute hold'];

const ACTIONS: readonly MarketingActionName[] = [
  'run_full_suite',
  'generate_multivariate',
  'record_variant_result',
  'rebalance_budgets',
  'launch_partnership',
  'run_retargeting',
  'compose_briefing',
];

type MultiStore = { version: 1; matrix: MultivariateMatrix; results: VariantResult[] };
type PartnerStore = { version: 1; pipeline: PartnershipRecord[] };

export type MarketingActionResult =
  | { ok: true; status: 200; dashboard: MarketingDashboard }
  | { ok: false; status: 400 | 404 | 409; error: string; approvalGateRequired: false; chargedUsd: 0 };

export function containsForbiddenBookingPhrase(text: string): boolean {
  return FORBIDDEN_BOOKING.test(text);
}

export function marketingToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Denver',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function daysBetween(fromIso: string, toIso: string): number {
  const start = Date.parse(`${fromIso}T00:00:00Z`);
  const end = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
}

function addIsoDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

function isoUtc(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

function nthWeekday(year: number, month: number, weekday: number, n: number): string {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const delta = (weekday - first.getUTCDay() + 7) % 7;
  return isoUtc(year, month, 1 + delta + (n - 1) * 7);
}

function lastWeekday(year: number, month: number, weekday: number): string {
  const last = new Date(Date.UTC(year, month, 0));
  const delta = (last.getUTCDay() - weekday + 7) % 7;
  return isoUtc(year, month, last.getUTCDate() - delta);
}

export function leadWindow(daysUntil: number): LeadDecision {
  if (daysUntil < 0) return 'passed';
  if (daysUntil <= 7) return '7d';
  if (daysUntil <= 21) return '21d';
  if (daysUntil <= 45) return '45d';
  if (daysUntil <= 90) return '90d';
  return 'beyond';
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function mustClean(line: string): string {
  if (containsForbiddenBookingPhrase(line)) {
    throw new Error('A marketing line used a forbidden booking phrase.');
  }
  return line;
}

function readEnv(env: SettingsEnv, key: string): string {
  const value = (env as Record<string, unknown>)[key];
  return typeof value === 'string' ? value.trim() : '';
}

function dollarsSpoken(amount: number): string {
  const cents = Math.round(Math.abs(amount) * 100);
  const dollars = Math.floor(cents / 100);
  const remainder = cents % 100;
  if (remainder === 0) return `${dollars} dollars`;
  return `${dollars} dollars and ${remainder} cents`;
}

function spokenDate(iso: string): string {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const [year, month, day] = iso.split('-').map(Number);
  return `${months[(month ?? 1) - 1]} ${day}, ${year}`;
}

function wordCount(script: string): number {
  return script.trim().split(/\s+/).filter(Boolean).length;
}

export function wilsonInterval(successes: number, trials: number, z = Z95): Interval {
  if (trials <= 0) return { lower: 0, upper: 1, center: 0 };
  const capped = Math.min(Math.max(0, successes), trials);
  const p = capped / trials;
  const z2 = z * z;
  const denom = 1 + z2 / trials;
  const center = (p + z2 / (2 * trials)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p) + z2 / (4 * trials)) / trials)) / denom;
  return { lower: clamp01(center - margin), upper: clamp01(center + margin), center };
}

function logGamma(z: number): number {
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780789123e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  let x = p[0]!;
  const shifted = z - 1;
  for (let i = 1; i < p.length; i += 1) x += p[i]! / (shifted + i);
  const t = shifted + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (shifted + 0.5) * Math.log(t) - t + Math.log(x);
}

function betacf(a: number, b: number, x: number): number {
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < 1e-30) d = 1e-30;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 200; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 3e-12) break;
  }
  return h;
}

function regularizedBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a;
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

function betaQuantile(probability: number, alpha: number, beta: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 80; i += 1) {
    const mid = (lo + hi) / 2;
    if (regularizedBeta(mid, alpha, beta) < probability) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function betaPosterior(successes: number, trials: number): BayesianInterval {
  const capped = trials <= 0 ? 0 : Math.min(Math.max(0, successes), trials);
  const alpha = 1 + capped;
  const beta = 1 + Math.max(0, trials) - capped;
  const center = alpha / (alpha + beta);
  let lower = betaQuantile(0.025, alpha, beta);
  let upper = betaQuantile(0.975, alpha, beta);
  let method: BayesianInterval['method'] = 'beta_posterior_central_95';
  if (!Number.isFinite(lower) || !Number.isFinite(upper) || lower > upper) {
    const variance = (alpha * beta) / ((alpha + beta) ** 2 * (alpha + beta + 1));
    const sd = Math.sqrt(variance);
    lower = center - Z95 * sd;
    upper = center + Z95 * sd;
    method = 'beta_normal_approximation';
  }
  return { alpha, beta, center, lower: clamp01(lower), upper: clamp01(upper), method };
}

function splitByWeight(weights: readonly number[], capUsd: number): number[] {
  const capCents = Math.max(0, Math.round(capUsd * 100));
  const safe = weights.map((weight) => (Number.isFinite(weight) && weight > 0 ? weight : 0));
  const sum = safe.reduce((total, weight) => total + weight, 0);
  if (capCents === 0 || sum <= 0) return safe.map(() => 0);
  const raw = safe.map((weight) => (weight / sum) * capCents);
  const floors = raw.map((value) => Math.floor(value));
  let leftover = capCents - floors.reduce((total, value) => total + value, 0);
  const order = raw
    .map((value, index) => ({ index, frac: value - (floors[index] ?? 0) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);
  for (const row of order) {
    if (leftover <= 0) break;
    floors[row.index] = (floors[row.index] ?? 0) + 1;
    leftover -= 1;
  }
  return floors.map((cents) => cents / 100);
}

export function requestSpend(amountUsd: number, capUsd = HARD_GLOBAL_SPEND_CAP_USD): SpendDecision {
  const cap = round2(Math.min(Math.max(0, capUsd), HARD_GLOBAL_SPEND_CAP_USD));
  const base = {
    chargedUsd: 0 as const,
    capUsd: cap,
    autonomousMode: true as const,
    approvalGateRequired: false as const,
    pendingApproval: null,
  };
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
    return {
      ...base,
      ok: false,
      allocatedUsd: 0,
      reason: 'Nothing was allocated because the amount was not a positive number of dollars. Nothing was charged.',
    };
  }
  if (amountUsd > cap + 0.001) {
    return {
      ...base,
      ok: false,
      allocatedUsd: 0,
      reason: `Refused. ${round2(amountUsd)} dollars is above the hard global spend cap of ${cap} dollars a day. Nothing was charged and nothing is waiting for approval.`,
    };
  }
  return {
    ...base,
    ok: true,
    allocatedUsd: round2(amountUsd),
    reason: 'Allocated inside the hard cap. No ad platform was charged.',
  };
}

export function allocateVariantBudgets(
  rows: readonly { id: string; status: VariantStatus }[],
  capUsd: number,
): Map<string, number> {
  const out = new Map<string, number>();
  const capCents = Math.max(0, Math.round(capUsd * 100));
  if (rows.length === 0 || capCents === 0) {
    for (const row of rows) out.set(row.id, 0);
    return out;
  }
  const winner = rows.find((row) => row.status === 'winner');
  if (!winner) {
    const amounts = splitByWeight(rows.map(() => 1), capUsd);
    rows.forEach((row, index) => out.set(row.id, amounts[index] ?? 0));
    return out;
  }
  const paused = new Set(rows.filter((row) => row.status === 'paused').map((row) => row.id));
  const others = rows.filter((row) => row.id !== winner.id && !paused.has(row.id));
  let winnerCents = Math.min(capCents, Math.round((capCents / rows.length) * 2));
  if (others.length === 0) winnerCents = capCents;
  const otherAmounts = splitByWeight(others.map(() => 1), (capCents - winnerCents) / 100);
  for (const row of rows) out.set(row.id, 0);
  out.set(winner.id, winnerCents / 100);
  others.forEach((row, index) => out.set(row.id, otherAmounts[index] ?? 0));
  const sum = [...out.values()].reduce((total, value) => total + Math.round(value * 100), 0);
  const drift = capCents - sum;
  if (drift !== 0) out.set(winner.id, (winnerCents + drift) / 100);
  return out;
}

export function buildAudienceSegments(): AudienceSegment[] {
  const together = SLEEPS.river + SLEEPS.ranch;
  const hold = 'Direct rate, 30 minute hold, no card.';
  const segments: AudienceSegment[] = [
    {
      id: 'visiting-big12',
      name: 'Visiting Big 12 fanbases',
      persona: 'Alumni and families flying in for a BYU weekend from Indiana, TCU country, and Utah.',
      party: { min: 8, max: SLEEPS.ranch },
      houses: ['ranch', 'river', 'lindon'],
      primaryHouse: 'ranch',
      channels: ['google_search', 'meta_geofence', 'meta_lookalike', 'email'],
      sms: 'never',
      targeting: {
        geos: ['Indiana', 'Dallas-Fort Worth', 'Salt Lake County', 'Utah County'],
        interests: ['BYU football', 'Big 12', 'college football away weekends'],
        keywords: ['BYU football group house', 'Provo group rental BYU weekend', 'Utah Valley house for a game'],
        lookalikes: ['Past direct guests who stayed on a football weekend'],
        geoFences: ['LaVell Edwards Stadium on a published home weekend', 'Provo and Orem hotel districts'],
        exclusions: ['Guests who already hold these dates', 'People inside a 15 mile radius of the house on a non-game week'],
      },
      angles: [
        'A whole house for the visiting crowd, with no school mark and no implied endorsement.',
        hold,
      ],
    },
    {
      id: 'multi-gen-reunion',
      name: 'Multi-gen family reunion organizers',
      persona: 'The person who actually collects the deposits: cousins, grandparents, and one kitchen.',
      party: { min: 12, max: together },
      houses: ['ranch', 'river'],
      primaryHouse: 'ranch',
      channels: ['google_search', 'google_pmax', 'meta_lookalike', 'email', 'social_organic'],
      sms: 'never',
      targeting: {
        geos: ['Utah', 'Idaho', 'Arizona', 'Nevada', 'Colorado'],
        interests: ['family reunion', 'multi-generational travel', 'large vacation rentals'],
        keywords: ['Provo Canyon family reunion house', 'Utah reunion rental with a kitchen'],
        lookalikes: ['Past reunion stays'],
        geoFences: ['Utah Valley', 'Provo Canyon'],
        exclusions: ['Parties larger than the house can sleep'],
      },
      angles: ['One house, one kitchen, room for the grandparents.', hold],
    },
    {
      id: 'sundance-ski',
      name: 'Sundance ski and powder crews',
      persona: 'Friends who want Sundance Mountain Resort in the morning and a private sauna at night.',
      party: { min: 4, max: SLEEPS.river },
      houses: ['river', 'ranch'],
      primaryHouse: 'river',
      channels: ['google_search', 'google_pmax', 'meta_lookalike', 'social_organic'],
      sms: 'never',
      targeting: {
        geos: ['Salt Lake City', 'Utah County', 'Los Angeles', 'Phoenix', 'Denver'],
        interests: ['skiing', 'Sundance Mountain Resort', 'powder days'],
        keywords: ['Sundance ski chalet private sauna', 'Provo Canyon ski house'],
        lookalikes: ['Past winter stays at the River House'],
        geoFences: ['Sundance Mountain Resort', 'Provo Canyon along US-189'],
        exclusions: ['Claims that the film festival is still in Park City or Provo'],
      },
      angles: [
        'The resort is up the canyon. The private barrel sauna is at the house.',
        'The 2027 film festival is in Boulder, Colorado. The mountain resort is still in Utah.',
        hold,
      ],
    },
    {
      id: 'luxury-wedding',
      name: 'Luxury destination wedding parties',
      persona: 'Planners and couples who need beds for the wedding party, not a substitute chapel.',
      party: { min: 10, max: SLEEPS.ranch },
      houses: ['river', 'ranch'],
      primaryHouse: 'river',
      channels: ['google_search', 'meta_lookalike', 'email', 'social_organic'],
      sms: 'never',
      targeting: {
        geos: ['Utah County', 'Salt Lake County', 'destination wedding searchers in the West'],
        interests: ['wedding planning', 'bridal party lodging', 'Utah weddings'],
        keywords: ['Utah wedding party house', 'Provo Canyon lodging for a wedding'],
        lookalikes: ['Couples who requested a direct stay'],
        geoFences: ['Thanksgiving Point', 'Utah Valley wedding venues'],
        exclusions: ['Language that calls the house a licensed wedding venue'],
      },
      angles: ['House the wedding party. Leave the ceremony at their venue.', hold],
    },
    {
      id: 'silicon-slopes',
      name: 'Silicon Slopes executive offsites',
      persona: 'A chief of staff booking eight to twelve people who are done with hotel meeting rooms.',
      party: { min: 6, max: SLEEPS.ranch },
      houses: ['lindon', 'ranch'],
      primaryHouse: 'lindon',
      channels: ['google_search', 'meta_lookalike', 'email'],
      sms: 'opted_in_only',
      targeting: {
        geos: ['Lehi', 'Draper', 'Salt Lake City', 'Utah County'],
        interests: ['corporate retreats', 'Silicon Slopes', 'executive offsites'],
        keywords: ['Silicon Slopes offsite house', 'Lehi team retreat rental'],
        lookalikes: ['Past Lindon and Ranch stays'],
        geoFences: ['Lehi tech corridor', 'Thanksgiving Point'],
        exclusions: ['Recruiting spam', 'Unsolicited SMS'],
      },
      angles: ['A house with a view of Timpanogos, close to the valley offices.', hold],
    },
    {
      id: 'past-guest',
      name: 'Past-guest alumni',
      persona: 'People who already stayed, one year on, and do not need a stranger\'s pitch.',
      party: { min: 1, max: together },
      houses: ['river', 'ranch', 'lindon'],
      primaryHouse: 'river',
      channels: ['email', 'sms', 'meta_lookalike'],
      sms: 'opted_in_only',
      targeting: {
        geos: ['The guest\'s own last stay'],
        interests: ['return visit'],
        keywords: [],
        lookalikes: ['Past direct guests'],
        geoFences: [],
        exclusions: ['Anyone who asked not to be contacted', 'More than three touches in 90 days'],
      },
      angles: ['A year later, the direct rate is still here.', hold],
    },
    {
      id: 'abandoned-quote',
      name: 'Abandoned-quote retargeting pool',
      persona: 'Someone who started a quote and did not hold the dates.',
      party: { min: 1, max: together },
      houses: ['river', 'ranch', 'lindon'],
      primaryHouse: 'river',
      channels: ['email', 'meta_lookalike', 'google_search'],
      sms: 'opted_in_only',
      targeting: {
        geos: ['Site visitors who started a quote'],
        interests: ['direct stay'],
        keywords: [],
        lookalikes: ['Quote starters from the last 90 days'],
        geoFences: [],
        exclusions: ['Quotes younger than a day', 'Guests contacted in the last 7 days', 'Unsolicited SMS'],
      },
      angles: ['The quote is still the direct rate.', hold],
    },
  ];
  if (segments.length !== AUDIENCE_SEGMENT_IDS.length) {
    throw new Error('Audience segments drifted from the catalog.');
  }
  return segments.map((segment) => ({
    ...segment,
    persona: mustClean(segment.persona),
    angles: segment.angles.map(mustClean),
  }));
}

type DraftEvent = {
  id: string;
  name: string;
  kind: EventTrigger['kind'];
  startsOn: string;
  endsOn?: string;
  house: MarketingHouseId;
  segmentId: AudienceSegmentId;
  dateConfidence: EventTrigger['dateConfidence'];
  sourceNote: string;
  honestNote: string;
};

function holidayYear(year: number): DraftEvent[] {
  return [
    {
      id: `new-year-${year}`,
      name: 'New Year ski week',
      kind: 'ski_holiday',
      startsOn: isoUtc(year, 1, 1),
      house: 'river',
      segmentId: 'sundance-ski',
      dateConfidence: 'computed_holiday',
      sourceNote: 'January 1 is computed. It is not a resort-published opening day.',
      honestNote: 'A ski week on the Provo River. Sundance Mountain Resort is the mountain.',
    },
    {
      id: `silicon-slopes-offsite-${year}`,
      name: 'Silicon Slopes January offsites',
      kind: 'offsite',
      startsOn: nthWeekday(year, 1, 1, 2),
      house: 'lindon',
      segmentId: 'silicon-slopes',
      dateConfidence: 'seasonal_window',
      sourceNote: 'Second Monday of January. A planning window, not a named conference date.',
      honestNote: 'Teams book offsites after the holidays. This is not a ticketed summit.',
    },
    {
      id: `mlk-ski-${year}`,
      name: 'MLK ski weekend',
      kind: 'ski_holiday',
      startsOn: nthWeekday(year, 1, 1, 3),
      house: 'river',
      segmentId: 'sundance-ski',
      dateConfidence: 'computed_holiday',
      sourceNote: 'Third Monday of January, computed.',
      honestNote: 'A long weekend for powder, not a festival date.',
    },
    {
      id: `presidents-ski-${year}`,
      name: 'Presidents Day ski week',
      kind: 'ski_holiday',
      startsOn: nthWeekday(year, 2, 1, 3),
      house: 'river',
      segmentId: 'sundance-ski',
      dateConfidence: 'computed_holiday',
      sourceNote: 'Third Monday of February, computed.',
      honestNote: 'The school holiday fills the canyon. The house is still a direct hold.',
    },
    {
      id: `memorial-wedding-${year}`,
      name: 'Memorial Day wedding season',
      kind: 'wedding',
      startsOn: lastWeekday(year, 5, 1),
      house: 'river',
      segmentId: 'luxury-wedding',
      dateConfidence: 'computed_holiday',
      sourceNote: 'Last Monday of May, computed. Used as the opening of wedding-party season.',
      honestNote: 'The house lodges the wedding party. The ceremony stays at their venue.',
    },
    {
      id: `july4-reunion-${year}`,
      name: 'July 4 reunion week',
      kind: 'reunion',
      startsOn: isoUtc(year, 7, 4),
      house: 'ranch',
      segmentId: 'multi-gen-reunion',
      dateConfidence: 'computed_holiday',
      sourceNote: 'July 4 is computed.',
      honestNote: 'A family week in the valley, with the canyon as a day trip.',
    },
    {
      id: `labor-day-${year}`,
      name: 'Labor Day family weekend',
      kind: 'reunion',
      startsOn: nthWeekday(year, 9, 1, 1),
      house: 'ranch',
      segmentId: 'multi-gen-reunion',
      dateConfidence: 'computed_holiday',
      sourceNote: 'First Monday of September, computed.',
      honestNote: 'The last summer weekend before school. Not a published fair date.',
    },
    {
      id: `byu-big12-window-${year}`,
      name: 'BYU Big 12 season window',
      kind: 'sports',
      startsOn: nthWeekday(year, 9, 6, 1),
      house: 'ranch',
      segmentId: 'visiting-big12',
      dateConfidence: 'seasonal_window',
      sourceNote: 'First Saturday of September. Not a published kickoff and not a named opponent date.',
      honestNote: 'Indiana, TCU, and Utah are audience fanbases. This row is not a game listing.',
    },
    {
      id: `alpine-foliage-${year}`,
      name: 'Alpine Loop fall color',
      kind: 'foliage',
      startsOn: isoUtc(year, 9, 25),
      house: 'river',
      segmentId: 'multi-gen-reunion',
      dateConfidence: 'seasonal_window',
      sourceNote: 'September 25 is a planning anchor. It is not a Forest Service peak announcement.',
      honestNote: 'Provo Canyon and the Alpine Loop usually color in late September. Confirm the road before you promise a summit drive.',
    },
    {
      id: `thanksgiving-${year}`,
      name: 'Thanksgiving week',
      kind: 'reunion',
      startsOn: nthWeekday(year, 11, 4, 4),
      house: 'ranch',
      segmentId: 'multi-gen-reunion',
      dateConfidence: 'computed_holiday',
      sourceNote: 'Fourth Thursday of November, computed.',
      honestNote: 'A family week. The direct rate is the offer.',
    },
    {
      id: `christmas-ski-${year}`,
      name: 'Christmas ski week',
      kind: 'ski_holiday',
      startsOn: isoUtc(year, 12, 25),
      endsOn: isoUtc(year, 12, 27),
      house: 'river',
      segmentId: 'sundance-ski',
      dateConfidence: 'computed_holiday',
      sourceNote: 'December 25 is computed.',
      honestNote: 'Christmas week at the River House, below Sundance Mountain Resort.',
    },
  ];
}

const PUBLISHED_EVENTS: DraftEvent[] = [
  {
    id: 'sundance-film-2027',
    name: 'Sundance Film Festival',
    kind: 'film',
    startsOn: '2027-01-21',
    endsOn: '2027-01-31',
    house: 'river',
    segmentId: 'sundance-ski',
    dateConfidence: 'published',
    sourceNote: 'Sundance Institute published January 21 through January 31, 2027, in Boulder, Colorado.',
    honestNote: 'The 2027 film festival is in Boulder, Colorado. Sundance Mountain Resort in Provo Canyon is a different place. This campaign sells the ski stay, not festival lodging in Utah.',
  },
  {
    id: 'byu-commencement-2027',
    name: 'BYU commencement',
    kind: 'graduation',
    startsOn: '2027-04-22',
    endsOn: '2027-04-23',
    house: 'ranch',
    segmentId: 'multi-gen-reunion',
    dateConfidence: 'published',
    sourceNote: 'BYU academic calendar lists commencement on April 22, 2027, with convocations April 22 and 23.',
    honestNote: 'Families in town for commencement need beds. This is not a ticket to the ceremony.',
  },
  {
    id: 'uvu-commencement-2027',
    name: 'UVU commencement',
    kind: 'graduation',
    startsOn: '2027-05-05',
    endsOn: '2027-05-07',
    house: 'lindon',
    segmentId: 'multi-gen-reunion',
    dateConfidence: 'published',
    sourceNote: 'UVU lists ceremonies May 5 through May 7, 2027.',
    honestNote: 'The Lindon House is the valley stay. The ceremony stays on campus.',
  },
];

export function evaluateEventTriggers(input: { asOf: string; markLaunched?: boolean }): EventTrigger[] {
  const year = Number(input.asOf.slice(0, 4));
  const drafts = [year - 1, year, year + 1].flatMap(holidayYear).concat(PUBLISHED_EVENTS);
  const earliest = addIsoDays(input.asOf, -14);
  const latest = addIsoDays(input.asOf, 400);
  const hold = 'The direct rate skips the marketplace guest fee. A 30 minute hold uses no card.';
  const triggers = drafts
    .filter((event) => event.startsOn >= earliest && event.startsOn <= latest)
    .map((event) => {
      const daysUntil = daysBetween(input.asOf, event.startsOn);
      const window = leadWindow(daysUntil);
      const recommendation: EventTrigger['recommendation'] =
        window === 'passed' ? 'passed' : window === 'beyond' ? 'watch' : 'launch';
      return {
        id: event.id,
        name: event.name,
        kind: event.kind,
        startsOn: event.startsOn,
        endsOn: event.endsOn ?? event.startsOn,
        daysUntil,
        window,
        recommendation,
        launched: Boolean(input.markLaunched) && recommendation === 'launch',
        house: event.house,
        segmentId: event.segmentId,
        dateConfidence: event.dateConfidence,
        sourceNote: mustClean(event.sourceNote),
        honestNote: mustClean(event.honestNote),
        message: mustClean(`${event.honestNote} ${hold}`),
        funding: 'global_daily_cap' as const,
      };
    });
  const rank = { launch: 0, watch: 1, passed: 2 };
  return triggers.sort((a, b) => rank[a.recommendation] - rank[b.recommendation] || a.daysUntil - b.daysUntil || (a.id < b.id ? -1 : 1));
}

export function orchestrateMultiChannelPlan(input: {
  capUsd: number;
  attribution?: AttributionReport | null;
  smsOptInCount?: number;
}): ChannelPlan {
  const decision = requestSpend(Math.min(input.capUsd, HARD_GLOBAL_SPEND_CAP_USD), HARD_GLOBAL_SPEND_CAP_USD);
  const cap = decision.ok ? decision.allocatedUsd : Math.min(input.capUsd, HARD_GLOBAL_SPEND_CAP_USD);
  const measured = (input.attribution?.channels ?? []).filter(
    (row) => (MEDIA_CHANNEL_IDS as readonly string[]).includes(row.channel) && row.roas != null && row.spendUsd > 0,
  );
  const weights = MEDIA_CHANNEL_IDS.map((id) => {
    if (measured.length === 0) return DEFAULT_MEDIA_WEIGHTS[id];
    return measured.find((row) => row.channel === id)?.roas ?? 1;
  });
  const amounts = splitByWeight(weights, cap);
  const smsCount = input.smsOptInCount ?? 0;
  const channels: ChannelAllocation[] = CHANNEL_IDS.map((id) => {
    const mediaIndex = MEDIA_CHANNEL_IDS.indexOf(id as MediaChannelId);
    const allocatedUsd = mediaIndex >= 0 ? amounts[mediaIndex] ?? 0 : 0;
    let note = 'Planned inside the hard cap. Nothing was charged.';
    if (id === 'email') note = 'Email drafts only. This suite does not send them.';
    if (id === 'sms') {
      note = smsCount > 0
        ? `${smsCount} opted-in VIP drafts can exist. None are sent here.`
        : 'SMS stays at 0 dollars. Only opted-in VIPs can be texted, and this run has none to send.';
    }
    if (id === 'social_organic') note = 'Organic posts are unmetered. Impressions are not estimated.';
    return { id, label: CHANNEL_LABEL[id], allocatedUsd, chargedUsd: 0, weight: mediaIndex >= 0 ? weights[mediaIndex] ?? 0 : 0, note };
  });
  const allocatedUsd = round2(channels.reduce((total, row) => total + row.allocatedUsd, 0));
  return {
    capUsd: cap,
    allocatedUsd,
    chargedThisRunUsd: 0,
    withinCap: true,
    approvalGateRequired: false,
    autonomousMode: true,
    smsPolicy: 'opted_in_vips_only',
    channels,
  };
}

function luxuryAngles(house: MarketingHouseId, eventId: string): string[] {
  const film = eventId.startsWith('sundance-film');
  const byHouse: Record<MarketingHouseId, string[]> = {
    river: [
      'Hot tub and a private barrel sauna beside the Provo River.',
      'Sundance Mountain Resort is up the canyon from the house.',
      film
        ? 'Sundance Mountain Resort is in Utah. The 2027 film festival is in Boulder, Colorado.'
        : 'The whole house, not a hotel floor.',
    ],
    ranch: [
      'Hot tub under the pergola, with Timpanogos above the yard.',
      'Room for a reunion under one roof.',
      'A valley estate, with the canyon as a day trip.',
    ],
    lindon: [
      'A valley house aimed at Mount Timpanogos.',
      'Close to Silicon Slopes, with the mountain in view.',
      'A quiet house for an offsite or a family.',
    ],
  };
  return byHouse[house];
}

function emptyBayesian(): BayesianInterval {
  return { alpha: 1, beta: 1, center: 0.5, lower: 0, upper: 1, method: 'beta_posterior_central_95' };
}

function badgeFor(status: VariantStatus, trials: number, wilson: Interval, bayesian: BayesianInterval): string {
  if (trials < MIN_VARIANT_TRIALS) return `Learning · ${trials} trials`;
  const low = Math.round(wilson.lower * 100);
  const high = Math.round(wilson.upper * 100);
  const mean = Math.round(bayesian.center * 100);
  if (status === 'winner') return `Winner · Bayesian ${mean}% · Wilson ${low}–${high}%`;
  if (status === 'paused') return `Paused · Wilson ${low}–${high}%`;
  return `Contending · Bayesian ${mean}% · Wilson ${low}–${high}%`;
}

export function scoreMultivariateVariants(matrix: MultivariateMatrix, results: readonly VariantResult[]): MultivariateMatrix {
  const byId = new Map<string, VariantResult>();
  for (const result of results) {
    if (!Number.isInteger(result.trials) || !Number.isInteger(result.conversions)) continue;
    if (result.trials < 0 || result.conversions < 0 || result.conversions > result.trials) continue;
    byId.set(result.variantId, result);
  }
  const scored: CreativeVariant[] = matrix.variants.map((variant) => {
    const result = byId.get(variant.id);
    const trials = result?.trials ?? 0;
    const conversions = result?.conversions ?? 0;
    const wilson = wilsonInterval(conversions, trials);
    const bayesian = trials > 0 ? betaPosterior(conversions, trials) : emptyBayesian();
    return { ...variant, trials, conversions, wilson, bayesian, status: 'learning' as const, budgetWeight: 1, allocatedUsd: 0, badge: '' };
  });
  const eligible = scored.filter((variant) => variant.trials >= MIN_VARIANT_TRIALS);
  eligible.sort((a, b) => b.bayesian.center - a.bayesian.center || b.wilson.lower - a.wilson.lower || (a.id < b.id ? -1 : 1));
  const winner = eligible[0] ?? null;
  for (const variant of scored) {
    if (variant.trials < MIN_VARIANT_TRIALS) {
      variant.status = 'learning';
      variant.budgetWeight = 1;
    } else if (winner && variant.id === winner.id) {
      variant.status = 'winner';
      variant.budgetWeight = 2;
    } else if (winner && variant.wilson.upper < winner.wilson.lower) {
      variant.status = 'paused';
      variant.budgetWeight = 0;
    } else {
      variant.status = 'contending';
      variant.budgetWeight = 1;
    }
    variant.badge = badgeFor(variant.status, variant.trials, variant.wilson, variant.bayesian);
  }
  const budgets = allocateVariantBudgets(scored, matrix.capUsd);
  for (const variant of scored) variant.allocatedUsd = budgets.get(variant.id) ?? 0;
  const allocatedUsd = round2(scored.reduce((total, variant) => total + variant.allocatedUsd, 0));
  return { ...matrix, variants: scored, winnerId: winner?.id ?? null, allocatedUsd };
}

export function generateMultivariateMatrix(input: {
  house: MarketingHouseId;
  eventId: string;
  eventName: string;
  segmentId: AudienceSegmentId;
  capUsd: number;
  results?: readonly VariantResult[];
}): MultivariateMatrix {
  const film = input.eventId.startsWith('sundance-film');
  const headlines = [
    mustClean(film ? `${HOUSE_NAME[input.house]} for a ski week while the festival is in Boulder` : `${HOUSE_NAME[input.house]} for ${input.eventName}`),
    mustClean(`${HOUSE_NAME[input.house]}, privately, for your group`),
    mustClean(`The direct rate at ${HOUSE_NAME[input.house]}`),
  ];
  const angles = luxuryAngles(input.house, input.eventId).map(mustClean);
  const values = VALUE_PROPS.map(mustClean);
  const ctas = CTAS.map(mustClean);
  const variants: CreativeVariant[] = [];
  headlines.forEach((headline, h) => {
    angles.forEach((luxuryAngle, a) => {
      values.forEach((valueProp, v) => {
        ctas.forEach((cta, c) => {
          variants.push({
            id: `${input.house}:${input.eventId}:${h}:${a}:${v}:${c}`,
            house: input.house,
            eventId: input.eventId,
            segmentId: input.segmentId,
            headline,
            luxuryAngle,
            valueProp,
            cta,
            status: 'learning',
            trials: 0,
            conversions: 0,
            wilson: { lower: 0, upper: 1, center: 0 },
            bayesian: emptyBayesian(),
            budgetWeight: 1,
            allocatedUsd: 0,
            badge: 'Learning · 0 trials',
          });
        });
      });
    });
  });
  const cap = Math.min(input.capUsd, HARD_GLOBAL_SPEND_CAP_USD);
  return scoreMultivariateVariants(
    {
      id: `${input.house}:${input.eventId}:${input.segmentId}`,
      house: input.house,
      eventId: input.eventId,
      eventName: input.eventName,
      segmentId: input.segmentId,
      saved: false,
      winnerId: null,
      capUsd: cap,
      allocatedUsd: 0,
      variants,
    },
    input.results ?? [],
  );
}

function blankAttribution(channel: ChannelId): ChannelAttribution {
  return {
    channel,
    clicks: 0,
    quoteStarts: 0,
    directHolds: 0,
    bookedNights: 0,
    grossRevenueUsd: 0,
    spendUsd: 0,
    spendBasis: 'none',
    cpbnUsd: null,
    roas: null,
    roasProvisional: false,
    reinvestmentWeight: 0,
  };
}

export function computeBookedNightAttribution(
  observations: readonly AttributionObservation[],
  plan?: { channels: readonly { id: ChannelId; allocatedUsd: number }[] },
): AttributionReport {
  const rows = new Map<ChannelId, ChannelAttribution>(CHANNEL_IDS.map((id) => [id, blankAttribution(id)]));
  for (const observation of observations) {
    if (!CHANNEL_IDS.includes(observation.channel)) continue;
    const numbers = [observation.clicks, observation.quoteStarts, observation.directHolds, observation.bookedNights, observation.grossRevenueUsd, observation.spendUsd];
    if (numbers.some((value) => !Number.isFinite(value) || value < 0)) continue;
    const row = rows.get(observation.channel)!;
    row.clicks += observation.clicks;
    row.quoteStarts += observation.quoteStarts;
    row.directHolds += observation.directHolds;
    row.bookedNights += observation.bookedNights;
    row.grossRevenueUsd = round2(row.grossRevenueUsd + observation.grossRevenueUsd);
    row.spendUsd = round2(row.spendUsd + observation.spendUsd);
    if (row.spendBasis === 'none') row.spendBasis = observation.spendBasis;
    else if (row.spendBasis !== observation.spendBasis) row.spendBasis = 'allocated_plan';
  }
  const channels = [...rows.values()].map((row) => {
    const cpbnUsd = row.bookedNights > 0 && row.spendUsd > 0 ? round2(row.spendUsd / row.bookedNights) : null;
    const roas = row.spendUsd > 0 ? round4(row.grossRevenueUsd / row.spendUsd) : null;
    return {
      ...row,
      cpbnUsd,
      roas,
      roasProvisional: row.spendUsd > 0 && row.spendBasis !== 'charged',
    };
  });
  const weighted = channels.filter((row) => row.roas != null && row.spendUsd > 0);
  const weightSum = weighted.reduce((total, row) => total + (row.roas ?? 0), 0);
  if (weightSum > 0) {
    const raw = channels.map((row) => (row.roas != null && row.spendUsd > 0 ? row.roas / weightSum : 0));
    const fixed = splitByWeight(raw, 1);
    channels.forEach((row, index) => {
      row.reinvestmentWeight = fixed[index] ?? 0;
    });
  }
  const bookedNights = channels.reduce((total, row) => total + row.bookedNights, 0);
  const grossRevenueUsd = round2(channels.reduce((total, row) => total + row.grossRevenueUsd, 0));
  const spendUsd = round2(channels.reduce((total, row) => total + row.spendUsd, 0));
  const chargedUsd = round2(
    channels.reduce((total, row) => total + (row.spendBasis === 'charged' ? row.spendUsd : 0), 0),
  );
  let projected = 0;
  let projectedUsed = false;
  for (const row of channels) {
    const allocated = plan?.channels.find((channel) => channel.id === row.channel)?.allocatedUsd ?? 0;
    if (row.cpbnUsd != null && row.cpbnUsd > 0 && allocated > 0) {
      projected += allocated / row.cpbnUsd;
      projectedUsed = true;
    }
  }
  return {
    channels,
    bookedNights,
    grossRevenueUsd,
    spendUsd,
    chargedUsd,
    cpbnUsd: bookedNights > 0 && spendUsd > 0 ? round2(spendUsd / bookedNights) : null,
    roas: spendUsd > 0 ? round4(grossRevenueUsd / spendUsd) : null,
    roasProvisional: channels.some((row) => row.roasProvisional),
    projectedBookedNights: projectedUsed ? round2(projected) : null,
    projectionMethod: projectedUsed ? 'allocated_spend_divided_by_observed_cpbn' : 'withheld',
  };
}

function guestName(candidate: RetargetingCandidate): string {
  const name = candidate.firstName?.trim();
  return name ? name : 'there';
}

export function buildRetargetingTriggers(candidates: readonly RetargetingCandidate[], asOf: string): RetargetingTrigger[] {
  return candidates.map((candidate) => {
    const house = HOUSE_NAME[candidate.house];
    let eligible = true;
    let reason = 'Ready. Not sent.';
    let nextEligibleOn: string | null = null;
    if (candidate.touchesInWindow >= MAX_TOUCHES) {
      eligible = false;
      reason = 'Three touches already went out in this 90 day window.';
    } else if (candidate.lastTouchOn && daysBetween(candidate.lastTouchOn, asOf) < TOUCH_GAP_DAYS) {
      eligible = false;
      reason = 'Last touch was inside 7 days.';
      nextEligibleOn = addIsoDays(candidate.lastTouchOn, TOUCH_GAP_DAYS);
    } else if (candidate.kind === 'abandoned_quote') {
      if (!candidate.quoteStartedOn) {
        eligible = false;
        reason = 'No quote date was recorded, so no follow-up was written.';
      } else if (daysBetween(candidate.quoteStartedOn, asOf) < QUOTE_COOLDOWN_DAYS) {
        eligible = false;
        reason = 'The quote is still fresh. Wait a day before a follow-up.';
        nextEligibleOn = addIsoDays(candidate.quoteStartedOn, QUOTE_COOLDOWN_DAYS);
      }
    } else if (!candidate.lastStayCheckOut) {
      eligible = false;
      reason = 'No checkout date was recorded, so the anniversary was not guessed.';
    } else if (Math.abs(daysBetween(candidate.lastStayCheckOut, asOf) - ANNIVERSARY_DAYS) > ANNIVERSARY_WINDOW) {
      eligible = false;
      reason = 'The one-year anniversary window is not open.';
      nextEligibleOn = addIsoDays(candidate.lastStayCheckOut, ANNIVERSARY_DAYS - ANNIVERSARY_WINDOW);
    }
    const email = eligible
      ? {
          subject: mustClean(candidate.kind === 'past_guest' ? `A year at ${house}` : `Your quote at ${house}`),
          body: mustClean(
            candidate.kind === 'past_guest'
              ? `Hello ${guestName(candidate)}. It has been a year since your stay at ${house}. The direct rate skips the marketplace guest fee. A 30 minute hold uses no card. Nothing was charged.`
              : `Hello ${guestName(candidate)}. You started a quote for ${house}. The direct rate skips the marketplace guest fee. A 30 minute hold with no card can keep the dates while you decide. Nothing was charged.`,
          ),
        }
      : null;
    const sms = eligible && candidate.smsOptIn
      ? {
          body: mustClean(`${house} direct rate is open. 30 minute hold, no card. Reply STOP to opt out.`),
        }
      : null;
    if (eligible && !candidate.smsOptIn) reason = 'Email is ready. SMS is off because this guest has not opted in. Not sent.';
    return {
      id: `retarget-${candidate.id}`,
      candidateId: candidate.id,
      kind: candidate.kind,
      house: candidate.house,
      eligible,
      reason,
      email,
      sms,
      delivered: false,
      nextEligibleOn,
    };
  });
}

export function generateLocalSeoAndReviewPlan(input: { guests?: readonly ReviewGuest[] }): SeoReviewPlan {
  const keywords: SeoKeyword[] = [
    {
      query: `Provo Canyon luxury house sleeps ${SLEEPS.river}`,
      house: 'river',
      intent: 'Large-group canyon stay',
      onPage: `The River House is the Provo Canyon house. Sleeps ${SLEEPS.river} comes from the published count.`,
      opportunity: 'open',
    },
    {
      query: 'Sundance ski chalet private sauna',
      house: 'river',
      intent: 'Skiers searching a private sauna near the resort',
      onPage: 'Private barrel sauna and hot tub at the River House, below Sundance Mountain Resort. The page does not rename the house a chalet.',
      opportunity: 'open',
    },
    {
      query: 'BYU football group house near stadium',
      house: 'ranch',
      intent: 'Game-weekend groups',
      onPage: 'A Utah Valley group house for a BYU weekend. The page should not invent a walking distance to the stadium.',
      opportunity: 'open',
    },
    {
      query: 'Provo Canyon family reunion house',
      house: 'ranch',
      intent: 'Reunion organizers',
      onPage: 'The Ranch House and the River House can be talked about together without inventing a third building.',
      opportunity: 'open',
    },
    {
      query: 'Silicon Slopes offsite house Lindon',
      house: 'lindon',
      intent: 'Executive offsites',
      onPage: 'The Lindon House is the valley house for a small offsite.',
      opportunity: 'open',
    },
    {
      query: 'direct rate Provo Canyon no marketplace fee',
      house: 'river',
      intent: 'Fee-aware travelers',
      onPage: 'The direct rate skips the marketplace guest fee. A 30 minute hold uses no card.',
      opportunity: 'open',
    },
  ];
  const reviewQueue: ReviewAsk[] = (input.guests ?? []).map((guest) => {
    const fiveStar = guest.rating === 5 || (guest.rating == null && guest.happy);
    if (!guest.stayed) return { guestId: guest.id, house: guest.house, action: 'skip', reason: 'The stay has not finished.', script: null };
    if (guest.reviewAsked) return { guestId: guest.id, house: guest.house, action: 'skip', reason: 'A review was already requested for this stay.', script: null };
    if (!fiveStar) {
      return { guestId: guest.id, house: guest.house, action: 'skip', reason: 'A guest who was not happy is not asked for a public review.', script: null };
    }
    return {
      guestId: guest.id,
      house: guest.house,
      action: 'ask',
      reason: 'The stay finished and the guest was happy.',
      script: mustClean(`If the stay at ${HOUSE_NAME[guest.house]} felt right, a short Google review helps the next family. We do not offer a gift for a review.`),
    };
  });
  return { keywords: keywords.map((row) => ({ ...row, query: mustClean(row.query), onPage: mustClean(row.onPage) })), reviewQueue, policy: 'No gift for a review. Unhappy guests are not asked.' };
}

const PITCH_HOLD = 'Direct rate. A 30 minute hold uses no card. Nothing was sent until you name an address.';

export function generatePartnershipOutreach(): PartnershipRecord[] {
  const drafts: Array<Omit<PartnershipRecord, 'followUps' | 'delivered' | 'deliveredAt' | 'reason' | 'stage' | 'contactEmail' | 'pitch'> & { pitch: string }> = [
    {
      id: 'partner-thanksgiving-point',
      category: 'wedding',
      organization: 'Thanksgiving Point wedding venues',
      place: 'Lehi, Utah',
      segmentId: 'luxury-wedding',
      house: 'river',
      pitch: `Thanksgiving Point keeps the ceremony. The River House can hold the wedding party. ${PITCH_HOLD}`,
    },
    {
      id: 'partner-sundance-resort',
      category: 'ski',
      organization: 'Sundance Mountain Resort',
      place: 'Provo Canyon, Utah',
      segmentId: 'sundance-ski',
      house: 'river',
      pitch: `The resort has the mountain. The River House has the private barrel sauna and the hot tub for the group. ${PITCH_HOLD}`,
    },
    {
      id: 'partner-provo-fly',
      category: 'fly_fishing',
      organization: 'Provo River fly-fishing outfitters',
      place: 'Provo Canyon, Utah',
      segmentId: 'sundance-ski',
      house: 'river',
      pitch: `Outfitters see the anglers. The River House is the stay for the group that wants the river at the door. ${PITCH_HOLD}`,
    },
    {
      id: 'partner-alumni-indiana',
      category: 'alumni',
      organization: 'Indiana visiting alumni',
      place: 'Indiana, traveling to Utah Valley',
      segmentId: 'visiting-big12',
      house: 'ranch',
      pitch: `A house for Indiana fans in town for a BYU weekend. No school mark and no implied endorsement. ${PITCH_HOLD}`,
    },
    {
      id: 'partner-alumni-tcu',
      category: 'alumni',
      organization: 'TCU visiting alumni',
      place: 'Dallas-Fort Worth, traveling to Utah Valley',
      segmentId: 'visiting-big12',
      house: 'ranch',
      pitch: `A house for TCU fans who want the whole place, not a hotel floor. No school mark and no implied endorsement. ${PITCH_HOLD}`,
    },
    {
      id: 'partner-alumni-utah',
      category: 'alumni',
      organization: 'University of Utah visiting alumni',
      place: 'Salt Lake County',
      segmentId: 'visiting-big12',
      house: 'ranch',
      pitch: `A house for University of Utah alumni in Utah Valley for the weekend. No school mark and no implied endorsement. ${PITCH_HOLD}`,
    },
    {
      id: 'partner-silicon-slopes',
      category: 'corporate',
      organization: 'Silicon Slopes retreat planners',
      place: 'Lehi and the Salt Lake valley',
      segmentId: 'silicon-slopes',
      house: 'lindon',
      pitch: `A house for a Silicon Slopes offsite, not a hotel meeting room. The Lindon House is the valley option. ${PITCH_HOLD}`,
    },
  ];
  return drafts.map((draft) => ({
    ...draft,
    pitch: mustClean(draft.pitch),
    stage: 'drafted',
    contactEmail: null,
    delivered: false,
    deliveredAt: null,
    reason: 'Drafted. No address is on file, so nothing was sent.',
    followUps: [
      { offsetDays: 0, on: null, purpose: 'intro', status: 'draft' },
      { offsetDays: 5, on: null, purpose: 'follow_up', status: 'draft' },
      { offsetDays: 14, on: null, purpose: 'final', status: 'draft' },
    ],
  }));
}

export function composeDailyMarketingBriefing(input: {
  asOf: string;
  ran: boolean;
  nightsFilled: number;
  channelPlan: ChannelPlan;
  matrix: MultivariateMatrix;
  triggers: EventTrigger[];
  partnerships: PartnershipRecord[];
  attribution: AttributionReport;
}): DailyBriefing {
  const winner = input.matrix.variants.find((variant) => variant.id === input.matrix.winnerId);
  const launched = input.ran ? input.triggers.filter((trigger) => trigger.launched).length : 0;
  const queued = input.partnerships.filter((row) => row.stage === 'queued' || row.stage === 'follow_up_scheduled').length;
  const delivered = input.partnerships.filter((row) => row.delivered).length;
  const projected = input.attribution.projectedBookedNights;
  const sentences = [
    `Utah Mountain Luxury marketing briefing for ${spokenDate(input.asOf)}.`,
    input.ran ? 'The suite has run.' : 'This is a preview. The suite is armed and has not run.',
    input.nightsFilled > 0
      ? `${input.nightsFilled} booked nights were tied to marketing.`
      : 'No booked nights were tied to marketing.',
    `The hard daily cap is ${dollarsSpoken(input.channelPlan.capUsd)}.`,
    `Planned media inside that cap is ${dollarsSpoken(input.channelPlan.allocatedUsd)}.`,
    `Charged to ad platforms: ${dollarsSpoken(input.channelPlan.chargedThisRunUsd)}.`,
    winner ? `The leading creative is ${winner.headline}.` : 'No creative winner yet. The lab is still learning.',
    launched > 0 ? `${launched} event campaigns launched inside that cap.` : 'No event campaign was launched.',
    `Partnership pitches queued: ${queued}. Delivered: ${delivered}.`,
    projected == null
      ? 'Occupancy gain stays unprojected until a booked night has a cost.'
      : `Projected occupancy gain is about ${projected} booked nights at the observed cost per night.`,
    input.attribution.roasProvisional ? 'That projection uses recorded spend, and any uncharged plan is labeled provisional.' : '',
    'Autonomous mode is on. There is no approval gate.',
  ].filter(Boolean);
  const script = mustClean(sentences.join(' '));
  const count = wordCount(script);
  const estimatedSpeakSeconds = Math.round((count / 150) * 60);
  return {
    asOf: input.asOf,
    script,
    wordCount: count,
    estimatedSpeakSeconds,
    maxSeconds: 60,
    voiceReady: estimatedSpeakSeconds <= 60 && count >= 40 && !containsForbiddenBookingPhrase(script) && !/[*_#]/.test(script),
    audiences: ['muse', 'amanda', 'nora'],
    pushed: false,
    pushNote: 'Ready for the Muse, Amanda, and Nora loop. This suite does not write their stores.',
    facts: {
      nightsFilled: input.nightsFilled,
      allocatedUsd: input.channelPlan.allocatedUsd,
      chargedUsd: 0,
      capUsd: input.channelPlan.capUsd,
      winnerLabel: winner?.headline ?? null,
      campaignsLaunched: launched,
      partnershipsQueued: queued,
      partnershipsDelivered: delivered,
      projectedBookedNights: projected,
    },
  };
}

export function inspectConnectors(env: SettingsEnv): ConnectorStatus[] {
  const google = Boolean(readEnv(env, 'GOOGLE_ADS_DEVELOPER_TOKEN') && readEnv(env, 'GOOGLE_ADS_CUSTOMER_ID'));
  const meta = Boolean(readEnv(env, 'META_ADS_ACCESS_TOKEN') && readEnv(env, 'META_AD_ACCOUNT_ID'));
  const resend = Boolean(readEnv(env, 'RESEND_API_KEY'));
  const gmail = Boolean(readEnv(env, 'GOOGLE_OAUTH_CLIENT_ID') && readEnv(env, 'GOOGLE_OAUTH_CLIENT_SECRET'));
  const twilio = isTwilioConfigured(env);
  const emailReady = resend || gmail;
  const unreported = 'No live query ran, so impressions are unreported and nothing was charged.';
  return [
    {
      id: 'google_ads',
      label: 'Google Ads',
      mode: google ? 'credentials_present_not_queried' : 'not_connected',
      impressions: null,
      chargedUsd: 0,
      queriedLive: false,
      note: google ? `Google Ads credentials are present. ${unreported}` : `Google Ads is not connected. ${unreported}`,
    },
    {
      id: 'meta_ads',
      label: 'Meta Ads',
      mode: meta ? 'credentials_present_not_queried' : 'not_connected',
      impressions: null,
      chargedUsd: 0,
      queriedLive: false,
      note: meta ? `Meta Ads credentials are present. ${unreported}` : `Meta Ads is not connected. ${unreported}`,
    },
    {
      id: 'email',
      label: 'Email',
      mode: emailReady ? 'credentials_present_not_queried' : 'not_connected',
      impressions: null,
      chargedUsd: 0,
      queriedLive: false,
      note: emailReady ? `Mailbox credentials are present. This run did not send mail. ${unreported}` : `Email is not connected. Nothing was sent.`,
    },
    {
      id: 'twilio_sms',
      label: 'SMS',
      mode: twilio ? 'credentials_present_not_queried' : 'not_connected',
      impressions: null,
      chargedUsd: 0,
      queriedLive: false,
      note: twilio
        ? 'Twilio credentials are present. No SMS was sent. Only opted-in VIPs would ever be eligible.'
        : 'Twilio is not connected. No SMS was sent.',
    },
    {
      id: 'social_organic',
      label: 'Social organic',
      mode: 'in_house_unmetered',
      impressions: null,
      chargedUsd: 0,
      queriedLive: false,
      note: 'Organic posts can be drafted here. This suite does not invent impression counts.',
    },
  ];
}

function focusTrigger(triggers: readonly EventTrigger[]): EventTrigger {
  return (
    triggers.find((trigger) => trigger.recommendation === 'launch') ??
    triggers[0] ?? {
      id: 'direct-rate',
      name: 'a direct stay',
      kind: 'reunion',
      startsOn: marketingToday(),
      endsOn: marketingToday(),
      daysUntil: 0,
      window: '7d',
      recommendation: 'watch',
      launched: false,
      house: 'river',
      segmentId: 'abandoned-quote',
      dateConfidence: 'seasonal_window',
      sourceNote: 'Fallback when the calendar is empty.',
      honestNote: 'A direct stay.',
      message: 'The direct rate skips the marketplace guest fee. A 30 minute hold uses no card.',
      funding: 'global_daily_cap',
    }
  );
}

function skillTiles(actions: readonly AutonomousAction[], lastRunAt: string | null): SkillTile[] {
  return MARKETING_SKILLS.map((skill) => {
    const action = actions.find((row) => row.skillId === skill.id);
    return {
      id: skill.id,
      title: skill.title,
      fn: skill.fn,
      status: 'ACTIVE',
      mode: 'AUTONOMOUS',
      approvalGateRequired: false,
      lastRunAt: action ? lastRunAt : null,
      summary: action?.summary ?? 'Armed. Autonomous. No approval gate.',
    };
  });
}

function assembleDashboard(input: {
  asOf: string;
  lastRunAt: string | null;
  ran: boolean;
  persisted: boolean;
  capUsd: number;
  nightsFilled: number;
  observations: AttributionObservation[];
  candidates: RetargetingCandidate[];
  guests: ReviewGuest[];
  results: VariantResult[];
  partnerships: PartnershipRecord[] | null;
  markLaunched: boolean;
  actions: AutonomousAction[];
  env: SettingsEnv;
  savedMatrix?: MultivariateMatrix | null;
}): MarketingDashboard {
  const cap = Math.min(input.capUsd, HARD_GLOBAL_SPEND_CAP_USD);
  const segments = buildAudienceSegments();
  const triggers = evaluateEventTriggers({ asOf: input.asOf, markLaunched: input.markLaunched });
  const focus = focusTrigger(triggers);
  const matrix = input.savedMatrix?.house
    ? scoreMultivariateVariants({ ...input.savedMatrix, capUsd: cap }, input.results)
    : generateMultivariateMatrix({
        house: focus.house,
        eventId: focus.id,
        eventName: focus.name,
        segmentId: focus.segmentId,
        capUsd: cap,
        results: input.results,
      });
  const smsOptInCount = input.candidates.filter((candidate) => candidate.smsOptIn).length;
  const channelPlan = orchestrateMultiChannelPlan({
    capUsd: cap,
    attribution: computeBookedNightAttribution(input.observations),
    smsOptInCount,
  });
  const attribution = computeBookedNightAttribution(input.observations, channelPlan);
  const partnerships = input.partnerships ?? generatePartnershipOutreach();
  const retargeting = buildRetargetingTriggers(input.candidates, input.asOf);
  const seo = generateLocalSeoAndReviewPlan({ guests: input.guests });
  const briefing = composeDailyMarketingBriefing({
    asOf: input.asOf,
    ran: input.ran,
    nightsFilled: input.nightsFilled,
    channelPlan,
    matrix,
    triggers,
    partnerships,
    attribution,
  });
  const creativeAllocatedUsd = matrix.allocatedUsd;
  return {
    ok: true,
    persisted: input.persisted,
    ran: input.ran,
    asOf: input.asOf,
    lastRunAt: input.lastRunAt,
    autonomousMode: true,
    approvalGateRequired: false,
    hardGlobalSpendCapUsd: HARD_GLOBAL_SPEND_CAP_USD,
    activeCapUsd: cap,
    nightsFilled: input.nightsFilled,
    skills: skillTiles(input.actions, input.lastRunAt),
    segments,
    triggers,
    channelPlan,
    multivariate: { ...matrix, saved: input.persisted },
    attribution,
    observations: input.observations,
    retargetingCandidates: input.candidates,
    retargeting,
    seo,
    partnerships,
    briefing,
    connectors: inspectConnectors(input.env),
    actions: input.actions,
    spend: {
      hardCapUsd: HARD_GLOBAL_SPEND_CAP_USD,
      activeCapUsd: cap,
      mediaAllocatedUsd: channelPlan.allocatedUsd,
      creativeAllocatedUsd,
      chargedUsd: 0,
      stacked: false,
      approvalGateRequired: false,
    },
  };
}

function isDashboard(value: unknown): value is MarketingDashboard {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<MarketingDashboard>;
  return row.ok === true && row.autonomousMode === true && row.approvalGateRequired === false && Array.isArray(row.skills) && row.skills.length === 9;
}

async function readDashboard(env: SettingsEnv): Promise<MarketingDashboard | null> {
  const stored = await kvGet<unknown>(env, MARKETING_SKILLS_STATE_KEY, null);
  return isDashboard(stored) ? stored : null;
}

async function readMulti(env: SettingsEnv): Promise<MultiStore | null> {
  const stored = await kvGet<MultiStore | null>(env, MARKETING_MULTIVARIATE_KEY, null);
  if (!stored || stored.version !== 1 || !stored.matrix) return null;
  return stored;
}

async function readPartners(env: SettingsEnv): Promise<PartnershipRecord[] | null> {
  const stored = await kvGet<PartnerStore | null>(env, MARKETING_PARTNERSHIPS_KEY, null);
  if (!stored || stored.version !== 1 || !Array.isArray(stored.pipeline)) return null;
  return stored.pipeline;
}

async function persist(env: SettingsEnv, dashboard: MarketingDashboard, results: VariantResult[]): Promise<MarketingDashboard> {
  const saved: MarketingDashboard = {
    ...dashboard,
    persisted: true,
    multivariate: { ...dashboard.multivariate, saved: true },
    connectors: inspectConnectors(env),
  };
  await kvPut(env, MARKETING_SKILLS_STATE_KEY, saved);
  await kvPut(env, MARKETING_MULTIVARIATE_KEY, { version: 1, matrix: saved.multivariate, results } satisfies MultiStore);
  await kvPut(env, MARKETING_PARTNERSHIPS_KEY, { version: 1, pipeline: saved.partnerships } satisfies PartnerStore);
  return saved;
}

export async function loadMarketingDashboard(env: SettingsEnv, asOf = marketingToday()): Promise<MarketingDashboard> {
  const stored = await readDashboard(env);
  const multi = await readMulti(env);
  const partners = await readPartners(env);
  if (!stored) {
    return assembleDashboard({
      asOf,
      lastRunAt: null,
      ran: false,
      persisted: false,
      capUsd: HARD_GLOBAL_SPEND_CAP_USD,
      nightsFilled: 0,
      observations: [],
      candidates: [],
      guests: [],
      results: multi?.results ?? [],
      partnerships: partners,
      markLaunched: false,
      actions: [],
      env,
      savedMatrix: null,
    });
  }
  const cap = Math.min(stored.activeCapUsd || HARD_GLOBAL_SPEND_CAP_USD, HARD_GLOBAL_SPEND_CAP_USD);
  return {
    ...stored,
    activeCapUsd: cap,
    hardGlobalSpendCapUsd: HARD_GLOBAL_SPEND_CAP_USD,
    autonomousMode: true,
    approvalGateRequired: false,
    connectors: inspectConnectors(env),
    multivariate: multi?.matrix ? { ...multi.matrix, saved: true } : stored.multivariate,
    partnerships: partners ?? stored.partnerships,
    spend: { ...stored.spend, chargedUsd: 0, hardCapUsd: HARD_GLOBAL_SPEND_CAP_USD, activeCapUsd: cap },
  };
}

function action(skillId: MarketingSkillId, at: string, summary: string): AutonomousAction {
  return { id: `act-${skillId}`, skillId, at, summary: mustClean(summary), autonomousMode: true, approvalGateRequired: false, withinCap: true, chargedUsd: 0 };
}

function suiteActions(dashboard: MarketingDashboard, at: string): AutonomousAction[] {
  const launches = dashboard.triggers.filter((trigger) => trigger.launched).length;
  const watches = dashboard.triggers.filter((trigger) => trigger.recommendation === 'watch').length;
  return [
    action('audience', at, `Built ${dashboard.segments.length} traveler personas and targeting specs.`),
    action('events', at, `Mapped Utah catalysts. Launched ${launches} inside 90 days. ${watches} stayed on watch. The cap was not exceeded.`),
    action('channels', at, `Allocated ${dollarsSpoken(dashboard.channelPlan.allocatedUsd)} across Google, Meta, email, SMS, and organic. Charged 0 dollars.`),
    action('creative', at, `Generated ${dashboard.multivariate.variants.length} creative variants for ${dashboard.multivariate.eventName}. ${dashboard.multivariate.winnerId ? 'A winner was scaled.' : 'No winner until results exist.'}`),
    action('attribution', at, dashboard.observations.length > 0 ? 'Tied recorded clicks, quotes, holds, and booked nights to channels. No new charge was created.' : 'No booked-night observations were supplied, so revenue was not invented.'),
    action('retargeting', at, `Prepared ${dashboard.retargeting.length} retargeting decisions. None were sent. SMS only where someone opted in.`),
    action('seo', at, `Tracked ${dashboard.seo.keywords.length} Utah queries. Review asks: ${dashboard.seo.reviewQueue.filter((row) => row.action === 'ask').length}. Unhappy guests were not asked.`),
    action('partnerships', at, `Partnership pitches on file: ${dashboard.partnerships.length}. Delivered: ${dashboard.partnerships.filter((row) => row.delivered).length}.`),
    action('briefing', at, 'Composed the daily voice briefing for Muse, Amanda, and Nora. It was not pushed onto their stores.'),
  ];
}

function parseIso(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(time)) return null;
  return value;
}

function parseHouse(value: unknown): MarketingHouseId | null {
  return value === 'river' || value === 'ranch' || value === 'lindon' ? value : null;
}

function parseCap(value: unknown, fallback: number): { ok: true; cap: number } | { ok: false; error: string } {
  if (value == null) return { ok: true, cap: Math.min(fallback, HARD_GLOBAL_SPEND_CAP_USD) };
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return { ok: false, error: 'The spend cap has to be a positive number of dollars.' };
  }
  if (value > HARD_GLOBAL_SPEND_CAP_USD + 0.001) {
    return {
      ok: false,
      error: `The hard global spend cap is ${HARD_GLOBAL_SPEND_CAP_USD} dollars a day. A higher cap was refused. Nothing was charged and nothing is waiting for approval.`,
    };
  }
  return { ok: true, cap: round2(value) };
}

function parseObservations(value: unknown): AttributionObservation[] | null {
  if (value == null) return null;
  if (!Array.isArray(value)) return [];
  const out: AttributionObservation[] = [];
  for (const row of value) {
    if (!row || typeof row !== 'object') continue;
    const item = row as Partial<AttributionObservation>;
    if (typeof item.channel !== 'string' || !CHANNEL_IDS.includes(item.channel as ChannelId)) continue;
    const clicks = Number(item.clicks ?? 0);
    const quoteStarts = Number(item.quoteStarts ?? 0);
    const directHolds = Number(item.directHolds ?? 0);
    const bookedNights = Number(item.bookedNights ?? 0);
    const grossRevenueUsd = Number(item.grossRevenueUsd ?? 0);
    const spendUsd = Number(item.spendUsd ?? 0);
    const basis = item.spendBasis === 'charged' ? 'charged' : 'allocated_plan';
    if ([clicks, quoteStarts, directHolds, bookedNights, grossRevenueUsd, spendUsd].some((n) => !Number.isFinite(n) || n < 0)) continue;
    out.push({
      channel: item.channel as ChannelId,
      clicks,
      quoteStarts,
      directHolds,
      bookedNights,
      grossRevenueUsd,
      spendUsd,
      spendBasis: basis,
    });
  }
  return out;
}

function parseCandidates(value: unknown): RetargetingCandidate[] | null {
  if (!Array.isArray(value)) return null;
  const out: RetargetingCandidate[] = [];
  for (const row of value) {
    if (!row || typeof row !== 'object') continue;
    const item = row as Partial<RetargetingCandidate>;
    const house = parseHouse(item.house);
    if (!house || (item.kind !== 'abandoned_quote' && item.kind !== 'past_guest') || typeof item.id !== 'string') continue;
    out.push({
      id: item.id,
      kind: item.kind,
      house,
      firstName: typeof item.firstName === 'string' ? item.firstName : undefined,
      smsOptIn: item.smsOptIn === true,
      quoteStartedOn: parseIso(item.quoteStartedOn) ?? undefined,
      lastStayCheckOut: parseIso(item.lastStayCheckOut) ?? undefined,
      lastTouchOn: item.lastTouchOn == null ? null : parseIso(item.lastTouchOn),
      touchesInWindow: Number.isInteger(item.touchesInWindow) ? Number(item.touchesInWindow) : 0,
    });
  }
  return out;
}

function parseGuests(value: unknown): ReviewGuest[] | null {
  if (!Array.isArray(value)) return null;
  const out: ReviewGuest[] = [];
  for (const row of value) {
    if (!row || typeof row !== 'object') continue;
    const item = row as Partial<ReviewGuest>;
    const house = parseHouse(item.house);
    if (!house || typeof item.id !== 'string') continue;
    out.push({
      id: item.id,
      house,
      stayed: item.stayed === true,
      happy: item.happy === true,
      rating: typeof item.rating === 'number' ? item.rating : null,
      reviewAsked: item.reviewAsked === true,
    });
  }
  return out;
}

function refuse(status: 400 | 404 | 409, error: string): MarketingActionResult {
  return { ok: false, status, error, approvalGateRequired: false, chargedUsd: 0 };
}

export async function executeMarketingAction(
  env: SettingsEnv,
  body: Record<string, unknown>,
  now = new Date(),
): Promise<MarketingActionResult> {
  const name = body.action;
  if (typeof name !== 'string' || !ACTIONS.includes(name as MarketingActionName)) {
    return refuse(400, 'That action is not one this suite runs.');
  }
  const actionName = name as MarketingActionName;
  const existing = await readDashboard(env);
  const fallbackCap = existing?.activeCapUsd ?? HARD_GLOBAL_SPEND_CAP_USD;
  const capParsed = parseCap(body.spendCapUsd, fallbackCap);
  if (!capParsed.ok) return refuse(400, capParsed.error);
  const asOf = parseIso(body.asOf) ?? existing?.asOf ?? marketingToday(now);
  const at = now.toISOString();
  const multi = await readMulti(env);
  const partners = await readPartners(env);

  if (actionName === 'run_full_suite') {
    const observations = parseObservations(body.observations) ?? existing?.observations ?? [];
    const candidates = parseCandidates(body.candidates) ?? existing?.retargetingCandidates ?? [];
    const guests = parseGuests(body.guests) ?? [];
    const nightsFilled = body.nightsFilled == null
      ? existing?.nightsFilled ?? 0
      : Number.isInteger(body.nightsFilled) && Number(body.nightsFilled) >= 0
        ? Number(body.nightsFilled)
        : null;
    if (nightsFilled == null) return refuse(400, 'Booked nights have to be a whole number, or left off.');
    const built = assembleDashboard({
      asOf,
      lastRunAt: at,
      ran: true,
      persisted: true,
      capUsd: capParsed.cap,
      nightsFilled,
      observations,
      candidates,
      guests,
      results: multi?.results ?? [],
      partnerships: partners,
      markLaunched: true,
      actions: [],
      env,
    });
    const actions = suiteActions(built, at);
    const dashboard = await persist(env, { ...built, actions, skills: skillTiles(actions, at) }, multi?.results ?? []);
    return { ok: true, status: 200, dashboard };
  }

  if (actionName === 'generate_multivariate') {
    const house = parseHouse(body.house);
    if (!house) return refuse(400, 'Say which house the creative is for.');
    const triggers = evaluateEventTriggers({ asOf, markLaunched: false });
    const event = typeof body.eventId === 'string' ? triggers.find((trigger) => trigger.id === body.eventId) : triggers.find((trigger) => trigger.house === house && trigger.recommendation === 'launch') ?? triggers.find((trigger) => trigger.house === house);
    if (body.eventId != null && !event) return refuse(404, 'That event is not on the Utah calendar this suite uses.');
    const focus = event ?? focusTrigger(triggers);
    const segment = typeof body.segmentId === 'string' && (AUDIENCE_SEGMENT_IDS as readonly string[]).includes(body.segmentId)
      ? body.segmentId as AudienceSegmentId
      : focus.segmentId;
    const matrix = generateMultivariateMatrix({
      house,
      eventId: focus.id,
      eventName: focus.name,
      segmentId: segment,
      capUsd: capParsed.cap,
      results: multi?.results ?? [],
    });
    const base = existing ?? await loadMarketingDashboard(env, asOf);
    const dashboard = await persist(env, {
      ...base,
      asOf,
      activeCapUsd: capParsed.cap,
      multivariate: { ...matrix, saved: true },
      spend: { ...base.spend, activeCapUsd: capParsed.cap, creativeAllocatedUsd: matrix.allocatedUsd, chargedUsd: 0 },
    }, multi?.results ?? []);
    return { ok: true, status: 200, dashboard };
  }

  if (actionName === 'record_variant_result') {
    if (!multi?.matrix) return refuse(409, 'Generate a matrix first so the result is stored against a saved variant.');
    const variantId = typeof body.variantId === 'string' ? body.variantId : '';
    const trials = body.trials;
    const conversions = body.conversions;
    if (!variantId || !Number.isInteger(trials) || !Number.isInteger(conversions) || Number(trials) < 0 || Number(conversions) < 0 || Number(conversions) > Number(trials)) {
      return refuse(400, 'A variant result needs a saved variant, whole trials, and conversions that do not exceed trials.');
    }
    if (!multi.matrix.variants.some((variant) => variant.id === variantId)) return refuse(404, 'That variant is not in the saved matrix.');
    const results = multi.results.filter((result) => result.variantId !== variantId).concat([{ variantId, trials: Number(trials), conversions: Number(conversions) }]);
    const matrix = scoreMultivariateVariants({ ...multi.matrix, capUsd: capParsed.cap }, results);
    const base = existing ?? await loadMarketingDashboard(env, asOf);
    const briefing = composeDailyMarketingBriefing({
      asOf,
      ran: base.ran,
      nightsFilled: base.nightsFilled,
      channelPlan: base.channelPlan,
      matrix,
      triggers: base.triggers,
      partnerships: partners ?? base.partnerships,
      attribution: base.attribution,
    });
    const dashboard = await persist(env, {
      ...base,
      asOf,
      activeCapUsd: capParsed.cap,
      multivariate: { ...matrix, saved: true },
      briefing,
      spend: { ...base.spend, creativeAllocatedUsd: matrix.allocatedUsd, chargedUsd: 0 },
    }, results);
    return { ok: true, status: 200, dashboard };
  }

  if (actionName === 'rebalance_budgets') {
    const base = existing ?? await loadMarketingDashboard(env, asOf);
    const channelPlan = orchestrateMultiChannelPlan({
      capUsd: capParsed.cap,
      attribution: base.attribution,
      smsOptInCount: base.retargetingCandidates.filter((candidate) => candidate.smsOptIn).length,
    });
    const attribution = computeBookedNightAttribution(base.observations, channelPlan);
    const matrix = scoreMultivariateVariants({ ...(multi?.matrix ?? base.multivariate), capUsd: capParsed.cap }, multi?.results ?? []);
    const briefing = composeDailyMarketingBriefing({
      asOf,
      ran: base.ran,
      nightsFilled: base.nightsFilled,
      channelPlan,
      matrix,
      triggers: base.triggers,
      partnerships: partners ?? base.partnerships,
      attribution,
    });
    const dashboard = await persist(env, {
      ...base,
      asOf,
      activeCapUsd: capParsed.cap,
      channelPlan,
      attribution,
      multivariate: { ...matrix, saved: true },
      briefing,
      spend: {
        hardCapUsd: HARD_GLOBAL_SPEND_CAP_USD,
        activeCapUsd: capParsed.cap,
        mediaAllocatedUsd: channelPlan.allocatedUsd,
        creativeAllocatedUsd: matrix.allocatedUsd,
        chargedUsd: 0,
        stacked: false,
        approvalGateRequired: false,
      },
    }, multi?.results ?? []);
    return { ok: true, status: 200, dashboard };
  }

  if (actionName === 'launch_partnership') {
    const id = typeof body.partnershipId === 'string' ? body.partnershipId : '';
    if (!id) return refuse(400, 'Say which partnership to queue.');
    const pipeline = partners ?? generatePartnershipOutreach();
    const index = pipeline.findIndex((row) => row.id === id);
    if (index < 0) return refuse(404, 'That partnership is not in the pipeline.');
    const emailReady = inspectConnectors(env).some((connector) => connector.id === 'email' && connector.mode === 'credentials_present_not_queried');
    const current = pipeline[index]!;
    const queued: PartnershipRecord = {
      ...current,
      stage: 'queued',
      delivered: false,
      deliveredAt: null,
      contactEmail: null,
      reason: emailReady
        ? 'Queued without an approval gate. Mailbox credentials are present, and this suite still did not send the pitch.'
        : 'Queued without an approval gate. No message was delivered.',
      followUps: [
        { offsetDays: 0, on: asOf, purpose: 'intro', status: 'ready_unsent' },
        { offsetDays: 5, on: addIsoDays(asOf, 5), purpose: 'follow_up', status: 'scheduled_unsent' },
        { offsetDays: 14, on: addIsoDays(asOf, 14), purpose: 'final', status: 'scheduled_unsent' },
      ],
    };
    const next = pipeline.map((row, rowIndex) => (rowIndex === index ? queued : row));
    const base = existing ?? await loadMarketingDashboard(env, asOf);
    const briefing = composeDailyMarketingBriefing({
      asOf,
      ran: base.ran,
      nightsFilled: base.nightsFilled,
      channelPlan: base.channelPlan,
      matrix: multi?.matrix ?? base.multivariate,
      triggers: base.triggers,
      partnerships: next,
      attribution: base.attribution,
    });
    const dashboard = await persist(env, { ...base, asOf, partnerships: next, briefing }, multi?.results ?? []);
    return { ok: true, status: 200, dashboard };
  }

  if (actionName === 'run_retargeting') {
    const parsed = parseCandidates(body.candidates);
    const base = existing ?? await loadMarketingDashboard(env, asOf);
    const candidates = parsed ?? base.retargetingCandidates;
    const retargeting = buildRetargetingTriggers(candidates, asOf);
    const dashboard = await persist(env, { ...base, asOf, retargetingCandidates: candidates, retargeting }, multi?.results ?? []);
    return { ok: true, status: 200, dashboard };
  }

  const base = existing ?? await loadMarketingDashboard(env, asOf);
  const briefing = composeDailyMarketingBriefing({
    asOf,
    ran: base.ran,
    nightsFilled: base.nightsFilled,
    channelPlan: base.channelPlan,
    matrix: multi?.matrix ?? base.multivariate,
    triggers: base.triggers,
    partnerships: partners ?? base.partnerships,
    attribution: base.attribution,
  });
  const dashboard = await persist(env, { ...base, asOf, briefing }, multi?.results ?? []);
  return { ok: true, status: 200, dashboard };
}

export function marketingCopyCorpus(dashboard: MarketingDashboard): string {
  return JSON.stringify({
    segments: dashboard.segments,
    triggers: dashboard.triggers,
    variants: dashboard.multivariate.variants.map((variant) => ({
      headline: variant.headline,
      luxuryAngle: variant.luxuryAngle,
      valueProp: variant.valueProp,
      cta: variant.cta,
      badge: variant.badge,
    })),
    retargeting: dashboard.retargeting,
    seo: dashboard.seo,
    partnerships: dashboard.partnerships,
    briefing: dashboard.briefing.script,
    actions: dashboard.actions,
    connectors: dashboard.connectors,
    channelNotes: dashboard.channelPlan.channels.map((channel) => channel.note),
  });
}
