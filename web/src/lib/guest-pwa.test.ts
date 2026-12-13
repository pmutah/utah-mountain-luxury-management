import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { houseStay } from './house-stay.ts';
import { quietHoursSentence } from './house-rules.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  PROVO_RIVER_GAUGE,
  anniversaryWindow,
  buildAmenityRequests,
  buildButlerGreeting,
  buildCheckInSteps,
  buildDepartureSteps,
  buildHouseGuideCards,
  buildPwaManifestMeta,
  buildPwaQuickActions,
  canyonCamSummary,
  computeJourneyCompletionPct,
  conciergeCreditLine,
  controlsOpen,
  directRebookLine,
  explorePlaces,
  formatInstallPromptHint,
  gatedAccessCopy,
  guestSleeps,
  guestUnitScopeLabel,
  noraGuideReply,
  parseChecklist,
  parseKeepsake,
  resolveStayPhase,
  serializeKeepsake,
  sleepingChartLines,
  stayPhaseCountdown,
  stayPhaseEyebrow,
  stayPrefKey,
  withProposalDecision,
  type StayPhase,
} from './guest-pwa.ts';

const STAY = { checkIn: '2026-12-10', checkOut: '2026-12-14' };
const BANNED = /book now|instantly book|confirm booking|pay now|we will charge/i;
const PHONE = /\b801[-.\s]?\d{3}\b/;

test('the five stay phases follow the calendar, including a one-night stay', () => {
  assert.equal(resolveStayPhase({ asOf: '2026-12-09', ...STAY }), 'pre_arrival');
  assert.equal(resolveStayPhase({ asOf: '2026-12-10', ...STAY }), 'arrival_day');
  assert.equal(resolveStayPhase({ asOf: '2026-12-12', ...STAY }), 'in_stay');
  assert.equal(resolveStayPhase({ asOf: '2026-12-14', ...STAY }), 'checkout_day');
  assert.equal(resolveStayPhase({ asOf: '2026-12-15', ...STAY }), 'post_stay');
  assert.deepEqual(
    ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'].map((asOf) =>
      resolveStayPhase({ asOf, checkIn: '2026-12-10', checkOut: '2026-12-11' }),
    ),
    ['pre_arrival', 'arrival_day', 'checkout_day', 'post_stay'],
  );
  assert.equal(resolveStayPhase({ asOf: 'tomorrow', ...STAY }), 'pre_arrival');
  assert.equal(resolveStayPhase({ asOf: '2026-12-12', checkIn: '2026-12-14', checkOut: '2026-12-10' }), 'pre_arrival');
  const eyebrows = (['pre_arrival', 'arrival_day', 'in_stay', 'checkout_day', 'post_stay'] as StayPhase[]).map(stayPhaseEyebrow);
  assert.equal(new Set(eyebrows).size, 5);
});

test('the countdown uses the published check-in and checkout clocks', () => {
  const river = houseStay('river');
  const input = { ...STAY, house: 'river' as const };
  assert.equal(stayPhaseCountdown({ asOf: '2026-12-01', ...input }), `Check-in is in 9 nights, at ${river.checkIn}.`);
  assert.equal(stayPhaseCountdown({ asOf: '2026-12-09', ...input }), `Check-in is tomorrow at ${river.checkIn}.`);
  assert.equal(stayPhaseCountdown({ asOf: '2026-12-10', ...input }), `Check-in is today at ${river.checkIn}.`);
  assert.equal(stayPhaseCountdown({ asOf: '2026-12-12', ...input }), `Checkout is in 2 nights, at ${river.checkOut}.`);
  assert.equal(stayPhaseCountdown({ asOf: '2026-12-13', ...input }), `Checkout is tomorrow at ${river.checkOut}.`);
  assert.equal(stayPhaseCountdown({ asOf: '2026-12-14', ...input }), `Checkout is today at ${river.checkOut}.`);
  assert.match(stayPhaseCountdown({ asOf: '2026-12-15', ...input }), /ended/);
  assert.equal(stayPhaseCountdown({ asOf: 'bad', ...input }), '');
  assert.equal(PHONE.test(stayPhaseCountdown({ asOf: '2026-12-12', ...input })), false);
});

test('door codes and Wi-Fi stay hidden until the server unlocks them, and after checkout', () => {
  const secret = { doorCode: '4242', wifiName: 'CabinNet', wifiPassword: 'hunter2' };
  const locked = gatedAccessCopy({ phase: 'pre_arrival', unlocked: false, acknowledged: true, ...secret });
  assert.equal(locked.revealed, false);
  assert.equal(locked.doorCode, null);
  assert.equal(locked.wifiPassword, null);
  assert.equal(JSON.stringify(locked).includes('4242'), false);
  assert.equal(JSON.stringify(locked).includes('hunter2'), false);
  assert.equal(JSON.stringify(locked).includes('CabinNet'), false);

  const unread = gatedAccessCopy({ phase: 'arrival_day', unlocked: true, acknowledged: false, ...secret });
  assert.equal(unread.revealed, false);
  assert.equal(JSON.stringify(unread).includes('4242'), false);

  const agreement = gatedAccessCopy({ phase: 'in_stay', unlocked: true, acknowledged: true, agreementRead: false, ...secret });
  assert.equal(agreement.revealed, false);

  const open = gatedAccessCopy({ phase: 'in_stay', unlocked: true, acknowledged: true, ...secret });
  assert.equal(open.revealed, true);
  assert.equal(open.doorCode, '4242');
  assert.equal(open.wifiPassword, 'hunter2');

  const dayBefore = gatedAccessCopy({ phase: 'pre_arrival', unlocked: true, acknowledged: true, ...secret });
  assert.equal(dayBefore.revealed, true);
  assert.equal(controlsOpen('pre_arrival', true), false);

  const ended = gatedAccessCopy({ phase: 'post_stay', unlocked: true, acknowledged: true, ...secret });
  assert.equal(ended.revealed, false);
  assert.equal(JSON.stringify(ended).includes('4242'), false);
  assert.match(ended.lockedLine, /stay has ended/i);

  const phone = gatedAccessCopy({ phase: 'in_stay', unlocked: true, acknowledged: true, doorCode: '801-555-0199' });
  assert.equal(phone.doorCode, null);
});

test('check-in steps stay locked before the house opens them', () => {
  const before = buildCheckInSteps({
    house: 'river',
    phase: 'pre_arrival',
    etaChosen: false,
    rulesAcknowledged: false,
    quietAcknowledged: false,
    unlocked: false,
  });
  assert.equal(before.find((step) => step.id === 'access')?.state, 'locked');
  assert.equal(before.find((step) => step.id === 'quiet_hours')?.detail, quietHoursSentence('river'));
  assert.equal(before.find((step) => step.id === 'parking')?.detail, houseStay('river').parking);
  assert.equal(JSON.stringify(before).includes('4242'), false);
  assert.equal(PHONE.test(JSON.stringify(before)), false);

  const ready = buildCheckInSteps({
    house: 'river',
    phase: 'in_stay',
    etaChosen: true,
    rulesAcknowledged: true,
    quietAcknowledged: true,
    unlocked: true,
  });
  assert.equal(ready.find((step) => step.id === 'access')?.state, 'done');
  assert.match(ready.find((step) => step.id === 'access')?.detail ?? '', /does not repeat/i);
});

test('River wing labels and sleep counts come from the unit table', () => {
  const garage = RIVER_UNIT_DETAIL.find((unit) => unit.id === 'garage-suite');
  const main = RIVER_UNIT_DETAIL.find((unit) => unit.id === 'main-lodge');
  assert.ok(garage && main);
  assert.equal(guestUnitScopeLabel('river', undefined), 'The River House');
  assert.equal(guestUnitScopeLabel('river', []), 'The River House');
  assert.equal(guestUnitScopeLabel('river', ['garage-suite', 'recreation-wing', 'main-lodge']), 'The River House');
  assert.equal(guestUnitScopeLabel('river', ['not-a-wing']), 'The River House');
  assert.equal(guestUnitScopeLabel('river', ['garage-suite']), garage.name);
  assert.equal(guestUnitScopeLabel('river', ['main-lodge', 'garage-suite']), `${garage.name} and ${main.name}`);
  assert.equal(guestUnitScopeLabel('ranch', ['garage-suite']), 'The Ranch House');
  assert.equal(guestUnitScopeLabel('lindon', undefined), 'The Lindon House');
  assert.equal(guestSleeps('river', undefined), houseStay('river').sleeps);
  assert.equal(guestSleeps('river', ['garage-suite']), garage.sleeps);
  assert.equal(guestSleeps('river', ['main-lodge', 'garage-suite']), garage.sleeps + main.sleeps);
  assert.equal(guestSleeps('ranch', ['garage-suite']), houseStay('ranch').sleeps);
});

test('guide cards use published house facts and the booked wing only', () => {
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const titles = buildHouseGuideCards(house).map((card) => card.title);
    assert.equal(titles.includes('Fireplace'), true, house);
    assert.equal(titles.includes('Sauna'), false, house);
    assert.equal(titles.includes('EV chargers'), false, house);
    assert.equal(titles.includes('Game garage'), false, house);
    assert.equal(titles.includes('Dual kitchen'), false, house);
    assert.equal(titles.join(' ').includes('$'), false);
  }
  const ranch = buildHouseGuideCards('ranch');
  assert.equal(ranch.filter((card) => card.title === 'Hot tub').length, 1);
  assert.equal(buildHouseGuideCards('river').some((card) => card.title === 'Hot tub'), false);
  assert.equal(buildHouseGuideCards('lindon').some((card) => card.title === 'Hot tub'), false);

  const partial = buildHouseGuideCards('river', ['garage-suite']).map((card) => `${card.title} ${card.detail}`).join('\n');
  assert.match(partial, /River Garage Suite/);
  assert.match(partial, /Septic/);
  assert.doesNotMatch(partial, /Main Lodge/);
  assert.doesNotMatch(partial, /Recreation Wing/);
  assert.doesNotMatch(partial, /nine bedrooms/i);
  const wing = sleepingChartLines('river', ['recreation-wing']).join('\n');
  assert.match(wing, /River Recreation Wing/);
  assert.doesNotMatch(wing, /Nine bedrooms/);
  assert.match(sleepingChartLines('river').join('\n'), /Nine bedrooms/);
});

test('amenity requests follow the house guide and the phase', () => {
  const river = buildAmenityRequests({ house: 'river', phase: 'pre_arrival' });
  assert.equal(river.some((item) => item.id === 'hot_tub_preheat'), false);
  assert.equal(river.find((item) => item.id === 'early_arrival')?.available, true);
  assert.equal(river.find((item) => item.id === 'late_checkout')?.available, false);
  assert.equal(river.some((item) => item.id === 'firewood'), true);
  assert.equal(river.some((item) => item.id === 'extra_towels'), true);
  const ranch = buildAmenityRequests({ house: 'ranch', phase: 'arrival_day' });
  assert.equal(ranch.find((item) => item.id === 'hot_tub_preheat')?.available, true);
  const ended = buildAmenityRequests({ house: 'ranch', phase: 'post_stay' });
  assert.equal(ended.every((item) => item.available === false), true);
  assert.equal(BANNED.test(JSON.stringify(ranch)), false);
});

test('departure steps are the published checkout list', () => {
  assert.deepEqual(buildDepartureSteps('river').map((step) => step.label), [...houseStay('river').checkout]);
  assert.deepEqual(buildDepartureSteps('ranch').map((step) => step.label), [...houseStay('ranch').checkout]);
  assert.deepEqual(buildDepartureSteps('lindon').map((step) => step.label), [...houseStay('lindon').checkout]);
  assert.equal(PHONE.test(JSON.stringify(buildDepartureSteps('river'))), false);
});

test('journey completion is 40 points of check-in, 40 of departure, and 20 from the phase', () => {
  assert.equal(computeJourneyCompletionPct({ phase: 'pre_arrival', checkInDone: 0, checkInTotal: 6, departureDone: 0, departureTotal: 6 }), 0);
  assert.equal(computeJourneyCompletionPct({ phase: 'arrival_day', checkInDone: 6, checkInTotal: 6, departureDone: 0, departureTotal: 6 }), 45);
  assert.equal(computeJourneyCompletionPct({ phase: 'in_stay', checkInDone: 3, checkInTotal: 6, departureDone: 3, departureTotal: 6 }), 50);
  assert.equal(computeJourneyCompletionPct({ phase: 'checkout_day', checkInDone: 6, checkInTotal: 6, departureDone: 3, departureTotal: 6 }), 75);
  assert.equal(computeJourneyCompletionPct({ phase: 'post_stay', checkInDone: 6, checkInTotal: 6, departureDone: 6, departureTotal: 6 }), 100);
  assert.equal(computeJourneyCompletionPct({ phase: 'in_stay', checkInDone: 0, checkInTotal: 0, departureDone: 0, departureTotal: 0 }), 10);
  assert.equal(computeJourneyCompletionPct({ phase: 'post_stay', checkInDone: 9, checkInTotal: 3, departureDone: 9, departureTotal: 3 }), 100);
});

test('the install manifest is a stay-scoped standalone app without secrets', () => {
  const whole = buildPwaManifestMeta({ token: 'river stay', house: 'river' });
  assert.equal(whole.display, 'standalone');
  assert.equal(whole.background_color, '#07110f');
  assert.equal(whole.theme_color, '#07110f');
  assert.equal(whole.orientation, 'portrait-primary');
  assert.equal(whole.start_url, '/stay/river%20stay');
  assert.equal(whole.scope, whole.start_url);
  assert.equal(whole.short_name, 'River');
  assert.match(whole.name, /The River House/);
  assert.equal(whole.icons.length, 3);
  assert.equal(/door code|password|wifi/i.test(whole.description), false);
  const wing = buildPwaManifestMeta({ token: 'abc', house: 'river', units: ['garage-suite'] });
  assert.equal(wing.short_name, 'Garage');
  assert.match(wing.name, /River Garage Suite/);
  assert.equal(buildPwaManifestMeta({ token: 'abc', house: 'ranch' }).short_name, 'Ranch');
  assert.match(formatInstallPromptHint({ standalone: true, canPrompt: true, ios: true }), /already on your home screen/i);
  assert.match(formatInstallPromptHint({ standalone: false, canPrompt: true, ios: true }), /Safari/);
  assert.match(formatInstallPromptHint({ standalone: false, canPrompt: true, ios: false }), /Add this stay/);
  assert.match(formatInstallPromptHint({ standalone: false, canPrompt: false, ios: false }), /browser menu/);
});

test('Nora chips, replies, and rebooking stay inside the booked house', () => {
  const actions = buildPwaQuickActions({ house: 'river', phase: 'in_stay', unlocked: true });
  assert.deepEqual(
    actions.map((action) => action.label),
    [
      'Warm the living room to 70°',
      'Order groceries from Walmart',
      'Best dinner near Provo Canyon tonight',
      'Check Sundance snow conditions',
      'Something needs attention',
    ],
  );
  assert.equal(actions.every((action) => action.available), true);
  const early = buildPwaQuickActions({ house: 'river', phase: 'pre_arrival', unlocked: false });
  assert.equal(early.find((action) => action.id === 'warm-living-room')?.available, false);
  assert.equal(
    buildPwaQuickActions({ house: 'lindon', phase: 'in_stay', unlocked: true }).find((action) => action.id === 'dinner-nearby')?.label,
    'Best dinner near the house tonight',
  );
  assert.match(noraGuideReply({ prompt: 'Warm the living room to 70°', house: 'river', phase: 'pre_arrival', unlocked: false }), /locked/i);
  assert.match(noraGuideReply({ prompt: 'Best dinner near Provo Canyon tonight', house: 'river', phase: 'in_stay', unlocked: true }), /Tree Room/);
  assert.match(noraGuideReply({ prompt: 'Order groceries from Walmart', house: 'ranch', phase: 'in_stay', unlocked: true }), /Nothing is purchased/);
  assert.doesNotMatch(noraGuideReply({ prompt: 'door code 4242', house: 'river', phase: 'in_stay', unlocked: true }), /4242/);
  const note = directRebookLine('river', ['garage-suite'], '2026-12-10', '2026-12-14');
  assert.match(note, /River Garage Suite/);
  assert.match(note, /does not hold the dates/);
  assert.equal(BANNED.test(note), false);
  assert.equal(PHONE.test(note), false);
  assert.deepEqual(anniversaryWindow('2028-02-29', '2028-03-02'), { checkIn: '2029-02-28', checkOut: '2029-03-02' });
});

test('butler greetings follow the phase and drop a leaked phone or code', () => {
  const countdown = stayPhaseCountdown({ asOf: '2026-12-09', ...STAY, house: 'river' });
  const named = buildButlerGreeting({ guestName: 'Ada', house: 'river', phase: 'pre_arrival', countdown });
  assert.match(named, /^Ada, the stay at The River House is ahead/);
  assert.match(named, /not on this phone yet/);
  assert.match(buildButlerGreeting({ house: 'lindon', phase: 'in_stay', countdown: 'Checkout is in 2 nights, at 11:00 AM.' }), /^You are at The Lindon House/);
  assert.match(buildButlerGreeting({ house: 'ranch', phase: 'arrival_day', countdown: 'Check-in is today at 4:00 PM.', weatherLine: 'Clear and cold' }), /Clear and cold/);
  assert.equal(PHONE.test(buildButlerGreeting({ house: 'ranch', phase: 'arrival_day', countdown: 'Check-in is today at 4:00 PM.', weatherLine: 'Call 801-555-0199' })), false);
  const ended = buildButlerGreeting({ house: 'river', phase: 'post_stay', countdown: 'x', snowLine: 'door code 4242' });
  assert.doesNotMatch(ended, /4242/);
  assert.match(ended, /door code stays off/i);
  for (const phase of ['pre_arrival', 'arrival_day', 'in_stay', 'checkout_day', 'post_stay'] as StayPhase[]) {
    const line = buildButlerGreeting({ house: 'ranch', phase, countdown: 'Checkout is today at 11:00 AM.' });
    assert.equal(BANNED.test(line), false, phase);
    assert.equal(line.includes('$'), false, phase);
  }
});

test('orders, credit, keepsakes, and checklist storage do not invent a charge', () => {
  assert.match(conciergeCreditLine(null), /has not been posted/);
  assert.match(conciergeCreditLine(40), /Credit remaining: 40/);
  assert.equal(conciergeCreditLine(40).includes('$'), false);
  const decided = withProposalDecision(
    [{ id: 'local-walmart-groceries', vendor: 'Walmart', summary: 'Grocery proposal for this stay.', amountLabel: 'The desk names the amount', status: 'proposed' }],
    { 'local-walmart-groceries': 'confirmed' },
  );
  assert.equal(decided[0]?.status, 'confirmed');
  const leaked = withProposalDecision(
    [{ id: 'bad', vendor: 'Walmart', summary: 'Call 801-555-0199', amountLabel: '$40', status: 'proposed' }],
    {},
  );
  assert.equal(leaked.length, 0);
  const keepsake = parseKeepsake(serializeKeepsake({ highlights: 'The porch at dusk', privateNote: 'door code 4242', publicNote: 'Call 801-555-0199', stars: 5 }));
  assert.equal(keepsake.highlights, 'The porch at dusk');
  assert.equal(keepsake.privateNote, '');
  assert.equal(keepsake.publicNote, '');
  assert.equal(keepsake.stars, 5);
  assert.deepEqual(parseChecklist('[true, false, "no"]', 3), [true, false, false]);
  assert.equal(stayPrefKey('stay/token', 'checkout'), 'uml-guest-pwa:checkout:staytoken');
  assert.equal(stayPrefKey('', 'eta'), '');
});

test('canyon places and road cameras stay on the published lists', () => {
  assert.equal(PROVO_RIVER_GAUGE, '10163000');
  const outfitters = explorePlaces('river', 'outfitters');
  assert.equal(outfitters.some((place) => /tubing|raft/i.test(`${place.name} ${place.note}`)), true);
  assert.equal(explorePlaces('lindon', 'family').some((place) => place.name === 'BYU campus'), true);
  const riverCams = canyonCamSummary('river');
  assert.equal(riverCams.some((group) => group.cams.some((cam) => cam.key === 'vivian')), true);
  assert.equal(riverCams.every((group) => group.cams.every((cam) => cam.href.startsWith('https://udottraffic.utah.gov/'))), true);
  const ranchCams = canyonCamSummary('ranch');
  assert.equal(ranchCams.every((group) => group.blurb === 'Utah DOT cameras on this road.'), true);
  assert.equal(ranchCams.every((group) => group.cams.every((cam) => cam.note === '')), true);
});

test('the shell source is a five-tab PWA that honors both themes and the unlock gate', () => {
  const root = process.cwd();
  const lib = readFileSync(join(root, 'src/lib/guest-pwa.ts'), 'utf8');
  const shell = readFileSync(join(root, 'src/components/GuestStayPwaShell.tsx'), 'utf8');
  const source = `${lib}\n${shell}`;
  assert.equal(BANNED.test(source), false);
  assert.equal(PHONE.test(source), false);
  assert.match(shell, /html\[data-theme="snow"\]/);
  assert.match(shell, /#07110f/);
  assert.match(shell, /#d4b56a/);
  assert.match(shell, /#3d8f8a/);
  assert.match(shell, /env\(safe-area-inset-bottom\)/);
  assert.match(shell, /prefers-reduced-motion/);
  assert.match(shell, /44px/);
  assert.match(shell, /beforeinstallprompt/);
  assert.match(shell, /navigator\.onLine/);
  assert.match(shell, /guest-pwa-nav-\$\{item\.id\}/);
  for (const id of ['arrival', 'house', 'nora', 'explore', 'departure']) {
    assert.match(lib, new RegExp(`id: '${id}'`));
  }
  for (const bot of [
    'guest-stay-pwa',
    'guest-pwa-install',
    'guest-pwa-offline',
    'guest-pwa-door-locked',
    'guest-pwa-door',
    'guest-pwa-wifi',
    'guest-pwa-orders',
    'guest-pwa-credit',
    'guest-pwa-weather',
    'guest-pwa-snow',
    'guest-pwa-river',
    'guest-pwa-udot',
    'guest-pwa-checkout',
    'guest-pwa-feedback',
    'guest-pwa-rebook',
    'guest-pwa-smart-locked',
    'guest-pwa-nora-input',
    'guest-pwa-order-confirm-',
    'guest-pwa-order-decline-',
  ]) {
    assert.equal(shell.includes(bot), true, bot);
  }
  assert.match(shell, /if \(!access\.revealed\)/);
  assert.doesNotMatch(shell, /doorCode\s*[:=]\s*['"]\d/);
  assert.match(shell, /data-themes="alpine-pine fresh-snow"/);
});
