import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { OutageContinuityDesk } from '../components/OutageContinuityDesk.tsx';
import {
  HOUSE_CONTEXT,
  OUTAGE_CADENCE_DAYS,
  OUTAGE_CATEGORIES,
  OUTAGE_CHECKPOINTS,
  OUTAGE_DUE_SOON_DAYS,
  OUTAGE_STORAGE_KEY,
  deleteOutageLog,
  evaluateOutageCheckpoint,
  exportOutageCsv,
  exportOutageJson,
  formatOutageBriefText,
  isOutageIso,
  isoToStormAlert,
  listOutageCheckpoints,
  listOutageLogs,
  loadOutageContinuity,
  logOutageEvent,
  markOutageCheckpoint,
  nextOutageDueIso,
  outageDeskLead,
  outageTiming,
  resetVisibleOutage,
  sanitizeOutageState,
  saveOutageContinuity,
  scrubOutageText,
  starterOutageState,
  summarizeOutage,
  visibleOutageHouses,
  type OutageAlert,
  type OutageHouseId,
  type OutageState,
  type OutageStore,
  type OutageWriteResult,
} from './outage-continuity.ts';

const LIB = readFileSync(new URL('./outage-continuity.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/OutageContinuityDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-12-12';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;
const SPEC = /\b\d+(?:\.\d+)?\s*(?:v(?:olts?)?|w(?:atts?)?|ah|amps?|kwh|kw)\b/i;

function memoryStore(): OutageStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(OUTAGE_STORAGE_KEY) ? (data.get(OUTAGE_STORAGE_KEY) ?? null) : null;
    },
  };
}

function must(result: OutageWriteResult): Extract<OutageWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function houseText(house: OutageHouseId): string {
  return [HOUSE_CONTEXT[house], ...OUTAGE_CHECKPOINTS.filter((row) => row.house === house).map((row) => `${row.zone} ${row.label}`)].join(
    '\n',
  );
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

test('starter checkpoints are unverified and the outage log is empty', () => {
  assert.equal(OUTAGE_STORAGE_KEY, 'uml-outage-continuity-v1');
  assert.equal(OUTAGE_DUE_SOON_DAYS, 14);
  assert.deepEqual([...OUTAGE_CATEGORIES], [
    'backup_power_ups',
    'emergency_lighting',
    'freeze_pipe_guard',
    'post_outage_restart',
    'winter_storm_kit',
  ]);
  assert.equal(OUTAGE_CADENCE_DAYS.backup_power_ups, 30);
  assert.equal(OUTAGE_CADENCE_DAYS.freeze_pipe_guard, 30);
  assert.equal(OUTAGE_CADENCE_DAYS.emergency_lighting, 90);
  assert.equal(OUTAGE_CADENCE_DAYS.post_outage_restart, 90);
  assert.equal(OUTAGE_CADENCE_DAYS.winter_storm_kit, 90);
  assert.ok(OUTAGE_CHECKPOINTS.length >= 15);
  const fresh = starterOutageState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.checkpoints.length, OUTAGE_CHECKPOINTS.length);
  const catalog = OUTAGE_CHECKPOINTS.map((row) => `${row.zone} ${row.label}`).join('\n');
  for (const row of OUTAGE_CHECKPOINTS) {
    assert.equal(row.lastTestedIso, null);
    assert.equal(row.status, 'unverified');
    assert.equal(row.notes, '');
    assert.equal(evaluateOutageCheckpoint(row, TODAY), 'unverified');
    assert.equal(nextOutageDueIso(row.lastTestedIso, row.cadenceDays), null);
    assert.equal(PHONE.test(`${row.zone} ${row.label}`), false);
    assert.equal(PRICE.test(`${row.zone} ${row.label}`), false);
    assert.equal(SPEC.test(`${row.zone} ${row.label}`), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(`${row.zone} ${row.label}`), false);
    assert.equal(/@/.test(`${row.zone} ${row.label}`), false);
    assert.equal(scrubOutageText(row.label, { house: row.house }), row.label);
    assert.equal(scrubOutageText(row.zone, { house: row.house }), row.zone);
  }
  assert.equal(SPEC.test(catalog), false);
  assert.equal(PHONE.test(catalog), false);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50|partnerShare|splitPercent/);
  assert.doesNotMatch(catalog, /voltage|wattage|amp-?hour|contractor/i);
  const summary = summarizeOutage(fresh, { todayIso: TODAY });
  assert.equal(summary.alert, 'winter_high_alert');
  assert.equal(summary.unverified, OUTAGE_CHECKPOINTS.length);
  assert.equal(summary.ready, 0);
  assert.equal(summary.dueSoon, 0);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.needsAttention, 0);
  assert.equal(summary.outages, 0);
  assert.equal(summary.drills, 0);
  assert.equal(summary.partnerView, false);
  const empty = loadOutageContinuity(memoryStore());
  assert.equal(empty.logs.length, 0);
  assert.equal(empty.checkpoints.every((row) => row.lastTestedIso === null && row.status === 'unverified'), true);
});

test('house boundaries stay factual for River, Ranch, and Lindon', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  for (const pattern of [
    /smart-lock/i,
    /UPS/,
    /Main Lodge/,
    /Rec Wing/,
    /heated game garage/i,
    /LED lanterns/i,
    /flashlights/i,
    /hose-bib/i,
    /freeze covers/i,
    /cold-snap/i,
    /pipe circulation/i,
    /hot tub/i,
    /freeze-protect/i,
    /barrel sauna/i,
    /breaker/i,
    /septic/i,
    /pump/i,
    /alarm/i,
    /3 EV charger/i,
    /GFCI/i,
  ]) {
    assert.match(river, pattern);
  }
  assert.doesNotMatch(river, /fenced yard|pool table|pool-table|arcade|casita|pergola|lock-hub/i);
  for (const pattern of [
    /lock-hub/i,
    /UPS/,
    /Main House/,
    /detached casita/i,
    /flashlights/i,
    /lanterns/i,
    /hose-bib/i,
    /freeze covers/i,
    /cold-weather line/i,
    /pergola hot tub/i,
    /heater/i,
    /circulation/i,
    /GFCI/i,
    /thermostat/i,
  ]) {
    assert.match(ranch, pattern);
  }
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverbank|riverfront|smart-lock|game garage|Main Lodge|cold-snap/i);
  for (const pattern of [
    /lock-hub/i,
    /LED lanterns/i,
    /spare batteries/i,
    /hose-bib/i,
    /freeze covers/i,
    /covered porch/i,
    /storm kit/i,
    /thermostat/i,
    /GFCI/i,
    /Wi-Fi reconnect/i,
  ]) {
    assert.match(lindon, pattern);
  }
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room|pergola|casita|barrel|cold-snap/i);
  const ev = OUTAGE_CHECKPOINTS.filter((row) => /ev charger/i.test(`${row.zone} ${row.label}`));
  assert.equal(ev.length, 1);
  assert.equal(ev[0]?.house, 'river');
  const septic = OUTAGE_CHECKPOINTS.filter((row) => /septic/i.test(`${row.zone} ${row.label}`));
  assert.equal(septic.length, 1);
  assert.equal(septic[0]?.house, 'river');
  const sauna = OUTAGE_CHECKPOINTS.filter((row) => /sauna/i.test(`${row.zone} ${row.label}`));
  assert.equal(sauna.length, 1);
  assert.equal(sauna[0]?.house, 'river');
  const pergola = OUTAGE_CHECKPOINTS.filter((row) => /pergola/i.test(`${row.zone} ${row.label}`));
  assert.equal(pergola.length, 1);
  assert.equal(pergola[0]?.house, 'ranch');
  const casita = OUTAGE_CHECKPOINTS.filter((row) => /casita/i.test(`${row.zone} ${row.label}`));
  assert.ok(casita.length >= 2);
  assert.equal(casita.every((row) => row.house === 'ranch'), true);
  const tubs = OUTAGE_CHECKPOINTS.filter((row) => /hot tub/i.test(`${row.zone} ${row.label}`));
  assert.deepEqual(
    tubs.map((row) => row.house).sort(),
    ['ranch', 'river'],
  );
  assert.equal(OUTAGE_CHECKPOINTS.some((row) => row.house === 'lindon' && /hot tub|sauna|septic|ev charger/i.test(`${row.zone} ${row.label}`)), false);
  assert.equal(OUTAGE_CHECKPOINTS.some((row) => row.house === 'river' && /fenced\s+yard|pool\s*table|arcade/i.test(`${row.zone} ${row.label}`)), false);
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    for (const category of OUTAGE_CATEGORIES) {
      assert.equal(
        OUTAGE_CHECKPOINTS.some((row) => row.house === house && row.category === category),
        true,
        `${house} ${category}`,
      );
    }
  }
});

test('UTC cadence and seasonal storm alert math are deterministic', () => {
  assert.equal(isOutageIso('2024-02-29'), true);
  assert.equal(isOutageIso('2026-02-29'), false);
  assert.equal(isOutageIso('2026-02-31'), false);
  assert.equal(nextOutageDueIso(null, 30), null);
  assert.equal(nextOutageDueIso('2026-02-31', 30), null);
  assert.equal(nextOutageDueIso('2026-06-01', 0), null);
  assert.equal(nextOutageDueIso('2026-01-15', 30), '2026-02-14');
  assert.equal(nextOutageDueIso('2024-02-01', 30), '2024-03-02');
  assert.equal(nextOutageDueIso('2026-06-01', 30), '2026-07-01');
  assert.equal(nextOutageDueIso('2026-12-20', 30), '2027-01-19');
  const ready = { lastTestedIso: '2026-06-01', cadenceDays: 30, status: 'ready' as const };
  assert.equal(evaluateOutageCheckpoint(ready, '2026-06-16'), 'ready');
  assert.equal(outageTiming(ready, '2026-06-16').daysSince, 15);
  assert.equal(outageTiming(ready, '2026-06-16').daysRemaining, 15);
  assert.equal(outageTiming(ready, '2026-06-16').nextDueIso, '2026-07-01');
  assert.equal(evaluateOutageCheckpoint(ready, '2026-06-17'), 'due_soon');
  assert.equal(outageTiming(ready, '2026-06-17').daysRemaining, 14);
  assert.equal(evaluateOutageCheckpoint(ready, '2026-07-01'), 'due_soon');
  assert.equal(outageTiming(ready, '2026-07-01').daysRemaining, 0);
  assert.equal(evaluateOutageCheckpoint(ready, '2026-07-02'), 'overdue');
  assert.equal(outageTiming(ready, '2026-07-02').daysSince, 31);
  assert.equal(evaluateOutageCheckpoint({ ...ready, status: 'needs_attention' }, '2026-07-02'), 'needs_attention');
  assert.equal(evaluateOutageCheckpoint({ lastTestedIso: null, cadenceDays: 30, status: 'unverified' }, '2026-07-02'), 'unverified');
  const yearWrap = { lastTestedIso: '2026-12-20', cadenceDays: 30, status: 'ready' as const };
  assert.equal(evaluateOutageCheckpoint(yearWrap, '2027-01-10'), 'due_soon');
  assert.equal(outageTiming(yearWrap, '2027-01-10').daysRemaining, 9);
  assert.equal(outageTiming(yearWrap, '2027-01-10').nextDueIso, '2027-01-19');
  const byMonth: Record<number, OutageAlert> = {
    1: 'winter_high_alert',
    2: 'winter_high_alert',
    3: 'winter_high_alert',
    4: 'shoulder_watch',
    5: 'summer_wind_readiness',
    6: 'summer_wind_readiness',
    7: 'summer_wind_readiness',
    8: 'summer_wind_readiness',
    9: 'summer_wind_readiness',
    10: 'shoulder_watch',
    11: 'winter_high_alert',
    12: 'winter_high_alert',
  };
  for (let month = 1; month <= 12; month += 1) {
    const iso = `2026-${String(month).padStart(2, '0')}-15`;
    assert.equal(isoToStormAlert(iso), byMonth[month], iso);
    assert.equal(summarizeOutage(starterOutageState(), { todayIso: iso }).alert, byMonth[month]);
  }
  assert.equal(isoToStormAlert('2026-03-31'), 'winter_high_alert');
  assert.equal(isoToStormAlert('2026-04-01'), 'shoulder_watch');
  assert.equal(isoToStormAlert('2026-04-30'), 'shoulder_watch');
  assert.equal(isoToStormAlert('2026-05-01'), 'summer_wind_readiness');
  assert.equal(isoToStormAlert('2026-09-30'), 'summer_wind_readiness');
  assert.equal(isoToStormAlert('2026-10-01'), 'shoulder_watch');
  assert.equal(isoToStormAlert('2026-10-31'), 'shoulder_watch');
  assert.equal(isoToStormAlert('2026-11-01'), 'winter_high_alert');
  assert.equal(isoToStormAlert('2026-01-01'), 'winter_high_alert');
  assert.equal(isoToStormAlert('2024-02-29'), 'winter_high_alert');
});

test('marking, logging, deleting, and reloading stay on the recorded facts', () => {
  const store = memoryStore();
  const opts = { hideLindon: false, todayIso: TODAY };
  let state: OutageState = loadOutageContinuity(store, opts);
  const marked = must(
    markOutageCheckpoint(
      state,
      'river:backup_power_ups:router-lock',
      { result: 'ready', testedIso: '2026-11-22', notes: 'Battery test done. 801-555-0199 door code is 4488.' },
      opts,
    ),
  );
  assert.equal(marked.log, null);
  assert.equal(marked.state.logs.length, 0);
  assert.equal(marked.checkpoint?.status, 'ready');
  assert.equal(marked.checkpoint?.lastTestedIso, '2026-11-22');
  assert.equal(marked.checkpoint?.notes, 'Battery test done.');
  assert.equal(evaluateOutageCheckpoint(marked.checkpoint, TODAY), 'due_soon');
  state = marked.state;
  const attention = must(
    markOutageCheckpoint(state, 'ranch:post_outage_restart:pergola-hot-tub', 'needs_attention', { todayIso: TODAY }),
  );
  assert.equal(attention.checkpoint?.status, 'needs_attention');
  assert.equal(attention.checkpoint?.lastTestedIso, TODAY);
  assert.equal(attention.state.logs.length, 0);
  assert.equal(evaluateOutageCheckpoint(attention.checkpoint, '2027-06-01'), 'needs_attention');
  state = attention.state;
  const listed = listOutageCheckpoints(state, { todayIso: TODAY }).find((row) => row.id === 'ranch:post_outage_restart:pergola-hot-tub');
  assert.equal(listed?.result, 'needs_attention');
  assert.equal(listed?.status, 'needs_attention');
  const septicBefore = state.checkpoints.find((row) => row.id === 'river:post_outage_restart:septic')?.lastTestedIso;
  const outage = must(
    logOutageEvent(
      state,
      {
        house: 'river',
        kind: 'outage',
        occurredIso: '2026-12-03',
        durationHours: 2,
        restartVerified: true,
        notes: 'Septic alarm checked',
      },
      opts,
    ),
  );
  assert.equal(outage.checkpoint, null);
  assert.equal(outage.log?.durationHours, 2);
  assert.equal(outage.log?.restartVerified, true);
  assert.equal(outage.log?.kind, 'outage');
  assert.equal(outage.state.checkpoints.find((row) => row.id === 'river:post_outage_restart:septic')?.lastTestedIso, septicBefore);
  state = outage.state;
  const drill = must(
    logOutageEvent(
      state,
      {
        house: 'ranch',
        kind: 'drill',
        occurredIso: '2026-11-02',
        durationHours: '1.50',
        restartVerified: true,
        notes: 'Pergola hot tub circulation confirmed. Door code is 4488.',
      },
      opts,
    ),
  );
  assert.equal(drill.log?.durationHours, 1.5);
  assert.equal(drill.log?.restartVerified, true);
  assert.equal(drill.log?.notes, 'Pergola hot tub circulation confirmed.');
  state = drill.state;
  const summary = summarizeOutage(state, opts);
  assert.equal(summary.needsAttention, 1);
  assert.equal(summary.outages, 1);
  assert.equal(summary.drills, 1);
  assert.ok(summary.dueSoon >= 1);
  saveOutageContinuity(store, state, opts);
  const reloaded = loadOutageContinuity(store, opts);
  assert.equal(reloaded.checkpoints.find((row) => row.id === 'river:backup_power_ups:router-lock')?.lastTestedIso, '2026-11-22');
  assert.equal(reloaded.checkpoints.find((row) => row.id === 'river:backup_power_ups:router-lock')?.notes, 'Battery test done.');
  assert.equal(reloaded.checkpoints.find((row) => row.id === 'ranch:post_outage_restart:pergola-hot-tub')?.status, 'needs_attention');
  assert.equal(reloaded.logs.length, 2);
  const removed = must(deleteOutageLog(reloaded, drill.log?.id ?? '', opts));
  saveOutageContinuity(store, removed.state, opts);
  const afterDelete = loadOutageContinuity(store, opts);
  assert.equal(afterDelete.logs.some((log) => log.id === drill.log?.id), false);
  assert.equal(afterDelete.logs.length, 1);
  assert.equal(afterDelete.checkpoints.find((row) => row.id === 'ranch:post_outage_restart:pergola-hot-tub')?.status, 'needs_attention');
  const badDate = logOutageEvent(afterDelete, { house: 'river', kind: 'outage', occurredIso: '2026-02-31' }, opts);
  assert.equal(badDate.ok, false);
  const badDuration = logOutageEvent(
    afterDelete,
    { house: 'river', kind: 'drill', occurredIso: '2026-12-01', durationHours: -2 },
    opts,
  );
  assert.equal(badDuration.ok, false);
  const amenity = logOutageEvent(afterDelete, { house: 'river', kind: 'drill', occurredIso: '2026-12-01', notes: 'fenced yard' }, opts);
  assert.equal(amenity.ok, false);
  if (!amenity.ok) assert.equal(amenity.reason, 'amenity');
  const badMark = markOutageCheckpoint(afterDelete, 'ranch:post_outage_restart:pergola-hot-tub', 'overdue' as 'ready', opts);
  assert.equal(badMark.ok, false);
});

test('hideLindon omits Lindon from KPIs, the brief, CSV, and JSON', () => {
  assert.deepEqual(visibleOutageHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleOutageHouses({ hideLindon: true }), ['river', 'ranch']);
  assert.deepEqual(visibleOutageHouses(false), ['river', 'ranch', 'lindon']);
  assert.doesNotMatch(outageDeskLead(true), /lindon/i);
  assert.match(outageDeskLead(false), /Lindon House/);
  const marked = must(
    markOutageCheckpoint(
      starterOutageState(),
      'river:backup_power_ups:router-lock',
      { result: 'ready', testedIso: TODAY, notes: 'UPS checked after the Lindon wind report' },
      { todayIso: TODAY },
    ),
  );
  const withLindon = must(
    markOutageCheckpoint(marked.state, 'lindon:winter_storm_kit:porch-kit', { result: 'ready', testedIso: '2026-10-02', notes: 'Porch kit staged' }, {
      todayIso: TODAY,
    }),
  );
  const partner = { hideLindon: true, todayIso: TODAY };
  const owner = { hideLindon: false, todayIso: TODAY };
  const partnerRows = listOutageCheckpoints(withLindon.state, partner);
  const partnerLogs = listOutageLogs(withLindon.state, partner);
  assert.equal(partnerRows.some((row) => row.house === 'lindon'), false);
  assert.equal(partnerLogs.some((log) => log.house === 'lindon'), false);
  assert.equal(partnerRows.some((row) => /lindon/i.test(`${row.houseLabel} ${row.label} ${row.zone} ${row.notes}`)), false);
  const partnerSummary = summarizeOutage(withLindon.state, partner);
  const ownerSummary = summarizeOutage(withLindon.state, owner);
  assert.equal(partnerSummary.partnerView, true);
  assert.equal(partnerSummary.total, OUTAGE_CHECKPOINTS.filter((row) => row.house !== 'lindon').length);
  assert.ok(ownerSummary.total > partnerSummary.total);
  const partnerBrief = formatOutageBriefText(withLindon.state, partner);
  const ownerBrief = formatOutageBriefText(withLindon.state, owner);
  const partnerCsv = exportOutageCsv(withLindon.state, partner);
  const partnerJson = exportOutageJson(withLindon.state, partner);
  assert.doesNotMatch(partnerBrief, /lindon/i);
  assert.doesNotMatch(partnerCsv, /lindon/i);
  assert.doesNotMatch(partnerJson, /lindon/i);
  assert.match(partnerBrief, /UPS checked after the wind report/);
  assert.match(partnerBrief, /barrel sauna/i);
  assert.match(partnerBrief, /pergola hot tub/i);
  assert.doesNotMatch(partnerBrief, /covered porch/i);
  assert.match(ownerBrief, /Lindon House/);
  assert.match(ownerBrief, /Porch kit staged/);
  assert.match(ownerBrief, /covered porch/i);
  const parsed = JSON.parse(partnerJson) as {
    partnerView: boolean;
    checkpoints: Array<{ house: string }>;
    logs: Array<{ house: string }>;
  };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(parsed.logs.some((row) => row.house === 'lindon'), false);
});

test('hideLindon save and reset preserve Lindon rows and refuse Lindon writes', () => {
  const store = memoryStore();
  const ownerOpts = { hideLindon: false, todayIso: TODAY };
  const partnerOpts = { hideLindon: true, todayIso: TODAY };
  let state = starterOutageState();
  state = must(
    markOutageCheckpoint(state, 'lindon:backup_power_ups:router-lock', { result: 'needs_attention', testedIso: '2026-10-02', notes: 'Porch kit staged' }, ownerOpts),
  ).state;
  state = must(
    logOutageEvent(state, { house: 'lindon', kind: 'drill', occurredIso: '2026-10-02', restartVerified: false, notes: 'Lantern check' }, ownerOpts),
  ).state;
  state = must(
    markOutageCheckpoint(state, 'river:backup_power_ups:router-lock', { result: 'ready', testedIso: '2026-09-01' }, ownerOpts),
  ).state;
  saveOutageContinuity(store, state, ownerOpts);
  const parsed = JSON.parse(store.raw() ?? '') as {
    checkpoints: Array<Record<string, unknown>>;
    logs: Array<Record<string, unknown>>;
  };
  const lindonCheckpoint = parsed.checkpoints.find((row) => row.id === 'lindon:backup_power_ups:router-lock');
  const lindonLog = parsed.logs.find((row) => row.house === 'lindon');
  if (!lindonCheckpoint || !lindonLog) throw new Error('missing lindon rows');
  lindonCheckpoint.keeper = 'keep-me';
  lindonLog.keeper = 'keep-me';
  store.setItem(OUTAGE_STORAGE_KEY, JSON.stringify(parsed));
  const snapshot = lindonSlice(store.raw() ?? '');
  assert.equal((snapshot.checkpoints[0] as { keeper?: string }).keeper, 'keep-me');
  const loaded = loadOutageContinuity(store, partnerOpts);
  assert.equal(loaded.checkpoints.some((row) => row.house === 'lindon'), false);
  const refusedMark = markOutageCheckpoint(loaded, 'lindon:backup_power_ups:router-lock', 'ready', partnerOpts);
  assert.equal(refusedMark.ok, false);
  if (!refusedMark.ok) assert.equal(refusedMark.reason, 'hidden');
  assert.equal(refusedMark.state.checkpoints.some((row) => row.house === 'lindon'), false);
  const refusedLog = logOutageEvent(loaded, { house: 'lindon', kind: 'outage', occurredIso: TODAY, notes: 'hot tub' }, partnerOpts);
  assert.equal(refusedLog.ok, false);
  if (!refusedLog.ok) assert.equal(refusedLog.reason, 'hidden');
  const refusedDelete = deleteOutageLog(loaded, 'lindon:log-1', partnerOpts);
  assert.equal(refusedDelete.ok, false);
  if (!refusedDelete.ok) assert.equal(refusedDelete.reason, 'hidden');
  saveOutageContinuity(store, refusedMark.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const riverMark = must(
    markOutageCheckpoint(loadOutageContinuity(store, partnerOpts), 'river:backup_power_ups:router-lock', { result: 'ready', testedIso: TODAY }, partnerOpts),
  );
  saveOutageContinuity(store, riverMark.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterRiver = JSON.parse(store.raw() ?? '') as { checkpoints: Array<{ id: string; lastTestedIso: string | null }> };
  assert.equal(afterRiver.checkpoints.find((row) => row.id === 'river:backup_power_ups:router-lock')?.lastTestedIso, TODAY);
  const ranchLog = must(
    logOutageEvent(loadOutageContinuity(store, partnerOpts), { house: 'ranch', kind: 'outage', occurredIso: TODAY, durationHours: 1, restartVerified: false, notes: 'Pergola hot tub checked' }, partnerOpts),
  );
  saveOutageContinuity(store, ranchLog.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const reset = resetVisibleOutage(loadOutageContinuity(store, partnerOpts), partnerOpts);
  saveOutageContinuity(store, reset, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterReset = JSON.parse(store.raw() ?? '') as {
    checkpoints: Array<{ id: string; lastTestedIso: string | null }>;
    logs: Array<{ house: string }>;
  };
  assert.equal(afterReset.checkpoints.find((row) => row.id === 'river:backup_power_ups:router-lock')?.lastTestedIso, null);
  assert.equal(afterReset.logs.some((row) => row.house === 'ranch'), false);
  assert.equal(afterReset.logs.some((row) => row.house === 'lindon'), true);
});

test('scrubber removes phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities', () => {
  const river = scrubOutageText(
    'Call 801-555-0134 or owner@example.com. Budget $45 and 45 dollars. Door code is 4488. Wi-Fi password CanyonGuest. lockbox pin is 5521. Fenced yard near the pool table and arcade.',
    { house: 'river' },
  );
  for (const banned of ['801-555-0134', 'owner@example.com', '$45', '45 dollars', '4488', 'CanyonGuest', '5521', 'lockbox', 'fenced yard', 'pool table', 'arcade']) {
    assert.equal(river.toLowerCase().includes(banned.toLowerCase()), false, banned);
  }
  const ranch = scrubOutageText('The barrel sauna and septic and EV charger sit on the direct riverbank.', { house: 'ranch' });
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverbank/i);
  const keptRanch = scrubOutageText('Check the pergola hot tub and the detached casita line', { house: 'ranch' });
  assert.match(keptRanch, /hot tub/);
  assert.match(keptRanch, /casita/);
  const lindon = scrubOutageText('Hot tub, barrel sauna, septic, EV charger, and game room.', { house: 'lindon' });
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room/i);
  const keptRiver = scrubOutageText('Clear the barrel sauna breaker and the heated game garage lantern', { house: 'river' });
  assert.match(keptRiver, /barrel sauna/);
  assert.match(keptRiver, /game garage/);
  const keptLindon = scrubOutageText('Check the covered porch lantern and the hose bib', { house: 'lindon' });
  assert.match(keptLindon, /covered porch/);
  assert.match(keptLindon, /hose bib/);
});

test('CSV quotes commas and quotes and neutralizes formula prefixes', () => {
  for (const notes of ['=1+1, now', '+cmd now', '-10+20 now', '@sum now', 'He said "salt, sand"']) {
    assert.equal(scrubOutageText(notes, { house: 'river' }), notes);
  }
  let state = starterOutageState({ todayIso: TODAY });
  for (const notes of ['=1+1, now', '+cmd now', '-10+20 now', '@sum now', 'He said "salt, sand"']) {
    state = must(
      logOutageEvent(state, { house: 'river', kind: 'outage', occurredIso: '2026-12-01', notes, restartVerified: false }, { todayIso: TODAY }),
    ).state;
  }
  const csv = exportOutageCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /"'=1\+1, now"/);
  assert.match(csv, /'\+cmd now/);
  assert.match(csv, /'-10\+20 now/);
  assert.match(csv, /'@sum now/);
  assert.match(csv, /"He said ""salt, sand"""/);
  assert.doesNotMatch(csv, /lindon/i);
  const header = csv.split('\n')[0] ?? '';
  assert.match(header, /^record,id,house,/);
});

test('corrupt storage recovers and a partner save leaves it untouched', () => {
  const store = memoryStore();
  store.setItem(OUTAGE_STORAGE_KEY, '{not json');
  const recovered = loadOutageContinuity(store, { hideLindon: false, todayIso: TODAY });
  assert.equal(recovered.logs.length, 0);
  assert.equal(recovered.checkpoints.length, OUTAGE_CHECKPOINTS.length);
  assert.equal(recovered.checkpoints.every((row) => row.lastTestedIso === null && row.status === 'unverified' && row.notes === ''), true);
  const hidden = loadOutageContinuity(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.checkpoints.some((row) => row.house === 'lindon'), false);
  saveOutageContinuity(store, hidden, { hideLindon: true, todayIso: TODAY });
  assert.equal(store.raw(), '{not json');
  saveOutageContinuity(store, recovered, { hideLindon: false, todayIso: TODAY });
  const repaired = loadOutageContinuity(store, { todayIso: TODAY });
  assert.equal(repaired.checkpoints.every((row) => row.lastTestedIso === null), true);
  assert.equal(repaired.logs.length, 0);
  store.setItem(OUTAGE_STORAGE_KEY, JSON.stringify({ version: 99, checkpoints: [], logs: [] }));
  const wrongVersion = loadOutageContinuity(store);
  assert.equal(wrongVersion.checkpoints.length, OUTAGE_CHECKPOINTS.length);
  assert.equal(wrongVersion.logs.length, 0);
  saveOutageContinuity(store, starterOutageState({ hideLindon: true }), { hideLindon: true, todayIso: TODAY });
  assert.equal(store.raw(), JSON.stringify({ version: 99, checkpoints: [], logs: [] }));
  for (const junk of ['[]', 'null', '{"version":1}']) {
    store.setItem(OUTAGE_STORAGE_KEY, junk);
    const again = loadOutageContinuity(store, { todayIso: TODAY });
    assert.equal(again.checkpoints.length, OUTAGE_CHECKPOINTS.length);
    assert.equal(again.logs.length, 0);
    saveOutageContinuity(store, again, { hideLindon: true, todayIso: TODAY });
    assert.equal(store.raw(), junk);
  }
  const garbage = sanitizeOutageState({ checkpoints: 'no', logs: null });
  assert.equal(garbage.logs.length, 0);
  assert.equal(garbage.checkpoints.length, OUTAGE_CHECKPOINTS.length);
  const throwing: OutageStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(loadOutageContinuity(throwing).logs.length, 0);
  assert.doesNotThrow(() => saveOutageContinuity(throwing, starterOutageState(), { hideLindon: true }));
});

test('category filters and storm KPIs honor hideLindon', () => {
  const restart = listOutageCheckpoints(starterOutageState(), { category: 'post_outage_restart', todayIso: TODAY });
  assert.ok(restart.length >= 4);
  assert.equal(restart.every((row) => row.category === 'post_outage_restart'), true);
  assert.equal(new Set(restart.map((row) => row.house)).size, 3);
  const partnerRestart = listOutageCheckpoints(starterOutageState(), {
    hideLindon: true,
    category: 'post_outage_restart',
    todayIso: TODAY,
  });
  assert.equal(partnerRestart.every((row) => row.house !== 'lindon' && row.category === 'post_outage_restart'), true);
  assert.equal(partnerRestart.some((row) => /septic/i.test(row.label)), true);
  assert.equal(partnerRestart.some((row) => /barrel sauna/i.test(row.label)), true);
  assert.equal(partnerRestart.some((row) => /3 EV charger/i.test(row.label)), true);
  assert.equal(partnerRestart.some((row) => /pergola hot tub/i.test(row.label)), true);
  assert.equal(partnerRestart.some((row) => row.house === 'lindon'), false);
  const riverOnly = listOutageCheckpoints(starterOutageState(), { house: 'river', todayIso: TODAY });
  assert.equal(riverOnly.every((row) => row.house === 'river'), true);
  assert.equal(riverOnly.some((row) => /casita|pergola/i.test(`${row.zone} ${row.label}`)), false);
  const visible = OUTAGE_CHECKPOINTS.filter((row) => row.house !== 'lindon').length;
  const summary = summarizeOutage(starterOutageState(), { hideLindon: true, category: 'freeze_pipe_guard', todayIso: '2026-06-15' });
  const freeze = listOutageCheckpoints(starterOutageState(), { hideLindon: true, category: 'freeze_pipe_guard', todayIso: '2026-06-15' });
  assert.equal(summary.alert, 'summer_wind_readiness');
  assert.equal(summary.partnerView, true);
  assert.equal(summary.total, freeze.length);
  assert.equal(summary.unverified, summary.total);
  assert.ok(summary.total > 0);
  assert.ok(summary.total < visible);
  assert.equal(freeze.every((row) => row.house !== 'lindon' && row.category === 'freeze_pipe_guard'), true);
});

test('the desk renders for the owner and stays free of Lindon in a partner session', () => {
  assert.match(DESK, /export type OutageContinuityDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(DESK, /export function OutageContinuityDesk\(\{ hideLindon = false, todayIso \}: OutageContinuityDeskProps\)/);
  assert.match(DESK, /data-bot="outage-continuity-desk"/);
  const owner = renderToStaticMarkup(createElement(OutageContinuityDesk, { hideLindon: false, todayIso: '2026-12-12' }));
  const partner = renderToStaticMarkup(createElement(OutageContinuityDesk, { hideLindon: true, todayIso: '2026-12-12' }));
  const summer = renderToStaticMarkup(createElement(OutageContinuityDesk, { hideLindon: true, todayIso: '2026-06-15' }));
  const shoulder = renderToStaticMarkup(createElement(OutageContinuityDesk, { hideLindon: false, todayIso: '2026-10-15' }));
  const visible = OUTAGE_CHECKPOINTS.filter((row) => row.house !== 'lindon').length;
  assert.match(owner, /data-bot="outage-continuity-desk"/);
  assert.match(owner, /data-partner-view="no"/);
  assert.match(owner, /data-alert="winter_high_alert"/);
  assert.match(owner, /data-storage-key="uml-outage-continuity-v1"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Covered porch/);
  assert.match(owner, /spare batteries/i);
  assert.match(owner, /barrel sauna/i);
  assert.match(owner, /3 EV charger/i);
  assert.match(owner, /septic/i);
  assert.match(owner, /pergola hot tub/i);
  assert.match(owner, /detached casita/i);
  assert.match(owner, /heated game garage/i);
  assert.match(owner, /Mark ready/);
  assert.match(owner, /Needs attention/);
  assert.match(owner, /Copy storm brief/);
  assert.match(owner, /Export CSV/);
  assert.match(owner, /Export JSON/);
  assert.match(owner, /Reset visible/);
  assert.match(owner, /Add outage or drill/);
  assert.match(owner, /No outages or drills recorded yet/);
  assert.match(owner, /Storm Readiness (?:&|&amp;) Post-Outage Restart Brief/);
  assert.match(owner, new RegExp(`data-bot="outage-kpi-total"[^>]*data-count="${OUTAGE_CHECKPOINTS.length}"`));
  assert.match(owner, /data-bot="outage-kpi-needs-attention"[^>]*data-count="0"/);
  assert.match(owner, /data-bot="outage-house-lindon"/);
  assert.match(partner, /data-bot="outage-continuity-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-alert="winter_high_alert"/);
  assert.match(partner, /Winter high alert/);
  assert.match(partner, /Main Lodge/);
  assert.match(partner, /smart-lock/i);
  assert.match(partner, /lock-hub/i);
  assert.match(partner, /pergola hot tub/i);
  assert.match(partner, /detached casita/i);
  assert.match(partner, /barrel sauna/i);
  assert.match(partner, /3 EV charger/i);
  assert.match(partner, /septic/i);
  assert.match(partner, /heated game garage/i);
  assert.match(partner, /Mark ready/);
  assert.match(partner, /Copy storm brief/);
  assert.match(partner, /Export CSV/);
  assert.match(partner, new RegExp(`data-bot="outage-kpi-total"[^>]*data-count="${visible}"`));
  assert.match(partner, new RegExp(`data-bot="outage-kpi-unverified"[^>]*data-count="${visible}"`));
  assert.match(partner, /data-outages="0"/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /Covered porch/);
  assert.doesNotMatch(partner, /spare batteries/i);
  assert.doesNotMatch(partner, /fenced yard/i);
  assert.doesNotMatch(partner, /game room/i);
  assert.equal(partner.includes('data-house="lindon"'), false);
  assert.equal(partner.includes('data-bot="outage-house-lindon"'), false);
  assert.match(summer, /data-alert="summer_wind_readiness"/);
  assert.match(summer, /Summer wind readiness/);
  assert.doesNotMatch(summer, /lindon/i);
  assert.match(shoulder, /data-alert="shoulder_watch"/);
  assert.match(shoulder, /Shoulder watch/);
  assert.match(shoulder, /Lindon House/);
});
