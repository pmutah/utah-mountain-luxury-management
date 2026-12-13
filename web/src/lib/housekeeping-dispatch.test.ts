import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Reservation } from './api.ts';
import {
  buildHousekeepingDispatch,
  housekeepingBrief,
  housekeepingCsv,
  isDispatchStay,
  type HousekeepingDispatch,
} from './housekeeping-dispatch.ts';
import { houseProfile } from './house-catalog.ts';
import { addDays } from './market/dates.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';

const TODAY = '2026-12-12';

function stay(partial: Partial<Reservation> & Pick<Reservation, 'id' | 'propertyId' | 'checkIn' | 'checkOut'>): Reservation {
  return {
    guestName: 'Casey Hale',
    guestEmail: 'casey@example.com',
    guestPhone: '801-555-0100',
    payout: 4200,
    source: 'Direct',
    ...partial,
  };
}

function sheet(rows: Reservation[], options?: { lookaheadDays?: number; hideLindon?: boolean; house?: 'all' | 'river' | 'ranch' | 'lindon' }): HousekeepingDispatch {
  return buildHousekeepingDispatch(rows, { todayIso: TODAY, ...options });
}

function labelsOf(report: HousekeepingDispatch, checkout: string): string {
  const turn = report.turns.find((item) => item.checkout === checkout);
  assert.ok(turn, checkout);
  return turn.checklist.map((item) => item.label).join('\n');
}

test('a same-day turn is a checkout with a check-in on that exact day', () => {
  const report = sheet([
    stay({ id: 'ranch-out', propertyId: 'ranch', checkIn: '2026-12-10', checkOut: '2026-12-14', note: 'Ada Lovelace leaves' }),
    stay({
      id: 'ranch-in',
      propertyId: 'ranch',
      checkIn: '2026-12-14',
      checkOut: '2026-12-16',
      note: 'Bea Miner · 8 guests · 801-555-0177',
    }),
    stay({ id: 'river-same', propertyId: 'river', checkIn: '2026-12-14', checkOut: '2026-12-18', note: '22 guests' }),
  ]);
  const turn = report.turns.find((item) => item.house === 'ranch' && item.checkout === '2026-12-14');
  assert.ok(turn);
  assert.equal(turn.urgency, 'same-day-turn');
  assert.equal(turn.openNights, 0);
  assert.equal(turn.nextCheckIn, '2026-12-14');
  assert.equal(turn.nextHeadcount, 8);
  assert.match(turn.priorityLine, /11:00 AM checkout/);
  assert.match(turn.priorityLine, /4:00 PM check-in/);
  assert.equal(JSON.stringify(turn).includes('Ada'), false);
  assert.equal(JSON.stringify(turn).includes('Bea'), false);
  assert.equal(JSON.stringify(turn).includes('801'), false);
});

test('a next-day turn is one open night between checkout and the next arrival', () => {
  const report = sheet([
    stay({ id: 'out', propertyId: 'ranch', checkIn: '2026-12-12', checkOut: '2026-12-16' }),
    stay({ id: 'in', propertyId: 'ranch', checkIn: '2026-12-17', checkOut: '2026-12-19', note: '4 guests' }),
  ]);
  const turn = report.turns.find((item) => item.checkout === '2026-12-16');
  assert.ok(turn);
  assert.equal(turn.urgency, 'next-day-turn');
  assert.equal(turn.openNights, 1);
  assert.equal(turn.nextHeadcount, 4);
  assert.match(turn.priorityLine, /One night open/);
});

test('a standard turn is two or more open nights, or no following stay', () => {
  const report = sheet([
    stay({ id: 'gap', propertyId: 'ranch', checkIn: '2026-12-12', checkOut: '2026-12-18' }),
    stay({ id: 'later', propertyId: 'ranch', checkIn: '2026-12-21', checkOut: '2026-12-23' }),
    stay({ id: 'open', propertyId: 'river', checkIn: '2026-12-12', checkOut: '2026-12-22' }),
  ]);
  const gapped = report.turns.find((item) => item.checkout === '2026-12-18');
  const open = report.turns.find((item) => item.checkout === '2026-12-22');
  assert.ok(gapped);
  assert.equal(gapped.urgency, 'standard-turn');
  assert.equal(gapped.openNights, 3);
  assert.match(gapped.priorityLine, /3 nights open/);
  assert.ok(open);
  assert.equal(open.urgency, 'standard-turn');
  assert.equal(open.openNights, null);
  assert.equal(open.nextCheckIn, null);
  assert.equal(open.nextHeadcount, null);
  assert.match(open.priorityLine, /No next confirmed stay/);
});

test('a same-day arrival on another River wing does not rush this wing', () => {
  const report = sheet([
    stay({
      id: 'garage-out',
      propertyId: 'river',
      units: ['garage-suite'],
      checkIn: '2026-12-12',
      checkOut: '2026-12-15',
    }),
    stay({
      id: 'main-in',
      propertyId: 'river',
      units: ['main-lodge'],
      checkIn: '2026-12-15',
      checkOut: '2026-12-18',
      note: '9 guests',
    }),
  ]);
  const turn = report.turns.find((item) => item.checkout === '2026-12-15');
  assert.ok(turn);
  assert.equal(turn.scope, 'garage');
  assert.equal(turn.urgency, 'standard-turn');
  assert.equal(turn.openNights, null);
  assert.equal(turn.nextHeadcount, null);
  assert.equal(report.counts.sameDay, 0);
});

test('a whole-house arrival is a same-day turn for the wing it covers', () => {
  const report = sheet([
    stay({
      id: 'rec-out',
      propertyId: 'river:recreation-wing',
      checkIn: '2026-12-12',
      checkOut: '2026-12-15',
    }),
    stay({ id: 'whole-in', propertyId: 'river', checkIn: '2026-12-15', checkOut: '2026-12-18', note: 'Overnight guests 10' }),
  ]);
  const turn = report.turns.find((item) => item.scope === 'rec');
  assert.ok(turn);
  assert.equal(turn.urgency, 'same-day-turn');
  assert.equal(turn.openNights, 0);
  assert.equal(turn.nextHeadcount, 10);
  const text = turn.checklist.map((item) => item.label).join('\n');
  assert.doesNotMatch(text, /hot tub|sauna|divider/i);
});

test('river whole and main add hot tub water, barrel sauna, and the wing divider', () => {
  const report = sheet([
    stay({ id: 'whole', propertyId: 'river', checkIn: '2026-12-12', checkOut: '2026-12-20' }),
    stay({ id: 'main', propertyId: 'river', units: ['main-lodge'], checkIn: '2026-12-12', checkOut: '2026-12-21' }),
  ]);
  const whole = report.turns.find((item) => item.scope === 'whole');
  const main = report.turns.find((item) => item.scope === 'main');
  assert.ok(whole);
  assert.ok(main);
  const bedrooms = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.bedrooms, 0);
  const beds = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.beds, 0);
  const baths = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.baths, 0);
  const wholeText = whole.checklist.map((item) => item.label).join('\n');
  assert.match(wholeText, /Hot tub water check/);
  assert.match(wholeText, /Barrel sauna reset/);
  assert.match(wholeText, /Wing divider check/);
  assert.match(wholeText, new RegExp(`${bedrooms} bedrooms`));
  assert.match(wholeText, new RegExp(`${beds} beds`));
  assert.match(wholeText, new RegExp(`${baths} baths`));
  for (const unit of RIVER_UNIT_DETAIL) {
    assert.match(wholeText, new RegExp(unit.name.replace(/^River\s+/i, '')));
  }
  const mainUnit = RIVER_UNIT_DETAIL.find((unit) => unit.id === 'main-lodge');
  assert.ok(mainUnit);
  const mainText = main.checklist.map((item) => item.label).join('\n');
  assert.match(mainText, /Main Lodge/);
  assert.match(mainText, new RegExp(`${mainUnit.bedrooms} bedrooms`));
  assert.match(mainText, /Hot tub water check/);
  assert.match(mainText, /Barrel sauna reset/);
  assert.match(mainText, /Wing divider check/);
  assert.doesNotMatch(mainText, /Recreation Wing/);
  assert.doesNotMatch(mainText, /Garage Suite/);
  const outside = houseProfile('river').amenityGroups.flatMap((group) => group.items).join('\n');
  assert.match(outside, /Hot tub/);
  assert.match(outside, /Barrel sauna/);
});

test('river rec and garage checklists stay on that wing', () => {
  const report = sheet([
    stay({
      id: 'rec',
      propertyId: 'river',
      units: ['recreation-wing'],
      checkIn: '2026-12-12',
      checkOut: '2026-12-16',
    }),
    stay({ id: 'garage', propertyId: 'river:garage-suite', checkIn: '2026-12-12', checkOut: '2026-12-17' }),
  ]);
  const recUnit = RIVER_UNIT_DETAIL.find((unit) => unit.id === 'recreation-wing');
  const garageUnit = RIVER_UNIT_DETAIL.find((unit) => unit.id === 'garage-suite');
  assert.ok(recUnit);
  assert.ok(garageUnit);
  const rec = report.turns.find((item) => item.scope === 'rec');
  const garage = report.turns.find((item) => item.scope === 'garage');
  assert.ok(rec);
  assert.ok(garage);
  assert.equal(rec.scopeLabel, 'Recreation Wing');
  assert.equal(garage.scopeLabel, 'Garage Suite');
  const recText = rec.checklist.map((item) => item.label).join('\n');
  const garageText = garage.checklist.map((item) => item.label).join('\n');
  assert.match(recText, /Recreation Wing/);
  assert.match(recText, new RegExp(`${recUnit.bedrooms} bedrooms`));
  assert.match(recText, new RegExp(`${recUnit.beds} beds`));
  assert.match(recText, new RegExp(`${recUnit.baths} baths`));
  assert.match(garageText, /Garage Suite/);
  assert.match(garageText, new RegExp(`${garageUnit.bedrooms} bedroom`));
  assert.match(garageText, new RegExp(`${garageUnit.beds} beds`));
  assert.doesNotMatch(recText, /hot tub|sauna|divider|fireplace|pergola|game room/i);
  assert.doesNotMatch(garageText, /hot tub|sauna|divider|fireplace|pergola|game room/i);
  const recBrief = housekeepingBrief(
    sheet([
      stay({
        id: 'rec-only',
        propertyId: 'river',
        units: ['recreation-wing'],
        checkIn: '2026-12-12',
        checkOut: '2026-12-16',
      }),
    ]),
  );
  assert.match(recBrief, /Recreation Wing/);
  assert.doesNotMatch(recBrief, /hot tub|sauna|wing divider|wi-?fi|password|door code/i);
});

test('ranch adds a pergola hot tub and a game room, and no sauna', () => {
  const report = sheet([stay({ id: 'ranch', propertyId: 'ranch', checkIn: '2026-12-12', checkOut: '2026-12-15' })]);
  const text = labelsOf(report, '2026-12-15');
  const published = [
    ...houseProfile('ranch').amenityGroups.flatMap((group) => group.items),
    ...houseProfile('ranch').highlights.map((item) => `${item.title} ${item.detail}`),
  ].join('\n');
  assert.match(published, /pergola/i);
  assert.match(published, /hot tub/i);
  assert.match(published, /game room/i);
  assert.match(text, /Pergola hot tub check/);
  assert.match(text, /Game room reset/);
  assert.match(text, /cover/i);
  assert.match(text, /Linen reset/);
  assert.doesNotMatch(text, /sauna/i);
  const brief = housekeepingBrief(report);
  assert.match(brief, /Pergola hot tub check/);
  assert.doesNotMatch(brief, /sauna/i);
});

test('lindon adds a stone fireplace and a patio, and no hot tub or sauna', () => {
  const report = sheet([stay({ id: 'lindon', propertyId: 'lindon', checkIn: '2026-12-12', checkOut: '2026-12-19' })]);
  const text = labelsOf(report, '2026-12-19');
  const published = houseProfile('lindon').amenityGroups.flatMap((group) => group.items).join('\n');
  assert.match(published, /stone fireplace/i);
  assert.match(published, /balcony|porch|yard/i);
  assert.match(text, /Stone fireplace reset/);
  assert.match(text, /Patio reset/);
  assert.match(text, /Linen reset/);
  assert.doesNotMatch(text, /hot tub|sauna|pergola|barrel/i);
  const brief = housekeepingBrief(report);
  assert.match(brief, /Stone fireplace reset/);
  assert.match(brief, /Patio reset/);
  assert.doesNotMatch(brief, /hot tub|sauna/i);
});

test('cancelled, blocked, and declined stays drop out and do not set the turn', () => {
  assert.equal(isDispatchStay('cancelled'), false);
  assert.equal(isDispatchStay(' Canceled '), false);
  assert.equal(isDispatchStay('blocked'), false);
  assert.equal(isDispatchStay('declined'), false);
  assert.equal(isDispatchStay(undefined), true);
  assert.equal(isDispatchStay('confirmed'), true);
  const report = sheet([
    stay({ id: 'cancelled-out', propertyId: 'ranch', status: 'cancelled', checkIn: '2026-12-10', checkOut: '2026-12-14' }),
    stay({ id: 'blocked-out', propertyId: 'ranch', status: 'blocked', checkIn: '2026-12-10', checkOut: '2026-12-15' }),
    stay({ id: 'declined-out', propertyId: 'river', status: 'declined', checkIn: '2026-12-10', checkOut: '2026-12-16' }),
    stay({ id: 'real-out', propertyId: 'lindon', checkIn: '2026-12-12', checkOut: '2026-12-18' }),
    stay({
      id: 'cancelled-in',
      propertyId: 'lindon',
      status: 'cancelled',
      checkIn: '2026-12-18',
      checkOut: '2026-12-20',
      note: '9 guests',
    }),
    stay({ id: 'real-in', propertyId: 'lindon', checkIn: '2026-12-20', checkOut: '2026-12-22', note: '3 guests' }),
  ]);
  assert.deepEqual(
    report.turns.map((turn) => turn.checkout),
    ['2026-12-18', '2026-12-22'],
  );
  const first = report.turns[0];
  assert.ok(first);
  assert.equal(first.urgency, 'standard-turn');
  assert.equal(first.openNights, 2);
  assert.equal(first.nextHeadcount, 3);
  assert.equal(report.turns[1]?.openNights, null);
  assert.equal(report.counts.sameDay, 0);
});

test('hideLindon removes Lindon turns, counts, and dispatch lines', () => {
  const rows = [
    stay({ id: 'river', propertyId: 'river', checkIn: '2026-12-12', checkOut: '2026-12-15' }),
    stay({ id: 'ranch', propertyId: 'ranch', checkIn: '2026-12-12', checkOut: '2026-12-16' }),
    stay({
      id: 'lindon',
      propertyId: 'lindon',
      checkIn: '2026-12-12',
      checkOut: '2026-12-17',
      guestName: 'Lindon Guest',
      note: '5 guests',
    }),
  ];
  const hidden = sheet(rows, { hideLindon: true });
  const open = sheet(rows, { hideLindon: false });
  assert.deepEqual(
    hidden.turns.map((turn) => turn.house),
    ['river', 'ranch'],
  );
  assert.equal(Object.hasOwn(hidden.counts.byHouse, 'lindon'), false);
  assert.equal(hidden.counts.turns, 2);
  assert.equal(hidden.counts.byHouse.river, 1);
  assert.equal(hidden.counts.byHouse.ranch, 1);
  const brief = housekeepingBrief(hidden);
  const csv = housekeepingCsv(hidden);
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(csv, /lindon/i);
  assert.match(brief, /River House/);
  assert.match(brief, /Ranch House/);
  assert.equal(open.turns.some((turn) => turn.house === 'lindon'), true);
  assert.equal(open.counts.byHouse.lindon, 1);
  const forced = sheet(rows, { hideLindon: true, house: 'lindon' });
  assert.equal(forced.turns.some((turn) => turn.house === 'lindon'), false);
  assert.doesNotMatch(housekeepingBrief(forced), /lindon/i);
});

test('briefs and csv exports leave out guest pii, payouts, door codes, and wi-fi', () => {
  const report = sheet([
    stay({
      id: 'out',
      propertyId: 'ranch',
      checkIn: '2026-12-12',
      checkOut: '2026-12-15',
      guestName: 'Ada Lovelace',
      guestEmail: 'ada@example.com',
      guestPhone: '801-555-0199',
      payout: 18420,
      guestTotal: 22000,
      confirmationCode: 'HM-PII-8841',
      note: 'door code 4821 Wi-Fi password summit-pine Ada Lovelace',
    }),
    stay({
      id: 'in',
      propertyId: 'ranch',
      checkIn: '2026-12-15',
      checkOut: '2026-12-18',
      guestName: 'Bea Miner',
      guestEmail: 'bea@example.com',
      guestPhone: '801-555-0170',
      payout: 9100,
      confirmationCode: 'HM-PII-7722',
      note: 'Bea Miner · 6 guests · 801-555-0170 · bea@example.com · door code 9991 · wifi password summit-pine · $500',
    }),
  ]);
  const brief = housekeepingBrief(report);
  const csv = housekeepingCsv(report);
  const packed = `${brief}\n${csv}\n${JSON.stringify(report.turns)}`;
  assert.match(brief, /Headcount 6/);
  assert.match(csv, /"6"/);
  assert.match(brief, /Same-day turn/);
  for (const secret of [
    'Ada',
    'Lovelace',
    'Bea',
    'Miner',
    'ada@example.com',
    'bea@example.com',
    '801-555-0199',
    '801-555-0170',
    '18420',
    '22000',
    '9100',
    'HM-PII-8841',
    'HM-PII-7722',
    '4821',
    '9991',
    'summit-pine',
    'door code',
    'Wi-Fi',
    'wifi',
    'password',
    '$500',
    '$',
  ]) {
    assert.equal(packed.toLowerCase().includes(secret.toLowerCase()), false, secret);
  }
});

test('the look-ahead defaults to 30 days and includes the boundary day', () => {
  const edge = addDays(TODAY, 30);
  const past = addDays(TODAY, -1);
  const beyond = addDays(edge, 1);
  const rows = [
    stay({ id: 'today', propertyId: 'ranch', checkIn: '2026-12-01', checkOut: TODAY }),
    stay({ id: 'edge', propertyId: 'ranch', checkIn: '2026-12-20', checkOut: edge }),
    stay({ id: 'beyond', propertyId: 'ranch', checkIn: '2026-12-20', checkOut: beyond }),
    stay({ id: 'past', propertyId: 'river', checkIn: '2026-12-01', checkOut: past }),
  ];
  const report = buildHousekeepingDispatch(rows, { todayIso: TODAY });
  assert.equal(report.lookaheadDays, 30);
  assert.equal(report.through, edge);
  assert.deepEqual(
    report.turns.map((turn) => turn.checkout).sort(),
    [TODAY, edge].sort(),
  );
  const week = sheet(rows, { lookaheadDays: 7 });
  assert.equal(week.through, addDays(TODAY, 7));
  assert.equal(week.turns.some((turn) => turn.checkout === edge), false);
  assert.equal(week.turns.some((turn) => turn.checkout === TODAY), true);
});

test('the desk root is the housekeeping dispatch desk', () => {
  const lib = readFileSync(new URL('./housekeeping-dispatch.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/HousekeepingDispatchDesk.tsx', import.meta.url), 'utf8');
  assert.match(lib, /RIVER_UNIT_DETAIL/);
  assert.match(lib, /house-catalog/);
  assert.match(lib, /house-rules/);
  assert.match(lib, /from '\.\/api'/);
  assert.match(ui, /data-bot="housekeeping-dispatch-desk"/);
  assert.match(lib, /HOUSEKEEPING_LOOKAHEADS = \[7, 14, 30\]/);
  assert.match(ui, /housekeeping-lookahead-\$\{days\}/);
  assert.match(ui, /HOUSEKEEPING_LOOKAHEADS/);
  assert.match(ui, /housekeeping-copy-brief/);
  assert.match(ui, /housekeeping-export-csv/);
  assert.match(ui, /housekeeping-same-day-banner/);
  assert.match(ui, /hideLindon/);
});
