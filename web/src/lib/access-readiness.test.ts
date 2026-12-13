import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { houseProfile } from './house-catalog.ts';
import { houseRules } from './house-rules.ts';
import { addDays } from './market/dates.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  ACCESS_READINESS_STORAGE_KEY,
  ACCESS_WINDOW_DAYS,
  accessCitations,
  accessTextIsClean,
  buildAccessAudit,
  emptyAccessLog,
  isConfirmedArrival,
  isOwnerStepId,
  loadAccessLog,
  parseAccessLog,
  projectAccessAudit,
  riverWingBooking,
  saveAccessLog,
  withAccessStep,
  type AccessArrival,
  type AccessLog,
  type AccessStay,
  type KeyValueStore,
  type OwnerStepId,
} from './access-readiness.ts';

const LIB_PATH = fileURLToPath(new URL('./access-readiness.ts', import.meta.url));
const UI_PATH = fileURLToPath(new URL('../components/AccessReadinessDesk.tsx', import.meta.url));

const TODAY = '2026-12-12';
const TOMORROW = addDays(TODAY, 1);
const DAY2 = addDays(TODAY, 2);
const THROUGH = addDays(TODAY, ACCESS_WINDOW_DAYS);
const PAST = addDays(TODAY, -1);

function memory(initial?: string): KeyValueStore & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(ACCESS_READINESS_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(ACCESS_READINESS_STORAGE_KEY) ?? null;
    },
  };
}

function res(overrides: Record<string, unknown> = {}): AccessStay {
  const checkIn = typeof overrides.checkIn === 'string' ? overrides.checkIn : DAY2;
  return {
    id: 'stay',
    guestName: 'Ada',
    propertyId: 'ranch',
    checkIn,
    checkOut: addDays(checkIn, 3),
    status: 'confirmed',
    ...overrides,
  } as AccessStay;
}

function fixture(): AccessStay[] {
  return [
    res({ id: 'river-today', guestName: 'Canyon Guest', propertyId: 'river', checkIn: TODAY }),
    res({
      id: 'ranch-ready',
      guestName: 'Mary Ann',
      propertyId: 'ranch',
      checkIn: TOMORROW,
      surveyToken: 'ranchlink1',
    }),
    res({ id: 'lindon-soon', guestName: 'LINDON-ONLY-GUEST', propertyId: 'lindon', checkIn: TOMORROW }),
    res({ id: 'ranch-blank', guestName: 'Open Guest', checkIn: DAY2, status: undefined }),
    res({ id: 'ranch-edge', guestName: 'Edge Guest', checkIn: THROUGH, surveyToken: 'abc' }),
    res({ id: 'ranch-late', guestName: 'Late Guest', checkIn: addDays(TODAY, 15) }),
    res({ id: 'river-past', guestName: 'Past Guest', propertyId: 'river', checkIn: PAST }),
    res({ id: 'ranch-cancel', guestName: 'Cancelled Guest', checkIn: TOMORROW, status: 'cancelled' }),
    res({ id: 'ranch-block', guestName: 'Blocked Guest', checkIn: TODAY, status: ' Blocked ' }),
    res({ id: 'ranch-decline', guestName: 'Declined Guest', checkIn: DAY2, status: 'DECLINED' }),
    res({ id: 'ranch-pending', guestName: 'Pending Guest', checkIn: DAY2, status: 'pending' }),
    res({ id: 'ranch-inquiry', guestName: 'Inquiry Guest', checkIn: TOMORROW, status: 'inquiry' }),
    res({ id: 'ranch-us', guestName: 'Canceled Guest', checkIn: TOMORROW, status: 'Canceled' }),
    res({ id: 'cabin-1', guestName: 'Cabin Guest', propertyId: 'cabin', checkIn: TOMORROW }),
    res({ id: 'ranch-zero', guestName: 'Zero Guest', checkIn: DAY2, checkOut: DAY2 }),
    res({ id: 'ranch-back', guestName: 'Back Guest', checkIn: DAY2, checkOut: TODAY }),
    res({ id: 'river-bad', guestName: 'Bad Date', propertyId: 'river', checkIn: '2026-02-31' }),
  ];
}

function ids(audit: { arrivals: AccessArrival[] }): string[] {
  return audit.arrivals.map((row) => row.stayId);
}

function row(audit: { arrivals: AccessArrival[] }, stayId: string): AccessArrival {
  const found = audit.arrivals.find((item) => item.stayId === stayId);
  assert.ok(found, stayId);
  return found;
}

function step(arrival: AccessArrival, stepId: string) {
  return arrival.steps.find((item) => item.id === stepId);
}

function stepIds(arrival: AccessArrival): string[] {
  return arrival.steps.map((item) => item.id);
}

function markAll(log: AccessLog, arrival: AccessArrival): AccessLog {
  let next = log;
  for (const item of arrival.steps) {
    if (!isOwnerStepId(item.id)) continue;
    next = withAccessStep(next, { stayId: arrival.stayId, house: arrival.house, stepId: item.id, done: true });
  }
  return next;
}

function unitName(id: string): string {
  const unit = RIVER_UNIT_DETAIL.find((item) => item.id === id);
  assert.ok(unit, id);
  return unit.name;
}

function publishedItem(house: 'river' | 'ranch' | 'lindon', pattern: RegExp): string {
  const found = houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .find((item) => pattern.test(item));
  assert.ok(found, `${house} ${pattern}`);
  return found;
}

const ABSENT = [
  'ranch-late',
  'river-past',
  'ranch-cancel',
  'ranch-block',
  'ranch-decline',
  'ranch-pending',
  'ranch-inquiry',
  'ranch-us',
  'cabin-1',
  'ranch-zero',
  'ranch-back',
  'river-bad',
];

test('confirmed check-ins in the next 14 days stay, and the rest drop', () => {
  assert.equal(isConfirmedArrival(undefined), true);
  assert.equal(isConfirmedArrival(''), true);
  assert.equal(isConfirmedArrival('confirmed'), true);
  assert.equal(isConfirmedArrival('cancelled'), false);
  assert.equal(isConfirmedArrival('Canceled'), false);
  assert.equal(isConfirmedArrival('blocked'), false);
  assert.equal(isConfirmedArrival('declined'), false);

  const audit = buildAccessAudit({ reservations: fixture(), todayIso: TODAY });
  assert.equal(audit.todayIso, TODAY);
  assert.equal(audit.throughIso, THROUGH);
  assert.equal(audit.windowDays, 14);
  assert.equal(THROUGH, addDays(TODAY, 14));
  assert.deepEqual(ids(audit), ['river-today', 'ranch-ready', 'lindon-soon', 'ranch-blank', 'ranch-edge']);
  for (const id of ABSENT) assert.equal(ids(audit).includes(id), false, id);
  assert.equal(row(audit, 'ranch-edge').checkIn, THROUGH);
  assert.equal(row(audit, 'ranch-blank').guestLabel, 'Open Guest');
  assert.equal(step(row(audit, 'ranch-edge'), 'stay-link')?.done, false);
  assert.equal(step(row(audit, 'ranch-ready'), 'stay-link')?.done, true);
  assert.equal(step(row(audit, 'ranch-ready'), 'stay-link')?.detail, 'A unique stay link is on this booking.');

  const unread = buildAccessAudit({ reservations: fixture(), todayIso: '2026-13-40' });
  assert.equal(unread.arrivals.length, 0);
  assert.match(unread.summary, /could not be read/);
  assert.equal(accessTextIsClean(unread.summary), true);
});

test('today and tomorrow stay urgent until every step is verified', () => {
  const open = buildAccessAudit({ reservations: fixture(), todayIso: TODAY });
  assert.deepEqual(open.counts, { arrivals: 5, ready: 0, attention24h: 3, pending: 2 });
  assert.deepEqual(
    open.alerts.map((item) => item.stayId),
    ['river-today', 'ranch-ready', 'lindon-soon'],
  );
  for (const id of ['river-today', 'ranch-ready', 'lindon-soon']) {
    assert.equal(row(open, id).within24h, true);
    assert.equal(row(open, id).status, 'attention_24h');
  }
  assert.equal(row(open, 'ranch-blank').status, 'pending');
  assert.equal(row(open, 'ranch-blank').within24h, false);
  assert.equal(row(open, 'ranch-edge').status, 'pending');
  assert.equal(open.alerts.some((item) => item.stayId === 'ranch-edge'), false);

  const finished = markAll(emptyAccessLog(), row(open, 'ranch-ready'));
  const closed = buildAccessAudit({ reservations: fixture(), todayIso: TODAY, log: finished });
  const ready = row(closed, 'ranch-ready');
  assert.equal(ready.status, 'ready');
  assert.equal(ready.within24h, true);
  assert.equal(ready.verified, ready.total);
  assert.deepEqual(
    closed.alerts.map((item) => item.stayId),
    ['river-today', 'lindon-soon'],
  );
  assert.equal(closed.counts.ready, 1);
  assert.equal(closed.counts.attention24h, 2);
  assert.match(closed.summary, /Attention within 24 hours: 2/);
  assert.match(closed.summary, /Mary Ann/);
  assert.match(closed.summary, /Ready/);
  assert.doesNotMatch(closed.summary, /ranchlink1/);
});

test('River wings, Ranch heat, and Lindon lighting follow what each house publishes', () => {
  assert.equal(RIVER_UNIT_DETAIL.length, 3);
  assert.deepEqual(riverWingBooking(undefined), { kind: 'whole' });
  assert.deepEqual(riverWingBooking([]), { kind: 'whole' });
  assert.deepEqual(riverWingBooking(['not-a-wing']), { kind: 'whole' });
  assert.deepEqual(riverWingBooking(RIVER_UNIT_DETAIL.map((unit) => unit.id)), { kind: 'whole' });
  assert.deepEqual(riverWingBooking(['garage-suite', 'bogus']), {
    kind: 'single',
    unitId: 'garage-suite',
    unitName: unitName('garage-suite'),
  });

  const garage = buildAccessAudit({
    reservations: [res({ id: 'wing-garage', propertyId: 'river', checkIn: DAY2, units: ['garage-suite'] })],
    todayIso: TODAY,
  });
  const garageRow = row(garage, 'wing-garage');
  assert.equal(garageRow.singleWing, true);
  assert.equal(garageRow.wingKind, 'single');
  assert.equal(garageRow.wingId, 'garage-suite');
  assert.equal(garageRow.wingName, unitName('garage-suite'));
  assert.deepEqual(stepIds(garageRow), [
    'stay-link',
    'lock-battery',
    'path-lighting',
    'wing-divider',
    'hot-tub-preheat',
    'sauna-preheat',
  ]);
  const divider = step(garageRow, 'wing-divider');
  assert.equal(divider?.published, unitName('garage-suite'));
  assert.match(divider?.detail ?? '', new RegExp(unitName('garage-suite')));
  assert.match(divider?.detail ?? '', /Single wing/);
  assert.match(divider?.detail ?? '', /interior wing divider is locked/);
  const garageSauna = step(garageRow, 'sauna-preheat');
  const garageTub = step(garageRow, 'hot-tub-preheat');
  assert.equal(garageSauna?.published, publishedItem('river', /\bsauna\b/i));
  assert.equal(garageSauna?.label, 'Barrel sauna pre-heat verified');
  assert.match(garageSauna?.detail ?? '', /Shared grounds on the River House, outside/);
  assert.match(garageSauna?.detail ?? '', new RegExp(unitName('garage-suite')));
  assert.doesNotMatch(garageSauna?.detail ?? '', /inside the garage|private to the garage/i);
  assert.equal(garageTub?.published, publishedItem('river', /\bhot tub\b/i));
  assert.equal(garageTub?.label, 'Hot tub pre-heat verified');
  assert.equal(step(garageRow, 'path-lighting')?.published, publishedItem('river', /\bparking\b/i));

  const main = buildAccessAudit({
    reservations: [res({ id: 'wing-main', propertyId: 'river', checkIn: DAY2, units: ['main-lodge'] })],
    todayIso: TODAY,
  });
  const mainSauna = step(row(main, 'wing-main'), 'sauna-preheat');
  assert.match(mainSauna?.detail ?? '', /not inside/);
  assert.match(mainSauna?.detail ?? '', new RegExp(unitName('main-lodge')));
  assert.doesNotMatch(mainSauna?.detail ?? '', /shared grounds/i);

  const ordered = RIVER_UNIT_DETAIL.filter((unit) => unit.id === 'garage-suite' || unit.id === 'recreation-wing').map(
    (unit) => unit.name,
  );
  const split = buildAccessAudit({
    reservations: [
      res({ id: 'wing-split', propertyId: 'river', checkIn: DAY2, units: ['recreation-wing', 'garage-suite'] }),
    ],
    todayIso: TODAY,
  });
  const splitRow = row(split, 'wing-split');
  assert.equal(splitRow.singleWing, false);
  assert.equal(splitRow.wingKind, 'split');
  assert.equal(step(splitRow, 'wing-divider')?.published, ordered.join(' and '));
  assert.match(step(splitRow, 'sauna-preheat')?.detail ?? '', /Shared grounds on the River House, outside the booked wings/);
  assert.match(splitRow.place, /River Garage Suite/);
  assert.match(splitRow.place, /River Recreation Wing/);

  const whole = buildAccessAudit({
    reservations: [
      res({ id: 'wing-whole', propertyId: 'river', checkIn: DAY2 }),
      res({
        id: 'wing-all',
        propertyId: 'river',
        checkIn: addDays(TODAY, 4),
        units: RIVER_UNIT_DETAIL.map((unit) => unit.id),
      }),
    ],
    todayIso: TODAY,
  });
  for (const id of ['wing-whole', 'wing-all']) {
    const arrival = row(whole, id);
    assert.equal(arrival.wingKind, 'whole');
    assert.equal(arrival.singleWing, false);
    assert.equal(step(arrival, 'wing-divider'), undefined);
    assert.equal(step(arrival, 'sauna-preheat')?.published, publishedItem('river', /\bsauna\b/i));
    assert.doesNotMatch(step(arrival, 'sauna-preheat')?.detail ?? '', /shared grounds|outside the booked/i);
    assert.equal(step(arrival, 'hot-tub-preheat')?.published, publishedItem('river', /\bhot tub\b/i));
  }

  const ranchRule = houseRules('ranch').find((rule) => rule.id === 'tub');
  assert.ok(ranchRule);
  const ranch = buildAccessAudit({
    reservations: [res({ id: 'ranch-tub', propertyId: 'ranch', checkIn: DAY2, units: ['garage-suite'] })],
    todayIso: TODAY,
  });
  const ranchRow = row(ranch, 'ranch-tub');
  assert.deepEqual(stepIds(ranchRow), ['stay-link', 'lock-battery', 'path-lighting', 'hot-tub-preheat']);
  assert.equal(ranchRow.wingKind, 'whole');
  assert.equal(step(ranchRow, 'wing-divider'), undefined);
  assert.equal(step(ranchRow, 'sauna-preheat'), undefined);
  assert.equal(step(ranchRow, 'hot-tub-preheat')?.label, 'Pergola hot tub pre-heat verified');
  assert.equal(step(ranchRow, 'hot-tub-preheat')?.published, publishedItem('ranch', /\bhot tub\b/i));
  assert.match(step(ranchRow, 'hot-tub-preheat')?.detail ?? '', new RegExp(ranchRule.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.doesNotMatch(step(ranchRow, 'hot-tub-preheat')?.detail ?? '', /sauna|shared grounds/i);
  assert.equal(step(ranchRow, 'path-lighting')?.published, publishedItem('ranch', /\bdriveway\b/i));
  assert.equal(accessCitations('ranch').sauna, null);
  assert.equal(accessCitations('ranch').hotTub, publishedItem('ranch', /\bhot tub\b/i));
  assert.equal(accessCitations('ranch').hotTubRule, ranchRule.text);

  const lindon = buildAccessAudit({
    reservations: [res({ id: 'lindon-quiet', propertyId: 'lindon', checkIn: DAY2, units: ['main-lodge'] })],
    todayIso: TODAY,
  });
  const lindonRow = row(lindon, 'lindon-quiet');
  assert.deepEqual(stepIds(lindonRow), ['stay-link', 'lock-battery', 'path-lighting']);
  assert.equal(step(lindonRow, 'hot-tub-preheat'), undefined);
  assert.equal(step(lindonRow, 'sauna-preheat'), undefined);
  assert.equal(step(lindonRow, 'wing-divider'), undefined);
  assert.equal(step(lindonRow, 'path-lighting')?.published, publishedItem('lindon', /\bporch\b/i));
  assert.equal(accessCitations('lindon').hotTub, null);
  assert.equal(accessCitations('lindon').sauna, null);
  assert.doesNotMatch(lindon.summary, /sauna|hot tub/i);
  assert.match(lindon.summary, /Covered front porch/);
  assert.equal(accessCitations('river').sauna, publishedItem('river', /\bsauna\b/i));
  assert.match(accessCitations('river').hotTub ?? '', /hot tub/i);
});

test('checkmarks round-trip through local storage onto the next audit', () => {
  const store = memory();
  const stay = res({ id: 'ranch-1', guestName: 'Mary Ann', checkIn: DAY2, surveyToken: 'ranchlink1' });
  let log = emptyAccessLog();
  log = withAccessStep(log, { stayId: 'ranch-1', house: 'ranch', stepId: 'lock-battery', done: true });
  log = withAccessStep(log, { stayId: 'ranch-1', house: 'ranch', stepId: 'path-lighting', done: true });
  log = withAccessStep(log, { stayId: 'ranch-1', house: 'ranch', stepId: 'hot-tub-preheat', done: true });
  saveAccessLog(store, log);
  const loaded = loadAccessLog(store);
  assert.deepEqual(loaded, log);
  assert.match(store.raw() ?? '', /uml-access-readiness-v1|lock-battery/);
  assert.equal(store.raw()?.includes('Mary Ann'), false);
  assert.equal(store.raw()?.includes('ranchlink1'), false);

  const audit = buildAccessAudit({ reservations: [stay], todayIso: TODAY, log: loaded });
  const arrival = row(audit, 'ranch-1');
  assert.equal(arrival.status, 'ready');
  assert.equal(step(arrival, 'lock-battery')?.done, true);
  assert.equal(step(arrival, 'path-lighting')?.done, true);
  assert.equal(step(arrival, 'hot-tub-preheat')?.done, true);

  const cleared = withAccessStep(loaded, { stayId: 'ranch-1', house: 'ranch', stepId: 'lock-battery', done: false });
  saveAccessLog(store, cleared);
  const again = buildAccessAudit({ reservations: [stay], todayIso: TODAY, log: loadAccessLog(store) });
  assert.equal(step(row(again, 'ranch-1'), 'lock-battery')?.done, false);
  assert.equal(step(row(again, 'ranch-1'), 'path-lighting')?.done, true);
  assert.equal(row(again, 'ranch-1').status, 'pending');
});

test('a partner save leaves Lindon checkmarks untouched', () => {
  const store = memory();
  let owner = emptyAccessLog();
  owner = withAccessStep(owner, { stayId: 'lindon-1', house: 'lindon', stepId: 'lock-battery', done: true });
  owner = withAccessStep(owner, { stayId: 'lindon-1', house: 'lindon', stepId: 'path-lighting', done: true });
  owner = withAccessStep(owner, { stayId: 'ranch-1', house: 'ranch', stepId: 'lock-battery', done: true });
  saveAccessLog(store, owner);
  const before = loadAccessLog(store).marks.find((mark) => mark.stayId === 'lindon-1');
  assert.ok(before);
  assert.deepEqual(before.steps, ['lock-battery', 'path-lighting']);

  const partnerView = loadAccessLog(store, { hideLindon: true });
  assert.equal(partnerView.marks.some((mark) => mark.house === 'lindon'), false);
  assert.equal(JSON.stringify(partnerView).toLowerCase().includes('lindon'), false);

  const refused = withAccessStep(
    partnerView,
    { stayId: 'lindon-new', house: 'lindon', stepId: 'lock-battery', done: true },
    { hideLindon: true },
  );
  assert.equal(refused.marks.some((mark) => mark.stayId === 'lindon-new'), false);
  const noSauna = withAccessStep(refused, { stayId: 'ranch-1', house: 'ranch', stepId: 'sauna-preheat', done: true });
  assert.equal(noSauna.marks.find((mark) => mark.stayId === 'ranch-1')?.steps.includes('sauna-preheat'), false);
  const noTub = withAccessStep(emptyAccessLog(), { stayId: 'lindon-1', house: 'lindon', stepId: 'hot-tub-preheat', done: true });
  assert.deepEqual(noTub.marks, []);

  const attacked: AccessLog = {
    version: 1,
    marks: [
      { stayId: 'lindon-1', house: 'lindon', steps: ['lock-battery'] },
      { stayId: 'lindon-1', house: 'ranch', steps: ['hot-tub-preheat'] },
      { stayId: 'lindon-new', house: 'lindon', steps: ['path-lighting'] },
      { stayId: 'ranch-1', house: 'ranch', steps: ['path-lighting'] },
    ],
  };
  saveAccessLog(store, attacked, { hideLindon: true });
  const kept = loadAccessLog(store).marks.find((mark) => mark.stayId === 'lindon-1');
  assert.deepEqual(kept, before);
  assert.equal(loadAccessLog(store).marks.some((mark) => mark.stayId === 'lindon-new'), false);
  assert.deepEqual(loadAccessLog(store).marks.find((mark) => mark.stayId === 'ranch-1')?.steps, ['path-lighting']);
  assert.equal(loadAccessLog(store, { hideLindon: true }).marks.some((mark) => mark.house === 'lindon'), false);
  assert.match(store.raw() ?? '', /lindon-1/);
  assert.match(store.raw() ?? '', /path-lighting/);

  const edited = withAccessStep(loadAccessLog(store), {
    stayId: 'lindon-1',
    house: 'lindon',
    stepId: 'path-lighting',
    done: false,
  });
  saveAccessLog(store, edited);
  assert.deepEqual(loadAccessLog(store).marks.find((mark) => mark.stayId === 'lindon-1')?.steps, ['lock-battery']);
});

test('hideLindon removes Lindon arrivals, alerts, counts, and summary text', () => {
  const open = buildAccessAudit({ reservations: fixture(), todayIso: TODAY });
  const finished = markAll(emptyAccessLog(), row(open, 'ranch-ready'));
  const owner = buildAccessAudit({ reservations: fixture(), todayIso: TODAY, log: finished });
  const hidden = buildAccessAudit({ reservations: fixture(), todayIso: TODAY, log: finished, hideLindon: true });

  assert.equal(owner.arrivals.some((item) => item.house === 'lindon'), true);
  assert.equal(owner.alerts.some((item) => item.stayId === 'lindon-soon'), true);
  assert.match(owner.summary, /LINDON-ONLY-GUEST/);
  assert.match(owner.summary, /Lindon House/);

  assert.equal(hidden.hideLindon, true);
  assert.equal(hidden.arrivals.some((item) => item.house === 'lindon'), false);
  assert.equal(hidden.alerts.some((item) => item.house === 'lindon'), false);
  assert.equal(hidden.alerts.some((item) => item.stayId === 'lindon-soon'), false);
  assert.deepEqual(hidden.counts, { arrivals: 4, ready: 1, attention24h: 1, pending: 2 });
  assert.equal(hidden.summary.toLowerCase().includes('lindon'), false);
  assert.equal(hidden.summary.includes('LINDON-ONLY-GUEST'), false);
  assert.equal(JSON.stringify(hidden.counts).toLowerCase().includes('lindon'), false);
  assert.match(hidden.summary, /Canyon Guest/);
  assert.match(hidden.summary, /Mary Ann/);

  const forced = projectAccessAudit(hidden, 'lindon');
  assert.equal(forced.arrivals.length, 0);
  assert.equal(forced.alerts.length, 0);
  assert.equal(forced.summary.toLowerCase().includes('lindon'), false);
});

test('secrets never enter the audit, the summary, or the saved log', () => {
  const token = 'staytok1abc';
  const stay = {
    id: 'secret-stay',
    guestName: '801-555-0199',
    propertyId: 'river',
    checkIn: TODAY,
    checkOut: addDays(TODAY, 3),
    status: 'confirmed',
    units: ['garage-suite'],
    surveyToken: token,
    guestEmail: 'secret.guest@example.com',
    guestPhone: '801-555-0148',
    payout: 8450.17,
    note: 'Door code 4491. Wi-Fi password alpine-trail. PIN 5521.',
    confirmationCode: 'CONF4491',
  };
  const audit = buildAccessAudit({ reservations: [stay], todayIso: TODAY });
  const arrival = row(audit, 'secret-stay');
  assert.equal(arrival.guestLabel, 'Guest');
  assert.equal(step(arrival, 'stay-link')?.done, true);
  assert.equal(step(arrival, 'stay-link')?.detail, 'A unique stay link is on this booking.');
  assert.match(audit.summary, /River Garage Suite/);
  assert.equal(accessTextIsClean(audit.summary), true);

  const secrets = [
    'secret.guest@example.com',
    '801-555-0148',
    '801-555-0199',
    '8450.17',
    '8450',
    '4491',
    'alpine-trail',
    '5521',
    token,
    'CONF4491',
    'Door code',
    'Wi-Fi',
    'password',
    'payout',
  ];
  const printed = JSON.stringify(audit);
  for (const secret of secrets) {
    assert.equal(printed.includes(secret), false, secret);
    assert.equal(audit.summary.includes(secret), false, secret);
  }
  for (const key of ['surveyToken', 'payout', 'guestEmail', 'guestPhone', 'note', 'confirmationCode']) {
    assert.equal(Object.hasOwn(arrival, key), false, key);
  }

  const dirty = JSON.stringify({
    version: 1,
    marks: [
      {
        stayId: 'ranch-1',
        house: 'ranch',
        steps: ['lock-battery', 'sauna-preheat', 'Door code 4491'],
        doorCode: '4491',
        guestEmail: 'secret.guest@example.com',
        guestPhone: '801-555-0148',
        payout: 8450.17,
        pin: '5521',
        wifiPassword: 'alpine-trail',
        surveyToken: token,
      },
    ],
  });
  const parsed = parseAccessLog(dirty);
  assert.deepEqual(parsed?.marks, [{ stayId: 'ranch-1', house: 'ranch', steps: ['lock-battery'] }]);
  const store = memory(dirty);
  const loaded = loadAccessLog(store);
  saveAccessLog(store, loaded);
  const raw = store.raw() ?? '';
  for (const secret of secrets) assert.equal(raw.includes(secret), false, secret);
  assert.match(raw, /lock-battery/);
  assert.equal(raw.includes('sauna-preheat'), false);
  assert.equal(parseAccessLog('{'), null);
  assert.deepEqual(loadAccessLog(memory('{')), emptyAccessLog());
});

test('an unreadable partner store is left untouched', () => {
  const store = memory('{');
  saveAccessLog(
    store,
    {
      version: 1,
      marks: [{ stayId: 'ranch-1', house: 'ranch', steps: ['lock-battery'] }],
    },
    { hideLindon: true },
  );
  assert.equal(store.raw(), '{');
  saveAccessLog(store, { version: 1, marks: [{ stayId: 'ranch-1', house: 'ranch', steps: ['path-lighting'] }] });
  assert.match(store.raw() ?? '', /path-lighting/);
});

test('house filter rebuilds counts and the ops summary', () => {
  const audit = buildAccessAudit({ reservations: fixture(), todayIso: TODAY });
  const ranch = projectAccessAudit(audit, 'ranch');
  assert.deepEqual(
    ranch.arrivals.map((item) => item.stayId),
    ['ranch-ready', 'ranch-blank', 'ranch-edge'],
  );
  assert.equal(ranch.counts.arrivals, 3);
  assert.match(ranch.summary, /Ranch House/);
  assert.equal(ranch.summary.includes('Canyon Guest'), false);
  assert.equal(ranch.summary.includes('LINDON-ONLY-GUEST'), false);

  const lindon = projectAccessAudit(audit, 'lindon');
  assert.deepEqual(ids(lindon), ['lindon-soon']);
  assert.match(lindon.summary, /Covered front porch/);
  assert.doesNotMatch(lindon.summary, /sauna|hot tub|Canyon Guest|Mary Ann/i);

  const river = projectAccessAudit(audit, 'river');
  assert.deepEqual(ids(river), ['river-today']);
  assert.match(river.summary, /Barrel sauna pre-heat verified/);
  assert.match(river.summary, /Hot tub pre-heat verified/);
  assert.equal(river.summary.toLowerCase().includes('lindon'), false);
  assert.equal(projectAccessAudit(audit, 'all'), audit);
});

test('the desk is the alpine owner surface and does not read secrets', () => {
  const lib = readFileSync(LIB_PATH, 'utf8');
  const ui = readFileSync(UI_PATH, 'utf8');
  assert.match(lib, /from '\.\/api'/);
  assert.match(lib, /house-catalog/);
  assert.match(lib, /house-rules/);
  assert.match(lib, /RIVER_UNIT_DETAIL/);
  assert.match(lib, /uml-access-readiness-v1/);
  assert.match(ui, /data-bot="access-readiness-desk"/);
  assert.match(ui, /data-themes="alpine-pine fresh-snow"/);
  assert.match(ui, /Copy ops summary/);
  assert.match(ui, /reservations: Reservation\[\]/);
  assert.match(ui, /hideLindon\?: boolean/);
  assert.match(ui, /todayIso\?: string/);
  assert.match(ui, /localStorage/);
  assert.match(ui, /saveAccessLog\(/);
  assert.match(ui, /loadAccessLog\(/);
  assert.match(ui, /visibleAccessHouses\(\{ hideLindon \}\)/);
  assert.match(ui, /access-readiness-alerts/);
  assert.match(ui, /access-readiness-house-/);
  assert.doesNotMatch(ui, /guestEmail|guestPhone|\.payout|surveyToken|confirmationCode|doorCode|wifiPassword/);
  const checked: OwnerStepId = 'lock-battery';
  assert.equal(isOwnerStepId(checked), true);
  assert.equal(isOwnerStepId('stay-link'), false);
});
