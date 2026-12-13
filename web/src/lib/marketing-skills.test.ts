/**
 * The 9-skill marketing suite.
 *
 * These tests pin the autonomous policy, the hard daily cap, the statistical winner,
 * the booking-phrase ban, and the rule that a missing ad account is not a pile of impressions.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { signSession } from '../../functions/_lib/email-session.ts';
import {
  allocateVariantBudgets,
  betaPosterior,
  buildAudienceSegments,
  buildRetargetingTriggers,
  composeDailyMarketingBriefing,
  computeBookedNightAttribution,
  evaluateEventTriggers,
  executeMarketingAction,
  generateLocalSeoAndReviewPlan,
  generateMultivariateMatrix,
  generatePartnershipOutreach,
  inspectConnectors,
  leadWindow,
  marketingCopyCorpus,
  orchestrateMultiChannelPlan,
  requestSpend,
  wilsonInterval,
} from '../../functions/_lib/marketing-skills.ts';
import { onRequestGet, onRequestOptions, onRequestPost } from '../../functions/api/marketing/skills.ts';
import { HARD_GLOBAL_SPEND_CAP_USD, MARKETING_SKILLS } from './marketing-skills-types.ts';
import type { MarketingDashboard } from './marketing-skills-types.ts';

const FORBIDDEN = /\b(?:book now|instantly book|pay now|confirm booking)\b/i;
const AS_OF = '2026-12-12';

function memoryEnv() {
  const map = new Map<string, string>();
  let puts = 0;
  const env = {
    SETTINGS: {
      get: async (key: string) => map.get(key) ?? null,
      put: async (key: string, value: string) => {
        puts += 1;
        map.set(key, value);
      },
    },
  };
  return { env, map, puts: () => puts };
}

function context(env: Record<string, unknown>, request: Request) {
  return { request, env, params: {}, data: {}, next: async () => new Response(null), waitUntil: () => {}, passThroughOnException: () => {} } as never;
}

function cents(value: number): number {
  return Math.round(value * 100);
}

test('all nine skills are armed, autonomous, and named', () => {
  assert.equal(MARKETING_SKILLS.length, 9);
  assert.deepEqual(MARKETING_SKILLS.map((skill) => skill.fn), [
    'buildAudienceSegments',
    'evaluateEventTriggers',
    'orchestrateMultiChannelPlan',
    'generateMultivariateMatrix',
    'computeBookedNightAttribution',
    'buildRetargetingTriggers',
    'generateLocalSeoAndReviewPlan',
    'generatePartnershipOutreach',
    'composeDailyMarketingBriefing',
  ]);
  const segments = buildAudienceSegments();
  assert.equal(segments.length, 7);
  const names = segments.map((segment) => `${segment.name} ${segment.persona}`).join('\n');
  assert.match(names, /Indiana/);
  assert.match(names, /TCU/);
  assert.match(names, /Utah/);
  assert.match(names, /reunion/i);
  assert.match(names, /Sundance/);
  assert.match(names, /wedding/i);
  assert.match(names, /Silicon Slopes/);
  assert.match(names, /Past-guest/);
  assert.match(names, /Abandoned-quote/);
  assert.equal(generatePartnershipOutreach().length >= 7, true);
  assert.equal(generateLocalSeoAndReviewPlan({}).keywords.length >= 3, true);
});

test('lead windows and the Utah calendar use real dates, including Boulder for the film festival', () => {
  assert.equal(leadWindow(3), '7d');
  assert.equal(leadWindow(8), '21d');
  assert.equal(leadWindow(30), '45d');
  assert.equal(leadWindow(65), '90d');
  assert.equal(leadWindow(131), 'beyond');
  assert.equal(leadWindow(-1), 'passed');

  const triggers = evaluateEventTriggers({ asOf: AS_OF, markLaunched: true });
  const byId = new Map(triggers.map((trigger) => [trigger.id, trigger]));
  const christmas = byId.get('christmas-ski-2026');
  const newYear = byId.get('new-year-2027');
  const offsite = byId.get('silicon-slopes-offsite-2027');
  const mlk = byId.get('mlk-ski-2027');
  const film = byId.get('sundance-film-2027');
  const presidents = byId.get('presidents-ski-2027');
  const byu = byId.get('byu-commencement-2027');
  const uvu = byId.get('uvu-commencement-2027');
  const football = byId.get('byu-big12-window-2027');
  assert.ok(christmas && newYear && offsite && mlk && film && presidents && byu && uvu && football);
  assert.equal(christmas.startsOn, '2026-12-25');
  assert.equal(christmas.window, '21d');
  assert.equal(christmas.launched, true);
  assert.equal(newYear.window, '21d');
  assert.equal(offsite.startsOn, '2027-01-11');
  assert.equal(offsite.window, '45d');
  assert.equal(mlk.startsOn, '2027-01-18');
  assert.equal(mlk.window, '45d');
  assert.equal(film.startsOn, '2027-01-21');
  assert.equal(film.window, '45d');
  assert.equal(film.launched, true);
  assert.match(film.honestNote, /Boulder/);
  assert.doesNotMatch(`${film.honestNote} ${film.message}`, /Park City/);
  assert.equal(presidents.startsOn, '2027-02-15');
  assert.equal(presidents.window, '90d');
  assert.equal(byu.startsOn, '2027-04-22');
  assert.equal(byu.recommendation, 'watch');
  assert.equal(byu.launched, false);
  assert.equal(uvu.startsOn, '2027-05-05');
  assert.match(football.sourceNote, /Not a published kickoff/);
  assert.equal(football.launched, false);
  assert.equal(triggers.filter((trigger) => trigger.launched).every((trigger) => trigger.funding === 'global_daily_cap'), true);
});

test('the hard cap refuses a raise and never opens an approval gate', () => {
  const refused = requestSpend(1000);
  assert.equal(refused.ok, false);
  assert.equal(refused.allocatedUsd, 0);
  assert.equal(refused.chargedUsd, 0);
  assert.equal(refused.pendingApproval, null);
  assert.equal(refused.approvalGateRequired, false);
  assert.equal(refused.autonomousMode, true);
  assert.match(refused.reason, /Nothing was charged/);

  const allowed = requestSpend(HARD_GLOBAL_SPEND_CAP_USD);
  assert.equal(allowed.ok, true);
  assert.equal(allowed.allocatedUsd, HARD_GLOBAL_SPEND_CAP_USD);
  assert.equal(allowed.chargedUsd, 0);

  const plan = orchestrateMultiChannelPlan({ capUsd: 9000 });
  assert.equal(cents(plan.allocatedUsd), cents(HARD_GLOBAL_SPEND_CAP_USD));
  assert.equal(plan.chargedThisRunUsd, 0);
  assert.equal(plan.approvalGateRequired, false);
  assert.equal(plan.channels.find((row) => row.id === 'google_search')?.allocatedUsd, 100);
  assert.equal(plan.channels.find((row) => row.id === 'sms')?.allocatedUsd, 0);
  assert.equal(plan.channels.find((row) => row.id === 'social_organic')?.allocatedUsd, 0);
});

test('Wilson and Bayesian scoring crown a separated winner and double its budget inside the cap', () => {
  const wilson = wilsonInterval(40, 100);
  assert.ok(Math.abs(wilson.lower - 0.3094) < 0.01, `wilson lower was ${wilson.lower}`);
  assert.ok(Math.abs(wilson.upper - 0.498) < 0.01, `wilson upper was ${wilson.upper}`);
  const beta = betaPosterior(40, 100);
  assert.ok(Math.abs(beta.center - 41 / 102) < 1e-9);
  assert.ok(beta.lower < beta.center && beta.center < beta.upper);

  const budgets = allocateVariantBudgets([
    { id: 'winner', status: 'winner' },
    { id: 'paused', status: 'paused' },
    { id: 'learn-a', status: 'learning' },
    { id: 'learn-b', status: 'learning' },
  ], 250);
  assert.equal(budgets.get('winner'), 125);
  assert.equal(budgets.get('paused'), 0);
  assert.equal((budgets.get('learn-a') ?? 0) + (budgets.get('learn-b') ?? 0), 125);

  const matrix = generateMultivariateMatrix({
    house: 'river',
    eventId: 'christmas-ski-2026',
    eventName: 'Christmas ski week',
    segmentId: 'sundance-ski',
    capUsd: 250,
    results: [
      { variantId: 'river:christmas-ski-2026:0:0:0:0', trials: 80, conversions: 28 },
      { variantId: 'river:christmas-ski-2026:0:0:0:1', trials: 80, conversions: 4 },
    ],
  });
  assert.equal(matrix.variants.length, 81);
  const winner = matrix.variants.find((variant) => variant.id === 'river:christmas-ski-2026:0:0:0:0');
  const loser = matrix.variants.find((variant) => variant.id === 'river:christmas-ski-2026:0:0:0:1');
  assert.equal(winner?.status, 'winner');
  assert.equal(winner?.budgetWeight, 2);
  assert.equal(loser?.status, 'paused');
  assert.equal(loser?.allocatedUsd, 0);
  assert.equal(cents(matrix.variants.reduce((total, variant) => total + variant.allocatedUsd, 0)), 25000);
  assert.ok(matrix.allocatedUsd <= HARD_GLOBAL_SPEND_CAP_USD);
  const quiet = generateMultivariateMatrix({
    house: 'ranch',
    eventId: 'direct-rate',
    eventName: 'a direct stay',
    segmentId: 'abandoned-quote',
    capUsd: 250,
    results: [{ variantId: 'ranch:direct-rate:0:0:0:0', trials: 5, conversions: 5 }],
  });
  assert.equal(quiet.winnerId, null);
  assert.equal(quiet.variants[0]?.status, 'learning');
});

test('creative, outreach, and the briefing never use a forbidden booking phrase', () => {
  const matrix = generateMultivariateMatrix({
    house: 'river',
    eventId: 'sundance-film-2027',
    eventName: 'Sundance Film Festival',
    segmentId: 'sundance-ski',
    capUsd: 250,
  });
  const filmCopy = matrix.variants.map((variant) => `${variant.headline} ${variant.luxuryAngle} ${variant.valueProp} ${variant.cta}`).join('\n');
  assert.match(filmCopy, /Boulder/);
  assert.doesNotMatch(filmCopy, /Park City/);
  for (const variant of matrix.variants) {
    assert.match(variant.valueProp, /direct/i);
    assert.match(variant.valueProp, /30 minute/);
    assert.match(variant.valueProp, /no card/i);
    assert.doesNotMatch(`${variant.headline} ${variant.luxuryAngle} ${variant.valueProp} ${variant.cta}`, FORBIDDEN);
  }
  const plan = orchestrateMultiChannelPlan({ capUsd: 250 });
  const triggers = evaluateEventTriggers({ asOf: AS_OF, markLaunched: true });
  const attribution = computeBookedNightAttribution([]);
  const briefing = composeDailyMarketingBriefing({
    asOf: AS_OF,
    ran: true,
    nightsFilled: 0,
    channelPlan: plan,
    matrix,
    triggers,
    partnerships: generatePartnershipOutreach(),
    attribution,
  });
  assert.equal(briefing.voiceReady, true);
  assert.ok(briefing.estimatedSpeakSeconds <= 60);
  assert.deepEqual(briefing.audiences, ['muse', 'amanda', 'nora']);
  assert.equal(briefing.pushed, false);
  assert.match(briefing.script, /hard daily cap/);
  assert.match(briefing.script, /Charged to ad platforms: 0 dollars/);
  assert.match(briefing.script, /no approval gate/);
  assert.doesNotMatch(briefing.script, FORBIDDEN);
});

test('booked-night math stays finite and retargeting respects cadence and SMS opt-in', () => {
  const report = computeBookedNightAttribution([
    { channel: 'google_search', clicks: 100, quoteStarts: 10, directHolds: 4, bookedNights: 2, grossRevenueUsd: 800, spendUsd: 100, spendBasis: 'charged' },
    { channel: 'meta_lookalike', clicks: 80, quoteStarts: 6, directHolds: 2, bookedNights: 1, grossRevenueUsd: 200, spendUsd: 50, spendBasis: 'charged' },
    { channel: 'email', clicks: 20, quoteStarts: 5, directHolds: 1, bookedNights: 1, grossRevenueUsd: 400, spendUsd: 0, spendBasis: 'allocated_plan' },
  ], {
    channels: [
      { id: 'google_search', allocatedUsd: 100 },
      { id: 'meta_lookalike', allocatedUsd: 50 },
    ],
  });
  const google = report.channels.find((row) => row.channel === 'google_search');
  const meta = report.channels.find((row) => row.channel === 'meta_lookalike');
  const email = report.channels.find((row) => row.channel === 'email');
  assert.equal(google?.cpbnUsd, 50);
  assert.equal(google?.roas, 8);
  assert.equal(meta?.cpbnUsd, 50);
  assert.equal(meta?.roas, 4);
  assert.equal(email?.cpbnUsd, null);
  assert.equal(email?.roas, null);
  assert.equal(report.bookedNights, 4);
  assert.equal(report.chargedUsd, 150);
  assert.equal(report.projectedBookedNights, 3);
  assert.ok(Math.abs(report.channels.reduce((total, row) => total + row.reinvestmentWeight, 0) - 1) < 0.001);

  const none = computeBookedNightAttribution([
    { channel: 'google_search', clicks: 10, quoteStarts: 1, directHolds: 0, bookedNights: 0, grossRevenueUsd: 0, spendUsd: 40, spendBasis: 'allocated_plan' },
  ]);
  const empty = none.channels.find((row) => row.channel === 'google_search');
  assert.equal(empty?.cpbnUsd, null);
  assert.notEqual(empty?.cpbnUsd, Infinity);
  assert.equal(none.roasProvisional, true);

  const pool = buildRetargetingTriggers([
    { id: 'fresh', kind: 'abandoned_quote', house: 'river', smsOptIn: false, quoteStartedOn: AS_OF, lastTouchOn: null, touchesInWindow: 0 },
    { id: 'warm', kind: 'abandoned_quote', house: 'river', smsOptIn: false, quoteStartedOn: '2026-12-10', lastTouchOn: null, touchesInWindow: 0 },
    { id: 'text', kind: 'abandoned_quote', house: 'ranch', smsOptIn: true, quoteStartedOn: '2026-12-10', lastTouchOn: null, touchesInWindow: 0 },
    { id: 'soon', kind: 'abandoned_quote', house: 'lindon', smsOptIn: true, quoteStartedOn: '2026-12-01', lastTouchOn: '2026-12-10', touchesInWindow: 1 },
    { id: 'full', kind: 'abandoned_quote', house: 'river', smsOptIn: true, quoteStartedOn: '2026-11-01', lastTouchOn: '2026-11-20', touchesInWindow: 3 },
    { id: 'year', kind: 'past_guest', house: 'river', smsOptIn: false, lastStayCheckOut: '2025-12-12', lastTouchOn: null, touchesInWindow: 0 },
    { id: 'early', kind: 'past_guest', house: 'ranch', smsOptIn: false, lastStayCheckOut: '2025-12-01', lastTouchOn: null, touchesInWindow: 0 },
  ], AS_OF);
  const byId = new Map(pool.map((row) => [row.candidateId, row]));
  assert.equal(byId.get('fresh')?.eligible, false);
  assert.equal(byId.get('warm')?.eligible, true);
  assert.equal(byId.get('warm')?.sms, null);
  assert.equal(byId.get('warm')?.delivered, false);
  assert.ok(byId.get('text')?.sms);
  assert.ok((byId.get('text')?.sms?.body.length ?? 999) <= 160);
  assert.match(byId.get('text')?.sms?.body ?? '', /STOP/);
  assert.equal(byId.get('soon')?.eligible, false);
  assert.equal(byId.get('full')?.eligible, false);
  assert.equal(byId.get('year')?.eligible, true);
  assert.equal(byId.get('early')?.eligible, false);
  assert.equal(pool.every((row) => row.delivered === false), true);
});

test('SEO tracks the Utah queries and only asks happy guests for a review', () => {
  const plan = generateLocalSeoAndReviewPlan({
    guests: [
      { id: 'happy', house: 'river', stayed: true, happy: true, rating: 5, reviewAsked: false },
      { id: 'unhappy', house: 'ranch', stayed: true, happy: false, rating: 3, reviewAsked: false },
      { id: 'already', house: 'lindon', stayed: true, happy: true, rating: 5, reviewAsked: true },
    ],
  });
  const queries = plan.keywords.map((keyword) => keyword.query).join('\n');
  assert.match(queries, /Provo Canyon luxury house sleeps 22/);
  assert.match(queries, /Sundance ski chalet private sauna/);
  assert.match(queries, /BYU football group house near stadium/);
  assert.match(plan.keywords.find((keyword) => keyword.query.includes('sauna'))?.onPage ?? '', /barrel sauna/);
  assert.equal(plan.reviewQueue.find((row) => row.guestId === 'happy')?.action, 'ask');
  assert.equal(plan.reviewQueue.find((row) => row.guestId === 'unhappy')?.action, 'skip');
  assert.equal(plan.reviewQueue.find((row) => row.guestId === 'already')?.action, 'skip');
  assert.match(plan.policy, /No gift/);
  assert.doesNotMatch(JSON.stringify(plan), FORBIDDEN);
});

test('connectors stay honest when credentials are missing and when they are only present', () => {
  const cold = inspectConnectors({});
  assert.equal(cold.every((row) => row.impressions === null && row.chargedUsd === 0 && row.queriedLive === false), true);
  assert.equal(cold.find((row) => row.id === 'google_ads')?.mode, 'not_connected');
  assert.equal(cold.find((row) => row.id === 'social_organic')?.mode, 'in_house_unmetered');

  const warm = inspectConnectors({
    GOOGLE_ADS_DEVELOPER_TOKEN: 'present',
    GOOGLE_ADS_CUSTOMER_ID: '123',
    META_ADS_ACCESS_TOKEN: 'present',
    META_AD_ACCOUNT_ID: 'act',
    RESEND_API_KEY: 're_test',
    TWILIO_ACCOUNT_SID: 'ACxxxx',
    TWILIO_AUTH_TOKEN: 'token',
    TWILIO_SMS_FROM: '+18015550100',
  });
  assert.equal(warm.find((row) => row.id === 'google_ads')?.mode, 'credentials_present_not_queried');
  assert.equal(warm.find((row) => row.id === 'meta_ads')?.mode, 'credentials_present_not_queried');
  assert.equal(warm.find((row) => row.id === 'twilio_sms')?.mode, 'credentials_present_not_queried');
  assert.equal(warm.every((row) => row.impressions === null && row.chargedUsd === 0 && row.queriedLive === false), true);
  assert.match(JSON.stringify(warm), /nothing was charged|No SMS was sent|did not send/i);
});

test('a full run stores the three keys, launches inside the cap, and composes the phone briefing', async () => {
  const { env, map } = memoryEnv();
  const result = await executeMarketingAction(env, {
    action: 'run_full_suite',
    asOf: AS_OF,
    nightsFilled: 3,
    guests: [{ id: 'happy', house: 'river', stayed: true, happy: true, rating: 5, reviewAsked: false }],
  }, new Date('2026-12-12T18:00:00Z'));
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const dashboard = result.dashboard;
  assert.equal(dashboard.autonomousMode, true);
  assert.equal(dashboard.approvalGateRequired, false);
  assert.equal(dashboard.ran, true);
  assert.equal(dashboard.persisted, true);
  assert.equal(dashboard.nightsFilled, 3);
  assert.equal(dashboard.actions.length, 9);
  assert.equal(dashboard.skills.length, 9);
  assert.equal(dashboard.skills.every((skill) => skill.status === 'ACTIVE' && skill.mode === 'AUTONOMOUS'), true);
  assert.equal(cents(dashboard.channelPlan.allocatedUsd), 25000);
  assert.equal(cents(dashboard.multivariate.allocatedUsd), 25000);
  assert.equal(dashboard.spend.stacked, false);
  assert.equal(dashboard.spend.chargedUsd, 0);
  assert.equal(dashboard.channelPlan.chargedThisRunUsd, 0);
  assert.equal(dashboard.connectors.every((row) => row.impressions === null && row.chargedUsd === 0), true);
  assert.equal(map.has('uml:marketingSkillsState'), true);
  assert.equal(map.has('uml:marketingPartnerships'), true);
  assert.equal(map.has('uml:marketingMultivariate'), true);
  assert.doesNotMatch(marketingCopyCorpus(dashboard), FORBIDDEN);
  assert.equal(dashboard.briefing.voiceReady, true);
  assert.match(dashboard.briefing.script, /3 booked nights/);
  assert.equal(dashboard.briefing.facts.campaignsLaunched, dashboard.triggers.filter((trigger) => trigger.launched).length);
  assert.ok(dashboard.briefing.facts.campaignsLaunched >= 6);

  const raised = await executeMarketingAction(env, { action: 'rebalance_budgets', spendCapUsd: 900, asOf: AS_OF });
  assert.equal(raised.ok, false);
  if (!raised.ok) {
    assert.equal(raised.chargedUsd, 0);
    assert.equal(raised.approvalGateRequired, false);
  }
  const lowered = await executeMarketingAction(env, { action: 'rebalance_budgets', spendCapUsd: 80, asOf: AS_OF });
  assert.equal(lowered.ok, true);
  if (lowered.ok) assert.equal(cents(lowered.dashboard.channelPlan.allocatedUsd), 8000);

  const queued = await executeMarketingAction(env, { action: 'launch_partnership', partnershipId: 'partner-sundance-resort', asOf: AS_OF });
  assert.equal(queued.ok, true);
  if (queued.ok) {
    const row = queued.dashboard.partnerships.find((partner) => partner.id === 'partner-sundance-resort');
    assert.equal(row?.stage, 'queued');
    assert.equal(row?.delivered, false);
    assert.equal(row?.contactEmail, null);
    assert.equal(row?.followUps[1]?.on, '2026-12-17');
    assert.equal(queued.dashboard.briefing.facts.partnershipsDelivered, 0);
  }
});

test('recording a variant result scales the winner and pauses the separated loser', async () => {
  const { env } = memoryEnv();
  const seeded = await executeMarketingAction(env, { action: 'run_full_suite', asOf: AS_OF });
  assert.equal(seeded.ok, true);
  if (!seeded.ok) return;
  const [first, second] = seeded.dashboard.multivariate.variants;
  assert.ok(first && second);
  await executeMarketingAction(env, { action: 'record_variant_result', variantId: first.id, trials: 80, conversions: 28, asOf: AS_OF });
  const scored = await executeMarketingAction(env, { action: 'record_variant_result', variantId: second.id, trials: 80, conversions: 4, asOf: AS_OF });
  assert.equal(scored.ok, true);
  if (!scored.ok) return;
  const winner = scored.dashboard.multivariate.variants.find((variant) => variant.id === first.id);
  const loser = scored.dashboard.multivariate.variants.find((variant) => variant.id === second.id);
  assert.equal(winner?.status, 'winner');
  assert.equal(loser?.status, 'paused');
  assert.equal(loser?.allocatedUsd, 0);
  assert.equal(cents(scored.dashboard.multivariate.variants.reduce((total, variant) => total + variant.allocatedUsd, 0)), 25000);
  assert.ok((winner?.allocatedUsd ?? 0) > (seeded.dashboard.multivariate.variants[0]?.allocatedUsd ?? 0));
});

test('the route admits a host, Muse, or cron bearer and refuses a read-only write', async () => {
  const route = readFileSync('functions/api/marketing/skills.ts', 'utf8');
  assert.match(route, /hostOnly\(/);
  assert.match(route, /cronAuthorized\(/);
  assert.match(route, /refuseReadOnly\(/);
  assert.match(route, /readJsonBody/);
  assert.match(route, /corsJson/);

  const open = await onRequestOptions(context({}, new Request('https://wilhite-portfolio.pages.dev/api/marketing/skills', { method: 'OPTIONS' })));
  assert.equal(open.status, 204);

  const anonymous = await onRequestGet(context(
    { DASHBOARD_PASSWORD: 'suite-password' },
    new Request('https://wilhite-portfolio.pages.dev/api/marketing/skills'),
  ));
  assert.equal(anonymous.status, 401);

  const { env } = memoryEnv();
  const password = 'suite-password';
  const cookie = `wpm_auth=${btoa(`wpm:${password}`).replace(/=+$/, '')}`;
  const authed = await onRequestGet(context(
    { ...env, DASHBOARD_PASSWORD: password },
    new Request('https://wilhite-portfolio.pages.dev/api/marketing/skills', { headers: { Cookie: cookie } }),
  ));
  assert.equal(authed.status, 200);
  const preview = await authed.json() as { dashboard: MarketingDashboard };
  assert.equal(preview.dashboard.autonomousMode, true);
  assert.equal(preview.dashboard.ran, false);
  assert.equal(preview.dashboard.approvalGateRequired, false);

  const briefing = await onRequestGet(context(
    { ...env, DASHBOARD_PASSWORD: password },
    new Request('https://wilhite-portfolio.pages.dev/api/marketing/skills?view=briefing', { headers: { Cookie: cookie } }),
  ));
  const briefingBody = await briefing.json() as { briefing: { audiences: string[]; voiceReady: boolean } };
  assert.deepEqual(briefingBody.briefing.audiences, ['muse', 'amanda', 'nora']);
  assert.equal(briefingBody.briefing.voiceReady, true);

  const cron = await onRequestPost(context(
    { ...env, CRON_SECRET: 'cron-secret-value' },
    new Request('https://wilhite-portfolio.pages.dev/api/marketing/skills', {
      method: 'POST',
      headers: { Authorization: 'Bearer cron-secret-value', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'compose_briefing', asOf: AS_OF }),
    }),
  ));
  assert.equal(cron.status, 200);

  const muse = await onRequestPost(context(
    { ...memoryEnv().env, MUSE_BOT_SECRET: 'muse-secret' },
    new Request('https://wilhite-portfolio.pages.dev/api/marketing/skills', {
      method: 'POST',
      headers: { Authorization: 'Bearer muse-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'run_full_suite', asOf: AS_OF }),
    }),
  ));
  assert.equal(muse.status, 200);

  const secret = 'session-secret-16';
  const ownerCookie = `wpm_auth=${signSession('todd@example.com', secret)}`;
  const ownerEnv = {
    ...memoryEnv().env,
    SESSION_SECRET: secret,
    ALLOWED_EMAILS: 'todd@example.com',
    ROLE_EMAILS: 'owner=todd@example.com',
  };
  const ownerGet = await onRequestGet(context(ownerEnv, new Request('https://wilhite-portfolio.pages.dev/api/marketing/skills', { headers: { Cookie: ownerCookie } })));
  assert.equal(ownerGet.status, 200);
  const ownerPost = await onRequestPost(context(ownerEnv, new Request('https://wilhite-portfolio.pages.dev/api/marketing/skills', {
    method: 'POST',
    headers: { Cookie: ownerCookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'run_full_suite', asOf: AS_OF }),
  })));
  assert.equal(ownerPost.status, 403);

  const broken = {
    SETTINGS: {
      get: async () => {
        throw new Error('KV get limit exceeded');
      },
      put: async () => {
        throw new Error('should not write');
      },
    },
    DASHBOARD_PASSWORD: password,
  };
  const paused = await onRequestGet(context(broken, new Request('https://wilhite-portfolio.pages.dev/api/marketing/skills', { headers: { Cookie: cookie } })));
  assert.equal(paused.status, 503);

  const bad = await onRequestPost(context(
    { ...env, DASHBOARD_PASSWORD: password },
    new Request('https://wilhite-portfolio.pages.dev/api/marketing/skills', {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: '{',
    }),
  ));
  assert.equal(bad.status, 400);
});

test('the console exposes the nine tiles, both themes, and no forbidden booking phrase', () => {
  const ui = readFileSync('src/components/MarketingSkillsConsole.tsx', 'utf8');
  for (const hook of [
    'marketing-skills-console',
    'marketing-multivariate-lab',
    'marketing-attribution',
    'marketing-roas-chart',
    'marketing-retargeting',
    'marketing-partnerships',
    'marketing-seo',
    'marketing-briefing',
    'marketing-theme-pine',
    'marketing-theme-snow',
    'marketing-run-suite',
  ]) {
    assert.match(ui, new RegExp(`data-bot="${hook}"`));
  }
  assert.match(ui, /data-bot=\{`marketing-skill-\$\{skill\.id\}`\}/);
  assert.match(ui, /'marketing-winner'/);
  assert.match(ui, /Alpine Pine/);
  assert.match(ui, /Fresh Snow/);
  assert.match(ui, /Active · Autonomous/);
  assert.doesNotMatch(ui, FORBIDDEN);
});
