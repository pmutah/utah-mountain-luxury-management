/**
 * Autonomous marketing: event matching, spend caps, attribution, and public offers.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { tokenFor } from '../../functions/_lib/auth.ts';
import {
  addAudienceSegment,
  createCustomCampaign,
  loadAudienceStore,
  loadCampaignStore,
  readChannelSync,
  recordCampaignAttribution,
  runAutonomousMarketingTick,
  saveCampaignStore,
  saveMarketingPolicy,
} from '../../functions/_lib/marketing-engine.ts';
import { addDays } from './market/dates.ts';
import { nightAsk } from './market/rates.ts';
import {
  computeOccupancyForecast,
  detectVacancyGaps,
  generateCreativeCampaignConcept,
  matchEventsToGaps,
  recommendDynamicRateAndOffer,
  UTAH_DEMAND_EVENTS,
  type StayInput,
} from './demand-events.ts';
import type { GapStrategy } from './marketing-types.ts';

type Store = Map<string, string>;

function fakeKv(store: Store = new Map()) {
  return {
    store,
    async get(key: string) {
      return store.get(key) ?? null;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function fakeEnv(extra: Record<string, unknown> = {}) {
  return { SETTINGS: fakeKv(), ...extra };
}

function gapsFor(stays: StayInput[], asOf: string, horizon = 90) {
  return matchEventsToGaps(detectVacancyGaps(stays, asOf, horizon), UTAH_DEMAND_EVENTS, asOf, stays);
}

function walkKeys(value: unknown, into = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) walkKeys(item, into);
  } else if (value && typeof value === 'object') {
    for (const [key, inner] of Object.entries(value)) {
      into.add(key);
      walkKeys(inner, into);
    }
  }
  return into;
}

type RouteHandler = (context: {
  request: Request;
  env: unknown;
  params?: Record<string, string>;
}) => Promise<Response>;

test('sports fanbases and Sundance peaks match open nights', () => {
  const gaps = gapsFor([], '2026-12-12', 90);
  const indiana = gaps.find((gap) => gap.propertyId === 'river' && gap.matchedEvent?.id === 'byu-indiana-2026');
  assert.ok(indiana);
  assert.equal(indiana.matchedEvent?.fanbaseOrigin, 'Indiana');
  assert.equal(indiana.matchedEvent?.category, 'sports');
  assert.ok(indiana.checkIn <= '2026-12-18');
  assert.ok(indiana.checkOut > '2026-12-18');
  assert.equal(indiana.recommendedStrategy, 'event_campaign');

  const sundance = gaps.find((gap) => gap.propertyId === 'river' && gap.matchedEvent?.id === 'sundance-film-2027');
  assert.ok(sundance);
  assert.equal(sundance.matchedEvent?.category, 'festival');

  const later = gapsFor([], '2027-09-08', 30);
  const wildcats = later.find((gap) => gap.propertyId === 'river' && gap.matchedEvent?.id === 'byu-kansas-state-2027');
  assert.ok(wildcats);
  assert.match(wildcats.matchedEvent?.fanbaseOrigin ?? '', /Kansas/);
});

test('a whole-house River stay blocks every wing, and a cancelled stay does not', () => {
  const held: StayInput = {
    propertyId: 'river',
    checkIn: '2026-12-16',
    checkOut: '2026-12-21',
    status: 'confirmed',
  };
  const blocked = gapsFor([held], '2026-12-12', 90);
  assert.equal(
    blocked.some((gap) => gap.propertyId === 'river' && gap.matchedEvent?.id === 'byu-indiana-2026'),
    false,
  );
  for (const wing of ['river:garage-suite', 'river:recreation-wing', 'river:main-lodge']) {
    assert.equal(
      blocked.some((gap) => gap.propertyId === wing && gap.matchedEvent?.id === 'byu-indiana-2026'),
      false,
      wing,
    );
  }
  assert.ok(blocked.some((gap) => gap.propertyId === 'ranch' && gap.matchedEvent?.id === 'byu-indiana-2026'));

  const open = gapsFor([{ ...held, status: 'cancelled' }], '2026-12-12', 90);
  assert.ok(open.some((gap) => gap.propertyId === 'river' && gap.matchedEvent?.id === 'byu-indiana-2026'));
});

test('a booked garage leaves the main lodge as a wing split, and a short ranch hole is last-minute', () => {
  const partial = gapsFor(
    [
      {
        propertyId: 'river',
        checkIn: '2026-12-16',
        checkOut: '2026-12-21',
        status: 'confirmed',
        units: ['garage-suite'],
      },
    ],
    '2026-12-12',
    90,
  );
  assert.equal(
    partial.some((gap) => gap.propertyId === 'river' && gap.matchedEvent?.id === 'byu-indiana-2026'),
    false,
  );
  assert.equal(
    partial.some((gap) => gap.propertyId === 'river:garage-suite' && gap.matchedEvent?.id === 'byu-indiana-2026'),
    false,
  );
  const lodge = partial.find(
    (gap) => gap.propertyId === 'river:main-lodge' && gap.matchedEvent?.id === 'byu-indiana-2026',
  );
  assert.ok(lodge);
  assert.equal(lodge.recommendedStrategy, 'wing_split_offer');

  const holes = gapsFor(
    [
      { propertyId: 'ranch', checkIn: '2026-12-12', checkOut: '2026-12-14', status: 'confirmed' },
      { propertyId: 'ranch', checkIn: '2026-12-16', checkOut: '2026-12-20', status: 'confirmed' },
    ],
    '2026-12-12',
    90,
  );
  const orphan = holes.find((gap) => gap.propertyId === 'ranch' && gap.checkIn === '2026-12-14' && gap.nights === 2);
  assert.ok(orphan);
  assert.equal(orphan.recommendedStrategy, 'last_minute_promo');
});

test('a full River weekend offers Ranch as a cross-property stay', () => {
  const gaps = gapsFor(
    [{ propertyId: 'river', checkIn: '2026-12-12', checkOut: '2026-12-28', status: 'confirmed' }],
    '2026-12-12',
    20,
  );
  const ranch = gaps.find((gap) => gap.propertyId === 'ranch' && gap.matchedEvent?.id === 'byu-indiana-2026');
  assert.ok(ranch);
  assert.equal(ranch.recommendedStrategy, 'cross_property_upsell');
});

test('event rates and wing rates stay on the floor', () => {
  const indiana = UTAH_DEMAND_EVENTS.find((event) => event.id === 'byu-indiana-2026');
  assert.ok(indiana);
  const houses = ['ranch', 'lindon', 'river', 'river:garage-suite', 'river:recreation-wing', 'river:main-lodge'];
  const strategies: GapStrategy[] = [
    'event_campaign',
    'wing_split_offer',
    'orphan_gap_bundle',
    'cross_property_upsell',
    'last_minute_promo',
  ];
  for (const propertyId of houses) {
    for (const strategy of strategies) {
      const offer = recommendDynamicRateAndOffer({
        propertyId,
        checkIn: '2026-12-17',
        checkOut: '2026-12-19',
        strategy,
        event: indiana,
      });
      assert.equal(offer.sellable, true, `${propertyId} ${strategy}`);
      assert.ok(offer.recommendedNightlyCents >= offer.floorCents, `${propertyId} ${strategy}`);
    }
  }
  const river = recommendDynamicRateAndOffer({
    propertyId: 'river',
    checkIn: '2026-12-17',
    checkOut: '2026-12-19',
    strategy: 'event_campaign',
    event: indiana,
  });
  const floor = Math.round(nightAsk('river', '2026-12-17').floorGuest * 100);
  assert.ok(river.floorCents >= floor);
  assert.ok(river.recommendedNightlyCents >= river.floorCents);
  assert.equal(river.discountPct, 0);

  const garage = recommendDynamicRateAndOffer({
    propertyId: 'river:garage-suite',
    checkIn: '2026-12-17',
    checkOut: '2026-12-19',
    strategy: 'wing_split_offer',
    event: indiana,
  });
  assert.equal(garage.floorCents, 26_500);
  assert.ok(garage.recommendedNightlyCents >= garage.floorCents);
  assert.equal(garage.discountPct, 0);

  const courtesy = recommendDynamicRateAndOffer({
    propertyId: 'ranch',
    checkIn: '2026-12-13',
    checkOut: '2026-12-15',
    strategy: 'last_minute_promo',
    event: null,
  });
  assert.equal(courtesy.sellable, true);
  assert.ok(courtesy.recommendedNightlyCents >= courtesy.floorCents);
});

test('occupancy forecast counts booked nights and keeps projected revenue at least that high', () => {
  const forecast = computeOccupancyForecast(
    [{ propertyId: 'ranch', checkIn: '2026-12-12', checkOut: '2026-12-15', status: 'confirmed', payout: 300 }],
    '2026-12-12',
  );
  const ranch = forecast.find((house) => house.propertyId === 'ranch');
  const month = ranch?.windows.find((window) => window.days === 30);
  assert.ok(month);
  assert.equal(month.bookedNights, 3);
  assert.equal(month.occupancyPct, 10);
  assert.equal(month.bookedRevenueCents, 30_000);
  assert.ok(month.projectedRevenueCents >= month.bookedRevenueCents);

  const riverBook = computeOccupancyForecast(
    [{ propertyId: 'river', checkIn: '2026-12-12', checkOut: '2026-12-15', status: 'confirmed', payout: 1000 }],
    '2026-12-12',
  );
  const riverMonth = riverBook.find((house) => house.propertyId === 'river')?.windows.find((window) => window.days === 30);
  assert.equal(riverMonth?.occupancyPct, 10);
  assert.equal(riverMonth?.bookedRevenueCents, 100_000);
});

test('creative is written for the visiting audience and the house', () => {
  const gaps = gapsFor([], '2026-12-12', 90);
  const indiana = gaps.find((gap) => gap.propertyId === 'river' && gap.matchedEvent?.id === 'byu-indiana-2026');
  const sundance = gaps.find((gap) => gap.propertyId === 'river' && gap.matchedEvent?.id === 'sundance-film-2027');
  assert.ok(indiana && sundance);
  const indianaOffer = recommendDynamicRateAndOffer({
    propertyId: indiana.propertyId,
    checkIn: indiana.checkIn,
    checkOut: indiana.checkOut,
    strategy: indiana.recommendedStrategy,
    event: indiana.matchedEvent,
  });
  const indianaCopy = generateCreativeCampaignConcept(indiana, indianaOffer);
  assert.notEqual(indianaCopy.variants[0]?.headline, indianaCopy.variants[1]?.headline);
  assert.match(`${indianaCopy.variants[0]?.headline} ${indianaCopy.variants[0]?.body}`, /Indiana|Hoosier/);

  const sundanceOffer = recommendDynamicRateAndOffer({
    propertyId: sundance.propertyId,
    checkIn: sundance.checkIn,
    checkOut: sundance.checkOut,
    strategy: sundance.recommendedStrategy,
    event: sundance.matchedEvent,
  });
  const sundanceCopy = generateCreativeCampaignConcept(sundance, sundanceOffer);
  assert.match(`${sundanceCopy.variants[0]?.headline} ${sundanceCopy.variants[0]?.body}`, /Sundance/);
});

test('a tick launches campaigns and offers with no approval gate', async () => {
  const env = fakeEnv();
  await saveMarketingPolicy(env, { dailySpendCapCents: 3_000_000, monthlySpendCapCents: 3_000_000 });
  const first = await runAutonomousMarketingTick(env, { asOf: '2026-12-12', reservations: [] });
  assert.equal(first.ok, true);
  assert.equal(first.approvalRequired, false);
  assert.equal(first.policy.approvalGateRequired, false);
  assert.equal(first.policy.autonomousMode, true);
  assert.ok(first.launched.some((campaign) => campaign.eventId === 'byu-indiana-2026' && campaign.propertyId === 'river'));
  assert.ok(first.launched.some((campaign) => campaign.eventId === 'sundance-film-2027' && campaign.propertyId === 'river'));
  assert.ok(first.launched.some((campaign) => campaign.eventId === 'byu-indiana-2026' && campaign.propertyId.startsWith('river:')));
  assert.ok(first.offers.some((offer) => offer.slug === first.launched[0]?.slug && offer.active));
  assert.ok(first.feed.length > 0);
  for (const entry of first.feed) {
    assert.equal(entry.audience, 'muse_and_amanda');
    assert.match(`${entry.title} ${entry.body}`, /Muse & Amanda/);
  }
  assert.ok(first.spendTodayCents <= first.policy.dailySpendCapCents);
  assert.ok(first.spendMonthCents <= first.policy.monthlySpendCapCents);
  assert.equal(first.externalChargesCents, 0);
  const packed = JSON.stringify(first.launched);
  assert.match(packed, /sandbox_dispatched/);
  assert.match(packed, /ready_for_ad_credentials/);
  for (const campaign of first.launched) {
    assert.equal(campaign.connectorStatus, 'awaiting_ad_credentials');
    assert.equal(campaign.specs.email.recipientCount, 0);
    for (const variant of campaign.variants) {
      assert.equal(variant.impressions, 0);
      assert.equal(variant.clicks, 0);
      assert.equal(variant.bookings, 0);
    }
    for (const row of campaign.dispatch) {
      assert.equal(row.externalChargeCents, 0);
      assert.equal(row.impressionsReported, 0);
    }
  }

  const second = await runAutonomousMarketingTick(env, { asOf: '2026-12-12', reservations: [] });
  assert.equal(second.campaigns.length, first.campaigns.length);
  assert.equal(second.spendTodayCents, first.spendTodayCents);
  assert.ok(second.spendTodayCents <= second.policy.dailySpendCapCents);
});

test('daily and monthly caps stop the next dollar', async () => {
  const daily = fakeEnv();
  await saveMarketingPolicy(daily, { dailySpendCapCents: 3000, monthlySpendCapCents: 3000 });
  const once = await runAutonomousMarketingTick(daily, { asOf: '2026-12-12', reservations: [] });
  assert.equal(once.spendTodayCents, 3000);
  assert.equal(once.spendMonthCents, 3000);
  assert.equal(once.launched.length, 1);
  const again = await runAutonomousMarketingTick(daily, { asOf: '2026-12-12', reservations: [] });
  assert.equal(again.spendTodayCents, 3000);
  assert.equal(again.spendMonthCents, 3000);
  const log = await loadCampaignStore(daily);
  assert.equal(log.spendLog.every((entry) => entry.externalChargeCents === 0), true);

  const month = fakeEnv();
  await saveMarketingPolicy(month, { dailySpendCapCents: 10_000, monthlySpendCapCents: 15_000 });
  await saveCampaignStore(month, {
    campaigns: [],
    spendLog: [
      {
        id: 'seed',
        at: '2026-12-01T15:00:00.000Z',
        day: '2026-12-01',
        month: '2026-12',
        campaignId: 'seed',
        cents: 14_000,
        reason: 'daily_commit',
        externalChargeCents: 0,
      },
    ],
  });
  const topped = await runAutonomousMarketingTick(month, { asOf: '2026-12-12', reservations: [] });
  assert.equal(topped.spendMonthCents, 15_000);
  assert.equal(topped.spendTodayCents, 1000);
  assert.ok(topped.spendTodayCents <= 10_000);
});

test('a zero cap still reports to Muse and Amanda and spends nothing', async () => {
  const env = fakeEnv();
  await saveMarketingPolicy(env, { dailySpendCapCents: 0, monthlySpendCapCents: 0, autonomousMode: true });
  const first = await runAutonomousMarketingTick(env, { asOf: '2026-12-12', reservations: [] });
  assert.equal(first.launched.length, 0);
  assert.equal(first.spendTodayCents, 0);
  assert.ok(first.feed.length >= 1);
  const second = await runAutonomousMarketingTick(env, { asOf: '2026-12-12', reservations: [] });
  assert.ok(second.feed.length > first.feed.length);
  assert.equal(second.spendTodayCents, 0);
  assert.equal(second.approvalRequired, false);
});

test('turning autonomous mode off is a kill switch, not an approval queue', async () => {
  const env = fakeEnv();
  await saveMarketingPolicy(env, { autonomousMode: false, dailySpendCapCents: 3_000_000, monthlySpendCapCents: 3_000_000 });
  const result = await runAutonomousMarketingTick(env, { asOf: '2026-12-12', reservations: [] });
  assert.equal(result.launched.length, 0);
  assert.equal(result.approvalRequired, false);
  const text = JSON.stringify(result.feed);
  assert.match(text, /off/i);
  assert.match(text, /approval/i);
});

test('attribution pauses the loser and reinvests in the winner inside the cap', async () => {
  const env = fakeEnv();
  await saveMarketingPolicy(env, {
    dailySpendCapCents: 20_000,
    monthlySpendCapCents: 20_000,
    autoPauseBelowRoas: 1,
    targetRoas: 2,
    autoReinvestWinners: true,
  });
  const created = await createCustomCampaign(
    env,
    {
      title: 'Indiana test',
      propertyId: 'lindon',
      checkIn: '2026-12-17',
      checkOut: '2026-12-20',
      audienceSegment: 'Indiana fans',
      dailyBudgetCents: 4000,
      variants: [
        { id: 'A', headline: 'A canyon for Indiana', body: 'Whole house.', cta: 'Hold it', offer: 'Held' },
        { id: 'B', headline: 'A quieter Indiana line', body: 'Still the house.', cta: 'Look', offer: 'Held' },
      ],
    },
    '2026-12-12',
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(created.created, true);
  assert.equal(created.campaign.variants.find((variant) => variant.id === 'A')?.spendCents, 2000);
  assert.equal(created.campaign.variants.find((variant) => variant.id === 'B')?.spendCents, 2000);

  const booked = await recordCampaignAttribution(env, created.campaign.id, 'A', { type: 'booking', revenueCents: 20_000 });
  assert.equal(booked.ok, true);
  const seen = await recordCampaignAttribution(env, created.campaign.id, 'B', { type: 'impression', count: 200 });
  assert.equal(seen.ok, true);
  const clicked = await recordCampaignAttribution(env, created.campaign.id, 'B', { type: 'click', count: 20 });
  assert.equal(clicked.ok, true);

  const end = addDays('2026-12-12', 90);
  const wall: StayInput[] = ['ranch', 'lindon', 'river'].map((propertyId) => ({
    propertyId,
    checkIn: '2026-12-12',
    checkOut: end,
    status: 'confirmed',
    payout: 0,
  }));
  const tick = await runAutonomousMarketingTick(env, { asOf: '2026-12-12', reservations: wall });
  const campaign = tick.campaigns.find((row) => row.id === created.campaign.id);
  assert.ok(campaign);
  const winner = campaign.variants.find((variant) => variant.id === 'A');
  const loser = campaign.variants.find((variant) => variant.id === 'B');
  assert.equal(loser?.status, 'paused');
  assert.equal(winner?.status, 'winner');
  assert.equal(winner?.spendCents, 4000);
  assert.equal(loser?.spendCents, 2000);
  assert.ok(campaign.dailyBudgetCents >= 6000);
  assert.equal(tick.spendTodayCents, 6000);
  assert.ok(tick.spendTodayCents <= 20_000);
  const feed = JSON.stringify(tick.feed);
  assert.match(feed, /reinvest/i);
  assert.match(feed, /paused/i);
});

test('a custom launch is refused when the owner cap is already full', async () => {
  const env = fakeEnv();
  await saveMarketingPolicy(env, { dailySpendCapCents: 0, monthlySpendCapCents: 0 });
  const refused = await createCustomCampaign(
    env,
    { propertyId: 'ranch', checkIn: '2026-12-17', checkOut: '2026-12-19', dailyBudgetCents: 5000 },
    '2026-12-12',
  );
  assert.equal(refused.ok, false);
  if (refused.ok) return;
  assert.match(refused.error, /cap/i);
});

test('the live book tick does not copy guest names into campaigns, offers, or the feed', async () => {
  const env = fakeEnv();
  const tick = await runAutonomousMarketingTick(env, { asOf: '2026-12-12' });
  assert.equal(tick.ok, true);
  const text = JSON.stringify({
    feed: tick.feed,
    offers: tick.offers,
    campaigns: tick.campaigns.map((campaign) => ({
      title: campaign.title,
      audience: campaign.audienceSegment,
      variants: campaign.variants.map((variant) => variant.headline),
    })),
  });
  assert.equal(text.includes('Melanie'), false);
  assert.equal(text.includes('Trisha'), false);
  assert.equal(text.includes('Kristin'), false);
  assert.equal(text.includes('guestEmail'), false);
});

test('channel sync reads the iCal feed without inventing Booking.com', async () => {
  const env = fakeEnv();
  await env.SETTINGS.put(
    'icalFeeds',
    JSON.stringify({
      ranch: 'https://www.airbnb.com/calendar/ical/abc.ics',
      lastSyncedAt: '2020-01-01T00:00:00.000Z',
    }),
  );
  const sync = await readChannelSync(env);
  assert.equal(sync.airbnb.state, 'stale');
  assert.equal(sync.vrbo.state, 'unconfigured');
  assert.equal(sync.booking_com.state, 'unconfigured');
  assert.equal(sync.direct.state, 'live');
});

test('audience segments drop addresses', async () => {
  const env = fakeEnv();
  const added = await addAudienceSegment(env, {
    name: 'Indiana travelers',
    description: 'Fans traveling for the game',
    email: 'fan@example.com',
    guestEmail: 'fan@example.com',
    originMarkets: ['Indiana'],
    interests: ['football'],
    propertyIds: ['river'],
  });
  assert.equal(added.ok, true);
  const stored = await loadAudienceStore(env);
  assert.equal(JSON.stringify(stored).includes('fan@example.com'), false);
  assert.equal(Object.keys(stored.segments[0] ?? {}).includes('email'), false);
});

test('public offers return active copy and nothing private', async () => {
  const token = 'ya29-super-secret-token';
  const password = 'desk-password-secret';
  const env = fakeEnv({
    GOOGLE_ADS_DEVELOPER_TOKEN: token,
    DASHBOARD_PASSWORD: password,
  });
  await env.SETTINGS.put(
    'uml:marketingOffers',
    JSON.stringify([
      {
        slug: 'public-safe',
        propertyId: 'river',
        eyebrow: 'FESTIVAL',
        headline: `Write mel@example.com and mention ${token} ${password}`,
        subheadline: 'Quiet canyon',
        eventContext: 'Sundance',
        targetCheckIn: '2027-01-21',
        targetCheckOut: '2027-01-28',
        highlights: ['River'],
        promoLabel: 'ONLY-THIS-OFFER',
        active: true,
        createdAt: '2026-12-12T15:00:00.000Z',
        guestEmail: 'mel@example.com',
        spentCents: 99999,
        dailyBudgetCents: 5000,
        connectorStatus: 'awaiting_ad_credentials',
      },
      {
        slug: 'hidden',
        propertyId: 'ranch',
        eyebrow: 'HIDDEN',
        headline: 'HIDDEN-SECRET-OFFER',
        subheadline: 'HIDDEN-SECRET-OFFER',
        eventContext: 'HIDDEN-SECRET-OFFER',
        targetCheckIn: '2026-12-17',
        targetCheckOut: '2026-12-19',
        highlights: ['HIDDEN-SECRET-OFFER'],
        promoLabel: 'HIDDEN-SECRET-OFFER',
        active: false,
        createdAt: '2026-12-12T15:00:00.000Z',
      },
    ]),
  );
  const mod = (await import('../../functions/api/public/offers.ts')) as unknown as Record<string, RouteHandler>;
  const list = await mod.onRequestGet!({
    request: new Request('https://x/api/public/offers'),
    env,
    params: {},
  });
  assert.equal(list.status, 200);
  const listText = await list.text();
  const listBody = JSON.parse(listText) as { offers: Array<Record<string, unknown>> };
  const keys = walkKeys(listBody);
  assert.equal(keys.has('spentCents'), false);
  assert.equal(keys.has('dailyBudgetCents'), false);
  assert.equal(keys.has('guestEmail'), false);
  assert.equal(listText.includes(token), false);
  assert.equal(listText.includes(password), false);
  assert.equal(listText.includes('mel@example.com'), false);
  assert.equal(listText.includes('HIDDEN-SECRET-OFFER'), false);
  assert.equal(listText.includes('awaiting_ad_credentials'), false);
  assert.equal(listBody.offers.length, 1);

  const missing = await mod.onRequestGet!({
    request: new Request('https://x/api/public/offers?slug=missing'),
    env,
    params: {},
  });
  assert.equal(missing.status, 404);
  const missingText = await missing.text();
  assert.equal(missingText.includes('ONLY-THIS-OFFER'), false);
  assert.equal(missingText.includes(token), false);

  const one = await mod.onRequestGet!({
    request: new Request('https://x/api/public/offers?slug=public-safe'),
    env,
    params: {},
  });
  assert.equal(one.status, 200);
  const oneBody = (await one.json()) as { offer: { slug: string; promoLabel: string } };
  assert.equal(oneBody.offer.slug, 'public-safe');
  assert.equal(oneBody.offer.promoLabel, 'ONLY-THIS-OFFER');

  const options = await mod.onRequestOptions!({
    request: new Request('https://x/api/public/offers', { method: 'OPTIONS' }),
    env,
    params: {},
  });
  assert.equal(options.status, 204);
});

test('the autopilot route accepts a host cookie or the cron secret', async () => {
  const password = 'desk-password';
  const cron = 'cron-secret-value';
  const env = fakeEnv({ DASHBOARD_PASSWORD: password, CRON_SECRET: cron });
  const mod = (await import('../../functions/api/marketing/autopilot.ts')) as unknown as Record<string, RouteHandler>;
  const denied = await mod.onRequestGet!({
    request: new Request('https://x/api/marketing/autopilot'),
    env,
    params: {},
  });
  assert.equal(denied.status, 401);

  const cookie = `wpm_auth=${tokenFor(password)}`;
  const allowed = await mod.onRequestGet!({
    request: new Request('https://x/api/marketing/autopilot', { headers: { Cookie: cookie } }),
    env,
    params: {},
  });
  assert.equal(allowed.status, 200);
  const desk = (await allowed.json()) as { approvalGateRequired: boolean; policy: { approvalGateRequired: boolean } };
  assert.equal(desk.approvalGateRequired, false);
  assert.equal(desk.policy.approvalGateRequired, false);

  const saved = await mod.onRequestPut!({
    request: new Request('https://x/api/marketing/autopilot', {
      method: 'PUT',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        approvalGateRequired: true,
        monthlySpendCapCents: 12345,
        dailySpendCapCents: 500,
        autonomousMode: true,
      }),
    }),
    env,
    params: {},
  });
  assert.equal(saved.status, 200);
  const policyBody = (await saved.json()) as {
    approvalGateRequired: boolean;
    policy: { approvalGateRequired: boolean; monthlySpendCapCents: number; dailySpendCapCents: number };
  };
  assert.equal(policyBody.approvalGateRequired, false);
  assert.equal(policyBody.policy.approvalGateRequired, false);
  assert.equal(policyBody.policy.monthlySpendCapCents, 12345);
  assert.equal(policyBody.policy.dailySpendCapCents, 500);

  const cronTick = await mod.onRequestPost!({
    request: new Request('https://x/api/marketing/autopilot', {
      method: 'POST',
      headers: { Authorization: `Bearer ${cron}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'run_tick', asOf: '2026-12-12' }),
    }),
    env,
    params: {},
  });
  assert.equal(cronTick.status, 200);
  const cronBody = (await cronTick.json()) as { ok: boolean; approvalRequired: boolean };
  assert.equal(cronBody.ok, true);
  assert.equal(cronBody.approvalRequired, false);

  const wrong = await mod.onRequestPost!({
    request: new Request('https://x/api/marketing/autopilot', {
      method: 'POST',
      headers: { Authorization: 'Bearer wrong-secret', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'run_tick' }),
    }),
    env,
    params: {},
  });
  assert.equal(wrong.status, 401);

  const options = await mod.onRequestOptions!({
    request: new Request('https://x/api/marketing/autopilot', { method: 'OPTIONS' }),
    env,
    params: {},
  });
  assert.equal(options.status, 204);
});

test('the command center source names the autonomous desk', () => {
  const source = readFileSync(new URL('../components/MarketingGeniusDesk.tsx', import.meta.url), 'utf8');
  const required = [
    'AUTONOMOUS 24/7 — ZERO APPROVAL GATES',
    'marketing-genius-desk',
    'marketing-autonomous-status',
    'marketing-spend-month',
    'marketing-spend-day',
    'marketing-run-tick',
    'marketing-forecast-river',
    'marketing-forecast-ranch',
    'marketing-forecast-lindon',
    'marketing-sync-airbnb',
    'marketing-sync-vrbo',
    'marketing-sync-booking_com',
    'marketing-sync-direct',
    'marketing-event-radar',
    'marketing-gaps',
    'marketing-campaigns',
    'marketing-variant-winner',
    'marketing-feed',
    'marketing-launch-custom',
    'marketing-save-caps',
    'marketing-connector-status',
    'marketing-pause',
    'marketing-resume',
    'marketing-loading',
    'marketing-error',
    'var(--uml-',
    '/api/marketing/autopilot',
    'pause_campaign',
    'resume_campaign',
  ];
  for (const needle of required) assert.equal(source.includes(needle), true, needle);
  assert.equal(source.includes('bg-slate-950'), false);
  assert.match(source, /credentials:\s*'include'/);
});
