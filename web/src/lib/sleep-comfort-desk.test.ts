import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { SleepComfortDesk } from '../components/SleepComfortDesk.tsx';
import { SLEEPS } from './house-stay.ts';
import {
  FRAME_CADENCE_DAYS,
  MATTRESS_ROTATION_CADENCE_DAYS,
  PILLOW_CADENCE_DAYS,
  PROTECTOR_CADENCE_DAYS,
  SLEEP_BRIEF_TITLE,
  SLEEP_COMFORT_STORAGE_KEY,
  SLEEP_DUE_SOON_DAYS,
  SLEEP_STARTERS,
  SLEEPER_CADENCE_DAYS,
  addSleepCheckpoint,
  defaultSleepCadence,
  deleteSleepLog,
  escapeSleepCsvCell,
  evaluateSleepCheckpoint,
  exportSleepCsv,
  exportSleepJson,
  formatSleepBriefText,
  isSleepDay,
  listSleepCheckpoints,
  listSleepLogs,
  loadSleepComfort,
  recordSleepAudit,
  removeSleepCheckpoint,
  resetVisibleSleep,
  saveSleepComfort,
  scrubSleepText,
  setSleepNote,
  sleepAmenityForbidden,
  sleepCapacityLine,
  sleepCategoryAllowed,
  sleepComfortDeskLead,
  sleepKpis,
  sleepNextDueIso,
  starterSleepState,
  type SleepHouseId,
  type SleepState,
  type SleepStore,
  type SleepWriteResult,
} from './sleep-comfort-desk.ts';

const LIB = readFileSync(new URL('./sleep-comfort-desk.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../components/SleepComfortDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-06-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;
const BRAND = /tempur|sealy|serta|beautyrest|stearns|casper|saatva|helix|nectar|dreamcloud|sleep number/i;

function memoryStore(initial?: string | null): SleepStore & { raw: () => string | null; writes: () => number } {
  let value = initial === undefined ? null : initial;
  let writes = 0;
  return {
    getItem(key) {
      return key === SLEEP_COMFORT_STORAGE_KEY ? value : null;
    },
    setItem(key, next) {
      if (key === SLEEP_COMFORT_STORAGE_KEY) {
        value = next;
        writes += 1;
      }
    },
    raw() {
      return value;
    },
    writes() {
      return writes;
    },
  };
}

function must(result: SleepWriteResult): SleepState {
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

function shift(iso: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new Error(iso);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function houseText(house: SleepHouseId): string {
  return SLEEP_STARTERS.filter((row) => row.house === house)
    .map((row) => `${row.category} ${row.zone} ${row.label}`)
    .join('\n');
}

test('starter checkpoints are uninspected and the audit log is empty', () => {
  assert.equal(SLEEP_COMFORT_STORAGE_KEY, 'uml-sleep-comfort-v1');
  assert.equal(SLEEP_BRIEF_TITLE, 'Sleep-Surface & Protector Audit Brief');
  assert.equal(MATTRESS_ROTATION_CADENCE_DAYS, 180);
  assert.equal(PROTECTOR_CADENCE_DAYS, 90);
  assert.equal(PILLOW_CADENCE_DAYS, 90);
  assert.equal(FRAME_CADENCE_DAYS, 90);
  assert.equal(SLEEPER_CADENCE_DAYS, 180);
  assert.equal(SLEEP_DUE_SOON_DAYS, 14);
  assert.ok(SLEEP_STARTERS.length >= 16);
  const fresh = starterSleepState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.checkpoints.length, SLEEP_STARTERS.length);
  for (const row of fresh.checkpoints) {
    assert.equal(row.lastCheckedIso, null);
    assert.equal(row.condition, 'uninspected');
    assert.equal(row.notes, '');
    assert.equal(row.custom, false);
    const timing = evaluateSleepCheckpoint(row, TODAY);
    assert.equal(timing.status, 'uninspected');
    assert.equal(timing.nextDueIso, null);
    const blob = `${row.zone} ${row.label} ${row.notes}`;
    assert.equal(PHONE.test(blob), false);
    assert.equal(PRICE.test(blob), false);
    assert.equal(BRAND.test(blob), false);
    assert.equal(/\d/.test(`${row.zone} ${row.label}`), false);
    assert.equal(/@/.test(row.label), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(`${row.zone} ${row.label}`), false);
    assert.equal(row.cadenceDays, defaultSleepCadence(row.category));
    assert.equal(sleepAmenityForbidden(row.house, `${row.zone} ${row.label}`), false, row.id);
  }
  const kpis = sleepKpis(fresh, { todayIso: TODAY });
  assert.equal(kpis.uninspected, fresh.checkpoints.length);
  assert.equal(kpis.current, 0);
  assert.equal(kpis.dueSoon, 0);
  assert.equal(kpis.overdue, 0);
  assert.equal(kpis.replacePlanned, 0);
  assert.equal(kpis.logCount, 0);
  assert.equal(loadSleepComfort(memoryStore()).logs.length, 0);
  assert.equal(sleepCapacityLine('river'), `Published guest sleep capacity ${SLEEPS.river}.`);
  assert.equal(sleepCapacityLine('ranch'), `Published guest sleep capacity ${SLEEPS.ranch}.`);
  assert.equal(sleepCapacityLine('lindon'), `Published guest sleep capacity ${SLEEPS.lindon}.`);
  assert.match(formatSleepBriefText(fresh, { todayIso: TODAY }), /No sleep-comfort audit logs yet/);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  assert.doesNotMatch(LIB, /50\s*\/\s*50/);
  assert.doesNotMatch(LIB, /partner contribution/i);
  assert.doesNotMatch(LIB, BRAND);
  assert.doesNotMatch(LIB, /capacity\s+\d+/);
  assert.match(LIB, /import \{ SLEEPS \} from '\.\/house-stay'/);
});

test('house-true zones keep Main Lodge and Rec Wing on River, the casita on Ranch, and bedrooms on Lindon', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /Main Lodge sleeping suites/);
  assert.match(river, /Recreation Wing sleeping zone/);
  assert.match(river, /bunk and multi-bed hardware/);
  assert.match(river, /waterproof protector/);
  assert.match(river, /pillow encasement/);
  assert.match(river, /mattress_rotation/);
  assert.match(river, /frame_bunk_hardware/);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita/i);
  assert.match(ranch, /Main house bedrooms/);
  assert.match(ranch, /Detached casita sleeping suite/);
  assert.match(ranch, /waterproof mattress protector/);
  assert.match(ranch, /pillow loft/);
  assert.match(ranch, /frame hardware/);
  assert.doesNotMatch(ranch, /barrel sauna|septic|ev charger|riverbank|main lodge|recreation wing/i);
  assert.match(lindon, /Primary bedrooms/);
  assert.match(lindon, /Guest bedrooms/);
  assert.match(lindon, /waterproof mattress protector/);
  assert.match(lindon, /pillow encasement/);
  assert.match(lindon, /bed-frame hardware/);
  assert.match(lindon, /sofa-bed mechanism/);
  assert.match(lindon, /futon mechanism/);
  assert.doesNotMatch(lindon, /hot tub|barrel sauna|game room|septic|ev charger|\bbunk\b/i);

  assert.equal(sleepCategoryAllowed('lindon', 'sofa_sleeper_mechanism'), true);
  assert.equal(sleepCategoryAllowed('river', 'sofa_sleeper_mechanism'), false);
  assert.equal(sleepCategoryAllowed('ranch', 'sofa_sleeper_mechanism'), false);
  assert.equal(sleepCategoryAllowed('river', 'mattress_rotation'), true);
  assert.equal(sleepCategoryAllowed('ranch', 'waterproof_protector'), true);
  assert.equal(sleepCategoryAllowed('lindon', 'frame_bunk_hardware'), true);
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    for (const category of ['mattress_rotation', 'waterproof_protector', 'pillow_encasement_loft', 'frame_bunk_hardware'] as const) {
      assert.equal(
        SLEEP_STARTERS.some((row) => row.house === house && row.category === category),
        true,
        `${house} ${category}`,
      );
    }
  }
  assert.equal(
    SLEEP_STARTERS.some((row) => row.category === 'sofa_sleeper_mechanism' && row.house !== 'lindon'),
    false,
  );
  const riverSofa = addSleepCheckpoint(
    starterSleepState(),
    { house: 'river', category: 'sofa_sleeper_mechanism', zone: 'Main Lodge sleeping suites', label: 'Sofa sleeper mechanism' },
    { todayIso: TODAY },
  );
  assert.equal(riverSofa.ok, false);
  if (!riverSofa.ok) assert.equal(riverSofa.reason, 'house_rule');
});

test('UTC cadence math is deterministic across month and leap-day boundaries', () => {
  assert.equal(isSleepDay('2024-02-29'), true);
  assert.equal(isSleepDay('2026-02-29'), false);
  assert.equal(isSleepDay('2026-02-31'), false);
  assert.equal(sleepNextDueIso(null, 180), null);
  assert.equal(sleepNextDueIso('2024-02-29', 1), '2024-03-01');
  assert.equal(sleepNextDueIso('2025-12-02', 30), '2026-01-01');
  assert.equal(sleepNextDueIso('2026-03-07', 90), '2026-06-05');
  assert.equal(sleepNextDueIso(TODAY, MATTRESS_ROTATION_CADENCE_DAYS), shift(TODAY, MATTRESS_ROTATION_CADENCE_DAYS));

  const cadence = MATTRESS_ROTATION_CADENCE_DAYS;
  assert.equal(evaluateSleepCheckpoint({ lastCheckedIso: null, cadenceDays: cadence }, TODAY).status, 'uninspected');
  assert.equal(evaluateSleepCheckpoint({ lastCheckedIso: '', cadenceDays: cadence }, TODAY).nextDueIso, null);
  const checkedToday = evaluateSleepCheckpoint(
    { lastCheckedIso: TODAY, cadenceDays: cadence, condition: 'comfort_pass', category: 'mattress_rotation' },
    TODAY,
  );
  assert.equal(checkedToday.status, 'current');
  assert.equal(checkedToday.nextDueIso, shift(TODAY, cadence));
  assert.equal(checkedToday.daysSince, 0);
  assert.equal(
    evaluateSleepCheckpoint({ lastCheckedIso: shift(TODAY, 3), cadenceDays: cadence, condition: 'comfort_pass' }, TODAY).status,
    'current',
  );
  assert.equal(
    evaluateSleepCheckpoint(
      { lastCheckedIso: shift(TODAY, -(cadence - SLEEP_DUE_SOON_DAYS - 1)), cadenceDays: cadence, condition: 'comfort_pass' },
      TODAY,
    ).status,
    'current',
  );
  assert.equal(
    evaluateSleepCheckpoint(
      { lastCheckedIso: shift(TODAY, -(cadence - SLEEP_DUE_SOON_DAYS)), cadenceDays: cadence, condition: 'replaced' },
      TODAY,
    ).status,
    'due_soon',
  );
  assert.equal(
    evaluateSleepCheckpoint({ lastCheckedIso: shift(TODAY, -cadence), cadenceDays: cadence, condition: 'comfort_pass' }, TODAY).status,
    'due_soon',
  );
  assert.equal(
    evaluateSleepCheckpoint({ lastCheckedIso: shift(TODAY, -(cadence + 1)), cadenceDays: cadence, condition: 'comfort_pass' }, TODAY)
      .status,
    'overdue',
  );
  assert.equal(evaluateSleepCheckpoint({ lastCheckedIso: '2026-03-07', cadenceDays: 90, condition: 'comfort_pass' }, '2026-03-08').status, 'current');
  assert.equal(evaluateSleepCheckpoint({ lastCheckedIso: '2025-12-02', cadenceDays: 30, condition: 'comfort_pass' }, '2026-01-01').status, 'due_soon');
  assert.equal(evaluateSleepCheckpoint({ lastCheckedIso: '2025-12-10', cadenceDays: 30, condition: 'comfort_pass' }, '2026-01-01').status, 'due_soon');
  assert.equal(evaluateSleepCheckpoint({ lastCheckedIso: '2025-11-30', cadenceDays: 30, condition: 'comfort_pass' }, '2026-01-01').status, 'overdue');
  const planned = evaluateSleepCheckpoint(
    { lastCheckedIso: shift(TODAY, -(cadence + 30)), cadenceDays: cadence, condition: 'replace_soon' },
    TODAY,
  );
  assert.equal(planned.status, 'replace_planned');
  assert.equal(planned.nextDueIso, sleepNextDueIso(shift(TODAY, -(cadence + 30)), cadence));
  assert.equal(
    evaluateSleepCheckpoint({ lastCheckedIso: TODAY, cadenceDays: cadence, condition: 'replace_soon' }, 'not-a-day').status,
    'replace_planned',
  );
  assert.equal(evaluateSleepCheckpoint({ lastCheckedIso: TODAY, cadenceDays: cadence, condition: 'comfort_pass' }, 'not-a-day').daysSince, null);
});

test('owners can log a comfort pass, a replace-soon, and a replacement with a sanitized note', () => {
  let state = starterSleepState();
  const note = 'Rotated 180 degrees. Swapped the waterproof encasement.';
  state = must(recordSleepAudit(state, 'river:lodge-mattress-rotation', 'comfort_pass', { todayIso: TODAY, notes: note }));
  state = must(recordSleepAudit(state, 'ranch:casita-waterproof-protector', 'replace_soon', { todayIso: TODAY, notes: note }));
  state = must(recordSleepAudit(state, 'river:rec-bunk-hardware', 'replaced', { todayIso: TODAY }));
  assert.equal(state.logs.length, 3);
  const lodge = state.checkpoints.find((row) => row.id === 'river:lodge-mattress-rotation');
  const casita = state.checkpoints.find((row) => row.id === 'ranch:casita-waterproof-protector');
  const bunk = state.checkpoints.find((row) => row.id === 'river:rec-bunk-hardware');
  assert.equal(lodge?.condition, 'comfort_pass');
  assert.equal(lodge?.lastCheckedIso, TODAY);
  assert.match(lodge?.notes ?? '', /Rotated 180 degrees/);
  assert.match(lodge?.notes ?? '', /waterproof encasement/);
  assert.equal(casita?.condition, 'replace_soon');
  assert.equal(evaluateSleepCheckpoint(casita, TODAY).status, 'replace_planned');
  assert.equal(bunk?.condition, 'replaced');
  assert.equal(evaluateSleepCheckpoint(bunk, TODAY).status, 'current');
  assert.deepEqual(
    listSleepLogs(state, { todayIso: TODAY }).map((row) => row.result).sort(),
    ['comfort_pass', 'replace_soon', 'replaced'],
  );
  const kpis = sleepKpis(state, { todayIso: TODAY });
  assert.equal(kpis.logCount, 3);
  assert.equal(kpis.replacePlanned, 1);
  assert.equal(kpis.current, 2);
  const bad = recordSleepAudit(state, 'river:missing', 'comfort_pass', { todayIso: TODAY });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.reason, 'not_found');
});

test('custom room checkpoints can be added and removed while starter rows stay protected', () => {
  let state = starterSleepState();
  const before = state.checkpoints.length;
  state = must(
    addSleepCheckpoint(
      state,
      {
        house: 'ranch',
        category: 'pillow_encasement_loft',
        zone: 'Detached casita sleeping suite',
        label: 'Casita pillow loft spot check',
        cadenceDays: '',
        notes: 'Rotated 180 degrees',
      },
      { todayIso: TODAY },
    ),
  );
  const custom = state.checkpoints.find((row) => row.custom);
  assert.ok(custom);
  assert.equal(custom?.house, 'ranch');
  assert.equal(custom?.lastCheckedIso, null);
  assert.equal(custom?.condition, 'uninspected');
  assert.equal(custom?.cadenceDays, PILLOW_CADENCE_DAYS);
  assert.match(custom?.notes ?? '', /Rotated 180 degrees/);
  const blocked = removeSleepCheckpoint(state, 'ranch:casita-mattress-rotation', { todayIso: TODAY });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'protected');
  assert.equal(blocked.state.checkpoints.length, before + 1);
  state = must(removeSleepCheckpoint(state, custom?.id ?? '', { todayIso: TODAY }));
  assert.equal(state.checkpoints.some((row) => row.custom), false);
  assert.equal(state.checkpoints.length, before);
  const yard = addSleepCheckpoint(
    state,
    { house: 'river', category: 'mattress_rotation', zone: 'Fenced yard', label: 'Pool table mattress' },
    { todayIso: TODAY },
  );
  assert.equal(yard.ok, false);
  if (!yard.ok) assert.equal(yard.reason, 'amenity');
  const badCadence = addSleepCheckpoint(
    state,
    { house: 'river', category: 'mattress_rotation', zone: 'Main Lodge sleeping suites', label: 'Extra mattress rotation', cadenceDays: 'nope' },
    { todayIso: TODAY },
  );
  assert.equal(badCadence.ok, false);
  if (!badCadence.ok) assert.equal(badCadence.reason, 'invalid');
});

test('hideLindon omits Lindon from the desk and exports, preserves stored rows, and refuses writes', () => {
  let state = starterSleepState();
  state = must(
    recordSleepAudit(state, 'lindon:primary-mattress-rotation', 'comfort_pass', {
      todayIso: TODAY,
      notes: 'Primary guest frame stays',
    }),
  );
  state = must(recordSleepAudit(state, 'river:lodge-mattress-rotation', 'comfort_pass', { todayIso: '2026-01-01', notes: 'Rotated 180 degrees' }));
  const store = memoryStore();
  const seeded = JSON.parse(JSON.stringify(state)) as {
    checkpoints: Array<Record<string, unknown>>;
    logs: Array<Record<string, unknown>>;
  };
  const lindonCheckpoint = seeded.checkpoints.find((row) => row.id === 'lindon:primary-mattress-rotation');
  const lindonLog = seeded.logs.find((row) => row.house === 'lindon');
  assert.ok(lindonCheckpoint);
  assert.ok(lindonLog);
  lindonCheckpoint.keeper = 'untouched';
  lindonLog.keeper = 'untouched-log';
  store.setItem(SLEEP_COMFORT_STORAGE_KEY, JSON.stringify({ version: 1, checkpoints: seeded.checkpoints, logs: seeded.logs }));
  const partner = loadSleepComfort(store, { hideLindon: true });
  assert.equal(partner.checkpoints.some((row) => row.house === 'lindon'), false);
  assert.equal(partner.logs.some((row) => row.house === 'lindon'), false);
  assert.equal(listSleepCheckpoints(partner, { hideLindon: true, todayIso: TODAY }).some((row) => row.house === 'lindon'), false);
  const query = { hideLindon: true, todayIso: TODAY };
  const brief = formatSleepBriefText(partner, query);
  const csv = exportSleepCsv(partner, query);
  const json = exportSleepJson(partner, query);
  assert.doesNotMatch(brief, /lindon/i);
  assert.doesNotMatch(csv, /lindon/i);
  assert.doesNotMatch(json, /lindon/i);
  assert.match(brief, /Main Lodge sleeping suites/);
  assert.match(brief, /Detached casita sleeping suite/);
  assert.match(brief, /Sleep-Surface & Protector Audit Brief/);
  assert.doesNotMatch(sleepComfortDeskLead(true), /lindon/i);
  assert.match(sleepComfortDeskLead(false), /Lindon House/);
  const deniedAudit = recordSleepAudit(partner, 'lindon:primary-mattress-rotation', 'replaced', { hideLindon: true, todayIso: TODAY });
  const deniedNote = setSleepNote(partner, 'lindon:guest-frame-hardware', 'Changed on the partner desk', { hideLindon: true });
  const deniedAdd = addSleepCheckpoint(
    partner,
    { house: 'lindon', category: 'mattress_rotation', zone: 'Primary bedrooms', label: 'Extra primary mattress' },
    { hideLindon: true, todayIso: TODAY },
  );
  const deniedRemove = removeSleepCheckpoint(partner, 'lindon:primary-frame-hardware', { hideLindon: true });
  assert.equal(deniedAudit.ok, false);
  assert.equal(deniedNote.ok, false);
  assert.equal(deniedAdd.ok, false);
  assert.equal(deniedRemove.ok, false);
  if (!deniedAudit.ok) assert.equal(deniedAudit.reason, 'hidden');
  if (!deniedNote.ok) assert.equal(deniedNote.reason, 'hidden');
  if (!deniedAdd.ok) assert.equal(deniedAdd.reason, 'hidden');
  if (!deniedRemove.ok) assert.equal(deniedRemove.reason, 'hidden');
  const edited = must(recordSleepAudit(partner, 'ranch:casita-frame-hardware', 'comfort_pass', { hideLindon: true, todayIso: TODAY }));
  saveSleepComfort(store, edited, { hideLindon: true });
  const afterEdit = JSON.parse(store.raw() ?? '') as {
    checkpoints: Array<Record<string, unknown>>;
    logs: Array<Record<string, unknown>>;
  };
  const kept = afterEdit.checkpoints.find((row) => row.id === 'lindon:primary-mattress-rotation');
  const keptLog = afterEdit.logs.find((row) => row.house === 'lindon');
  assert.equal(kept?.keeper, 'untouched');
  assert.equal(kept?.notes, 'Primary guest frame stays');
  assert.equal(kept?.lastCheckedIso, TODAY);
  assert.equal(keptLog?.keeper, 'untouched-log');
  assert.equal(afterEdit.checkpoints.find((row) => row.id === 'ranch:casita-frame-hardware')?.lastCheckedIso, TODAY);
  const reset = resetVisibleSleep(edited, { hideLindon: true });
  saveSleepComfort(store, reset, { hideLindon: true });
  const afterReset = JSON.parse(store.raw() ?? '') as { checkpoints: Array<Record<string, unknown>>; logs: Array<Record<string, unknown>> };
  assert.equal(afterReset.checkpoints.find((row) => row.id === 'lindon:primary-mattress-rotation')?.keeper, 'untouched');
  assert.equal(afterReset.checkpoints.find((row) => row.id === 'lindon:primary-mattress-rotation')?.lastCheckedIso, TODAY);
  assert.equal(afterReset.checkpoints.find((row) => row.id === 'river:lodge-mattress-rotation')?.lastCheckedIso, null);
  assert.equal(afterReset.logs.some((row) => row.house === 'lindon'), true);
  assert.equal(afterReset.logs.some((row) => row.house === 'river'), false);
  const corrupt = memoryStore('{');
  saveSleepComfort(corrupt, starterSleepState({ hideLindon: true }), { hideLindon: true });
  assert.equal(corrupt.raw(), '{');
  let writes = 0;
  saveSleepComfort(
    {
      getItem() {
        throw new Error('locked');
      },
      setItem() {
        writes += 1;
      },
    },
    starterSleepState({ hideLindon: true }),
    { hideLindon: true },
  );
  assert.equal(writes, 0);
  const noted = must(setSleepNote(starterSleepState(), 'river:lodge-pillow-encasement', 'Compare with Lindon storage', { todayIso: TODAY }));
  assert.doesNotMatch(formatSleepBriefText(noted, { hideLindon: true, todayIso: TODAY }), /lindon/i);
  assert.doesNotMatch(exportSleepCsv(noted, { hideLindon: true, todayIso: TODAY }), /lindon/i);
  assert.doesNotMatch(exportSleepJson(noted, { hideLindon: true, todayIso: TODAY }), /lindon/i);
  assert.match(formatSleepBriefText(noted, { todayIso: TODAY }), /Lindon/);
});

test('the scrubber drops secrets and wrong-house amenities and keeps a real rotation note', () => {
  const mixed =
    'Call 801-555-0199 or sleep@example.com about $1,250.00. Door code is 4412. Wi-Fi password canyon-guest. Rotated 180 degrees. Swapped the waterproof encasement. Pool table in the arcade by the fenced yard.';
  const river = scrubSleepText(mixed, 'river');
  assert.match(river, /Rotated 180 degrees/);
  assert.match(river, /waterproof encasement/);
  assert.doesNotMatch(river, /801/);
  assert.doesNotMatch(river, /@/);
  assert.doesNotMatch(river, /\$/);
  assert.doesNotMatch(river, /4412/);
  assert.doesNotMatch(river, /canyon-guest/i);
  assert.doesNotMatch(river, /pool table|arcade|fenced yard/i);
  const ranch = scrubSleepText(
    'Pillow loft checked in the detached casita. Barrel sauna, septic, EV charger, and the direct riverbank are not on this house.',
    'ranch',
  );
  assert.match(ranch, /Pillow loft/);
  assert.match(ranch, /detached casita/i);
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverbank/i);
  const lindon = scrubSleepText('Primary bedroom protector checked. Hot tub, barrel sauna, game room, septic, and EV charger stay off this sheet.', 'lindon');
  assert.match(lindon, /Primary bedroom protector/);
  assert.doesNotMatch(lindon, /hot tub|sauna|game room|septic|ev charger/i);
  assert.equal(sleepAmenityForbidden('river', 'The pool table needs a look'), true);
  assert.equal(sleepAmenityForbidden('ranch', 'Detached casita pillow loft'), false);
  const saved = must(
    setSleepNote(starterSleepState(), 'river:rec-pillow-encasement', 'Rotated 180 degrees. Wi-Fi password canyon-guest.', { todayIso: TODAY }),
  );
  const notes = saved.checkpoints.find((row) => row.id === 'river:rec-pillow-encasement')?.notes ?? '';
  assert.match(notes, /Rotated 180 degrees/);
  assert.doesNotMatch(notes, /canyon-guest|password/i);
});

test('CSV cells neutralize formula prefixes', () => {
  assert.equal(escapeSleepCsvCell('=cmd'), "'=cmd");
  assert.equal(escapeSleepCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeSleepCsvCell('-cmd'), "'-cmd");
  assert.equal(escapeSleepCsvCell('@cmd'), "'@cmd");
  assert.equal(escapeSleepCsvCell('Rotated 180 degrees'), 'Rotated 180 degrees');
  assert.equal(escapeSleepCsvCell('Rotated, swapped encasement'), '"Rotated, swapped encasement"');
  assert.equal(escapeSleepCsvCell('=HYPERLINK("http://evil")'), `"'=HYPERLINK(""http://evil"")"`);
  const noted = must(setSleepNote(starterSleepState(), 'river:lodge-waterproof-protector', '=HYPERLINK("http://evil")', { todayIso: TODAY }));
  const csv = exportSleepCsv(noted, { todayIso: TODAY });
  assert.match(csv, /'=HYPERLINK\(""http:\/\/evil""\)/);
  assert.doesNotMatch(csv, /(^|\n)=HYPERLINK/);
  const plus = must(setSleepNote(starterSleepState(), 'ranch:main-pillow-loft', '+pillow', { todayIso: TODAY }));
  assert.match(exportSleepCsv(plus, { todayIso: TODAY }), /'\+pillow/);
});

test('corrupt localStorage recovers to a clean uninspected ledger', () => {
  assert.equal(loadSleepComfort(memoryStore('{')).logs.length, 0);
  assert.equal(loadSleepComfort(memoryStore('{')).checkpoints.every((row) => row.lastCheckedIso === null && row.condition === 'uninspected'), true);
  assert.equal(loadSleepComfort(memoryStore(JSON.stringify({ version: 9, checkpoints: [], logs: [] }))).checkpoints.length, SLEEP_STARTERS.length);
  assert.equal(
    loadSleepComfort({
      getItem() {
        throw new Error('boom');
      },
      setItem() {
        /* storage is unreadable */
      },
    }).checkpoints.length,
    SLEEP_STARTERS.length,
  );
  const poisoned = JSON.stringify({
    version: 1,
    checkpoints: [
      {
        id: 'river:lodge-mattress-rotation',
        house: 'river',
        category: 'mattress_rotation',
        zone: 'Arcade',
        label: 'Sealy Posturepedic bought 2020-01-01',
        cadenceDays: 1,
        lastCheckedIso: '2026-01-02',
        condition: 'comfort_pass',
        notes: 'Call 801-555-0199',
        custom: false,
      },
      {
        id: 'custom:river:9',
        house: 'river',
        category: 'sofa_sleeper_mechanism',
        zone: 'Main Lodge sleeping suites',
        label: 'Sofa sleeper mechanism',
        cadenceDays: 90,
        lastCheckedIso: null,
        condition: 'uninspected',
        notes: '',
        custom: true,
      },
      {
        id: 'custom:ranch:3',
        house: 'ranch',
        category: 'pillow_encasement_loft',
        zone: 'Detached casita sleeping suite',
        label: 'Casita pillow loft spot check',
        cadenceDays: 45,
        lastCheckedIso: null,
        condition: 'uninspected',
        notes: '',
        custom: true,
      },
    ],
    logs: [],
  });
  const recovered = loadSleepComfort(memoryStore(poisoned));
  const lodge = recovered.checkpoints.find((row) => row.id === 'river:lodge-mattress-rotation');
  assert.equal(lodge?.label, 'Main Lodge sleeping suites mattress rotation');
  assert.equal(lodge?.zone, 'Main Lodge sleeping suites');
  assert.equal(lodge?.cadenceDays, MATTRESS_ROTATION_CADENCE_DAYS);
  assert.equal(lodge?.lastCheckedIso, '2026-01-02');
  assert.equal(lodge?.condition, 'comfort_pass');
  assert.doesNotMatch(lodge?.notes ?? '', /801/);
  assert.equal(BRAND.test(lodge?.label ?? ''), false);
  assert.equal(recovered.checkpoints.some((row) => row.id === 'custom:river:9'), false);
  const custom = recovered.checkpoints.find((row) => row.id === 'custom:ranch:3');
  assert.equal(custom?.label, 'Casita pillow loft spot check');
  assert.equal(custom?.cadenceDays, 45);
  assert.doesNotThrow(() => saveSleepComfort({ getItem() { return null; }, setItem() { throw new Error('full'); } }, starterSleepState()));
});

test('SSR renders the owner desk and a partner desk with Lindon omitted', () => {
  const owner = renderToStaticMarkup(createElement(SleepComfortDesk, { hideLindon: false, todayIso: TODAY }));
  const partner = renderToStaticMarkup(createElement(SleepComfortDesk, { hideLindon: true, todayIso: TODAY }));
  const ownerCount = String(SLEEP_STARTERS.length);
  const partnerCount = String(SLEEP_STARTERS.filter((row) => row.house !== 'lindon').length);
  for (const html of [owner, partner]) {
    assert.match(html, /data-bot="sleep-comfort-desk"/);
    assert.match(html, /data-today="2026-06-15"/);
    assert.match(html, /Comfort pass/);
    assert.match(html, /Replace soon/);
    assert.match(html, /Replaced/);
    assert.match(html, /Add checkpoint/);
    assert.match(html, /Copy Brief/);
    assert.match(html, /Export CSV/);
    assert.match(html, /Export JSON/);
    assert.match(html, /Reset Visible/);
    assert.match(html, /No sleep-comfort audit logs yet/);
    assert.match(html, /Main Lodge sleeping suites/);
    assert.match(html, /Recreation Wing sleeping zone/);
    assert.match(html, /Detached casita sleeping suite/);
    assert.match(html, /Protector Audit Brief/);
    assert.match(html, /uml-sleep-comfort-v1/);
  }
  assert.match(owner, new RegExp(`data-count="${ownerCount}"`));
  assert.match(partner, new RegExp(`data-count="${partnerCount}"`));
  assert.match(owner, /data-partner-view="no"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(owner, /Lindon/);
  assert.match(owner, /Primary bedrooms/);
  assert.match(owner, /Guest bedrooms/);
  assert.match(owner, /sofa-bed mechanism/);
  assert.match(owner, /data-bot="sleep-house-lindon"/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.doesNotMatch(partner, /Primary bedrooms/);
  assert.doesNotMatch(partner, /sofa-bed/);
  assert.doesNotMatch(partner, /data-bot="sleep-house-lindon"/);
  assert.match(UI, /export type SleepComfortDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(UI, /export function SleepComfortDesk\(\{ hideLindon = false, todayIso \}: SleepComfortDeskProps\)/);
  assert.match(UI, /data-bot="sleep-comfort-desk"/);
});

test('deleting an audit log leaves the checkpoint inspection in place', () => {
  let state = must(recordSleepAudit(starterSleepState(), 'river:lodge-frame-hardware', 'replaced', { todayIso: TODAY, notes: 'Swapped the waterproof encasement' }));
  const log = state.logs[0];
  assert.ok(log);
  state = must(deleteSleepLog(state, log.id, { todayIso: TODAY }));
  assert.equal(state.logs.length, 0);
  const row = state.checkpoints.find((item) => item.id === 'river:lodge-frame-hardware');
  assert.equal(row?.condition, 'replaced');
  assert.equal(row?.lastCheckedIso, TODAY);
  assert.match(row?.notes ?? '', /waterproof encasement/);
  const missing = deleteSleepLog(state, 'log:river:99', { todayIso: TODAY });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_found');
});
