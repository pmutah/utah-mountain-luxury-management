import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { GrillFuelDesk } from '../components/GrillFuelDesk.tsx';
import {
  GRILL_CADENCE_DAYS,
  GRILL_CHECKPOINTS,
  GRILL_DUE_SOON_DAYS,
  GRILL_FUEL_STORAGE_KEY,
  HOUSE_CONTEXT,
  PROPANE_FIRE_SAFETY_NOTICE,
  addUtcDays,
  deleteGrillCheckpoint,
  deleteGrillLog,
  escapeGrillCsvCell,
  evaluateGrillCheckpoint,
  exportGrillCsv,
  exportGrillJson,
  formatGrillBriefText,
  grillDeskLead,
  grillFireWatch,
  grillTiming,
  listGrillCheckpoints,
  listGrillLogs,
  loadGrillFuelDesk,
  logGrillFuel,
  nextDueIso,
  resetVisibleGrill,
  resolveGrillToday,
  sanitizeGrillState,
  saveGrillFuelDesk,
  scrubGrillText,
  starterGrillState,
  summarizeGrill,
  visibleGrillHouses,
  type GrillFuelLog,
  type GrillState,
  type GrillStore,
  type GrillWriteResult,
} from './grill-fuel-desk.ts';

const LIB = readFileSync(new URL('./grill-fuel-desk.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/GrillFuelDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-07-15';
const RIVER_PRIMARY = 'river:primary_propane_tank:outdoor';
const RIVER_SPARE = 'river:spare_cylinder_swap:outdoor';
const RIVER_SCRUB = 'river:grate_grease_scrub:drip-pan';
const RIVER_LEAK = 'river:ignition_hose_leak_check:hose';
const RIVER_FIRE = 'river:fire_restriction_clearance:usfs';
const RANCH_FIRE = 'ranch:fire_restriction_clearance:fenced-yard';
const LINDON_PRIMARY = 'lindon:primary_propane_tank:barbecue';
const LINDON_FIRE = 'lindon:fire_restriction_clearance:porch';

function memoryStore(initial?: string): GrillStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  if (initial != null) data.set(GRILL_FUEL_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(GRILL_FUEL_STORAGE_KEY) ? (data.get(GRILL_FUEL_STORAGE_KEY) ?? null) : null;
    },
  };
}

function must(result: GrillWriteResult): Extract<GrillWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function houseText(house: 'river' | 'ranch' | 'lindon'): string {
  return [HOUSE_CONTEXT[house], ...GRILL_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.zone} ${row.label}`)].join('\n');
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

test('starter checkpoints are unverified, the swap log is empty, and the propane notice is mandatory', () => {
  assert.equal(GRILL_FUEL_STORAGE_KEY, 'uml-grill-fuel-desk-v1');
  assert.equal(GRILL_CHECKPOINTS.length, 15);
  const fresh = starterGrillState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.checkpoints.length, GRILL_CHECKPOINTS.length);
  for (const row of GRILL_CHECKPOINTS) {
    assert.equal(row.lastServicedIso, null);
    assert.equal(row.status, 'unverified');
    assert.equal(row.notes, '');
    assert.equal(evaluateGrillCheckpoint(row, TODAY), 'unverified');
    assert.equal(grillTiming(row, TODAY).nextDueIso, null);
    const blob = `${row.zone} ${row.label}`;
    assert.equal(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
    assert.equal(/\$\s?\d/.test(blob), false);
    assert.equal(/@/.test(blob), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(blob), false);
    assert.equal(/\b(?:btu|weber|traeger|blackstone|amerigas|blue rhino)\b/i.test(blob), false);
  }
  assert.equal(fresh.checkpoints.every((row) => row.lastServicedIso === null && row.status === 'unverified' && row.notes === ''), true);
  assert.match(PROPANE_FIRE_SAFETY_NOTICE, /Propane & Wildfire Safety Notice/);
  assert.match(PROPANE_FIRE_SAFETY_NOTICE, /upright outdoors/i);
  assert.match(PROPANE_FIRE_SAFETY_NOTICE, /never inside living spaces or garages/i);
  assert.match(PROPANE_FIRE_SAFETY_NOTICE, /soapy-water/i);
  assert.match(PROPANE_FIRE_SAFETY_NOTICE, /porch overhangs/i);
  assert.match(PROPANE_FIRE_SAFETY_NOTICE, /Utah County and USFS Provo Canyon/i);
  assert.doesNotMatch(PROPANE_FIRE_SAFETY_NOTICE, /lindon/i);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(LIB, /\b(?:weber|traeger|blackstone|amerigas|blue rhino)\b/i);
  assert.doesNotMatch(LIB, /\bBTU\b/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50/);
  assert.doesNotMatch(LIB, /partner contribution/i);
  assert.doesNotMatch(DESK, /50\s*\/\s*50/);
  assert.doesNotMatch(DESK, /partner contribution/i);
  assert.doesNotMatch(DESK, /\$\d/);
  assert.match(DESK, /data-bot="grill-fuel-desk"/);
  assert.match(DESK, /export function GrillFuelDesk\(\{ hideLindon = false, todayIso \}: GrillFuelDeskProps\)/);
  const brief = formatGrillBriefText(fresh, { todayIso: TODAY });
  assert.match(brief, /Grill & Propane Turnover Brief/);
  assert.match(brief, /Propane & Wildfire Safety Notice/);
  assert.match(brief, /No tank swaps, scrubs, leak checks, or fire-ban checks recorded/);
  assert.doesNotMatch(brief, /\$\d|801-|weber|traeger|btu/i);
  const empty = loadGrillFuelDesk(memoryStore());
  assert.equal(empty.logs.length, 0);
  assert.equal(empty.checkpoints.every((row) => row.lastServicedIso === null && row.status === 'unverified'), true);
  const summary = summarizeGrill(fresh, { todayIso: TODAY });
  assert.equal(summary.total, 15);
  assert.equal(summary.unverified, 15);
  assert.equal(summary.ready, 0);
  assert.equal(summary.dueSoon, 0);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.needsSwap, 0);
  assert.equal(summary.logs, 0);
  assert.equal(summary.fireWatch, 'peak_fire_restriction_watch');
});

test('house boundaries stay factual for River, Ranch, and Lindon', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /USFS/);
  assert.match(river, /wildfire/i);
  assert.match(river, /fire-restriction/i);
  assert.match(river, /upright outdoors/i);
  assert.match(river, /never indoors/i);
  assert.match(river, /drip-pan/i);
  assert.match(river, /soapy-water/i);
  assert.match(river, /regulator/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade/i);
  assert.doesNotMatch(river, /barbecue grill|covered porch|grease-tray/i);
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /grease-tray/i);
  assert.match(ranch, /swap tracking/i);
  assert.match(ranch, /Utah County/i);
  assert.match(ranch, /fire-restriction/i);
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|hot tub|barrel/i);
  assert.match(lindon, /barbecue grill/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /overhang/i);
  assert.match(lindon, /siding/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /municipal fire-restriction/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|game room|septic|ev charger/i);
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const categories = new Set(GRILL_CHECKPOINTS.filter((row) => row.house === house).map((row) => row.category));
    assert.equal(categories.size, 5);
    assert.equal(categories.has('primary_propane_tank'), true);
    assert.equal(categories.has('spare_cylinder_swap'), true);
    assert.equal(categories.has('grate_grease_scrub'), true);
    assert.equal(categories.has('ignition_hose_leak_check'), true);
    assert.equal(categories.has('fire_restriction_clearance'), true);
  }
  const fire = listGrillCheckpoints(starterGrillState(), { category: 'fire_restriction_clearance', todayIso: TODAY });
  assert.equal(fire.length, 3);
  assert.match(fire.find((row) => row.house === 'river')?.label ?? '', /USFS/);
  assert.match(fire.find((row) => row.house === 'ranch')?.zone ?? '', /Fenced yard/);
  assert.match(fire.find((row) => row.house === 'lindon')?.label ?? '', /covered porch/i);
});

test('UTC cadence and seasonal fire-watch math stay deterministic', () => {
  assert.equal(GRILL_DUE_SOON_DAYS, 7);
  assert.equal(GRILL_CADENCE_DAYS.primary_propane_tank, 14);
  assert.equal(GRILL_CADENCE_DAYS.spare_cylinder_swap, 30);
  assert.equal(GRILL_CADENCE_DAYS.grate_grease_scrub, 14);
  assert.equal(GRILL_CADENCE_DAYS.ignition_hose_leak_check, 30);
  assert.equal(GRILL_CADENCE_DAYS.fire_restriction_clearance, 14);
  assert.equal(Object.values(GRILL_CADENCE_DAYS).every((days) => days > GRILL_DUE_SOON_DAYS), true);
  assert.equal(resolveGrillToday('2026-07-04', new Date(Date.UTC(2020, 0, 1))), '2026-07-04');
  assert.equal(resolveGrillToday('nope', new Date(Date.UTC(2026, 0, 5, 23, 30))), '2026-01-05');
  assert.equal(addUtcDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addUtcDays('2024-02-29', 1), '2024-03-01');
  assert.equal(addUtcDays('2023-02-28', 1), '2023-03-01');
  assert.equal(addUtcDays('2026-02-31', 1), null);
  assert.equal(nextDueIso('2026-01-20', 14), '2026-02-03');
  assert.equal(nextDueIso('2026-07-01', 14), '2026-07-15');
  assert.equal(nextDueIso(null, 14), null);
  const ready = { lastServicedIso: '2026-07-01', cadenceDays: 14, status: 'ready' };
  assert.deepEqual(grillTiming(ready, '2026-07-01'), {
    status: 'ready',
    nextDueIso: '2026-07-15',
    daysSince: 0,
    daysRemaining: 14,
  });
  assert.equal(grillTiming(ready, '2026-07-07').status, 'ready');
  assert.equal(grillTiming(ready, '2026-07-07').daysRemaining, 8);
  assert.equal(grillTiming(ready, '2026-07-08').status, 'due_soon');
  assert.equal(grillTiming(ready, '2026-07-08').daysRemaining, 7);
  assert.equal(grillTiming(ready, '2026-07-15').status, 'due_soon');
  assert.equal(grillTiming(ready, '2026-07-15').daysRemaining, 0);
  assert.equal(grillTiming(ready, '2026-07-16').status, 'overdue');
  assert.equal(grillTiming(ready, '2026-07-16').daysRemaining, -1);
  assert.equal(grillTiming({ ...ready, status: 'needs_swap' }, '2026-08-20').status, 'needs_swap');
  assert.equal(grillTiming({ ...ready, status: 'needs_swap' }, '2026-08-20').nextDueIso, '2026-07-15');
  assert.equal(evaluateGrillCheckpoint({ lastServicedIso: null, cadenceDays: 14, status: 'needs_swap' }, '2026-07-16'), 'unverified');
  assert.equal(evaluateGrillCheckpoint({ lastServicedIso: null, cadenceDays: 14, status: 'unverified' }, '2026-06-01'), 'unverified');
  const seasons: Array<[string, string]> = [
    ['2026-03-31', 'winter_freeze_regulator_watch'],
    ['2026-04-01', 'shoulder_grilling'],
    ['2026-05-31', 'shoulder_grilling'],
    ['2026-06-01', 'peak_fire_restriction_watch'],
    ['2026-09-30', 'peak_fire_restriction_watch'],
    ['2026-10-01', 'shoulder_grilling'],
    ['2026-10-31', 'shoulder_grilling'],
    ['2026-11-01', 'winter_freeze_regulator_watch'],
    ['2026-12-15', 'winter_freeze_regulator_watch'],
    ['2026-01-15', 'winter_freeze_regulator_watch'],
  ];
  for (const [iso, watch] of seasons) {
    assert.equal(grillFireWatch(iso), watch, iso);
    assert.equal(summarizeGrill(starterGrillState(), { todayIso: iso }).fireWatch, watch);
  }
  const catalog = GRILL_CHECKPOINTS.find((row) => row.id === RIVER_PRIMARY);
  assert.ok(catalog);
  const logged = must(
    logGrillFuel(starterGrillState(), { checkpointId: RIVER_PRIMARY, result: 'ready', loggedIso: '2026-07-01' }, { todayIso: TODAY }),
  );
  const row = logged.state.checkpoints.find((item) => item.id === RIVER_PRIMARY);
  assert.equal(row?.cadenceDays, 14);
  assert.equal(grillTiming(row, '2026-07-08').status, 'due_soon');
  assert.equal(grillTiming(row, '2026-07-16').status, 'overdue');
  assert.equal(grillTiming(row, '2026-07-16').nextDueIso, '2026-07-15');
});

test('owners can log a swap, scrub, leak check, or fire-ban check with an optional receipt', () => {
  let state = starterGrillState();
  state = must(
    logGrillFuel(state, { checkpointId: RIVER_PRIMARY, result: 'ready', loggedIso: '2026-07-01', costUsd: '18.50', notes: 'Cylinder weighed in' }, { todayIso: TODAY }),
  ).state;
  state = must(
    logGrillFuel(state, { checkpointId: RIVER_SPARE, result: 'needs_swap', loggedIso: '2026-07-02', costUsd: '', notes: '' }, { todayIso: TODAY }),
  ).state;
  state = must(
    logGrillFuel(state, { house: 'ranch', kind: 'grease_scrub', result: 'ready', loggedIso: '2026-07-03' }, { todayIso: TODAY }),
  ).state;
  state = must(
    logGrillFuel(state, { house: 'ranch', kind: 'leak_check', result: 'ready', loggedIso: '2026-07-04' }, { todayIso: TODAY }),
  ).state;
  state = must(
    logGrillFuel(state, { checkpointId: RANCH_FIRE, kind: 'fire_ban_check', result: 'ready', loggedIso: '2026-07-05' }, { todayIso: TODAY }),
  ).state;
  assert.equal(state.logs.length, 5);
  assert.equal(state.logs.every((log) => log.custom === true), true);
  const primary = state.checkpoints.find((row) => row.id === RIVER_PRIMARY);
  const spare = state.checkpoints.find((row) => row.id === RIVER_SPARE);
  assert.equal(primary?.status, 'ready');
  assert.equal(primary?.lastServicedIso, '2026-07-01');
  assert.equal(spare?.status, 'needs_swap');
  const primaryLog = state.logs.find((log) => log.checkpointId === RIVER_PRIMARY);
  const spareLog = state.logs.find((log) => log.checkpointId === RIVER_SPARE);
  assert.equal(primaryLog?.costUsd, 18.5);
  assert.equal(primaryLog?.kind, 'tank_swap');
  assert.equal(spareLog?.costUsd, null);
  assert.equal(spareLog?.kind, 'tank_swap');
  const summary = summarizeGrill(state, { todayIso: '2026-07-02' });
  assert.equal(summary.needsSwap, 1);
  assert.equal(summary.tankSwaps, 2);
  assert.equal(summary.greaseScrubs, 1);
  assert.equal(summary.leakChecks, 1);
  assert.equal(summary.fireBanChecks, 1);
  const omitted = must(logGrillFuel(state, { checkpointId: RIVER_LEAK, result: 'ready', loggedIso: '2026-07-06' }, { todayIso: TODAY }));
  assert.equal(omitted.log?.costUsd, null);
  const before = omitted.state.logs.length;
  const badCost = logGrillFuel(omitted.state, { checkpointId: RIVER_FIRE, result: 'ready', loggedIso: '2026-07-06', costUsd: 'nope' }, { todayIso: TODAY });
  assert.equal(badCost.ok, false);
  if (!badCost.ok) assert.equal(badCost.reason, 'invalid');
  assert.equal(badCost.state.logs.length, before);
  const amenity = logGrillFuel(omitted.state, { checkpointId: RIVER_SCRUB, result: 'ready', loggedIso: '2026-07-06', notes: 'fenced yard' }, { todayIso: TODAY });
  assert.equal(amenity.ok, false);
  if (!amenity.ok) assert.equal(amenity.reason, 'amenity');
  const cleared = must(
    logGrillFuel(omitted.state, { checkpointId: RIVER_SPARE, result: 'ready', loggedIso: '2026-08-01', costUsd: null }, { todayIso: '2026-08-01' }),
  );
  assert.equal(cleared.state.checkpoints.find((row) => row.id === RIVER_SPARE)?.status, 'ready');
  assert.equal(grillTiming(cleared.state.checkpoints.find((row) => row.id === RIVER_SPARE), '2026-08-01').status, 'ready');
});

test('hideLindon omits Lindon from KPIs, the brief, CSV, and JSON', () => {
  assert.deepEqual(visibleGrillHouses({ hideLindon: true }), ['river', 'ranch']);
  assert.deepEqual(visibleGrillHouses(true), ['river', 'ranch']);
  assert.match(grillDeskLead(false), /Lindon House/);
  assert.doesNotMatch(grillDeskLead(true), /lindon/i);
  let state = starterGrillState();
  state = must(
    logGrillFuel(state, { checkpointId: LINDON_FIRE, result: 'ready', loggedIso: '2026-07-01', notes: 'Covered porch clearance' }, { todayIso: TODAY }),
  ).state;
  state = must(
    logGrillFuel(
      state,
      { checkpointId: RIVER_FIRE, result: 'ready', loggedIso: '2026-07-02', notes: 'Compared with the Lindon municipal sheet' },
      { todayIso: TODAY },
    ),
  ).state;
  const partner = { hideLindon: true, todayIso: TODAY };
  const owner = { hideLindon: false, todayIso: TODAY };
  const partnerRows = listGrillCheckpoints(state, partner);
  const partnerLogs = listGrillLogs(state, partner);
  assert.equal(partnerRows.some((row) => row.house === 'lindon'), false);
  assert.equal(partnerLogs.some((log) => log.house === 'lindon'), false);
  assert.equal(partnerRows.length, 10);
  assert.equal(listGrillCheckpoints(state, owner).length, 15);
  const partnerSummary = summarizeGrill(state, partner);
  const ownerSummary = summarizeGrill(state, owner);
  assert.equal(partnerSummary.partnerView, true);
  assert.equal(partnerSummary.total, 10);
  assert.equal(ownerSummary.total, 15);
  assert.equal(ownerSummary.ready + ownerSummary.dueSoon + ownerSummary.overdue + ownerSummary.needsSwap + ownerSummary.unverified, 15);
  const partnerBrief = formatGrillBriefText(state, partner);
  const ownerBrief = formatGrillBriefText(state, owner);
  const partnerCsv = exportGrillCsv(state, partner);
  const partnerJson = exportGrillJson(state, partner);
  const ownerJson = exportGrillJson(state, owner);
  assert.match(partnerBrief, /Propane & Wildfire Safety Notice/);
  assert.match(partnerBrief, /Foothill house/);
  assert.match(partnerBrief, /fenced yard/i);
  assert.match(partnerBrief, /USFS/);
  assert.doesNotMatch(partnerBrief, /lindon/i);
  assert.doesNotMatch(partnerBrief, /covered porch/i);
  assert.doesNotMatch(partnerBrief, /barbecue grill/i);
  assert.doesNotMatch(partnerCsv, /lindon/i);
  assert.doesNotMatch(partnerJson, /lindon/i);
  assert.match(partnerCsv, /Propane & Wildfire Safety Notice/);
  assert.match(ownerBrief, /Lindon House/);
  assert.match(ownerBrief, /Lindon foothills/);
  assert.match(ownerBrief, /covered porch/i);
  assert.match(ownerBrief, /Compared with the Lindon municipal sheet/);
  const parsed = JSON.parse(partnerJson) as { safetyNotice: string; checkpoints: Array<{ house: string }> };
  assert.equal(parsed.safetyNotice, PROPANE_FIRE_SAFETY_NOTICE);
  assert.equal(parsed.checkpoints.every((row) => row.house !== 'lindon'), true);
  assert.match(ownerJson, /Lindon House/);
  const partnerFire = listGrillCheckpoints(state, { ...partner, category: 'fire_restriction_clearance' });
  assert.equal(partnerFire.length, 2);
  assert.equal(partnerFire.some((row) => row.house === 'lindon'), false);
});

test('hideLindon save and reset preserve Lindon rows and refuse Lindon writes', () => {
  const store = memoryStore();
  const ownerOpts = { hideLindon: false, todayIso: TODAY };
  const partnerOpts = { hideLindon: true, todayIso: TODAY };
  let state = starterGrillState();
  state = must(
    logGrillFuel(state, { checkpointId: LINDON_PRIMARY, result: 'needs_swap', loggedIso: '2026-07-02', notes: 'Porch side cylinder' }, ownerOpts),
  ).state;
  state = must(logGrillFuel(state, { checkpointId: RIVER_PRIMARY, result: 'ready', loggedIso: '2026-07-01' }, ownerOpts)).state;
  saveGrillFuelDesk(store, state, ownerOpts);
  const parsed = JSON.parse(store.raw() ?? '') as {
    checkpoints: Array<Record<string, unknown>>;
    logs: Array<Record<string, unknown>>;
  };
  const lindonCheckpoint = parsed.checkpoints.find((row) => row.id === LINDON_PRIMARY);
  const lindonLog = parsed.logs.find((row) => row.house === 'lindon');
  if (!lindonCheckpoint || !lindonLog) throw new Error('missing lindon rows');
  lindonCheckpoint.keeper = 'keep-me';
  lindonLog.keeper = 'keep-me';
  store.setItem(GRILL_FUEL_STORAGE_KEY, JSON.stringify(parsed));
  const snapshot = lindonSlice(store.raw() ?? '');
  assert.equal((snapshot.checkpoints[0] as { keeper?: string }).keeper, 'keep-me');
  const loaded = loadGrillFuelDesk(store, partnerOpts);
  assert.equal(loaded.checkpoints.some((row) => row.house === 'lindon'), false);
  const refusedLog = logGrillFuel(loaded, { house: 'lindon', kind: 'tank_swap', result: 'ready', loggedIso: TODAY, notes: 'hot tub' }, partnerOpts);
  assert.equal(refusedLog.ok, false);
  if (!refusedLog.ok) assert.equal(refusedLog.reason, 'hidden');
  assert.equal(refusedLog.state.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.doesNotMatch(JSON.stringify(refusedLog), /lindon/i);
  const refusedDelete = deleteGrillLog(loaded, 'lindon:log-1', partnerOpts);
  assert.equal(refusedDelete.ok, false);
  if (!refusedDelete.ok) assert.equal(refusedDelete.reason, 'hidden');
  const refusedCheckpoint = deleteGrillCheckpoint(loaded, LINDON_PRIMARY, partnerOpts);
  assert.equal(refusedCheckpoint.ok, false);
  if (!refusedCheckpoint.ok) assert.equal(refusedCheckpoint.reason, 'hidden');
  saveGrillFuelDesk(store, refusedLog.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const riverMark = must(logGrillFuel(loadGrillFuelDesk(store, partnerOpts), { checkpointId: RIVER_PRIMARY, result: 'ready', loggedIso: TODAY }, partnerOpts));
  saveGrillFuelDesk(store, riverMark.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterRiver = JSON.parse(store.raw() ?? '') as { checkpoints: Array<{ id: string; lastServicedIso: string | null }> };
  assert.equal(afterRiver.checkpoints.find((row) => row.id === RIVER_PRIMARY)?.lastServicedIso, TODAY);
  const reset = resetVisibleGrill(loadGrillFuelDesk(store, partnerOpts), partnerOpts);
  saveGrillFuelDesk(store, reset, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterReset = JSON.parse(store.raw() ?? '') as {
    checkpoints: Array<{ id: string; lastServicedIso: string | null; status: string }>;
    logs: Array<{ house: string }>;
  };
  assert.equal(afterReset.checkpoints.find((row) => row.id === RIVER_PRIMARY)?.lastServicedIso, null);
  assert.equal(afterReset.checkpoints.find((row) => row.id === RIVER_PRIMARY)?.status, 'unverified');
  assert.equal(afterReset.logs.some((row) => row.house === 'lindon'), true);
  assert.equal(afterReset.checkpoints.find((row) => row.id === LINDON_PRIMARY)?.status, 'needs_swap');
});

test('scrubber removes phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities', () => {
  const river = scrubGrillText(
    'Call 801-555-0134 or owner@example.com. Budget $45 and 45 dollars. Door code is 4488. Wi-Fi password CanyonGuest. lockbox pin is 5521. Fenced yard near the pool table and arcade.',
    { house: 'river' },
  );
  for (const banned of ['801-555-0134', 'owner@example.com', '$45', '45 dollars', '4488', 'CanyonGuest', '5521', 'lockbox', 'fenced yard', 'pool table', 'arcade']) {
    assert.equal(river.toLowerCase().includes(banned.toLowerCase()), false, banned);
  }
  const keptRiver = scrubGrillText('USFS fire-restriction check and soapy-water hose test, cylinders upright outdoors.', { house: 'river' });
  assert.match(keptRiver, /USFS/);
  assert.match(keptRiver, /soapy-water/);
  assert.match(keptRiver, /upright outdoors/);
  const ranch = scrubGrillText('The barrel sauna and septic and EV charger sit above Provo Canyon with a USFS sign.', { house: 'ranch' });
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|provo canyon|usfs/i);
  const keptRanch = scrubGrillText('Check the fenced yard grease tray before the Utah County fire restriction.', { house: 'ranch' });
  assert.match(keptRanch, /fenced yard/i);
  assert.match(keptRanch, /grease tray/i);
  const lindon = scrubGrillText('Hot tub, barrel sauna, game room, septic, and EV charger. Provo Canyon USFS.', { house: 'lindon' });
  assert.doesNotMatch(lindon, /hot tub|sauna|game room|septic|ev charger|provo canyon|usfs/i);
  const keptLindon = scrubGrillText('Barbecue grill stays clear of the covered porch overhang and siding inside the fenced yard.', {
    house: 'lindon',
  });
  assert.match(keptLindon, /barbecue grill/i);
  assert.match(keptLindon, /covered porch/i);
  assert.match(keptLindon, /fenced yard/i);
});

test('CSV quotes commas and quotes and neutralizes formula prefixes', () => {
  for (const notes of ['=1+1, now', '+cmd now', '-10+20 now', '@sum now', 'He said "salt, sand"']) {
    assert.equal(scrubGrillText(notes, { house: 'river' }), notes);
    assert.equal(escapeGrillCsvCell(notes).includes(notes.startsWith('=') || notes.startsWith('+') || notes.startsWith('-') || notes.startsWith('@') ? `'${notes.split(',')[0] ?? notes}` : notes.slice(0, 4)) || notes.startsWith('H'), true);
  }
  assert.equal(escapeGrillCsvCell('=cmd'), "'=cmd");
  assert.equal(escapeGrillCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeGrillCsvCell('-10'), "'-10");
  assert.equal(escapeGrillCsvCell('@sum'), "'@sum");
  let state = starterGrillState({ todayIso: TODAY });
  for (const notes of ['=1+1, now', '+cmd now', '-10+20 now', '@sum now', 'He said "salt, sand"']) {
    state = must(logGrillFuel(state, { checkpointId: RIVER_FIRE, result: 'ready', loggedIso: '2026-07-01', notes }, { todayIso: TODAY })).state;
  }
  const csv = exportGrillCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /"'=1\+1, now"/);
  assert.match(csv, /'\+cmd now/);
  assert.match(csv, /'-10\+20 now/);
  assert.match(csv, /'@sum now/);
  assert.match(csv, /"He said ""salt, sand"""/);
  assert.doesNotMatch(csv, /lindon/i);
  const header = csv.split('\n')[0] ?? '';
  assert.match(header, /^record,id,house,/);
  assert.doesNotMatch(header, /^[=+\-@]/);
});

test('corrupt storage recovers and a partner save leaves it untouched', () => {
  const store = memoryStore();
  store.setItem(GRILL_FUEL_STORAGE_KEY, '{not json');
  const recovered = loadGrillFuelDesk(store, { hideLindon: false, todayIso: TODAY });
  assert.equal(recovered.logs.length, 0);
  assert.equal(recovered.checkpoints.length, GRILL_CHECKPOINTS.length);
  assert.equal(recovered.checkpoints.every((row) => row.lastServicedIso === null && row.status === 'unverified' && row.notes === ''), true);
  const hidden = loadGrillFuelDesk(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(hidden.checkpoints.length, 10);
  saveGrillFuelDesk(store, hidden, { hideLindon: true, todayIso: TODAY });
  assert.equal(store.raw(), '{not json');
  saveGrillFuelDesk(store, recovered, { hideLindon: false, todayIso: TODAY });
  const repaired = loadGrillFuelDesk(store, { todayIso: TODAY });
  assert.equal(repaired.checkpoints.every((row) => row.lastServicedIso === null), true);
  assert.equal(repaired.logs.length, 0);
  store.setItem(GRILL_FUEL_STORAGE_KEY, JSON.stringify({ version: 99, checkpoints: [], logs: [] }));
  const wrongVersion = loadGrillFuelDesk(store);
  assert.equal(wrongVersion.checkpoints.length, GRILL_CHECKPOINTS.length);
  assert.equal(wrongVersion.logs.length, 0);
  saveGrillFuelDesk(store, starterGrillState({ hideLindon: true }), { hideLindon: true, todayIso: TODAY });
  assert.equal(store.raw(), JSON.stringify({ version: 99, checkpoints: [], logs: [] }));
  for (const junk of ['[]', 'null', '{"version":1}']) {
    store.setItem(GRILL_FUEL_STORAGE_KEY, junk);
    const again = loadGrillFuelDesk(store, { todayIso: TODAY });
    assert.equal(again.checkpoints.length, GRILL_CHECKPOINTS.length);
    assert.equal(again.logs.length, 0);
    saveGrillFuelDesk(store, again, { hideLindon: true, todayIso: TODAY });
    assert.equal(store.raw(), junk);
  }
  const tampered = sanitizeGrillState({
    checkpoints: [{ id: RIVER_PRIMARY, house: 'river', cadenceDays: 1, lastServicedIso: '2026-07-01', status: 'ready', notes: 'Call 801-555-0199 about $40' }],
    logs: 'nope',
  });
  const tamperedRow = tampered.checkpoints.find((row) => row.id === RIVER_PRIMARY);
  assert.equal(tamperedRow?.cadenceDays, 14);
  assert.equal(tamperedRow?.lastServicedIso, '2026-07-01');
  assert.doesNotMatch(tamperedRow?.notes ?? '', /801-555-0199|\$40/);
  assert.equal(tampered.logs.length, 0);
  const garbage = sanitizeGrillState({ checkpoints: 'no', logs: null });
  assert.equal(garbage.logs.length, 0);
  assert.equal(garbage.checkpoints.length, GRILL_CHECKPOINTS.length);
  const throwing: GrillStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadGrillFuelDesk(throwing).logs.length, 0);
  assert.doesNotThrow(() => saveGrillFuelDesk(throwing, starterGrillState(), { hideLindon: true }));
});

test('custom logs can be deleted and starter checkpoints stay protected', () => {
  let state = starterGrillState();
  state = must(logGrillFuel(state, { checkpointId: RIVER_PRIMARY, result: 'ready', loggedIso: '2026-07-01', notes: 'Owner log' }, { todayIso: TODAY })).state;
  const logId = state.logs[0]?.id ?? '';
  assert.match(logId, /^river:log-/);
  const removed = must(deleteGrillLog(state, logId, { todayIso: TODAY }));
  assert.equal(removed.state.logs.length, 0);
  assert.equal(removed.state.checkpoints.some((row) => row.id === RIVER_PRIMARY), true);
  assert.equal(removed.state.checkpoints.find((row) => row.id === RIVER_PRIMARY)?.lastServicedIso, '2026-07-01');
  const blocked = deleteGrillCheckpoint(removed.state, RIVER_PRIMARY, { todayIso: TODAY });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'protected');
  assert.equal(blocked.state.checkpoints.some((row) => row.id === RIVER_PRIMARY), true);
  const blockedLogApi = deleteGrillLog(removed.state, RIVER_PRIMARY, { todayIso: TODAY });
  assert.equal(blockedLogApi.ok, false);
  if (!blockedLogApi.ok) assert.equal(blockedLogApi.reason, 'protected');
  const seededLogs: GrillFuelLog[] = [
    {
      id: 'river:log-9',
      house: 'river',
      category: 'primary_propane_tank',
      kind: 'tank_swap',
      checkpointId: RIVER_PRIMARY,
      result: 'ready',
      loggedIso: '2026-07-01',
      costUsd: null,
      notes: 'Owner log',
      custom: false,
    },
  ];
  const seeded = sanitizeGrillState({ checkpoints: [], logs: seededLogs });
  assert.equal(seeded.logs[0]?.custom, false);
  const protectedLog = deleteGrillLog(seeded, 'river:log-9', { todayIso: TODAY });
  assert.equal(protectedLog.ok, false);
  if (!protectedLog.ok) assert.equal(protectedLog.reason, 'protected');
  assert.equal(protectedLog.state.logs.length, 1);
  const missing = deleteGrillLog(seeded, 'river:log-missing', { todayIso: TODAY });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
});

test('the desk renders for the owner and a partner session has no Lindon markup', () => {
  const owner = renderToStaticMarkup(createElement(GrillFuelDesk, { hideLindon: false, todayIso: '2026-07-15' }));
  const partner = renderToStaticMarkup(createElement(GrillFuelDesk, { hideLindon: true, todayIso: '2026-07-15' }));
  const winter = renderToStaticMarkup(createElement(GrillFuelDesk, { hideLindon: true, todayIso: '2026-12-12' }));
  const shoulder = renderToStaticMarkup(createElement(GrillFuelDesk, { hideLindon: false, todayIso: '2026-04-15' }));
  const visible = GRILL_CHECKPOINTS.filter((row) => row.house !== 'lindon').length;
  assert.match(owner, /data-bot="grill-fuel-desk"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /data-fire-watch="peak_fire_restriction_watch"/);
  assert.match(owner, /data-storage-key="uml-grill-fuel-desk-v1"/);
  assert.match(owner, /data-bot="grill-safety-notice"/);
  assert.match(owner, /Propane (?:&|&amp;) Wildfire Safety Notice/);
  assert.match(owner, /upright outdoors/i);
  assert.match(owner, /soapy-water/i);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Lindon foothills/);
  assert.match(owner, /covered porch/i);
  assert.match(owner, /barbecue grill/i);
  assert.match(owner, /fenced yard/i);
  assert.match(owner, /USFS/);
  assert.match(owner, /never indoors/i);
  assert.match(owner, /Log ready/);
  assert.match(owner, /Needs swap/);
  assert.match(owner, /Copy turnover brief/);
  assert.match(owner, /Export CSV/);
  assert.match(owner, /Export JSON/);
  assert.match(owner, /Reset visible/);
  assert.match(owner, /No tank swaps, scrubs, leak checks, or fire-ban checks recorded yet/);
  assert.match(owner, /Grill (?:&|&amp;) Propane Turnover Brief/);
  assert.match(owner, new RegExp(`data-bot="grill-kpi-total"[^>]*data-count="${GRILL_CHECKPOINTS.length}"`));
  assert.match(owner, new RegExp(`data-bot="grill-kpi-unverified"[^>]*data-count="${GRILL_CHECKPOINTS.length}"`));
  assert.match(owner, /data-bot="grill-kpi-needs-swap"[^>]*data-count="0"/);
  assert.match(owner, /data-bot="grill-house-lindon"/);
  assert.match(owner, /data-house="lindon"/);
  assert.match(partner, /data-bot="grill-fuel-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-fire-watch="peak_fire_restriction_watch"/);
  assert.match(partner, /Peak fire-restriction watch/);
  assert.match(partner, /Propane (?:&|&amp;) Wildfire Safety Notice/);
  assert.match(partner, /Provo Canyon/);
  assert.match(partner, /USFS/);
  assert.match(partner, /fenced yard/i);
  assert.match(partner, /Foothill house/);
  assert.match(partner, /Log ready/);
  assert.match(partner, /Copy turnover brief/);
  assert.match(partner, /Export CSV/);
  assert.match(partner, new RegExp(`data-bot="grill-kpi-total"[^>]*data-count="${visible}"`));
  assert.match(partner, new RegExp(`data-bot="grill-kpi-unverified"[^>]*data-count="${visible}"`));
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /covered porch/i);
  assert.doesNotMatch(partner, /barbecue grill/i);
  assert.equal(partner.includes('data-house="lindon"'), false);
  assert.equal(partner.includes('data-bot="grill-house-lindon"'), false);
  assert.match(winter, /data-fire-watch="winter_freeze_regulator_watch"/);
  assert.match(winter, /Winter freeze and regulator watch/);
  assert.doesNotMatch(winter, /lindon/i);
  assert.match(shoulder, /data-fire-watch="shoulder_grilling"/);
  assert.match(shoulder, /Shoulder grilling/);
  assert.match(shoulder, /Lindon House/);
});

test('category filters and the turnover brief stay on the visible houses', () => {
  const spare = listGrillCheckpoints(starterGrillState(), { category: 'spare_cylinder_swap', todayIso: TODAY });
  assert.equal(spare.length, 3);
  assert.equal(spare.every((row) => row.category === 'spare_cylinder_swap' && row.status === 'unverified'), true);
  const partnerSpare = listGrillCheckpoints(starterGrillState(), { hideLindon: true, category: 'spare_cylinder_swap', todayIso: '2026-11-02' });
  assert.equal(partnerSpare.length, 2);
  assert.equal(partnerSpare.every((row) => row.house !== 'lindon'), true);
  const summary = summarizeGrill(starterGrillState(), { hideLindon: true, category: 'grate_grease_scrub', todayIso: '2026-11-02' });
  assert.equal(summary.fireWatch, 'winter_freeze_regulator_watch');
  assert.equal(summary.partnerView, true);
  assert.equal(summary.total, 2);
  assert.equal(summary.unverified, 2);
  const riverOnly = listGrillCheckpoints(starterGrillState(), { house: 'river', todayIso: TODAY });
  assert.equal(riverOnly.length, 5);
  assert.equal(riverOnly.every((row) => row.house === 'river'), true);
  assert.doesNotMatch(riverOnly.map((row) => `${row.zone} ${row.label}`).join('\n'), /fenced yard|covered porch|barbecue/i);
  const hiddenHouse = listGrillCheckpoints(starterGrillState(), { hideLindon: true, house: 'lindon', todayIso: TODAY });
  assert.equal(hiddenHouse.length, 0);
  const brief = formatGrillBriefText(starterGrillState(), { hideLindon: true, todayIso: '2026-05-20', category: 'ignition_hose_leak_check' });
  assert.match(brief, /Propane & Wildfire Safety Notice/);
  assert.match(brief, /Shoulder grilling/);
  assert.match(brief, /Ignition and hose leak check/);
  assert.match(brief, /soapy-water|hose leak check/i);
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(brief, /\$\d|\bBTU\b|weber|traeger|801-/i);
  const state = starterGrillState() satisfies GrillState;
  assert.equal(listGrillLogs(state, { todayIso: TODAY }).length, 0);
});
