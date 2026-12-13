import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { PatioCoversDesk } from '../components/PatioCoversDesk.tsx';
import {
  HOUSE_CONTEXT,
  PATIO_CHECKPOINTS,
  PATIO_COVERS_STORAGE_KEY,
  PATIO_WEATHER_NOTICE,
  addPatioCheckpoint,
  addUtcDays,
  computePatioCadenceStatus,
  deletePatioCheckpoint,
  deletePatioLog,
  escapePatioCsvCell,
  exportPatioCsv,
  exportPatioJson,
  formatPatioBriefText,
  isPatioIso,
  listPatioCheckpoints,
  listPatioLogs,
  loadPatioCoversDesk,
  logPatioInspection,
  patioAmenityForbidden,
  patioCategoryAllowed,
  patioHouseBlurb,
  patioSeasonPosture,
  patioTiming,
  resetVisiblePatio,
  savePatioCoversDesk,
  scrubPatioText,
  starterPatioState,
  summarizePatio,
  type PatioState,
  type PatioStore,
  type PatioWriteResult,
} from './patio-covers-desk.ts';

const LIB = readFileSync(new URL('./patio-covers-desk.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/PatioCoversDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-07-15';
const RIVER_LODGE = 'river:seating_tables:main-lodge';
const RIVER_TUB = 'river:hot_tub_cover_straps:cover';
const RANCH_CASITA = 'ranch:casita_pergola_patio:casita-chairs';
const LINDON_PORCH = 'lindon:covered_porch_seating:porch';
const LINDON_TIE = 'lindon:umbrellas_wind_anchors:canyon-breeze';

function memoryStore(initial?: string): PatioStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  if (initial != null) data.set(PATIO_COVERS_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(PATIO_COVERS_STORAGE_KEY) ? (data.get(PATIO_COVERS_STORAGE_KEY) ?? null) : null;
    },
  };
}

function must(result: PatioWriteResult): Extract<PatioWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function houseText(house: 'river' | 'ranch' | 'lindon'): string {
  return [HOUSE_CONTEXT[house], ...PATIO_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.zone} ${row.label}`)].join('\n');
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

test('starter checkpoints are unverified, the cover log is empty, and the desk contract is present', () => {
  assert.equal(PATIO_COVERS_STORAGE_KEY, 'uml-patio-covers-v1');
  assert.equal(PATIO_CHECKPOINTS.length, 17);
  const fresh = starterPatioState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.checkpoints.length, 17);
  const ids = PATIO_CHECKPOINTS.map((row) => row.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const row of PATIO_CHECKPOINTS) {
    assert.equal(row.lastInspectedIso, null);
    assert.equal(row.status, 'unverified');
    assert.equal(row.notes, '');
    assert.equal(row.custom, false);
    assert.equal(row.id.startsWith(`${row.house}:${row.category}:`), true);
    assert.equal(patioCategoryAllowed(row.house, row.category), true);
    assert.equal(computePatioCadenceStatus(row, TODAY), 'unverified');
    assert.equal(patioTiming(row, TODAY).nextDueIso, null);
    const blob = `${row.zone} ${row.label}`;
    assert.equal(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
    assert.equal(/\$\s?\d/.test(blob), false);
    assert.equal(/@/.test(blob), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(blob), false);
  }
  assert.equal(fresh.checkpoints.every((row) => row.lastInspectedIso === null && row.status === 'unverified' && row.notes === ''), true);
  assert.match(PATIO_WEATHER_NOTICE, /Patio Weather Notice/);
  assert.match(PATIO_WEATHER_NOTICE, /snow-load/);
  assert.match(PATIO_WEATHER_NOTICE, /canyon-wind/);
  assert.match(PATIO_WEATHER_NOTICE, /cushion/);
  assert.match(PATIO_WEATHER_NOTICE, /daily turnover/);
  assert.match(PATIO_WEATHER_NOTICE, /leaf-blow/);
  assert.doesNotMatch(PATIO_WEATHER_NOTICE, /lindon/i);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50/);
  assert.doesNotMatch(LIB, /partner contribution/i);
  assert.doesNotMatch(DESK, /50\s*\/\s*50/);
  assert.doesNotMatch(DESK, /partner contribution/i);
  assert.match(DESK, /data-bot="patio-covers-desk"/);
  assert.match(DESK, /export type PatioCoversDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(DESK, /export function PatioCoversDesk\(\{ hideLindon = false, todayIso \}: PatioCoversDeskProps\)/);
  assert.match(LIB, /export function patioCategoryAllowed/);
  assert.match(LIB, /export function patioSeasonPosture/);
  assert.match(LIB, /export function computePatioCadenceStatus/);
  const brief = formatPatioBriefText(fresh, { todayIso: TODAY });
  assert.match(brief, /Owner Patio Turnover Brief/);
  assert.match(brief, /Patio Weather Notice/);
  assert.match(brief, /No cover inspections recorded/);
  assert.doesNotMatch(brief, /\$\d|801-/);
  const empty = loadPatioCoversDesk(memoryStore());
  assert.equal(empty.logs.length, 0);
  assert.equal(empty.checkpoints.every((row) => row.lastInspectedIso === null && row.status === 'unverified'), true);
  const summary = summarizePatio(fresh, { todayIso: TODAY });
  assert.equal(summary.total, 17);
  assert.equal(summary.unverified, 17);
  assert.equal(summary.ready, 0);
  assert.equal(summary.dueSoon, 0);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.needsCoverRepair, 0);
  assert.equal(summary.logs, 0);
  assert.equal(summary.season, 'summer_uv_turnover');
});

test('house boundaries stay factual for River, Ranch, and Lindon', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /Main Lodge/);
  assert.match(river, /Rec Wing/);
  assert.match(river, /riverside/);
  assert.match(river, /hot tub cover/);
  assert.match(river, /wind-strap/);
  assert.match(river, /barrel-sauna/);
  assert.match(river, /canyon-wind/);
  assert.match(river, /weighted-base/);
  assert.match(river, /snow-cover/);
  assert.doesNotMatch(river, /fenced yard|fenced-yard|detached casita|pergola|pool table|arcade/i);
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /pergola/i);
  assert.match(ranch, /hot tub cover/);
  assert.match(ranch, /lounge cushions/);
  assert.match(ranch, /main yard dining/i);
  assert.match(ranch, /umbrella/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /fenced-yard/i);
  assert.match(ranch, /lawn lounge/i);
  assert.doesNotMatch(ranch, /barrel[\s-]?sauna|septic|ev charger|riverfront/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /weather cushions/i);
  assert.match(lindon, /fenced-yard/i);
  assert.match(lindon, /patio table/i);
  assert.match(lindon, /canyon-breeze/i);
  assert.match(lindon, /tie-down/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|casita|pergola|ev charger|game room/i);
  assert.equal(PATIO_CHECKPOINTS.some((row) => row.house === 'lindon' && row.category === 'hot_tub_cover_straps'), false);
  assert.equal(PATIO_CHECKPOINTS.some((row) => row.house === 'river' && row.category === 'casita_pergola_patio'), false);
  assert.equal(PATIO_CHECKPOINTS.some((row) => row.house === 'lindon' && row.category === 'casita_pergola_patio'), false);
  assert.equal(PATIO_CHECKPOINTS.some((row) => row.house === 'river' && row.category === 'covered_porch_seating'), false);
  assert.doesNotMatch(patioHouseBlurb('ranch', true), /lindon/i);
  assert.equal(patioHouseBlurb('lindon', true), '');
  assert.match(patioHouseBlurb('ranch', false), /Lindon foothills/);
});

test('category guards and seasonal posture reject the wrong house and month', () => {
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    assert.equal(patioCategoryAllowed(house, 'seating_tables'), true);
    assert.equal(patioCategoryAllowed(house, 'cushions_storage_box'), true);
    assert.equal(patioCategoryAllowed(house, 'umbrellas_wind_anchors'), true);
  }
  assert.equal(patioCategoryAllowed('river', 'hot_tub_cover_straps'), true);
  assert.equal(patioCategoryAllowed('ranch', 'hot_tub_cover_straps'), true);
  assert.equal(patioCategoryAllowed('lindon', 'hot_tub_cover_straps'), false);
  assert.equal(patioCategoryAllowed('ranch', 'casita_pergola_patio'), true);
  assert.equal(patioCategoryAllowed('river', 'casita_pergola_patio'), false);
  assert.equal(patioCategoryAllowed('lindon', 'casita_pergola_patio'), false);
  assert.equal(patioCategoryAllowed('lindon', 'covered_porch_seating'), true);
  assert.equal(patioCategoryAllowed('ranch', 'covered_porch_seating'), true);
  assert.equal(patioCategoryAllowed('river', 'covered_porch_seating'), false);
  assert.equal(patioCategoryAllowed('cabin', 'seating_tables'), false);
  assert.equal(patioCategoryAllowed('river', 'pool_table'), false);
  const seasons = {
    1: 'winter_snow_cover_lock',
    2: 'winter_snow_cover_lock',
    3: 'winter_snow_cover_lock',
    4: 'spring_wind_uncover',
    5: 'spring_wind_uncover',
    6: 'summer_uv_turnover',
    7: 'summer_uv_turnover',
    8: 'summer_uv_turnover',
    9: 'summer_uv_turnover',
    10: 'autumn_leaf_staging',
    11: 'winter_snow_cover_lock',
    12: 'winter_snow_cover_lock',
  } as const;
  for (const [month, season] of Object.entries(seasons)) {
    assert.equal(patioSeasonPosture(Number(month)), season);
  }
  assert.equal(patioSeasonPosture(Number.NaN), 'winter_snow_cover_lock');
});

test('cadence status uses pure UTC dates, including month-end and leap day', () => {
  assert.equal(isPatioIso('2024-02-29'), true);
  assert.equal(isPatioIso('2025-02-29'), false);
  assert.equal(isPatioIso('2024-02-30'), false);
  assert.equal(isPatioIso('2026-04-31'), false);
  assert.equal(isPatioIso('2026-12-31'), true);
  assert.equal(addUtcDays('2024-02-29', 1), '2024-03-01');
  assert.equal(addUtcDays('2024-01-31', 30), '2024-03-01');
  assert.equal(addUtcDays('2025-01-31', 30), '2025-03-02');
  assert.equal(addUtcDays('2026-01-31', 30), '2026-03-02');
  assert.equal(addUtcDays('2025-02-29', 1), null);
  const base = { lastInspectedIso: '2026-07-01', cadenceDays: 30, status: 'ready' as const };
  assert.equal(computePatioCadenceStatus(base, '2026-07-15'), 'ready');
  assert.equal(computePatioCadenceStatus(base, '2026-07-23'), 'ready');
  assert.equal(computePatioCadenceStatus(base, '2026-07-24'), 'due_soon');
  assert.equal(patioTiming(base, '2026-07-24').daysRemaining, 7);
  assert.equal(computePatioCadenceStatus(base, '2026-07-31'), 'due_soon');
  assert.equal(patioTiming(base, '2026-07-31').daysRemaining, 0);
  assert.equal(computePatioCadenceStatus(base, '2026-08-01'), 'overdue');
  assert.equal(computePatioCadenceStatus({ lastInspectedIso: null, cadenceDays: 30, status: 'unverified' }, TODAY), 'unverified');
  assert.equal(computePatioCadenceStatus({ lastInspectedIso: '2026-07-01', cadenceDays: 30, status: 'unverified' }, TODAY), 'unverified');
  assert.equal(computePatioCadenceStatus({ lastInspectedIso: '2025-02-29', cadenceDays: 30, status: 'ready' }, TODAY), 'unverified');
  assert.equal(computePatioCadenceStatus(null, TODAY), 'unverified');
  const repair = { lastInspectedIso: '2026-07-14', cadenceDays: 30, status: 'needs_cover_repair' as const };
  assert.equal(computePatioCadenceStatus(repair, TODAY), 'needs_cover_repair');
  const stored = { lastInspectedIso: '2026-07-01', cadenceDays: 30, status: 'stored_covered' as const };
  assert.equal(computePatioCadenceStatus(stored, TODAY), 'ready');
  assert.equal(computePatioCadenceStatus(stored, '2026-08-15'), 'overdue');
  const leapDue = patioTiming({ lastInspectedIso: '2024-02-29', cadenceDays: 1, status: 'ready' }, '2024-03-01');
  assert.equal(leapDue.status, 'due_soon');
  assert.equal(leapDue.nextDueIso, '2024-03-01');
  assert.equal(leapDue.daysRemaining, 0);
  assert.equal(computePatioCadenceStatus({ lastInspectedIso: '2024-02-29', cadenceDays: 1, status: 'ready' }, '2024-03-02'), 'overdue');
  const leapMonth = patioTiming({ lastInspectedIso: '2024-01-31', cadenceDays: 30, status: 'ready' }, '2024-02-29');
  assert.equal(leapMonth.nextDueIso, '2024-03-01');
  assert.equal(leapMonth.daysSince, 29);
  assert.equal(leapMonth.daysRemaining, 1);
  assert.equal(leapMonth.status, 'due_soon');
  assert.equal(computePatioCadenceStatus({ lastInspectedIso: '2024-01-31', cadenceDays: 30, status: 'ready' }, '2024-03-01'), 'due_soon');
  assert.equal(computePatioCadenceStatus({ lastInspectedIso: '2024-01-31', cadenceDays: 30, status: 'ready' }, '2024-03-02'), 'overdue');
  const plainMonth = patioTiming({ lastInspectedIso: '2025-01-31', cadenceDays: 30, status: 'ready' }, '2025-02-28');
  assert.equal(plainMonth.nextDueIso, '2025-03-02');
  assert.equal(plainMonth.daysSince, 28);
  assert.equal(plainMonth.status, 'due_soon');
  assert.equal(computePatioCadenceStatus({ lastInspectedIso: '2025-01-31', cadenceDays: 30, status: 'ready' }, '2025-03-02'), 'due_soon');
  assert.equal(computePatioCadenceStatus({ lastInspectedIso: '2025-01-31', cadenceDays: 30, status: 'ready' }, '2025-03-03'), 'overdue');
});

test('scrubber strips door codes, Wi-Fi passwords, 801 numbers, prices, booking pitches, and wrong-house amenities', () => {
  const phone = scrubPatioText('Straps seated. Call 801-555-0199 about the cover', 'river');
  assert.match(phone, /Straps seated/);
  assert.doesNotMatch(phone, /801/);
  const wifi = scrubPatioText('Wifi password is canyon-secret. Straps seated.', 'ranch');
  assert.match(wifi, /Straps seated/);
  assert.doesNotMatch(wifi, /canyon-secret/i);
  assert.equal(scrubPatioText('door code is 4491', 'lindon').includes('4491'), false);
  const price = scrubPatioText('Cover price $240 before arrival', 'river');
  assert.match(price, /Cover price/);
  assert.doesNotMatch(price, /\$|240/);
  const booking = scrubPatioText('Cushions aired. Book now on Airbnb.', 'ranch');
  assert.match(booking, /Cushions aired/);
  assert.doesNotMatch(booking, /airbnb|book now/i);
  assert.equal(scrubPatioText('Check the fenced yard set', 'river'), 'Check the set');
  assert.doesNotMatch(scrubPatioText('Check the hot tub cover', 'lindon'), /hot tub/i);
  assert.doesNotMatch(scrubPatioText('Barrel sauna bench', 'ranch'), /sauna/i);
  assert.doesNotMatch(scrubPatioText('Riverfront deck chairs', 'ranch'), /riverfront/i);
  assert.equal(patioAmenityForbidden('river', 'pergola lounge chairs'), true);
  assert.equal(patioAmenityForbidden('lindon', 'detached casita chairs'), true);
  assert.equal(patioAmenityForbidden('ranch', 'detached casita chairs'), false);
  assert.equal(patioAmenityForbidden('river', 'Main Lodge seating'), false);
});

test('inspections, custom checkpoints, house rules, and starter protection', () => {
  const fresh = starterPatioState();
  const phoneLog = must(
    logPatioInspection(
      fresh,
      { checkpointId: RIVER_LODGE, result: 'ready', loggedIso: '2026-07-01', notes: 'Straps seated. Call 801-555-0199' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(phoneLog.log?.notes.includes('801'), false);
  assert.match(phoneLog.log?.notes ?? '', /Straps seated/);
  assert.equal(phoneLog.checkpoint?.lastInspectedIso, '2026-07-01');
  assert.equal(phoneLog.checkpoint?.status, 'ready');
  assert.equal(computePatioCadenceStatus(phoneLog.checkpoint, TODAY), 'ready');
  assert.equal(fresh.logs.length, 0);
  const covered = must(
    logPatioInspection(
      fresh,
      { checkpointId: RIVER_LODGE, result: 'stored_covered', loggedIso: '2026-07-01', notes: 'Cushions boxed' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(covered.checkpoint?.status, 'stored_covered');
  assert.equal(computePatioCadenceStatus(covered.checkpoint, TODAY), 'ready');
  const repair = must(
    logPatioInspection(
      covered.state,
      { checkpointId: RIVER_LODGE, result: 'needs_cover_repair', loggedIso: '2026-07-10', notes: 'Strap frayed' },
      { todayIso: TODAY },
    ),
  );
  assert.equal(computePatioCadenceStatus(repair.checkpoint, TODAY), 'needs_cover_repair');
  const rolled = must(deletePatioLog(repair.state, repair.log?.id ?? '', { todayIso: TODAY }));
  assert.equal(rolled.checkpoint, null);
  const rolledRow = rolled.state.checkpoints.find((row) => row.id === RIVER_LODGE);
  assert.equal(rolledRow?.status, 'stored_covered');
  assert.equal(rolledRow?.lastInspectedIso, '2026-07-01');
  const cleared = must(deletePatioLog(rolled.state, covered.log?.id ?? '', { todayIso: TODAY }));
  const clearedRow = cleared.state.checkpoints.find((row) => row.id === RIVER_LODGE);
  assert.equal(clearedRow?.status, 'unverified');
  assert.equal(clearedRow?.lastInspectedIso, null);
  const amenity = logPatioInspection(fresh, { checkpointId: RIVER_LODGE, result: 'ready', loggedIso: TODAY, notes: 'Move the fenced yard chairs' }, { todayIso: TODAY });
  assert.equal(amenity.ok, false);
  if (!amenity.ok) assert.equal(amenity.reason, 'amenity');
  const hotTub = addPatioCheckpoint(fresh, { house: 'lindon', category: 'hot_tub_cover_straps', zone: 'Yard', label: 'Cover straps' });
  assert.equal(hotTub.ok, false);
  if (!hotTub.ok) assert.equal(hotTub.reason, 'house_rule');
  const casita = addPatioCheckpoint(fresh, { house: 'river', category: 'casita_pergola_patio', zone: 'Yard', label: 'Casita chairs' });
  assert.equal(casita.ok, false);
  if (!casita.ok) assert.equal(casita.reason, 'house_rule');
  const porch = addPatioCheckpoint(fresh, { house: 'river', category: 'covered_porch_seating', zone: 'Porch', label: 'Porch chairs' });
  assert.equal(porch.ok, false);
  if (!porch.ok) assert.equal(porch.reason, 'house_rule');
  const yard = addPatioCheckpoint(fresh, { house: 'river', category: 'seating_tables', zone: 'Yard', label: 'Fenced yard lounge' });
  assert.equal(yard.ok, false);
  if (!yard.ok) assert.equal(yard.reason, 'amenity');
  const added = must(
    addPatioCheckpoint(fresh, { house: 'ranch', category: 'casita_pergola_patio', zone: 'Casita', label: 'Extra casita rockers' }, { todayIso: TODAY }),
  );
  assert.equal(added.checkpoint?.custom, true);
  assert.equal(added.checkpoint?.status, 'unverified');
  assert.equal(added.checkpoint?.lastInspectedIso, null);
  assert.equal(added.state.checkpoints.length, 18);
  const protectedRow = deletePatioCheckpoint(added.state, RIVER_LODGE, { todayIso: TODAY });
  assert.equal(protectedRow.ok, false);
  if (!protectedRow.ok) assert.equal(protectedRow.reason, 'protected');
  assert.equal(protectedRow.state.checkpoints.some((row) => row.id === RIVER_LODGE), true);
  const removed = must(deletePatioCheckpoint(added.state, added.checkpoint?.id ?? '', { todayIso: TODAY }));
  assert.equal(removed.state.checkpoints.some((row) => row.custom), false);
  assert.equal(removed.state.checkpoints.length, 17);
});

test('filters follow house, status, category, and search', () => {
  const logged = must(
    logPatioInspection(starterPatioState(), { checkpointId: RIVER_LODGE, result: 'ready', loggedIso: '2026-07-01', notes: 'Seating square' }, { todayIso: TODAY }),
  );
  const ready = listPatioCheckpoints(logged.state, { todayIso: TODAY, status: 'ready' });
  assert.deepEqual(ready.map((row) => row.id), [RIVER_LODGE]);
  const unverified = listPatioCheckpoints(logged.state, { todayIso: TODAY, status: 'unverified' });
  assert.equal(unverified.length, 16);
  assert.equal(unverified.some((row) => row.id === RIVER_LODGE), false);
  const tubs = listPatioCheckpoints(logged.state, { todayIso: TODAY, category: 'hot_tub_cover_straps' });
  assert.equal(tubs.length, 2);
  assert.equal(tubs.some((row) => row.house === 'lindon'), false);
  const lindon = listPatioCheckpoints(logged.state, { todayIso: TODAY, house: 'lindon' });
  assert.equal(lindon.length, 4);
  assert.equal(lindon.every((row) => row.house === 'lindon'), true);
  const hiddenHouse = listPatioCheckpoints(logged.state, { todayIso: TODAY, hideLindon: true, house: 'lindon' });
  assert.deepEqual(hiddenHouse, []);
  const casita = listPatioCheckpoints(logged.state, { todayIso: TODAY, search: 'detached casita' });
  assert.deepEqual(casita.map((row) => row.id), [RANCH_CASITA]);
  const casitaCategory = listPatioCheckpoints(logged.state, { todayIso: TODAY, search: 'CASITA' });
  assert.deepEqual(casitaCategory.map((row) => row.id), [RANCH_CASITA, 'ranch:casita_pergola_patio:pergola-lounge']);
  const breeze = listPatioCheckpoints(logged.state, { todayIso: TODAY, hideLindon: true, search: 'canyon-breeze' });
  assert.deepEqual(breeze, []);
  const summary = summarizePatio(logged.state, { todayIso: TODAY, house: 'river', status: 'ready' });
  assert.equal(summary.total, 1);
  assert.equal(summary.ready, 1);
  assert.equal(summary.logs, 1);
  const partnerSummary = summarizePatio(logged.state, { todayIso: TODAY, hideLindon: true });
  assert.equal(partnerSummary.total, 13);
  assert.equal(partnerSummary.partnerView, true);
  assert.equal(listPatioLogs(logged.state, { todayIso: TODAY, status: 'ready' }).length, 1);
  assert.equal(listPatioLogs(logged.state, { todayIso: TODAY, status: 'unverified' }).length, 0);
});

test('brief, CSV, and JSON stay quotable and formula-safe', () => {
  assert.equal(escapePatioCsvCell('=1+1'), "'=1+1");
  assert.equal(escapePatioCsvCell('+1'), "'+1");
  assert.equal(escapePatioCsvCell('-1'), "'-1");
  assert.equal(escapePatioCsvCell('@cmd'), "'@cmd");
  assert.equal(escapePatioCsvCell('\tcmd'), "'\tcmd");
  assert.equal(escapePatioCsvCell('\rcmd'), '"\'\rcmd"');
  assert.equal(escapePatioCsvCell('hello, "world"'), '"hello, ""world"""');
  assert.equal(escapePatioCsvCell('plain'), 'plain');
  const noted = must(
    logPatioInspection(
      starterPatioState(),
      { checkpointId: RIVER_LODGE, result: 'ready', loggedIso: '2026-07-01', notes: 'hello, "world"' },
      { todayIso: TODAY },
    ),
  );
  const notedCsv = exportPatioCsv(noted.state, { todayIso: TODAY });
  assert.match(notedCsv, /"hello, ""world"""/);
  assert.match(notedCsv, /Patio Weather Notice/);
  const added = must(
    addPatioCheckpoint(
      starterPatioState(),
      { house: 'river', category: 'seating_tables', zone: 'Shade', label: '=HYPERLINK("x")' },
      { todayIso: TODAY },
    ),
  );
  const csv = exportPatioCsv(added.state, { todayIso: TODAY, search: 'HYPERLINK' });
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
  assert.equal(csv.endsWith('\n'), true);
  const ownerJson = exportPatioJson(starterPatioState(), { todayIso: TODAY });
  const ownerParsed = JSON.parse(ownerJson) as { checkpoints: Array<{ house: string }>; logs: unknown[] };
  assert.equal(ownerParsed.checkpoints.length, 17);
  assert.equal(ownerParsed.logs.length, 0);
  assert.equal(ownerParsed.checkpoints.some((row) => row.house === 'lindon'), true);
  const brief = formatPatioBriefText(starterPatioState(), { todayIso: TODAY });
  assert.match(brief, /Owner Patio Turnover Brief/);
  assert.match(brief, /Summer UV, shade, and daily turnover/);
  assert.match(brief, /Lindon House/);
  assert.match(brief, /No cover inspections recorded/);
});

test('hideLindon omits Lindon from rows, KPIs, brief, CSV, and JSON and refuses writes', () => {
  const owner = starterPatioState();
  const hiddenLog = logPatioInspection(
    owner,
    { checkpointId: LINDON_PORCH, result: 'ready', loggedIso: TODAY, notes: 'Porch latch' },
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(hiddenLog.ok, false);
  if (!hiddenLog.ok) assert.equal(hiddenLog.reason, 'hidden');
  assert.equal(hiddenLog.state.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(hiddenLog.state.logs.length, 0);
  assert.equal(owner.logs.length, 0);
  const hiddenAdd = addPatioCheckpoint(
    owner,
    { house: 'lindon', category: 'seating_tables', zone: 'Side', label: 'Side chair' },
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(hiddenAdd.ok, false);
  if (!hiddenAdd.ok) assert.equal(hiddenAdd.reason, 'hidden');
  const hiddenDelete = deletePatioCheckpoint(owner, LINDON_PORCH, { hideLindon: true, todayIso: TODAY });
  assert.equal(hiddenDelete.ok, false);
  if (!hiddenDelete.ok) assert.equal(hiddenDelete.reason, 'hidden');
  const rows = listPatioCheckpoints(owner, { hideLindon: true, todayIso: TODAY });
  assert.equal(rows.length, 13);
  assert.equal(rows.some((row) => row.house === 'lindon' || /lindon/i.test(row.label) || /lindon/i.test(row.houseLabel)), false);
  const summary = summarizePatio(owner, { hideLindon: true, todayIso: TODAY });
  assert.equal(summary.total, 13);
  assert.equal(summary.unverified, 13);
  const brief = formatPatioBriefText(owner, { hideLindon: true, todayIso: TODAY });
  assert.doesNotMatch(brief, /lindon/i);
  assert.match(brief, /Provo Canyon River House/);
  assert.match(brief, /Utah Mountain Ranch/);
  assert.match(brief, /Foothills estate/);
  const csv = exportPatioCsv(owner, { hideLindon: true, todayIso: TODAY });
  assert.doesNotMatch(csv, /lindon/i);
  const json = exportPatioJson(owner, { hideLindon: true, todayIso: TODAY });
  assert.doesNotMatch(json, /lindon/i);
  const parsed = JSON.parse(json) as { checkpoints: Array<{ house: string }>; partnerView: boolean };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.checkpoints.length, 13);
  assert.equal(parsed.checkpoints.every((row) => row.house !== 'lindon'), true);
  assert.equal(starterPatioState({ hideLindon: true }).checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(listPatioCheckpoints(owner, { hideLindon: true, todayIso: TODAY, search: LINDON_TIE }).length, 0);
});

test('corrupt and throwing storage recovers without clobbering hidden Lindon rows', () => {
  const corrupt = memoryStore('{"version":1');
  const recovered = loadPatioCoversDesk(corrupt, { todayIso: TODAY });
  assert.equal(recovered.checkpoints.length, 17);
  assert.equal(recovered.logs.length, 0);
  assert.equal(recovered.checkpoints.every((row) => row.status === 'unverified' && row.lastInspectedIso === null), true);
  savePatioCoversDesk(corrupt, starterPatioState(), { hideLindon: true, todayIso: TODAY });
  assert.equal(corrupt.raw(), '{"version":1');
  const wrongVersion = memoryStore(JSON.stringify({ version: 2, checkpoints: [], logs: [] }));
  assert.equal(loadPatioCoversDesk(wrongVersion).checkpoints.length, 17);
  savePatioCoversDesk(wrongVersion, starterPatioState(), { hideLindon: true, todayIso: TODAY });
  assert.equal(wrongVersion.raw(), JSON.stringify({ version: 2, checkpoints: [], logs: [] }));
  let sets = 0;
  const throwingGet: PatioStore = {
    getItem() {
      throw new Error('get failed');
    },
    setItem() {
      sets += 1;
    },
  };
  assert.equal(loadPatioCoversDesk(throwingGet, { todayIso: TODAY }).logs.length, 0);
  assert.doesNotThrow(() => savePatioCoversDesk(throwingGet, starterPatioState(), { hideLindon: true, todayIso: TODAY }));
  assert.equal(sets, 0);
  const throwingSet: PatioStore = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error('set failed');
    },
  };
  assert.doesNotThrow(() => savePatioCoversDesk(throwingSet, starterPatioState(), { todayIso: TODAY }));
  assert.equal(loadPatioCoversDesk(memoryStore('null')).checkpoints.length, 17);
  assert.equal(loadPatioCoversDesk(memoryStore('[]')).logs.length, 0);
  assert.equal(loadPatioCoversDesk(memoryStore('')).checkpoints.length, 17);
});

test('reset clears visible rows and partner saves keep stored Lindon rows untouched', () => {
  const seed = {
    version: 1,
    checkpoints: [
      {
        id: LINDON_PORCH,
        house: 'lindon',
        category: 'covered_porch_seating',
        zone: 'Covered porch',
        label: 'Covered porch seating',
        cadenceDays: 30,
        lastInspectedIso: '2026-05-01',
        status: 'ready',
        notes: 'owner porch latch',
        custom: false,
        ownerMark: 'keep-me',
      },
    ],
    logs: [
      {
        id: 'lindon:log-9',
        house: 'lindon',
        category: 'covered_porch_seating',
        checkpointId: LINDON_PORCH,
        result: 'ready',
        loggedIso: '2026-05-01',
        notes: 'owner porch latch',
        custom: true,
        ownerMark: 'keep-log',
      },
    ],
  };
  const store = memoryStore(JSON.stringify(seed));
  const before = lindonSlice(store.raw() ?? '');
  const partner = loadPatioCoversDesk(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  const logged = must(
    logPatioInspection(
      partner,
      { checkpointId: RIVER_LODGE, result: 'ready', loggedIso: '2026-07-01', notes: 'Seating square' },
      { hideLindon: true, todayIso: TODAY },
    ),
  );
  savePatioCoversDesk(store, logged.state, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), before);
  const added = must(
    addPatioCheckpoint(
      logged.state,
      { house: 'ranch', category: 'casita_pergola_patio', zone: 'Casita', label: 'Extra casita rockers' },
      { hideLindon: true, todayIso: TODAY },
    ),
  );
  const riverOnly = resetVisiblePatio(added.state, { hideLindon: true, todayIso: TODAY, house: 'river' });
  assert.equal(riverOnly.checkpoints.find((row) => row.id === RIVER_LODGE)?.status, 'unverified');
  assert.equal(riverOnly.checkpoints.find((row) => row.id === RIVER_LODGE)?.lastInspectedIso, null);
  assert.equal(riverOnly.logs.some((log) => log.house === 'river'), false);
  assert.equal(riverOnly.checkpoints.some((row) => row.custom && row.house === 'ranch'), true);
  assert.equal(riverOnly.checkpoints.some((row) => row.id === RIVER_TUB), true);
  const reset = resetVisiblePatio(added.state, { hideLindon: true, todayIso: TODAY });
  assert.equal(reset.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(reset.checkpoints.some((row) => row.custom), false);
  assert.equal(reset.checkpoints.every((row) => row.status === 'unverified' && row.lastInspectedIso === null), true);
  assert.equal(reset.logs.length, 0);
  savePatioCoversDesk(store, reset, { hideLindon: true, todayIso: TODAY });
  assert.deepEqual(lindonSlice(store.raw() ?? ''), before);
  const saved = JSON.parse(store.raw() ?? '') as { logs: Array<{ house?: string }> };
  assert.equal(saved.logs.every((log) => log.house === 'lindon'), true);
});

test('SSR renders the owner desk and a partner desk with no hidden-house copy', () => {
  const owner = renderToStaticMarkup(createElement(PatioCoversDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(PatioCoversDesk, { hideLindon: true, todayIso: TODAY }));
  const october = renderToStaticMarkup(createElement(PatioCoversDesk, { todayIso: '2026-10-15' }));
  const march = renderToStaticMarkup(createElement(PatioCoversDesk, { todayIso: '2026-03-15' }));
  const april = renderToStaticMarkup(createElement(PatioCoversDesk, { todayIso: '2026-04-15' }));

  assert.match(owner, /data-bot="patio-covers-desk"/);
  assert.match(owner, /data-storage-key="uml-patio-covers-v1"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /data-season="summer_uv_turnover"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /data-bot="patio-house-lindon"/);
  assert.match(owner, /data-house="lindon"/);
  assert.match(owner, /Main Lodge/);
  assert.match(owner, /Rec Wing/);
  assert.match(owner, /barrel-sauna/);
  assert.match(owner, /hot tub/i);
  assert.match(owner, /wind-strap/);
  assert.match(owner, /weighted-base/);
  assert.match(owner, /snow-cover/);
  assert.match(owner, /pergola/i);
  assert.match(owner, /detached casita/i);
  assert.match(owner, /fenced-yard/i);
  assert.match(owner, /lawn lounge/i);
  assert.match(owner, /covered porch/i);
  assert.match(owner, /canyon-breeze/);
  assert.match(owner, /weather cushions/i);
  assert.match(owner, /Unverified/);
  assert.match(owner, /No cover inspections recorded yet/);
  assert.match(owner, /data-bot="patio-kpi-unverified"[^>]*data-count="17"/);
  assert.equal(owner.match(/data-status="unverified"/g)?.length, 17);
  assert.doesNotMatch(owner, /pool table|arcade|septic|ev charger|game room|riverfront/i);
  assert.doesNotMatch(owner, /\$\d|801-\d{3}-\d{4}/);

  assert.match(partner, /data-bot="patio-covers-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-season="summer_uv_turnover"/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /Main Lodge/);
  assert.match(partner, /Rec Wing/);
  assert.match(partner, /barrel-sauna/);
  assert.match(partner, /detached casita/i);
  assert.match(partner, /pergola/i);
  assert.match(partner, /fenced-yard/i);
  assert.match(partner, /No cover inspections recorded yet/);
  assert.match(partner, /data-bot="patio-kpi-unverified"[^>]*data-count="13"/);
  assert.equal(partner.match(/data-status="unverified"/g)?.length, 13);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /data-house="lindon"/);
  assert.doesNotMatch(partner, /data-bot="patio-house-lindon"/);
  assert.doesNotMatch(partner, /canyon-breeze/i);
  assert.doesNotMatch(partner, /weather cushions/i);
  assert.doesNotMatch(partner, /pool table|arcade|septic|ev charger|game room|riverfront/i);
  assert.doesNotMatch(partner, /\$\d|801-\d{3}-\d{4}/);
  assert.doesNotMatch(owner + partner, /50\s*\/\s*50|partner contribution/i);
  assert.match(october, /data-season="autumn_leaf_staging"/);
  assert.match(march, /data-season="winter_snow_cover_lock"/);
  assert.match(april, /data-season="spring_wind_uncover"/);
});
