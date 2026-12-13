import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { EvParkingDesk } from '../components/EvParkingDesk.tsx';
import {
  EV_CHECKPOINTS,
  EV_DUE_SOON_DAYS,
  EV_PARKING_STORAGE_KEY,
  HOUSE_LABEL,
  addEvLog,
  addUtcDays,
  categoryAllowedOnHouse,
  deleteEvLog,
  evaluateEvCheckpoint,
  evTiming,
  exportEvCsv,
  exportEvJson,
  formatEvBriefText,
  isEvIso,
  listEvCheckpoints,
  listEvLogs,
  loadEvParking,
  markEvChecked,
  resetVisibleEv,
  resolveEvToday,
  sanitizeEvState,
  saveEvParking,
  scrubEvText,
  starterEvState,
  summarizeEv,
  updateEvCheckpoint,
  visibleEvHouses,
  type EvState,
  type EvStore,
  type EvWriteResult,
} from './ev-parking-desk.ts';

const LIB = readFileSync(new URL('./ev-parking-desk.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/EvParkingDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-06-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;

function memoryStore(): EvStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(EV_PARKING_STORAGE_KEY) ? (data.get(EV_PARKING_STORAGE_KEY) ?? null) : null;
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

function must(result: EvWriteResult): Extract<EvWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function houseText(house: 'river' | 'ranch' | 'lindon'): string {
  return EV_CHECKPOINTS.filter((row) => row.house === house)
    .map((row) => `${row.zone} ${row.label} ${row.notes}`)
    .join('\n');
}

function lindonSlice(raw: string): { checkpoints: unknown[]; logs: unknown[] } {
  const parsed = JSON.parse(raw) as {
    checkpoints: Array<{ house?: string }>;
    logs: Array<{ house?: string }>;
  };
  return {
    checkpoints: parsed.checkpoints.filter((row) => row.house === 'lindon'),
    logs: parsed.logs.filter((row) => row.house === 'lindon'),
  };
}

test('starter checkpoints are unlogged and the inspection log is empty', () => {
  assert.equal(EV_PARKING_STORAGE_KEY, 'uml-ev-parking-desk-v1');
  assert.ok(EV_CHECKPOINTS.length >= 12);
  const fresh = starterEvState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.checkpoints.length, EV_CHECKPOINTS.length);
  for (const row of EV_CHECKPOINTS) {
    assert.equal(row.lastCheckedIso, null);
    assert.equal(row.notes, '');
    assert.equal(evaluateEvCheckpoint(row, TODAY), 'unlogged');
    assert.equal(evTiming(row, TODAY).nextDueIso, null);
    const blob = `${row.zone} ${row.label}`;
    assert.equal(PHONE.test(blob), false);
    assert.equal(PRICE.test(blob), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(row.label), false);
    assert.equal(/@/.test(blob), false);
    assert.equal(/\b\d+\s*(?:v|volt|volts|amp|amps)\b/i.test(blob), false);
    assert.equal(/\b(?:serial|sku)\b/i.test(blob), false);
  }
  assert.equal(fresh.checkpoints.every((row) => row.lastCheckedIso === null && row.notes === ''), true);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50/);
  assert.doesNotMatch(LIB, /partner contribution/i);
  assert.doesNotMatch(DESK, /50\s*\/\s*50/);
  assert.doesNotMatch(DESK, /partner contribution/i);
  const empty = loadEvParking(memoryStore());
  assert.equal(empty.logs.length, 0);
  assert.equal(empty.checkpoints.every((row) => row.lastCheckedIso === null), true);
});

test('house facts keep three River chargers and reject EV chargers on Ranch and Lindon', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  const riverChargers = EV_CHECKPOINTS.filter((row) => row.house === 'river' && row.category === 'ev_charger');
  assert.equal(riverChargers.length, 3);
  assert.match(river, /EV charger 1/);
  assert.match(river, /EV charger 2/);
  assert.match(river, /EV charger 3/);
  assert.match(river, /connector pins/i);
  assert.match(river, /cord jacket/i);
  assert.match(river, /holster stow/i);
  assert.match(river, /GFCI readiness/i);
  assert.match(river, /cold-weather cord stowage/i);
  assert.match(river, /heated game garage/i);
  assert.match(river, /overhead door track/i);
  assert.match(river, /springs and cables/i);
  assert.match(river, /photo-eye auto-reverse/i);
  assert.match(river, /bottom weather-seal/i);
  assert.match(river, /canyon driveway/i);
  assert.match(river, /guest pull-in clearance/i);
  assert.match(river, /winter traction/i);
  assert.match(river, /grade signage/i);
  assert.doesNotMatch(river, /fenced yard|pool table|pool-table|arcade/i);
  assert.doesNotMatch(river, /lindon/i);
  assert.match(ranch, /main driveway/i);
  assert.match(ranch, /foothill multi-vehicle parking/i);
  assert.match(ranch, /motion-lighting/i);
  assert.match(ranch, /photo-eye safety test/i);
  assert.match(ranch, /track and roller lubrication/i);
  assert.match(ranch, /bottom weather-seal/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /parking-walkway lighting/i);
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront|\briver\b/i);
  assert.doesNotMatch(ranch, /lindon/i);
  assert.equal(EV_CHECKPOINTS.some((row) => row.house === 'ranch' && row.category === 'ev_charger'), false);
  assert.match(lindon, /street-side parking/i);
  assert.match(lindon, /covered porch arrival lighting/i);
  assert.match(lindon, /photo-eye safety test/i);
  assert.match(lindon, /weather-seal/i);
  assert.match(lindon, /door hardware/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room/i);
  assert.equal(EV_CHECKPOINTS.some((row) => row.house === 'lindon' && row.category === 'ev_charger'), false);
  assert.equal(categoryAllowedOnHouse('river', 'ev_charger'), true);
  assert.equal(categoryAllowedOnHouse('ranch', 'ev_charger'), false);
  assert.equal(categoryAllowedOnHouse('lindon', 'ev_charger'), false);
  assert.match(HOUSE_LABEL.lindon, /Lindon House/);
  const ranchDenied = addEvLog(starterEvState(), { house: 'ranch', category: 'ev_charger', notes: 'Install a charger' }, { todayIso: TODAY });
  const lindonDenied = addEvLog(starterEvState(), { house: 'lindon', category: 'ev_charger', notes: 'Install a charger' }, { todayIso: TODAY });
  assert.equal(ranchDenied.ok, false);
  assert.equal(lindonDenied.ok, false);
  if (!ranchDenied.ok) assert.equal(ranchDenied.reason, 'category');
  if (!lindonDenied.ok) assert.equal(lindonDenied.reason, 'category');
  assert.equal(ranchDenied.state.logs.length, 0);
  assert.equal(lindonDenied.state.logs.length, 0);
  const injected = sanitizeEvState({
    checkpoints: [],
    logs: [
      {
        id: 'ranch:log-1',
        house: 'ranch',
        category: 'ev_charger',
        kind: 'inspection',
        checkedIso: TODAY,
        notes: 'nope',
        vendor: '',
      },
    ],
  });
  assert.equal(injected.logs.length, 0);
  assert.equal(injected.checkpoints.length, EV_CHECKPOINTS.length);
  const allowed = must(
    addEvLog(
      starterEvState(),
      { house: 'river', category: 'ev_charger', checkpointId: 'river:ev_charger:bay-1', notes: 'Pins looked straight', checkedIso: TODAY },
      { todayIso: TODAY },
    ),
  );
  assert.equal(allowed.log?.category, 'ev_charger');
  assert.equal(allowed.checkpoint?.lastCheckedIso, TODAY);
});

test('UTC cadence math and next due dates stay deterministic', () => {
  assert.equal(EV_DUE_SOON_DAYS, 7);
  assert.equal(isEvIso('2024-02-29'), true);
  assert.equal(isEvIso('2025-02-29'), false);
  assert.equal(isEvIso('2026-02-31'), false);
  assert.equal(addUtcDays('2025-02-29', 1), null);
  assert.equal(addUtcDays('2024-02-29', 30), '2024-03-30');
  assert.equal(addUtcDays('2026-01-31', 30), '2026-03-02');
  assert.equal(resolveEvToday('2026-02-31', new Date(Date.UTC(2026, 0, 5, 23, 30))), '2026-01-05');
  const cadence = 30;
  assert.equal(evaluateEvCheckpoint({ lastCheckedIso: null, cadenceDays: cadence }, TODAY), 'unlogged');
  assert.equal(evTiming({ lastCheckedIso: null, cadenceDays: cadence }, TODAY).nextDueIso, null);
  assert.equal(evaluateEvCheckpoint({ lastCheckedIso: '', cadenceDays: cadence }, TODAY), 'unlogged');
  assert.equal(evaluateEvCheckpoint({ lastCheckedIso: TODAY, cadenceDays: cadence }, TODAY), 'current');
  assert.equal(evTiming({ lastCheckedIso: TODAY, cadenceDays: cadence }, TODAY).nextDueIso, shift(TODAY, cadence));
  assert.equal(evaluateEvCheckpoint({ lastCheckedIso: shift(TODAY, 3), cadenceDays: cadence }, TODAY), 'current');
  assert.equal(
    evaluateEvCheckpoint({ lastCheckedIso: shift(TODAY, -(cadence - EV_DUE_SOON_DAYS - 1)), cadenceDays: cadence }, TODAY),
    'current',
  );
  assert.equal(
    evaluateEvCheckpoint({ lastCheckedIso: shift(TODAY, -(cadence - EV_DUE_SOON_DAYS)), cadenceDays: cadence }, TODAY),
    'due_soon',
  );
  assert.equal(evaluateEvCheckpoint({ lastCheckedIso: shift(TODAY, -cadence), cadenceDays: cadence }, TODAY), 'due_soon');
  const overdue = evTiming({ lastCheckedIso: shift(TODAY, -(cadence + 1)), cadenceDays: cadence }, TODAY);
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.nextDueIso, shift(TODAY, -1));
  assert.equal(overdue.daysRemaining, -1);
  const traction = EV_CHECKPOINTS.find((row) => row.id === 'river:parking_pad:traction');
  assert.ok(traction);
  const marked = { ...traction, lastCheckedIso: shift('2026-12-12', -(traction.cadenceDays - EV_DUE_SOON_DAYS)) };
  const tractionTiming = evTiming(marked, '2026-12-12');
  assert.equal(tractionTiming.status, 'due_soon');
  assert.equal(tractionTiming.daysRemaining, EV_DUE_SOON_DAYS);
  assert.equal(tractionTiming.nextDueIso, shift('2026-12-12', EV_DUE_SOON_DAYS));
  const summary = summarizeEv(starterEvState(), { todayIso: TODAY });
  assert.equal(summary.total, EV_CHECKPOINTS.length);
  assert.equal(summary.unlogged, summary.total);
  assert.equal(summary.current, 0);
  assert.equal(summary.dueSoon, 0);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.houses.length, 3);
  assert.equal(
    summary.houses.reduce((sum, house) => sum + house.total, 0),
    summary.total,
  );
  const chargers = summarizeEv(starterEvState(), { category: 'ev_charger', todayIso: TODAY });
  assert.equal(chargers.total, 3);
  assert.equal(chargers.houses.find((house) => house.house === 'river')?.total, 3);
  assert.equal(chargers.houses.find((house) => house.house === 'ranch')?.total, 0);
  assert.equal(chargers.houses.find((house) => house.house === 'lindon')?.total, 0);
});

test('hideLindon filters KPIs, the brief, CSV, and JSON and omits the house name', () => {
  const seeded = must(
    updateEvCheckpoint(
      starterEvState(),
      'lindon:parking_pad:driveway',
      { lastCheckedIso: '2020-01-01', notes: 'Street-side cones set' },
      { todayIso: TODAY },
    ),
  );
  const withLog = must(
    addEvLog(
      seeded.state,
      {
        house: 'lindon',
        category: 'parking_pad',
        checkpointId: 'lindon:parking_pad:driveway',
        notes: 'Street-side cones set',
        checkedIso: '2020-01-02',
        updateCheckpoint: false,
      },
      { todayIso: TODAY },
    ),
  );
  const named = must(
    updateEvCheckpoint(withLog.state, 'river:parking_pad:layout', { notes: 'See the Lindon House binder' }, { todayIso: TODAY }),
  );
  const marked = must(markEvChecked(named.state, 'river:ev_charger:bay-1', { todayIso: '2026-12-12' }));
  const partner = { hideLindon: true, todayIso: '2026-12-12' };
  const checkpoints = listEvCheckpoints(marked.state, partner);
  const logs = listEvLogs(marked.state, partner);
  const summary = summarizeEv(marked.state, partner);
  const visible = EV_CHECKPOINTS.filter((row) => row.house !== 'lindon').length;
  assert.equal(checkpoints.length, visible);
  assert.equal(checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(logs.some((row) => row.house === 'lindon'), false);
  assert.equal(summary.total, visible);
  assert.equal(summary.current, 1);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.partnerView, true);
  assert.equal(summary.houses.some((house) => house.house === 'lindon'), false);
  assert.deepEqual(visibleEvHouses({ hideLindon: true }), ['river', 'ranch']);
  const brief = formatEvBriefText(marked.state, partner);
  const csv = exportEvCsv(marked.state, partner);
  const json = exportEvJson(marked.state, partner);
  const parsed = JSON.parse(json) as {
    checkpoints: Array<{ house: string }>;
    logs: Array<{ house: string }>;
    partnerView: boolean;
    summary: { houses: Array<{ house: string }> };
  };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(parsed.logs.some((row) => row.house === 'lindon'), false);
  assert.equal(parsed.summary.houses.some((house) => house.house === 'lindon'), false);
  for (const blob of [brief, csv, json]) {
    assert.doesNotMatch(blob, /lindon/i);
    assert.doesNotMatch(blob, /Street-side cones set/);
    assert.doesNotMatch(blob, /2020-01-01/);
    assert.doesNotMatch(blob, /2020-01-02/);
  }
  assert.match(brief, /EV Charger, Garage Door & Parking Pad Readiness Brief/);
  assert.match(brief, /Provo Canyon River House/);
  assert.match(brief, /Utah Mountain Ranch/);
  assert.match(brief, /See the binder/);
  const owner = formatEvBriefText(marked.state, { hideLindon: false, todayIso: '2026-12-12' });
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Street-side cones set/);
  assert.match(owner, /See the Lindon House binder/);
});

test('hideLindon save and reset preserve hidden rows and refuse hidden mutations', () => {
  const store = memoryStore();
  const seeded = must(
    updateEvCheckpoint(
      starterEvState(),
      'lindon:garage_door:hardware',
      { lastCheckedIso: '2025-11-02', notes: 'Hinges moved freely' },
      { todayIso: '2025-11-02' },
    ),
  );
  const logged = must(
    addEvLog(
      seeded.state,
      {
        house: 'lindon',
        category: 'garage_door',
        kind: 'inspection',
        notes: 'Hardware looked seated',
        checkedIso: '2025-11-02',
      },
      { todayIso: '2025-11-02' },
    ),
  );
  saveEvParking(store, logged.state, { hideLindon: false, todayIso: '2025-11-02' });
  const raw = store.raw();
  if (raw == null) throw new Error('storage missing');
  const parsed = JSON.parse(raw) as { checkpoints: Array<Record<string, unknown>> };
  const hardware = parsed.checkpoints.find((row) => row.id === 'lindon:garage_door:hardware');
  if (!hardware) throw new Error('lindon hardware missing');
  hardware.witness = 'keep-me';
  store.setItem(EV_PARKING_STORAGE_KEY, JSON.stringify(parsed));
  const snapshot = lindonSlice(store.raw() ?? '');

  const partnerOpts = { hideLindon: true, todayIso: '2026-12-12' };
  const partner = loadEvParking(store, partnerOpts);
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.logs.some((row) => row.house === 'lindon'), false);
  const refusedMark = markEvChecked(partner, 'lindon:garage_door:hardware', partnerOpts);
  const refusedUpdate = updateEvCheckpoint(
    partner,
    'lindon:garage_door:hardware',
    { notes: 'changed', lastCheckedIso: '2026-01-01' },
    partnerOpts,
  );
  const refusedAdd = addEvLog(partner, { house: 'lindon', category: 'garage_door', notes: 'Should not save' }, partnerOpts);
  const refusedDelete = deleteEvLog(logged.state, 'lindon:log-1', partnerOpts);
  const refusedCategory = addEvLog(logged.state, { house: 'lindon', category: 'ev_charger', notes: 'Should not save' }, partnerOpts);
  assert.equal(refusedMark.ok, false);
  assert.equal(refusedUpdate.ok, false);
  assert.equal(refusedAdd.ok, false);
  assert.equal(refusedDelete.ok, false);
  assert.equal(refusedCategory.ok, false);
  if (!refusedMark.ok) assert.equal(refusedMark.reason, 'hidden');
  if (!refusedAdd.ok) assert.equal(refusedAdd.reason, 'hidden');
  if (!refusedCategory.ok) assert.equal(refusedCategory.reason, 'hidden');
  assert.equal(refusedMark.state.checkpoints.some((row) => row.house === 'lindon'), false);
  saveEvParking(store, refusedMark.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);

  const riverDone = must(markEvChecked(partner, 'river:ev_charger:bay-1', partnerOpts));
  const ranchLog = must(
    addEvLog(
      riverDone.state,
      { house: 'ranch', category: 'parking_pad', notes: 'Cleared the foothill driveway', checkedIso: '2026-12-12' },
      partnerOpts,
    ),
  );
  saveEvParking(store, ranchLog.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterEdit = JSON.parse(store.raw() ?? '') as { checkpoints: Array<{ id: string; lastCheckedIso: string | null }> };
  assert.equal(afterEdit.checkpoints.find((row) => row.id === 'river:ev_charger:bay-1')?.lastCheckedIso, '2026-12-12');

  const reset = resetVisibleEv(loadEvParking(store, partnerOpts), partnerOpts);
  saveEvParking(store, reset, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterReset = JSON.parse(store.raw() ?? '') as {
    checkpoints: Array<{ id: string; lastCheckedIso: string | null }>;
    logs: Array<{ house: string }>;
  };
  assert.equal(afterReset.checkpoints.find((row) => row.id === 'river:ev_charger:bay-1')?.lastCheckedIso, null);
  assert.equal(afterReset.logs.some((row) => row.house === 'ranch'), false);
  assert.equal(afterReset.logs.some((row) => row.house === 'lindon'), true);
});

test('scrubber removes phones, emails, prices, door codes, keypad PINs, Wi-Fi passwords, and wrong-house amenities', () => {
  const river = scrubEvText(
    'Call 801-555-0134 or owner@example.com. Budget $45 and 45 dollars. Door code is 4488. Garage keypad PIN is 9021. Wi-Fi password CanyonGuest. The fenced yard has a pool table and an arcade.',
    { house: 'river' },
  );
  for (const banned of ['801-555-0134', 'owner@example.com', '$45', '45 dollars', '4488', '9021', 'CanyonGuest', 'fenced yard', 'pool table', 'arcade']) {
    assert.equal(river.toLowerCase().includes(banned.toLowerCase()), false, banned);
  }
  const ranch = scrubEvText('The barrel sauna and septic and EV charger sit on the riverfront.', { house: 'ranch' });
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront/i);
  const keptRanch = scrubEvText('Check the detached casita parking-walkway lighting', { house: 'ranch' });
  assert.match(keptRanch, /detached casita/);
  assert.match(keptRanch, /parking-walkway lighting/);
  const lindon = scrubEvText('Hot tub, barrel sauna, septic, EV charger, and game room.', { house: 'lindon' });
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room/i);
  const keptRiver = scrubEvText('Inspect the heated game garage photo-eye and EV charger holster', { house: 'river' });
  assert.match(keptRiver, /heated game garage/);
  assert.match(keptRiver, /EV charger/);
  const keptLindon = scrubEvText('Covered porch arrival lighting was on', { house: 'lindon' });
  assert.match(keptLindon, /covered porch/i);
  const logged = must(
    addEvLog(
      starterEvState(),
      {
        house: 'ranch',
        category: 'garage_door',
        notes: 'EV charger and barrel sauna and septic near the riverfront',
        vendor: 'Text 801-555-0199',
        checkedIso: TODAY,
      },
      { todayIso: TODAY },
    ),
  );
  assert.doesNotMatch(logged.log?.notes ?? '', /ev charger|sauna|septic|riverfront/i);
  assert.doesNotMatch(logged.log?.vendor ?? '', /801/);
  assert.equal(logged.log?.house, 'ranch');
});

test('CSV quotes commas and quotes and neutralizes formula prefixes', () => {
  let state = starterEvState({ todayIso: TODAY });
  state = must(
    addEvLog(
      state,
      { house: 'lindon', category: 'garage_door', notes: 'Private residential check', checkedIso: '2026-12-01' },
      { todayIso: TODAY },
    ),
  ).state;
  const specs = [
    { notes: '=1+1, now', vendor: 'He said "salt, sand"' },
    { notes: '+cmd now', vendor: 'plain plus' },
    { notes: '-10+20 now', vendor: 'plain minus' },
    { notes: '@sum now', vendor: 'plain at' },
  ];
  for (const spec of specs) {
    state = must(
      addEvLog(
        state,
        { house: 'river', category: 'garage_door', notes: spec.notes, vendor: spec.vendor, checkedIso: '2026-12-01' },
        { todayIso: TODAY },
      ),
    ).state;
  }
  const csv = exportEvCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /"'=1\+1, now"/);
  assert.match(csv, /"He said ""salt, sand"""/);
  assert.match(csv, /'\+cmd now/);
  assert.match(csv, /'-10\+20 now/);
  assert.match(csv, /'@sum now/);
  assert.doesNotMatch(csv, /lindon/i);
  assert.doesNotMatch(csv, /Private residential check/);
  const header = csv.split('\n')[0] ?? '';
  assert.match(header, /^record,id,house,/);
});

test('corrupt storage recovers to starter defaults and a partner save leaves it untouched', () => {
  const store = memoryStore();
  store.setItem(EV_PARKING_STORAGE_KEY, '{not json');
  const recovered = loadEvParking(store, { hideLindon: false, todayIso: TODAY });
  assert.equal(recovered.logs.length, 0);
  assert.equal(recovered.checkpoints.length, EV_CHECKPOINTS.length);
  assert.equal(recovered.checkpoints.every((row) => row.lastCheckedIso === null && row.notes === ''), true);
  const hidden = loadEvParking(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.checkpoints.some((row) => row.house === 'lindon'), false);
  saveEvParking(store, hidden, { hideLindon: true, todayIso: TODAY });
  assert.equal(store.raw(), '{not json');
  saveEvParking(store, recovered, { hideLindon: false, todayIso: TODAY });
  const repaired = loadEvParking(store, { todayIso: TODAY });
  assert.equal(repaired.checkpoints.every((row) => row.lastCheckedIso === null), true);
  assert.equal(repaired.logs.length, 0);
  store.setItem(EV_PARKING_STORAGE_KEY, JSON.stringify({ version: 99, checkpoints: [], logs: [] }));
  const wrongVersion = loadEvParking(store);
  assert.equal(wrongVersion.checkpoints.length, EV_CHECKPOINTS.length);
  assert.equal(wrongVersion.logs.length, 0);
});

test('inspection logs can update a checkpoint and a repair can leave the date alone', () => {
  const store = memoryStore();
  const opts = { hideLindon: false, todayIso: '2026-12-12' };
  let state: EvState = loadEvParking(store, opts);
  const inspected = must(
    addEvLog(
      state,
      {
        house: 'river',
        category: 'ev_charger',
        kind: 'inspection',
        checkpointId: 'river:ev_charger:bay-1',
        notes: 'Connector pins were clean',
        checkedIso: '2026-12-12',
      },
      opts,
    ),
  );
  state = inspected.state;
  assert.equal(evaluateEvCheckpoint(state.checkpoints.find((row) => row.id === 'river:ev_charger:bay-1'), '2026-12-12'), 'current');
  assert.equal(evTiming(state.checkpoints.find((row) => row.id === 'river:ev_charger:bay-1'), '2026-12-12').nextDueIso, '2027-01-11');
  const repair = must(
    addEvLog(
      state,
      {
        house: 'river',
        category: 'ev_charger',
        kind: 'repair',
        checkpointId: 'river:ev_charger:bay-2',
        notes: 'Cord jacket inspected',
        checkedIso: '2026-12-01',
        updateCheckpoint: false,
      },
      opts,
    ),
  );
  state = repair.state;
  assert.equal(state.checkpoints.find((row) => row.id === 'river:ev_charger:bay-2')?.lastCheckedIso, null);
  assert.equal(repair.log?.kind, 'repair');
  const mismatch = addEvLog(
    state,
    { house: 'ranch', category: 'garage_door', checkpointId: 'river:ev_charger:bay-1', notes: 'Wrong house' },
    opts,
  );
  assert.equal(mismatch.ok, false);
  if (!mismatch.ok) assert.equal(mismatch.reason, 'category');
  const badKind = addEvLog(state, { house: 'river', category: 'garage_door', kind: 'tuneup', notes: 'No' }, opts);
  assert.equal(badKind.ok, false);
  saveEvParking(store, state, opts);
  const reloaded = loadEvParking(store, opts);
  assert.equal(reloaded.checkpoints.find((row) => row.id === 'river:ev_charger:bay-1')?.lastCheckedIso, '2026-12-12');
  assert.equal(reloaded.logs.length, 2);
  const removed = must(deleteEvLog(reloaded, inspected.log?.id ?? '', opts));
  saveEvParking(store, removed.state, opts);
  const afterDelete = loadEvParking(store, opts);
  assert.equal(afterDelete.logs.length, 1);
  assert.equal(afterDelete.checkpoints.find((row) => row.id === 'river:ev_charger:bay-1')?.lastCheckedIso, '2026-12-12');
  const badDate = updateEvCheckpoint(afterDelete, 'ranch:garage_door:photo-eye', { lastCheckedIso: '2026-02-31' }, opts);
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'invalid');
});

test('mark checked sets today and portfolio counts follow the visible houses', () => {
  const opts = { hideLindon: false, todayIso: '2026-12-12' };
  const marked = must(markEvChecked(starterEvState(), 'ranch:garage_door:photo-eye', opts));
  const row = marked.state.checkpoints.find((item) => item.id === 'ranch:garage_door:photo-eye');
  assert.equal(row?.lastCheckedIso, '2026-12-12');
  assert.equal(evaluateEvCheckpoint(row, '2026-12-12'), 'current');
  const partner = summarizeEv(marked.state, { hideLindon: true, todayIso: '2026-12-12' });
  const visible = EV_CHECKPOINTS.filter((item) => item.house !== 'lindon').length;
  assert.equal(partner.houses.length, 2);
  assert.equal(partner.total, visible);
  assert.equal(partner.current, 1);
  assert.equal(partner.unlogged, visible - 1);
  assert.equal(partner.houses.some((house) => house.house === 'lindon'), false);
  const owner = summarizeEv(marked.state, { hideLindon: false, todayIso: '2026-12-12' });
  assert.equal(owner.houses.length, 3);
  assert.equal(owner.total, EV_CHECKPOINTS.length);
  assert.equal(owner.partnerView, false);
});

test('the desk renders for the owner and stays free of the hidden house in a partner session', () => {
  assert.match(DESK, /export type EvParkingDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(DESK, /export function EvParkingDesk\(\{ hideLindon = false, todayIso \}: EvParkingDeskProps\)/);
  assert.match(DESK, /data-bot="ev-parking-desk"/);
  const owner = renderToStaticMarkup(createElement(EvParkingDesk, { hideLindon: false, todayIso: '2026-12-12' }));
  const partner = renderToStaticMarkup(createElement(EvParkingDesk, { hideLindon: true, todayIso: '2026-12-12' }));
  const visible = EV_CHECKPOINTS.filter((row) => row.house !== 'lindon').length;
  assert.match(owner, /data-bot="ev-parking-desk"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Mark checked/);
  assert.match(owner, /Add inspection or repair/);
  assert.match(owner, /Copy brief/);
  assert.match(owner, /Export CSV/);
  assert.match(owner, /Export JSON/);
  assert.match(owner, /Reset visible/);
  assert.match(owner, /Total Checkpoints/);
  assert.match(owner, /EV charger 1/);
  assert.match(owner, /heated game garage/i);
  assert.match(owner, new RegExp(`data-bot="ev-kpi-total"[^>]*data-count="${EV_CHECKPOINTS.length}"`));
  assert.match(owner, /data-bot="ev-house-kpi-lindon"/);
  assert.match(partner, /data-bot="ev-parking-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-today="2026-12-12"/);
  assert.match(partner, new RegExp(`data-bot="ev-kpi-unlogged"[^>]*data-count="${visible}"`));
  assert.match(partner, /Mark checked/);
  assert.match(partner, /Copy brief/);
  assert.match(partner, /Export CSV/);
  assert.match(partner, /EV charger 1/);
  assert.match(partner, /heated game garage/i);
  assert.match(partner, /data-bot="ev-house-kpi-river"/);
  assert.match(partner, /data-bot="ev-house-ranch"/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.equal(partner.includes('data-bot="ev-house-lindon"'), false);
  assert.equal(partner.includes('data-bot="ev-house-kpi-lindon"'), false);
});
