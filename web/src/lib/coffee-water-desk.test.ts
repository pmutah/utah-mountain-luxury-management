import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { CoffeeWaterDesk } from '../components/CoffeeWaterDesk.tsx';
import {
  BEVERAGE_CADENCE_DAYS,
  BEVERAGE_CATEGORIES,
  BEVERAGE_DUE_SOON_DAYS,
  BEVERAGE_HOUSES,
  BEVERAGE_STARTERS,
  COFFEE_WATER_STORAGE_KEY,
  HOUSE_CONTEXT,
  addBeverageCheckpoint,
  beverageCategoryAllowed,
  beverageNextDueIso,
  computeBeverageCadenceStatus,
  escapeBeverageCsvCell,
  exportBeverageCsv,
  exportBeverageJson,
  formatBeverageBriefText,
  listBeverageCheckpoints,
  listBeverageLogs,
  loadCoffeeWaterDesk,
  logBeverageService,
  removeBeverageCheckpoint,
  resetBeverageLedger,
  sanitizeBeverageState,
  saveCoffeeWaterDesk,
  scrubBeverageText,
  starterBeverageState,
  summarizeBeverage,
  type BeverageState,
  type BeverageStore,
  type BeverageWriteResult,
} from './coffee-water-desk.ts';

const LIB = readFileSync(new URL('./coffee-water-desk.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/CoffeeWaterDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-07-15';
const RIVER_FRIDGE = 'river:fridge_water_filter:lodge';
const RIVER_ICE = 'river:ice_maker_sanitize:lodge';
const RIVER_DESCALE = 'river:brewer_kettle_descale:lodge';
const RIVER_REC = 'river:rec_wing_beverage_zone:nook';
const RANCH_DESCALE = 'ranch:brewer_kettle_descale:kitchen';
const RANCH_ICE = 'ranch:ice_maker_sanitize:kitchen';
const RANCH_CASITA = 'ranch:casita_coffee_nook:casita';
const LINDON_FRIDGE = 'lindon:fridge_water_filter:kitchen';
const LINDON_PORCH = 'lindon:porch_mug_staging:porch';

function memoryStore(initial?: string): BeverageStore & { raw: () => string | null; writes: () => number } {
  const data = new Map<string, string>();
  let writes = 0;
  if (initial != null) data.set(COFFEE_WATER_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      writes += 1;
      data.set(key, value);
    },
    raw() {
      return data.has(COFFEE_WATER_STORAGE_KEY) ? (data.get(COFFEE_WATER_STORAGE_KEY) ?? null) : null;
    },
    writes() {
      return writes;
    },
  };
}

function must(result: BeverageWriteResult): Extract<BeverageWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function houseText(house: 'river' | 'ranch' | 'lindon'): string {
  return [HOUSE_CONTEXT[house], ...BEVERAGE_STARTERS.filter((row) => row.house === house).map((row) => `${row.zone} ${row.label}`)].join('\n');
}

function lindonSlice(raw: string): { checkpoints: unknown[]; logs: unknown[] } {
  const parsed = JSON.parse(raw) as {
    checkpoints: Array<{ house?: string; id?: string }>;
    logs: Array<{ house?: string; id?: string }>;
  };
  return {
    checkpoints: parsed.checkpoints.filter((row) => row.house === 'lindon' || (row.id ?? '').startsWith('lindon:') || (row.id ?? '').startsWith('custom:lindon:')),
    logs: parsed.logs.filter((row) => row.house === 'lindon' || (row.id ?? '').startsWith('lindon:')),
  };
}

test('starter checkpoints are unverified, the service log is empty, and nothing is invented', () => {
  assert.equal(COFFEE_WATER_STORAGE_KEY, 'uml-coffee-water-v1');
  assert.equal(BEVERAGE_DUE_SOON_DAYS, 7);
  assert.equal(BEVERAGE_CADENCE_DAYS.fridge_water_filter, 180);
  assert.equal(BEVERAGE_CADENCE_DAYS.brewer_kettle_descale, 30);
  assert.equal(BEVERAGE_CADENCE_DAYS.ice_maker_sanitize, 14);
  assert.ok(BEVERAGE_CATEGORIES.length >= 6);
  const fresh = starterBeverageState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.checkpoints.length, BEVERAGE_STARTERS.length);
  for (const row of BEVERAGE_STARTERS) {
    assert.equal(row.lastServicedIso, null);
    assert.equal(row.status, 'unverified');
    assert.equal(row.notes, '');
    assert.equal(row.custom, false);
    assert.equal(computeBeverageCadenceStatus(row, TODAY), 'unverified');
    const blob = `${row.zone} ${row.label}`;
    assert.equal(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
    assert.equal(/\$\s?\d/.test(blob), false);
    assert.equal(/@/.test(blob), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(blob), false);
    assert.equal(/\b(?:brita|everydrop|breville|keurig|ninja)\b/i.test(blob), false);
  }
  assert.equal(fresh.checkpoints.every((row) => row.lastServicedIso === null && row.status === 'unverified' && row.notes === ''), true);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(DESK, /801-\d{3}-\d{4}/);
  assert.match(DESK, /export function CoffeeWaterDesk\(\{ hideLindon = false, todayIso \}: CoffeeWaterDeskProps\)/);
  assert.match(DESK, /data-bot="coffee-water-desk"/);
  assert.match(LIB, /export function beverageCategoryAllowed/);
  assert.match(LIB, /export function computeBeverageCadenceStatus/);
});

test('house-truth guard keeps the Rec Wing on River, the casita on Ranch, and the porch on Lindon', () => {
  assert.equal(beverageCategoryAllowed('river', 'rec_wing_beverage_zone'), true);
  assert.equal(beverageCategoryAllowed('ranch', 'rec_wing_beverage_zone'), false);
  assert.equal(beverageCategoryAllowed('lindon', 'rec_wing_beverage_zone'), false);
  assert.equal(beverageCategoryAllowed('ranch', 'casita_coffee_nook'), true);
  assert.equal(beverageCategoryAllowed('river', 'casita_coffee_nook'), false);
  assert.equal(beverageCategoryAllowed('lindon', 'casita_coffee_nook'), false);
  assert.equal(beverageCategoryAllowed('ranch', 'game_room_drink_cooler'), true);
  assert.equal(beverageCategoryAllowed('river', 'game_room_drink_cooler'), false);
  assert.equal(beverageCategoryAllowed('lindon', 'game_room_drink_cooler'), false);
  assert.equal(beverageCategoryAllowed('lindon', 'porch_mug_staging'), true);
  assert.equal(beverageCategoryAllowed('river', 'porch_mug_staging'), false);
  assert.equal(beverageCategoryAllowed('ranch', 'porch_mug_staging'), false);
  assert.equal(beverageCategoryAllowed('nope', 'fridge_water_filter'), false);
  assert.equal(beverageCategoryAllowed('river', 'pool_table'), false);
  for (const category of ['main_coffee_station', 'fridge_water_filter', 'ice_maker_sanitize', 'brewer_kettle_descale', 'mug_glassware_par'] as const) {
    for (const house of BEVERAGE_HOUSES) assert.equal(beverageCategoryAllowed(house, category), true);
  }
  for (const row of BEVERAGE_STARTERS) assert.equal(beverageCategoryAllowed(row.house, row.category), true);

  const river = houseText('river');
  assert.match(river, /Main Lodge/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /secondary ice/i);
  assert.match(river, /septic-safe/i);
  assert.match(river, /harsh chemicals/i);
  assert.doesNotMatch(river, /casita|fenced yard|pool table|arcade|game room/i);

  const ranch = houseText('ranch');
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /kettle/i);
  assert.match(ranch, /carafe/i);
  assert.match(ranch, /game room/i);
  assert.match(ranch, /fridge ice and water/i);
  assert.doesNotMatch(ranch, /barrel sauna|septic|ev charger|rec wing|main lodge/i);

  const lindon = houseText('lindon');
  assert.match(lindon, /kitchen coffee/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /mug and glass par/i);
  assert.match(lindon, /drip brewer/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room|casita|rec wing|main lodge|pool table|arcade/i);
});

test('cadence math is UTC, month-end safe, and leap-day safe', () => {
  assert.equal(beverageNextDueIso('2026-01-31', 180), '2026-07-30');
  assert.equal(beverageNextDueIso('2026-01-31', 30), '2026-03-02');
  assert.equal(beverageNextDueIso('2024-01-31', 30), '2024-03-01');
  assert.equal(beverageNextDueIso('2025-01-31', 30), '2025-03-02');
  assert.equal(beverageNextDueIso('2026-03-31', 30), '2026-04-30');
  assert.equal(beverageNextDueIso('2024-02-29', 180), '2024-08-27');
  assert.equal(beverageNextDueIso('2024-02-29', 14), '2024-03-14');
  assert.equal(beverageNextDueIso('2026-02-31', 30), null);

  const fridge = { lastServicedIso: '2026-01-01', cadenceDays: 180, status: 'current' as const };
  assert.equal(computeBeverageCadenceStatus(fridge, '2026-06-22'), 'current');
  assert.equal(computeBeverageCadenceStatus(fridge, '2026-06-23'), 'due_soon');
  assert.equal(computeBeverageCadenceStatus(fridge, '2026-06-30'), 'due_soon');
  assert.equal(computeBeverageCadenceStatus(fridge, '2026-07-01'), 'overdue');

  const ice = { lastServicedIso: '2026-07-01', cadenceDays: 14, status: 'current' as const };
  assert.equal(computeBeverageCadenceStatus(ice, '2026-07-07'), 'current');
  assert.equal(computeBeverageCadenceStatus(ice, '2026-07-08'), 'due_soon');
  assert.equal(computeBeverageCadenceStatus(ice, '2026-07-15'), 'due_soon');
  assert.equal(computeBeverageCadenceStatus(ice, '2026-07-16'), 'overdue');

  const leap = { lastServicedIso: '2024-02-29', cadenceDays: 180, status: 'current' as const };
  assert.equal(computeBeverageCadenceStatus(leap, '2024-08-19'), 'current');
  assert.equal(computeBeverageCadenceStatus(leap, '2024-08-20'), 'due_soon');
  assert.equal(computeBeverageCadenceStatus(leap, '2024-08-27'), 'due_soon');
  assert.equal(computeBeverageCadenceStatus(leap, '2024-08-28'), 'overdue');

  const descale = { lastServicedIso: '2024-02-29', cadenceDays: 14, status: 'current' as const };
  assert.equal(computeBeverageCadenceStatus(descale, '2024-03-10'), 'due_soon');
  assert.equal(computeBeverageCadenceStatus(descale, '2024-03-15'), 'overdue');
  assert.equal(
    computeBeverageCadenceStatus({ ...descale, status: 'needs_service' }, '2024-03-10'),
    'needs_service',
  );
  assert.equal(computeBeverageCadenceStatus({ lastServicedIso: null, cadenceDays: 180, status: 'unverified' }, TODAY), 'unverified');
  assert.equal(computeBeverageCadenceStatus({ lastServicedIso: null, cadenceDays: 14, status: 'needs_service' }, TODAY), 'needs_service');
  assert.equal(computeBeverageCadenceStatus({ lastServicedIso: '2026-07-01', cadenceDays: 14, status: 'unverified' }, TODAY), 'unverified');
  assert.equal(computeBeverageCadenceStatus({ lastServicedIso: '2026-02-31', cadenceDays: 30, status: 'current' }, TODAY), 'unverified');
  assert.equal(
    computeBeverageCadenceStatus({ lastServicedIso: '2026-01-31', status: 'current', category: 'fridge_water_filter' }, '2026-07-30'),
    'due_soon',
  );
  assert.equal(computeBeverageCadenceStatus(null, TODAY), 'unverified');
});

test('scrubber strips door codes, Wi-Fi passwords, phones, prices, booking pitches, and wrong-house amenities', () => {
  assert.equal(scrubBeverageText('Septic-safe descale only.', 'river'), 'Septic-safe descale only.');
  assert.equal(scrubBeverageText('Detached casita coffee nook.', 'ranch'), 'Detached casita coffee nook.');
  assert.match(scrubBeverageText('Casita kettle and game room cooler.', 'ranch'), /Casita/);
  assert.match(scrubBeverageText('Casita kettle and game room cooler.', 'ranch'), /game room/i);

  const river = scrubBeverageText('The detached casita has a pool table and arcade off the fenced yard. Filter is clear.', 'river');
  assert.match(river, /Filter is clear/);
  assert.doesNotMatch(river, /casita|pool table|arcade|fenced yard/i);

  const secrets = scrubBeverageText(
    'Filter is clear. Book now. Door code is 2468. Wi-Fi password is secret1. Call 801-555-0199 about a $40 special offer.',
    'river',
  );
  assert.match(secrets, /Filter is clear/);
  assert.doesNotMatch(secrets, /2468|secret1|801|book now|special offer|\$/i);

  const priced = scrubBeverageText('The price is 40 for the cartridge. Filter is clear.', 'ranch');
  assert.match(priced, /Filter is clear/);
  assert.doesNotMatch(priced, /\b40\b|price is/i);

  const promo = scrubBeverageText('Use promo code SAVE20. Filter is clear.', 'lindon');
  assert.match(promo, /Filter is clear/);
  assert.doesNotMatch(promo, /SAVE20|promo code/i);

  assert.doesNotMatch(scrubBeverageText('Lockbox pin 998877. Filter is clear.', 'ranch'), /998877/);
  assert.doesNotMatch(scrubBeverageText('WiFi: riverstay Filter is clear.', 'river'), /riverstay/i);
  assert.doesNotMatch(scrubBeverageText('Septic-safe descale only.', 'ranch'), /septic/i);
  assert.doesNotMatch(scrubBeverageText('Barrel sauna and EV charger and Rec Wing stay out.', 'ranch'), /sauna|ev charger|rec wing/i);

  const lindon = scrubBeverageText('Hot tub, game room, detached casita, and Rec Wing. Mug par is fine.', 'lindon');
  assert.match(lindon, /Mug par is fine/);
  assert.doesNotMatch(lindon, /hot tub|game room|casita|rec wing/i);
  assert.equal(scrubBeverageText(42, 'river'), '');
  assert.equal(scrubBeverageText('Filter is clear.', 'cabin'), '');
});

test('custom checkpoints reject the wrong house and starter rows stay protected', () => {
  const starter = starterBeverageState();
  const denied = addBeverageCheckpoint(starter, {
    house: 'river',
    category: 'casita_coffee_nook',
    zone: 'Nook',
    label: 'Extra kettle',
  });
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.reason, 'house_rule');

  const yard = addBeverageCheckpoint(starter, {
    house: 'river',
    category: 'main_coffee_station',
    zone: 'Fenced yard',
    label: 'Drink station',
  });
  assert.equal(yard.ok, false);
  if (!yard.ok) assert.equal(yard.reason, 'amenity');

  const hiddenAdd = addBeverageCheckpoint(
    starter,
    { house: 'lindon', category: 'porch_mug_staging', zone: 'Porch', label: 'Extra mug tray' },
    { hideLindon: true },
  );
  assert.equal(hiddenAdd.ok, false);
  if (!hiddenAdd.ok) assert.equal(hiddenAdd.reason, 'hidden');

  const noted = must(
    addBeverageCheckpoint(starter, {
      house: 'river',
      category: 'mug_glassware_par',
      zone: 'Glassware',
      label: 'Spare mug shelf',
      notes: 'Par looks short. Door code is 1357.',
    }),
  );
  assert.equal(noted.checkpoint?.custom, true);
  assert.equal(noted.checkpoint?.status, 'unverified');
  assert.equal(noted.checkpoint?.lastServicedIso, null);
  assert.match(noted.checkpoint?.notes ?? '', /Par looks short/);
  assert.doesNotMatch(noted.checkpoint?.notes ?? '', /1357/);

  const added = must(
    addBeverageCheckpoint(starter, {
      house: 'ranch',
      category: 'casita_coffee_nook',
      zone: 'Casita',
      label: 'Extra carafe station',
    }),
  );
  assert.equal(added.checkpoint?.house, 'ranch');
  const removed = must(removeBeverageCheckpoint(added.state, added.checkpoint?.id ?? ''));
  assert.equal(removed.state.checkpoints.some((row) => row.id === added.checkpoint?.id), false);

  const blocked = removeBeverageCheckpoint(starter, RIVER_FRIDGE);
  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.equal(blocked.reason, 'protected');
    assert.equal(blocked.state.checkpoints.some((row) => row.id === RIVER_FRIDGE), true);
  }
  assert.equal(sanitizeBeverageState(starter).checkpoints.length, BEVERAGE_STARTERS.length);
});

test('service, filter, descale, and needs-service logs update the checkpoint', () => {
  const starter = starterBeverageState();
  assert.deepEqual(starter.logs, []);
  const serviced = must(
    logBeverageService(starter, { checkpointId: RIVER_DESCALE, action: 'serviced_verified', loggedIso: '2026-07-01', notes: 'Rinse finished.' }, { todayIso: TODAY }),
  );
  assert.equal(serviced.log?.id, 'river:log-1');
  assert.equal(serviced.log?.action, 'serviced_verified');
  assert.equal(serviced.checkpoint?.lastServicedIso, '2026-07-01');
  assert.equal(serviced.checkpoint?.status, 'current');
  assert.equal(computeBeverageCadenceStatus(serviced.checkpoint, TODAY), 'current');

  const replaced = must(
    logBeverageService(
      serviced.state,
      { checkpointId: RIVER_FRIDGE, action: 'filter_replaced', loggedIso: '2026-07-01', notes: 'Swapped. Door code is 2468. Call 801-555-0199.' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(replaced.log?.id, 'river:log-2');
  assert.match(replaced.log?.notes ?? '', /Swapped/);
  assert.doesNotMatch(replaced.log?.notes ?? '', /2468|801/);
  assert.equal(computeBeverageCadenceStatus(replaced.checkpoint, TODAY), 'current');

  const flagged = must(
    logBeverageService(replaced.state, { checkpointId: RIVER_ICE, action: 'needs_service', loggedIso: '2026-07-14' }, { todayIso: TODAY }),
  );
  assert.equal(flagged.checkpoint?.status, 'needs_service');
  assert.equal(computeBeverageCadenceStatus(flagged.checkpoint, TODAY), 'needs_service');

  const cleared = must(
    logBeverageService(flagged.state, { checkpointId: RIVER_ICE, action: 'descaled', loggedIso: '2026-07-15' }, { todayIso: TODAY }),
  );
  assert.equal(cleared.checkpoint?.status, 'current');
  assert.equal(computeBeverageCadenceStatus(cleared.checkpoint, '2026-07-15'), 'current');
  assert.equal(listBeverageLogs(cleared.state, { todayIso: TODAY }).length, 4);
});

test('filters narrow checkpoints by house, status, category, and search', () => {
  let state = starterBeverageState();
  state = must(logBeverageService(state, { checkpointId: RIVER_FRIDGE, action: 'filter_replaced', loggedIso: '2026-07-01' }, { todayIso: TODAY })).state;
  state = must(logBeverageService(state, { checkpointId: RIVER_ICE, action: 'needs_service', loggedIso: '2026-07-01' }, { todayIso: TODAY })).state;
  state = must(logBeverageService(state, { checkpointId: RANCH_DESCALE, action: 'descaled', loggedIso: '2026-06-01' }, { todayIso: TODAY })).state;
  state = must(logBeverageService(state, { checkpointId: RANCH_ICE, action: 'serviced_verified', loggedIso: '2026-07-08' }, { todayIso: TODAY })).state;

  const query = { todayIso: TODAY };
  assert.equal(listBeverageCheckpoints(state, { ...query, house: 'ranch' }).every((row) => row.house === 'ranch'), true);
  assert.equal(listBeverageCheckpoints(state, { ...query, house: 'ranch' }).some((row) => row.house === 'river'), false);
  assert.deepEqual(
    listBeverageCheckpoints(state, { ...query, category: 'casita_coffee_nook' }).map((row) => row.id),
    [RANCH_CASITA],
  );
  assert.deepEqual(
    listBeverageCheckpoints(state, { ...query, status: 'needs_service' }).map((row) => row.id),
    [RIVER_ICE],
  );
  assert.deepEqual(
    listBeverageCheckpoints(state, { ...query, status: 'overdue' }).map((row) => row.id),
    [RANCH_DESCALE],
  );
  assert.deepEqual(
    listBeverageCheckpoints(state, { ...query, house: 'river', status: 'current' }).map((row) => row.id),
    [RIVER_FRIDGE],
  );
  assert.deepEqual(
    listBeverageCheckpoints(state, { ...query, status: 'due_soon' }).map((row) => row.id),
    [RANCH_ICE],
  );
  const search = listBeverageCheckpoints(state, { ...query, search: 'secondary ice' });
  assert.deepEqual(search.map((row) => row.id), [RIVER_REC]);
  assert.equal(search[0]?.status, 'unverified');
  assert.deepEqual(listBeverageCheckpoints(state, { ...query, search: 'REC WING' }).map((row) => row.id), [RIVER_REC]);
  assert.deepEqual(listBeverageCheckpoints(state, { ...query, search: 'no such zone' }), []);
  assert.deepEqual(listBeverageCheckpoints(state, { ...query, hideLindon: true, house: 'lindon' }), []);
  assert.equal(listBeverageLogs(state, { ...query, house: 'river' }).every((row) => row.house === 'river'), true);
});

test('brief, CSV, and JSON quote cells and neutralize formula injection', () => {
  const added = must(
    addBeverageCheckpoint(starterBeverageState(), {
      house: 'river',
      category: 'main_coffee_station',
      zone: 'North, bar',
      label: '=HYPERLINK("a,b")',
      notes: 'say "hi"',
    }),
  );
  assert.equal(escapeBeverageCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeBeverageCsvCell('+1'), "'+1");
  assert.equal(escapeBeverageCsvCell('-1'), "'-1");
  assert.equal(escapeBeverageCsvCell('@sum'), "'@sum");
  assert.equal(escapeBeverageCsvCell('\t=cmd'), "'\t=cmd");
  assert.equal(escapeBeverageCsvCell('\r=cmd'), '"\'\r=cmd"');
  assert.equal(escapeBeverageCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeBeverageCsvCell('North, bar'), '"North, bar"');
  const escapedLabel = escapeBeverageCsvCell('=HYPERLINK("a,b")');
  assert.equal(escapedLabel, `"'=HYPERLINK(""a,b"")"`);

  const csv = exportBeverageCsv(added.state, { todayIso: TODAY });
  assert.match(csv, /^record,id,house,/);
  assert.ok(csv.includes(escapedLabel));
  assert.ok(csv.includes('"North, bar"'));
  assert.ok(csv.includes('"say ""hi"""'));
  assert.doesNotMatch(csv, /(^|\n)=/);

  const parsed = JSON.parse(exportBeverageJson(added.state, { todayIso: TODAY })) as {
    checkpoints: Array<{ label: string; zone: string; notes: string; custom: boolean }>;
    logs: unknown[];
  };
  const custom = parsed.checkpoints.find((row) => row.custom);
  assert.equal(custom?.label, '=HYPERLINK("a,b")');
  assert.equal(custom?.zone, 'North, bar');
  assert.equal(custom?.notes, 'say "hi"');

  const brief = formatBeverageBriefText(starterBeverageState(), { todayIso: TODAY });
  assert.match(brief, /Owner Beverage and Filter Brief/);
  assert.match(brief, /Lindon House/);
  assert.match(brief, /not recorded/);
  assert.match(brief, /No service or filter swaps recorded yet/);
  assert.doesNotMatch(brief, /801-\d{3}/);
  assert.doesNotMatch(brief, /\$\d/);
});

test('hideLindon omits Lindon from the desk and refuses Lindon mutations', () => {
  const seeded = must(
    logBeverageService(starterBeverageState(), { checkpointId: LINDON_FRIDGE, action: 'filter_replaced', loggedIso: '2026-01-15', notes: 'Cartridge swapped' }, { todayIso: TODAY }),
  );
  const visible = BEVERAGE_STARTERS.filter((row) => row.house !== 'lindon').length;
  const rows = listBeverageCheckpoints(seeded.state, { hideLindon: true, todayIso: TODAY });
  assert.equal(rows.some((row) => row.house === 'lindon'), false);
  assert.equal(rows.length, visible);
  const summary = summarizeBeverage(seeded.state, { hideLindon: true, todayIso: TODAY });
  assert.equal(summary.total, visible);
  assert.equal(summary.logCount, 0);
  const brief = formatBeverageBriefText(seeded.state, { hideLindon: true, todayIso: TODAY });
  const csv = exportBeverageCsv(seeded.state, { hideLindon: true, todayIso: TODAY });
  const json = exportBeverageJson(seeded.state, { hideLindon: true, todayIso: TODAY });
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(csv, /lindon/i);
  assert.doesNotMatch(json, /lindon/i);
  assert.match(brief, /Rec Wing/);
  assert.match(brief, /casita/i);
  const body = JSON.parse(json) as { partnerView: boolean; checkpoints: Array<{ house: string }> };
  assert.equal(body.partnerView, true);
  assert.equal(body.checkpoints.some((row) => row.house === 'lindon'), false);

  const refused = logBeverageService(
    seeded.state,
    { checkpointId: LINDON_FRIDGE, action: 'descaled', loggedIso: '2026-07-02' },
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'hidden');
  assert.equal(refused.state.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(sanitizeBeverageState(seeded.state).checkpoints.find((row) => row.id === LINDON_FRIDGE)?.lastServicedIso, '2026-01-15');

  const porch = must(addBeverageCheckpoint(seeded.state, { house: 'lindon', category: 'porch_mug_staging', zone: 'Porch', label: 'Extra mug tray' }));
  const removeHidden = removeBeverageCheckpoint(porch.state, porch.checkpoint?.id ?? '', { hideLindon: true });
  assert.equal(removeHidden.ok, false);
  if (!removeHidden.ok) assert.equal(removeHidden.reason, 'hidden');
  assert.equal(sanitizeBeverageState(porch.state).checkpoints.some((row) => row.id === porch.checkpoint?.id), true);
  assert.equal(listBeverageCheckpoints(seeded.state, { hideLindon: true, todayIso: TODAY }).some((row) => row.id === LINDON_PORCH), false);
});

test('partner save and reset keep stored Lindon rows intact', () => {
  const seeded = must(
    logBeverageService(
      starterBeverageState(),
      { checkpointId: LINDON_FRIDGE, action: 'filter_replaced', loggedIso: '2026-01-15', notes: 'Cartridge swapped' },
      { todayIso: TODAY },
    ),
  );
  const store = memoryStore();
  saveCoffeeWaterDesk(store, seeded.state);
  const parsed = JSON.parse(store.raw() ?? '') as { checkpoints: Array<Record<string, unknown>> };
  const lindonRow = parsed.checkpoints.find((row) => row.id === LINDON_FRIDGE);
  assert.ok(lindonRow);
  lindonRow.keepMe = 'intact-token';
  store.setItem(COFFEE_WATER_STORAGE_KEY, JSON.stringify(parsed));
  const before = lindonSlice(store.raw() ?? '');
  assert.equal((before.checkpoints as Array<{ keepMe?: string }>).some((row) => row.keepMe === 'intact-token'), true);

  const partner = loadCoffeeWaterDesk(store, { hideLindon: true });
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  const changed = must(
    logBeverageService(
      partner,
      { checkpointId: RIVER_DESCALE, action: 'descaled', loggedIso: '2026-07-01', notes: 'Septic-safe rinse' },
      { hideLindon: true, todayIso: TODAY },
    ),
  );
  saveCoffeeWaterDesk(store, changed.state, { hideLindon: true });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), before);

  const reset = resetBeverageLedger(loadCoffeeWaterDesk(store, { hideLindon: true }), { hideLindon: true });
  assert.equal(reset.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(reset.checkpoints.find((row) => row.id === RIVER_DESCALE)?.status, 'unverified');
  saveCoffeeWaterDesk(store, reset, { hideLindon: true });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), before);
  const reloaded = loadCoffeeWaterDesk(store, { hideLindon: false });
  assert.equal(reloaded.checkpoints.find((row) => row.id === LINDON_FRIDGE)?.lastServicedIso, '2026-01-15');
  assert.equal(reloaded.logs.some((row) => row.house === 'lindon' && row.action === 'filter_replaced'), true);
});

test('corrupt and throwing storage recovers without wiping Lindon', () => {
  const intact = JSON.stringify({
    version: 1,
    checkpoints: [{ house: 'lindon', id: LINDON_FRIDGE, keepMe: 'stay-put', category: 'fridge_water_filter' }],
    logs: [{ house: 'lindon', id: 'lindon:log-9', keepMe: 'log-stay' }],
  });
  const corrupt = memoryStore('{"version":2,"checkpoints":[{"house":"lindon","keepMe":"stay"}],"logs":[]}');
  const loaded = loadCoffeeWaterDesk(corrupt, { hideLindon: true });
  assert.equal(loaded.logs.length, 0);
  assert.equal(loaded.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(loaded.checkpoints.every((row) => row.status === 'unverified' && row.lastServicedIso === null), true);
  saveCoffeeWaterDesk(corrupt, loaded, { hideLindon: true });
  assert.equal(corrupt.raw(), '{"version":2,"checkpoints":[{"house":"lindon","keepMe":"stay"}],"logs":[]}');

  const broken = memoryStore('{');
  assert.doesNotThrow(() => {
    const recovered = loadCoffeeWaterDesk(broken, { hideLindon: true });
    saveCoffeeWaterDesk(broken, recovered, { hideLindon: true });
  });
  assert.equal(broken.raw(), '{');
  assert.equal(broken.writes(), 0);

  const kept = memoryStore(intact);
  const partnerView = loadCoffeeWaterDesk(kept, { hideLindon: true });
  saveCoffeeWaterDesk(kept, partnerView, { hideLindon: true });
  assert.deepEqual(lindonSlice(kept.raw() ?? ''), lindonSlice(intact));

  let writes = 0;
  const throwing: BeverageStore = {
    getItem() {
      throw new Error('storage blocked');
    },
    setItem() {
      writes += 1;
      throw new Error('storage blocked');
    },
  };
  assert.doesNotThrow(() => {
    const recovered = loadCoffeeWaterDesk(throwing, { hideLindon: true });
    assert.equal(recovered.checkpoints.some((row) => row.house === 'lindon'), false);
    assert.equal(recovered.logs.length, 0);
    saveCoffeeWaterDesk(throwing, recovered, { hideLindon: true });
    saveCoffeeWaterDesk(throwing, starterBeverageState(), { hideLindon: false });
  });
  assert.equal(writes, 1);
});

test('SSR renders the owner desk and a partner view with Lindon omitted', () => {
  const ownerCount = BEVERAGE_STARTERS.length;
  const partnerCount = BEVERAGE_STARTERS.filter((row) => row.house !== 'lindon').length;
  const owner = renderToStaticMarkup(createElement(CoffeeWaterDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(CoffeeWaterDesk, { hideLindon: true, todayIso: TODAY }));

  assert.match(owner, /data-bot="coffee-water-desk"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /data-storage-key="uml-coffee-water-v1"/);
  assert.match(owner, /data-today="2026-07-15"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Lindon foothills/);
  assert.match(owner, /covered porch/i);
  assert.match(owner, /Rec Wing/);
  assert.match(owner, /septic-safe/i);
  assert.match(owner, /detached casita/i);
  assert.match(owner, /game room/i);
  assert.match(owner, /Copy beverage brief/);
  assert.match(owner, /Export CSV/);
  assert.match(owner, /Export JSON/);
  assert.match(owner, /Reset ledger/);
  assert.match(owner, /No service or filter swaps recorded yet/);
  assert.match(owner, /data-bot="coffee-water-house-lindon"/);
  assert.match(owner, /data-house="lindon"/);
  assert.match(owner, new RegExp(`data-bot="coffee-water-kpi-total"[^>]*data-count="${ownerCount}"`));
  assert.match(owner, new RegExp(`data-bot="coffee-water-kpi-unverified"[^>]*data-count="${ownerCount}"`));
  assert.match(owner, /data-bot="coffee-water-kpi-needs-service"[^>]*data-count="0"/);
  assert.match(owner, /data-bot="coffee-water-log-count"[^>]*data-count="0"/);

  assert.match(partner, /data-bot="coffee-water-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-storage-key="uml-coffee-water-v1"/);
  assert.match(partner, /Provo Canyon/);
  assert.match(partner, /Rec Wing/);
  assert.match(partner, /septic-safe/i);
  assert.match(partner, /casita/i);
  assert.match(partner, /game room/i);
  assert.match(partner, /Foothill estate/);
  assert.match(partner, /Copy beverage brief/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /covered porch/i);
  assert.doesNotMatch(partner, /hot tub/i);
  assert.doesNotMatch(partner, /barrel sauna/i);
  assert.doesNotMatch(partner, /fenced yard/i);
  assert.doesNotMatch(partner, /pool table/i);
  assert.doesNotMatch(partner, /arcade/i);
  assert.doesNotMatch(partner, /ev charger/i);
  assert.doesNotMatch(partner, /data-house="lindon"/);
  assert.doesNotMatch(partner, /data-bot="coffee-water-house-lindon"/);
  assert.doesNotMatch(partner, /data-bot="coffee-water-category-porch_mug_staging"/);
  assert.match(partner, new RegExp(`data-bot="coffee-water-kpi-total"[^>]*data-count="${partnerCount}"`));
  assert.match(partner, new RegExp(`data-bot="coffee-water-kpi-unverified"[^>]*data-count="${partnerCount}"`));
});
