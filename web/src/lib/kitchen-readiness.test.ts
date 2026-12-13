import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { KitchenReadinessDesk } from '../components/KitchenReadinessDesk.tsx';
import {
  KITCHEN_CATEGORIES,
  KITCHEN_CHECKPOINTS,
  KITCHEN_DUE_SOON_DAYS,
  KITCHEN_HOUSES,
  KITCHEN_STORAGE_KEY,
  defaultKitchenCadence,
  deleteKitchenLog,
  evaluateKitchenCheckpoint,
  exportKitchenCsv,
  exportKitchenJson,
  formatKitchenBriefText,
  isKitchenIso,
  listKitchenCheckpoints,
  listKitchenLogs,
  loadKitchenReadiness,
  markKitchenChecked,
  recordKitchenService,
  resetVisibleKitchen,
  saveKitchenReadiness,
  scrubKitchenText,
  starterKitchenState,
  summarizeKitchen,
  updateKitchenCheckpoint,
  visibleKitchenHouses,
  type KitchenHouseId,
  type KitchenState,
  type KitchenStore,
  type KitchenWriteResult,
} from './kitchen-readiness.ts';

const LIB = readFileSync(new URL('./kitchen-readiness.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/KitchenReadinessDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-06-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;

function memoryStore(): KitchenStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(KITCHEN_STORAGE_KEY) ? (data.get(KITCHEN_STORAGE_KEY) ?? null) : null;
    },
  };
}

function shift(iso: string, delta: number): string {
  const parts = iso.split('-').map((part) => Number(part));
  const year = parts[0] ?? 0;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return new Date(Date.UTC(year, month - 1, day + delta)).toISOString().slice(0, 10);
}

function must(result: KitchenWriteResult): Extract<KitchenWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function houseText(house: KitchenHouseId): string {
  return KITCHEN_CHECKPOINTS.filter((row) => row.house === house)
    .map((row) => `${row.zone} ${row.label} ${row.notes}`)
    .join('\n');
}

function lindonSlice(raw: string): { checkpoints: unknown[]; logs: unknown[] } {
  const parsed = JSON.parse(raw) as { checkpoints: Array<{ house?: string }>; logs: Array<{ house?: string }> };
  return {
    checkpoints: parsed.checkpoints.filter((row) => row.house === 'lindon'),
    logs: parsed.logs.filter((row) => row.house === 'lindon'),
  };
}

test('starter checkpoints are unlogged and the service log is empty', () => {
  assert.equal(KITCHEN_STORAGE_KEY, 'uml-kitchen-readiness-v1');
  assert.ok(KITCHEN_CHECKPOINTS.length >= 12);
  const fresh = starterKitchenState();
  assert.equal(fresh.version, 1);
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.checkpoints.length, KITCHEN_CHECKPOINTS.length);
  assert.equal(fresh.checkpoints.some((row) => row.house === 'lindon'), true);
  assert.equal(starterKitchenState({ hideLindon: true }).checkpoints.some((row) => row.house === 'lindon'), false);
  for (const row of KITCHEN_CHECKPOINTS) {
    assert.equal(row.lastCheckedIso, null);
    assert.equal(row.notes, '');
    assert.equal(row.condition, 'watch');
    assert.equal(row.cadenceDays, defaultKitchenCadence(row.category));
    assert.equal(evaluateKitchenCheckpoint(row, TODAY), 'unlogged');
    assert.equal(PHONE.test(`${row.zone} ${row.label}`), false);
    assert.equal(PRICE.test(`${row.zone} ${row.label}`), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(row.label), false);
    assert.equal(/@/.test(row.label), false);
    assert.equal(/\b(?:model|serial|sku)\b/i.test(`${row.zone} ${row.label}`), false);
  }
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(DESK, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(DESK, /\$\d/);
  assert.doesNotMatch(LIB, /whirlpool|kitchenaid|bosch|samsung|sub-zero|traeger|weber|breville|cuisinart|thermador|viking|frigidaire|maytag/i);
  assert.doesNotMatch(DESK, /whirlpool|kitchenaid|bosch|samsung|sub-zero|traeger|weber|breville|cuisinart|thermador|viking|frigidaire|maytag/i);
  assert.doesNotMatch(LIB, /50\s*\/\s*50|partner contribution/i);
  assert.doesNotMatch(DESK, /50\s*\/\s*50|partner contribution/i);
  const empty = loadKitchenReadiness(memoryStore());
  assert.equal(empty.logs.length, 0);
  assert.equal(empty.checkpoints.every((row) => row.lastCheckedIso === null && row.condition === 'watch'), true);
});

test('kitchen checkpoints stay house-true', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /Main Lodge/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /ovens and range/);
  assert.match(river, /spray-arm/);
  assert.match(river, /garbage disposal/);
  assert.match(river, /ice-maker/);
  assert.match(river, /water filter/);
  assert.match(river, /Coffee makers/);
  assert.match(river, /Blenders/);
  assert.match(river, /griddles/);
  assert.match(river, /toasters/);
  assert.match(river, /knife-block/);
  assert.match(river, /large-pot/);
  assert.match(river, /Outdoor grill grate and burner/);
  assert.doesNotMatch(river, /fenced yard|pool table|pool-table|arcade|casita|game room|coffee station/i);
  assert.match(ranch, /Main kitchen appliances/);
  assert.match(ranch, /appliance filter/);
  assert.match(ranch, /Detached casita/);
  assert.match(ranch, /descaling/);
  assert.match(ranch, /servingware/);
  assert.match(ranch, /Large-group/);
  assert.match(ranch, /patio prep/);
  assert.match(ranch, /Outdoor grill/);
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront|\briver\b|\blindon\b|coffee station/i);
  assert.match(lindon, /dishwasher and fridge filter/);
  assert.match(lindon, /Coffee station/);
  assert.match(lindon, /small-electrics/);
  assert.match(lindon, /utensil/);
  assert.match(lindon, /barbecue/);
  assert.match(lindon, /grate and burner/);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room|\briver\b|casita|Main Lodge|Recreation Wing/i);
  for (const house of KITCHEN_HOUSES) {
    for (const category of KITCHEN_CATEGORIES) {
      assert.equal(
        KITCHEN_CHECKPOINTS.some((row) => row.house === house && row.category === category),
        true,
        `${house} ${category}`,
      );
    }
  }
});

test('UTC cadence status stays deterministic', () => {
  assert.equal(KITCHEN_DUE_SOON_DAYS, 7);
  assert.equal(isKitchenIso('2024-02-29'), true);
  assert.equal(isKitchenIso('2025-02-29'), false);
  assert.equal(isKitchenIso('2026-02-31'), false);
  assert.equal(shift('2026-03-08', -1), '2026-03-07');
  const cadence = 90;
  assert.equal(evaluateKitchenCheckpoint({ lastCheckedIso: null, cadenceDays: cadence }, TODAY), 'unlogged');
  assert.equal(evaluateKitchenCheckpoint({ lastCheckedIso: '', cadenceDays: cadence }, TODAY), 'unlogged');
  assert.equal(evaluateKitchenCheckpoint({ lastCheckedIso: TODAY, cadenceDays: cadence }, TODAY), 'current');
  assert.equal(evaluateKitchenCheckpoint({ lastCheckedIso: shift(TODAY, 3), cadenceDays: cadence }, TODAY), 'current');
  assert.equal(
    evaluateKitchenCheckpoint({ lastCheckedIso: shift(TODAY, -(cadence - KITCHEN_DUE_SOON_DAYS - 1)), cadenceDays: cadence }, TODAY),
    'current',
  );
  assert.equal(
    evaluateKitchenCheckpoint({ lastCheckedIso: shift(TODAY, -(cadence - KITCHEN_DUE_SOON_DAYS)), cadenceDays: cadence }, TODAY),
    'due_soon',
  );
  assert.equal(evaluateKitchenCheckpoint({ lastCheckedIso: shift(TODAY, -cadence), cadenceDays: cadence }, TODAY), 'due_soon');
  assert.equal(evaluateKitchenCheckpoint({ lastCheckedIso: shift(TODAY, -(cadence + 1)), cadenceDays: cadence }, TODAY), 'overdue');
  assert.equal(evaluateKitchenCheckpoint({ lastCheckedIso: '2026-03-07', cadenceDays: 90 }, '2026-03-08'), 'current');
  assert.equal(evaluateKitchenCheckpoint({ lastCheckedIso: '2025-12-02', cadenceDays: 30 }, '2026-01-01'), 'due_soon');
  assert.equal(evaluateKitchenCheckpoint({ lastCheckedIso: '2025-12-10', cadenceDays: 30 }, '2026-01-01'), 'current');
  assert.equal(evaluateKitchenCheckpoint({ lastCheckedIso: '2025-11-30', cadenceDays: 30 }, '2026-01-01'), 'overdue');
  const onWindow = evaluateKitchenCheckpoint({ lastCheckedIso: shift('2026-12-12', -7), cadenceDays: 14 }, '2026-12-12');
  const stillInside = evaluateKitchenCheckpoint({ lastCheckedIso: shift('2026-12-12', -6), cadenceDays: 14 }, '2026-12-12');
  assert.equal(onWindow, 'due_soon');
  assert.equal(stillInside, 'current');
});

test('hideLindon filters checkpoints, KPIs, the brief, CSV, and JSON', () => {
  const seeded = must(
    updateKitchenCheckpoint(
      starterKitchenState(),
      'lindon:barbecue',
      { lastCheckedIso: '2020-01-01', notes: 'Barbecue grate wiped down', condition: 'ready' },
      { todayIso: TODAY },
    ),
  );
  const withLog = must(
    recordKitchenService(
      seeded.state,
      {
        house: 'lindon',
        category: 'outdoor_grill',
        kind: 'check',
        checkpointId: 'lindon:barbecue',
        label: 'Barbecue grate wiped down',
        notes: 'Burners lit evenly',
        loggedIso: '2020-01-02',
        condition: 'ready',
      },
      { todayIso: TODAY },
    ),
  );
  const marked = must(markKitchenChecked(withLog.state, 'river:outdoor-grill', { todayIso: '2026-12-12' }));
  const ranchNoted = must(
    recordKitchenService(
      marked.state,
      {
        house: 'ranch',
        category: 'outdoor_grill',
        kind: 'check',
        checkpointId: 'ranch:outdoor-grill',
        label: 'Grill grate checked near Lindon',
        notes: 'Patio prep done',
        loggedIso: '2026-12-12',
        condition: 'ready',
      },
      { todayIso: '2026-12-12' },
    ),
  );
  const partner = { hideLindon: true, todayIso: '2026-12-12' };
  const checkpoints = listKitchenCheckpoints(ranchNoted.state, partner);
  const logs = listKitchenLogs(ranchNoted.state, partner);
  const summary = summarizeKitchen(ranchNoted.state, partner);
  const visible = KITCHEN_CHECKPOINTS.filter((row) => row.house !== 'lindon').length;
  assert.equal(checkpoints.length, visible);
  assert.equal(checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(logs.some((row) => row.house === 'lindon'), false);
  assert.equal(summary.total, visible);
  assert.equal(summary.current, 2);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.partnerView, true);
  assert.deepEqual(visibleKitchenHouses({ hideLindon: true }), ['river', 'ranch']);
  const brief = formatKitchenBriefText(ranchNoted.state, partner);
  const csv = exportKitchenCsv(ranchNoted.state, partner);
  const json = exportKitchenJson(ranchNoted.state, partner);
  const parsed = JSON.parse(json) as {
    checkpoints: Array<{ house: string }>;
    logs: Array<{ house: string }>;
    partnerView: boolean;
  };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(parsed.logs.some((row) => row.house === 'lindon'), false);
  for (const blob of [brief, csv, json]) {
    assert.doesNotMatch(blob, /lindon/i);
    assert.doesNotMatch(blob, /Barbecue grate wiped down/);
    assert.doesNotMatch(blob, /2020-01-01/);
  }
  assert.match(brief, /Kitchen Turnover Brief/);
  assert.match(brief, /Provo Canyon River House/);
  assert.match(brief, /Ranch House/);
  assert.match(brief, /Grill grate checked near/);
  const owner = formatKitchenBriefText(ranchNoted.state, { hideLindon: false, todayIso: '2026-12-12' });
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Barbecue grate wiped down/);
});

test('hideLindon save and reset preserve Lindon rows and refuse Lindon mutations', () => {
  const store = memoryStore();
  const seeded = must(
    updateKitchenCheckpoint(
      starterKitchenState(),
      'lindon:barbecue',
      { lastCheckedIso: '2025-11-02', notes: 'Barbecue grate wiped down', condition: 'watch' },
      { todayIso: '2025-11-02' },
    ),
  );
  const logged = must(
    recordKitchenService(
      seeded.state,
      {
        house: 'lindon',
        category: 'outdoor_grill',
        kind: 'check',
        checkpointId: 'lindon:barbecue',
        label: 'Barbecue grate wiped down',
        notes: 'Burners lit evenly',
        loggedIso: '2025-11-02',
        condition: 'watch',
      },
      { todayIso: '2025-11-02' },
    ),
  );
  saveKitchenReadiness(store, logged.state, { hideLindon: false, todayIso: '2025-11-02' });
  const raw = store.raw();
  if (raw == null) throw new Error('storage missing');
  const parsed = JSON.parse(raw) as { checkpoints: Array<Record<string, unknown>> };
  const barbecue = parsed.checkpoints.find((row) => row.id === 'lindon:barbecue');
  if (!barbecue) throw new Error('lindon barbecue missing');
  barbecue.witness = 'keep-me';
  store.setItem(KITCHEN_STORAGE_KEY, JSON.stringify(parsed));
  const snapshot = lindonSlice(store.raw() ?? '');

  const partnerOpts = { hideLindon: true, todayIso: '2026-12-12' };
  const partner = loadKitchenReadiness(store, partnerOpts);
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.logs.some((row) => row.house === 'lindon'), false);
  const refusedMark = markKitchenChecked(partner, 'lindon:barbecue', partnerOpts);
  const refusedUpdate = updateKitchenCheckpoint(partner, 'lindon:barbecue', { notes: 'changed', lastCheckedIso: '2026-01-01', condition: 'ready' }, partnerOpts);
  const refusedAdd = recordKitchenService(
    partner,
    { house: 'lindon', category: 'outdoor_grill', kind: 'check', label: 'Should not save', loggedIso: '2026-12-12' },
    partnerOpts,
  );
  const refusedDelete = deleteKitchenLog(logged.state, 'lindon:log-1', partnerOpts);
  assert.equal(refusedMark.ok, false);
  assert.equal(refusedUpdate.ok, false);
  assert.equal(refusedAdd.ok, false);
  assert.equal(refusedDelete.ok, false);
  if (!refusedMark.ok) assert.equal(refusedMark.reason, 'hidden');
  if (!refusedAdd.ok) assert.equal(refusedAdd.state.checkpoints.some((row) => row.house === 'lindon'), false);
  saveKitchenReadiness(store, refusedMark.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);

  const riverDone = must(markKitchenChecked(partner, 'river:outdoor-grill', partnerOpts));
  const ranchLog = must(
    recordKitchenService(
      riverDone.state,
      {
        house: 'ranch',
        category: 'cookware_knives',
        kind: 'knife_sharpen',
        checkpointId: 'ranch:cookware',
        label: 'Knives sharpened and servingware counted',
        notes: 'Casita kitchenette was staged',
        loggedIso: '2026-12-12',
        condition: 'ready',
      },
      partnerOpts,
    ),
  );
  saveKitchenReadiness(store, ranchLog.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterEdit = JSON.parse(store.raw() ?? '') as { checkpoints: Array<{ id: string; lastCheckedIso: string | null }> };
  assert.equal(afterEdit.checkpoints.find((row) => row.id === 'river:outdoor-grill')?.lastCheckedIso, '2026-12-12');

  const reset = resetVisibleKitchen(loadKitchenReadiness(store, partnerOpts), partnerOpts);
  saveKitchenReadiness(store, reset, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterReset = JSON.parse(store.raw() ?? '') as {
    checkpoints: Array<{ id: string; lastCheckedIso: string | null }>;
    logs: Array<{ house: string }>;
  };
  assert.equal(afterReset.checkpoints.find((row) => row.id === 'river:outdoor-grill')?.lastCheckedIso, null);
  assert.equal(afterReset.logs.some((row) => row.house === 'ranch'), false);
  assert.equal(afterReset.logs.some((row) => row.house === 'lindon'), true);
});

test('scrubber removes phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities', () => {
  const river = scrubKitchenText(
    'Call 801-555-0134 or owner@example.com. Budget $45 and 45 dollars. Door code is 4488. Wi-Fi password CanyonGuest. The fenced yard has a pool table and arcade.',
    { house: 'river' },
  );
  for (const banned of ['801-555-0134', 'owner@example.com', '$45', '45 dollars', '4488', 'CanyonGuest', 'fenced yard', 'pool table', 'arcade']) {
    assert.equal(river.toLowerCase().includes(banned.toLowerCase()), false, banned);
  }
  const ranch = scrubKitchenText('The barrel sauna and septic and EV charger sit on the riverfront.', { house: 'ranch' });
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront/i);
  const keptRanch = scrubKitchenText('Check the detached casita kitchenette and the large-group servingware', { house: 'ranch' });
  assert.match(keptRanch, /detached casita/);
  assert.match(keptRanch, /servingware/);
  const lindon = scrubKitchenText('Hot tub, barrel sauna, septic, EV charger, and game room.', { house: 'lindon' });
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room/i);
  const keptRiver = scrubKitchenText('Check the ice-maker, garbage disposal, and Recreation Wing coffee makers', { house: 'river' });
  assert.match(keptRiver, /ice-maker/);
  assert.match(keptRiver, /garbage disposal/);
  assert.match(keptRiver, /Recreation Wing/);
  const keptLindon = scrubKitchenText('Descale the coffee station and check the barbecue grill grate', { house: 'lindon' });
  assert.match(keptLindon, /coffee station/);
  assert.match(keptLindon, /barbecue/);
  const bare = scrubKitchenText('Email owner@example.com about the $12 filter');
  assert.equal(bare.toLowerCase().includes('owner@example.com'), false);
  assert.equal(bare.includes('$12'), false);
  const refused = recordKitchenService(
    starterKitchenState(),
    { house: 'river', category: 'major_appliance', kind: 'check', label: 'pool table', loggedIso: TODAY },
    { todayIso: TODAY },
  );
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'amenity');
});

test('corrupt storage recovers to starter defaults and a partner save leaves it untouched', () => {
  const store = memoryStore();
  store.setItem(KITCHEN_STORAGE_KEY, '{not json');
  const recovered = loadKitchenReadiness(store, { hideLindon: false, todayIso: TODAY });
  assert.equal(recovered.logs.length, 0);
  assert.equal(recovered.checkpoints.length, KITCHEN_CHECKPOINTS.length);
  assert.equal(recovered.checkpoints.every((row) => row.lastCheckedIso === null && row.notes === '' && row.condition === 'watch'), true);
  const hidden = loadKitchenReadiness(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.checkpoints.some((row) => row.house === 'lindon'), false);
  saveKitchenReadiness(store, hidden, { hideLindon: true, todayIso: TODAY });
  assert.equal(store.raw(), '{not json');
  saveKitchenReadiness(store, recovered, { hideLindon: false, todayIso: TODAY });
  const repaired = loadKitchenReadiness(store, { todayIso: TODAY });
  assert.equal(repaired.checkpoints.every((row) => row.lastCheckedIso === null), true);
  assert.equal(repaired.logs.length, 0);
  store.setItem(KITCHEN_STORAGE_KEY, JSON.stringify({ version: 99, checkpoints: [], logs: [] }));
  const wrongVersion = loadKitchenReadiness(store);
  assert.equal(wrongVersion.checkpoints.length, KITCHEN_CHECKPOINTS.length);
  assert.equal(wrongVersion.logs.length, 0);
  store.setItem(KITCHEN_STORAGE_KEY, JSON.stringify({ version: 1, checkpoints: {}, logs: [] }));
  const badShape = loadKitchenReadiness(store);
  assert.equal(badShape.checkpoints.length, KITCHEN_CHECKPOINTS.length);
  assert.equal(badShape.logs.length, 0);
});

test('service logs update the checkpoint date and condition and persist', () => {
  const store = memoryStore();
  const opts = { hideLindon: false, todayIso: '2026-12-12' };
  let state: KitchenState = loadKitchenReadiness(store, opts);
  state = must(markKitchenChecked(state, 'river:outdoor-grill', opts)).state;
  state = must(updateKitchenCheckpoint(state, 'river:outdoor-grill', { notes: 'Grate was clear' }, opts)).state;
  const grill = state.checkpoints.find((row) => row.id === 'river:outdoor-grill');
  assert.equal(grill?.lastCheckedIso, '2026-12-12');
  assert.equal(grill?.condition, 'ready');
  assert.equal(grill?.notes, 'Grate was clear');
  assert.equal(evaluateKitchenCheckpoint(grill, '2026-12-12'), 'current');
  const swapped = must(
    recordKitchenService(
      state,
      {
        house: 'river',
        category: 'water_ice_filter',
        kind: 'filter_swap',
        checkpointId: 'river:lodge-fridge-filter',
        label: 'Fridge water filter swapped',
        notes: 'Ice-maker ran after the swap',
        loggedIso: '2026-11-01',
        condition: 'watch',
      },
      opts,
    ),
  );
  state = swapped.state;
  assert.equal(state.checkpoints.find((row) => row.id === 'river:lodge-fridge-filter')?.lastCheckedIso, '2026-11-01');
  assert.equal(state.checkpoints.find((row) => row.id === 'river:lodge-fridge-filter')?.condition, 'watch');
  assert.equal(evaluateKitchenCheckpoint(state.checkpoints.find((row) => row.id === 'river:lodge-fridge-filter'), '2026-12-12'), 'current');
  const descaled = must(
    recordKitchenService(
      state,
      {
        house: 'river',
        category: 'small_electric',
        kind: 'descale',
        checkpointId: 'river:coffee-descale',
        label: 'Coffee makers descaled',
        loggedIso: '2026-12-01',
        condition: 'ready',
      },
      opts,
    ),
  );
  state = descaled.state;
  const replaced = must(
    recordKitchenService(
      state,
      {
        house: 'ranch',
        category: 'small_electric',
        kind: 'replacement',
        checkpointId: 'ranch:small-electrics',
        label: 'Griddle needs a replacement before the next group',
        loggedIso: '2026-12-12',
        condition: 'needs_action',
      },
      opts,
    ),
  );
  state = replaced.state;
  assert.equal(state.checkpoints.find((row) => row.id === 'ranch:small-electrics')?.condition, 'needs_action');
  assert.equal(state.logs.length, 3);
  saveKitchenReadiness(store, state, opts);
  const reloaded = loadKitchenReadiness(store, opts);
  assert.equal(reloaded.checkpoints.find((row) => row.id === 'river:outdoor-grill')?.notes, 'Grate was clear');
  assert.equal(reloaded.checkpoints.find((row) => row.id === 'river:lodge-fridge-filter')?.condition, 'watch');
  assert.equal(reloaded.logs.find((row) => row.kind === 'filter_swap')?.label, 'Fridge water filter swapped');
  assert.equal(reloaded.logs.find((row) => row.kind === 'descale')?.checkpointId, 'river:coffee-descale');
  const mismatch = recordKitchenService(
    reloaded,
    { house: 'river', category: 'outdoor_grill', kind: 'filter_swap', label: 'Swap the grill filter', loggedIso: '2026-12-12' },
    opts,
  );
  assert.equal(mismatch.ok, false);
  if (!mismatch.ok) assert.equal(mismatch.reason, 'invalid');
  const removed = must(deleteKitchenLog(reloaded, descaled.log?.id ?? '', opts));
  saveKitchenReadiness(store, removed.state, opts);
  const afterDelete = loadKitchenReadiness(store, opts);
  assert.equal(afterDelete.logs.some((row) => row.kind === 'descale'), false);
  assert.equal(afterDelete.checkpoints.find((row) => row.id === 'river:coffee-descale')?.lastCheckedIso, '2026-12-01');
  const badDate = updateKitchenCheckpoint(afterDelete, 'ranch:main-appliances', { lastCheckedIso: '2026-02-31' }, opts);
  assert.equal(badDate.ok, false);
});

test('CSV quotes commas and quotes and neutralizes formula prefixes', () => {
  let state = starterKitchenState({ todayIso: TODAY });
  const specs = [
    { label: '=1+1, now', notes: 'He said "salt, sand"' },
    { label: '+cmd now', notes: 'plain plus' },
    { label: '-10+20 now', notes: 'plain minus' },
    { label: '@sum now', notes: 'plain at' },
  ];
  for (const spec of specs) {
    state = must(
      recordKitchenService(
        state,
        {
          house: 'river',
          category: 'major_appliance',
          kind: 'check',
          label: spec.label,
          notes: spec.notes,
          loggedIso: '2026-12-01',
          condition: 'ready',
        },
        { todayIso: TODAY },
      ),
    ).state;
  }
  const csv = exportKitchenCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /"'=1\+1, now"/);
  assert.match(csv, /"He said ""salt, sand"""/);
  assert.match(csv, /'\+cmd now/);
  assert.match(csv, /'-10\+20 now/);
  assert.match(csv, /'@sum now/);
  assert.doesNotMatch(csv, /lindon/i);
  const header = csv.split('\n')[0] ?? '';
  assert.match(header, /^record,id,house,/);
});

test('category filter keeps one category and still honors hideLindon', () => {
  const grills = listKitchenCheckpoints(starterKitchenState(), { category: 'outdoor_grill', todayIso: '2026-12-12' });
  assert.ok(grills.length > 0);
  assert.equal(grills.every((row) => row.category === 'outdoor_grill'), true);
  assert.equal(new Set(grills.map((row) => row.house)).size, 3);
  const partnerGrills = listKitchenCheckpoints(starterKitchenState(), { hideLindon: true, category: 'outdoor_grill', todayIso: '2026-12-12' });
  assert.equal(partnerGrills.every((row) => row.category === 'outdoor_grill' && row.house !== 'lindon'), true);
  assert.equal(partnerGrills.length, 2);
  const partnerElectrics = KITCHEN_CHECKPOINTS.filter((row) => row.house !== 'lindon' && row.category === 'small_electric').length;
  const summary = summarizeKitchen(starterKitchenState(), { hideLindon: true, category: 'small_electric', todayIso: '2026-06-01' });
  assert.equal(summary.total, partnerElectrics);
  assert.ok(summary.total > partnerGrills.length);
  assert.equal(summary.unlogged, summary.total);
  assert.equal(summary.current, 0);
  assert.equal(summary.partnerView, true);
  const brief = formatKitchenBriefText(starterKitchenState(), { hideLindon: true, category: 'outdoor_grill', todayIso: '2026-12-12' });
  assert.match(brief, /Category filter: Outdoor grill/);
  assert.doesNotMatch(brief, /lindon/i);
});

test('the desk renders for the owner and stays free of Lindon in a partner session', () => {
  assert.match(DESK, /export type KitchenReadinessDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(DESK, /export function KitchenReadinessDesk\(\{ hideLindon = false, todayIso \}: KitchenReadinessDeskProps\)/);
  assert.match(DESK, /data-bot="kitchen-readiness-desk"/);
  const owner = renderToStaticMarkup(createElement(KitchenReadinessDesk, { hideLindon: false, todayIso: '2026-12-12' }));
  const partner = renderToStaticMarkup(createElement(KitchenReadinessDesk, { hideLindon: true, todayIso: '2026-12-12' }));
  const visible = KITCHEN_CHECKPOINTS.filter((row) => row.house !== 'lindon').length;
  assert.match(owner, /data-bot="kitchen-readiness-desk"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /coffee station/i);
  assert.match(owner, /barbecue/i);
  assert.match(owner, /Log check today/);
  assert.match(owner, /Add Service Log/);
  assert.match(owner, /Copy Brief/);
  assert.match(owner, /Export CSV/);
  assert.match(owner, /Export JSON/);
  assert.match(owner, /Reset Visible/);
  assert.match(owner, /Total Checkpoints/);
  assert.match(owner, new RegExp(`data-bot="kitchen-kpi-total"[^>]*data-count="${KITCHEN_CHECKPOINTS.length}"`));
  assert.match(partner, /data-bot="kitchen-readiness-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /Main Lodge/);
  assert.match(partner, /Recreation Wing/);
  assert.match(partner, /Detached casita/);
  assert.match(partner, new RegExp(`data-bot="kitchen-kpi-unlogged"[^>]*data-count="${visible}"`));
  assert.match(partner, /Log check today/);
  assert.match(partner, /Add Service Log/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /coffee station/i);
  assert.doesNotMatch(partner, /barbecue/i);
  assert.doesNotMatch(partner, /fenced yard|pool table|arcade|barrel sauna|septic|game room|hot tub|ev charger|riverfront/i);
  assert.equal(partner.includes('data-bot="kitchen-house-lindon"'), false);
});
