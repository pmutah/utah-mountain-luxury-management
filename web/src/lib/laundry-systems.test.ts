import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { LaundrySystemsDesk } from '../components/LaundrySystemsDesk.tsx';
import { SLEEPS } from './house-stay.ts';
import {
  HOUSE_CONTEXT,
  LAUNDRY_CHECKPOINTS,
  LAUNDRY_STORAGE_KEY,
  addIsoDays,
  deleteLaundryEntry,
  escapeLaundryCsvCell,
  evaluateLaundryCheckpoint,
  exportLaundryCsv,
  exportLaundryJson,
  formatLaundryBrief,
  isLaundryIso,
  laundryAlertRank,
  laundryTiming,
  listLaundryAlerts,
  listLaundryCheckpoints,
  listLaundryEntries,
  loadLaundryDesk,
  logLaundryService,
  nextDueIso,
  resetVisibleLaundry,
  saveLaundryDesk,
  scrubLaundryText,
  starterLaundryState,
  summarizeLaundry,
  visibleLaundryHouses,
  type LaundryCategory,
  type LaundryHouseId,
  type LaundryState,
  type LaundryStore,
  type LaundryWriteResult,
} from './laundry-systems.ts';

const LIB = readFileSync(new URL('./laundry-systems.ts', import.meta.url), 'utf8');
const TODAY = '2026-07-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;

function memoryStore(initial?: string): LaundryStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  if (initial != null) data.set(LAUNDRY_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(LAUNDRY_STORAGE_KEY) ? (data.get(LAUNDRY_STORAGE_KEY) ?? null) : null;
    },
  };
}

function must(result: LaundryWriteResult): Extract<LaundryWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function checkpointId(house: LaundryHouseId, category: LaundryCategory): string {
  const row = LAUNDRY_CHECKPOINTS.find((item) => item.house === house && item.category === category);
  if (!row) throw new Error(`missing ${house} ${category}`);
  return row.id;
}

function houseText(house: LaundryHouseId): string {
  return [HOUSE_CONTEXT[house], ...LAUNDRY_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.area} ${row.label}`)].join(
    '\n',
  );
}

function withDates(dates: Record<string, string>): LaundryState {
  const base = starterLaundryState();
  return {
    checkpoints: base.checkpoints.map((row) => ({
      ...row,
      lastServicedIso: dates[row.id] ?? null,
    })),
    entries: [],
  };
}

function lindonSlice(raw: string): { checkpoints: unknown[]; entries: unknown[] } {
  const parsed = JSON.parse(raw) as {
    checkpoints: Array<{ house?: string }>;
    entries: Array<{ house?: string }>;
  };
  return {
    checkpoints: parsed.checkpoints.filter((row) => row.house === 'lindon'),
    entries: parsed.entries.filter((row) => row.house === 'lindon'),
  };
}

test('starter checkpoints are unlogged and the service log is empty', () => {
  assert.equal(LAUNDRY_STORAGE_KEY, 'uml-laundry-systems-v1');
  assert.equal(LAUNDRY_CHECKPOINTS.length, 15);
  const fresh = starterLaundryState();
  assert.deepEqual(fresh.entries, []);
  assert.equal(fresh.checkpoints.length, 15);
  for (const row of LAUNDRY_CHECKPOINTS) {
    assert.equal(row.lastServicedIso, null);
    assert.equal(row.notes, '');
    assert.equal(evaluateLaundryCheckpoint(row, TODAY), 'unlogged');
    assert.equal(nextDueIso(row.lastServicedIso, row.cadenceDays), null);
    assert.equal(PHONE.test(`${row.area} ${row.label}`), false);
    assert.equal(PRICE.test(`${row.area} ${row.label}`), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(row.label), false);
    assert.equal(/@/.test(row.label), false);
  }
  assert.equal(fresh.checkpoints.every((row) => row.lastServicedIso === null && row.notes === ''), true);
  const summary = summarizeLaundry(fresh, { todayIso: TODAY });
  assert.equal(summary.unlogged, 15);
  assert.equal(summary.current, 0);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.safetyAlerts, 6);
  assert.equal(listLaundryEntries(fresh, { todayIso: TODAY }).length, 0);
  const empty = loadLaundryDesk(memoryStore(), { todayIso: TODAY });
  assert.equal(empty.entries.length, 0);
  assert.equal(empty.checkpoints.every((row) => row.lastServicedIso === null), true);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  const catalog = [...LAUNDRY_CHECKPOINTS.map((row) => `${row.area} ${row.label}`), ...Object.values(HOUSE_CONTEXT)].join('\n');
  assert.doesNotMatch(catalog, /Whirlpool|Speed Queen|Maytag|Samsung|Kenmore|Electrolux|GE Appliance/i);
  assert.doesNotMatch(catalog, /50\s*\/\s*50|partner contribution|equity split/i);
});

test('house boundaries stay factual for canyon, foothill, and residential laundry', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /Main Lodge/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, new RegExp(`up to ${SLEEPS.river} guests`));
  assert.match(river, /drum and gasket sanitize/i);
  assert.match(river, /braided supply-hose and shutoff/i);
  assert.match(river, /lint-trap housing/i);
  assert.match(river, /exterior vent-duct/i);
  assert.match(river, /ventilation and floor-pan/i);
  assert.match(river, /detergent and stain station/i);
  assert.doesNotMatch(river, /fenced yard|pool table|pool-table|arcade/i);
  assert.match(ranch, /foothill/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, new RegExp(`up to ${SLEEPS.ranch} guests`));
  assert.match(ranch, /inlet screen/i);
  assert.match(ranch, /drain-standpipe/i);
  assert.match(ranch, /lint-vent duct cleanout/i);
  assert.match(ranch, /flapper/i);
  assert.match(ranch, /stain-treatment and folding/i);
  assert.doesNotMatch(ranch, /barrel sauna|septic|ev charger|riverfront|\briver\b|lindon/i);
  assert.match(lindon, new RegExp(`up to ${SLEEPS.lindon} guests`));
  assert.match(lindon, /drum and gasket sanitize/i);
  assert.match(lindon, /supply-hose leak/i);
  assert.match(lindon, /lint-vent duct cleanout/i);
  assert.match(lindon, /exterior dryer hood/i);
  assert.match(lindon, /ironing station/i);
  assert.doesNotMatch(lindon, /hot tub|barrel sauna|septic|ev charger|game room/i);
  assert.equal(LAUNDRY_CHECKPOINTS.filter((row) => row.house === 'river').length, 5);
  assert.equal(LAUNDRY_CHECKPOINTS.filter((row) => row.house === 'ranch').length, 5);
  assert.equal(LAUNDRY_CHECKPOINTS.filter((row) => row.house === 'lindon').length, 5);
});

test('cadence math is deterministic in UTC, including month and leap-day edges', () => {
  assert.equal(isLaundryIso('2026-07-15'), true);
  assert.equal(isLaundryIso('2026-02-29'), false);
  assert.equal(isLaundryIso('2024-02-29'), true);
  assert.equal(isLaundryIso('2026-02-31'), false);
  assert.equal(addIsoDays('2025-12-31', 1), '2026-01-01');
  assert.equal(addIsoDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addIsoDays('2024-02-29', 1), '2024-03-01');
  assert.equal(addIsoDays('2025-02-28', 1), '2025-03-01');
  assert.equal(addIsoDays('2026-01-01', 180), '2026-06-30');
  assert.equal(nextDueIso(null, 180), null);
  assert.equal(nextDueIso('2026-02-31', 10), null);

  const dueSoon = laundryTiming({ lastServicedIso: '2026-01-01', cadenceDays: 180 }, '2026-06-30');
  assert.deepEqual(dueSoon, {
    status: 'due_soon',
    daysSince: 180,
    daysRemaining: 0,
    nextDueIso: '2026-06-30',
  });

  const overdue = laundryTiming({ lastServicedIso: '2026-01-01', cadenceDays: 180 }, '2026-07-01');
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.daysSince, 181);
  assert.equal(overdue.daysRemaining, -1);
  assert.equal(overdue.nextDueIso, '2026-06-30');

  const current = laundryTiming({ lastServicedIso: '2026-06-01', cadenceDays: 180 }, '2026-06-15');
  assert.equal(current.status, 'current');
  assert.equal(current.daysSince, 14);
  assert.equal(current.daysRemaining, 166);
  assert.equal(current.nextDueIso, '2026-11-28');

  const unlogged = laundryTiming({ lastServicedIso: null, cadenceDays: 180 }, '2026-06-15');
  assert.equal(unlogged.status, 'unlogged');
  assert.equal(unlogged.daysSince, null);
  assert.equal(unlogged.nextDueIso, null);
  assert.equal(evaluateLaundryCheckpoint({ lastServicedIso: '2026-01-01', cadenceDays: 90 }, '2026-07-01'), 'overdue');
});

test('overdue dryer-vent fire outranks overdue supply-hose flood alerts', () => {
  assert.ok(laundryAlertRank('dryer_vent_fire', 'overdue') < laundryAlertRank('hose_flood_guard', 'overdue'));
  assert.ok(laundryAlertRank('hose_flood_guard', 'overdue') < laundryAlertRank('dryer_vent_fire', 'due_soon'));
  assert.ok(laundryAlertRank('dryer_vent_fire', 'due_soon') < laundryAlertRank('hose_flood_guard', 'unlogged'));

  const riverFire = checkpointId('river', 'dryer_vent_fire');
  const riverHose = checkpointId('river', 'hose_flood_guard');
  const ranchFire = checkpointId('ranch', 'dryer_vent_fire');
  const ranchHose = checkpointId('ranch', 'hose_flood_guard');
  const riverWasher = checkpointId('river', 'washer_sanitize');
  const fireLast = addIsoDays(TODAY, -200);
  const hoseLast = addIsoDays(TODAY, -120);
  const ranchFireLast = addIsoDays(TODAY, -190);
  const ranchHoseLast = addIsoDays(TODAY, -83);
  assert.ok(fireLast && hoseLast && ranchFireLast && ranchHoseLast);

  const state = withDates({
    [riverFire]: fireLast,
    [riverHose]: hoseLast,
    [ranchFire]: ranchFireLast,
    [ranchHose]: ranchHoseLast,
    [riverWasher]: TODAY,
  });
  const alerts = listLaundryAlerts(state, { todayIso: TODAY });
  const summary = summarizeLaundry(state, { todayIso: TODAY });
  assert.deepEqual(
    alerts.slice(0, 4).map((row) => `${row.house}:${row.category}:${row.status}`),
    [
      'river:dryer_vent_fire:overdue',
      'ranch:dryer_vent_fire:overdue',
      'river:hose_flood_guard:overdue',
      'ranch:hose_flood_guard:due_soon',
    ],
  );
  assert.equal(alerts.some((row) => row.category === 'washer_sanitize'), false);
  assert.equal(summary.fireOverdue, 2);
  assert.equal(summary.floodOverdue, 1);
  assert.equal(alerts[0]?.nextDueIso, addIsoDays(fireLast, 180));
  const washer = listLaundryCheckpoints(state, { todayIso: TODAY, category: 'washer_sanitize', house: 'river' });
  assert.equal(washer[0]?.status, 'current');
});

test('a check, hose swap, or duct cleanout updates last serviced and persists', () => {
  const hoseId = checkpointId('river', 'hose_flood_guard');
  const ventId = checkpointId('ranch', 'dryer_vent_fire');
  const stationId = checkpointId('river', 'station_readiness');
  let state = starterLaundryState();
  const hose = must(
    logLaundryService(
      state,
      {
        checkpointId: hoseId,
        kind: 'hose_swap',
        servicedIso: '2026-06-01',
        technician: 'Alex',
        notes: 'Replaced the braided hose',
        costUsd: '42.50',
      },
      { todayIso: TODAY },
    ),
  );
  state = hose.state;
  assert.equal(hose.entry?.kind, 'hose_swap');
  assert.equal(hose.entry?.costUsd, 42.5);
  assert.equal(hose.checkpoint?.lastServicedIso, '2026-06-01');
  assert.equal(evaluateLaundryCheckpoint(hose.checkpoint, TODAY), 'current');

  const duct = must(
    logLaundryService(state, { checkpointId: ventId, kind: 'duct_cleanout', servicedIso: TODAY, notes: 'Vent duct clear' }, { todayIso: TODAY }),
  );
  state = duct.state;
  assert.equal(duct.entry?.kind, 'duct_cleanout');
  assert.equal(duct.checkpoint?.lastServicedIso, TODAY);

  const check = must(logLaundryService(state, { checkpointId: stationId, kind: 'check' }, { todayIso: TODAY }));
  state = check.state;
  assert.equal(check.entry?.kind, 'check');
  assert.equal(check.entry?.servicedIso, TODAY);
  assert.equal(listLaundryEntries(state, { todayIso: TODAY }).length, 3);

  const refused = logLaundryService(state, { checkpointId: hoseId, kind: 'pressure-wash', servicedIso: TODAY }, { todayIso: TODAY });
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'invalid');
  const badCost = logLaundryService(state, { checkpointId: hoseId, costUsd: '-5', servicedIso: TODAY }, { todayIso: TODAY });
  assert.equal(badCost.ok, false);

  const store = memoryStore();
  saveLaundryDesk(store, state, { todayIso: TODAY });
  const loaded = loadLaundryDesk(store, { todayIso: TODAY });
  assert.equal(loaded.entries.length, 3);
  assert.equal(loaded.checkpoints.find((row) => row.id === hoseId)?.lastServicedIso, '2026-06-01');
  const removed = must(deleteLaundryEntry(loaded, check.entry?.id ?? '', { todayIso: TODAY }));
  assert.equal(removed.checkpoint?.lastServicedIso, null);
  assert.equal(listLaundryEntries(removed.state, { todayIso: TODAY }).some((entry) => entry.id === check.entry?.id), false);
});

test('hideLindon drops the house from lists, briefs, and exports', () => {
  const owner = starterLaundryState();
  const logged = must(
    logLaundryService(
      owner,
      { checkpointId: checkpointId('lindon', 'hose_flood_guard'), kind: 'check', servicedIso: '2026-05-01', notes: 'Lindon hose check' },
      { todayIso: TODAY },
    ),
  );
  const query = { hideLindon: true, todayIso: TODAY };
  assert.deepEqual(visibleLaundryHouses(true), ['river', 'ranch']);
  const rows = listLaundryCheckpoints(logged.state, query);
  const entries = listLaundryEntries(logged.state, query);
  assert.equal(rows.some((row) => row.house === 'lindon'), false);
  assert.equal(entries.length, 0);
  assert.equal(summarizeLaundry(logged.state, query).total, 10);
  assert.equal(summarizeLaundry(logged.state, query).safetyAlerts, 4);
  const brief = formatLaundryBrief(logged.state, query);
  const csv = exportLaundryCsv(logged.state, query);
  const json = exportLaundryJson(logged.state, query);
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(csv, /lindon/i);
  assert.doesNotMatch(json, /lindon/i);
  assert.match(brief, /Provo Canyon River House/);
  assert.match(brief, /Utah Mountain Ranch/);
  assert.match(brief, /detached casita/i);
  assert.equal(JSON.parse(json).partnerView, true);
  assert.doesNotMatch(brief + csv + json, /50\s*\/\s*50|partner contribution/i);
});

test('hideLindon preserves stored rows and refuses writes against that house', () => {
  const lindonId = checkpointId('lindon', 'hose_flood_guard');
  const riverId = checkpointId('river', 'washer_sanitize');
  const seeded = must(
    logLaundryService(
      starterLaundryState(),
      { checkpointId: lindonId, kind: 'check', servicedIso: '2026-05-01', notes: 'Owner hose inspection' },
      { todayIso: TODAY },
    ),
  );
  const store = memoryStore();
  saveLaundryDesk(store, seeded.state, { todayIso: TODAY });
  const snapshot = lindonSlice(store.raw() ?? '');

  const partner = loadLaundryDesk(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  const refused = logLaundryService(partner, { checkpointId: lindonId, servicedIso: TODAY, kind: 'hose_swap' }, { hideLindon: true, todayIso: TODAY });
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'hidden');
  saveLaundryDesk(store, refused.state, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);

  const deleted = deleteLaundryEntry(seeded.state, seeded.entry?.id ?? '', { hideLindon: true, todayIso: TODAY });
  assert.equal(deleted.ok, false);
  if (!deleted.ok) assert.equal(deleted.reason, 'hidden');

  const river = must(
    logLaundryService(partner, { checkpointId: riverId, kind: 'check', servicedIso: TODAY }, { hideLindon: true, todayIso: TODAY }),
  );
  saveLaundryDesk(store, river.state, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);

  const reset = resetVisibleLaundry(loadLaundryDesk(store, { todayIso: TODAY }), { hideLindon: true, todayIso: TODAY });
  assert.equal(reset.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(reset.checkpoints.find((row) => row.id === riverId)?.lastServicedIso, null);
  saveLaundryDesk(store, reset, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const ownerAgain = loadLaundryDesk(store, { todayIso: TODAY });
  assert.equal(ownerAgain.checkpoints.find((row) => row.id === lindonId)?.lastServicedIso, '2026-05-01');
  assert.equal(ownerAgain.entries.some((entry) => entry.house === 'lindon'), true);
});

test('scrubber removes secrets and amenities that do not belong on the house', () => {
  const river = scrubLaundryText(
    'Hose checked. Door code is 4455. Wi-Fi password is canyon-secret. Email owner@example.com. Call 801-555-0142. Paid $85. Fenced yard and pool table and arcade.',
    'river',
  );
  assert.match(river, /Hose checked/);
  assert.doesNotMatch(river, /4455|canyon-secret|example\.com|801|\$|85|fenced|pool|arcade/i);

  const ranch = scrubLaundryText('Standpipe checked. Barrel sauna, septic tank, EV charger, and riverfront at Lindon.', 'ranch');
  assert.match(ranch, /Standpipe checked/);
  assert.doesNotMatch(ranch, /sauna|septic|charger|riverfront|\briver\b|lindon/i);

  const lindon = scrubLaundryText('Hood checked. Hot tub, barrel sauna, septic, EV charger, and game room.', 'lindon');
  assert.match(lindon, /Hood checked/);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|charger|game room/i);
  assert.equal(scrubLaundryText(null, 'river'), '');
  assert.equal(scrubLaundryText('   ', 'ranch'), '');
});

test('CSV quotes special cells and neutralizes formula prefixes', () => {
  assert.equal(escapeLaundryCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeLaundryCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeLaundryCsvCell('-sum'), "'-sum");
  assert.equal(escapeLaundryCsvCell('@evil'), "'@evil");
  assert.equal(escapeLaundryCsvCell('Checked, vent'), '"Checked, vent"');
  assert.equal(escapeLaundryCsvCell('He said "clear"'), '"He said ""clear"""');

  let state = starterLaundryState();
  const notes = ['=1+1', '+cmd', '-sum', '@evil'] as const;
  const targets: LaundryCategory[] = ['dryer_vent_fire', 'hose_flood_guard', 'washer_sanitize', 'station_readiness'];
  for (let index = 0; index < notes.length; index += 1) {
    const category = targets[index] ?? 'station_readiness';
    state = must(
      logLaundryService(
        state,
        {
          checkpointId: checkpointId('river', category),
          kind: 'check',
          servicedIso: '2026-01-01',
          notes: notes[index],
        },
        { todayIso: TODAY },
      ),
    ).state;
  }
  const csv = exportLaundryCsv(state, { todayIso: TODAY });
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'\+cmd/);
  assert.match(csv, /'-sum/);
  assert.match(csv, /'@evil/);
  assert.match(csv, /record,id,house,/);
  for (const line of csv.trim().split('\n').slice(1)) {
    for (const cell of line.split(',')) {
      const inner = cell.startsWith('"') ? cell.slice(1, -1).replace(/""/g, '"') : cell;
      assert.doesNotMatch(inner, /^[=+\-@]/);
    }
  }
  assert.doesNotMatch(exportLaundryCsv(starterLaundryState(), { hideLindon: true, todayIso: TODAY }), /lindon/i);
});

test('corrupt or throwing storage recovers to the empty starter without clobbering a partner read', () => {
  const garbage = memoryStore('{');
  const loaded = loadLaundryDesk(garbage, { todayIso: TODAY });
  assert.equal(loaded.entries.length, 0);
  assert.equal(loaded.checkpoints.every((row) => row.lastServicedIso === null), true);
  assert.equal(garbage.raw(), '{');
  const partner = loadLaundryDesk(garbage, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  saveLaundryDesk(garbage, partner, { hideLindon: true, todayIso: TODAY });
  assert.equal(garbage.raw(), '{');

  const wrongVersion = memoryStore(JSON.stringify({ version: 2, checkpoints: [], entries: [] }));
  assert.equal(loadLaundryDesk(wrongVersion, { todayIso: TODAY }).entries.length, 0);
  assert.equal(wrongVersion.raw()?.includes('"version":2'), true);

  const missing = memoryStore(JSON.stringify({ version: 1, checkpoints: {} }));
  assert.equal(loadLaundryDesk(missing, { todayIso: TODAY }).checkpoints.length, 15);

  const throwing: LaundryStore = {
    getItem() {
      throw new Error('get failed');
    },
    setItem() {
      throw new Error('set failed');
    },
  };
  assert.equal(loadLaundryDesk(throwing, { todayIso: TODAY }).entries.length, 0);
  assert.doesNotThrow(() => saveLaundryDesk(throwing, starterLaundryState(), { todayIso: TODAY }));
  assert.doesNotThrow(() => saveLaundryDesk(throwing, starterLaundryState(), { hideLindon: true, todayIso: TODAY }));
});

test('SSR renders the owner desk and a partner desk with no hidden-house copy', () => {
  const owner = renderToStaticMarkup(createElement(LaundrySystemsDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(LaundrySystemsDesk, { hideLindon: true, todayIso: TODAY }));

  assert.match(owner, /data-bot="laundry-systems-desk"/);
  assert.match(owner, /data-storage-key="uml-laundry-systems-v1"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /data-bot="laundry-house-lindon"/);
  assert.match(owner, /Main Lodge/);
  assert.match(owner, /Recreation Wing/);
  assert.match(owner, /detached casita/i);
  assert.match(owner, /ironing station/i);
  assert.match(owner, /Unlogged/);
  assert.match(owner, /No service logs yet/);
  assert.match(owner, /data-bot="laundry-kpi-unlogged"[^>]*data-count="15"/);
  assert.match(owner, /data-bot="laundry-kpi-safety"[^>]*data-count="6"/);
  assert.doesNotMatch(owner, /fenced yard|pool table|arcade/i);
  assert.doesNotMatch(owner, /\$\d/);
  assert.doesNotMatch(owner, PHONE);

  assert.match(partner, /data-bot="laundry-systems-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /floor-pan/i);
  assert.match(partner, /flapper/i);
  assert.match(partner, /drain-standpipe/i);
  assert.match(partner, /data-bot="laundry-kpi-unlogged"[^>]*data-count="10"/);
  assert.match(partner, /data-bot="laundry-kpi-safety"[^>]*data-count="4"/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /data-house="lindon"/);
  assert.doesNotMatch(partner, /data-bot="laundry-house-lindon"/);
  assert.doesNotMatch(partner, /ironing/i);
  assert.doesNotMatch(partner, /hot tub|barrel sauna|septic|ev charger|game room|fenced yard|pool table|arcade/i);
  assert.doesNotMatch(partner, /\$\d/);
  assert.doesNotMatch(partner, PHONE);
  assert.doesNotMatch(owner + partner, /50\s*\/\s*50|partner contribution/i);
});
