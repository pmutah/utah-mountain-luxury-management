import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Reservation } from './api.ts';
import { houseProfile } from './house-catalog.ts';
import { addDays, isRealDay } from './market/dates.ts';
import {
  DEFAULT_MODULAR_HORIZON_DAYS,
  formatRiverModularBrief,
  modularUnitsConflict,
  scanRiverModular,
  type RiverModularScanOptions,
} from './river-modular.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';

const TODAY = '2026-12-12';
const FROM = '2026-12-01';
const UNTIL = '2027-01-01';

function stay(partial: Partial<Reservation> & Pick<Reservation, 'id' | 'propertyId' | 'checkIn' | 'checkOut'>): Reservation {
  return {
    guestName: 'Casey Hale',
    payout: 0,
    source: 'Direct',
    ...partial,
  };
}

function scan(rows: Reservation[], options?: RiverModularScanOptions) {
  return scanRiverModular(rows, { todayIso: TODAY, from: FROM, until: UNTIL, ...options });
}

function unit(report: ReturnType<typeof scan>, id: 'river' | 'main' | 'rec' | 'garage') {
  const row = report.occupancy.find((item) => item.unit === id);
  assert.ok(row, id);
  return row;
}

function keysOf(value: unknown, found: Set<string>) {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const item of value) keysOf(item, found);
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    found.add(key);
    keysOf(child, found);
  }
}

test('published wing table drives the four units and the conflict rule', () => {
  const report = scan([]);
  assert.deepEqual(
    report.units.map((item) => item.id),
    ['river', 'main', 'rec', 'garage'],
  );
  assert.equal(report.units[0]?.catalogId, null);
  assert.equal(report.units[0]?.role, 'whole');
  const sum = (pick: (row: (typeof RIVER_UNIT_DETAIL)[number]) => number) =>
    RIVER_UNIT_DETAIL.reduce((total, row) => total + pick(row), 0);
  assert.equal(report.units[0]?.sleeps, sum((row) => row.sleeps));
  assert.equal(report.units[0]?.bedrooms, sum((row) => row.bedrooms));
  assert.equal(report.units[0]?.beds, sum((row) => row.beds));
  assert.equal(report.units[0]?.baths, sum((row) => row.baths));
  for (const card of report.units) {
    if (card.role === 'whole') continue;
    const detail = RIVER_UNIT_DETAIL.find((row) => row.id === card.catalogId);
    assert.ok(detail, card.id);
    assert.equal(card.sleeps, detail.sleeps);
    assert.equal(card.bedrooms, detail.bedrooms);
    assert.equal(card.beds, detail.beds);
    assert.equal(card.baths, detail.baths);
    assert.equal(card.name, detail.name.replace(/^River\s+/, ''));
    assert.ok(report.brief.includes(String(detail.sleeps)), detail.id);
    assert.ok(report.brief.includes(card.name), card.name);
  }
  assert.ok(report.brief.includes(String(report.units[0]?.sleeps)));
  for (const left of report.units) {
    for (const right of report.units) {
      const conflict = modularUnitsConflict(left.id, right.id);
      if (left.id === right.id) assert.equal(conflict, false);
      else if (left.id === 'river' || right.id === 'river') assert.equal(conflict, true);
      else assert.equal(conflict, false);
    }
  }
});

test('the default window is the next 90 nights and quotes no rates', () => {
  const report = scanRiverModular([], { todayIso: TODAY });
  assert.equal(DEFAULT_MODULAR_HORIZON_DAYS, 90);
  assert.equal(report.from, TODAY);
  assert.equal(report.until, addDays(TODAY, 90));
  assert.equal(report.nightCount, 90);
  assert.equal(report.lastNight, addDays(report.until, -1));
  assert.equal(report.propertyId, 'river');
  assert.match(report.brief, /No rates/);
  assert.equal(report.brief.includes('$'), false);
  assert.equal(formatRiverModularBrief(report), report.brief);
  const ten = scanRiverModular([], { todayIso: TODAY, from: '2026-12-20', horizonDays: 10 });
  assert.equal(ten.until, addDays('2026-12-20', 10));
  assert.equal(ten.nightCount, 10);
  const bounded = scanRiverModular([], {
    todayIso: TODAY,
    from: '2026-12-20',
    until: '2026-12-25',
    horizonDays: 10,
  });
  assert.equal(bounded.until, '2026-12-25');
  assert.equal(bounded.nightCount, 5);
  const fallback = scanRiverModular([], { todayIso: 'not-a-day', from: '2026-12-01', until: '2026-12-03' });
  assert.equal(fallback.from, '2026-12-01');
  assert.equal(fallback.nightCount, 2);
  assert.equal(isRealDay(fallback.todayIso), true);
});

test('a whole-house stay conflicts with a wing only on the shared night', () => {
  const report = scan([
    stay({
      id: 'whole-1',
      propertyId: 'river',
      guestName: 'Whole Guest',
      checkIn: '2026-12-10',
      checkOut: '2026-12-13',
    }),
    stay({
      id: 'main-1',
      propertyId: 'river',
      guestName: 'Main Guest',
      checkIn: '2026-12-12',
      checkOut: '2026-12-14',
      units: ['main-lodge'],
    }),
  ]);
  assert.deepEqual(unit(report, 'river').dates, ['2026-12-10', '2026-12-11', '2026-12-12']);
  assert.deepEqual(unit(report, 'main').dates, ['2026-12-12', '2026-12-13']);
  assert.deepEqual(unit(report, 'rec').dates, []);
  assert.deepEqual(unit(report, 'garage').dates, []);
  const collision = report.alerts.filter((alert) => alert.kind === 'whole_collision');
  assert.equal(collision.length, 1);
  assert.deepEqual(collision[0]?.dates, ['2026-12-12']);
  assert.deepEqual(collision[0]?.wings, ['main']);
  assert.ok(collision[0]?.summary.includes('Main Lodge'));
  assert.ok(collision[0]?.summary.includes('Whole Guest'));
  assert.ok(collision[0]?.summary.includes('Main Guest'));
  assert.equal(
    report.opportunities.some((window) => window.dates.includes('2026-12-12')),
    false,
  );
  assert.equal(
    report.alerts.some((alert) => alert.dates.includes('2026-12-10') || alert.dates.includes('2026-12-11')),
    false,
  );
  const open = report.opportunities.find((window) => window.dates.includes('2026-12-13'));
  assert.ok(open);
  assert.deepEqual(open.booked, ['main']);
  assert.deepEqual(open.open, ['rec', 'garage']);
  assert.equal(report.wholeNights, 3);
  assert.equal(report.wingSplitNights, 2);
  assert.equal(report.coSellNights, 1);
  assert.equal(report.alertNights, 1);
});

test('open wings are co-sell opportunities when one or two wings are booked', () => {
  const uniform = scan([
    stay({
      id: 'main-only',
      propertyId: 'river',
      checkIn: '2026-12-20',
      checkOut: '2026-12-23',
      units: ['main-lodge'],
    }),
  ]);
  assert.equal(uniform.opportunities.length, 1);
  assert.equal(uniform.opportunities[0]?.nights, 3);
  assert.deepEqual(uniform.opportunities[0]?.dates, ['2026-12-20', '2026-12-21', '2026-12-22']);
  assert.deepEqual(uniform.opportunities[0]?.booked, ['main']);
  assert.deepEqual(uniform.opportunities[0]?.open, ['rec', 'garage']);
  assert.equal(uniform.alerts.some((alert) => alert.kind === 'wing_share'), false);
  assert.match(
    uniform.opportunities[0]?.summary ?? '',
    /Main Lodge booked \(Casey Hale\) while Recreation Wing and Garage Suite are free/,
  );

  const mixed = scan([
    stay({
      id: 'main-span',
      propertyId: 'river',
      checkIn: '2026-12-20',
      checkOut: '2026-12-23',
      units: ['main-lodge'],
    }),
    stay({
      id: 'rec-span',
      propertyId: 'river',
      checkIn: '2026-12-21',
      checkOut: '2026-12-23',
      units: ['recreation-wing'],
    }),
  ]);
  assert.equal(mixed.opportunities.length, 2);
  const first = mixed.opportunities.find((window) => window.dates.includes('2026-12-20'));
  const second = mixed.opportunities.find((window) => window.dates.includes('2026-12-21'));
  assert.deepEqual(first?.open, ['rec', 'garage']);
  assert.deepEqual(first?.booked, ['main']);
  assert.deepEqual(second?.dates, ['2026-12-21', '2026-12-22']);
  assert.deepEqual(second?.booked, ['main', 'rec']);
  assert.deepEqual(second?.open, ['garage']);
  assert.match(second?.summary ?? '', /Garage Suite is free/);
});

test('two or more wings on the same night raise a divider check', () => {
  const report = scan([
    stay({
      id: 'main-share',
      propertyId: 'river',
      guestName: 'Ada Main',
      checkIn: '2026-12-21',
      checkOut: '2026-12-23',
      units: ['main-lodge'],
    }),
    stay({
      id: 'rec-share',
      propertyId: 'river',
      guestName: 'Bea Rec',
      checkIn: '2026-12-21',
      checkOut: '2026-12-23',
      units: ['recreation-wing'],
    }),
  ]);
  const share = report.alerts.filter((alert) => alert.kind === 'wing_share');
  assert.equal(share.length, 1);
  assert.deepEqual(share[0]?.dates, ['2026-12-21', '2026-12-22']);
  assert.deepEqual(share[0]?.wings, ['main', 'rec']);
  assert.match(share[0]?.summary ?? '', /divider/i);
  assert.match(share[0]?.summary ?? '', /charger/i);
  const charger = houseProfile('river')
    .amenityGroups.flatMap((group) => group.items)
    .find((item) => /charger/i.test(item));
  assert.ok(charger);
  assert.ok(report.brief.includes(charger));
  assert.match(report.brief, /divider/i);
  assert.equal(report.alerts.some((alert) => alert.kind === 'whole_collision'), false);
  assert.equal(report.opportunities.some((window) => window.open.includes('garage')), true);
});

test('cancelled stays do not occupy the house', () => {
  const report = scan([
    stay({
      id: 'gone-whole',
      propertyId: 'river',
      guestName: 'CANCELLED-MARKER',
      status: ' cancelled ',
      checkIn: '2026-12-10',
      checkOut: '2026-12-13',
    }),
    stay({
      id: 'gone-main',
      propertyId: 'river',
      guestName: 'CANCELED-MARKER',
      status: 'Canceled',
      checkIn: '2026-12-10',
      checkOut: '2026-12-13',
      units: ['main-lodge'],
    }),
    stay({
      id: 'live-garage',
      propertyId: 'river',
      guestName: 'Live Garage',
      checkIn: '2026-12-12',
      checkOut: '2026-12-14',
      units: ['garage-suite'],
    }),
  ]);
  const blob = JSON.stringify(report) + report.brief;
  assert.equal(blob.includes('CANCELLED-MARKER'), false);
  assert.equal(blob.includes('CANCELED-MARKER'), false);
  assert.deepEqual(unit(report, 'river').dates, []);
  assert.deepEqual(unit(report, 'main').dates, []);
  assert.deepEqual(unit(report, 'garage').dates, ['2026-12-12', '2026-12-13']);
  assert.equal(report.alerts.some((alert) => alert.kind === 'whole_collision'), false);
  const open = report.opportunities.find((window) => window.dates.includes('2026-12-12'));
  assert.deepEqual(open?.booked, ['garage']);
  assert.deepEqual(open?.open, ['main', 'rec']);
});

test('a block still holds the wing', () => {
  const report = scan([
    stay({
      id: 'blocked-rec',
      propertyId: 'river',
      status: 'blocked',
      checkIn: '2026-12-18',
      checkOut: '2026-12-19',
      units: ['recreation-wing'],
    }),
  ]);
  assert.deepEqual(unit(report, 'rec').dates, ['2026-12-18']);
  assert.equal(report.coSellNights, 1);
  assert.deepEqual(report.opportunities[0]?.open, ['main', 'garage']);
});

test('Lindon and Ranch reservations never enter the River brief', () => {
  const report = scan([
    stay({
      id: 'lindon-stay',
      propertyId: 'lindon',
      guestName: 'LINDON-MARKER-77',
      payout: 812345,
      guestPhone: '801-555-0199',
      checkIn: '2026-12-20',
      checkOut: '2026-12-23',
      units: ['main-lodge'],
    }),
    stay({
      id: 'ranch-stay',
      propertyId: 'ranch',
      guestName: 'RANCH-MARKER-77',
      payout: 712345,
      checkIn: '2026-12-20',
      checkOut: '2026-12-23',
    }),
    stay({
      id: 'river-rec',
      propertyId: 'river',
      guestName: 'River Rec Guest',
      checkIn: '2026-12-20',
      checkOut: '2026-12-22',
      units: ['rec'],
    }),
  ]);
  const blob = JSON.stringify(report) + report.brief;
  assert.equal(blob.includes('LINDON-MARKER-77'), false);
  assert.equal(blob.includes('RANCH-MARKER-77'), false);
  assert.equal(blob.includes('812345'), false);
  assert.equal(blob.includes('712345'), false);
  assert.equal(blob.includes('801-555-0199'), false);
  assert.equal(unit(report, 'rec').nights, 2);
  assert.equal(unit(report, 'main').nights, 0);
  assert.equal(unit(report, 'river').nights, 0);
  assert.ok(report.brief.includes('River Rec Guest'));
});

test('payouts, phones, emails, and private notes stay out of the brief', () => {
  const report = scan([
    stay({
      id: 'secret-stay',
      propertyId: 'river',
      guestName: 'Casey 801-555-0144 Hale',
      guestPhone: '801-555-0144',
      guestEmail: 'hidden-guest@example.com',
      payout: 623451,
      guestTotal: 623451,
      note: 'door code 4491 wifi AlpineGuest',
      confirmationCode: 'CONF4491',
      checkIn: '2026-12-05',
      checkOut: '2026-12-06',
      units: ['main'],
    }),
  ]);
  const blob = JSON.stringify(report) + report.brief;
  for (const secret of ['801-555-0144', 'hidden-guest@example.com', '623451', '4491', 'AlpineGuest', 'CONF4491', 'wifi', 'door code']) {
    assert.equal(blob.includes(secret), false, secret);
  }
  assert.equal(report.brief.includes('$'), false);
  const keys = new Set<string>();
  keysOf(report, keys);
  for (const key of ['payout', 'guestPhone', 'guestEmail', 'guestTotal', 'note', 'confirmationCode', 'doorCode', 'wifiPassword', 'payments']) {
    assert.equal(keys.has(key), false, key);
  }
  assert.equal(unit(report, 'main').nights, 1);
  assert.equal(unit(report, 'main').reservationIds.includes('secret-stay'), true);
});

test('booking every wing is the whole house', () => {
  const report = scan([
    stay({
      id: 'all-wings',
      propertyId: 'river',
      checkIn: '2026-12-08',
      checkOut: '2026-12-10',
      units: ['garage-suite', 'recreation-wing', 'main-lodge'],
    }),
  ]);
  assert.deepEqual(unit(report, 'river').dates, ['2026-12-08', '2026-12-09']);
  assert.equal(unit(report, 'main').nights, 0);
  assert.equal(unit(report, 'rec').nights, 0);
  assert.equal(unit(report, 'garage').nights, 0);
  assert.equal(report.opportunities.length, 0);
  assert.equal(report.alerts.length, 0);
  assert.equal(report.wholeNights, 2);
  assert.equal(report.wingSplitNights, 0);
});

test('wing aliases and a wing property id book that wing', () => {
  const report = scan([
    stay({
      id: 'garage-prop',
      propertyId: 'river:garage-suite',
      checkIn: '2026-12-04',
      checkOut: '2026-12-05',
      units: [],
    }),
    stay({
      id: 'short-rec',
      propertyId: 'river',
      checkIn: '2026-12-06',
      checkOut: '2026-12-07',
      units: ['rec'],
    }),
    stay({
      id: 'short-main',
      propertyId: 'river',
      checkIn: '2026-12-08',
      checkOut: '2026-12-09',
      units: ['main'],
    }),
    stay({
      id: 'garbage-whole',
      propertyId: 'river',
      checkIn: '2026-12-25',
      checkOut: '2026-12-26',
      units: ['nope'],
    }),
    stay({
      id: 'garage-hit',
      propertyId: 'river',
      checkIn: '2026-12-25',
      checkOut: '2026-12-26',
      units: ['garage'],
    }),
  ]);
  assert.deepEqual(unit(report, 'garage').dates, ['2026-12-04', '2026-12-25']);
  assert.deepEqual(unit(report, 'rec').dates, ['2026-12-06']);
  assert.deepEqual(unit(report, 'main').dates, ['2026-12-08']);
  assert.deepEqual(unit(report, 'river').dates, ['2026-12-25']);
  const collision = report.alerts.find((alert) => alert.kind === 'whole_collision');
  assert.deepEqual(collision?.dates, ['2026-12-25']);
  assert.deepEqual(collision?.wings, ['garage']);
  const garageOpen = report.opportunities.find((window) => window.dates.includes('2026-12-04'));
  assert.deepEqual(garageOpen?.booked, ['garage']);
  assert.deepEqual(garageOpen?.open, ['main', 'rec']);
  assert.equal(
    report.opportunities.some((window) => window.dates.includes('2026-12-25')),
    false,
  );
});

test('the scan does not mutate reservations', () => {
  const units = ['main-lodge'];
  const row = stay({
    id: 'frozen',
    propertyId: 'river',
    guestName: 'Casey Hale',
    checkIn: '2026-12-20',
    checkOut: '2026-12-22',
    payout: 623451,
    units,
    note: 'leave me',
    guestPhone: '801-555-0148',
  });
  const before = JSON.stringify(row);
  Object.freeze(units);
  Object.freeze(row);
  const report = scan([row]);
  assert.equal(JSON.stringify(row), before);
  assert.deepEqual(units, ['main-lodge']);
  assert.equal(unit(report, 'main').nights, 2);
  assert.equal(report.brief.includes('623451'), false);
  assert.equal(report.brief.includes('801-555-0148'), false);
  assert.equal(report.brief.includes('leave me'), false);
});

test('nights outside the window are dropped and overlapping nights are clipped', () => {
  const report = scan([
    stay({
      id: 'before',
      propertyId: 'river',
      checkIn: '2026-11-28',
      checkOut: '2026-12-02',
      units: ['main-lodge'],
    }),
    stay({
      id: 'old',
      propertyId: 'river',
      checkIn: '2026-11-01',
      checkOut: '2026-11-03',
      units: ['rec'],
    }),
    stay({
      id: 'after',
      propertyId: 'river',
      checkIn: '2027-01-01',
      checkOut: '2027-01-04',
      units: ['recreation-wing'],
    }),
    stay({
      id: 'edge',
      propertyId: 'river',
      checkIn: '2026-12-31',
      checkOut: '2027-01-03',
      units: ['garage-suite'],
    }),
  ]);
  assert.deepEqual(unit(report, 'main').dates, ['2026-12-01']);
  assert.deepEqual(unit(report, 'rec').dates, []);
  assert.deepEqual(unit(report, 'garage').dates, ['2026-12-31']);
  assert.equal(unit(report, 'main').reservationIds.includes('before'), true);
  assert.equal(unit(report, 'rec').reservationIds.includes('after'), false);
  assert.equal(unit(report, 'rec').reservationIds.includes('old'), false);
});

test('two stays on the same wing raise an overlap alert', () => {
  const report = scan([
    stay({
      id: 'main-a',
      propertyId: 'river',
      checkIn: '2026-12-15',
      checkOut: '2026-12-17',
      units: ['main-lodge'],
    }),
    stay({
      id: 'main-b',
      propertyId: 'river',
      checkIn: '2026-12-16',
      checkOut: '2026-12-18',
      units: ['main'],
    }),
  ]);
  assert.deepEqual(unit(report, 'main').dates, ['2026-12-15', '2026-12-16', '2026-12-17']);
  assert.equal(unit(report, 'main').nights, 3);
  const overlap = report.alerts.filter((alert) => alert.kind === 'same_wing');
  assert.equal(overlap.length, 1);
  assert.deepEqual(overlap[0]?.dates, ['2026-12-16']);
  assert.deepEqual(overlap[0]?.wings, ['main']);
  assert.match(overlap[0]?.summary ?? '', /more than one stay/);
  assert.equal(report.coSellNights, 3);
  const doubled = scan([
    stay({ id: 'whole-a', propertyId: 'river', checkIn: '2026-12-02', checkOut: '2026-12-04' }),
    stay({ id: 'whole-b', propertyId: 'river', checkIn: '2026-12-03', checkOut: '2026-12-05' }),
  ]);
  const wholeOverlap = doubled.alerts.find((alert) => alert.kind === 'same_wing' && alert.wings.length === 0);
  assert.deepEqual(wholeOverlap?.dates, ['2026-12-03']);
  assert.match(wholeOverlap?.summary ?? '', /Whole house is on more than one stay/);
  assert.equal(doubled.opportunities.length, 0);
});

test('the desk is Alpine Pine and Fresh Snow with a copyable brief', () => {
  const lib = readFileSync(new URL('./river-modular.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/RiverModularDesk.tsx', import.meta.url), 'utf8');
  assert.match(ui, /data-bot="river-modular-desk"/);
  assert.match(ui, /data-bot="river-modular-copy"/);
  assert.match(ui, /data-bot="river-modular-brief"/);
  assert.match(ui, /data-bot="river-modular-unit"/);
  assert.match(ui, /Alpine Pine/);
  assert.match(ui, /Fresh Snow/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /scanRiverModular/);
  assert.match(ui, /todayIso/);
  assert.match(lib, /RIVER_UNIT_DETAIL/);
  assert.match(lib, /house-catalog/);
  assert.match(lib, /modularUnitsConflict/);
  assert.equal(/\$\s?\d/.test(lib), false);
  assert.equal(/\$\s?\d/.test(ui), false);
  assert.equal(/801-\d{3}/.test(lib + ui), false);
  assert.equal(lib.includes('wifi'), false);
  assert.equal(ui.includes('wifi'), false);
});
