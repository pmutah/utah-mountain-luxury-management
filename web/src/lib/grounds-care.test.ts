import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { GroundsCareDesk } from '../components/GroundsCareDesk.tsx';
import {
  GROUNDS_DUE_SOON_DAYS,
  GROUNDS_SEASONS,
  GROUNDS_STORAGE_KEY,
  GROUNDS_TASKS,
  addGroundsLog,
  deleteGroundsLog,
  evaluateGroundsTask,
  exportGroundsCsv,
  exportGroundsJson,
  formatGroundsBriefText,
  isGroundsIso,
  isoToGroundsSeason,
  listGroundsLogs,
  listGroundsTasks,
  loadGroundsCare,
  markGroundsTaskDone,
  resetVisibleGrounds,
  saveGroundsCare,
  scrubGroundsText,
  starterGroundsState,
  summarizeGrounds,
  updateGroundsTask,
  visibleGroundsHouses,
  type GroundsLogDraft,
  type GroundsState,
  type GroundsStore,
  type GroundsWriteResult,
} from './grounds-care.ts';

const LIB = readFileSync(new URL('./grounds-care.ts', import.meta.url), 'utf8');
const DESK = readFileSync(new URL('../components/GroundsCareDesk.tsx', import.meta.url), 'utf8');
const TODAY = '2026-06-15';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const PRICE = /\$\s?\d/;

function memoryStore(): GroundsStore & { raw: () => string | null } {
  const data = new Map<string, string>();
  return {
    getItem(key) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    raw() {
      return data.has(GROUNDS_STORAGE_KEY) ? (data.get(GROUNDS_STORAGE_KEY) ?? null) : null;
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

function must(result: GroundsWriteResult): Extract<GroundsWriteResult, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function houseText(house: 'river' | 'ranch' | 'lindon'): string {
  return GROUNDS_TASKS.filter((task) => task.house === house)
    .map((task) => `${task.zone} ${task.label} ${task.notes}`)
    .join('\n');
}

function lindonSlice(raw: string): { tasks: unknown[]; logs: unknown[] } {
  const parsed = JSON.parse(raw) as { tasks: Array<{ house?: string }>; logs: Array<{ house?: string }> };
  return {
    tasks: parsed.tasks.filter((row) => row.house === 'lindon'),
    logs: parsed.logs.filter((row) => row.house === 'lindon'),
  };
}

test('starter checkpoints are unlogged and carry no dates, phones, prices, or service logs', () => {
  assert.equal(GROUNDS_STORAGE_KEY, 'uml-grounds-care-v1');
  assert.ok(GROUNDS_TASKS.length >= 12);
  const fresh = starterGroundsState();
  assert.deepEqual(fresh.logs, []);
  assert.equal(fresh.tasks.length, GROUNDS_TASKS.length);
  for (const task of GROUNDS_TASKS) {
    assert.equal(task.lastCompletedIso, null);
    assert.equal(task.notes, '');
    assert.equal(evaluateGroundsTask(task, TODAY), 'unlogged');
    assert.equal(PHONE.test(`${task.zone} ${task.label}`), false);
    assert.equal(PRICE.test(`${task.zone} ${task.label}`), false);
    assert.equal(/\d{4}-\d{2}-\d{2}/.test(task.label), false);
    assert.equal(/@/.test(task.label), false);
  }
  assert.equal(fresh.tasks.every((task) => task.lastCompletedIso === null && task.notes === ''), true);
  assert.doesNotMatch(LIB, /801-\d{3}-\d{4}/);
  assert.doesNotMatch(LIB, /\$\d/);
  const empty = loadGroundsCare(memoryStore());
  assert.equal(empty.logs.length, 0);
  assert.equal(empty.tasks.every((task) => task.lastCompletedIso === null), true);
});

test('grounds zones stay house-true', () => {
  const river = houseText('river');
  const ranch = houseText('ranch');
  const lindon = houseText('lindon');
  assert.match(river, /Main Lodge/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /heated game garage apron/i);
  assert.match(river, /parking pad/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /canyon drainage culverts/i);
  assert.match(river, /exterior ice-melt buckets/i);
  assert.doesNotMatch(river, /fenced yard|pool table|pool-table|arcade|sprinkler|blowout/i);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /gate latch/i);
  assert.match(ranch, /irrigation startup/i);
  assert.match(ranch, /sprinkler blowout/i);
  assert.match(ranch, /timber pergola/i);
  assert.match(ranch, /hot tub/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /foothill driveway/i);
  assert.match(ranch, /ice-melt/i);
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront|\briver\b/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /\bgate\b/i);
  assert.match(lindon, /irrigation startup/i);
  assert.match(lindon, /sprinkler blowout/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /barbecue grill/i);
  assert.match(lindon, /sidewalk/i);
  assert.match(lindon, /ice-melt/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room/i);
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    for (const season of GROUNDS_SEASONS) {
      assert.equal(
        GROUNDS_TASKS.some((task) => task.house === house && task.season === season),
        true,
        `${house} ${season}`,
      );
    }
  }
});

test('UTC cadence status and season detection stay deterministic', () => {
  assert.equal(GROUNDS_DUE_SOON_DAYS, 7);
  assert.equal(isGroundsIso('2024-02-29'), true);
  assert.equal(isGroundsIso('2025-02-29'), false);
  assert.equal(isGroundsIso('2026-02-31'), false);
  assert.equal(isoToGroundsSeason('2026-12-01'), 'winter');
  assert.equal(isoToGroundsSeason('2026-01-15'), 'winter');
  assert.equal(isoToGroundsSeason('2026-02-28'), 'winter');
  assert.equal(isoToGroundsSeason('2026-03-01'), 'spring');
  assert.equal(isoToGroundsSeason('2026-05-31'), 'spring');
  assert.equal(isoToGroundsSeason('2026-06-01'), 'summer');
  assert.equal(isoToGroundsSeason('2026-08-31'), 'summer');
  assert.equal(isoToGroundsSeason('2026-09-01'), 'autumn');
  assert.equal(isoToGroundsSeason('2026-11-30'), 'autumn');
  const cadence = 90;
  assert.equal(evaluateGroundsTask({ lastCompletedIso: null, cadenceDays: cadence }, TODAY), 'unlogged');
  assert.equal(evaluateGroundsTask({ lastCompletedIso: '', cadenceDays: cadence }, TODAY), 'unlogged');
  assert.equal(evaluateGroundsTask({ lastCompletedIso: TODAY, cadenceDays: cadence }, TODAY), 'current');
  assert.equal(evaluateGroundsTask({ lastCompletedIso: shift(TODAY, 3), cadenceDays: cadence }, TODAY), 'current');
  assert.equal(
    evaluateGroundsTask({ lastCompletedIso: shift(TODAY, -(cadence - GROUNDS_DUE_SOON_DAYS - 1)), cadenceDays: cadence }, TODAY),
    'current',
  );
  assert.equal(
    evaluateGroundsTask({ lastCompletedIso: shift(TODAY, -(cadence - GROUNDS_DUE_SOON_DAYS)), cadenceDays: cadence }, TODAY),
    'due_soon',
  );
  assert.equal(evaluateGroundsTask({ lastCompletedIso: shift(TODAY, -cadence), cadenceDays: cadence }, TODAY), 'due_soon');
  assert.equal(evaluateGroundsTask({ lastCompletedIso: shift(TODAY, -(cadence + 1)), cadenceDays: cadence }, TODAY), 'overdue');
  const winter = evaluateGroundsTask({ lastCompletedIso: shift('2026-12-12', -7), cadenceDays: 14 }, '2026-12-12');
  const still = evaluateGroundsTask({ lastCompletedIso: shift('2026-12-12', -6), cadenceDays: 14 }, '2026-12-12');
  assert.equal(winter, 'due_soon');
  assert.equal(still, 'current');
});

test('hideLindon filters tasks, KPIs, the brief, CSV, and JSON', () => {
  const seeded = must(
    updateGroundsTask(starterGroundsState(), 'lindon:winter:sidewalk', { lastCompletedIso: '2020-01-01', notes: 'Gate latch moved freely' }, { todayIso: TODAY }),
  );
  const withLog = must(
    addGroundsLog(
      seeded.state,
      { house: 'lindon', season: 'winter', label: 'Salt pans set by the sidewalk', notes: 'After the first freeze', completedIso: '2020-01-02' },
      { todayIso: TODAY },
    ),
  );
  const marked = must(markGroundsTaskDone(withLog.state, 'river:winter:walkways-apron', { todayIso: '2026-12-12' }));
  const partner = { hideLindon: true, todayIso: '2026-12-12' };
  const tasks = listGroundsTasks(marked.state, partner);
  const logs = listGroundsLogs(marked.state, partner);
  const summary = summarizeGrounds(marked.state, partner);
  const visible = GROUNDS_TASKS.filter((task) => task.house !== 'lindon').length;
  assert.equal(tasks.length, visible);
  assert.equal(tasks.some((task) => task.house === 'lindon'), false);
  assert.equal(logs.some((log) => log.house === 'lindon'), false);
  assert.equal(summary.total, visible);
  assert.equal(summary.current, 1);
  assert.equal(summary.overdue, 0);
  assert.equal(summary.partnerView, true);
  assert.deepEqual(visibleGroundsHouses({ hideLindon: true }), ['river', 'ranch']);
  const brief = formatGroundsBriefText(marked.state, partner);
  const csv = exportGroundsCsv(marked.state, partner);
  const json = exportGroundsJson(marked.state, partner);
  const parsed = JSON.parse(json) as { tasks: Array<{ house: string }>; logs: Array<{ house: string }>; partnerView: boolean };
  assert.equal(parsed.partnerView, true);
  assert.equal(parsed.tasks.some((task) => task.house === 'lindon'), false);
  assert.equal(parsed.logs.some((log) => log.house === 'lindon'), false);
  for (const blob of [brief, csv, json]) {
    assert.doesNotMatch(blob, /lindon/i);
    assert.doesNotMatch(blob, /Salt pans set by the sidewalk/);
    assert.doesNotMatch(blob, /2020-01-01/);
  }
  assert.match(brief, /Grounds & Snow-Watch Brief/);
  assert.match(brief, /Provo Canyon River House/);
  assert.match(brief, /Utah Mountain Ranch/);
  const owner = formatGroundsBriefText(marked.state, { hideLindon: false, todayIso: '2026-12-12' });
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Salt pans set by the sidewalk/);
});

test('hideLindon save and reset preserve Lindon rows and refuse Lindon mutations', () => {
  const store = memoryStore();
  const seeded = must(
    updateGroundsTask(
      starterGroundsState(),
      'lindon:winter:sidewalk',
      { lastCompletedIso: '2025-11-02', notes: 'Gate latch moved freely' },
      { todayIso: '2025-11-02' },
    ),
  );
  const logged = must(
    addGroundsLog(
      seeded.state,
      { house: 'lindon', season: 'winter', label: 'Salt pans set by the sidewalk', notes: 'After the first freeze', completedIso: '2025-11-02' },
      { todayIso: '2025-11-02' },
    ),
  );
  saveGroundsCare(store, logged.state, { hideLindon: false, todayIso: '2025-11-02' });
  const raw = store.raw();
  if (raw == null) throw new Error('storage missing');
  const parsed = JSON.parse(raw) as { tasks: Array<Record<string, unknown>> };
  const sidewalk = parsed.tasks.find((row) => row.id === 'lindon:winter:sidewalk');
  if (!sidewalk) throw new Error('lindon sidewalk missing');
  sidewalk.witness = 'keep-me';
  store.setItem(GROUNDS_STORAGE_KEY, JSON.stringify(parsed));
  const snapshot = lindonSlice(store.raw() ?? '');

  const partnerOpts = { hideLindon: true, todayIso: '2026-12-12' };
  const partner = loadGroundsCare(store, partnerOpts);
  assert.equal(partner.tasks.some((task) => task.house === 'lindon'), false);
  assert.equal(partner.logs.some((log) => log.house === 'lindon'), false);
  const refusedMark = markGroundsTaskDone(partner, 'lindon:winter:sidewalk', partnerOpts);
  const refusedUpdate = updateGroundsTask(partner, 'lindon:winter:sidewalk', { notes: 'changed', lastCompletedIso: '2026-01-01' }, partnerOpts);
  const refusedAdd = addGroundsLog(partner, { house: 'lindon', season: 'winter', label: 'Should not save' }, partnerOpts);
  const refusedDelete = deleteGroundsLog(logged.state, 'lindon:log-1', partnerOpts);
  assert.equal(refusedMark.ok, false);
  assert.equal(refusedUpdate.ok, false);
  assert.equal(refusedAdd.ok, false);
  assert.equal(refusedDelete.ok, false);
  if (!refusedMark.ok) assert.equal(refusedMark.reason, 'hidden');
  saveGroundsCare(store, refusedMark.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);

  const riverDone = must(markGroundsTaskDone(partner, 'river:winter:walkways-apron', partnerOpts));
  const ranchLog = must(
    addGroundsLog(riverDone.state, { house: 'ranch', season: 'winter', label: 'Cleared the foothill driveway', notes: 'Gate latch checked', completedIso: '2026-12-12' }, partnerOpts),
  );
  saveGroundsCare(store, ranchLog.state, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterEdit = JSON.parse(store.raw() ?? '') as { tasks: Array<{ id: string; lastCompletedIso: string | null }> };
  assert.equal(afterEdit.tasks.find((row) => row.id === 'river:winter:walkways-apron')?.lastCompletedIso, '2026-12-12');

  const reset = resetVisibleGrounds(loadGroundsCare(store, partnerOpts), partnerOpts);
  saveGroundsCare(store, reset, partnerOpts);
  assert.deepEqual(lindonSlice(store.raw() ?? ''), snapshot);
  const afterReset = JSON.parse(store.raw() ?? '') as {
    tasks: Array<{ id: string; lastCompletedIso: string | null }>;
    logs: Array<{ house: string }>;
  };
  assert.equal(afterReset.tasks.find((row) => row.id === 'river:winter:walkways-apron')?.lastCompletedIso, null);
  assert.equal(afterReset.logs.some((row) => row.house === 'ranch'), false);
  assert.equal(afterReset.logs.some((row) => row.house === 'lindon'), true);
});

test('scrubber removes phones, emails, prices, door codes, Wi-Fi passwords, and wrong-house amenities', () => {
  const river = scrubGroundsText(
    'Call 801-555-0134 or owner@example.com. Budget $45 and 45 dollars. Door code is 4488. Wi-Fi password CanyonGuest. Blow out the sprinklers by the fenced yard near the pool table and arcade.',
    { house: 'river' },
  );
  for (const banned of ['801-555-0134', 'owner@example.com', '$45', '45 dollars', '4488', 'CanyonGuest', 'sprinkler', 'fenced yard', 'pool table', 'arcade']) {
    assert.equal(river.toLowerCase().includes(banned.toLowerCase()), false, banned);
  }
  const ranch = scrubGroundsText('The barrel sauna and septic and EV charger sit on the riverfront.', { house: 'ranch' });
  assert.doesNotMatch(ranch, /sauna|septic|ev charger|riverfront/i);
  const keptRanch = scrubGroundsText('Sweep the hot tub patio and check the gate latch', { house: 'ranch' });
  assert.match(keptRanch, /hot tub/);
  assert.match(keptRanch, /gate latch/);
  const lindon = scrubGroundsText('Hot tub, barrel sauna, septic, EV charger, and game room.', { house: 'lindon' });
  assert.doesNotMatch(lindon, /hot tub|sauna|septic|ev charger|game room/i);
  const keptRiver = scrubGroundsText('Clear the barrel sauna deck and the heated game garage apron', { house: 'river' });
  assert.match(keptRiver, /barrel sauna/);
  assert.match(keptRiver, /game garage/);
  const keptLindon = scrubGroundsText('Sweep the covered porch and barbecue grill patio', { house: 'lindon' });
  assert.match(keptLindon, /covered porch/);
  assert.match(keptLindon, /barbecue grill/);
});

test('corrupt storage recovers to starter defaults and a partner save leaves it untouched', () => {
  const store = memoryStore();
  store.setItem(GROUNDS_STORAGE_KEY, '{not json');
  const recovered = loadGroundsCare(store, { hideLindon: false, todayIso: TODAY });
  assert.equal(recovered.logs.length, 0);
  assert.equal(recovered.tasks.length, GROUNDS_TASKS.length);
  assert.equal(recovered.tasks.every((task) => task.lastCompletedIso === null && task.notes === ''), true);
  const hidden = loadGroundsCare(store, { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.tasks.some((task) => task.house === 'lindon'), false);
  saveGroundsCare(store, hidden, { hideLindon: true, todayIso: TODAY });
  assert.equal(store.raw(), '{not json');
  saveGroundsCare(store, recovered, { hideLindon: false, todayIso: TODAY });
  const repaired = loadGroundsCare(store, { todayIso: TODAY });
  assert.equal(repaired.tasks.every((task) => task.lastCompletedIso === null), true);
  assert.equal(repaired.logs.length, 0);
  store.setItem(GROUNDS_STORAGE_KEY, JSON.stringify({ version: 99, tasks: [], logs: [] }));
  const wrongVersion = loadGroundsCare(store);
  assert.equal(wrongVersion.tasks.length, GROUNDS_TASKS.length);
  assert.equal(wrongVersion.logs.length, 0);
});

test('marking checkpoints and custom logs persists across reloads', () => {
  const store = memoryStore();
  const opts = { hideLindon: false, todayIso: '2026-12-12' };
  let state: GroundsState = loadGroundsCare(store, opts);
  state = must(markGroundsTaskDone(state, 'river:winter:walkways-apron', opts)).state;
  state = must(updateGroundsTask(state, 'river:winter:walkways-apron', { notes: 'Apron was clear' }, opts)).state;
  assert.equal(evaluateGroundsTask(state.tasks.find((task) => task.id === 'river:winter:walkways-apron'), '2026-12-12'), 'current');
  const draft: GroundsLogDraft = {
    house: 'ranch',
    season: 'summer',
    label: 'Mowed the fenced yard and checked the gate latch',
    notes: 'Hot tub patio was swept',
    completedIso: '2026-07-04',
  };
  const added = must(addGroundsLog(state, draft, opts));
  state = added.state;
  assert.ok(added.log);
  saveGroundsCare(store, state, opts);
  const reloaded = loadGroundsCare(store, opts);
  const task = reloaded.tasks.find((item) => item.id === 'river:winter:walkways-apron');
  assert.equal(task?.lastCompletedIso, '2026-12-12');
  assert.equal(task?.notes, 'Apron was clear');
  assert.equal(reloaded.logs.length, 1);
  assert.equal(reloaded.logs[0]?.label, draft.label);
  assert.equal(reloaded.logs[0]?.notes, draft.notes);
  assert.equal(reloaded.logs[0]?.completedIso, '2026-07-04');
  const removed = must(deleteGroundsLog(reloaded, added.log?.id ?? '', opts));
  saveGroundsCare(store, removed.state, opts);
  const afterDelete = loadGroundsCare(store, opts);
  assert.equal(afterDelete.logs.length, 0);
  assert.equal(afterDelete.tasks.find((item) => item.id === 'river:winter:walkways-apron')?.lastCompletedIso, '2026-12-12');
  const badDate = updateGroundsTask(afterDelete, 'ranch:summer:lawn-gate', { lastCompletedIso: '2026-02-31' }, opts);
  assert.equal(badDate.ok, false);
});

test('CSV quotes commas and quotes and neutralizes formula prefixes', () => {
  let state = starterGroundsState({ todayIso: TODAY });
  const specs = [
    { label: '=1+1, now', notes: 'He said "salt, sand"' },
    { label: '+cmd now', notes: 'plain plus' },
    { label: '-10+20 now', notes: 'plain minus' },
    { label: '@sum now', notes: 'plain at' },
  ];
  for (const spec of specs) {
    state = must(
      addGroundsLog(state, { house: 'river', season: 'winter', label: spec.label, notes: spec.notes, completedIso: '2026-12-01' }, { todayIso: TODAY }),
    ).state;
  }
  const csv = exportGroundsCsv(state, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /"'=1\+1, now"/);
  assert.match(csv, /"He said ""salt, sand"""/);
  assert.match(csv, /'\+cmd now/);
  assert.match(csv, /'-10\+20 now/);
  assert.match(csv, /'@sum now/);
  assert.doesNotMatch(csv, /lindon/i);
  const header = csv.split('\n')[0] ?? '';
  assert.match(header, /^record,id,house,/);
});

test('season filter keeps one season and still honors hideLindon', () => {
  const winter = listGroundsTasks(starterGroundsState(), { season: 'winter', todayIso: '2026-12-12' });
  assert.ok(winter.length > 0);
  assert.equal(winter.every((task) => task.season === 'winter'), true);
  assert.equal(new Set(winter.map((task) => task.house)).size, 3);
  const partnerWinter = listGroundsTasks(starterGroundsState(), { hideLindon: true, season: 'winter', todayIso: '2026-12-12' });
  assert.equal(partnerWinter.every((task) => task.season === 'winter' && task.house !== 'lindon'), true);
  assert.equal(partnerWinter.length > 0, true);
  const summary = summarizeGrounds(starterGroundsState(), { hideLindon: true, season: 'summer', todayIso: '2026-06-01' });
  assert.equal(summary.season, 'summer');
  assert.equal(summary.total, partnerWinter.length);
  assert.equal(summary.unlogged, summary.total);
  assert.equal(summary.current, 0);
  assert.equal(summary.partnerView, true);
});

test('the desk renders for the owner and stays free of Lindon in a partner session', () => {
  assert.match(DESK, /export type GroundsCareDeskProps = \{ hideLindon\?: boolean; todayIso\?: string \}/);
  assert.match(DESK, /export function GroundsCareDesk\(\{ hideLindon = false, todayIso \}: GroundsCareDeskProps\)/);
  assert.match(DESK, /data-bot="grounds-care-desk"/);
  const owner = renderToStaticMarkup(createElement(GroundsCareDesk, { hideLindon: false, todayIso: '2026-12-12' }));
  const partner = renderToStaticMarkup(createElement(GroundsCareDesk, { hideLindon: true, todayIso: '2026-12-12' }));
  const visible = GROUNDS_TASKS.filter((task) => task.house !== 'lindon').length;
  assert.match(owner, /data-bot="grounds-care-desk"/);
  assert.match(owner, /Lindon House/);
  assert.match(owner, /Mark Done Today/);
  assert.match(owner, /Add Custom Grounds Log/);
  assert.match(owner, /Copy Brief/);
  assert.match(owner, /Export CSV/);
  assert.match(owner, /Export JSON/);
  assert.match(owner, /Reset Visible/);
  assert.match(owner, /Total Checkpoints/);
  assert.match(owner, new RegExp(`data-bot="grounds-kpi-total"[^>]*data-count="${GROUNDS_TASKS.length}"`));
  assert.match(partner, /data-bot="grounds-care-desk"/);
  assert.match(partner, /data-partner-view="yes"/);
  assert.match(partner, /data-season="winter"/);
  assert.match(partner, new RegExp(`data-bot="grounds-kpi-unlogged"[^>]*data-count="${visible}"`));
  assert.match(partner, /Mark Done Today/);
  assert.match(partner, /Add Custom Grounds Log/);
  assert.doesNotMatch(partner, /lindon/i);
  assert.equal(partner.includes('data-bot="grounds-house-lindon"'), false);
});
