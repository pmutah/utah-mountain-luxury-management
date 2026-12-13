/**
 * Owner Master Control and the three-sided booking cascade.
 * Run from web/: npx tsx --test src/lib/master-control.test.ts
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { signSession } from '../../functions/_lib/email-session.ts';
import { onRequestGet, onRequestOptions, onRequestPost } from '../../functions/api/platform/synergy.ts';
import {
  SYNERGY_EVENTS_KEY,
  emitBookingSynergy,
  getThreeSidedSynergyState,
  replaySynergyEvent,
} from '../../functions/_lib/platform/synergy-bus.ts';
import {
  BOOKING_CHANNELS,
  GOVERNANCE_API_PATH,
  MARKETING_SKILLS,
  MASTER_WORKSPACES,
  NORA_PHASES,
  PORTFOLIO,
  RIVER_WING_SCOPES,
  SYNERGY_API_PATH,
  WING_LABELS,
  bookingInputFromBody,
  buildBookingCascadePlan,
  isBlockedKey,
  scopeSynergyState,
  summarizeThreeSidedHealth,
  type BookingCascadePlan,
  type BookingSynergyInput,
  type RiverWingScope,
} from './master-control.ts';

const PHONE = '801-555-0199';
const DOOR = '482191';
const WIFI = 'CanyonPine!9';
const API_TOKEN = 'sk_live_should_never_appear';
const SECRETS = [PHONE, DOOR, WIFI, API_TOKEN];

const RIVER: BookingSynergyInput = {
  bookingId: 'river-main-1',
  propertyId: 'river',
  unitScope: 'main',
  channel: 'direct',
  checkIn: '2026-12-20',
  checkOut: '2026-12-23',
  guestLabel: 'Avery',
  guestPhone: PHONE,
  doorCode: DOOR,
  wifiPassword: WIFI,
  apiToken: API_TOKEN,
  offerSlug: 'canyon-week',
  campaignId: 'winter-direct',
  payoutCents: 180000,
  stayToken: 'staytok1',
  preferences: ['oat milk', PHONE],
  trigger: 'direct_booking',
};

function fakeKv(store: Map<string, string>) {
  return {
    async get(key: string) {
      return store.get(key) ?? null;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function envFor(store: Map<string, string>, extra: Record<string, string> = {}) {
  return {
    ...extra,
    SETTINGS: fakeKv(store),
  };
}

function passwordCookie(password: string): string {
  return `wpm_auth=${btoa(`wpm:${password}`).replace(/=+$/, '')}`;
}

function keysOf(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) keysOf(item, found);
    return found;
  }
  if (!value || typeof value !== 'object') return found;
  for (const [key, item] of Object.entries(value)) {
    found.add(key);
    keysOf(item, found);
  }
  return found;
}

function assertClean(value: unknown) {
  const blob = JSON.stringify(value);
  for (const secret of SECRETS) assert.equal(blob.includes(secret), false, secret);
  for (const key of keysOf(value)) assert.equal(isBlockedKey(key), false, key);
}

function step<T extends BookingCascadePlan['steps'][number]['id']>(plan: BookingCascadePlan, id: T) {
  const found = plan.steps.find((item) => item.id === id);
  assert.ok(found, id);
  return found as Extract<BookingCascadePlan['steps'][number], { id: T }>;
}

test('ten executive workspaces, four channels, nine marketing skills, and the partner split', () => {
  assert.deepEqual(MASTER_WORKSPACES.map((workspace) => workspace.id), [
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
  ]);
  assert.equal(new Set(MASTER_WORKSPACES.map((workspace) => workspace.bot)).size, 10);
  assert.equal(MASTER_WORKSPACES[0]?.bot, 'master-nav-command');
  assert.equal(MASTER_WORKSPACES[9]?.bot, 'master-nav-governance');
  assert.deepEqual(BOOKING_CHANNELS, ['airbnb', 'vrbo', 'booking_com', 'direct']);
  assert.equal(MARKETING_SKILLS.length, 9);
  assert.equal(MARKETING_SKILLS[0]?.id, 'vacancy-gap');
  assert.equal(PORTFOLIO.find((house) => house.id === 'lindon')?.split, '100% Brandon');
  assert.match(PORTFOLIO.find((house) => house.id === 'river')?.split ?? '', /50\/50 after a 20% management fee to Brandon/);
  assert.match(PORTFOLIO.find((house) => house.id === 'ranch')?.split ?? '', /50\/50 after a 20% management fee to Brandon/);
  assert.deepEqual(RIVER_WING_SCOPES, ['whole', 'main', 'rec', 'garage']);
  assert.equal(SYNERGY_API_PATH, '/api/platform/synergy');
  assert.equal(GOVERNANCE_API_PATH, '/api/muse/governance');
});

test('a River main booking runs five steps on that wing only and keeps secrets off the plan', () => {
  const built = buildBookingCascadePlan(RIVER);
  assert.equal(built.ok, true);
  if (!built.ok) return;
  const { plan } = built;
  assert.deepEqual(plan.steps.map((item) => item.step), [1, 2, 3, 4, 5]);
  assert.deepEqual(plan.steps.map((item) => item.id), [
    'management_alert',
    'guest_pwa_activation',
    'nora_anticipation',
    'smart_home_readiness',
    'marketing_attribution',
  ]);
  assert.equal(plan.nights, 3);
  assert.equal(plan.guestLabel, 'Avery');
  assert.equal(plan.unitScope, 'main');

  const guest = step(plan, 'guest_pwa_activation');
  assert.equal(guest.portalPath, '/stay/staytok1');
  assert.deepEqual(guest.checklist.map((item) => item.phase), [...NORA_PHASES]);

  const nora = step(plan, 'nora_anticipation');
  assert.deepEqual(nora.phases.map((item) => item.phase), [...NORA_PHASES]);
  assert.deepEqual(nora.preferences, ['oat milk']);
  assert.equal(nora.activePhase, 'pre_arrival');

  const home = step(plan, 'smart_home_readiness');
  assert.equal(home.propertyId, 'river');
  assert.equal(home.unitScope, 'main');
  assert.deepEqual(home.wings, ['main']);
  assert.ok(home.tasks.every((task) => task.unitScope === 'main'));
  assert.equal(JSON.stringify(home).includes('garage'), false);
  assert.equal(JSON.stringify(home).includes('"rec"'), false);
  assert.equal(home.tasks.some((task) => /spa/i.test(task.task)), false);

  const marketing = step(plan, 'marketing_attribution');
  assert.deepEqual(marketing.bookedDates, ['2026-12-20', '2026-12-21', '2026-12-22']);
  assert.deepEqual(marketing.removedFromVacancyAds, marketing.bookedDates);
  assert.equal(marketing.offerSlug, 'canyon-week');
  assert.equal(marketing.countsAsBooking, true);
  assert.deepEqual(marketing.skills, ['vacancy-gap', 'offer-attribution']);
  assertClean(plan);
});

test('River whole covers every wing and the spa, and a single wing never borrows another', () => {
  const whole = buildBookingCascadePlan({ ...RIVER, bookingId: 'river-whole', unitScope: 'whole' });
  assert.equal(whole.ok, true);
  if (!whole.ok) return;
  const wholeHome = step(whole.plan, 'smart_home_readiness');
  assert.deepEqual(wholeHome.wings, ['whole', 'main', 'rec', 'garage']);
  assert.equal(wholeHome.tasks.some((task) => task.unitScope === 'rec' && /spa/i.test(task.task)), true);

  for (const wing of ['main', 'rec', 'garage'] as const) {
    const built = buildBookingCascadePlan({ ...RIVER, bookingId: `river-${wing}`, unitScope: wing });
    assert.equal(built.ok, true);
    if (!built.ok) return;
    const home = step(built.plan, 'smart_home_readiness');
    assert.deepEqual(home.wings, [wing]);
    assert.ok(home.tasks.every((task) => task.unitScope === wing));
  }

  const garage = buildBookingCascadePlan({ ...RIVER, bookingId: 'river-garage', unitScope: 'garage' });
  assert.equal(garage.ok, true);
  if (!garage.ok) return;
  assert.equal(step(garage.plan, 'smart_home_readiness').tasks.some((task) => /spa/i.test(task.task)), false);
});

test('River wing scope is required, and Ranch cannot take a River wing', () => {
  const missing = buildBookingCascadePlan({ ...RIVER, unitScope: undefined });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.match(missing.error, /whole, main, rec, or garage/);

  const east = buildBookingCascadePlan({ ...RIVER, unitScope: 'east' });
  assert.equal(east.ok, false);

  const ranchWing = buildBookingCascadePlan({
    ...RIVER,
    bookingId: 'ranch-1',
    propertyId: 'ranch',
    unitScope: 'garage',
  });
  assert.equal(ranchWing.ok, false);
  if (!ranchWing.ok) assert.match(ranchWing.error, /River House/);

  const ranch = buildBookingCascadePlan({
    ...RIVER,
    bookingId: 'ranch-1',
    propertyId: 'ranch',
    unitScope: 'whole',
    channel: 'airbnb',
  });
  assert.equal(ranch.ok, true);
  if (!ranch.ok) return;
  assert.equal(ranch.plan.unitScope, 'whole');
  assert.deepEqual(step(ranch.plan, 'smart_home_readiness').wings, ['whole']);
  assertClean(ranch.plan);
});

test('Booking.com aliases normalize, and a hold still removes vacancy nights', () => {
  const parsed = bookingInputFromBody({
    action: 'dispatch',
    bookingId: 'hold-1',
    propertyId: 'lindon',
    channel: 'Booking.com',
    checkIn: '2026-12-20',
    checkOut: '2026-12-22',
    trigger: 'direct_hold',
    guestPhone: PHONE,
  });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const built = buildBookingCascadePlan(parsed.input);
  assert.equal(built.ok, true);
  if (!built.ok) return;
  assert.equal(built.plan.channel, 'booking_com');
  assert.equal(step(built.plan, 'management_alert').hold, true);
  assert.equal(step(built.plan, 'marketing_attribution').countsAsBooking, true);
  assert.equal(step(built.plan, 'guest_pwa_activation').portalPath, '/stay/pending');
  assertClean(built.plan);
});

test('three-sided health names each side and raises Nora escalations', () => {
  const waiting = summarizeThreeSidedHealth({
    governanceReadable: true,
    governanceVersion: 4,
    activeStays: 0,
    guestActivations: 0,
    noraEscalations: 0,
  });
  assert.equal(waiting.sync, 'catching_up');
  assert.equal(waiting.sides.publicSite.id, 'side3');
  assert.equal(waiting.sides.masterControl.id, 'side1');
  assert.equal(waiting.sides.guestPwa.id, 'side2');
  assert.equal(waiting.sides.publicSite.status, 'live');
  assert.equal(waiting.sides.guestPwa.status, 'syncing');
  assert.match(waiting.headline, /guest app is waiting/);

  const synced = summarizeThreeSidedHealth({
    governanceReadable: true,
    governanceVersion: 4,
    activeStays: 2,
    guestActivations: 1,
    noraEscalations: 0,
  });
  assert.equal(synced.sync, 'synchronized');
  assert.equal(synced.sides.guestPwa.status, 'live');

  const attention = summarizeThreeSidedHealth({
    governanceReadable: true,
    governanceVersion: 4,
    activeStays: 1,
    guestActivations: 1,
    noraEscalations: 2,
  });
  assert.equal(attention.sync, 'attention');
  assert.equal(attention.sides.masterControl.status, 'attention');
  assert.match(attention.headline, /2 escalations/);
});

test('the bus stores one cascade, hides secrets, and does not count a replay twice', async () => {
  const store = new Map<string, string>();
  const env = envFor(store);
  const emitted = await emitBookingSynergy(env, { ...RIVER, unitScope: 'rec' });
  assert.equal(emitted.ok, true);
  if (!emitted.ok) return;
  assert.equal(store.has(SYNERGY_EVENTS_KEY), true);
  assert.equal(emitted.event.plan.unitScope, 'rec');
  assert.deepEqual(emitted.event.plan.steps[3].wings, ['rec']);
  assertClean(JSON.parse(store.get(SYNERGY_EVENTS_KEY) ?? '{}'));

  const before = await getThreeSidedSynergyState(env, new Date('2026-12-12T18:00:00-07:00'));
  assert.equal(before.marketing.attributedBookings, 1);
  assert.equal(before.houses.river?.readinessJobs, 1);
  assert.ok((before.houses.river?.activeStays ?? 0) >= 1);
  assert.ok(before.bookings.bookedAheadCents > 0);
  assert.equal(before.storefront.governanceVersion >= 1, true);
  assert.equal(JSON.stringify(before).includes('Melanie'), false);
  assert.equal(JSON.stringify(before).includes('Larisch'), false);
  assertClean(before);
  assert.equal(before.recentEvents[0]?.unitScope, 'rec');
  assert.equal(before.recentEvents[0]?.portalPath, '/stay/staytok1');

  const replay = await replaySynergyEvent(env, emitted.event.id);
  assert.equal(replay.ok, true);
  const after = await getThreeSidedSynergyState(env, new Date('2026-12-12T18:00:00-07:00'));
  assert.equal(after.marketing.attributedBookings, 1);
  assert.equal(after.recentEvents[0]?.trigger, 'replay');
  assertClean(after);

  const phase = await emitBookingSynergy(env, {
    ...RIVER,
    bookingId: 'river-phase',
    unitScope: 'garage',
    trigger: 'stay_lifecycle',
    phase: 'arrival_day',
  });
  assert.equal(phase.ok, true);
  if (!phase.ok) return;
  assert.equal(phase.event.kind, 'stay_lifecycle');
  assert.equal(phase.event.plan.steps[2].activePhase, 'arrival_day');
  assert.deepEqual(phase.event.plan.steps[2].phases.map((item) => item.phase), [...NORA_PHASES]);
  assert.equal(phase.event.plan.steps[3].unitScope, 'garage');
  assert.equal(phase.event.plan.steps[4].countsAsBooking, false);
  const scoped = scopeSynergyState(after, ['ranch', 'river']);
  assert.equal(scoped.houses.lindon, undefined);
  assert.ok(scoped.houses.river);
});

test('an owner login omits Lindon, and a bad River wing writes nothing', async () => {
  const store = new Map<string, string>();
  const env = envFor(store);
  const lindon = await emitBookingSynergy(env, {
    bookingId: 'lindon-secret-stay',
    propertyId: 'lindon',
    channel: 'vrbo',
    checkIn: '2026-12-20',
    checkOut: '2026-12-22',
    guestLabel: 'Pat',
    guestPhone: PHONE,
    doorCode: DOOR,
    trigger: 'host_accept',
  });
  assert.equal(lindon.ok, true);
  const full = await getThreeSidedSynergyState(env, new Date('2026-12-12T18:00:00-07:00'));
  assert.ok(full.houses.lindon);
  assert.equal(full.houses.lindon?.attributedBookings, 1);
  const ownerView = scopeSynergyState(full, ['ranch', 'river']);
  assert.equal(ownerView.houses.lindon, undefined);
  assert.equal(JSON.stringify(ownerView).includes('lindon-secret-stay'), false);
  assert.equal(ownerView.marketing.attributedBookings, 0);
  assertClean(ownerView);

  const refused = await emitBookingSynergy(env, { ...RIVER, bookingId: 'no-wing', unitScope: undefined });
  assert.equal(refused.ok, false);
  const saved = JSON.parse(store.get(SYNERGY_EVENTS_KEY) ?? '{"events":[]}') as { events: { plan: { bookingId: string } }[] };
  assert.equal(saved.events.some((event) => event.plan.bookingId === 'no-wing'), false);
});

test('/api/platform/synergy stays closed without a host and refuses a read-only write', async (t) => {
  // Melanie's River stay checks out on December 13. Freeze that night in house.
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-12T19:00:00Z') });
  const store = new Map<string, string>();
  const open = await onRequestGet({
    request: new Request('https://wilhite-portfolio.pages.dev/api/platform/synergy'),
    env: envFor(store),
  });
  assert.equal(open.status, 401);
  const openBody = await open.json() as { code?: string };
  assert.equal(openBody.code, 'not-configured');

  const authed = await onRequestGet({
    request: new Request('https://wilhite-portfolio.pages.dev/api/platform/synergy', {
      headers: { Cookie: passwordCookie('secret') },
    }),
    env: envFor(store, { DASHBOARD_PASSWORD: 'secret' }),
  });
  assert.equal(authed.status, 200);
  const pulse = await authed.json() as { ok?: boolean; houses?: { river?: { activeStays?: number } }; health?: { sides?: { publicSite?: { id?: string } } } };
  assert.equal(pulse.ok, true);
  assert.equal(pulse.health?.sides?.publicSite?.id, 'side3');
  assert.ok((pulse.houses?.river?.activeStays ?? 0) >= 1);
  assert.equal(JSON.stringify(pulse).includes('Melanie'), false);

  const muse = await onRequestGet({
    request: new Request('https://wilhite-portfolio.pages.dev/api/platform/synergy', {
      headers: { Authorization: 'Bearer muse-test-secret' },
    }),
    env: envFor(store, { MUSE_BOT_SECRET: 'muse-test-secret' }),
  });
  assert.equal(muse.status, 200);

  const anonymousPost = await onRequestPost({
    request: new Request('https://wilhite-portfolio.pages.dev/api/platform/synergy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'dispatch', ...RIVER }),
    }),
    env: envFor(store, { DASHBOARD_PASSWORD: 'secret' }),
  });
  assert.equal(anonymousPost.status, 401);

  const badWing = await onRequestPost({
    request: new Request('https://wilhite-portfolio.pages.dev/api/platform/synergy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: passwordCookie('secret') },
      body: JSON.stringify({ action: 'dispatch', ...RIVER, unitScope: 'east', bookingId: 'bad-wing' }),
    }),
    env: envFor(store, { DASHBOARD_PASSWORD: 'secret' }),
  });
  assert.equal(badWing.status, 400);

  const posted = await onRequestPost({
    request: new Request('https://wilhite-portfolio.pages.dev/api/platform/synergy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: passwordCookie('secret') },
      body: JSON.stringify({ action: 'dispatch', ...RIVER, bookingId: 'api-river', unitScope: 'main' }),
    }),
    env: envFor(store, { DASHBOARD_PASSWORD: 'secret' }),
  });
  assert.equal(posted.status, 200);
  const postedBody = await posted.json() as { event?: { unitScope?: string; portalPath?: string }; plan?: { steps?: unknown[] } };
  assert.equal(postedBody.event?.unitScope, 'main');
  assert.equal(postedBody.plan?.steps?.length, 5);
  assertClean(postedBody);

  const ownerEnv = envFor(store, {
    DASHBOARD_PASSWORD: 'secret',
    SESSION_SECRET: 'session-secret-16',
    ALLOWED_EMAILS: 'todd@example.com',
    ROLE_EMAILS: 'owner=todd@example.com',
  });
  const ownerCookie = signSession('todd@example.com', 'session-secret-16');
  const ownerWrite = await onRequestPost({
    request: new Request('https://wilhite-portfolio.pages.dev/api/platform/synergy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `wpm_auth=${ownerCookie}`,
      },
      body: JSON.stringify({ action: 'dispatch', ...RIVER, bookingId: 'owner-write', propertyId: 'ranch', unitScope: 'whole' }),
    }),
    env: ownerEnv,
  });
  assert.equal(ownerWrite.status, 403);
  const ownerBody = await ownerWrite.json() as { code?: string };
  assert.equal(ownerBody.code, 'read-only');

  const ownerRead = await onRequestGet({
    request: new Request('https://wilhite-portfolio.pages.dev/api/platform/synergy', {
      headers: { Cookie: `wpm_auth=${ownerCookie}` },
    }),
    env: ownerEnv,
  });
  assert.equal(ownerRead.status, 200);
  const ownerPulse = await ownerRead.json() as { houses?: Record<string, unknown> };
  assert.equal(ownerPulse.houses?.lindon, undefined);
  assert.equal(JSON.stringify(ownerPulse).includes(PHONE), false);

  const options = await onRequestOptions({
    request: new Request('https://wilhite-portfolio.pages.dev/api/platform/synergy', { method: 'OPTIONS' }),
    env: envFor(store),
  });
  assert.equal(options.status, 204);

  const route = readFileSync(new URL('../../functions/api/platform/synergy.ts', import.meta.url), 'utf8');
  assert.match(route, /hostOnly\(/);
  assert.match(route, /hostDenied\(/);
  assert.match(route, /refuseReadOnly\(/);
  assert.match(route, /readJsonBody/);
  assert.match(route, /corsJson/);

  const ui = readFileSync(new URL('../components/MasterCommandCenter.tsx', import.meta.url), 'utf8');
  assert.match(ui, /data-bot="master-command-center"/);
  assert.match(ui, /data-bot="master-synergy-pulse"/);
  assert.match(ui, /bot="master-side-public"/);
  assert.match(ui, /bot="master-side-control"/);
  assert.match(ui, /bot="master-side-guest"/);
  assert.match(ui, /data-bot=\{bot\}/);
  assert.match(ui, /data-bot=\{item\.bot\}/);
  assert.match(ui, /GOVERNANCE_API_PATH/);
  assert.match(ui, /SYNERGY_API_PATH/);
  assert.match(ui, /data-bot="master-gov-deploy"/);
  assert.match(ui, /data-bot="master-cascade-dispatch"/);
  assert.match(ui, /SmartHomeDesk\?:/);
  assert.match(ui, /MarketingGeniusDesk\?:/);
  assert.match(ui, /MarketingSkillsConsole\?:/);
  assert.match(ui, /ConciergeBudgetDesk\?:/);
  assert.match(ui, /AgentMeshDesk\?:/);
  assert.match(ui, /IntegrationsHub\?:/);
  assert.match(ui, /MASTER_WORKSPACES\.map/);
});

test('wing labels stay the house language the smart-home desk already uses', () => {
  const labels: Record<RiverWingScope, string> = {
    whole: 'Whole house',
    main: 'Main Lodge',
    rec: 'Rec Wing',
    garage: 'Garage Suite',
  };
  assert.deepEqual(WING_LABELS, labels);
});
